import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { registerDiagram } from '../../shenzhen/src/data/map-registration.mjs';
import { wgs84, meters } from '../../beijing/scripts/coordinates.mjs';
import { placeLabels, boxesFor, labelGap } from '../../beijing/scripts/layout-labels.mjs';

const file = path => new URL(path, import.meta.url);
const read = path => JSON.parse(readFileSync(file(path), 'utf8'));
const save = (path, data) => writeFileSync(file(path), JSON.stringify(data, null, 2)+'\n');
const geometry = read('geometry.json');
const source = read('amap.json');
const transfers = read('../data/transport-transfers.json');
const joined = read('transfer-topology-overrides.json');
const meta = {width:5250, height:3750, edition:'2026.05'};
const byName = new Map(), english = {}, coordinates = {}, symbols = {}, anchors = {};
const routes = [], lines = [], colors = {};
const aliases = {
  周水子机场:['机场','机场站','大连周水子国际机场','ZHOUSHUIZI AIRPORT'],
  大连站:['大连火车站'], 大连北站:['大连火车北站'], 十九局:['CR 19th Bureau'],
  双D港:['双Ｄ港','双迪港'], 一二九街:['129街'], 辽师大:['辽宁师范大学'],
};
const capsules = {
  大连北站:[2689.6,2477.3,16,11,61], 西安路:[2601,3062.5,16,11,0],
  青泥洼桥:[2793.5,3025,16,11,30], 河口:[2283.5,3426.5,14,11,-35],
  开发区:[3408.75,2259.25,17,12,51], 九里:[3268.5,1741.25,17,12,-78],
};
const below = new Set('大连北站 后革 卫生中心 体育中心 南关岭 周水子机场 湾家 辽师大 交通大学 人民广场 一二九街 劳动公园 会议中心 中山广场 东港 东海 秀月街 虎滩公园 学苑广场 金马路 大连湾 开发区 保税区 双D港 小窑湾 黄泥川 塔河湾 旅顺 旅顺新港 普湾体育场'.split(' '));
const above = new Set('马栏广场 大连站 港湾广场 十九局 铁山 普兰店振兴街'.split(' '));
const west = new Set('姚家 香工街 中长街 兴工街 青泥洼桥 后关 后盐 龙王塘'.split(' '));
const orders = {};
for (const id of ['1','2','3','5','12','13']) {
  const name = id+'号线';
  const {color} = geometry[id];
  lines.push({id,name,color});
  colors[id] = color;
  const paths = [];
  for (const key of id==='3'?['3','3b']:[id]) {
    const stops = source.l.find(l=>l.ln===(key==='3b'?'地铁3号线支线':name)).st;
    const {anchors:points,path} = geometry[key];
    assert.equal(stops.length,points.length);
    paths.push(path);
    orders[key] = [];
    for (const [i,stop] of stops.entries()) {
      const n = stop.n==='机场'?'周水子机场':stop.n;
      orders[key].push(n);
      const [cx,cy] = points[i];
      if (!byName.has(n)) {
        const [x,y,width,height,angle] = capsules[n] ?? [cx,cy,10,10,0];
        const parts = joined[n]?.parts;
        const station = {id:n,name:n,x:parts?(parts[0].x+parts[1].x)/2:x,
          y:parts?(parts[0].y+parts[1].y)/2:y,lines:[],
          aliases:[stop.sp.replace(/([a-z])([A-Z])/g,'$1 $2'),...(aliases[n]??[]),...(n.endsWith('站')?[]:[n+'站'])]};
        byName.set(n,station);
        english[n] = ({十九局:'CR 19th Bureau',周水子机场:'Zhoushuizi Airport'})[n] ?? stop.multilang.n.en;
        coordinates[n] = wgs84(stop.sl,[121,38.7,122.1,39.55]);
        symbols[n] = joined[n] ?? {parts:[{x,y,width,height,angle,lines:station.lines,transfer:!!capsules[n]}]};
        const half = n.length*7;
        const tx = x+(above.has(n)||below.has(n)?0:(west.has(n)?-1:1)*(half+10));
        const baseline = y+(above.has(n)?-21:below.has(n)?25:5);
        anchors[n] = {label:[tx-half,baseline-14,tx+half,baseline+1]};
      }
      const station = byName.get(n);
      if (!station.lines.includes(id)) station.lines.push(id);
      assert(symbols[n].parts.some(p=>p.lines.includes(id)&&Math.hypot(p.x-cx,p.y-cy)<=p.width/2),n);
    }
  }
  routes.push({id,color,width:7.4,paths});
}
// Elevated line 3 passes over line 5 at the two joined interchanges.
routes.sort((a,b)=>Number(a.id==='3')-Number(b.id==='3'));
save('station-order.json',orders);
const stations = [...byName.values()];
assert.equal(stations.length,100);
assert.equal(stations.filter(s=>s.lines.length===2).length,7);
assert.equal(stations.reduce((sum,s)=>sum+s.lines.length,0),107);
const registration = registerDiagram(stations,coordinates,meta.width);
const errors = stations.map(({id})=>[id,+meters(coordinates[id],registration.stationCoordinates[id]).toFixed(2)]).sort((a,b)=>b[1]-a[1]);
const label = (x,y,anchor,englishLineLength=36,fontSize=14) => ({x,y,anchor,englishLineLength,fontSize});
const overrides = {
  大连北站:{...label(2685,2513,'middle',15),badgeOffsetX:-48,badgeOffsetY:44},
  华北路:label(2620,2499,'end',8,12),
  兴工街:label(2593,3023,'end',12,12),
  联合路:label(2648,3015,'middle',12),
  人民广场:label(2685,3083,'middle',9),
  一二九街:label(2751,3072,'middle',10),
  友好广场:label(2825,3037,'start',20,12),
  中山广场:label(2862,3000,'start',10,12),
  香工街:label(2589,2941,'end',12,12),
  辽师大:label(2471,3047,'middle',10,12),
  交通大学:label(2533,3072,'middle',10,12),
  河口:label(2299,3439,'start'),
  开发区:label(3425,2272,'start',18),
  大医三院:label(4109,424,'start',24),
  湾家:label(2399,3006,'middle',14,12),
  马栏广场:label(2471,2975,'middle',14,12),
};
const {positions,scores} = placeLabels(stations,symbols,anchors,english,routes,transfers,meta.height,overrides, {width:meta.width,origin:[0,0]});
const boxes = stations.map(s=>boxesFor(s,positions[s.id],english[s.id],transfers[s.id]?.length??0));
let minGap = Infinity;
for (const [i,box] of boxes.entries()) {
  for (const other of boxes.slice(i+1)) minGap = Math.min(minGap,labelGap(box,other));
}
const report = {minGap,errors,scores,positions};
save('review.json', report);
console.log('Minimum label gap',minGap,'Maximum registration error (m)',errors[0]);

assert(errors[0][1]<200 && minGap>=5);
for (const [id,score] of Object.entries(scores)) {
  assert(!score.collisionPixels && score.stationDistance<25 && score.routePixels<45, id);
}
for (const [key,value] of Object.entries({'station-labels':positions,'route-paths':routes,'station-english':english,
  'station-symbols':symbols,'station-coordinates':coordinates,'line-colors':colors})) save('../data/'+key+'.json',value);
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
