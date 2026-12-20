<script lang="ts">
	// Same editor as a battle beat's "Sell this beat" page.
	import Editor from '../../battles/[id]/sell/+page.svelte';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
</script>

<Editor {data} {form} params={{ id: '' }} />
