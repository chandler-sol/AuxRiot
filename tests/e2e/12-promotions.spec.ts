import { test, expect } from '@playwright/test';
import { expectNoHorizontalScroll, gate, labBattle, one, signup, sql, uid } from './helpers';

// Scheduled promotions pay Battle Credits only: boosts multiply what a battle earns while they
// run, and a signup bonus goes once to each new confirmed account (one per device).

test.afterEach(() => {
	sql(`DELETE FROM campaigns`); // never leak a boost into the other tests
});

async function schedule(page: import('@playwright/test').Page, kind: string, title: string, fill: () => Promise<void>, tape = '') {
	await page.goto('/admin/promotions');
	await page.locator(`input[name=kind][value=${kind}]`).check({ force: true });
	await page.fill('#title', title);
	await fill();
	const end = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
	await page.fill('#end', end);
	if (tape) await page.fill('#tape_text', tape);
	await page.getByRole('button', { name: 'Schedule it' }).click();
	await expect(page.locator('.success')).toContainText(title);
}

test('battle credit boost: scheduled, shown, applied, ended early', async ({ browser }) => {
	const admin = await signup(browser, 'pmA', { admin: true });
	const page = admin.page;
	const title = `Double week ${uid()}`;
	await schedule(page, 'battles', title, async () => void (await page.selectOption('#multiplier', '2')), 'Double credits now');
	await expectNoHorizontalScroll(page);
	await expect(page.locator('.row-c.live')).toContainText(title);
	await page.goto('/credits');
	await expect(page.locator('.boost')).toContainText(title);
	await page.goto('/battles');
	await expect(page.locator('.tape').first()).toContainText('Double credits now');

	const finish = async () => {
		const id = await labBattle(page, 'Someone answered me');
		await page.reload();
		await page.locator('.rows li', { has: page.locator(`a[href="/battles/${id}"]`) }).getByRole('button', { name: 'End voting now' }).click();
		await expect.poll(() => one<{ status: string }>(`SELECT status FROM battles WHERE id = '${id}'`).status).toBe('closed');
		return id;
	};
	const base: Record<string, number> = { battle_win: 100, battle_loss: 25, battle_tie: 50 };
	const rowsFor = (id: string) => sql<{ amount: number; reason: string; note: string }>(`SELECT amount, reason, note FROM credit_ledger WHERE ref = '${id}' AND reason LIKE 'battle_%'`);

	sql(`INSERT OR REPLACE INTO settings (key, value, updated_at) VALUES ('credits_min_votes', '0', 1)`);
	try {
		const boosted = await finish();
		await expect.poll(() => rowsFor(boosted).length).toBeGreaterThan(0);
		for (const r of rowsFor(boosted)) expect(r).toMatchObject({ amount: base[r.reason] * 2, note: `2× ${title}` });

		// End it now: the next battle pays normally.
		await page.goto('/admin/promotions');
		page.once('dialog', (d) => d.accept());
		await page.getByRole('button', { name: 'End now' }).click();
		await expect(page.locator('.success')).toContainText(/ended/i);
		const normal = await finish();
		await expect.poll(() => rowsFor(normal).length).toBeGreaterThan(0);
		for (const r of rowsFor(normal)) expect(r).toMatchObject({ amount: base[r.reason], note: '' });
	} finally {
		sql(`DELETE FROM settings WHERE key = 'credits_min_votes'`);
	}
});

test('signup bonus: once per new account, one per device; admins only', async ({ browser }) => {
	const early = await signup(browser, 'pmE');
	expect((await early.page.goto('/admin/promotions'))!.status()).toBe(404);
	const admin = await signup(browser, 'pmB', { admin: true });
	await schedule(admin.page, 'signup', `Welcome ${uid()}`, () => admin.page.fill('#bonus', '150'));

	// New accounts, both made in the same browser (same device).
	const ctx = await browser.newContext();
	const page = await ctx.newPage();
	await gate(page);
	const join = async () => {
		sql('DELETE FROM auth_attempts');
		const name = `pmN${uid()}`;
		await page.goto('/signup');
		await expect(page.locator('main')).toContainText('+150 battle credits');
		await page.fill('#username', name);
		await page.fill('#email', `${name}@robot.test`);
		await page.fill('#password', 'password123');
		await page.check('input[name=agree]');
		await page.click('button.primary');
		await expect.poll(() => sql(`SELECT 1 FROM users WHERE username = '${name}'`).length).toBe(1);
		await page.waitForURL((u) => !u.pathname.startsWith('/signup'));
		return one<{ id: string; credits: number }>(`SELECT id, credits FROM users WHERE username = '${name}'`);
	};
	const first = await join();
	expect(first.credits).toBe(150);
	expect(sql(`SELECT 1 FROM notifications WHERE user_id = '${first.id}' AND kind = 'signup_bonus'`).length).toBe(1);
	await ctx.clearCookies({ name: 'sid' }); // signed out, same device cookie
	expect((await join()).credits, 'an alt on the same device gets nothing').toBe(0);
	// People who joined before it started don't get it.
	expect(one<{ credits: number }>(`SELECT credits FROM users WHERE id = '${early.id}'`).credits).toBe(0);
});
