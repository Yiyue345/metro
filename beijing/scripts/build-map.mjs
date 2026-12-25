import { addPinggu, planRaster } from './pinggu.mjs';
import { alignStations } from './align-stations.mjs';
import { writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { registerDiagram } from '../../shenzhen/src/data/map-registration.mjs';
import { providers, sourceNotes } from './sources.mjs';
import { wgs84, meters } from './coordinates.mjs';
import { registerAirportInset } from './daxing-inset.mjs';
import { traceNetwork } from './station-routes.mjs';
import { alignStraightTracks } from './geometry-quality.mjs';
import { placeLabels } from './layout-labels.mjs';
import {
  colors, data, script, review, read, write, width, height, mapWidth, cropOrigin, sharp,
  plain, map, raster, lineId, project, quantile, sha256,
} from './reference.mjs';

const edition='2026.12';
const virtualTransfers=[
  {stations:['复兴门','太平桥']},
  {stations:['广安门内','牛街'],waypoints:[[2621,2302.5],[2640,2302.5]]},
];
const mapOrigin=cropOrigin;
const mapPoint=([x,y])=>[x-mapOrigin[0],y-mapOrigin[1]];
const json=value=>JSON.stringify(value,null,2);
const round=n=>+n.toFixed(3);
const sourcePart=([x,y,width,height,angle,lines],transfer)=>({x,y,width,height,angle,lines,transfer});
const files={
  plain:'422d58e9ecc1a1994826c40327cca69eb5baf63dc8cfed59ca591c80091b2489',
  map:'3ebba50bddf6b0cb271cc04a72b63ee37e7760e11fe7fb6ac00e071f73713953',
};

export async function buildMap() {
  const sha=await Promise.all([sha256(plain),sha256(map)]);
  if(sha[0]!==files.plain||sha[1]!==files.map)throw new Error('Reference images do not match source anchors');
  const dimensions=await Promise.all([sharp(plain).metadata(),sharp(map).metadata()]);
  if(dimensions.some(m=>m.width!==width||m.height!==height))throw new Error('Source dimensions changed');

  const snapshot=await read(script('amap-beijing-source.json'));
  const overrides=await read(script('anchor-overrides.json'));
  const tram=await read(script('tram-roster.json'));
  const candidateInput=await read(script('source-anchors.json'));
  if(candidateInput.sourceSha256!==files.plain)throw new Error('Station anchor source hash mismatch');
  const candidate=candidateInput.stations;
  const tramGeo=await read(script('tram-coordinate-source.json'));
  const records={};
  const paths=[];
  const lineNames={};
  for(const l of snapshot.l) {
    const id=lineId(l.ln);
    lineNames[id]=({1:'1号线／八通线',4:'4号线／大兴线'})[id]??l.ln;
    const names=l.st.map(s=>{
      const key=s.n;
      records[key]??={
        name:key==='通州北关'?'运河商务区':key,
        english:key==='通州北关'?'Yunhe Shangwuqu':s.multilang?.n?.en||s.sp,
        coord:wgs84(s.sl),gcj:s.sl,lines:[],
      };
      records[key].lines.push(id);
      if(records[key].name!==key)records[key].aliases=[key];
      return key;
    });
    if(l.lo==='1') names.push(names[0]);
    if(id==='capital-airport') {
      paths.push({id,key:'capital-airport-trunk',stops:['北新桥','东直门','三元桥']},
        {id,key:'capital-airport-out',stops:['三元桥','3号航站楼']},
        {id,key:'capital-airport-link',stops:['3号航站楼','2号航站楼']},
        {id,key:'capital-airport-in',stops:['2号航站楼','三元桥']});
    } else paths.push({id,key:id,stops:names});
  }
  lineNames.t1='亦庄T1线';
  for(const [name,english,x,y] of tram) {
    const geo=tramGeo.stations[name];
    records[name]??={name,english,...(geo?{coord:{lat:geo.lat,lon:geo.lon}}:{}),lines:[]};
    records[name].lines.push('t1');
    overrides[name]??=[[x,y,6.6,6.6,0,['t1']]];
  }
  paths.push({id:'t1',key:'t1',stops:tram.map(row=>row[0])});
  lineNames['22']='22号线';
  const order=Object.keys(lineNames);
  const lines=order.map(id=>({id,name:lineNames[id],color:colors[id]}));
  const anchors={};
  const suspended=new Set(['八角游乐园']);
  for(const [id,record] of Object.entries(records)) {
    if(id==='大兴机场') continue;
    const found=candidate[id];
    const override=overrides[id];
    const special=Array.isArray(override)?override:override?.parts;
    if(!found&&!special)throw new Error('Missing source anchor '+id);
    const parts=special
      ? special.map(part=>sourcePart(part,override?.separateRings ? part[5].length>1 : record.lines.length>1))
      : [sourcePart([found.x,found.y,Math.max(found.width,found.height),Math.min(found.width,found.height),
        found.angle+(found.width<found.height?90:0),record.lines],record.lines.length>1)];
    for(const part of parts) {
      for(const key of ['x','y','width','height','angle'])part[key]=round(part[key]);
    }
    const label=found?.label ?? [parts[0].x+8,parts[0].y-11,parts[0].x+35,parts[0].y+1];
    anchors[id]={parts,label,method:special?'source-pixel override':found.type,
      ...(override?.contacts?{contacts:override.contacts}:{})};
  }

  const coordinates=Object.fromEntries(Object.entries(records).filter(([,r])=>r.coord).map(([id,r])=>[id,r.coord]));
  const controls=Object.entries(anchors).filter(([id,a])=>coordinates[id]&&!suspended.has(id)&&a.parts.some(p=>p.lines.some(line=>line!=='t1'))).map(([id,a])=>{
    const [x,y]=mapPoint([a.parts[0].x,a.parts[0].y]);
    return {id,x,y};
  });
  const registration=registerDiagram(controls,coordinates,mapWidth);
  const gOrigin=project([registration.origin.lon,registration.origin.lat]);
  const gEast=project([registration.east.lon,registration.east.lat]);
  const pxPerMercatorDegree=mapWidth/(gEast[0]-gOrigin[0]);
  const {lat,lon}=coordinates['大兴机场'];
  const toMain=coord=>project(coord).map((v,i)=>(v-gOrigin[i])*pxPerMercatorDegree+mapOrigin[i]);
  const airportTarget=toMain([lon,lat]);
  const track=(await read(script('daxing-track-source.json'))).coordinates.map(toMain);
  const geometryInput=await raster();
  const boundaries=registerAirportInset(geometryInput,airportTarget,track);
  const {mainEdge,insetEdge,terminal,transform,fit:insetFit,fitRows,insetFitRmse,seamResiduals}=boundaries;
  const airport=transform(terminal);
  anchors['大兴机场']={parts:[sourcePart([...airport,11,11,0,['daxing-airport']],false)],
    label:[airport[0]+10,airport[1]-9,airport[0]+66,airport[1]+4],method:'registered inset station ring'};
  const mapHeight=Math.ceil((airport[1]+90)/10)*10;
  const mapMeta={width:mapWidth,height:mapHeight,edition};

  const waypoints=await read(script('route-waypoints.json'));
  const trace=services=>traceNetwork(geometryInput,services.map(path=>({...path,stops:path.stops.map(n=>({n}))})),anchors,waypoints,boundaries);
  const traced=trace(paths);
  const pinggu=await addPinggu({records,coordinates,paths,anchors,toMain,traced});
  geometryInput.plan=await planRaster(pinggu.transform);
  const extension=trace(paths.filter(p=>p.id==='22'));
  traced.routes.push(...extension.routes);
  traced.review.push(...extension.review);
  const stations=[],planned=[],symbols={},english={};
  const walking=new Set(['巴沟','荣昌东街','木樨地']);
  for(const [id,record] of Object.entries(records)) {
    const a=anchors[id];
    const [x,y]=mapPoint([a.parts[0].x,a.parts[0].y]).map(round);
    const s={id,name:record.name,x,y,lines:record.lines,...(record.aliases?{aliases:record.aliases}:{})};
    (suspended.has(id)?planned:stations).push({...s,...(suspended.has(id)?{status:'suspended'}:{})});
    const parts=a.parts.map(part=>{
      const [x,y]=mapPoint([part.x,part.y]).map(round);
      return {...part,x,y,...(suspended.has(id)?{planned:true}:{})};
    });
    const joined=parts.length>1&&!walking.has(id)&&!overrides[id]?.separateRings;
    symbols[id]={parts,...(joined?{joined:true,gradient:{x1:parts[0].x,y1:parts[0].y,
      x2:parts.at(-1).x,y2:parts.at(-1).y,lines:parts.flatMap(p=>p.lines)}}:{})};
    if(walking.has(id))symbols[id].connections=[{
      x1:parts[0].x,y1:parts[0].y,x2:parts[1].x,y2:parts[1].y,kind:'out-of-station',
    }];
    english[id]=record.english;
  }

  alignStraightTracks(traced.routes,traced.review,geometryInput,insetFit,symbols);
  // Elevated S1 crosses above line 6 between Jin'anqiao and Pingguoyuan.
  const [s1] = traced.routes.splice(traced.routes.findIndex(route => route.id === 's1'), 1);
  traced.routes.splice(traced.routes.findIndex(route => route.id === '6') + 1, 0, s1);
  // The reference draws lines 10, 12, 14 and 17 over the airport express.
  const [express] = traced.routes.splice(traced.routes.findIndex(route => route.id === 'capital-airport'), 1);
  traced.routes.splice(traced.routes.findIndex(route => route.id === '10'), 0, express);
  for(const route of traced.routes)route.color=colors[route.id];
  const transfers=await read(data('transport-transfers.json'));
  const labels=placeLabels([...stations,...planned],symbols,anchors,english,traced.routes,transfers,mapHeight,{
    // Keep the long interchange label above the bend and the two
    // horizontal names below their tracks, including on narrow screens.
    北运河东:{x:3616,y:2182,fontSize:14,englishLineLength:12,anchor:'end',badgeOffsetX:-41,badgeOffsetY:-16},
    双桥:{x:3009,y:2203,fontSize:14,englishLineLength:22,anchor:'middle'},
    平谷:{x:5497,y:695,fontSize:14,englishLineLength:22,anchor:'middle'},
  }, {prioritizeProximity:true});
  alignStations([...stations,...planned],symbols,traced.routes,traced.review);
  // Keep the corrected label closer to its own ring than to Xidan.
  labels.positions['太平桥'].x-=1.5;
  const basemap=await read(data('basemap.json'));
  const virtualTransferConnections=Object.fromEntries(virtualTransfers.map(({stations:[source,destination],waypoints})=>{
    const [from,to]=[symbols[source].parts[0],symbols[destination].parts[0]];
    const connection={x1:from.x,y1:from.y,x2:to.x,y2:to.y,kind:'out-of-station'};
    if(waypoints) {
      connection.points=[[from.x,from.y],...waypoints.map(mapPoint),[to.x,to.y]].join(' ');
    }
    (symbols[source].connections??=[]).push(connection);
    return [source,connection];
  }));

  const stationTS=[
    "import planned from './planned-stations.json';",
    "import roster from './operating-stations.json';",
    "",
    "export const plannedStations = planned as (typeof roster[number] & { status: 'planned' | 'suspended' })[];",
    "export const stations = roster;",
    'export const mapMeta = '+json(mapMeta)+';',
    'export const lines = '+json(lines)+';',
    '',
  ].join('\n');
  const residuals=controls.map(c=>({id:c.id,meters:round(meters(coordinates[c.id],registration.stationCoordinates[c.id]))}));
  const values=residuals.map(r=>r.meters);
  const meta={
    edition, author:'简办动态演示',sourceSize:[width,height],sha256:files,
    mainCrop:[mapOrigin[0],mapOrigin[1],4710,height],pinggu,
    canvas:mapMeta,sourceSnapshot:{url:providers.amap,sha256:await sha256(script('amap-beijing-source.json')),crs:'GCJ-02'},
    lookup:sourceNotes,
  };
  const inset={mainEdge,insetEdge,terminal,airportTarget,target:airport,transform:insetFit,
    fitRows,insetFitRmse:round(insetFitRmse),insetStart:transform(insetEdge),
    seamResiduals:seamResiduals.map(round),bridgeNodes:boundaries.bridge.length,
    validation:'Inset scale fitted to the bend in OSM relation 10136949. Seam residuals are horizontal distances to that track in main-map pixels.'};
  const registrationReview={
    origin:registration.origin,east:registration.east,controlCount:controls.length,
    residualMeters:{median:quantile(values,.5),p95:quantile(values,.95),max:Math.max(...values)},
    inset, pinggu:pinggu.transform, residuals:residuals.sort((a,b)=>b.meters-a.meters),
  };
  const filesToWrite={
    'operating-stations.json':stations,'planned-stations.json':planned,'station-symbols.json':symbols,
    'route-paths.json':traced.routes,'station-english.json':english,'station-coordinates.json':coordinates,
    'station-labels.json':labels.positions,'line-colors.json':colors,'source-meta.json':meta,
    'diagram-registration.json':{origin:registration.origin,east:registration.east},
    'line-paths.json':paths,'transfer-links.json':{walk:[...walking].map(name=>({name,parts:[0,1]})),virtual:virtualTransfers.map(transfer=>transfer.stations)},
    'basemap.json':{...basemap,virtualTransferConnections},
  };
  await Promise.all(Object.entries(filesToWrite).map(([name,value])=>write(data(name),value)));
  await Promise.all([
    writeFile(data('stations.ts'),stationTS),
    write(script('registration-review.json'),registrationReview),
    write(script('route-review.json'),traced.review),
    write(script('label-layout-review.json'),labels.scores),
    write(script('station-anchors.json'),anchors),
    write(script('source-coordinates.json'),{
      crs:'GCJ-02', gcj02:Object.fromEntries(Object.entries(records).filter(([,r])=>r.gcj).map(([id,r])=>[id,r.gcj])),
      t1:tramGeo,
    }),
    ...[['visited-stations.json',[]],['station-notes.json',{}]].map(([name,value])=>
      writeFile(data(name),json(value)+'\n',{flag:'wx'}).catch(error=>{if(error.code!=='EEXIST')throw error;})),
  ]);
  return {lines:lines.length,stations:stations.length,planned:planned.length,coordinates:Object.keys(coordinates).length,
    mapMeta,registrationReview:{...registrationReview,residuals:undefined},labelConflicts:Object.values(labels.scores).filter(s=>s.collisionPixels>0).length};
}

if(globalThis.process?.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url) console.log(JSON.stringify(await buildMap(),null,2));
