import { Elysia, t } from "elysia"
import { db } from '../db/db';
import * as models from "../db/models"
import { eq, and } from 'drizzle-orm'
import * as urlParser from "../lib/urlParser"


const app = new Elysia({ prefix: "recipe" })
.post('/new', async ({ body, status }) => {
    let recipe
    if (body.url) {
        try {
            recipe = await urlParser.default(body.url)
        } catch (error) {
            recipe = null
            return status(500)
        }
    }
	return status(200)
},{
	body: t.Object({
		url: t.Optional(t.String()),
	})
})

export default app