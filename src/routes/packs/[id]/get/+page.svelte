<script lang="ts">
	import { enhance } from '$app/forms';
	import { untrack } from 'svelte';
	import LegalDoc from '#lib/components/LegalDoc.svelte';
	import { fillPackLicense, packBuyerStatement } from '#lib/packs.ts';
	import { RECORDS_CONSENT, US_CONFIRM } from '#lib/signing.ts';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
	const p = $derived(data.pack);
	const total = $derived(p.priceCents ? `$${(p.priceCents / 100).toFixed(2)}` : null);
	let name = $state(untrack(() => data.legalName));
	let agree = $state(false);
	let records = $state(false);
	let us = $state(false);
	let busy = $state(false);
	const preview = $derived(fillPackLicense(data.license.doc, {
		seller: data.license.seller, sellerCredit: p.creditName, creditRequired: p.creditRequired, buyer: name.trim() || null, title: p.title, packId: p.id, version: data.license.version,
		orderId: null, priceCents: p.priceCents, paidAt: null, file: data.license.file, licenseVersion: data.license.licenseVersion
	}));
</script>

<svelte:head><title>Get {p.title} · AuxRiot</title></svelte:head>

<p class="mono muted kicker"><a href="/packs/{p.id}">← Back to the pack</a></p>
<h1 class="headline">Check<span>out.</span></h1>
{#if data.outsideUS}<p class="error">Checkout is open to buyers in the United States for now.</p>{/if}

<form method="POST" class="co" use:enhance={() => { busy = true; return async ({ update }) => { await update({ reset: false }); busy = false; }; }}>
	<div class="sum">
		{#if p.cover}<img src={p.cover} alt="" width="84" height="84" />{/if}
		<div><span class="display st">{p.title}</span><span class="mono small muted">@{p.seller.username}</span></div>
		<span class="display tot">{total ?? 'Free'}</span>
	</div>
	{#if total}<p class="small muted">Plus sales tax where it applies, shown on the payment screen.</p>{/if}
	<ul class="keys">
		<li>Use the sounds in your own music, commercial releases included. No royalties.</li>
		<li>Non-exclusive: other people can use the same sounds. Don't resell or share them as sounds.</li>
		<li>{p.creditRequired ? `Credit “${p.creditName}” on releases that use them.` : 'No credit needed.'}</li>
		{#if total}<li>Full refund until you start the download. After that, only if the download fails, the files are broken, missing or not as described, or the rights aren't there.</li>{/if}
	</ul>
	<div><label for="legal">Your full legal name</label><input id="legal" name="legal_name" type="text" maxlength="100" required autocomplete="name" bind:value={name} /></div>
	<details><summary class="mono small">Read the full license (with your details) ▾</summary><div class="doc"><LegalDoc source={preview} /></div></details>
	<label class="agree"><input type="checkbox" name="agree" bind:checked={agree} /><span>{packBuyerStatement(p.title, total)} (<a href="/store/terms" target="_blank">Store Terms</a>)</span></label>
	<label class="agree"><input type="checkbox" name="records" bind:checked={records} /><span>{RECORDS_CONSENT}</span></label>
	{#if total}<label class="agree"><input type="checkbox" name="us" bind:checked={us} /><span>{US_CONFIRM}</span></label>{/if}
	{#if total}<p class="small muted">Card payment: {data.merchant.name}. On your statement: {data.merchant.descriptor}.</p>{/if}
	{#if form?.error}<p class="error">{form.error}</p>{/if}
	<button class="primary pay" disabled={busy || !agree || !records || (!!total && !us) || name.trim().length < 3 || data.outsideUS}>{busy ? 'One moment…' : total ? `Agree and pay ${total}` : 'Agree and get the pack'}</button>
</form>

<style>
	.kicker { margin: 8px 0 10px; }
	.kicker a { color: var(--muted); }
	.headline { font-size: clamp(3rem, 14vw, 5rem); line-height: 0.9; margin: 0; }
	.headline span { color: var(--pink); }
	.co { display: grid; gap: 18px; max-width: 620px; margin-top: 20px; }
	.co p { margin: 0; }
	.sum { display: flex; gap: 14px; align-items: center; background: var(--ink-2); border-radius: var(--radius); padding: 14px; }
	.sum img { border-radius: var(--radius); object-fit: cover; }
	.sum div { display: grid; gap: 4px; flex: 1; min-width: 0; }
	.st { font-size: 1.5rem; line-height: 1; overflow-wrap: anywhere; }
	.tot { font-size: 2rem; }
	.keys { margin: 0; padding: 12px 14px 12px 32px; background: var(--ink-2); border-left: 4px solid var(--pink); border-radius: var(--radius); display: grid; gap: 6px; line-height: 1.5; }
	#legal { width: 100%; box-sizing: border-box; }
	details { border: 1.5px solid var(--line-2); border-radius: var(--radius); min-width: 0; }
	summary { cursor: pointer; padding: 12px 14px; }
	.doc { max-height: 60vh; overflow-y: auto; padding: 4px 14px; }
	.agree { display: flex; gap: 12px; align-items: flex-start; margin: 0; padding: 12px 14px; border: 1.5px solid var(--line-2); border-radius: var(--radius); text-transform: none; letter-spacing: 0; font-family: var(--body); font-weight: 400; font-size: 0.92rem; line-height: 1.5; color: var(--paper); }
	.agree input { width: 22px; height: 22px; accent-color: var(--pink); flex: none; }
	.pay { width: 100%; min-height: 54px; }
</style>
