import { notify } from './notifications.ts';
import { STORE_DOCS_VERSION } from './store.ts';

/**
 * New store terms pause every listed beat until its producer signs again, so tell each of
 * them once per version. The settings row is claimed first: two crons can't both send.
 */
export async function remindResign(db: D1Database) {
	const key = `resign_notice:${STORE_DOCS_VERSION}`;
	const claimed = await db.prepare(`INSERT OR IGNORE INTO settings (key, value, updated_at, updated_by) VALUES (?, '1', ?, 'system')`).bind(key, Date.now()).run();
	if (!claimed.meta.changes) return;
	const rows = await db
		.prepare(`SELECT seller_id, COUNT(*) AS n, MIN(id) AS id, MIN(battle_id) AS battle_id FROM listings WHERE status = 'listed' AND COALESCE(license_version, '') != ? GROUP BY seller_id`)
		.bind(STORE_DOCS_VERSION)
		.all<{ seller_id: string; n: number; id: string; battle_id: string | null }>();
	for (const r of rows.results)
		await notify(db, {
			userId: r.seller_id, kind: 'listing_question', url: `/store/${r.id}`,
			text: `The store terms were updated. Sign ${r.n === 1 ? 'your listed beat' : `your ${r.n} listed beats`} again so buyers can check out. Open the beat's sell page to review and sign.`
		}).catch((e) => console.error('[cron] resign notice', e));
}
