import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, mkdtempSync, cpSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { skins, sizes, banner, svg } from '../build/assets.mjs';
import { checkBanner, contrast } from '../build/qa-lib.mjs';
const root = new URL('../', import.meta.url);
test('current tokens pass the original contrast gate', () => {
  const result = spawnSync(process.execPath, ['build/contrast.mjs'], { cwd: root, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /pairs pass WCAG AA/);
});
test('original gate exits 1 for a failing text/background pair', () => {
  const temp = mkdtempSync(new URL('../.test-', import.meta.url));
  try {
    cpSync(new URL('../tokens/', import.meta.url), join(temp, 'tokens'), { recursive: true });
    cpSync(new URL('../build/', import.meta.url), join(temp, 'build'), { recursive: true });
    const path = join(temp, 'tokens/design-tokens.json');
    const t = JSON.parse(readFileSync(path));
    t.themes.dark.text = t.themes.dark.bg;
    writeFileSync(path, JSON.stringify(t));
    const result = spawnSync(process.execPath, [join(temp, 'build/contrast.mjs')], { encoding: 'utf8' });
    assert.equal(result.status, 1);
    assert.match(result.stdout, /FAIL/);
  } finally { rmSync(temp, { recursive: true, force: true }); }
});
test('all brand and size combinations pass banner QA', () => {
  for (const skin of skins()) for (const [w, h] of sizes) {
    const result = checkBanner(banner(skin, w, h));
    assert.equal(result.passed, true, JSON.stringify(result));
  }
});
test('bad fixture fails both text fit and contrast', () => {
  const fixture = JSON.parse(readFileSync(new URL('./fixtures/bad-banner.json', import.meta.url)));
  const b = banner(skins()[0], 300, 250);
  Object.assign(b.texts[1], { value: fixture.headline, foreground: fixture.foreground, background: fixture.background });
  const result = checkBanner(b);
  assert.equal(result.passed, false);
  assert.equal(result.checks[1].fitPass, false);
  assert.equal(result.checks[1].contrastPass, false);
});
test('Figma export has no empty brands or unresolved values', () => {
  const data = JSON.parse(execFileSync(process.execPath, ['build/figma-data.mjs'], { cwd: root }));
  assert.equal(Object.keys(data.brands).length, 7);
  assert.ok(data.brands.chronicle);
  assert.equal(data.brands['vatra-v7'], undefined);
  for (const b of Object.values(data.brands)) {
    assert.ok(Object.keys(b.sem).length > 0);
    for (const v of Object.values(b.sem)) assert.ok(!v.includes('{'));
  }
});
test('contrast math has known black/white and equal-colour results', () => {
  assert.equal(contrast('#000000', '#FFFFFF'), 21);
  assert.equal(contrast('#FFFFFF', '#FFFFFF'), 1);
});

test('SVG rejects invalid colours and non-finite layout values', () => {
  for (const value of ['red', '#fff', '#123456" onload="alert(1)']) {
    const b = banner(skins()[0], 300, 250);
    b.button.fill = value;
    assert.throws(() => svg(b), /Invalid colour/);
  }
  for (const value of [NaN, Infinity, -Infinity, '300']) {
    const b = banner(skins()[0], value, 250);
    assert.throws(() => svg(b), /Invalid number/);
  }
});
test('SVG escapes interpolated text and attribute values', () => {
  const b = banner(skins()[0], 300, 250);
  b.brand = b.texts[1].value = b.texts[0].role = `<&"'>`;
  const output = svg(b);
  assert.ok(output.includes('data-role="&lt;&amp;&quot;&apos;&gt;"'));
  assert.ok(output.includes('&lt;&amp;&quot;&apos;&gt;</text>'));
  assert.ok(output.includes('<title id="title">&lt;&amp;&quot;&apos;&gt;'));
});
test('build rejects failing banners before publishing any demo assets', () => {
  const temp = mkdtempSync(new URL('../.test-', import.meta.url));
  try {
    for (const file of ['build', 'tokens', 'docs', 'package.json']) {
      cpSync(new URL(`../${file}`, import.meta.url), join(temp, file), { recursive: true });
    }
    const asset = join(temp, 'docs/assets/chronicle-300x250.svg');
    writeFileSync(asset, 'previous validated asset');
    const gallery = join(temp, 'docs/assets/gallery.js');
    writeFileSync(gallery, 'previous validated gallery');
    const source = join(temp, 'build/assets.mjs');
    writeFileSync(source, readFileSync(source, 'utf8').replace('Make room for ideas.', 'A'.repeat(200)));
    const result = spawnSync('npm', ['run', 'build'], { cwd: temp, encoding: 'utf8' });
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stdout, /banners: 24 generated, 0 passed, 24 failed/);
    assert.equal(readFileSync(asset, 'utf8'), 'previous validated asset');
    assert.equal(readFileSync(gallery, 'utf8'), 'previous validated gallery');
  } finally { rmSync(temp, { recursive: true, force: true }); }
});
