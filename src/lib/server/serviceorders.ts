/**
 * Service orders: signed quote → 50% deposit (held in our Stripe balance) → work → delivery on
 * the site → 50% balance → both halves paid out. Separate charges and transfers: nothing goes to
 * the seller until the order ends.
 *
 * Every status change is one guarded UPDATE, so two clicks (or a click and the cron) can't both
 * win. Money moves only in settle(), which saves each Stripe step as it happens and can be
 * re-run safely; the cron finishes anything that was interrupted.
 */
import { newId, DAY } from './util.ts';
import { stripeV1, checkoutLive } from './stripe.ts';
import { storeSettings } from './store.ts';
import { getNumberSetting } from './settings.ts';
import { esc, TAX_KEY } from './checkout.ts';
import { notify } from './notifications.ts';
import { layout, sendEmail } from './email.ts';
import { recordAcceptance } from './acceptances.ts';
import { merchantInfo } from './merchant.ts';
import { RECORDS_CONSENT, US_CONFIRM } from '#lib/signing.ts';
import type { Conversation } from './messages.ts';
import {
	buyerQuoteStatement, GRACE_DAYS, halves, MAX_SERVICE_CENTS, MIN_SERVICE_CENTS, QUOTE_DAYS, REVIEW_DAYS, REVISION_DAYS, rightsFor, SERVICE_TERMS_VERSION, sellerQuoteStatement,
	settlement, type Outcome
} from '#lib/serviceorders.ts';

/** Master switch (Admin > Service orders). Off until a lawyer and Stripe clear holding deposits. */
export const SERVICES_PAY_KEY = 'services_pay_open';
export const servicesPayOpen = async (db: D1Database) => (await getNumberSetting(db, SERVICES_PAY_KEY, 0)) === 1;

export type ServiceOrder = {
	id: string; conversation_id: string; service_id: string; buyer_id: string; seller_id: string; status: string; category: string; title: string; scope: string; needs: string; files: string;
	revisions: number; work_days: number; price_cents: number; deposit_cents: number; balance_cents: number; fee_pct: number; terms_version: string; seller_legal_name: string; buyer_legal_name: string | null;
	quote_expires_at: number; deposit_pi: string | null; deposit_tax_cents: number; deposit_paid_at: number | null; balance_pi: string | null; balance_tax_cents: number; balance_paid_at: number | null;
	due_at: number | null; extend_to: number | null; started_at: number | null; start_note: string | null; round: number; revisions_used: number; delivered_at: number | null; delivery_note: string | null;
	sounds_note: string | null; preview_key: string | null; preview_peaks: string | null; preview_ms: number | null; preview_round: number; revision_note: string | null; revision_due_at: number | null;
	review_by: number | null; reminded_at: number | null; issue_at: number | null; issue_text: string | null; correction_due_at: number | null; settle_to: Outcome | null; settle_error: string | null;
	transfer_try: number; deposit_refund_id: string | null; balance_refund_id: string | null; deposit_transfer_id: string | null; balance_transfer_id: string | null; deposit_reversal_id: string | null;
	balance_reversal_id: string | null; net_cents: number | null; end_reason: string | null; dispute_status: string | null; created_at: number; settled_at: number | null;
};
type Result = { ok: string } | { error: string };
const STALE = { error: 'This order just changed. Refresh the page to see where it is.' };
/** An open card dispute freezes the order's money until the bank decides. */
const CALM = `(dispute_status IS NULL OR dispute_status = 'won')`;

export const getServiceOrder = (db: D1Database, id: string, userId: string) =>
	db.prepare('SELECT * FROM service_orders WHERE id = ? AND (buyer_id = ? OR seller_id = ?)').bind(id, userId, userId).first<ServiceOrder>();

/** Which files a person can add right now: the buyer's source files, the next delivery, or a correction to a paid one. */
export function uploadSlot(o: ServiceOrder, userId: string): { side: 'buyer' | 'seller'; round: number } | null {
	if (userId === o.buyer_id) return ['paid', 'started', 'revising'].includes(o.status) ? { side: 'buyer', round: 0 } : null;
	if (['paid', 'started', 'revising'].includes(o.status)) return { side: 'seller', round: o.round + 1 };
	return o.status === 'completed' && o.correction_due_at ? { side: 'seller', round: o.round } : null;
}
/** Finished files unlock when the balance is paid, and lock again if it was all refunded. */
export const unlocked = (o: ServiceOrder) => o.status === 'completed' || (o.status === 'settling' && o.settle_to === 'completed' && !!o.balance_paid_at);

const usd = (c: number) => `$${(c / 100).toFixed(2)}`;
export const dayText = (ms: number) => new Date(ms).toLocaleString('en-US', { timeZone: 'America/New_York', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });

/** Bell plus email: these messages carry deadlines, so they shouldn't depend on someone visiting. */
async function tell(env: Env, userId: string, o: { id: string; title: string }, subject: string, text: string, key: string) {
	await notify(env.DB, { userId, kind: 'purchase', text, url: `/services/orders/${o.id}` }).catch((e) => console.error('[services] notify', e));
	const u = await env.DB.prepare('SELECT email FROM users WHERE id = ? AND email_verified_at IS NOT NULL').bind(userId).first<{ email: string }>();
	if (!u) return;
	const url = `https://auxriot.com/services/orders/${o.id}`;
	await sendEmail(env, {
		to: u.email, subject, idempotencyKey: `svc:${o.id}:${key}:${userId}`,
		html: layout({ kicker: 'Service order', headline: esc(subject), body: `<p>${esc(text)}</p>`, button: 'Open the order', url, footer: `Order ${o.id.toUpperCase()} · Questions: hello@auxriot.com` }),
		text: `${text}\n\n${url}`
	}).catch((e) => console.error('[services] email', e));
}
async function tellAdmins(env: Env, text: string) {
	const admins = await env.DB.prepare('SELECT id FROM users WHERE is_admin = 1').all<{ id: string }>();
	for (const a of admins.results) await notify(env.DB, { userId: a.id, kind: 'report_actioned', text, url: '/admin/services' }).catch(() => {});
}

// ---------------------------------------------------------------------------
// Quote

export type QuoteInput = { title: string; scope: string; needs: string; files: string; revisions: number; days: number; priceCents: number; legalName: string; agreed: boolean; request?: Request };

export async function sendQuote(env: Env, c: Conversation, seller: SessionUser, q: QuoteInput): Promise<{ id: string } | { error: string }> {
	const db = env.DB;
	if (!(await servicesPayOpen(db))) return { error: 'Paid service orders open soon.' };
	if (!c.service_id || c.seller_id !== seller.id) return { error: 'Only the person offering the service can send a quote.' };
	const s = await db.prepare('SELECT s.category, s.status, u.payouts_enabled, u.stripe_account_id FROM services s JOIN users u ON u.id = s.user_id WHERE s.id = ?').bind(c.service_id)
		.first<{ category: string; status: string; payouts_enabled: number; stripe_account_id: string | null }>();
	if (!s || s.status === 'removed') return { error: 'This service is no longer available.' };
	if (!s.payouts_enabled || !s.stripe_account_id) return { error: 'Set up payouts first, so you can be paid for this work.' };
	if (q.title.length < 2 || q.scope.length < 10) return { error: 'Describe the work, so you both know what is included.' };
	if (q.files.length < 3) return { error: 'List the files the buyer gets.' };
	if (!Number.isInteger(q.revisions) || q.revisions < 0 || q.revisions > 10) return { error: 'Revisions must be a number from 0 to 10.' };
	if (!Number.isInteger(q.days) || q.days < 1 || q.days > 60) return { error: 'Delivery must be 1 to 60 days.' };
	if (!Number.isInteger(q.priceCents) || q.priceCents < MIN_SERVICE_CENTS || q.priceCents > MAX_SERVICE_CENTS) return { error: 'The price must be from $20 to $10,000.' };
	if (q.legalName.length < 3) return { error: 'Type your full legal name to sign the quote.' };
	if (!q.agreed) return { error: 'Tick the box to sign the quote.' };

	const { feePct } = await storeSettings(db);
	const h = halves(q.priceCents);
	const id = newId();
	const now = Date.now();
	const acceptance = await recordAcceptance(env, {
		kind: 'service_quote', userId: seller.id, subjectId: id, docVersion: SERVICE_TERMS_VERSION, signerName: q.legalName, capacity: 'self', request: q.request, statement: sellerQuoteStatement(q.title, usd(q.priceCents)),
		snapshot: { title: q.title, scope: q.scope, needs: q.needs, files: q.files, revisions: q.revisions, days: q.days, price_cents: q.priceCents, ...h, fee_pct: feePct, category: s.category, rights: rightsFor(s.category), buyer_id: c.buyer_id }
	});
	// One open quote per thread: a new one replaces the last.
	await db.batch([
		db.prepare(`UPDATE service_orders SET status = 'withdrawn', end_reason = 'replaced' WHERE conversation_id = ? AND status = 'quoted'`).bind(c.id),
		db.prepare(
			`INSERT INTO service_orders (id, conversation_id, service_id, buyer_id, seller_id, status, category, title, scope, needs, files, revisions, work_days, price_cents, deposit_cents, balance_cents, fee_pct, terms_version,
			   seller_legal_name, seller_acceptance_id, quote_expires_at, created_at) VALUES (?, ?, ?, ?, ?, 'quoted', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
		).bind(id, c.id, c.service_id, c.buyer_id, seller.id, s.category, q.title, q.scope, q.needs, q.files, q.revisions, q.days, q.priceCents, h.depositCents, h.balanceCents, feePct, SERVICE_TERMS_VERSION,
			q.legalName, acceptance, now + QUOTE_DAYS * DAY, now)
	]);
	await tell(env, c.buyer_id, { id, title: q.title }, `Your quote from @${seller.username}`, `@${seller.username} quoted ${usd(q.priceCents)} for "${q.title}". Review it within ${QUOTE_DAYS} days.`, 'quote');
	return { id };
}

export async function withdrawQuote(env: Env, o: ServiceOrder, userId: string): Promise<Result> {
	const r = await env.DB.prepare(`UPDATE service_orders SET status = 'withdrawn', end_reason = ? WHERE id = ? AND status = 'quoted'`).bind(userId === o.seller_id ? 'withdrawn' : 'declined', o.id).run();
	if (!r.meta.changes) return STALE;
	const other = userId === o.seller_id ? o.buyer_id : o.seller_id;
	await notify(env.DB, { userId: other, kind: 'purchase', text: userId === o.seller_id ? `The quote for "${o.title}" was withdrawn.` : `The buyer passed on your quote for "${o.title}".`, url: `/services/orders/${o.id}` }).catch(() => {});
	return { ok: userId === o.seller_id ? 'Quote withdrawn.' : 'Quote declined.' };
}

// ---------------------------------------------------------------------------
// Paying

async function paySession(env: Env, o: ServiceOrder, part: 'deposit' | 'balance', buyer: SessionUser, origin: string): Promise<{ url: string } | { error: string }> {
	const db = env.DB;
	const email = await db.prepare('SELECT email FROM users WHERE id = ?').bind(buyer.id).first<{ email: string }>();
	const taxOn = (await getNumberSetting(db, TAX_KEY, 0)) === 1;
	const label = `${o.title} (${part === 'deposit' ? '50% deposit' : '50% balance'})`.slice(0, 250);
	const metadata = { service_order_id: o.id, part };
	try {
		const s = await stripeV1<{ url: string }>(env, 'POST', '/v1/checkout/sessions', {
			mode: 'payment', client_reference_id: o.id, customer_email: email?.email,
			line_items: [{ quantity: 1, price_data: { currency: 'usd', unit_amount: part === 'deposit' ? o.deposit_cents : o.balance_cents, ...(taxOn ? { tax_behavior: 'exclusive' } : {}), product_data: { name: label } } }],
			// No transfer_data: the money stays with us until the order ends.
			payment_intent_data: { description: label, transfer_group: `service_${o.id}`, metadata },
			...(taxOn ? { automatic_tax: { enabled: true }, billing_address_collection: 'required' } : {}),
			metadata, expires_at: Math.floor(Date.now() / 1000) + 3600,
			success_url: `${origin}/services/orders/${o.id}?paid=${part}`, cancel_url: `${origin}/services/orders/${o.id}`
		});
		return { url: s.url };
	} catch (e) {
		console.error('[services] checkout', e);
		return { error: buyer.isAdmin && e instanceof Error ? `Stripe said: ${e.message}` : "Checkout couldn't start. Try again in a minute." };
	}
}

export async function payDeposit(env: Env, o: ServiceOrder, buyer: SessionUser, f: { legalName: string; agreed: boolean; records: boolean; us: boolean; country: string | null; origin: string; request: Request }) {
	const db = env.DB;
	if (!(await servicesPayOpen(db))) return { error: 'Paid service orders open soon.' };
	if (o.buyer_id !== buyer.id || o.status !== 'quoted') return STALE;
	if (o.quote_expires_at < Date.now()) return { error: 'This quote expired. Ask for a new one.' };
	if (o.terms_version !== SERVICE_TERMS_VERSION) return { error: 'The Service Terms changed since this quote. Ask for a new one.' };
	if (!buyer.emailVerified) return { error: 'Confirm your email first. Check your inbox for the link.' };
	if (f.country && f.country !== 'US' && f.country !== 'XX') return { error: 'Checkout is open to buyers in the United States for now.' };
	if (f.legalName.length < 3) return { error: 'Type your full legal name to sign.' };
	if (!f.agreed) return { error: 'Tick the box to accept the quote and Service Terms.' };
	if (!f.records) return { error: 'Agree to receive the order records electronically to continue.' };
	if (!f.us) return { error: 'Confirm you are buying in the United States to continue.' };
	if (!checkoutLive(env)) return { error: 'Checkout opens soon.' };
	const seller = await db.prepare('SELECT payouts_enabled, suspended_at FROM users WHERE id = ?').bind(o.seller_id).first<{ payouts_enabled: number; suspended_at: number | null }>();
	if (!seller?.payouts_enabled || seller.suspended_at) return { error: 'This seller can’t take orders right now.' };
	const merchant = await merchantInfo(db);
	const acceptance = await recordAcceptance(env, {
		kind: 'service_order', userId: buyer.id, subjectId: o.id, docVersion: o.terms_version, signerName: f.legalName, capacity: 'self', request: f.request,
		statement: `${buyerQuoteStatement(o.title, usd(o.deposit_cents))}\n${RECORDS_CONSENT}\n${US_CONFIRM}`,
		snapshot: { price_cents: o.price_cents, deposit_cents: o.deposit_cents, balance_cents: o.balance_cents, rights: rightsFor(o.category), merchant: merchant.line }
	});
	await db.prepare('UPDATE service_orders SET buyer_legal_name = ?, buyer_acceptance_id = ? WHERE id = ? AND status = ?').bind(f.legalName, acceptance, o.id, 'quoted').run();
	return paySession(env, o, 'deposit', buyer, f.origin);
}

export async function payBalance(env: Env, o: ServiceOrder, buyer: SessionUser, origin: string) {
	if (o.buyer_id !== buyer.id || !['delivered', 'revising'].includes(o.status)) return STALE;
	if (o.dispute_status && o.dispute_status !== 'won') return { error: 'A card dispute is open on this order, so it’s on hold.' };
	return paySession(env, o, 'balance', buyer, origin);
}

type Session = { id: string; payment_status?: string; payment_intent?: string | null; metadata?: { service_order_id?: string; part?: string }; total_details?: { amount_tax?: number } };

/** Webhook. Returns true when the session belongs to a service order. */
export async function onServiceSession(env: Env, type: string, s: Session): Promise<boolean> {
	const id = s.metadata?.service_order_id;
	if (!id) return false;
	if (type.endsWith('expired') || type.endsWith('failed') || s.payment_status === 'unpaid' || !s.payment_intent) return true;
	const db = env.DB;
	const pi = s.payment_intent;
	const tax = s.total_details?.amount_tax ?? 0;
	const now = Date.now();
	const o = await db.prepare('SELECT * FROM service_orders WHERE id = ?').bind(id).first<ServiceOrder>();
	if (!o) throw new Error(`Paid service order not found: ${id}`);
	if (o.deposit_pi === pi || o.balance_pi === pi) return true; // Stripe retries are normal
	const r =
		s.metadata?.part === 'balance'
			? await db.prepare(`UPDATE service_orders SET status = 'settling', settle_to = 'completed', settle_since = ?, end_reason = 'paid', balance_pi = ?, balance_tax_cents = ?, balance_paid_at = ? WHERE id = ? AND status IN ('delivered', 'revising') AND balance_pi IS NULL`)
					.bind(now, pi, tax, now, id).run()
			: await db.prepare(`UPDATE service_orders SET status = 'paid', deposit_pi = ?, deposit_tax_cents = ?, deposit_paid_at = ?, due_at = ? + work_days * ${DAY} WHERE id = ? AND status = 'quoted'`)
					.bind(pi, tax, now, now, id).run();
	if (!r.meta.changes) {
		// Paid twice, or paid after the quote or order ended: give this payment straight back.
		await stripeV1(env, 'POST', '/v1/refunds', { payment_intent: pi, metadata: { service_order_id: id, reason: 'late_or_duplicate' } }, { idempotencyKey: `svc-late:${pi}` });
		await tell(env, o.buyer_id, o, 'We refunded an extra payment', `A payment for "${o.title}" arrived after the order had moved on, so we refunded it in full.`, `late:${pi}`);
		return true;
	}
	if (s.metadata?.part === 'balance') {
		await settle(env, id);
	} else {
		await tell(env, o.seller_id, o, `Deposit paid: "${o.title}"`, `The buyer paid the deposit for "${o.title}". Deliver by ${dayText(now + o.work_days * DAY)}. When you begin real work, press Start work.`, 'deposit');
		await tell(env, o.buyer_id, o, `Order placed: "${o.title}"`, `We're holding your ${usd(o.deposit_cents)} deposit${tax ? ` (plus ${usd(tax)} tax)` : ''}. Upload what the seller needs. Delivery is due by ${dayText(now + o.work_days * DAY)}. You can cancel for a full refund until work starts.`, 'deposit');
	}
	return true;
}

// ---------------------------------------------------------------------------
// Moving the money

/** Claim an order for its ending. `from` and `extra` say which states allow it. */
async function end(env: Env, id: string, outcome: Outcome, reason: string, from: string[], extra = '', binds: unknown[] = []): Promise<boolean> {
	const r = await env.DB.prepare(`UPDATE service_orders SET status = 'settling', settle_to = ?, settle_since = ?, end_reason = ?, settle_error = NULL WHERE id = ? AND status IN (${from.map(() => '?').join(',')}) AND ${CALM} ${extra}`)
		.bind(outcome, Date.now(), reason, id, ...from, ...binds).run();
	if (!r.meta.changes) return false;
	await settle(env, id);
	return true;
}

const FINAL: Record<Outcome, string> = { completed: 'completed', closed: 'closed', refund_half: 'canceled', refund_full: 'refunded', refund_all: 'refunded' };

export async function settle(env: Env, id: string) {
	const db = env.DB;
	const o = await db.prepare(`SELECT o.*, u.stripe_account_id FROM service_orders o JOIN users u ON u.id = o.seller_id WHERE o.id = ? AND o.status = 'settling' AND ${CALM}`).bind(id).first<ServiceOrder & { stripe_account_id: string | null }>();
	if (!o?.settle_to) return;
	const to = o.settle_to;
	const plan = settlement({ depositCents: o.deposit_cents, balanceCents: o.balance_cents, depositTaxCents: o.deposit_tax_cents, balanceTaxCents: o.balance_tax_cents, feePct: o.fee_pct }, to);
	const meta = { service_order_id: id, outcome: to };
	const save = (col: string, value: string) => db.prepare(`UPDATE service_orders SET ${col} = ? WHERE id = ?`).bind(value, id).run();
	const refund = async (part: 'deposit' | 'balance', pi: string | null, amount: number, done: string | null) => {
		if (!pi || !amount || done) return;
		const r = await stripeV1<{ id: string }>(env, 'POST', '/v1/refunds', { payment_intent: pi, amount, metadata: { ...meta, part } }, { idempotencyKey: `svc-refund:${id}:${part}` });
		await save(`${part}_refund_id`, r.id);
	};
	const pay = async (part: 'deposit' | 'balance', pi: string | null, amount: number, done: string | null) => {
		if (!pi || !amount || done) return;
		if (!o.stripe_account_id) throw new Error('The seller has no payout account.');
		const intent = await stripeV1<{ latest_charge?: string | null }>(env, 'GET', `/v1/payment_intents/${pi}`);
		const r = await stripeV1<{ id: string }>(env, 'POST', '/v1/transfers',
			{ amount, currency: 'usd', destination: o.stripe_account_id, transfer_group: `service_${id}`, ...(intent.latest_charge ? { source_transaction: intent.latest_charge } : {}), metadata: { ...meta, part } },
			{ idempotencyKey: `svc-transfer:${id}:${part}:${o.transfer_try}` });
		await save(`${part}_transfer_id`, r.id);
	};
	const takeBack = async (part: 'deposit' | 'balance', transfer: string | null, done: string | null) => {
		if (!transfer || done) return;
		const r = await stripeV1<{ id: string }>(env, 'POST', `/v1/transfers/${transfer}/reversals`, { metadata: { ...meta, part } }, { idempotencyKey: `svc-reversal:${id}:${part}:${o.transfer_try}` });
		await save(`${part}_reversal_id`, r.id);
	};
	try {
		// The buyer first: their refund never waits on the seller's side.
		await refund('deposit', o.deposit_pi, plan.refundDeposit, o.deposit_refund_id);
		await refund('balance', o.balance_pi, plan.refundBalance, o.balance_refund_id);
		if (to === 'refund_all') {
			await takeBack('deposit', o.deposit_transfer_id, o.deposit_reversal_id);
			await takeBack('balance', o.balance_transfer_id, o.balance_reversal_id);
		} else {
			await pay('deposit', o.deposit_pi, plan.depositNet, o.deposit_transfer_id);
			await pay('balance', o.balance_pi, plan.balanceNet, o.balance_transfer_id);
		}
	} catch (e) {
		const msg = e instanceof Error ? e.message : String(e);
		console.error('[services] settle', id, to, e);
		if (!o.settle_error) await tellAdmins(env, `Payment step stuck on service order "${o.title}": ${msg}. It retries every 15 minutes.`);
		await db.prepare('UPDATE service_orders SET settle_error = ? WHERE id = ?').bind(msg.slice(0, 300), id).run();
		return;
	}
	const now = Date.now();
	const refunded = to === 'refund_full' || to === 'refund_all';
	const fin = await db
		.prepare(
			`UPDATE service_orders SET status = ?, settle_error = NULL, issue_at = CASE WHEN ?2 = 1 THEN NULL ELSE issue_at END, refunded_at = CASE WHEN ?2 = 1 THEN ?3 ELSE refunded_at END, settled_at = COALESCE(settled_at, ?3)
			   ${refunded ? '' : ', kept_cents = ?5, kept_tax_cents = ?6, fee_cents = ?7, processing_cents = ?8, net_cents = ?9'} WHERE id = ?4 AND status = 'settling'`
				.replace('SET status = ?,', 'SET status = ?1,')
		)
		.bind(FINAL[to], refunded ? 1 : 0, now, id, ...(refunded ? [] : [plan.kept, plan.keptTax, plan.fee, plan.card, plan.net]))
		.run();
	if (!fin.meta.changes) return;
	const back = usd(plan.refundDeposit + (o.balance_pi ? plan.refundBalance : 0));
	const text: Record<Outcome, [string, string]> = {
		completed: [`"${o.title}" is paid in full. Your files are unlocked. Download and keep your own copies.`, `"${o.title}" is paid in full. ${usd(plan.net)} is on its way to your Stripe balance.`],
		closed: [`"${o.title}" is closed. You owe nothing more, and the files stay locked.`, `"${o.title}" closed with the deposit only. ${usd(plan.net)} is on its way to your Stripe balance.`],
		refund_half: [`"${o.title}" was canceled after work started. ${back} is on its way back to your card.`, `The buyer canceled "${o.title}" after you started. ${usd(plan.net)} is on its way to your Stripe balance.`],
		refund_full: [`"${o.title}" ended with a full refund. ${back} is on its way back to your card.`, `"${o.title}" ended with a full refund to the buyer.`],
		refund_all: [`"${o.title}" was refunded in full: ${back} is on its way back to your card. Your rights in the work have ended.`, `"${o.title}" was refunded in full. The rights in the work are yours again.`]
	};
	await tell(env, o.buyer_id, o, refunded || to === 'refund_half' ? 'Your refund is on its way' : `Order finished: "${o.title}"`, text[to][0], `end:${to}`);
	await tell(env, o.seller_id, o, `Order finished: "${o.title}"`, text[to][1], `end:${to}`);
}

// ---------------------------------------------------------------------------
// Working on it

export async function startWork(env: Env, o: ServiceOrder, note: string): Promise<Result> {
	if (note.length < 10) return { error: 'Say what you started on, in a sentence.' };
	const r = await env.DB.prepare(`UPDATE service_orders SET status = 'started', started_at = ?, start_note = ? WHERE id = ? AND status = 'paid' AND due_at > ?`).bind(Date.now(), note, o.id, Date.now()).run();
	if (!r.meta.changes) return STALE;
	await tell(env, o.buyer_id, o, `Work started: "${o.title}"`, `Work started on "${o.title}": ${note} If you cancel from here, you get half of your deposit back.`, 'started');
	return { ok: 'Marked as started. The buyer was told.' };
}

/** Buyer cancels. The guarded status decides between a full and a half refund, never the page they were looking at. */
export async function cancelByBuyer(env: Env, o: ServiceOrder, expected: string): Promise<Result> {
	if (expected === 'full') {
		if (await end(env, o.id, 'refund_full', 'buyer_canceled', ['paid'])) return { ok: 'Canceled. Your full deposit is on its way back.' };
		return { error: 'Work has started since you opened this page, so a full refund no longer applies. Refresh to see your options.' };
	}
	// They agreed to half, but if work never started they get it all.
	if (await end(env, o.id, 'refund_full', 'buyer_canceled', ['paid'])) return { ok: 'Work hadn’t started, so your full deposit is on its way back.' };
	if (await end(env, o.id, 'refund_half', 'buyer_canceled', ['started'], 'AND due_at > ?', [Date.now()])) return { ok: 'Canceled. Half of your deposit is on its way back.' };
	if (await end(env, o.id, 'refund_full', 'deadline', ['started'])) return { ok: 'The deadline had passed, so your full deposit is on its way back.' };
	return STALE;
}
export const cancelBySeller = async (env: Env, o: ServiceOrder): Promise<Result> =>
	(await end(env, o.id, 'refund_full', 'seller_canceled', ['paid', 'started', 'delivered', 'revising'])) ? { ok: 'Canceled. The buyer gets their full deposit back.' } : STALE;

export async function askMoreTime(env: Env, o: ServiceOrder, days: number): Promise<Result> {
	if (!Number.isInteger(days) || days < 1 || days > 30) return { error: 'Ask for 1 to 30 more days.' };
	const r = await env.DB.prepare(`UPDATE service_orders SET extend_to = due_at + ? WHERE id = ? AND status IN ('paid', 'started') AND due_at > ?`).bind(days * DAY, o.id, Date.now()).run();
	if (!r.meta.changes) return STALE;
	await tell(env, o.buyer_id, o, `More time for "${o.title}"?`, `The seller asked for ${days} more day${days === 1 ? '' : 's'} on "${o.title}". The deadline only moves if you agree.`, `extend:${o.due_at}:${days}`);
	return { ok: 'Asked. The deadline stays the same unless the buyer agrees.' };
}
export async function answerMoreTime(env: Env, o: ServiceOrder, yes: boolean): Promise<Result> {
	const r = await env.DB.prepare(`UPDATE service_orders SET due_at = ${yes ? 'extend_to' : 'due_at'}, extend_to = NULL WHERE id = ? AND extend_to = ? AND status IN ('paid', 'started')`).bind(o.id, o.extend_to).run();
	if (!r.meta.changes) return STALE;
	await tell(env, o.seller_id, o, yes ? 'More time agreed' : 'The deadline stays', yes ? `The buyer agreed. "${o.title}" is now due ${dayText(o.extend_to!)}.` : `The buyer kept the deadline for "${o.title}": ${dayText(o.due_at!)}.`, `extended:${o.extend_to}`);
	return { ok: yes ? 'Deadline moved.' : 'The deadline stays as it was.' };
}

export async function deliver(env: Env, o: ServiceOrder, f: { complete: boolean; note: string; sounds: string }): Promise<Result> {
	const db = env.DB;
	const next = o.round + 1;
	const files = await db.prepare(`SELECT COUNT(*) AS n FROM service_files WHERE order_id = ? AND side = 'seller' AND round = ?`).bind(o.id, next).first<{ n: number }>();
	if (!files?.n) return { error: 'Upload the files first.' };
	if (o.preview_round !== next) return { error: 'Add a preview the buyer can play.' };
	if (!f.complete) return { error: 'Confirm that every promised file is included.' };
	if (o.category === 'custom_beat' && !f.sounds) return { error: 'Say what samples, shared sounds or AI you used, or type "none".' };
	const now = Date.now();
	const r = await db.prepare(
		`UPDATE service_orders SET status = 'delivered', round = ?1, delivered_at = ?2, delivery_note = ?3, sounds_note = ?4, review_by = ?5, reminded_at = NULL, revision_due_at = NULL, extend_to = NULL, issue_at = NULL,
		   started_at = COALESCE(started_at, ?2) WHERE id = ?6 AND round = ?7 AND ((status IN ('paid', 'started') AND due_at > ?2) OR status = 'revising')`
	).bind(next, now, f.note, f.sounds || null, now + REVIEW_DAYS * DAY, o.id, o.round).run();
	if (!r.meta.changes) return { error: 'This can’t be delivered anymore. The deadline may have passed. Refresh to see where the order is.' };
	await tell(env, o.buyer_id, o, `Delivered: "${o.title}"`, `"${o.title}" is ready to hear. Pay the ${usd(o.balance_cents)} balance to unlock the files, ask for a revision, or close the order by ${dayText(now + REVIEW_DAYS * DAY)}.`, `delivered:${next}`);
	return { ok: 'Delivered. The buyer can play the preview now.' };
}

export async function askRevision(env: Env, o: ServiceOrder, note: string): Promise<Result> {
	if (note.length < 10) return { error: 'Tell them what to change.' };
	const r = await env.DB.prepare(`UPDATE service_orders SET status = 'revising', revisions_used = revisions_used + 1, revision_note = ?, revision_due_at = ? WHERE id = ? AND status = 'delivered' AND revisions_used < revisions`)
		.bind(note, Date.now() + REVISION_DAYS * DAY, o.id).run();
	if (!r.meta.changes) return { error: 'No revisions left on this order, or it just changed.' };
	await tell(env, o.seller_id, o, `Revision requested: "${o.title}"`, `The buyer asked for a change on "${o.title}": ${note} Deliver it within ${REVISION_DAYS} days.`, `revision:${o.revisions_used + 1}`);
	return { ok: `Sent. The seller has ${REVISION_DAYS} days.` };
}
/** A late revision: the buyer picks more time or a full refund. */
export async function lateRevision(env: Env, o: ServiceOrder, refund: boolean): Promise<Result> {
	const now = Date.now();
	if (refund) return (await end(env, o.id, 'refund_full', 'revision_late', ['revising'], 'AND revision_due_at < ?', [now])) ? { ok: 'Your full deposit is on its way back.' } : STALE;
	const r = await env.DB.prepare(`UPDATE service_orders SET revision_due_at = ? WHERE id = ? AND status = 'revising' AND revision_due_at < ?`).bind(now + REVISION_DAYS * DAY, o.id, now).run();
	if (!r.meta.changes) return STALE;
	await tell(env, o.seller_id, o, `7 more days: "${o.title}"`, `The buyer gave you until ${dayText(now + REVISION_DAYS * DAY)} to deliver the revision for "${o.title}".`, `late:${now}`);
	return { ok: 'They have 7 more days.' };
}
export const declineDelivery = async (env: Env, o: ServiceOrder): Promise<Result> =>
	(await end(env, o.id, 'closed', 'buyer_declined', ['delivered'])) ? { ok: 'Closed. You owe nothing more.' } : STALE;

export async function reportProblem(env: Env, o: ServiceOrder, text: string): Promise<Result> {
	if (text.length < 15) return { error: 'Tell us what’s wrong: which file, and how it differs from the quote.' };
	const now = Date.now();
	const r = await env.DB.prepare(`UPDATE service_orders SET issue_at = ?, issue_text = ? WHERE id = ? AND issue_at IS NULL AND (status = 'delivered' OR (status = 'completed' AND balance_paid_at > ?))`).bind(now, text, o.id, now - 14 * DAY).run();
	if (!r.meta.changes) return { error: 'A problem is already open, or this order can no longer be reported here. Email hello@auxriot.com.' };
	await tell(env, o.seller_id, o, `Problem reported: "${o.title}"`, `The buyer reported a problem with "${o.title}": ${text} AuxRiot will review it. You can add your side in messages.`, `issue:${now}`);
	await tellAdmins(env, `Problem reported on service order "${o.title}".`);
	return { ok: 'Reported. The order is paused while AuxRiot reviews it.' };
}

/** Admin decisions on a reported problem. */
export async function resolveIssue(env: Env, id: string, what: string): Promise<Result> {
	const db = env.DB;
	const o = await db.prepare('SELECT * FROM service_orders WHERE id = ?').bind(id).first<ServiceOrder>();
	if (!o) return { error: 'Order not found.' };
	const now = Date.now();
	if (what === 'refund') {
		const paid = o.status === 'completed';
		const ok = await end(env, id, paid ? 'refund_all' : 'refund_full', 'admin_refund', paid ? ['completed'] : ['paid', 'started', 'delivered', 'revising']);
		return ok ? { ok: 'Refund started. The buyer gets back everything they paid.' } : { error: 'This order can’t be refunded from its current state.' };
	}
	if (!o.issue_at) return { error: 'No open problem on this order.' };
	const due = now + REVISION_DAYS * DAY;
	if (what === 'correct') {
		await db.prepare(`UPDATE service_orders SET status = CASE WHEN status = 'delivered' THEN 'revising' ELSE status END, revision_note = issue_text, revision_due_at = CASE WHEN status = 'delivered' THEN ?1 END, correction_due_at = CASE WHEN status = 'completed' THEN ?1 END WHERE id = ?2`).bind(due, id).run();
		await tell(env, o.seller_id, o, `Correction needed: "${o.title}"`, `Please correct "${o.title}" by ${dayText(due)}: ${o.issue_text} If it isn’t fixed, the buyer is refunded.`, `correct:${now}`);
		await tell(env, o.buyer_id, o, 'We asked for a correction', `The seller has until ${dayText(due)} to correct "${o.title}".`, `correct:${now}`);
		return { ok: 'The seller has 7 days to correct it.' };
	}
	if (what === 'dismiss') {
		await db.prepare(`UPDATE service_orders SET issue_at = NULL, correction_due_at = NULL, reminded_at = NULL, review_by = CASE WHEN status = 'delivered' THEN ? ELSE review_by END WHERE id = ?`).bind(now + GRACE_DAYS * DAY, id).run();
		await tell(env, o.buyer_id, o, `Review finished: "${o.title}"`, `We reviewed the problem you reported on "${o.title}" and the order continues. Reply to hello@auxriot.com if you disagree.`, `dismiss:${now}`);
		return { ok: 'Problem closed. The order continues.' };
	}
	return { error: 'Pick an action.' };
}

// ---------------------------------------------------------------------------
// Cron, disputes and dashboard refunds

export async function runServiceTimers(env: Env) {
	if (!env.STRIPE_SECRET_KEY) return;
	const db = env.DB;
	const now = Date.now();
	const ids = async (where: string, ...b: unknown[]) => (await db.prepare(`SELECT id FROM service_orders WHERE ${where} AND ${CALM} ORDER BY random() LIMIT 25`).bind(...b).all<{ id: string }>()).results.map((r) => r.id);
	const each = async (list: string[], fn: (id: string) => Promise<unknown>) => {
		for (const id of list) await fn(id).catch((e) => console.error('[services] timer', id, e));
	};
	// Finish anything interrupted halfway.
	await each(await ids(`status = 'settling' AND settle_since < ?`, now - 2 * 60_000), (id) => settle(env, id));
	// Deadline missed with no delivery: everything back.
	await each(await ids(`status IN ('paid', 'started') AND due_at <= ?`, now), (id) => end(env, id, 'refund_full', 'deadline', ['paid', 'started'], 'AND due_at <= ?', [now]));
	// A late revision nobody dealt with for two weeks: everything back.
	await each(await ids(`status = 'revising' AND revision_due_at <= ?`, now - 14 * DAY), (id) => end(env, id, 'refund_full', 'revision_late', ['revising'], 'AND revision_due_at <= ?', [now - 14 * DAY]));
	// No answer 14 days after delivery: remind once, then close 7 days later. An open problem pauses both.
	const remind = await db.prepare(`UPDATE service_orders SET reminded_at = ?1 WHERE status = 'delivered' AND issue_at IS NULL AND reminded_at IS NULL AND review_by <= ?1 AND ${CALM} RETURNING id, title, buyer_id, balance_cents, round`).bind(now)
		.all<{ id: string; title: string; buyer_id: string; balance_cents: number; round: number }>();
	for (const o of remind.results) await tell(env, o.buyer_id, o, `Last reminder: "${o.title}"`, `"${o.title}" is waiting for you. Pay the ${usd(o.balance_cents)} balance, ask for a revision, or report a problem by ${dayText(now + GRACE_DAYS * DAY)}. After that the order closes: the seller keeps the deposit and the files stay locked.`, `remind:${o.round}:${now}`);
	await each(await ids(`status = 'delivered' AND issue_at IS NULL AND reminded_at <= ?`, now - GRACE_DAYS * DAY), (id) => end(env, id, 'closed', 'no_response', ['delivered'], 'AND issue_at IS NULL AND reminded_at <= ?', [now - GRACE_DAYS * DAY]));
}

const byPayment = (db: D1Database, pi: string | null | undefined) => (pi ? db.prepare('SELECT * FROM service_orders WHERE deposit_pi = ?1 OR balance_pi = ?1').bind(pi).first<ServiceOrder>() : null);

export async function onServiceDispute(env: Env, d: { payment_intent?: string | null; status: string }, closed: boolean): Promise<boolean> {
	const db = env.DB;
	const o = await byPayment(db, d.payment_intent);
	if (!o) return false;
	const part = o.deposit_pi === d.payment_intent ? 'deposit' : 'balance';
	await db.prepare('UPDATE service_orders SET dispute_status = ? WHERE id = ?').bind(closed ? d.status : 'open', o.id).run();
	const transfer = part === 'deposit' ? o.deposit_transfer_id : o.balance_transfer_id;
	const reversed = part === 'deposit' ? o.deposit_reversal_id : o.balance_reversal_id;
	if (!closed && transfer && !reversed) {
		// Already paid out: pull the seller's share of this payment back while the bank decides.
		const r = await stripeV1<{ id: string }>(env, 'POST', `/v1/transfers/${transfer}/reversals`, { metadata: { service_order_id: o.id, reason: 'dispute' } }, { idempotencyKey: `svc-dispute:${o.id}:${part}:${o.transfer_try}` });
		await db.prepare(`UPDATE service_orders SET ${part}_reversal_id = ? WHERE id = ?`).bind(r.id, o.id).run();
	}
	if (closed && d.status === 'won' && reversed && o.settle_to && ['completed', 'closed', 'canceled'].includes(o.status)) {
		// Won: pay that share again, as a new transfer.
		await db.prepare(`UPDATE service_orders SET ${part}_transfer_id = NULL, ${part}_reversal_id = NULL, transfer_try = transfer_try + 1, status = 'settling', settle_since = ? WHERE id = ?`).bind(Date.now(), o.id).run();
		await settle(env, o.id);
	}
	if (closed && d.status === 'lost') await db.prepare(`UPDATE service_orders SET status = 'refunded', ${part}_refund_id = 'dispute', refunded_at = ?, end_reason = 'dispute_lost' WHERE id = ?`).bind(Date.now(), o.id).run();
	await notify(db, { userId: o.seller_id, kind: 'purchase', text: closed ? `The card dispute on "${o.title}" closed: ${d.status}.` : `The buyer disputed a payment for "${o.title}". The order is on hold while AuxRiot responds.`, url: `/services/orders/${o.id}` }).catch(() => {});
	await tellAdmins(env, `Card dispute on service order "${o.title}" (${part}): ${closed ? `${d.status}. Check the other payment by hand if it was lost.` : 'opened. Respond in Stripe before the deadline.'}`);
	return true;
}

/** A full refund made in the Stripe dashboard: end the order if we were still holding the deposit. */
export async function onServiceChargeRefunded(env: Env, pi: string) {
	const o = await byPayment(env.DB, pi);
	if (!o || o.deposit_refund_id || o.balance_refund_id || o.status === 'settling') return;
	if (o.deposit_pi === pi) await env.DB.prepare(`UPDATE service_orders SET status = 'refunded', deposit_refund_id = 'stripe_dashboard', refunded_at = ?, end_reason = 'stripe_dashboard' WHERE id = ? AND status IN ('paid', 'started', 'delivered', 'revising')`).bind(Date.now(), o.id).run();
	await tellAdmins(env, `A payment on service order "${o.title}" was refunded in the Stripe dashboard. If the seller was already paid, reverse that transfer too.`);
}
