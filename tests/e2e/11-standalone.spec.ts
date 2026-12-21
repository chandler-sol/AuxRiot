import { test, expect } from '@playwright/test';
import { guest, one, signup, sql, wavs } from './helpers';

// Beats that didn't battle: the producer uploads a preview (choosing how much buyers hear),
// finishes in the same listing editor (price, files, rights, signature), and it shows on the
// store as "Fresh", with an All / Battled / Fresh filter.

test('producer lists a beat that never battled', async ({ browser }) => {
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

	// Files and the seller checklist are covered elsewhere; set them up directly.
	sql(`UPDATE users SET seller_agreed_at = 1, seller_agreement_version = '2026-11-27-v5', legal_name = 'Fresh Producer' WHERE id = '${p.id}'`);
	sql(`UPDATE listings SET file_key = 'robot/fresh.wav', file_name = 'fresh.wav', file_size = 100, file_format = 'wav' WHERE id = '${id}'`);
	await page.reload();
	await expect(page.locator('#title')).toHaveValue(title);
	await page.locator('#price').fill('40');
	await page.locator('#writers').fill('Sole writer and producer, 100%.');
	for (const k of ['samples', 'ai', 'voice', 'restrictions']) await page.locator(`input[name=${k}_has][value=none]`).check();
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
	await expect(g.locator('.details').last()).toContainText('1:00 preview');
});
