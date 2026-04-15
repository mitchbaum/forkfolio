import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [sveltekit()],
	server: {
		allowedHosts: ["21c0-2601-282-a00-f990-819c-24f1-7da5-6f41.ngrok-free.app"]
	}
});
