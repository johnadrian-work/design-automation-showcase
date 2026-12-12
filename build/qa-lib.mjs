// A fixed advance table for the deliberately monospaced SVG text, in em units.
// A 0.65em advance includes a margin above the usual 0.60em monospace width.
export const advances = Object.fromEntries(Array.from({ length: 95 }, (_, i) => [String.fromCharCode(i + 32), 0.65]));
export const estimateWidth = (value, size) => [...value].reduce((sum, char) => sum + (advances[char] ?? 1), 0) * size;
export function contrast(a, b) {
  const luminance = hex => {
    if (!/^#[a-f\d]{6}$/i.test(hex)) throw new Error(`Invalid colour: ${hex}`);
    const c = hex.slice(1).match(/../g).map(v => parseInt(v, 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
    return c[0] * .2126 + c[1] * .7152 + c[2] * .0722;
  };
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + .05) / (Math.min(x, y) + .05);
}
export function checkBanner(b) {
  const checks = b.texts.map(t => {
    const ratio = contrast(t.foreground, t.background);
    const width = estimateWidth(t.value, t.size);
    // All text uses the stricter normal-text AA threshold, including large headlines.
    return { role: t.role, contrast: ratio, estimatedWidth: width,
      contrastPass: ratio >= 4.5,
      fitPass: width <= t.boxWidth && t.size * 1.2 <= t.boxHeight && t.x >= 0 && t.y >= 0 && t.x + t.boxWidth <= b.width && t.y + t.boxHeight <= b.height };
  });
  return { id: b.id, passed: checks.every(c => c.contrastPass && c.fitPass), checks };
}
