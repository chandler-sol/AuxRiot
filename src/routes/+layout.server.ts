import type { LayoutServerLoad } from './$types';

import { getEnv } from '#lib/server/util.ts';
import { unreadThreads } from '#lib/server/messages.ts';
import { unfinishedBallots } from '#lib/server/multibeat.ts';
import { unreadNotifications } from '#lib/server/notifications.ts';
import { TERMS_VERSION } from '#lib/server/acceptances.ts';
import { currentAnnouncement, tapeLines } from '#lib/server/announcements.ts';
import { campaignTape } from '#lib/server/campaigns.ts';
import { canUsePacks } from '#lib/server/packs.ts';
import { consentRequired, countryOf, VIEW_CONSENT_COOKIE } from '#lib/server/consent.ts';

export const load: LayoutServerLoad = async ({ locals, depends, cookies, request }) => {
	// The thread page invalidates this after marking a conversation read, so the badge clears.
	depends('app:unread');
	depends('app:notes');
	return {
		// Sound packs stay hidden (except to admins) until they're opened in Admin > Packs.
		packsOn: await canUsePacks(getEnv().DB, locals.user),
		unread: locals.user ? await unreadThreads(getEnv().DB, locals.user.id) : 0,
		notes: locals.user ? await unreadNotifications(getEnv().DB, locals.user.id) : 0,
		beta: getEnv().ENVIRONMENT === 'beta',
		// Ask about view counting once, only where the law needs permission.
		// One on-site announcement at a time; dismissed ones never come back.
		announcement: await currentAnnouncement(getEnv().DB, locals.user?.id ?? null, cookies),
		// Announcement lines that also run on the scrolling tape.
		tapeNews: [...(await campaignTape(getEnv().DB)), ...(await tapeLines(getEnv().DB, !!locals.user))].slice(0, 4),
		askViewConsent: consentRequired(countryOf(request)) && !cookies.get(VIEW_CONSENT_COOKIE),
		// Beta test lab: an admin is browsing as a test producer and can switch back.
		seedReturn: getEnv().ENVIRONMENT === 'beta' && !!cookies.get('seed_return'),
		// Started-but-unfinished multi-beat ballots, for the "finish judging" bar.
		ballots: locals.user ? await unfinishedBallots(getEnv().DB, locals.user.id) : [],
		// Material Terms/Privacy change since they last accepted: show the review notice.
		termsUpdate: locals.user
			? (await getEnv().DB.prepare('SELECT terms_version FROM users WHERE id = ?').bind(locals.user.id).first<{ terms_version: string | null }>())?.terms_version !== TERMS_VERSION
			: false,
		user: locals.user
			? { id: locals.user.id, username: locals.user.username, isAdmin: locals.user.isAdmin, isMod: locals.user.isMod, emailVerified: locals.user.emailVerified, credits: locals.user.credits, avatarKey: locals.user.avatarKey, color: locals.user.color }
			: null
	};
};
