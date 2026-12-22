import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { getEnv } from '#lib/server/util.ts';
import { canUsePacks, listPacks, PACK_VISIBLE } from '#lib/server/packs.ts';
import { GENRES } from '#lib/store.ts';
import { PACK_KINDS } from '#lib/packs.ts';

const SORTS: Record<string, string> = { newest: 'p.updated_at DESC', price_low: 'p.price_cents ASC, p.updated_at DESC', price_high: 'p.price_cents DESC, p.updated_at DESC' };

export const load: PageServerLoad = async ({ locals, url }) => {
	const env = getEnv();
	if (!(await canUsePacks(env.DB, locals.user))) error(404);
	const p = url.searchParams;
	const q = (p.get('q') ?? '').trim().slice(0, 60);
	const kind = PACK_KINDS.some((k) => k.key === p.get('kind')) ? p.get('kind')! : '';
	const genre = GENRES.includes(p.get('genre') ?? '') ? p.get('genre')! : '';
	const free = p.get('free') === '1';
	const sort = Object.hasOwn(SORTS, p.get('sort') ?? '') ? p.get('sort')! : 'newest';
	const where = [PACK_VISIBLE];
	const binds: unknown[] = [];
	if (q) where.push('(p.title LIKE ? OR u.username LIKE ?)'), binds.push(`%${q}%`, `%${q}%`);
	if (kind) where.push('p.kind = ?'), binds.push(kind);
	if (genre) where.push('p.genre = ?'), binds.push(genre);
	if (free) where.push('p.price_cents = 0');
	return {
		packs: await listPacks(env, where.join(' AND '), binds, SORTS[sort]),
		filters: { q, kind, genre, free, sort },
		genres: GENRES,
		og: { title: 'Loops, presets & drum kits · AuxRiot', description: 'Sound packs made by producers who battle. Royalty-free loops, presets and drum kits.' }
	};
};
