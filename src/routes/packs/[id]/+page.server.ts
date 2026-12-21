import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { getEnv } from '#lib/server/util.ts';
import { canUsePacks, getPack, packSounds } from '#lib/server/packs.ts';

export const load: PageServerLoad = async ({ params, locals }) => {
	const env = getEnv();
	const me = locals.user;
	const p = (await canUsePacks(env.DB, me)) ? await getPack(env, params.id) : null;
	if (!p) error(404, 'Pack not found');
	const mine = p.row.seller_id === me?.id;
	const owned = me ? await env.DB.prepare(`SELECT id FROM pack_orders WHERE pack_id = ? AND buyer_id = ? AND status = 'paid'`).bind(p.row.id, me.id).first<{ id: string }>() : null;
	const visible = p.row.status === 'listed' && (await env.DB.prepare('SELECT 1 FROM users WHERE id = ? AND suspended_at IS NULL AND shadowbanned = 0').bind(p.row.seller_id).first());
	if (!visible && !mine && !owned && !me?.isMod && !me?.isAdmin) error(404, 'Pack not found');
	return {
		pack: p.item, mine, owned: owned?.id ?? null, description: p.row.description,
		contents: p.row.contents.split('\n').map((l) => l.trim()).filter(Boolean),
		sounds: await packSounds(env.DB, p.row.id),
		og: { title: `${p.item.title} by ${p.item.seller.username} · AuxRiot`, description: p.row.description.slice(0, 150) || 'Royalty-free sound pack on AuxRiot.' }
	};
};
