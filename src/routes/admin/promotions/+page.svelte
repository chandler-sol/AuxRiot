<script lang="ts">
	import { enhance } from '$app/forms';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const v = $derived((form as { values?: Record<string, string> } | null)?.values);
	let kind = $state('battles');
	const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
	const day = (t: number) => new Date(t).toLocaleDateString(undefined, { timeZone: 'America/New_York', month: 'short', day: 'numeric', year: 'numeric' });
	const lastDay = (t: number) => day(t - 1);
	type Row = (typeof data.campaigns)[number];
	const status = (c: Row) => (c.cancelled_at && c.cancelled_at < c.starts_at ? 'Canceled' : c.ends_at <= data.now ? 'Ended' : c.starts_at > data.now ? 'Scheduled' : 'Live');
	const what = (c: Row) => (c.kind === 'signup' ? `+${c.bonus} credits for new accounts` : `${c.multiplier}× ${c.kind === 'battles' ? 'battle' : 'judging'} credits`);
	const KIND_LABEL: Record<string, string> = { battles: 'Battle credit boost', judging: 'Judging credit boost', signup: 'Signup bonus' };
</script>

<svelte:head><title>Promotions · Admin</title></svelte:head>

<p class="mono muted kicker"><a href="/admin">Admin</a> — Promotions</p>
<h1 class="headline">Promo<span>tions.</span></h1>
<p class="muted small">Schedule credit boosts and signup bonuses. Dates are whole days, Eastern time. Battle Credits only: they never cash out.</p>

{#if form?.ok}<p class="success">{form.ok}</p>{/if}
{#if form?.error}<p class="error">{form.error}</p>{/if}

<form method="POST" action="?/create" class="card stack" use:enhance>
	<h2>New promotion</h2>
	<div class="kinds" role="radiogroup" aria-label="Promotion type">
		{#each [['battles', 'Battle boost', 'Multiply credits from finished battles'], ['judging', 'Judging boost', 'Multiply credits for judging'], ['signup', 'Signup bonus', 'Credits for new accounts that confirm their email']] as [k, t, s] (k)}
			<label class="kind" class:on={kind === k}><input type="radio" name="kind" value={k} bind:group={kind} /><strong>{t}</strong><span class="small muted">{s}</span></label>
		{/each}
	</div>
	<div><label for="title">Name (people see this)</label><input id="title" name="title" maxlength="80" required value={v?.title ?? ''} placeholder={kind === 'signup' ? 'New year welcome bonus' : 'Double credits through New Year'} /></div>
	{#if kind === 'signup'}
		<div><label for="bonus">Bonus credits per new account</label><input id="bonus" name="bonus" type="number" min="1" max={data.limits.bonus} step="1" value={v?.bonus ?? '100'} required /></div>
	{:else}
		<div>
			<label for="multiplier">Boost</label>
			<select id="multiplier" name="multiplier" value={v?.multiplier ?? '2'}>
				<option value="1.5">1.5×</option>
				<option value="2">2× (double)</option>
				<option value="3">3× (triple)</option>
			</select>
		</div>
	{/if}
	<div class="two">
		<div><label for="start">First day</label><input id="start" name="start" type="date" min={today} value={v?.start ?? today} /></div>
		<div><label for="end">Last day</label><input id="end" name="end" type="date" min={today} value={v?.end ?? ''} required /></div>
	</div>
	<div>
		<label for="tape_text">Scrolling bar line (optional)</label>
		<input id="tape_text" name="tape_text" maxlength="60" value={v?.tape_text ?? ''} placeholder={kind === 'signup' ? 'Join now: +100 free credits' : 'Double battle credits until 12/31'} />
	</div>
	<p class="small muted">
		{#if kind === 'signup'}Paid once per account, when it confirms its email (within 7 days of signing up). One per device, so alts don't stack it.{:else}Applies to {kind === 'battles' ? 'battles that finish' : 'judging on battles that finish'} during these days. Daily limits and fair-play rules still apply.{/if}
	</p>
	<button class="primary">Schedule it</button>
</form>

<ul class="list">
	{#each data.campaigns as c (c.id)}
		<li class="row-c" class:live={status(c) === 'Live'}>
			<div class="top"><strong>{c.title}</strong><span class="mono tag">{status(c)}</span></div>
			<p class="small">{KIND_LABEL[c.kind]} · {what(c)}</p>
			<p class="small muted">{day(c.starts_at)} – {lastDay(c.ends_at)}{c.creator ? ` · by @${c.creator}` : ''}{c.kind === 'signup' ? ` · ${c.claims} claimed, ${c.given.toLocaleString()} credits given` : ''}</p>
			{#if c.tape_text}<p class="small mono">Scrolling bar: “{c.tape_text}”</p>{/if}
			{#if status(c) === 'Live' || status(c) === 'Scheduled'}
				<form method="POST" action="?/end" use:enhance={({ cancel }) => { if (!confirm(status(c) === 'Live' ? 'End this promotion now?' : 'Cancel this promotion?')) cancel(); }}>
					<input type="hidden" name="id" value={c.id} /><button class="small-btn ghost">{status(c) === 'Live' ? 'End now' : 'Cancel'}</button>
				</form>
			{/if}
		</li>
	{:else}
		<li class="muted">No promotions yet.</li>
	{/each}
</ul>

<style>
	.kicker { margin: 8px 0 10px; }
	.kicker a { color: var(--muted); }
	.headline { font-size: clamp(2.6rem, 11vw, 4.2rem); line-height: 0.9; margin: 0 0 10px; }
	.headline span { color: var(--pink); }
	form.card { margin: 14px 0; }
	input:not([type='hidden']):not([type='radio']), select { width: 100%; box-sizing: border-box; }
	.kinds { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
	.kind { position: relative; display: grid; gap: 4px; margin: 0; padding: 10px 12px; border: 1.5px solid var(--line-2); border-radius: var(--radius); cursor: pointer; text-transform: none; letter-spacing: 0; font-family: var(--body); font-weight: 400; }
	.kind.on { border-color: var(--pink); background: var(--ink-2); }
	.kind input { position: absolute; opacity: 0; inset: 0; margin: 0; cursor: pointer; }
	.two { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
	.two > div { min-width: 0; }
	.list { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
	.row-c { background: var(--ink-2); border-left: 4px solid var(--line-2); border-radius: var(--radius); padding: 12px 14px; display: grid; gap: 6px; min-width: 0; }
	.row-c.live { border-left-color: var(--pink); }
	.row-c p { margin: 0; }
	.top { display: flex; justify-content: space-between; gap: 10px; align-items: flex-start; }
	.tag { font-size: 0.65rem; text-transform: uppercase; letter-spacing: 0.06em; padding: 3px 6px; border: 1.5px solid var(--line-2); border-radius: 2px; white-space: nowrap; }
	@media (max-width: 560px) { .kinds { grid-template-columns: 1fr; } }
</style>
