# AuxRiot v6 implementation notes

Version 6 · Draft

Only the five files in documents are website drafts. The filenames are suggested. Map them to the existing loader. The handoff folder stays out of the website. Remove each [BUILD] marker only once its behavior is ready. Existing signed orders retain their original versions.

## Changes

| Document | Section | Old rule | New rule | Finding |
| --- | --- | --- | --- | --- |
| Store Terms | 1, 3 | Beat-only terms, supported locations | Product scope, U.S. paid checkout, U.S. seller payouts, no custom checkout | 4, 5 |
| Store Terms | 2, 6 | Battle-only opening | Fresh opens on listing. Successful beat delivery and 14-calendar-day rule stay | 4, 22 |
| Store Terms | 4, 5, 8 | Weekly bank payouts, full reversal example | Monday payouts, transfer at charge, partial fee and tax math, card costs | 11, 25 |
| Store Terms | 7, 11 | Beat-only block deadline, incomplete pack remedy | Same block protection for paid packs, failure and rights remedies | 12, 13 |
| Store Terms | 10 | Beat-only payment restriction | Both products, claim deadlines and forum | 18, 26 |
| Store Terms | 11 | No live pack section | Re-sign edits, preserve versions, free-pack eligibility, self-cancellation | 4, 12, 23 |
| Beat License | 1 to 3, 5 | Preview ID, battle excerpt, general sample limits | Exact length, Full, shared sounds, downstream permissions and matching | 15, 18, 22 |
| Beat License | 4, 6, 7 | Existing split, refund and signature rules | Keep economics, separate upstream refunds, bind the chosen preview | 14, 23, 24 |
| Seller Checklist | Account, listing, buyer | Beat-only acceptance | Separate offers, Full choice, U.S. billing confirmation | 4, 22, 24 |
| Sound Pack License | 1 to 3 | Completion undefined, vague credit repair | Start on first intentional download, fixed credit and correction | 12, 20, 23 |
| Sound Pack License | 4, 5 | Limited resale, AI and matching rules | Project-only permissions, raw-sound clearance, distributor and AI restrictions | 15 to 19 |
| Sound Pack License | 6 to 8 | Any refund ended rights, unclear survival | Full versus partial refunds, protected projects, cure and forum | 13, 14, 20, 26 |
| Pack Maker Checklist | Per version | No separate checklist | Six commitments for each signed version | 16, 18, 20, 23, 24 |

## Five [BUILD] items

1. Store § 2. Show shared sounds before purchase and preserve them in {rights_schedule}. Distinguish no shared sounds from missing information.
2. Store § 7. Automatically refund a paid pack still blocked at 5 p.m. Eastern on the 14th business day after the block. Never duplicate a refund. A timely request stays due after access returns.
3. Beat § 1. Keep the existing ID in {preview_id} and include the duration, with Full and running time where applicable. Preserve old versions. If this field is a strict ID, format its display separately.
4. Seller Checklist. Separate, unchecked Full acknowledgment before buying that beat.
5. Seller Checklist. Require the U.S. location and billing-address confirmation for paid beats and packs. Do not apply the paid checkbox to free orders.

No new template placeholders are required. The pack offer covers multiple buyers. No new beat-style pack signature fields are assumed.

## Left out or unverified

No pack completion tracking, automatic diagnosis of failed downloads, pack order expiration, automatic file inspection, automatic rights or fingerprint checks, IP location checks, separate pack buyer signature interface or automatic evidence capture is promised. First-start disputes and post-start refunds go to support. Buyers cancel unstarted packs on the purchases page.

The brief does not confirm seven-day links, automatic new links, automatic notices, signed PDF delivery, checkout merchant details, statement fields, downloadable tax reports, private-message scanning or a separate electronic-consent interface. Verify any required disclosures and existing v5 implementation before publishing. Manual requirements still need an owner, including tax reporting, refunds and seller review. No site or Stripe account was inspected.

## Consistency checks

- Beat activation and no-questions refund cutoff both use successful private delivery. Pack activation and cutoff both use intentional signed-in start, including an interrupted first download.
- Unclaimed beats have the 14-calendar-day rule. The copyright block uses 14 business days for both paid products once built. A partial adjustment alone does not end rights.
- Producer credit and maker-selected pack credit can both apply. Shared sounds stay non-exclusive and royalty-free. Beat composition economics remain separate.
- The signed AuxRiot preview survives sale. A Full preview does not extend the producer’s own two-minute portfolio limit. The two-business-day claim duty binds buyers and sellers only.
