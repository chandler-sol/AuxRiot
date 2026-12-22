<script lang="ts">
	import { enhance } from '$app/forms';
	import { invalidate } from '$app/navigation';
	import { onMount } from 'svelte';
	import Avatar from '#lib/components/Avatar.svelte';
	import Flair from '#lib/components/Flair.svelte';
	import Verified from '#lib/components/Verified.svelte';
	import { ago } from '#lib/format.ts';
	import { money } from '#lib/store.ts';
	import { categoryOf } from '#lib/services.ts';
	import { STATUS_LABEL } from '#lib/serviceorders.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let body = $state('');
	let reporting = $state<string | null>(null);
	let busy = $state(false);
	let list = $state<HTMLElement>();
	// This page marks the thread read on load; refresh the header's unread badge afterwards.
	onMount(() => {
		invalidate('app:unread');
	});

	$effect(() => {
		void data.messages.length;
		list?.lastElementChild?.scrollIntoView({ block: 'end' });
	});
</script>

<svelte:head><title>{data.other ? `@${data.other.username}` : 'Message'} · AuxRiot</title></svelte:head>

<p class="mono muted kicker"><a href="/messages">← Inbox</a></p>
{#if data.other}
	<div class="head">
		<Avatar username={data.other.username} avatarKey={data.other.avatarKey} color={data.other.color} size={48} />
		<div>
			<a class="display who" href="/u/{data.other.username}">@{data.other.username}</a>
			<Verified label={data.other.verified} />
			<Flair respect={data.other.respect} />
		</div>
	</div>
{/if}

{#if data.listing}
	<a class="ctx" href={data.listing.battle_id ? `/battles/${data.listing.battle_id}#buy` : `/store/${data.listing.id}`}>
		<span class="mono small">{data.role === 'buyer' ? 'About' : 'Asking about your beat'}</span>
		<span class="display">"{data.listing.title}"</span>
		<span class="mono small">
			{#if data.purchased}Purchased{:else if data.listing.status === 'sold'}Sold{:else if data.listing.status === 'listed'}{money(data.listing.price_cents)}{data.listing.stems_price_cents ? ` · ${money(data.listing.stems_price_cents)} with stems` : ''}{:else}Not on sale right now{/if}
		</span>
	</a>
{/if}

{#if data.service}
	<div class="ctx">
		<span class="mono small">{data.role === 'buyer' ? 'Quote request' : 'Quote request for your service'} · {categoryOf(data.service.category)?.label ?? ''}</span>
		<span class="display">"{data.service.title}"</span>
		<span class="mono small">From {money(data.service.price_from_cents)} · {data.service.turnaround_days}-day turnaround · {data.service.revisions} revision{data.service.revisions === 1 ? '' : 's'}</span>
		{#if !data.payOpen}<span class="mono small muted">Paying for services on AuxRiot opens soon — agree on scope here, but don't pay off-site.</span>{/if}
	</div>
	{#each data.orders as o (o.id)}
		<a class="ctx order" href="/services/orders/{o.id}"><span class="mono small">{STATUS_LABEL[o.status]} · {money(o.price_cents)}</span><span class="display">{o.title}</span></a>
	{/each}
	{#if data.payOpen && data.role === 'seller'}
		<details class="quote" open={!!form?.quoteError}>
			<summary class="btn primary">Send a quote</summary>
			<form method="POST" action="?/quote" use:enhance={() => async ({ update }) => update({ reset: false })}>
				<label>Project name<input name="title" type="text" maxlength="100" required /></label>
				<label>What you'll do<textarea name="scope" rows="4" maxlength="3000" required></textarea></label>
				<label>What you need from the buyer<textarea name="needs" rows="2" maxlength="1500"></textarea></label>
				<label>Files they get<textarea name="files" rows="2" maxlength="1500" placeholder="24-bit WAV and MP3" required></textarea></label>
				<label>Days to deliver<input name="days" type="number" min="1" max="60" value={data.service.turnaround_days} required /></label>
				<label>Revisions included<input name="revisions" type="number" min="0" max="10" value={data.service.revisions} required /></label>
				<label>Total price (USD)<input name="price" type="text" inputmode="decimal" required /></label>
				<p class="small muted">They pay half now, which AuxRiot holds, and half when you deliver. {data.quoteRights}</p>
				<label class="tick"><input type="checkbox" name="agree" /> <span>I offer this work at this price under the <a href="/services/terms" target="_blank">Service Terms</a>, with the rights above. I can do this work and grant those rights. The buyer gets a full refund if I miss the deadline.</span></label>
				<label>Your full legal name (your signature)<input name="signature" type="text" maxlength="100" autocomplete="name" required /></label>
				{#if form?.quoteError}<p class="error small">{form.quoteError}</p>{/if}
				<button class="primary">Sign and send quote</button>
			</form>
		</details>
	{/if}
{/if}

<p class="safety small">
	🔒 <strong>Keep deals on AuxRiot.</strong> Buying through the site gets you the files, a signed license and protection. Arranging payment anywhere else for a beat or service listed here — Cash App, PayPal, wire — isn't allowed under the <a href="/store/terms">Store Terms</a>, and isn't protected. Never share payment details here.
</p>

{#if form?.ok}<p class="success">{form.ok}</p>{/if}

<ol class="msgs" bind:this={list}>
	{#each data.messages as m (m.id)}
		<li class:mine={m.mine}>
			<div class="bubble">{m.body}</div>
			<div class="meta mono">
				{ago(m.at, data.now)}
				{#if !m.mine}
					<button class="link-btn" onclick={() => (reporting = reporting === m.id ? null : m.id)}>Report</button>
				{/if}
			</div>
			{#if m.offPlatform}
				<p class="warn small">⚠️ This mentions contact or payment info. Paying outside AuxRiot for a listed beat isn't allowed — and isn't protected.</p>
			{/if}
			{#if reporting === m.id}
				<form method="POST" action="?/report" class="report" use:enhance={() => async ({ update }) => { await update({ reset: false }); reporting = null; }}>
					<input type="hidden" name="message_id" value={m.id} />
					<select name="reason" aria-label="Reason">
						<option value="scam">Scam / off-site payment</option>
						<option value="harassment">Harassment</option>
						<option value="spam">Spam</option>
						<option value="other">Other</option>
					</select>
					<button class="small-btn">Send report</button>
				</form>
			{/if}
		</li>
	{:else}
		<li class="muted small">No messages yet.</li>
	{/each}
</ol>

{#if data.canSend}
	<form
		method="POST"
		action="?/send"
		class="compose"
		use:enhance={() => {
			busy = true;
			return async ({ result, update }) => {
				await update({ reset: false });
				busy = false;
				if (result.type === 'success') body = '';
			};
		}}
	>
		<textarea name="body" rows="3" maxlength="2000" placeholder="Write a message…" bind:value={body} required></textarea>
		{#if form?.error}<p class="error small">{form.error}</p>{/if}
		<p class="small muted note">Private, with limits: automated checks flag phone numbers, emails and payment apps to warn about off-site deals, and a moderator may read this conversation if someone reports it. Don't send card, bank or ID documents here.</p>
		<div class="row"><button class="primary" disabled={busy || !body.trim()}>{busy ? 'Sending…' : 'Send'}</button></div>
	</form>
{:else}
	<p class="muted small">{data.iBlocked ? "You blocked this person." : "You can't reply to this conversation."}</p>
{/if}

<form method="POST" action="?/block" class="blockf" use:enhance={() => async ({ update }) => update({ reset: false })}>
	<input type="hidden" name="on" value={data.iBlocked ? '0' : '1'} />
	<button class="link-btn mono small">{data.iBlocked ? 'Unblock' : 'Block'} @{data.other?.username}</button>
</form>

<style>
	.kicker { margin: 8px 0 12px; }
	.kicker a { color: var(--muted); }
	.head { display: flex; gap: 12px; align-items: center; margin-bottom: 12px; }
	.head > div { display: flex; flex-direction: column; gap: 4px; align-items: flex-start; }
	.who { font-size: 1.7rem; line-height: 1; color: var(--paper); text-decoration: none; }
	.ctx { display: flex; flex-direction: column; gap: 2px; background: var(--ink-2); border-left: 4px solid var(--pink); border-radius: var(--radius); padding: 10px 12px; color: var(--paper); text-decoration: none; margin-bottom: 10px; }
	.ctx .mono { color: var(--dim); font-weight: 400; }
	.ctx .display { font-size: 1.3rem; }
	.quote { margin-bottom: 14px; }
	.quote summary { display: inline-flex; cursor: pointer; }
	.quote form { display: grid; gap: 12px; margin-top: 12px; }
	.quote label { display: grid; gap: 6px; min-width: 0; }
	.quote .tick { grid-template-columns: auto 1fr; align-items: start; }
	.quote .tick span { font-family: var(--body, inherit); text-transform: none; letter-spacing: 0; font-weight: 400; font-size: 0.95rem; line-height: 1.45; }
	.quote input:not([type=checkbox]), .quote textarea { width: 100%; box-sizing: border-box; }
	.safety { background: var(--ink-2); border: 1.5px dashed var(--line-2); border-radius: var(--radius); padding: 10px 12px; color: var(--dim); margin: 0 0 14px; }
	.safety strong { color: var(--paper); }
	.msgs { list-style: none; margin: 0 0 14px; padding: 0; display: flex; flex-direction: column; gap: 10px; }
	.msgs li { display: flex; flex-direction: column; align-items: flex-start; max-width: 86%; }
	.msgs li.mine { align-self: flex-end; align-items: flex-end; }
	.bubble { background: var(--ink-2); border: 1.5px solid var(--line-2); border-radius: 14px 14px 14px 4px; padding: 10px 13px; white-space: pre-wrap; overflow-wrap: anywhere; }
	.mine .bubble { background: var(--paper); color: var(--ink); border-color: var(--paper); border-radius: 14px 14px 4px 14px; }
	.meta { display: flex; gap: 10px; color: var(--muted); font-size: 0.58rem; font-weight: 400; margin-top: 4px; }
	.meta .link-btn { color: var(--muted); font-size: 0.58rem; }
	.warn { color: var(--warn); margin: 4px 0 0; }
	.report { display: flex; gap: 6px; margin-top: 6px; }
	.report select { padding: 6px 8px; }
	.small-btn { min-height: 36px; padding: 0 12px; font-size: 0.9rem; }
	.compose { display: grid; gap: 8px; }
	.compose .row { justify-content: flex-end; }
	.blockf { margin-top: 18px; text-align: right; }
	.blockf .link-btn { color: var(--muted); }
	.note { margin: 6px 0 0; line-height: 1.5; }
</style>
