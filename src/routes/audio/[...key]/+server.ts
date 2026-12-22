import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getEnv } from '#lib/server/util.ts';
import { streamAudio } from '#lib/server/streamaudio.ts';

export const GET: RequestHandler = async ({ params, request, platform }) => {
	if (!/^beats\/[A-Za-z0-9_-]+\.mp3$/.test(params.key)) error(404);
	return streamAudio(getEnv(platform).AUDIO, params.key, request, 'public, max-age=31536000, immutable');
};
