import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { closestPoint, simplify, roundedSegments, svgPath } from './route-geometry.mjs';

const { values: options } = parseArgs({
  options: { check: { type: 'boolean' }, 'review-dir': { type: 'string' } },
});

// The traced samples remain the immutable input; do not repeatedly simplify outputs.
const samples = JSON.parse(readFileSync(new URL('./route-polylines.json', import.meta.url), 'utf8'));
const routesUrl = new URL('../src/data/route-paths.json', import.meta.url);
const routes = JSON.parse(readFileSync(routesUrl, 'utf8'));
function fitBands(input, reviewDirectory) {
  const args = ['-B', '-X', 'utf8', fileURLToPath(new URL('./center-route-bands.py', import.meta.url))];
  if (reviewDirectory) args.push('--review-dir', reviewDirectory);
  const fit = spawnSync(process.env.SHENZHEN_ROUTE_PYTHON ?? 'python', args, {
    input: JSON.stringify(input), encoding: 'utf8', maxBuffer: 8 * 1024 * 1024,
  });
  if (fit.error) throw fit.error;
  if (fit.status !== 0) throw new Error(fit.stderr.trim() || 'Centerline fitting failed');
  return JSON.parse(fit.stdout);
}

const sections = JSON.parse(readFileSync(new URL('../src/data/route-straight-sections.json', import.meta.url), 'utf8'));
const coverage = JSON.parse(readFileSync(new URL('./route-tracing-report.json', import.meta.url), 'utf8'));
const lines = coverage.map(({ id, stationCoverage }) => ({
  id, stationCoverage, color: routes.find(route => route.id === id).color,
}));
const centered = fitBands({ traces: samples, lines });
const corridors = Object.fromEntries(Object.entries(centered).map(([id, points]) => [id, simplify(points, 1.25)]));
for (const section of sections) {
  if (section.followReferenceBends) continue;
  const anchors = coverage.find(route => route.id === section.lineId).stationCoverage;
  const points = corridors[section.lineId];
  const ends = [section.from, section.to].map(name => {
    const anchor = anchors.find(station => station.name === name);
    return closestPoint([anchor.x, anchor.y], points);
  }).sort((a, b) => a.index + a.t - b.index - b.t);
  corridors[section.lineId] = [...points.slice(0, ends[0].index + 1), ends[0].point, ends[1].point, ...points.slice(ends[1].index + 1)];
}
const segments = Object.fromEntries(routes.map(({ id }) => [id, roundedSegments(corridors[id], 10)]));
const reviewedStations = [['10', '岗厦北'], ['13', '深大'], ['2', '后海']];
const inputs = Object.fromEntries(reviewedStations.map(([id, name]) => {
  const { x, y } = coverage.find(route => route.id === id).stationCoverage.find(station => station.name === name);
  const { color } = routes.find(route => route.id === id);
  return [id, { id, anchor: [x, y], color, segments: segments[id], samples: samples[id] }];
}));
// Fit on the rounded curves so simplification and corner trimming cannot
// discard the independently measured centerline on either side of a capsule.
const refined = fitBands(inputs, options['review-dir']);
for (const [id, name] of reviewedStations) {
  segments[id] = refined[id].segments;
  for (const { rows, p90 } of refined[id].stats) {
    console.log(`L${id}/${name} at y=${rows.join('–')}: held-out centerline p90 ${p90.join(' → ')} px`);
  }
}

for (const route of routes) route.paths = [svgPath(segments[route.id])];
const outputs = [
  [routesUrl, `${JSON.stringify(routes, null, 2)}\n`],
  [new URL('../src/data/route-corridors.json', import.meta.url), `${JSON.stringify(corridors)}\n`],
];
for (const [file, content] of outputs) {
  const unchanged = existsSync(file) && readFileSync(file, 'utf8').replace(/\r\n/g, '\n') === content;
  if (options.check) {
    assert(unchanged, `Stale route data: ${fileURLToPath(file)}`);
  } else if (!unchanged) {
    writeFileSync(file, content);
  }
}
console.log(`${options.check ? 'Verified' : 'Cleaned'} ${routes.length} routes with local reference centerlines.`);
