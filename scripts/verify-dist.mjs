#!/usr/bin/env node
/**
 * Post-build checks for the Starlight output under website/dist.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dist = path.resolve(__dirname, '../dist');

const requiredFiles = [
	'index.html',
	'docs/quickstart/index.html',
	'docs/why-fanny/index.html',
	'docs/hud/index.html',
	'docs/mcp/index.html',
	'docs/ci-gate/index.html',
	'docs/recording/index.html',
	'docs/reports/index.html',
	'spec/index.html',
	'spec/specification/index.html',
	'spec/inventory/index.html',
	'spec/changelog/index.html',
	'schema/1.0.json',
	// Fanny Web static demo (from website/public/demo/web/)
	'demo/web/index.html',
	'robots.txt',
	'llms.txt',
	'llms-full.txt',
	'images/fanny-og.png',
	'sitemap-index.xml',
];

const errors = [];

if (!fs.existsSync(dist)) {
	console.error(`verify-dist: missing ${dist} — run npm run build first`);
	process.exit(1);
}

for (const rel of requiredFiles) {
	const full = path.join(dist, rel);
	if (!fs.existsSync(full)) {
		errors.push(`missing ${rel}`);
	}
}

/** Collect every HTML file under dist. */
function walkHtml(dir, out = []) {
	for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
		const full = path.join(dir, entry.name);
		if (entry.isDirectory()) walkHtml(full, out);
		else if (entry.name.endsWith('.html')) out.push(full);
	}
	return out;
}

// /demo/ (Flutter) is only bundled in deploy; /demo/web/ ships with Astro.
const hrefRe =
	/(?:href|src)=["'](\/docs\/[^"'#?]+|\/spec\/[^"'#?]+|\/demo\/web\/[^"'#?]*)["']/gi;
const broken = new Set();

for (const htmlFile of walkHtml(dist)) {
	const text = fs.readFileSync(htmlFile, 'utf8');
	let match;
	while ((match = hrefRe.exec(text)) !== null) {
		let target = match[1];
		// Normalize to a file under dist
		if (target.endsWith('/')) target = `${target}index.html`;
		else if (!path.extname(target)) target = `${target}/index.html`;
		const full = path.join(dist, target.replace(/^\//, ''));
		if (!fs.existsSync(full)) {
			broken.add(`${path.relative(dist, htmlFile)} → ${match[1]}`);
		}
	}
}

if (broken.size) {
	for (const b of [...broken].sort()) errors.push(`broken link: ${b}`);
}

// Landing page SEO + Fanny Web demo checks
const landingPath = path.join(dist, 'index.html');
if (fs.existsSync(landingPath)) {
	const landing = fs.readFileSync(landingPath, 'utf8');
	const h1Count = (landing.match(/<h1[\s>]/gi) || []).length;
	if (h1Count !== 1) {
		errors.push(`landing must have exactly one H1 (found ${h1Count})`);
	}
	if (!landing.includes('rel="canonical"') || !landing.includes('https://fannyflows.dev/')) {
		errors.push('landing missing absolute canonical https://fannyflows.dev/');
	}
	if (!landing.includes('rel="sitemap"') || !landing.includes('/sitemap-index.xml')) {
		errors.push('landing missing sitemap link');
	}
	if (!landing.includes('og:image') || !landing.includes('/images/fanny-og.png')) {
		errors.push('landing missing og:image for fanny-og.png');
	}
	if (!landing.includes('twitter:card')) {
		errors.push('landing missing twitter:card');
	}
	if (
		!landing.includes('id="fanny-web"') ||
		!landing.includes('non-Flutter') ||
		!landing.includes('/demo/web/')
	) {
		errors.push(
			'landing missing clearly labelled Fanny Web section linking to /demo/web/',
		);
	}

	const ldBlocks = [
		...landing.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/gi),
	];
	if (!ldBlocks.length) {
		errors.push('landing missing JSON-LD');
	} else {
		for (const [, raw] of ldBlocks) {
			try {
				const data = JSON.parse(raw);
				const graph = data['@graph'] || [data];
				const types = new Set(
					graph.flatMap((node) => {
						const t = node['@type'];
						return Array.isArray(t) ? t : [t];
					}),
				);
				if (!types.has('FAQPage')) errors.push('JSON-LD missing FAQPage');
				if (!types.has('SoftwareApplication')) {
					errors.push('JSON-LD missing SoftwareApplication');
				}
				if (!types.has('Organization')) errors.push('JSON-LD missing Organization');
			} catch (err) {
				errors.push(`landing JSON-LD is not parseable: ${err.message}`);
			}
		}
	}
}

// Fanny Web demo page SEO (static build under public/demo/web/)
const demoWebPath = path.join(dist, 'demo/web/index.html');
if (fs.existsSync(demoWebPath)) {
	const demoWeb = fs.readFileSync(demoWebPath, 'utf8');
	if (!/<html\b[^>]*\blang=["']en["']/i.test(demoWeb)) {
		errors.push('demo/web missing html lang="en"');
	}
	if (
		!demoWeb.includes('<title>Fanny Web demo') ||
		!demoWeb.includes('run UI flows in the browser</title>')
	) {
		errors.push('demo/web missing Fanny Web demo title');
	}
	if (
		!demoWeb.includes('name="description"') ||
		!demoWeb.includes('Run declarative, deterministic JSON UI flows')
	) {
		errors.push('demo/web missing meta description');
	}
	if (
		!demoWeb.includes('rel="canonical"') ||
		!demoWeb.includes('https://fannyflows.dev/demo/web/')
	) {
		errors.push('demo/web missing canonical https://fannyflows.dev/demo/web/');
	}
	if (
		!demoWeb.includes('og:title') ||
		!demoWeb.includes('og:description') ||
		!demoWeb.includes('og:url') ||
		!demoWeb.includes('og:image')
	) {
		errors.push('demo/web missing Open Graph tags');
	}
	if (
		!demoWeb.includes('twitter:card') ||
		!demoWeb.includes('twitter:title') ||
		!demoWeb.includes('twitter:description')
	) {
		errors.push('demo/web missing Twitter card tags');
	}
	if (
		!demoWeb.includes('data-testid="demo-intro"') ||
		!demoWeb.includes('<h1>Fanny Web demo</h1>')
	) {
		errors.push('demo/web missing intro text in HTML');
	}
}

// Prefer /demo/web/ in the generated sitemap when one exists.
const sitemapFiles = fs
	.readdirSync(dist)
	.filter((name) => /^sitemap.*\.xml$/i.test(name))
	.map((name) => path.join(dist, name));
if (sitemapFiles.length) {
	const sitemapText = sitemapFiles
		.map((file) => fs.readFileSync(file, 'utf8'))
		.join('\n');
	if (
		!sitemapText.includes('https://fannyflows.dev/demo/web') &&
		!sitemapText.includes('/demo/web')
	) {
		errors.push('sitemap missing /demo/web/');
	}
}

// robots.txt: allow AI crawlers, keep sitemap
const robotsPath = path.join(dist, 'robots.txt');
if (fs.existsSync(robotsPath)) {
	const robots = fs.readFileSync(robotsPath, 'utf8');
	if (!robots.includes('Sitemap: https://fannyflows.dev/sitemap-index.xml')) {
		errors.push('robots.txt missing Sitemap line');
	}
	if (!/Allow:\s*\//.test(robots)) {
		errors.push('robots.txt missing Allow: /');
	}
	for (const bot of ['GPTBot', 'ClaudeBot', 'OAI-SearchBot', 'PerplexityBot']) {
		if (!robots.includes(bot)) {
			errors.push(`robots.txt missing User-agent: ${bot}`);
		}
	}
}

// llms.txt internal site links should resolve when they point under this host
function checkLlmsLinks(fileName) {
	const full = path.join(dist, fileName);
	if (!fs.existsSync(full)) return;
	const text = fs.readFileSync(full, 'utf8');
	const linkRe = /https:\/\/fannyflows\.dev(\/[^\s)\]]*)/g;
	let match;
	while ((match = linkRe.exec(text)) !== null) {
		let target = match[1];
		if (target === '/' || target === '') continue;
		if (target.endsWith('.txt') || target.endsWith('.json') || target.endsWith('.xml')) {
			const asset = path.join(dist, target.replace(/^\//, ''));
			if (!fs.existsSync(asset)) {
				errors.push(`${fileName} broken asset link: ${match[0]}`);
			}
			continue;
		}
		if (target.endsWith('/')) target = `${target}index.html`;
		else if (!path.extname(target)) target = `${target}/index.html`;
		const page = path.join(dist, target.replace(/^\//, ''));
		// Flutter /demo/ is only bundled in deploy; Fanny Web /demo/web/ ships here.
		if (match[1] === '/demo/' || match[1] === '/demo') continue;
		if (!fs.existsSync(page)) {
			errors.push(`${fileName} broken page link: ${match[0]}`);
		}
	}
}

checkLlmsLinks('llms.txt');

if (errors.length) {
	console.error('verify-dist: FAILED');
	for (const e of errors) console.error(`  - ${e}`);
	process.exit(1);
}

console.log('verify-dist: OK');
console.log(`  checked ${requiredFiles.length} required outputs`);
console.log(
	`  scanned ${walkHtml(dist).length} HTML files for /docs/, /spec/, and /demo/web/ links`,
);
console.log('  landing SEO: H1, canonical, JSON-LD, robots, llms, OG image, Fanny Web demo');
console.log('  demo/web SEO: title, description, canonical, OG/Twitter, lang, intro HTML');
