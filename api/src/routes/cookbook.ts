import { Elysia, t } from "elysia"
import { db } from '../db/db';
import * as models from "../db/models"
import { eq, and } from 'drizzle-orm'
import { authDerive } from "../lib/authMiddleware";

const app = new Elysia({ prefix: "cookbook" })
.derive(authDerive)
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