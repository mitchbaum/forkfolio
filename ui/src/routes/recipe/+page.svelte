<script lang="ts">
    import Navbar from "../../components/Navbar.svelte";
    import RecipeCard from "../../components/RecipeCard.svelte";
    import List from "../../components/List.svelte";
    import Error from "../../components/Error.svelte";
    import type { Recipe } from "../../types";
    import * as api from "../../api"
  	import { page } from "$app/state"
    import { goto } from "$app/navigation"


    const recipe: Recipe = {
        id: 37,
        ownerId: "1t6751wXFvP9uFN8hh0GAK3iR2z2",
        title: "Blueberry Muffins",
        ingredients: [
            "2 cups all-purpose flour",
            "1  cups granulated sugar",
            "2 teaspoons baking powder",
            "1/2 teaspoon salt",
            "2 eggs",
            "1/2 cup butter melted",
            "1/2 cup milk",
            "1 teaspoon vanilla extract",
            "2 cups (1 pint) fresh blueberries washed, drained, and picked-over, or frozen (see note 1)",
            "1/4 cup all-purpose flour",
            "2 tablespoons brown sugar packed",
            "2 tablespoons granulated sugar",
            "1/4 teaspoon ground cinnamon",
            "1/8 teaspoon salt",
            "2 tablespoons butter cold"
        ],
        steps: [
            "Preheat oven to 400 degrees. Prepare a muffin pan with cupcake liners. In a large bowl, sift together 2 cups flour, 1 cup sugar, baking powder, and ½ teaspoon salt. Set aside",
            "In a medium bowl, whisk eggs until smooth. Add the ½ cup melted butter, milk, and vanilla, and whisk until combined. Add egg mixture to flour mixture and stir until combined. (Dough will be lumpy.) Fold in blueberries.",
            "To prepare the streusel topping, in a medium bowl combine ¼ cup flour, 2 tablespoons brown sugar, 2 tablespoons granulated sugar, cinnamon, and ⅛ teaspoon salt. Using a pastry cutter, cut in butter until topping is crumbly and coarse.",
            "Fill prepared muffin cups with batter. Top each muffin with streusel topping, about 1 tablespoon each. Bake until a toothpick inserted in the center of a muffin comes out clean with a few crumbs attached, about 18 to 22 minutes.  Cool muffins on a rack for several minutes before removing from pan. Cool completely and store in an airtight container, up to 4 days."
        ],
        imageUrl: "https://firebasestorage.googleapis.com:443/v0/b/forkfolio-f7226.firebasestorage.app/o/recipes%2F37.jpg?alt=media&token=e8de5fe6-3e8c-470e-91cc-5bae60ae05b1",
        notes: "Skip the coffee shop version. My bakery-style homemade Blueberry Muffin recipe can be yours in just 45 minutes.",
        isPrivate: true,
        sourceUrl: "https://www.culinaryhill.com/blueberry-muffins/",
        createdAt: "2026-04-10T00:24:32.108Z",
        updatedAt: "2026-04-10T00:40:35.537Z"
    }

    let recipeRes = $state<Recipe>()

    let error = $state<string | null>(null)

    async function checkSearchParams() {
        if (page.url.searchParams.has("id")) {
            const recipeId = Number(page.url.searchParams.get("id"))
            const r = await api.fetchRecipe(recipeId)

            if ('error' in r) return error = r.error
            recipeRes = r

        } else {
            console.log("id param missing from url. Navigating back to home page.")
            goto("/")
        }
    }

</script>
<Navbar />
{#await checkSearchParams()}
    <div>Loading...</div>
{:then _} 
    {#if error}
        <Error message={error} />
    {:else if recipeRes}
        <div class="container">
            <div class="left">
                <RecipeCard recipe={recipeRes} />
                <div class="scroll">
                    <List title={"Ingredients"} items={recipe.ingredients} />
                </div>
            </div>
            <div class="right">
                <List title={"Steps"} items={recipe.steps} bullets={"number"} />
                <div class="notes">
                    <div class="title regular">Notes</div>
                    <div class="content light">{recipe.notes}</div>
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

    .scroll { 
        max-height: calc(100vh - 59px - 16px - 224px);
        overflow-y: auto;
    }
    .title {
        font-size: 13pt;
    }

    .notes {
        display: grid;
        grid-template-rows: auto 1fr;
        gap: 6px;
    }
</style>