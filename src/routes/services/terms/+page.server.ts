import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { getEnv } from '#lib/server/util.ts';
import { servicesPayOpen } from '#lib/server/serviceorders.ts';

/** A draft until paid services open, so only admins see it before then. */
export const load: PageServerLoad = async ({ locals }) => {
	if (!locals.user?.isAdmin && !(await servicesPayOpen(getEnv().DB))) error(404);
	return {};
};
