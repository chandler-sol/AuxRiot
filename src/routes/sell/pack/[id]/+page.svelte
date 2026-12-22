<script lang="ts">
	import GenrePicker from '#lib/components/GenrePicker.svelte';
	import { enhance } from '$app/forms';
	import { untrack } from 'svelte';
	import Player from '#lib/components/Player.svelte';
	import Uploader from '#lib/components/Uploader.svelte';
	import StoreFileUpload from '#lib/components/StoreFileUpload.svelte';
	import type { PreparedAudio } from '#lib/audio-prep.ts';
	import { money2, splitSale } from '#lib/store.ts';
	import { DEMO_SECONDS, PACK_KINDS, SOUND_SECONDS } from '#lib/packs.ts';
	import { PACK_SELLER_ITEMS } from '#lib/checklist.ts';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
	const p = $derived(data.pack);
	let price = $state(untrack(() => (data.pack.priceCents === null ? '' : String(data.pack.priceCents / 100))));
	let credit = $state(untrack(() => (data.pack.creditRequired ? '1' : '0')));
	let demo = $state<PreparedAudio | null>(null);
	let sound = $state<PreparedAudio | null>(null);
	let busy = $state('');
	let coverErr = $state('');
	let coverForm = $state<HTMLFormElement>();
	let coverBlob: Blob | null = null;
	const cents = $derived(Math.round(Number(price.replace(/[$,\s]/g, '')) * 100));

	async function pickCover(e: Event) {
		const file = (e.currentTarget as HTMLInputElement).files?.[0];
		coverErr = '';
		if (!file) return;
		if (file.size > 25 * 1024 * 1024) return void (coverErr = 'That image is huge. Pick one under 25 MB.');
		try {
			const bmp = await createImageBitmap(file);
			const side = Math.min(bmp.width, bmp.height);
			const c = document.createElement('canvas');
			c.width = c.height = 800;
			c.getContext('2d')!.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, 800, 800);
			let blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/webp', 0.85));
			if (!blob || blob.type !== 'image/webp') blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.85));
			if (!blob) throw new Error();
			coverBlob = blob;
			coverForm?.requestSubmit();
		} catch {
			coverErr = "Couldn't read that image. Try a JPEG or PNG.";
		}
	}
	const audioSubmit = (which: 'demo' | 'sound') => ({ formData, cancel }: { formData: FormData; cancel: () => void }) => {
		const a = which === 'demo' ? demo : sound;
		if (!a) return cancel();
		formData.set('audio', a.blob, 'audio.mp3');
		formData.set('peaks', JSON.stringify(a.peaks));
		busy = which;
		return async ({ result, update }: { result: { type: string }; update: (o?: { reset?: boolean }) => Promise<void> }) => {
			await update({ reset: result.type === 'success' });
			busy = '';
			if (result.type === 'success') which === 'demo' ? (demo = null) : (sound = null);
		};
	};
</script>

<svelte:head><title>{p.title} · Sell a pack · AuxRiot</title></svelte:head>

<p class="mono muted kicker"><a href="/sell/pack">← Your packs</a></p>
<h1 class="headline">{p.status === 'listed' ? 'On the ' : 'Build your '}<span>{p.status === 'listed' ? 'store.' : 'pack.'}</span></h1>

{#if form?.ok}<p class="success">{form.ok}</p>{/if}
{#if form?.error}<p class="error">{form.error}</p>{/if}

{#if p.status === 'removed'}
	<p class="error">AuxRiot took this pack down. Questions? hello@auxriot.com</p>
{:else if data.locked}
	<section class="card stack">
		<p>“{p.title}” is on the store.{#if p.stale} <strong>The license was updated, so it can't sell until you take it off and sign again.</strong>{/if}</p>
		<div class="acts">
			<a class="btn primary" href="/packs/{p.id}">See it on the store</a>
			<form method="POST" action="?/unlist" use:enhance><button>Take it off to edit</button></form>
		</div>
	</section>
	{#if p.status === 'listed'}
		<form method="POST" action="?/tags" class="step" use:enhance={() => async ({ update }) => update({ reset: false })}>
			<h2>Tags</h2>
			<p class="small muted">Help people find it. You can change these any time without signing again.</p>
			<GenrePicker genre={p.genre} subgenres={p.subgenres} none="Any / mixed" />
			<button>Save tags</button>
		</form>
	{/if}
{:else}
	{#if !data.payoutsOn}<p class="note">Payouts aren't set up yet. You can build the pack now, but you need <a href="/settings/payouts">payouts</a> before it goes on the store.</p>{/if}

	<section class="step" id="cover">
		<h2>1. Cover</h2>
		<div class="cover-row">
			{#if p.cover}<img src={p.cover} alt="Pack cover" width="140" height="140" />{/if}
			<form method="POST" action="?/cover" enctype="multipart/form-data" bind:this={coverForm} use:enhance={({ formData, cancel }) => { if (!coverBlob) return cancel(); formData.set('cover', coverBlob, 'cover'); }}>
				<label class="btn pick">{p.cover ? 'Change cover' : 'Choose cover'}<input type="file" accept="image/*" onchange={pickCover} /></label>
				<p class="small muted">Square works best. We crop to the middle.</p>
			</form>
		</div>
		{#if coverErr}<p class="error small">{coverErr}</p>{/if}
	</section>

	<section class="step" id="demo">
		<h2>2. Demo</h2>
		<p class="small muted">One track that shows what the pack sounds like, up to 2 minutes.</p>
		{#if p.demo}<Player variant="compact" src={p.demo.src} peaks={p.demo.peaks} durationMs={p.demo.durationMs} name="Your demo" />{/if}
		<form method="POST" action="?/demo" enctype="multipart/form-data" class="stack" use:enhance={audioSubmit('demo')}>
			<Uploader bind:prepared={demo} maxSeconds={DEMO_SECONDS} label={p.demo ? 'Replace the demo' : 'Choose the demo'} />
			{#if demo}<button class="primary" disabled={!!busy}>{busy === 'demo' ? 'Uploading…' : 'Save demo'}</button>{/if}
		</form>
	</section>

	<section class="step" id="sounds">
		<h2>3. Sounds to show off <span class="mono small muted">optional · {data.sounds.length}/{data.maxSounds}</span></h2>
		<p class="small muted">Pick a few favorites from the pack. People can play them, not download them. Up to {SOUND_SECONDS} seconds each.</p>
		{#each data.sounds as s (s.id)}
			<div class="sound">
				<Player variant="compact" src={s.audio.src} peaks={s.audio.peaks} durationMs={s.audio.durationMs} name={s.title} />
				<form method="POST" action="?/removeSound" use:enhance><input type="hidden" name="sound_id" value={s.id} /><button class="ghost" aria-label="Remove {s.title}">Remove</button></form>
			</div>
		{/each}
		{#if data.sounds.length < data.maxSounds}
			<form method="POST" action="?/addSound" enctype="multipart/form-data" class="stack" use:enhance={audioSubmit('sound')}>
				<Uploader bind:prepared={sound} maxSeconds={SOUND_SECONDS} label="Add a sound" />
				{#if sound}
					<div><label for="sound_title">Name this sound</label><input id="sound_title" name="sound_title" type="text" maxlength="60" required placeholder="e.g. Dusty snare" /></div>
					<button class="primary" disabled={!!busy}>{busy === 'sound' ? 'Uploading…' : 'Add sound'}</button>
				{/if}
			</form>
		{/if}
	</section>

	<section class="step" id="zip">
		<h2>4. The pack</h2>
		<StoreFileUpload listingId={p.id} kind="stems" current={p.zip} accept=".zip" label="Final pack (.zip)" endpoint="/api/packs/upload" hint="Private: only buyers can download it. Up to 2 GB (500 MB for free packs)." />
	</section>

	<form method="POST" action="?/save" class="step" id="details" use:enhance={() => async ({ update }) => update({ reset: false })}>
		<h2>5. Details & price</h2>
		<div><label for="title">Pack name</label><input id="title" name="title" type="text" maxlength="80" required value={p.title} /></div>
		<div class="two">
			<div><label for="kind">Type</label><select id="kind" name="kind" value={p.kind}>{#each PACK_KINDS as k (k.key)}<option value={k.key}>{k.label}</option>{/each}</select></div>
		</div>
		<GenrePicker genre={p.genre} subgenres={p.subgenres} none="Any / mixed" />
		<div><label for="contents">What's inside (one per line)</label><textarea id="contents" name="contents" rows="5" maxlength="3000" placeholder={'20 kicks\n15 snares\n10 melody loops (WAV, BPM and key in the name)\n5 synth presets (say which plugin and version they need)'}>{p.contents}</textarea></div>
		<div><label for="description">Description (optional)</label><textarea id="description" name="description" rows="3" maxlength="1500">{p.description}</textarea></div>
		<div>
			<label for="price">Price (USD)</label><input id="price" name="price" type="text" inputmode="decimal" placeholder="25" bind:value={price} />
			{#if cents > 0}<p class="small muted">You get about {money2(splitSale(cents, data.feePct).netCents)} per sale after AuxRiot's {data.feePct}% fee and card processing.</p>{/if}
			<p class="small muted free">{data.free.allowed ? (data.free.special ? 'Free packs are open to everyone right now. Type 0 to give it away.' : 'Free packs are unlocked for you. Type 0 to give it away.') : `Free packs unlock after ${data.free.need} completed sales (beats or packs). You have ${data.free.sales}.`}</p>
		</div>
		<fieldset>
			<legend class="mono small">Do buyers have to credit you?</legend>
			<label class="opt"><input type="radio" name="credit_required" value="0" bind:group={credit} /> No credit needed</label>
			<label class="opt"><input type="radio" name="credit_required" value="1" bind:group={credit} /> Yes, credit required</label>
			{#if credit === '1'}<div><label for="credit_name">Credit as</label><input id="credit_name" name="credit_name" type="text" maxlength="60" value={p.creditName} /></div>{/if}
		</fieldset>
		<button name="go" value="draft">Save draft</button>

		<h2>6. Sign & list</h2>
		{#if data.missing.length}<p class="small muted">Still needed: {data.missing.join(', ')}.</p>{/if}
		{#each PACK_SELLER_ITEMS as item, i (i)}<label class="agree"><input type="checkbox" name="commit" value={i} /><span>{item}</span></label>{/each}
		<p class="small muted"><a href="/store/pack-license" target="_blank">Sound Pack License</a> · <a href="/store/terms" target="_blank">Store Terms</a></p>
		<div><label for="signature">Your full legal name (your signature)</label><input id="signature" name="signature" type="text" maxlength="100" autocomplete="name" value={data.legalName} /></div>
		<button class="primary" name="go" value="sign">Sign and list this pack</button>
	</form>
{/if}

<style>
	.kicker { margin: 8px 0 10px; }
	.kicker a { color: var(--muted); }
	.headline { font-size: clamp(3rem, 14vw, 5rem); line-height: 0.9; margin: 0; }
	.headline span { color: var(--pink); }
	.step { display: grid; gap: 14px; margin-top: 32px; min-width: 0; }
	.step h2, .step p { margin: 0; }
	.step input[type=text], .step select, .step textarea { width: 100%; box-sizing: border-box; }
	.step .small { margin-top: 6px; }
	#details h2:not(:first-child) { margin-top: 18px; }
	.step > div, .step form { min-width: 0; }
	.acts { display: flex; gap: 10px; flex-wrap: wrap; }
	.note { border-left: 4px solid var(--warn); background: var(--ink-2); padding: 10px 12px; border-radius: var(--radius); }
	.cover-row { display: flex; gap: 16px; align-items: center; flex-wrap: wrap; }
	.cover-row form { display: grid; gap: 8px; }
	.cover-row img { border-radius: var(--radius); }
	.pick { position: relative; overflow: hidden; justify-self: start; }
	.pick input { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
	.sound { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px; align-items: center; }
	.two { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
	.two > div { min-width: 0; }
	fieldset { border: 0; margin: 0; padding: 0; display: grid; gap: 10px; min-width: 0; }
	legend { margin-bottom: 8px; }
	.opt, .agree { display: flex; gap: 10px; align-items: flex-start; margin: 0; text-transform: none; letter-spacing: 0; font-family: var(--body); font-weight: 400; font-size: 0.95rem; line-height: 1.5; color: var(--paper); }
	.agree { padding: 12px 14px; border: 1.5px solid var(--line-2); border-radius: var(--radius); }
	.opt input, .agree input { width: 20px; height: 20px; accent-color: var(--pink); flex: none; margin: 1px 0 0; }
	button.primary { min-height: 52px; }
</style>
