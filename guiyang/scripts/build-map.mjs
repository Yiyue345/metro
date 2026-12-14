import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { registerDiagram } from '../../shenzhen/src/data/map-registration.mjs';
import { meters } from '../../beijing/scripts/coordinates.mjs';
import { placeLabels, boxesFor, labelGap } from '../../beijing/scripts/layout-labels.mjs';

const file = path => new URL(path, import.meta.url);
const read = path => JSON.parse(readFileSync(file(path), 'utf8'));
const save = (path, data) => writeFileSync(file(path), JSON.stringify(data, null, 2)+'\n');
const { lines: orders, stations: roster } = read('roster.json');
const { edition, scale, crop } = read('source-meta.json');
const meta = { width: crop[2]*scale, height: crop[3]*scale, edition };
const geometry = read('geometry.json');
const english = read('../data/station-english.json');
const coordinates = read('../data/station-coordinates.json');
const transfers = read('../data/transport-transfers.json');
const routes = [], lines = [], colors = {}, contacts = new Map();
for (const [id, names] of Object.entries(orders)) {
  const { anchors, path, color } = geometry[id];
  assert.equal(anchors.length, names.length);
  assert.equal(new Set(names).size, names.length);
  colors[id] = color;
  lines.push({id, name:id+'号线', color});
  routes.push({id, color, width: 4.4*scale, paths:[path]});
  names.forEach((n,i) => {
    if (!contacts.has(n)) contacts.set(n,{});
    contacts.get(n)[id] = anchors[i];
  });
}
assert.deepEqual(lines.map(l=>l.id), ['1','2','3','S1']);
assert.equal(contacts.size, 93);
assert.equal(Object.values(orders).flat().length, 99);

// Source outer ring width, height and orientation. The shared renderer
// adds 0.8 units to either side of the transfer outline.
const outer = {
  林城西路:[8,6.5,0], 北京路:[8,6.5,-28], 喷水池:[8,6.5,-18],
  延安西路:[8,6.5,0], 望城坡:[9.3,7.5,55], 中曹司:[8,6.5,0]
};
const below = new Set('下麦西 阅山湖公园 观山湖公园 白鹭湖 雅关 沙冲路 百花大道 马王庙 黔春路 紫林庵 富源北路 森林公园 见龙洞 小碧 云盘 顺海 新添 师范学院 东风 皂角坝 星月湖 大龙井 天河潭 石板哨 金竹'.split(' '));
const above = new Set('窦官 国际生态会议中心 贵医 高新路'.split(' '));
const west = new Set('诚信路 北京西路 延安西路 黔灵山公园 洛湾'.split(' '));
const symbols = {}, anchors = {};
// Match the conventional 1.8-unit ring on a 10-unit station without
// narrowing the reference footprint. Transfer rings inherit the same scale.
const normalDiameter = 5.4 * scale;
const ringScale = normalDiameter / 10;
const stations = roster.map(({id, aliases, lines}) => {
  const points = contacts.get(id);
  assert.deepEqual(new Set(Object.keys(points)),new Set(lines));
  assert.equal(lines.length,outer[id]?2:1,id);
  const [x,y] = points[lines[0]];
  for (const [u,v] of Object.values(points)) assert(Math.hypot(u-x,v-y)<1,id);
  const [width,height,angle] = outer[id]
    ? [outer[id][0]*scale-1.6,outer[id][1]*scale-1.6,outer[id][2]]
    : [normalDiameter,normalDiameter,0];
  symbols[id] = {parts:[{x,y,width,height,angle,lines,transfer:!!outer[id],ringScale}]};
  // Preserve the preferred label side, but let the shared layout account
  // for line width, English wrapping, neighbouring stations and badges.
  const half = id.length * 7;
  const tx = x+(above.has(id)||below.has(id)?0:(west.has(id)?-1:1)*(half+14));
  const baseline = y+(above.has(id)?-23:below.has(id)?27:5);
  anchors[id] = {label:[tx-half,baseline-14,tx+half,baseline+1]};
  return {id,name:id,x,y,lines,aliases};
});
assert.equal(stations.length,93);
const registration = registerDiagram(stations,coordinates,meta.width);
const errors = stations.map(({id})=>[id,+meters(coordinates[id],registration.stationCoordinates[id]).toFixed(2)]).sort((a,b)=>b[1]-a[1]);
// Keep bilingual text and adjacent transport badges clear of curved sections.
const overrides = {
  下麦西: {"fontSize": 14, "englishLineLength": 36, "x": 1921.06, "y": 846.63, "anchor": "middle"},
  老湾塘: {"fontSize": 14, "englishLineLength": 36, "x": 2021.12, "y": 869.35, "anchor": "start"},
  林城西路: {"fontSize": 14, "englishLineLength": 22, "x": 2272.7, "y": 941.16, "anchor": "start"},
  国际生态会议中心: {"fontSize": 14, "englishLineLength": 22, "x": 2523.88, "y": 940.94, "anchor": "middle"},
  贵阳北站: {"fontSize": 14, "englishLineLength": 36, "x": 2771.87, "y": 1202.54, "anchor": "start"},
  八鸽岩: {"fontSize": 14, "englishLineLength": 36, "x": 3027.62, "y": 1383.04, "anchor": "start"},
  北京路: {"fontSize": 14, "englishLineLength": 36, "x": 3059.99, "y": 1444.53, "anchor": "start"},
  白云北路: {"fontSize": 14, "englishLineLength": 22, "x": 2336.56, "y": 451.1, "anchor": "start"},
  茶园: {"fontSize": 14, "englishLineLength": 36, "x": 2322.13, "y": 1384.23, "anchor": "start"},
  百花大道: {"fontSize": 14, "englishLineLength": 36, "x": 2422.44, "y": 1496.83, "anchor": "middle"},
  黔春路: {"fontSize": 14, "englishLineLength": 36, "x": 2793.81, "y": 1534.79, "anchor": "end"},
  延安西路: {"fontSize": 14, "englishLineLength": 16, "x": 2951.8, "y": 1565.04, "anchor": "end"},
  省人民医院: {"fontSize": 14, "englishLineLength": 36, "x": 3220.31, "y": 1586.1, "anchor": "start"},
  太慈桥: {"fontSize": 14, "englishLineLength": 36, "x": 2840.25, "y": 1808.1, "anchor": "start"},
  茶店: {"fontSize": 14, "englishLineLength": 36, "x": 3292.75, "y": 1228.79, "anchor": "start"},
  高新路: {"fontSize": 14, "englishLineLength": 36, "x": 3662.25, "y": 985.6, "anchor": "end"},
  皂角坝: {"fontSize": 14, "englishLineLength": 36, "x": 941.5, "y": 2659.7, "anchor": "middle"},
  贵安: {"fontSize": 14, "englishLineLength": 36, "x": 1101.5, "y": 2677.54, "anchor": "start"},
  数谷大道: {"fontSize": 14, "englishLineLength": 36, "x": 1286.13, "y": 2761.23, "anchor": "start"},
  天河潭: {"fontSize": 14, "englishLineLength": 36, "x": 1934.69, "y": 2878.45, "anchor": "middle"},
};
const {positions,scores} = placeLabels(stations,symbols,anchors,english,routes,transfers,meta.height,overrides,
  {width:meta.width,origin:[0,0],prioritizeProximity:true});
const boxes = stations.map(s=>boxesFor(s,positions[s.id],english[s.id],transfers[s.id]?.length??0));
let minGap = Infinity;
for (const [i,box] of boxes.entries()) {
  for (const other of boxes.slice(i+1)) minGap = Math.min(minGap,labelGap(box,other));
}
assert(minGap >= 5, 'Station labels too close');
assert(errors[0][1] < 200, 'Check diagram registration');
for (const [id,score] of Object.entries(scores)) {
  assert.equal(score.collisionPixels,0,id);
  assert.equal(score.routePixels,0,id);
  assert.equal(score.confusion,0,id);
  assert(score.stationDistance <= 22,id);
}
const report = {minGap,errors,scores};
save('review.json',report);
console.log('Minimum label gap',minGap,'Maximum registration error (m)',errors[0]);
save('station-order.json',orders);
for (const [key,value] of Object.entries({'station-labels':positions,'route-paths':routes,
  'station-symbols':symbols,'line-colors':colors})) save('../data/'+key+'.json',value);
writeFileSync(file('../data/stations.ts'),[
  "import type { MetroStation as Station } from '../../shenzhen/src/data/metro-city';",
  'export const plannedStations: Station[] = [];',
  'export const mapMeta = '+JSON.stringify(meta)+';',
  'export const lines = '+JSON.stringify(lines,null,2)+';',
  'export const stations: Station[] = '+JSON.stringify(stations,null,2)+';', ''
].join('\n'));
for (const [name,initial] of [['visited-stations','[]'],['station-notes','{}']]) {
  try { writeFileSync(file('../data/'+name+'.json'),initial+'\n',{flag:'wx'}); }
  catch (e) { if(e.code!=='EEXIST') throw e; }
}

