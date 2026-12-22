<script lang="ts">
	import { enhance } from '$app/forms';
	import { money2 } from '#lib/store.ts';
	import { STATUS_LABEL } from '#lib/serviceorders.ts';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
</script>

<svelte:head><title>Service orders · Admin · AuxRiot</title></svelte:head>
<p class="mono"><a href="/admin">← Admin</a></p>
<h1>Service orders</h1>
{#if form?.ok}<p class="success">{form.ok}</p>{/if}
{#if form?.error}<p class="error">{form.error}</p>{/if}

<section class="card stack">
	<p><strong>{data.open ? 'Open' : 'Closed'}.</strong> Keep this closed on the live site until a lawyer and Stripe approve holding deposits. <a href="/services/terms">Read the Service Terms draft</a></p>
	<p>Deposits held now: {money2(data.held)}</p>
	<form method="POST" action="?/open" use:enhance><button name="on" value={data.open ? '0' : '1'}>{data.open ? 'Close service orders' : 'Open service orders'}</button></form>
</section>

{#each data.orders as o (o.id)}
	<section class="card stack">
		<h2>{o.title}</h2>
		<p class="mono small">{STATUS_LABEL[o.status]} · {money2(o.price_cents)} · @{o.buyer} from @{o.seller}{o.fee_cents != null ? ` · our fee ${money2(o.fee_cents)}` : ''}</p>
		{#if o.settle_error}<p class="error small">Payment stuck: {o.settle_error}</p>{/if}
		{#if o.dispute_status}<p class="small">Card dispute: {o.dispute_status}</p>{/if}
		{#if o.issue_at}
			<p><strong>Reported:</strong> {o.issue_text}</p>
			<p class="small muted">Quoted work: {o.scope}<br />Quoted files: {o.files}</p>
		{/if}
		{#if !['refunded', 'canceled', 'closed', 'settling'].includes(o.status)}
			<form method="POST" action="?/resolve" class="acts" use:enhance={({ submitter, cancel }) => { if (submitter?.getAttribute('value') === 'refund' && !confirm('Refund everything the buyer paid?')) cancel(); }}>
				<input type="hidden" name="id" value={o.id} />
				{#if o.issue_at}
					{#if !o.correction_due_at}<button name="what" value="correct">Give the seller 7 days to fix it</button>{/if}
					<button name="what" value="dismiss">Close the problem</button>
				{/if}
				<button name="what" value="refund">Refund the buyer in full</button>
			</form>
		{/if}
	</section>
{:else}
	<p class="muted">No paid service orders yet.</p>
{/each}

<style>
	.card { margin-bottom: 14px; overflow-wrap: anywhere; }
	.card h2, .card p { margin: 0; }
	.acts { display: flex; gap: 8px; flex-wrap: wrap; }
</style>
