# AuxRiot v6: rewrite brief

You reviewed these documents on December 21, 2026. Now please rewrite them. Everything you need is in this file: instructions first, then the four documents to rewrite.

## 1. What to write

Rewrite these four documents in full, for beats and sound packs only:

1. Store Terms
2. Exclusive Beat License
3. Seller Agreement Checklist
4. Sound Pack License

**Leave services out.** Don't write Service Terms, deposit terms, a collection-agent appointment or escrow language. Services aren't open and the payment model is being reconsidered. Say in Store Terms § 1 that custom work isn't sold through AuxRiot checkout yet and will need separate terms.

## 2. Decisions that are final

- AuxRiot's fee is 20% of the pretax price. Card processing comes out of the seller's share.
- Beats: one buyer, exclusive. Full refund until the first successful delivery. Canceled and refunded automatically after 14 days if never downloaded. 50/50 songwriting split. These v5 deal points don't change.
- Packs: many buyers, non-exclusive, no royalties. The maker chooses per pack whether credit is required.
- Packs: full refund until the buyer starts the first download. After that, refunds only for failed, broken, missing or not-as-described files, missing rights, or where the law requires one.
- Free packs unlock after a number of completed sales that AuxRiot sets, or for everyone during a promotion.
- The producer's chosen preview stays up after a beat sells: 30 seconds, 1 minute, 2 minutes or Full for a beat that never battled, and up to 2 minutes for a battled beat.
- Paid checkout is for buyers in the United States. Sellers need a US payout account.
- Orders already signed keep the version they were signed under.

## 3. What to do with your findings

**Use these:** 4 (keep beat rules out of packs), 12 (download boundary), 13 (copyright block and rights remedy), 14 (what survives a refund), 15 (rights that pass to a beat buyer), 16 (maker permissions), 17 (resale loophole), 18 (Content ID), 19 (AI training), 20 (credit), 22 (preview length), 23 (order records), 24 (signatures), 25 (tax), 26 (off-site payments and disputes), and the beat and pack parts of 11 (refund math).

**Leave out for now:** 1, 2, 3, 6, 7, 8, 9, 10 and 21, and the service parts of the others. From finding 5, keep only the US limit and the existing v5 wording on mandatory rights.

**Change these three:**

- **When a pack license starts.** The site can prove a download started, not that it arrived intact. So the license starts when the first download starts. If that download fails, the buyer gets a working copy or a full refund.
- **Response times.** This is run by one person. Use "promptly" or five business days in place of two business days, unless a law sets a shorter time. Keep the exact deadlines for automatic refunds.
- **Content ID repairs.** Keep the two-business-day duty for buyers and sellers, not for AuxRiot.

## 4. How the site works today

Don't describe anything as already happening unless it's listed here.

- Payment uses Stripe Connect. The buyer pays once. Stripe moves the seller's share to the seller's Stripe account as part of the charge and AuxRiot keeps its fee. Bank payouts are weekly, on Mondays.
- A pack download needs the buyer's login. The site records when the first download started and how many there were. It doesn't record whether a pack download finished. For beats it does record a finished delivery.
- Each pack order permanently keeps the ZIP version, price, credit rule and license version. Earlier buyers can still download their version after changes or a normal takedown.
- A seller can't edit a listed pack. They take it off the store, change it and sign again.
- Buyers cancel an undownloaded pack themselves on the purchases page. Refunds after a download go through hello@auxriot.com.

These would be new, and I'm willing to build them. You may write them in, marked **[BUILD]**:

- automatic refund of a blocked pack order on the 14th business day (beats already do this)
- preview length and "Full" shown on the signed beat order
- a separate Full preview checkbox before buying a beat
- a list of shared, non-exclusive sounds shown before buying a beat and saved in its rights schedule
- a "my billing address is in the United States" confirmation at checkout

If a promise needs anything else built, don't write it in. List it at the end instead.

## 5. Format rules

The website reads these files automatically, so these matter.

- Return each document in full as Markdown, each in its own code block. No summaries, no "unchanged" placeholders.
- Keep every {placeholder} exactly as spelled, and keep the table rows that hold them. If you need a new one, list it at the end.
- Keep section numbers in the Store Terms and Beat License so old references still work. Put packs in a new Store Terms § 11.
- In the Seller Checklist, keep the exact heading "## Sign each beat listing", and start every checkbox line with "- ☐ ".
- Add a short separate checklist for pack makers, in its own code block: four to six checkboxes in the same style.
- Set the version line to "Version 6 · Draft".

## 6. Writing style

- Plain words a 20-year-old producer can follow on a phone. Short sentences. Explain any legal term you can't avoid.
- Keep it tight. Aim for the Sound Pack License under 1,100 words, and don't grow the other three by more than about 15%.
- Say each rule once, in the document where it belongs, and point to it from the others.
- No notes to the lawyer inside the documents.

## 7. After the documents, add

1. A table of what changed: document, section, old rule, new rule, finding number.
2. Every **[BUILD]** item you used.
3. Anything you had to leave out because the site can't do it.
4. A one-page list of questions for the lawyer, for beats and packs only. Include whether the existing beat payment flow raises any payment-agent or money-transmission question. Mark each legal citation as checked or not checked.
5. A self-check: confirm no two documents contradict each other on refunds, credit, license start or previews.

If something here conflicts with the law, don't quietly change it. Write it as asked and flag it in the lawyer list.


---

# DOCUMENT 1. Store Terms (v5, live)

# AuxRiot Store Terms

*For buyers and sellers • Exclusive beat sales*

Version 5 · Last updated November 27, 2026

### 1 Using the store

AuxRiot is operated by Chandler Solomon in Waxhaw, North Carolina, USA. Store support and refunds are available at hello@auxriot.com. Copyright notices can be sent to dmca@auxriot.com. To buy or sell, sign in, confirm you are at least 18 and have legal capacity where you live, and accept these terms. If signing for an entity, identify it and confirm your signing authority.

These terms cover beat licenses only. Mixing, mastering or other commissioned work would require separate terms before purchase. These terms supplement the Terms of Service and control store operations if the two differ. The version of the Exclusive Beat License signed for an order controls the producer-buyer rights. Material changes apply prospectively. A new version does not rewrite an existing signed order. Purchases are available only in checkout locations we support. The worldwide territory in the license describes use of the music.

### 2 One beat and one buyer

Purchasing opens after battle voting ends. A seller can offer Exclusive or Exclusive + Stems. Both options grant the same exclusivity. The listing identifies full-length WAV or MP3, tagged or untagged status, package contents, price, permitted uses, relevant third-party interests and any material limitations. A stems ZIP is included only when listed. Battle previews are separate from the private purchase files.

Confirmed payment reserves both tiers for one buyer. We accept a single reservation for a beat and promptly void or refund a duplicate charge without granting a second license. The listing shows the order is reserved until delivery or cancellation. First successful private delivery closes both options permanently and the finished battle may show SOLD with its playable two-minute preview. Lawful removal can interrupt or end access. An expired or canceled undelivered order may return to market only under § 6.

### 3 What each party supplies

The producer is the licensor and is responsible for file accuracy, authority, originality, sample and collaborator clearances, prior licenses, credit details and its collaborators’ payments. Remove any conflicting buy-now sale or lease offers before listing here. Do not accept a competing grant while the listing or reservation is active. A seller may unlist a beat before a buyer reserves it.

The one-sale rule follows the underlying Beat. A new name, tag, bounce, tempo change or alternate mix does not make the same Beat eligible for another reuse license. This restriction leaves the producer free to create independent music using the same style, production techniques or lawfully shared sounds.

The buyer receives the commercial rights stated in the license. Each side receives 50% of composition income attributable to Buyer’s licensed releases and the producer receives no additional contractual master royalty. The license explains real authorship, direct payments, existing sample rights and the limits on Content ID. AuxRiot does not collect or distribute publishing income.

### Electronic records

You may save or print the order and signed license. Where the law requires written consumer disclosures, we ask separately for consent to deliver them electronically for this order. You need email, an internet browser and software to open and save the displayed PDF. We ask you to confirm access in that format. Email hello@auxriot.com to update your address, withdraw consent for future disclosures or request paper copies at no charge. Withdrawal leaves prior agreements in effect and may delay a future transaction while we arrange paper delivery.

## Pricing payments and tax

### 4 Prices and fees

Sellers set their prices. US $20 is a suggestion and sellers may charge less. AuxRiot earns 20% of the agreed pretax sale price. Actual card-processing costs are deducted from the seller’s proceeds. The listing flow shows the calculation and estimated net. Rates vary by payment method, country or currency. The order statement identifies the actual deductions.

A seller-funded code reduces both the fee base and the seller’s proceeds. For an AuxRiot-funded promotion we fund the discount and preserve the seller’s ordinary net on the approved price after any seller-funded discount. Our fee excludes separately collected tax. We give sellers at least 30 days’ notice of fee changes we control. For processor changes, we give notice as soon as reasonably practicable. We update the fee basis in the seller dashboard before affected sales. Sellers may unlist before a new sale. Signed orders keep their agreed fee terms.

> For a US $100 sale with no tax or discount, at an illustrative processing rate of 2.9% + $0.30, AuxRiot earns $20.00, processing costs $3.20 and the seller’s net is $76.80.

### 5 Payment, payout and tax responsibilities

Stripe processes store payments through Stripe Connect. Sellers must accept the applicable Stripe Connected Account Agreement at https://stripe.com/legal/connect-account and complete required identity, bank and tax checks. Checkout identifies the licensor, the legal merchant for the card payment, the expected statement descriptor, the order total and how to contact AuxRiot. The receipt records those details. The payment role does not change who grants the music license.

Where required, checkout shows whether the producer declares they are acting as a trader, explains the effect on consumer protections and identifies which obligations each party undertakes.

Seller payouts are scheduled weekly from available balances. Verification, pending delivery, network or bank timing, disputes, refunds and Stripe restrictions can affect availability and arrival. AuxRiot may request or make an authorized adjustment through Stripe as described in § 8. We do not offer a stored-value wallet or escrow service. Battle Credits cannot be used for store purchases.

Applicable sales tax or VAT is shown before payment. AuxRiot collects and remits taxes for which it is responsible as a marketplace facilitator. An exemption requires appropriate documentation. Sellers remain responsible for their income taxes and taxes not collected on their behalf. AuxRiot or Stripe may request tax information and issue forms as legally required for the payment setup.

For marketplace-facilitated sales sourced to North Carolina, where required, we make each seller’s gross sales and count of separate transactions available within 10 days after month-end. A payout statement distinguishes taxes, platform fees, processing costs, discounts and adjustments from net proceeds.

## Delivery cancellations and refunds

### 6 Taking delivery

Buyers receive the signed agreement, receipt and private files. Links expire after seven days. Get a fresh link during the initial delivery window or re-download an activated purchase while the service and lawful access remain available. Save local copies. If suspended, email hello@auxriot.com for purchase records and any files you can still lawfully receive. We verify the buyer. Link expiry, suspension, account closure or a service interruption does not end an active license.

Before the first successful, intentional delivery of paid audio or stems, you may cancel for a full refund. An issued link, public stream, automatic fetch, failed transfer or download of the contract does not count. We use authenticated delivery records and investigate reported failures. Tell us about a problem at hello@auxriot.com with the order number. We pause the initial window while an AuxRiot delivery failure prevents access.

A cancellation received before first successful delivery takes effect on receipt. If a download is in progress, we compare the two events. If we cannot establish delivery before the request, we honor the cancellation and disable further access. The beat stays off the market unless non-delivery can be verified. A stale link cannot activate a canceled order. Any different beat or materially changed file needs the buyer’s agreement.

An unclaimed order expires 14 calendar days after the files first become lawfully available to that buyer. Resending a link does not restart the period. AuxRiot initiates a full refund on expiry. Only after payment reversal or refund, verified non-delivery, no prior activation and resolution of outstanding rights or payment issues may the seller choose to sign and relist. Once any purchased audio or stems has been delivered, no resale to a different buyer is permitted.

### 7 Buyer remedies

After first delivery, sales are final for change of mind. If promised files are missing, defective or materially different from the listing, contact us. We offer a working replacement or correction without unreasonable delay, or an appropriate refund when correction fails, is impractical, or law gives you that choice. Missing rights for an advertised use are material. We charge buyers no refund fee. A full refund includes refundable taxes and is issued to the original payment method where possible.

We confirm when we start a refund. Your bank and processor determine when it posts.

If a valid copyright notice blocks purchased files, we promptly email both parties the exact deadline. While blocked, reply for a full refund. We start it immediately on request. If access is still blocked at 5 p.m. Eastern time on the 14th business day after the block began, we start a full refund automatically. Count weekdays after the block date, excluding observed U.S. federal holidays.

The review cannot extend that date. If lawful access returns by then and Buyer has not requested a refund, the order continues. A refund already requested or due stays due. We never automatically recharge Buyer. Any earlier refund required by law takes priority. Missing rights on available files qualify for the misdescription remedy.

Applicable consumer and card-dispute rights remain available. For covered EU or UK consumer sales of digital content, the ordinary withdrawal period is 14 days after the contract is concluded. Checkout explains the applicable deadline and how to withdraw. To start early, a consumer must separately request immediate supply and acknowledge loss of the statutory withdrawal right when supply begins. We confirm the choice in a form the buyer can keep before delivery. Otherwise delivery waits until the applicable period ends. The voluntary pre-delivery refund still applies. To withdraw, use the online option where provided or email a clear request to hello@auxriot.com.

## Disputes and seller recovery

### 8 Who funds refunds and chargebacks

AuxRiot initiates refunds promised here even if the producer has already received a payout. We coordinate the processor reversal, return our fee on a reversed sale, adjust refundable tax and credit sums already recovered. We send the seller an itemized notice showing the reason, credits and balance. The following limits apply.

- **Ordinary reversal or seller-caused defect.** The seller returns the net proceeds received, or gives up unpaid proceeds. The seller bears actual, unreimbursed processing costs. A documented, material seller breach, including a missing promised clearance, also makes the seller responsible for reasonable, directly attributable, unreimbursed dispute fees. AuxRiot credits its fee and all processor or tax recoveries. We reconcile any promotion we funded so recovery does not exceed the loss.
- **Disputed copyright claim.** A notice alone does not establish a seller breach. While unresolved, the reversed sale is unwound at net proceeds and AuxRiot bears unrecovered processing costs. We give the seller the evidence we can lawfully share, normally ten business days to respond before a final fault allocation, and a written decision. If a fulfilled sale was unwound solely because of a demonstrably mistaken claim, we restore the innocent seller’s net and bear the remaining costs. A putback by itself does not establish ownership.
- **Payment fraud or platform error.** AuxRiot bears unrecovered processor and dispute costs for unauthorized-card fraud or our own error absent seller involvement or breach. On a reversed, fulfilled sale caused solely by our error, we restore the innocent seller’s net. Otherwise a reversed transaction returns the parties’ sale proceeds as above. Where a dispute is won, we promptly credit recovered sums to the party that bore the loss.

Banks set card-dispute deadlines. We may temporarily hold the disputed amount while seeking evidence and release it when the reason ends. A provisional chargeback alone does not terminate the license. A final full reversal has the effect of a full refund. Seller authorizes reversals, offsets against eligible proceeds, or direct repayment only as the law and Stripe agreements allow. We obtain any required bank-debit consent. Pay any unrecovered, undisputed balance within 30 days of the itemized notice. Email hello@auxriot.com to dispute an amount. We pause direct collection of the disputed part during review. Any amount upheld is due 30 days after our written decision. No double recovery.

### 9 Seller warranty claims

For a third-party rights claim caused by a material breach of the seller’s rights warranties, the seller will defend and reimburse AuxRiot for reasonable documented defense costs, final judgments and approved settlements to the extent caused by that breach. Give prompt notice, reasonable cooperation and control of the defense to the seller, subject to independent participation at AuxRiot’s expense. Late notice relieves the seller only to the extent prejudiced. Neither side may bind the other to admissions, payments or ongoing obligations without written consent. AuxRiot bears losses attributable to its own misconduct.

### 10 Messages and disputes

Listing Q&A is public. Private store messages are subject to the access and off-site-payment checks in the Privacy Policy. Off-site payment for a listed beat is prohibited. AuxRiot provides listings, checkout, delivery and its express refund service. It does not guarantee commercial success or third-party registrations. Site Terms § 9 governs platform liability, NC law and the Union County or Western District federal forum, subject to mandatory rights.


---

# DOCUMENT 2. Exclusive Beat License (v5, live)

# AuxRiot Exclusive Beat License

*Agreement between the producer and buyer • Transaction record*

Version 5 · November 27, 2026

### 1 This sale

The producer named below offers the identified beat to one buyer on these terms. “Beat” means the original instrumental recording and its underlying musical composition. “Buyer” and “Producer” include a named entity if its authorized adult representative signs. Both signers are at least 18 and have authority to enter this agreement.

| Order field | Agreed information |
| --- | --- |
| Producer and public credit | {producer_party} • {producer_credit} |
| Buyer | {buyer_party} |
| Beat and order | {beat_title_id} • {listing_version} • {order_id} |
| Price and package | {license_price} • {tax_and_total} • {package} |
| Files and preview | {files} • {stems_included} • {preview_id} |
| Rights schedule | {rights_schedule} |
| Payment and versions | {paid_at} • {versions} • {merchant} |
| Delivery and signatures | {delivered_at} • {producer_signature_record} • {buyer_signature_record} |

### When the exclusive grant begins

Producer signs the listing-specific offer. Buyer accepts it before payment. Confirmed payment reserves the Beat for Buyer and closes both purchase options. The exclusive grant activates on the first intentional, successful private delivery of any purchased audio file or stems ZIP to Buyer after payment. A public preview, certificate, link, automatic prefetch or failed download does not activate the grant.

Until activation, Buyer may cancel for a full refund and has no commercial use rights. If Buyer has not taken delivery within 14 calendar days after files first become available for lawful delivery, AuxRiot cancels and refunds the order. Store Terms § 6 explains timing and access problems.

## Use of the beat

### 2 Rights granted to Buyer

On activation Producer grants Buyer, exclusively and worldwide for the copyright term, the rights Producer owns or is authorized to grant in the Beat for the following uses. The documented third-party rights and the reservations in this license apply. Producer retains title to the original Beat subject to the exclusive grant. Producer will not sell, lease or license the same Beat for another person’s creative reuse, including under a new title or as a materially identical alternate mix. The term and all restrictions on future grants are subject to statutory termination rights that cannot be waived. Exercising those rights is not a breach.

Buyer may edit or arrange the Beat, add vocals or instruments, create new recordings, reproduce and distribute releases, sell downloads and physical copies, stream, perform and synchronize the music with films, advertising, videos or games. Buyer may release the instrumental as delivered. Within this license and applicable law, no cap applies to sales, streams, performances, revenue or territory.

Buyer may authorize collaborators, labels, distributors and sync customers to the extent needed for a permitted release or production. Buyer must pass on relevant limitations and remains responsible for its own authorizations. Buyer may sell a finished instrumental to listeners. Buyer may not market the raw Beat or stems for another artist’s reuse, as a beat-store listing, sample pack or stock-music asset.

Buyer may transfer a finished release or its master to a label or catalog purchaser under a signed agreement carrying forward the credit, publishing, accounting and preview protections. That recipient may exploit the identified release and gains no right to make other songs from the raw Beat. Except for succession by operation of law, transfer of the entire underlying exclusive license requires a writing signed by Buyer, Producer and successor. Preserve a single holder, give notice and honor accrued obligations.

For a new recording, Buyer owns the rights in its own new contributions and obtains any permissions or assignments from its performers, producers or label. The existing Beat remains subject to this license. Producer receives no additional contractual master royalty or master points. A tagged file is delivered as identified. Stems are included only if the purchased package says so.

### 3 Public previews and credit

AuxRiot may keep the finished battle online with a SOLD mark and its original streaming excerpt of up to two minutes. Producer may use up to two minutes in a portfolio or showreel as a non-downloadable showcase, without standalone monetization or a new commercial license. These limits override broader public promotion rights in the Site Terms for the sold Beat. Producer and Buyer authorize AuxRiot and its providers to store and privately deliver the purchased files and order records. Lawful removal still applies.

Credit Producer as “Prod. by {producer_credit}” in release metadata and accompanying credits wherever the service supports them. An inadvertent omission may be corrected in the next reasonably available update. Intentional or repeated omissions remain actionable.

Only Buyer or its authorized distributor or release successor may register an eligible resulting recording in Content ID or a similar system. Exclude ineligible material and allow authorized previews where supported. If a party or its distributor claims a permitted use by mistake, it must request release within two business days after receiving the affected URL or claim ID, cooperate to clear the claim and account for any diverted receipts. Producer must clear conflicting registrations before listing.

## Publishing and royalties

### 4 Dividing composition income

For each Buyer release using the Beat, the Producer side and Buyer side each receive 50% of the composition income attributable to that release. The percentages total 100% of the composition side. The license price and master receipts are separate. Composition income includes writer and publisher performance income, mechanical royalties and the composition fee for sync, when received or credited to either side or its administrator.

Writers or their lawful assignees own their original new lyrics, melodies and other contributions. The economic split alone does not transfer ownership of those contributions. Income from unrelated works or from uses outside Buyer’s licensed release is excluded.

- **New songwriting.** The producer-side writers share 50% of the writer portion and the new writers share 50%. Corresponding publisher economics follow those percentages. Document the actual writers, publishers and any approved assignments before release as set out in § 7. On a newly written song, a buyer that contributed no authorship participates through its agreements with those entitled to the Buyer-side share.
- **Instrumental with no new songwriting.** The original writers remain the credited writers. The 50% Buyer-side entitlement is a contractual share of composition receipts from Buyer’s licensed release. Original writers and publishers register accurately and account for Buyer’s share. No one is to register Buyer as a writer merely for buying the Beat.

Each side pays its own collaborators, administrators and promised sample or contributor shares from its half. Count receipts paid directly to a side’s rights holders toward its half. Producer must obtain written authority for these economics and uses, including from anyone collecting directly. Do not list or release on these terms if an existing agreement prevents this division. Preserve legally nonwaivable payments and follow society rules for direct payment. Where direct splitting is unavailable, the receiving party accounts to the other side to the extent lawful.

### Sync fees and direct collections

Buyer may authorize permitted sync uses without fresh Producer approval on each placement. This authority is limited to the controlled rights in the rights schedule. Honor any required third-party approval expressly identified there for a use outside the offer. Allocate a combined, unitemized sync fee 50% to master and 50% to composition unless both parties agree otherwise in writing. Use good-faith, commercially reasonable allocations for separately priced rights.

> A $1,000 all-in sync fee with no deductions pays $500 to the master side. The $500 composition fee pays $250 to each side. Buyer controls the master-side receipts under this license.

Each side may administer its share. Within 45 days after a calendar quarter in which it collects for the other side, it sends a statement and pays the balance. Before splitting receipts, deduct only actual taxes withheld, genuine refunds and collection charges both sides approved in writing. Each side bears its own chosen commissions. Production and marketing costs cannot be deducted. Credit society payments once. Keep supporting records for three years and allow a reasonable annual inspection on notice, subject to confidentiality.

## Clearances and buyer remedies

### 5 Producer’s promises

Producer warrants that the Beat is original except for disclosed, lawfully cleared material, that no prior sale, lease or reuse license conflicts with this agreement, and that it has never been sold or licensed to another person for creative reuse. The permitted public previews are excepted. Producer has obtained written authority from each necessary co-owner, co-producer, writer, publisher, performer and other rights holder, or their authorized agent, covering the rights and financial commitments it makes here.

Before listing, Producer identifies each third-party element, its license limits and its clearance records. Withhold any beat or package whose terms conflict with a promised use. Clear both the source recording and composition when needed. Clear public previews, commercial releases, permitted sync, sublicensing and any stem delivery actually offered. A sample licensed for use in a finished mix may be ineligible for isolated stem delivery or fingerprinting. Exclude an incompatible stem and identify what is delivered, or withhold that package or listing. A shared library sound remains available to other lawful users.

Disclose materially AI-generated musical or audio elements, human creative contributions bearing on exclusivity, and any tool terms limiting transfer or commercial use. Obtain required permissions for a recognizable person’s voice or likeness. Routine editing, mixing or mastering tools alone do not require this disclosure. Withhold the listing if the promised exclusive rights cannot be substantiated.

Buyer may rely on these promises for the advertised uses. Producer cannot shift missing rights for a promised use to Buyer by disclosing a sample. Buyer clears its own additions and uses outside the grant. The rights schedule describes any third-party interests that remain. If a promised use is unavailable, Buyer has the remedies for material misdescription in the Store Terms.

### 6 Refunds and downstream rights

Contact hello@auxriot.com with the order number. Before first delivery Buyer may cancel for a full refund. After delivery, a change of mind does not qualify. Defective files, material misdescription, copyright removal and mandatory rights remain covered by Store Terms §§ 6-8. If a valid copyright notice blocks purchased files, Buyer may ask for a full refund immediately. If access is still blocked at the 14-business-day deadline in Store Terms § 7, AuxRiot starts the refund automatically.

A claim or temporary block alone does not end the license. While the claim is pending, pause new uses of the disputed material and notify affected release partners. A full refund ends this license. Stop new exploitation and promptly request removal of affected releases. An arm’s-length, irrevocable sublicense granted before notice survives only for an identified existing release or production, within rights lawfully granted, or as law requires. AuxRiot cannot guarantee removal of copies held by others. A surviving sublicense cannot be renewed or expanded. Both sides must account for accrued income and any continuing receipts from surviving uses.

A file correction or partial price adjustment does not by itself end the license. After first delivery, no other buyer may acquire the Beat through a new sale or lease, even if Buyer is later refunded. Restoring public hosting does not automatically revive a refunded license. The same parties may agree in signed writing to restore lawful rights on agreed payment terms. Statutory remedies and claims for a warranty breach remain available, with credit for amounts already recovered.

For a material breach, either party may give written notice describing the problem and seek available remedies. Producer may terminate for a material Buyer breach that remains uncured 30 days after notice, subject to the credit correction rule in § 3. This carries no automatic refund for Buyer-caused breach. The same limits on further use and resale apply. Accrued payment, accounting and dispute obligations survive termination.

## Signing and release records

### 7 Parties and disputes

Producer and Buyer are the parties to this license. Chandler Solomon, operating AuxRiot in Waxhaw, North Carolina, arranges the sale and undertakes the service and refund duties in the Store Terms. The executed order, its rights and file schedules, and this license govern the grant. A listing, later website edit or checkout summary cannot expand third-party rights or rewrite the signed deal.

Send a contractual notice to the other party using their order contact, or ask hello@auxriot.com to forward it with the order ID. Copyright notices follow the separate site procedure.

North Carolina law and applicable U.S. federal law govern. Subject to mandatory rights, the exclusive court forum is a state court of competent jurisdiction in Union County, North Carolina, or the U.S. District Court for the Western District of North Carolina where federal jurisdiction exists. Either party may use an available voluntary Copyright Claims Board process. A court may sever an unenforceable provision while enforcing the remainder to the extent lawful.

### Signatures on the order

By signing the particular listing, Producer adopts the attached license and authorizes AuxRiot to fill in only the buyer identity, selected approved package and files, approved price or discounts, tax, transaction identifiers, dates and delivery status. A change to the beat, file package, price outside that authorization, rights, or license text requires renewed seller assent. Buyer signs the completed terms at checkout with the full license available to save. Each signer intends their acceptance to be an electronic signature and agrees to receive an electronic copy.

| Signer | Electronic signature and record |
| --- | --- |
| Producer or authorized agent | {producer_signature_line} |
| Buyer or authorized agent | {buyer_signature_line} |

AuxRiot provides each party the completed agreement and a certificate or receipt. The certificate summarizes the deal. It does not establish government registration or independent verification of ownership.

### Release split sheet

For a new song, Buyer obtains signed splits from new contributors and sends the release record below to Producer before commercial release. The executed listing and attached authorizations supply the existing owners’ assent to the standard split and uses. Their silence later does not delay a release already authorized. Changed percentages, new rights or new third-party contributions require the affected holders’ signatures. For example, if one producer wrote the beat and two new writers split the other half equally, enter 50%, 25% and 25% on a 100% basis. For an unchanged instrumental, keep its actual authorship and existing work identifiers and record Buyer’s separate economic participation under § 4.

| Release [title and order ID] | Complete one entry per writer or publisher |
| --- | --- |
| Contributor record | [legal and credit names] • [role and contribution] • [society and IPI if any] • [publisher or administrator] |
| Allocation and assent | [writer %] • [publisher %] • [direct collector] • [signature, capacity and date] |


---

# DOCUMENT 3. Seller Agreement Checklist (v5, live)

# AuxRiot Seller Agreement Checklist

Version 5 · November 27, 2026

*Step one • Enable selling on this account*

These account-level commitments apply to future listings. You will see, check and sign the separate beat-specific offer whenever you publish a listing or materially revise it. Keep a copy of the terms and listing you sign.

- ☐ I am at least 18, have legal capacity and am signing as myself or for the legal entity identified in my seller account. I will provide an accurate legal name and use a separate public production credit if desired.
- ☐ I agree to the Store Terms and the relevant Stripe connected-account terms. I will complete required identity, payout and tax verification. Weekly payouts depend on available balances.
- ☐ I understand the 20% platform fee on the approved pretax price, the disclosed processing costs, seller-funded discounts and AuxRiot-funded promotions. I handle my income taxes and my collaborators’ shares.
- ☐ I understand the refund, chargeback and recovery rules in Store Terms §§ 6-9. If a copyright notice blocks paid access, the buyer may request an immediate refund. If access is still blocked at the 14-business-day deadline, AuxRiot starts a refund automatically. If I owe a balance directly, I get an itemized notice and 30 days to pay the undisputed amount. I may dispute a charge and authorize only the stated lawful recoveries.
- ☐ I will handle store payments on AuxRiot. Battle Credits cannot purchase a beat. I will cooperate on rights claims and promptly report conflicting sales, grants or registrations. Select “Agree and enable selling.”

### If a sale is reversed after payout

Using the $100 example in Store Terms § 4, an ordinary refund with unrecovered processing of $3.20 returns the seller’s $76.80 payout and charges the seller the $3.20 processing cost. AuxRiot returns its $20 fee. If a delivered sale is lost to card fraud without seller involvement, the seller can lose the payout and cannot resell the Beat. An unauthorized charge does not make the cardholder a licensee. AuxRiot bears unrecovered processing and dispute costs. Section 8 explains the protections for a platform error or a demonstrably mistaken copyright claim.

### What I see each time I list

The beat ID, file manifest and tag status, package options, approved prices and discounts, public credit name, preview, rights schedule and version of the Exclusive Beat License are presented together. I can save them and correct an error before signing. Changing those material terms requires a new acceptance.

Store support • hello@auxriot.com | Copyright • dmca@auxriot.com

## Sign each beat listing

*Step two • Seller’s offer for [beat title and ID], version [listing version]*

- ☐ I control or have documented authority to grant all rights offered in the identified recording and composition. I have written authority from all necessary collaborators, owners and publishers. Each direct collector whose cooperation is needed has agreed to honor the income split.
- ☐ This Beat has never been sold, leased or licensed for another person’s creative reuse. I removed conflicting offers before listing. I will not make another grant while it is listed, reserved or exclusively licensed. After delivery I will never sell or lease the same Beat to another buyer, including under a new name, tag or mix, even following a refund, subject to the statutory rights in License § 2.
- ☐ I have disclosed samples, material AI-generated elements, relevant tool restrictions and required voice or likeness clearances, or affirmatively selected none. The records cover previews, the advertised release and sync rights and offered stems. I have identified shared material and removed incompatible assets or packages and conflicting fingerprint claims.
- ☐ The files match the manifest and tag status. Either package reserves both options for one buyer. An unused reservation may be canceled and refunded. First successful private audio or stem delivery activates exclusivity. Only the authorized previews may remain public after sale.
- ☐ I accept the agreed 50/50 composition economics and no additional producer master royalty, the instrumental authorship rule, the bundled sync allocation and the accounting duties. I have reviewed the particular prices, fees, authorized discounts and expected net.
- ☐ I electronically sign and offer this exact Exclusive Beat License and rights schedule to the one buyer who qualifies. I authorize completion only of the sale fields listed in License § 7. I will receive the final executed agreement. Type full legal name [seller signer] and capacity [self or entity role]. Select “Sign and list this beat.”

### Buyer acceptance shown at checkout

“I am 18 or older, have authority to sign, and agree to the displayed Store Terms and Exclusive Beat License for [beat and package]. I understand when delivery activates exclusivity and the refund rules. By selecting ‘Sign and pay [total]’ I sign this order electronically.” Typed name [buyer signer]. Use an unchecked consent control.

Where early digital supply requires consent, show the following separate unchecked choice. “I expressly request supply before my withdrawal period ends. I acknowledge that I lose my statutory right to withdraw once digital supply begins.” Show the alternative delivery date and provide a copy of the choice with the order confirmation.


---

# DOCUMENT 4. Sound Pack License (draft, not live)

# AuxRiot Sound Pack License

*For loops, drum kits and other sound packs • Non-exclusive*

| | |
| --- | --- |
| Pack maker (licensor) | {seller} |
| Buyer (licensee) | {buyer} |
| Pack | {pack} |
| Files | {files} |
| License price | {price} |
| Order | {order} • {date} |
| Credit | {credit_rule} |
| License version | {version} |

### 1 What you get

The pack maker gives you a worldwide, perpetual, non-exclusive license to use the sounds in the pack in your own music and audio projects. You can release, stream, sell, perform, broadcast and license those projects, for clients too, with no limit on copies or streams. There are no royalties and no further payments to the pack maker for uses this license allows.

Your license starts when your order is complete. It stays yours even if the pack is later changed, repriced or taken down.

### 2 Non-exclusive

Other people can buy the same pack and use the same sounds. You don't own the sounds themselves; the pack maker keeps those rights. You own what you add: your arrangement, your performance and your finished recording, subject to other people's rights in the same sounds.

### 3 Credit

{credit_rule} If credit is required and you miss it by accident, fix it in the next reasonably available update after you notice or are told.

### 4 What you can't do

- Resell, give away, share, upload or sublicense the sounds as sounds: alone, in another pack or library, in a sampler instrument, or with only small changes such as pitch, tempo or format.
- Publish a loop from the pack by itself, or with only small changes, as a finished song or beat.
- Register a sound or loop from the pack by itself in Content ID, a trademark or a copyright registration, or claim that someone else's lawful use of the same sound infringes yours. Your finished song can be registered; tell the service which parts are licensed, non-exclusive material.
- Use the sounds to train, fine-tune or build a dataset for a machine learning or AI model.
- Use the sounds in an unlawful way.

Collaborators may use the sounds while working on your project. They need their own license to use them in other projects.

If you sell or license a beat that contains sounds from the pack, for example on AuxRiot, you may pass on the right to use that beat. Say in your listing that it contains non-exclusive sounds, and don't promise your buyer that nobody else can use them.

### 5 The pack maker's promises

The pack maker promises that they made the sounds or have written permission to license them as described here, that the pack matches its listing, and that lawful use under this license needs no other permission or payment to them or, to their knowledge, to anyone else.

### 6 Delivery and refunds

You can cancel for a full refund until you start your first download. After that, refunds are for files that are broken, missing or materially different from the listing, or where the law gives you that right. Contact hello@auxriot.com with your order number. We may offer a working replacement first. A refund ends this license and you must stop using and delete the files. Songs you released before the refund, made in good faith, may stay up when the refund was for a problem you didn't cause.

Keep your own copies. We aim to keep downloads available from your purchases page, but we can't promise it forever. If we get a valid copyright notice about a pack, we may block its download while it is reviewed.

### 7 Breaking the rules

If you seriously break § 4 and don't fix it within 10 days of a written notice, the pack maker can end this license for future use. Projects released earlier that followed the license aren't affected.

### 8 The parties

This license is between the pack maker and the buyer. AuxRiot, operated by Chandler Solomon in Waxhaw, North Carolina, arranges the sale, takes payment, delivers the files and handles refunds under the Store Terms. The Store Terms cover liability, governing law and disputes. If a part of this license can't be enforced, the rest still applies. Rights you have under consumer law aren't limited by this license.
