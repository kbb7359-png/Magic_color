import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { achievements, drawingFor, isUnlocked, newSave, paint, percent, resetDrawing, useHint, validateSave, validateZoneIds } from '../../src/core/progress.js';

const catalog = JSON.parse(await readFile('public/catalog.json', 'utf8'));
const first = catalog.levels[0];
const level = JSON.parse(await readFile(`public/levels/${first.id}.json`, 'utf8'));
const solve = (state, drawing = level) => drawing.zones.reduce((_, zone) => paint(state, catalog, drawing, zone, zone.c, 1000), null);

test('une seule couleur et une seule action par zone', () => {
  const state = newSave();
  const [zone] = level.zones;
  assert.equal(paint(state, catalog, level, zone, 0).painted, false);
  assert.equal(paint(state, catalog, level, zone, zone.c).painted, true);
  assert.equal(paint(state, catalog, level, zone, zone.c).painted, false);
  assert.equal(state.zonesPainted, 1);
  assert.equal(percent(state, first), 6);
});

test('victoire, déblocage, succès et récompense unique après effacement individuel', () => {
  const state = newSave();
  assert.equal(isUnlocked(state, catalog.levels[20]), false);
  assert.deepEqual(solve(state).reward.unlocked.at(-1), catalog.levels[20].id);
  assert.equal(isUnlocked(state, catalog.levels[20]), true);
  assert.equal(state.pieces, 125);
  assert.ok(state.achievements.first);
  resetDrawing(state, level.id);
  assert.equal(percent(state, first), 0);
  assert.equal(solve(state).reward.coins, 0);
  assert.equal(state.pieces, 125);
  assert.equal(state.xp, 50);
  assert.ok(achievements(state, catalog).length >= 20);
});

test('l’aide gratuite reste disponible au dernier jeton', () => {
  const state = newSave();
  state.pieces = 10;
  assert.equal(useHint(state, level, 1, true).paid, true);
  assert.equal(state.pieces, 0);
  assert.equal(useHint(state, level, 1, true).paid, false);
  assert.equal(useHint(state, level, 1, false).paid, false);
  assert.equal(state.hints, 1);
  solve(state);
  assert.equal(useHint(state, level, 1, false), null);
});

test('export, restauration et migration conservent les zones et l’ordre de révélation', async () => {
  const state = newSave();
  solve(state);
  state.settings.music = true;
  const raw = JSON.parse(JSON.stringify(state));
  const result = await validateZoneIds(validateSave(raw, catalog), async () => level);
  assert.deepEqual(result, state);
  assert.equal(validateSave({ ...raw, version: 0 }, catalog).version, 1);
});

test('sauvegardes corrompues, futures ou avec zones inconnues rejetées', async () => {
  const state = newSave();
  assert.throws(() => validateSave({ ...state, version: 2 }, catalog), /incompatible/);
  assert.throws(() => validateSave({ ...state, pieces: -1 }, catalog), /Compteur/);
  drawingFor(state, level.id).painted.push('z444');
  await assert.rejects(() => validateZoneIds(validateSave(state, catalog), async () => level), /Zone inconnue/);
  drawingFor(state, level.id).painted.push('z444');
  assert.throws(() => validateSave(state, catalog), /Dessin/);
});
