import { mkdirSync, writeFileSync } from 'node:fs';
import { skins, sizes, banner, svg } from './assets.mjs';
const out = new URL('../dist/banners/', import.meta.url);
mkdirSync(out, { recursive: true });
const brands = skins();
const banners = brands.flatMap(skin => sizes.map(([w, h]) => banner(skin, w, h)));
for (const b of banners) {
  writeFileSync(new URL(`${b.id}.svg`, out), svg(b));
}
writeFileSync(new URL('manifest.json', out), JSON.stringify(banners, null, 2) + '\n');
