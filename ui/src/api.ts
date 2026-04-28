import type { Recipe, ErrorRes } from "./types"
export async function fetchRecipe(recipeId: number): Promise<Recipe | ErrorRes> {
	try {
		const res = await fetch(`https://forkfolio-production-3f87.up.railway.app/recipe/${recipeId}`)
		let data = await res.json() as Recipe | ErrorRes
		return data
	} catch (err) {
		console.error('Error fetching recipe from server:', err)
        return { error: `Server error: ${err}` }
	}
}