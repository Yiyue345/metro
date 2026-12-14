import { alignStations } from '../../beijing/scripts/align-stations.mjs';
import { stationData } from './build-map.mjs';
import assert from 'node:assert/strict';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { crop, excludedCorner, referencePaths } from './reference-geometry.mjs';
import { outlineDistance, distance } from './station-routes.mjs';
import { auditCoverage, auditGeometry, readPath, sampleCurve } from './route-audit.mjs';

const work=new URL('./',import.meta.url), data=new URL('../data/',work), pub=new URL('../public/',work);
const read=async (base,name)=>JSON.parse(await readFile(new URL(name,base),'utf8'));
const expectedLengths={'1':29,'2':20,'3':26,'4-south':14,'4-north':16,'5':29,'6':40,'7':15,'8':30,'9':21,'10':21,'11':21,jinjing:4,z4:10};
const cityRailModes={'京沪铁路':'rail','津山铁路':'rail','京津城际铁路':'highSpeedRail',
  '津秦高速铁路':'highSpeedRail','京沪高速铁路':'highSpeedRail','津保铁路':'highSpeedRail','津兴城际铁路':'highSpeedRail'};
const turn=(p1,p2,p3)=>{
  const a=[p2[0]-p1[0],p2[1]-p1[1]], b=[p3[0]-p2[0],p3[1]-p2[1]];
  const dot=a[0]*b[0]+a[1]*b[1], cross=a[0]*b[1]-a[1]*b[0];
  assert(Math.hypot(...a)>.001&&Math.hypot(...b)>.001,'Degenerate tangent');
  return Math.abs(Math.atan2(cross,dot))*180/Math.PI;
};
// Sample by arc length across cubic joins. A continuous tangent alone
// cannot detect a bend squeezed into just a few pixels.
function peakTurn12px(routes) {
  const step=.25, half=6/step;
  let peak={degrees:0};
  for(const {id,paths} of routes)for(const d of paths){
    const points=[];
    let remaining=0;
    for(const curve of readPath(d)){
      let a=curve[0];
      for(const b of sampleCurve(curve,step/2).slice(1)){
        const length=distance(a,b);
        if(!length)continue;
        while(remaining<=length){
          points.push(a.map((x,k)=>x+(b[k]-x)*remaining/length));
          remaining+=step;
        }
        remaining-=length;
        a=b;
      }
    }
    for(let i=half;i+half<points.length;i++){
      const degrees=turn(points[i-half],points[i],points[i+half]);
      if(degrees>peak.degrees)peak={degrees,line:id,point:points[i].map(x=>+x.toFixed(2))};
    }
  }
  return {...peak,degrees:+peak.degrees.toFixed(2)};
}

const segmentDistance=(p,a,b)=>{
  const dx=b[0]-a[0],dy=b[1]-a[1],length=dx*dx+dy*dy||1;
  const t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/length));
  return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy);
};
function distanceToCurve(p,curve) {
  const points=sampleCurve(curve,.25);
  return Math.min(...points.slice(1).map((v,i)=>segmentDistance(p,points[i],v)));
}

export async function validateMap() {
  const source=await readFile(new URL('stations.ts',data),'utf8');
  const parseSection=(start,end)=>JSON.parse(source.split(start)[1].split(end)[0]);
  const stations=parseSection('export const stations: Station[] = ',';');
  const lines=parseSection('export const lines = ',';');
  const [symbols,labels,english,coords,routes,meta,planned,colors,operators,transfers,visited,notes,transferLinks]=await Promise.all(
    ['station-symbols','station-labels','station-english','station-coordinates','route-paths','source-meta',
      'planned-stations','line-colors','station-operators','transport-transfers','visited-stations','station-notes','transfer-links']
      .map(name=>read(data,name+'.json')));
  const [rr,registration,layout,amap,anchors,overrides,badges,transferResearch]=await Promise.all(
    ['route-review','registration-review','label-layout-review','amap-tianjin-source','station-anchors','anchor-overrides',
      'line-sign-research','transfer-link-research']
      .map(name=>read(work,name+'.json')));
  const paths=referencePaths(amap), stationIds=new Set(stations.map(s=>s.id));
  const expectedLines=new Set(paths.map(p=>p.id));
  assert.equal(stations.length,253);
  assert.equal(stationIds.size,253,'Duplicate station ID');
  assert.equal(expectedLines.size,13);
  for(const record of [lines,routes,badges.lines]) {
    assert.equal(record.length,13);
    assert.deepEqual(new Set(record.map(x=>x.id)),expectedLines);
  }
  assert.deepEqual(planned,[]);
  assert(Array.isArray(visited) && visited.every(id=>typeof id==='string'));
  assert(notes && typeof notes==='object' && !Array.isArray(notes));
  assert.equal(meta.width,crop[2]-crop[0]);
  assert.equal(meta.height,crop[3]-crop[1]);
  assert.deepEqual(meta.crop,crop);
  assert.deepEqual(meta.excludedSourceRects,[excludedCorner]);
  assert.equal(rr.referenceSHA256,meta.sourceSHA256.geometry);
  const inBounds=([x,y])=>Number.isFinite(x+y)&&x>=0&&x<=meta.width&&y>=0&&y<=meta.height
    &&(x+crop[0]<excludedCorner[0]||y+crop[1]<excludedCorner[1]);
  for(const value of [symbols,labels,english,coords,anchors])assert.deepEqual(new Set(Object.keys(value)),stationIds);
  const stationById=new Map(stations.map(s=>[s.id,s]));
  const protectedSizes={}, ordinarySizes={};
  assert.deepEqual(transferLinks.virtual,transferResearch.virtual);
  assert.equal(transferLinks.virtual.length,4);
  const virtualConnections=new Map(), pairs=new Set();
  for(const pair of transferLinks.virtual){
    assert.equal(pair.length,2);
    const [from,to]=pair;
    assert(from!==to && stationIds.has(from) && stationIds.has(to),'Invalid transfer pair: '+pair);
    const key=JSON.stringify(pair.slice().sort());
    assert(!pairs.has(key),'Duplicate transfer pair: '+pair);
    pairs.add(key);
    assert.equal(symbols[from].parts.length,1);
    assert.equal(symbols[to].parts.length,1);
    const [{x:x1,y:y1}]=symbols[from].parts, [{x:x2,y:y2}]=symbols[to].parts;
    if(!virtualConnections.has(from))virtualConnections.set(from,[]);
    virtualConnections.get(from).push({x1,y1,x2,y2,kind:'out-of-station'});
  }
  // Keep source measurements immutable and verify the complete projection
  // (including each ring of a connected pair) against the final route knots.
  const expectedData=stationData(paths,anchors);
  alignStations(expectedData.stations,expectedData.symbols,routes,rr.paths,{midpoint:true});
  assert.deepEqual(stations,expectedData.stations,'station centers');
  const positions=new Set();
  for(const s of stations){
    assert(inBounds([s.x,s.y]),s.id);
    const position=s.x+','+s.y;
    assert(!positions.has(position),'Duplicated station anchor: '+s.id);
    positions.add(position);
    assert.equal(s.name,s.id);
    const expected=paths.filter(p=>p.stops.some(stop=>stop.n===s.id)).map(p=>p.id);
    assert.deepEqual(s.lines,expected,s.id);
    const {lat,lon}=coords[s.id];
    assert(lat>38.65 && lat<39.55 && lon>116.7 && lon<118.1,s.id+' WGS84');
    assert(english[s.id].trim().length>0,s.id+' English');
    const {x,y,fontSize,anchor}=labels[s.id];
    const protectedStation=s.lines.length>1||transfers[s.id]?.length>0;
    const sizes=protectedStation?protectedSizes:ordinarySizes;
    const allowed=protectedStation?[14,13]:[14,12,11];
    assert(inBounds([x,y])&&allowed.includes(fontSize)&&['start','middle','end'].includes(anchor),s.id+' label');
    sizes[fontSize]=(sizes[fontSize]??0)+1;
    const shape=symbols[s.id];
    assert.deepEqual([...shape.parts.flatMap(p=>p.lines)].sort(),s.lines.slice().sort(),s.id+' topology');
    for(const [i,p] of shape.parts.entries()){
      const sourcePart=anchors[s.id].parts[i];
      assert.deepEqual(p,expectedData.symbols[s.id].parts[i],s.id+' aligned source anchor');
      const dimension=sourcePart.width/2;
      assert(inBounds([p.x-dimension,p.y-dimension])&&inBounds([p.x+dimension,p.y+dimension]),s.id+' symbol bounds');
      assert(p.width>=p.height&&p.height>=8&&p.width<=35&&Number.isFinite(p.angle),s.id+' outline');
    }
    if(overrides[s.id]) {
      for(const [key,value] of Object.entries(overrides[s.id]))
        assert.deepEqual(anchors[s.id][key],value,s.id+' manual '+key);
    }
    const sourceConnections=anchors[s.id].connections??[];
    assert.equal(sourceConnections.length,shape.parts.length-1,s.id+' connection');
    const expectedConnections=expectedData.symbols[s.id].connections??[];
    for(const link of expectedConnections)assert(['in-station','out-of-station'].includes(link.kind),s.id+' connection kind');
    assert.deepEqual(shape.connections??[],[...expectedConnections,...(virtualConnections.get(s.id)??[])],s.id+' connections');
    if(['海光寺','天塔'].includes(s.id))assert.equal(shape.connections[0]?.kind,'out-of-station',s.id);

  }

  assert.equal(rr.paths.length,14);
  let intervals=0, stationCalls=0, capsuleContacts=0, maxStationDistance=0, maxTangentTurn=0;
  let maxAlignmentOffset=0, maximumAlignmentAt=null;
  const capsuleKeys=new Set();
  for(const route of routes){
    const sections=paths.filter(p=>p.id===route.id), records=rr.paths.filter(p=>p.line===route.id);
    assert.equal(route.paths.length,sections.length);
    assert.equal(records.length,sections.length);
    assert.equal(route.color,colors[route.id]);
    assert(route.width>=7 && route.width<=8);
    for(const [i,section] of sections.entries()){
      const steps=section.stops.map(s=>s.n), record=records[i], curves=readPath(route.paths[i]);
      assert.equal(record.path,section.key);
      assert.equal(steps.length,expectedLengths[section.key]);
      assert.deepEqual(record.stops,steps);
      assert.deepEqual(steps,[...new Set(steps)]);
      assert.equal(record.segments.length,steps.length-1);
      assert.equal(record.contacts.length,steps.length);
      assert.equal(record.segments.reduce((a,b)=>a+b,0),curves.length);
      for(const [j,curve] of curves.entries()){
        assert(curve.every(inBounds),section.key+' path controls outside active canvas');
        assert(distance(curve[0],curve[3])>.01,section.key+' zero-length curve '+j);
        if(j) {
          const previous=curves[j-1], tangentTurn=turn(previous[2],curve[0],curve[1]);
          maxTangentTurn=Math.max(maxTangentTurn,tangentTurn);
          assert(tangentTurn<1,section.key+' tangent discontinuity '+j+' = '+tangentTurn);
        }
      }
      let boundary=0;
      for(const [j,id] of steps.entries()){
        const own=symbols[id].parts.find(p=>p.lines.includes(route.id));
        const contact=record.contacts[j];
        assert(own && inBounds(contact) && outlineDistance(contact,own)<=.01,id+' '+route.id+' contact outside part');
        if(anchors[id].parts.find(p=>p.lines.includes(route.id)).centerContact)
          assert(distance(contact,[own.x,own.y])<.01,id+' measured centre contact');
        if(own.transfer&&own.width>own.height){capsuleKeys.add(id);capsuleContacts++;}
        const check=[curves[boundary-1],curves[boundary]].filter(Boolean);
        const d=Math.min(...check.map(c=>distanceToCurve(contact,c)));
        maxStationDistance=Math.max(maxStationDistance,d);
        assert(d<=3.5,section.key+' '+id+' station distance '+d+'px');
        const expectedPoint=boundary===curves.length ? curves.at(-1)[3] : curves[boundary][0];
        assert(distance(contact,expectedPoint)<.02,section.key+' '+id+' interval boundary');
        const centerOffset=distance(contact,[own.x,own.y]);
        if(centerOffset>maxAlignmentOffset){maxAlignmentOffset=centerOffset;maximumAlignmentAt=[id,route.id];}
        boundary+=record.segments[j]??0;
      }
      intervals+=steps.length-1;
      stationCalls+=steps.length;
    }
  }
  // In the reference these eastbound approaches descend continuously.
  // The long straight-window test cannot see a short reversal beside a ring.
  for(const [line,x0,x1,cy] of [['8',978,1006,1734],['11',824,849,1759]]){
    const route=routes.find(r=>r.id===line);
    const points=readPath(route.paths[0]).flatMap(c=>sampleCurve(c,.4))
      .map(([x,y])=>[x+crop[0],y+crop[1]])
      .filter(([x,y])=>x>=x0&&x<=x1&&Math.abs(y-cy)<16);
    assert(points.length&&points[0][0]<x0+1&&points.at(-1)[0]>x1-1);
    let highestY=points[0][1];
    for(const [,y] of points){
      highestY=Math.max(highestY,y);
      assert(highestY-y<.25,'Short reversal beside station on line '+line);
    }
  }
  assert.equal(intervals,282);
  assert.equal(stationCalls,296);
  assert.equal(routes.find(r=>r.id==='4').paths.length,2);
  assert.equal(stationById.get('咸水沽西').lines.join(),'8');
  assert.deepEqual(stationById.get('渌水道').lines,['6','8']);
  assert.deepEqual(stationById.get('京华东道').lines,['5','jinjing']);
  assert.equal(layout.collisionStations.length,0);
  assert.equal(registration.controls,253);
  const image=await readFile(new URL('../../output/playwright/tianjin/source-plain.jpg',work));
  assert.equal(createHash('sha256').update(image).digest('hex'),meta.sourceSHA256.geometry);
  const sharp=createRequire(new URL('../../shenzhen/package.json',work))('sharp');
  const {data:pixels,info}=await sharp(image).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  assert.deepEqual([info.width,info.height],meta.sourceDimensions);
  const raw={data:pixels,width:info.width,height:info.height};
  const {stationChecks,...geometry}=auditGeometry(raw,routes,rr.paths,anchors);
  assert(geometry.straightStations>100&&geometry.windows>1000,'Insufficient clean band evidence for the geometry checks');
  assert.deepEqual(geometry.stationWarnings,[],'Unexpected bend at a straight-through station');
  assert.deepEqual(geometry.jitterWarnings,[],'60 px straight window has more than 1.8 px of lateral jitter');
  const coverage=auditCoverage(raw,routes,rr.paths,anchors);
  const supported=coverage.reduce((sum,item)=>sum+item.supported,0);
  const samples=coverage.reduce((sum,item)=>sum+item.total,0);
  assert.equal(samples,rr.bandCoverage.samples);
  assert.equal(supported,rr.bandCoverage.supported);
  assert(supported/samples>.98,'Insufficient reference band coverage');
  const opIds=new Set(operators.operators.map(o=>o.id));
  assert.deepEqual(new Set(Object.keys(operators.lines)),expectedLines);
  assert(opIds.has(operators.paths['4-north'])&&opIds.has(operators.paths['4-south']));
  assert.notEqual(operators.paths['4-north'],operators.paths['4-south']);
  const northernStations=paths.find(path=>path.key==='4-north').stops.map(stop=>stop.n);
  assert.deepEqual(Object.keys(operators.stationOverrides),northernStations);
  for(const id of northernStations)assert.deepEqual(operators.stationOverrides[id],{'4':operators.paths['4-north']});
  for(const id of Object.values(operators.lines))assert(opIds.has(id));
  for(const op of operators.operators){
    assert(/^\/tianjin\/operators\/[\w-]+\.(svg|png)$/.test(op.logo),op.id);
    assert(op.company&&op.url.startsWith('https://'));
    assert((await readFile(new URL(op.logo.replace('/tianjin/',''),pub))).length>50,op.id);
  }
  for(const [id,entries] of Object.entries(transfers)){
    assert(stationIds.has(id)&&entries.length>0);
    assert.equal(new Set(entries.map(e=>e.mode)).size,entries.length);
    for(const {destination,mode,access,railways} of entries){
      assert(destination&&['direct','walk','shuttle'].includes(access));
      if(mode==='airport')assert.equal(railways,undefined);
      else assert(railways?.length&&railways.every(name=>cityRailModes[name]===mode),id+' '+mode);
    }
  }
  assert(transfers['西站'].find(t=>t.mode==='highSpeedRail')?.railways.includes('津兴城际铁路'),'Missing 津兴城际铁路 at 西站');
  const badgeColors=new Map(badges.lines.map(({id,background})=>[id+'.svg',background.toLowerCase()]));
  const lineFiles=await readdir(new URL('lines/',pub));
  assert.deepEqual(new Set(lineFiles),new Set([...expectedLines].map(id=>id+'.svg')));
  for(const name of lineFiles){
    const svg=await readFile(new URL('lines/'+name,pub),'utf8');
    assert(/<svg[\s\S]*viewBox="/.test(svg),name+' viewBox');
    assert(svg.toLowerCase().includes(badgeColors.get(name)),name+' documented background color');
    assert(!/lengthAdjust|<image\b|<script\b|(?:href|src)\s*=\s*['"](?!#)|url\(\s*https?:/i.test(svg),name+' external or stretched artwork');
  }
  return {lines:13,paths:14,stations:253,stationsWithMultipleLines:stations.filter(s=>s.lines.length>1).length,
    stationCalls,intervals,capsuleStations:capsuleKeys.size,capsuleContacts,
    maxStationDistance:+maxStationDistance.toFixed(4),maxTangentTurnDegrees:+maxTangentTurn.toFixed(4),
    largestContactOffsetFromSymbolCenter:{station:maximumAlignmentAt?.[0],line:maximumAlignmentAt?.[1],pixels:+maxAlignmentOffset.toFixed(2)},
    geometry, peakTurn12px:peakTurn12px(routes), stationLabelSizes:{protected:protectedSizes,ordinary:ordinarySizes},
    bandCoveragePercent:+(100*rr.bandCoverage.supported/rr.bandCoverage.samples).toFixed(2),
    labelCollisionStations:layout.collisionStations.length, virtualTransferPairs:pairs.size, railways:cityRailModes};
}

export async function validateAndRecord(){
  const report=await validateMap();
  await writeFile(new URL('validation-report.json',work),JSON.stringify(report,null,2)+'\n');
  return report;
}

if(globalThis.process?.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)
  console.log(JSON.stringify(await validateAndRecord(),null,2));
