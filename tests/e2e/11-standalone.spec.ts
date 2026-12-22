import { test, expect } from '@playwright/test';
import { guest, one, signup, sql, stripeEvent, wavs } from './helpers';

// Beats that didn't battle: the producer uploads a preview (choosing how much buyers hear),
// finishes in the same listing editor (price, files, rights, signature), and it shows on the
// store as "Fresh", with an All / Battled / Fresh filter.

test('producer lists a beat that never battled, and it sells', async ({ browser, baseURL }) => {
	const p = await signup(browser, 'fr');
	const page = p.page;
	const title = `Fresh Cut ${p.name.slice(-4)}`;

	// The header + Beat button offers both paths.
	await page.goto('/battles');
	await page.locator('header .beat').click();
	await expect(page.locator('.newmenu a[href="/battles/new"]')).toBeVisible();
	await expect(page.locator('.newmenu a[href="/sell/new"]')).toBeVisible();
	await page.keyboard.press('Escape');

	await page.goto('/store');
	await page.locator('a.sellcta').click();
	await expect(page).toHaveURL(/\/sell\/new$/);
	await page.locator('#title').fill(title);
	await page.locator('label.mode', { hasText: '1:00' }).click();
	await page.locator('input[type=file]').setInputFiles(wavs()[0]);
	const go = page.getByRole('button', { name: /Continue: price & files/ });
	await expect(go).toBeEnabled({ timeout: 30_000 });
	await go.click();
	await expect(page).toHaveURL(/\/sell\/(?!new$)[\w-]+$/i, { timeout: 30_000 });
	const id = page.url().split('/').pop()!;

	const l = one<{ battle_id: string | null; entry_id: string | null; title: string; preview_mode: string; preview_key: string | null; status: string }>(
		`SELECT battle_id, entry_id, title, preview_mode, preview_key, status FROM listings WHERE id = '${id}'`
	);
	expect(l).toMatchObject({ battle_id: null, entry_id: null, title, preview_mode: '60', status: 'draft' });
	expect(l.preview_key).toBeTruthy();

	// Someone else can't open the editor.
	const other = await signup(browser, 'fo');
	expect((await other.page.goto(`/sell/${id}`))!.status()).toBe(403);

	// The seller checklist is covered elsewhere; set it up directly.
	sql(`UPDATE users SET seller_agreed_at = 1, seller_agreement_version = '2026-12-22-v6', legal_name = 'Fresh Producer' WHERE id = '${p.id}'`);
	await page.reload();
	await expect(page.locator('#title')).toHaveValue(title);
	// The private full-quality file, through the real chunked upload.
	await page.locator('input[type=file]').first().setInputFiles(wavs()[0]);
	await expect.poll(() => one<{ file_key: string | null }>(`SELECT file_key FROM listings WHERE id = '${id}'`).file_key, { timeout: 30_000 }).toBeTruthy();
	await page.reload();
	await page.locator('#price').fill('40');
	await page.locator('#writers').fill('Sole writer and producer, 100%.');
	for (const k of ['samples', 'ai', 'voice', 'restrictions']) await page.locator(`input[name=${k}_has][value=none]`).check();
	// A half-answered draft saves; signing needs every line, shared sounds included.
	await page.getByRole('button', { name: 'Save draft' }).click();
	await expect(page.locator('.success')).toContainText('Saved as a draft');
	await expect(page.locator('input[name=shared_has]:checked')).toHaveCount(0);
	await page.locator('input[name=shared_has][value=yes]').check();
	await page.locator('textarea[name=shared]').fill('Dusty Drums kit by Robo Loops, no credit needed.');
	for (const c of await page.locator('input[name=commit]').all()) await c.check();
	await page.locator('#signature').fill('Fresh Producer');
	await page.getByRole('button', { name: 'Sign and list this beat' }).click();
	await expect(page.locator('.success')).toContainText(/on sale/i);
	const acc = one<{ snapshot: string }>(`SELECT a.snapshot FROM acceptances a JOIN listings l ON l.producer_acceptance_id = a.id WHERE l.id = '${id}'`);
	expect(JSON.parse(acc.snapshot)).toMatchObject({ beat_id: id, battle_id: null, preview: `preview:${l.preview_key}` });

	// On the store: a Fresh badge, and the filter splits battled from fresh.
	const g = await guest(browser);
	await g.goto('/store?type=fresh');
	const card = g.locator('article.item', { hasText: title });
	await expect(card).toBeVisible();
	await expect(card.locator('.tag.fresh')).toHaveText('Fresh');
	await expect(g.locator('article.item .won, article.item .tag:not(.fresh)')).toHaveCount(0);
	await g.goto('/store?type=battled');
	await expect(g.locator('article.item', { hasText: title })).toHaveCount(0);
	await g.goto(`/store?q=${encodeURIComponent(title)}`);
	await expect(g.locator('article.item', { hasText: title })).toBeVisible();

	// The beat page has no "Battled in" section and links back to the store.
	await g.goto(`/store/${id}`);
	await expect(g.locator('h1.title')).toContainText(title);
	await expect(g.locator('.battled')).toHaveCount(0);
	await expect(g.locator('.pvnote')).toContainText('1:00 preview');
	await expect(g.locator('.shared')).toContainText('Includes samples or shared sounds');
	expect(await g.content()).not.toContain('Dusty Drums'); // the sources stay private until a sale

	// Someone buys it: checkout accepts a beat with no battle, all the way to SOLD.
	sql(`UPDATE users SET payouts_enabled = 1, stripe_account_id = 'acct_robot' WHERE id = '${p.id}'`);
	sql(`UPDATE listings SET preview_mode = 'full' WHERE id = '${id}'`); // a full-length preview needs its own tick
	const b = other.page;
	await b.goto(`/store/${id}/checkout`);
	await b.locator('input[name=legal_name]').fill('Fresh Buyer');
	await b.locator('input[name=agree]').check();
	await b.locator('input[name=records]').check();
	await b.locator('input[name=us]').check();
	await expect(b.locator('.shared')).toContainText('samples or shared sounds');
	const early = await (await b.request.get(`/store/${id}/checkout`)).text(); // the page and the data behind it
	expect(early).not.toContain('Dusty Drums');
	expect(early).not.toContain('Sole writer and producer');
	await expect(b.locator('button.pay')).toBeDisabled();
	const skipped = await b.evaluate(async () => {
		const body = new URLSearchParams({ legal_name: 'Fresh Buyer', agree: 'on', records: 'on', us: 'on' });
		return (await (await fetch(location.pathname, { method: 'POST', body, headers: { 'x-sveltekit-action': 'true' } })).json()) as { type: string; data: string };
	});
	expect(skipped.type).toBe('failure'); // the server checks it too
	expect(skipped.data).toContain('full-length public preview');
	await b.locator('input[name=full_preview]').check();
	await b.locator('button.pay').click();
	// The robot has no real Stripe key, so it stops exactly at Stripe and nowhere earlier.
	await expect(b.locator('.error')).toContainText(/checkout couldn't start/i);
	const o = one<{ id: string; amount_cents: number }>(`SELECT id, amount_cents FROM orders WHERE listing_id = '${id}' AND buyer_id = '${other.id}'`);
	expect(o.amount_cents).toBe(4000);
	const paid = { id: `cs_${o.id}`, payment_status: 'paid', payment_intent: `pi_${o.id}`, metadata: { order_id: o.id }, total_details: { amount_tax: 0 } };
	expect((await stripeEvent(baseURL!, 'checkout.session.completed', paid)).status).toBe(200);
	await b.goto('/purchases');
	await expect(b.locator('main')).toContainText(title);
	await expect(b.locator('.inside')).toContainText('Dusty Drums kit'); // paid, not downloaded yet
	expect((await b.goto(`/purchases/${o.id}/license`))!.status()).toBe(200);
	await expect(b.locator('main')).toContainText(new RegExp(`preview ${l.preview_key}, Full, \\d+:\\d\\d`));
	await expect(b.locator('main')).toContainText('Shared, non-exclusive sounds: Dusty Drums kit');
	await expect(b.locator('main')).toContainText('Version 6');
	const signed = one<{ statement: string }>(`SELECT statement FROM acceptances WHERE kind = 'order' AND subject_id = '${o.id}'`).statement;
	expect(signed).toContain('anyone can still stream this entire beat');
	expect(signed).toContain('named on my license after I pay');
	expect(signed).toContain('My billing address is in the United States');
	const dl = await b.request.get(`/purchases/${o.id}/download/file`);
	expect(dl.status()).toBe(200);
	expect((await dl.body()).length).toBeGreaterThan(1000);
	await expect.poll(() => one(`SELECT status, sold_at IS NOT NULL AS sold FROM listings WHERE id = '${id}'`)).toEqual({ status: 'sold', sold: 1 });
	await g.goto(`/store/${id}`);
	await expect(g.locator('.stamp')).toHaveText(/sold/i);
});
