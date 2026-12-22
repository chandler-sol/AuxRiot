import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { getEnv } from '#lib/server/util.ts';
import { logAction, requireAdmin, requireMod } from '#lib/server/mod.ts';
import { formatDeadline } from '#lib/server/bizdays.ts';
import { getNumberSetting, setSetting } from '#lib/server/settings.ts';
import { FREE_FOR_ALL_KEY, FREE_MIN_SALES_DEFAULT, FREE_MIN_SALES_KEY, PACKS_OPEN_KEY, blockPack, packsOpen, refundPackOrder, restorePack } from '#lib/server/packs.ts';

export const load: PageServerLoad = async ({ locals }) => {
	const me = requireMod(locals);
	const db = getEnv().DB;
	const [open, forAll, minSales, packs, orders] = await Promise.all([
		packsOpen(db),
		getNumberSetting(db, FREE_FOR_ALL_KEY, 0),
		getNumberSetting(db, FREE_MIN_SALES_KEY, FREE_MIN_SALES_DEFAULT),
		db.prepare(`SELECT p.id, p.title, p.status, p.price_cents, p.zip_size, p.blocked_at, p.block_deadline, u.username,
		              (SELECT COUNT(*) FROM pack_orders o WHERE o.pack_id = p.id AND o.status = 'paid') AS copies, (SELECT COALESCE(SUM(download_count), 0) FROM pack_orders o WHERE o.pack_id = p.id) AS downloads
		            FROM packs p JOIN users u ON u.id = p.seller_id ORDER BY p.updated_at DESC LIMIT 200`)
			.all<{ id: string; title: string; status: string; price_cents: number | null; zip_size: number | null; blocked_at: number | null; block_deadline: number | null; username: string; copies: number; downloads: number }>(),
		me.isAdmin
			? db.prepare(`SELECT o.id, o.title, o.status, o.amount_cents, o.platform_fee_cents, o.paid_at, o.first_download_at, o.dispute_status, b.username AS buyer, s.username AS seller
			              FROM pack_orders o JOIN users b ON b.id = o.buyer_id JOIN users s ON s.id = o.seller_id WHERE o.paid_at IS NOT NULL AND o.amount_cents > 0 ORDER BY o.paid_at DESC LIMIT 100`)
				.all<{ id: string; title: string; status: string; amount_cents: number; platform_fee_cents: number; paid_at: number; first_download_at: number | null; dispute_status: string | null; buyer: string; seller: string }>()
			: { results: [] }
	]);
	return { isAdmin: me.isAdmin, open, forAll: forAll === 1, minSales, packs: packs.results.map((p) => ({ ...p, blockDeadline: p.block_deadline ? formatDeadline(p.block_deadline) : null })), orders: orders.results };
};

export const actions: Actions = {
	open: async ({ request, locals }) => {
		const admin = requireAdmin(locals);
		const on = (await request.formData()).get('on') === '1';
		await setSetting(getEnv().DB, PACKS_OPEN_KEY, on ? '1' : '0', admin.username);
		await logAction(getEnv().DB, admin, 'settings.packs', 'settings', 'packs', on ? 'packs open' : 'packs hidden');
		return { ok: on ? 'Packs are open to everyone.' : 'Packs are hidden from everyone but admins. Buyers can still download what they bought.' };
	},
	freeForAll: async ({ request, locals }) => {
		const admin = requireAdmin(locals);
		const on = (await request.formData()).get('on') === '1';
		await setSetting(getEnv().DB, FREE_FOR_ALL_KEY, on ? '1' : '0', admin.username);
		await logAction(getEnv().DB, admin, 'settings.free_packs', 'settings', 'packs', on ? 'free packs for everyone' : 'free packs need sales');
		return { ok: on ? 'Special on: every seller can list free packs.' : 'Special off: free packs need the sales unlock again. Free packs already listed stay up.' };
	},
	minSales: async ({ request, locals }) => {
		const admin = requireAdmin(locals);
		const n = Number((await request.formData()).get('n'));
		if (!Number.isInteger(n) || n < 1 || n > 10_000) return fail(400, { error: 'Use a whole number from 1 to 10,000.' });
		await setSetting(getEnv().DB, FREE_MIN_SALES_KEY, String(n), admin.username);
		await logAction(getEnv().DB, admin, 'settings.free_packs', 'settings', 'packs', `unlock after ${n} sales`);
		return { ok: `Saved: free packs unlock after ${n} completed sale${n === 1 ? '' : 's'}.` };
	},
	/** Take down (buyers keep it), put back, or block downloads after a copyright notice. */
	moderate: async ({ request, locals, url }) => {
		const me = requireMod(locals);
		const db = getEnv().DB;
		const f = await request.formData();
		const id = String(f.get('id') ?? '');
		const what = String(f.get('what') ?? '');
		const note = String(f.get('note') ?? '').trim().slice(0, 300);
		const now = Date.now();
		if ((what === 'remove' || what === 'block') && !note) return fail(400, { error: 'Add a reason.' });
		if (what === 'remove') await db.prepare(`UPDATE packs SET status = 'removed', updated_at = ? WHERE id = ?`).bind(now, id).run();
		else if (what === 'block') {
			const r = await blockPack(getEnv(), id, url.origin);
			if ('error' in r) return fail(400, { error: r.error });
			await logAction(db, me, 'pack.block', 'pack', id, note);
			return { ok: `Taken down and downloads blocked. Buyers were told. Paid copies still blocked on ${formatDeadline(r.deadline)} are refunded automatically.` };
		}
		else if (what === 'restore') await restorePack(getEnv(), id);
		else return fail(400, { error: 'Pick an action.' });
		await logAction(db, me, `pack.${what}`, 'pack', id, note);
		return { ok: what === 'restore' ? 'Restored as "off the store". The maker can sign and relist it.' : 'Taken off the store. Buyers keep their copies.' };
	},
	refund: async ({ request, locals }) => {
		const admin = requireAdmin(locals);
		const f = await request.formData();
		const id = String(f.get('id') ?? '');
		const reason = String(f.get('reason') ?? '');
		if (!['defect', 'copyright', 'buyer_request'].includes(reason)) return fail(400, { error: 'Pick a reason.' });
		const r = await refundPackOrder(getEnv(), id, reason, f.get('fault') === 'auxriot' ? 'auxriot' : 'ordinary');
		if ('error' in r) return fail(400, { error: r.error });
		await logAction(getEnv().DB, admin, 'pack.refund', 'pack_order', id, reason);
		return { ok: 'Refunded in full. Both sides were notified.' };
	}
};
