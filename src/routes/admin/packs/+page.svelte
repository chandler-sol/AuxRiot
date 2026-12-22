<script lang="ts">
	import { enhance } from '$app/forms';
	import { formatSize, money, money2 } from '#lib/store.ts';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
	let acting = $state<string | null>(null);
</script>

<svelte:head><title>Packs · AuxRiot admin</title></svelte:head>

<p class="mono muted kicker"><a href="/admin">{data.isAdmin ? 'Admin' : 'Mod tools'}</a> — Packs</p>
<h1 class="headline">Sound <span>packs.</span></h1>
{#if form?.ok}<p class="success">{form.ok}</p>{/if}
{#if form?.error}<p class="error">{form.error}</p>{/if}

{#if data.isAdmin}
	<section class="card stack">
		<h2>Packs are {data.open ? 'open' : 'hidden'}</h2>
		<p class="small muted">{data.open ? 'Everyone can browse, buy and sell packs.' : 'Only admins can see packs. Open them once the pack license and terms are approved.'}</p>
		<form method="POST" action="?/open" use:enhance><input type="hidden" name="on" value={data.open ? '0' : '1'} /><button class:primary={!data.open}>{data.open ? 'Hide packs' : 'Open packs to everyone'}</button></form>
	</section>
	<section class="card stack">
		<h2>Free packs</h2>
		<form method="POST" action="?/minSales" class="row" use:enhance={() => async ({ update }) => update({ reset: false })}>
			<label for="n" style="margin:0">Unlock after</label><input id="n" name="n" type="number" min="1" max="10000" value={data.minSales} style="width:90px" /><span class="small">completed sales</span><button>Save</button>
		</form>
		<p class="small muted">Counts delivered beats and downloaded paid packs. Refunded sales don't count.</p>
		<p><strong>Special: free packs for everyone is {data.forAll ? 'ON' : 'OFF'}</strong></p>
		<form method="POST" action="?/freeForAll" use:enhance><input type="hidden" name="on" value={data.forAll ? '0' : '1'} /><button>{data.forAll ? 'End the special' : 'Let everyone list free packs'}</button></form>
	</section>
{/if}

<h2>Packs</h2>
<ul class="list">
	{#each data.packs as p (p.id)}
		<li>
			<a class="display" href="/packs/{p.id}">{p.title}</a>
			<p class="mono small muted">@{p.username} · {p.status}{p.blocked_at ? ` · downloads blocked, refunds ${p.blockDeadline ?? 'by hand'}` : ''} · {p.price_cents === null ? 'no price' : p.price_cents ? money(p.price_cents) : 'free'} · {p.zip_size ? formatSize(p.zip_size) : 'no ZIP'} · {p.copies} copies · {p.downloads} downloads</p>
			{#if acting === p.id}
				<form method="POST" action="?/moderate" class="row" use:enhance={() => async ({ update }) => { await update(); acting = null; }}>
					<input type="hidden" name="id" value={p.id} /><input name="note" placeholder="Reason (mod log)" />
					{#if p.status === 'removed'}<button name="what" value="restore">Restore</button>{:else}<button class="danger" name="what" value="remove">Take down</button>{/if}
					{#if !p.blocked_at}<button class="danger" name="what" value="block">Copyright: block downloads too</button>{/if}
				</form>
			{:else}<button class="sm ghost" onclick={() => (acting = p.id)}>Moderate…</button>{/if}
		</li>
	{:else}<li class="muted">No packs yet.</li>{/each}
</ul>

{#if data.isAdmin}
	<h2>Pack sales</h2>
	<ul class="list">
		{#each data.orders as o (o.id)}
			<li>
				<strong>{o.title}</strong>
				<p class="mono small muted">{o.id.slice(0, 8).toUpperCase()} · @{o.buyer} from @{o.seller} · {money2(o.amount_cents)} · our fee {money2(o.platform_fee_cents)} · {o.status}{o.first_download_at ? ' · downloaded' : ' · not downloaded'}{o.dispute_status ? ` · dispute ${o.dispute_status}` : ''}</p>
				{#if o.status === 'paid' || o.status === 'refunding'}
					{#if acting === o.id}
						<form method="POST" action="?/refund" class="row" use:enhance={() => async ({ update }) => { await update(); acting = null; }}>
							<input type="hidden" name="id" value={o.id} />
							<select name="reason" aria-label="Reason"><option value="defect">Broken, missing or not as described</option><option value="copyright">Copyright claim</option><option value="buyer_request">Goodwill or required by law</option></select>
							<select name="fault" aria-label="Who carries card processing"><option value="ordinary">Seller carries card processing</option><option value="auxriot">AuxRiot carries card processing</option></select>
							<button class="danger">Refund in full</button>
						</form>
					{:else}<button class="sm ghost" onclick={() => (acting = o.id)}>Refund…</button>{/if}
				{/if}
			</li>
		{:else}<li class="muted">No paid pack sales yet.</li>{/each}
	</ul>
{/if}

<style>
	.kicker { margin: 8px 0 10px; }
	.kicker a { color: var(--muted); }
	.headline { font-size: clamp(3rem, 14vw, 5rem); line-height: 0.9; margin: 0; }
	.headline span { color: var(--pink); }
	.card { margin-top: 18px; }
	.card + h2, .list + h2 { margin-top: 30px; }
	.row { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
	.row select, .row input:not([type]) { min-width: 0; max-width: 100%; }
	.list { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
	.list li { background: var(--ink-2); border-radius: var(--radius); padding: 12px 14px; display: grid; gap: 8px; min-width: 0; overflow-wrap: anywhere; }
	.list p { margin: 0; }
	.list a.display { font-size: 1.4rem; color: var(--paper); text-decoration: none; }
	.list button.sm { justify-self: start; }
</style>
