import { Elysia } from "elysia";
import { cors } from '@elysiajs/cors'
import usersRoute from './routes/users'
import recipeRoute from './routes/recipe'
import cookbookRoute from './routes/cookbook'

const PORT = 3003
let app = new Elysia()
	.onStart(async () => {
	})
	.onError(({ error, code, path }) => {
		console.log("Elysia error", path, code, error);
	})
	.use(cors({ origin: '*' }))
    .use(usersRoute)
	.use(recipeRoute)
	.use(cookbookRoute)
	.listen({
		port: PORT,
		idleTimeout: 90,
		development: false
	});

console.log(`🦊 Elysia is running at ${app.server?.hostname}:${app.server?.port}`);

export default {
	...app,
	fetch: false //fix for bun thinking we are running a dev server
}
