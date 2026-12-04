import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { newSave, paint, recordUnlocks } from '../../src/core/progress.js';
import { testHost } from './host.mjs';

const catalog = JSON.parse(await readFile('public/catalog.json', 'utf8'));
const first = JSON.parse(await readFile('public/levels/renard.json', 'utf8'));
const percent = page => page.locator('[data-game-percent]');
const button = (page, name) => page.getByRole('button', { name, exact: true });

async function screen(page, info, name) {
  const path = info.outputPath(`${name}.png`);
  await page.screenshot({ path, animations: 'disabled' });
  await info.attach(name, { path, contentType: 'image/png' });
}

async function position(page, zone) {
  return page.locator('.drawing-plane').evaluate((plane, { x, y }) => {
    const point = plane.ownerSVGElement.createSVGPoint();
    point.x = x;
    point.y = y;
    const p = point.matrixTransform(plane.getScreenCTM());
    return { x: p.x, y: p.y, zone: document.elementFromPoint(p.x, p.y)?.closest('[data-zone]')?.dataset.zone };
  }, zone);
}

async function clickZone(page, zone) {
  const point = await position(page, zone);
  expect(point.zone).toBe(zone.id);
  await page.mouse.click(point.x, point.y);
}

async function restore(page, save, root = './') {
  await page.goto(root + '#parametres');
  await page.locator('#import-file').setInputFiles({ name: 'magic-color.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(save)) });
  await button(page, 'Restaurer').click();
  await expect(page.getByRole('status')).toContainText('Sauvegarde restaurée');
}

test('menus, filtres, installation et écran compact en rotation', async ({ page }, info) => {
  const failures = [];
  page.on('pageerror', error => failures.push(error.message));
  await page.goto('./');
  await expect(page.getByRole('heading', { name: /Un peu de magie/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Continuer', exact: true })).toBeDisabled();
  await expect(page.locator('.hero-print img')).toHaveJSProperty('complete', true);
  await screen(page, info, '01-accueil');
  await button(page, 'Installer Magic Color').click();
  await expect(page.getByRole('dialog')).toContainText('Sur l’écran d’accueil');
  await screen(page, info, '11-installation');
  await button(page, 'Fermer').click();
  await page.getByRole('navigation').getByRole('link', { name: 'Bibliothèque' }).click();
  await expect(page.locator('.tile')).toHaveCount(50);
  await screen(page, info, '02-bibliotheque');
  await page.getByRole('combobox', { name: 'Catégorie', exact: true }).selectOption('oceans');
  await expect(page.locator('.tile')).toHaveCount(5);
  await page.getByRole('combobox', { name: 'Difficulté', exact: true }).selectOption('4');
  await expect(page.locator('.tile')).toHaveCount(1);
  await page.getByRole('combobox', { name: 'Progression', exact: true }).selectOption('locked');
  await expect(page.locator('.tile')).toHaveCount(1);
  await page.getByLabel('Aperçu au trait').check();
  await expect(page.locator('.tile img')).toHaveAttribute('src', /-line\.svg/);
  await page.locator('.tile').click();
  await expect(page.getByText('Termine encore', { exact: false })).toBeVisible();
  await page.goto('./#dessin/renard');
  await expect(page.locator('[data-zone]')).toHaveCount(18);
  await screen(page, info, '03-decouverte');
  const viewport = page.viewportSize();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
  await page.setViewportSize({ width: viewport.height, height: viewport.width });
  await expect(button(page, 'Recentrer')).toBeInViewport();
  await expect(page.locator('.swatch').first()).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.height);
  expect(failures).toEqual([]);
});

test('coloriage, mauvais numéro, zoom, gestes, indices et réouverture', async ({ page, context, browserName }, info) => {
  await page.goto('./#dessin/renard');
  await expect(percent(page)).toHaveText('0 %');
  const firstColor = Number(await page.locator('[data-color][aria-pressed=true]').getAttribute('data-color'));
  const wrong = first.zones.find(zone => zone.c !== firstColor);
  const right = first.zones.find(zone => zone.c === firstColor);
  await clickZone(page, wrong);
  await expect(percent(page)).toHaveText('0 %');
  await expect(page.getByRole('status')).toContainText('Cette zone correspond');
  const p = await position(page, right);
  await page.touchscreen.tap(p.x, p.y);
  await expect(percent(page)).toHaveText('6 %');
  await expect(page.locator(`[data-number="${right.id}"]`)).toHaveAttribute('hidden', '');
  await screen(page, info, '06-partiellement-colorie');
  await button(page, 'Zoom').click();
  const plane = page.locator('.drawing-plane');
  const start = await plane.getAttribute('transform');
  const geometry = await page.locator('.canvas').boundingBox();
  await page.mouse.move(geometry.x + geometry.width / 2, geometry.y + geometry.height / 2);
  await page.mouse.down();
  await page.mouse.move(geometry.x + geometry.width / 2 - 35, geometry.y + geometry.height / 2 + 40, { steps: 4 });
  await page.mouse.up();
  await expect(plane).not.toHaveAttribute('transform', start);
  await expect(percent(page)).toHaveText('6 %');
  await button(page, 'Recentrer').click();
  await expect(page.locator('.canvas')).toHaveAttribute('data-zoom', '1.00');
  if (browserName === 'chromium') {
    const client = await context.newCDPSession(page);
    const x = Math.round(geometry.x + geometry.width / 2);
    const y = Math.round(geometry.y + geometry.height / 2);
    const fingers = span => [{ x: x - span, y, id: 1 }, { x: x + span, y, id: 2 }];
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: fingers(31) });
    await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: fingers(76) });
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(page.locator('.canvas')).not.toHaveAttribute('data-zoom', '1.00');
    await expect(percent(page)).toHaveText('6 %');
    await button(page, 'Recentrer').click();
    for (let i = 0; i < 2; i++) {
      await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    }
    await expect(page.locator('.canvas')).not.toHaveAttribute('data-zoom', '1.00');
    await expect(percent(page)).toHaveText('6 %');
  }
  await button(page, 'Indice').click();
  await button(page, 'Repérer et zoomer · 10 pièces').click();
  await expect(page.locator('.hint-marker')).toBeVisible();
  await expect(page.getByRole('status')).toContainText('10 pièces');
  await button(page, 'Indice').click();
  await button(page, 'Repérer gratuitement').click();
  await expect(page.getByRole('status')).toContainText('gratuitement');
  await button(page, 'Paramètres du jeu').click();
  await page.getByRole('dialog').getByRole('link', { name: 'Paramètres' }).click();
  await expect(page.getByRole('link', { name: 'Revenir au dessin' })).toBeVisible();
  await page.getByRole('link', { name: 'Revenir au dessin' }).click();
  await expect(percent(page)).toHaveText('6 %');
  await page.close();
  const reopened = await context.newPage();
  await reopened.goto('./');
  await reopened.getByRole('link', { name: 'Continuer', exact: true }).click();
  await expect(percent(reopened)).toHaveText('6 %');
});

test('victoire, galerie, PNG, sauvegarde externe et réinitialisations', async ({ page }, info) => {
  await page.goto('./#dessin/renard');
  await expect(percent(page)).toHaveText('0 %');
  for (const zone of first.zones) {
    const palette = page.locator(`[data-color="${zone.c}"]`);
    if (await palette.getAttribute('aria-pressed') !== 'true') await palette.click();
    await clickZone(page, zone);
  }
  await expect(page.getByRole('heading', { name: 'Œuvre terminée !' })).toBeVisible();
  await expect(page.getByText('+25 pièces', { exact: true })).toBeVisible();
  await expect(page.getByText('+50 XP', { exact: true })).toBeVisible();
  await expect(page.getByText('1 nouvelle illustration déverrouillée', { exact: false })).toBeVisible();
  await expect(page.locator('.replay-layer')).toBeHidden();
  await screen(page, info, '07-victoire');
  await button(page, 'Revoir l’animation').click();
  await expect(page.locator('.replay-layer')).toBeVisible();
  await expect(page.locator('.replay-layer')).toBeHidden();
  const png = page.waitForEvent('download');
  await button(page, 'Exporter le PNG').click();
  expect((await png).suggestedFilename()).toBe('magic-color-renard.png');
  await page.getByRole('link', { name: 'Ma galerie', exact: true }).click();
  await expect(page.locator('.tile')).toHaveCount(1);
  await screen(page, info, '08-galerie');
  await page.getByRole('combobox', { name: 'Tri', exact: true }).selectOption('category');
  await page.getByRole('combobox', { name: 'Catégorie', exact: true }).selectOption('animaux');
  await page.locator('.tile').click();
  await expect(page.getByRole('heading', { name: 'Le renard de l’aube' })).toBeVisible();
  await button(page, 'Plein écran').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Zoom', exact: true }).click();
  await expect(page.locator('.full-art-canvas')).toHaveAttribute('data-zoom', '1.90');
  await button(page, 'Fermer').click();
  await button(page, 'Zoom').click();
  await expect(page.locator('.art-canvas')).toHaveAttribute('data-zoom', '1.90');
  await button(page, 'Recentrer').click();
  await page.getByRole('navigation').getByRole('link', { name: 'Statistiques' }).click();
  await expect(page.getByText('Première œuvre')).toBeVisible();
  await expect(page.locator('.badges .unlocked').first()).toBeVisible();
  await screen(page, info, '09-statistiques');
  await page.getByRole('navigation').getByRole('link', { name: 'Réglages' }).click();
  await page.getByLabel('Musique', { exact: true }).check();
  await page.getByLabel('Sons', { exact: true }).uncheck();
  await page.getByLabel('Réduire les animations', { exact: true }).check();
  await page.getByLabel('Volume', { exact: true }).fill('0.4');
  await screen(page, info, '10-parametres');
  const save = page.waitForEvent('download');
  await button(page, 'Exporter la sauvegarde').click();
  const saved = await save;
  expect(saved.suggestedFilename()).toBe('magic-color-sauvegarde.json');
  const data = JSON.parse(await readFile(await saved.path(), 'utf8'));
  expect(data.drawings.renard.painted).toHaveLength(18);
  expect(data.settings.volume).toBe(.4);
  await button(page, 'Réinitialiser toute la progression').click();
  await button(page, 'Poursuivre').click();
  await button(page, 'Tout effacer').click();
  await expect(page.getByLabel('100 pièces')).toBeVisible();
  await restore(page, data);
  await page.goto('./#oeuvre/renard');
  await button(page, 'Réinitialiser ce dessin').click();
  await button(page, 'Recommencer').click();
  await expect(percent(page)).toHaveText('0 %');
});

test('illustrations complexes, fonctionnement hors connexion et toutes les ressources', async ({ page, context, browserName }, info) => {
  const fixture = newSave();
  for (const metadata of catalog.levels.slice(0, 30)) {
    const level = JSON.parse(await readFile(`public/levels/${metadata.id}.json`, 'utf8'));
    for (const zone of level.zones) paint(fixture, catalog, level, zone, zone.c);
  }
  recordUnlocks(fixture, catalog);
  delete fixture.drawings.tigre;
  const server = await testHost('/magic_color/');
  const { url } = server;
  const remote = [];
  context.on('request', request => {
    if (request.url().startsWith('http') && !request.url().startsWith(url)) remote.push(request.url());
  });
  try {
  await restore(page, fixture, url);
  await expect(page.locator('[data-offline]')).toHaveText('Prêt hors connexion', { timeout: 30000 });
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller?.state)).toBe('activated');
  await server.stop();
  if (browserName === 'chromium') await context.setOffline(true);
  await page.goto(url + '#dessin/loup');
  await expect(page.locator('[data-zone]')).toHaveCount(91);
  const verify = await page.evaluate(async () => {
    const keys = await caches.keys();
    const cache = await caches.open(keys.find(key => key.startsWith('magic-color:')));
    const data = await (await cache.match(new URL('catalog.json', location.href))).json();
    const entries = await Promise.all(data.levels.map(async ({ id, total }) => {
      const file = await fetch(`./levels/${id}.json`).then(response => response.json());
      const art = await fetch(`./thumbnails/${id}.svg`);
      const line = await fetch(`./thumbnails/${id}-line.svg`);
      return file.zones.length === total && art.ok && line.ok;
    }));
    return entries.every(Boolean) && entries.length === 50;
  });
  expect(verify).toBe(true);
  await page.goto(url + '#dessin/tigre');
  await expect(page.locator('[data-zone]')).toHaveCount(55);
  await screen(page, info, '04-intermediaire');
  await page.goto(url + '#dessin/champignons');
  await expect(page.locator('[data-zone]')).toHaveCount(135);
  await screen(page, info, '05-expert');
  expect(remote).toEqual([]);
  } finally {
    await server.stop();
  }
});
