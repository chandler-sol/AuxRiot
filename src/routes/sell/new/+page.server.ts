import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { getEnv, newId } from '#lib/server/util.ts';
import { storeAudio } from '#lib/server/battles.ts';

/** How much of a standalone beat buyers can hear before buying (seconds; 'full' = all of it, up to 10 min). */
const PREVIEW_MODES = { '30': 30, '60': 60, '120': 120, full: 600 } as const;
type Mode = keyof typeof PREVIEW_MODES;

export const load: PageServerLoad = async ({ locals, url }) => {
	if (!locals.user) redirect(303, `/login?next=${encodeURIComponent(url.pathname)}`);
	return { verified: locals.user.emailVerified };
};

/**
 * Sell a beat that didn't battle: store its public preview and create a draft listing,
 * then continue in the shared listing editor (price, files, rights, signature).
 */
export const actions: Actions = {
	default: async ({ request, locals }) => {
		if (!locals.user) redirect(303, '/login');
		if (!locals.user.emailVerified) return fail(400, { error: 'Confirm your email first. Check your inbox for the link.' });
		const env = getEnv();
		const f = await request.formData();
		const title = String(f.get('title') ?? '').trim().replace(/\s+/g, ' ').slice(0, 80);
		const mode = String(f.get('preview_mode') ?? '') as Mode;
		if (title.length < 2) return fail(400, { error: 'Give the beat a title.' });
		if (!(mode in PREVIEW_MODES)) return fail(400, { error: 'Choose how much of the beat buyers can hear.' });
		const audio = f.get('preview');
		if (!(audio instanceof File)) return fail(400, { error: 'Choose your beat file.' });
		const stored = await storeAudio(env.AUDIO, audio, String(f.get('peaks') ?? ''), { maxMs: PREVIEW_MODES[mode] * 1000, maxBytes: 12 * 1024 * 1024 });
		if (typeof stored === 'string') return fail(400, { error: stored });
		const id = newId();
		const now = Date.now();
		await env.DB.prepare(
			`INSERT INTO listings (id, battle_id, entry_id, seller_id, status, title, preview_key, preview_peaks, preview_duration_ms, preview_mode, created_at, updated_at)
			 VALUES (?, NULL, NULL, ?, 'draft', ?, ?, ?, ?, ?, ?, ?)`
		)
			.bind(id, locals.user.id, title, stored.key, stored.peaks, stored.durationMs, mode, now, now)
			.run();
		redirect(303, `/sell/${id}`);
	}
};
