import { completeLevels, isUnlocked, percent, achievements } from '../core/progress.js';
import { icon, bar, button, routeButton, thumbnail } from '../components/ui.js';
import { asset, standalone } from '../pwa/client.js';

export function tile(level, state, catalog, { gallery = false, lazy = true, outline = false } = {}) {
  const completed = Boolean(state.drawings[level.id]?.completedAt);
  const unlocked = isUnlocked(state, level);
  const progress = percent(state, level);
  const status = completed ? 'Terminée' : unlocked ? progress ? `${progress} %` : 'À colorier' : 'Verrouillée';
  return `<a class="tile" href="#${gallery ? 'oeuvre' : 'dessin'}/${level.id}" aria-label="${level.title} · ${status}">
    <div class="tile-image" style="--art-bg:${level.color}"><img width="400" height="440" ${lazy ? 'loading="lazy"' : ''} decoding="async" src="${asset(thumbnail(level, !outline || completed))}" alt="">
    ${!unlocked || completed || progress ? `<span class="tile-status ${completed ? 'finished' : ''}">${icon(completed ? 'check' : unlocked ? 'spark' : 'lock', 14)}${unlocked && !completed ? status : ''}</span>` : ''}</div>
    <div class="tile-caption"><h3>${level.title}</h3><span>${catalog.difficulties[level.difficulty].title}</span></div>
  </a>`;
}

function options(items, selected, title) {
  return `<option value="">${title}</option>${items.map(([id, name]) => `<option value="${id}" ${id === selected ? 'selected' : ''}>${name}</option>`).join('')}`;
}

export function library(state, catalog, filters) {
  const rows = catalog.levels.filter(level => {
    const art = state.drawings[level.id];
    return (!filters.category || filters.category === level.category)
      && (!filters.difficulty || Number(filters.difficulty) === level.difficulty)
      && (!filters.status || (filters.status === 'locked' ? !isUnlocked(state, level)
        : filters.status === 'done' ? art?.completedAt
        : filters.status === 'started' ? art?.painted.length && !art.completedAt : isUnlocked(state, level) && !art?.painted.length));
  });
  return `<main class="page collection">
    <header class="page-title"><h1>Bibliothèque</h1><p>${rows.length} illustration${rows.length > 1 ? 's' : ''}</p></header>
    <div class="filters">
      <label>Catégorie<select name="category">${options(catalog.categories.map(item => [item.id, item.title]), filters.category, 'Toutes')}</select></label>
      <label>Difficulté<select name="difficulty">${options(catalog.difficulties.map((item, i) => [String(i), item.title]), filters.difficulty, 'Toutes')}</select></label>
      <label>Progression<select name="status">${options([['ready', 'À colorier'], ['started', 'En cours'], ['done', 'Terminées'], ['locked', 'Verrouillées']], filters.status, 'Toutes')}</select></label>
    </div>
    <label class="standalone-switch"><input type="checkbox" name="outline" ${filters.outline ? 'checked' : ''}> Aperçu au trait</label>
    ${rows.length ? `<div class="tiles">${rows.map((level, i) => tile(level, state, catalog, { lazy: i > 5, outline: filters.outline })).join('')}</div>` : '<div class="empty">Aucune illustration avec ces filtres.</div>'}
  </main>`;
}

export function gallery(state, catalog, filters) {
  const all = completeLevels(state, catalog);
  const rows = all.filter(level => !filters.galleryCategory || filters.galleryCategory === level.category);
  rows.sort((a, b) => filters.gallerySort === 'category' ? a.category.localeCompare(b.category, 'fr') || a.title.localeCompare(b.title, 'fr')
    : state.drawings[b.id].completedAt - state.drawings[a.id].completedAt);
  return `<main class="page collection"><header class="page-title"><h1>Ma galerie</h1><p>${all.length} œuvre${all.length === 1 ? '' : 's'} terminée${all.length === 1 ? '' : 's'}</p></header>
    ${all.length ? `<div class="filters">
      <label>Catégorie<select name="galleryCategory">${options(catalog.categories.map(item => [item.id, item.title]), filters.galleryCategory, 'Toutes')}</select></label>
      <label>Tri<select name="gallerySort"><option value="date">Plus récentes</option><option value="category" ${filters.gallerySort === 'category' ? 'selected' : ''}>Par catégorie</option></select></label>
    </div>` : ''}
    ${rows.length ? `<div class="tiles">${rows.map(level => tile(level, state, catalog, { gallery: true })).join('')}</div>` : `<div class="empty">${icon('gallery', 36)}
      <h2>${all.length ? 'Aucune œuvre dans cette catégorie' : 'Tes œuvres prendront place ici'}</h2>
      ${routeButton('Parcourir la bibliothèque', 'bibliotheque', 'library', 'primary')}</div>`}
  </main>`;
}

export function statistics(state, catalog) {
  const rows = completeLevels(state, catalog);
  const badges = achievements(state, catalog);
  const mins = Math.floor(state.seconds / 60);
  const totals = [
    [rows.length, 'Œuvres terminées'], [state.zonesPainted, 'Zones coloriées'], [mins >= 60 ? `${Math.floor(mins / 60)} h ${mins % 60} min` : `${mins} min`, 'Temps de jeu'],
    [`${Math.round(rows.length * 100 / catalog.levels.length)} %`, 'Collection'], [state.playerLevel, 'Niveau'], [state.earned, 'Pièces gagnées'],
    [state.hints, 'Indices payants utilisés'], [badges.filter(item => item.earned).length, 'Succès obtenus'],
  ];
  return `<main class="page"><header class="page-title"><h1>Statistiques</h1></header>
    <div class="stat-cards">${totals.map(([value, name]) => `<div><strong>${value}</strong><span>${name}</span></div>`).join('')}</div>
    <section class="pane"><h2>Progression par catégorie</h2>
    ${catalog.categories.map(cat => {
      const count = rows.filter(level => level.category === cat.id).length;
      const total = catalog.levels.filter(level => level.category === cat.id).length;
      return `<div class="category-progress"><span>${cat.title}</span><span>${count} / ${total}</span>${bar(count, total, cat.title)}</div>`;
    }).join('')}</section>
    <section class="pane"><h2>Succès</h2><ul class="badges">${badges.map(item => `<li class="${item.earned ? 'unlocked' : ''}">${icon(item.earned ? 'spark' : 'lock', 19)}<span>${item.title}</span><small>${Math.min(item.value, item.target)} / ${item.target}</small></li>`).join('')}</ul></section>
  </main>`;
}

function toggle(settings, key, title, detail) {
  return `<label class="toggle"><span><strong>${title}</strong>${detail ? `<small>${detail}</small>` : ''}</span><input type="checkbox" name="${key}" ${settings[key] ? 'checked' : ''}></label>`;
}
export function settings(state, pwa, version) {
  return `<main class="page"><header class="page-title"><h1>Paramètres</h1></header>
    <section class="pane"><h2>Ambiance</h2>
    ${toggle(state.settings, 'sound', 'Sons')}
    ${toggle(state.settings, 'music', 'Musique')}
    ${toggle(state.settings, 'vibration', 'Vibrations', 'Sur les appareils compatibles')}
    ${toggle(state.settings, 'particles', 'Particules')}
    ${toggle(state.settings, 'reduced', 'Réduire les animations')}
    <label class="slider"><span>Volume</span><input type="range" min="0" max="1" step=".05" name="volume" value="${state.settings.volume}"></label>
    </section>
    <section class="pane"><h2>Sauvegarde</h2><p>La progression est conservée sur cet appareil. Exporte une copie et conserve-la dans Fichiers pour la restaurer sur cet iPhone ou sur un autre appareil. Le système peut effacer le stockage local.</p>
    <div class="button-row">${button('Exporter la sauvegarde', 'save-export', 'download')}${button('Importer une sauvegarde', 'save-import', 'share')}</div>
    <input type="file" id="import-file" accept=".json,application/json" hidden>
    ${button('Réinitialiser toute la progression', 'reset-all', 'refresh', 'danger')}
    </section>
    <section class="pane"><h2>Application</h2><p>Magic Color ${version}</p><p data-offline>${pwa.offline}</p>
    <div class="button-row">${standalone() ? '' : button('Aide à l’installation', 'install', 'plus')}${button('Appliquer la mise à jour', 'update', 'refresh', 'secondary update-control')}</div></section>
  </main>`;
}
