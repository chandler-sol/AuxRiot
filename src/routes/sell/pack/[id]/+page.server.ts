import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { getEnv, newId } from '#lib/server/util.ts';
import { storeAudio } from '#lib/server/battles.ts';
import { storeAvatar } from '#lib/server/profile.ts';
import { clean, recordAcceptance } from '#lib/server/acceptances.ts';
import { storeSettings } from '#lib/server/store.ts';
import { canUsePacks, freePackAccess, missingForPack, packSounds, priceProblem, type PackRow } from '#lib/server/packs.ts';
import { pickGenre, splitTags } from '#lib/genres.ts';
import { DEMO_SECONDS, MAX_SOUNDS, PACK_KINDS, PACK_LICENSE_VERSION, SOUND_SECONDS } from '#lib/packs.ts';
import { PACK_SELLER_ITEMS } from '#lib/checklist.ts';

async function mine(locals: App.Locals, id: string, path: string) {
	if (!locals.user) redirect(303, `/login?next=${encodeURIComponent(path)}`);
	const env = getEnv();
	if (!(await canUsePacks(env.DB, locals.user))) error(404);
	const pack = await env.DB.prepare('SELECT * FROM packs WHERE id = ?').bind(id).first<PackRow>();
	if (!pack) error(404, 'Pack not found');
	if (pack.seller_id !== locals.user.id) error(403, 'Only the pack maker can edit this pack.');
	return { env, db: env.DB, pack, user: locals.user };
}
const LOCKED = 'Take the pack off the store to change it, then sign it again.';
const editable = (p: PackRow) => p.status === 'draft' || p.status === 'unlisted';

export const load: PageServerLoad = async ({ params, locals, url }) => {
	const { db, pack, user } = await mine(locals, params.id, url.pathname);
	const u = await db.prepare('SELECT legal_name, payouts_enabled FROM users WHERE id = ?').bind(user.id).first<{ legal_name: string | null; payouts_enabled: number }>();
	return {
		pack: {
			id: pack.id, status: pack.status, kind: pack.kind, title: pack.title, description: pack.description, contents: pack.contents, genre: pack.genre, subgenres: splitTags(pack.subgenres), priceCents: pack.price_cents,
			creditRequired: !!pack.credit_required, creditName: pack.credit_name ?? user.username, cover: pack.cover_key ? `/${pack.cover_key}` : null,
			demo: pack.demo_key ? { src: `/audio/${pack.demo_key}`, peaks: JSON.parse(pack.demo_peaks ?? '[]') as number[], durationMs: pack.demo_duration_ms ?? 0 } : null,
			zip: pack.zip_key ? { name: pack.zip_name!, size: pack.zip_size! } : null,
			stale: pack.status === 'listed' && pack.license_version !== PACK_LICENSE_VERSION
		},
		locked: !editable(pack), missing: missingForPack(pack), sounds: await packSounds(db, pack.id), free: await freePackAccess(db, user.id), feePct: (await storeSettings(db)).feePct,
		legalName: u?.legal_name ?? '', payoutsOn: !!u?.payouts_enabled, maxSounds: MAX_SOUNDS
	};
};

export const actions: Actions = {
	cover: async ({ request, params, locals, url }) => {
		const { env, db, pack } = await mine(locals, params.id, url.pathname);
		if (!editable(pack)) return fail(400, { error: LOCKED });
		const file = (await request.formData()).get('cover');
		if (!(file instanceof File)) return fail(400, { error: 'Choose an image.' });
		const key = await storeAvatar(env.AUDIO, file, 'pack-covers', 1024 * 1024);
		if (typeof key === 'object') return fail(400, { error: key.error });
		await db.prepare('UPDATE packs SET cover_key = ?, updated_at = ? WHERE id = ?').bind(key, Date.now(), pack.id).run();
		if (pack.cover_key) await env.AUDIO.delete(pack.cover_key);
		return { ok: 'Cover saved.' };
	},
	demo: async ({ request, params, locals, url }) => {
		const { env, db, pack } = await mine(locals, params.id, url.pathname);
		if (!editable(pack)) return fail(400, { error: LOCKED });
		const f = await request.formData();
		const file = f.get('audio');
		if (!(file instanceof File)) return fail(400, { error: 'Choose an audio file.' });
		const a = await storeAudio(env.AUDIO, file, String(f.get('peaks') ?? ''), { maxMs: DEMO_SECONDS * 1000 });
		if (typeof a === 'string') return fail(400, { error: a });
		await db.prepare('UPDATE packs SET demo_key = ?, demo_peaks = ?, demo_duration_ms = ?, updated_at = ? WHERE id = ?').bind(a.key, a.peaks, a.durationMs, Date.now(), pack.id).run();
		if (pack.demo_key) await env.AUDIO.delete(pack.demo_key);
		return { ok: 'Demo saved.' };
	},
	addSound: async ({ request, params, locals, url }) => {
		const { env, db, pack } = await mine(locals, params.id, url.pathname);
		if (!editable(pack)) return fail(400, { error: LOCKED });
		const n = await db.prepare('SELECT COUNT(*) AS n FROM pack_sounds WHERE pack_id = ?').bind(pack.id).first<{ n: number }>();
		if ((n?.n ?? 0) >= MAX_SOUNDS) return fail(400, { error: `You can show off up to ${MAX_SOUNDS} sounds.` });
		const f = await request.formData();
		const title = clean(f.get('sound_title'), 60);
		const file = f.get('audio');
		if (!title) return fail(400, { error: 'Name the sound.' });
		if (!(file instanceof File)) return fail(400, { error: 'Choose an audio file.' });
		const a = await storeAudio(env.AUDIO, file, String(f.get('peaks') ?? ''), { maxMs: SOUND_SECONDS * 1000, maxBytes: 2 * 1024 * 1024 });
		if (typeof a === 'string') return fail(400, { error: a });
		await db.prepare('INSERT INTO pack_sounds (id, pack_id, title, audio_key, peaks, duration_ms, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(newId(), pack.id, title, a.key, a.peaks, a.durationMs, Date.now()).run();
		return { ok: 'Sound added.' };
	},
	removeSound: async ({ request, params, locals, url }) => {
		const { env, db, pack } = await mine(locals, params.id, url.pathname);
		if (!editable(pack)) return fail(400, { error: LOCKED });
		const s = await db.prepare('DELETE FROM pack_sounds WHERE id = ? AND pack_id = ? RETURNING audio_key').bind(String((await request.formData()).get('sound_id') ?? ''), pack.id).first<{ audio_key: string }>();
		if (s) await env.AUDIO.delete(s.audio_key);
		return { ok: 'Sound removed.' };
	},
	save: async ({ request, params, locals, url }) => {
		const { env, db, pack, user } = await mine(locals, params.id, url.pathname);
		if (!editable(pack)) return fail(400, { error: LOCKED });
		const f = await request.formData();
		const title = clean(f.get('title'), 80);
		const kind = String(f.get('kind') ?? '');
		const { genre, subgenres } = pickGenre(f);
		const text = (k: string, max: number) => String(f.get(k) ?? '').replace(/\r/g, '').trim().slice(0, max);
		const contents = text('contents', 3000);
		const raw = String(f.get('price') ?? '').replace(/[$,\s]/g, '');
		const price = raw === '' ? null : Math.round(Number(raw) * 100);
		if (title.length < 2) return fail(400, { error: 'Give the pack a name.' });
		if (!PACK_KINDS.some((k) => k.key === kind)) return fail(400, { error: 'Choose what kind of pack it is.' });
		if (price !== null && (!Number.isFinite(price) || price < 0)) return fail(400, { error: 'The price must be a dollar amount, like 25 or 19.99.' });
		const credit = f.get('credit_required') === '1' ? 1 : 0;
		const creditName = clean(f.get('credit_name'), 60) || user.username;
		const now = Date.now();
		// Save what they typed first, so a failed signature never loses work.
		await db.prepare('UPDATE packs SET title = ?, kind = ?, genre = ?, subgenres = ?, description = ?, contents = ?, price_cents = ?, credit_required = ?, credit_name = ?, updated_at = ? WHERE id = ?')
			.bind(title, kind, genre, subgenres, text('description', 1500), contents, price, credit, creditName, now, pack.id).run();
		const problem = priceProblem(price, pack.zip_size, (await freePackAccess(db, user.id)).allowed);
		if (problem) return fail(400, { error: problem });
		if (f.get('go') !== 'sign') return { ok: 'Saved as a draft.' };

		const missing = missingForPack({ ...pack, price_cents: price, contents });
		if (missing.length) return fail(400, { error: `Saved. Before it can go on sale, add ${missing.join(', ')}.` });
		const u = await db.prepare('SELECT payouts_enabled FROM users WHERE id = ?').bind(user.id).first<{ payouts_enabled: number }>();
		if (!u?.payouts_enabled) return fail(400, { error: 'Saved. Set up payouts before you put a pack on the store.' });
		const ticked = new Set(f.getAll('commit').map(String));
		if (PACK_SELLER_ITEMS.some((_, i) => !ticked.has(String(i)))) return fail(400, { error: 'Tick each point to sign the pack.' });
		const name = clean(f.get('signature'), 100);
		if (name.length < 3) return fail(400, { error: 'Type your full legal name to sign.' });
		const version = pack.version + 1;
		const acceptanceId = await recordAcceptance(env, {
			kind: 'pack', userId: user.id, subjectId: pack.id, docVersion: PACK_LICENSE_VERSION, signerName: name, capacity: 'self', request,
			statement: `Sign and list this pack (version ${version}):\n- ${PACK_SELLER_ITEMS.join('\n- ')}`,
			snapshot: { pack_id: pack.id, version, title, kind, contents, price_cents: price, fee_pct: (await storeSettings(db)).feePct, credit_required: !!credit, credit_name: creditName, zip: { key: pack.zip_key, name: pack.zip_name, size: pack.zip_size } }
		});
		// Only publishes if the ZIP signed for is still the one attached.
		const r = await db.prepare(`UPDATE packs SET status = 'listed', version = ?, signature = ?, signed_at = ?, license_version = ?, acceptance_id = ?, updated_at = ? WHERE id = ? AND zip_key = ? AND status IN ('draft', 'unlisted')`)
			.bind(version, name, now, PACK_LICENSE_VERSION, acceptanceId, now, pack.id, pack.zip_key).run();
		if (!r.meta.changes) return fail(409, { error: 'The pack changed while you were signing. Check it and sign again.' });
		await db.prepare('UPDATE users SET legal_name = COALESCE(legal_name, ?) WHERE id = ?').bind(name, user.id).run();
		return { ok: 'Your pack is on the store. 🔥' };
	},
	// Tags only help people find the pack, so they can change without taking it down or signing again.
	tags: async ({ request, params, locals, url }) => {
		const { db, pack } = await mine(locals, params.id, url.pathname);
		if (pack.status === 'removed') return fail(400, { error: 'This pack was taken down.' });
		const { genre, subgenres } = pickGenre(await request.formData());
		await db.prepare('UPDATE packs SET genre = ?, subgenres = ? WHERE id = ?').bind(genre, subgenres, pack.id).run();
		return { ok: 'Tags saved.' };
	},
	unlist: async ({ params, locals, url }) => {
		const { db, pack } = await mine(locals, params.id, url.pathname);
		await db.prepare(`UPDATE packs SET status = 'unlisted', updated_at = ? WHERE id = ? AND status = 'listed'`).bind(Date.now(), pack.id).run();
		return { ok: 'Off the store. People who already have it keep it.' };
	}
};
