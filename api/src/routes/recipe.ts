import { Elysia, t } from "elysia"
import { db } from '../db/db';
import * as models from "../db/models"
import { eq, and, inArray, sql, desc, asc, getTableColumns, ilike, or, gt } from 'drizzle-orm'
import * as aiRecipeGen from "../lib/aiRecipeGen"
import * as recipeGen from "../lib/recipeGen"
import { authDerive } from "../lib/authMiddleware";
import type { Cookbook, Recipe } from "../types";

async function assignCookbooks(userId: string, recipe: Recipe, ids: number[]): Promise<{ success: boolean, error?: number[], assignedCookbooks?: Cookbook[], unassignedCookbooks?: {id: number, recipeCount: number}[] }> {
    let res: { success: boolean, error?: number[], assignedCookbooks?: Cookbook[] } = { success: true }
    
    const currentAssigned = await db.select({ cookbookId: models.recipeCookbooks.cookbookId }).from(models.recipeCookbooks).where(and(eq(models.recipeCookbooks.recipeId, recipe.id), eq(models.recipeCookbooks.userId, userId)))
    const currentIds = new Set(currentAssigned.map(c => c.cookbookId))
	const incomingIds = new Set(ids)
    const toInsert = ids.filter(id => !currentIds.has(id))
	const toDelete = [...currentIds].filter(id => !incomingIds.has(id))

    // validate cookbooks exist (optional but good)
	const validCookbooks = await db.select({ id: models.cookbooks.id }).from(models.cookbooks).where(inArray(models.cookbooks.id, toInsert))
	const validIds = new Set(validCookbooks.map(c => c.id))
	const invalidIds = toInsert.filter(id => !validIds.has(id))

    if (validIds.size > 0) {
        await db.insert(models.recipeCookbooks).values([...validIds].map(cbId => ({ userId: userId, recipeId: recipe.id, cookbookId: cbId }))) // batch insert, only hits db once instead of every time for each cookbook
        await db.update(models.cookbooks).set({ updatedAt: new Date() }).where(inArray(models.cookbooks.id, [...validIds]))
    }

    let unassignedCookbooks
    if (toDelete.length > 0) {
		await db.delete(models.recipeCookbooks).where(
            and(
                eq(models.recipeCookbooks.recipeId, recipe.id),
                eq(models.recipeCookbooks.userId, userId),
                inArray(models.recipeCookbooks.cookbookId, toDelete)
            )
        )

        unassignedCookbooks = await db
        .select({
            id: models.cookbooks.id,
            ownerId: models.cookbooks.ownerId,
            title: models.cookbooks.title,
            createdAt: models.cookbooks.createdAt,
            updatedAt: models.cookbooks.updatedAt,
            recipeCount: sql<number>`COUNT(rc."recipeId")`.mapWith(Number)
        })
        .from(models.cookbooks)
        .leftJoin(
            sql`${models.recipeCookbooks} AS rc`,
            sql`
            rc."cookbookId" = ${models.cookbooks.id}
            AND rc."userId" = ${userId}
            `
        )
        .groupBy(models.cookbooks.id);
        await db.update(models.cookbooks).set({ updatedAt: new Date() }).where(inArray(models.cookbooks.id, toDelete))
	}

	const assignedCookbooks = await db
    .select({
        id: models.cookbooks.id,
        ownerId: models.cookbooks.ownerId,
        title: models.cookbooks.title,
        createdAt: models.cookbooks.createdAt,
        updatedAt: models.cookbooks.updatedAt,
        recipeCount: sql<number>`COUNT(rc_all."recipeId")`.mapWith(Number)
    })
    .from(models.cookbooks)
    .innerJoin(
        models.recipeCookbooks,
        eq(models.recipeCookbooks.cookbookId, models.cookbooks.id)
    )
    .leftJoin(
        sql`recipe_cookbooks rc_all`,
        sql`
        rc_all."cookbookId" = ${models.cookbooks.id}
        AND rc_all."userId" = ${userId}
        `
    )
    .where(eq(models.recipeCookbooks.recipeId, recipe.id))
    .groupBy(models.cookbooks.id);

    return {
		success: invalidIds.length === 0,
		error: invalidIds.length ? invalidIds : undefined,
		assignedCookbooks,
        unassignedCookbooks
	}
}

const { ...recipeColumns } = getTableColumns(models.recipes)
const recipeWithOwnerSelect = {
    ...recipeColumns,
    ownerName: models.users.name,
    ownerUsername: models.users.username,
}

const app = new Elysia({ prefix: "recipe" })
.get('/:recipeId', async ({ params, query, status }) => {
    const firebaseId = query.firebaseId
    const [recipe] = await db.select(recipeWithOwnerSelect)
        .from(models.recipes)
        .leftJoin(models.users, eq(models.recipes.ownerId, models.users.firebaseId))
        .where(eq(models.recipes.id, params.recipeId))

    if (!recipe) return status(404, { error: "Forked recipe not found." })
    if (recipe.isPrivate) return status(403, { error: "Forked recipe is private." })
    if (firebaseId && firebaseId == recipe.ownerId) {
        // get the cookbooks assigned too
        const cookbookRows = await db
            .select({ cookbook: models.cookbooks })
            .from(models.recipeCookbooks)
            .leftJoin(models.cookbooks, eq(models.cookbooks.id, models.recipeCookbooks.cookbookId))
            .where(eq(models.recipeCookbooks.recipeId, params.recipeId))

        const cookbooks = cookbookRows
            .map(row => row.cookbook)
            .filter(Boolean)
        return { ...recipe, cookbooks }
    }
    return { ...recipe, cookbooks: [] }
}, { 
    params: t.Object({
        recipeId: t.Number(),
    }),
    query: t.Object({
        firebaseId: t.Optional(t.String())
    })
})
.derive(authDerive)
.post('/gen', async ({ body, status }) => {
    let recipe
    try {
        recipe = await recipeGen.contentsJson(body.url)
        if (!recipe.ingredients.length && !recipe.steps.length) {
            console.log(`asking AI for recipe for url: ${body.url}`)
            const aiRecipe = await aiRecipeGen.default(body.url)
            const parsedImageValid = await recipeGen.isValidImageUrl(recipe.imageUrl)
            recipe = {
                ...aiRecipe,
                imageUrl: parsedImageValid ? recipe.imageUrl : await recipeGen.isValidImageUrl(aiRecipe?.imageUrl) ? aiRecipe?.imageUrl : null
            }
        }
    } catch (error: any) {
        recipe = null
        console.log(error)
        return status(500, { error: "Server error. Could not generate recipe." })
    }
    return recipe
},{
    body: t.Object({
        url: t.String(),
    })
})
.get('/', async ({ user, query }) => {
    const page = parseInt(query.page ?? '1')
    const limit = parseInt(query.limit ?? '8')
    const offset = (page - 1) * limit

    const sortDate = sql`COALESCE(${models.forkedRecipes.createdAt}, ${models.recipes.createdAt})`
    const sortMap: Record<string, { column: any, direction: 'asc' | 'desc' }> = {
        'Alphabetical':  { column: models.recipes.title,     direction: 'asc' },
        'Last Modified': { column: models.recipes.updatedAt, direction: 'desc' },
        'Oldest First':  { column: sortDate, direction: 'asc' },
        'Newest First':  { column: sortDate, direction: 'desc' },
    }

    const { column, direction } = sortMap[query.sort ?? ''] ?? { column: models.recipes.updatedAt, direction: 'desc' }
    const dir = direction === 'asc' ? asc : desc

    // id is a unique tiebreaker so pages never skip or repeat rows
    const orderBy = [dir(column), dir(models.recipes.id)]

    // get forked recipe IDs for this user
    const forkedRows = await db
        .select({ recipeId: models.forkedRecipes.recipeId })
        .from(models.forkedRecipes)
        .where(eq(models.forkedRecipes.userId, user.uid))

    const forkedIds = forkedRows.map(r => r.recipeId)

    // total count includes owned + forked
    const ownedWhere = eq(models.recipes.ownerId, user.uid)
    const combinedWhere = forkedIds.length > 0 ? or(ownedWhere, inArray(models.recipes.id, forkedIds)) : ownedWhere
    
    const [{ total } = { total: 0 }] = await db
        .select({ total: sql<number>`COUNT(*)`.mapWith(Number) })
        .from(models.recipes)
        .where(combinedWhere)

    // 1) Page of IDs, sorted. This is the only place the sort is applied.
    const paginatedIds = await db
        .select({ id: models.recipes.id })
        .from(models.recipes)
        .leftJoin(models.forkedRecipes, and(
            eq(models.forkedRecipes.recipeId, models.recipes.id),
            eq(models.forkedRecipes.userId, user.uid)
        ))
        .where(combinedWhere)
        .orderBy(...orderBy)
        .limit(limit)
        .offset(offset)

    if (paginatedIds.length === 0) {
        return {
        data: [],
        pagination: { page, limit, total, hasMore: false }
    }
    }

    const orderedIds = paginatedIds.map(r => r.id)

    // 2) Full data for those IDs (no orderBy, we reorder in JS below)
    const rows = await db
        .select({ recipe: recipeWithOwnerSelect, cookbooks: models.cookbooks })
        .from(models.recipes)
        .leftJoin(models.users, eq(models.recipes.ownerId, models.users.firebaseId))
        .leftJoin(models.recipeCookbooks, eq(models.recipeCookbooks.recipeId, models.recipes.id))
        // Only attach cookbooks that belong to the current user
        .leftJoin(models.cookbooks, and(
            eq(models.cookbooks.id, models.recipeCookbooks.cookbookId),
            eq(models.cookbooks.ownerId, user.uid)
        ))
        .where(inArray(models.recipes.id, orderedIds))

    const recipesMap = new Map<number, any>()
    for (const row of rows) {
        if (!recipesMap.has(row.recipe.id)) {
            recipesMap.set(row.recipe.id, { ...row.recipe, cookbooks: [] })
        }
        if (row.cookbooks) {
            recipesMap.get(row.recipe.id).cookbooks.push(row.cookbooks)
        }
    }
    // Rebuild in the exact order from step 1
    const data = orderedIds.map(id => recipesMap.get(id)).filter(Boolean)
    // console.log("Recipes pagination hit:",  data)
    return {
        data,
        pagination: {
            page,
            limit,
            total,
            hasMore: offset + limit < total
        }
    }
})
.get('/search', async ({ query, user }) => {
    const forkedRows = await db
        .select({ recipeId: models.forkedRecipes.recipeId })
        .from(models.forkedRecipes)
        .where(eq(models.forkedRecipes.userId, user.uid))

    const forkedIds = forkedRows.map(r => r.recipeId)

    const combinedWhere = and(
        or(
            eq(models.recipes.ownerId, user.uid),
            forkedIds.length > 0 ? inArray(models.recipes.id, forkedIds) : sql`false`
        ),
        ilike(models.recipes.title, `%${query.q}%`)
    )

    const results = await db
        .select(recipeWithOwnerSelect)
        .from(models.recipes)
        .leftJoin(models.users, eq(models.recipes.ownerId, models.users.firebaseId))
        .where(combinedWhere)
        .limit(20)
    
    if (results.length === 0) return []

    const rows = await db
        .select({ recipeId: models.recipeCookbooks.recipeId, cookbook: models.cookbooks })
        .from(models.recipeCookbooks)
        .leftJoin(models.cookbooks, eq(models.cookbooks.id, models.recipeCookbooks.cookbookId))
        .where(inArray(models.recipeCookbooks.recipeId, results.map(r => r.id)))

    const cookbookMap = new Map<number, any[]>()
    for (const row of rows) {
        if (!cookbookMap.has(row.recipeId)) cookbookMap.set(row.recipeId, [])
        if (row.cookbook) cookbookMap.get(row.recipeId)!.push(row.cookbook)
    }
    return results.map(recipe => ({
        ...recipe,
        cookbooks: cookbookMap.get(recipe.id) ?? []
    }))
}, {
    query: t.Object({
        q: t.String()
    })
})
.post('/new', async ({ body, user, status }) => {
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

    const assignedRes = await assignCookbooks(user.uid, newRecipe as Recipe, body.cookbooks ?? [])
    if (!assignedRes.success) return status(500, { error: `Recipe created. Could not assign cookbooks (${assignedRes.error}).` })

    const res = { ...newRecipe, cookbooks: assignedRes.assignedCookbooks }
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
.post('/updates', async ({ body, status }) => {
    if (body.ids.length === 0) return []
    const since = new Date(body.since)
    if (isNaN(since.getTime())) return status(400, { error: "Invalid since date" })

    const rows = await db.select(recipeWithOwnerSelect)
        .from(models.recipes)
        .leftJoin(models.users, eq(models.recipes.ownerId, models.users.firebaseId))
        .where(and(
            inArray(models.recipes.id, body.ids),
            gt(models.recipes.updatedAt, since),
            eq(models.recipes.isPrivate, false) // same rule as the GET route
        ))

    return rows.map(r => ({ ...r, cookbooks: [] }))
}, {
    body: t.Object({
        ids: t.Array(t.Number()),
        since: t.String({ format: 'date-time' })
    })
})
.post('/edit/:recipeId/cookbooks', async ({ params, body, user, status}) => {
    const [existingRecipe] = await db.select().from(models.recipes).where(eq(models.recipes.id, parseInt(params.recipeId)))
    if (!existingRecipe) return status(404, { error: "Recipe not found" })

    // assign new cookbooks 
    const assignedRes = await assignCookbooks(user.uid, existingRecipe as Recipe, body.cookbooks ?? [])
    if (!assignedRes.success) return status(500, { error: `Could not assign cookbooks (${assignedRes.error}).` })
    return { ...existingRecipe, cookbooks: assignedRes.assignedCookbooks, unassignedCookbooks: assignedRes.unassignedCookbooks }
}, {
    params: t.Object({
        recipeId: t.String()
    }),
    body: t.Object({
        cookbooks: t.Optional(t.Array(t.Number())),
    })
})
.post('/edit/:recipeId/imageUrl', async ({ params, body, user, status}) => {
    const [existingRecipe] = await db.select().from(models.recipes).where(eq(models.recipes.id, parseInt(params.recipeId)))
    if (!existingRecipe) return status(404, { error: "Recipe not found" })
    if (existingRecipe.ownerId !== user.uid) return status(403, { error: "Not authorized to update this recipe." })

    await db.update(models.recipes).set({ imageUrl: body.imageUrl }).where(eq(models.recipes.id, parseInt(params.recipeId)))
    return status(200)
}, {
    params: t.Object({
        recipeId: t.String()
    }),
    body: t.Object({
        imageUrl: t.Nullable(t.String()),
    })
})
.post('/edit/:recipeId', async ({ params, body, user, status }) => {
    const updateData: any = {}
    updateData.isPrivate = body.isPrivate
    if (body.title !== undefined) updateData.title = body.title
    if (body.ingredients !== undefined) updateData.ingredients = body.ingredients
    if (body.steps !== undefined) updateData.steps = body.steps
    updateData.notes = body.notes == undefined ? null : body.notes
    if (Object.keys(updateData).length === 0) {
        return status(400, { error: "No fields provided to update." });
    }
    const [existingRecipe] = await db.select().from(models.recipes).where(eq(models.recipes.id, parseInt(params.recipeId)))
    if (!existingRecipe) return status(404, { error: "Recipe not found" })
    if (existingRecipe.ownerId !== user.uid) return status(403, { error: "Not authorized to update this recipe." })

    const [recipe] = await db.update(models.recipes).set({...updateData, updatedAt: new Date()}).where(eq(models.recipes.id, parseInt(params.recipeId))).returning()

    // assign new cookbooks 
    const assignedRes = await assignCookbooks(user.uid, recipe as Recipe, body.cookbooks ?? [])
    if (!assignedRes.success) return status(500, { error: `Recipe updated. Could not assign cookbooks (${assignedRes.error}).` })

    return { ...recipe, cookbooks: assignedRes.assignedCookbooks, unassignedCookbooks: assignedRes.unassignedCookbooks }
}, {
    params: t.Object({
        recipeId: t.String()
    }),
    body: t.Object({
        title: t.Optional(t.String()),
        ingredients: t.Optional(t.Array(t.String())),
        steps: t.Optional(t.Array(t.String())),
        notes: t.Optional(t.String()),
        isPrivate: t.Boolean(),
        cookbooks: t.Optional(t.Array(t.Number())),
    })
})
.delete('/delete/:recipeId', async ({ params, user, status}) => {
    const [existingRecipe] = await db.select().from(models.recipes).where(eq(models.recipes.id, parseInt(params.recipeId)))
    if (!existingRecipe) return status(404, { error: "Recipe not found" })
    if (existingRecipe.ownerId !== user.uid) return status(403, { error: "Not authorized to delete this recipe." })

    await db.delete(models.recipes).where(eq(models.recipes.id, parseInt(params.recipeId)))

    return status(200)
}, {
    params: t.Object({
        recipeId: t.String()
    })
})
export default app