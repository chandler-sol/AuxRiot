import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { getEnv } from '#lib/server/util.ts';
import { logAction, requireAdmin } from '#lib/server/mod.ts';
import { setSetting } from '#lib/server/settings.ts';
import { resolveIssue, SERVICES_PAY_KEY, servicesPayOpen } from '#lib/server/serviceorders.ts';

export const load: PageServerLoad = async ({ locals }) => {
	requireAdmin(locals);
	const db = getEnv().DB;
	const [open, orders] = await Promise.all([
		servicesPayOpen(db),
		db.prepare(`SELECT o.id, o.title, o.status, o.price_cents, o.deposit_cents, o.fee_cents, o.issue_at, o.issue_text, o.correction_due_at, o.settle_error, o.dispute_status, o.scope, o.files, b.username AS buyer, s.username AS seller
		            FROM service_orders o JOIN users b ON b.id = o.buyer_id JOIN users s ON s.id = o.seller_id WHERE o.deposit_paid_at IS NOT NULL
		            ORDER BY (o.issue_at IS NOT NULL OR o.settle_error IS NOT NULL) DESC, o.created_at DESC LIMIT 100`)
			.all<{ id: string; title: string; status: string; price_cents: number; deposit_cents: number; fee_cents: number | null; issue_at: number | null; issue_text: string | null; correction_due_at: number | null; settle_error: string | null; dispute_status: string | null; scope: string; files: string; buyer: string; seller: string }>()
	]);
	const held = await db.prepare(`SELECT COALESCE(SUM(deposit_cents), 0) AS n FROM service_orders WHERE status IN ('paid', 'started', 'delivered', 'revising')`).first<{ n: number }>();
	return { open, held: held?.n ?? 0, orders: orders.results };
};

export const actions: Actions = {
	open: async ({ request, locals }) => {
		const admin = requireAdmin(locals);
		const on = (await request.formData()).get('on') === '1';
		await setSetting(getEnv().DB, SERVICES_PAY_KEY, on ? '1' : '0', admin.username);
		await logAction(getEnv().DB, admin, 'settings.services_pay', 'settings', 'services', on ? 'service orders open' : 'service orders closed');
		return { ok: on ? 'Paid service orders are open.' : 'Paid service orders are closed. Orders already paid carry on.' };
	},
	resolve: async ({ request, locals }) => {
		const admin = requireAdmin(locals);
		const f = await request.formData();
		const id = String(f.get('id'));
		const what = String(f.get('what'));
		const r = await resolveIssue(getEnv(), id, what);
		if ('error' in r) return fail(400, { error: r.error });
		await logAction(getEnv().DB, admin, `service.${what}`, 'service_order', id, r.ok);
		return { ok: r.ok };
	}
};
