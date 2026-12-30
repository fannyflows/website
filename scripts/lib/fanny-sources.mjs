/**
 * Resolve Fanny doc/ and spec/ for a standalone website build.
 *
 * Default: fetch public fanny @ tip of main (no token) into .vendor/fanny/.
 * Development: set FANNY_CHECKOUT to a local clone, or FANNY_DOC + FANNY_SPEC
 * to the two folders. Optional FANNY_SHA pins the GitHub fetch.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pipeline } from 'node:stream/promises';
import { createWriteStream } from 'node:fs';
import { Readable } from 'node:stream';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const websiteRoot = path.resolve(__dirname, '../..');
export const vendorRoot = path.join(websiteRoot, '.vendor/fanny');
export const PUBLISHED_SCHEMA_ID = 'https://fannyflows.dev/schema/1.0.json';

const FANNY_REPO = 'fannyflows/fanny';
const FANNY_API = `https://api.github.com/repos/${FANNY_REPO}`;
const FANNY_ARCHIVE = (sha) =>
	`https://codeload.github.com/${FANNY_REPO}/tar.gz/${sha}`;

function requireDir(dir, label) {
	if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) {
		throw new Error(`${label} is missing or not a directory: ${dir}`);
	}
}

function requireFile(file, label) {
	if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
		throw new Error(`${label} is missing: ${file}`);
	}
}

async function resolveMainSha() {
	const pinned = process.env.FANNY_SHA?.trim();
	if (pinned) {
		if (!/^[0-9a-f]{7,40}$/i.test(pinned)) {
			throw new Error(`FANNY_SHA must be a git SHA, got ${JSON.stringify(pinned)}`);
		}
		return pinned.toLowerCase();
	}
	const res = await fetch(`${FANNY_API}/commits/main`, {
		headers: {
			Accept: 'application/vnd.github+json',
			'User-Agent': 'fannyflows-website-build',
		},
	});
	if (!res.ok) {
		throw new Error(
			`resolve fanny main: GET ${FANNY_API}/commits/main → ${res.status}`,
		);
	}
	const body = await res.json();
	const sha = body?.sha;
	if (typeof sha !== 'string' || !/^[0-9a-f]{40}$/i.test(sha)) {
		throw new Error('resolve fanny main: response missing full commit SHA');
	}
	return sha.toLowerCase();
}

async function fetchAndExtract(sha) {
	fs.rmSync(vendorRoot, { recursive: true, force: true });
	fs.mkdirSync(vendorRoot, { recursive: true });

	const url = FANNY_ARCHIVE(sha);
	const res = await fetch(url, {
		headers: { 'User-Agent': 'fannyflows-website-build' },
		redirect: 'follow',
	});
	if (!res.ok || !res.body) {
		throw new Error(`GET ${url} → ${res.status} ${res.statusText}`);
	}

	const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'fanny-src-'));
	const archivePath = path.join(tmpRoot, 'fanny.tar.gz');
	const extractRoot = path.join(tmpRoot, 'extract');
	fs.mkdirSync(extractRoot);
	try {
		await pipeline(Readable.fromWeb(res.body), createWriteStream(archivePath));
		execFileSync('tar', ['-xzf', archivePath, '-C', extractRoot], {
			stdio: ['ignore', 'pipe', 'pipe'],
		});
		const top = fs.readdirSync(extractRoot);
		if (top.length !== 1) {
			throw new Error(
				`expected one top-level folder in fanny archive, got ${top.join(', ')}`,
			);
		}
		const extracted = path.join(extractRoot, top[0]);
		const docSrc = path.join(extracted, 'doc');
		const specSrc = path.join(extracted, 'spec');
		requireDir(docSrc, 'fanny archive doc/');
		requireDir(specSrc, 'fanny archive spec/');

		fs.cpSync(docSrc, path.join(vendorRoot, 'doc'), { recursive: true });
		fs.cpSync(specSrc, path.join(vendorRoot, 'spec'), { recursive: true });
	} finally {
		fs.rmSync(tmpRoot, { recursive: true, force: true });
	}
}

function localSha(checkout) {
	try {
		return execFileSync('git', ['-C', checkout, 'rev-parse', 'HEAD'], {
			encoding: 'utf8',
		}).trim().toLowerCase();
	} catch {
		return null;
	}
}

/**
 * @returns {Promise<{
 *   docDir: string,
 *   specDir: string,
 *   sha: string | null,
 *   ref: string,
 *   mode: 'local' | 'fetch',
 * }>}
 */
export async function resolveFannySources() {
	const checkout = process.env.FANNY_CHECKOUT?.trim();
	const docEnv = process.env.FANNY_DOC?.trim();
	const specEnv = process.env.FANNY_SPEC?.trim();

	if (checkout || docEnv || specEnv) {
		const docDir = docEnv || (checkout ? path.join(checkout, 'doc') : null);
		const specDir = specEnv || (checkout ? path.join(checkout, 'spec') : null);
		if (!docDir || !specDir) {
			throw new Error(
				'Set FANNY_CHECKOUT, or both FANNY_DOC and FANNY_SPEC, for local sources',
			);
		}
		requireDir(docDir, 'FANNY_DOC / checkout doc');
		requireDir(specDir, 'FANNY_SPEC / checkout spec');
		const sha = checkout ? localSha(checkout) : null;
		return {
			docDir,
			specDir,
			sha,
			ref: checkout || 'local',
			mode: 'local',
		};
	}

	const sha = await resolveMainSha();
	const vendorDoc = path.join(vendorRoot, 'doc');
	const vendorSpec = path.join(vendorRoot, 'spec');
	const marker = path.join(vendorRoot, 'SOURCE.json');
	const reuse =
		fs.existsSync(marker) &&
		fs.existsSync(vendorDoc) &&
		fs.existsSync(vendorSpec) &&
		JSON.parse(fs.readFileSync(marker, 'utf8')).sha === sha;

	if (!reuse) {
		console.log(`fanny-sources: fetching ${FANNY_REPO}@${sha}`);
		await fetchAndExtract(sha);
		fs.writeFileSync(
			marker,
			`${JSON.stringify({ repo: FANNY_REPO, ref: 'main', sha }, null, 2)}\n`,
		);
	} else {
		console.log(`fanny-sources: reusing .vendor/fanny @ ${sha}`);
	}

	requireDir(vendorDoc, 'vendor doc');
	requireDir(vendorSpec, 'vendor spec');
	return {
		docDir: vendorDoc,
		specDir: vendorSpec,
		sha,
		ref: 'main',
		mode: 'fetch',
	};
}

export function assertSchemaPublished(schemaPath) {
	requireFile(schemaPath, 'Flow Format schema');
	const raw = fs.readFileSync(schemaPath);
	let parsed;
	try {
		parsed = JSON.parse(raw.toString('utf8'));
	} catch (err) {
		throw new Error(`${schemaPath} is not valid JSON: ${err.message}`);
	}
	if (parsed.$id !== PUBLISHED_SCHEMA_ID) {
		throw new Error(
			`schema $id must be ${PUBLISHED_SCHEMA_ID}, got ${JSON.stringify(parsed.$id)}`,
		);
	}
	return raw;
}

export function readSourcesJson() {
	const file = path.join(websiteRoot, 'sources.json');
	requireFile(file, 'sources.json');
	const data = JSON.parse(fs.readFileSync(file, 'utf8'));
	for (const key of ['fanny', 'fanny-web']) {
		const entry = data[key];
		if (!entry || typeof entry.sha !== 'string' || !/^[0-9a-f]{40}$/i.test(entry.sha)) {
			throw new Error(`sources.json.${key}.sha must be a full 40-char SHA`);
		}
	}
	return data;
}
