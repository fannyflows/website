# Changelog

## Unreleased

- Remove the install command box from the landing hero; keep the two hero
  buttons and leave install steps in the quick start docs.
- Standalone website repo: fetch Fanny `doc/` and `spec/` at build time, pin
  demo SHAs in `sources.json`, build both demos in CI (with cache), and add a
  gated Cloudflare Pages deploy.
