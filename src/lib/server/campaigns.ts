/**
 * Scheduled promotions: credit boosts for battles or judging, and signup bonuses.
 * Everything here pays Battle Credits only (no cash value). Boosts apply by the time
 * the credits were earned (battle close time), so a battle that closes inside the
 * window gets the boost even if it was paid out a little later.
 */
import { addCredits } from './credits.ts';
import { notify } from './notifications.ts';

export type CampaignKind = 'battles' | 'judging' | 'signup';
export const KINDS: CampaignKind[] = ['battles', 'judging', 'signup'];
export const MAX_MULTIPLIER = 5;
export const MAX_BONUS = 1000;
/** A new account has this long after signing up to confirm its email and still get the bonus. */
export const SIGNUP_CLAIM_MS = 7 * 86_400_000;

export interface Campaign {
	id: string;
	kind: CampaignKind;
	title: string;
	multiplier: number;
	bonus: number;
	tape_text: string | null;
	starts_at: number;
	ends_at: number;
	cancelled_at: number | null;
}

// Ending one early moves ends_at to that moment, so credits earned before then still count.
const LIVE = 'starts_at <= ? AND ends_at > ?';

/** The strongest boost running at time `at` for battles or judging (1 when none). */
export async function boostAt(db: D1Database, kind: 'battles' | 'judging', at: number): Promise<{ mult: number; title: string | null }> {
	const row = await db
		.prepare(`SELECT multiplier, title FROM campaigns WHERE kind = ? AND ${LIVE} ORDER BY multiplier DESC LIMIT 1`)
		.bind(kind, at, at)
		.first<{ multiplier: number; title: string }>();
	if (!row || !(row.multiplier > 1)) return { mult: 1, title: null };
	return { mult: Math.min(row.multiplier, MAX_MULTIPLIER), title: row.title };
}

/** Promotions running now (for /credits and the scrolling bar). */
export async function liveCampaigns(db: D1Database, now = Date.now()) {
	const rows = await db.prepare(`SELECT * FROM campaigns WHERE ${LIVE} ORDER BY ends_at ASC LIMIT 10`).bind(now, now).all<Campaign>();
	return rows.results;
}

export async function campaignTape(db: D1Database, now = Date.now()) {
	return (await liveCampaigns(db, now)).map((c) => c.tape_text).filter((t): t is string => !!t);
}

/**
 * Give a newly confirmed account its signup bonus: the account must have been created while a
 * signup campaign ran, and confirmed within SIGNUP_CLAIM_MS. Safe to call more than once.
 */
export async function grantSignupBonus(db: D1Database, userId: string) {
	const u = await db.prepare('SELECT created_at, email_verified_at FROM users WHERE id = ?').bind(userId).first<{ created_at: number; email_verified_at: number | null }>();
	if (!u?.email_verified_at || u.email_verified_at - u.created_at > SIGNUP_CLAIM_MS) return 0;
	const c = await db
		.prepare(`SELECT id, title, bonus FROM campaigns WHERE kind = 'signup' AND ${LIVE} ORDER BY bonus DESC LIMIT 1`)
		.bind(u.created_at, u.created_at)
		.first<{ id: string; title: string; bonus: number }>();
	if (!c || c.bonus <= 0) return 0;
	// One bonus per device: an alt on a device that already claimed this promotion gets nothing.
	const sameDevice = await db
		.prepare(
			`SELECT 1 FROM user_signals a JOIN user_signals b ON b.kind = 'device' AND b.value_hash = a.value_hash AND b.user_id != a.user_id
			 JOIN credit_ledger l ON l.user_id = b.user_id AND l.reason = 'signup_bonus' AND l.ref = ?
			 WHERE a.user_id = ? AND a.kind = 'device' LIMIT 1`
		)
		.bind(c.id, userId)
		.first();
	if (sameDevice) return 0;
	const amount = Math.min(c.bonus, MAX_BONUS);
	if (!(await addCredits(db, userId, amount, 'signup_bonus', c.id, c.title))) return 0;
	await notify(db, { userId, kind: 'signup_bonus', text: `+${amount} credits: ${c.title}. Welcome to AuxRiot!`, url: '/credits' }).catch(() => {});
	return amount;
}

/** Midnight at the start of a YYYY-MM-DD day in US Eastern time, as epoch ms. */
export function easternDayStart(ymd: string): number {
	const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
	if (!m) return NaN;
	const utcGuess = Date.UTC(+m[1], +m[2] - 1, +m[3], 5); // 00:00 EST
	// Find the real offset for that date (EST -5 or EDT -4).
	const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', hourCycle: 'h23' }).formatToParts(new Date(utcGuess));
	const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? 0);
	return utcGuess - hour * 3_600_000;
}

/** Midnight after a YYYY-MM-DD day in US Eastern time (right on 23- and 25-hour days too). */
export const easternDayEnd = (ymd: string) => {
	const t = Date.parse(`${ymd}T00:00:00Z`);
	return Number.isFinite(t) ? easternDayStart(new Date(t + 86_400_000).toISOString().slice(0, 10)) : NaN;
};

/** YYYY-MM-DD for an epoch ms in US Eastern time. */
export const easternYmd = (t: number) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(t));
