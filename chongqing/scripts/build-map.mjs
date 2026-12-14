import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { registerDiagram } from '../../shenzhen/src/data/map-registration.mjs';
import { meters } from '../../beijing/scripts/coordinates.mjs';
import { readPath, sampleCurve } from '../../beijing/scripts/curves.mjs';
import { placeLabels, boxesFor, labelGap } from '../../beijing/scripts/layout-labels.mjs';

const file = path => new URL(path, import.meta.url);
const read = path => JSON.parse(readFileSync(file(path), 'utf8'));
const save = (name, data) => writeFileSync(file(name), JSON.stringify(data, null, 2)+'\n');
const { lines: orders, stations: roster } = read('roster.json');
const { edition, scale, crop } = read('source-meta.json');
const meta = { width: crop[2]*scale, height: crop[3]*scale, edition };
const geometry = read('geometry.json');
const english = read('../data/station-english.json');
const coordinates = read('../data/station-coordinates.json');
const transfers = read('../data/transport-transfers.json');
const {segments, stops} = read('../data/express-service.json');
const names = {
  Loop:'环线', '3A':'空港线', '6E':'6号线东站段', GB:'国博线', JT:'江跳线', BT:'璧铜线', YG:'璧山云巴'
};
const order = ['Loop','1','2','3','3A','4','5','6','6E','GB','9','10','15','18','JT','BT','YG'];
const colors = {}, contacts = {}, lines = [], routes = [];
const allPaths = {};
function section(line, first, last) {
  const points = allPaths[line];
  const { knots } = geometry[line];
  const a = 3*knots[first], b = 3*knots[last];
  return a < b ? points.slice(a,b+1) : points.slice(b,a+1).reverse();
}
function svg(points) {
  assert.equal((points.length-1)%3,0);
  return points.map((pt,i)=>(i===0?'M ':i%3===1?'C ':'')+pt).join(' ');
}
for (const id of order) {
  const {anchors, knots, path, color} = geometry[id];
  const sequence = orders[id];
  assert.equal(anchors.length,sequence.length+(id==='Loop'?1:0));
  assert.equal(new Set(sequence).size,sequence.length);
  const points = allPaths[id] = path.split(' ').filter(s => s.includes(','));
  assert.equal(points.length, 3*knots.at(-1)+1);
  if(id==='Loop') assert.equal(points[0],points.at(-1));
  sequence.forEach((n,i) => {
    assert.deepEqual(points[3*knots[i]].split(',').map(Number),anchors[i]);
    (contacts[n] ??= {})[id] = anchors[i];
  });
  colors[id] = color;
  lines.push({id, name:names[id]??id+'号线', color});
  const width = id==='YG'?6.5:11.5;
  if (id==='4') {
    const end = sequence.indexOf('石马河立交');
    assert.equal(sequence[end+1],'顺水寺公园');
    routes.push({id,color,width,paths:[svg(section(id,0,end))],inactivePaths:[svg(section(id,end,end+1))]});
  } else routes.push({id,color,width,paths:[path]});
}

// Slice actual host curves (including controls) by station index. On the
// clockwise reference ring the train runs backwards through index zero.
const paths = [], pathLines = [], traversed = [];
let previousEnd;
for (const {line, stations: itinerary} of segments) {
  const sequence = orders[line], n = sequence.length;
  const points = [];
  for (let i=1; i<itinerary.length; i++) {
    let a = sequence.indexOf(itinerary[i-1]), b = sequence.indexOf(itinerary[i]);
    assert(a>=0 && b>=0, line);
    if(line==='Loop' && a===0 && b===n-1) a = n;
    assert.equal(Math.abs(a-b),1);
    const run = section(line,a,b);
    if(points.length) assert.equal(points.pop(),run[0]);
    points.push(...run);
  }
  if(previousEnd) {
    assert.equal(traversed.pop(),itinerary[0]);
    // Only bridge the two different line contacts under the same station
    // outline. There are no extra tracks across the adjoining city blocks.
    if (points[0]!==previousEnd) {
      paths.push('M '+previousEnd+' L '+points[0]);
      pathLines.push([pathLines.at(-1)[0],line]);
    }
  }
  paths.push(svg(points));
  pathLines.push([line]);
  previousEnd = points.at(-1);
  traversed.push(...itinerary);
}
const passes = traversed.filter(n=>!stops.includes(n));
assert.deepEqual(traversed.filter(n=>stops.includes(n)),stops);
assert.equal(new Set(traversed).size,29);
assert.equal(passes.length,17);
save('../data/express.json',{paths,pathLines,lines:segments.map(s=>s.line),stops,passes});

// Separate platform groups share one station ID and one hit target. The
// reference uses detached circles for out-of-station transfers, not a
// capsule spanning their tracks (notably Xietaizi's three-way triangle).
// Shared contacts identify the rail intersection, not the width of a
// same-level transfer. For concentric platforms the angle comes from the
// short axis-pair in the reference (degrees in the screen coordinate system).
const shortAngles = {
  小什字:26, 较场口:0, 七星岗:0, 两路口:36, 大坪:0, 曾家岩:90,
  牛角沱:90, 鱼洞:0, 四公里:-25, 红旗河沟:-17,
  复盛:-16, 花卉园:0, 大石坝:0, 中央公园西:0, 重光:10,
  红岩村:0, 刘家坪:-68, 上新街:25, 红土地:0, 礼嘉:36, 金山寺:0,
  鲤鱼池:0, 宝圣湖:-37, 中央公园东:0, 南湖:0, 江北机场T3航站楼:33, 奥体中心:0,
};
// Separate station circles for changes of level and for the out-of-station
// transfer at Guanyinqiao. Signed arc distances from the crossing follow the line order,
// so a change to the underlying curve never leaves an off-track circle.
const platformOffsets = {
  谢家湾:{'2':6.5, Loop:-6.5},
  白居寺:{'2':9, '18':9},
  金童路:{'3':11, '15':-11},
  观音桥:{'3':14, '9':14},
};
function platformPoint(id, line, offset) {
  const from = orders[line].indexOf(id), to = from + Math.sign(offset);
  let remaining = Math.abs(offset);
  for (const curve of readPath(svg(section(line,from,to)))) {
    const points = sampleCurve(curve, .15);
    for (let i=1;i<points.length;i++) {
      const a=points[i-1], b=points[i];
      const length=Math.hypot(b[0]-a[0],b[1]-a[1]);
      if(length>0 && remaining<=length) return a.map((v,j)=>+(v+(b[j]-v)*remaining/length).toFixed(4));
      remaining-=length;
    }
  }
  throw new Error(id+' platform offset exceeds station interval');
}


const outside = new Set(['歇台子','杨家坪','玉带山','观音桥']);
const split = {五里店:[['Loop','6'],['9']], 江北机场T2航站楼:[['3'],['10']]};
const symbols = {}, anchors = {};
function stationSymbol(station) {
  const {id,lines,status} = station;
  const transfer = lines.length>1;
  const diameter = lines.includes('YG') ? 10.5 : id.startsWith('南坪') ? 12.5 : 15;
  const detached = outside.has(id);
  const offsets = platformOffsets[id];
  const groups = detached || offsets ? lines.map(line=>[line]) : split[id]??[lines];
  const parts = groups.map(keys=>{
    const pts = keys.map(line=>offsets ? platformPoint(id,line,offsets[line]) : contacts[id][line]);
    let [a,b] = [pts[0],pts[0]], distance=0;
    for(const p of pts) for (const q of pts) {
      const d = Math.hypot(p[0]-q[0],p[1]-q[1]);
      if(d>distance) {distance=d; a=p; b=q;}
    }
    const x=(a[0]+b[0])/2, y=(a[1]+b[1])/2;
    const angle = distance
      ? +(Math.atan2(b[1]-a[1], b[0]-a[0])*180/Math.PI).toFixed(3)
      : keys.length>1 ? shortAngles[id] : 0;
    assert(Number.isFinite(angle), id+' missing transfer orientation');
    const height = !transfer ? diameter : detached ? (id==='玉带山' ? 10 : 13.4) : offsets ? 16.4 : 19.4;
    // Keep at least 8 units of straight edge even when contacts coincide.
    const width = +(height + (keys.length>1 ? Math.max(distance,8) : 0)).toFixed(3);
    const ringScale = detached || offsets ? (height+1.6)/12 : diameter/10;
    // In three-line interchanges the middle track is not necessarily last
    // in the roster. Project onto the capsule axis for the colour stops.
    const axis = line => {
      const [u,v] = contacts[id][line];
      return (u-a[0])*(b[0]-a[0]) + (v-a[1])*(b[1]-a[1]);
    };
    const palette = [...keys].sort((p,q)=>axis(p)-axis(q));
    return {x,y,width,height,angle,lines:palette,transfer,ringScale,
      ...(status?{planned:true}:{})};
  });
  if(parts.length===1)return {parts};
  const connections = [];
  for(const [i,p] of parts.entries()) for(const q of parts.slice(i+1)) {
    if(detached || offsets) assert(Math.hypot(p.x-q.x,p.y-q.y)>(p.width+q.width)/2+1.6+(offsets?3:0),id+' platform overlap');
    connections.push({x1:p.x,y1:p.y,x2:q.x,y2:q.y,kind:detached?'out-of-station':'interchange'});
  }
  return {parts,connections};
}
const allStations = roster.map(s=>{
  const {id,lines,aliases,status} = s;
  const name = s.sourceName ?? id;
  assert.deepEqual(new Set(Object.keys(contacts[id])),new Set(lines),id);
  const {parts} = symbols[id] = stationSymbol(s);
  const x = parts.reduce((sum,p)=>sum+p.x,0)/parts.length;
  const y = parts.reduce((sum,p)=>sum+p.y,0)/parts.length;
  const half = name.length * 7;
  const {knots} = geometry[lines[0]];
  const points = allPaths[lines[0]];
  const knot = 3*knots[orders[lines[0]].indexOf(id)];
  const [u,v] = points[Math.max(knot-2,0)].split(',').map(Number);
  const [r,t] = points[Math.min(knot+2,points.length-1)].split(',').map(Number);
  const below = Math.abs(u-r)>Math.abs(v-t);
  const tx = x+(below?0:half+14), baseline = y+(below?27:5);
  anchors[id] = {label:[tx-half,baseline-14,tx+half,baseline+1]};
  return {id,name,x,y,lines,aliases,...(status?{status}:{})};
});
const stations = allStations.filter(s=>!s.status);
const plannedStations = allStations.filter(s=>s.status);
assert.equal(stations.length,297);
assert.equal(plannedStations.length,3);
writeFileSync(file('../data/stations.ts'),[
  "import type { MetroStation as Station } from '../../shenzhen/src/data/metro-city';",
  'export const plannedStations: Station[] = '+JSON.stringify(plannedStations,null,2)+';',
  'export const mapMeta = '+JSON.stringify(meta)+';',
  'export const lines = '+JSON.stringify(lines,null,2)+';',
  'export const stations: Station[] = '+JSON.stringify(stations,null,2)+';', ''
].join('\n'));
for(const [key,value] of Object.entries({'route-paths':routes,'station-symbols':symbols,'line-colors':colors}))
  save('../data/'+key+'.json',value);
for (const [name,initial] of [['visited-stations','[]'],['station-notes','{}']]) {
  try { writeFileSync(file('../data/'+name+'.json'),initial+'\n',{flag:'wx'}); }
  catch (e) { if(e.code!=='EEXIST') throw e; }
}
const registration = registerDiagram(stations,coordinates,meta.width);
const errors = stations.map(({id})=>[id,+meters(coordinates[id],registration.stationCoordinates[id]).toFixed(2)]).sort((a,b)=>b[1]-a[1]);
console.log('Registration residuals (largest in metres)',errors.slice(0,8));
// One 13×13 express tag fits in one 16 px transport slot. The slot
// already includes clearance; also consider the inactive section of line 4.
const badges = {...transfers};
for(const id of stops) badges[id]=[...(badges[id]??[]),{}];
const occupied = routes.map(r=>({...r, paths:[...r.paths,...(r.inactivePaths??[])]}));
const overrides = read('label-overrides.json');
const {positions,scores} = placeLabels(allStations,symbols,anchors,english,occupied,badges,meta.height,overrides,
  {width:meta.width,origin:[0,0],prioritizeProximity:true});
const boxes = allStations.map(s=>boxesFor(s,positions[s.id],english[s.id],badges[s.id]?.length??0));
let minGap = Infinity;
for (const [i,box] of boxes.entries()) {
  for (const other of boxes.slice(i+1)) minGap = Math.min(minGap,labelGap(box,other));
}
console.log('Minimum gap',minGap);
assert(minGap>=5,'Label clearance');
for (const [id,score] of Object.entries(scores)) {
  assert.equal(score.collisionPixels,0,id+' collision');
  assert.equal(score.routePixels,0,id+' route');
  assert.equal(score.confusion,0,id+' assignment');
  assert(!score.crowded && score.stationDistance<=26,id+' spacing');
}
console.log('Verified 300 stations, all label groups and 28 express intervals.');
save('review.json',{minGap,errors,scores});
save('../data/station-labels.json',positions);

