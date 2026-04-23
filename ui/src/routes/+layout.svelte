<script lang="ts">
	import Navbar from '../components/Navbar.svelte';
	import logoFull from "$lib/assets/logo-full.svg"

	let { children } = $props();
</script>

<svelte:head>
	<link rel="icon" href={logoFull} />
</svelte:head>
<Navbar />
{@render children()}

