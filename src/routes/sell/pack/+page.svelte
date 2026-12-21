<script lang="ts">
	import { enhance } from '$app/forms';
	import { money } from '#lib/store.ts';
	import { PACK_KINDS } from '#lib/packs.ts';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
	const STATUS: Record<string, string> = { draft: 'Draft', listed: 'On the store', unlisted: 'Off the store', removed: 'Removed' };
</script>

<svelte:head><title>Sell a pack · AuxRiot</title></svelte:head>

<p class="mono muted kicker"><a href="/packs">← Packs</a></p>
<h1 class="headline">Sell a <span>pack.</span></h1>
<p class="muted">Loops, drum kits or both. Many people can buy the same pack. Name it, then add the cover, demo, sounds and ZIP on the next page.</p>

{#if !data.verified}
	<p class="error">Confirm your email to sell. Check your inbox for the link.</p>
{:else}
	<form method="POST" class="form" use:enhance>
		<div><label for="title">Pack name</label><input id="title" name="title" type="text" minlength="2" maxlength="80" required placeholder="e.g. Midnight Drums Vol. 1" /></div>
		<div><label for="kind">What is it?</label><select id="kind" name="kind">{#each PACK_KINDS as k (k.key)}<option value={k.key}>{k.label}</option>{/each}</select></div>
		{#if form?.error}<p class="error">{form.error}</p>{/if}
		<button class="primary">Continue</button>
	</form>
{/if}

{#if data.mine.length}
	<h2>Your packs</h2>
	<ul class="mine">
		{#each data.mine as p (p.id)}
			<li><a href="/sell/pack/{p.id}"><span class="display">{p.title}</span><span class="mono small muted">{STATUS[p.status]} · {p.price_cents === null ? 'no price' : p.price_cents ? money(p.price_cents) : 'free'} · {p.sales} {p.sales === 1 ? 'copy' : 'copies'} out</span></a></li>
		{/each}
	</ul>
{/if}

<style>
	.kicker { margin: 8px 0 10px; }
	.kicker a { color: var(--muted); }
	.headline { font-size: clamp(3rem, 14vw, 5rem); line-height: 0.9; margin: 0; }
	.headline span { color: var(--pink); }
	.form { display: grid; gap: 20px; margin: 20px 0 30px; }
	.form input, .form select { width: 100%; box-sizing: border-box; }
	.mine { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
	.mine a { display: grid; gap: 4px; padding: 12px 14px; background: var(--ink-2); border-radius: var(--radius); color: var(--paper); text-decoration: none; }
	.mine .display { font-size: 1.4rem; line-height: 1; overflow-wrap: anywhere; }
</style>
