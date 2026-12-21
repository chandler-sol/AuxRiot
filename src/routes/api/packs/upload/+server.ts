import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getEnv, newId } from '#lib/server/util.ts';
import { checkMagic } from '#lib/server/store.ts';
import { canUsePacks, type PackRow } from '#lib/server/packs.ts';
import { PART_BYTES } from '#lib/store.ts';
import { MAX_ZIP_BYTES } from '#lib/packs.ts';

/** Chunked upload of a pack's private ZIP into R2 (same protocol as /api/store/upload). */
type Upload = { upload_id: string; pack_id: string; r2_key: string; file_name: string; declared_size: number };

async function editablePack(db: D1Database, id: string, userId: string) {
	const p = await db.prepare('SELECT * FROM packs WHERE id = ? AND seller_id = ?').bind(id, userId).first<PackRow>();
	if (!p) error(404, 'Pack not found');
	if (p.status === 'removed') error(400, "This pack can't be changed anymore.");
	if (p.status === 'listed') error(400, 'Take the pack off the store to change its ZIP, then sign it again.');
	return p;
}
async function ownedUpload(db: D1Database, uploadId: string, userId: string) {
	const u = await db.prepare('SELECT x.* FROM pack_uploads x JOIN packs p ON p.id = x.pack_id WHERE x.upload_id = ? AND p.seller_id = ?').bind(uploadId, userId).first<Upload>();
	if (!u) error(404, 'Upload not found');
	return u;
}
const forget = (db: D1Database, id: string) => db.prepare('DELETE FROM pack_uploads WHERE upload_id = ?').bind(id);

export const POST: RequestHandler = async ({ request, locals }) => {
	const user = locals.user;
	if (!user) error(401);
	const env = getEnv();
	const db = env.DB;
	if (!(await canUsePacks(db, user))) error(404);
	const body = (await request.json()) as Record<string, unknown>;

	if (body.op === 'start') {
		const pack = await editablePack(db, String(body.listingId), user.id);
		const fileName = String(body.fileName ?? '').slice(0, 200);
		const size = Number(body.size);
		if (!fileName.toLowerCase().endsWith('.zip')) return json({ error: 'Zip your pack into one .zip file.' }, { status: 400 });
		if (!Number.isFinite(size) || size <= 0) return json({ error: 'That file looks empty.' }, { status: 400 });
		if (size > MAX_ZIP_BYTES) return json({ error: 'That ZIP is over 2 GB.' }, { status: 400 });
		const key = `store/packs/${pack.id}/${newId(10)}.zip`;
		const mpu = await env.AUDIO.createMultipartUpload(key, { httpMetadata: { contentType: 'application/zip' } });
		await db.prepare('INSERT INTO pack_uploads (upload_id, pack_id, r2_key, file_name, declared_size, created_at) VALUES (?, ?, ?, ?, ?, ?)').bind(mpu.uploadId, pack.id, key, fileName, size, Date.now()).run();
		return json({ uploadId: mpu.uploadId, partBytes: PART_BYTES });
	}
	if (body.op === 'complete') {
		const up = await ownedUpload(db, String(body.uploadId), user.id);
		const pack = await editablePack(db, up.pack_id, user.id);
		const parts = (Array.isArray(body.parts) ? body.parts : []) as { partNumber: number; etag: string }[];
		if (!parts.length) return json({ error: 'Nothing was uploaded.' }, { status: 400 });
		const obj = await env.AUDIO.resumeMultipartUpload(up.r2_key, up.upload_id).complete(parts.map((p) => ({ partNumber: Number(p.partNumber), etag: String(p.etag) })));
		if (obj.size !== up.declared_size) {
			await env.AUDIO.delete(up.r2_key);
			await forget(db, up.upload_id).run();
			return json({ error: 'Upload was incomplete. Try again.' }, { status: 400 });
		}
		await db.batch([
			db.prepare('UPDATE packs SET zip_key = ?, zip_name = ?, zip_size = ?, signed_at = NULL, updated_at = ? WHERE id = ?').bind(up.r2_key, up.file_name, obj.size, Date.now(), pack.id),
			forget(db, up.upload_id)
		]);
		// Earlier buyers keep the exact ZIP they licensed; only delete one nobody ordered.
		if (pack.zip_key && !(await db.prepare('SELECT 1 FROM pack_orders WHERE zip_key = ? LIMIT 1').bind(pack.zip_key).first())) await env.AUDIO.delete(pack.zip_key);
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
	if (part === 1 && !checkMagic('zip', bytes.subarray(0, 16))) {
		await mpu.abort().catch(() => {});
		await forget(env.DB, up.upload_id).run();
		return json({ error: "That isn't a real .zip file." }, { status: 400 });
	}
	const res = await mpu.uploadPart(part, bytes);
	return json({ partNumber: res.partNumber, etag: res.etag });
};
