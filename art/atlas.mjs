import { animals, nature, landscapes, gardens, oceans } from './earth.mjs';
import { mandalas, fantasy, space, architecture, myth } from './dreams.mjs';

const palettes = {
  dawn:  ['#eed1d3','#e6abc0','#f4e3ba','#ad5277','#f7a16f','#ffe0b0','#6d4568','#c16c57','#fff1d2'],
  fern:  ['#d6e5cb','#b8d5bc','#e8e1ae','#397665','#679978','#f6cc89','#30535b','#b8686d','#f6ebc5'],
  dusk:  ['#c5b8df','#9a8ec9','#e5c4db','#574780','#8e6ab1','#f3c1a8','#3d345e','#cb779c','#f8e9be'],
  sea:   ['#c1e8df','#a2d8d1','#c4ddeb','#326a90','#5caeb4','#f4c38d','#384870','#e38d8e','#f9edc9'],
  honey: ['#f1deb2','#eac3a2','#f1c0b9','#99565d','#cf8063','#f6bc63','#664c68','#779984','#fff0c8'],
  ink:   ['#b2b6dc','#8f9bcc','#d7bfd8','#3b477b','#777dba','#f4bc9b','#2d315b','#bd729e','#fce6ac'],
  jade:  ['#c5e1d6','#a3cbbb','#ebd9b8','#396d66','#73a599','#f3bd82','#364d5d','#b77186','#f9eee1'],
  rose:  ['#eac6d5','#dcaac6','#e9dbf0','#7e4f86','#b978a8','#f8bcac','#59446f','#d37b8c','#fdf0dc'],
};

export const categories = [
  ['animaux', 'Animaux', animals],
  ['nature', 'Nature', nature],
  ['paysages', 'Paysages', landscapes],
  ['mandalas', 'Mandalas', mandalas],
  ['fantaisie', 'Fantaisie', fantasy],
  ['espace', 'Espace', space],
  ['oceans', 'Océans', oceans],
  ['architecture', 'Architecture', architecture],
  ['japon', 'Univers japonais', gardens],
  ['mythologie', 'Créatures mythologiques', myth],
].map(([id, title, works]) => ({ id, title, works: works.map(([slug, name, theme, drawing]) => ({ id: slug, title: name, palette: palettes[theme], drawing })) }));

export const difficulty = [
  { title: 'Découverte', min: 10, max: 20, coins: 25, xp: 50, target: 18 },
  { title: 'Facile', min: 21, max: 40, coins: 40, xp: 80, target: 32 },
  { title: 'Intermédiaire', min: 41, max: 70, coins: 60, xp: 120, target: 55 },
  { title: 'Difficile', min: 71, max: 120, coins: 90, xp: 180, target: 91 },
  { title: 'Expert', min: 121, max: 200, coins: 150, xp: 300, target: 135 },
].map((item, index) => ({ ...item, index }));

