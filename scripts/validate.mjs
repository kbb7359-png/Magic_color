import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { contains, measure, WIDTH } from './geometry.mjs';
import { isUnlocked, newSave, paint, percent, useHint } from '../src/core/progress.js';

const catalog = JSON.parse(await readFile('public/catalog.json', 'utf8'));
const ids = new Set();
const compositions = new Set();
const state = newSave();
state.pieces = 0;
const table = [];

assert.ok(catalog.levels.length >= 50 && catalog.levels.length <= 100);
assert.ok(catalog.levels.filter(level => level.unlock === 0).length >= catalog.levels.length * .2);
for (const level of catalog.levels) {
  const { id, title, total, difficulty, category } = level;
  assert.match(id, /^[a-z][a-z-]+$/);
  assert.ok(catalog.categories.some(item => item.id === category), id);
  assert.ok(!ids.has(id), `Identifiant dupliqué : ${id}`);
  ids.add(id);
  const data = JSON.parse(await readFile(`public/levels/${id}.json`, 'utf8'));
  const { palette, zones } = data;
  assert.deepEqual([data.id, data.title, data.category, data.difficulty], [id, title, category, difficulty]);
  const composition = createHash('sha256').update(zones.slice(-8).map(zone => zone.d).sort().join('')).digest('hex');
  assert.ok(!compositions.has(composition), `Composition dupliquée : ${id}`);
  compositions.add(composition);
  assert.equal(zones.length, total, id);
  assert.equal(new Set(zones.map(zone => zone.id)).size, total, id);
  const rank = catalog.difficulties[difficulty];
  assert.ok(total >= rank.min && total <= rank.max, id);
  assert.ok(palette.every(color => /^#[0-9a-f]{6}$/i.test(color)), id);
  assert.equal(new Set(palette).size, palette.length, id);
  assert.ok(new Set(zones.map(zone => zone.c)).size >= 5, id);
  const { bounds, pixels } = measure(zones);
  let minimum = Infinity;
  for (const [i, zone] of zones.entries()) {
    const surface = bounds[i];
    assert.match(zone.id, /^z[1-9]\d{0,3}$/);
    assert.ok(Number.isInteger(zone.c) && zone.c >= 1 && zone.c <= palette.length, id);
    assert.ok(surface.area >= 20 && surface.visible >= 20 && surface.radius >= 3, `${id}/${zone.id} inaccessible`);
    assert.ok(surface.visible / surface.area >= .025, `${id}/${zone.id} presque entièrement masquée`);
    assert.ok(contains(surface.points, zone.x, zone.y), `${id}/${zone.id} numéro à l’extérieur`);
    assert.equal(pixels[Math.floor(zone.y) * WIDTH + Math.floor(zone.x)], i + 1, `${id}/${zone.id} numéro masqué`);
    assert.deepEqual([zone.x, zone.y, zone.r], [surface.x, surface.y, surface.radius]);
    minimum = Math.min(minimum, surface.radius);
  }
  for (const variant of ['', '-line']) {
    const svg = await readFile(`public/thumbnails/${id}${variant}.svg`, 'utf8');
    assert.equal((svg.match(/<path /g) || []).length, total, id);
    assert.ok(svg.includes('viewBox="0 0 400 440"'));
  }
  assert.ok(isUnlocked(state, level), `Progression bloquée à ${id}`);
  state.pieces = 0;
  assert.equal(useHint(state, data, zones[0].c, true).paid, false);
  let reward;
  for (const zone of zones) {
    assert.equal(paint(state, catalog, data, zone, 0).painted, false);
    const result = paint(state, catalog, data, zone, zone.c);
    assert.equal(result.painted, true, `${id}/${zone.id}`);
    reward = result.reward;
  }
  assert.equal(percent(state, level), 100, id);
  assert.equal(reward.coins, rank.coins);
  assert.equal(reward.xp, rank.xp);
  assert.equal(paint(state, catalog, data, zones[0], zones[0].c).painted, false);
  table.push(`| ${title} | ${catalog.categories.find(item => item.id === category).title} | ${rank.title} | ${total} | ${minimum} | 100 % |`);
}

for (const category of catalog.categories) assert.equal(catalog.levels.filter(item => item.category === category.id).length, catalog.levels.length / catalog.categories.length);
for (const [i] of catalog.difficulties.entries()) assert.equal(catalog.levels.filter(item => item.difficulty === i).length, catalog.levels.length / catalog.difficulties.length);
assert.equal(state.unlocked.length, catalog.levels.length);
assert.equal(Object.keys(state.awards).length, catalog.levels.length);
assert.ok(Object.keys(state.achievements).length >= 20);
const report = `# Validation des illustrations

${state.zonesPainted} zones validées et ${catalog.levels.length} dessins terminés par simulation. ${state.earned} pièces gagnées et ${state.xp} XP cumulés. La simulation ramène le solde à zéro avant chaque dessin et vérifie que l’aide gratuite et les déblocages restent accessibles.

Le rayon est mesuré dans le SVG de référence par rapport au bord visible le plus proche. La mesure tient compte de l’ordre des tracés. Les couches superposées sont autorisées si chaque zone conserve un point intérieur visible et une surface tactile au zoom. La planche permet de contrôler les compositions et les palettes à l’œil.

| Illustration | Catégorie | Difficulté | Zones | Rayon minimal (unités SVG) | Résolution |
|---|---|---|---:|---:|---:|
${table.join('\n')}
`;
await writeFile('docs/validation-niveaux.md', report);
console.log(`${catalog.levels.length} illustrations · ${state.zonesPainted} zones valides · économie résolue avec solde à zéro avant chaque dessin.`);
