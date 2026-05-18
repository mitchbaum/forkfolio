import { Elysia, t } from "elysia"
import { db } from '../db/db';
import * as models from "../db/models"
import { eq, and, sql, inArray, or } from 'drizzle-orm'
import { authDerive } from "../lib/authMiddleware";

const app = new Elysia({ prefix: "cookbook" })
.derive(authDerive)
.get('/', async ({ user }) => {
    const cookbooks = await db.select({
        id: models.cookbooks.id,
        ownerId: models.cookbooks.ownerId,
        title: models.cookbooks.title,
        createdAt: models.cookbooks.createdAt,
        updatedAt: models.cookbooks.updatedAt,
        recipeCount: sql<number>`count(${models.recipeCookbooks.recipeId})`.mapWith(Number)
    })
    .from(models.cookbooks)
    .leftJoin(
        models.recipeCookbooks,
        eq(models.recipeCookbooks.cookbookId, models.cookbooks.id)
    )
    .where(eq(models.cookbooks.ownerId, user.uid))
    .groupBy(models.cookbooks.id)
    // console.log(cookbooks.map(c => { return {title: c.title, recipeCount: c.recipeCount}}))
    return cookbooks
})
.get('/:cookbookId/recipes', async ({ user, params }) => {
    // First get all recipe ids in this cookbook
    const recipeIds = await db.select({ recipeId: models.recipeCookbooks.recipeId })
        .from(models.recipeCookbooks)
        .where(eq(models.recipeCookbooks.cookbookId, parseInt(params.cookbookId)))

    if (recipeIds.length === 0) return []

    const forkedRows = await db
        .select({ recipeId: models.forkedRecipes.recipeId })
        .from(models.forkedRecipes)
        .where(eq(models.forkedRecipes.userId, user.uid))

    const forkedIds = forkedRows.map(r => r.recipeId)

    const combinedWhere = and(
        inArray(models.recipes.id, recipeIds.map(r => r.recipeId)),
        or(
            eq(models.recipes.ownerId, user.uid),
            forkedIds.length > 0 ? inArray(models.recipes.id, forkedIds) : sql`false`
        )
    )

    // Then get all those recipes with ALL their cookbooks
    const rows = await db.select({ recipe: models.recipes, cookbook: models.cookbooks })
        .from(models.recipes)
        .leftJoin(models.recipeCookbooks, eq(models.recipeCookbooks.recipeId, models.recipes.id))
        .leftJoin(models.cookbooks, eq(models.cookbooks.id, models.recipeCookbooks.cookbookId))
        .where(combinedWhere)

    const recipesMap = new Map<number, any>()
    for (const row of rows) {
        if (!recipesMap.has(row.recipe.id)) {
            recipesMap.set(row.recipe.id, { ...row.recipe, cookbooks: [] })
        }
        if (row.cookbook) {
            recipesMap.get(row.recipe.id).cookbooks.push(row.cookbook)
        }
    }

    return Array.from(recipesMap.values())
}, {
    params: t.Object({
        cookbookId: t.String()
    })
})
.post('/new', async ({ body, status }) => {
    const [newCookbook] = await db.insert(models.cookbooks).values({
        ownerId: body.ownerId,
        title: body.title
    }).returning()

    if (!newCookbook) return status(400, { error: "Could not create cookbook."})
    return {
        ...newCookbook,
        recipeCount: 0
    }
},{
	body: t.Object({
        ownerId: t.String(),
		title: t.String(),
	})
})
.post('/edit/:cookbookId', async ({ params, body, status }) => {
    const updateData: any = {}
    if (body.title !== undefined) updateData.title = body.title
    if (Object.keys(updateData).length === 0) {
        return status(400, { error: "No fields provided to edit." });
    }
    const [existingCookbook] = await db.select().from(models.cookbooks).where(eq(models.cookbooks.id, parseInt(params.cookbookId)))
    if (!existingCookbook) return status(404, { error: "Cookbook not found." })
    if (existingCookbook.ownerId !== body.ownerId) return status(403, { error: "Not authorized to edit this cookbook." })
    const [cookbook] = await db.update(models.cookbooks).set(updateData).where(eq(models.cookbooks.id, parseInt(params.cookbookId))).returning()
    return cookbook // TODO: add recipe count
}, {
    params: t.Object({
        cookbookId: t.String()
    }),
    body: t.Object({
        ownerId: t.String(),
        title: t.Optional(t.String())
    })
})
.delete('/delete/:cookbookId', async ({ params, user, status}) => {
    const [existingCookbook] = await db.select().from(models.cookbooks).where(eq(models.cookbooks.id, parseInt(params.cookbookId)))
    if (!existingCookbook) return status(404, { error: "Cookbook not found" })
    if (existingCookbook.ownerId !== user.uid) return status(403, { error: "Not authorized to delete this cookbook." })

    await db.delete(models.cookbooks).where(eq(models.cookbooks.id, parseInt(params.cookbookId)))

    return status(200)
}, {
    params: t.Object({
        cookbookId: t.String()
    })
})
export default app