<script lang="ts">
    import type { RecipeUI } from "../types"
    import clock from "$lib/assets/clock.svg"
    import basket from "$lib/assets/basket.svg"
    import list from "$lib/assets/list.bullet.circle.svg"
    import logoSimple from "$lib/assets/logo-simple.svg"
    import logoFull from "$lib/assets/logo-full.svg"
    import toast, { Toaster } from 'svelte-french-toast'

    type Props = {
        recipe: RecipeUI
    }
    let { recipe }: Props = $props()

    let imageError = $state<boolean>(false)

    const imageSrc = $derived<string>(recipe.imageUrl || logoFull)
    const isError = $derived<boolean>(imageError || !recipe.imageUrl)

    function handleError(e: any) {
        imageError = true;
        e.target.onerror = null;
        e.target.src = logoFull;
    }

    async function copyUrl() {
        try {
            await navigator.clipboard.writeText(window.location.href);
            toast.success(`${recipe.title} Fork Copied to Clipboard!`)
        } catch (err) {
            console.error('Failed to copy:', err);
        }
    }
</script>

<div class="card">
    <div class="left">
        <img class:error={isError} src={imageSrc} alt={`${recipe.title} Image`} onerror={handleError}>
    </div>
    <div class="right">
        <div class="top">
            <div class="title gloock">{recipe.title}</div>
            <div class="about light">
                <div class="label" style="align-items: end;">
                    <div class="icon"><img class="icon" src={logoSimple} alt=""></div>
                    <div class="author">{recipe.ownerName}</div>
                </div>
                <div class="label">
                    <div class="icon"><img class="icon" src={clock} alt=""> </div>
                    <div class="createdAt">{new Date(recipe.createdAt).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</div>
                </div>
                <div class="label">
                    <div class="icon"><img class="icon" src={basket} alt=""> </div>
                    <div class="count">{recipe.ingredients.length} Ingredients</div>
                </div>
                <div class="label">
                    <div class="icon"><img class="icon" src={list} alt=""> </div>
                    <div class="count">{recipe.steps.length} Steps</div>

                </div>
            </div>
            
        </div>
        
        <div class="buttons">
            {#if recipe.sourceUrl}
            <a href={recipe.sourceUrl} target="_blank" rel="noopener noreferrer">
                <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-square-arrow-right-enter-icon lucide-square-arrow-right-enter"><path d="m10 16 4-4-4-4"/><path d="M3 12h11"/><path d="M3 8V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3"/></svg>
                Source URL
            </a>
            {/if}
            <button onclick={copyUrl} >
                <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-share-icon lucide-share"><path d="M12 2v13"/><path d="m16 6-4-4-4 4"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/></svg>
                <span style="margin-top: 2px">Share Fork</span>
            </button>
        </div>

    </div>
</div>
<Toaster />
<style>
    .card {
        display: grid;
        grid-template-columns: min-content auto;
        gap: 16px;
        width: max-content;
        height: min-content;
    }

    .right {
        display: grid;
        grid-template-rows: auto auto;
        align-content: space-between;
    }

    .top {
        display: grid;
        grid-template-rows: auto auto;
        row-gap: 2px;
    }

    img {
        width: 150px;
        height: 150px;
        border-radius: 11px;
        object-fit: cover;
    }

    img.error {
        object-fit: contain;
    }

    .title {
        font-size: 13pt;
    }

    .about {
        display: grid;
        grid-template-rows: auto auto auto auto auto;
        row-gap: 3px;
    }

    .label {
        display: grid;
        grid-template-columns: auto auto;
        justify-content: start;
        gap: 6px;
        align-items: center;
    }
    .icon {
        display: flex;
        color: var(--brown);
    }
    img.icon {
        width: 11px;
        height: min-content;
    }

    .buttons {
        display: grid;
        grid-template-columns: auto auto auto;
        column-gap: 6px;
    }
    

    /* iPhone SE */
    @media (max-width: 640px) {
        img {
            width: 120px;
            height: 120px;
        }

        .title {
            font-size: 11pt;
        }

        .buttons {
            margin-top: 2px;
        }
    }
</style>