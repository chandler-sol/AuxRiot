import type { PageServerLoad } from './$types';
import { getEnv } from '#lib/server/util.ts';
import { ITEM_SELECT, toItem, withBuy, type ItemRow } from '#lib/server/storequery.ts';
import { checkoutLive } from '#lib/server/stripe.ts';
import { GENRES, KEYS, MOODS } from '#lib/store.ts';
import { SUBGENRES } from '#lib/genres.ts';

const SORTS = {
	newest: 'l.updated_at DESC',
	price_low: 'l.price_cents ASC, l.updated_at DESC',
	price_high: 'l.price_cents DESC, l.updated_at DESC',
	winners: "(b.status = 'closed' AND b.winner_id = l.seller_id) DESC, l.updated_at DESC"
} as const;

export const load: PageServerLoad = async ({ url, locals }) => {
	const db = getEnv().DB;
	const p = url.searchParams;
	const q = (p.get('q') ?? '').trim().replace(/^@/, '').slice(0, 60);
	const genre = GENRES.includes(p.get('genre') ?? '') ? p.get('genre')! : '';
	const sub = genre && SUBGENRES[genre].includes(p.get('sub') ?? '') ? p.get('sub')! : '';
	const mood = MOODS.includes(p.get('mood') ?? '') ? p.get('mood')! : '';
	const key = KEYS.includes(p.get('key') ?? '') ? p.get('key')! : '';
	const bpmMin = Number(p.get('bpm_min')) || 0;
	const bpmMax = Number(p.get('bpm_max')) || 0;
	const maxPrice = Number(p.get('max')) || 0;
	const stemsOnly = p.get('stems') === '1';
	const type = p.get('type') === 'battled' || p.get('type') === 'fresh' ? p.get('type')! : '';
	const sortParam = p.get('sort') ?? '';
	const sort: keyof typeof SORTS = sortParam in SORTS ? (sortParam as keyof typeof SORTS) : 'newest';

	const where = ["l.status = 'listed'", 'u.suspended_at IS NULL', 'u.shadowbanned = 0', "(b.id IS NULL OR b.status != 'removed')"];
	const binds: unknown[] = [];
	if (q) {
		where.push('(COALESCE(l.title, b.title) LIKE ? OR u.username LIKE ? OR l.subgenres LIKE ?)');
		binds.push(`%${q}%`, `%${q}%`, `%${q}%`);
	}
	// A subgenre can sit under two main genres; picking it finds both.
	if (sub) where.push(`',' || l.subgenres || ',' LIKE ?`), binds.push(`%,${sub},%`);
	else if (genre) where.push('l.genre = ?'), binds.push(genre);
	if (mood) where.push(`',' || l.moods || ',' LIKE ?`), binds.push(`%,${mood},%`);
	if (key) where.push('l.music_key = ?'), binds.push(key);
	if (bpmMin) where.push('l.bpm >= ?'), binds.push(bpmMin);
	if (bpmMax) where.push('l.bpm <= ?'), binds.push(bpmMax);
	if (maxPrice) where.push('l.price_cents <= ?'), binds.push(Math.round(maxPrice * 100));
	if (type === 'battled') where.push('l.battle_id IS NOT NULL');
	if (type === 'fresh') where.push('l.battle_id IS NULL');
	if (stemsOnly) where.push('l.stems_key IS NOT NULL AND l.stems_price_cents IS NOT NULL');

	const rows = await db
		.prepare(`${ITEM_SELECT} WHERE ${where.join(' AND ')} ORDER BY ${SORTS[sort]} LIMIT 60`)
		.bind(...binds)
		.all<ItemRow>();

	const sellers = await db
		.prepare(
			`SELECT u.username, u.avatar_key, u.color, u.wins, u.losses, COUNT(*) AS n, MIN(l.price_cents) AS from_cents
			 FROM listings l JOIN users u ON u.id = l.seller_id
			 WHERE l.status = 'listed' AND u.suspended_at IS NULL AND u.shadowbanned = 0
			 GROUP BY u.id ORDER BY n DESC, u.wins DESC LIMIT 40`
		)
		.all<{ username: string; avatar_key: string | null; color: string | null; wins: number; losses: number; n: number; from_cents: number }>();

	const found = q
		? (await db.prepare(`SELECT u.username, u.avatar_key, u.color, COUNT(*) AS n FROM listings l JOIN users u ON u.id = l.seller_id
			 WHERE l.status = 'listed' AND u.suspended_at IS NULL AND u.shadowbanned = 0 AND u.username LIKE ? GROUP BY u.id ORDER BY (u.username = ? COLLATE NOCASE) DESC, n DESC LIMIT 6`)
			.bind(`%${q}%`, q).all<{ username: string; avatar_key: string | null; color: string | null; n: number }>()).results
		: [];

	return {
		found,
		items: withBuy(rows.results.map(toItem), checkoutLive(getEnv()), locals.user?.id ?? null),
		open: checkoutLive(getEnv()),
		sellers: sellers.results,
		filters: { q, type, genre, sub, mood, key, bpmMin, bpmMax, maxPrice, stemsOnly, sort },
		options: { genres: GENRES, keys: KEYS, moods: MOODS, subs: genre ? SUBGENRES[genre] : [] },
		og: { title: 'Beat store · AuxRiot', description: 'Exclusive beats from producers who battle for it. One buyer per beat — when it sells, it is gone.' }
	};
};
