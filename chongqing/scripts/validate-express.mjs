import { expressStrokes } from './express-strokes.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const data = name => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8'));
const routes = data('line-colors');
const service = data('express-service');
const diagram = data('express');
const roster = JSON.parse(readFileSync(new URL('./station-order.json', import.meta.url), 'utf8'));
const known = roster.lines ?? roster;
const via = [], lines = [];
for (const { line, stations } of service.segments) {
  assert.ok(routes[line], `Unknown 直快 route: ${line}`);
  const order = known[line];
  assert(Array.isArray(order), `No roster for ${line}`);
  const indexes = stations.map(id => order.indexOf(id));
  assert(indexes.length > 1 && indexes.every(index => index >= 0));
  for (let i = 1; i < indexes.length; i++) {
    const a = indexes[i - 1], b = indexes[i];
    assert(Math.abs(a - b) === 1 || (line === 'Loop' && Math.abs(a - b) === order.length - 1),
      `Nonadjacent express stations: ${line}, ${stations[i - 1]} → ${stations[i]}`);
  }
  if (via.length) assert.equal(stations[0], via.at(-1), `Broken through-service connection: ${line}`);
  via.push(...stations.slice(via.length ? 1 : 0));
  lines.push(line);
}
assert.equal(via.length, 29);
assert.equal(new Set(via).size, 29);
assert.deepEqual([via[0], via.at(-1)], ['唐家沱', '跳磴']);
assert.deepEqual(lines, ['4', 'Loop', '5']);
assert.equal(service.stops.length, 12);
assert.deepEqual(service.stops, via.filter(id => service.stops.includes(id)));
assert.deepEqual(diagram.stops, service.stops);
assert.deepEqual(diagram.passes, via.filter(id => !service.stops.includes(id)));
assert.deepEqual(new Set(diagram.lines), new Set(lines));
assert(diagram.paths.length && diagram.paths.every(p => /^M[\s,\d.+-]/.test(p) && /^[MLCQZHVSAmlcqzhvsa\d.,\s+eE-]+$/.test(p) && !/Infinity|NaN/.test(p)));
if (diagram.pathLines !== undefined) {
  assert.equal(diagram.pathLines.length, diagram.paths.length);
  assert(diagram.pathLines.every(ids => ids.length && ids.every(id => lines.includes(id))));
}
// Validate the actual turnout geometry, not only the service roster.
assert.deepEqual(diagram.pathLines,[['4'],['4','Loop'],['Loop'],['Loop','5'],['5']]);
const paint = expressStrokes(diagram, data('route-paths'));
const curves = paint.paths.map(path => path.split(' ').filter(pt=>pt.includes(',')).map(pt=>pt.split(',').map(Number)));
const vector = (a,b) => [b[0]-a[0], b[1]-a[1]];
for (const [i,curve] of curves.entries()) {
  const periods = paint.dashLengths[i] / 8.6;
  assert(periods>0 && Math.abs(periods-Math.round(periods))<1e-6, 'Unmatched dash phase');
  assert(curve.every(pt=>pt.every(Number.isFinite)));
  if (!i) continue;
  const prev = curves[i-1];
  assert.deepEqual(prev.at(-1),curve[0],'Express join mismatch');
  const [a,b] = vector(prev.at(-2),prev.at(-1)), [c,d] = vector(curve[0],curve[1]);
  assert((a*c+b*d) / (Math.hypot(a,b)*Math.hypot(c,d))>.9999,'Abrupt express join');
}
const symbols = data('station-symbols');
// Relative to the Tangjiatuo → Tiaodeng service direction: after
// Min'an, before Chongqing West. The white casing must also clear the
// station at its largest (selected) state.
for (const [i,id,after] of [[1,'民安大道',true],[3,'重庆西站',false]]) {
  const [{x,y,width,height,angle}] = symbols[id].parts;
  const path = curves[i];
  assert.equal(path.length,4);
  const rad = angle * Math.PI / 180;
  const ux = Math.cos(rad), uy = Math.sin(rad);
  const halfSpine = (width - height) / 2 * 1.28;
  const radius = (height + 1.6) / 2 * 1.28;
  for (let j=0; j<=60; j++) {
    const t=j/60, s=1-t, w=[s**3,3*s*s*t,3*s*t*t,t**3];
    const dx=path.reduce((v,p,k)=>v+w[k]*p[0],0)-x;
    const dy=path.reduce((v,p,k)=>v+w[k]*p[1],0)-y;
    const along=dx*ux+dy*uy, cross=dy*ux-dx*uy;
    assert(Math.hypot(Math.max(0,Math.abs(along)-halfSpine),cross)-radius > 2,
      id+' turnout casing overlaps selected station');
    const [vx,vy]=vector(path[0],path[3]);
    assert((dx*vx+dy*vy)*(after?1:-1)>0,id+' turnout must stay on one side');
  }
}
for (const [id, p] of Object.entries(diagram.markers ?? {})) {
  assert(diagram.stops.includes(id), 'Only served stations may have marker placements');
  assert(Number.isFinite(p.x) && Number.isFinite(p.y));
}
console.log(`重庆直快：${lines.join(' → ')}，${via.length - 1} 区间、${diagram.stops.length} 停靠、${diagram.passes.length} 越站。`);
