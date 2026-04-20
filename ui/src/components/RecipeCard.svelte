<script lang="ts">
    import type { Recipe } from "../types"
    import clock from "$lib/assets/clock.svg"
    import basket from "$lib/assets/basket.svg"
    import list from "$lib/assets/list.bullet.circle.svg"
    import share from "$lib/assets/square.and.arrow.up.svg"
    import logoSimple from "$lib/assets/logo-simple.svg"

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
        <div class="top">
            <div class="title gloock">{recipe.title}</div>
            <div class="about light">
                <div class="label" style="align-items: end;">
                    <div class="icon"><img class="icon" src={logoSimple} alt=""></div>
                    <div class="author">Author Goes Here</div>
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
            <button>View in App</button>
            {#if recipe.sourceUrl}
                <button>Source Url</button>
            {/if}
            <button class="shareBtn"><img src={share} alt=""></button>
        </div>

    </div>
</div>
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
        row-gap: 6px;
    }

    img {
        width: 150px;
        height: 150px;
        border-radius: 11px;
        object-fit: cover;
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

    .shareBtn {
        display: flex;
    }
    .shareBtn img {
        width: 11px;
        height: auto;
    }
</style>