#!/usr/bin/env node
/**
 * Astro/Starlight sitemaps only list routed pages. The Fanny Web demo is a
 * static tree under public/demo/web/, so inject its URL after `astro build`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dist = path.resolve(__dirname, '../dist');
const demoLoc = 'https://fannyflows.dev/demo/web/';
const entry = `<url><loc>${demoLoc}</loc></url>`;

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
if (text.includes(demoLoc) || text.includes('/demo/web')) {
	console.log('patch-sitemap: /demo/web/ already present');
	process.exit(0);
}

if (!text.includes('</urlset>')) {
	console.error(`patch-sitemap: unexpected format in ${path.basename(target)}`);
	process.exit(1);
}

text = text.replace('</urlset>', `${entry}</urlset>`);
fs.writeFileSync(target, text);
console.log(`patch-sitemap: added ${demoLoc} to ${path.basename(target)}`);
