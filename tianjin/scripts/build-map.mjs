import { alignStations } from '../../beijing/scripts/align-stations.mjs';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { registerDiagram } from '../../shenzhen/src/data/map-registration.mjs';
import { crop, excludedCorner, palette, referencePaths, findAnchors } from './reference-geometry.mjs';
import { traceNetwork } from './station-routes.mjs';
import { alignStraightTracks, auditCoverage, makeOverlay, makeAnchorSheet, reviewAreas, softenTransitions } from './route-audit.mjs';
import { placeLabels } from './layout-labels.mjs';

const dir = new URL('./',import.meta.url), data = new URL('../data/',dir);
const output = new URL('../../output/playwright/tianjin/',dir);
const readJSON = async (base,name) => JSON.parse(await readFile(new URL(name,base),'utf8'));
const writeJSON = (base,name,value) => writeFile(new URL(name,base),JSON.stringify(value,null,2)+'\n');
const digest = buffer => createHash('sha256').update(buffer).digest('hex');
const round = (n,d=3) => +n.toFixed(d);
const xy = (x,y) => [round(x-crop[0]),round(y-crop[1])];
const rad = Math.PI/180;

function toGCJ({ lat, lon }) {
  const x=lon-105, y=lat-35, a=6378245, ee=.00669342162296594323;
  const sin=(n)=>Math.sin(n*Math.PI);
  const wave=(20*sin(6*x)+20*sin(2*x))*2/3;
  let dy=-100+2*x+3*y+.2*y*y+.1*x*y+.2*Math.sqrt(Math.abs(x));
  dy+=wave+(20*sin(y)+40*sin(y/3)+160*sin(y/12)+320*sin(y/30))*2/3;
  let dx=300+x+2*y+.1*x*x+.1*x*y+.1*Math.sqrt(Math.abs(x));
  dx+=wave+(20*sin(x)+40*sin(x/3)+150*sin(x/12)+300*sin(x/30))*2/3;
  const magic=1-ee*Math.sin(lat*rad)**2;
  return { lat:lat+dy*magic**1.5/(a*(1-ee)*rad),lon:lon+dx*Math.sqrt(magic)/(a*Math.cos(lat*rad)*rad) };
}

function wgs84(value) {
  const [lon,lat]=value.split(',').map(Number);
  if (lon<116.7 || lon>118.1 || lat<38.65 || lat>39.55 || !Number.isFinite(lon+lat))
    throw new Error('Invalid Tianjin GCJ-02 point: '+value);
  const target={lat,lon};
  for(let i=0;i<12;i++){
    const forward=toGCJ(target);
    target.lat+=lat-forward.lat;
    target.lon+=lon-forward.lon;
  }
  return {lat:round(target.lat,7),lon:round(target.lon,7)};
}

function meters(a,b) {
  const h=Math.sin((a.lat-b.lat)*rad/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin((a.lon-b.lon)*rad/2)**2;
  return 12742000*Math.asin(Math.sqrt(h));
}

const altNames = {
  北站:['天津北站'], 南站:['天津南站'], 西站:['天津西站'], 天津站:['天津东站'],
  建国道意风区:['建国道'], 滨海国际机场:['天津滨海国际机场','滨海机场'],
  渌水道:['绿水道'], 天津大学六里台:['六里台'], 南开大学八里台:['八里台'],
  天津大学北洋园校区:['天津大学'], 南开大学津南校区:['南开大学'],
};

export function stationData(paths, anchors) {
  const unique = new Map();
  for(const path of paths)for(const s of path.stops){
    if(!unique.has(s.n)) unique.set(s.n,{original:s,lines:[]});
    unique.get(s.n).lines.push(path.id);
  }
  const stations=[], symbols={}, english={}, coordinates={}, provenance={};
  for(const [name,{ original, lines }] of unique) {
    const shape=anchors[name];
    const parts=shape.parts.map(({centerContact,...p})=>{
      const [x,y]=xy(p.x,p.y);
      return {...p,x,y,width:round(p.width),height:round(p.height),angle:round(p.angle)};
    });
    const group={parts};
    if(shape.connections)group.connections=shape.connections.map(({x1,y1,x2,y2,kind})=>{
      const [a,b]=xy(x1,y1),[c,d]=xy(x2,y2);
      return {x1:a,y1:b,x2:c,y2:d,kind};
    });
    const [x,y]=[0,1].map(k=>round(parts.reduce((sum,p)=>sum+p[k?'y':'x'],0)/parts.length));
    const pinyin=original.sp?.trim().replace(/([a-z])([A-Z])/g,'$1 $2').toUpperCase();
    const official=original.multilang?.n.en?.trim();
    english[name]=official.length>21 && pinyin?.replace(/\s/g,'')===official.replace(/\s/g,'').toUpperCase() ? pinyin : official;
    coordinates[name]=wgs84(original.sl);
    provenance[name]={amapStationId:original.sid,original:original.sl,english:official};
    stations.push({id:name,name,x,y,lines,aliases:[...new Set([name.endsWith('站') ? name : name+'站',...(altNames[name]??[]),pinyin].filter(Boolean))].filter(alias=>alias!==name)});
    symbols[name]=group;
  }
  return {stations,symbols,english,coordinates,provenance};
}

const bgName = key => key==='jinjing'?'津静线':key==='z4'?'Z4线':key+'号线';
const initialize = async(name,value)=>{
  try {await writeFile(new URL(name,data),JSON.stringify(value)+'\n',{flag:'wx'});}
  catch(error){if(error.code!=='EEXIST')throw error;}
};

export async function buildMap({decodeImage,encodeImage,redetect=false}={}) {
  if(!decodeImage || !encodeImage) {
    const require=createRequire(new URL('../../shenzhen/package.json',dir));
    const sharp=require('sharp');
    decodeImage=async buffer=>{
      const {data,info}=await sharp(buffer).ensureAlpha().raw().toBuffer({resolveWithObject:true});
      return {data,width:info.width,height:info.height};
    };
    encodeImage=({data,width,height})=>sharp(data,{raw:{width,height,channels:4}}).jpeg({quality:94}).toBuffer();
  }
  const meta=await readJSON(data,'source-meta.json');
  const plain=await readFile(new URL('source-plain.jpg',output));
  const referencedMap=await readFile(new URL('source-map.jpg',output));
  if(digest(plain)!==meta.sourceSHA256.geometry || digest(referencedMap)!==meta.sourceSHA256.reference)
    throw new Error('Tianjin reference image hash changed; review before regeneration');
  const geometry=await decodeImage(plain), map=await decodeImage(referencedMap);
  for(const image of [geometry,map]) {
    if(image.width!==meta.sourceDimensions[0] || image.height!==meta.sourceDimensions[1])
      throw new Error('Unexpected reference resolution');
  }
  if(crop.some((v,i)=>v!==meta.crop[i]) || excludedCorner.some((v,i)=>v!==meta.excludedSourceRects[0][i]))
    throw new Error('Inconsistent source crop metadata');
  const snapshot=await readFile(new URL('amap-tianjin-source.json',dir));
  const paths=referencePaths(JSON.parse(snapshot));
  const reviewInputs=await readJSON(dir,'anchor-overrides.json');
  const anchorFile='station-anchors.json';
  let anchors;
  if(redetect){
    const ocr=await readJSON(output,'ocr-full.json');
    const result=findAnchors(geometry,paths,ocr,reviewInputs);
    anchors=result.found;
    await writeJSON(output,'anchor-candidates.json',result);
  } else {
    anchors=await readJSON(dir,anchorFile);
    for(const [id,override] of Object.entries(reviewInputs)){
      if(!Object.hasOwn(anchors,id)) throw new Error('Unknown anchor override: '+id);
      anchors[id]={...anchors[id],...override};
    }
  }
  const {stations,symbols,english,coordinates,provenance}=stationData(paths,anchors);
  const {routes,review}=traceNetwork(geometry,paths,anchors);
  alignStraightTracks(geometry,routes,review,anchors);
  softenTransitions(routes,review);
  alignStraightTracks(geometry,routes,review,anchors);
  const lineColors=Object.fromEntries(routes.map(route=>[route.id,'#'+palette[route.id].map(v=>v.toString(16).padStart(2,'0')).join('')]));
  for(const route of routes)route.color=lineColors[route.id];
  const transfers=await readJSON(data,'transport-transfers.json');
  const {positions,scores}=placeLabels(stations,symbols,anchors,english,routes,transfers);
  const registration=registerDiagram(stations,coordinates,meta.width);
  const deviations=stations.map(({id})=>({id,meters:round(meters(coordinates[id],registration.stationCoordinates[id]),2)}))
    .sort((a,b)=>a.meters-b.meters);
  const percentile=(items,q)=>items[Math.ceil(items.length*q)-1];
  const errors=deviations.map(p=>p.meters);
  const keyIds=['刘园','西站','天津站','南站','滨海国际机场','东海路','寨上','北塘','团泊医学园'];
  const registrationReview={
    controls:stations.length, projection:'Web Mercator', method:'north-up uniform scale and translation',
    origin:registration.origin,east:registration.east,
    meanMeters:round(errors.reduce((sum,x)=>sum+x,0)/errors.length,2),
    rmsMeters:round(Math.sqrt(errors.reduce((sum,x)=>sum+x*x,0)/errors.length),2),
    medianMeters:percentile(errors,.5),p95Meters:percentile(errors,.95), maximum:deviations.at(-1),
    controlsOfInterest:deviations.filter(({id})=>keyIds.includes(id)),
    residuals:deviations,
  };
  alignStations(stations,symbols,routes,review,{midpoint:true});
  const {virtual}=await readJSON(dir,'transfer-link-research.json');
  for(const [from,to] of virtual){
    const source=symbols[from], destination=symbols[to];
    if(source?.parts.length!==1 || destination?.parts.length!==1 || from===to)
      throw new Error('Invalid Tianjin transfer link: '+from+' / '+to);
    const [{x:x1,y:y1}]=source.parts, [{x:x2,y:y2}]=destination.parts;
    (source.connections??=[]).push({x1,y1,x2,y2,kind:'out-of-station'});
  }
  const coverage=auditCoverage(geometry,routes,review,anchors);
  const cover=sum=>coverage.reduce((acc,v)=>acc+v[sum],0);
  const routeReview={referenceSHA256:meta.sourceSHA256.geometry,paths:review,
    bandCoverage:{samples:cover('total'),supported:cover('supported'),threshold:.25,profileHalfWidth:4,
      flags:coverage.filter(v=>v.longest>=6).map(({misses,...flag})=>flag)}};
  const layout=Object.values(scores), distances=layout.map(p=>p.stationDistance).sort((a,b)=>a-b);
  const labelReview={
    method:'Estimated padded boxes matching MetroDiagram font sizes, English wrapping and transport badge placement.',
    collisionStations:Object.keys(scores).filter(id=>scores[id].collisionPixels>0),
    stationsOverInk:layout.filter(p=>p.routePixels>0).length,
    anchorDistancePixels:{median:percentile(distances,.5),p95:percentile(distances,.95),max:distances.at(-1)},
    stations:scores,
  };
  const lineInfo=routes.map(({id,color})=>({id,name:bgName(id),color}));
  const mapMeta={width:meta.width,height:meta.height,edition:meta.edition};
  const stationModule="export interface Station { id: string; name: string; x: number; y: number; lines: string[]; aliases?: string[] }\n"
    +"import planned from './planned-stations.json';\nexport const plannedStations: Station[] = planned;\n"
    +'export const mapMeta = '+JSON.stringify(mapMeta)+';\n'
    +'export const lines = '+JSON.stringify(lineInfo,null,2)+';\n'
    +'export const stations: Station[] = '+JSON.stringify(stations,null,2)+';\n';
  await Promise.all([
    writeFile(new URL('stations.ts',data),stationModule),
    writeJSON(dir,anchorFile,anchors),
    writeJSON(data,'station-symbols.json',symbols),writeJSON(data,'route-paths.json',routes),
    writeJSON(data,'station-labels.json',positions),writeJSON(data,'station-english.json',english),
    writeJSON(data,'transfer-links.json',{virtual}),
    writeJSON(data,'station-coordinates.json',coordinates),writeJSON(data,'line-colors.json',lineColors),
    writeJSON(dir,'source-coordinates.json',{source:'https://map.amap.com/service/subway?srhdata=1200_drw_tianjin.json',
      suppliedSnapshotSHA256:digest(snapshot),originalCRS:'GCJ-02',crs:'WGS84',stations:provenance,
      maxRoundtripMeters:round(Math.max(...Object.entries(coordinates).map(([id,p])=>{
        const [lon,lat]=provenance[id].original.split(',').map(Number);
        return meters(toGCJ(p),{lat,lon});
      })),4)}),
    writeJSON(dir,'registration-review.json',registrationReview),
    writeJSON(dir,'label-layout-review.json',labelReview),
    writeJSON(dir,'route-review.json',routeReview),
    initialize('visited-stations.json',[]),initialize('station-notes.json',{}),
  ]);
  for(const [name,area] of Object.entries(reviewAreas))
    await writeFile(new URL('overlay-'+name+'.jpg',output),await encodeImage(makeOverlay(geometry,routes,anchors,area)));
  await writeFile(new URL('overlay-map-reference.jpg',output),await encodeImage(makeOverlay(map,routes,anchors,reviewAreas.overview)));
  for(const path of paths)
    await writeFile(new URL('anchors-'+path.key+'.jpg',output),await encodeImage(makeAnchorSheet(geometry,path,anchors)));
  return {stations:stations.length, lines:routes.length, registration:registrationReview, layout:labelReview, route:routeReview};
}

if(globalThis.process?.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url){
  const result=await buildMap({redetect:process.argv.includes('--redetect')});
  console.log(JSON.stringify({lines:result.lines,stations:result.stations,registration:{
    medianMeters:result.registration.medianMeters,p95Meters:result.registration.p95Meters,
    maximum:result.registration.maximum},labelCollisions:result.layout.collisionStations},null,2));
}
