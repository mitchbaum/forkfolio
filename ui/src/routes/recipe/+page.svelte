<script lang="ts">
    import Navbar from "../../components/Navbar.svelte";
    import RecipeCard from "../../components/RecipeCard.svelte";
    import List from "../../components/List.svelte";
    import Error from "../../components/Error.svelte";
    import Loading from "../../components/Loading.svelte";
    import type { RecipeUI } from "../../types";
    import * as api from "../../api"
  	import { page } from "$app/state"
    import { goto } from "$app/navigation"

    let recipeRes = $state<RecipeUI>()

    let error = $state<string | null>(null)

    async function checkSearchParams() {
        if (page.url.searchParams.has("id")) {
            const recipeId = Number(page.url.searchParams.get("id"))
            const r = await api.fetchRecipe(recipeId)

            if ('error' in r) return error = r.error
            const checkedIngredients = r.ingredients.map(i => ({
                data: i,
                checked: false
            }))
            recipeRes = {
                ...r,
                ingredients: checkedIngredients
            }
        } else {
            console.log("id param missing from url. Navigating back to home page.")
            goto("/")
        }
    }

</script>
<Navbar />
{#await checkSearchParams()}
    <Loading />
{:then _} 
    {#if error}
        <Error message={error} />
    {:else if recipeRes}
        <div class="container">
            <div class="left">
                <RecipeCard recipe={recipeRes} />
                <List title={"Ingredients"} items={recipeRes.ingredients} />
            </div>
            <div class="right">
                <List title={"Steps"} items={recipeRes.steps} bullets={"number"} />
                <div class="notes">
                    <div class="title regular">Notes</div>
                    <div class="content light">{recipeRes.notes}</div>
                </div>
            </div>
        </div>
    {/if}
{/await}


<style>
    .container {
        display: grid;
        grid-template-columns: min-content 1fr;
        margin: 8px 0 16px 0;
        gap: 48px;
    }

    .left {
        display: grid;
        grid-template-rows: auto auto;
        gap: 16px;
    }

    .right {
        display: grid;
        grid-template-rows: auto 1fr;
        gap: 16px;
    }
    .title {
        font-size: 13pt;
    }

    .notes {
        display: grid;
        grid-template-rows: auto 1fr;
        gap: 6px;
        padding-bottom: 8px;
    }

        /* iPhone SE */
    @media (max-width: 640px) {
        .container {
            grid-template-columns:  1fr;
            height: calc(100vh - 41px); /* navbar: 37px | margin top: 4px */
            overflow-y: scroll;
            gap: 16px;
            margin-bottom: 0;
        }
        .left {
            gap: 8px
        }
    }
    /* tablets */
    @media (min-width: 640px) {
        .container {
            gap: 24px;
        }

    }
</style>