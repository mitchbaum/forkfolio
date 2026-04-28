import type { Recipe, ErrorRes } from "./types"
export async function fetchRecipe(recipeId: number): Promise<Recipe | ErrorRes> {
	try {
		const res = await fetch(`${import.meta.env.VITE_API_URL}/recipe/${recipeId}`)
		let data = await res.json() as Recipe | ErrorRes
		return data
	} catch (err) {
		console.error('Error fetching recipe from server:', err)
        return { error: `Server error: ${err}` }
	}
}