// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';

// https://astro.build/config
export default defineConfig({
	site: 'https://fannyflows.dev',
	integrations: [
		starlight({
			title: 'Fanny',
			description:
				'In-app JSON UI flows for Flutter — QA, demos, AI authoring, and CI without external test drivers.',
			favicon: '/images/fanny-mark.png',
			logo: {
				src: './src/assets/fanny-mark.png',
				alt: 'Fanny',
				replacesTitle: true,
			},
			head: [
				{
					tag: 'meta',
					attrs: {
						property: 'og:image',
						content: 'https://fannyflows.dev/images/fanny-banner.jpg',
					},
				},
				{
					tag: 'meta',
					attrs: {
						name: 'twitter:image',
						content: 'https://fannyflows.dev/images/fanny-banner.jpg',
					},
				},
			],
			social: [
				{
					icon: 'github',
					label: 'GitHub',
					href: 'https://github.com/fannyflows/fanny',
				},
			],
			components: {
				Header: './src/components/Header.astro',
				ThemeProvider: './src/components/ThemeProvider.astro',
			},
			customCss: ['./src/styles/custom.css'],

			sidebar: [
				{
					label: 'Getting Started',
					items: [
						{ label: 'Overview', slug: 'docs' },
						{ label: 'Why Fanny', slug: 'docs/why-fanny' },
						{ label: 'Quickstart', slug: 'docs/quickstart' },
						{ label: 'Field Desk Demo', slug: 'docs/field-desk-demo' },
					],
				},
				{
					label: 'Authoring & Flows',
					items: [
						{ label: 'Recording', slug: 'docs/recording' },
						{ label: 'Flow Folders', slug: 'docs/flow-folders' },
						{ label: 'Reference', slug: 'docs/reference' },
						{ label: 'Finder Inspector', slug: 'docs/finder-inspector' },
						{ label: 'Secrets', slug: 'docs/secrets' },
						{ label: 'Host Hooks', slug: 'docs/host-hooks' },
						{ label: 'Demo Mode', slug: 'docs/demo-mode' },
					],
				},
				{
					label: 'HUD & Debugging',
					items: [
						{ label: 'HUD', slug: 'docs/hud' },
						{ label: 'Time Machine', slug: 'docs/time-machine' },
						{ label: 'Named Screenshots', slug: 'docs/named-screenshots' },
						{ label: 'Accessibility X-Ray', slug: 'docs/accessibility-xray' },
						{ label: 'Selector Repair', slug: 'docs/selector-repair' },
					],
				},
				{
					label: 'CI & Reports',
					items: [
						{ label: 'CI Gate', slug: 'docs/ci-gate' },
						{ label: 'CI Recipes', slug: 'docs/ci-recipes' },
						{ label: 'Reports', slug: 'docs/reports' },
						{ label: 'Service Extensions', slug: 'docs/service-extensions' },
					],
				},
				{
					label: 'AI & MCP',
					items: [
						{ label: 'MCP Server', slug: 'docs/mcp' },
						{ label: 'Claude Code Plugin', slug: 'docs/claude-code-plugin' },
						{ label: 'Write Flows with AI', slug: 'docs/write-flows-with-ai' },
						{ label: 'AI Flow Prompt', slug: 'docs/ai-flow-prompt' },
						{ label: 'AI Flow Examples', slug: 'docs/ai-flow-examples' },
						{ label: 'Skills', slug: 'docs/skills' },
					],
				},
				{
					label: 'Flow Format 1.0',
					items: [
						{ label: 'Spec Overview', slug: 'spec' },
						{ label: 'Specification 1.0', slug: 'spec/specification' },
						{ label: 'Inventory', slug: 'spec/inventory' },
						{ label: 'Spec Changelog', slug: 'spec/changelog' },
					],
				},
			],
		}),
	],
});
