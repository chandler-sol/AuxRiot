import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { getEnv, newId } from '#lib/server/util.ts';
import { sendQuote, servicesPayOpen } from '#lib/server/serviceorders.ts';
import { rightsFor } from '#lib/serviceorders.ts';
import { getConversation, isBlocked, sendMessage } from '#lib/server/messages.ts';

async function ctx(locals: App.Locals, id: string, path: string) {
	if (!locals.user) redirect(303, `/login?next=${encodeURIComponent(path)}`);
	const db = getEnv().DB;
	const c = await getConversation(db, id, locals.user.id);
	if (!c) error(404, 'Conversation not found');
	return { db, c, me: locals.user };
}

export const load: PageServerLoad = async ({ locals, params, url }) => {
	const { db, c, me } = await ctx(locals, params.id, url.pathname);
	const otherId = c.buyer_id === me.id ? c.seller_id : c.buyer_id;
	const [other, listing, msgs, iBlocked, service, blockedEither] = await Promise.all([
		db.prepare('SELECT username, avatar_key, color, respect, verified_label FROM users WHERE id = ?').bind(otherId).first<{ username: string; avatar_key: string | null; color: string | null; respect: number; verified_label: string | null }>(),
		c.listing_id
			? db
					.prepare(`SELECT l.id, l.status, l.price_cents, l.stems_price_cents, COALESCE(l.title, b.title) AS title, b.id AS battle_id, b.status AS battle_status FROM listings l LEFT JOIN battles b ON b.id = l.battle_id WHERE l.id = ?`)
					.bind(c.listing_id)
					.first<{ id: string; status: string; price_cents: number | null; stems_price_cents: number | null; title: string; battle_id: string | null; battle_status: string | null }>()
			: null,
		db
			.prepare(
				`SELECT m.id, m.sender_id, m.body, m.off_platform, m.created_at FROM messages m JOIN users s ON s.id = m.sender_id
				 WHERE m.conversation_id = ? AND m.hidden = 0 AND (s.shadowbanned = 0 OR m.sender_id = ?)
				 ORDER BY m.created_at ASC LIMIT 500`
			)
			.bind(c.id, me.id)
			.all<{ id: string; sender_id: string; body: string; off_platform: number; created_at: number }>(),
		db.prepare('SELECT 1 FROM user_blocks WHERE blocker_id = ? AND blocked_id = ?').bind(me.id, otherId).first(),
		c.service_id
			? db.prepare('SELECT id, title, category, price_from_cents, turnaround_days, revisions, status FROM services WHERE id = ?').bind(c.service_id).first<{ id: string; title: string; category: string; price_from_cents: number; turnaround_days: number; revisions: number; status: string }>()
			: null,
		isBlocked(db, me.id, otherId)
	]);
	// Opening the thread marks it read.
	await db.prepare(`UPDATE conversations SET ${c.buyer_id === me.id ? 'buyer_read_at' : 'seller_read_at'} = ? WHERE id = ?`).bind(Date.now(), c.id).run();
	const orders = c.service_id ? (await db.prepare('SELECT id, title, status, price_cents FROM service_orders WHERE conversation_id = ? ORDER BY created_at DESC LIMIT 10').bind(c.id).all<{ id: string; title: string; status: string; price_cents: number }>()).results : [];
	return {
		orders,
		payOpen: !!c.service_id && (await servicesPayOpen(db)),
		quoteRights: service ? rightsFor(service.category) : '',
		id: c.id,
		role: c.buyer_id === me.id ? 'buyer' : 'seller',
		other: other ? { username: other.username, avatarKey: other.avatar_key, color: other.color, respect: other.respect, verified: other.verified_label } : null,
		listing: listing ? { ...listing } : null,
		service: service ? { ...service } : null,
		purchased: !!c.order_id,
		messages: msgs.results.map((m) => ({ id: m.id, mine: m.sender_id === me.id, body: m.body, offPlatform: !!m.off_platform, at: m.created_at })),
		iBlocked: !!iBlocked,
		canSend: !blockedEither,
		now: Date.now()
	};
};

export const actions: Actions = {
	send: async ({ request, locals, params, url }) => {
		const { db, c, me } = await ctx(locals, params.id, url.pathname);
		const body = String((await request.formData()).get('body') ?? '');
		const res = await sendMessage(db, c, me, body);
		if (typeof res === 'string') return fail(400, { error: res, body });
		return { sent: true, offPlatform: res.offPlatform };
	},

	quote: async ({ request, locals, params, url }) => {
		const { c, me } = await ctx(locals, params.id, url.pathname);
		const f = await request.formData();
		const t = (k: string, n: number) => String(f.get(k) ?? '').trim().slice(0, n);
		const price = t('price', 12).replace(/[$,]/g, '');
		const r = await sendQuote(getEnv(), c, me, {
			title: t('title', 100), scope: t('scope', 3000), needs: t('needs', 1500), files: t('files', 1500), revisions: Number(t('revisions', 3) || NaN), days: Number(t('days', 3) || NaN),
			priceCents: /^\d+(\.\d{1,2})?$/.test(price) ? Math.round(Number(price) * 100) : NaN, legalName: t('signature', 100), agreed: f.get('agree') === 'on', request
		});
		if ('error' in r) return fail(400, { quoteError: r.error });
		redirect(303, `/services/orders/${r.id}`);
	},

	block: async ({ request, locals, params, url }) => {
		const { db, c, me } = await ctx(locals, params.id, url.pathname);
		const otherId = c.buyer_id === me.id ? c.seller_id : c.buyer_id;
		const on = (await request.formData()).get('on') === '1';
		if (on) await db.prepare('INSERT OR IGNORE INTO user_blocks (blocker_id, blocked_id, created_at) VALUES (?, ?, ?)').bind(me.id, otherId, Date.now()).run();
		else await db.prepare('DELETE FROM user_blocks WHERE blocker_id = ? AND blocked_id = ?').bind(me.id, otherId).run();
		return { ok: on ? "Blocked. They can't message you, and you won't see new messages from them." : 'Unblocked.' };
	},

	report: async ({ request, locals, params, url }) => {
		const { db, c, me } = await ctx(locals, params.id, url.pathname);
		const f = await request.formData();
		const messageId = String(f.get('message_id') ?? '');
		const reason = ['harassment', 'spam', 'scam', 'other'].includes(String(f.get('reason'))) ? String(f.get('reason')) : 'other';
		const m = await db.prepare('SELECT id FROM messages WHERE id = ? AND conversation_id = ? AND sender_id != ?').bind(messageId, c.id, me.id).first();
		if (!m) return fail(404, { error: 'Message not found.' });
		await db
			.prepare('INSERT INTO reports (id, reporter_id, target_type, target_id, reason, details, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
			.bind(newId(), me.id, 'message', messageId, reason, String(f.get('details') ?? '').slice(0, 500), Date.now())
			.run();
		return { ok: 'Reported. A moderator will review this conversation.' };
	}
};
