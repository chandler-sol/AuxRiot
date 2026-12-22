import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { getEnv } from '#lib/server/util.ts';
import { canUsePacks, getPack, startPackCheckout } from '#lib/server/packs.ts';
import { merchantInfo } from '#lib/server/merchant.ts';
import { PACK_LICENSE_VERSION } from '#lib/packs.ts';
import doc from '#lib/legal/pack-license.md?raw';

export const load: PageServerLoad = async ({ params, locals, url, request }) => {
	if (!locals.user) redirect(303, `/login?next=${encodeURIComponent(url.pathname)}`);
	const env = getEnv();
	const p = (await canUsePacks(env.DB, locals.user)) ? await getPack(env, params.id) : null;
	if (!p) error(404, 'Pack not found');
	if (!p.item.buyable || p.row.seller_id === locals.user.id) redirect(303, `/packs/${params.id}`);
	const u = await env.DB.prepare('SELECT legal_name FROM users WHERE id = ?').bind(locals.user.id).first<{ legal_name: string | null }>();
	const country = request.headers.get('cf-ipcountry');
	return {
		pack: p.item, legalName: u?.legal_name ?? '', merchant: await merchantInfo(env.DB),
		outsideUS: p.item.priceCents > 0 && !!country && country !== 'US' && country !== 'XX',
		license: { doc, seller: p.row.signature, file: p.row.zip_name ?? 'ZIP', version: p.row.version, licenseVersion: PACK_LICENSE_VERSION }
	};
};

export const actions: Actions = {
	default: async ({ params, locals, request, url }) => {
		if (!locals.user) redirect(303, '/login');
		const f = await request.formData();
		const r = await startPackCheckout(getEnv(), locals.user, params.id, {
			legalName: String(f.get('legal_name') ?? ''), agreed: f.get('agree') === 'on', records: f.get('records') === 'on', usConfirmed: f.get('us') === 'on', origin: url.origin, country: request.headers.get('cf-ipcountry'), request
		});
		if ('error' in r) return fail(400, { error: r.error });
		redirect(303, r.url, { external: true });
	}
};
