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

/**
 * What a buyer sees BEFORE paying: whether there are samples or shared sounds, never which
 * ones or who wrote it (producers keep their sources private until a sale). Limits on what
 * the buyer can do are always shown in full. The full schedule unlocks once the order is
 * paid, before the download, while they can still cancel for a full refund.
 */
export type RightsPublic = { sounds: boolean; ai: boolean; voice: boolean; limits: string | null };
const said = (v: string | undefined) => !!v && v !== 'none';
export const rightsPublic = (r: RightsSchedule | null): RightsPublic | null =>
	r ? { sounds: said(r.samples) || said(r.shared), ai: said(r.ai), voice: said(r.voice), limits: said(r.restrictions) ? r.restrictions : null } : null;
export const rightsPublicText = (r: RightsPublic | null) =>
	r
		? [
				`Samples or shared sounds: ${r.sounds ? 'yes' : 'none'}`, `${RIGHTS_LABELS.ai}: ${r.ai ? 'yes' : 'none'}`, `${RIGHTS_LABELS.voice}: ${r.voice ? 'yes' : 'none'}`,
				`${RIGHTS_LABELS.restrictions}: ${r.limits ?? 'none'}`, 'The full schedule, with sources and writers, is filled in when you pay and shown before you download'
			].join('; ')
		: '';
/** Added to the buyer's signature when the beat has samples or shared sounds. */
export const SOUNDS_NOTE = 'I understand this beat includes samples or shared sounds. They are named on my license after I pay, and I can cancel for a full refund until I download.';

export const parseRights = (s: string | null): RightsSchedule | null => {
	try {
		return s ? (JSON.parse(s) as RightsSchedule) : null;
	} catch {
		return null;
	}
};
