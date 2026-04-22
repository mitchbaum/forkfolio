import adapter from '@sveltejs/adapter-auto';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	compilerOptions: {
		// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
		runes: ({ filename }) => (filename.split(/[/\\]/).includes('node_modules') ? undefined : true)
	},
	kit: {
		// adapter-auto only supports some environments, see https://svelte.dev/docs/kit/adapter-auto for a list.
		// If your environment is not supported, or you settled on a specific environment, switch out the adapter.
		// See https://svelte.dev/docs/kit/adapters for more information about adapters.
		adapter: adapter()
	},
	compilerOptions: {
		warningFilter: (warning) => {
				const ignore = [
						'a11y_media_has_caption',
						'a11y_no_redundant_roles',
						'a11y_consider_explicit_label',
						'a11y_no_noninteractive_tabindex',
						'a11y_click_events_have_key_events',
						'a11y_no_static_element_interactions',
						'a11y_no_noninteractive_element_interactions',
				]
				return !ignore.includes(warning.code)
			},
	}
};

export default config;
