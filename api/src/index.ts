import { Elysia } from "elysia";

const PORT = 3003
let app = new Elysia()
	.onStart(async () => {
	})
	.onError(({ error, code, path }) => {
		console.log("Elysia error", path, code, error);
	})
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
