import { Elysia, t } from "elysia"
import { db } from '../db/db';
import * as models from "../db/models"
import { eq, and } from 'drizzle-orm'
import admin from "firebase-admin"
import { adminAuth } from "../lib/firebase";

async function usernameExists(username: string) {
	const [res] = await db.select().from(models.users).where(eq(models.users.username, username))
	return res
}

const app = new Elysia({ prefix: "users" })
.get('/:firebaseId', async ({ params, status }) => {
	const [row] = await db.select().from(models.users).where(eq(models.users.firebaseId, params.firebaseId))
	if (!row) return status(404)
	return row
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

export default app