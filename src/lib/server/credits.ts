/**
 * Battle Credits (earned only for now). Credits never cash out and can't be
 * transferred. Payout rules guard against farming: a battle only pays when it
 * had enough counted (non-discounted) votes, battles between linked accounts
 * never pay, and each producer earns from at most DAILY_CAP battles per day.
 */
import { newId, DAY } from './util.ts';
import { sharedSignals } from './battles.ts';
import { formatOf } from '../battleformat.ts';
import { notify } from './notifications.ts';
import { getNumberSetting, JUDGE_ROUND_CAP_KEY } from './settings.ts';
import { bookPromotion } from './promos.ts';
import { boostAt } from './campaigns.ts';

export const CREDITS = {
	win: 100,
	loss: 25,
	tie: 50,
	promoPrice: 250, // one promo slot booking
	promoHours: 3,
	dailyCap: 5,
	judge: 10, // per round judged with a counted vote
	judgeDailyCap: 30 // default rounds paid per day (admin setting judge_round_cap)
} as const;
export const MIN_VOTES_KEY = 'credits_min_votes';

export async function getMinVotes(db: D1Database) {
	const row = await db.prepare('SELECT value FROM settings WHERE key = ?').bind(MIN_VOTES_KEY).first<{ value: string }>();
	const n = Number(row?.value ?? 3);
	return Number.isFinite(n) && n >= 0 ? n : 3;
}

const recompute = (db: D1Database, userId: string) =>
	db
		.prepare('UPDATE users SET credits = (SELECT COALESCE(SUM(amount), 0) FROM credit_ledger WHERE user_id = ?) WHERE id = ?')
		.bind(userId, userId);

/** Record a credit change (idempotent per user+reason+ref). Returns true if it was new. */
export async function addCredits(db: D1Database, userId: string, amount: number, reason: string, ref: string, note = '', at = Date.now()) {
	const res = await db.batch([
		db
			.prepare('INSERT OR IGNORE INTO credit_ledger (id, user_id, amount, reason, ref, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
			.bind(newId(), userId, Math.trunc(amount), reason, ref, note.slice(0, 200), at),
		recompute(db, userId)
	]);
	return (res[0].meta.changes ?? 0) > 0;
}

/** Spend credits only if the balance covers it. Returns true on success. */
export async function spendCredits(db: D1Database, userId: string, amount: number, reason: string, ref: string, note = '') {
	const res = await db.batch([
		db
			.prepare(
				`INSERT INTO credit_ledger (id, user_id, amount, reason, ref, note, created_at)
				 SELECT ?, ?, ?, ?, ?, ?, ? WHERE (SELECT credits FROM users WHERE id = ?) >= ?`
			)
			.bind(newId(), userId, -Math.abs(amount), reason, ref, note.slice(0, 200), Date.now(), userId, Math.abs(amount)),
		recompute(db, userId)
	]);
	return (res[0].meta.changes ?? 0) > 0;
}

export type AwardOutcome = { userId: string; amount: number; awarded: boolean; reason?: string };

/**
 * Pay out a finished battle from its battle_outcomes rows. Safe to call more
 * than once (the ledger's unique key stops double payouts), which is how the
 * backfill of older battles works too.
 */
export async function awardBattle(db: D1Database, battleId: string, minVotes?: number): Promise<AwardOutcome[]> {
	const rows = await db
		.prepare('SELECT user_id, outcome, counted_votes, closed_at FROM battle_outcomes WHERE battle_id = ?')
		.bind(battleId)
		.all<{ user_id: string; outcome: 'win' | 'loss' | 'tie'; counted_votes: number; closed_at: number }>();
	if (rows.results.length !== 2) return [];
	const min = minVotes ?? (await getMinVotes(db));
	const [p1, p2] = rows.results;
	if (p1.counted_votes < min) return rows.results.map((r) => ({ userId: r.user_id, amount: 0, awarded: false, reason: 'not_enough_votes' }));
	// Battles between accounts on the same device never pay (stops farming wins/losses with an alt).
	const linked = await sharedSignals(db, p1.user_id, [p2.user_id, p2.user_id]);
	if (linked.device) return rows.results.map((r) => ({ userId: r.user_id, amount: 0, awarded: false, reason: 'linked_accounts' }));

	// Best of 3 pays double, best of 5 triple (still one battle toward the daily cap).
	const fmt = await db.prepare('SELECT rounds FROM battles WHERE id = ?').bind(battleId).first<{ rounds: number }>();
	const mult = formatOf(fmt?.rounds).multiplier;
	const out: AwardOutcome[] = [];
	for (const r of rows.results) {
		const boost = await boostAt(db, 'battles', r.closed_at);
		const amount = Math.round(CREDITS[r.outcome] * mult * boost.mult);
		const earnedThatDay = await db
			.prepare(
				`SELECT COUNT(*) AS n FROM credit_ledger
				 WHERE user_id = ? AND reason LIKE 'battle_%' AND ref != ? AND created_at > ? AND created_at <= ?`
			)
			.bind(r.user_id, battleId, r.closed_at - DAY, r.closed_at)
			.first<{ n: number }>();
		if ((earnedThatDay?.n ?? 0) >= CREDITS.dailyCap) {
			out.push({ userId: r.user_id, amount: 0, awarded: false, reason: 'daily_cap' });
			continue;
		}
		const isNew = await addCredits(db, r.user_id, amount, `battle_${r.outcome}`, battleId, boost.title ? `${boost.mult}× ${boost.title}` : '', r.closed_at);
		out.push({ userId: r.user_id, amount, awarded: isNew });
	}
	return out;
}

/** Pay out every finished battle that hasn't been paid yet (oldest first). */
export async function backfillCredits(db: D1Database) {
	const min = await getMinVotes(db);
	const battles = await db
		.prepare(
			`SELECT o.battle_id FROM battle_outcomes o
			 WHERE NOT EXISTS (SELECT 1 FROM credit_ledger l WHERE l.ref = o.battle_id AND l.reason LIKE 'battle_%')
			 GROUP BY o.battle_id ORDER BY MIN(o.closed_at) ASC LIMIT 200`
		)
		.all<{ battle_id: string }>();
	let paidBattles = 0;
	let credits = 0;
	for (const { battle_id } of battles.results) {
		const res = await awardBattle(db, battle_id, min);
		const paid = res.filter((r) => r.awarded);
		if (paid.length) paidBattles++;
		credits += paid.reduce((s, r) => s + r.amount, 0);
	}
	return { checked: battles.results.length, paidBattles, credits };
}

/** Spend credits on a promo slot; refunds automatically if no slot can be booked. */
export async function buyPromotion(db: D1Database, userId: string, battleId: string) {
	const hours = CREDITS.promoHours;
	const cost = CREDITS.promoPrice;
	const attempt = newId();
	if (!(await spendCredits(db, userId, cost, 'promo_spend', attempt, `${hours}h promo for battle ${battleId}`))) {
		return { ok: false as const, error: `That costs ${cost.toLocaleString()} credits — you don't have enough yet.` };
	}
	const res = await bookPromotion(db, { battleId, bookedBy: userId, hours, source: 'credits' });
	if (!res.ok) {
		await addCredits(db, userId, cost, 'promo_refund', attempt, 'Booking failed — refunded');
		return { ok: false as const, error: `${res.error} Your credits were refunded.` };
	}
	await db.prepare("UPDATE credit_ledger SET note = ? WHERE user_id = ? AND reason = 'promo_spend' AND ref = ?").bind(`${hours}h promo — slot ${res.slot}`, userId, attempt).run();
	return { ok: true as const, slot: res.slot, startsAt: res.startsAt, endsAt: res.endsAt, startsNow: res.startsNow, cost };
}

/** How many more judged rounds this voter can be paid for in the 24h before `at`. */
async function judgeRoundsLeft(db: D1Database, userId: string, excludeRef: string, at: number) {
	const cap = await getNumberSetting(db, JUDGE_ROUND_CAP_KEY, CREDITS.judgeDailyCap);
	const used = await db
		.prepare(`SELECT COALESCE(SUM(amount), 0) AS paid FROM credit_ledger WHERE user_id = ? AND reason = 'judge_reward' AND ref != ? AND created_at > ? AND created_at <= ?`)
		.bind(userId, excludeRef, at - DAY, at)
		.first<{ paid: number }>();
	return Math.max(0, cap - Math.round((used?.paid ?? 0) / CREDITS.judge));
}

/**
 * Pay voters who judged this battle: +10 per round (a best of 5 is 5 rounds).
 * Runs at close, so it only pays ballots that still count after every fair-play
 * check and moderator override (weight > 0, voter not shadowbanned or suspended).
 * Idempotent per voter per battle, capped at the daily judged-rounds limit.
 */
export async function awardJudges(db: D1Database, battleId: string) {
	const b = await db
		.prepare(`SELECT title, creator_id, challenger_id, rounds, (SELECT MAX(closed_at) FROM battle_outcomes WHERE battle_id = ?) AS closed_at FROM battles WHERE id = ? AND status = 'closed'`)
		.bind(battleId, battleId)
		.first<{ title: string; creator_id: string; challenger_id: string; rounds: number; closed_at: number | null }>();
	if (!b) return 0;
	const closedAt = b.closed_at ?? Date.now();
	const voters = await db
		.prepare(
			`SELECT v.voter_id FROM votes v JOIN users u ON u.id = v.voter_id
			 WHERE v.battle_id = ? AND v.weight > 0 AND u.shadowbanned = 0 AND u.suspended_at IS NULL
			   AND v.voter_id NOT IN (?, ?)`
		)
		.bind(battleId, b.creator_id, b.challenger_id)
		.all<{ voter_id: string }>();
	const boost = await boostAt(db, 'judging', closedAt);
	let paid = 0;
	for (const { voter_id } of voters.results) {
		const rounds = Math.min(b.rounds || 1, await judgeRoundsLeft(db, voter_id, battleId, closedAt));
		if (rounds <= 0) continue;
		const amount = Math.round(CREDITS.judge * rounds * boost.mult);
		if (await addCredits(db, voter_id, amount, 'judge_reward', battleId, boost.title ? `${boost.mult}× ${boost.title}` : '', closedAt)) {
			paid++;
			await notify(db, { userId: voter_id, kind: 'judge_credits', text: `+${amount} credits for judging "${b.title}". Results are in.`, url: `/battles/${battleId}` }).catch(() => {});
		}
	}
	return paid;
}

/** Overtime-round judges: +10 each for counted ballots on that round. */
export async function awardOtJudges(db: D1Database, battleId: string, otRound: number) {
	const b = await db.prepare('SELECT title, creator_id, challenger_id FROM battles WHERE id = ?').bind(battleId).first<{ title: string; creator_id: string; challenger_id: string }>();
	if (!b) return 0;
	const now = Date.now();
	const ref = `${battleId}:ot`;
	const boost = await boostAt(db, 'judging', now);
	const voters = await db
		.prepare(
			`SELECT rv.voter_id FROM round_votes rv JOIN users u ON u.id = rv.voter_id
			 WHERE rv.battle_id = ? AND rv.round = ? AND rv.weight > 0 AND u.shadowbanned = 0 AND u.suspended_at IS NULL AND rv.voter_id NOT IN (?, ?)`
		)
		.bind(battleId, otRound, b.creator_id, b.challenger_id)
		.all<{ voter_id: string }>();
	let paid = 0;
	for (const { voter_id } of voters.results) {
		if ((await judgeRoundsLeft(db, voter_id, ref, now)) <= 0) continue;
		const amount = Math.round(CREDITS.judge * boost.mult);
		if (await addCredits(db, voter_id, amount, 'judge_reward', ref, boost.title ? `Overtime round · ${boost.mult}× ${boost.title}` : 'Overtime round', now)) {
			paid++;
			await notify(db, { userId: voter_id, kind: 'judge_credits', text: `+${amount} credits for judging the overtime round of "${b.title}".`, url: `/battles/${battleId}` }).catch(() => {});
		}
	}
	return paid;
}
