/** Sound pack rules shared by the browser and the server (no server-only imports). */
import { safe } from './license.ts';

export const PACK_KINDS = [
	{ key: 'loops', label: 'Loop pack' },
	{ key: 'drums', label: 'Drum kit' },
	{ key: 'mixed', label: 'Loops + drums' }
] as const;
export type PackKind = (typeof PACK_KINDS)[number]['key'];
export const kindLabel = (k: string) => PACK_KINDS.find((x) => x.key === k)?.label ?? 'Sound pack';

/** Bump on a material change to pack-license.md: listed packs need signing again. */
export const PACK_LICENSE_VERSION = '2026-12-21-p1';
export const MAX_SOUNDS = 6;
export const DEMO_SECONDS = 120;
export const SOUND_SECONDS = 20;
export const MIN_PACK_CENTS = 200;
export const MAX_ZIP_BYTES = 2 * 1024 * 1024 * 1024;
export const MAX_FREE_ZIP_BYTES = 500 * 1024 * 1024;

export const PACK_SELLER_ITEMS = [
	'I made these sounds, or I have written permission to license them this way. Nothing in the pack is copied from another pack, a sample library or a recording that doesn’t allow resale as sounds.',
	'I understand a pack can be sold to many buyers, and each buyer keeps their license for good, even if I later change the pack or take it down.',
	'The cover, demo, contents list and showcased sounds honestly describe the ZIP buyers download.',
	'I agree to the Store Terms and to license this pack under the Sound Pack License, including the credit choice I made.'
];

export const packBuyerStatement = (title: string, total: string | null) =>
	`I am 18 or older and agree to the Store Terms and Sound Pack License for "${title}". I understand it is non-exclusive, and that once I start the download, refunds are only for files that are broken, missing or not as described.${total ? ` By selecting ‘Agree and pay ${total}’ I sign this order electronically.` : ''}`;

export type PackLicenseFields = {
	seller: string | null; sellerCredit: string; creditRequired: boolean; buyer: string | null; title: string; packId: string; version: number;
	orderId: string | null; priceCents: number; paidAt: number | null; file: string; licenseVersion: string;
};

export function fillPackLicense(doc: string, f: PackLicenseFields) {
	const pending = (s: string) => `*${s}*`;
	const fill: Record<string, string> = {
		seller: safe(f.seller) || pending('pack maker'),
		buyer: safe(f.buyer) || pending('your full legal name'),
		pack: `${safe(f.title)} (ID ${safe(f.packId)}, version ${f.version})`,
		files: safe(f.file),
		price: f.priceCents ? `US $${(f.priceCents / 100).toFixed(2)}, excluding tax` : 'Free',
		order: f.orderId ? `order ${safe(f.orderId)}` : pending('order ID assigned at checkout'),
		date: f.paidAt ? new Date(f.paidAt).toLocaleDateString('en-US', { timeZone: 'America/New_York', year: 'numeric', month: 'long', day: 'numeric' }) : pending('order date'),
		version: safe(f.licenseVersion),
		credit_rule: f.creditRequired
			? `**Credit required.** Credit “${safe(f.sellerCredit)}” in the release credits or metadata wherever the service supports it.`
			: '**No credit needed.** A shout-out is welcome, never required.'
	};
	return doc.replace(/\{(\w+)\}/g, (m, k: string) => fill[k] ?? m);
}
