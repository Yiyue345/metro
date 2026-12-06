import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerDiagram } from '../../shenzhen/src/data/map-registration.mjs';

const data = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const stationModule = readFileSync(new URL('../data/stations.ts', import.meta.url), 'utf8');
const stations = JSON.parse(stationModule.split('export const stations: Station[] = ')[1].replace(/;\s*$/, ''));
const byId = new Map(stations.map(station => [station.id, station]));
const meta = data('../data/source-meta.json');
const symbols = data('../data/station-symbols.json');
const labels = data('../data/station-labels.json');
const coordinates = data('../data/station-coordinates.json');
const routes = data('../data/route-paths.json');
const paths = data('./line-paths.json');
const contacts = data('./route-anchors.json');
const waypoints = data('./route-waypoints.json');
const tracing = data('./route-review.json');
const auxiliary = data('./baidu-stop-source.json');
const transfers = data('../data/transfer-links.json');
const planned = data('../data/planned-stations.json');

assert.equal(meta.edition, '2026.11');
assert.equal(meta.width, meta.crop[2] - meta.crop[0]);
assert.equal(meta.height, meta.crop[3] - meta.crop[1]);
assert.equal(byId.size, stations.length);
assert.equal(new Set(stations.map(({ x, y }) => `${x},${y}`)).size, stations.length);
assert.equal(stations.length, 366);
assert.equal(Object.keys(auxiliary).length, 67);
assert.equal(planned.length, 0);
for (const dataset of [symbols, labels, coordinates]) {
  assert.deepEqual(Object.keys(dataset).sort(), [...byId.keys()].sort());
}

const counts = { 1: 32, 2: 38, 3: 24, 4: 37, 5: 27, 6: 32, 7: 36, 8: 26, 11: 23,
  12: 37, 16: 14, 19: 7, 21: 18, chedu: 22, l1: 17, l2: 25, l3: 15, skyrail: 6 };
assert.equal(routes.length, Object.keys(counts).length);
const capsuleByLine = new Map(routes.map(route => [route.id, []]));
for (const [id, symbol] of Object.entries(symbols)) {
  for (const part of symbol.parts) {
    if (part.transfer && part.width > part.height) {
      for (const line of part.lines) capsuleByLine.get(line).push(id);
    }
  }
}
function checkContact(id, line, [x, y]) {
  const part = symbols[id].parts.find(part => part.lines.includes(line));
  const angle = part.angle * Math.PI / 180;
  const dx = x - part.x;
  const dy = y - part.y;
  const along = dx * Math.cos(angle) + dy * Math.sin(angle);
  const across = -dx * Math.sin(angle) + dy * Math.cos(angle);
  const cap = Math.max(Math.abs(along) - (part.width - part.height) / 2, 0);
  assert(Math.hypot(cap, across) <= part.height / 2, `${line}: ${id} contact outside its capsule`);
}
for (const [id, lineContacts] of Object.entries(contacts)) {
  assert.deepEqual(Object.keys(lineContacts).sort(), [...byId.get(id).lines].sort(), id);
  for (const [line, point] of Object.entries(lineContacts)) checkContact(id, line, point);
}
for (const route of routes) {
  const [ordered] = paths[route.id];
  assert.equal(new Set(ordered).size, counts[route.id], route.id);
  assert.equal(ordered[0] === ordered.at(-1), route.id === '12', route.id);
  assert.equal(route.paths.length, 1);
  for (const d of [...route.paths, ...(route.branchPaths ?? [])]) {
    assert.match(d, /^M \d+(?:\.\d+)?,\d+(?:\.\d+)?(?: C (?:\d+(?:\.\d+)?,\d+(?:\.\d+)? ){2}\d+(?:\.\d+)?,\d+(?:\.\d+)?)+$/);
    for (const [, x, y] of d.matchAll(/([\d.]+),([\d.]+)/g)) {
      assert(+x <= meta.width && +y <= meta.height, route.id);
    }
  }
  const intervals = new Set(ordered.slice(1).map((id, index) => `${ordered[index]}→${id}`));
  if (route.id === 'l1') intervals.add('光谷:创业街→光谷:华中大');
  for (const interval of Object.keys(waypoints[route.id] ?? {})) {
    assert(intervals.has(interval), `${route.id}: unused waypoints for ${interval}`);
  }
  const [verification] = tracing[route.id];
  assert.equal(verification.segments.length, ordered.length - 1);
  assert(verification.curve.maxTracedCorridorDeviation < 4.5, route.id);
  assert(verification.maxStationDistance <= 3.5, route.id);
  assert(verification.capsuleContacts, `${route.id}: rebuild route-review.json with build-map.py`);
  assert.deepEqual(Object.keys(verification.capsuleContacts).sort(), capsuleByLine.get(route.id).sort(), route.id);
  for (const [id, point] of Object.entries(verification.capsuleContacts)) {
    checkContact(id, route.id, point);
    if (contacts[id]?.[route.id]) assert.deepEqual(point, contacts[id][route.id]);
  }
  for (const segment of verification.segments) assert(segment.directLength > 0, JSON.stringify(segment));
  for (const id of new Set(ordered)) {
    const station = byId.get(id);
    assert(station?.lines.includes(route.id), `${route.id}: ${id}`);
    assert(verification.stationDistances[id] <= 3.5, `${route.id}: ${id} misses its tracing anchor`);
  }
}
assert.deepEqual(paths['21'][0].slice(0, 3), ['中一路', '新春', '后湖大道']);
assert.deepEqual(byId.get('中一路').lines, ['8', '12', '21']);
assert.equal(symbols['新荣'].joined, true);
assert.equal(symbols['新荣'].parts.length, 2);
assert.equal(symbols['光霞'].joined, true);
assert.deepEqual(symbols['光霞'].parts.map(({ lines }) => lines), [['12'], ['5']]);
assert.equal(transfers.virtual.length, 8);
for (const group of Object.values(transfers)) for (const [a, b] of group) {
  assert(byId.has(a) && byId.has(b));
  assert(symbols[a].connections.some(connection => connection.x2 === byId.get(b).x && connection.y2 === byId.get(b).y));
}

const controls = stations.filter(station => station.lines.some(id => /^\d+$/.test(id)));
const registration = registerDiagram(controls, coordinates, meta.width);
const meters = controls.map(station => {
  const source = coordinates[station.id];
  const display = registration.stationCoordinates[station.id];
  return Math.hypot((source.lon - display.lon) * 96_000, (source.lat - display.lat) * 111_000);
}).sort((a, b) => a - b);
console.log(JSON.stringify({
  lines: routes.length, stations: stations.length, coordinates: Object.keys(coordinates).length,
  intervals: Object.values(tracing).flat().reduce((total, route) => total + route.segments.length, 0),
  capsuleStations: new Set([...capsuleByLine.values()].flat()).size,
  capsuleContacts: [...capsuleByLine.values()].flat().length,
  maxStationDistance: Math.max(...Object.values(tracing).flat().map(route => route.maxStationDistance)),
  registrationMedianMeters: Math.round(meters[Math.floor(meters.length / 2)]),
  registrationP95Meters: Math.round(meters[Math.floor(meters.length * .95)]),
  registrationMaxMeters: Math.round(meters.at(-1)),
}, null, 2));
