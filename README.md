# Design automation showcase

[![Design automation demo showing the One system. Every format. headline, brand selector, and Chronicle component preview.](.github/assets/hero.png)](https://johnadrian-work.github.io/design-automation-showcase/)

A small, zero-dependency production pipeline turns real Culterio brand tokens into CSS, a Tailwind preset, Figma data, and multi-format SVG banners. The build runs the contrast gate, CSS compilation, banner generation, and banner QA in order. Any failed banner exits 1 before banners are copied to `docs/assets/`.

The static [demo](docs/index.html) lets you switch eight brand skins on one component and inspect all generated banners. It uses local assets and works without a build step. Configure GitHub Pages to serve the repository’s `/docs` directory.

## Run it

Use Node.js 20 or newer with npm. This run used Node.js v24.24.0. No package installation is required.

```sh
npm run build
npm test
npm run qa
npm run figma
```

- `build` runs the original contrast gate first, then compiles CSS and the Tailwind preset, generates banners, and validates them before copying them to `docs/assets/`.
- `test` runs the Node.js test suite and the banner QA command.
- `qa` regenerates every banner, checks it, writes `dist/qa-report.json`, and exits nonzero if any banner fails.
- `figma` writes `dist/figma-data.json`. It does not connect to Figma.

Open `docs/index.html` directly, or serve this directory with any static web server. The demo has no CDN requests or runtime dependencies.

## What it measures

The original gate checks designated text, control, status, focus, and chart pairs in both master themes and participating theme overrides. It preserves the original 4.5:1 text and 3:1 non-text thresholds and exits 1 on failure. Its reported skin count includes the master.

The new pipeline generates 1080×1080, 1200×628, and 300×250 SVGs for each of eight brands. Each contains a headline, subline, CTA, and text wordmark. Banners use merged dark theme tokens; Chronicle uses its local paper semantics. These are illustrative assets, not production campaign claims.

Banner QA checks every text element, including the wordmark, against its actual solid background at a conservative 4.5:1 threshold. It estimates width using a fixed per-character advance table for monospaced text, checks vertical fit and canvas bounds, and verifies emitted SVG content matches its layout manifest. Text uses a system monospace font with a conservative 0.65em advance estimate. A deliberately bad fixture fails both headline fit and contrast.

## Results

![Generated banner grid showing Chronicle and Cuget Pro designs in square, landscape, and display-ad formats.](.github/assets/banner-grid.png)

The following values come from commands run in this repository:

```text
npm run build
672/672 pairs pass WCAG AA across 6 brand skins
built v3.12.0: culterio.css + 8 brand files + brands.css + tailwind-preset.cjs
banners: 24 generated, 24 passed, 0 failed

npm test
tests 9
pass 9
fail 0

npm run qa
banners: 24 generated, 24 passed, 0 failed
```

All three commands exited 0. The compiled token version is 3.12.0; this showcase has its own version, 1.0.0.

## Repository structure

| Path | Purpose |
| --- | --- |
| `tokens/*.json` | Real brand values and reference graphs, with private provenance and addresses removed. |
| `build/build-css.mjs` | Original zero-dependency CSS and Tailwind compiler. |
| `build/contrast.mjs` | Original contrast gate, unchanged. |
| `build/figma-data.mjs` | Legacy Figma extraction with local-reference resolution and empty-map filtering. |
| `build/assets.mjs`, `build/banners.mjs` | Shared layout data, SVG renderer, and demo asset generation. |
| `build/qa-lib.mjs`, `build/qa.mjs` | Contrast and fit checks, CLI report, and failure exit status. |
| `test/` | Nine tests, including a bad banner fixture and a failing-token gate test. |
| `docs/` | Standalone static demo and its local assets. |
| `dist/` | Generated outputs; only `dist/banners/` is retained in version control. |

## Extraction decisions

The CSS compiler and contrast gate preserve their behavior. Token metadata, private source notes, domains, and descriptive internal references were removed; executable token values remain intact.

The Figma export previously failed to resolve Chronicle’s brand-local colour references, producing an empty map. It now resolves local values before master values. Vatra V7 has no legacy semantic map and is excluded from that export. The export contains seven nonempty brands. Both brands remain included in CSS output and banner generation. See [Figma data](docs/FIGMA.md).

Generated CSS, Tailwind configuration, Figma data, and QA reports are ignored because commands reproduce them. Generated banners and their layout manifest are retained for review. The demo keeps copies under `docs/assets/` because a Pages deployment rooted at `/docs` cannot access `../dist/`. Run the build to refresh both locations together.

A framework, bundler, font download, and browser-based QA dependency were rejected to keep the repository portable and transparent. A static script is sufficient for the gallery. Browser inspection complements automated estimates; it does not change them into rendered text measurements.

## How it was built

John Adrian designed the brand system and directed the work; AI coding agents (Claude, Codex) wrote and tested most of the code under his review.

## Limits

- Contrast checks cover specified pairs, not every combination. Passing checks do not certify every possible interface or full WCAG compliance.
- Text fit is an estimate, not a rendered measurement. System font substitution and shaping can change the final appearance.
- Figma variables are applied through the Figma MCP by an agent, and the script only produces the data.
- Wordmarks are text, not outlined logo artwork. The demo uses dark variants except Chronicle and does not demonstrate every available theme.

## Rollback

Revert the showcase change using version control. Regenerate outputs with `npm run build`. No external service or persistent data is changed.

## License

MIT. See [LICENSE](LICENSE).
