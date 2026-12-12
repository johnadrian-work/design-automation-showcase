'use strict';
const { brands, banners } = window.showcase;
const select = document.querySelector('#brand');
for (const brand of brands) {
  const option = document.createElement('option');
  option.value = brand.slug;
  option.textContent = brand.name;
  select.append(option);
}
function update() {
  const brand = brands.find(b => b.slug === select.value);
  const c = brand.colors;
  const card = document.querySelector('#preview');
  for (const [key, value] of Object.entries({ bg: c.bg, text: c.text, muted: c.textMuted, primary: c.primary, 'primary-fg': c.primaryFg })) card.style.setProperty(`--${key}`, value);
  card.dataset.brand = brand.slug;
  document.querySelector('#wordmark').textContent = brand.name;
}
select.addEventListener('change', update);
update();
const gallery = document.querySelector('#gallery');
for (const brand of brands) {
  const group = document.createElement('section');
  group.className = 'brand-group';
  const title = document.createElement('h3');
  title.textContent = brand.name;
  group.append(title);
  const grid = document.createElement('div');
  grid.className = 'asset-grid';
  for (const asset of banners.filter(b => b.brand === brand.name)) {
    const figure = document.createElement('figure');
    const link = document.createElement('a');
    link.href = `assets/${asset.id}.svg`;
    const image = document.createElement('img');
    image.src = link.href;
    image.alt = `${brand.name}: Make room for ideas. One system. Every format. Explore ideas.`;
    image.width = asset.width;
    image.height = asset.height;
    image.loading = 'lazy';
    link.append(image);
    const caption = document.createElement('figcaption');
    caption.textContent = `${asset.width} × ${asset.height} · Open SVG`;
    figure.append(link, caption);
    grid.append(figure);
  }
  group.append(grid);
  gallery.append(group);
}
