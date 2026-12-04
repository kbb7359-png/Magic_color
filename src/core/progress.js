export const SAVE_VERSION = 1;
export const APP_VERSION = '1.0.0';
export const HINT_COST = 10;

export function newSave() {
  return {
    version: SAVE_VERSION, pieces: 100, xp: 0, playerLevel: 1, earned: 0, zonesPainted: 0, hints: 0, seconds: 0,
    drawings: {}, awards: {}, unlocked: [], achievements: {}, last: null,
    settings: { sound: true, music: false, vibration: true, particles: true, reduced: false, volume: .6 },
  };
}

export const playerLevel = xp => 1 + Math.floor(xp / 150);
export const isUnlocked = (state, level) => state.unlocked.includes(level.id) || level.unlock <= Object.keys(state.awards).length;
export const percent = (state, level) => Math.round((state.drawings[level.id]?.painted.length || 0) * 100 / level.total);
export const completeLevels = (state, catalog) => catalog.levels.filter(level => state.drawings[level.id]?.completedAt);
export const playOrder = (state, catalog) => catalog.levels.find(level => isUnlocked(state, level) && !state.drawings[level.id]?.completedAt);
export const nextLevel = (state, catalog, current) => {
  const index = catalog.levels.findIndex(level => level.id === current);
  return playOrder(state, { levels: [...catalog.levels.slice(index + 1), ...catalog.levels.slice(0, index)] });
};

export function drawingFor(state, id) {
  return state.drawings[id] ??= { painted: [], hints: 0, completedAt: null };
}

export function recordUnlocks(state, catalog) {
  const newly = catalog.levels.filter(level => !state.unlocked.includes(level.id) && isUnlocked(state, level)).map(level => level.id);
  state.unlocked.push(...newly);
  return newly;
}

export function paint(state, catalog, level, zone, selected, now = Date.now()) {
  const entry = catalog.levels.find(item => item.id === level.id);
  if (!zone || zone.c !== selected || !entry || !isUnlocked(state, entry)) return { painted: false };
  const drawing = drawingFor(state, level.id);
  if (drawing.painted.includes(zone.id) || drawing.completedAt) return { painted: false };
  drawing.painted.push(zone.id);
  state.zonesPainted++;
  let reward;
  if (drawing.painted.length === level.zones.length) {
    drawing.completedAt = now;
    reward = { coins: 0, xp: 0, unlocked: [] };
    if (!state.awards[level.id]) {
      recordUnlocks(state, catalog);
      const { coins, xp } = catalog.difficulties[level.difficulty];
      state.awards[level.id] = { date: now, hints: drawing.hints };
      state.pieces += coins;
      state.earned += coins;
      state.xp += xp;
      state.playerLevel = playerLevel(state.xp);
      reward = { coins, xp, unlocked: recordUnlocks(state, catalog) };
    }
  }
  updateAchievements(state, catalog, now);
  return { painted: true, reward };
}

export function useHint(state, level, selected, paid) {
  const drawing = drawingFor(state, level.id);
  const zone = level.zones.find(item => item.c === selected && !drawing.painted.includes(item.id))
    ?? level.zones.find(item => !drawing.painted.includes(item.id));
  if (!zone) return null;
  if (paid && state.pieces >= HINT_COST) {
    state.pieces -= HINT_COST;
    state.hints++;
    drawing.hints++;
    return { zone, paid: true };
  }
  return { zone, paid: false };
}

export function resetDrawing(state, id) {
  if (state.last === id) state.last = null;
  delete state.drawings[id];
}

export function achievements(state, catalog) {
  const awarded = catalog.levels.filter(level => state.awards[level.id]);
  const withoutHints = awarded.filter(level => state.awards[level.id].hints === 0).length;
  const levels = awarded.length;
  const categories = catalog.categories.map(cat => {
    const total = catalog.levels.filter(level => level.category === cat.id).length;
    const count = awarded.filter(level => level.category === cat.id).length;
    return { ...cat, total, count };
  });
  const entries = [
    ['first', 'Première œuvre', levels, 1], ['five', 'Cinq œuvres', levels, 5], ['ten', 'Dix œuvres', levels, 10],
    ['twenty', 'Vingt œuvres', levels, 20], ['twenty-five', 'Vingt-cinq œuvres', levels, 25],
    ['collection', 'Collection complète', levels, catalog.levels.length],
    ['category', 'Une collection thématique', categories.filter(item => item.count === item.total).length, 1],
    ['variety', 'Exploration de l’atlas', categories.filter(item => item.count > 0).length, categories.length],
    ['mandala', 'Premier mandala', awarded.filter(level => level.category === 'mandalas').length, 1],
    ['expert', 'Premier dessin expert', awarded.filter(level => level.difficulty === 4).length, 1],
    ['expert-five', 'Cinq dessins experts', awarded.filter(level => level.difficulty === 4).length, 5],
    ['hundred', 'Cent zones coloriées', state.zonesPainted, 100],
    ['five-hundred', 'Cinq cents zones coloriées', state.zonesPainted, 500],
    ['thousand', 'Mille zones coloriées', state.zonesPainted, 1000],
    ['three-thousand', 'Trois mille zones coloriées', state.zonesPainted, 3000],
    ['calm', 'Cinq œuvres sans indice payant', withoutHints, 5],
    ['autonomy', 'Vingt œuvres sans indice payant', withoutHints, 20],
    ['palette', 'Niveau 3', state.playerLevel, 3],
    ['atelier', 'Niveau 10', state.playerLevel, 10],
    ['treasury', 'Mille pièces gagnées', state.earned, 1000],
    ...categories.map(cat => [`category-${cat.id}`, cat.title, cat.count, cat.total]),
  ];
  return entries.map(([id, title, value, target]) => ({ id, title, value, target, earned: Boolean(state.achievements[id]) }));
}

export function updateAchievements(state, catalog, now = Date.now()) {
  for (const item of achievements(state, catalog)) {
    if (item.value >= item.target && !item.earned) state.achievements[item.id] = now;
  }
}

export function migrateSave(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Format de sauvegarde invalide.');
  if (input.version === 0) return { ...newSave(), ...input, version: 1 };
  if (input.version === SAVE_VERSION) return input;
  throw new Error('Version de sauvegarde incompatible.');
}

const integer = value => Number.isSafeInteger(value) && value >= 0;
const dictionary = value => value && typeof value === 'object' && !Array.isArray(value);

export function validateSave(input, catalog) {
  const state = migrateSave(input);
  const clean = newSave();
  const levels = new Map(catalog.levels.map(level => [level.id, level]));
  for (const field of ['pieces', 'xp', 'earned', 'zonesPainted', 'hints', 'seconds']) {
    if (!integer(state[field])) throw new Error('Compteur de sauvegarde invalide.');
    clean[field] = state[field];
  }
  clean.playerLevel = playerLevel(clean.xp);
  if (!dictionary(state.drawings) || !dictionary(state.awards) || !dictionary(state.settings) || !dictionary(state.achievements) ||
      !Array.isArray(state.unlocked) || state.unlocked.some(id => !levels.has(id)) || (state.last !== null && !levels.has(state.last))) {
    throw new Error('Structure de sauvegarde invalide.');
  }
  for (const [id, value] of Object.entries(state.drawings)) {
    const level = levels.get(id);
    if (!level || !dictionary(value) || !Array.isArray(value.painted) || value.painted.length > level.total ||
        value.painted.some(zone => typeof zone !== 'string' || !/^z[1-9]\d{0,3}$/.test(zone)) ||
        new Set(value.painted).size !== value.painted.length || !integer(value.hints) ||
        (value.completedAt !== null && (!integer(value.completedAt) || value.completedAt === 0 || value.painted.length !== level.total))) {
      throw new Error('Dessin sauvegardé invalide.');
    }
    clean.drawings[id] = { painted: [...value.painted], hints: value.hints, completedAt: value.completedAt };
  }
  for (const [id, value] of Object.entries(state.awards)) {
    if (!levels.has(id) || !dictionary(value) || !integer(value.date) || !integer(value.hints)) throw new Error('Récompense invalide.');
    clean.awards[id] = { date: value.date, hints: value.hints };
  }
  const knownAchievements = new Set(achievements(clean, catalog).map(item => item.id));
  for (const [id, value] of Object.entries(state.achievements)) {
    if (knownAchievements.has(id) && integer(value) && value > 0) clean.achievements[id] = value;
  }
  for (const [key, defaultValue] of Object.entries(clean.settings)) {
    const value = state.settings[key];
    if (typeof defaultValue === 'boolean' && typeof value === 'boolean') clean.settings[key] = value;
    if (key === 'volume' && typeof value === 'number' && value >= 0 && value <= 1) clean.settings[key] = value;
  }
  clean.last = state.last;
  recordUnlocks(clean, catalog);
  updateAchievements(clean, catalog);
  return clean;
}

export async function validateZoneIds(state, getLevel) {
  await Promise.all(Object.entries(state.drawings).map(async ([id, drawing]) => {
    const level = await getLevel(id);
    const geometry = new Set(level.zones.map(zone => zone.id));
    if (drawing.painted.some(zone => !geometry.has(zone))) throw new Error('Zone inconnue dans la sauvegarde.');
  }));
  return state;
}
