#!/usr/bin/env node
/**
 * Build the Fanny Web Field desk demo from fanny-web @ the SHA in sources.json
 * into public/demo/web/ (so Astro copies it into dist). Runs fanny-web's
 * scripts/check-demo-build.mjs before copying.
 *
 * Cache key: fanny-web SHA + Node major version under .vendor/cache/.
 *
 * Env:
 *   FANNY_WEB_CHECKOUT — local fanny-web clone (skip fetch)
 *   SKIP_DEMO_CACHE=1  — ignore and rewrite the cache
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { createWriteStream } from 'node:fs';
import { Readable } from 'node:stream';
import {
	cacheDir,
	cacheHit,
	restoreCacheTo,
	storeBuildInCache,
} from './lib/demo-cache.mjs';
import { readSourcesJson, websiteRoot } from './lib/fanny-sources.mjs';

const publicWebDemo = path.join(websiteRoot, 'public/demo/web');

function nodeMajor() {
	return String(process.versions.node.split('.')[0]);
}

async function fetchRepo(sha) {
	const url = `https://codeload.github.com/fannyflows/fanny-web/tar.gz/${sha}`;
	const res = await fetch(url, {
		headers: { 'User-Agent': 'fannyflows-website-build' },
		redirect: 'follow',
	});
	if (!res.ok || !res.body) {
		throw new Error(`GET ${url} → ${res.status} ${res.statusText}`);
	}
	const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'fanny-web-'));
	const archivePath = path.join(tmpRoot, 'fanny-web.tar.gz');
	const extractRoot = path.join(tmpRoot, 'extract');
	fs.mkdirSync(extractRoot);
	await pipeline(Readable.fromWeb(res.body), createWriteStream(archivePath));
	execFileSync('tar', ['-xzf', archivePath, '-C', extractRoot], {
		stdio: ['ignore', 'pipe', 'pipe'],
	});
	const top = fs.readdirSync(extractRoot);
	if (top.length !== 1) {
		throw new Error(`unexpected archive layout: ${top.join(', ')}`);
	}
	return {
		root: path.join(extractRoot, top[0]),
		cleanup: () => fs.rmSync(tmpRoot, { recursive: true, force: true }),
	};
}

function run(cmd, args, cwd) {
	execFileSync(cmd, args, { cwd, stdio: 'inherit' });
}

async function main() {
	const sources = readSourcesJson();
	const sha = sources['fanny-web'].sha.toLowerCase();
	const sdk = `node${nodeMajor()}`;
	const cacheName = `fanny-web-${sha}-${sdk}`;
	const cached = cacheDir(cacheName);
	const skipCache = process.env.SKIP_DEMO_CACHE === '1';

	if (!skipCache && cacheHit(cached)) {
		console.log(`build-web-demo: cache hit ${cacheName}`);
		restoreCacheTo(cached, publicWebDemo);
		console.log(`build-web-demo: restored → public/demo/web/`);
		return;
	}

	const checkout = process.env.FANNY_WEB_CHECKOUT?.trim();
	let root;
	let cleanup = () => {};
	if (checkout) {
		root = checkout;
		if (!fs.existsSync(root)) {
			throw new Error(`FANNY_WEB_CHECKOUT missing: ${root}`);
		}
	} else {
		console.log(`build-web-demo: fetching fanny-web@${sha}`);
		const fetched = await fetchRepo(sha);
		root = fetched.root;
		cleanup = fetched.cleanup;
	}

	try {
		console.log('build-web-demo: npm ci');
		run('npm', ['ci'], root);
		console.log('build-web-demo: npm run build:demo');
		run('npm', ['run', 'build:demo'], root);
		console.log('build-web-demo: node scripts/check-demo-build.mjs');
		run('node', ['scripts/check-demo-build.mjs'], root);

		const distDemo = path.join(root, 'examples/vanilla/dist-demo');
		if (!fs.existsSync(path.join(distDemo, 'index.html'))) {
			throw new Error(`missing ${distDemo}/index.html`);
		}

		storeBuildInCache(distDemo, cached, {
			repo: 'fannyflows/fanny-web',
			sha,
			sdk,
			builtAt: new Date().toISOString(),
		});
		restoreCacheTo(cached, publicWebDemo);
		console.log(`build-web-demo: wrote public/demo/web/ (cached as ${cacheName})`);
	} finally {
		cleanup();
	}
}

main().catch((err) => {
	console.error(`build-web-demo: ${err.message || err}`);
	process.exit(1);
});
