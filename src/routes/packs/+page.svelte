<script lang="ts">
	import { goto } from '$app/navigation';
	import PackCard from '#lib/components/PackCard.svelte';
	import SellerMatches from '#lib/components/SellerMatches.svelte';
	import { PACK_KINDS } from '#lib/packs.ts';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
	const f = $derived(data.filters);
	function nav(e: Event) {
		const form = (e.currentTarget as HTMLElement).closest('form') as HTMLFormElement;
		const p = new URLSearchParams();
		for (const [k, v] of new FormData(form)) if (v && !(k === 'sort' && v === 'newest')) p.set(k, String(v));
		if ((e.target as HTMLElement).getAttribute('name') === 'genre') p.delete('sub'); // the old genre's subgenre
		goto(`/packs${p.size ? `?${p}` : ''}`, { reset: false });
	}
</script>

<svelte:head><title>Loops, presets & drum kits · AuxRiot</title></svelte:head>

<p class="mono muted kicker">The store — sound packs</p>
<h1 class="headline">Loops <span>& drums.</span></h1>
<p class="muted lede">Royalty-free loops, presets and drums from producers on AuxRiot. Packs are non-exclusive: anyone can buy them and use them in their own music. <a href="/store/pack-license">Sound Pack License</a></p>

<a class="sellcta" href="/sell/pack">
	<span class="display">Got sounds? Sell a pack.</span>
	<span class="btn primary">+ Sell a pack</span>
</a>

<nav class="tabs" data-sveltekit-noscroll>
	<a href="/store">Beats</a>
	<a href="/packs" class="active">Packs</a>
	<a href="/services">Services</a>
</nav>

<form class="filters" method="GET" action="/packs" onsubmit={(e) => { e.preventDefault(); nav(e); }}>
	<input name="q" type="search" placeholder="Search packs or producers" value={f.q} onchange={nav} />
	<select name="kind" value={f.kind} onchange={nav} aria-label="Type"><option value="">All packs</option>{#each PACK_KINDS as k (k.key)}<option value={k.key}>{k.label}</option>{/each}</select>
	<select name="genre" value={f.genre} onchange={nav} aria-label="Genre"><option value="">Any genre</option>{#each data.genres as g (g)}<option value={g}>{g}</option>{/each}</select>
	{#if data.subs.length}<select name="sub" value={f.sub} onchange={nav} aria-label="Subgenre"><option value="">All {f.genre}</option>{#each data.subs as s (s)}<option value={s}>{s}</option>{/each}</select>{/if}
	<select name="sort" value={f.sort} onchange={nav} aria-label="Sort"><option value="newest">Newest</option><option value="price_low">Price: low to high</option><option value="price_high">Price: high to low</option></select>
	<label class="check"><input type="checkbox" name="free" value="1" checked={f.free} onchange={nav} /> Free only</label>
</form>

<SellerMatches sellers={data.found} noun="pack" />
{#if data.packs.length}
	<ul class="grid">{#each data.packs as pack (pack.id)}<li><PackCard {pack} /></li>{/each}</ul>
{:else}
	<p class="display big">{f.q || f.kind || f.genre || f.free ? 'Nothing matches.' : 'First packs coming.'}</p>
{/if}

<style>
	.kicker { margin: 8px 0 10px; }
	.kicker a { color: var(--muted); }
	.headline { font-size: clamp(3rem, 14vw, 5rem); line-height: 0.9; margin: 0; }
	.headline span { color: var(--pink); }
	.lede { margin: 12px 0 18px; }
	.sellcta { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin: 0 0 18px; padding: 16px 18px; border: 2px solid var(--pink); border-radius: var(--radius); color: var(--paper); text-decoration: none; font-size: 1.8rem; }
	.filters { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 16px; }
	.filters input[type=search] { grid-column: 1 / -1; }
	.check { display: flex; gap: 8px; align-items: center; margin: 0; text-transform: none; letter-spacing: 0; font-family: var(--body); color: var(--paper); font-weight: 400; }
	.check input { width: 20px; height: 20px; accent-color: var(--pink); }
	.grid { list-style: none; margin: 0; padding: 0; display: grid; gap: 14px; }
	.grid li { min-width: 0; }
	@media (min-width: 620px) { .grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
	@media (min-width: 1000px) { .grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
	.big { font-size: 2.2rem; }
</style>
