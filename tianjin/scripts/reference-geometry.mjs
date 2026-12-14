export const crop = [50, 135, 4875, 2955];
export const excludedCorner = [4165, 2365, 4875, 2955];

export const palette = {
  1: [202, 37, 42], 2: [239, 226, 21], 3: [0, 147, 185],
  4: [1, 131, 73], 5: [218, 99, 23], 6: [158, 60, 120],
  7: [181, 132, 82], 8: [109, 73, 139], 9: [0, 91, 169],
  10: [192, 216, 0], 11: [0, 75, 133], z4: [145, 118, 166],
  jinjing: [227, 167, 178],
};

const ocrAliases = { 卞兴: '卡兴', 徐庄子: '·徐庄子', 渌水道: '绿水道' };
const directions = Array.from({ length: 16 }, (_, i) => [Math.cos(i * Math.PI / 8), Math.sin(i * Math.PI / 8)]);
const centerSamples = [[0, 0], [-2, 0], [2, 0], [0, 2], [0, -2], [-1, -1], [1, -1], [-1, 1], [1, 1]];

export function referencePaths(amap) {
  return amap.l.map(line => {
    let id = line.ln.replace('号线', '');
    if (id === 'Z4线') id = 'z4';
    if (id === '津静线') id = 'jinjing';
    return { id, key: id === '4' ? (line.st[0].n === '小街' ? '4-north' : '4-south') : id,
      name: line.ln, stops: line.st };
  }).sort((a, b) => (+a.id || 100) - (+b.id || 100));
}

export function imageGeometry({ data, width, height }) {
  const index = (x, y) => (Math.round(y) * width + Math.round(x)) * 4;
  const light = (x, y) => {
    const i = index(x, y);
    return Math.min(data[i], data[i + 1], data[i + 2]) / 255;
  };
  const dark = (x, y) => {
    const i = index(x, y);
    const a = data[i], b = data[i + 1], c = data[i + 2];
    return Math.max(a, b, c) < 133 && Math.max(a, b, c) - Math.min(a, b, c) < 65;
  };
  const weight = (x, y, line) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return 0;
    const i = index(x, y), [r, g, b] = palette[line];
    const a = data[i] - r, c = data[i + 1] - g, f = data[i + 2] - b;
    const limit = line === 'jinjing' ? 48 : line === 'z4' ? 56 : 51;
    const squared = a * a + c * c + f * f;
    return squared < limit * limit ? 1 - Math.sqrt(squared) / limit : 0;
  };
  // Palette proximity alone accepts tinted grey and adjacent tracks after
  // JPEG compression. Only the nearest live line can vote for the axis.
  const colors = Object.entries(palette);
  const rivals = Object.fromEntries(colors.map(([line]) =>
    [line, colors.filter(([other]) => other !== line).map(([, rgb]) => rgb)]));
  const clean = (x, y, line) => {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || x >= width || y < 0 || y >= height) return false;
    const i = index(x, y), r = data[i], g = data[i + 1], b = data[i + 2];
    const high = Math.max(r, g, b);
    if (high < 105 || high - Math.min(r, g, b) < 26) return false;
    const error = ([R, G, B]) => (r - R)**2 + (g - G)**2 + (b - B)**2;
    const own = error(palette[line]);
    return own <= 39**2 && rivals[line].every(rgb => own < error(rgb));
  };
  return { light, dark, weight, clean };
}

const extend = ([x, y, r, b], m) => [Math.floor(x - m), Math.floor(y - m), Math.ceil(r + m), Math.ceil(b + m)];
const boxDistance = (x, y, [l, t, r, b]) => Math.hypot(Math.max(l - x, 0, x - r), Math.max(t - y, 0, y - b));

function components([x0, y0, x1, y1], dark) {
  const width = x1 - x0, height = y1 - y0, marked = new Uint8Array(width * height), found = [];
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = y * width + x;
    if (marked[i] || !dark(x0 + x, y0 + y)) continue;
    const pixels = [[x, y]];
    marked[i] = 1;
    for (let k = 0; k < pixels.length; k++) {
      const [X, Y] = pixels[k];
      for (let yy = Math.max(0, Y - 1); yy <= Math.min(height - 1, Y + 1); yy++)
        for (let xx = Math.max(0, X - 1); xx <= Math.min(width - 1, X + 1); xx++) {
          const j = yy * width + xx;
          if (!marked[j] && dark(x0 + xx, y0 + yy)) {
            marked[j] = 1;
            pixels.push([xx, yy]);
          }
        }
    }
    if (pixels.length > 19) found.push(pixels.map(([u, v]) => [x0 + u, y0 + v]));
  }
  return found;
}

function traceRays(weight, x, y, line, start, end) {
  return directions.map(([dx, dy]) => {
    let sum = 0;
    for (let r = start; r <= end; r++) sum += weight(x + dx * r, y + dy * r, line);
    return sum / (end - start + 1);
  });
}

function measureOutline(pixels) {
  let best;
  // Minimum-area oriented outer box, corrected by one pixel for raster sampling.
  for (let angle = 0; angle < 180; angle += 2) {
    const radians = angle * Math.PI / 180, c = Math.cos(radians), s = Math.sin(radians);
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const [x, y] of pixels) {
      const u = x * c + y * s, v = y * c - x * s;
      minX = Math.min(u, minX); maxX = Math.max(u, maxX);
      minY = Math.min(v, minY); maxY = Math.max(v, maxY);
    }
    const width = maxX - minX + 1, height = maxY - minY + 1, area = width * height;
    if (best && best.area <= area) continue;
    const u = (maxX + minX) / 2, v = (maxY + minY) / 2;
    best = { x: u * c - v * s, y: u * s + v * c, width: Math.max(width, height),
      height: Math.min(width, height), angle: (angle + (width < height ? 90 : 0)) % 180, area };
  }
  return best;
}

export function findAnchors(raw, paths, ocr, overrides = {}) {
  const { light, dark, weight } = imageGeometry(raw);
  const memberships = new Map();
  for (const p of paths) for (const s of p.stops) {
    if (!memberships.has(s.n)) memberships.set(s.n, []);
    memberships.get(s.n).push(p.id);
  }
  const endpoints = new Set(paths.flatMap(p => [p.stops[0].n, p.stops.at(-1).n]));
  const references = new Map([...memberships].map(([n]) => [n, overrides[n]?.label ??
    ocr.find(o => o[0] === (ocrAliases[n] ?? n))?.slice(2)]));
  const found = {}, matches = {};
  for (const [n, lines] of [...memberships].sort((a, b) => b[1].length - a[1].length)) {
    const label = references.get(n);
    if (!label) throw new Error('Missing reference label for ' + n);
    if (overrides[n]?.parts) {
      found[n] = { label, ...overrides[n] };
      continue;
    }
    let options = [];
    if (lines.length > 1) {
      options = components(extend(label, 45), dark).map(pixels => {
        const shape = measureOutline(pixels), { x, y, width, height } = shape;
        if (height < 7 || width > 60 || height > 40) return null;
        // Closed glyphs can match the black outline and distant tracks.
        // Verify the capsule contains a core in at least one member line's color.
        const coreRadius = Math.min(4, Math.floor(height / 2) - 1);
        const hasCore = lines.some(id => directions.some(([dx, dy]) => {
          for (let r = 0; r <= coreRadius; r++) {
            if (weight(x + r * dx, y + r * dy, id) >= .35) return true;
          }
          return false;
        }));
        if (!hasCore) return null;
        const agreement = lines.map(id => Math.max(...traceRays(weight, x, y, id,
          Math.max(6, Math.floor(height / 2) + 1), Math.max(15, Math.round(width / 2) + 8))));
        const score = agreement.reduce((sum, v) => sum + v, 0) * 2.8 + Math.min(1, pixels.length / 48)
          - boxDistance(x, y, label) * .024;
        return { ...shape, score, agreement };
      }).filter(Boolean);
    } else {
      const id = lines[0], doubled = id === 'z4' || id === 'jinjing';
      const [l, t, r, b] = extend(label, 44);
      const neighbors = Object.values(found).flatMap(o => o.parts).filter(p => boxDistance(p.x, p.y, label) < 40);
      for (let y = t; y <= b; y++) for (let x = l; x <= r; x++) {
        const distance = boxDistance(x, y, label);
        if (distance > 44 || weight(x, y, id) < .40 ||
            neighbors.some(p => Math.hypot(p.x - x, p.y - y) < 7)) continue;
        const center = centerSamples.reduce((sum, [dx, dy]) => sum + weight(x + dx, y + dy, id), 0) / centerSamples.length;
        if (center < .35) continue;
        const whiteRing = directions.reduce((sum, [u, v]) =>
          sum + Math.max(light(x+u*3.9,y+v*3.9), light(x+u*4.7,y+v*4.7)), 0) / directions.length;
        if (whiteRing < .80) continue;
        const ray = traceRays(weight, x, y, id, doubled ? 6 : 5, doubled ? 13 : 10);
        let opposition = 0;
        for (let i = 0; i < 16; i++)
          opposition = Math.max(opposition, ray[i] + Math.max(ray[(i+7)%16], ray[(i+8)%16], ray[(i+9)%16]));
        const peak = Math.max(...ray);
        const score = (endpoints.has(n) ? opposition * .18 + peak * .54 : opposition * .45 + peak * .15)
          + whiteRing * 4.8 + center - distance * .009;
        options.push({ x, y, width: 9, height: 9, angle: 0, score, agreement: [whiteRing, opposition, peak] });
      }
    }
    options.sort((a, b) => b.score - a.score);
    const [{ x, y, width, height, angle, agreement, score } = {}] = options;
    if (!Number.isFinite(x)) throw new Error('No station shape found for ' + n);
    found[n] = { label, parts: [{ x, y, width, height, angle, lines, transfer: lines.length > 1 }] };
    matches[n] = { score, agreement, alternatives: options.filter(p => Math.hypot(p.x-x,p.y-y) > 6).slice(0,3) };
  }
  return { found, matches };
}
