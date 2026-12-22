import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { getEnv } from '#lib/server/util.ts';
import { canUsePacks, listPacks, PACK_VISIBLE } from '#lib/server/packs.ts';
import { SUBGENRES } from '#lib/genres.ts';
import { GENRES } from '#lib/store.ts';
import { PACK_KINDS } from '#lib/packs.ts';

const SORTS: Record<string, string> = { newest: 'p.updated_at DESC', price_low: 'p.price_cents ASC, p.updated_at DESC', price_high: 'p.price_cents DESC, p.updated_at DESC' };

export const load: PageServerLoad = async ({ locals, url }) => {
	const env = getEnv();
	if (!(await canUsePacks(env.DB, locals.user))) error(404);
	const p = url.searchParams;
	const q = (p.get('q') ?? '').trim().replace(/^@/, '').slice(0, 60);
	const kind = PACK_KINDS.some((k) => k.key === p.get('kind')) ? p.get('kind')! : '';
	const genre = GENRES.includes(p.get('genre') ?? '') ? p.get('genre')! : '';
	const sub = genre && SUBGENRES[genre].includes(p.get('sub') ?? '') ? p.get('sub')! : '';
	const free = p.get('free') === '1';
	const sort = Object.hasOwn(SORTS, p.get('sort') ?? '') ? p.get('sort')! : 'newest';
	const where = [PACK_VISIBLE];
	const binds: unknown[] = [];
	if (q) where.push('(p.title LIKE ? OR u.username LIKE ? OR p.subgenres LIKE ?)'), binds.push(`%${q}%`, `%${q}%`, `%${q}%`);
	if (kind) where.push('p.kind = ?'), binds.push(kind);
	if (sub) where.push(`',' || p.subgenres || ',' LIKE ?`), binds.push(`%,${sub},%`);
	else if (genre) where.push('p.genre = ?'), binds.push(genre);
	if (free) where.push('p.price_cents = 0');
	const found = q
		? (await env.DB.prepare(`SELECT u.username, u.avatar_key, u.color, COUNT(*) AS n FROM packs p JOIN users u ON u.id = p.seller_id WHERE ${PACK_VISIBLE} AND u.username LIKE ?
			 GROUP BY u.id ORDER BY (u.username = ? COLLATE NOCASE) DESC, n DESC LIMIT 6`).bind(`%${q}%`, q).all<{ username: string; avatar_key: string | null; color: string | null; n: number }>()).results
		: [];
	return {
		found, subs: genre ? SUBGENRES[genre] : [],
		packs: await listPacks(env, where.join(' AND '), binds, SORTS[sort]),
		filters: { q, kind, genre, sub, free, sort },
		genres: GENRES,
		og: { title: 'Loops, presets & drum kits · AuxRiot', description: 'Sound packs made by producers who battle. Royalty-free loops, presets and drum kits.' }
	};
};
