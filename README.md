# Fanny Flows website

Public site for [Fanny Flows](https://fannyflows.dev/), built with
[Astro](https://astro.build/) and [Starlight](https://starlight.astro.build/).

Documentation Markdown and the Flow Format schema come from the public
[`fannyflows/fanny`](https://github.com/fannyflows/fanny) repository at build
time. Demos are built from the SHAs pinned in `sources.json`:

- Flutter live demo (`/demo/`) from `fanny` `example/`
- Fanny Web Field desk demo (`/demo/web/`) from `fanny-web` via
  `npm run build:demo`

## Build locally

Requirements: Node.js 22+, and Flutter stable for the `/demo/` app.

```bash
npm ci
node scripts/build-web-demo.mjs   # writes public/demo/web/
npm run build                     # Astro site (includes the web demo)
node scripts/build-flutter-demo.mjs
npm run verify
```

Or in one go after `npm ci`:

```bash
npm run build:demo
npm run verify
```

By default the docs sync fetches `doc/` and `spec/` from fanny `main` into
`.vendor/fanny/` (gitignored). For local edits against a checkout:

```bash
export FANNY_CHECKOUT=/path/to/fanny
# optional: export FANNY_WEB_CHECKOUT=/path/to/fanny-web
npm run build:demo
```

You can also set `FANNY_DOC` and `FANNY_SPEC` to the two folders, or pin the
docs fetch with `FANNY_SHA`.

Demo builds are cached under `.vendor/cache/` by pinned SHA and SDK version
(Node major for fanny-web, Flutter framework revision for the Flutter demo).
Set `SKIP_DEMO_CACHE=1` to rebuild.

`npm run verify` fails if `dist/demo/index.html` or `dist/demo/web/index.html`
is missing, and checks that `/schema/1.0.json` matches Fanny's
`spec/schema/1.0.json` (including
`$id` `https://fannyflows.dev/schema/1.0.json`).

Resolved source SHAs are written to `dist/build-sources.json`.

## Deploys

GitHub Actions workflow `.github/workflows/deploy.yml` builds the site on:

- push to `main`
- `workflow_dispatch`
- `repository_dispatch` with type `docs-updated`
- a daily schedule

It deploys to the Cloudflare Pages project `fannyflows` **only** when the
repository variable `DEPLOY_PRODUCTION` is set to `true`. Otherwise it builds,
verifies, and uploads `dist` as an artifact.

When `DEPLOY_PRODUCTION` is `true`, the workflow also requires the
`CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` secrets and fails if either
is missing.

## License

Apache License 2.0. See [LICENSE](LICENSE).
