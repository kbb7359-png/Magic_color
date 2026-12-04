import { APP_VERSION, HINT_COST, newSave, isUnlocked, percent, completeLevels, playOrder, nextLevel, drawingFor, recordUnlocks, resetDrawing, useHint, paint, validateSave, validateZoneIds, updateAchievements } from './core/progress.js';
import { makeStorage } from './storage/save.js';
import { soundStudio } from './audio/sound.js';
import { createBoard, makePNG } from './game/board.js';
import { asset, lifecycle, standalone } from './pwa/client.js';
import { icon, logo, button, routeButton, bar, thumbnail, navigation } from './components/ui.js';
import { tile, library, gallery, statistics, settings } from './screens/collections.js';

const app = document.querySelector('#app');
const dialog = document.querySelector('#modal');
const toast = document.querySelector('#notice');
const filters = { category: '', difficulty: '', status: '', outline: false, galleryCategory: '', gallerySort: 'date' };
const requests = new Map();
const reducedSystem = matchMedia('(prefers-reduced-motion: reduce)');
let state;
let catalog;
let storage;
let audio;
let pwa;
let board;
let active;
let renderId = 0;
let toastId;
let settingsReturn;
let victory;
let replay;
let replaySequence = 0;
let gameSince = 0;
let confirmAction;
let lastHint;
let fullBoard;

function notify(message) {
  clearTimeout(toastId);
  toast.textContent = message;
  toast.classList.add('visible');
  toastId = setTimeout(() => toast.classList.remove('visible'), 3600);
}

function persist(options) {
  return storage.save(state, options).catch(() => notify('Impossible d’enregistrer. Exporte une copie depuis les paramètres.'));
}

function getLevel(id) {
  if (!requests.has(id)) {
    requests.set(id, fetch(asset(`levels/${id}.json`)).then(response => {
      if (!response.ok) throw new Error('Dessin indisponible.');
      return response.json();
    }).catch(error => {
      requests.delete(id);
      throw error;
    }));
  }
  return requests.get(id);
}

const getRoute = () => (location.hash.slice(1) || 'accueil').split('/');
function go(route) {
  if (location.hash === `#${route}`) void render();
  else location.hash = route;
}

function onPwa(status) {
  document.querySelectorAll('[data-offline]').forEach(node => {
    if (node.textContent !== status.offline) node.textContent = status.offline;
  });
  document.querySelectorAll('[data-offline-progress]').forEach(node => {
    if (status.progress === null) node.removeAttribute('value');
    else node.value = status.progress;
  });
  const [route] = getRoute();
  document.querySelectorAll('.update-control').forEach(node => { node.hidden = !status.update || route === 'dessin'; });
  const banner = document.querySelector('.update-banner');
  if (banner) banner.hidden = !status.update || route === 'dessin';
}

function shell(content, screen) {
  const header = `<header class="topbar"><a class="brand" href="#accueil">${logo()}<span>Magic Color</span></a>
    <div class="top-actions"><span class="wallet" aria-label="${state.pieces} pièces">${icon('coin', 19)}<span>${state.pieces}</span></span>
    <a class="icon-button header-settings" href="#parametres" aria-label="Paramètres">${icon('settings', 21)}</a></div></header>`;
  app.innerHTML = `<div class="shell">${header}<div class="update-banner" hidden><span>Une nouvelle version est prête.</span>${button('Mettre à jour', 'update', 'refresh')}</div>
    ${content}${navigation(screen)}</div>`;
  onPwa(pwa);
}

function home() {
  const done = completeLevels(state, catalog).length;
  const resumed = catalog.levels.find(level => level.id === state.last && !state.drawings[level.id]?.completedAt && state.drawings[level.id]?.painted.length)
    ?? catalog.levels.find(level => !state.drawings[level.id]?.completedAt && state.drawings[level.id]?.painted.length);
  const featured = resumed || playOrder(state, catalog) || catalog.levels[0];
  const metadata = catalog.categories.find(category => category.id === featured.category);
  const selection = ['sakura', 'soleil', 'tortue'].map(id => catalog.levels.find(level => level.id === id));
  return `<main class="page home">
    <section class="hero">
      <div class="hero-copy"><h1>Un peu<br>de <em>magie.</em></h1>
      <p>Un atelier de coloriage par numéros pour prendre le temps.</p>
      <div class="button-row">${routeButton('Jouer', done === catalog.levels.length ? 'galerie' : `dessin/${featured.id}`, 'play', 'primary')}
      ${resumed ? routeButton('Continuer', `dessin/${resumed.id}`, 'refresh', 'hero-secondary') : '<button class="button hero-secondary" disabled>Continuer</button>'}</div></div>
      <a class="hero-art" href="#dessin/${featured.id}" aria-label="${featured.title}"><div class="hero-print"><img src="${asset(thumbnail(featured))}" width="400" height="440" alt="${featured.title}"></div>
      <span class="hero-art-caption">${metadata.title} <span>·</span> ${featured.title}</span></a>
      <svg class="hero-stars" viewBox="0 0 360 340" aria-hidden="true"><path d="M66 74q4 23 25 27-21 4-25 27-4-23-25-27 21-4 25-27ZM315 56q3 15 17 18-14 3-17 18-3-15-17-18 14-3 17-18ZM300 245q5 21 24 24-19 4-24 23-5-19-23-23 18-3 23-24Z" fill="#f3d9a8"/><circle cx="87" cy="279" r="3" fill="#efb8dd"/><circle cx="298" cy="117" r="4" fill="#efb8dd"/><circle cx="47" cy="213" r="2" fill="#f3d9a8"/></svg>
    </section>
    <section class="home-progress"><div class="level-medal">${icon('spark', 25)}</div><div><h2>Niveau ${state.playerLevel}</h2><p>${done} / ${catalog.levels.length} œuvres terminées</p></div>
      <div class="home-meter">${bar(done, catalog.levels.length, 'Progression globale')}<strong>${Math.round(done * 100 / catalog.levels.length)} %</strong></div></section>
    <section class="home-atlas"><div class="section-title"><h2>À colorier</h2><a href="#bibliotheque">Toute la bibliothèque ${icon('next', 16)}</a></div>
    <div class="tiles spotlight">${selection.map(level => tile(level, state, catalog, { lazy: false })).join('')}</div></section>
    <footer class="home-footer"><span>${icon('globe', 16)} <span data-offline>${pwa.offline}</span></span>
      ${standalone() ? '' : '<button class="plain" data-action="install">Installer Magic Color</button>'}</footer>
  </main>`;
}

function stopClock() {
  if (gameSince) {
    const seconds = Math.floor((Date.now() - gameSince) / 1000);
    if (seconds > 0) {
      state.seconds += seconds;
      void persist();
    }
    gameSince = 0;
  }
}

function startClock() {
  if (active && !document.hidden && !gameSince) gameSince = Date.now();
}

function teardown() {
  stopClock();
  board?.destroy();
  board = null;
  active = null;
  lastHint = null;
  replay = null;
  replaySequence++;
}

async function render({ scroll = true } = {}) {
  const id = ++renderId;
  const [screen, slug] = getRoute();
  teardown();
  if (scroll) {
    window.scrollTo(0, 0);
    toast.classList.remove('visible');
  }
  document.documentElement.classList.toggle('reduced', state.settings.reduced);
  document.body.classList.toggle('game-open', screen === 'dessin');
  audio.setTrack(0);
  switch (screen) {
    case 'accueil': shell(home(), screen); break;
    case 'bibliotheque': shell(library(state, catalog, filters), screen); break;
    case 'galerie': shell(gallery(state, catalog, filters), screen); break;
    case 'statistiques': shell(statistics(state, catalog), screen); break;
    case 'parametres': {
      const contents = settings(state, pwa, APP_VERSION);
      shell(settingsReturn ? contents.replace('<h1>Paramètres</h1>', `${routeButton('Revenir au dessin', settingsReturn, 'back', 'text')}<h1>Paramètres</h1>`) : contents, screen);
      break;
    }
    case 'dessin':
    case 'victoire':
    case 'oeuvre': {
      const entry = catalog.levels.find(level => level.id === slug);
      if (!entry || screen !== 'dessin' && !state.drawings[slug]?.completedAt) { go('bibliotheque'); return; }
      if (screen === 'dessin' && state.drawings[slug]?.completedAt) { go(`oeuvre/${slug}`); return; }
      if (!isUnlocked(state, entry)) {
        const remaining = entry.unlock - Object.keys(state.awards).length;
        shell(`<main class="page"><div class="empty locked"><img src="${asset(thumbnail(entry))}" alt=""><h1>${entry.title}</h1>
          <p>Termine encore ${remaining} dessin${remaining === 1 ? '' : 's'} pour ouvrir cette illustration.</p>${routeButton('Bibliothèque', 'bibliotheque', 'library', 'primary')}</div></main>`, 'bibliotheque');
        break;
      }
      app.innerHTML = `<div class="splash"><img src="./icons/logo.svg" width="72" height="72" alt=""><span>Préparation du dessin…</span></div>`;
      try {
        const level = await getLevel(slug);
        if (id !== renderId) return;
        if (screen === 'dessin') renderGame(level, entry);
        else renderArtwork(level, screen === 'victoire');
      } catch {
        if (id !== renderId) return;
        shell(`<main class="page"><div class="empty"><h1>Dessin indisponible</h1><p>Reconnecte-toi pour télécharger l’illustration.</p>${button('Réessayer', 'retry', 'refresh')}${routeButton('Bibliothèque', 'bibliotheque', 'library')}</div></main>`, 'bibliotheque');
      }
      break;
    }
    default: go('accueil'); return;
  }
  document.title = `${app.querySelector('h1')?.textContent?.trim().replace(/\s+/g, ' ') || 'Atelier'} · Magic Color`;
}

function renderGame(level, entry) {
  const drawing = drawingFor(state, level.id);
  const remaining = new Map();
  const done = new Set(drawing.painted);
  for (const zone of level.zones) remaining.set(zone.c, (remaining.get(zone.c) || 0) + (done.has(zone.id) ? 0 : 1));
  const colors = [...remaining.keys()].sort((a, b) => a - b);
  active = { level, entry, remaining, colors, selected: colors.find(color => remaining.get(color) > 0), drawing };
  state.last = level.id;
  void persist();
  audio.setTrack(1 + (catalog.categories.findIndex(item => item.id === level.category) + level.difficulty) % 3);
  app.innerHTML = `<main class="workshop">
    <header class="game-header"><a class="icon-button game-icon" href="#bibliotheque" aria-label="Retour à la bibliothèque">${icon('back')}</a>
    <div><h1>${level.title}</h1><p>${catalog.difficulties[level.difficulty].title} · <span data-zones-left></span></p></div>
    <button class="icon-button game-icon" data-action="game-settings" aria-label="Paramètres du jeu">${icon('settings')}</button></header>
    <div class="game-progress">${bar(0, 100, 'Progression du dessin')} <strong data-game-percent></strong></div>
    <div class="game-body"><div class="canvas" aria-label="Planche de coloriage"></div></div>
    <div class="game-controls">
      <div class="game-tools">
        ${button('Indice', 'hint-menu', 'bulb', 'tool')}${button('Zoom', 'zoom', 'zoom', 'tool')}${button('Recentrer', 'center', 'pin', 'tool')}
      </div>
      <div class="game-palette" role="group" aria-label="Palette numérotée">${colors.map(color => `<button class="swatch" aria-pressed="false" data-color="${color}" style="--swatch:${level.palette[color - 1]}"><span>${color}</span><small></small></button>`).join('')}</div>
    </div>
  </main>`;
  board = createBoard(app.querySelector('.canvas'), level, { painted: done, tap: applyColor });
  refreshGame();
  startClock();
}

function refreshGame(scroll = false) {
  const { entry, selected, remaining, drawing } = active;
  const percentage = percent(state, entry);
  const count = entry.total - drawing.painted.length;
  app.querySelector('progress').value = percentage;
  app.querySelector('[data-game-percent]').textContent = `${percentage} %`;
  app.querySelector('[data-zones-left]').textContent = `${count} zone${count === 1 ? '' : 's'} restante${count === 1 ? '' : 's'}`;
  for (const swatch of app.querySelectorAll('[data-color]')) {
    const id = Number(swatch.dataset.color);
    const left = remaining.get(id);
    swatch.setAttribute('aria-pressed', id === selected);
    swatch.setAttribute('aria-label', left ? `Couleur ${id}, ${left} zone${left === 1 ? '' : 's'}` : `Couleur ${id} terminée`);
    swatch.classList.toggle('swatch-done', !left);
    swatch.disabled = !left;
    swatch.querySelector('small').innerHTML = left || icon('check', 12);
  }
  board.select(selected);
  const current = app.querySelector(`[data-color="${selected}"]`);
  if (scroll && current) {
    const row = current.parentElement;
    row.scrollLeft = current.offsetLeft - row.offsetLeft - (row.clientWidth - current.offsetWidth) / 2;
  }
}

function motion() {
  return !state.settings.reduced && !reducedSystem.matches;
}

function applyColor(zone, at) {
  if (!active) return;
  const { level, selected, remaining, colors } = active;
  const result = paint(state, catalog, level, zone, selected);
  if (!result.painted) {
    if (zone.c !== selected && !active.drawing.painted.includes(zone.id)) notify(`Cette zone correspond à la couleur ${zone.c}.`);
    return;
  }
  board.fill(zone, at, motion(), state.settings.particles);
  remaining.set(zone.c, remaining.get(zone.c) - 1);
  if (state.settings.vibration) navigator.vibrate?.(9);
  if (lastHint?.id === zone.id) lastHint = null;
  const colorDone = remaining.get(zone.c) === 0;
  if (colorDone) {
    const i = colors.indexOf(selected);
    active.selected = [...colors.slice(i + 1), ...colors.slice(0, i)].find(color => remaining.get(color) > 0);
    const swatch = app.querySelector(`[data-color="${zone.c}"]`);
    if (motion()) swatch.classList.add('swatch-pop');
  }
  audio.play(colorDone ? 'color' : 'fill');
  refreshGame(colorDone);
  const saved = persist();
  if (result.reward) {
    victory = { id: level.id, ...result.reward };
    const playing = active;
    void saved.then(() => {
      if (active === playing) go(`victoire/${level.id}`);
    });
  }
}

function showHint(paid) {
  if (!active) return;
  const hint = useHint(state, active.level, active.selected, paid);
  if (!hint) return;
  if (hint.zone.c !== active.selected) {
    active.selected = hint.zone.c;
    refreshGame(true);
  }
  if (!hint.paid) board.reset();
  board.hint(hint.zone, hint.paid);
  lastHint = hint.zone;
  if (hint.paid) {
    updateAchievements(state, catalog);
    void persist();
  }
  notify(hint.paid ? 'Zone repérée · 10 pièces' : 'Zone repérée gratuitement.');
}

function renderArtwork(level, won) {
  const details = won && victory?.id === level.id ? victory : null;
  const next = nextLevel(state, catalog, level.id);
  const drawing = state.drawings[level.id];
  shell(`<main class="page finished-page"><header class="page-title">
    ${routeButton('Ma galerie', 'galerie', 'back', 'text')}<h1>${won ? 'Œuvre terminée !' : level.title}</h1>${won ? `<p>${level.title}</p>` : ''}</header>
    <div class="reveal-frame"><div class="art-canvas canvas"></div><div class="replay-layer" hidden></div></div>
    ${won ? `<div class="reward"><span>${icon('coin', 18)} +${details?.coins || 0} pièces</span><span>${icon('spark', 18)} +${details?.xp || 0} XP</span><span>Niveau ${state.playerLevel}</span></div>${bar(state.xp % 150, 150, 'Expérience vers le prochain niveau')}` : ''}
    ${details?.unlocked.length ? `<p class="unlock-message">${icon('lock', 16)} ${details.unlocked.length} nouvelle illustration déverrouillée</p>` : ''}
    <div class="button-row artwork-actions">${won && next ? routeButton('Dessin suivant', `dessin/${next.id}`, 'play', 'primary') : ''}
      ${button('Revoir l’animation', 'replay', 'play')}${button('Partager l’œuvre', 'share-art', 'share')}${button('Exporter le PNG', 'download-art', 'download')}
      ${button('Plein écran', 'full-art', 'gallery')}${button('Zoom', 'zoom', 'zoom')}${button('Recentrer', 'center', 'pin')}${button('Réinitialiser ce dessin', 'reset-art', 'refresh', 'danger')}</div>
  </main>`, 'galerie');
  board = createBoard(app.querySelector('.art-canvas'), level, { gallery: true, painted: drawing.painted });
  replay = { level, drawing, image: null };
  // Build before the share tap so Safari keeps the user activation needed by the share sheet.
  void makePNG(level).then(blob => { if (replay?.level === level) replay.image = blob; }).catch(() => {});
  if (won) {
    audio.play('victory');
    if (details?.unlocked.length) setTimeout(() => { if (getRoute()[0] === 'victoire') audio.play('unlock'); }, 570);
    if (motion()) {
      if (state.settings.particles) confetti();
      startReplay();
    }
  }
}

function confetti() {
  const host = document.createElement('div');
  host.className = 'confetti';
  host.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 32; i++) {
    const piece = document.createElement('i');
    piece.style.setProperty('--pos', `${(i * 73 + 7) % 101}%`);
    piece.style.setProperty('--color', ['#f7bfad', '#ad9cd7', '#9cceb7', '#f7d894'][i % 4]);
    piece.style.setProperty('--delay', `${(i % 9) * 55}ms`);
    host.append(piece);
  }
  document.body.append(host);
  setTimeout(() => host.remove(), 2550);
}

function startReplay() {
  if (!replay) return;
  const layer = app.querySelector('.replay-layer');
  const old = layer.firstChild;
  old?.remove();
  if (!motion()) {
    notify('L’œuvre complète est affichée. Les animations sont réduites.');
    return;
  }
  layer.hidden = false;
  const { level, drawing } = replay;
  const token = ++replaySequence;
  const overview = createBoard(layer, level, { painted: [] });
  const zones = new Map(level.zones.map(zone => [zone.id, zone]));
  const start = performance.now();
  const duration = Math.min(2900, 900 + level.zones.length * 22);
  let index = 0;
  function frame(now) {
    if (token !== replaySequence) { overview.destroy(); return; }
    const count = Math.min(drawing.painted.length, Math.ceil((now - start) / duration * drawing.painted.length));
    while (index < count) {
      const zone = zones.get(drawing.painted[index++]);
      if (zone) overview.fill(zone, zone, false, false);
    }
    if (index < drawing.painted.length) requestAnimationFrame(frame);
    else setTimeout(() => { if (token === replaySequence) layer.hidden = true; overview.destroy(); }, 420);
  }
  requestAnimationFrame(frame);
}

function openDialog(title, body, callback) {
  confirmAction = callback;
  dialog.innerHTML = `<div class="modal-card"><button class="icon-button dismiss" data-action="dismiss" aria-label="Fermer">${icon('close')}</button><h2 id="modal-title">${title}</h2>${body}</div>`;
  if (!dialog.open) dialog.showModal();
}

function confirm(title, detail, label, callback) {
  openDialog(title, `<p>${detail}</p><div class="button-row">${button('Annuler', 'dismiss', null)}${button(label, 'confirm', null, 'primary')}</div>`, callback);
}

function installation() {
  if (standalone()) {
    notify('Magic Color est déjà installé.');
    return;
  }
  const add = pwa.install ? button('Installer sur Android', 'native-install', 'plus', 'primary') : '';
  openDialog('Installer Magic Color', `<p>Sur iPhone ou iPad</p><ol class="install-steps">
    <li>${icon('globe')}<span>Ouvre ce lien dans <strong>Safari</strong>.</span></li>
    <li>${icon('share')}<span>Touche <strong>Partager</strong>. Selon la version de Safari, ce bouton se trouve dans le menu Plus ou Partager.</span></li>
    <li>${icon('plus')}<span>Choisis <strong>Sur l’écran d’accueil</strong>. Si l’option apparaît, active <strong>Ouvrir comme app web</strong>.</span></li>
    <li>${icon('check')}<span>Touche <strong>Ajouter</strong>.</span></li>
    <li>${logo()}<span>Ouvre <strong>Magic Color</strong> depuis son icône. Attends l’indication <strong>Prêt hors connexion</strong>.</span></li></ol>
    <h3>Sur Android</h3><p>Dans Chrome, ouvre le menu ⋮ et choisis <strong>Installer l’application</strong> ou <strong>Ajouter à l’écran d’accueil</strong>.</p>${add}`);
}

function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 12000);
}

async function shareOrDownload(blob, name, share, title) {
  const file = new File([blob], name, { type: blob.type });
  if (share && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title }); return; }
    catch (error) { if (error.name === 'AbortError') return; }
  }
  download(file, name);
}

const actions = {
  retry: () => void render(),
  center: () => (fullBoard || board)?.reset(),
  zoom: () => (fullBoard || board)?.zoom(),
  replay: startReplay,
  install: installation,
  'native-install': () => { void pwa.install?.().catch(() => notify('Utilise le menu de Chrome pour installer Magic Color.')); },
  update: () => {
    if (!active && pwa.update) void storage.flush().then(pwa.update).catch(() => notify('Enregistre une copie avant la mise à jour.'));
  },
  dismiss: () => dialog.close(),
  confirm: () => {
    const callback = confirmAction;
    dialog.close();
    void callback?.();
  },
  'game-settings': () => {
    const slug = active.level.id;
    openDialog('Le dessin', `<div class="button-stack">${button('Reprendre', 'dismiss', 'play', 'primary')}${routeButton('Paramètres', 'parametres', 'settings')}${button('Réinitialiser ce dessin', 'reset-art', 'refresh', 'danger')}</div>`);
    settingsReturn = `dessin/${slug}`;
  },
  'hint-menu': () => openDialog('Repérer une zone', `<p>Solde actuel · <strong>${state.pieces} pièces</strong></p><div class="button-stack">
    ${button('Repérer et zoomer · 10 pièces', 'paid-hint', 'bulb', 'primary').replace('<button', state.pieces < HINT_COST ? '<button disabled' : '<button')}
    ${button('Repérer gratuitement', 'free-hint', 'pin')}${lastHint && lastHint.c === active.selected ? button('Colorier la zone repérée', 'hint-paint', 'spark') : ''}</div>`),
  'paid-hint': () => { dialog.close(); showHint(true); },
  'free-hint': () => { dialog.close(); showHint(false); },
  'hint-paint': () => { dialog.close(); if (lastHint) applyColor(lastHint, lastHint); },
  'reset-art': () => {
    const level = active?.level || replay?.level;
    if (!level) return;
    confirm('Recommencer ce dessin ?', 'Les zones coloriées et l’œuvre de la galerie seront effacées.', 'Recommencer', async () => {
      resetDrawing(state, level.id);
      await persist();
      go(`dessin/${level.id}`);
    });
  },
  'download-art': () => void exportArt(false),
  'share-art': () => void exportArt(true),
  'full-art': () => {
    if (!replay) return;
    const { level, drawing } = replay;
    openDialog(level.title, `<div class="full-art-canvas canvas"></div><div class="button-row">${button('Zoom', 'zoom', 'zoom')}${button('Recentrer', 'center', 'pin')}</div>`);
    dialog.classList.add('full-art');
    fullBoard = createBoard(dialog.querySelector('.full-art-canvas'), level, { gallery: true, painted: drawing.painted });
  },
  'save-export': () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    void shareOrDownload(blob, 'magic-color-sauvegarde.json', true, 'Sauvegarde Magic Color');
  },
  'save-import': () => document.querySelector('#import-file')?.click(),
  'reset-all': () => confirm('Effacer la progression ?', 'Tu peux d’abord exporter une copie depuis les paramètres.', 'Poursuivre', () =>
    confirm('Confirmer la réinitialisation ?', 'Toutes les œuvres, les pièces, les succès et les paramètres seront réinitialisés.', 'Tout effacer', async () => {
      state = newSave();
      settingsReturn = null;
      recordUnlocks(state, catalog);
      audio.apply();
      await persist({ replace: true });
      await render();
      notify('L’atelier est réinitialisé.');
    })),
};

async function exportArt(share) {
  const current = replay;
  if (!current) return;
  try {
    const blob = current.image || await makePNG(current.level);
    await shareOrDownload(blob, `magic-color-${current.level.id}.png`, share, current.level.title);
  } catch {
    notify('L’export de l’œuvre est indisponible.');
  }
}

async function importFile(file) {
  try {
    if (file.size > 2_000_000) throw new Error('Le fichier de sauvegarde est trop volumineux.');
    const imported = await validateZoneIds(validateSave(JSON.parse(await file.text()), catalog), getLevel);
    confirm('Restaurer cette sauvegarde ?', 'La progression de cet appareil sera remplacée par celle du fichier.', 'Restaurer', async () => {
      state = imported;
      settingsReturn = null;
      audio.apply();
      await persist({ replace: true });
      await render();
      notify('Sauvegarde restaurée.');
    });
  } catch (error) {
    notify(error instanceof SyntaxError ? 'Ce fichier de sauvegarde est illisible.' : error.message);
  }
}

async function init() {
  pwa = lifecycle(onPwa);
  const splash = document.querySelector('.splash');
  splash?.querySelector('span')?.setAttribute('data-offline', '');
  splash?.querySelector('progress')?.setAttribute('data-offline-progress', '');
  const response = await fetch(asset('catalog.json'));
  if (!response.ok) throw new Error('Catalogue inaccessible.');
  catalog = await response.json();
  storage = await makeStorage(catalog, notify);
  state = storage.state;
  recordUnlocks(state, catalog);
  audio = soundStudio(() => state.settings);
  dialog.addEventListener('close', () => {
    fullBoard?.destroy();
    fullBoard = null;
    dialog.classList.remove('full-art');
    if (!dialog.open) dialog.replaceChildren();
  });
  addEventListener('hashchange', () => {
    if (dialog.open) dialog.close();
    if (getRoute()[0] !== 'parametres') settingsReturn = null;
    void render();
  });
  addEventListener('pagehide', stopClock);
  document.addEventListener('visibilitychange', () => document.hidden ? stopClock() : startClock());
  setInterval(() => {
    if (gameSince && Date.now() - gameSince >= 15000) { stopClock(); startClock(); }
  }, 15000);
  document.addEventListener('click', event => {
    const action = event.target.closest('[data-action]');
    if (action) {
      audio.play('navigate');
      actions[action.dataset.action]?.();
    }
    if (event.target.closest('a[href^="#"]')) audio.play('navigate');
    const swatch = event.target.closest('[data-color]');
    if (swatch && active) {
      active.selected = Number(swatch.dataset.color);
      refreshGame();
      audio.play('navigate');
    }
    if (dialog.open && event.target === dialog) dialog.close();
  });
  document.addEventListener('change', event => {
    const input = event.target;
    if (input.id === 'import-file') {
      if (input.files[0]) void importFile(input.files[0]);
      input.value = '';
    } else if (Object.hasOwn(filters, input.name)) {
      filters[input.name] = input.type === 'checkbox' ? input.checked : input.value;
      void render({ scroll: false });
      document.querySelector(`[name="${input.name}"]`)?.focus({ preventScroll: true });
    } else if (Object.hasOwn(state.settings, input.name)) {
      state.settings[input.name] = input.type === 'checkbox' ? input.checked : Number(input.value);
      document.documentElement.classList.toggle('reduced', state.settings.reduced);
      audio.apply();
      void persist();
    }
  });
  document.addEventListener('input', ({ target }) => {
    if (target.name === 'volume') {
      state.settings.volume = Number(target.value);
      audio.apply();
    }
  });
  await render();
}

void init().catch(() => {
  app.innerHTML = '<div class="splash"><strong>Magic Color</strong><span>Impossible d’ouvrir l’atelier.</span><button class="button primary" id="reload">Réessayer</button></div>';
  document.querySelector('#reload').onclick = () => location.reload();
});
