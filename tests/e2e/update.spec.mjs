import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { testHost } from './host.mjs';

test('une nouvelle version attend le joueur et conserve la sauvegarde', async ({ context, page, browserName }) => {
  const { version } = JSON.parse(await readFile('dist/build.json', 'utf8'));
  const later = version === '0123456789abcdef' ? '1123456789abcdef' : '0123456789abcdef';
  const baseScript = await readFile('dist/src/build-info.js', 'utf8');
  const hash = value => createHash('sha256').update(value).digest('hex');
  let release = version;
  const server = await testHost('/Magic_color/', (relative, contents) => {
    if (relative === 'src/build-info.js') return baseScript.replace(version, release);
    if (relative === 'sw.js') return contents.toString().replace(version, release).replace(hash(baseScript), hash(baseScript.replace(version, release)));
    return contents;
  });
  const { url } = server;
  try {
    await page.goto(url);
    await expect(page.locator('[data-offline]')).toHaveText('Prêt hors connexion', { timeout: 30000 });
    await page.goto(url + '#dessin/renard');
    await page.getByRole('button', { name: 'Indice', exact: true }).click();
    await page.getByRole('button', { name: 'Repérer et zoomer · 10 pièces' }).click();
    release = later;
    await page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
    await expect.poll(() => page.evaluate(async () => Boolean((await navigator.serviceWorker.getRegistration()).waiting)), { timeout: 30000 }).toBe(true);
    await expect(page.getByRole('heading', { name: 'Le renard de l’aube' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Mettre à jour' })).toHaveCount(0);
    await page.goto(url + '#parametres');
    await expect(page.getByRole('button', { name: 'Appliquer la mise à jour' })).toBeVisible();
    await page.getByRole('button', { name: 'Appliquer la mise à jour' }).click();
    await expect(page.getByRole('button', { name: 'Appliquer la mise à jour' })).toBeHidden();
    await expect(page.getByLabel('90 pièces')).toBeVisible();
    expect(await page.evaluate(async build => (await caches.keys()).some(key => key.endsWith(build)), later)).toBe(true);
    await server.stop();
    if (browserName === 'chromium') await context.setOffline(true);
    await page.reload();
    await expect(page.getByLabel('90 pièces')).toBeVisible();
  } finally {
    await server.stop();
  }
});
