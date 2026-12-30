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
import {
	cacheDir,
	cacheHit,
	restoreCacheTo,
	storeBuildInCache,
} from './lib/demo-cache.mjs';
import { readSourcesJson, websiteRoot } from './lib/fanny-sources.mjs';
import { fetchRepoAtSha } from './lib/github-http.mjs';

const publicWebDemo = path.join(websiteRoot, 'public/demo/web');

function nodeMajor() {
	return String(process.versions.node.split('.')[0]);
}

async function fetchRepo(sha) {
	const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'fanny-web-'));
	await fetchRepoAtSha('fannyflows/fanny-web', sha, tmpRoot);
	return {
		root: tmpRoot,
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
