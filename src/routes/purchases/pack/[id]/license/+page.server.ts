import { error, redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { getEnv } from '#lib/server/util.ts';
import { fillPackLicense } from '#lib/packs.ts';
import docNow from '#lib/legal/pack-license.md?raw';
import docP1 from '#lib/legal/archive/pack-license-2026-12-21-p1.md?raw';

/** The license for one pack order, for its buyer, its seller and admins. When the document changes, keep the old text here by version. */
export const load: PageServerLoad = async ({ params, locals, url }) => {
	const u = locals.user;
	if (!u) redirect(303, `/login?next=${encodeURIComponent(url.pathname)}`);
	const o = await getEnv().DB.prepare('SELECT * FROM pack_orders WHERE id = ?').bind(params.id).first<{
		buyer_id: string; seller_id: string; status: string; seller_legal_name: string; buyer_legal_name: string; credit_name: string; credit_required: number; title: string; pack_id: string;
		pack_version: number; amount_cents: number; paid_at: number | null; zip_name: string; license_version: string;
	}>();
	if (!o || !o.paid_at || (o.buyer_id !== u.id && o.seller_id !== u.id && !u.isAdmin)) error(404);
	return {
		orderId: params.id, refunded: o.status === 'refunded', version: o.license_version,
		source: fillPackLicense(o.license_version === '2026-12-21-p1' ? docP1 : docNow, {
			seller: o.seller_legal_name, sellerCredit: o.credit_name, creditRequired: !!o.credit_required, buyer: o.buyer_legal_name, title: o.title, packId: o.pack_id, version: o.pack_version,
			orderId: params.id.toUpperCase(), priceCents: o.amount_cents, paidAt: o.paid_at, file: o.zip_name, licenseVersion: o.license_version
		})
	};
};
