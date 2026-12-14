// Paint-only turnout positions; the service roster and exact host segments
// in express.json still describe the 28 intervals and both station calls.
const turnout = [
  { after: true, near: 26, far: 55 }, // Min'an Ave: west, after the stop
  { after: false, near: 27, far: 58 }, // Chongqing West: north, before the stop
];

const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const parse = d => d.split(' ').filter(s => s.includes(',')).map(s => s.split(',').map(Number));
const svg = points => points.map(([x, y], i) => (i === 0 ? 'M ' : i % 3 === 1 ? 'C ' : '') + x.toFixed(4) + ',' + y.toFixed(4)).join(' ');

function split([a, b, c, d], t) {
  const ab = mix(a, b, t), bc = mix(b, c, t), cd = mix(c, d, t);
  const left = mix(ab, bc, t), right = mix(bc, cd, t);
  const p = mix(left, right, t);
  return [[a, ab, left, p], [p, right, cd, d]];
}

// Cut a local approach at an offset from its station contact without changing
// any of the retained host curve. Cutoffs are inside the adjacent interval.
function divide(points, offset) {
  const i = points.findIndex((p, j) => j % 3 === 0 && distance(p, points[0]) >= offset) - 3;
  if (i < 0) throw new Error('Express turnout is outside the approach');
  const segment = points.slice(i, i + 4);
  let lo = 0, hi = 1;
  for (let j = 0; j < 24; j++) {
    const t = (lo + hi) / 2;
    if (distance(split(segment, t)[1][0], points[0]) < offset) lo = t;
    else hi = t;
  }
  const [left, right] = split(segment, hi);
  return [[...points.slice(0, i), ...left], [...right, ...points.slice(i + 4)]];
}

// The station knot is shared by the express slice and the complete route.
// Follow the side opposite the known express interval through that knot.
function otherSide(route, approach) {
  const points = parse(route.paths[0]);
  const i = points.findIndex((p, j) => j % 3 === 0 && distance(p, approach[0]) < 1e-6);
  const direction = points[i + 3] && distance(points[i + 3], approach[3]) < 1e-6 ? -1
    : points[i - 3] && distance(points[i - 3], approach[3]) < 1e-6 ? 1 : 0;
  if (i < 3 || i > points.length - 4 || !direction) throw new Error('Express turnout station is not an interior host knot');
  return direction > 0 ? points.slice(i) : points.slice(0, i + 1).reverse();
}

function join(incoming, outgoing) {
  const start = incoming.at(-1), end = outgoing[0], span = distance(start, end) / 3;
  const before = incoming.at(-2), after = outgoing[1];
  return [start, mix(start, before, -span / distance(start, before)),
    mix(end, after, -span / distance(end, after)), end];
}

// Keep both path joins in the middle of a dash even when SVG restarts
// the pattern on the next path.
function dashLength(points) {
  let length = 0, last = points[0];
  for (let i = 0; i < points.length - 1; i += 3) {
    const curve = points.slice(i, i + 4);
    for (let j = 1; j <= 12; j++) {
      const p = split(curve, j / 12)[1][0];
      length += distance(last, p);
      last = p;
    }
  }
  return Math.round(length / 8.6) * 8.6;
}

export function expressStrokes(diagram, routes) {
  const curves = diagram.paths.map(parse);
  let turnoutIndex = 0;
  for (const [i, lines] of diagram.pathLines.entries()) {
    if (lines.length !== 2) continue;
    const { after, near, far } = turnout[turnoutIndex++];
    const incoming = curves[i - 1], outgoing = curves[i + 1];
    const approach = [...incoming].reverse();
    if (after) {
      const [extension] = divide(otherSide(routes.find(r => r.id === lines[0]), approach), near);
      curves[i - 1] = [...incoming, ...extension.slice(1)];
      curves[i + 1] = divide(outgoing, far)[1];
    } else {
      const [extension] = divide(otherSide(routes.find(r => r.id === lines[1]), outgoing), near);
      curves[i - 1] = divide(approach, far)[1].reverse();
      curves[i + 1] = [...extension.reverse(), ...outgoing.slice(1)];
    }
    curves[i] = join(curves[i - 1], curves[i + 1]);
  }
  return { ...diagram, paths: curves.map(svg), dashLengths: curves.map(dashLength) };
}
