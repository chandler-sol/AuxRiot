/**
 * Signing wording and the rights schedule shape (no document imports, so the cron worker
 * can use it too). The commitment lists themselves come from the checklist document: checklist.ts.
 */

/** The buyer's acceptance statement at checkout (Seller Agreement Checklist, "Buyer acceptance shown at checkout"). */
export const buyerStatement = (beatAndPackage: string, total: string) =>
	`I am 18 or older, have authority to sign, and agree to the Store Terms and Exclusive Beat License for ${beatAndPackage}. I understand delivery, refunds and previews. By selecting ‘Sign and pay ${total}’ I sign this order electronically.`;

/** Store Terms "Electronic records": separate consent to electronic delivery, and confirming PDF access. */
export const RECORDS_CONSENT =
	'I agree to receive this order’s agreement, receipt and any required disclosures electronically, and I can open and save PDF files. I can ask hello@auxriot.com for paper copies at no charge or withdraw this consent for future disclosures.';

/** Separate tick when the public preview is the whole beat (it stays up after the sale, License §3). */
export const FULL_PREVIEW_ACK = 'I understand anyone can still stream this entire beat on AuxRiot after I buy it.';
/** Paid checkout is US-only for now (Store Terms §1). */
export const US_CONFIRM = 'I am buying in the United States. My billing address is in the United States.';

/** Rights schedule (License §1, §5): every line is answered, "none" included. */
export type RightsSchedule = {
	writers: string; // writers, co-producers and publishers with shares
	samples: string; // 'none' or what's sampled + clearance references
	shared?: string; // 'none' or loops/kits other people can use too (v6; missing on older listings)
	ai: string; // 'none' or materially AI-generated elements + tool terms
	voice: string; // 'none' or recognizable voice/likeness + permission
	restrictions: string; // 'none' or tool/license limits on transfer or commercial use
};
export const RIGHTS_LABELS: Record<keyof RightsSchedule, string> = {
	writers: 'Writers, co-producers and publishers',
	samples: 'Samples and third-party material',
	shared: 'Shared, non-exclusive sounds',
	ai: 'Materially AI-generated elements',
	voice: 'Recognizable voice or likeness',
	restrictions: 'Tool or license restrictions'
};
export const rightsText = (r: RightsSchedule | null) =>
	// A line that was never asked (older listings) is left out, not reported as "none".
	r ? (Object.keys(RIGHTS_LABELS) as (keyof RightsSchedule)[]).filter((k) => k !== 'shared' || r.shared !== undefined).map((k) => `${RIGHTS_LABELS[k]}: ${r[k] || 'none'}`).join('; ') : '';

export const parseRights = (s: string | null): RightsSchedule | null => {
	try {
		return s ? (JSON.parse(s) as RightsSchedule) : null;
	} catch {
		return null;
	}
};
