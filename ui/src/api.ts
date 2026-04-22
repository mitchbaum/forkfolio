import type { Recipe, ErrorRes } from "./types"
export async function fetchRecipe(recipeId: number): Promise<Recipe | ErrorRes> {
	try {
		const res = await fetch(`http://localhost:3003/recipe/${recipeId}`)
		let data = await res.json() as Recipe | ErrorRes
        console.log(data)
		return data
	} catch (err) {
		console.error('Error fetching recipe from server:', err)
        return { error: `Server error: ${err}` }
	}
}