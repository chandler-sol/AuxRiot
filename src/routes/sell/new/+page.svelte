<script lang="ts">
	import { enhance } from '$app/forms';
	import Uploader from '#lib/components/Uploader.svelte';
	import type { PreparedAudio } from '#lib/audio-prep.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const MODES = [
		{ v: '30', s: 30, label: '0:30', note: 'A teaser' },
		{ v: '60', s: 60, label: '1:00', note: 'Verse + hook' },
		{ v: '120', s: 120, label: '2:00', note: 'Like a battle' },
		{ v: 'full', s: 600, label: 'Full', note: 'The whole beat' }
	] as const;
	let mode = $state<(typeof MODES)[number]['v']>('120');
	const seconds = $derived(MODES.find((m) => m.v === mode)!.s);
	let prepared = $state<PreparedAudio | null>(null);
	let busy = $state(false);
</script>

<svelte:head><title>Sell a beat · AuxRiot</title></svelte:head>

<p class="mono muted kicker"><a href="/store">← The store</a></p>
<h1 class="headline">Sell a <span>beat.</span></h1>
<p class="muted lede">For beats that haven't battled. Upload the preview buyers will hear; next you'll set the price, add the private files and sign the listing.</p>

{#if !data.verified}
	<p class="error">Confirm your email to sell. Check your inbox for the link.</p>
{:else}
	<form
		method="POST"
		enctype="multipart/form-data"
		class="form"
		use:enhance={({ formData, cancel }) => {
			if (!prepared) return cancel();
			formData.set('preview', prepared.blob, 'preview.mp3');
			formData.set('peaks', JSON.stringify(prepared.peaks));
			busy = true;
			return async ({ update }) => {
				await update({ reset: false });
				busy = false;
			};
		}}
	>
		<div>
			<label for="title">Beat title</label>
			<input id="title" name="title" type="text" minlength="2" maxlength="80" required placeholder="e.g. Midnight Drive" />
		</div>

		<div>
			<span class="lab">How much can buyers hear?</span>
			<div class="modes" role="radiogroup" aria-label="Preview length">
				{#each MODES as m (m.v)}
					<label class="mode" class:on={mode === m.v}>
						<input type="radio" name="preview_mode" value={m.v} bind:group={mode} />
						<span class="display">{m.label}</span>
						<span class="small muted">{m.note}</span>
					</label>
				{/each}
			</div>
			<p class="small muted hint">This is the public preview on the store, and it stays up after the beat sells. Buyers get your full-quality files only after they pay.</p>
		</div>

		<Uploader bind:prepared maxSeconds={seconds} hint={mode === 'full' ? 'MP3, WAV, M4A, FLAC… up to 10:00. We make a streaming preview; your original stays private.' : ''} />

		{#if form?.error}<p class="error">{form.error}</p>{/if}
		<button class="primary" disabled={!prepared || busy}>{busy ? 'Uploading…' : 'Continue: price & files'}</button>
	</form>
{/if}

<style>
	.kicker { margin: 8px 0 10px; }
	.kicker a { color: var(--muted); }
	.headline { font-size: clamp(3.2rem, 16vw, 5.5rem); line-height: 0.9; margin: 0; }
	.headline span { color: var(--pink); }
	.lede { margin: 12px 0 28px; }
	.form { display: grid; gap: 26px; }
	.form > * { margin: 0; min-width: 0; }
	.form button.primary { width: 100%; min-height: 54px; }
	.lab { display: block; font-family: var(--mono); font-weight: 700; font-size: 0.7rem; letter-spacing: 0.08em; text-transform: uppercase; color: var(--dim); margin-bottom: 10px; }
	.modes { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
	.mode { position: relative; display: grid; gap: 2px; margin: 0; padding: 10px 12px; border: 1.5px solid var(--line-2); border-radius: var(--radius); cursor: pointer; text-transform: none; letter-spacing: 0; font-family: var(--body); font-weight: 400; }
	.mode.on { border-color: var(--paper); background: var(--ink-2); }
	.mode input { position: absolute; opacity: 0; inset: 0; margin: 0; cursor: pointer; }
	.mode .display { font-size: 1.5rem; line-height: 1; color: var(--dim); }
	.mode.on .display { color: var(--paper); }
	.hint { margin: 10px 0 0; }
	#title { width: 100%; box-sizing: border-box; }
	@media (max-width: 480px) { .modes { grid-template-columns: repeat(2, 1fr); } }
</style>
