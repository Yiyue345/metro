import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { wgs84, meters } from '../../beijing/scripts/coordinates.mjs';

const file = path => new URL(path, import.meta.url);
const read = path => JSON.parse(readFileSync(file(path)));
const save = (path, data) => writeFileSync(file(path), JSON.stringify(data, null, 2) + '\n');
const hash = path => createHash('sha256').update(readFileSync(file(path))).digest('hex');
const amap = read('amap.json'), osm = read('osm-stations.json'), lines = read('station-order.json');
const ids = ['1','2','3','3A','4','5','6','6E','9','10','15','18','GB','Loop','JT','BT'];
const planned = new Set(['顺水寺公园','青龙湖','南坪（10号线）']);
const extras = {
  重庆交通大学:['二塘'], 重庆工商大学:['五公里'], 江津高铁:['江津北站','江津高铁站'],
  重庆北站南广场:['重庆北站','重庆北站南广场站'], 重庆北站北广场:['重庆北站','重庆北站北广场站'],
  重庆西站:['Chongqing West Railway Station'], 重庆东站:['Chongqing East Railway Station'],
  江北机场T2航站楼:['重庆江北国际机场','江北机场T2','CKG'], 江北机场T3航站楼:['重庆江北国际机场','江北机场T3','CKG'],
  成渝高铁站:['璧山高铁站','国铁璧山站'], '1号地铁站':['地铁璧山站'], 秀湖公园:['秀湖公园站'],
};
const bounds = [105.8,29.1,107.1,30.1];
const coordinates = {}, english = {}, stations = new Map();
const point = (lon,lat) => ({lon:+lon.toFixed(7),lat:+lat.toFixed(7)});
const midpoint = points => point(...['lon','lat'].map(k=>points.reduce((s,p)=>s+p[k],0)/points.length));
const distance = [];
for (const [line,order] of Object.entries(lines)) {
  const src = amap.l[ids.indexOf(line)];
  if (src) assert.deepEqual(src.st.map(s=>s.n),order.filter(id=>!planned.has(id)),line);
  else assert.equal(line,'YG');
  assert.equal(new Set(order).size,order.length,line);
  for (const id of order) {
    const stop = src?.st.find(s=>s.n===id);
    if (!stations.has(id)) {
      const name = id === '南坪（10号线）' ? '南坪' : id;
      const aliases = new Set(extras[id] ?? []);
      if (!name.endsWith('站')) aliases.add(name+'站');
      if (stop) {
        const spell = stop.sp.replace(/([a-z])([A-Z])/g, '$1 $2');
        aliases.add(spell);
        aliases.add(spell.replaceAll(' ','').toLowerCase());
        english[id] = stop.multilang.n.en.replaceAll('’',"'");
        coordinates[id] = wgs84(stop.sl,bounds);
      } else {
        const nodes = osm[id].nodes.map(([,lon,lat])=>point(lon,lat));
        assert.equal(nodes.length,line==='YG'?2:1,id);
        if (nodes.length===2) assert(meters(...nodes)<70,id);
        coordinates[id] = midpoint(nodes);
        english[id] = osm[id].en;
      }
      assert(english[id] && coordinates[id]);
      stations.set(id,{id,sourceName:name,...(planned.has(id)?{status:'planned'}:{}),
        ...(stop?{gcj02:stop.sl}:{osmNodes:osm[id].nodes.map(n=>n[0])}),aliases:[...aliases],lines:[]});
    }
    const station = stations.get(id);
    if (stop && station.gcj02 !== stop.sl) {
      // AMap records the two platform locations of this one interchange separately.
      assert.equal(id,'大石坝');
      station.gcj02ByLine = {'4':station.gcj02,'5':stop.sl};
      coordinates[id] = midpoint(Object.values(station.gcj02ByLine).map(sl=>wgs84(sl,bounds)));
    }
    station.lines.push(line);
  }
  for (let i=1;i<order.length+Number(line==='Loop');i++) {
    const d=meters(coordinates[order[i-1]],coordinates[order[i%order.length]]);
    assert(d>100 && d<15000, line+': '+order[i-1]+' '+d);
    distance.push(d);
  }
}
assert.equal(stations.size,300);
assert.equal(new Set(Object.values(coordinates).map(p=>JSON.stringify(p))).size,300);
const segments = [
  {line:'4',stations:lines['4'].slice(lines['4'].indexOf('唐家沱'),lines['4'].indexOf('民安大道')+1)},
  {line:'Loop',stations:[...lines.Loop.slice(0,lines.Loop.indexOf('民安大道')+1).reverse(),
    ...lines.Loop.slice(lines.Loop.indexOf('重庆西站')).reverse()]},
  {line:'5',stations:lines['5'].slice(lines['5'].indexOf('重庆西站'))},
];
const along = segments.flatMap(({stations},i)=>stations.slice(i?1:0));
const stops = '唐家沱 头塘 重庆北站北广场 民安大道 冉家坝 沙坪坝 重庆图书馆 上桥 重庆西站 金建路 华岩中心 跳磴'.split(' ');
assert.equal(along.length,29);
assert.equal(new Set(along).size,29);
assert.deepEqual(along.filter(s=>stops.includes(s)),stops);
assert.deepEqual(segments.map(s=>[s.stations.at(0),s.stations.at(-1)]),[
  ['唐家沱','民安大道'],['民安大道','重庆西站'],['重庆西站','跳磴']]);
save('../data/express-service.json',{name:'直快列车',segments,stops});
save('../data/station-coordinates.json',coordinates);
save('../data/station-english.json',english);
save('roster.json',{lines,stations:[...stations.values()]});
const services = new Set([...stations.values()].filter(s=>!planned.has(s.id))
  .flatMap(s=>s.lines.map(line=>(line==='3A'?'3':line==='6E'?'6':line)+'/'+s.id)));
assert.equal(services.size,358);
save('roster-meta.json',{
  asOf:'2026-12-14', scope:'重庆轨道交通 3.0 / 2026.12：含璧铜、江跳和璧山云巴；段场和未来延伸不计。',
  sources:[
    {file:'amap.json',url:'https://map.amap.com/service/subway?srhdata=5000_drw_chongqing.json',sha256:hash('amap.json'),
      note:'16 路径，GCJ-02 sl 由北京坐标模块 12 次迭代转 WGS84。大石坝取 4、5 号线独立站位的 WGS84 中点；英文取 multilang.n.en。'},
    {file:'osm-stations.json',url:'https://download.geofabrik.de/asia/china/chongqing/chongqing-261213.osm.pbf',
      attribution:'© OpenStreetMap contributors (ODbL) https://www.openstreetmap.org/copyright',
      pbfSHA256:'6419aa58c036ec3d04bda4e2731c48049260c8bfcdebc4b2ba2ee462af4abc91',
      sha256:hash('osm-stations.json'),note:'nodes: [OSM id, longitude, latitude] WGS84；云巴用同站双向 stop_position 的中点及 station way 的英文，三处预留取站点节点。'}
  ],
  operating:stations.size-planned.size, planned:[...planned], geometryPaths:Object.keys(lines).length,
  geometryVisits:Object.values(lines).flat().length, geometrySegments:distance.length,
  nonDuplicatedBranchVisits:services.size,
  counting:'17 路径含 3A/6E 分支，363 站次减三处预留及同编号分岔站碧津、刘家坪各一次 = 358 运营站次；按站名去重为 297 个运营站。直快不重复计数。',
  adjacentMeters:{min:+Math.min(...distance).toFixed(2),max:+Math.max(...distance).toFixed(2)}
});
console.log('Chongqing: 297 open, 3 planned, 17 paths, '+distance.length+' sections; express 12 stops, 17 passes.');
