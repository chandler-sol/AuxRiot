import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getEnv, newId } from '#lib/server/util.ts';
import { checkMagic } from '#lib/server/store.ts';
import { getServiceOrder, uploadSlot } from '#lib/server/serviceorders.ts';
import { PART_BYTES } from '#lib/store.ts';
import { MAX_ORDER_FILE_BYTES, MAX_ORDER_FILES } from '#lib/serviceorders.ts';

/** Chunked upload of private order files (same protocol as /api/store/upload). */
type Upload = { upload_id: string; order_id: string; side: string; r2_key: string; file_name: string; declared_size: number };

/** Where this person's next file goes, or an error if the order isn't taking files from them. */
async function slotFor(db: D1Database, orderId: string, userId: string) {
	const o = await getServiceOrder(db, orderId, userId);
	if (!o) error(404, 'Order not found');
	const slot = uploadSlot(o, userId);
	if (!slot) error(400, "This order isn't taking files from you right now.");
	const n = await db.prepare('SELECT COUNT(*) AS n FROM service_files WHERE order_id = ? AND side = ? AND round = ?').bind(o.id, slot.side, slot.round).first<{ n: number }>();
	if ((n?.n ?? 0) >= MAX_ORDER_FILES) error(400, `Up to ${MAX_ORDER_FILES} files. Zip them together instead.`);
	return { ...slot, id: o.id };
}
async function ownedUpload(db: D1Database, uploadId: string, userId: string) {
	const u = await db.prepare('SELECT * FROM service_uploads WHERE upload_id = ? AND user_id = ?').bind(uploadId, userId).first<Upload>();
	if (!u) error(404, 'Upload not found');
	return u;
}
const forget = (db: D1Database, id: string) => db.prepare('DELETE FROM service_uploads WHERE upload_id = ?').bind(id);

export const POST: RequestHandler = async ({ request, locals }) => {
	const user = locals.user;
	if (!user) error(401);
	const env = getEnv();
	const db = env.DB;
	const body = (await request.json()) as Record<string, unknown>;
	if (body.op === 'start') {
		const slot = await slotFor(db, String(body.listingId), user.id);
		const fileName = String(body.fileName ?? '').slice(-200);
		const size = Number(body.size);
		const ext = fileName.toLowerCase().split('.').pop() ?? '';
		if (!['wav', 'mp3', 'zip'].includes(ext)) return json({ error: 'Use WAV, MP3 or ZIP. Zip anything else first.' }, { status: 400 });
		if (!Number.isFinite(size) || size <= 0) return json({ error: 'That file looks empty.' }, { status: 400 });
		if (size > MAX_ORDER_FILE_BYTES) return json({ error: 'That file is over 2 GB.' }, { status: 400 });
		const key = `store/services/${slot.id}/${newId(10)}.${ext}`;
		const mpu = await env.AUDIO.createMultipartUpload(key);
		await db.prepare('INSERT INTO service_uploads (upload_id, order_id, user_id, side, r2_key, file_name, declared_size, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(mpu.uploadId, slot.id, user.id, slot.side, key, fileName, size, Date.now()).run();
		return json({ uploadId: mpu.uploadId, partBytes: PART_BYTES });
	}
	if (body.op === 'complete') {
		const up = await ownedUpload(db, String(body.uploadId), user.id);
		const slot = await slotFor(db, up.order_id, user.id);
		const parts = (Array.isArray(body.parts) ? body.parts : []) as { partNumber: number; etag: string }[];
		if (!parts.length) return json({ error: 'Nothing was uploaded.' }, { status: 400 });
		const obj = await env.AUDIO.resumeMultipartUpload(up.r2_key, up.upload_id).complete(parts.map((p) => ({ partNumber: Number(p.partNumber), etag: String(p.etag) })));
		if (obj.size !== up.declared_size) {
			await env.AUDIO.delete(up.r2_key);
			await forget(db, up.upload_id).run();
			return json({ error: 'Upload was incomplete. Try again.' }, { status: 400 });
		}
		await db.batch([
			db.prepare('INSERT INTO service_files (id, order_id, side, round, r2_key, name, size, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(newId(), slot.id, slot.side, slot.round, up.r2_key, up.file_name, obj.size, Date.now()),
			forget(db, up.upload_id)
		]);
		return json({ ok: true, size: obj.size, name: up.file_name });
	}
	if (body.op === 'abort') {
		const up = await ownedUpload(db, String(body.uploadId), user.id);
		await env.AUDIO.resumeMultipartUpload(up.r2_key, up.upload_id).abort().catch(() => {});
		await forget(db, up.upload_id).run();
		return json({ ok: true });
	}
	error(400, 'Unknown operation');
};

export const PUT: RequestHandler = async ({ request, locals, url }) => {
	if (!locals.user) error(401);
	const env = getEnv();
	const up = await ownedUpload(env.DB, url.searchParams.get('uploadId') ?? '', locals.user.id);
	const part = Number(url.searchParams.get('part'));
	if (!Number.isInteger(part) || part < 1 || part > 10000) error(400, 'Bad part number');
	const bytes = new Uint8Array(await request.arrayBuffer());
	if (bytes.byteLength === 0 || bytes.byteLength > PART_BYTES) error(400, 'Bad chunk size');
	const mpu = env.AUDIO.resumeMultipartUpload(up.r2_key, up.upload_id);
	if (part === 1 && !checkMagic(up.file_name.split('.').pop()!.toLowerCase(), bytes.subarray(0, 16))) {
		await mpu.abort().catch(() => {});
		await forget(env.DB, up.upload_id).run();
		return json({ error: "That isn't a real WAV, MP3 or ZIP file." }, { status: 400 });
	}
	const res = await mpu.uploadPart(part, bytes);
	return json({ partNumber: res.partNumber, etag: res.etag });
};
