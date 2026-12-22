/**
 * Sound packs: loops and drum kits sold to many buyers under the Sound Pack License.
 * Same money path as beats (Stripe destination charge, our fee on top of processing), but
 * no holds, no SOLD and no exclusivity. Orders are only fulfilled from the signed webhook;
 * free packs are fulfilled right away.
 */
import { splitTags } from '#lib/genres.ts';
import { newId } from './util.ts';
import { stripeV1, checkoutLive } from './stripe.ts';
import { storeSettings } from './store.ts';
import { getNumberSetting } from './settings.ts';
import { esc, reverseCharge, TAX_KEY } from './checkout.ts';
import { splitSale } from '#lib/store.ts';
import { notify } from './notifications.ts';
import { layout, sendEmail } from './email.ts';
import { recordAcceptance } from './acceptances.ts';
import { businessDeadline, formatDeadline } from './bizdays.ts';
import { merchantInfo } from './merchant.ts';
import { RECORDS_CONSENT, US_CONFIRM } from '#lib/signing.ts';
import { MAX_FREE_ZIP_BYTES, MIN_PACK_CENTS, PACK_LICENSE_VERSION, packBuyerStatement } from '#lib/packs.ts';

/** Master switch (Admin > Packs). Off until the pack terms are approved; admins can always look. */
export const PACKS_OPEN_KEY = 'packs_open';
export const FREE_FOR_ALL_KEY = 'free_packs_for_all';
export const FREE_MIN_SALES_KEY = 'free_packs_min_sales';
export const FREE_MIN_SALES_DEFAULT = 10;

export const packsOpen = async (db: D1Database) => (await getNumberSetting(db, PACKS_OPEN_KEY, 0)) === 1;
export const canUsePacks = async (db: D1Database, user: SessionUser | null) => !!user?.isAdmin || (await packsOpen(db));

export type PackRow = {
	id: string; seller_id: string; status: string; kind: string; title: string; description: string; contents: string; genre: string | null; subgenres: string; price_cents: number | null;
	credit_required: number; credit_name: string | null; cover_key: string | null; demo_key: string | null; demo_peaks: string | null; demo_duration_ms: number | null;
	zip_key: string | null; zip_name: string | null; zip_size: number | null; version: number; license_version: string | null; signature: string | null; signed_at: number | null;
	acceptance_id: string | null; blocked_at: number | null; block_deadline: number | null; created_at: number; updated_at: number;
};
type Audio = { src: string; peaks: number[]; durationMs: number };
export type PackItem = {
	id: string; title: string; kind: string; genre: string | null; subgenres: string[]; priceCents: number; cover: string | null; demo: Audio | null; zipSize: number | null;
	creditRequired: boolean; creditName: string; status: string; seller: { id: string; username: string; avatarKey: string | null; color: string | null }; buyable: boolean;
};
type JoinedRow = PackRow & { username: string; avatar_key: string | null; color: string | null; payouts_enabled: number };

export const PACK_SELECT = `SELECT p.*, u.username, u.avatar_key, u.color, u.payouts_enabled FROM packs p JOIN users u ON u.id = p.seller_id`;
export const PACK_VISIBLE = `p.status = 'listed' AND u.suspended_at IS NULL AND u.shadowbanned = 0`;
const audio = (key: string | null, peaks: string | null, ms: number | null): Audio | null => (key ? { src: `/audio/${key}`, peaks: JSON.parse(peaks ?? '[]') as number[], durationMs: ms ?? 0 } : null);

export const toPack = (r: JoinedRow, live: boolean): PackItem => ({
	id: r.id, title: r.title, kind: r.kind, genre: r.genre, subgenres: splitTags(r.subgenres), priceCents: r.price_cents ?? 0, cover: r.cover_key ? `/${r.cover_key}` : null,
	demo: audio(r.demo_key, r.demo_peaks, r.demo_duration_ms), zipSize: r.zip_size, creditRequired: !!r.credit_required, creditName: r.credit_name ?? r.username, status: r.status,
	seller: { id: r.seller_id, username: r.username, avatarKey: r.avatar_key, color: r.color },
	buyable: r.status === 'listed' && r.license_version === PACK_LICENSE_VERSION && !!r.payouts_enabled && (r.price_cents === 0 || live)
});

export async function listPacks(env: Env, where: string, binds: unknown[], order = 'p.updated_at DESC', limit = 60) {
	const rows = await env.DB.prepare(`${PACK_SELECT} WHERE ${where} ORDER BY ${order} LIMIT ${limit}`).bind(...binds).all<JoinedRow>();
	const live = checkoutLive(env);
	return rows.results.map((r) => toPack(r, live));
}

export async function getPack(env: Env, id: string) {
	const row = await env.DB.prepare(`${PACK_SELECT} WHERE p.id = ?`).bind(id).first<JoinedRow & { suspended_at?: number }>();
	return row ? { row, item: toPack(row, checkoutLive(env)) } : null;
}

export async function packSounds(db: D1Database, packId: string) {
	const rows = await db.prepare('SELECT id, title, audio_key, peaks, duration_ms FROM pack_sounds WHERE pack_id = ? ORDER BY created_at').bind(packId).all<{ id: string; title: string; audio_key: string; peaks: string; duration_ms: number }>();
	return rows.results.map((s) => ({ id: s.id, title: s.title, audio: audio(s.audio_key, s.peaks, s.duration_ms)! }));
}

/**
 * Free packs cost us storage and earn nothing, so they unlock after a number of real sales:
 * delivered beats plus paid packs that were downloaded and not refunded. Admins can open them
 * to every seller for a special.
 */
export async function freePackAccess(db: D1Database, userId: string) {
	const [forAll, need, n] = await Promise.all([
		getNumberSetting(db, FREE_FOR_ALL_KEY, 0),
		getNumberSetting(db, FREE_MIN_SALES_KEY, FREE_MIN_SALES_DEFAULT),
		db
			.prepare(
				`SELECT (SELECT COUNT(*) FROM orders WHERE seller_id = ?1 AND status = 'paid' AND delivered_at IS NOT NULL)
				      + (SELECT COUNT(*) FROM pack_orders WHERE seller_id = ?1 AND status = 'paid' AND amount_cents > 0 AND first_download_at IS NOT NULL) AS n`
			)
			.bind(userId)
			.first<{ n: number }>()
	]);
	const sales = n?.n ?? 0;
	return { allowed: forAll === 1 || sales >= need, special: forAll === 1, need, sales };
}

export function missingForPack(p: PackRow) {
	const out: string[] = [];
	if (!p.cover_key) out.push('a cover');
	if (!p.demo_key) out.push('a demo');
	if (!p.zip_key) out.push('the pack ZIP');
	if (p.price_cents == null) out.push('a price');
	if (!p.contents.trim()) out.push("what's inside");
	return out;
}
export function priceProblem(cents: number | null, zipSize: number | null, freeAllowed: boolean) {
	if (cents === null) return null;
	if (cents === 0) {
		if (!freeAllowed) return "Free packs aren't unlocked for you yet. Set a price for now.";
		if ((zipSize ?? 0) > MAX_FREE_ZIP_BYTES) return 'Free packs can be up to 500 MB. Make the ZIP smaller or set a price.';
		return null;
	}
	if (cents < MIN_PACK_CENTS) return `Packs start at $${MIN_PACK_CENTS / 100}, so card fees don't eat the sale.`;
	if (cents > 100_000) return 'Packs can cost up to $1,000.';
	return null;
}

// ---------------------------------------------------------------------------
// Checkout

export async function startPackCheckout(
	env: Env, buyer: SessionUser, packId: string,
	opts: { legalName: string; agreed: boolean; records: boolean; usConfirmed: boolean; origin: string; country?: string | null; request?: Request }
): Promise<{ url: string } | { error: string }> {
	const db = env.DB;
	if (!(await canUsePacks(db, buyer))) return { error: 'Packs open soon.' };
	if (!buyer.emailVerified) return { error: 'Confirm your email first. Check your inbox for the link.' };
	const name = opts.legalName.trim().replace(/\s+/g, ' ');
	if (name.length < 3 || name.length > 100) return { error: 'Type your full legal name. It goes on your license.' };
	if (!opts.agreed) return { error: 'Tick the box to agree to the license.' };
	if (!opts.records) return { error: 'Agree to receive the order records electronically to continue.' };
	const p = await db
		.prepare(`SELECT p.*, u.username, u.stripe_account_id, u.payouts_enabled FROM packs p JOIN users u ON u.id = p.seller_id WHERE p.id = ? AND ${PACK_VISIBLE}`)
		.bind(packId)
		.first<PackRow & { username: string; stripe_account_id: string | null; payouts_enabled: number }>();
	if (!p || p.price_cents === null || !p.zip_key) return { error: 'This pack is not available right now.' };
	if (p.seller_id === buyer.id) return { error: "That's your own pack." };
	if (p.license_version !== PACK_LICENSE_VERSION || !p.signature) return { error: `${p.username} needs to sign the updated license before this pack is available.` };
	if (!p.payouts_enabled || !p.stripe_account_id) return { error: `${p.username} hasn't finished setting up payouts, so this pack isn't available right now.` };
	const free = p.price_cents === 0;
	if (!free && opts.country && opts.country !== 'US' && opts.country !== 'XX') return { error: 'Checkout is open to buyers in the United States for now.' };
	if (!free && !opts.usConfirmed) return { error: 'Confirm you are buying in the United States to continue.' };
	if (!free && !checkoutLive(env)) return { error: 'Checkout opens soon.' };
	if (await db.prepare(`SELECT 1 FROM pack_orders WHERE pack_id = ? AND buyer_id = ? AND status IN ('paid', 'refunding')`).bind(p.id, buyer.id).first()) return { error: 'You already have this pack. Find it in your purchases.' };

	const { feePct } = await storeSettings(db);
	const split = free ? { paidCents: 0, feeCents: 0, processingCents: 0, netCents: 0 } : splitSale(p.price_cents, feePct);
	const now = Date.now();
	const id = newId();
	const merchant = await merchantInfo(db);
	const credit = p.credit_name || p.username;
	const total = free ? null : `$${(split.paidCents / 100).toFixed(2)}`;
	const acceptanceId = await recordAcceptance(env, {
		kind: 'pack_order', userId: buyer.id, subjectId: id, docVersion: PACK_LICENSE_VERSION, signerName: name, capacity: 'self',
		statement: `${packBuyerStatement(p.title, total)}\n${RECORDS_CONSENT}${free ? '' : `\n${US_CONFIRM}`}`, request: opts.request,
		snapshot: { pack_id: p.id, pack_version: p.version, price_cents: split.paidCents, zip: p.zip_name, zip_key: p.zip_key, credit_required: !!p.credit_required, credit, seller_acceptance_id: p.acceptance_id }
	});
	const insert = db
		.prepare(
			`INSERT OR IGNORE INTO pack_orders (id, pack_id, buyer_id, seller_id, status, amount_cents, platform_fee_cents, processing_fee_cents, seller_net_cents, title, zip_key, zip_name,
			   pack_version, license_version, credit_required, credit_name, seller_legal_name, buyer_legal_name, acceptance_id, merchant, created_at, paid_at)
			 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
		)
		.bind(id, p.id, buyer.id, p.seller_id, free ? 'paid' : 'pending', split.paidCents, split.feeCents, split.processingCents, split.netCents, p.title, p.zip_key, p.zip_name ?? 'pack.zip',
			p.version, PACK_LICENSE_VERSION, p.credit_required, credit, p.signature, name, acceptanceId, merchant.line, now, free ? now : null);
	await insert.run();
	if (free) return { url: `/purchases?pack=${id}` };

	const email = await db.prepare('SELECT email FROM users WHERE id = ?').bind(buyer.id).first<{ email: string }>();
	const taxOn = (await getNumberSetting(db, TAX_KEY, 0)) === 1;
	const label = `"${p.title}" by ${p.username} — sound pack license`.slice(0, 250);
	try {
		const session = await stripeV1<{ id: string; url: string }>(
			env, 'POST', '/v1/checkout/sessions',
			{
				mode: 'payment', client_reference_id: id, customer_email: email?.email,
				line_items: [{ quantity: 1, price_data: { currency: 'usd', unit_amount: split.paidCents, ...(taxOn ? { tax_behavior: 'exclusive' } : {}), product_data: { name: label, metadata: { pack_id: p.id } } } }],
				payment_intent_data: { application_fee_amount: split.feeCents + split.processingCents, transfer_data: { destination: p.stripe_account_id }, description: label, metadata: { pack_order_id: id, pack_id: p.id } },
				...(taxOn ? { automatic_tax: { enabled: true }, billing_address_collection: 'required' } : {}),
				metadata: { pack_order_id: id },
				success_url: `${opts.origin}/purchases?pack=${id}`,
				cancel_url: `${opts.origin}/packs/${p.id}`
			},
			{ idempotencyKey: `pack-checkout:${id}` }
		);
		await db.prepare('UPDATE pack_orders SET stripe_session_id = ? WHERE id = ?').bind(session.id, id).run();
		return { url: session.url };
	} catch (e) {
		await db.prepare(`UPDATE pack_orders SET status = 'failed' WHERE id = ?`).bind(id).run();
		console.error('[packs] checkout', e);
		return { error: buyer.isAdmin && e instanceof Error ? `Stripe said: ${e.message}` : "Checkout couldn't start. Try again in a minute." };
	}
}

// ---------------------------------------------------------------------------
// Webhook

type Session = { id: string; payment_status?: string; payment_intent?: string | null; metadata?: { pack_order_id?: string }; total_details?: { amount_tax?: number } };

/** Returns true when the Checkout session belongs to a pack order (so the beat handlers skip it). */
export async function onPackSession(env: Env, type: string, s: Session): Promise<boolean> {
	const id = s.metadata?.pack_order_id;
	if (!id) return false;
	const db = env.DB;
	if (type.endsWith('expired') || type.endsWith('failed')) {
		await db.prepare(`UPDATE pack_orders SET status = ? WHERE id = ? AND status = 'pending'`).bind(type.endsWith('expired') ? 'expired' : 'failed', id).run();
		return true;
	}
	if (type === 'checkout.session.completed' && s.payment_status === 'unpaid') return true; // still settling
	const o = await db.prepare('SELECT pack_id, buyer_id, seller_id, status, title, amount_cents, seller_net_cents, platform_fee_cents, processing_fee_cents FROM pack_orders WHERE id = ?').bind(id)
		.first<{ pack_id: string; buyer_id: string; seller_id: string; status: string; title: string; amount_cents: number; seller_net_cents: number; platform_fee_cents: number; processing_fee_cents: number }>();
	if (!o || !['pending', 'expired', 'failed'].includes(o.status)) return true; // Stripe retries are normal
	const tax = s.total_details?.amount_tax ?? 0;
	const owned = await db.prepare(`SELECT 1 FROM pack_orders WHERE pack_id = ? AND buyer_id = ? AND status = 'paid' AND id != ?`).bind(o.pack_id, o.buyer_id, id).first();
	if (owned && s.payment_intent) {
		// Paid twice for the same pack (two tabs): give the second payment back at our cost.
		await reverseCharge(env, { ref: id, paymentIntent: s.payment_intent, alreadyReversed: false, ordinary: false, feeBackCents: 0, metadata: { pack_order_id: id, reason: 'duplicate' } });
		await db.prepare(`UPDATE pack_orders SET status = 'refunded', paid_at = ?, refunded_at = ?, refund_reason = 'duplicate', refund_fault = 'auxriot', tax_cents = ?, stripe_payment_intent = ?, transfer_reversed = 1 WHERE id = ?`)
			.bind(Date.now(), Date.now(), tax, s.payment_intent, id).run();
		await notify(db, { userId: o.buyer_id, kind: 'order_refunded', text: `You paid twice for "${o.title}", so we refunded the second payment.`, url: '/purchases' }).catch(() => {});
		return true;
	}
	const r = await db.prepare(`UPDATE pack_orders SET status = 'paid', paid_at = ?, stripe_session_id = ?, stripe_payment_intent = ?, tax_cents = ? WHERE id = ? AND status IN ('pending', 'expired', 'failed')`)
		.bind(Date.now(), s.id, s.payment_intent ?? null, tax, id).run();
	if (!r.meta.changes) return true;
	await notify(db, { userId: o.seller_id, kind: 'beat_sold', text: `You sold a copy of "${o.title}". You earn $${(o.seller_net_cents / 100).toFixed(2)}.`, url: '/settings/payouts/statements' }).catch(() => {});
	await sendPackReceipt(env, id).catch((e) => console.error('[packs] receipt', e));
	return true;
}

async function sendPackReceipt(env: Env, id: string) {
	const o = await env.DB.prepare('SELECT o.*, u.email, s.username AS seller FROM pack_orders o JOIN users u ON u.id = o.buyer_id JOIN users s ON s.id = o.seller_id WHERE o.id = ?').bind(id)
		.first<{ title: string; amount_cents: number; tax_cents: number; merchant: string | null; email: string; seller: string }>();
	if (!o) return;
	const $ = (c: number) => `$${(c / 100).toFixed(2)}`;
	const rows = [['Order', id.toUpperCase()], ['Pack', `"${o.title}" by @${o.seller}`], ['Price', $(o.amount_cents)], ['Tax', $(o.tax_cents)], ['Total charged', $(o.amount_cents + o.tax_cents)], ['Payment', o.merchant ?? '']];
	await sendEmail(env, {
		to: o.email, idempotencyKey: `pack-receipt:${id}`, subject: `Receipt and license: "${o.title}"`,
		html: layout({
			kicker: 'Receipt · sound pack', headline: 'Your pack is ready',
			body: `<table style="border-collapse:collapse;width:100%">${rows.map(([k, v]) => `<tr><td style="padding:4px 8px 4px 0;color:#888">${esc(k)}</td><td style="padding:4px 0">${esc(v)}</td></tr>`).join('')}</table><p>Download it and view your license any time from your purchases. You can cancel for a full refund until you start the download.</p>`,
			button: 'Download your pack', url: `https://auxriot.com/purchases?pack=${id}`, footer: `Order ${id.toUpperCase()} · Questions or refunds: hello@auxriot.com`
		}),
		text: `${rows.map(([k, v]) => `${k}: ${v}`).join('\n')}\n\nDownload and license: https://auxriot.com/purchases?pack=${id}`
	});
}

// ---------------------------------------------------------------------------
// Refunds and disputes

/** Buyer cancels before starting the download. The status flip is what stops a download racing the refund. */
export async function cancelPackOrder(env: Env, id: string, buyerId: string) {
	// While a copyright notice blocks the pack, the refund never costs the maker the card fees.
	const blocked = await blockedFor(env, id, buyerId);
	return blocked ? refund(env, id, 'copyright_block', 'auxriot', {}) : refund(env, id, 'buyer_cancel', 'ordinary', { buyerId });
}
const blockedFor = (env: Env, id: string, buyerId: string) =>
	env.DB.prepare(`SELECT 1 FROM pack_orders o JOIN packs p ON p.id = o.pack_id WHERE o.id = ? AND o.buyer_id = ? AND o.status = 'paid' AND p.blocked_at IS NOT NULL`).bind(id, buyerId).first();
/** Store Terms §7: while the pack is blocked, a buyer gets a full refund on request, downloaded or not. */
export async function refundBlockedPack(env: Env, id: string, buyerId: string) {
	if (!(await blockedFor(env, id, buyerId))) return { error: 'This order is not blocked.' };
	return refund(env, id, 'copyright_block', 'auxriot', {});
}
/** Admin refund (broken, missing or misdescribed files; copyright). */
export const refundPackOrder = (env: Env, id: string, reason: string, fault: 'ordinary' | 'auxriot') => refund(env, id, reason, fault, {});

async function refund(env: Env, id: string, reason: string, fault: 'ordinary' | 'auxriot', who: { buyerId?: string }): Promise<{ ok: true } | { error: string }> {
	const db = env.DB;
	const o = await db
		.prepare(
			who.buyerId
				? `UPDATE pack_orders SET status = 'refunding' WHERE id = ? AND status = 'paid' AND amount_cents > 0 AND first_download_at IS NULL AND buyer_id = ? RETURNING *`
				: `UPDATE pack_orders SET status = 'refunding' WHERE id = ? AND status IN ('paid', 'refunding') AND amount_cents > 0 RETURNING *`
		)
		.bind(id, ...(who.buyerId ? [who.buyerId] : []))
		.first<{ stripe_payment_intent: string | null; transfer_reversed: number; platform_fee_cents: number; amount_cents: number; tax_cents: number; buyer_id: string; seller_id: string; title: string; processing_fee_cents: number }>();
	if (!o) return { error: who.buyerId ? 'This order can no longer be canceled. For a problem with the files, email hello@auxriot.com.' : 'Only paid pack orders can be refunded.' };
	try {
		if (!o.stripe_payment_intent) throw new Error('No payment on this order.');
		await reverseCharge(env, { ref: id, paymentIntent: o.stripe_payment_intent, alreadyReversed: !!o.transfer_reversed, ordinary: fault === 'ordinary', feeBackCents: o.platform_fee_cents, metadata: { pack_order_id: id, reason, fault } });
	} catch (e) {
		await db.prepare(`UPDATE pack_orders SET status = 'paid' WHERE id = ? AND status = 'refunding'`).bind(id).run();
		console.error('[packs] refund', e);
		return { error: "The refund didn't go through. Try again, or email hello@auxriot.com with your order number." };
	}
	await db.prepare(`UPDATE pack_orders SET status = 'refunded', refunded_at = ?, refund_reason = ?, refund_fault = ?, transfer_reversed = 1 WHERE id = ?`).bind(Date.now(), reason, fault, id).run();
	await notifyPackRefund(db, o);
	return { ok: true };
}

type Copy = { id: string; buyer_id: string; amount_cents: number; email: string };
const paidCopies = async (db: D1Database, packId: string) =>
	(await db.prepare(`SELECT o.id, o.buyer_id, o.amount_cents, u.email FROM pack_orders o JOIN users u ON u.id = o.buyer_id WHERE o.pack_id = ? AND o.status = 'paid'`).bind(packId).all<Copy>()).results;

/** A valid copyright notice closes every copy's download. Buyers and the maker get the exact refund deadline. */
export async function blockPack(env: Env, packId: string, origin: string): Promise<{ deadline: number } | { error: string }> {
	const db = env.DB;
	const now = Date.now();
	const deadline = businessDeadline(now);
	// Blocking twice must not push the deadline back.
	const p = await db.prepare(`UPDATE packs SET status = 'removed', blocked_at = ?, block_deadline = ?, updated_at = ? WHERE id = ? AND blocked_at IS NULL RETURNING title, seller_id`)
		.bind(now, deadline, now, packId).first<{ title: string; seller_id: string }>();
	if (!p) return { error: 'That pack is already blocked, or it no longer exists.' };
	const when = formatDeadline(deadline);
	for (const o of await paidCopies(db, packId)) {
		const paid = o.amount_cents > 0;
		await notify(db, { userId: o.buyer_id, kind: 'order_refunded', text: `"${p.title}" is blocked by a copyright notice.${paid ? ` Refund any time, or automatically on ${when}.` : ''}`, url: `/purchases?pack=${o.id}` }).catch(() => {});
		if (!paid) continue;
		const text = `Your pack "${p.title}" is temporarily unavailable because of a copyright notice. You can take a full refund now, or wait. If it's still blocked on ${when}, we start your full refund automatically. If access returns by then and you haven't asked for a refund, your order continues. Until this is settled, hold off on new uses of these sounds.`;
		await sendEmail(env, {
			to: o.email, idempotencyKey: `pack-block:${o.id}:${now}`, subject: `Your pack "${p.title}" is temporarily unavailable`,
			html: layout({ kicker: 'Order update', headline: 'Pack temporarily unavailable', body: `<p>${esc(text)}</p>`, button: 'See your options', url: `${origin}/purchases?pack=${o.id}`, footer: `Order ${o.id.toUpperCase()} · Questions: hello@auxriot.com` }),
			text: `${text}\n\n${origin}/purchases?pack=${o.id}`
		}).catch(() => {});
	}
	await notify(db, { userId: p.seller_id, kind: 'order_refunded', text: `A copyright notice blocked "${p.title}". Paid copies are refunded automatically if it's still blocked on ${when}. Email hello@auxriot.com with your side.`, url: '/settings/payouts/statements' }).catch(() => {});
	return { deadline };
}

/** Lift a takedown or block. Orders that weren't refunded continue; the maker has to sign again to relist. */
export async function restorePack(env: Env, packId: string) {
	const db = env.DB;
	const p = await db.prepare('SELECT title, seller_id, blocked_at FROM packs WHERE id = ?').bind(packId).first<{ title: string; seller_id: string; blocked_at: number | null }>();
	const r = await db.prepare(`UPDATE packs SET status = 'unlisted', blocked_at = NULL, block_deadline = NULL, updated_at = ? WHERE id = ? AND status = 'removed'`).bind(Date.now(), packId).run();
	if (!p?.blocked_at || !r.meta.changes) return;
	for (const o of await paidCopies(db, packId)) await notify(db, { userId: o.buyer_id, kind: 'order_refunded', text: `"${p.title}" is available again. Your order continues.`, url: `/purchases?pack=${o.id}` }).catch(() => {});
	await notify(db, { userId: p.seller_id, kind: 'order_refunded', text: `Access to "${p.title}" was restored. Sign it again to put it back on the store.`, url: `/sell/pack/${packId}` }).catch(() => {});
}

/** Cron: refund every paid copy of a pack that is still blocked at its deadline. */
export async function runPackTimers(env: Env) {
	if (!env.STRIPE_SECRET_KEY) return;
	// Random order, so a few refunds that keep failing can't hold up everyone else's.
	const due = await env.DB.prepare(`SELECT o.id FROM pack_orders o JOIN packs p ON p.id = o.pack_id WHERE o.status = 'paid' AND o.amount_cents > 0 AND p.blocked_at IS NOT NULL AND p.block_deadline <= ? ORDER BY random() LIMIT 40`)
		.bind(Date.now()).all<{ id: string }>();
	for (const o of due.results) {
		const r = await refund(env, o.id, 'copyright_block', 'auxriot', {});
		if ('error' in r) console.error('[timers] pack block refund', o.id, r.error);
	}
}

async function notifyPackRefund(db: D1Database, o: { buyer_id: string; seller_id: string; title: string; amount_cents: number; tax_cents: number }) {
	await notify(db, { userId: o.buyer_id, kind: 'order_refunded', text: `Refunded: $${((o.amount_cents + o.tax_cents) / 100).toFixed(2)} for "${o.title}" is on its way back to your card.`, url: '/purchases' }).catch(() => {});
	await notify(db, { userId: o.seller_id, kind: 'order_refunded', text: `A sale of "${o.title}" was refunded. Your statement shows the details.`, url: '/settings/payouts/statements' }).catch(() => {});
}

/** Refund made in the Stripe dashboard: mirror it. */
export async function onPackChargeRefunded(env: Env, paymentIntent: string) {
	const o = await env.DB.prepare(`UPDATE pack_orders SET status = 'refunded', refunded_at = ?, refund_reason = COALESCE(refund_reason, 'stripe_dashboard') WHERE stripe_payment_intent = ? AND status = 'paid' RETURNING buyer_id, seller_id, title, amount_cents, tax_cents`)
		.bind(Date.now(), paymentIntent).first<{ buyer_id: string; seller_id: string; title: string; amount_cents: number; tax_cents: number }>();
	if (o) await notifyPackRefund(env.DB, o);
}

type Dispute = { charge: string; payment_intent?: string | null; status: string; amount: number };
/** Chargebacks work like beats: the seller's share is pulled back while it's open and repaid if we win. */
export async function onPackDispute(env: Env, d: Dispute, closed: boolean): Promise<boolean> {
	const db = env.DB;
	const o = await db.prepare('SELECT o.id, o.seller_id, o.title, o.seller_net_cents, o.transfer_reversed, u.stripe_account_id FROM pack_orders o JOIN users u ON u.id = o.seller_id WHERE o.stripe_payment_intent = ?')
		.bind(d.payment_intent ?? '').first<{ id: string; seller_id: string; title: string; seller_net_cents: number; transfer_reversed: number; stripe_account_id: string | null }>();
	if (!o) return false;
	const meta = { pack_order_id: o.id };
	if (!closed) {
		if (!o.transfer_reversed) {
			const charge = await stripeV1<{ transfer?: string | null }>(env, 'GET', `/v1/charges/${d.charge}`);
			if (charge.transfer) {
				await stripeV1(env, 'POST', `/v1/transfers/${charge.transfer}/reversals`, { refund_application_fee: true, metadata: { ...meta, reason: 'dispute' } }, { idempotencyKey: `dispute-reversal:${o.id}` });
				await db.prepare('UPDATE pack_orders SET transfer_reversed = 1 WHERE id = ?').bind(o.id).run();
			}
		}
	} else if (d.status === 'won' && o.transfer_reversed && o.stripe_account_id) {
		await stripeV1(env, 'POST', '/v1/transfers', { amount: o.seller_net_cents, currency: 'usd', destination: o.stripe_account_id, source_transaction: d.charge, metadata: { ...meta, reason: 'dispute_won' } }, { idempotencyKey: `dispute-repay:${o.id}` });
		await db.prepare('UPDATE pack_orders SET transfer_reversed = 0 WHERE id = ?').bind(o.id).run();
	} else if (d.status === 'lost') {
		await db.prepare(`UPDATE pack_orders SET status = 'refunded', refunded_at = ?, refund_reason = 'dispute_lost' WHERE id = ? AND status = 'paid'`).bind(Date.now(), o.id).run();
	}
	await db.prepare('UPDATE pack_orders SET dispute_status = ? WHERE id = ?').bind(d.status, o.id).run();
	await notify(db, { userId: o.seller_id, kind: 'order_refunded', text: closed ? `The card dispute on "${o.title}" closed: ${d.status}.` : `A buyer disputed the charge for "${o.title}". Your payout for it is on hold while AuxRiot responds.`, url: '/settings/payouts/statements' }).catch(() => {});
	const admins = await db.prepare('SELECT id FROM users WHERE is_admin = 1').all<{ id: string }>();
	for (const a of admins.results) await notify(db, { userId: a.id, kind: 'report_actioned', text: `Chargeback on pack "${o.title}": ${closed ? d.status : 'opened. Respond in Stripe before the deadline'}.`, url: '/admin/packs' }).catch(() => {});
	return true;
}
