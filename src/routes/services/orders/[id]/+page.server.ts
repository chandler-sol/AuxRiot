import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { getEnv } from '#lib/server/util.ts';
import { storeAudio } from '#lib/server/battles.ts';
import { merchantInfo } from '#lib/server/merchant.ts';
import {
	answerMoreTime, askMoreTime, askRevision, cancelByBuyer, cancelBySeller, dayText, declineDelivery, deliver, getServiceOrder, lateRevision, payBalance, payDeposit, reportProblem,
	servicesPayOpen, startWork, unlocked, uploadSlot, withdrawQuote
} from '#lib/server/serviceorders.ts';
import { rightsFor, settlement } from '#lib/serviceorders.ts';

async function ctx(locals: App.Locals, id: string) {
	if (!locals.user) redirect(303, `/login?next=${encodeURIComponent(`/services/orders/${id}`)}`);
	const env = getEnv();
	const o = await getServiceOrder(env.DB, id, locals.user.id);
	if (!o) error(404, 'Order not found');
	return { env, o, me: locals.user, buyer: o.buyer_id === locals.user.id };
}
const countryOf = (r: Request) => (r as Request & { cf?: { country?: string } }).cf?.country ?? null;

export const load: PageServerLoad = async ({ locals, params, url }) => {
	const { env, o, buyer, me } = await ctx(locals, params.id);
	const now = Date.now();
	const [files, other, merchant, open] = await Promise.all([
		env.DB.prepare('SELECT id, side, round, name, size FROM service_files WHERE order_id = ? ORDER BY created_at').bind(o.id).all<{ id: string; side: string; round: number; name: string; size: number }>(),
		env.DB.prepare('SELECT username FROM users WHERE id = ?').bind(buyer ? o.seller_id : o.buyer_id).first<{ username: string }>(),
		merchantInfo(env.DB),
		servicesPayOpen(env.DB)
	]);
	const slot = uploadSlot(o, me.id);
	const canHear = !!o.preview_key && (!buyer || o.preview_round <= o.round);
	const terms = { depositCents: o.deposit_cents, balanceCents: o.balance_cents, depositTaxCents: o.deposit_tax_cents, feePct: o.fee_pct };
	const when = (t: number | null) => (t ? dayText(t) : null);
	return {
		role: buyer ? ('buyer' as const) : ('seller' as const), other: other?.username ?? 'deleted', merchant: merchant.line, open, justPaid: url.searchParams.get('paid'),
		o: {
			id: o.id, status: o.status, title: o.title, scope: o.scope, needs: o.needs, files: o.files, revisions: o.revisions, left: o.revisions - o.revisions_used, days: o.work_days, price: o.price_cents,
			deposit: o.deposit_cents, balance: o.balance_cents, feePct: o.fee_pct, rights: rightsFor(o.category), category: o.category, conversation: o.conversation_id, seller: o.seller_legal_name,
			expired: o.status === 'quoted' && o.quote_expires_at < now, expires: when(o.quote_expires_at), due: when(o.due_at), extendTo: when(o.extend_to), startNote: o.start_note, deliveryNote: o.delivery_note, sounds: o.sounds_note,
			revisionNote: o.revision_note, revisionDue: when(o.revision_due_at), revisionLate: o.status === 'revising' && !!o.revision_due_at && o.revision_due_at < now, reviewBy: when(o.reminded_at ? o.reminded_at + 7 * 86_400_000 : o.review_by),
			issue: o.issue_at ? o.issue_text : null, correctionDue: when(o.correction_due_at), canReport: !o.issue_at && (o.status === 'delivered' || (o.status === 'completed' && now - (o.balance_paid_at ?? 0) < 14 * 86_400_000)),
			round: o.round, net: o.net_cents, disputed: !!o.dispute_status && o.dispute_status !== 'won', nextPreview: o.preview_round === o.round + 1
		},
		money: { full: settlement(terms, 'refund_full').refundDeposit, half: settlement(terms, 'refund_half').refundDeposit, net: settlement(terms, 'completed').net },
		preview: canHear ? { src: `/services/orders/${o.id}/preview?v=${o.preview_round}`, peaks: JSON.parse(o.preview_peaks!) as number[], durationMs: o.preview_ms! } : null,
		canUpload: !!slot,
		buyerFiles: files.results.filter((f) => f.side === 'buyer'),
		// The seller sees what they're preparing; the buyer sees only the finished delivery, once it's paid.
		work: files.results.filter((f) => f.side === 'seller' && f.round === (buyer ? o.round : (slot?.round ?? o.round)) && (!buyer || unlocked(o)))
	};
};

const run = (fn: (c: Awaited<ReturnType<typeof ctx>>, f: FormData) => Promise<{ ok: string } | { error: string }>, side: 'buyer' | 'seller' | 'either') =>
	async ({ request, locals, params }: { request: Request; locals: App.Locals; params: { id: string } }) => {
		const c = await ctx(locals, params.id);
		if (side !== 'either' && c.buyer !== (side === 'buyer')) return fail(403, { error: 'Only the other person on this order can do that.' });
		const r = await fn(c, await request.formData());
		return 'error' in r ? fail(400, { error: r.error }) : { ok: r.ok };
	};
const text = (f: FormData, k: string, n = 1500) => String(f.get(k) ?? '').trim().slice(0, n);

export const actions: Actions = {
	deposit: async ({ request, locals, params, url }) => {
		const { env, o, me } = await ctx(locals, params.id);
		const f = await request.formData();
		const r = await payDeposit(env, o, me, { legalName: text(f, 'signature', 100), agreed: f.get('agree') === 'on', records: f.get('records') === 'on', us: f.get('us') === 'on', country: countryOf(request), origin: url.origin, request });
		if ('error' in r) return fail(400, { error: r.error });
		redirect(303, r.url);
	},
	balance: async ({ locals, params, url }) => {
		const { env, o, me } = await ctx(locals, params.id);
		const r = await payBalance(env, o, me, url.origin);
		if ('error' in r) return fail(400, { error: r.error });
		redirect(303, r.url);
	},
	withdraw: run((c) => withdrawQuote(c.env, c.o, c.me.id), 'either'),
	start: run((c, f) => startWork(c.env, c.o, text(f, 'note', 500)), 'seller'),
	cancel: run((c, f) => (c.buyer ? cancelByBuyer(c.env, c.o, text(f, 'expected', 10)) : cancelBySeller(c.env, c.o)), 'either'),
	moreTime: run((c, f) => askMoreTime(c.env, c.o, Number(f.get('days'))), 'seller'),
	answerTime: run((c, f) => answerMoreTime(c.env, c.o, f.get('yes') === '1'), 'buyer'),
	deliver: run((c, f) => deliver(c.env, c.o, { complete: f.get('complete') === 'on', note: text(f, 'note'), sounds: text(f, 'sounds') }), 'seller'),
	revise: run((c, f) => askRevision(c.env, c.o, text(f, 'note')), 'buyer'),
	late: run((c, f) => lateRevision(c.env, c.o, f.get('refund') === '1'), 'buyer'),
	decline: run((c) => declineDelivery(c.env, c.o), 'buyer'),
	report: run((c, f) => reportProblem(c.env, c.o, text(f, 'text')), 'buyer'),
	preview: run(async (c, f) => {
		if (!['paid', 'started', 'revising'].includes(c.o.status)) return { error: 'This order isn’t taking a preview right now.' };
		const file = f.get('audio');
		if (!(file instanceof File)) return { error: 'Choose an audio file.' };
		const a = await storeAudio(c.env.AUDIO, file, String(f.get('peaks') ?? ''), { maxMs: 600_000, maxBytes: 30 * 1024 * 1024, folder: 'store/previews' });
		if (typeof a === 'string') return { error: a };
		await c.env.DB.prepare('UPDATE service_orders SET preview_key = ?, preview_peaks = ?, preview_ms = ?, preview_round = round + 1 WHERE id = ?').bind(a.key, a.peaks, a.durationMs, c.o.id).run();
		return { ok: 'Preview saved.' };
	}, 'seller'),
	removeFile: run(async (c, f) => {
		const slot = uploadSlot(c.o, c.me.id);
		// Delivered files stay as they were delivered.
		if (!slot || c.o.status === 'completed') return { error: 'This file can’t be removed now.' };
		const x = await c.env.DB.prepare('DELETE FROM service_files WHERE id = ? AND order_id = ? AND side = ? AND round = ? RETURNING r2_key').bind(text(f, 'file'), c.o.id, slot.side, slot.round).first<{ r2_key: string }>();
		if (x) await c.env.AUDIO.delete(x.r2_key);
		return { ok: 'File removed.' };
	}, 'either')
};
