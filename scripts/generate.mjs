import { mkdir, writeFile } from 'node:fs/promises';
import { categories, difficulty } from '../art/atlas.mjs';
import { mount, scene } from '../art/compose.mjs';
import { measure } from './geometry.mjs';
import { icons } from './icons.mjs';

await Promise.all(['levels', 'thumbnails', 'icons'].map(dir => mkdir(`public/${dir}`, { recursive: true })));
await mkdir('docs', { recursive: true });

const catalog = [];
for (const rank of difficulty) {
  for (const [variant, category] of categories.entries()) {
    const work = category.works[rank.index];
    const shapes = scene(work.drawing);
    const geometry = [...mount(Math.max(4, rank.target - shapes.length), rank.index, variant + rank.index * 10), ...shapes];
    const { bounds } = measure(geometry);
    const zones = geometry.flatMap(({ c, d }, i) => {
      const { x, y, radius, visible, area } = bounds[i];
      if (radius < 3 || visible < 20) {
        console.warn(`${work.id} · tracé ${i + 1} fusionné avec sa surface voisine (rayon ${radius}, aire ${visible}/${area})`);
        return [];
      }
      return [{ id: `z${i + 1}`, c: c + 1, d, x, y, r: radius }];
    });
    // Measure again because an omitted shape can reveal part of the zone beneath it.
    const visible = measure(zones).bounds;
    zones.forEach((zone, i) => Object.assign(zone, { x: visible[i].x, y: visible[i].y, r: visible[i].radius }));
    const level = { id: work.id, title: work.title, category: category.id, difficulty: rank.index, palette: work.palette, zones };
    const thumbnail = (colored) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 440"><rect width="400" height="440" fill="${colored ? work.palette[0] : '#f8f2ed'}"/><g stroke="${colored ? '#f8eee0' : '#63546a'}" stroke-width="${colored ? '1.4' : '1.2'}" stroke-linejoin="round">${zones.map(({ c, d }) => `<path fill="${colored ? work.palette[c - 1] : '#fffaf3'}" d="${d}"/>`).join('')}</g></svg>`;
    await Promise.all([
      writeFile(`public/levels/${work.id}.json`, JSON.stringify(level) + '\n'),
      writeFile(`public/thumbnails/${work.id}.svg`, thumbnail(true)),
      writeFile(`public/thumbnails/${work.id}-line.svg`, thumbnail(false)),
    ]);
    catalog.push({ id: work.id, title: work.title, category: category.id, difficulty: rank.index, total: zones.length, unlock: Math.max(0, catalog.length - 19), color: work.palette[0] });
  }
}

await writeFile('public/catalog.json', JSON.stringify({
  categories: categories.map(({ id, title }) => ({ id, title })),
  difficulties: difficulty.map(({ title, coins, xp, min, max }) => ({ title, coins, xp, min, max })),
  levels: catalog,
}, null, 2) + '\n');

await writeFile('docs/planche.html', `<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Magic Color · Atlas</title><style>body{margin:2rem;color:#322443;background:#fcf5ee;font:16px system-ui}section{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:1rem}figure{margin:0;padding:12px;background:white;border-radius:12px}img{width:50%;vertical-align:middle;border-radius:5px}figcaption{margin-top:8px}h2{margin-top:2rem}</style><h1>Magic Color · Atlas illustré</h1>${difficulty.map(rank => `<h2>${rank.title}</h2><section>${catalog.filter(level => level.difficulty === rank.index).map(level => `<figure><img alt="En couleurs" src="../public/thumbnails/${level.id}.svg"><img alt="Au trait" src="../public/thumbnails/${level.id}-line.svg"><figcaption>${level.title} · ${level.total} zones</figcaption></figure>`).join('')}</section>`).join('')}</html>`);
await icons();
console.log(`${catalog.length} compositions et ${catalog.reduce((sum, level) => sum + level.total, 0)} zones générées.`);
