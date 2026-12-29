#!/usr/bin/env node
/**
 * Astro/Starlight sitemaps only list routed pages. Static demos under
 * public/demo/ and the Flutter demo (bundled at deploy as /demo/) are
 * injected after `astro build`. /web/ is an Astro page and is already listed.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dist = path.resolve(__dirname, '../dist');

const extraLocs = [
	'https://fannyflows.dev/demo/',
	'https://fannyflows.dev/demo/web/',
];

function normalizeLoc(loc) {
	return loc.replace(/\/$/, '');
}

function listedLocs(xml) {
	return [...xml.matchAll(/<loc>([^<]+)<\/loc>/gi)].map((m) =>
		normalizeLoc(m[1]),
	);
}

const sitemapFiles = fs
	.readdirSync(dist)
	.filter((name) => /^sitemap-\d+\.xml$/i.test(name))
	.sort();

if (!sitemapFiles.length) {
	console.warn('patch-sitemap: no sitemap-*.xml under dist — skipping');
	process.exit(0);
}

const target = path.join(dist, sitemapFiles[0]);
let text = fs.readFileSync(target, 'utf8');

if (!text.includes('</urlset>')) {
	console.error(`patch-sitemap: unexpected format in ${path.basename(target)}`);
	process.exit(1);
}

const existing = new Set(listedLocs(text));
const added = [];
for (const loc of extraLocs) {
	if (existing.has(normalizeLoc(loc))) {
		console.log(`patch-sitemap: ${loc} already present`);
		continue;
	}
	const entry = `<url><loc>${loc}</loc></url>`;
	text = text.replace('</urlset>', `${entry}</urlset>`);
	existing.add(normalizeLoc(loc));
	added.push(loc);
}

if (added.length) {
	fs.writeFileSync(target, text);
	for (const loc of added) {
		console.log(`patch-sitemap: added ${loc} to ${path.basename(target)}`);
	}
} else {
	console.log('patch-sitemap: no new URLs to add');
}
