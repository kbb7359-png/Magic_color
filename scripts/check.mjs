import { readFile, readdir, stat } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';

async function lint(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const name = `${directory}/${entry.name}`;
    if (entry.isDirectory()) await lint(name);
    else if (/\.[cm]?js$/.test(name)) {
      const { status, error } = spawnSync(process.execPath, ['--check', name], { stdio: 'inherit' });
      assert.equal(status, 0, error?.message || name);
    }
  }
}

for (const directory of ['src', 'scripts', 'art', 'tests']) await lint(directory);
const manifest = JSON.parse(await readFile('dist/manifest.webmanifest', 'utf8'));
const { version, cachedFiles } = JSON.parse(await readFile('dist/build.json', 'utf8'));
const sw = await readFile('dist/sw.js', 'utf8');
const files = JSON.parse(sw.split('\n')[1].slice(14, -1));
const html = await readFile('dist/index.html', 'utf8');
assert.equal(manifest.name, 'Magic Color');
assert.equal(manifest.short_name, 'Magic Color');
assert.equal(manifest.scope, './');
assert.equal(manifest.start_url, './');
assert.equal(manifest.display, 'standalone');
assert.equal(manifest.orientation, 'portrait');
assert.ok(manifest.icons.some(icon => icon.purpose === 'maskable'));
assert.ok(html.includes('viewport-fit=cover') && html.includes('apple-touch-icon'));
assert.match(version, /^[a-f0-9]{16}$/);
assert.equal(files.length, cachedFiles);
for (const root of ['https://example.test/magic_color/', 'https://example.test/Magic_color/']) {
  for (const path of ['index.html', 'fonts/fraunces.woff2', 'icons/apple-180.png', 'catalog.json', ...manifest.icons.map(icon => icon.src.slice(2)), ...files]) {
    const url = new URL(path, root);
    assert.ok(url.href.startsWith(root));
    assert.ok(files.includes(path));
    assert.ok((await stat(`dist/${path}`)).isFile());
  }
}
for (const icon of manifest.icons) {
  const png = await readFile(`dist/${icon.src}`);
  const [width, height] = icon.sizes.split('x').map(Number);
  assert.equal(png.readUInt32BE(16), width);
  assert.equal(png.readUInt32BE(20), height);
}
console.log(`Syntaxe, manifeste, icônes et ${files.length} ressources vérifiés sous les deux casses du chemin Pages.`);
