#!/usr/bin/env node
// figma-data.mjs — extract the exact token values that seed the Figma library.
// Pure Node, zero deps. Run: `npm run figma` (writes dist/figma-data.json).
//
// Output shape (consumed by the Figma Variables build via the Figma MCP `use_figma`):
//   { prims:  [[ "cobalt/500", "#004494" ], ...],          // → Primitives collection (1 mode)
//     scale:  { spacing:[["4",16],...], radius:[["md",10],...] }, // → Scale collection (1 mode)
//     brands: { vatra: { name, sem:{ background, accent, ... } }, ... } } // → Brand collection (1 mode per brand)
//
// Re-run this whenever tokens change, then update the Figma variables to match (see docs/FIGMA.md § Re-sync).

import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const TOK = join(dirname(fileURLToPath(import.meta.url)), "..", "tokens");
const master = JSON.parse(readFileSync(join(TOK, "design-tokens.json"), "utf8"));
let local = null;
const walk = (root, p) => p.split(".").reduce((o, k) => o?.[k], root);
const at = (p) => walk(local, p) ?? walk(master, p);
const resolve = (v, d = 0) =>
  typeof v === "string" && /^\{[\w.$-]+\}$/.test(v) && d < 10 ? resolve(at(v.slice(1, -1)), d + 1) : v;

// Primitives: every hex leaf in the master color scales
const prims = [];
for (const [group, scale] of Object.entries(master.color)) {
  if (group.startsWith("$") || typeof scale !== "object") continue;
  for (const [step, val] of Object.entries(scale)) {
    if (step.startsWith("$")) continue;
    const hex = resolve(val);
    if (typeof hex === "string" && /^#[0-9A-Fa-f]{6}$/.test(hex)) prims.push([`${group}/${step}`, hex]);
  }
}

// Brand semantic layer — the universal subset used as Brand-collection modes
const KEYS = ["background", "backgroundSecondary", "foreground", "foregroundMuted",
  "accent", "accentHover", "border", "ring", "success", "warning", "error"];
const brands = {};
for (const f of readdirSync(TOK).filter((f) => f.startsWith("tokens-"))) {
  const t = JSON.parse(readFileSync(join(TOK, f), "utf8"));
  const slug = f.replace(/^tokens-/, "").replace(/\.json$/, "");
  local = t;
  const sem = t.semantic || {};
  const out = {};
  for (const k of KEYS) {
    let v = sem[k];
    if (v == null && k === "backgroundSecondary") v = sem.surface2; // Ferma uses surface* names
    if (v != null) { const r = resolve(v); if (typeof r === "string") out[k] = r; }
  }
  if (Object.keys(out).length) brands[slug] = { name: t.$brand, sem: out };
}

const num = (v) => parseInt(v) || 0;
const scale = {
  spacing: Object.entries(master.spacing).map(([k, v]) => [k, num(v)]),
  radius: Object.entries(master.radius).map(([k, v]) => [k, num(v)]),
};

process.stdout.write(JSON.stringify({ prims, scale, brands }, null, 2) + "\n");
