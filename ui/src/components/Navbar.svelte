<script lang="ts">
	import logoSimple from '$lib/assets/logo-simple.svg';
    import { onMount } from 'svelte';
    import { page } from '$app/state';

    let isIOS = $state<boolean>()

    onMount(() => {
        isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent)
    })
    function open() {
        const appStoreUrl = 'https://apps.apple.com/app/your-app-id'        
        if (isIOS) {
            const recipeId = page.url.searchParams.get('id')
            window.location.href = `forkfolio://recipe?id=${recipeId}`
            
            // If app isn't installed, fall back to App Store after 2s
            setTimeout(() => {
                window.location.href = appStoreUrl
            }, 2000)
        }
    }
</script>
<div class="container">
    <div class="titleContainer">
        <div class="title">Forkfoli</div>
        <img src={logoSimple} alt="logo" class="logo" />
    </div>
    {#if isIOS}
        <button onclick={open}>
            <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-smartphone-icon lucide-smartphone"><rect width="14" height="20" x="5" y="2" rx="2" ry="2"/><path d="M12 18h.01"/></svg>    
            View in App
        </button>
    {/if}

</div>
<style>
    .container {
        z-index: 2;
        display: grid;
        justify-items: left;
        grid-template-columns: auto auto;
        align-items: center;
        justify-content: space-between;
        background-color: var(--light-bg);
        height: var(--nav-height);
    }

    .titleContainer {
        display: grid;
        grid-template-columns: auto auto;
        align-items: end;
        column-gap: 1px;

    }
    .title {
        font-family: 'Gloock', serif;
        color: var(--brown);
        font-size: 20pt;
    }
    .logo {
        height: 34px;
        vertical-align: middle;
        margin-bottom: 5px;
    }

    /* iPhone SE */
    @media (max-width: 640px) {

        .logo {
            height: 29px;
            margin-bottom: 5px;
        }
      
    }
</style>