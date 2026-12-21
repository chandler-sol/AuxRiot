# AuxRiot legal v6 — DRAFT for review

**Status: draft. Nothing here is live.** The site still shows version 5. When you approve this, the changes get copied into `src/lib/legal/`, the version is bumped to v6, and every user sees the "updated terms" notice once.

What v6 covers:

1. **Fresh beats**: beats sold on the store that never battled (Store Terms §1, §2; License §1, §3; seller checklist).
2. **Services**: mixing, mastering and other custom work paid through AuxRiot: 50% deposit held by AuxRiot, delivery on AuxRiot, 50% balance, tiered refunds (new Service Terms).
3. **Sound packs**: loops and drum kits, sold non-exclusively to many buyers (new Store Terms section and a new Sound Pack License).

Items marked **⚠️ Lawyer check** need a lawyer before launch.

---

## Part 1 — Store Terms changes

### §1 Using the store (2nd paragraph)

**Now:**
> These terms cover beat licenses only. Mixing, mastering or other commissioned work would require separate terms before purchase.

**v6:**
> These terms cover exclusive beat licenses and, where § 11 says so, sound packs. Mixing, mastering and other custom work bought through AuxRiot is covered by the AuxRiot Service Terms, which apply alongside these terms for that order.

### §2 One beat and one buyer (1st paragraph)

**Now:**
> Purchasing opens after battle voting ends. … Battle previews are separate from the private purchase files.

**v6:**
> A beat entered in a battle can be bought once battle voting ends. A beat listed without a battle ("Fresh") can be bought as soon as it is listed. … Public previews (a battle entry, or the preview a seller uploads for a Fresh beat) are separate from the private purchase files.

### §2 One beat and one buyer (2nd paragraph, one sentence)

**Now:**
> First successful private delivery closes both options permanently and the finished battle may show SOLD with its playable two-minute preview.

**v6:**
> First successful private delivery closes both options permanently. The listing, and the finished battle if there was one, may show SOLD with its public preview.

### §5 Payment, payout and tax responsibilities (3rd paragraph)

**Now:**
> We do not offer a stored-value wallet or escrow service.

**v6:**
> We do not offer a stored-value wallet. For service orders, AuxRiot holds the buyer's deposit until delivery as described in the Service Terms; this is not a general escrow service, and holds are limited to service orders placed through AuxRiot.

> ⚠️ **Lawyer check:** AuxRiot holding the deposit until delivery could look like escrow or money transmission under state law. Usual answer: the money stays in Stripe as the platform's own balance ("separate charges and transfers"), AuxRiot acts as the seller's payment agent, and the buyer's debt is paid once the buyer pays AuxRiot. Ask the lawyer to confirm that agent-of-payee approach works in North Carolina and to approve the wording.

---

## Part 2 — Exclusive Beat License changes

### §1 This sale (table row "Files and preview")

No wording change. For a Fresh beat, `{preview_id}` is filled in as `preview <file id>` instead of `entry <id>`, so the signed order still names the exact public preview.

### §3 Public previews and credit (1st paragraph, first sentence)

**Now:**
> AuxRiot may keep the finished battle online with a SOLD mark and its original streaming excerpt of up to two minutes.

**v6:**
> AuxRiot may keep the listing online with a SOLD mark and its original public preview: for a battled beat, the battle's streaming excerpt of up to two minutes; for a Fresh beat, the preview length the producer chose when listing (30 seconds, 1 minute, 2 minutes or the full beat), as shown on the signed order.

**Decided:** the producer's chosen preview stays up after the sale, including a Full preview. The buyer sees the preview length on the listing and the signed order before paying, so it is part of the deal.

> ⚠️ **Lawyer check:** Confirm that disclosing a full-length public preview before purchase is enough, and that the buyer doesn't need a separate acknowledgment at checkout when the preview is Full.

### §3 (same paragraph, portfolio sentence)

No change. The producer's own portfolio use stays capped at two minutes whatever the preview length.

---

## Part 3 — Seller checklist change

Listing commitment about previews:

**Now:**
> Only the authorized previews may remain public after sale.

**v6:**
> Only the authorized previews may remain public after sale. For a Fresh beat, the preview I upload is the public preview named on the order; I chose its length and it contains nothing I can't clear for public streaming.

---

## Part 4 — NEW: AuxRiot Service Terms

*For buyers and producers • Mixing, mastering and other custom work*

Version 6 · Draft

### 1 What these terms cover

These terms apply when a buyer orders custom work from a producer through AuxRiot: mixing, mastering, custom beats, or another service the producer lists. They supplement the Terms of Service and the Store Terms. If they differ, these terms control for service orders. AuxRiot is operated by Chandler Solomon in Waxhaw, North Carolina, USA. Contact: hello@auxriot.com.

The producer does the work. AuxRiot provides the listing, messaging, quote, checkout, file delivery, payment handling and refund process. AuxRiot is not a party to the creative work and does not guarantee its artistic result.

### 2 The quote

Every order starts with a written quote from the producer on AuxRiot. The quote states:

- the work to be done and what the buyer supplies (stems, references, notes),
- the files the buyer gets (format and number of versions),
- the number of included revisions,
- the delivery deadline (a date),
- the total price, split into a **50% deposit** and a **50% balance**,
- any rights terms for the delivered work (see § 7).

The buyer accepts the quote at checkout. A change to the price, scope or deadline needs a new quote that both accept.

### 3 Payment: deposit and balance

**Deposit.** The buyer pays 50% of the price at checkout. AuxRiot holds the deposit. It is not paid to the producer until delivery is accepted or the order completes under § 5.

**Balance.** When the producer delivers, the buyer can preview the delivered work on AuxRiot. The buyer pays the remaining 50% to download the full-quality files. On payment of the balance, AuxRiot pays the producer both halves, less AuxRiot's service fee.

**Fee.** AuxRiot's service fee is shown to the producer before they send a quote (currently 20% of the order price). The buyer pays the quoted price plus any tax shown at checkout.

Card payments are processed by Stripe. Payouts to producers follow the Store Terms § 5.

### 4 Delivery through AuxRiot

Delivery counts only when the producer uploads the files to the order on AuxRiot. Files sent by email, links or other sites are not a delivery under these terms. AuxRiot records the time of each upload and each preview and download.

The buyer can stream a preview of the delivered work before paying the balance. Full-quality downloads unlock when the balance is paid.

**Revisions.** Before paying the balance, the buyer may request the included revisions through the order. Each revision is delivered the same way. The deadline for a revision is a reasonable time stated by the producer, not more than [7] days.

### 5 Completing the order

The order completes when the buyer pays the balance.

If the buyer does not pay the balance or request a revision within **[14] days** after the last delivery, AuxRiot reminds the buyer. After **[7] more days** with no response, the order completes: the deposit is released to the producer (less the fee), and the balance is no longer due. The buyer does not get the full-quality files unless they pay the balance.

> ⚠️ **Lawyer check:** Confirm that releasing the deposit to the producer after buyer silence is fair, and that it is fine not to chase the balance (AuxRiot never charges the buyer's card again automatically).

### 6 Cancellations and refunds

Refunds depend on how far the work has gone:

| When | Buyer gets back |
| --- | --- |
| Before the producer marks the order **started** | The full deposit |
| After the producer starts, before any delivery | **50% of the deposit** (25% of the price). The rest goes to the producer for work done. |
| After delivery | No refund of the deposit. The buyer doesn't pay the balance and doesn't get the full-quality files. |
| The producer misses the deadline with no delivery | The full deposit, automatically, at the deadline (or later if the buyer agrees in the order to extend it) |
| The producer cancels | The full deposit |

**Started.** The producer marks the order started on AuxRiot, and the buyer is notified. A producer may not mark an order started before they actually begin.

**Misdescribed or defective delivery.** If the delivered work is not what the quote describes (wrong song, missing files, corrupt files), the buyer can report it before paying the balance. AuxRiot reviews the order records and may require a corrected delivery or refund all or part of the deposit.

**After the balance is paid,** the order is final for change of mind. Defective or missing files are replaced or corrected; if that fails, AuxRiot may refund an appropriate part.

Card-dispute and other mandatory consumer rights still apply. A chargeback on a service order is handled under Store Terms § 8.

> ⚠️ **Lawyer check:** EU/UK customers have a 14-day withdrawal right for services unless they expressly ask for work to start early and acknowledge the effect. Either limit services to the US at launch or add that consent step at checkout.

### 7 Rights in the delivered work

Unless the quote says otherwise:

- The buyer keeps all rights to the material they supply.
- For mixing and mastering, the producer grants the buyer the right to use the delivered mix or master commercially without further payment, once the balance is paid. The producer claims no ownership or royalty share in the buyer's song.
- For custom beats or other original compositions, the quote must state the rights terms (for example an exclusive license under the Exclusive Beat License). Without them, the producer may not quote the order.
- The producer may list the buyer's song in a portfolio only with the buyer's permission in the order.

Each party promises the material it supplies is theirs to supply or is cleared.

### 8 Conduct and off-site payments

All payment for a service ordered through AuxRiot must go through AuxRiot. Asking for or taking off-site payment for an AuxRiot order breaks these terms and the Terms of Service. Messages, disputes and the governing law follow Store Terms § 10 and the Terms of Service.

---

## Part 5 — NEW: Store Terms § 11, Sound packs

> ### 11 Sound packs
>
> **What they are.** A sound pack is a ZIP of loops, drum sounds or similar material that a seller licenses to many buyers under the AuxRiot Sound Pack License. Packs are non-exclusive. The one-buyer rules, reservation, 14-day delivery window and exclusive activation in § 2 and § 6 don't apply to packs, and neither does the Exclusive Beat License.
>
> **Listing a pack.** A seller needs a confirmed email, working payouts and an accepted signature for each version of the pack. The seller must own the sounds or have written permission to license them as standalone sounds. The seller decides whether credit is required, and the listing and license show that choice before purchase. The cover, demo, contents list and sample sounds must honestly describe the ZIP.
>
> **Changes.** A seller can change or withdraw a pack at any time. Earlier buyers keep the version and license they got.
>
> **Price and fee.** AuxRiot's fee and card processing apply to pack sales the same way as beat sales (§ 4). The seller sees the estimated net amount before listing.
>
> **Free packs.** Free packs are available to sellers who have reached the number of completed sales shown on the listing page, or to everyone during a promotion. AuxRiot may change that number, limit file size, or end a promotion for new listings. Free packs use the same license and need an account.
>
> **Refunds.** A buyer can cancel a paid pack for a full refund until they start the first download. After that, refunds are for files that are broken, missing or materially different from the listing, for a valid rights problem, or where the law requires one. AuxRiot may offer a working replacement first. When a buyer cancels before downloading, AuxRiot returns its fee and the seller carries the card processing cost that the processor doesn't return.
>
> **Copyright notices.** AuxRiot may take a pack down and pause its downloads while it reviews a valid notice. A buyer whose download is paused can ask for a full refund.

> ⚠️ **Lawyer check:** A buyer who starts a download that fails is past the no-questions refund. We treat a failed download as "broken files" and replace or refund it. Confirm the wording makes that clear enough.

> ⚠️ **Lawyer check:** Buyers may put pack sounds in beats they later sell on AuxRiot as *exclusive*. The license (§ 4) says to disclose that. Confirm the Exclusive Beat License and seller checklist also need a line saying "exclusive" covers the beat, not non-exclusive sounds inside it.

---

## Part 6 — NEW: Sound Pack License

The words in {braces} are filled in for each order.

### AuxRiot Sound Pack License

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

##### 1 What you get

The pack maker gives you a worldwide, perpetual, non-exclusive license to use the sounds in the pack in your own music and audio projects. You can release, stream, sell, perform, broadcast and license those projects, for clients too, with no limit on copies or streams. There are no royalties and no further payments to the pack maker for uses this license allows.

Your license starts when your order is complete. It stays yours even if the pack is later changed, repriced or taken down.

##### 2 Non-exclusive

Other people can buy the same pack and use the same sounds. You don't own the sounds themselves; the pack maker keeps those rights. You own what you add: your arrangement, your performance and your finished recording, subject to other people's rights in the same sounds.

##### 3 Credit

{credit_rule} If credit is required and you miss it by accident, fix it in the next reasonably available update after you notice or are told.

##### 4 What you can't do

- Resell, give away, share, upload or sublicense the sounds as sounds: alone, in another pack or library, in a sampler instrument, or with only small changes such as pitch, tempo or format.
- Publish a loop from the pack by itself, or with only small changes, as a finished song or beat.
- Register a sound or loop from the pack by itself in Content ID, a trademark or a copyright registration, or claim that someone else's lawful use of the same sound infringes yours. Your finished song can be registered; tell the service which parts are licensed, non-exclusive material.
- Use the sounds to train, fine-tune or build a dataset for a machine learning or AI model.
- Use the sounds in an unlawful way.

Collaborators may use the sounds while working on your project. They need their own license to use them in other projects.

If you sell or license a beat that contains sounds from the pack, for example on AuxRiot, you may pass on the right to use that beat. Say in your listing that it contains non-exclusive sounds, and don't promise your buyer that nobody else can use them.

##### 5 The pack maker's promises

The pack maker promises that they made the sounds or have written permission to license them as described here, that the pack matches its listing, and that lawful use under this license needs no other permission or payment to them or, to their knowledge, to anyone else.

##### 6 Delivery and refunds

You can cancel for a full refund until you start your first download. After that, refunds are for files that are broken, missing or materially different from the listing, or where the law gives you that right. Contact hello@auxriot.com with your order number. We may offer a working replacement first. A refund ends this license and you must stop using and delete the files. Songs you released before the refund, made in good faith, may stay up when the refund was for a problem you didn't cause.

Keep your own copies. We aim to keep downloads available from your purchases page, but we can't promise it forever. If we get a valid copyright notice about a pack, we may block its download while it is reviewed.

##### 7 Breaking the rules

If you seriously break § 4 and don't fix it within 10 days of a written notice, the pack maker can end this license for future use. Projects released earlier that followed the license aren't affected.

##### 8 The parties

This license is between the pack maker and the buyer. AuxRiot, operated by Chandler Solomon in Waxhaw, North Carolina, arranges the sale, takes payment, delivers the files and handles refunds under the Store Terms. The Store Terms cover liability, governing law and disputes. If a part of this license can't be enforced, the rest still applies. Rights you have under consumer law aren't limited by this license.

---

## Part 7 — Open questions for you

1. ~~Full previews after sale~~: decided, the producer's choice stays.
2. **Days in Service Terms § 4–5**: 7-day revision cap, 14 days + 7 days before an order auto-completes. Change any number.
3. **Services outside the US**: US-only at launch (simplest), or add the EU/UK consent step.
4. **Lawyer**: the escrow-style deposit (Part 1 §5) is the item that most needs a lawyer before services go live.
