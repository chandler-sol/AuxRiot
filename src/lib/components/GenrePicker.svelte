<script lang="ts">
	import { untrack } from 'svelte';
	import { GENRES, MAX_SUBGENRES, SUBGENRES } from '#lib/genres.ts';
	/** Main genre plus up to 3 subgenres. Sends `genre` and `subgenres` with the form. */
	let { genre, subgenres, none = '—' }: { genre: string | null; subgenres: string[]; none?: string } = $props();
	let main = $state(untrack(() => genre ?? ''));
	let picked = $state(untrack(() => [...subgenres]));
	const options = $derived(SUBGENRES[main] ?? []);
</script>

<div class="gp">
	<div>
		<label for="genre">Genre</label>
		<select id="genre" name="genre" bind:value={main} onchange={() => (picked = picked.filter((s) => SUBGENRES[main]?.includes(s)))}>
			<option value="">{none}</option>
			{#each GENRES as g (g)}<option value={g}>{g}</option>{/each}
		</select>
	</div>
	{#if options.length}
		<fieldset>
			<legend class="mono">Subgenres (up to {MAX_SUBGENRES})</legend>
			<div class="chips">
				{#each options as s (s)}
					<label class="chip"><input type="checkbox" name="subgenres" value={s} bind:group={picked} disabled={picked.length >= MAX_SUBGENRES && !picked.includes(s)} /> <span>{s}</span></label>
				{/each}
			</div>
		</fieldset>
	{/if}
</div>

<style>
	.gp { display: grid; gap: 14px; min-width: 0; }
	select { width: 100%; box-sizing: border-box; }
	fieldset { border: 0; padding: 0; margin: 0; min-width: 0; }
	legend { color: var(--dim); font-size: 0.7rem; margin-bottom: 8px; }
	.chips { display: flex; flex-wrap: wrap; gap: 6px; }
	.chip { display: inline-flex; margin: 0; cursor: pointer; text-transform: none; letter-spacing: 0; font-family: var(--body); font-size: 0.9rem; }
	.chip input { position: absolute; opacity: 0; pointer-events: none; }
	.chip span { border: 1.5px solid var(--line-2); border-radius: 999px; padding: 6px 12px; color: var(--dim); }
	.chip input:checked + span { background: var(--paper); border-color: var(--paper); color: var(--ink); }
	.chip input:disabled + span { opacity: 0.4; cursor: default; }
	.chip input:focus-visible + span { outline: 2px solid var(--pink); }
</style>
