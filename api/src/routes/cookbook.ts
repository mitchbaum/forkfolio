import { Elysia, t } from "elysia"
import { db } from '../db/db';
import * as models from "../db/models"
import { eq, and, sql } from 'drizzle-orm'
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
        recipeCount: sql<number>`count(${models.recipes.id})`.mapWith(Number)
    })
    .from(models.cookbooks)
    .leftJoin(
        models.recipes,
        sql`${models.recipes.cookbooks} @> to_jsonb(${models.cookbooks.id}::integer)`
    )
    .where(eq(models.cookbooks.ownerId, user.firebaseId))
    .groupBy(models.cookbooks.id)
    console.log(cookbooks)
    return cookbooks
})
.post('/new', async ({ body, status }) => {
    const [newCookbook] = await db.insert(models.cookbooks).values({
        ownerId: body.ownerId,
        title: body.title
    }).returning()

    if (!newCookbook) return status(400, { error: "Could not create cookbook."})
    return newCookbook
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
    return cookbook
}, {
    params: t.Object({
        cookbookId: t.String()
    }),
    body: t.Object({
        ownerId: t.String(),
        title: t.Optional(t.String())
    })
})
export default app