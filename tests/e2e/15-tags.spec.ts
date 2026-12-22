import { test, expect } from '@playwright/test';
import { GENRES, SUBGENRES } from '../../src/lib/genres';
import { action, expectNoHorizontalScroll, guest, one, signup, sql, uid } from './helpers';

// Subgenre tags, mood and tempo filters, and finding producers by name.

test('genre list is clean', () => {
	expect(GENRES).toHaveLength(20);
	for (const g of ['Trap', 'Drill', 'Boom Bap', 'R&B', 'Lo-fi', 'Pop', 'Afrobeats', 'Reggaeton', 'House', 'Dancehall', 'Rock', 'Experimental', 'Other']) expect(GENRES).toContain(g); // older listings use these
	const spelled = new Map<string, string>();
	for (const [g, subs] of Object.entries(SUBGENRES)) {
		expect(new Set(subs).size, g).toBe(subs.length);
		if (g !== 'Other') expect(subs.length, g).toBeGreaterThanOrEqual(5);
		for (const s of subs) {
			expect(s.length, s).toBeLessThanOrEqual(20);
			const k = s.toLowerCase().replace(/[^a-z0-9]/g, '');
			expect(spelled.get(k) ?? s).toBe(s);
			spelled.set(k, s);
		}
	}
});

test('tags: pick up to 3, filter by subgenre, mood, tempo and producer', async ({ browser }) => {
	test.setTimeout(150_000);
	const s = await signup(browser, 'tg');
	sql(`UPDATE users SET payouts_enabled = 1 WHERE id = '${s.id}'`);
	const beat = (t: string, genre: string, subs: string, bpm: number, moods: string) => {
		const id = `tg${uid()}`;
		sql(`INSERT INTO listings (id, seller_id, status, title, price_cents, bpm, genre, subgenres, moods, created_at, updated_at) VALUES ('${id}', '${s.id}', 'listed', '${t}', 5000, ${bpm}, '${genre}', '${subs}', '${moods}', 1, ${Date.now()})`);
	};
	const n = uid();
	beat(`Rager ${n}`, 'Trap', 'Rage Trap,Latin Trap', 150, 'Dark');
	beat(`Fiesta ${n}`, 'Latin', 'Latin Trap', 95, 'Happy');
	beat(`Dusty ${n}`, 'Boom Bap', 'Jazz Rap', 85, 'Chill');

	const g = await guest(browser);
	const shows = async (path: string, yes: string[], no: string[]) => {
		await g.goto(path);
		for (const t of yes) await expect(g.locator('.grid')).toContainText(`${t} ${n}`);
		for (const t of no) await expect(g.locator('main')).not.toContainText(`${t} ${n}`);
	};
	const q = `q=${s.name}`;
	await shows(`/store?${q}&genre=Trap`, ['Rager'], ['Fiesta', 'Dusty']);
	await shows(`/store?${q}&genre=Trap&sub=Latin+Trap`, ['Rager', 'Fiesta'], ['Dusty']); // same tag, two main genres
	await shows(`/store?${q}&genre=Trap&sub=Rage+Trap`, ['Rager'], ['Fiesta']);
	await shows(`/store?${q}&genre=Trap&sub=Jazz+Rap`, ['Rager'], ['Dusty']); // a tag from another genre is ignored
	await shows(`/store?${q}&mood=Chill`, ['Dusty'], ['Rager', 'Fiesta']);
	await shows(`/store?q=Jazz+Rap`, ['Dusty'], ['Rager']);

	// Search by @name shows the producer; the tempo buttons keep the search and toggle off.
	await g.goto(`/store?q=@${s.name}`);
	await expect(g.locator('.found')).toContainText(`@${s.name}`);
	await expect(g.locator('.found')).toContainText('3 beats');
	await g.getByRole('link', { name: '140+' }).click();
	await expect(g.locator('.grid')).not.toContainText('Dusty');
	await expect(g.locator('.grid')).toContainText(`Rager ${n}`);
	await g.getByRole('link', { name: '140+' }).click();
	await expect(g.locator('.grid')).toContainText(`Dusty ${n}`);
	// Changing the genre drops the old subgenre.
	await g.goto(`/store?${q}&genre=Trap&sub=Rage+Trap`);
	await g.locator('select[name=genre]').selectOption('Latin');
	await expect(g).toHaveURL(/genre=Latin/);
	await expect(g).not.toHaveURL(/sub=/);
	await expect(g.locator('.grid')).toContainText(`Fiesta ${n}`);
	await expectNoHorizontalScroll(g);
	await g.screenshot({ path: 'test-results/store-tags.png' });

	// A live pack can be retagged without coming down. Three tags at most, only from its genre.
	sql(`INSERT OR REPLACE INTO settings (key, value, updated_at, updated_by) VALUES ('packs_open', '1', 1, 'robot')`);
	const p = `tp${uid()}`;
	sql(`INSERT INTO packs (id, seller_id, title, kind, status, price_cents, version, created_at, updated_at) VALUES ('${p}', '${s.id}', 'Tag Kit ${n}', 'drums', 'listed', 2000, 1, 1, 1)`);
	await s.page.goto(`/sell/pack/${p}`);
	await s.page.locator('#genre').selectOption('Phonk');
	for (const t of ['Drift Phonk', 'Rare Phonk', 'Wave Phonk']) await s.page.locator('.chip', { hasText: t }).click();
	await expect(s.page.locator('.chip input[value="Memphis Phonk"]')).toBeDisabled();
	await s.page.screenshot({ path: 'test-results/pack-tags.png', fullPage: true });
	await s.page.getByRole('button', { name: 'Save tags' }).click();
	await expect(s.page.locator('.success')).toContainText('Tags saved');
	expect(one(`SELECT genre, subgenres, status FROM packs WHERE id = '${p}'`)).toEqual({ genre: 'Phonk', subgenres: 'Drift Phonk,Rare Phonk,Wave Phonk', status: 'listed' });
	await action(s.page, `/sell/pack/${p}`, 'tags', { genre: 'Phonk', subgenres: 'Deep House' });
	expect(one<{ subgenres: string }>(`SELECT subgenres FROM packs WHERE id = '${p}'`).subgenres).toBe('');
	sql(`DELETE FROM settings WHERE key = 'packs_open'`);
	sql(`UPDATE listings SET status = 'unlisted' WHERE seller_id = '${s.id}'`);
	sql(`UPDATE packs SET status = 'unlisted' WHERE id = '${p}'`);
});
