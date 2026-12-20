# AuxRiot legal v6 — DRAFT for review

**Status: draft. Nothing here is live.** The site still shows version 5. When you approve this, the changes get copied into `src/lib/legal/`, the version is bumped to v6, and every user sees the "updated terms" notice once.

What v6 covers:

1. **Fresh beats**: beats sold on the store that never battled (Store Terms §1, §2; License §1, §3; seller checklist).
2. **Services**: mixing, mastering and other custom work paid through AuxRiot: 50% deposit held by AuxRiot, delivery on AuxRiot, 50% balance, tiered refunds (new Service Terms).

Items marked **⚠️ Lawyer check** need a lawyer before launch.

---

## Part 1 — Store Terms changes

### §1 Using the store (2nd paragraph)

**Now:**
> These terms cover beat licenses only. Mixing, mastering or other commissioned work would require separate terms before purchase.

**v6:**
> These terms cover exclusive beat licenses. Mixing, mastering and other custom work bought through AuxRiot is covered by the AuxRiot Service Terms, which apply alongside these terms for that order.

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

> ⚠️ **Lawyer check:** If a producer picks **Full** as the preview, the whole beat stays streamable after it sells. Options: (a) allow it, since the buyer saw this before paying, (b) cut a Full preview to two minutes once it sells. My recommendation is (b): it protects buyers and costs producers nothing after the sale. The code can do either; tell me which.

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

## Part 5 — Open questions for you

1. **Full previews after sale** (Part 2): keep the full beat streamable after it sells, or cut it to 2:00? I recommend cutting to 2:00.
2. **Days in Service Terms § 4–5**: 7-day revision cap, 14 days + 7 days before an order auto-completes. Change any number.
3. **Services outside the US**: US-only at launch (simplest), or add the EU/UK consent step.
4. **Lawyer**: the escrow-style deposit (Part 1 §5) is the item that most needs a lawyer before services go live.
