# Changelog

## Unreleased

- Authenticate and retry GitHub fetches during the site build; fall back to
  git when the REST API rate-limits the runner.
- Remove the install command box from the landing hero; keep the two hero
  buttons and leave install steps in the quick start docs.
- Standalone website repo: fetch Fanny `doc/` and `spec/` at build time, pin
  demo SHAs in `sources.json`, build both demos in CI (with cache), and add a
  gated Cloudflare Pages deploy.
