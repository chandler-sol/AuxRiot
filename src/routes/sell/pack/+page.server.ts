import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { getEnv, newId } from '#lib/server/util.ts';
import { canUsePacks } from '#lib/server/packs.ts';
import { clean } from '#lib/server/acceptances.ts';
import { PACK_KINDS } from '#lib/packs.ts';

export const load: PageServerLoad = async ({ locals, url }) => {
	if (!locals.user) redirect(303, `/login?next=${encodeURIComponent(url.pathname)}`);
	const db = getEnv().DB;
	if (!(await canUsePacks(db, locals.user))) error(404);
	const mine = await db
		.prepare(`SELECT p.id, p.title, p.status, p.price_cents, (SELECT COUNT(*) FROM pack_orders o WHERE o.pack_id = p.id AND o.status = 'paid') AS sales FROM packs p WHERE p.seller_id = ? ORDER BY p.updated_at DESC LIMIT 100`)
		.bind(locals.user.id)
		.all<{ id: string; title: string; status: string; price_cents: number | null; sales: number }>();
	return { verified: locals.user.emailVerified, mine: mine.results };
};

export const actions: Actions = {
	default: async ({ request, locals }) => {
		if (!locals.user) redirect(303, '/login');
		const db = getEnv().DB;
		if (!(await canUsePacks(db, locals.user))) error(404);
		if (!locals.user.emailVerified) return fail(400, { error: 'Confirm your email first. Check your inbox for the link.' });
		const f = await request.formData();
		const title = clean(f.get('title'), 80);
		const kind = String(f.get('kind') ?? '');
		if (title.length < 2) return fail(400, { error: 'Give the pack a name.' });
		if (!PACK_KINDS.some((k) => k.key === kind)) return fail(400, { error: 'Choose what kind of pack it is.' });
		const drafts = await db.prepare(`SELECT COUNT(*) AS n FROM packs WHERE seller_id = ? AND status = 'draft'`).bind(locals.user.id).first<{ n: number }>();
		if ((drafts?.n ?? 0) >= 10) return fail(400, { error: 'You have 10 drafts already. Finish one of those first.' });
		const id = newId();
		const now = Date.now();
		await db.prepare('INSERT INTO packs (id, seller_id, kind, title, credit_name, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(id, locals.user.id, kind, title, locals.user.username, now, now).run();
		redirect(303, `/sell/pack/${id}`);
	}
};
