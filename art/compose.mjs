import { ellipse, xy } from '../scripts/geometry.mjs';

const turn = Math.PI * 2;
const point = (angle, distance, center = [200, 220]) => [center[0] + distance * Math.cos(angle), center[1] + distance * Math.sin(angle)];
const offset = (angle, radial, lateral) => [
  200 + radial * Math.cos(angle) - lateral * Math.sin(angle),
  220 + radial * Math.sin(angle) + lateral * Math.cos(angle),
];

function petals(count, profile, colors, phase = 0) {
  return Array.from({ length: count }, (_, i) => {
    const angle = turn * i / count - Math.PI / 2 + phase;
    const [start, tip, shoulder, width, notch = 0] = profile;
    const p = (a, b) => xy(offset(angle, a, b));
    const d = notch
      ? `M${p(start, 0)}Q${p(shoulder, -width)} ${p(tip - notch, -width * 0.7)}L${p(tip, 0)}L${p(tip - notch, width * 0.7)}Q${p(shoulder, width)} ${p(start, 0)}Z`
      : `M${p(start, 0)}C${p(start + 9, -width)} ${p(shoulder, -width)} ${p(tip, 0)}C${p(shoulder, width)} ${p(start + 9, width)} ${p(start, 0)}Z`;
    return { d, c: colors[i % colors.length] };
  });
}

function wreath(count, radius, size, colors, phase = 0) {
  return Array.from({ length: count }, (_, i) => {
    const [x, y] = point(turn * i / count + phase, radius);
    return { c: colors[i % colors.length], d: ellipse(x, y, size, size) };
  });
}

const disc = (size, c) => ({ c, d: ellipse(200, 220, size, size) });
const mandalas = {
  sun: () => [...petals(8, [16, 143, 102, 39], [5, 4], 0), disc(55, 3), disc(40, 5), disc(21, 8)],
  lotus: () => [...petals(8, [17, 151, 123, 58], [3, 7]), ...petals(8, [9, 123, 87, 47], [4, 5], turn / 16),
    ...petals(6, [3, 78, 62, 33], [8, 7]), disc(29, 6), disc(17, 5)],
  orbit: () => [disc(132, 6), disc(118, 3), disc(93, 4), ...wreath(12, 105, 8, [8, 7, 5]),
    ...petals(8, [6, 90, 58, 25, 30], [5, 8], turn / 16), disc(30, 7), disc(14, 8)],
  ice: () => [...petals(6, [11, 150, 100, 50, 37], [3, 4]), ...petals(6, [11, 113, 88, 34, 34], [2, 8]),
    ...petals(6, [8, 88, 61, 30, 39], [4, 5], turn / 12), ...wreath(6, 134, 7, [8, 7]),
    disc(40, 6), disc(26, 4), disc(13, 8)],
  vine: () => [...petals(10, [35, 155, 140, 50], [3, 4]), ...petals(10, [44, 125, 100, 38], [5, 7], turn / 20),
    ...wreath(10, 124, 6, [8, 5]), ...petals(5, [3, 90, 77, 38, 29], [8, 4]),
    ...petals(5, [3, 59, 52, 33], [6, 7], turn / 10), disc(24, 5), disc(12, 8)],
};

export function scene(drawing) {
  if (drawing.startsWith('@')) return mandalas[drawing.slice(1)]();
  return drawing.trim().split('\n').map(line => {
    const c = Number(line[0]);
    const spec = line.slice(2);
    return { c, d: spec.startsWith('E ') ? ellipse(...spec.slice(2).split(' ').map(Number)) : spec };
  });
}

function cornerPoint(angle, step, wave) {
  const a = Math.cos(angle);
  const b = Math.sin(angle);
  const exponent = 0.42;
  const ripple = 1 + wave * Math.sin(angle * 4);
  return [
    200 + (199 - step * 29) * Math.sign(a) * Math.abs(a) ** exponent * ripple,
    220 + (219 - step * 30) * Math.sign(b) * Math.abs(b) ** exponent * ripple,
  ];
}

function edge(ticks, from, to) {
  const step = Math.sign(to - from);
  const parts = [];
  for (let i = from; i !== to; i += step) {
    const factor = 1 / 6;
    const [a, b, c, d] = [i - step, i, i + step, i + 2 * step].map(ticks);
    const b1 = b.map((value, k) => value + (c[k] - a[k]) * factor);
    const c1 = c.map((value, k) => value - (d[k] - b[k]) * factor);
    parts.push(`C${xy(b1)} ${xy(c1)} ${xy(c)}`);
  }
  return parts.join('');
}

// Equal arc lengths keep the corner tiles as accessible as the tiles on the sides.
function arcAngles() {
  const samples = 2048;
  const cumulative = [0];
  let previous = cornerPoint(0, 0, 0);
  for (let i = 1; i <= samples; i++) {
    const p = cornerPoint(i * turn / samples, 0, 0);
    cumulative.push(cumulative[i - 1] + Math.hypot(p[0] - previous[0], p[1] - previous[1]));
    previous = p;
  }
  return fraction => {
    const whole = Math.floor(fraction);
    const target = cumulative[samples] * (fraction - whole);
    let start = 0;
    let end = samples;
    while (end - start > 1) {
      const middle = Math.floor((start + end) / 2);
      if (cumulative[middle] < target) start = middle;
      else end = middle;
    }
    const shift = (target - cumulative[start]) / (cumulative[end] - cumulative[start]);
    return turn * (whole + (start + shift) / samples);
  };
}

const angleAt = arcAngles();

export function mount(count, difficulty, variant) {
  const rings = difficulty >= 2 ? 2 : 1;
  const phase = ((variant * 7) % 17) / 68;
  // Both rings use the same spline sampling at their shared edge.
  const n = count - 1;
  const divisions = Math.max(64, n * 2);
  const rim = (step, index) => cornerPoint(angleAt(index / divisions + phase), step, step ? 0.008 + (variant % 4) * .003 : 0);
  const tiles = [];
  const inside = (i) => rim(rings, i);
  for (let r = 0; r < rings; r++) {
    const sectors = rings === 1 ? n : (r ? n - Math.ceil(n / 2) : Math.ceil(n / 2));
    const outer = i => rim(r, i);
    const inner = i => rim(r + 1, i);
    for (let i = 0; i < sectors; i++) {
      const a = Math.floor(i * divisions / sectors);
      const b = Math.floor((i + 1) * divisions / sectors);
      const mid = Math.floor((a + b) / 2);
      const tip = (k) => outer(k).map((value, axis) => (value + inner(k)[axis]) / 2);
      // Reusing the control points of the neighbouring tile avoids hairline gaps.
      const d = `M${xy(outer(a))}${edge(outer, a, b)}Q${xy(tip(b + 1))} ${xy(inner(b))}${edge(inner, b, a)}Q${xy(tip(a + 1))} ${xy(outer(a))}Z`;
      const color = r ? [1, 0, 2, 0, 1, 2, 1, 0] : [2, 1, 0, 1, 2, 0, 0, 1];
      tiles.push({ d, c: color[(i + variant + (mid % 2)) % color.length] });
    }
  }
  return [...tiles, { c: variant % 3, d: `M${xy(inside(0))}${edge(inside, 0, divisions)}Z` }];
}
