const paths = {
  home: '<path d="m3 10 9-7 9 7v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 21v-7h6v7"/>',
  library: '<rect x="3" y="4" width="7" height="7" rx="1.5"/><rect x="14" y="4" width="7" height="7" rx="1.5"/><rect x="3" y="15" width="7" height="6" rx="1.5"/><rect x="14" y="15" width="7" height="6" rx="1.5"/>',
  gallery: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="1.5"/><path d="m4 17 4-4 3 3 4-5 5 5"/>',
  stats: '<path d="M4 20h16M7 16v-4m5 4V8m5 8V4"/>',
  settings: '<path d="M6 3v18M12 3v18M18 3v18"/><rect x="3.5" y="7" width="5" height="4" rx="1" fill="currentColor"/><rect x="9.5" y="13" width="5" height="4" rx="1" fill="currentColor"/><rect x="15.5" y="6" width="5" height="4" rx="1" fill="currentColor"/>',
  spark: '<path d="M12 2c1 6 3 9 10 10-7 1-9 4-10 10-1-6-3-9-10-10 7-1 9-4 10-10Z"/>',
  back: '<path d="m14 5-7 7 7 7"/>',
  next: '<path d="m9 5 7 7-7 7"/>',
  play: '<path d="m8 5 12 7-12 7z" fill="currentColor" stroke="none"/>',
  coin: '<circle cx="12" cy="12" r="8.5"/><path d="m12 7 1.4 3.6L17 12l-3.6 1.4L12 17l-1.4-3.6L7 12l3.6-1.4Z"/>',
  pin: '<circle cx="12" cy="12" r="6.5"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/><circle cx="12" cy="12" r="1"/>',
  zoom: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5M8 10.5h5m-2.5-2.5v5"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 1 1 8 0v3"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
  share: '<path d="M12 15V3m-4 4 4-4 4 4M8 10H5v11h14V10h-3"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2 6m2-13v7h-7"/>',
  bulb: '<path d="M9 18h6m-5 3h4M8 14a6 6 0 1 1 8 0l-1 2H9z"/>',
  plus: '<path d="M12 5v14M5 12h14"/><rect x="3" y="3" width="18" height="18" rx="4"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 4 5 14 0 18-5-4-5-14 0-18Z"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
};

export function icon(name, size = 22) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.spark}</svg>`;
}

export const bar = (value, max, label) => `<progress value="${value}" max="${max}" aria-label="${label}"></progress>`;
export const button = (label, action, glyph, style = 'secondary') =>
  `<button class="button ${style}" data-action="${action}">${glyph ? icon(glyph, 18) : ''}${label}</button>`;
export const routeButton = (label, route, glyph, style = 'secondary') =>
  `<a class="button ${style}" href="#${route}">${glyph ? icon(glyph, 18) : ''}${label}</a>`;

const entries = [
  ['accueil', 'Accueil', 'home'], ['bibliotheque', 'Bibliothèque', 'library'], ['galerie', 'Galerie', 'gallery'],
  ['statistiques', 'Statistiques', 'stats'], ['parametres', 'Réglages', 'settings'],
];
export function navigation(screen) {
  return `<nav class="tabs" aria-label="Navigation principale">${entries.map(([id, label, glyph]) =>
    `<a href="#${id}" ${screen === id ? 'aria-current="page"' : ''}>${icon(glyph)}<span>${label}</span></a>`).join('')}</nav>`;
}

export const logo = () => '<img class="brand-mark" src="./icons/logo.svg" width="39" height="39" alt="">';
export const thumbnail = (level, colored = true) => `thumbnails/${level.id}${colored ? '' : '-line'}.svg`;
