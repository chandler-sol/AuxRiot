import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getEnv } from '#lib/server/util.ts';
import { getServiceOrder } from '#lib/server/serviceorders.ts';
import { streamAudio } from '#lib/server/streamaudio.ts';

/** The delivery preview: only the two people on the order. The buyer hears it once it's delivered. */
export const GET: RequestHandler = async ({ params, locals, request }) => {
	if (!locals.user) error(401);
	const o = await getServiceOrder(getEnv().DB, params.id, locals.user.id);
	if (!o?.preview_key || (o.buyer_id === locals.user.id && o.preview_round > o.round)) error(404);
	return streamAudio(getEnv().AUDIO, o.preview_key, request, 'private, no-store');
};
