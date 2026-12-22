import { test, expect } from '@playwright/test';
import { existsSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { action, expectNoHorizontalScroll, guest, one, signup, sql, stripeEvent, uid, wavs } from './helpers';

// Sound packs: hidden until opened, built with cover/demo/sounds/ZIP, sold to many buyers,
// refundable until the download starts, and free packs unlock after real sales.

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
function zip() {
	const f = join(tmpdir(), 'auxriot-robot-pack.zip');
	// A real, empty-entry archive: one stored file "kick.txt".
	if (!existsSync(f)) {
		const name = Buffer.from('kick.txt'), h = Buffer.alloc(30), c = Buffer.alloc(46), e = Buffer.alloc(22);
		h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(name.length, 26);
		c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(name.length, 28);
		e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(1, 8); e.writeUInt16LE(1, 10); e.writeUInt32LE(46 + name.length, 12); e.writeUInt32LE(30 + name.length, 16);
		writeFileSync(f, Buffer.concat([h, name, c, name, e]));
	}
	return f;
}
const setting = (k: string, v: string) => sql(`INSERT OR REPLACE INTO settings (key, value, updated_at, updated_by) VALUES ('${k}', '${v}', 1, 'robot')`);

test.afterAll(() => {
	sql(`DELETE FROM settings WHERE key IN ('packs_open', 'free_packs_for_all', 'free_packs_min_sales')`);
});

test('packs: build, list, sell to many, refund rules, free-pack unlock', async ({ browser, baseURL }) => {
	test.setTimeout(300_000);
	const s = await signup(browser, 'pk');
	const b1 = await signup(browser, 'pb');
	const b2 = await signup(browser, 'pc');
	const page = s.page;
	const title = `Night Kit ${uid()}`;

	// Hidden until an admin opens it.
	setting('packs_open', '0');
	expect((await page.goto('/packs'))!.status()).toBe(404);
	expect((await page.goto('/sell/pack'))!.status()).toBe(404);
	await page.goto('/store/faq');
	await expect(page.locator('main')).not.toContainText('What is a sound pack?');
	expect((await page.goto('/store/pack-license'))!.status()).toBe(404);
	setting('packs_open', '1');
	expect((await page.goto('/store/pack-license'))!.status()).toBe(200);
	await page.goto('/store/faq');
	await expect(page.locator('main')).toContainText('What is a sound pack?');

	await page.goto('/sell/pack');
	await page.locator('#title').fill(title);
	await page.locator('#kind').selectOption('drums');
	await page.getByRole('button', { name: 'Continue' }).click();
	await expect(page).toHaveURL(/\/sell\/pack\/[\w-]+$/);
	const id = page.url().split('/').pop()!;
	expect((await b1.page.goto(`/sell/pack/${id}`))!.status()).toBe(403);
	expect((await b1.page.goto(`/packs/${id}`))!.status()).toBe(404);

	// Cover, demo, a showcased sound and the ZIP, all through the real upload paths.
	await page.locator('#cover input[type=file]').setInputFiles({ name: 'c.png', mimeType: 'image/png', buffer: PNG });
	await expect(page.locator('#cover img')).toBeVisible();
	await page.locator('#demo input[type=file]').setInputFiles(wavs()[0]);
	await page.getByRole('button', { name: 'Save demo' }).click({ timeout: 30_000 });
	await expect(page.locator('.success')).toContainText('Demo saved');
	await page.locator('#sounds input[type=file]').setInputFiles(wavs()[1]);
	await page.locator('#sound_title').fill('Dusty snare', { timeout: 30_000 });
	await page.getByRole('button', { name: 'Add sound' }).click();
	await expect(page.locator('#sounds .sound')).toHaveCount(1);
	await page.locator('#zip input[type=file]').setInputFiles({ name: 'fake.zip', mimeType: 'application/zip', buffer: Buffer.from('not a zip at all, sorry') });
	await expect(page.locator('#zip .error')).toContainText(/real .zip/);
	await page.locator('#zip input[type=file]').setInputFiles(zip());
	await expect(page.locator('#zip .cur')).toBeVisible();

	// Free is locked for a new seller; $25 with required credit works once payouts are on.
	await page.locator('#contents').fill('20 kicks\n15 snares');
	await page.locator('#price').fill('0');
	await page.getByRole('button', { name: 'Save draft' }).click();
	await expect(page.locator('.error')).toContainText(/Free packs aren't unlocked/);
	await page.locator('#price').fill('25');
	await page.locator('input[name=credit_required][value="1"]').check();
	await page.locator('#credit_name').fill('Night Maker');
	for (const c of await page.locator('input[name=commit]').all()) await c.check();
	await page.locator('#signature').fill('Pack Maker');
	const sign = page.getByRole('button', { name: 'Sign and list this pack' });
	await sign.click();
	await expect(page.locator('.error')).toContainText(/Set up payouts/);
	sql(`UPDATE users SET payouts_enabled = 1, stripe_account_id = 'acct_robot' WHERE id = '${s.id}'`);
	await sign.click();
	await expect(page.locator('.success')).toContainText(/on the store/);
	// Listed packs are locked, including their files.
	const locked = await action(page, `/sell/pack/${id}`, 'save', { title: 'Sneaky', kind: 'drums', price: 1 });
	expect(locked.type).toBe('failure');
	expect((await page.request.post('/api/packs/upload', { data: { op: 'start', listingId: id, fileName: 'x.zip', size: 100 } })).status()).toBe(400);

	// A guest finds it and hears it; the ZIP itself is not public.
	const g = await guest(browser);
	await g.goto(`/packs?q=${encodeURIComponent(title)}`);
	await expect(g.locator('article.pack', { hasText: title })).toContainText('$25');
	await expectNoHorizontalScroll(g);
	await g.goto(`/packs/${id}`);
	await expect(g.locator('.credit')).toContainText('Night Maker');
	await expect(g.locator('.sounds li')).toHaveCount(1);
	await expect(g.locator('.inside')).toContainText('15 snares');
	await expectNoHorizontalScroll(g);
	const z = one<{ zip_key: string }>(`SELECT zip_key FROM packs WHERE id = '${id}'`).zip_key;
	expect((await g.request.get(`/audio/${z}`)).status()).toBe(404);
	expect((await g.request.get(`/pack-covers/${z}`)).status()).toBe(404);

	const buy = async (p: typeof b1, name: string) => {
		await p.page.goto(`/packs/${id}`);
		await p.page.locator('a.get').click();
		await p.page.locator('#legal').fill(name);
		await p.page.locator('input[name=agree]').check();
		await p.page.locator('input[name=records]').check();
		await expect(p.page.locator('button.pay')).toBeDisabled();
		await p.page.locator('input[name=us]').check();
		await p.page.locator('button.pay').click();
		await expect(p.page.locator('.error')).toContainText(/checkout couldn't start/i); // the robot stops at Stripe
		const o = one<{ id: string; amount_cents: number; seller_net_cents: number; platform_fee_cents: number }>(`SELECT * FROM pack_orders WHERE pack_id = '${id}' AND buyer_id = '${p.id}' ORDER BY created_at DESC`);
		expect(o).toMatchObject({ amount_cents: 2500, platform_fee_cents: 500 });
		const paid = { id: `cs_${o.id}`, payment_status: 'paid', payment_intent: `pi_${o.id}`, metadata: { pack_order_id: o.id }, total_details: { amount_tax: 0 } };
		expect((await p.page.request.get(`/purchases/pack/${o.id}/download`)).status()).toBe(403); // not before payment
		for (let i = 0; i < 2; i++) expect((await stripeEvent(baseURL!, 'checkout.session.completed', paid)).status).toBe(200); // retry is harmless
		expect(one(`SELECT status FROM pack_orders WHERE id = '${o.id}'`)).toEqual({ status: 'paid' });
		return o.id;
	};

	// Two people buy the same pack.
	const o1 = await buy(b1, 'First Buyer');
	const o2 = await buy(b2, 'Second Buyer');
	expect((await b2.page.request.get(`/purchases/pack/${o1}/download`)).status()).toBe(404);
	const dl = await b1.page.request.get(`/purchases/pack/${o1}/download`);
	expect(dl.status()).toBe(200);
	expect(Buffer.compare(await dl.body(), readFileSync(zip()))).toBe(0);
	await b1.page.goto(`/purchases/pack/${o1}/license`);
	await expect(b1.page.locator('main')).toContainText('First Buyer');
	await expect(b1.page.locator('main')).toContainText('Credit required.');
	await expect(b1.page.locator('main')).toContainText('Night Maker');

	// After the download: no self-serve refund. Before it: full refund, and the files close.
	expect((await action(b1.page, '/purchases', 'cancelPack', { order_id: o1 })).type).toBe('failure');
	await b2.page.goto(`/purchases?pack=${o2}`);
	const row = b2.page.locator('.pack-order', { hasText: title });
	await row.getByRole('button', { name: 'Cancel for a full refund' }).click();
	await row.getByRole('button', { name: /Yes, cancel/ }).click();
	await expect(row).toContainText('Refunded in full');
	expect(one(`SELECT status, refund_fault FROM pack_orders WHERE id = '${o2}'`)).toEqual({ status: 'refunded', refund_fault: 'ordinary' });
	expect((await b2.page.request.get(`/purchases/pack/${o2}/download`)).status()).toBe(403);

	// Paying twice in two tabs refunds the second one.
	const dup = `dup${uid()}`;
	sql(`INSERT INTO pack_orders SELECT '${dup}', pack_id, buyer_id, seller_id, 'pending', amount_cents, 0, platform_fee_cents, processing_fee_cents, seller_net_cents, title, zip_key, zip_name, pack_version, license_version, credit_required, credit_name, seller_legal_name, buyer_legal_name, acceptance_id, merchant, NULL, NULL, 0, NULL, NULL, NULL, created_at, NULL, NULL, 0, NULL FROM pack_orders WHERE id = '${o1}'`);
	expect((await stripeEvent(baseURL!, 'checkout.session.completed', { id: 'cs_dup', payment_status: 'paid', payment_intent: `pi_${dup}`, metadata: { pack_order_id: dup } })).status).toBe(200);
	expect(one(`SELECT status, refund_reason FROM pack_orders WHERE id = '${dup}'`)).toEqual({ status: 'refunded', refund_reason: 'duplicate' });

	await page.goto('/settings/payouts/statements');
	await expect(page.locator('main')).toContainText(title);

	// One completed sale unlocks free packs when the bar is 1; a new buyer gets it with no Stripe step.
	setting('free_packs_min_sales', '1');
	await page.goto(`/sell/pack/${id}`);
	await page.getByRole('button', { name: 'Take it off to edit' }).click();
	await expect(page.locator('.free')).toContainText('unlocked for you');
	await page.locator('#price').fill('0');
	for (const c of await page.locator('input[name=commit]').all()) await c.check();
	await page.getByRole('button', { name: 'Sign and list this pack' }).click();
	await expect(page.locator('.success')).toContainText(/on the store/);
	const b3 = await signup(browser, 'pd');
	await b3.page.goto(`/packs/${id}/get`);
	await b3.page.locator('#legal').fill('Free Rider');
	await b3.page.locator('input[name=agree]').check();
	await b3.page.locator('input[name=records]').check();
	await expect(b3.page.locator('input[name=us]')).toHaveCount(0); // free: no US rule
	await b3.page.locator('button.pay').click();
	await expect(b3.page).toHaveURL(/\/purchases\?pack=/);
	await expect(b3.page.locator('.pack-order', { hasText: title })).toContainText('Free');
	await expectNoHorizontalScroll(b3.page);
	// The first buyer still has the version they paid for.
	expect((await b1.page.request.get(`/purchases/pack/${o1}/download`)).status()).toBe(200);
});

test('admin controls: open packs, free special, copyright block, refund', async ({ browser }) => {
	const a = await signup(browser, 'pa', { admin: true });
	const b = await signup(browser, 'pe');
	const page = a.page;
	setting('packs_open', '0');
	await page.goto('/admin/packs');
	await page.getByRole('button', { name: 'Open packs to everyone' }).click();
	await expect(page.locator('.success')).toContainText('open to everyone');
	await page.getByRole('button', { name: 'Let everyone list free packs' }).click();
	await expect(page.locator('.success')).toContainText('Special on');
	expect(one(`SELECT value FROM settings WHERE key = 'free_packs_for_all'`)).toEqual({ value: '1' });
	await page.locator('#n').fill('25');
	await page.getByRole('button', { name: 'Save' }).click();
	await expect(page.locator('.success')).toContainText('25 completed sales');
	await expectNoHorizontalScroll(page);
	// Not for regular users.
	expect((await action(b.page, '/admin/packs', 'open', { on: 0 })).type).not.toBe('success');

	const pid = `pk${uid()}`, oid = `po${uid()}`;
	sql(`INSERT INTO packs (id, seller_id, status, kind, title, price_cents, created_at, updated_at) VALUES ('${pid}', '${a.id}', 'listed', 'loops', 'Block Me ${pid}', 1000, 1, ${Date.now()})`);
	sql(`INSERT INTO pack_orders (id, pack_id, buyer_id, seller_id, status, amount_cents, platform_fee_cents, processing_fee_cents, seller_net_cents, title, zip_key, zip_name, pack_version, license_version, credit_required, credit_name, seller_legal_name, buyer_legal_name, stripe_payment_intent, created_at, paid_at, first_download_at)
	     VALUES ('${oid}', '${pid}', '${b.id}', '${a.id}', 'paid', 1000, 200, 59, 741, 'Block Me', 'store/packs/none.zip', 'x.zip', 1, 'x', 0, 'x', 'A', 'B', 'pi_x${oid}', 1, 1, 1)`);
	expect((await action(page, '/admin/packs', 'moderate', { id: pid, what: 'block', note: 'DMCA notice' })).type).toBe('success');
	expect((await b.page.request.get(`/purchases/pack/${oid}/download`)).status()).toBe(451);
	expect((await action(page, '/admin/packs', 'refund', { id: oid, reason: 'copyright', fault: 'ordinary' })).type).toBe('success');
	expect(one(`SELECT status, refund_reason FROM pack_orders WHERE id = '${oid}'`)).toEqual({ status: 'refunded', refund_reason: 'copyright' });
});

test('a copyright-blocked pack: refund on request, automatic refund at the deadline, restore', async ({ browser, baseURL }) => {
	const a = await signup(browser, 'pf', { admin: true });
	const buyers = [await signup(browser, 'pg'), await signup(browser, 'ph'), await signup(browser, 'pi')];
	const pid = `pk${uid()}`;
	sql(`INSERT INTO packs (id, seller_id, status, kind, title, price_cents, created_at, updated_at) VALUES ('${pid}', '${a.id}', 'listed', 'loops', 'Blocked ${pid}', 1000, 1, ${Date.now()})`);
	const ids = buyers.map((b, i) => {
		const id = `po${i}${uid()}`;
		// The third copy was free. All were downloaded: a block refund doesn't care.
		sql(`INSERT INTO pack_orders (id, pack_id, buyer_id, seller_id, status, amount_cents, platform_fee_cents, processing_fee_cents, seller_net_cents, title, zip_key, zip_name, pack_version, license_version, credit_required, credit_name, seller_legal_name, buyer_legal_name, stripe_payment_intent, created_at, paid_at, first_download_at)
		     VALUES ('${id}', '${pid}', '${b.id}', '${a.id}', 'paid', ${i === 2 ? 0 : 1000}, 200, 59, 741, 'Blocked ${pid}', 'store/packs/none.zip', 'x.zip', 1, '2026-12-21-p1', 0, 'x', 'A', 'B', 'pi_${id}', 1, 1, 1)`);
		return id;
	});
	const order = (id: string) => one<{ status: string; refund_reason: string | null; refund_fault: string | null }>(`SELECT status, refund_reason, refund_fault FROM pack_orders WHERE id = '${id}'`);
	const refunded = { status: 'refunded', refund_reason: 'copyright_block', refund_fault: 'auxriot' };
	const cron = () => fetch(`${baseURL}/cdn-cgi/local/scheduled`);

	expect((await action(buyers[0].page, '/purchases', 'packBlockRefund', { order_id: ids[0] })).type).toBe('failure'); // not blocked yet
	expect((await action(a.page, '/admin/packs', 'moderate', { id: pid, what: 'block', note: 'DMCA' })).type).toBe('success');
	const deadline = one<{ block_deadline: number }>(`SELECT block_deadline FROM packs WHERE id = '${pid}'`).block_deadline;
	expect(deadline).toBeGreaterThan(Date.now() + 17 * 86_400_000); // 14 business days
	expect((await action(a.page, '/admin/packs', 'moderate', { id: pid, what: 'block', note: 'again' })).type).toBe('failure'); // can't move the deadline
	expect(one<{ n: number }>(`SELECT COUNT(*) AS n FROM notifications WHERE user_id = '${buyers[1].id}' AND text LIKE '%blocked by a copyright notice%'`).n).toBe(1);

	// On request, by the buyer only.
	expect((await action(buyers[1].page, '/purchases', 'packBlockRefund', { order_id: ids[0] })).type).toBe('failure');
	await buyers[0].page.goto('/purchases');
	await buyers[0].page.getByRole('button', { name: 'Refund me now' }).click();
	await expect(buyers[0].page.locator('.pack-order')).toContainText('Refunded in full');
	expect(order(ids[0])).toEqual(refunded);

	// Not a minute early; then automatic. The free copy has nothing to refund.
	expect((await cron()).ok).toBe(true);
	expect(order(ids[1]).status).toBe('paid');
	sql(`UPDATE packs SET block_deadline = ${Date.now() - 1000} WHERE id = '${pid}'`);
	expect((await cron()).ok).toBe(true);
	await expect.poll(() => order(ids[1])).toEqual(refunded);
	expect(order(ids[2]).status).toBe('paid');

	// Restored: the remaining copy works again, and its license shows the version it was made under.
	expect((await action(a.page, '/admin/packs', 'moderate', { id: pid, what: 'restore' })).type).toBe('success');
	expect(one(`SELECT status, blocked_at, block_deadline FROM packs WHERE id = '${pid}'`)).toEqual({ status: 'unlisted', blocked_at: null, block_deadline: null });
	expect((await buyers[2].page.goto(`/purchases/pack/${ids[2]}/license`))!.status()).toBe(200);
	await expect(buyers[2].page.locator('main')).not.toContainText('Version 6');
});
