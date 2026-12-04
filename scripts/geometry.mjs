export const WIDTH = 400;
export const HEIGHT = 440;
export const n = value => Math.round(value * 100) / 100;
export const xy = point => point.map(n).join(' ');

export function ellipse(x, y, a, b) {
  const u = a * 0.55228475;
  const v = b * 0.55228475;
  return `M${xy([x + a, y])}C${xy([x + a, y + v])} ${xy([x + u, y + b])} ${xy([x, y + b])}C${xy([x - u, y + b])} ${xy([x - a, y + v])} ${xy([x - a, y])}C${xy([x - a, y - v])} ${xy([x - u, y - b])} ${xy([x, y - b])}C${xy([x + u, y - b])} ${xy([x + a, y - v])} ${xy([x + a, y])}Z`;
}

export function flatten(path) {
  const tokens = path.match(/[MLCQZV]|-?(?:\d*\.\d+|\d+)/gi) || [];
  if (tokens.join('') !== path.replace(/[ ,\s]/g, '')) throw new Error(`Commande SVG inconnue: ${path}`);
  const points = [];
  let command;
  let index = 0;
  const next = () => {
    const value = Number(tokens[index++]);
    if (!Number.isFinite(value)) throw new Error(`Coordonnée SVG invalide: ${path}`);
    return value;
  };
  const point = () => [next(), next()];
  while (index < tokens.length) {
    if (/^[A-Z]$/.test(tokens[index])) command = tokens[index++];
    if (command === 'Z') {
      if (index !== tokens.length || points.length < 3) throw new Error(`Contour SVG invalide: ${path}`);
      return points;
    }
    if (command === 'M') {
      if (points.length) throw new Error(`Sous-tracé inattendu: ${path}`);
      points.push(point());
      command = 'L';
    } else if (command === 'L') {
      points.push(point());
    } else if (command === 'V') {
      points.push([points.at(-1)[0], next()]);
    } else if (command === 'Q' || command === 'C') {
      const a = points.at(-1);
      const b = point();
      const c = point();
      const d = command === 'C' ? point() : null;
      const steps = 18;
      for (let step = 1; step <= steps; step++) {
        const t = step / steps;
        const z = 1 - t;
        points.push(a.map((value, k) => d
          ? z ** 3 * value + 3 * z * z * t * b[k] + 3 * z * t * t * c[k] + t ** 3 * d[k]
          : z * z * value + 2 * z * t * b[k] + t * t * c[k]));
      }
    } else {
      throw new Error(`Tracé SVG invalide: ${path}`);
    }
  }
  throw new Error(`Tracé SVG non fermé: ${path}`);
}

export function contains(points, x, y) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [ax, ay] = points[i];
    const [bx, by] = points[j];
    if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) inside = !inside;
  }
  return inside;
}

export function measure(zones) {
  const pixels = new Uint16Array(WIDTH * HEIGHT);
  const bounds = zones.map((zone, i) => {
    const points = flatten(zone.d);
    const xs = points.map(p => p[0]);
    const ys = points.map(p => p[1]);
    const x0 = Math.max(0, Math.floor(Math.min(...xs)));
    const y0 = Math.max(0, Math.floor(Math.min(...ys)));
    const x1 = Math.min(WIDTH, Math.ceil(Math.max(...xs)));
    const y1 = Math.min(HEIGHT, Math.ceil(Math.max(...ys)));
    let area = 0;
    // Scan-convert each closed path in painter order. The visible surface receives touch input.
    for (let y = y0; y < y1; y++) {
      const crossings = [];
      const cy = y + 0.5;
      for (let p = 0, previous = points.length - 1; p < points.length; previous = p++) {
        const [ax, ay] = points[previous];
        const [bx, by] = points[p];
        if ((ay > cy) !== (by > cy)) crossings.push(ax + (bx - ax) * (cy - ay) / (by - ay));
      }
      crossings.sort((a, b) => a - b);
      for (let c = 0; c < crossings.length; c += 2) {
        const start = Math.max(x0, Math.ceil(crossings[c] - 0.5));
        const end = Math.min(x1, Math.ceil(crossings[c + 1] - 0.5));
        pixels.fill(i + 1, y * WIDTH + start, y * WIDTH + end);
        area += end - start;
      }
    }
    return { points, area, visible: 0, radius: 0, index: i };
  });
  const radius = new Uint16Array(pixels.length);
  for (let y = 0; y < HEIGHT; y++) for (let x = 0; x < WIDTH; x++) {
    const p = y * WIDTH + x;
    const id = pixels[p];
    if (!id) continue;
    bounds[id - 1].visible++;
    const left = x > 0 && pixels[p - 1] === id ? radius[p - 1] : 0;
    const top = y > 0 && pixels[p - WIDTH] === id ? radius[p - WIDTH] : 0;
    radius[p] = 1 + Math.min(left, top);
  }
  for (let y = HEIGHT - 1; y >= 0; y--) for (let x = WIDTH - 1; x >= 0; x--) {
    const p = y * WIDTH + x;
    const id = pixels[p];
    if (!id) continue;
    const right = x < WIDTH - 1 && pixels[p + 1] === id ? radius[p + 1] : 0;
    const bottom = y < HEIGHT - 1 && pixels[p + WIDTH] === id ? radius[p + WIDTH] : 0;
    const r = Math.min(radius[p], 1 + Math.min(right, bottom));
    radius[p] = r;
    const result = bounds[id - 1];
    if (r > result.radius) Object.assign(result, { radius: r, x: x + 0.5, y: y + 0.5 });
  }
  return { bounds, pixels };
}
