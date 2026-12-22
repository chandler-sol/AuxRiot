import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { getEnv } from '#lib/server/util.ts';

/**
 * Store Terms §5: each seller's monthly gross sales and count of transactions (available
 * within 10 days after month-end), and a statement that separates taxes, platform fees,
 * processing, discounts and adjustments from net proceeds.
 */
export const load: PageServerLoad = async ({ locals, url }) => {
	if (!locals.user) redirect(303, `/login?next=${encodeURIComponent(url.pathname)}`);
	const rows = await getEnv()
		.DB.prepare(
			`SELECT o.id, o.status, o.amount_cents, o.list_price_cents, o.discount_cents, o.tax_cents, o.platform_fee_cents, o.processing_fee_cents, o.seller_net_cents,
			        o.paid_at, o.refunded_at, o.refund_reason, o.refund_breakdown, o.includes_stems, COALESCE(l.title, b.title) AS title, 0 AS is_pack
			 FROM orders o JOIN listings l ON l.id = o.listing_id LEFT JOIN battles b ON b.id = l.battle_id
			 WHERE o.seller_id = ?1 AND o.paid_at IS NOT NULL
			 UNION ALL
			 SELECT p.id, p.status, p.amount_cents, p.amount_cents, 0, p.tax_cents, p.platform_fee_cents, p.processing_fee_cents, p.seller_net_cents, p.paid_at, p.refunded_at, p.refund_reason,
			        CASE WHEN p.status = 'refunded' THEN json_object('sellerReturnsCents', p.seller_net_cents, 'processingBorneBySellerCents', CASE WHEN p.refund_fault = 'ordinary' THEN p.processing_fee_cents ELSE 0 END, 'restoredToSellerCents', 0) END,
			        0, p.title, 1
			 FROM pack_orders p WHERE p.seller_id = ?1 AND p.paid_at IS NOT NULL AND p.amount_cents > 0
			 UNION ALL
			 SELECT v.id, v.status, v.kept_cents, v.kept_cents, 0, v.kept_tax_cents, v.fee_cents, v.processing_cents, v.net_cents, v.settled_at, v.refunded_at, v.end_reason, NULL, 0, v.title, 2
			 FROM service_orders v WHERE v.seller_id = ?1 AND v.kept_cents IS NOT NULL
			 ORDER BY paid_at DESC LIMIT 1000`
		)
		.bind(locals.user.id)
		.all<{
			id: string; status: string; amount_cents: number; list_price_cents: number; discount_cents: number; tax_cents: number; platform_fee_cents: number;
			processing_fee_cents: number; seller_net_cents: number; paid_at: number; refunded_at: number | null; refund_reason: string | null; refund_breakdown: string | null;
			includes_stems: number; title: string; is_pack: number;
		}>();
	const ym = (t: number) => new Date(t).toLocaleDateString('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit' });
	type Month = { month: string; sales: number; gross: number; discounts: number; tax: number; fees: number; processing: number; net: number; refunds: number; refundAdj: number; lines: typeof lines };
	const lines = rows.results.map((o) => {
		const b = o.refund_breakdown ? (JSON.parse(o.refund_breakdown) as { sellerReturnsCents: number; processingBorneBySellerCents: number; restoredToSellerCents: number }) : null;
		return {
			id: o.id, title: o.title, stems: !!o.includes_stems, pack: o.is_pack === 1, service: o.is_pack === 2, paidAt: o.paid_at, status: o.status, refundReason: o.refund_reason, refundedAt: o.refunded_at,
			price: o.list_price_cents, discount: o.discount_cents, sale: o.amount_cents, tax: o.tax_cents, fee: o.platform_fee_cents, processing: o.processing_fee_cents, net: o.seller_net_cents,
			// What the refund changed for the seller (returned net, processing they carried, anything restored).
			adjustment: o.status === 'refunded' ? -(b ? b.sellerReturnsCents + b.processingBorneBySellerCents - b.restoredToSellerCents : o.seller_net_cents) : 0
		};
	});
	const months = new Map<string, Month>();
	for (const l of lines) {
		const k = ym(l.paidAt);
		const m = months.get(k) ?? { month: k, sales: 0, gross: 0, discounts: 0, tax: 0, fees: 0, processing: 0, net: 0, refunds: 0, refundAdj: 0, lines: [] };
		m.sales += 1;
		m.gross += l.sale;
		m.discounts += l.discount;
		m.tax += l.tax;
		m.fees += l.fee;
		m.processing += l.processing;
		m.net += l.net;
		if (l.status === 'refunded') {
			m.refunds += 1;
			m.refundAdj += l.adjustment;
		}
		m.lines.push(l);
		months.set(k, m);
	}
	return { months: [...months.values()] };
};
