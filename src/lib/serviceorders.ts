/** Service order rules shared by the browser and the server (no server-only imports). */
import { PROCESSING } from './store.ts';

export const SERVICE_TERMS_VERSION = '2026-12-22-s1';
export const MIN_SERVICE_CENTS = 2000;
export const MAX_SERVICE_CENTS = 50_000; // low for launch: we carry the dispute losses
export const QUOTE_DAYS = 7;
export const REVIEW_DAYS = 14;
export const GRACE_DAYS = 7;
export const REVISION_DAYS = 7;
export const MAX_ORDER_FILES = 10;
export const MAX_ORDER_FILE_BYTES = 2 * 1024 * 1024 * 1024;

export type Outcome = 'completed' | 'closed' | 'refund_half' | 'refund_full' | 'refund_all';
type Terms = { depositCents: number; balanceCents: number; depositTaxCents?: number; balanceTaxCents?: number; feePct: number };
const card = (c: number) => (c > 0 ? Math.round(c * PROCESSING.pct) + PROCESSING.fixedCents : 0);

export const halves = (priceCents: number) => {
	const depositCents = Math.floor(priceCents / 2);
	return { depositCents, balanceCents: priceCents - depositCents };
};

/**
 * Who ends up with what. Our fee is a share of what is actually kept; card processing comes
 * out of the seller's share when they're paid, and is ours when everything goes back.
 */
export function settlement(t: Terms, outcome: Outcome) {
	const depTax = t.depositTaxCents ?? 0;
	const balTax = t.balanceTaxCents ?? 0;
	const full = outcome === 'refund_full' || outcome === 'refund_all';
	const depositBack = full ? t.depositCents : outcome === 'refund_half' ? Math.floor(t.depositCents / 2) : 0;
	const depositTaxBack = t.depositCents ? Math.round((depTax * depositBack) / t.depositCents) : 0;
	const balanceKept = outcome === 'completed' ? t.balanceCents : 0;
	const depositKept = t.depositCents - depositBack;
	const kept = depositKept + balanceKept;
	const fee = Math.round((kept * t.feePct) / 100);
	const depositFee = Math.round((depositKept * t.feePct) / 100);
	const depositCard = depositKept ? card(t.depositCents) : 0;
	const balanceCard = balanceKept ? card(t.balanceCents) : 0;
	const depositNet = Math.max(0, depositKept - depositFee - depositCard);
	const balanceNet = Math.max(0, balanceKept - (fee - depositFee) - balanceCard);
	return {
		refundDeposit: depositBack + depositTaxBack,
		refundBalance: outcome === 'refund_all' ? t.balanceCents + balTax : 0,
		depositNet, balanceNet, kept, keptTax: depTax - depositTaxBack + (balanceKept ? balTax : 0), fee, card: depositCard + balanceCard, net: depositNet + balanceNet
	};
}

/** What the buyer may do with the finished work, by kind (Service Terms §7). Part of the signed quote. */
export function rightsFor(category: string) {
	if (category === 'custom_beat')
		return 'Custom beat: once the balance is paid and the files are available, the buyer gets the exclusive license in §§ 2 to 5 of the Exclusive Beat License for this beat, including the 50/50 songwriting split. The seller will not sell it to anyone else.';
	if (category === 'feature')
		return 'Feature: once the balance is paid, the buyer may use the performance in the song it was made for, with no cap and no further payment. The seller keeps any songwriting share the two agree on in writing.';
	return 'Mix or master: once the balance is paid, the buyer may use the finished work commercially, forever, with no further payment. The seller gets no ownership, songwriting or royalty share.';
}

export const STATUS_LABEL: Record<string, string> = {
	quoted: 'Quote sent', withdrawn: 'Quote withdrawn', paid: 'Deposit paid', started: 'Work started', delivered: 'Delivered', revising: 'Revision under way',
	settling: 'Processing payment', completed: 'Paid in full', closed: 'Closed, deposit only', canceled: 'Canceled after start', refunded: 'Refunded'
};

export const sellerQuoteStatement = (title: string, total: string) =>
	`I offer this work, "${title}", for ${total} under the AuxRiot Service Terms, including the rights stated in the quote. I have the right to do this work and grant those rights. I understand AuxRiot holds the 50% deposit, and that the buyer gets a full refund if I miss the deadline. By sending this quote I sign it electronically.`;
export const buyerQuoteStatement = (title: string, deposit: string) =>
	`I am 18 or older and accept this quote for "${title}" and the AuxRiot Service Terms. I understand the refund rules: full refund before work starts, half of my deposit back after it starts, none after delivery, and a full refund if the deadline is missed. By selecting ‘Pay ${deposit} deposit’ I sign this order electronically.`;
