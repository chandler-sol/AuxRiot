import { error, redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getEnv } from '#lib/server/util.ts';

/** Buyer-only ZIP download. Starting it ends the no-questions refund, so claim it before sending bytes. */
export const GET: RequestHandler = async ({ params, locals, url, request }) => {
	if (!locals.user) redirect(303, `/login?next=${encodeURIComponent(url.pathname)}`);
	const env = getEnv();
	const o = await env.DB.prepare('SELECT o.status, o.zip_key, o.title, p.blocked_at FROM pack_orders o JOIN packs p ON p.id = o.pack_id WHERE o.id = ? AND o.buyer_id = ?')
		.bind(params.id, locals.user.id).first<{ status: string; zip_key: string; title: string; blocked_at: number | null }>();
	if (!o) error(404);
	if (o.status !== 'paid') error(403, 'This order is not paid, or it was refunded.');
	if (o.blocked_at) error(451, 'This pack is temporarily unavailable because of a copyright notice. See your purchases page for your options.');
	const obj = await env.AUDIO.get(o.zip_key);
	if (!obj) error(404, 'File not found. Email hello@auxriot.com with your order number.');
	if (request.method === 'GET') {
		// Guarded by status, so a cancel happening at the same moment wins or loses cleanly.
		const r = await env.DB.prepare(`UPDATE pack_orders SET download_count = download_count + 1, first_download_at = COALESCE(first_download_at, ?) WHERE id = ? AND status = 'paid'`).bind(Date.now(), params.id).run();
		if (!r.meta.changes) error(409, 'This order is being canceled.');
	}
	const base = o.title.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').slice(0, 60) || 'pack';
	return new Response(obj.body as unknown as ReadableStream, {
		headers: { 'content-type': 'application/zip', 'content-disposition': `attachment; filename="${base}.zip"`, 'cache-control': 'private, no-store', 'content-length': String(obj.size) }
	});
};
