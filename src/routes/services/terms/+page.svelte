<script lang="ts">
	import LegalDoc from '#lib/components/LegalDoc.svelte';
	import doc from '#lib/legal/service-terms.md?raw';
</script>

<svelte:head><title>Service Terms · AuxRiot</title></svelte:head>
<LegalDoc source={doc} />
