import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { getEnv } from '#lib/server/util.ts';
import { canUsePacks } from '#lib/server/packs.ts';

/** A draft until packs open, so it stays hidden with them. */
export const load: PageServerLoad = async ({ locals }) => {
	if (!(await canUsePacks(getEnv().DB, locals.user))) error(404);
	return {};
};
