/**
 * Shared helpers for caching pinned demo builds under .vendor/cache/.
 */
import fs from 'node:fs';
import path from 'node:path';
import { websiteRoot } from './fanny-sources.mjs';

export const cacheRoot = path.join(websiteRoot, '.vendor/cache');

export function cacheDir(name) {
	return path.join(cacheRoot, name);
}

export function cacheHit(dir) {
	return (
		fs.existsSync(path.join(dir, 'index.html')) &&
		fs.existsSync(path.join(dir, 'CACHE.json'))
	);
}

export function readCacheMeta(dir) {
	const file = path.join(dir, 'CACHE.json');
	if (!fs.existsSync(file)) return null;
	return JSON.parse(fs.readFileSync(file, 'utf8'));
}

export function writeCacheMeta(dir, meta) {
	fs.mkdirSync(dir, { recursive: true });
	fs.writeFileSync(
		path.join(dir, 'CACHE.json'),
		`${JSON.stringify(meta, null, 2)}\n`,
	);
}

export function copyTree(src, dest) {
	fs.rmSync(dest, { recursive: true, force: true });
	fs.mkdirSync(path.dirname(dest), { recursive: true });
	fs.cpSync(src, dest, { recursive: true });
}

/** Copy build output into cache, preserving CACHE.json written separately. */
export function storeBuildInCache(buildDir, destCacheDir, meta) {
	fs.rmSync(destCacheDir, { recursive: true, force: true });
	fs.mkdirSync(destCacheDir, { recursive: true });
	for (const name of fs.readdirSync(buildDir)) {
		fs.cpSync(path.join(buildDir, name), path.join(destCacheDir, name), {
			recursive: true,
		});
	}
	writeCacheMeta(destCacheDir, meta);
}

/** Copy cached build to dest, skipping CACHE.json. */
export function restoreCacheTo(destCacheDir, dest) {
	fs.rmSync(dest, { recursive: true, force: true });
	fs.mkdirSync(dest, { recursive: true });
	for (const name of fs.readdirSync(destCacheDir)) {
		if (name === 'CACHE.json') continue;
		fs.cpSync(path.join(destCacheDir, name), path.join(dest, name), {
			recursive: true,
		});
	}
}
