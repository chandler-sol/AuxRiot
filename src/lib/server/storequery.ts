import { splitTags } from '#lib/genres.ts';
import { buyOpen, STORE_DOCS_VERSION } from './store.ts';

/** Public listing card data (store page and storefronts). Never includes private file keys. */
export interface StoreItem {
	id: string;
	battleId: string | null;
	title: string;
	seller: { username: string; avatarKey: string | null; color: string | null };
	status: string;
	priceCents: number;
	stemsPriceCents: number | null;
	hasStems: boolean;
	bpm: number | null;
	musicKey: string | null;
	genre: string | null;
	moods: string[];
	subgenres: string[];
	format: string | null;
	tagged: boolean;
	battleStatus: string;
	buyOpen: boolean;
	won: boolean | null;
	/** Came from a battle (false = a standalone beat that didn't battle). */
	battled: boolean;
	preview: { src: string; peaks: number[]; durationMs: number };
	/** Battle entries play a 30s taste; standalone previews are already cut to the producer's choice. */
	previewSeconds: number | null;
	/** What the public preview is, in words (stays up after the sale). */
	previewLabel: string;
	color: string;
	soldAt: number | null;
	sellerId: string;
	/** Producer finished Stripe onboarding (checkout needs it). */
	sellerPayouts: boolean;
	/** The producer signed this listing under the current license. */
	signedCurrent: boolean;
	/** Someone is mid-checkout on this exclusive until then. */
	heldUntil: number | null;
	heldBy: string | null;
	round: number;
	rounds: number;
	/** Filled in by withBuy() for the viewer. */
	buy?: BuyState;
}

/** Can this viewer buy it right now? Used to decide between a Buy button and a status chip. */
export function buyState(item: StoreItem, checkoutLive: boolean, viewerId: string | null): BuyState {
	// Paid but not yet delivered: reserved for that buyer (Store Terms §2).
	if (item.status === 'sold') return item.soldAt ? 'sold' : 'reserved';
	if (!item.buyOpen) return 'after';
	if (viewerId && viewerId === item.sellerId) return 'mine';
	if (!checkoutLive) return 'soon';
	if (!item.sellerPayouts || !item.signedCurrent) return 'unavailable';
	if (item.heldUntil && item.heldBy !== viewerId) return 'held';
	return 'buy';
}
export type BuyState = 'sold' | 'reserved' | 'after' | 'mine' | 'soon' | 'unavailable' | 'held' | 'buy';

export const withBuy = (items: StoreItem[], live: boolean, viewerId: string | null) => items.map((i) => ({ ...i, buy: buyState(i, live, viewerId) as BuyState }));

export const ITEM_SELECT = `
	SELECT l.id, l.battle_id, l.status, l.price_cents, l.stems_price_cents, l.stems_key IS NOT NULL AS has_stems, l.bpm, l.music_key, l.genre,
	       l.moods, l.subgenres, l.file_format, l.tagged, l.sold_at, l.created_at, l.seller_id,
	       COALESCE(l.title, b.title) AS title, b.status AS battle_status, b.winner_id, b.creator_id, b.color_a, b.color_b,
	       u.username, u.avatar_key, u.color, u.payouts_enabled AS seller_payouts, l.held_until, l.held_by, l.license_version, l.producer_signed_at,
	       e.audio_key, e.peaks, e.duration_ms, e.slot, COALESCE(e.round, 1) AS round, COALESCE(b.rounds, 1) AS rounds,
	       l.preview_key, l.preview_peaks, l.preview_duration_ms, l.preview_mode
	FROM listings l
	LEFT JOIN battles b ON b.id = l.battle_id
	JOIN users u ON u.id = l.seller_id
	LEFT JOIN entries e ON e.id = l.entry_id`;

type Row = {
	id: string; battle_id: string | null; status: string; price_cents: number; stems_price_cents: number | null; has_stems: number; bpm: number | null;
	music_key: string | null; genre: string | null; moods: string; subgenres: string; file_format: string | null; tagged: number; sold_at: number | null; created_at: number;
	seller_id: string; title: string; battle_status: string; winner_id: string | null; creator_id: string; color_a: string | null; color_b: string | null;
	username: string; avatar_key: string | null; color: string | null; audio_key: string | null; peaks: string | null; duration_ms: number | null; slot: number | null;
	preview_key: string | null; preview_peaks: string | null; preview_duration_ms: number | null; preview_mode: string | null;
	seller_payouts: number; held_until: number | null; held_by: string | null; round: number; rounds: number;
	license_version: string | null; producer_signed_at: number | null;
};

export function toItem(r: Row): StoreItem {
	return {
		id: r.id,
		battleId: r.battle_id,
		title: r.title,
		seller: { username: r.username, avatarKey: r.avatar_key, color: r.color },
		status: r.status,
		priceCents: r.price_cents,
		stemsPriceCents: r.has_stems ? r.stems_price_cents : null,
		hasStems: !!r.has_stems && !!r.stems_price_cents,
		bpm: r.bpm,
		musicKey: r.music_key,
		genre: r.genre,
		subgenres: splitTags(r.subgenres),
		moods: r.moods ? r.moods.split(',') : [],
		format: r.file_format,
		tagged: !!r.tagged,
		battleStatus: r.battle_status,
		// A standalone beat has no battle to wait for.
		buyOpen: r.battle_id ? buyOpen(r.battle_status) : true,
		won: r.battle_id && r.battle_status === 'closed' ? r.winner_id === r.seller_id : null,
		battled: !!r.battle_id,
		preview: r.audio_key
			? { src: `/audio/${r.audio_key}`, peaks: JSON.parse(r.peaks ?? '[]') as number[], durationMs: r.duration_ms ?? 0 }
			: { src: `/audio/${r.preview_key}`, peaks: JSON.parse(r.preview_peaks ?? '[]') as number[], durationMs: r.preview_duration_ms ?? 0 },
		previewSeconds: r.audio_key ? 30 : null,
		previewLabel: r.audio_key ? 'Battle entry (up to 2:00)' : ({ '30': '0:30 preview', '60': '1:00 preview', '120': '2:00 preview', full: 'Full beat' } as Record<string, string>)[r.preview_mode ?? ''] ?? 'Preview',
		color: (r.slot === 0 ? r.color_a : r.slot === 1 ? r.color_b : null) ?? '#ff3d7f',
		soldAt: r.sold_at,
		sellerId: r.seller_id,
		sellerPayouts: !!r.seller_payouts,
		signedCurrent: !!r.producer_signed_at && r.license_version === STORE_DOCS_VERSION,
		heldUntil: r.held_until && r.held_until > Date.now() ? r.held_until : null,
		heldBy: r.held_by,
		round: r.round,
		rounds: r.rounds
	};
}

export type { Row as ItemRow };
