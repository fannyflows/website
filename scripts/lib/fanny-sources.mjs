/**
 * Resolve Fanny doc/ and spec/ for a standalone website build.
 *
 * Default: fetch public fanny @ tip of main into .vendor/fanny/.
 * Development: set FANNY_CHECKOUT to a local clone, or FANNY_DOC + FANNY_SPEC
 * to the two folders. Optional FANNY_SHA pins the GitHub fetch.
 *
 * Uses GITHUB_TOKEN / GH_TOKEN when set; falls back to git when the API fails.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fetchRepoAtSha, resolveBranchSha } from './github-http.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const websiteRoot = path.resolve(__dirname, '../..');
export const vendorRoot = path.join(websiteRoot, '.vendor/fanny');
export const PUBLISHED_SCHEMA_ID = 'https://fannyflows.dev/schema/1.0.json';

const FANNY_REPO = 'fannyflows/fanny';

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
	return resolveBranchSha(FANNY_REPO, 'main');
}

async function fetchAndExtract(sha) {
	fs.rmSync(vendorRoot, { recursive: true, force: true });
	fs.mkdirSync(vendorRoot, { recursive: true });

	const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'fanny-src-'));
	try {
		const extracted = await fetchRepoAtSha(FANNY_REPO, sha, tmpRoot);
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
		})
			.trim()
			.toLowerCase();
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
		if (
			!entry ||
			typeof entry.sha !== 'string' ||
			!/^[0-9a-f]{40}$/i.test(entry.sha)
		) {
			throw new Error(`sources.json.${key}.sha must be a full 40-char SHA`);
		}
	}
	return data;
}
