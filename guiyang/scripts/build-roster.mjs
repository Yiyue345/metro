import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { wgs84, meters } from '../../beijing/scripts/coordinates.mjs';

// Offline by default. The unmodified AMap GeoJSON-like line snapshot contains both
// geographic stop locations (sl) and schematic positions. Never use the latter.
const file = name => new URL(name, import.meta.url);
const save = (name, data) => writeFileSync(file(name), JSON.stringify(data, null, 2) + '\n');
const snapshot = readFileSync(file('amap.json'));
const source = JSON.parse(snapshot);
const sourceURL = 'https://map.amap.com/service/subway?srhdata=5201_drw_guiyang.json';
const mapping = {
  '贵安站': '贵安',
  '东风(贵黔医院)': '东风',
  '四方河(省中医院)': '四方河',
  '桐木岭(省委党校)': '桐木岭',
};
const expected = {
  '1': '窦官 下麦西 老湾塘 阅山湖公园 林城西路 观山湖公园 国际生态会议中心 阳关 新寨 白鹭湖 贵阳北站 雅关 南垭路 八鸽岩 北京路 喷水池 中山西路 河滨公园 贵阳火车站 沙冲路 望城坡 珠江路 长江路 清水江路 小孟工业园',
  '2': '白云北路 白云中路 云峰大道 泉湖公园 枫林路 诚信路 林城西路 观山西路 兴筑路 金阳医院 金阳南路 茶园 百花大道 马王庙 北京西路 改茶路 黔春路 延安西路 紫林庵 喷水池 阳明祠 省人民医院 宝山南路 油榨街 贵钢 富源北路 森林公园 见龙洞 龙洞堡机场 小碧 云盘 中兴路',
  '3': '桐木岭 浪风关 花溪南站 明珠大道 学士路 花溪公园 贵州大学 孔学堂 十里河滩 中曹司 甘荫塘 四方河 皂角井 太慈桥 五里冲 花果园 松花路 延安西路 黔灵山公园 北京路 贵医 大营坡 茶店 顺海 新添 高新路 师范学院 东风 洛湾',
  S1: '皂角坝 贵安 大科城 数谷大道 星月湖 大龙井 天河潭 石板哨 金竹 中曹司 锦江路 小河 望城坡',
};
const extras = {
  贵阳火车站: ['贵阳站'], 贵阳北站: ['贵阳火车北站', 'Guiyang North Railway Station'],
  龙洞堡机场: ['贵阳龙洞堡国际机场', '龙洞堡国际机场', '龙洞堡站', 'KWE'],
  桐木岭: ['省委党校'], 四方河: ['省中医院'], 东风: ['贵黔医院'],
};
const stations = new Map(), coordinates = {}, english = {}, lines = {};
const bounds = [106.4,26.3,106.9,26.8];
let shortest = Infinity, longest = 0;
for (const [line, names] of Object.entries(expected)) {
  const records = source.l.find(l => l.ln === (line === 'S1' ? 'S1线' : line+'号线')).st.slice();
  if (line === '1' || line === '3') records.reverse();
  const order = records.map(s => mapping[s.n] ?? s.n);
  assert.deepEqual(order, names.split(' '), line);
  lines[line] = order;
  for (const [i, stop] of records.entries()) {
    const id = order[i], sourceEnglish = stop.multilang.n.en;
    assert(sourceEnglish && stop.sl);
    if (!stations.has(id)) {
      const spell = stop.sp.replace(/([a-z])([A-Z])/g, '$1 $2');
      const aliases = new Set([spell, spell.replaceAll(' ', '').toLowerCase(), ...(extras[id] ?? [])]);
      if (stop.n !== id) {
        aliases.add(stop.n);
        aliases.add(stop.n.replace('(', '（').replace(')', '）'));
      }
      if (!id.endsWith('站')) aliases.add(id+'站');
      // The snapshot drops the g in Xing; keep its spelling as an alias.
      english[id] = id === '兴筑路' ? 'Xingzhu Road' : sourceEnglish.split('(')[0].trim().replaceAll('’', "'");
      if (english[id] !== sourceEnglish) aliases.add(sourceEnglish);
      coordinates[id] = wgs84(stop.sl, bounds);
      stations.set(id, {id, sourceName:stop.n, gcj02:stop.sl, aliases:[...aliases], lines:[]});
    }
    const station = stations.get(id);
    assert.equal(station.gcj02, stop.sl, id);
    station.lines.push(line);
    if (i) {
      const dist = meters(coordinates[order[i-1]], coordinates[id]);
      assert(dist > 100 && dist < 10000, id);
      shortest = Math.min(shortest, dist);
      longest = Math.max(longest, dist);
    }
  }
}
assert.equal(stations.size, 93);
assert.equal(new Set(Object.values(coordinates).map(p => JSON.stringify(p))).size, 93);
const transfers = [...stations.values()].filter(s => s.lines.length > 1);
assert.deepEqual(Object.fromEntries(transfers.map(s => [s.id, s.lines.join('/')])), {
  林城西路:'1/2', 北京路:'1/3', 喷水池:'1/2', 望城坡:'1/S1', 延安西路:'2/3', 中曹司:'3/S1'
});
mkdirSync(file('../data/'), {recursive:true});
save('../data/station-coordinates.json', coordinates);
save('../data/station-english.json', english);
save('roster.json', {lines, stations:[...stations.values()]});
save('roster-meta.json', {
  source:sourceURL, sourceDate:'2026-12-14', snapshot:'amap.json',
  snapshotSHA256:createHash('sha256').update(snapshot).digest('hex'),
  checkedAgainst:'https://ditu.amap.com/ssr/subway/guiyang-5201',
  scope:'贵阳轨道交通 2026.12，1、2、3、S1；不绘制环城铁路、场段及未运营线路。',
  sourceCRS:'GCJ-02, sl=longitude,latitude', coordinates:'WGS84, beijing/scripts/coordinates.mjs wgs84: 12 inverse iterations, rounded to 7 decimal places',
  english:'AMap multilang.n.en，按图中主名显示，去掉括号中的副名、统一英文撇号；来源别名留在 roster.json 与 amap.json。',
  mappings:mapping, independentStations:stations.size, transferStations:transfers.length,
  lineStops:Object.values(lines).flat().length, segments:Object.values(lines).flat().length - Object.keys(lines).length,
  adjacentStraightLineMeters:{min:+shortest.toFixed(2), max:+longest.toFixed(2)}
});
console.log('Guiyang roster: 93 unique stations, 99 stops, 95 segments, 6 interchanges.');

