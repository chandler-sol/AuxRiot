<script lang="ts">
	import Player from './Player.svelte';
	import { money } from '#lib/store.ts';
	import { genreLine } from '#lib/genres.ts';
	import { kindLabel } from '#lib/packs.ts';
	import type { PackItem } from '#lib/server/packs.ts';
	let { pack, showSeller = true }: { pack: PackItem; showSeller?: boolean } = $props();
</script>

<article class="pack">
	<a class="cv" href="/packs/{pack.id}" aria-label={pack.title}>{#if pack.cover}<img src={pack.cover} alt="" loading="lazy" width="400" height="400" />{/if}</a>
	<div class="body">
		<a class="display t" href="/packs/{pack.id}">{pack.title}</a>
		<p class="mono small muted">{kindLabel(pack.kind)}{pack.genre ? ` · ${genreLine(pack.genre, pack.subgenres)}` : ''}{#if showSeller}{' · '}<a href="/u/{pack.seller.username}">@{pack.seller.username}</a>{/if}</p>
		{#if pack.demo}<Player variant="compact" src={pack.demo.src} peaks={pack.demo.peaks} durationMs={pack.demo.durationMs} name="Demo" />{/if}
		<div class="foot"><span class="display price">{pack.priceCents ? money(pack.priceCents) : 'Free'}</span><a class="btn" href="/packs/{pack.id}">View pack</a></div>
	</div>
</article>

<style>
	.pack { background: var(--ink-2); border-radius: var(--radius); overflow: hidden; display: grid; min-width: 0; }
	.cv { display: block; aspect-ratio: 1; background: var(--ink); }
	.cv img { width: 100%; height: 100%; object-fit: cover; display: block; }
	.body { padding: 14px; display: grid; gap: 8px; min-width: 0; }
	.body p { margin: 0; }
	.body p a { color: inherit; }
	.t { font-size: 1.6rem; line-height: 1; color: var(--paper); text-decoration: none; overflow-wrap: anywhere; }
	.foot { display: flex; justify-content: space-between; align-items: center; gap: 10px; }
	.price { font-size: 1.9rem; line-height: 1; }
	.btn { min-height: 42px; }
</style>
