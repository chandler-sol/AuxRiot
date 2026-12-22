<script lang="ts">
	import { genreLine } from '#lib/genres.ts';
	import Player from '#lib/components/Player.svelte';
	import Avatar from '#lib/components/Avatar.svelte';
	import { formatSize, money } from '#lib/store.ts';
	import { kindLabel } from '#lib/packs.ts';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
	const p = $derived(data.pack);
</script>

<svelte:head><title>{p.title} · AuxRiot</title></svelte:head>

<p class="mono muted kicker"><a href="/packs">← All packs</a></p>
<div class="top">
	{#if p.cover}<img class="cover" src={p.cover} alt="Cover of {p.title}" width="800" height="800" />{/if}
	<div class="info">
		<p class="mono small muted">{kindLabel(p.kind)}{p.genre ? ` · ${genreLine(p.genre, p.subgenres)}` : ''}</p>
		<h1 class="display title">{p.title}</h1>
		<a class="mono seller" href="/u/{p.seller.username}"><Avatar username={p.seller.username} avatarKey={p.seller.avatarKey} color={p.seller.color} size={28} /> @{p.seller.username}</a>
		{#if p.demo}<Player variant="compact" src={p.demo.src} peaks={p.demo.peaks} durationMs={p.demo.durationMs} name="Demo" />{/if}
		<ul class="facts">
			<li>Royalty-free, for commercial use too</li>
			<li>Non-exclusive: other people can buy it</li>
			<li class="credit">{p.creditRequired ? `Credit required: “${p.creditName}”` : 'No credit needed'}</li>
			<li>ZIP download{p.zipSize ? ` · ${formatSize(p.zipSize)}` : ''}</li>
		</ul>
		<div class="buy">
			<span class="display price">{p.priceCents ? money(p.priceCents) : 'Free'}</span>
			{#if data.mine}<a class="btn" href="/sell/pack/{p.id}">Edit your pack</a>
			{:else if data.owned}<a class="btn primary" href="/purchases?pack={data.owned}">You have this pack →</a>
			{:else if p.buyable}<a class="btn primary get" href="/packs/{p.id}/get">{p.priceCents ? 'Buy pack' : 'Get it free'}</a>
			{:else}<span class="mono small muted">Not available right now</span>{/if}
		</div>
		<p class="small muted"><a href="/store/pack-license">Read the Sound Pack License</a></p>
	</div>
</div>

{#if data.description}<section><h2>About</h2><p class="desc">{data.description}</p></section>{/if}
{#if data.sounds.length}
	<section>
		<h2>Hear some sounds</h2>
		<ul class="sounds">{#each data.sounds as s (s.id)}<li><Player variant="compact" src={s.audio.src} peaks={s.audio.peaks} durationMs={s.audio.durationMs} name={s.title} /></li>{/each}</ul>
	</section>
{/if}
{#if data.contents.length}<section><h2>What's inside</h2><ul class="inside">{#each data.contents as c, i (i)}<li>{c}</li>{/each}</ul></section>{/if}

<style>
	.kicker { margin: 8px 0 10px; }
	.kicker a { color: var(--muted); }
	.top { display: grid; gap: 20px; }
	@media (min-width: 760px) { .top { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); align-items: start; } }
	.cover { width: 100%; height: auto; aspect-ratio: 1; object-fit: cover; border-radius: var(--radius); display: block; }
	.info { display: grid; gap: 14px; min-width: 0; }
	.info p { margin: 0; }
	.title { font-size: clamp(2.4rem, 10vw, 4rem); line-height: 0.95; margin: 0; overflow-wrap: anywhere; }
	.seller { display: inline-flex; align-items: center; gap: 8px; color: var(--paper); text-decoration: none; justify-self: start; }
	.facts, .inside { margin: 0; padding-left: 1.2em; display: grid; gap: 5px; color: var(--dim); }
	.buy { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; border-top: 1.5px dashed var(--line-2); padding-top: 14px; }
	.price { font-size: 2.6rem; line-height: 1; }
	section { margin-top: 28px; }
	.desc { white-space: pre-line; color: var(--dim); overflow-wrap: anywhere; }
	.sounds { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
	.inside li { overflow-wrap: anywhere; }
</style>
