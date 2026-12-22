import { test, expect, type Page } from '@playwright/test';
import { action, expectNoHorizontalScroll, one, signup, sql, stripeEvent, uid, wavs } from './helpers';

// Service orders: signed quote, 50% held, start, delivery, revision, balance, payout, and every refund path.
const DAY = 86_400_000;
const setting = (v: string) => sql(`INSERT OR REPLACE INTO settings (key, value, updated_at, updated_by) VALUES ('services_pay_open', '${v}', 1, 'robot')`);
test.afterAll(() => { sql(`DELETE FROM settings WHERE key = 'services_pay_open'`); });

type O = Record<string, string | number | null>;
const get = (id: string) => one<O>(`SELECT * FROM service_orders WHERE id = '${id}'`);

test('services: quote, deposit, deliver, revise, pay, refunds and deadlines', async ({ browser, baseURL }) => {
	test.setTimeout(300_000);
	const s = await signup(browser, 'sv');
	const b = await signup(browser, 'sb');
	const x = await signup(browser, 'sx', { admin: true });
	sql(`UPDATE users SET payouts_enabled = 1, stripe_account_id = 'acct_robot' WHERE id = '${s.id}'`);
	const sid = uid(), cid = uid();
	sql(`INSERT INTO services (id, user_id, category, title, description, price_from_cents, turnaround_days, revisions, status, created_at, updated_at) VALUES ('${sid}', '${s.id}', 'mixing', 'Robo mix', 'x', 5000, 5, 1, 'active', 1, 1)`);
	sql(`INSERT INTO conversations (id, service_id, buyer_id, seller_id, last_message_at, created_at) VALUES ('${cid}', '${sid}', '${b.id}', '${s.id}', 1, 1)`);
	const q = { title: 'Mix my song', scope: 'Full mix of one song with vocals', files: 'WAV and MP3', days: 5, revisions: 1, price: '100', signature: 'Sam Seller', agree: 'on' };
	const cron = () => fetch(baseURL + '/cdn-cgi/local/scheduled');
	const act = async (p: Page, id: string, name: string, f: Record<string, string | number> = {}) => (await action(p, `/services/orders/${id}`, name, f)).type;
	const pay = async (id: string, part: string, tax = 0) => {
		const pi = `pi_${part}_${uid()}`;
		const ev = { id: `cs_${uid()}`, payment_status: 'paid', payment_intent: pi, metadata: { service_order_id: id, part }, total_details: { amount_tax: tax } };
		expect((await stripeEvent(baseURL!, 'checkout.session.completed', ev)).status).toBe(200);
		return { pi, again: () => stripeEvent(baseURL!, 'checkout.session.completed', ev) };
	};
	const quote = async () => {
		await action(s.page, `/messages/${cid}`, 'quote', q);
		return one<{ id: string }>(`SELECT id FROM service_orders WHERE conversation_id = '${cid}' AND status = 'quoted'`).id;
	};
	const paidOrder = async () => { const id = await quote(); await pay(id, 'deposit'); return id; };

	// Closed: no quotes, no button, terms hidden.
	setting('0');
	await s.page.goto(`/messages/${cid}`);
	await expect(s.page.getByText('Send a quote')).toHaveCount(0);
	expect((await action(s.page, `/messages/${cid}`, 'quote', q)).type).toBe('failure');
	expect((await b.page.goto('/services/terms'))!.status()).toBe(404);
	setting('1');
	expect((await action(b.page, `/messages/${cid}`, 'quote', q)).type).toBe('failure'); // buyers can't quote
	expect((await action(s.page, `/messages/${cid}`, 'quote', { ...q, price: '501' })).type).toBe('failure'); // over the launch limit

	// Quote through the real form.
	await s.page.reload();
	await s.page.getByText('Send a quote').click();
	for (const k of ['title', 'scope', 'files', 'price', 'signature'] as const) await s.page.locator(`.quote [name=${k}]`).fill(q[k]);
	await s.page.locator('.quote [name=agree]').check();
	await s.page.getByRole('button', { name: 'Sign and send quote' }).click();
	await expect(s.page).toHaveURL(/\/services\/orders\//);
	const id = s.page.url().split('/').pop()!;
	expect((await x.page.goto(`/services/orders/${id}`))!.status()).toBe(404); // private to the two of them

	await b.page.goto(`/services/orders/${id}`);
	await expect(b.page.getByRole('button', { name: 'Pay $50.00 deposit' })).toBeVisible();
	await expectNoHorizontalScroll(b.page);
	await b.page.screenshot({ path: 'test-results/service-quote.png', fullPage: true });
	expect(await act(b.page, id, 'deposit', { signature: 'Bo Buyer', agree: 'on', records: 'on' })).toBe('failure'); // no US confirmation
	const dep = await pay(id, 'deposit', 350);
	await dep.again();
	expect(get(id)).toMatchObject({ status: 'paid', deposit_tax_cents: 350, deposit_transfer_id: null });
	// A second deposit payment goes straight back.
	await pay(id, 'deposit');
	expect(get(id)).toMatchObject({ status: 'paid', deposit_pi: dep.pi });

	// Work, delivery through the real uploads.
	expect(await act(b.page, id, 'start', { note: 'pretending to be the seller' })).toBe('failure');
	expect(await act(s.page, id, 'deliver', { complete: 'on' })).toBe('failure'); // nothing uploaded
	expect(await act(s.page, id, 'start', { note: 'Set levels on the drums' })).toBe('success');
	expect(await act(b.page, id, 'cancel', { expected: 'full' })).toBe('failure'); // stale page can't surprise anyone
	const deliver = async () => {
		await s.page.goto(`/services/orders/${id}`);
		await s.page.locator('#deliver form[action="?/preview"] input[type=file]').setInputFiles(wavs()[0]);
		await s.page.getByRole('button', { name: 'Save preview' }).click({ timeout: 30_000 });
		await expect(s.page.locator('.success')).toContainText('Preview saved');
		await s.page.locator('#deliver .up input[type=file]').setInputFiles(wavs()[1]);
		await expect(s.page.locator('#deliver .acts')).toHaveCount(1);
		await s.page.locator('#deliver [name=complete]').check();
		await s.page.getByRole('button', { name: 'Deliver', exact: true }).click();
		await expect(s.page.locator('.success')).toContainText('Delivered');
	};
	await deliver();
	const file = () => one<{ id: string }>(`SELECT id FROM service_files WHERE order_id = '${id}' ORDER BY round DESC`).id;
	expect((await b.page.request.get(`/services/orders/${id}/file/${file()}`)).status()).toBe(403);
	expect((await b.page.request.get(`/services/orders/${id}/preview`)).status()).toBe(200);
	expect((await x.page.request.get(`/services/orders/${id}/preview`)).status()).toBe(404);
	expect((await b.page.request.get(`/audio/${get(id).preview_key}`)).status()).toBe(404); // not on the public path
	expect(await act(b.page, id, 'cancel', { expected: 'half' })).toBe('failure');
	expect(await act(b.page, id, 'revise', { note: 'Turn the vocal up please' })).toBe('success');
	await deliver();
	expect(await act(b.page, id, 'revise', { note: 'One more change please' })).toBe('failure'); // used up
	await b.page.goto(`/services/orders/${id}`);
	await expectNoHorizontalScroll(b.page);
	await b.page.screenshot({ path: 'test-results/service-delivered.png', fullPage: true });
	await pay(id, 'balance', 350);
	expect(get(id)).toMatchObject({ status: 'completed', kept_cents: 10000, fee_cents: 2000, processing_cents: 350, net_cents: 7650, settle_error: null });
	expect(get(id).deposit_transfer_id && get(id).balance_transfer_id).toBeTruthy();
	expect((await b.page.request.get(`/services/orders/${id}/file/${file()}`)).status()).toBe(200);
	await s.page.goto('/settings/payouts/statements');
	await expect(s.page.locator('main')).toContainText('Mix my song');
	await b.page.goto('/purchases');
	await expect(b.page.locator('main')).toContainText('Mix my song');

	// A problem after paying: admin refunds both halves, files lock, transfers come back.
	expect(await act(b.page, id, 'report', { text: 'The WAV is silent after one minute' })).toBe('success');
	await x.page.goto('/admin/services');
	await expect(x.page.locator('main')).toContainText('silent after one minute');
	expect((await action(x.page, '/admin/services', 'resolve', { id, what: 'refund' })).type).toBe('success');
	expect(get(id).status).toBe('refunded');
	expect(get(id).deposit_reversal_id && get(id).balance_reversal_id && get(id).balance_refund_id).toBeTruthy();
	expect((await b.page.request.get(`/services/orders/${id}/file/${file()}`)).status()).toBe(403);

	// Cancel before start: all back. After start: half, with the fee only on what's kept.
	const c1 = await paidOrder();
	await act(b.page, c1, 'cancel', { expected: 'full' });
	expect(get(c1)).toMatchObject({ status: 'refunded', deposit_transfer_id: null, net_cents: null });
	const c2 = await paidOrder();
	await act(s.page, c2, 'start', { note: 'Set levels on the drums' });
	await act(b.page, c2, 'cancel', { expected: 'half' });
	expect(get(c2)).toMatchObject({ status: 'canceled', kept_cents: 2500, fee_cents: 500, processing_cents: 175, net_cents: 1825 });

	// Missed deadline: refunded by the timer, not the buyer.
	const c3 = await paidOrder();
	sql(`UPDATE service_orders SET due_at = ${Date.now() - 1000} WHERE id = '${c3}'`);
	expect(await act(s.page, c3, 'start', { note: 'Too late to start now' })).toBe('failure');
	await cron();
	await expect.poll(() => get(c3).status, { timeout: 15_000 }).toBe('refunded');

	// Silence: a problem pauses the timer; otherwise one reminder, then deposit only. A late balance is returned.
	const c4 = await paidOrder();
	sql(`UPDATE service_orders SET status = 'delivered', round = 1, delivered_at = 1, review_by = 1, issue_at = 1 WHERE id = '${c4}'`);
	await cron();
	expect(get(c4)).toMatchObject({ status: 'delivered', reminded_at: null });
	sql(`UPDATE service_orders SET issue_at = NULL WHERE id = '${c4}'`);
	await cron();
	await expect.poll(() => !!get(c4).reminded_at, { timeout: 15_000 }).toBe(true);
	expect(get(c4).status).toBe('delivered');
	sql(`UPDATE service_orders SET reminded_at = ${Date.now() - 8 * DAY} WHERE id = '${c4}'`);
	await cron();
	await expect.poll(() => get(c4).status, { timeout: 15_000 }).toBe('closed');
	expect(get(c4)).toMatchObject({ net_cents: 3825, balance_pi: null });
	await pay(c4, 'balance');
	expect(get(c4)).toMatchObject({ status: 'closed', balance_pi: null });

	// An open card dispute freezes the held deposit.
	const c5 = await paidOrder();
	await stripeEvent(baseURL!, 'charge.dispute.created', { id: 'dp_1', payment_intent: get(c5).deposit_pi, status: 'needs_response' });
	expect(await act(b.page, c5, 'cancel', { expected: 'full' })).toBe('failure');
	expect(get(c5)).toMatchObject({ status: 'paid', dispute_status: 'open' });
});
