<script lang="ts">
	import { enhance } from '$app/forms';
	import Player from '#lib/components/Player.svelte';
	import Uploader from '#lib/components/Uploader.svelte';
	import StoreFileUpload from '#lib/components/StoreFileUpload.svelte';
	import type { PreparedAudio } from '#lib/audio-prep.ts';
	import { formatSize, money2 } from '#lib/store.ts';
	import { RECORDS_CONSENT, US_CONFIRM } from '#lib/signing.ts';
	import { buyerQuoteStatement, STATUS_LABEL } from '#lib/serviceorders.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const o = $derived(data.o);
	const buyer = $derived(data.role === 'buyer');
	const working = $derived(['paid', 'started', 'revising'].includes(o.status));
	let audio = $state<PreparedAudio | null>(null);
	let busy = $state(false);
	const keep = () => async ({ update }: { update: (x?: { reset?: boolean }) => Promise<void> }) => update({ reset: false });
	const sure = (q: string) => (e: SubmitEvent) => { if (!confirm(q)) { e.preventDefault(); e.stopImmediatePropagation(); } };
</script>

<svelte:head><title>{o.title} · Service order · AuxRiot</title></svelte:head>

<p class="mono muted kicker"><a href="/messages/{o.conversation}">← Messages with @{data.other}</a></p>
<h1 class="headline">{o.title}</h1>
<p class="mono status">{o.expired ? 'Quote expired' : STATUS_LABEL[o.status]}</p>

{#if form?.ok}<p class="success">{form.ok}</p>{/if}
{#if form?.error}<p class="error">{form.error}</p>{/if}
{#if data.justPaid && (o.status === 'quoted' || (data.justPaid === 'balance' && o.status === 'delivered'))}<p class="note">Payment received. This page updates in a moment. Refresh if it doesn't.</p>{/if}
{#if o.disputed}<p class="note">A card dispute is open, so this order is on hold.</p>{/if}
{#if o.issue}<p class="note"><strong>Problem under review:</strong> {o.issue}{#if o.correctionDue}<br />Correction due by {o.correctionDue}.{/if}</p>{/if}

<section class="card stack">
	<h2>{o.status === 'quoted' ? 'The quote' : 'The order'}</h2>
	<dl>
		<dt>Work</dt><dd>{o.scope}</dd>
		{#if o.needs}<dt>Needed from the buyer</dt><dd>{o.needs}</dd>{/if}
		<dt>Files</dt><dd>{o.files}</dd>
		<dt>Revisions</dt><dd>{o.revisions} included{o.deposit && o.round ? `, ${o.left} left` : ''}</dd>
		<dt>Delivery</dt><dd>{o.due ? `Due ${o.due}` : `${o.days} days after the deposit`}</dd>
		<dt>Rights</dt><dd>{o.rights}</dd>
		<dt>Price</dt><dd>{money2(o.price)}: {money2(o.deposit)} deposit, {money2(o.balance)} on delivery{#if !buyer && o.net == null}. You get about {money2(data.money.net)} after the {o.feePct}% fee and card processing.{/if}</dd>
	</dl>
	<p class="small muted">Signed by {o.seller}. <a href="/services/terms">Service Terms</a></p>
</section>

{#if o.status === 'quoted' && !o.expired}
	{#if buyer}
		<form method="POST" action="?/deposit" class="card stack" use:enhance={keep}>
			<h2>Accept and pay the deposit</h2>
			<p>AuxRiot holds your {money2(o.deposit)} until the order ends. Quote open until {o.expires}.</p>
			<ul class="small">
				<li>Cancel before work starts: full refund.</li>
				<li>Cancel after it starts: half of the deposit back.</li>
				<li>Deadline missed: full refund, automatically.</li>
				<li>After delivery, the deposit isn't refundable for a change of mind. You choose whether to pay the rest.</li>
			</ul>
			<label class="tick"><input type="checkbox" name="agree" /><span>{buyerQuoteStatement(o.title, money2(o.deposit))}</span></label>
			<label class="tick"><input type="checkbox" name="records" /><span>{RECORDS_CONSENT}</span></label>
			<label class="tick"><input type="checkbox" name="us" /><span>{US_CONFIRM}</span></label>
			<label>Your full legal name (your signature)<input type="text" name="signature" maxlength="100" autocomplete="name" required /></label>
			<p class="small muted">Tax, if any, is added at checkout. {data.merchant}</p>
			<button class="primary" disabled={!data.open}>Pay {money2(o.deposit)} deposit</button>
		</form>
	{/if}
	<form method="POST" action="?/withdraw" use:enhance={keep}><button class="ghost">{buyer ? 'Decline this quote' : 'Withdraw this quote'}</button></form>
{/if}

{#if data.preview && (o.round || !buyer)}
	<section class="card stack">
		<h2>Preview</h2>
		{#key data.preview.src}<Player variant="compact" src={data.preview.src} peaks={data.preview.peaks} durationMs={data.preview.durationMs} name={o.title} />{/key}
		{#if o.deliveryNote}<p>{o.deliveryNote}</p>{/if}
		{#if o.sounds}<p class="small"><strong>Samples, shared sounds or AI:</strong> {o.sounds}</p>{/if}
	</section>
{/if}

{#if data.work.length && (buyer || o.status === 'completed')}
	<section class="card stack">
		<h2>{buyer ? 'Your files' : 'Delivered files'}</h2>
		{#each data.work as f (f.id)}<a class="btn" data-sveltekit-reload href="/services/orders/{o.id}/file/{f.id}">{f.name} · {formatSize(f.size)}</a>{/each}
	</section>
{/if}

{#if buyer && (o.status === 'delivered' || o.status === 'revising') && !o.disputed}
	<section class="card stack">
		<h2>{o.status === 'revising' ? 'Happy with what you have?' : 'What next?'}</h2>
		<form method="POST" action="?/balance" use:enhance={keep}><button class="primary">Pay {money2(o.balance)} and unlock the files</button></form>
		{#if o.status === 'delivered' && !o.issue}<p class="small muted">Decide by {o.reviewBy}. We never charge you automatically.</p>{/if}
		{#if o.status === 'delivered' && o.left > 0}
			<form method="POST" action="?/revise" class="stack" use:enhance>
				<label>Ask for a revision ({o.left} left)<textarea name="note" rows="3" maxlength="1500" required></textarea></label>
				<button>Request revision</button>
			</form>
		{/if}
		{#if o.status === 'delivered'}
			<form method="POST" action="?/decline" onsubmit={sure('Close this order? The seller keeps the deposit, and you won’t get the files.')} use:enhance={keep}><button class="ghost">Decline and close</button></form>
		{/if}
	</section>
{/if}

{#if o.status === 'revising'}
	<section class="card stack">
		<h2>Revision</h2>
		<p>{o.revisionNote}</p>
		<p class="small muted">Due {o.revisionDue}.</p>
		{#if buyer && o.revisionLate}
			<p>It's late. Your call:</p>
			<div class="acts">
				<form method="POST" action="?/late" use:enhance={keep}><button name="refund" value="0">Allow 7 more days</button></form>
				<form method="POST" action="?/late" use:enhance={keep}><button name="refund" value="1">Get a full refund</button></form>
			</div>
		{/if}
	</section>
{/if}

{#if data.buyerFiles.length || (buyer && data.canUpload)}
	<section class="card stack" id="source">
		<h2>Files from the buyer</h2>
		{#each data.buyerFiles as f (f.id)}
			<div class="acts"><a class="btn" data-sveltekit-reload href="/services/orders/{o.id}/file/{f.id}">{f.name} · {formatSize(f.size)}</a>
				{#if buyer && data.canUpload}<form method="POST" action="?/removeFile" use:enhance><button class="ghost" name="file" value={f.id}>Remove</button></form>{/if}</div>
		{/each}
		{#if buyer && data.canUpload}<StoreFileUpload listingId={o.id} kind="file" current={null} accept=".wav,.mp3,.zip" label="Send what they need" endpoint="/api/services/upload" hint="WAV, MP3 or ZIP, up to 2 GB each. Only the two of you can open them." />{/if}
	</section>
{/if}

{#if !buyer && o.status === 'paid'}
	<form method="POST" action="?/start" class="card stack" use:enhance>
		<h2>Start work</h2>
		<p class="small muted">Press this when you've done real work. Until then the buyer can cancel for a full refund.</p>
		<label>What did you start on?<input type="text" name="note" maxlength="500" required /></label>
		<button class="primary">Start work</button>
	</form>
{/if}
{#if o.startNote && o.status === 'started'}<p class="small muted">Started: {o.startNote}</p>{/if}

{#if !buyer && data.canUpload}
	<section class="card stack" id="deliver">
		<h2>{o.status === 'completed' ? 'Send the correction' : 'Deliver'}</h2>
		{#if working}
			<form method="POST" action="?/preview" enctype="multipart/form-data" class="stack" use:enhance={({ formData, cancel }) => {
				if (!audio) return cancel();
				formData.set('audio', audio.blob, 'audio.mp3');
				formData.set('peaks', JSON.stringify(audio.peaks));
				busy = true;
				return async ({ result, update }) => { await update(); busy = false; if (result.type === 'success') audio = null; };
			}}>
				<p class="small muted">1. A preview the buyer can play before paying.{o.nextPreview ? ' Saved.' : ''}</p>
				<Uploader bind:prepared={audio} maxSeconds={600} label={o.nextPreview ? 'Replace the preview' : 'Choose the preview'} />
				{#if audio}<button disabled={busy}>{busy ? 'Uploading…' : 'Save preview'}</button>{/if}
			</form>
		{/if}
		{#each o.status === 'completed' ? [] : data.work as f (f.id)}
			<div class="acts"><span>{f.name} · {formatSize(f.size)}</span><form method="POST" action="?/removeFile" use:enhance><button class="ghost" name="file" value={f.id}>Remove</button></form></div>
		{/each}
		<StoreFileUpload listingId={o.id} kind="file" current={null} accept=".wav,.mp3,.zip" label={working ? '2. The finished files' : 'Corrected files'} endpoint="/api/services/upload" hint="WAV, MP3 or ZIP, up to 2 GB each. Locked until the balance is paid." />
		{#if working}
			<form method="POST" action="?/deliver" class="stack" use:enhance={keep}>
				<label>Note to the buyer (optional)<textarea name="note" rows="2" maxlength="1500"></textarea></label>
				{#if o.category === 'custom_beat'}<label>Samples, shared sounds or AI used (or "none")<textarea name="sounds" rows="2" maxlength="1500" required></textarea></label>{/if}
				<label class="tick"><input type="checkbox" name="complete" /><span>Every file promised in the quote is included and works.</span></label>
				<button class="primary">Deliver</button>
			</form>
		{/if}
	</section>
{/if}

{#if o.extendTo && buyer}
	<section class="card stack">
		<h2>More time?</h2>
		<p>The seller asked to move the deadline to {o.extendTo}.</p>
		<form method="POST" action="?/answerTime" class="acts" use:enhance={keep}><button name="yes" value="1">Agree</button><button name="yes" value="0">Keep the deadline</button></form>
	</section>
{:else if !buyer && (o.status === 'paid' || o.status === 'started')}
	<form method="POST" action="?/moreTime" class="card stack" use:enhance>
		<label>Need more days?<input type="number" name="days" min="1" max="30" value="3" /></label>
		<button>{o.extendTo ? 'Change the request' : 'Ask the buyer'}</button>
	</form>
{/if}

{#if buyer && o.canReport}
	<details class="card">
		<summary>Something missing, broken or not what was quoted?</summary>
		<form method="POST" action="?/report" class="stack" use:enhance={keep}>
			<label>What's wrong?<textarea name="text" rows="3" maxlength="1500" required></textarea></label>
			<button>Report a problem</button>
		</form>
	</details>
{/if}

{#if buyer && (o.status === 'paid' || o.status === 'started')}
	<form method="POST" action="?/cancel" onsubmit={sure(`Cancel this order? You get ${money2(o.status === 'paid' ? data.money.full : data.money.half)} back.`)} use:enhance={keep}>
		<input type="hidden" name="expected" value={o.status === 'paid' ? 'full' : 'half'} />
		<button class="ghost">Cancel and get {money2(o.status === 'paid' ? data.money.full : data.money.half)} back</button>
	</form>
{:else if !buyer && (working || o.status === 'delivered')}
	<form method="POST" action="?/cancel" onsubmit={sure('Cancel this order? The buyer gets their full deposit back and you are not paid.')} use:enhance={keep}><button class="ghost">Cancel and refund the buyer</button></form>
{/if}
{#if !buyer && o.net != null && o.status !== 'refunded'}<p>You earned {money2(o.net)}. <a href="/settings/payouts/statements">Statements</a></p>{/if}

<style>
	.kicker { margin: 8px 0 10px; }
	.kicker a { color: var(--muted); }
	.headline { font-size: clamp(2.2rem, 10vw, 3.6rem); line-height: 0.95; margin: 0; overflow-wrap: anywhere; }
	.status { color: var(--pink); margin: 8px 0 16px; }
	.card { margin: 0 0 16px; min-width: 0; }
	.card h2, .card p { margin: 0; }
	.stack { display: grid; gap: 14px; }
	.stack > :global(*) { min-width: 0; margin: 0; }
	dl { margin: 0; display: grid; gap: 4px; }
	dt { color: var(--muted); font-size: 0.8rem; margin-top: 8px; }
	dd { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; }
	label { display: grid; gap: 6px; }
	label input:not([type=checkbox]), textarea { width: 100%; box-sizing: border-box; }
	.tick { grid-template-columns: auto 1fr; align-items: start; }
	.tick span { font-family: var(--body, inherit); text-transform: none; letter-spacing: 0; font-weight: 400; font-size: 0.95rem; line-height: 1.45; }
	.acts { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
	.btn { overflow-wrap: anywhere; }
	ul { margin: 0; padding-left: 18px; }
	details form { margin-top: 12px; }
	.note { border-left: 4px solid var(--warn); background: var(--ink-2); padding: 10px 12px; border-radius: var(--radius); }
</style>
