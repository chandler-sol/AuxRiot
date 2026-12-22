<script lang="ts">
	import Player from '#lib/components/Player.svelte';
	import Avatar from '#lib/components/Avatar.svelte';
	import { genreLine } from '#lib/genres.ts';
	import { money } from '#lib/store.ts';
	import type { StoreItem } from '#lib/server/storequery.ts';

	let { item, showSeller = true }: { item: StoreItem; showSeller?: boolean } = $props();
	const sold = $derived(item.status === 'sold');
	const reserved = $derived(sold && !item.soldAt);
	const meta = $derived([item.bpm ? `${item.bpm} BPM` : '', item.musicKey ?? '', genreLine(item.genre, item.subgenres)].filter(Boolean));
</script>

<article class="item" class:sold style:--c={item.color}>
	{#if sold}<span class="stamp display" class:res={reserved}>{reserved ? 'Reserved' : 'Sold'}</span>{/if}
	<div class="top">
		{#if showSeller}
			<a class="seller mono" href="/u/{item.seller.username}">
				<Avatar username={item.seller.username} avatarKey={item.seller.avatarKey} color={item.seller.color} size={26} />@{item.seller.username}
			</a>
		{/if}
		{#if item.won}<span class="won mono">★ Battle winner</span>{:else if item.battled}<span class="tag mono">⚔ Battled</span>{:else}<span class="tag mono fresh">Fresh</span>{/if}
	</div>
	<a class="title display" href="/store/{item.id}">{item.title}{#if item.rounds > 1}<span class="mono rnd"> · round {item.round}</span>{/if}</a>
	{#if meta.length || item.moods.length}
		<p class="meta mono">{meta.join(' · ')}{#if item.moods.length}<span class="moods">{meta.length ? ' · ' : ''}{item.moods.join(' / ')}</span>{/if}</p>
	{/if}
	<Player variant="compact" src={item.preview.src} peaks={item.preview.peaks} durationMs={item.preview.durationMs} name="Preview" accent={item.color} previewSeconds={item.previewSeconds ?? undefined} />
	<div class="buy">
		<div class="prices">
			<span class="price display">{money(item.priceCents)}</span>
			<span class="mono small muted nowrap">Exclusive {item.format?.toUpperCase() ?? ''}{item.tagged ? ' · tagged' : ''}</span>
			{#if item.hasStems}<span class="mono small">+ Stems {money(item.stemsPriceCents)}</span>{/if}
		</div>
		{#if sold}
			<span class="mono small muted">{reserved ? 'Reserved for a buyer' : 'Off the market'}</span>
		{:else if item.buy === 'buy'}
			<a class="btn primary" href="/store/{item.id}#buy">Buy</a>
		{:else}
			<a class="btn ghost" href="/store/{item.id}">{item.buy === 'after' ? 'Battle live' : item.buy === 'mine' ? 'Your beat' : item.buy === 'held' ? 'On hold' : item.buy === 'unavailable' ? 'Not for sale yet' : item.buy === 'soon' ? 'Opens soon' : 'View'}</a>
		{/if}
	</div>
	{#if !sold}<a class="ask mono" href="/messages/new?listing={item.id}">✉ Ask @{item.seller.username}</a>{/if}
</article>

<style>
	.item { position: relative; background: var(--ink-2); border-radius: var(--radius); border-left: 6px solid var(--c); padding: 14px; display: grid; gap: 8px; overflow: hidden; }
	.item.sold { opacity: 0.75; }
	.stamp { position: absolute; top: 12px; right: -34px; transform: rotate(18deg); background: var(--pink); color: var(--ink); padding: 4px 44px; font-size: 1.2rem; letter-spacing: 0.08em; }
	.top { display: flex; justify-content: space-between; align-items: center; gap: 8px; min-height: 26px; }
	.seller { display: inline-flex; align-items: center; gap: 8px; color: var(--paper); text-decoration: none; }
	.seller:hover { color: var(--pink); }
	.won { color: var(--warn); font-size: 0.62rem; }
	.tag { color: var(--dim); font-size: 0.62rem; letter-spacing: 0.06em; }
	.tag.fresh { color: var(--c); }
	.title { font-size: 1.6rem; line-height: 1; color: var(--paper); text-decoration: none; overflow-wrap: anywhere; }
	.title:hover { color: var(--c); }
	.meta { margin: 0; color: var(--dim); font-weight: 400; font-size: 0.66rem; }
	.moods { color: var(--muted); }
	.buy { display: flex; align-items: flex-end; justify-content: space-between; gap: 10px; border-top: 1.5px dashed var(--line-2); padding-top: 10px; }
	.prices { display: flex; flex-direction: column; gap: 2px; }
	.price { font-size: 1.9rem; line-height: 1; color: var(--paper); }
	.btn { min-height: 42px; padding: 2px 16px 0; font-size: 1.05rem; white-space: nowrap; }
	.btn.ghost { color: var(--dim); font-size: 0.85rem; }
	.rnd { font-size: 0.7rem; color: var(--dim); }
	.nowrap { white-space: nowrap; }
	.ask { color: var(--dim); text-decoration: none; font-size: 0.66rem; justify-self: start; }
	.ask:hover { color: var(--paper); }
</style>
