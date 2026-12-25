import { planRaster } from './pinggu.mjs';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { distance, data, raster, read, script, write, lineId, quantile, project, mapWidth, cropOrigin } from './reference.mjs';
import { trackXAt } from './daxing-inset.mjs';
import { readPath, sampleCurve } from './curves.mjs';
import { boxesFor, labelGap, rectDistance } from './layout-labels.mjs';
import { measureGeometry, sharpTurns } from './geometry-quality.mjs';
import { outlineDistance } from './station-routes.mjs';
import { railwayTransportModes } from '../../shenzhen/src/data/transport-transfers.mjs';

const fromData=name=>read(data(name));
const fromScripts=name=>read(script(name));
const airport='capital-airport';
const expectedAirport=[
  ['北新桥','东直门','三元桥'],['三元桥','3号航站楼'],
  ['3号航站楼','2号航站楼'],['2号航站楼','三元桥'],
];
const round=n=>+n.toFixed(4);

function segmentDistance(p,a,b) {
  const dx=b[0]-a[0],dy=b[1]-a[1],length=dx*dx+dy*dy;
  const t=length? Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/length)):0;
  return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy);
}
function curveDistance(p, curves) {
  let nearest=Infinity;
  for(const curve of curves){
    const sample=sampleCurve(curve,.7);
    for(let i=1;i<sample.length;i++)nearest=Math.min(nearest,segmentDistance(p,sample[i-1],sample[i]));
  }
  return nearest;
}
function turn(a,b) {
  const dx=a[3][0]-a[2][0], dy=a[3][1]-a[2][1];
  const ux=b[1][0]-b[0][0], uy=b[1][1]-b[0][1];
  if(Math.hypot(dx,dy)*Math.hypot(ux,uy)<1e-6)return NaN;
  return Math.abs(Math.atan2(dx*uy-dy*ux,dx*ux+dy*uy))*180/Math.PI;
}

export async function validateMap() {
  const [stations,planned,symbols,routes,labels,english,coords,colors,meta,paths,transfers,ops,visited,notes,links,basemap]=await Promise.all([
    'operating-stations.json','planned-stations.json','station-symbols.json','route-paths.json','station-labels.json',
    'station-english.json','station-coordinates.json','line-colors.json','source-meta.json','line-paths.json',
    'transport-transfers.json','station-operators.json','visited-stations.json','station-notes.json','transfer-links.json','basemap.json',
  ].map(fromData));
  const [snapshot,tram,review,registrations,layout,coverage,research]=await Promise.all([
    'amap-beijing-source.json','tram-roster.json','route-review.json','registration-review.json','label-layout-review.json',
    'route-coverage-review.json','line-sign-research.json',
  ].map(fromScripts));
  const byStation=new Map([...stations,...planned].map(s=>[s.id,s]));
  const active=new Set(stations.map(s=>s.id));
  assert.equal(stations.length,440);
  assert.equal(byStation.size,441);
  assert.deepEqual(planned.map(s=>[s.id,s.status]),[['八角游乐园','suspended']]);
  assert.equal(routes.length,29);
  assert.equal(new Set(routes.map(r=>r.id)).size,29);
  const drawOrder = routes.map(route => route.id);
  for(const line of ['10','12','14','17'])assert(drawOrder.indexOf(airport)<drawOrder.indexOf(line),line+' / 首都机场线');
  assert(drawOrder.includes('6') && drawOrder.indexOf('s1') > drawOrder.indexOf('6'), '苹果园至金安桥 S1 应在 6 号线上层');
  assert.equal(paths.length,32);
  const within=([x,y])=>Number.isFinite(x+y)&&x>=0&&x<=meta.canvas.width&&y>=0&&y<=meta.canvas.height;
  assert(meta.canvas.height>meta.mainCrop[3]&&meta.edition==='2026.12');
  assert.equal(Object.keys(coords).length,byStation.size);
  const stationLines=new Map([...byStation.keys()].map(id=>[id,new Set()]));
  for(const path of paths)for(const stop of path.stops) {
    assert(stationLines.has(stop),path.key+': '+stop);
    stationLines.get(stop).add(path.id);
  }
  const anchorEntries=Object.entries(symbols);
  const stationsAt=new Set();
  for(const [id,s] of byStation){
    assert(within([s.x,s.y]),id+' off canvas');
    const key=s.x+','+s.y;
    assert(!stationsAt.has(key),'Duplicate anchor '+id);
    stationsAt.add(key);
    assert.equal(typeof english[id],'string',id);
    assert(english[id].trim(),id+' missing English');
    const label=labels[id];
    const protectedLabel=s.lines.length>1||Boolean(transfers[id]?.length);
    assert(label&&within([label.x,label.y])&&['start','middle','end'].includes(label.anchor)
      &&(protectedLabel?[14]:[14,13,12,11]).includes(label.fontSize),id+' invalid label');
    const co=coords[id];
    assert(co&&co.lon>=115.6&&co.lon<=117.5&&co.lat>=39.3&&co.lat<=40.7,id+' invalid WGS84');
    const parts=symbols[id]?.parts;
    assert(parts?.length,id+' missing symbol');
    assert.deepEqual(new Set(s.lines),stationLines.get(id),id+' station/route membership');
    assert.deepEqual(new Set(parts.flatMap(p=>p.lines)),stationLines.get(id),id+' symbol/route membership');
    for(const part of parts) {
      const {x,y,width,height,angle}=part;
      const radians=angle*Math.PI/180;
      const rx=((width-height)*Math.abs(Math.cos(radians))+height)/2;
      const ry=((width-height)*Math.abs(Math.sin(radians))+height)/2;
      assert(width>=height&&height>0&&Number.isFinite(angle)&&within([x-rx,y-ry])&&within([x+rx,y+ry]),id+' invalid symbol');
      assert(typeof part.transfer==='boolean',id+' invalid transfer');
    }
  }
  assert.equal(anchorEntries.length,byStation.size);
  for(const line of snapshot.l){
    const id=lineId(line.ln);
    if(id===airport)continue;
    const stops=line.st.map(s=>s.n);
    if(id==='14')stops.splice(stops.indexOf('金台路')+1,0,'红庙');
    if(line.lo==='1')stops.push(stops[0]);
    assert.deepEqual(paths.find(p=>p.id===id)?.stops,stops,id+' route roster');
  }
  const pinggu=paths.find(p=>p.id==='22').stops;
  assert.deepEqual(pinggu.map(id=>byStation.get(id).name),
    '红庙 慈云寺 甘露园 定福庄 管庄 永顺 运河商务区 芙蓉西路 北运河东 潞源 潞源东 燕郊 神威大街 潮白大街 高楼 齐心庄 马坊物流港 马昌营 国农港 平谷'.split(' '));
  assert.deepEqual(pinggu.map(id=>byStation.get(id).lines).filter(ids=>ids.length>1),
    [['14','22'],['1','22'],['6','22'],['6','22']]);
  for(const id of pinggu){
    const part=symbols[id].parts[0];
    assert.equal(part.transfer,part.lines.length>1);
    if(!part.transfer)continue;
    const axis=part.angle*Math.PI/180;
    const along=part.lines.map(line=>{
      const r=review.find(r=>r.line===line);
      const [x,y]=r.contacts[r.stops.indexOf(id)];
      return x*Math.cos(axis)+y*Math.sin(axis);
    });
    assert(along[0]<along[1],id+' gradient direction');
  }
  assert.equal(ops.lines['22'],'beijing-rail');
  assert.deepEqual(paths.filter(p=>p.id===airport).map(p=>p.stops),expectedAirport);
  for(const [name,lines] of Object.entries({'北新桥':['5'],'东直门':['2','13'],'三元桥':['10','12']})){
    const symbol=symbols[name];
    assert(!symbol.joined && !symbol.gradient && symbol.parts.length===2,name);
    const express=symbol.parts.find(p=>p.lines.includes(airport));
    assert.deepEqual(express?.lines,[airport],name);
    assert.equal(express.transfer,false,name);
    const metro=symbol.parts.find(p=>p!==express);
    assert.deepEqual(metro?.lines,lines,name);
    assert.equal(metro.transfer,lines.length>1,name);
  }
  assert.deepEqual(paths.find(p=>p.id==='t1')?.stops,tram.map(r=>r[0]));
  assert.equal(paths.find(p=>p.id==='18').stops.length,11);
  assert.equal(paths.find(p=>p.id==='17').stops.length,20);
  assert.equal(paths.find(p=>p.id==='6').stops[0],'潞阳');
  for(const name of ['苹果园','西直门','草桥','国家图书馆','三元桥','巴沟','荣昌东街','望京西'])assert(symbols[name].parts.length>1,name);

  let intervalCount=0, curvesCount=0, capsules=0, measured=0, stemCount=0;
  let maxStationDistance=0, maxCenterDistance=0, maxTangentAngle=0;
  const tangents=[];
  for(const line of routes){
    assert(colors[line.id]===line.color&&line.width>0,line.id);
    const matching=paths.filter(p=>p.id===line.id);
    assert.equal(line.paths.length,matching.length,line.id);
    for(const [index,d] of line.paths.entries()){
      const service=matching[index],r=review.find(item=>item.path===service.key),c=readPath(d);
      assert.deepEqual(r.stops,service.stops);
      assert(c.length>0&&c.every(curve=>curve.every(within)),service.key+' Béziers off canvas');
      assert.equal(r.segments.length,r.stops.length-1);
      assert.equal(r.segments.reduce((s,n)=>s+n,0),c.length);
      assert.equal(r.contacts.length,r.stops.length);
      let offset=0;
      const ranges=r.segments.map(n=>{
        assert(Number.isInteger(n)&&n>0);
        const section=c.slice(offset,offset+n);
        offset+=n;
        return section;
      });
      for(const [i,id] of r.stops.entries()){
        if(i>0)assert.notEqual(id,r.stops[i-1],service.key+' consecutive duplicate');
        const a=r.contacts[i],part=symbols[id].parts.find(p=>p.lines.includes(line.id));
        assert(part&&outlineDistance(a,part)<.025,service.key+'/'+id+' contact outside measured contour');
        if(part.lines.length===1)assert(distance(a,[part.x,part.y])<=(line.id===airport ? .15 : .001),id+' off-axis ring');
        const segments=[...(ranges[i-1]??[]),...(ranges[i]??[])];
        const nearest=curveDistance(a,segments);
        maxStationDistance=Math.max(maxStationDistance,nearest);
        maxCenterDistance=Math.max(maxCenterDistance,curveDistance([part.x,part.y],segments));
        assert(nearest<=3.5,service.key+'/'+id+' exceeds 3.5 pixels');
        if(part.transfer&&part.width-part.height>.05) capsules++;
      }
      for(const p of r.measuredStems.flat()){stemCount++;if(p)measured++;}
      const loop=r.stops[0]===r.stops.at(-1);
      if(loop)assert(distance(c[0][0],c.at(-1)[3])<.002,r.path+' loop is open');
      for(let i=loop?0:1;i<c.length;i++) {
        const angle=turn(c[i-1]??c.at(-1),c[i]);
        if(!Number.isFinite(angle)||angle>2)tangents.push({line:line.id,path:r.path,index:i,angle});
        if(Number.isFinite(angle))maxTangentAngle=Math.max(maxTangentAngle,angle);
      }
      intervalCount+=ranges.length;
      curvesCount+=c.length;
    }
  }
  assert.equal(intervalCount,536);
  assert.equal(tangents.length,0,'Degenerate or discontinuous joins '+JSON.stringify(tangents.slice(0,15)));
  const {inset,origin,east}=registrations;
  assert(inset.fitRows>0&&inset.insetFitRmse<2&&inset.bridgeNodes>0);
  assert(inset.seamResiduals.every(px=>px<4));
  const geoOrigin=project([origin.lon,origin.lat]);
  const scale=mapWidth/(east.lon-origin.lon);
  const track=(await fromScripts('daxing-track-source.json')).coordinates.map(coord=>
    project(coord).map((v,k)=>(v-geoOrigin[k])*scale+cropOrigin[k]));
  const daxingPath=routes.find(line=>line.id==='daxing-airport').paths[0];
  const south=readPath(daxingPath).flatMap(c=>sampleCurve(c,1))
    .map(p=>p.map((v,k)=>v+cropOrigin[k]))
    .filter(p=>p[1]>=inset.mainEdge[1]&&p[1]<=track.at(-1)[1]);
  assert(south.length>0&&south.every((p,i)=>!i||p[1]>=south[i-1][1]),'Daxing track reverses direction');
  const daxingMaxTrackOffset=Math.max(...south.map(([x,y])=>Math.abs(x-trackXAt(track,y))));
  assert(daxingMaxTrackOffset<5,'Daxing track deviates from OSM: '+daxingMaxTrackOffset);
  assert(registrations.inset.target[1]>4000&&registrations.inset.target[1]<meta.canvas.height);

  assert(links.virtual.some(([source,destination])=>source==='广安门内'&&destination==='牛街'));
  assert.deepEqual(Object.keys(basemap.virtualTransferConnections),links.virtual.map(([source])=>source));
  for(const [source,destination] of links.virtual) {
    assert(source!==destination&&active.has(source)&&active.has(destination));
    const [from,to]=[symbols[source].parts[0],symbols[destination].parts[0]];
    const connection=basemap.virtualTransferConnections[source];
    const {points,...endpoints}=connection;
    assert.deepEqual(endpoints,{x1:from.x,y1:from.y,x2:to.x,y2:to.y,kind:'out-of-station'});
    assert.deepEqual(symbols[source].connections.find(c=>c.x2===to.x&&c.y2===to.y),connection);
    if(points) {
      const vertices=points.split(' ').map(point=>point.split(',').map(Number));
      assert(vertices.every(point=>point.length===2&&within(point)));
      assert.deepEqual(vertices[0],[from.x,from.y]);
      assert.deepEqual(vertices.at(-1),[to.x,to.y]);
    }
  }

  assert(transfers['北运河东'].some(badge=>badge.mode==='highSpeedRail'
    &&badge.destination==='北京通州站'&&badge.railways.includes('京滨城际铁路')));
  for(const [id,badges] of Object.entries(transfers)){
    assert(active.has(id));
    assert(badges.length>=1&&badges.length<=5);
    assert.equal(new Set(badges.map(b=>b.mode)).size,badges.length);
    for(const badge of badges) {
      assert(['direct','walk','shuttle'].includes(badge.access)&&badge.destination);
      if(badge.mode==='airport'){assert(!badge.railways);continue;}
      assert(['rail','highSpeedRail'].includes(badge.mode));
      assert(badge.railways.length&&new Set(badge.railways).size===badge.railways.length);
      for(const railway of badge.railways){
        assert.equal(railwayTransportModes[railway],badge.mode,railway);
      }
    }
  }
  const assets=new URL('../public/lines/',import.meta.url);
  const svgs=(await readdir(assets)).filter(f=>f.endsWith('.svg'));
  assert.equal(svgs.length,29);
  assert.equal(research.lines.length,29);
  for(const line of routes){
    const asset=await readFile(new URL(line.id+'.svg',assets),'utf8');
    assert(/viewBox="0 0 \d+ \d+"/.test(asset)&&/<path\b/.test(asset));
    assert(!/<(?:text|image|script|foreignObject)\b|lengthAdjust|(?:href|src)=/i.test(asset));
    assert(ops.operators.some(o=>o.id===ops.lines[line.id]),line.id+' operator missing');
  }
  for(const o of ops.operators.filter(o=>o.logo))await readFile(new URL('../public/operators/'+o.logo.split('/').at(-1),import.meta.url));
  assert(Array.isArray(visited)&&visited.every(id=>active.has(id)));
  assert(notes&&typeof notes==='object'&&!Array.isArray(notes)&&Object.keys(notes).every(id=>byStation.has(id)));
  const labelConflicts=Object.entries(layout).filter(([,r])=>r.collisionPixels>0);
  assert.equal(labelConflicts.length,0,'Station labels overlap: '+JSON.stringify(labelConflicts));
  // Recheck the rounded output, independent of greedy placement order.
  const groups=[];
  let minimumLabelGap=Infinity;
  for(const [id,station] of byStation){
    const boxes=boxesFor(station,labels[id],english[id],transfers[id]?.length??0);
    const distanceToName = s => rectDistance(s.x,s.y,boxes[0]);
    const [left,top,right,bottom] = boxes[0];
    const distanceToCenter = s => Math.hypot(s.x-(left+right)/2,s.y-(top+bottom)/2);
    const own = distanceToName(station);
    assert(own<=26, 'Distant label: '+id);
    for(const other of byStation.values()) {
      if(other.id===id)continue;
      assert(distanceToName(other)>own+1 && distanceToCenter(other)>distanceToCenter(station),
        'Ambiguous label: '+id+' / '+other.id);
    }
    for(const previous of groups){
      const gap=labelGap(boxes,previous.boxes);
      minimumLabelGap=Math.min(minimumLabelGap,gap);
      assert(gap>=5,'Crowded labels: '+id+' / '+previous.id+' ('+round(gap)+' px)');
    }
    groups.push({id,boxes});
  }
  const turns=sharpTurns(routes);
  const raw=await raster();
  raw.plan=await planRaster(registrations.pinggu);
  const geometry=measureGeometry(routes,review,raw,registrations.inset.transform);
  assert.equal(geometry.stationWarnings.length,0,'Station kinks: '+JSON.stringify(geometry.stationWarnings));
  assert.equal(geometry.jitterWarnings.length,0,'Straight track jitter: '+JSON.stringify(geometry.jitterWarnings));
  const visible=coverage.intervals.reduce((total,r)=>total+r.total,0);
  assert.equal(coverage.intervals.length,intervalCount);
  return {
    lines:routes.length,operatingStations:stations.length,sourceStations:byStation.size,coordinates:Object.keys(coords).length,
    operatingStationCalls:stations.reduce((sum,s)=>sum+s.lines.length,0),suspended:planned.length,intervalCount,paths:paths.length,
    bezierCurves:curvesCount,capsuleContactOccurrences:capsules,measuredStems:measured,stemCount,
    maxStationDistance:round(maxStationDistance),maxCenterDistance:round(maxCenterDistance),maxTangentAngle:round(maxTangentAngle),
    geographicResidualMeters:registrations.residualMeters,inset:registrations.inset,daxingMaxTrackOffset:round(daxingMaxTrackOffset),
    minimumLabelGap:round(minimumLabelGap),sharpTurns:turns,
    labelConflicts,labelDistanceP95:quantile(Object.values(layout).map(r=>r.stationDistance),.95), geometry,
    visibleBandCoverage:round(coverage.intervals.reduce((s,r)=>s+r.supported,0)/visible),
    weakIntervals:coverage.weak,virtualTransfers:links.virtual.length,
    operatorsWithLogo:ops.operators.filter(o=>o.logo).map(o=>o.id),
    operatorsWithoutLogo:ops.operators.filter(o=>!o.logo).map(o=>o.id),
  };
}
export async function validateAndRecord() {
  const result=await validateMap();
  await write(script('validation-report.json'),result);
  return result;
}
if(globalThis.process?.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url) {
  console.log(JSON.stringify(await validateAndRecord(),null,2));
}
