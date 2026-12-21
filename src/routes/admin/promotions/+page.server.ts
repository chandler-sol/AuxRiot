import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { getEnv, newId } from '#lib/server/util.ts';
import { logAction, requireAdmin } from '#lib/server/mod.ts';
import { easternDayEnd, easternDayStart, KINDS, MAX_BONUS, MAX_MULTIPLIER, type Campaign, type CampaignKind } from '#lib/server/campaigns.ts';

/** Scheduled promotions: credit boosts and signup bonuses (Battle Credits only). */
export const load: PageServerLoad = async ({ locals }) => {
	requireAdmin(locals);
	const rows = await getEnv()
		.DB.prepare(
			`SELECT c.*, u.username AS creator,
			        (SELECT COUNT(*) FROM credit_ledger l WHERE l.reason = 'signup_bonus' AND l.ref = c.id) AS claims,
			        (SELECT COALESCE(SUM(amount), 0) FROM credit_ledger l WHERE l.reason = 'signup_bonus' AND l.ref = c.id) AS given
			 FROM campaigns c LEFT JOIN users u ON u.id = c.created_by ORDER BY c.starts_at DESC LIMIT 50`
		)
		.all<Campaign & { creator: string | null; claims: number; given: number }>();
	return { campaigns: rows.results, now: Date.now(), limits: { mult: MAX_MULTIPLIER, bonus: MAX_BONUS } };
};

export const actions: Actions = {
	create: async ({ request, locals }) => {
		const me = requireAdmin(locals);
		const f = await request.formData();
		const kind = String(f.get('kind')) as CampaignKind;
		const title = String(f.get('title') ?? '').trim().replace(/\s+/g, ' ').slice(0, 80);
		const tape = String(f.get('tape_text') ?? '').trim().replace(/\s+/g, ' ').slice(0, 60) || null;
		const startDay = String(f.get('start') ?? '');
		const endDay = String(f.get('end') ?? '');
		const multiplier = Number(f.get('multiplier'));
		const bonus = Math.trunc(Number(f.get('bonus')));
		const values = { kind, title, tape_text: tape ?? '', start: startDay, end: endDay, multiplier: f.get('multiplier'), bonus: f.get('bonus') };

		if (!KINDS.includes(kind)) return fail(400, { error: 'Pick a promotion type.', values });
		if (title.length < 3) return fail(400, { error: 'Give it a name people will see, like "Double credits week".', values });
		const now = Date.now();
		// Dates are whole days in US Eastern time: start at 12:00 a.m. on the first day, end at midnight after the last.
		const startsAt = startDay ? easternDayStart(startDay) : now;
		const endsAt = easternDayEnd(endDay);
		if (!Number.isFinite(startsAt) || !Number.isFinite(endsAt)) return fail(400, { error: 'Check the dates.', values });
		if (endsAt <= Math.max(startsAt, now)) return fail(400, { error: 'The last day has to be today or later, and after the first day.', values });
		if (kind === 'signup') {
			if (!(bonus >= 1 && bonus <= MAX_BONUS)) return fail(400, { error: `Signup bonus: 1 to ${MAX_BONUS} credits.`, values });
		} else if (!(multiplier > 1 && multiplier <= MAX_MULTIPLIER)) {
			return fail(400, { error: `Boost: more than 1× and up to ${MAX_MULTIPLIER}×.`, values });
		}

		const id = newId();
		await getEnv()
			.DB.prepare(
				`INSERT INTO campaigns (id, kind, title, multiplier, bonus, tape_text, starts_at, ends_at, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
			)
			.bind(id, kind, title, kind === 'signup' ? 1 : Math.round(multiplier * 100) / 100, kind === 'signup' ? bonus : 0, tape, startsAt, endsAt, me.id, now)
			.run();
		await logAction(getEnv().DB, me, 'campaign.create', 'settings', id, `${kind}: ${title}`);
		return { ok: `Scheduled "${title}".` };
	},

	/** End a promotion now (or cancel one that hasn't started). Credits already given stay. */
	end: async ({ request, locals }) => {
		const me = requireAdmin(locals);
		const id = String((await request.formData()).get('id') ?? '');
		const db = getEnv().DB;
		const now = Date.now();
		const res = await db.prepare('UPDATE campaigns SET cancelled_at = ?, ends_at = MIN(ends_at, ?) WHERE id = ? AND cancelled_at IS NULL').bind(now, now, id).run();
		if (!res.meta.changes) return fail(400, { error: 'That promotion already ended.' });
		await logAction(db, me, 'campaign.end', 'settings', id, '');
		return { ok: 'Ended. Credits already given stay with people.' };
	}
};
