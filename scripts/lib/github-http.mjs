/**
 * Shared GitHub HTTP helpers for build scripts.
 *
 * Uses GITHUB_TOKEN or GH_TOKEN when set (Actions provides secrets.GITHUB_TOKEN).
 * Retries on 403/429 with backoff. Falls back to git ls-remote / shallow clone
 * when the REST API or codeload fails.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { createWriteStream } from 'node:fs';
import { Readable } from 'node:stream';

export const GITHUB_API_VERSION = '2022-11-28';
export const GITHUB_USER_AGENT = 'fannyflows-website-build';

const RETRYABLE = new Set([403, 429, 502, 503, 504]);
const MAX_ATTEMPTS = 4;

export function githubToken() {
	const token =
		process.env.GITHUB_TOKEN?.trim() || process.env.GH_TOKEN?.trim() || '';
	return token || null;
}

/** Headers for api.github.com, codeload, and raw.githubusercontent.com. */
export function githubHeaders(extra = {}) {
	const headers = {
		Accept: 'application/vnd.github+json',
		'User-Agent': GITHUB_USER_AGENT,
		'X-GitHub-Api-Version': GITHUB_API_VERSION,
		...extra,
	};
	const token = githubToken();
	if (token) {
		headers.Authorization = `Bearer ${token}`;
	}
	return headers;
}

function sleep(ms) {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

function retryDelayMs(attempt, res) {
	const retryAfter = res?.headers?.get?.('retry-after');
	if (retryAfter) {
		const seconds = Number(retryAfter);
		if (Number.isFinite(seconds) && seconds > 0) {
			return Math.min(seconds * 1000, 30_000);
		}
	}
	// 1s, 2s, 4s (+ small jitter)
	return Math.min(1000 * 2 ** (attempt - 1) + Math.floor(Math.random() * 250), 15_000);
}

/**
 * fetch() with GitHub auth headers and retries on rate-limit / transient errors.
 * @param {string} url
 * @param {RequestInit & { retry?: boolean }} [init]
 */
export async function githubFetch(url, init = {}) {
	const { retry = true, headers: extraHeaders, ...rest } = init;
	const headers = githubHeaders(
		extraHeaders && typeof extraHeaders === 'object' && !(extraHeaders instanceof Headers)
			? /** @type {Record<string, string>} */ (extraHeaders)
			: {},
	);
	const attempts = retry ? MAX_ATTEMPTS : 1;
	let lastErr;

	for (let attempt = 1; attempt <= attempts; attempt += 1) {
		const res = await fetch(url, { ...rest, headers, redirect: 'follow' });
		if (res.ok) return res;
		lastErr = new Error(`GET ${url} → ${res.status} ${res.statusText}`);
		if (!retry || !RETRYABLE.has(res.status) || attempt === attempts) {
			throw lastErr;
		}
		const delay = retryDelayMs(attempt, res);
		console.warn(
			`github-http: ${res.status} on ${url}; retry ${attempt}/${attempts - 1} in ${delay}ms`,
		);
		// Drain body so the connection can close cleanly.
		try {
			await res.arrayBuffer();
		} catch {
			/* ignore */
		}
		await sleep(delay);
	}
	throw lastErr;
}

function gitRemoteUrl(ownerRepo) {
	const token = githubToken();
	if (token) {
		return `https://x-access-token:${token}@github.com/${ownerRepo}.git`;
	}
	return `https://github.com/${ownerRepo}.git`;
}

/** Resolve a branch tip SHA without the REST API. */
export function resolveBranchShaViaGit(ownerRepo, branch = 'main') {
	const remote = gitRemoteUrl(ownerRepo);
	const out = execFileSync(
		'git',
		['ls-remote', remote, `refs/heads/${branch}`],
		{ encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
	).trim();
	const line = out.split('\n').find((l) => l.includes(`refs/heads/${branch}`));
	const sha = line?.split(/\s+/)[0];
	if (!sha || !/^[0-9a-f]{40}$/i.test(sha)) {
		throw new Error(
			`git ls-remote ${ownerRepo} refs/heads/${branch} returned no SHA`,
		);
	}
	return sha.toLowerCase();
}

/**
 * Resolve a branch tip SHA: REST API first (with auth + retry), then git ls-remote.
 * @param {string} ownerRepo e.g. fannyflows/fanny
 * @param {string} [branch]
 */
export async function resolveBranchSha(ownerRepo, branch = 'main') {
	const apiUrl = `https://api.github.com/repos/${ownerRepo}/commits/${encodeURIComponent(branch)}`;
	try {
		const res = await githubFetch(apiUrl);
		const body = await res.json();
		const sha = body?.sha;
		if (typeof sha !== 'string' || !/^[0-9a-f]{40}$/i.test(sha)) {
			throw new Error('response missing full commit SHA');
		}
		return sha.toLowerCase();
	} catch (err) {
		console.warn(
			`github-http: API resolve failed (${err.message}); falling back to git ls-remote`,
		);
		return resolveBranchShaViaGit(ownerRepo, branch);
	}
}

/**
 * Download a repo snapshot at sha into destDir (contents of the repo root).
 * Tries codeload tarball, then shallow git fetch.
 * @returns {Promise<string>} path to extracted repo root
 */
export async function fetchRepoAtSha(ownerRepo, sha, destDir) {
	fs.rmSync(destDir, { recursive: true, force: true });
	fs.mkdirSync(destDir, { recursive: true });

	const archiveUrl = `https://codeload.github.com/${ownerRepo}/tar.gz/${sha}`;
	try {
		const res = await githubFetch(archiveUrl, {
			headers: {
				// codeload prefers a simpler Accept; keep auth + UA via githubHeaders
				Accept: '*/*',
			},
		});
		if (!res.body) throw new Error('empty body');
		const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'gh-tar-'));
		const archivePath = path.join(tmpRoot, 'repo.tar.gz');
		const extractRoot = path.join(tmpRoot, 'extract');
		fs.mkdirSync(extractRoot);
		try {
			await pipeline(Readable.fromWeb(res.body), createWriteStream(archivePath));
			execFileSync('tar', ['-xzf', archivePath, '-C', extractRoot], {
				stdio: ['ignore', 'pipe', 'pipe'],
			});
			const top = fs.readdirSync(extractRoot);
			if (top.length !== 1) {
				throw new Error(`unexpected archive layout: ${top.join(', ')}`);
			}
			const extracted = path.join(extractRoot, top[0]);
			for (const name of fs.readdirSync(extracted)) {
				fs.cpSync(path.join(extracted, name), path.join(destDir, name), {
					recursive: true,
				});
			}
			return destDir;
		} finally {
			fs.rmSync(tmpRoot, { recursive: true, force: true });
		}
	} catch (err) {
		console.warn(
			`github-http: codeload failed (${err.message}); falling back to git fetch`,
		);
		return fetchRepoAtShaViaGit(ownerRepo, sha, destDir);
	}
}

function fetchRepoAtShaViaGit(ownerRepo, sha, destDir) {
	fs.rmSync(destDir, { recursive: true, force: true });
	fs.mkdirSync(destDir, { recursive: true });
	const remote = gitRemoteUrl(ownerRepo);
	execFileSync('git', ['init', '--quiet'], { cwd: destDir, stdio: 'ignore' });
	execFileSync('git', ['remote', 'add', 'origin', remote], {
		cwd: destDir,
		stdio: 'ignore',
	});
	execFileSync('git', ['fetch', '--depth', '1', 'origin', sha], {
		cwd: destDir,
		stdio: ['ignore', 'pipe', 'pipe'],
	});
	execFileSync('git', ['checkout', '--quiet', 'FETCH_HEAD'], {
		cwd: destDir,
		stdio: ['ignore', 'pipe', 'pipe'],
	});
	return destDir;
}
