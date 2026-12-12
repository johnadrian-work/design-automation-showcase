import { readFileSync, readdirSync } from 'node:fs';
const dir = new URL('../tokens/', import.meta.url);
const master = JSON.parse(readFileSync(new URL('design-tokens.json', dir)));
const walk = (root, path) => path.split('.').reduce((o, key) => o?.[key], root);
export function resolve(value, local, depth = 0) {
  if (typeof value !== 'string' || !/^\{[\w.$-]+\}$/.test(value)) return value;
  if (depth > 10) throw new Error('Unresolved token reference');
  const path = value.slice(1, -1);
  return resolve(walk(local, path) ?? walk(master, path), local, depth + 1);
}
export function skins() {
  return readdirSync(dir).filter(f => /^tokens-.*\.json$/.test(f)).sort().map(file => {
    const token = JSON.parse(readFileSync(new URL(file, dir)));
    // Chronicle has a local semantic contract; other brands override master themes.
    const theme = { ...master.themes.dark, ...(token.semantic?.dark || {}), ...token.themes?.dark };
    if (token.$brand === 'Chronicle') {
      Object.assign(theme, { bg: token.semantic.background, text: token.semantic.foreground, textMuted: token.semantic.foregroundMuted, primary: token.semantic.primary, primaryFg: master.color.white });
    }
    return { slug: file.slice(7, -5), name: token.$brand,
      colors: Object.fromEntries(['bg', 'surface', 'text', 'textMuted', 'primary', 'primaryFg', 'borderStrong'].map(key => [key, resolve(theme[key], token)])) };
  });
}
export const sizes = [[1080, 1080], [1200, 628], [300, 250]];
export const copy = { headline: 'Make room for ideas.', subline: 'One system. Every format.', cta: 'Explore ideas' };
export function banner(skin, width, height, content = copy) {
  const small = width === 300;
  const pad = small ? 22 : 64;
  const text = (role, value, x, y, size, boxWidth, boxHeight, foreground, background) =>
    ({ role, value, x, y, size, boxWidth, boxHeight, foreground, background });
  const c = skin.colors;
  return { id: `${skin.slug}-${width}x${height}`, brand: skin.name, width, height, background: c.bg,
    button: { x: pad, y: height - pad - (small ? 36 : 64), width: small ? 156 : 280, height: small ? 36 : 64, fill: c.primary },
    texts: [
      text('wordmark', skin.name, pad, pad, small ? 16 : 28, width - 2 * pad, small ? 22 : 36, c.text, c.bg),
      text('headline', content.headline, pad, small ? 76 : height * .38, small ? 19 : 68, width - 2 * pad, small ? 30 : 88, c.text, c.bg),
      text('subline', content.subline, pad, small ? 120 : height * .38 + 110, small ? 14 : 32, width - 2 * pad, small ? 22 : 44, c.textMuted, c.bg),
      text('cta', content.cta, pad + (small ? 16 : 28), height - pad - (small ? 27 : 45), small ? 14 : 26, small ? 124 : 224, small ? 20 : 36, c.primaryFg, c.primary)
    ] };
}
export const escapeXML = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const color = value => {
  if (typeof value !== 'string' || !/^#[0-9a-f]{6}$/i.test(value)) throw new Error(`Invalid colour: ${value}`);
  return escapeXML(value);
};
const number = value => {
  if (!Number.isFinite(value)) throw new Error(`Invalid number: ${value}`);
  return escapeXML(value);
};
export function svg(b) {
  const r = b.button;
  // Validate layout fields even when they are used only by QA.
  for (const t of b.texts) {
    for (const key of ['x', 'y', 'size', 'boxWidth', 'boxHeight']) number(t[key]);
    color(t.background);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${number(b.width)}" height="${number(b.height)}" viewBox="0 0 ${number(b.width)} ${number(b.height)}" role="img" aria-labelledby="title"><title id="title">${escapeXML(b.brand)} — ${escapeXML(b.texts[1].value)}</title>
<rect width="100%" height="100%" fill="${color(b.background)}"/>
<rect x="${number(r.x)}" y="${number(r.y)}" width="${number(r.width)}" height="${number(r.height)}" rx="6" fill="${color(r.fill)}"/>
${b.texts.map(t => `<text data-role="${escapeXML(t.role)}" x="${number(t.x)}" y="${number(t.y)}" dominant-baseline="hanging" font-family="monospace" font-size="${number(t.size)}" fill="${color(t.foreground)}">${escapeXML(t.value)}</text>`).join('\n')}
</svg>\n`;
}
