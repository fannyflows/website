#!/usr/bin/env node
/**
 * Sync Fanny Markdown + assets into the Starlight site.
 *
 * Sources are fetched from public fannyflows/fanny @ tip of main (or a local
 * checkout via FANNY_CHECKOUT / FANNY_DOC + FANNY_SPEC). Nothing from doc/ or
 * spec/ is committed here.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
	assertSchemaPublished,
	readSourcesJson,
	resolveFannySources,
	websiteRoot,
} from './lib/fanny-sources.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** Filled by main() after sources resolve. */
let DOC_SRC = '';
let SPEC_SRC = '';
/** @type {Record<string, string>} */
let DOC_SLUGS = {};

const DOCS_OUT = path.join(websiteRoot, 'src/content/docs/docs');
const SPEC_OUT = path.join(websiteRoot, 'src/content/docs/spec');
const IMAGES_OUT = path.join(websiteRoot, 'public/images');
const SCHEMA_OUT = path.join(websiteRoot, 'public/schema');
const ASSETS_MARK = path.join(websiteRoot, 'src/assets/fanny-mark.png');

const GITHUB_BLOB = 'https://github.com/fannyflows/fanny/blob/main';
const GITHUB_RAW = 'https://raw.githubusercontent.com/fannyflows/fanny/main';

/** Public llms dumps avoid em dashes; doc/ sources stay unchanged. */
function stripEmDashes(text) {
	return text
		.replace(/ \u2014 /g, ': ')
		.replace(/\u2014/g, '-');
}

/** Map source basenames → Starlight slug (no leading/trailing slash). */
function buildDocSlugs(docSrc) {
	return Object.fromEntries(
		fs
			.readdirSync(docSrc)
			.filter((f) => f.endsWith('.md'))
			.map((f) => {
				const base = f.replace(/\.md$/, '');
				const slug = base === 'README' ? 'docs' : `docs/${base}`;
				return [f, slug];
			}),
	);
}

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

/**
 * Prefer a complete sentence for meta descriptions (ideally ≤ max chars).
 * Falls back to the first sentence even if slightly over max, then word trim.
 */
function truncateAtSentence(text, max = 160) {
	const cleaned = text.replace(/\s+/g, ' ').trim();
	if (!cleaned) return cleaned;
	if (cleaned.length <= max && /[.!?]$/.test(cleaned)) return cleaned;

	const ends = [];
	const re = /[.!?](?=\s|$)/g;
	let match;
	while ((match = re.exec(cleaned)) !== null) {
		ends.push(match.index + 1);
	}

	if (ends.length) {
		let best = -1;
		for (const end of ends) {
			if (end <= max) best = end;
			else break;
		}
		if (best > 0) return cleaned.slice(0, best).trimEnd();
		// First sentence is longer than max, keep the full sentence.
		return cleaned.slice(0, ends[0]).trimEnd();
	}

	const trimmed = truncateAtWord(cleaned, max);
	return /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

/** Skip blank lines and full HTML comment blocks (including multi-line). */
function skipLeadingNoise(lines, start = 0) {
	let i = start;
	while (i < lines.length) {
		const trimmed = lines[i].trim();
		if (trimmed === '') {
			i += 1;
			continue;
		}
		if (trimmed.startsWith('<!--')) {
			if (trimmed.includes('-->')) {
				i += 1;
				continue;
			}
			i += 1;
			while (i < lines.length && !lines[i].includes('-->')) i += 1;
			if (i < lines.length) i += 1;
			continue;
		}
		break;
	}
	return i;
}

function extractFrontmatter(body) {
	const lines = body.split(/\r?\n/);
	let title = '';
	let description = '';
	let contentStart = skipLeadingNoise(lines, 0);

	if (lines[contentStart]?.startsWith('# ')) {
		title = stripMd(lines[contentStart].slice(2));
		contentStart = skipLeadingNoise(lines, contentStart + 1);
	}

	const descParts = [];
	for (let i = contentStart; i < lines.length; i += 1) {
		const line = lines[i].trim();
		if (line === '') {
			if (descParts.length) break;
			continue;
		}
		if (line.startsWith('<!--')) {
			if (!line.includes('-->')) {
				while (i + 1 < lines.length && !lines[i + 1].includes('-->')) i += 1;
				i += 1;
			}
			continue;
		}
		if (
			line.startsWith('#') ||
			line.startsWith('```') ||
			line.startsWith('|') ||
			line.startsWith('- ') ||
			line.startsWith('* ') ||
			line.startsWith('> ')
		) {
			break;
		}
		descParts.push(stripMd(line));
		if (descParts.join(' ').length > 140) break;
	}
	description = truncateAtSentence(descParts.join(' '), 160);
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

		// Links into doc/ from spec or via../doc/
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

		// Root README, landing page for the intro; GitHub when a section hash is set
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

/** Public site titles for brand consistency (source docs keep their H1s). */
const SITE_TITLE_OVERRIDES = {
	'Why Fanny': 'Why Fanny Flows',
	'Fanny flows written with AI: worked examples':
		'Fanny Flows written with AI: worked examples',
};

function writeSyncedMarkdown(srcPath, destPath, kind, sourceFile) {
	const raw = fs.readFileSync(srcPath, 'utf8');
	const { title, description, bodyWithoutH1 } = extractFrontmatter(raw);
	const siteTitle = SITE_TITLE_OVERRIDES[title] ?? title;
	const rewritten = rewriteMarkdown(bodyWithoutH1, kind, sourceFile);
	const fm = [
		'---',
		`title: ${yamlQuote(siteTitle)}`,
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

	const requiredRootImages = [
		'fanny-mark.png',
		'fanny-banner.jpg',
		'fanny-og.png',
		'fanny_demo.gif',
		'fanny_demo_still.png',
	];
	for (const name of requiredRootImages) {
		const src = path.join(DOC_SRC, name);
		if (!fs.existsSync(src)) {
			throw new Error(`sync-docs: required image missing: ${src}`);
		}
		copyFile(src, path.join(IMAGES_OUT, name));
	}

	copyFile(path.join(DOC_SRC, 'fanny-mark.png'), ASSETS_MARK);

	const imagesDir = path.join(DOC_SRC, 'images');
	if (!fs.existsSync(imagesDir) || !fs.statSync(imagesDir).isDirectory()) {
		throw new Error(`sync-docs: required folder missing: ${imagesDir}`);
	}
	for (const name of fs.readdirSync(imagesDir)) {
		const src = path.join(imagesDir, name);
		if (fs.statSync(src).isFile()) {
			copyFile(src, path.join(IMAGES_OUT, name));
		}
	}
}

const SITE = 'https://fannyflows.dev';

/** Rewrite relative markdown links to absolute site or GitHub URLs. */
function absolutizeMarkdownLinks(body, kind, sourceFile) {
	return body.replace(/\[([^\]]*)\]\(([^)]+)\)/g, (full, text, url) => {
		const rewritten = rewriteHref(url.trim(), kind, sourceFile);
		if (rewritten.startsWith('/')) {
			return `[${text}](${SITE}${rewritten})`;
		}
		return `[${text}](${rewritten})`;
	});
}

function stripHtmlComments(text) {
	return text.replace(/<!--[\s\S]*?-->/g, '');
}

function writeLlmsFiles() {
	const publicDir = path.join(websiteRoot, 'public');
	ensureDir(publicDir);

	const llmsTxt = `# Fanny Flows

> Fanny Flows is an open-source Flutter library that lets QA teams and developers record, write, or generate UI tests as JSON flows and run them inside the app and in CI. The Flutter package installs as \`fanny\` on pub.dev; the optional MCP server is \`fanny_mcp\`.

Fanny Flows is released under Apache 2.0 and requires Flutter 3.32 or later. The Flutter package \`fanny\` works on every Flutter platform: Android, iOS, Flutter Web, Linux, macOS, and Windows. Flows follow Flow Format 1.0 and can be written by hand, recorded in the app, or created by an AI assistant through the optional fanny_mcp server. Saved flows run without calling a model.

Fanny Flows drives Flutter widgets (including Flutter Web). It does not control OS permission prompts, notifications, platform views, or other apps, and it does not provide a device farm. Use it alongside Appium, Maestro, or Patrol for those cases.

Flutter or web? If the app is built with Flutter (mobile, desktop, or Flutter Web), use Fanny Flows for Flutter: \`flutter pub add fanny\`. If the web app is not built with Flutter (plain JavaScript, React, Vue, and similar), use Fanny Web. Do not use Fanny Web for a Flutter Web app.

Fanny Web (https://fannyflows.dev/web/) is a separate TypeScript library (@fannyflows/web) for regular non-Flutter web apps. It runs real UI flows inside the app for live demos and guided QA. Playwright runs the same flows in CI via @fannyflows/web/playwright. Fanny Web has no CI runner of its own, no browser grid, and no visual regression. It shares Flow Format 1.0 only. It is early stage, MIT licensed, and not published on npm yet (npm install git+https://github.com/fannyflows/fanny-web.git). MCP is @fannyflows/mcp (npx @fannyflows/mcp; not on npm yet). Flutter live demo: https://fannyflows.dev/demo/ ; Fanny Web Field desk demo: https://fannyflows.dev/demo/web/ ; Overview: https://fannyflows.dev/web/

## Getting started

- [Quick start](${SITE}/docs/quickstart/): Install Fanny Flows (\`flutter pub add fanny\`) and run a first flow.
- [Why Fanny Flows](${SITE}/docs/why-fanny/): How Fanny Flows differs from other Flutter testing tools.
- [Problems Fanny solves](${SITE}/docs/problems-fanny-solves/): Common UI testing problems and how Fanny handles each one (Flutter and web).
- [Documentation](${SITE}/docs/): All Fanny Flows documentation.

## Compare & guides

- [Compare hub](${SITE}/compare/): Fanny Flows vs other testing and demo tools.
- [Fanny Flows vs Maestro](${SITE}/compare/maestro/): In-app JSON for Flutter vs YAML black-box flows.
- [Fanny Flows vs Appium](${SITE}/compare/appium/): Flutter-only JSON vs multi-language WebDriver automation.
- [Fanny Flows vs interactive demo tools](${SITE}/compare/demo-tools/): Live in-app flows vs click-through captures (Arcade, Storylane, Supademo) and overlay tours (Intro.js, Shepherd.js).
- [Flutter end-to-end testing guide](${SITE}/guides/flutter-e2e-testing/): integration_test, Patrol, Maestro, Appium, and Fanny Flows, when to use each. Flutter Web apps use the Flutter package \`fanny\`, not Fanny Web.

Fanny Flows for Flutter (\`fanny\`) works on every Flutter platform including Flutter Web. Demo mode shows the real app live; the same flows gate CI. Fanny Web (${SITE}/web/) is a separate TypeScript library for web apps that are not built with Flutter.

## Guides

- [Recording](${SITE}/docs/recording/): Record and export a flow.
- [Flow reference](${SITE}/docs/reference/): Actions, finders, and lint rules.
- [CI](${SITE}/docs/ci-gate/): Run flows with flutter test or fanny_ci.
- [Reports](${SITE}/docs/reports/): JSON, JUnit, and Cucumber reports.
- [Selector repair](${SITE}/docs/selector-repair/): Review suggestions for broken finders.
- [MCP server](${SITE}/docs/mcp/): Create and run flows with fanny_mcp.

## Specification

- [Flow Format overview](${SITE}/spec/)
- [Flow Format 1.0 specification](${SITE}/spec/specification/)
- [JSON Schema](${SITE}/schema/1.0.json)

## Packages

- [fanny on pub.dev](https://pub.dev/packages/fanny)
- [fanny_mcp on pub.dev](https://pub.dev/packages/fanny_mcp)
- [Source code](https://github.com/fannyflows/fanny)
- [Fanny Web](${SITE}/web/): Separate web SDK for non-Flutter web apps; live demos inside the real app; Playwright companion for CI; MIT; early development; install from GitHub (npm coming soon).
- [@fannyflows/web on GitHub](https://github.com/fannyflows/fanny-web): Source for the non-Flutter web SDK (not on npm yet; npm install git+https://github.com/fannyflows/fanny-web.git).
- [Fanny Web demo](${SITE}/demo/web/): Field desk live demo of Fanny Web (web apps not built with Flutter).
- [Demo mode](${SITE}/docs/demo-mode/): Polished live walkthroughs with narration (Flutter).

## Optional

- [Full documentation](${SITE}/llms-full.txt)
- [Flutter live demo](${SITE}/demo/): Flutter app running on Flutter Web, using the \`fanny\` package.
`;

	fs.writeFileSync(path.join(publicDir, 'llms.txt'), stripEmDashes(llmsTxt));

	const sections = [];
	sections.push(`# Fanny Flows: full documentation for AI systems\n`);
	sections.push(
		`> Fanny Flows is an open-source Flutter library that lets QA teams and developers record, write, or generate UI tests as JSON flows and run them inside the app and in CI. The Flutter package installs as fanny; the optional MCP server is fanny_mcp.\n`,
	);
	sections.push(
		`Fanny Flows drives Flutter widgets on every Flutter platform, including Flutter Web. Demo mode supports live product demos and guided QA inside the real app. Fanny Web is a separate TypeScript library for non-Flutter web apps (plain JavaScript, React, Vue, and similar); they share Flow Format 1.0 only. Playwright runs the same flows in CI. Do not use Fanny Web for a Flutter Web app. The Fanny Web live demo at ${SITE}/demo/web/ is Field desk.\n`,
	);
	sections.push(`\n## Compare & guides\n`);
	sections.push(
		`- Compare hub: ${SITE}/compare/\n- vs Maestro: ${SITE}/compare/maestro/\n- vs Appium: ${SITE}/compare/appium/\n- vs interactive demo tools: ${SITE}/compare/demo-tools/\n- Flutter E2E guide: ${SITE}/guides/flutter-e2e-testing/\n`,
	);

	const docFiles = fs
		.readdirSync(DOC_SRC)
		.filter((f) => f.endsWith('.md'))
		.sort((a, b) => {
			if (a === 'README.md') return -1;
			if (b === 'README.md') return 1;
			return a.localeCompare(b);
		});

	for (const file of docFiles) {
		const slug = DOC_SLUGS[file];
		if (!slug) continue;
		const raw = fs.readFileSync(path.join(DOC_SRC, file), 'utf8');
		const cleaned = stripHtmlComments(raw).trim();
		const absolute = absolutizeMarkdownLinks(cleaned, 'doc', file);
		sections.push(`\n---\n\nCanonical: ${SITE}${sitePathForSlug(slug)}\n\n${absolute}\n`);
	}

	for (const [file, slug] of Object.entries(SPEC_SLUGS)) {
		const src = path.join(SPEC_SRC, file);
		if (!fs.existsSync(src)) continue;
		const raw = fs.readFileSync(src, 'utf8');
		const cleaned = stripHtmlComments(raw).trim();
		const absolute = absolutizeMarkdownLinks(cleaned, 'spec', file);
		sections.push(`\n---\n\nCanonical: ${SITE}${sitePathForSlug(slug)}\n\n${absolute}\n`);
	}

	fs.writeFileSync(
		path.join(publicDir, 'llms-full.txt'),
		stripEmDashes(sections.join('\n')),
	);
}

function syncSchema() {
	rmrf(SCHEMA_OUT);
	ensureDir(SCHEMA_OUT);
	const schemaDir = path.join(SPEC_SRC, 'schema');
	if (!fs.existsSync(schemaDir) || !fs.statSync(schemaDir).isDirectory()) {
		throw new Error(`sync-docs: required folder missing: ${schemaDir}`);
	}
	const schemaSrc = path.join(schemaDir, '1.0.json');
	assertSchemaPublished(schemaSrc);
	let copied = 0;
	for (const name of fs.readdirSync(schemaDir)) {
		if (!name.endsWith('.json')) continue;
		copyFile(path.join(schemaDir, name), path.join(SCHEMA_OUT, name));
		copied += 1;
	}
	if (!copied) {
		throw new Error(`sync-docs: no JSON schema files under ${schemaDir}`);
	}
}

function syncDocs() {
	rmrf(DOCS_OUT);
	ensureDir(DOCS_OUT);

	const mdFiles = fs.readdirSync(DOC_SRC).filter((f) => f.endsWith('.md'));
	if (!mdFiles.length) {
		throw new Error(`sync-docs: no Markdown files under ${DOC_SRC}`);
	}
	for (const file of mdFiles) {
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
			throw new Error(`sync-docs: missing required spec file: ${src}`);
		}
		writeSyncedMarkdown(src, path.join(SPEC_OUT, outName), 'spec', file);
	}
}

function writeBuildSources(resolved) {
	const demos = readSourcesJson();
	const payload = {
		generatedAt: new Date().toISOString(),
		docs: {
			repo: 'https://github.com/fannyflows/fanny',
			ref: resolved.ref,
			sha: resolved.sha,
			mode: resolved.mode,
			doc: resolved.docDir,
			spec: resolved.specDir,
		},
		demos: {
			fanny: {
				repo: demos.fanny.repo,
				sha: demos.fanny.sha,
				path: demos.fanny.path,
			},
			'fanny-web': {
				repo: demos['fanny-web'].repo,
				sha: demos['fanny-web'].sha,
				path: demos['fanny-web'].path,
				output: demos['fanny-web'].output,
				build: demos['fanny-web'].build,
			},
		},
	};
	const publicPath = path.join(websiteRoot, 'public/build-sources.json');
	const vendorMeta = path.join(websiteRoot, '.vendor/build-sources.json');
	ensureDir(path.dirname(vendorMeta));
	const text = `${JSON.stringify(payload, null, 2)}\n`;
	fs.writeFileSync(publicPath, text);
	fs.writeFileSync(vendorMeta, text);
}

async function main() {
	console.log('sync-docs: resolving documentation sources…');
	const resolved = await resolveFannySources();
	DOC_SRC = resolved.docDir;
	SPEC_SRC = resolved.specDir;
	DOC_SLUGS = buildDocSlugs(DOC_SRC);
	if (!Object.keys(DOC_SLUGS).length) {
		throw new Error(`sync-docs: no Markdown docs under ${DOC_SRC}`);
	}

	console.log(
		`sync-docs: syncing from ${resolved.mode}` +
			(resolved.sha ? ` @ ${resolved.sha}` : '') +
			'…',
	);
	syncImages();
	syncSchema();
	syncDocs();
	syncSpec();
	writeLlmsFiles();
	writeBuildSources(resolved);
	console.log('sync-docs: done.');
	if (resolved.sha) {
		console.log(`sync-docs: docs SHA ${resolved.sha}`);
	}
}

main().catch((err) => {
	console.error(`sync-docs: ${err.message || err}`);
	process.exit(1);
});
