#!/usr/bin/env node
/**
 * Post-build checks for the Starlight output under dist/.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
	PUBLISHED_SCHEMA_ID,
	vendorRoot,
	websiteRoot,
} from './lib/fanny-sources.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dist = path.resolve(__dirname, '../dist');

const requiredFiles = [
	'index.html',
	'docs/quickstart/index.html',
	'docs/why-fanny/index.html',
	'docs/problems-fanny-solves/index.html',
	'docs/hud/index.html',
	'docs/mcp/index.html',
	'docs/ci-gate/index.html',
	'docs/recording/index.html',
	'docs/reports/index.html',
	'spec/index.html',
	'spec/specification/index.html',
	'spec/inventory/index.html',
	'spec/changelog/index.html',
	'schema/1.0.json',
	'build-sources.json',
	// Fanny Web overview page
	'web/index.html',
	// Flutter Web demo (merged after flutter build)
	'demo/index.html',
	// Fanny Web static demo (from public/demo/web/)
	'demo/web/index.html',
	// Comparison hub + tool pages + Flutter E2E guide
	'compare/index.html',
	'compare/maestro/index.html',
	'compare/appium/index.html',
	'compare/demo-tools/index.html',
	'guides/flutter-e2e-testing/index.html',
	'robots.txt',
	'llms.txt',
	'llms-full.txt',
	'images/fanny-og.png',
	'sitemap-index.xml',
];

const errors = [];

if (!fs.existsSync(dist)) {
	console.error(`verify-dist: missing ${dist} — run npm run build first`);
	process.exit(1);
}

for (const rel of requiredFiles) {
	const full = path.join(dist, rel);
	if (!fs.existsSync(full)) {
		errors.push(`missing ${rel}`);
	}
}

/** Collect every HTML file under dist. */
function walkHtml(dir, out = []) {
	for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
		const full = path.join(dir, entry.name);
		if (entry.isDirectory()) walkHtml(full, out);
		else if (entry.name.endsWith('.html')) out.push(full);
	}
	return out;
}

// Page links under docs/spec plus the Fanny Web demo shell.
const hrefRe =
	/(?:href|src)=["'](\/docs\/[^"'#?]+|\/spec\/[^"'#?]+|\/demo\/web\/?|\/demo\/?)["']/gi;
const broken = new Set();

for (const htmlFile of walkHtml(dist)) {
	const text = fs.readFileSync(htmlFile, 'utf8');
	let match;
	while ((match = hrefRe.exec(text)) !== null) {
		let target = match[1];
		// Normalize to a file under dist
		if (target.endsWith('/')) target = `${target}index.html`;
		else if (!path.extname(target)) target = `${target}/index.html`;
		const full = path.join(dist, target.replace(/^\//, ''));
		if (!fs.existsSync(full)) {
			broken.add(`${path.relative(dist, htmlFile)} → ${match[1]}`);
		}
	}
}

if (broken.size) {
	for (const b of [...broken].sort()) errors.push(`broken link: ${b}`);
}

// Landing page SEO + Fanny Web demo checks
const landingPath = path.join(dist, 'index.html');
if (fs.existsSync(landingPath)) {
	const landing = fs.readFileSync(landingPath, 'utf8');
	const h1Count = (landing.match(/<h1[\s>]/gi) || []).length;
	if (h1Count !== 1) {
		errors.push(`landing must have exactly one H1 (found ${h1Count})`);
	}
	if (!/<title>[^<]*Fanny Flows[^<]*<\/title>/i.test(landing)) {
		errors.push('landing <title> must contain "Fanny Flows"');
	}
	if (
		!landing.includes('id="which"') ||
		!landing.includes('Flutter or web?') ||
		!landing.includes('flutter pub add fanny') ||
		!landing.includes('non-Flutter')
	) {
		errors.push('landing missing Flutter or web? cards for Flutter vs Fanny Web');
	}
	if (!landing.includes('Do I use Fanny Web for my Flutter Web app?')) {
		errors.push('landing FAQ missing Flutter Web vs Fanny Web question');
	}
	if (!landing.includes('Explore with AI. Replay without it.')) {
		errors.push('landing missing motto');
	}
	if (!landing.includes('rel="canonical"') || !landing.includes('https://fannyflows.dev/')) {
		errors.push('landing missing absolute canonical https://fannyflows.dev/');
	}
	if (!landing.includes('rel="sitemap"') || !landing.includes('/sitemap-index.xml')) {
		errors.push('landing missing sitemap link');
	}
	if (!landing.includes('og:image') || !landing.includes('/images/fanny-og.png')) {
		errors.push('landing missing og:image for fanny-og.png');
	}
	if (!landing.includes('twitter:card')) {
		errors.push('landing missing twitter:card');
	}
	if (
		!landing.includes('id="fanny-web"') ||
		!landing.includes('/demo/web/') ||
		!landing.includes('/web/') ||
		!landing.includes('Field desk')
	) {
		errors.push(
			'landing missing Fanny Web card linking to /web/, /demo/web/, and Field desk',
		);
	}

	// /web/ Fanny Web overview SEO
	const webPath = path.join(dist, 'web/index.html');
	if (!fs.existsSync(webPath)) {
		errors.push('missing web/index.html');
	} else {
		const web = fs.readFileSync(webPath, 'utf8');
		if (!/<title>[^<]*Fanny Web[^<]*<\/title>/i.test(web)) {
			errors.push('/web/ missing Fanny Web <title>');
		}
		if (
			!web.includes('Building with Flutter') ||
			!web.includes('including Flutter Web')
		) {
			errors.push('/web/ missing Flutter Web vs Fanny Web guidance');
		}
		if (
			!web.includes(
				'Fanny writes and shows your flows inside the app; Playwright runs them in CI.',
			)
		) {
			errors.push('/web/ missing Playwright companion line');
		}
		if (
			!web.includes('Show your app, live.') ||
			!web.includes('Live demos of your real app')
		) {
			errors.push('/web/ missing Demo mode lead (Show your app, live)');
		}
		if (
			!web.includes('runFannyFlow') ||
			!web.includes('@fannyflows/web/playwright')
		) {
			errors.push(
				'/web/ missing runFannyFlow / @fannyflows/web/playwright example',
			);
		}
		if (
			!web.includes(
				'npm install git+https://github.com/fannyflows/fanny-web.git',
			)
		) {
			errors.push('/web/ missing GitHub install command for @fannyflows/web');
		}
		if (!web.includes('Field desk') || !web.includes('/demo/web/')) {
			errors.push('/web/ missing Field desk demo description');
		}
		if (
			!web.includes('name="description"') ||
			!/meta\s+name="description"\s+content="[^"]{40,}"/i.test(web)
		) {
			errors.push('/web/ missing meta description');
		}
		if (
			!web.includes('rel="canonical"') ||
			!web.includes('https://fannyflows.dev/web/')
		) {
			errors.push('/web/ missing absolute canonical https://fannyflows.dev/web/');
		}
		const webLd = [
			...web.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/gi),
		];
		if (!webLd.length) {
			errors.push('/web/ missing JSON-LD');
		} else {
			let hasSourceCode = false;
			for (const [, raw] of webLd) {
				try {
					const data = JSON.parse(raw);
					const nodes = data['@graph'] || [data];
					for (const node of nodes) {
						const t = node['@type'];
						const types = Array.isArray(t) ? t : [t];
						if (
							types.includes('SoftwareSourceCode') ||
							types.includes('SoftwareApplication')
						) {
							hasSourceCode = true;
							if (node.codeRepository !== 'https://github.com/fannyflows/fanny-web') {
								errors.push('/web/ JSON-LD missing fanny-web codeRepository');
							}
							const lang = node.programmingLanguage;
							const langs = Array.isArray(lang) ? lang : [lang];
							if (!langs.includes('TypeScript')) {
								errors.push('/web/ JSON-LD missing programmingLanguage TypeScript');
							}
							const license = String(node.license || '');
							if (!/MIT/i.test(license)) {
								errors.push('/web/ JSON-LD missing MIT license');
							}
						}
					}
				} catch (err) {
					errors.push(`/web/ JSON-LD is not parseable: ${err.message}`);
				}
			}
			if (!hasSourceCode) {
				errors.push('/web/ JSON-LD missing SoftwareSourceCode or SoftwareApplication');
			}
		}
	}

	const ldBlocks = [
		...landing.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/gi),
	];
	if (!ldBlocks.length) {
		errors.push('landing missing JSON-LD');
	} else {
		for (const [, raw] of ldBlocks) {
			try {
				const data = JSON.parse(raw);
				const graph = data['@graph'] || [data];
				const types = new Set(
					graph.flatMap((node) => {
						const t = node['@type'];
						return Array.isArray(t) ? t : [t];
					}),
				);
				if (!types.has('FAQPage')) errors.push('JSON-LD missing FAQPage');
				if (!types.has('SoftwareApplication')) {
					errors.push('JSON-LD missing SoftwareApplication');
				}
				if (!types.has('Organization')) errors.push('JSON-LD missing Organization');
			} catch (err) {
				errors.push(`landing JSON-LD is not parseable: ${err.message}`);
			}
		}
	}
}

// Fanny Web demo page SEO (static build under public/demo/web/)
const demoWebPath = path.join(dist, 'demo/web/index.html');
if (fs.existsSync(demoWebPath)) {
	const demoWeb = fs.readFileSync(demoWebPath, 'utf8');
	if (!/<html\b[^>]*\blang=["']en["']/i.test(demoWeb)) {
		errors.push('demo/web missing html lang="en"');
	}
	if (
		!demoWeb.includes('<title>Fanny Web demo') ||
		!demoWeb.includes('Field desk')
	) {
		errors.push('demo/web missing Fanny Web Field desk title');
	}
	if (
		!demoWeb.includes('name="description"') ||
		!demoWeb.includes('Field desk is the Fanny Web live demo')
	) {
		errors.push('demo/web missing meta description');
	}
	if (
		!demoWeb.includes('rel="canonical"') ||
		!demoWeb.includes('https://fannyflows.dev/demo/web/')
	) {
		errors.push('demo/web missing canonical https://fannyflows.dev/demo/web/');
	}
	if (
		!demoWeb.includes('og:title') ||
		!demoWeb.includes('og:description') ||
		!demoWeb.includes('og:url') ||
		!demoWeb.includes('og:image')
	) {
		errors.push('demo/web missing Open Graph tags');
	}
	if (
		!demoWeb.includes('twitter:card') ||
		!demoWeb.includes('twitter:title') ||
		!demoWeb.includes('twitter:description')
	) {
		errors.push('demo/web missing Twitter card tags');
	}
	if (
		demoWeb.includes('data-testid="demo-intro"') ||
		/<h1[^>]*>\s*Fanny Web demo\s*<\/h1>/i.test(demoWeb)
	) {
		errors.push('demo/web must not include a visible page intro above Field desk');
	}
	if (
		!/<noscript\b[^>]*>[\s\S]*Field desk is the Fanny Web live demo[\s\S]*?<\/noscript>/i.test(
			demoWeb,
		)
	) {
		errors.push('demo/web missing <noscript> Field desk description');
	}
	const bodyMatch = demoWeb.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
	if (bodyMatch) {
		const body = bodyMatch[1];
		const appIndex = body.search(/<main\b[^>]*\bid=["']app["']/i);
		const noscriptIndex = body.search(/<noscript\b/i);
		if (appIndex < 0) {
			errors.push('demo/web missing <main id="app">');
		} else if (noscriptIndex >= 0 && noscriptIndex < appIndex) {
			errors.push('demo/web must place <main id="app"> before <noscript>');
		}
	}
	if (
		demoWeb.includes('Run sample flows') ||
		demoWeb.includes('reader@example.com')
	) {
		errors.push('demo/web still describes the old Notes sample');
	}
}

for (const rel of [
	'compare/index.html',
	'compare/maestro/index.html',
	'compare/appium/index.html',
	'compare/demo-tools/index.html',
	'guides/flutter-e2e-testing/index.html',
]) {
	const full = path.join(dist, rel);
	if (!fs.existsSync(full)) continue;
	const html = fs.readFileSync(full, 'utf8');
	if (!html.includes('Field desk') || !html.includes('/demo/web/')) {
		errors.push(`${rel} missing Field desk demo link`);
	}
}

const llmsPath = path.join(dist, 'llms.txt');
if (fs.existsSync(llmsPath)) {
	const llms = fs.readFileSync(llmsPath, 'utf8');
	if (!llms.includes('Field desk') || !llms.includes('/demo/web/')) {
		errors.push('llms.txt missing Field desk Fanny Web demo');
	}
}

/** Assert a custom SEO page has title + absolute canonical. */
function assertSeoPage(relHtml, opts) {
	const full = path.join(dist, relHtml);
	if (!fs.existsSync(full)) {
		errors.push(`missing ${relHtml}`);
		return;
	}
	const html = fs.readFileSync(full, 'utf8');
	const titleRe = new RegExp(
		`<title>[^<]*${opts.titleIncludes.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[^<]*</title>`,
		'i',
	);
	if (!titleRe.test(html)) {
		errors.push(`${opts.route} missing <title> containing "${opts.titleIncludes}"`);
	}
	if (
		!html.includes('rel="canonical"') ||
		!html.includes(opts.canonical)
	) {
		errors.push(`${opts.route} missing absolute canonical ${opts.canonical}`);
	}
	if (
		!html.includes('name="description"') ||
		!/meta\s+name="description"\s+content="[^"]{40,}"/i.test(html)
	) {
		errors.push(`${opts.route} missing meta description`);
	}
}

assertSeoPage('compare/index.html', {
	route: '/compare/',
	titleIncludes: 'Compare Fanny Flows',
	canonical: 'https://fannyflows.dev/compare/',
});
assertSeoPage('compare/maestro/index.html', {
	route: '/compare/maestro/',
	titleIncludes: 'Maestro',
	canonical: 'https://fannyflows.dev/compare/maestro/',
});
assertSeoPage('compare/appium/index.html', {
	route: '/compare/appium/',
	titleIncludes: 'Appium',
	canonical: 'https://fannyflows.dev/compare/appium/',
});
assertSeoPage('compare/demo-tools/index.html', {
	route: '/compare/demo-tools/',
	titleIncludes: 'demo tools',
	canonical: 'https://fannyflows.dev/compare/demo-tools/',
});
assertSeoPage('guides/flutter-e2e-testing/index.html', {
	route: '/guides/flutter-e2e-testing/',
	titleIncludes: 'Flutter end-to-end testing',
	canonical: 'https://fannyflows.dev/guides/flutter-e2e-testing/',
});

// Prefer /web/, /demo/, /demo/web/, and compare/guide routes in the sitemap.
const sitemapFiles = fs
	.readdirSync(dist)
	.filter((name) => /^sitemap.*\.xml$/i.test(name))
	.map((name) => path.join(dist, name));
if (sitemapFiles.length) {
	const sitemapText = sitemapFiles
		.map((file) => fs.readFileSync(file, 'utf8'))
		.join('\n');
	const locs = [...sitemapText.matchAll(/<loc>([^<]+)<\/loc>/gi)].map((m) =>
		m[1].replace(/\/$/, ''),
	);
	if (!locs.some((loc) => loc === 'https://fannyflows.dev/web')) {
		errors.push('sitemap missing /web/');
	}
	if (!locs.some((loc) => loc === 'https://fannyflows.dev/demo')) {
		errors.push('sitemap missing /demo/');
	}
	if (!locs.some((loc) => loc === 'https://fannyflows.dev/demo/web')) {
		errors.push('sitemap missing /demo/web/');
	}
	for (const route of [
		'https://fannyflows.dev/compare',
		'https://fannyflows.dev/compare/maestro',
		'https://fannyflows.dev/compare/appium',
		'https://fannyflows.dev/compare/demo-tools',
		'https://fannyflows.dev/guides/flutter-e2e-testing',
	]) {
		if (!locs.some((loc) => loc === route)) {
			errors.push(`sitemap missing ${route}/`);
		}
	}
}

// robots.txt: allow AI crawlers, keep sitemap
const robotsPath = path.join(dist, 'robots.txt');
if (fs.existsSync(robotsPath)) {
	const robots = fs.readFileSync(robotsPath, 'utf8');
	if (!robots.includes('Sitemap: https://fannyflows.dev/sitemap-index.xml')) {
		errors.push('robots.txt missing Sitemap line');
	}
	if (!/Allow:\s*\//.test(robots)) {
		errors.push('robots.txt missing Allow: /');
	}
	for (const bot of ['GPTBot', 'ClaudeBot', 'OAI-SearchBot', 'PerplexityBot']) {
		if (!robots.includes(bot)) {
			errors.push(`robots.txt missing User-agent: ${bot}`);
		}
	}
}

// llms.txt internal site links should resolve when they point under this host
function checkLlmsLinks(fileName) {
	const full = path.join(dist, fileName);
	if (!fs.existsSync(full)) return;
	const text = fs.readFileSync(full, 'utf8');
	const linkRe = /https:\/\/fannyflows\.dev(\/[^\s)\]]*)/g;
	let match;
	while ((match = linkRe.exec(text)) !== null) {
		let target = match[1];
		if (target === '/' || target === '') continue;
		if (target.endsWith('.txt') || target.endsWith('.json') || target.endsWith('.xml')) {
			const asset = path.join(dist, target.replace(/^\//, ''));
			if (!fs.existsSync(asset)) {
				errors.push(`${fileName} broken asset link: ${match[0]}`);
			}
			continue;
		}
		if (target.endsWith('/')) target = `${target}index.html`;
		else if (!path.extname(target)) target = `${target}/index.html`;
		const page = path.join(dist, target.replace(/^\//, ''));
		if (!fs.existsSync(page)) {
			errors.push(`${fileName} broken page link: ${match[0]}`);
		}
	}
}

checkLlmsLinks('llms.txt');

// Shared Field desk demo flows (vendored from demo-flows @ pinned tag)
const flowsIndexRel = 'flows/field-desk/v1/index.json';
const flowsIndexPath = path.join(dist, flowsIndexRel);
if (!fs.existsSync(flowsIndexPath)) {
	errors.push(`missing ${flowsIndexRel}`);
} else {
	let flowsIndex;
	try {
		flowsIndex = JSON.parse(fs.readFileSync(flowsIndexPath, 'utf8'));
	} catch (err) {
		errors.push(`${flowsIndexRel} is not parseable JSON: ${err.message}`);
		flowsIndex = null;
	}
	if (flowsIndex) {
		if (!Array.isArray(flowsIndex.flows) || !flowsIndex.flows.length) {
			errors.push(`${flowsIndexRel} missing non-empty flows[]`);
		} else {
			for (const entry of flowsIndex.flows) {
				const file = entry?.file;
				if (typeof file !== 'string') {
					errors.push(`${flowsIndexRel} entry missing file`);
					continue;
				}
				const rel = `flows/field-desk/v1/${file}`;
				const full = path.join(dist, rel);
				if (!fs.existsSync(full)) {
					errors.push(`missing ${rel} (referenced by index)`);
					continue;
				}
				let body;
				try {
					body = fs.readFileSync(full);
					JSON.parse(body.toString('utf8'));
				} catch (err) {
					errors.push(`${rel} is not parseable JSON: ${err.message}`);
					continue;
				}
				const expected = entry.sha256;
				if (typeof expected === 'string' && /^[a-f0-9]{64}$/.test(expected)) {
					const actual = crypto.createHash('sha256').update(body).digest('hex');
					if (actual !== expected) {
						errors.push(
							`${rel} sha256 mismatch: expected ${expected}, got ${actual}`,
						);
					}
				} else {
					errors.push(`${flowsIndexRel} entry for ${file} missing sha256`);
				}
			}
		}
	}
}

const headersPath = path.join(dist, '_headers');
if (!fs.existsSync(headersPath)) {
	errors.push('missing _headers');
} else {
	const headers = fs.readFileSync(headersPath, 'utf8');
	if (!headers.includes('/flows/*')) {
		errors.push('_headers missing /flows/* rule');
	}
	if (!headers.includes('Access-Control-Allow-Origin: *')) {
		errors.push('_headers missing Access-Control-Allow-Origin: * for flows');
	}
	if (!/Access-Control-Allow-Methods:\s*GET,\s*HEAD,\s*OPTIONS/.test(headers)) {
		errors.push('_headers missing Access-Control-Allow-Methods for flows');
	}
}

// /flows/ must stay out of the sitemap (JSON catalogs, not pages)
if (sitemapFiles.length) {
	const sitemapText = sitemapFiles
		.map((file) => fs.readFileSync(file, 'utf8'))
		.join('\n');
	if (/https:\/\/fannyflows\.dev\/flows\//i.test(sitemapText)) {
		errors.push('sitemap must not list /flows/ URLs');
	}
}

// Marketing pages: no em dashes; no letter glued to http(s)
const marketingHtmlRels = [
	'index.html',
	'web/index.html',
	'compare/index.html',
	'compare/maestro/index.html',
	'compare/appium/index.html',
	'compare/demo-tools/index.html',
	'guides/flutter-e2e-testing/index.html',
	'llms.txt',
	'llms-full.txt',
];
for (const rel of marketingHtmlRels) {
	const full = path.join(dist, rel);
	if (!fs.existsSync(full)) {
		errors.push(`missing marketing output ${rel}`);
		continue;
	}
	const html = fs.readFileSync(full, 'utf8');
	if (html.includes('\u2014')) {
		errors.push(`${rel} contains an em dash (U+2014)`);
	}
	if (/[A-Za-z]https?:\/\//.test(html)) {
		errors.push(`${rel} has a letter immediately before http(s) (e.g. athttps)`);
	}
}

// Published schema must match Fanny's spec/schema/1.0.json bytes and $id.
{
	const publishedPath = path.join(dist, 'schema/1.0.json');
	const sourceCandidates = [
		path.join(vendorRoot, 'spec/schema/1.0.json'),
		process.env.FANNY_SPEC
			? path.join(process.env.FANNY_SPEC, 'schema/1.0.json')
			: null,
		process.env.FANNY_CHECKOUT
			? path.join(process.env.FANNY_CHECKOUT, 'spec/schema/1.0.json')
			: null,
	].filter(Boolean);

	if (!fs.existsSync(publishedPath)) {
		errors.push('missing schema/1.0.json');
	} else {
		const published = fs.readFileSync(publishedPath);
		let parsed;
		try {
			parsed = JSON.parse(published.toString('utf8'));
		} catch (err) {
			errors.push(`schema/1.0.json is not parseable JSON: ${err.message}`);
			parsed = null;
		}
		if (parsed && parsed.$id !== PUBLISHED_SCHEMA_ID) {
			errors.push(
				`schema/1.0.json $id must be ${PUBLISHED_SCHEMA_ID}, got ${JSON.stringify(parsed.$id)}`,
			);
		}
		const sourcePath = sourceCandidates.find((p) => fs.existsSync(p));
		if (!sourcePath) {
			errors.push(
				'cannot find Fanny spec/schema/1.0.json under .vendor/fanny or FANNY_* env paths',
			);
		} else {
			const source = fs.readFileSync(sourcePath);
			if (!published.equals(source)) {
				errors.push(
					`schema/1.0.json is not byte-identical to Fanny source at ${sourcePath}`,
				);
			}
		}
	}
}

// Landing hero JSON example must match Flow Format 1.0 (ported from fanny tests).
{
	const landingSrc = path.join(websiteRoot, 'src/pages/index.astro');
	const schemaPath = path.join(dist, 'schema/1.0.json');
	if (!fs.existsSync(landingSrc)) {
		errors.push('missing src/pages/index.astro');
	} else if (fs.existsSync(schemaPath)) {
		const astro = fs.readFileSync(landingSrc, 'utf8');
		const match = /const signInFlowJson = `([\s\S]*?)`;/.exec(astro);
		if (!match) {
			errors.push(
				'landing src/pages/index.astro must define const signInFlowJson = `…`;',
			);
		} else {
			try {
				const catalog = JSON.parse(match[1]);
				const schema = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
				const catalogErrors = validateFlowCatalog(schema, catalog, 'signInFlowJson');
				for (const e of catalogErrors) errors.push(e);
			} catch (err) {
				errors.push(`landing signInFlowJson invalid: ${err.message}`);
			}
		}
	}
}

// build-sources.json must record resolved SHAs
{
	const buildSourcesPath = path.join(dist, 'build-sources.json');
	if (fs.existsSync(buildSourcesPath)) {
		try {
			const meta = JSON.parse(fs.readFileSync(buildSourcesPath, 'utf8'));
			if (!meta?.demos?.fanny?.sha || !meta?.demos?.['fanny-web']?.sha) {
				errors.push('build-sources.json missing demo SHAs');
			}
			if (meta?.docs?.mode === 'fetch' && !meta?.docs?.sha) {
				errors.push('build-sources.json missing docs SHA for fetch mode');
			}
		} catch (err) {
			errors.push(`build-sources.json is not parseable: ${err.message}`);
		}
	}
}

if (errors.length) {
	console.error('verify-dist: FAILED');
	for (const e of errors) console.error(`  - ${e}`);
	process.exit(1);
}

console.log('verify-dist: OK');
console.log(`  checked ${requiredFiles.length} required outputs`);
console.log(
	`  scanned ${walkHtml(dist).length} HTML files for /docs/, /spec/, and /demo/web/ links`,
);
console.log(
	'  landing SEO: title Fanny Flows, H1, canonical, JSON-LD, robots, llms, OG image, Fanny Web links',
);
console.log('  /web/ SEO: title, description, canonical, JSON-LD');
console.log(
	'  demo/web SEO: title, description, canonical, OG/Twitter, lang, noscript (no intro)',
);
console.log(
	'  compare/guide SEO: /compare/, /compare/maestro/, /compare/appium/, /compare/demo-tools/, /guides/flutter-e2e-testing/',
);
console.log(
	'  sitemap: /web/, /demo/, /demo/web/, /compare/, /compare/maestro/, /compare/appium/, /compare/demo-tools/, /guides/flutter-e2e-testing/',
);
console.log(
	'  flows: field-desk/v1/index.json + referenced catalogs (sha256), _headers CORS',
);
console.log(
	'  marketing copy: no em dash; no letter glued to http(s) on landing/web/compare/guides/llms',
);
console.log(
	'  schema: byte-identical to Fanny spec/schema/1.0.json; $id https://fannyflows.dev/schema/1.0.json',
);
console.log('  landing signInFlowJson matches Flow Format 1.0');
console.log('  demos: demo/index.html and demo/web/index.html present');

/**
 * Minimal Flow Format catalog check (required fields + step shape).
 * @param {Record<string, unknown>} schema
 * @param {unknown} value
 * @param {string} label
 * @returns {string[]}
 */
function validateFlowCatalog(schema, value, label) {
	const out = [];
	if (!value || typeof value !== 'object' || Array.isArray(value)) {
		out.push(`${label}: expected an object`);
		return out;
	}
	const required = schema.required || [];
	for (const key of required) {
		if (!(key in value)) out.push(`${label}: missing required "${key}"`);
	}
	const flows = value.flows;
	if (!Array.isArray(flows) || !flows.length) {
		out.push(`${label}: missing non-empty flows[]`);
		return out;
	}
	const flowDef = schema.$defs?.flow;
	const stepDef = schema.$defs?.step;
	for (let i = 0; i < flows.length; i += 1) {
		const flow = flows[i];
		const flowPath = `${label}.flows[${i}]`;
		if (!flow || typeof flow !== 'object') {
			out.push(`${flowPath}: expected an object`);
			continue;
		}
		for (const key of flowDef?.required || []) {
			if (!(key in flow)) out.push(`${flowPath}: missing required "${key}"`);
		}
		const steps = flow.steps;
		if (!Array.isArray(steps) || !steps.length) {
			out.push(`${flowPath}: missing non-empty steps[]`);
			continue;
		}
		for (let j = 0; j < steps.length; j += 1) {
			const step = steps[j];
			const stepPath = `${flowPath}.steps[${j}]`;
			if (!step || typeof step !== 'object') {
				out.push(`${stepPath}: expected an object`);
				continue;
			}
			for (const key of stepDef?.required || []) {
				if (!(key in step)) out.push(`${stepPath}: missing required "${key}"`);
			}
		}
	}
	return out;
}
