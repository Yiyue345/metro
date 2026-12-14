import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { closestPoint, mix, roundedSegments, sampleSegments, simplify, svgPath } from './route-geometry.mjs';

const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const corridors = read('../src/data/route-corridors.json');
const routes = read('../src/data/route-paths.json');
const coverage = read('./route-tracing-report.json');
const sections = read('../src/data/route-straight-sections.json');
const osm = read('./osm-central-tracks-source.json');
// Pixel noise must not turn a straight corridor into a smoothed wave.
assert.deepEqual(simplify([[0, 0], [25, .8], [50, -.6], [75, .5], [100, 0]]), [[0, 0], [100, 0]]);
assert(simplify([[0, 0], [50, 0], [50, 50]]).length === 3, 'Must retain a real turn');
// A gradient inside a transfer symbol can be several pixels away from the
// actual through track. These contacts come from the visible flanking bands.
const reviewedContacts = new Map([
  ['2/岗厦北', [2787.5, 3130]],
  ['7/安托山', [2260, 3049]],
  ['4/市民中心', [2727.5, 3131]],
]);
const sampledRoutes = new Map();
let maximum = 0;
let maxTangentAngle = 0;
for (const route of coverage) {
  const { id } = route;
  const { paths } = routes.find(candidate => candidate.id === id);
  assert.equal(paths.length, 1, `Expected one continuous route: ${id}`);
  if (!['2', '10', '13'].includes(id)) {
    assert.equal(paths[0], svgPath(roundedSegments(corridors[id], 10)), `Unexpected route change: ${id}`);
  }
  const [move, ...commands] = paths[0].split(' C ');
  assert(move.startsWith('M ') && commands.length, `Invalid cubic path: ${id}`);
  const parsePoints = command => command.split(' ').map(point => point.split(',').map(Number));
  let [start] = parsePoints(move.slice(2));
  const segments = commands.map(command => {
    const points = parsePoints(command);
    assert(points.length === 3 && [start, ...points].every(point => point.length === 2 && point.every(Number.isFinite)),
      `Invalid cubic coordinates: ${id}`);
    const segment = [start, ...points];
    start = points[2];
    return segment;
  });
  for (let i = 1; i < segments.length; i++) {
    const [, , p2, join] = segments[i - 1];
    const [, p1] = segments[i];
    const [ax, ay] = join.map((value, axis) => value - p2[axis]);
    const [bx, by] = p1.map((value, axis) => value - join[axis]);
    assert(Math.hypot(ax, ay) && Math.hypot(bx, by), `Zero tangent: ${id}/${i}`);
    const angle = Math.atan2(Math.abs(ax * by - ay * bx), ax * bx + ay * by) * 180 / Math.PI;
    maxTangentAngle = Math.max(maxTangentAngle, angle);
    assert(angle < .1, `Tangent discontinuity: ${id}/${i} (${angle} degrees)`);
  }
  const points = sampleSegments(segments, .5);
  sampledRoutes.set(id, points);
  for (const station of route.stationCoverage) {
    const contact = reviewedContacts.get(id + '/' + station.name);
    const distance = closestPoint(contact ?? [station.x, station.y], points).distance;
    if (contact) assert(distance < 1, 'Off reference track at ' + station.name);
    maximum = Math.max(maximum, distance);
    assert(distance < 4.5, `Cleaned route left its station: ${route.id}/${station.name}`);
  }
}
for (const section of sections) {
  assert(section.osmWayIds.every(id => osm.ways.some(way => way.id === id)), 'Missing OSM evidence');
  if (section.followReferenceBends) continue;
  const anchors = coverage.find(route => route.id === section.lineId).stationCoverage;
  const corridor = corridors[section.lineId];
  const ends = [section.from, section.to].map(name => {
    const station = anchors.find(s => s.name === name);
    return closestPoint([station.x, station.y], corridor).point;
  });
  const samples = sampledRoutes.get(section.lineId);
  for (const t of [.25, .5, .75]) {
    assert(closestPoint(mix(...ends, t), samples).distance < .01, `Straight section bent: ${section.lineId}`);
  }
}
// Check the exposed centreline as well as the part under the station ring.
for (const [id, samples] of [
  ['4', [[2727, 3105], [2728, 3156]]],
  ['2', [[2700, 3134], [2755, 3130]]],
  ['11', [[2690, 3141], [2745, 3138], [2786, 3144]]],
]) {
  for (const point of samples) {
    assert(closestPoint(point, sampledRoutes.get(id)).distance < 1.5, 'Reference deviation on line ' + id + ' at ' + point);
  }
}
console.log(`Validated ${sections.length} OSM-reviewed sections, station coverage (max ${maximum.toFixed(2)} px) and cubic joins (max ${maxTangentAngle.toFixed(3)}°).`);
