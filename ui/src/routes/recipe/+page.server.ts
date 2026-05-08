// +page.server.ts
export async function load({ url }) {
    const recipeId = url.searchParams.get('id')
    if (!recipeId) return { error: 'No recipe ID provided' }
    
    const res = await fetch(`${import.meta.env.VITE_API_URL}/recipe/${recipeId}`)
    
    if (res.status === 403) return { error: 'This recipe is private.' }
    if (res.status === 404) return { error: 'Recipe not found.' }
    if (!res.ok) return { error: 'Something went wrong.' }
    
    const recipe = await res.json()
    return { recipe }
}