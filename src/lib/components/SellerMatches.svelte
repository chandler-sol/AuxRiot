<script lang="ts">
	import Avatar from './Avatar.svelte';
	/** Producers whose name matches the search, shown above the results. */
	let { sellers, noun }: { sellers: { username: string; avatar_key: string | null; color: string | null; n: number }[]; noun: string } = $props();
</script>

{#if sellers.length}
	<section class="found" aria-label="Matching producers">
		<h2 class="mono">Producers</h2>
		<ul>
			{#each sellers as s (s.username)}
				<li><a href="/u/{s.username}"><Avatar username={s.username} avatarKey={s.avatar_key} color={s.color} size={32} /><span><strong>@{s.username}</strong><br /><span class="small muted">{s.n} {noun}{s.n === 1 ? '' : 's'}</span></span></a></li>
			{/each}
		</ul>
	</section>
{/if}

<style>
	.found { margin-bottom: 14px; }
	h2 { font-size: 0.7rem; color: var(--dim); margin: 0 0 8px; }
	ul { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 8px; }
	a { display: flex; gap: 10px; align-items: center; padding: 8px 12px; border: 1.5px solid var(--line-2); border-radius: var(--radius); color: var(--paper); text-decoration: none; line-height: 1.25; overflow-wrap: anywhere; }
	a:hover { border-color: var(--pink); }
</style>
