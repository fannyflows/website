#!/usr/bin/env node
/**
 * Build the Flutter Web demo from fanny @ the SHA pinned in sources.json
 * and merge it into dist/demo/ without overwriting dist/demo/web/.
 *
 * Cache key: fanny SHA + Flutter framework revision under .vendor/cache/.
 *
 * Env:
 *   FANNY_CHECKOUT — use this local fanny clone instead of fetching
 *   FANNY_EXAMPLE  — path to example/ (overrides checkout/example)
 *   SKIP_DEMO_CACHE=1 — ignore and rewrite the cache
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

const distDemo = path.join(websiteRoot, 'dist/demo');

function which(cmd) {
	try {
		return execFileSync('which', [cmd], { encoding: 'utf8' }).trim();
	} catch {
		return null;
	}
}

function flutterRevision() {
	const out = execFileSync('flutter', ['--version', '--machine'], {
		encoding: 'utf8',
	});
	const data = JSON.parse(out);
	const rev = data.frameworkRevision || data.flutterVersion;
	if (!rev) throw new Error('could not read Flutter framework revision');
	return String(rev).slice(0, 12);
}

async function fetchExample(sha) {
	const url = `https://codeload.github.com/fannyflows/fanny/tar.gz/${sha}`;
	const res = await fetch(url, {
		headers: { 'User-Agent': 'fannyflows-website-build' },
		redirect: 'follow',
	});
	if (!res.ok || !res.body) {
		throw new Error(`GET ${url} → ${res.status} ${res.statusText}`);
	}
	const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'fanny-example-'));
	const archivePath = path.join(tmpRoot, 'fanny.tar.gz');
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
	const example = path.join(extractRoot, top[0], 'example');
	if (!fs.existsSync(example)) {
		throw new Error(`example/ missing in fanny@${sha}`);
	}
	return {
		example,
		cleanup: () => fs.rmSync(tmpRoot, { recursive: true, force: true }),
	};
}

function mergeFlutterBuild(webOut) {
	if (!fs.existsSync(path.join(webOut, 'index.html'))) {
		throw new Error(`Flutter web build missing index.html under ${webOut}`);
	}
	fs.mkdirSync(distDemo, { recursive: true });

	const preservedWeb = path.join(os.tmpdir(), `fanny-demo-web-${process.pid}`);
	fs.rmSync(preservedWeb, { recursive: true, force: true });
	const existingWeb = path.join(distDemo, 'web');
	if (fs.existsSync(existingWeb)) {
		fs.renameSync(existingWeb, preservedWeb);
	}

	for (const name of fs.readdirSync(webOut)) {
		const src = path.join(webOut, name);
		const dest = path.join(distDemo, name);
		fs.rmSync(dest, { recursive: true, force: true });
		fs.cpSync(src, dest, { recursive: true });
	}

	if (fs.existsSync(preservedWeb)) {
		fs.rmSync(existingWeb, { recursive: true, force: true });
		fs.renameSync(preservedWeb, existingWeb);
	}

	if (!fs.existsSync(path.join(distDemo, 'index.html'))) {
		throw new Error('merge failed: dist/demo/index.html missing');
	}
	if (!fs.existsSync(path.join(distDemo, 'web/index.html'))) {
		throw new Error(
			'merge failed: dist/demo/web/index.html missing (build web demo before Astro)',
		);
	}
}

async function main() {
	if (!fs.existsSync(path.join(websiteRoot, 'dist'))) {
		throw new Error('dist/ missing — run npm run build first');
	}
	if (!which('flutter')) {
		throw new Error('flutter not found on PATH');
	}

	const sources = readSourcesJson();
	const sha = sources.fanny.sha.toLowerCase();
	const sdk = `flutter-${flutterRevision()}`;
	const cacheName = `fanny-flutter-${sha}-${sdk}`;
	const cached = cacheDir(cacheName);
	const skipCache = process.env.SKIP_DEMO_CACHE === '1';

	if (!skipCache && cacheHit(cached)) {
		console.log(`build-flutter-demo: cache hit ${cacheName}`);
		const tmpOut = path.join(os.tmpdir(), `fanny-flutter-restore-${process.pid}`);
		restoreCacheTo(cached, tmpOut);
		mergeFlutterBuild(tmpOut);
		fs.rmSync(tmpOut, { recursive: true, force: true });
		console.log('build-flutter-demo: merged cached build into dist/demo/');
		return;
	}

	const checkout = process.env.FANNY_CHECKOUT?.trim();
	const exampleEnv = process.env.FANNY_EXAMPLE?.trim();

	let exampleDir;
	let cleanup = () => {};

	if (exampleEnv) {
		exampleDir = exampleEnv;
		if (!fs.existsSync(exampleDir)) {
			throw new Error(`FANNY_EXAMPLE missing: ${exampleDir}`);
		}
	} else if (checkout) {
		exampleDir = path.join(checkout, 'example');
		if (!fs.existsSync(exampleDir)) {
			throw new Error(`example/ missing under FANNY_CHECKOUT: ${checkout}`);
		}
	} else {
		console.log(`build-flutter-demo: fetching fanny@${sha} example/`);
		const fetched = await fetchExample(sha);
		exampleDir = fetched.example;
		cleanup = fetched.cleanup;
	}

	try {
		console.log(`build-flutter-demo: flutter pub get in ${exampleDir}`);
		execFileSync('flutter', ['pub', 'get'], {
			cwd: exampleDir,
			stdio: 'inherit',
		});
		console.log('build-flutter-demo: flutter build web …');
		execFileSync(
			'flutter',
			[
				'build',
				'web',
				'--release',
				'--base-href',
				'/demo/',
				'--pwa-strategy=none',
			],
			{ cwd: exampleDir, stdio: 'inherit' },
		);
		const webOut = path.join(exampleDir, 'build/web');
		storeBuildInCache(webOut, cached, {
			repo: 'fannyflows/fanny',
			sha,
			sdk,
			builtAt: new Date().toISOString(),
		});
		mergeFlutterBuild(webOut);
		console.log(
			`build-flutter-demo: merged into dist/demo/ (kept demo/web/; cached as ${cacheName})`,
		);
	} finally {
		cleanup();
	}
}

main().catch((err) => {
	console.error(`build-flutter-demo: ${err.message || err}`);
	process.exit(1);
});
