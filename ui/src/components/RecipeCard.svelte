<script lang="ts">
    import type { Recipe } from "../types"
    
    type Props = {
        recipe: Recipe
    }
    let { recipe }: Props = $props()

</script>

<div class="card">
    <div class="left">
        <img src={recipe.imageUrl} alt={`${recipe.title} Image`}>
    </div>
    <div class="right">
        <div class="title gloock">{recipe.title}</div>
        <div class="about">
            <div class="author">Author Goes Here</div>
            <div class="createdAt">{new Date(recipe.createdAt).toLocaleString()}</div>
            <div class="count">{recipe.ingredients.length} Ingredients</div>
            <div class="count">{recipe.steps.length} Steps</div>
        </div>
        <button>View in App</button>
        {#if recipe.sourceUrl}
            <button>Source Url</button>
        {/if}
    </div>
</div>
<style>
    .card {
        display: grid;
        grid-template-columns: min-content auto;
        gap: 16px;
        width: min-content;

    }

    img {
        width: 150px;
        height: 150px;
        border-radius: 11px;
    }

    .title {
        width: 300px;
    }
</style>