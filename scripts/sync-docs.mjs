#!/usr/bin/env node
/**
 * Sync repo Markdown + assets into the Starlight site.
 * Source of truth stays in ../doc and ../spec — nothing is duplicated in git.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const websiteRoot = path.resolve(__dirname, '..');
const repoRoot = path.resolve(websiteRoot, '..');

const DOC_SRC = path.join(repoRoot, 'doc');
const SPEC_SRC = path.join(repoRoot, 'spec');
const DOCS_OUT = path.join(websiteRoot, 'src/content/docs/docs');
const SPEC_OUT = path.join(websiteRoot, 'src/content/docs/spec');
const IMAGES_OUT = path.join(websiteRoot, 'public/images');
const SCHEMA_OUT = path.join(websiteRoot, 'public/schema');
const ASSETS_MARK = path.join(websiteRoot, 'src/assets/fanny-mark.png');

const GITHUB_BLOB = 'https://github.com/fannyflows/fanny/blob/main';
const GITHUB_RAW = 'https://raw.githubusercontent.com/fannyflows/fanny/main';

/** Map source basenames → Starlight slug (no leading/trailing slash). */
const DOC_SLUGS = Object.fromEntries(
	fs
		.readdirSync(DOC_SRC)
		.filter((f) => f.endsWith('.md'))
		.map((f) => {
			const base = f.replace(/\.md$/, '');
			const slug = base === 'README' ? 'docs' : `docs/${base}`;
			return [f, slug];
		}),
);

const SPEC_SLUGS = {
	'README.md': 'spec',
	'SPEC.md': 'spec/specification',
	'inventory.md': 'spec/inventory',
	'CHANGELOG.md': 'spec/changelog',
};

const SPEC_OUT_NAMES = {
	'README.md': 'index.md',
	'SPEC.md': 'specification.md',
	'inventory.md': 'inventory.md',
	'CHANGELOG.md': 'changelog.md',
};

function rmrf(dir) {
	fs.rmSync(dir, { recursive: true, force: true });
}

function ensureDir(dir) {
	fs.mkdirSync(dir, { recursive: true });
}

function copyFile(src, dest) {
	ensureDir(path.dirname(dest));
	fs.copyFileSync(src, dest);
}

function stripMd(text) {
	const codes = [];
	let out = text.replace(/`([^`]+)`/g, (_, code) => {
		codes.push(code);
		return `\0CODE${codes.length - 1}\0`;
	});
	out = out
		.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
		.replace(/[*_#]/g, '')
		.replace(/\s+/g, ' ')
		.trim();
	return out.replace(/\0CODE(\d+)\0/g, (_, i) => codes[Number(i)]);
}

/** Truncate at a word boundary when possible. */
function truncateAtWord(text, max) {
	if (text.length <= max) return text;
	const sliced = text.slice(0, max);
	const lastSpace = sliced.lastIndexOf(' ');
	if (lastSpace > Math.floor(max * 0.6)) {
		return sliced.slice(0, lastSpace).trimEnd();
	}
	return sliced.trimEnd();
}

function extractFrontmatter(body) {
	const lines = body.split(/\r?\n/);
	let title = '';
	let description = '';
	let contentStart = 0;

	// Skip HTML comments / blank lines at the top.
	while (contentStart < lines.length) {
		const line = lines[contentStart].trim();
		if (line === '' || line.startsWith('<!--')) {
			contentStart += 1;
			continue;
		}
		break;
	}

	if (lines[contentStart]?.startsWith('# ')) {
		title = stripMd(lines[contentStart].slice(2));
		contentStart += 1;
		// Drop blank lines right after the H1 so the page body starts cleanly.
		while (contentStart < lines.length && lines[contentStart].trim() === '') {
			contentStart += 1;
		}
	}

	const descParts = [];
	for (let i = contentStart; i < lines.length; i += 1) {
		const line = lines[i].trim();
		if (line === '') {
			if (descParts.length) break;
			continue;
		}
		if (line.startsWith('#') || line.startsWith('```') || line.startsWith('|')) break;
		if (line.startsWith('<!--')) continue;
		descParts.push(stripMd(line));
		if (descParts.join(' ').length > 140) break;
	}
	description = truncateAtWord(descParts.join(' '), 160);
	if (!title) title = 'Untitled';
	if (!description) description = title;

	// Rebuild body without the leading H1 (Starlight renders `title` itself).
	const bodyWithoutH1 = lines.slice(contentStart).join('\n');
	return { title, description, bodyWithoutH1 };
}

function yamlQuote(value) {
	return JSON.stringify(value);
}

function sitePathForSlug(slug) {
	return slug === 'docs' || slug === 'spec' ? `/${slug}/` : `/${slug}/`;
}

/**
 * Resolve a markdown link target from a given source file context.
 * @param {string} href
 * @param {'doc' | 'spec'} kind
 * @param {string} sourceFile
 */
function rewriteHref(href, kind, sourceFile) {
	if (!href || href.startsWith('#') || href.startsWith('mailto:')) return href;
	if (/^https?:\/\//i.test(href)) {
		// Rewrite raw GitHub image URLs to local /images/
		const rawImg = href.match(
			/^https:\/\/raw\.githubusercontent\.com\/fannyflows\/fanny\/[^/]+\/doc\/(?:images\/)?([^?#]+\.(?:png|jpe?g|gif|webp|svg))(?:\?[^#]*)?(#.*)?$/i,
		);
		if (rawImg) {
			return `/images/${rawImg[1]}${rawImg[2] || ''}`;
		}
		return href;
	}

	const [pathPart, hash = ''] = href.split('#');
	const hashSuffix = hash ? `#${hash}` : '';
	const clean = pathPart.split('?')[0];

	// Schema files
	if (
		clean === '../spec/schema/1.0.json' ||
		clean === 'schema/1.0.json' ||
		clean.endsWith('/spec/schema/1.0.json') ||
		clean === '../schema/1.0.json'
	) {
		return `/schema/1.0.json${hashSuffix}`;
	}
	if (clean.includes('schema/') && clean.endsWith('.json')) {
		const base = path.basename(clean);
		return `/schema/${base}${hashSuffix}`;
	}

	// Images (relative)
	if (/\.(png|jpe?g|gif|webp|svg)$/i.test(clean)) {
		const base = path.basename(clean);
		return `/images/${base}${hashSuffix}`;
	}

	// Markdown cross-links
	if (clean.endsWith('.md') || clean.endsWith('.MD')) {
		const base = path.basename(clean);
		const resolvedFromDoc =
			kind === 'doc'
				? path.normalize(path.join('doc', path.dirname(sourceFile), clean))
				: path.normalize(path.join('spec', path.dirname(sourceFile), clean));

		// doc/*.md ↔ doc/*.md
		if (DOC_SLUGS[base] && (resolvedFromDoc.startsWith(`doc${path.sep}`) || resolvedFromDoc === `doc/${base}` || clean === base || clean.startsWith('./'))) {
			if (kind === 'doc' && (clean === base || clean.startsWith('./') || !clean.includes('/'))) {
				return `${sitePathForSlug(DOC_SLUGS[base])}${hashSuffix}`;
			}
			if (resolvedFromDoc.replace(/\\/g, '/').startsWith('doc/')) {
				return `${sitePathForSlug(DOC_SLUGS[base])}${hashSuffix}`;
			}
		}

		// Links into doc/ from spec or via ../doc/
		if (clean.includes('doc/') || resolvedFromDoc.replace(/\\/g, '/').startsWith('doc/')) {
			const docBase = path.basename(clean);
			if (DOC_SLUGS[docBase]) {
				return `${sitePathForSlug(DOC_SLUGS[docBase])}${hashSuffix}`;
			}
		}

		// spec files
		if (SPEC_SLUGS[base]) {
			const asPosix = resolvedFromDoc.replace(/\\/g, '/');
			if (
				asPosix.startsWith('spec/') ||
				clean.startsWith('../spec/') ||
				clean.startsWith('spec/') ||
				(kind === 'spec' && (clean === base || clean.startsWith('./')))
			) {
				return `${sitePathForSlug(SPEC_SLUGS[base])}${hashSuffix}`;
			}
		}

		// Root README — landing page for the intro; GitHub when a section hash is set
		if (clean === '../README.md' || clean === '../../README.md') {
			return hashSuffix
				? `${GITHUB_BLOB}/README.md${hashSuffix}`
				: '/';
		}
	}

	// Repo paths that are not part of the docs site → GitHub
	const repoRel = (() => {
		if (clean.startsWith('../')) {
			const from = kind === 'doc' ? 'doc' : 'spec';
			return path.posix.normalize(path.posix.join(from, clean.replace(/\\/g, '/')));
		}
		if (clean.startsWith('./')) {
			const from = kind === 'doc' ? 'doc' : 'spec';
			return path.posix.normalize(path.posix.join(from, clean.slice(2)));
		}
		return null;
	})();

	if (repoRel && !repoRel.endsWith('.md')) {
		// directories and source files
		return `${GITHUB_BLOB}/${repoRel}${hashSuffix}`;
	}

	if (repoRel && repoRel.endsWith('.md')) {
		const base = path.basename(repoRel);
		if (repoRel.startsWith('doc/') && DOC_SLUGS[base]) {
			return `${sitePathForSlug(DOC_SLUGS[base])}${hashSuffix}`;
		}
		if (repoRel.startsWith('spec/') && SPEC_SLUGS[base]) {
			return `${sitePathForSlug(SPEC_SLUGS[base])}${hashSuffix}`;
		}
		return `${GITHUB_BLOB}/${repoRel}${hashSuffix}`;
	}

	// Bare relative like example/ or skills/ from doc
	if (
		!clean.startsWith('/') &&
		(clean.startsWith('../example') ||
			clean.startsWith('../skills') ||
			clean.startsWith('../packages') ||
			clean.startsWith('../bin') ||
			clean.startsWith('../ci-action') ||
			clean.startsWith('../.github') ||
			clean.startsWith('../lib') ||
			clean.startsWith('../test') ||
			clean.startsWith('../tool') ||
			clean.startsWith('../CHANGELOG') ||
			clean.startsWith('../CONTRIBUTING') ||
			clean.startsWith('../schema'))
	) {
		const from = kind === 'doc' ? 'doc' : 'spec';
		const rel = path.posix.normalize(path.posix.join(from, clean.replace(/\\/g, '/')));
		return `${GITHUB_BLOB}/${rel}${hashSuffix}`;
	}

	// In-tree directories / non-markdown files (e.g. spec/conformance/)
	if (!clean.startsWith('/') && !clean.includes('://')) {
		const from = kind === 'doc' ? 'doc' : 'spec';
		const rel = path.posix.normalize(
			path.posix.join(from, path.posix.dirname(sourceFile.replace(/\\/g, '/')), clean.replace(/\\/g, '/')),
		);
		if (!rel.startsWith('..') && !rel.endsWith('.md')) {
			return `${GITHUB_BLOB}/${rel}${hashSuffix}`;
		}
	}

	return href;
}

function rewriteMarkdown(body, kind, sourceFile) {
	let out = body;

	// Markdown links: [text](url)
	out = out.replace(/\[([^\]]*)\]\(([^)]+)\)/g, (full, text, url) => {
		const next = rewriteHref(url.trim(), kind, sourceFile);
		return `[${text}](${next})`;
	});

	// HTML <img src="...">
	out = out.replace(/<img\b([^>]*?)\bsrc=(["'])([^"']+)\2([^>]*)>/gi, (full, pre, q, src, post) => {
		const next = rewriteHref(src.trim(), kind, sourceFile);
		return `<img${pre}src=${q}${next}${q}${post}>`;
	});

	// Reference-style images rarely used; skip.

	return out;
}

function writeSyncedMarkdown(srcPath, destPath, kind, sourceFile) {
	const raw = fs.readFileSync(srcPath, 'utf8');
	const { title, description, bodyWithoutH1 } = extractFrontmatter(raw);
	const rewritten = rewriteMarkdown(bodyWithoutH1, kind, sourceFile);
	const fm = [
		'---',
		`title: ${yamlQuote(title)}`,
		`description: ${yamlQuote(description)}`,
		'---',
		'',
		rewritten.trimStart(),
	].join('\n');
	ensureDir(path.dirname(destPath));
	fs.writeFileSync(destPath, fm.endsWith('\n') ? fm : `${fm}\n`);
}

function syncImages() {
	rmrf(IMAGES_OUT);
	ensureDir(IMAGES_OUT);

	for (const name of [
		'fanny-mark.png',
		'fanny-banner.jpg',
		'fanny_demo.gif',
		'fanny_demo_still.png',
	]) {
		const src = path.join(DOC_SRC, name);
		if (fs.existsSync(src)) copyFile(src, path.join(IMAGES_OUT, name));
	}

	const markSrc = path.join(DOC_SRC, 'fanny-mark.png');
	if (fs.existsSync(markSrc)) copyFile(markSrc, ASSETS_MARK);

	const imagesDir = path.join(DOC_SRC, 'images');
	if (fs.existsSync(imagesDir)) {
		for (const name of fs.readdirSync(imagesDir)) {
			const src = path.join(imagesDir, name);
			if (fs.statSync(src).isFile()) {
				copyFile(src, path.join(IMAGES_OUT, name));
			}
		}
	}
}

function syncSchema() {
	rmrf(SCHEMA_OUT);
	ensureDir(SCHEMA_OUT);
	const schemaDir = path.join(SPEC_SRC, 'schema');
	for (const name of fs.readdirSync(schemaDir)) {
		if (!name.endsWith('.json')) continue;
		copyFile(path.join(schemaDir, name), path.join(SCHEMA_OUT, name));
	}
}

function syncDocs() {
	rmrf(DOCS_OUT);
	ensureDir(DOCS_OUT);

	for (const file of fs.readdirSync(DOC_SRC).filter((f) => f.endsWith('.md'))) {
		const src = path.join(DOC_SRC, file);
		const outName = file === 'README.md' ? 'index.md' : file;
		writeSyncedMarkdown(src, path.join(DOCS_OUT, outName), 'doc', file);
	}
}

function syncSpec() {
	rmrf(SPEC_OUT);
	ensureDir(SPEC_OUT);

	for (const [file, outName] of Object.entries(SPEC_OUT_NAMES)) {
		const src = path.join(SPEC_SRC, file);
		if (!fs.existsSync(src)) {
			console.warn(`sync-docs: missing ${src}`);
			continue;
		}
		writeSyncedMarkdown(src, path.join(SPEC_OUT, outName), 'spec', file);
	}
}

function main() {
	console.log('sync-docs: syncing documentation into website/…');
	syncImages();
	syncSchema();
	syncDocs();
	syncSpec();
	console.log('sync-docs: done.');
}

main();
