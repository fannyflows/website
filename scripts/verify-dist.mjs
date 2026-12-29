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
	'spec/index.html',
	'spec/specification/index.html',
	'spec/inventory/index.html',
	'spec/changelog/index.html',
	'schema/1.0.json',
	// Fanny Web static demo (from website/public/demo/web/)
	'demo/web/index.html',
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

// Landing should clearly point at the Fanny Web demo when the section exists.
const landingPath = path.join(dist, 'index.html');
if (fs.existsSync(landingPath)) {
	const landing = fs.readFileSync(landingPath, 'utf8');
	if (!landing.includes('id="fanny-web"') || !landing.includes('/demo/web/')) {
		errors.push('landing missing Fanny Web section linking to /demo/web/');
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
