const NS = 'http://www.w3.org/2000/svg';
const W = 400;
const H = 440;
const MAX_ZOOM = 9;
const TAP_DISTANCE = 9;
const DOUBLE_DELAY = 235;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function svgNode(name, attrs = {}) {
  const node = document.createElementNS(NS, name);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  return node;
}

export function artwork(level, colored = new Set(level.zones.map(zone => zone.id)), width = W) {
  const svg = svgNode('svg', { viewBox: `0 0 ${W} ${H}`, width, height: width * H / W });
  svg.append(svgNode('rect', { width: W, height: H, fill: level.palette[0] }));
  const group = svgNode('g', { 'stroke-width': 1.25, stroke: '#f8eee0', 'stroke-linejoin': 'round' });
  for (const zone of level.zones) group.append(svgNode('path', { d: zone.d, fill: colored.has(zone.id) ? level.palette[zone.c - 1] : '#fffaf3' }));
  svg.append(group);
  return svg;
}

export async function makePNG(level) {
  const source = new XMLSerializer().serializeToString(artwork(level, undefined, 1200));
  const url = URL.createObjectURL(new Blob([source], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    const img = await new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = reject;
      image.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 1320;
    canvas.getContext('2d').drawImage(img, 0, 0, 1200, 1320);
    return await new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Export PNG impossible.')), 'image/png'));
  } finally {
    URL.revokeObjectURL(url);
  }
}

let boardSequence = 0;
export function createBoard(host, level, options) {
  const channels = new Map();
  const sequence = ++boardSequence;
  const svg = svgNode('svg', { viewBox: `0 0 ${W} ${H}`, class: 'drawing-svg', role: 'img', 'aria-label': level.title });
  const defs = svgNode('defs');
  const patternId = `dots-${sequence}`;
  const pattern = svgNode('pattern', { id: patternId, width: 7, height: 7, patternUnits: 'userSpaceOnUse' });
  pattern.append(svgNode('rect', { width: 7, height: 7, fill: '#f6e8f4' }), svgNode('circle', { cx: 2, cy: 2, r: 1.05, fill: '#c995be' }));
  defs.append(pattern);
  const plane = svgNode('g', { class: 'drawing-plane' });
  const surfaces = svgNode('g', { class: 'drawing-surfaces' });
  const labels = svgNode('g', { class: 'drawing-labels', 'aria-hidden': 'true' });
  const effects = svgNode('g', { 'pointer-events': 'none' });
  if (options.gallery) surfaces.append(svgNode('rect', { width: W, height: H, fill: level.palette[0] }));
  for (const zone of level.zones) {
    const path = svgNode('path', { d: zone.d, 'data-zone': zone.id, class: 'region' });
    const label = svgNode('text', { x: zone.x, y: zone.y, 'font-size': clamp(zone.r * .8, 3.2, 13), 'data-number': zone.id });
    label.textContent = zone.c;
    surfaces.append(path);
    labels.append(label);
    channels.set(zone.id, { path, label, zone });
  }
  plane.append(surfaces, labels, effects);
  svg.append(defs, plane);
  host.replaceChildren(svg);
  let camera = { x: 0, y: 0, zoom: 1 };
  let selected = null;
  const painted = new Set(options.painted);
  const pointers = new Map();
  let gesture;
  let dragged = false;
  let pending;
  let pendingTimer;
  let hintTimer;

  function showRegion(item) {
    const done = painted.has(item.zone.id) || options.gallery;
    const active = !done && item.zone.c === selected;
    item.path.setAttribute('fill', done ? level.palette[item.zone.c - 1] : active ? `url(#${patternId})` : '#fffaf3');
    item.path.classList.toggle('painted', done);
    item.label.toggleAttribute('hidden', done);
  }
  channels.forEach(showRegion);

  function place(next) {
    const minX = W * (1 - next.zoom);
    const minY = H * (1 - next.zoom);
    camera = { zoom: next.zoom, x: clamp(next.x, minX, 0), y: clamp(next.y, minY, 0) };
    plane.setAttribute('transform', `translate(${camera.x} ${camera.y}) scale(${camera.zoom})`);
    host.dataset.zoom = camera.zoom.toFixed(2);
  }
  function coordinates(x, y, node = svg) {
    const matrix = node.getScreenCTM();
    if (!matrix) return { x: W / 2, y: H / 2 };
    const point = svg.createSVGPoint();
    point.x = x;
    point.y = y;
    return point.matrixTransform(matrix.inverse());
  }
  function zoomAt(x, y, target, original = camera, origin = { x, y }) {
    const zoom = clamp(target, 1, MAX_ZOOM);
    const ratio = zoom / original.zoom;
    place({ zoom, x: x - (origin.x - original.x) * ratio, y: y - (origin.y - original.y) * ratio });
  }
  function pair() {
    const [a, b] = pointers.values();
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, span: Math.hypot(a.x - b.x, a.y - b.y) };
  }
  function cancelTap() {
    clearTimeout(pendingTimer);
    pending = null;
  }
  function down(event) {
    if (event.button !== 0 || !event.isPrimary && event.pointerType === 'mouse') return;
    const p = coordinates(event.clientX, event.clientY);
    pointers.set(event.pointerId, { x: p.x, y: p.y, clientX: event.clientX, clientY: event.clientY });
    try { svg.setPointerCapture(event.pointerId); } catch { /* The pointer can end before capture. */ }
    if (pointers.size === 1) {
      dragged = false;
      gesture = { camera, origin: p, clientX: event.clientX, clientY: event.clientY };
    } else {
      cancelTap();
      dragged = true;
      if (pointers.size === 2) gesture = { camera, origin: pair() };
    }
  }
  function move(event) {
    if (!pointers.has(event.pointerId)) return;
    const p = coordinates(event.clientX, event.clientY);
    pointers.set(event.pointerId, { x: p.x, y: p.y, clientX: event.clientX, clientY: event.clientY });
    if (pointers.size === 2) {
      const mid = pair();
      zoomAt(mid.x, mid.y, gesture.camera.zoom * mid.span / Math.max(gesture.origin.span, 1), gesture.camera, gesture.origin);
    } else if (pointers.size === 1) {
      if (Math.hypot(event.clientX - gesture.clientX, event.clientY - gesture.clientY) > TAP_DISTANCE) {
        dragged = true;
        cancelTap();
      }
      if (dragged) place({ ...gesture.camera, x: gesture.camera.x + p.x - gesture.origin.x, y: gesture.camera.y + p.y - gesture.origin.y });
    }
  }
  function finish(event, cancelled = false) {
    if (!pointers.has(event.pointerId)) return;
    const p = coordinates(event.clientX, event.clientY);
    const single = pointers.size === 1;
    pointers.delete(event.pointerId);
    if (pointers.size === 2) gesture = { camera, origin: pair() };
    if (pointers.size === 1) {
      const origin = pointers.values().next().value;
      gesture = { camera, origin, clientX: origin.clientX, clientY: origin.clientY };
    }
    if (!single || dragged || cancelled || Math.hypot(event.clientX - gesture.clientX, event.clientY - gesture.clientY) > TAP_DISTANCE) return;
    const element = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-zone]');
    const id = svg.contains(element) ? element.dataset.zone : null;
    const target = coordinates(event.clientX, event.clientY, plane);
    if (event.pointerType === 'mouse' && !options.gallery) {
      if (id) options.tap?.(channels.get(id).zone, target);
      return;
    }
    if (pending && Math.hypot(pending.clientX - event.clientX, pending.clientY - event.clientY) < 33) {
      cancelTap();
      zoomAt(p.x, p.y, camera.zoom >= 4 ? 1 : Math.max(2.4, camera.zoom * 1.8));
      return;
    }
    if (pending) {
      const previous = pending;
      cancelTap();
      if (previous.id) options.tap?.(channels.get(previous.id).zone, previous.target);
    }
    pending = { id, target, clientX: event.clientX, clientY: event.clientY };
    pendingTimer = setTimeout(() => {
      const tap = pending;
      pending = null;
      if (tap?.id) options.tap?.(channels.get(tap.id).zone, tap.target);
    }, DOUBLE_DELAY);
  }
  svg.addEventListener('pointerdown', down);
  svg.addEventListener('pointermove', move);
  svg.addEventListener('pointerup', event => finish(event));
  svg.addEventListener('pointercancel', event => finish(event, true));
  svg.addEventListener('lostpointercapture', event => finish(event, true));
  svg.addEventListener('contextmenu', event => event.preventDefault());
  svg.addEventListener('dblclick', event => {
    if (event.pointerType && event.pointerType !== 'mouse') return;
    if (options.gallery) return;
    const p = coordinates(event.clientX, event.clientY);
    zoomAt(p.x, p.y, camera.zoom >= 4 ? 1 : camera.zoom * 2.2);
  });
  svg.addEventListener('wheel', event => {
    event.preventDefault();
    const p = coordinates(event.clientX, event.clientY);
    zoomAt(p.x, p.y, camera.zoom * (event.deltaY < 0 ? 1.2 : .83));
  }, { passive: false });

  function showFill(zone, at, motion, particles) {
    const item = channels.get(zone.id);
    const previousColor = item.path.getAttribute('fill');
    painted.add(zone.id);
    showRegion(item);
    if (!motion) return;
    const id = `fill-${sequence}-${zone.id}`;
    const clip = svgNode('clipPath', { id });
    clip.append(svgNode('path', { d: zone.d }));
    defs.append(clip);
    const surface = svgNode('path', { d: zone.d, fill: previousColor, class: 'fill-veil', 'pointer-events': 'none' });
    const ink = svgNode('circle', { cx: at.x, cy: at.y, r: 620, fill: level.palette[zone.c - 1], class: 'fill-ink' });
    const spreading = svgNode('g', { 'clip-path': `url(#${id})`, 'pointer-events': 'none' });
    spreading.append(surface, ink);
    item.path.after(spreading);
    const ripples = svgNode('g', { 'clip-path': `url(#${id})` });
    const pulse = svgNode('circle', { cx: at.x, cy: at.y, r: Math.max(35, Math.min(125, zone.r * 4)), fill: '#fffaf2', class: 'fill-pulse' });
    ripples.append(pulse);
    effects.append(ripples);
    if (particles) {
      for (let i = 0; i < 6; i++) {
        const angle = i * Math.PI / 3;
        const spark = svgNode('circle', { cx: at.x, cy: at.y, r: 1.9, fill: '#fff5be', class: 'paint-spark' });
        spark.style.setProperty('--dx', `${Math.cos(angle) * 16}px`);
        spark.style.setProperty('--dy', `${Math.sin(angle) * 16}px`);
        ripples.append(spark);
      }
    }
    setTimeout(() => { spreading.remove(); ripples.remove(); clip.remove(); }, 650);
  }
  return {
    select(color) { selected = color; channels.forEach(showRegion); },
    fill: showFill,
    reset() { place({ x: 0, y: 0, zoom: 1 }); },
    zoom() { zoomAt(W / 2, H / 2, camera.zoom >= 7 ? 1 : camera.zoom * 1.9); },
    hint(zone, focus) {
      clearTimeout(hintTimer);
      effects.querySelector('.hint-marker')?.remove();
      const marker = svgNode('circle', { cx: zone.x, cy: zone.y, r: Math.max(4, Math.min(13, zone.r)), class: 'hint-marker' });
      if (focus) {
        const zoom = clamp(27 / zone.r, 2, MAX_ZOOM);
        place({ zoom, x: W / 2 - zone.x * zoom, y: H / 2 - zone.y * zoom });
      }
      effects.append(marker);
      hintTimer = setTimeout(() => marker.remove(), 4600);
    },
    destroy() { cancelTap(); clearTimeout(hintTimer); pointers.clear(); },
  };
}
