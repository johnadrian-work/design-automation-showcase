import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { checkBanner } from './qa-lib.mjs';
import { svg, skins, sizes } from './assets.mjs';
if (!process.argv.includes('--no-generate')) await import('./banners.mjs');
const dir = new URL('../dist/banners/', import.meta.url);
const banners = JSON.parse(readFileSync(new URL('manifest.json', dir)));
const results = banners.map(b => {
  const result = checkBanner(b);
  // Check the emitted asset, rather than trusting only its manifest.
  result.assetMatches = readFileSync(new URL(`${b.id}.svg`, dir), 'utf8') === svg(b);
  result.passed &&= result.assetMatches;
  return result;
});
const passed = results.filter(r => r.passed).length;
const report = { generated: banners.length, passed, failed: banners.length - passed, results };
writeFileSync(new URL('../dist/qa-report.json', import.meta.url), JSON.stringify(report, null, 2) + '\n');
console.log(`banners: ${report.generated} generated, ${passed} passed, ${report.failed} failed`);
if (report.failed || banners.length !== skins().length * sizes.length) process.exitCode = 1;
else {
  const assets = new URL('../docs/assets/', import.meta.url);
  mkdirSync(assets, { recursive: true });
  for (const b of banners) copyFileSync(new URL(`${b.id}.svg`, dir), new URL(`${b.id}.svg`, assets));
  // A classic script keeps the demo usable over file:// and a Pages subpath.
  const brands = skins();
  writeFileSync(new URL('gallery.js', assets), `window.showcase = ${JSON.stringify({ brands, banners: banners.map(({id, brand, width, height}) => ({id, brand, width, height})) })};\n`);
}
