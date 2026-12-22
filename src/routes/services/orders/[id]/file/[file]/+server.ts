import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getEnv } from '#lib/server/util.ts';
import { getServiceOrder, unlocked } from '#lib/server/serviceorders.ts';

export const GET: RequestHandler = async ({ params, locals }) => {
	if (!locals.user) error(401);
	const env = getEnv();
	const o = await getServiceOrder(env.DB, params.id, locals.user.id);
	if (!o) error(404);
	const f = await env.DB.prepare('SELECT * FROM service_files WHERE id = ? AND order_id = ?').bind(params.file, o.id).first<{ side: string; round: number; r2_key: string; name: string; size: number }>();
	if (!f) error(404);
	if (f.side === 'seller' && locals.user.id === o.buyer_id && !(unlocked(o) && f.round === o.round)) error(403, 'Files unlock when the balance is paid.');
	const obj = await env.AUDIO.get(f.r2_key);
	if (!obj) error(404, 'File not found. Email hello@auxriot.com with your order number.');
	const name = f.name.replace(/[^\w\-. ]+/g, '') || 'file';
	return new Response(obj.body as unknown as ReadableStream, {
		headers: { 'content-type': 'application/octet-stream', 'content-disposition': `attachment; filename="${name}"`, 'cache-control': 'private, no-store', 'content-length': String(obj.size) }
	});
};
