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
    await db.update(models.recipes).set({ cookbooks: assignedCookbooks.map(a => a.id) }).where(eq(models.recipes.id, newRecipe.id)).returning()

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
.post('/update/:recipeId', async ({ params, body, status }) => {
    const updateData: any = {}
    if (body.title !== undefined) updateData.title = body.title
    if (body.ingredients !== undefined) updateData.ingredients = body.ingredients
    if (body.steps !== undefined) updateData.steps = body.steps
    if (body.notes !== undefined) updateData.notes = body.notes
    if (Object.keys(updateData).length === 0) {
        return status(400, { error: "No fields provided to update." });
    }
    const [existingRecipe] = await db.select().from(models.recipes).where(eq(models.recipes.id, parseInt(params.recipeId)))
    if (!existingRecipe) return status(404, { error: "Recipe not found" })
    if (existingRecipe.ownerId !== body.ownerId) return status(403, { error: "Not authorized to update this recipe." })
    const [recipe] = await db.update(models.recipes).set(updateData).where(eq(models.recipes.id, parseInt(params.recipeId))).returning()
    return recipe
}, {
    params: t.Object({
        recipeId: t.String()
    }),
    body: t.Object({
        ownerId: t.String(),
        title: t.Optional(t.String()),
        ingredients: t.Optional(t.Array(t.String())),
        steps: t.Optional(t.Array(t.String())),
        notes: t.Optional(t.String())
    })
})
.delete('/delete/:recipeId', async ({ params, body, status}) => {
    const [existingRecipe] = await db.select().from(models.recipes).where(eq(models.recipes.id, parseInt(params.recipeId)))
    if (!existingRecipe) return status(404, { error: "Recipe not found" })
    if (existingRecipe.ownerId !== body.firebaseId) return status(403, { error: "Not authorized to update this recipe." })

    await db.delete(models.recipes).where(eq(models.recipes.id, parseInt(params.recipeId)))

    return status(200)
}, {
    params: t.Object({
        recipeId: t.String()
    }),
    body: t.Object({
        firebaseId: t.String()
    })
})

export default app