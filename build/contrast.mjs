#!/usr/bin/env node
// contrast.mjs — WCAG 2.2 AA check on designated pairs in tokens/design-tokens.json and tokens/tokens-*.json themes.
// Text 4.5:1 · non-text (fills, borders of controls, focus ring, chart series) 3:1.
// Exit 1 if any pair fails. Run: `npm run build`.

import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const master = JSON.parse(readFileSync(join(ROOT, "tokens/design-tokens.json"), "utf8"));

// Brand file first (its own ramps), then the master — same rule as build-css.mjs.
let LOCAL = null;
const walkIn = (path, root) => path.split(".").reduce((o, k) => (o == null ? undefined : o[k]), root);
const walk = (path) => { const hit = LOCAL ? walkIn(path, LOCAL) : undefined; return hit !== undefined ? hit : walkIn(path, master); };
function resolve(v, depth = 0) {
  if (typeof v === "string" && /^\{[\w.$-]+\}$/.test(v) && depth < 10) return resolve(walk(v.slice(1, -1)), depth + 1);
  return v;
}
// master theme + a brand's overrides (one level deep for chart/shadow)
function merged(theme, brand) {
  const base = master.themes[theme];
  const over = brand?.themes?.[theme] || {};
  const out = { ...base, ...over };
  for (const k of ["chart", "shadow"]) if (over[k]) out[k] = { ...base[k], ...over[k] };
  return out;
}
const BRANDS = [["master", null], ...readdirSync(join(ROOT, "tokens"))
  .filter((f) => f.startsWith("tokens-") && f.endsWith(".json"))
  .map((f) => [f.slice(7, -5), JSON.parse(readFileSync(join(ROOT, "tokens", f), "utf8"))])
  .filter(([, b]) => b.themes?.light || b.themes?.dark)];

function luminance(hex) {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) throw new Error(`not a #RRGGBB colour: ${hex}`);
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(m[1].slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const ratio = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const SURFACES = ["bg", "surface", "surfaceRaised", "surfaceSunken", "surfaceHover"];
const TEXT = 4.5, UI = 3;
const STATUS = ["success", "warning", "danger", "info"];
const CHART = ["1", "2", "3", "4", "5", "6", "7", "mono-1", "mono-2", "mono-3"];

// [foreground, background, minimum, why]
function pairs() {
  const P = [];
  for (const fg of ["text", "textMuted", "textSubtle", "primaryText"]) for (const bg of SURFACES) P.push([fg, bg, TEXT, "text on surface"]);
  P.push(["primaryText", "primarySoft", TEXT, "soft badge text"]);
  for (const bg of ["primary", "primaryHover"]) P.push(["primaryFg", bg, TEXT, "label on primary button"]);
  for (const bg of ["accent", "accentHover"]) P.push(["accentFg", bg, TEXT, "label on accent fill"]);
  P.push(["textInverse", "text", TEXT, "inverse button"]);
  for (const s of STATUS) {
    P.push([`${s}Fg`, `${s}Soft`, TEXT, "status badge / alert text"]);
    P.push([`${s}Fg`, "surface", TEXT, "status text on surface"]);
    P.push([s, "surface", UI, "status icon / dot"]);
  }
  P.push(["danger", "bg", UI, "invalid field border"]);
  for (const bg of ["surface", "bg"]) {
    P.push(["borderStrong", bg, UI, "form control boundary"]);
    P.push(["ring", bg, UI, "focus ring"]);
    P.push(["primary", bg, UI, "primary fill vs page"]);
  }
  for (const c of CHART) P.push([`chart.${c}`, "surface", UI, "chart series"]);
  P.push(["chart.axis", "surface", TEXT, "chart axis labels (text)"]);
  return P;
}

let fails = 0, total = 0;
for (const [name, brand] of BRANDS) for (const theme of ["dark", "light"]) {
  LOCAL = brand;
  const t = merged(theme, brand);
  const get = (k) => resolve(k.split(".").reduce((o, x) => o?.[x], t));
  console.log(`\n${name} · ${theme}`);
  for (const [fg, bg, min, why] of pairs()) {
    total++;
    const r = ratio(get(fg), get(bg));
    const ok = r >= min;
    if (!ok) fails++;
    if (!ok || process.argv.includes("--all")) {
      console.log(`  ${ok ? "ok  " : "FAIL"} ${r.toFixed(2).padStart(5)} ≥ ${min}  ${fg} ${get(fg)} on ${bg} ${get(bg)}  (${why})`);
    }
  }
}
console.log(`\n${total - fails}/${total} pairs pass WCAG AA across ${BRANDS.length} brand skins${fails ? ` — ${fails} FAIL` : ""}`);
process.exit(fails ? 1 : 0);
