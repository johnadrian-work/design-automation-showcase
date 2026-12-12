#!/usr/bin/env node
// build-css.mjs — compile tokens/*.json into consumable CSS custom properties + a Tailwind preset.
// Pure Node, zero dependencies. Run: `node build/build-css.mjs` (or `npm run build`).
//
// Output (dist/):
//   culterio.css          global layer — master scales as :root --ct-*
//   brands/<brand>.css    semantic layer — one brand's --brand-* on :root (swap file = re-skin)
//   brands.css            all brands as [data-brand="<name>"] blocks (:root defaults to Culterio.)
//   tailwind-preset.cjs   Tailwind theme mapping utilities to the CSS vars

import { readFileSync, writeFileSync, mkdirSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const TOK = join(ROOT, "tokens");
const DIST = join(ROOT, "dist");
const master = JSON.parse(readFileSync(join(TOK, "design-tokens.json"), "utf8"));
const VERSION = master.$version;

// ---- reference resolution ({color.violet.500} -> #8B5CF6, recursive) ----
// The brand file being built is looked up first (its own color ramps, e.g. Chronicle), then the master.
let LOCAL = null;
const walk = (path, root) => path.split(".").reduce((o, k) => (o == null ? undefined : o[k]), root);
function at(path) {
  const hit = LOCAL ? walk(path, LOCAL) : undefined;
  return hit !== undefined ? hit : walk(path, master);
}
function resolve(v, depth = 0) {
  if (typeof v === "string" && /^\{[\w.$-]+\}$/.test(v) && depth < 10) {
    return resolve(at(v.slice(1, -1)), depth + 1);
  }
  return v;
}
const kebab = (s) => String(s).replace(/([a-z0-9])([A-Z])/g, "$1-$2").replace(/_/g, "-").toLowerCase();
const isColorKey = (k) => !k.startsWith("$");

// ---- font stack from a families ref or literal name ----
function fontStack(val) {
  const r = resolve(val);
  const name = r && typeof r === "object" ? r.name : r;
  const mono = name === "JetBrains Mono";
  return `'${name}', ${mono ? "ui-monospace, monospace" : "system-ui, -apple-system, sans-serif"}`;
}

// ---- GLOBAL LAYER: master scales -> --ct-* ----
function globalVars() {
  const L = [];
  for (const [group, scale] of Object.entries(master.color)) {
    if (group.startsWith("$")) continue;
    if (typeof scale !== "object") { L.push(`  --ct-${kebab(group)}: ${scale};`); continue; }
    for (const [step, val] of Object.entries(scale)) {
      if (isColorKey(step)) L.push(`  --ct-${kebab(group)}-${kebab(step)}: ${resolve(val)};`);
    }
  }
  for (const [k, v] of Object.entries(master.spacing)) L.push(`  --ct-space-${k}: ${v};`);
  for (const [k, v] of Object.entries(master.radius)) if (!k.startsWith("$")) L.push(`  --ct-radius-${kebab(k)}: ${v};`);
  for (const [k, v] of Object.entries(master.shadow)) if (!k.startsWith("$")) L.push(`  --ct-shadow-${kebab(k)}: ${v};`);
  for (const role of ["display", "heading", "body", "mono"]) L.push(`  --ct-font-${role}: ${fontStack(master.typography.families[role])};`);
  for (const [k, v] of Object.entries(master.typography.scale || {})) L.push(`  --ct-text-${kebab(k)}: ${typeof v === "object" ? v.size || v.value : v};`);
  for (const [k, v] of Object.entries(master.typography.lineHeight || {})) L.push(`  --ct-leading-${kebab(k)}: ${v};`);
  for (const [k, v] of Object.entries(master.typography.weight || {})) L.push(`  --ct-weight-${kebab(k)}: ${v};`);
  for (const [k, st] of Object.entries(master.typography.styles || {})) {
    if (k.startsWith("$")) continue;
    for (const [p, v] of Object.entries(st)) L.push(`  --ct-type-${kebab(k)}-${kebab(p)}: ${v};`);
  }
  for (const [k, v] of Object.entries(master.typography.letterSpacing || {})) L.push(`  --ct-tracking-${kebab(k)}: ${v};`);
  for (const [k, v] of Object.entries(master.motion.duration || {})) L.push(`  --ct-duration-${kebab(k)}: ${v};`);
  for (const [k, v] of Object.entries(master.motion.easing || {})) L.push(`  --ct-ease-${kebab(k)}: ${v};`);
  for (const [k, v] of Object.entries(master.layout?.maxWidth || {})) L.push(`  --ct-max-${kebab(k)}: ${v};`);
  for (const [k, v] of Object.entries(master.zIndex || {})) L.push(`  --ct-z-${kebab(k)}: ${v};`);
  return L;
}

// ---- THEME LAYER: semantic contract -> --ct-<role> (bg, surface, text, primary, chart-1, shadow-md …) ----
function themeVars(theme, source = master.themes?.[theme] || {}) {
  const L = [];
  const emit = (prefix, o) => {
    for (const [k, raw] of Object.entries(o)) {
      if (k.startsWith("$")) continue;
      const name = prefix ? `${prefix}-${kebab(k)}` : kebab(k);
      if (raw && typeof raw === "object") { emit(name, raw); continue; }
      L.push(`  --ct-${name}: ${resolve(raw)};`);
    }
  };
  emit("", source);
  return L;
}

// Brand skins: a brand overrides only some roles (primary, accent, ring, a few chart series) of the contract.
// Works whether data-brand and data-theme sit on the same element or on nested ones (any depth, any order).
function brandThemeCss() {
  const out = [];
  for (const f of readdirSync(TOK).filter((x) => x.startsWith("tokens-") && x.endsWith(".json"))) {
    const tok = JSON.parse(readFileSync(join(TOK, f), "utf8"));
    const slug = f.replace(/^tokens-/, "").replace(/\.json$/, "");
    const th = tok.themes;
    if (!th?.light && !th?.dark) continue;
    LOCAL = tok;
    const b = `[data-brand="${slug}"]`;
    // @scope proximity: the nearest data-theme wins (same element > parent > html), whatever the source order.
    // Unscoped `${b}` = dark default (contract canon) when no ancestor sets a theme.
    const dark = themeVars("dark", th.dark ?? {}).join("\n");
    out.push(`${b} {\n${dark}\n}`);
    out.push(`@scope ([data-theme="dark"]) {\n:scope${b},\n:where(${b}) :scope,\n${b} {\n${dark}\n}\n}`);
    if (th.light) out.push(`@scope ([data-theme="light"]) {\n:scope${b},\n:where(${b}) :scope,\n${b} {\n${themeVars("light", th.light).join("\n")}\n}\n}`);
    LOCAL = null;
  }
  return out.length ? `\n/* Brand skins — only the roles a brand changes (its signature). */\n${out.join("\n\n")}\n` : "";
}

// ---- SEMANTIC LAYER: one brand -> --brand-* (flattens nested objects one level) ----
// Skips product-domain sub-objects (e.g. Ferma's crop statusColors) — brand CSS is brand tokens, not app state.
function semanticVars(obj) {
  const L = [];
  const emit = (prefix, o) => {
    for (const [k, raw] of Object.entries(o)) {
      if (k.startsWith("$")) continue;
      const v = resolve(raw);
      if (v && typeof v === "object") { emit(`${prefix}-${kebab(k)}`, v); continue; }
      L.push(`  --${prefix}-${kebab(k)}: ${v};`);
    }
  };
  emit("brand", obj);
  return L;
}
function typographyVars(tok) {
  const L = [];
  if (!tok.typography) return L;
  for (const role of ["display", "heading", "body", "mono"]) {
    if (tok.typography[role]) L.push(`  --brand-font-${role}: ${fontStack(tok.typography[role])};`);
  }
  if (tok.typography.stack) L.push(`  --brand-font: ${tok.typography.stack};`);
  return L;
}
// Per-brand radius override (Ferma's sanctioned 4/6/8/12 scale) — emitted as --brand-radius-*.
function radiusVars(tok) {
  if (!tok.radius) return [];
  return Object.entries(tok.radius)
    .filter(([k]) => !k.startsWith("$"))
    .map(([k, v]) => `  --brand-radius-${kebab(k)}: ${v};`);
}
// Returns { light: [...vars], dark: [...vars]|null } — dark is present only for multi-theme brands (John Adrian).
// Brand-local color ramps (only brands that define their own, e.g. Chronicle) -> --brand-color-<group>-<step>.
function colorVars(tok) {
  const L = [];
  for (const [group, scale] of Object.entries(tok.color || {})) {
    if (group.startsWith("$") || typeof scale !== "object") continue;
    for (const [step, val] of Object.entries(scale)) {
      if (isColorKey(step)) L.push(`  --brand-color-${kebab(group)}-${kebab(step)}: ${resolve(val)};`);
    }
  }
  return L;
}
function brandVars(tok) {
  LOCAL = tok;
  const light = [...colorVars(tok), ...(tok.semantic ? semanticVars(tok.semantic) : []), ...typographyVars(tok), ...radiusVars(tok)];
  const dark = tok.darkVariant ? semanticVars(tok.darkVariant) : null;
  return { light, dark };
}

// ---- write ----
mkdirSync(join(DIST, "brands"), { recursive: true });
const banner = (extra = "") => `/* Culterio. Brand System — generated from tokens/ · v${VERSION}\n   DO NOT EDIT — run: node build/build-css.mjs${extra ? "\n   " + extra : ""} */\n`;

const themeCss = master.themes
  ? `\n/* Semantic contract — dark is canonical (:root), light on [data-theme="light"]. Works on any subtree. */\n` +
    `:root,\n[data-theme="dark"] {\n${themeVars("dark").join("\n")}\n  color-scheme: dark;\n}\n\n[data-theme="light"] {\n${themeVars("light").join("\n")}\n  color-scheme: light;\n}\n`
  : "";
writeFileSync(join(DIST, "culterio.css"), `${banner("Global layer: master scales as --ct-* + semantic themes + brand skins")}\n:root {\n${globalVars().join("\n")}\n}\n${themeCss}${brandThemeCss()}`);

const brandFiles = readdirSync(TOK).filter((f) => f.startsWith("tokens-") && f.endsWith(".json"));
const brands = {};
for (const f of brandFiles) {
  const tok = JSON.parse(readFileSync(join(TOK, f), "utf8"));
  const slug = f.replace(/^tokens-/, "").replace(/\.json$/, "");
  const { light, dark } = brandVars(tok);
  brands[slug] = { name: tok.$brand, light, dark };
  let css = `${banner(`Brand: ${tok.$brand}`)}\n:root {\n${light.join("\n")}\n}\n`;
  if (dark) css += `\n:root[data-theme="dark"] {\n${dark.join("\n")}\n}\n`;
  writeFileSync(join(DIST, "brands", `${slug}.css`), css);
}

// combined: :root = Culterio. default, then [data-brand="x"] blocks (+ dark where a brand ships one)
const combined = [banner("All brands: switch with [data-brand] on <html>/<body>")];
combined.push(`\n:root {\n${brands.culterio.light.join("\n")}\n}\n`);
for (const [slug, b] of Object.entries(brands)) {
  combined.push(`[data-brand="${slug}"] {\n${b.light.join("\n")}\n}\n`);
  if (b.dark) combined.push(`[data-brand="${slug}"][data-theme="dark"] {\n${b.dark.join("\n")}\n}\n`);
}
writeFileSync(join(DIST, "brands.css"), combined.join("\n"));

// Tailwind preset — utilities resolve to the CSS vars (set by the brand stylesheet)
const preset = `/* Tailwind preset — v${VERSION} · generated. Utilities map to the token CSS vars.
   Load a brand stylesheet (dist/brands/<brand>.css or dist/brands.css) so the vars resolve. */
module.exports = {
  theme: {
    extend: {
      colors: {
        bg: "var(--brand-background)",
        "bg-2": "var(--brand-background-secondary)",
        ink: "var(--brand-foreground)",
        "ink-muted": "var(--brand-foreground-muted)",
        accent: { DEFAULT: "var(--brand-accent)", hover: "var(--brand-accent-hover)" },
        border: "var(--brand-border)",
        ring: "var(--brand-ring)",
        success: "var(--brand-success)",
        warning: "var(--brand-warning)",
        error: "var(--brand-error)",
      },
      fontFamily: {
        display: ["var(--brand-font-display)"],
        sans: ["var(--brand-font-body)"],
        mono: ["var(--brand-font-mono)"],
      },
      borderRadius: { xs: "var(--ct-radius-xs)", sm: "var(--ct-radius-sm)", md: "var(--ct-radius-md)", lg: "var(--ct-radius-lg)", xl: "var(--ct-radius-xl)", "2xl": "var(--ct-radius-2xl)", "3xl": "var(--ct-radius-3xl)" },
      boxShadow: { xs: "var(--ct-shadow-xs)", sm: "var(--ct-shadow-sm)", md: "var(--ct-shadow-md)", lg: "var(--ct-shadow-lg)", xl: "var(--ct-shadow-xl)" },
      transitionTimingFunction: { DEFAULT: "var(--ct-ease-default)", spring: "var(--ct-ease-spring)" },
    },
  },
};
`;
writeFileSync(join(DIST, "tailwind-preset.cjs"), preset);

console.log(`built v${VERSION}: culterio.css + ${Object.keys(brands).length} brand files + brands.css + tailwind-preset.cjs`);
