import { Elysia, t } from "elysia"
import { db } from '../db/db';
import * as models from "../db/models"
import { eq, and } from 'drizzle-orm'
import * as aiRecipeGen from "../lib/aiRecipeGen"
import { authDerive } from "../lib/authMiddleware";

const app = new Elysia({ prefix: "recipe" })
.get('/:recipeId', async ({ params, status }) => {
    const [recipe] = await db.select().from(models.recipes).where(eq(models.recipes.id, params.recipeId))
    if (!recipe) return status(404)
    return recipe
}, { 
    params: t.Object({
        recipeId: t.Number()
    })
})
.derive(authDerive)
.get('/', async ({ user }) => {
    const rows = await db.select({ recipe: models.recipes, cookbooks: models.cookbooks })
        .from(models.recipes)
        .leftJoin(models.recipeCookbooks, eq(models.recipeCookbooks.recipeId, models.recipes.id))
        .leftJoin(models.cookbooks, eq(models.cookbooks.id, models.recipeCookbooks.cookbookId))
        .where(eq(models.recipes.ownerId, user.uid))

    const recipesMap = new Map<number, any>()
    for (const row of rows) {
        if (!recipesMap.has(row.recipe.id)) {
            recipesMap.set(row.recipe.id, { ...row.recipe, cookbooks: [] })
        }
        if (row.cookbooks) {
            recipesMap.get(row.recipe.id).cookbooks.push(row.cookbooks)
        }
    }
    return Array.from(recipesMap.values())
})
.post('/gen', async ({ body, status }) => {
    let recipe
    try {
        recipe = await aiRecipeGen.default(body.url)
    } catch (error) {
        recipe = null
        return status(500, { error: "Could not generate recipe." })
    }
    console.log(recipe)
    return recipe
},{
    body: t.Object({
        url: t.String(),
    })
})
.post('/new', async ({ body, status }) => {
    const [newRecipe] = await db.insert(models.recipes).values({
        ownerId: body.ownerId,
        title: body.title,
        imageUrl: body?.imageUrl,
        ingredients: body.ingredients,
        steps: body.steps,
        notes: body?.notes,
        isPrivate: body.isPrivate,
        sourceUrl: body?.sourceUrl
    }).returning()

    if (!newRecipe) return status(400, { error: "Could not create recipe." })

    let cookbookError: Number[] = []
    let assignedCookbooks: { id: number, ownerId: string, title: string, createdAt: Date, updatedAt: Date}[] = []
    for (const id of body.cookbooks ?? []) {
        const [cookbook] = await db.select().from(models.cookbooks).where(eq(models.cookbooks.id, id))
        if (!cookbook) {
            cookbookError.push(id)
            continue
        } 
        assignedCookbooks.push(cookbook)
    }
    if (assignedCookbooks.length > 0) {
        await db.insert(models.recipeCookbooks).values(assignedCookbooks.map(cb => ({ recipeId: newRecipe.id, cookbookId: cb.id }))) // batch insert, only hits db once instead of every time for each cookbook
    }

    if (cookbookError.length) return status(500, { error: `Recipe created. Could not assign cookbooks (${cookbookError}).` })
    const res = { ...newRecipe, cookbooks: assignedCookbooks}
    console.log("returning:", res)
    return res
}, {
    body: t.Object({
        ownerId: t.String(),
        title: t.String(),
        imageUrl: t.Optional(t.String()),
        ingredients: t.Array(t.String()),
        steps: t.Array(t.String()),
        notes: t.Optional(t.String()),
        isPrivate: t.Boolean(),
        cookbooks: t.Optional(t.Array(t.Number())),
        sourceUrl: t.Optional(t.String())
    })
})
.post('/edit/:recipeId', async ({ params, body, user, status }) => {
    console.log("editing body:", body)
    const updateData: any = {}
    if (body.title !== undefined) updateData.title = body.title
    if (body.ingredients !== undefined) updateData.ingredients = body.ingredients
    if (body.steps !== undefined) updateData.steps = body.steps
    if (body.notes !== undefined) updateData.notes = body.notes
    if (body.cookbooks !== undefined) updateData.cookbooks = body.cookbooks
    if (Object.keys(updateData).length === 0) {
        return status(400, { error: "No fields provided to update." });
    }
    const [existingRecipe] = await db.select().from(models.recipes).where(eq(models.recipes.id, parseInt(params.recipeId)))
    if (!existingRecipe) return status(404, { error: "Recipe not found" })
    if (existingRecipe.ownerId !== user.uid) return status(403, { error: "Not authorized to update this recipe." })

    const [recipe] = await db.update(models.recipes).set(updateData).where(eq(models.recipes.id, parseInt(params.recipeId))).returning()

    const assignedCookbooks = await db.select({
        id: models.cookbooks.id,
        ownerId: models.cookbooks.ownerId,
        title: models.cookbooks.title,
        createdAt: models.cookbooks.createdAt,
        updatedAt: models.cookbooks.updatedAt
    })
    .from(models.cookbooks)
    .leftJoin(models.recipeCookbooks, eq(models.recipeCookbooks.cookbookId, models.cookbooks.id))
    .where(eq(models.recipeCookbooks.recipeId, recipe.id))

    return { ...recipe, cookbooks: assignedCookbooks }
}, {
    params: t.Object({
        recipeId: t.String()
    }),
    body: t.Object({
        title: t.Optional(t.String()),
        ingredients: t.Optional(t.Array(t.String())),
        steps: t.Optional(t.Array(t.String())),
        notes: t.Optional(t.String()),
        cookbooks: t.Optional(t.Array(t.Number())),
    })
})
.delete('/delete/:recipeId', async ({ params, user, status}) => {
    const [existingRecipe] = await db.select().from(models.recipes).where(eq(models.recipes.id, parseInt(params.recipeId)))
    if (!existingRecipe) return status(404, { error: "Recipe not found" })
    if (existingRecipe.ownerId !== user.uid) return status(403, { error: "Not authorized to update this recipe." })

    await db.delete(models.recipes).where(eq(models.recipes.id, parseInt(params.recipeId)))

    return status(200)
}, {
    params: t.Object({
        recipeId: t.String()
    })
})

export default app