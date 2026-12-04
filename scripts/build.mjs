import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const dist = process.env.MAGIC_DIST || 'dist';
if (!/^dist(?:-[a-z0-9-]+)?$/.test(dist)) throw new Error('Dossier de compilation invalide.');
await rm(dist, { recursive: true, force: true });
await mkdir(dist);
for (const path of ['index.html', 'src', 'public']) {
  await cp(path, path === 'public' ? dist : `${dist}/${path}`, { recursive: true, filter: path => !path.endsWith('worker.js') });
}
await cp('docs/planche.html', `${dist}/planche.html`);
const sheet = `${dist}/planche.html`;
await writeFile(sheet, (await readFile(sheet, 'utf8')).replaceAll('../public/', './'));
await writeFile(`${dist}/.nojekyll`, '');

async function walk(dir, base = '') {
  const paths = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const name = base + entry.name;
    if (entry.isDirectory()) paths.push(...await walk(`${dir}/${entry.name}`, `${name}/`));
    else if (!entry.name.startsWith('.')) paths.push(name);
  }
  return paths;
}

const files = (await walk(dist)).sort();
const hash = createHash('sha256');
const digest = value => createHash('sha256').update(value).digest('hex');
const integrity = {};
let size = 0;
for (const path of files) {
  const contents = await readFile(`${dist}/${path}`);
  hash.update(path).update(contents);
  integrity[path] = digest(contents);
  size += contents.length;
}
const worker = await readFile('src/pwa/worker.js', 'utf8');
const version = hash.update(worker).digest('hex').slice(0, 16);
const versionScript = `export const BUILD_ID = '${version}';\n`;
await writeFile(`${dist}/src/build-info.js`, versionScript);
files.push('src/build-info.js');
integrity['src/build-info.js'] = digest(versionScript);
size += Buffer.byteLength(versionScript);
await writeFile(`${dist}/sw.js`, `const VERSION = '${version}';\nconst FILES = ${JSON.stringify(files)};\nconst SCRIPT = 'sw.js';\nconst INTEGRITY = ${JSON.stringify(integrity)};\n${worker}`);
await writeFile(`${dist}/build.json`, JSON.stringify({ version, cachedFiles: files.length }) + '\n');
console.log(`Magic Color · ${version} · ${files.length} fichiers hors connexion · ${(size / 1024 / 1024).toFixed(2)} Mio`);
