import { Elysia, t } from "elysia"
import { db } from '../db/db';
import * as models from "../db/models"
import { eq, and, param } from 'drizzle-orm'
import { authDerive } from "../lib/authMiddleware";


const app = new Elysia({ prefix: "fork" })
.derive(authDerive)
.get('/exists/:recipeId', async ({ user, params, status}) => {
    const [forked] = await db.select().from(models.forkedRecipes).where(
        and(
            eq(models.forkedRecipes.userId, user.uid),
            eq(models.forkedRecipes.recipeId, params.recipeId)
        )
    )
    if (!forked) return status(404, { error: "Forked recipe not found." })
    const cookbooks = await db
    .select({ cookbook: models.cookbooks })
    .from(models.recipeCookbooks)
    .leftJoin(models.cookbooks, eq(models.cookbooks.id, models.recipeCookbooks.cookbookId))
    .where(
        and(
            eq(models.recipeCookbooks.userId, user.uid),
            eq(models.recipeCookbooks.recipeId, params.recipeId)
        )
    )
    return cookbooks.map(r => r.cookbook).filter(Boolean)
}, { 
    params: t.Object({
        recipeId: t.Number(),
    })
}) 
.post('/new/:recipeId', async ({ params, user, status}) => {
    const [newForked] = await db.insert(models.forkedRecipes).values({
        userId: user.uid,
        recipeId: params.recipeId
    }).returning()

    if (!newForked) return status(400, { error: "Could not fork recipe." })
    return !!newForked
}, {
    params: t.Object({
        recipeId: t.Number()
    })
})
.delete('/delete/:recipeId', async ({ params, user, status}) => {
    const [existingFork] = await db.select().from(models.forkedRecipes).where(
        and(
            eq(models.forkedRecipes.recipeId, params.recipeId),
            eq(models.forkedRecipes.userId, user.uid)
        )
    )
    if (!existingFork) return status(404, { error: "Recipe not found in forked list." })
    if (existingFork.userId !== user.uid) return status(403, { error: "Not authorized to unfork this recipe." })

    await db.delete(models.forkedRecipes).where( 
        and(
            eq(models.forkedRecipes.recipeId, params.recipeId),
            eq(models.forkedRecipes.userId, user.uid)
        )
    )
    await db.delete(models.recipeCookbooks).where( 
        and(
            eq(models.recipeCookbooks.recipeId, params.recipeId),
            eq(models.recipeCookbooks.userId, user.uid)
        )
    )
    return status(200)
}, {
    params: t.Object({
        recipeId: t.Number()
    })
})
export default app
