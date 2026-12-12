import { Elysia, t } from "elysia"
import { db } from '../db/db';
import * as models from "../db/models"
import { eq, and, count, countDistinct } from 'drizzle-orm'
import admin from "firebase-admin"
import { adminAuth } from "../lib/firebase";
import { authDerive } from "../lib/authMiddleware";

async function usernameExists(username: string) {
	const [res] = await db.select().from(models.users).where(eq(models.users.username, username))
	return res
}

const app = new Elysia({ prefix: "users" })
.get('/:firebaseId', async ({ params, status }) => {
	const [row] = await db.select({ 
		user: models.users, 
		createdCount: countDistinct(models.recipes.id), 
		forkedCount: countDistinct(models.forkedRecipes.userId)
	})
	.from(models.users)
	.leftJoin(models.recipes, eq(models.recipes.ownerId, models.users.firebaseId))
	.leftJoin(models.forkedRecipes, eq(models.forkedRecipes.userId, models.users.firebaseId))
	.where(eq(models.users.firebaseId, params.firebaseId))
	.groupBy(models.users.id)
	if (!row) return status(404)
	return {
		name: row.user.name,
		username: row.user.username,
		createdCount: row.createdCount,
		forkedCount: row.forkedCount
	}
}, { 
	params: t.Object({
		firebaseId: t.String()
	})
})
.post('/new', async ({ body, status }) => {
	const active = await usernameExists(body.username)
	if (active) return status(409, {error: "Username already exists."})

	let firebaseUser
	try {
		firebaseUser = await adminAuth.createUser({
			email: body.email,
			password: body.password,
			displayName: body.name
		});
	} catch (E: any) {
		return status(400, { error: "Failed to create Firebase user", details: E.message })
	}
	const [newUser] = await db.insert(models.users).values({
		firebaseId: firebaseUser.uid,
		email: body.email,
		username: body.username,
		name: body.name,
    }).returning()
	if (!newUser) {
		await admin.auth().deleteUser(firebaseUser.uid)
		return status(400, { error: "Could not create user." })
	}
	console.log(`New user created: ${body.name} - ${body.email} - ${firebaseUser.uid}`)
	return newUser
},{
	body: t.Object({
		email: t.String(),
		password: t.String(),
		username: t.String(),
		name: t.String()
	})
})
// These endpoints require Firebase auth
.derive(authDerive)
.get('/me/:firebaseId', async ({ params, status }) => {
	const [row] = await db.select({ 
		user: models.users, 
		createdCount: countDistinct(models.recipes.id),
		forkedCount: countDistinct(models.forkedRecipes.recipeId)
	})
	.from(models.users)
	.leftJoin(models.recipes, eq(models.recipes.ownerId, models.users.firebaseId))
	.leftJoin(models.forkedRecipes, eq(models.forkedRecipes.userId, models.users.firebaseId))
	.where(eq(models.users.firebaseId, params.firebaseId))
	.groupBy(models.users.id)
	if (!row) return status(404)
	return {
		...row.user,
		createdCount: row.createdCount,
		forkedCount: row.forkedCount
	}
}, { 
	params: t.Object({
		firebaseId: t.String()
	})
})
.post('/edit/:firebaseId', async ({ params, body, status}) => {
	const [currUser] = await db.select().from(models.users).where(eq(models.users.firebaseId, params.firebaseId))
	if (currUser?.username != body.username) {
		const active = await usernameExists(body.username)
		if (active) return status(409, { error: "Username already exists." })
	}
	
	const [user] = await db.update(models.users).set({ username: body.username, name: body.displayName }).where(eq(models.users.firebaseId, params.firebaseId)).returning()
    return {
		username: user?.username,
		name: user?.name
	}	
}, {
	params: t.Object({
		firebaseId: t.String()
	}),
	body: t.Object({
		username: t.String(),
		displayName: t.String()
	})
})
.delete('/delete/me/:firebaseId', async ({ params, user, status }) => {
	const [currUser] = await db.select().from(models.users).where(eq(models.users.firebaseId, params.firebaseId))
	if (user.uid != params.firebaseId) return status(403, { error: 'Not authorized to delete account' })
	if (!currUser) return status(404, { error: 'User not found' })
   	// await db.delete(models.recipes).where(eq(models.recipes.ownerId, params.firebaseId))
   	// await db.delete(models.cookbooks).where(eq(models.cookbooks.ownerId, params.firebaseId))
   	return { success: true }
}, { 
	params: t.Object({
		firebaseId: t.String()
	})
})

export default app