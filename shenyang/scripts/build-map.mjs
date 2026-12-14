import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { registerDiagram } from '../../shenzhen/src/data/map-registration.mjs';
import { wgs84, meters } from '../../beijing/scripts/coordinates.mjs';
import { placeLabels, boxesFor, labelGap } from '../../beijing/scripts/layout-labels.mjs';

const file = path => new URL(path, import.meta.url);
const read = path => JSON.parse(readFileSync(file(path), 'utf8'));
const save = (path, data) => writeFileSync(file(path), JSON.stringify(data, null, 2)+'\n');
const geometry = read('geometry.json').lines;
const source = read('amap-shenyang-source.json');
const transfers = read('../data/transport-transfers.json');
const meta = {width:3500, height:2500, edition:'2026.12'};
const bounds = [123.1,41.55,123.75,42.05];
const aliases = {
  沈阳站:['沈阳火车站'], 沈阳北站:['沈阳火车北站'], 沈阳南站:['沈阳火车南站'],
  桃仙机场:['沈阳桃仙国际机场','桃仙国际机场'], 人民广场:['市府广场'],
  淮河街沈医二院:['淮河街','沈医二院'],
};
const byName = new Map(), english = {}, coordinates = {}, symbols = {}, anchors = {};
const routes = [], lines = [], colors = {};
const below = new Set('十三号街 中央大街 七号街 四号街 迎宾路 重工街 云峰北街 南市场 中街 东中街 黎明广场 新惠街 新宁街 东大营街 农业大学 前陵 东陵公园 植物园 马贝 中德大街 细河悠谷 翟家 工业大学 宁官 余良 甘官 千岛湖街 南阳湖街 凌空 三好街 南塔 文富路 富民街 文官街 胜利南街 榆树台 金阳大街 天成街 塔湾街 北塔'.split(' '));
const above = new Set('启工街 保工街 沈阳站 伯官北大街 北陵公园 沈本大街 方型广场 中科院金属所 浑河站 彩霞街 朗日街 百鸟公园 长江街 陵东街'.split(' '));
const west = new Set('铁西广场 奥体中心 世纪大厦 营盘街 沈中大街 省博物馆 中央公园 综合保税区 南五马路 城建学院 沈阳南站 长青南街'.split(' '));

for (const [id, {anchors:points,color,path}] of Object.entries(geometry)) {
  const name = id+'号线';
  const stops = [...source.l.find(l=>l.ln===name).st];
  if (id==='1') stops.reverse();
  assert.equal(stops.length,points.length);
  lines.push({id,name,color});
  colors[id] = color;
  routes.push({id,color,width:7.3,paths:[path]});
  for (const [i, stop] of stops.entries()) {
    const {n,sp,sl} = stop;
    const [x,y,angle] = points[i];
    if (!byName.has(n)) {
      const names = [sp.replace(/([a-z])([A-Z])/g,'$1 $2'),...(aliases[n]??[])];
      if (!n.endsWith('站')) names.push(n+'站');
      const station = {id:n,name:n,x,y,lines:[],aliases:names};
      byName.set(n,station);
      english[n] = ({工业展览馆:'GONGYE ZHANLANGUAN',方型广场:'FANGXING GUANGCHANG',百鸟公园:'BAINIAO GONGYUAN'})[n] ?? stop.multilang.n.en;
      coordinates[n] = wgs84(sl,bounds);
      const transfer = angle!==undefined;
      symbols[n] = {parts:[{x,y,width:transfer?14:9,height:transfer?11:9,angle:angle??0,lines:station.lines,transfer}]};
      const half = n.length*7;
      const cx = x+(above.has(n)||below.has(n)?0:(west.has(n)?-1:1)*(half+10));
      const baseline = y+(above.has(n)?-21:below.has(n)?25:5);
      anchors[n] = {label:[cx-half,baseline-14,cx+half,baseline+1]};
    }
    const station = byName.get(n);
    assert.deepEqual([station.x,station.y],[x,y]);
    station.lines.push(id);
  }
}
const stations = [...byName.values()];
assert.equal(stations.length,144);
assert.equal(stations.filter(s=>s.lines.length===2).length,15);
for (const s of stations) assert.equal(symbols[s.id].parts[0].transfer,s.lines.length>1);
const registration = registerDiagram(stations,coordinates,meta.width);
const errors = stations.map(({id})=>[id,+meters(coordinates[id],registration.stationCoordinates[id]).toFixed(2)]).sort((a,b)=>b[1]-a[1]);
// Stagger adjacent labels across the track at the two dense east-west crossings.
const middle = (x,y,englishLineLength=36) => ({x,y,anchor:'middle',fontSize:14,englishLineLength});
const overrides = {
  奥体中心: { ...middle(1951,1560), anchor:'end' },
  江东街: { ...middle(2149,1375), anchor:'start' },
  长江街: middle(1778,960),
  北陵公园: middle(1849,911),
  南八马路: middle(1731,1391),
  方型广场: middle(1799,1390,10),
  三好街: middle(1848,1352),
  百鸟公园: middle(1708,958,10),
  工业展览馆: { ...middle(1891,1399,12), anchor:'start' },
  南塔: middle(1984,1403),
  文富路: middle(2026,1365),
};
const {positions,scores} = placeLabels(stations,symbols,anchors,english,routes,transfers,meta.height,overrides, {width:meta.width,origin:[0,0]});
const boxes = stations.map(s=>boxesFor(s,positions[s.id],english[s.id],transfers[s.id]?.length??0));
let minGap = Infinity;
for (const [i,box] of boxes.entries()) {
  for (const other of boxes.slice(i+1)) minGap = Math.min(minGap,labelGap(box,other));
}
const report = {minGap,errors,scores};
save('review.json', report);
console.log('Minimum label gap',minGap,'Maximum registration error (m)',errors[0]);
console.log('Check labels',Object.entries(scores).filter(([,v])=>v.collisionPixels||v.confusion>0||v.stationDistance>23||v.routePixels>30));
assert(errors[0][1]<250 && minGap>=5);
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
