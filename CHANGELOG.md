# Changelog

All notable changes to this project will be documented in this file.

## [1.0.1] - 2026-12-08

### Changed
- Bumped package version and CDN examples to `v1.0.1`.

## [1.0.0] - 2026-12-08

### Added
- Modular source architecture in `src/` (`constants.js`, `utils.js`, `Climate.js`, and `src/climates/*`) with zero-dependency build script (`scripts/build.mjs`).
- Distribution bundles: `Climate.js` (UMD/global), `dist/climate-engine.js`, `dist/climate-engine.mjs` (ES Modules), and `dist/climate-engine.min.js`.
- Full TypeScript declarations in `Climate.d.ts` and npm metadata in `package.json`.
- Smooth crossfade transition between climates (`transitionDuration` constructor option and `setTransitionDuration(ms)`).
- Self-managed animation loop helpers `start()` and `stop()`.
- Lifecycle cleanup methods `destroy()` and `dispose()`.
- Automated unit test suite (`tests/climate.test.mjs`), project linter (`scripts/lint.mjs`), `.editorconfig`, `.prettierrc.json`, `.gitignore`, and GitHub Actions CI workflow.
- Per-climate `<meta name="theme-color">` updates in the interactive demo (`docs/`).

### Fixed
- `getWindRule("daily")` now normalizes `"daily"` to `"sunny"`, returning `{ mode: "none" }`.
- Updated all repository URLs, CDN links, page titles, and demo eyebrow branding from `Web-Climate-Engine` / `Atmosphere Engine` to `climate-engine` / `Climate Engine`.
- Replaced deprecated `document.write` fallback in `docs/index.html` with a Promise-based CDN loader.
- Added `webkitfullscreenchange` listener and `document.webkitFullscreenElement` check in `docs/main.js` for older Safari browsers.
- Removed unused translation keys from `docs/i18n.js`.
