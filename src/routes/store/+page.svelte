<script lang="ts">
	import { goto } from '$app/navigation';
	import StoreCard from '#lib/components/StoreCard.svelte';
	import Avatar from '#lib/components/Avatar.svelte';
	import SellerMatches from '#lib/components/SellerMatches.svelte';
	import { page } from '$app/state';
	import { money } from '#lib/store.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const f = $derived(data.filters);
	let showFilters = $state(false);

	function nav(e: Event) {
		const form = (e.currentTarget as HTMLElement).closest('form') as HTMLFormElement;
		const p = new URLSearchParams();
		for (const [k, v] of new FormData(form)) if (v && !(k === 'sort' && v === 'newest')) p.set(k, String(v));
		if ((e.target as HTMLElement).getAttribute('name') === 'genre') p.delete('sub'); // the old genre's subgenre
		goto(`/store${p.size ? `?${p}` : ''}`, { reset: false });
	}
	const active = $derived([f.type, f.genre, f.sub, f.mood, f.key, f.bpmMin, f.bpmMax, f.maxPrice, f.stemsOnly].filter(Boolean).length);
	const TEMPOS = [
		{ label: 'Under 90', min: 0, max: 89 },
		{ label: '90–120', min: 90, max: 120 },
		{ label: '120–140', min: 120, max: 140 },
		{ label: '140+', min: 140, max: 0 }
	];
	const tempoOn = (t: (typeof TEMPOS)[number]) => f.bpmMin === t.min && f.bpmMax === t.max;
	/** Keeps the other filters; tapping the active tempo clears it. */
	function tempoHref(t: (typeof TEMPOS)[number]) {
		const p = new URLSearchParams(page.url.search);
		p.delete('bpm_min');
		p.delete('bpm_max');
		if (!tempoOn(t)) {
			if (t.min) p.set('bpm_min', String(t.min));
			if (t.max) p.set('bpm_max', String(t.max));
		}
		return `/store${p.size ? `?${p}` : ''}`;
	}
</script>

<svelte:head><title>Beat store · AuxRiot</title></svelte:head>

<section class="hero">
	<p class="mono kicker">The store — exclusives only</p>
	<h1 class="headline">Beats that <span>battled.</span></h1>
	<p class="sub">One buyer per beat. When it sells, it's gone — and the battle gets a SOLD stamp.</p>
	<p class="mono small links"><a href="/store/faq">Store FAQ</a> · <a href="/store/terms">Store Terms</a> · <a href="/store/license">Exclusive Beat License</a></p>
</section>

<a class="sellcta" href="/sell/new">
	<span class="sc-txt">
		<span class="mono sc-k">Producers</span>
		<span class="display sc-t">Sell your beats here.</span>
		<span class="sc-s">Battled or not. Set your price, pick your preview, one buyer gets it exclusive.</span>
	</span>
	<span class="btn primary sc-btn">+ Sell a beat</span>
</a>

<nav class="tabs" data-sveltekit-noscroll>
	<a href="/store" class="active">Beats</a>
	{#if data.packsOn}<a href="/packs">Packs</a>{/if}
	<a href="/services">Services</a>
</nav>

<div class="layout">
	<div class="main">
		<form class="filters" method="GET" action="/store" onsubmit={(e) => { e.preventDefault(); nav(e); }}>
			<div class="row">
				<input name="q" type="search" placeholder="Search beats or producers" value={f.q} onchange={nav} />
				<select name="sort" value={f.sort} onchange={nav} aria-label="Sort">
					<option value="newest">Newest</option>
					<option value="winners">Battle winners first</option>
					<option value="price_low">Price: low to high</option>
					<option value="price_high">Price: high to low</option>
				</select>
				<button type="button" class="ftoggle" onclick={() => (showFilters = !showFilters)}>Filters{active ? ` · ${active}` : ''}</button>
			</div>
			<div class="type" role="radiogroup" aria-label="Battled or not">
				{#each [['', 'All'], ['battled', '⚔ Battled'], ['fresh', 'Fresh']] as [v, label] (v)}
					<label class="seg" class:on={f.type === v}><input type="radio" name="type" value={v} checked={f.type === v} onchange={nav} />{label}</label>
				{/each}
			</div>
			<div class="type" role="group" aria-label="Tempo">
				<span class="mono small muted tl">BPM</span>
				{#each TEMPOS as t (t.label)}<a class="seg" class:on={tempoOn(t)} href={tempoHref(t)} data-sveltekit-noscroll aria-current={tempoOn(t) ? 'true' : undefined}>{t.label}</a>{/each}
			</div>
			<div class="more" class:open={showFilters || active > 0}>
				<select name="genre" value={f.genre} onchange={nav} aria-label="Genre">
					<option value="">Any genre</option>
					{#each data.options.genres as g (g)}<option value={g}>{g}</option>{/each}
				</select>
				{#if data.options.subs.length}
					<select name="sub" value={f.sub} onchange={nav} aria-label="Subgenre">
						<option value="">All {f.genre}</option>
						{#each data.options.subs as s (s)}<option value={s}>{s}</option>{/each}
					</select>
				{/if}
				<select name="mood" value={f.mood} onchange={nav} aria-label="Mood">
					<option value="">Any mood</option>
					{#each data.options.moods as m (m)}<option value={m}>{m}</option>{/each}
				</select>
				<select name="key" value={f.key} onchange={nav} aria-label="Key">
					<option value="">Any key</option>
					{#each data.options.keys as k (k)}<option value={k}>{k}</option>{/each}
				</select>
				<input name="bpm_min" type="text" inputmode="numeric" placeholder="BPM from" value={f.bpmMin || ''} onchange={nav} />
				<input name="bpm_max" type="text" inputmode="numeric" placeholder="BPM to" value={f.bpmMax || ''} onchange={nav} />
				<input name="max" type="text" inputmode="decimal" placeholder="Max $" value={f.maxPrice || ''} onchange={nav} />
				<label class="check"><input type="checkbox" name="stems" value="1" checked={f.stemsOnly} onchange={nav} /> Stems available</label>
			</div>
		</form>

		<SellerMatches sellers={data.found} noun="beat" />
		{#if data.items.length}
			<ul class="grid">
				{#each data.items as item (item.id)}<li><StoreCard {item} /></li>{/each}
			</ul>
		{:else}
			<div class="empty">
				<p class="display big">{active || f.q ? 'Nothing matches.' : data.open ? 'First drops coming.' : 'Store opens soon.'}</p>
				<p class="muted">{data.open ? 'The store is open and the shelf is empty. ' : ''}Producers can list any beat they've battled with — open your battle and hit <strong>Sell this beat</strong>.</p>
			</div>
		{/if}
	</div>

	{#if data.sellers.length}
		<aside class="sellers">
			<h2>Producers selling</h2>
			<ul>
				{#each data.sellers as s (s.username)}
					<li>
						<a href="/u/{s.username}">
							<Avatar username={s.username} avatarKey={s.avatar_key} color={s.color} size={36} />
							<span class="stext">
								<span class="sname display">{s.username}</span>
								<span class="mono small muted">{s.n} beat{s.n === 1 ? '' : 's'} · from {money(s.from_cents)}</span>
							</span>
						</a>
					</li>
				{/each}
			</ul>
		</aside>
	{/if}
</div>

<style>
	.hero { padding: 4px 0 14px; }
	.kicker { color: var(--muted); margin: 0 0 8px; font-size: 0.66rem; }
	.headline { font-size: clamp(2.4rem, 11vw, 5rem); line-height: 0.92; margin: 0 0 8px; }
	.headline span { color: var(--pink); }
	.sub { color: var(--dim); margin: 0; }
	.links { margin: 8px 0 0; }
	.links a { color: var(--dim); }
	.layout { display: grid; gap: 22px; }
	@media (min-width: 1000px) { .layout { grid-template-columns: 1fr 280px; align-items: start; } }
	.filters { display: grid; gap: 8px; margin-bottom: 14px; }
	.type { display: flex; gap: 6px; flex-wrap: wrap; }
	.seg { font-family: var(--mono); font-size: 0.72rem; padding: 7px 12px; border: 1.5px solid var(--line-2); border-radius: 999px; color: var(--dim); cursor: pointer; }
	a.seg { text-decoration: none; }
	.tl { align-self: center; }
	.seg.on { border-color: var(--pink); color: var(--paper); }
	.seg input { position: absolute; opacity: 0; pointer-events: none; }
	.seg:focus-within { outline: 2px solid var(--pink); outline-offset: 2px; }
	.sellcta { display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; margin: 4px 0 18px; padding: 18px 20px; border: 2px solid var(--pink); border-radius: var(--radius); background: linear-gradient(120deg, rgba(255, 61, 127, 0.16), rgba(255, 61, 127, 0.02) 70%); color: var(--paper); text-decoration: none; }
	.sellcta:hover { background: linear-gradient(120deg, rgba(255, 61, 127, 0.26), rgba(255, 61, 127, 0.05) 70%); }
	.sc-txt { display: grid; gap: 4px; min-width: 0; flex: 1 1 260px; }
	.sc-k { color: var(--pink); font-size: 0.66rem; letter-spacing: 0.1em; text-transform: uppercase; }
	.sc-t { font-size: clamp(1.8rem, 7vw, 2.6rem); line-height: 0.95; }
	.sc-s { color: var(--dim); font-size: 0.95rem; }
	.sc-btn { min-height: 52px; padding: 2px 22px 0; font-size: 1.3rem; white-space: nowrap; }
	@media (max-width: 480px) { .sc-btn { width: 100%; justify-content: center; } }
	.filters .row { display: grid; grid-template-columns: 1fr auto; gap: 8px; }
	.filters .row input { grid-column: 1 / -1; }
	@media (min-width: 640px) { .filters .row { grid-template-columns: 1fr auto auto; } .filters .row input { grid-column: auto; } }
	.ftoggle { white-space: nowrap; }
	.more { display: none; grid-template-columns: 1fr 1fr; gap: 8px; }
	.more.open { display: grid; }
	@media (min-width: 640px) { .more { grid-template-columns: repeat(3, 1fr); } }
	.check { display: flex; gap: 8px; align-items: center; margin: 0; text-transform: none; letter-spacing: 0; font-family: var(--body); font-size: 0.9rem; color: var(--paper); font-weight: 400; }
	.check input { width: 20px; height: 20px; accent-color: var(--pink); }
	.grid { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; }
	@media (min-width: 720px) { .grid { grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: start; } }
	.empty { padding: 30px 0; }
	.big { font-size: 2.2rem; margin: 0 0 8px; }
	.sellers h2 { font-size: 1.5rem; margin: 0 0 10px; }
	.sellers ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; }
	.sellers a { display: flex; gap: 10px; align-items: center; padding: 8px; border-radius: var(--radius); text-decoration: none; color: var(--paper); }
	.sellers a:hover { background: var(--ink-2); }
	.stext { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
	.sname { font-size: 1.15rem; line-height: 1; overflow-wrap: anywhere; }
	.stext .mono { white-space: nowrap; }
</style>
