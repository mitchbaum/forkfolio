<script lang="ts">
    import RecipeCard from "../../components/RecipeCard.svelte";
    import List from "../../components/List.svelte";
    import Error from "../../components/Error.svelte";

    let { data } = $props()

    let recipeRes = $state(data.recipe ? {
        ...data.recipe,
        ingredients: data.recipe.ingredients.map((i: string) => ({ data: i, checked: false }))
    } : null)
</script>

<svelte:head>
    <title>{data?.recipe?.title ?? 'Forkfolio'}</title>
    <meta property="og:title" content={data?.recipe?.title ?? 'Forkfolio'} />
    <meta property="og:image" content={data?.recipe?.imageUrl ?? ''} />
    <meta property="og:description" content={'View this recipe on Forkfolio'} />
</svelte:head>

{#if data.error}
    <Error message={data.error} />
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

<style>
    .container {
        display: grid;
        grid-template-columns: min-content 1fr;
        gap: 48px;
    }

    .left {
        display: grid;
        grid-template-rows: min-content min-content;
        gap: 16px;
        padding-bottom: 8px;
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
            gap: 16px;
            padding-bottom: 70px;
        }
        .left {
            gap: 8px;
            margin-top: 8px;
        }
    }
    /* tablets */
    @media (min-width: 640px) {
        .container {
            gap: 24px;
        }

    }

    /* desktop */
    @media (min-width: 1024px) {
        .container {
            gap: 48px;
        }
    }
</style>