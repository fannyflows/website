#!/usr/bin/env node
/**
 * Vendor shared Field desk demo flows from fannyflows/demo-flows at a pinned
 * tag into website/public/flows/field-desk/v{major}/.
 *
 * Builds stay offline and deterministic: commit the synced JSON. Re-run with
 * `npm run sync:flows` when bumping DEMO_FLOWS_TAG (same major only, and only
 * to a newer vN.x.y).
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { githubFetch } from './lib/github-http.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const websiteRoot = path.resolve(__dirname, '..');

/** Pinned release — never sync from main. */
const DEMO_FLOWS_TAG = 'v1.0.0';
/** Annotated-tag target commit for DEMO_FLOWS_TAG. */
const DEMO_FLOWS_COMMIT = '15f9aeafde7e072002ce03d7ab2228462e147792';

const REPO = 'fannyflows/demo-flows';
const DEMO = 'field-desk';
const RAW_BASE = `https://raw.githubusercontent.com/${REPO}/${DEMO_FLOWS_TAG}/${DEMO}`;

function parseSemverTag(tag) {
	const m = /^v(\d+)\.(\d+)\.(\d+)$/.exec(tag);
	if (!m) {
		throw new Error(`expected semver tag like v1.0.0, got ${JSON.stringify(tag)}`);
	}
	return {
		major: Number(m[1]),
		minor: Number(m[2]),
		patch: Number(m[3]),
		tag,
	};
}

function compareSemver(a, b) {
	if (a.major !== b.major) return a.major - b.major;
	if (a.minor !== b.minor) return a.minor - b.minor;
	return a.patch - b.patch;
}

function sha256Hex(buf) {
	return crypto.createHash('sha256').update(buf).digest('hex');
}

function readExistingSource(dir) {
	const sourcePath = path.join(dir, 'SOURCE');
	if (!fs.existsSync(sourcePath)) return null;
	const text = fs.readFileSync(sourcePath, 'utf8');
	const tag = /^\s*tag:\s*(\S+)/m.exec(text)?.[1];
	const commit = /^\s*commit:\s*(\S+)/m.exec(text)?.[1];
	if (!tag) return null;
	return { tag, commit: commit || null };
}

async function fetchBytes(url) {
	const res = await githubFetch(url, {
		headers: { Accept: '*/*' },
	});
	return Buffer.from(await res.arrayBuffer());
}

function assertJson(buf, label) {
	const text = buf.toString('utf8');
	try {
		JSON.parse(text);
	} catch (err) {
		throw new Error(`${label} is not valid JSON: ${err.message}`);
	}
	return text;
}

async function main() {
	const pin = parseSemverTag(DEMO_FLOWS_TAG);
	const outDir = path.join(
		websiteRoot,
		'public',
		'flows',
		DEMO,
		`v${pin.major}`,
	);

	const existing = readExistingSource(outDir);
	if (existing) {
		const prev = parseSemverTag(existing.tag);
		if (prev.major !== pin.major) {
			throw new Error(
				`refusing to write ${DEMO_FLOWS_TAG} into ${path.relative(websiteRoot, outDir)} ` +
					`(existing SOURCE tag ${existing.tag} is a different major)`,
			);
		}
		const cmp = compareSemver(pin, prev);
		if (cmp < 0) {
			throw new Error(
				`refusing to downgrade ${path.relative(websiteRoot, outDir)} ` +
					`from ${existing.tag} to ${DEMO_FLOWS_TAG}`,
			);
		}
		if (cmp === 0 && existing.commit && existing.commit !== DEMO_FLOWS_COMMIT) {
			throw new Error(
				`tag ${DEMO_FLOWS_TAG} already vendored at commit ${existing.commit}, ` +
					`but script pin is ${DEMO_FLOWS_COMMIT}`,
			);
		}
	}

	console.log(`sync-flows: fetching ${REPO}@${DEMO_FLOWS_TAG} (${DEMO_FLOWS_COMMIT})`);
	const indexBuf = await fetchBytes(`${RAW_BASE}/index.json`);
	assertJson(indexBuf, 'index.json');
	const index = JSON.parse(indexBuf.toString('utf8'));
	if (!Array.isArray(index.flows) || !index.flows.length) {
		throw new Error('index.json missing non-empty flows[]');
	}

	const files = new Map();
	files.set('index.json', indexBuf);

	for (const entry of index.flows) {
		const file = entry.file;
		if (typeof file !== 'string' || !file.endsWith('.json')) {
			throw new Error(`invalid flows[].file: ${JSON.stringify(file)}`);
		}
		if (typeof entry.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(entry.sha256)) {
			throw new Error(`invalid sha256 for ${file}`);
		}
		const buf = await fetchBytes(`${RAW_BASE}/${file}`);
		assertJson(buf, file);
		const digest = sha256Hex(buf);
		if (digest !== entry.sha256) {
			throw new Error(
				`sha256 mismatch for ${file}: expected ${entry.sha256}, got ${digest}`,
			);
		}
		files.set(file, buf);
	}

	fs.mkdirSync(outDir, { recursive: true });
	for (const [name, buf] of files) {
		fs.writeFileSync(path.join(outDir, name), buf);
	}

	const source = [
		`repo: https://github.com/${REPO}`,
		`tag: ${DEMO_FLOWS_TAG}`,
		`commit: ${DEMO_FLOWS_COMMIT}`,
		`path: ${DEMO}/`,
		`synced: ${new Date().toISOString()}`,
		'',
	].join('\n');
	fs.writeFileSync(path.join(outDir, 'SOURCE'), source);

	console.log(
		`sync-flows: wrote ${files.size} JSON files + SOURCE → ${path.relative(websiteRoot, outDir)}/`,
	);
}

main().catch((err) => {
	console.error(`sync-flows: ${err.message || err}`);
	process.exit(1);
});
