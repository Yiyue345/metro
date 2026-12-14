import {
  raster, width, height, palette, project, fit, locate,
  distance, read, write, script, review,
} from './reference.mjs';
import { pathToFileURL } from 'node:url';
import { lineId } from './reference.mjs';

const circleOffsets = radius => Array.from({length:24},(_,i)=>{
  const angle=i*Math.PI/12;
  return Math.round(radius*Math.cos(angle))+width*Math.round(radius*Math.sin(angle));
});
const rings = [3.5,4,4.5,5,5.5].map(circleOffsets);
const outer = circleOffsets(8);
const at = (x,y) => x+y*width;
function deltaAt(raw, i, c) {
  return (raw[3*i]-c[0])**2+(raw[3*i+1]-c[1])**2+(raw[3*i+2]-c[2])**2;
}
function boxDistance(p, row) {
  return Math.hypot(Math.max(row[2]-p[0], 0, p[0]-row[4]), Math.max(row[3]-p[1],0,p[1]-row[5]));
}
function findCircles(image, p, entry, boxes, bounds) {
  const raw=image.rgb;
  const result=[];
  const palettes=entry.ids.map(l=>palette[l]);
  if (entry.name==='八角游乐园') palettes.push([170,170,170]);
  const tram=entry.ids.includes('xijiao');
  const [xmin,ymin,xmax,ymax]=bounds;
  for(let y=ymin;y<ymax;y++) for(let x=xmin;x<xmax;x++) {
    const i=at(x,y);
    const deltas=palettes.map(c=>deltaAt(raw,i,c));
    const color=palettes[deltas.indexOf(Math.min(...deltas))];
    if (Math.min(...deltas)>52**2) continue;
    let best=0, rad=0;
    for(let r=0;r<rings.length;r++) {
      let count=0;
      for (const step of rings[r]) count+=image.bright[i+step];
      if (count>best){best=count;rad=r;}
    }
    if(best<17) continue;
    const supports=outer.filter(step=>deltaAt(raw,i+step,color)<55**2).length;
    if (supports < (tram?1:2)) continue;
    const label=Math.min(42,...boxes.map(box=>boxDistance([x,y],box)));
    const score=(24-best)*3 + distance([x,y],p)*.52 + label*.84 + Math.max(0,6-supports)*1.2;
    result.push({x,y,width:rad+9,height:rad+9,angle:0,type:'white-ring',score,ring:best,supports,label});
  }
  return result;
}
function shapeOf(points) {
  const center = [0,1].map(axis=>points.reduce((sum,p)=>sum+p[axis],0)/points.length);
  let xx=0,xy=0,yy=0;
  for (const [x,y] of points) {
    const dx=x-center[0], dy=y-center[1]; xx+=dx*dx; xy+=dx*dy; yy+=dy*dy;
  }
  const angle=.5*Math.atan2(2*xy,xx-yy);
  const axis=[Math.cos(angle),Math.sin(angle)], normal=[-axis[1],axis[0]];
  const local=points.map(p=>[p[0]*axis[0]+p[1]*axis[1],p[0]*normal[0]+p[1]*normal[1]]);
  const lo=[0,1].map(k=>Math.min(...local.map(p=>p[k]))-.5);
  const hi=[0,1].map(k=>Math.max(...local.map(p=>p[k]))+.5);
  const [u,v]=[0,1].map(k=>(lo[k]+hi[k])/2);
  return {x:axis[0]*u+normal[0]*v,y:axis[1]*u+normal[1]*v,
    width:hi[0]-lo[0],height:hi[1]-lo[1],angle:angle*180/Math.PI};
}
const rimDirections=Array.from({length:24},(_,i)=>[Math.cos(i*Math.PI/12),Math.sin(i*Math.PI/12)]);
const coreOffsets=[[0,0],[-1,0],[1,0],[0,-1],[0,1],[-2,0],[2,0],[0,-2],[0,2]];

function blackRimAt(image,x,y,ids) {
  const dark=(u,v)=>image.dark[at(Math.round(u),Math.round(v))];
  const {rgb,bright}=image;
  if(dark(x,y))return;
  let chromatic=0,white=0;
  for(const [dx,dy] of coreOffsets){
    const i=at(Math.round(x+dx),Math.round(y+dy));
    if(ids.some(id=>deltaAt(rgb,i,palette[id])<52**2))chromatic++;
    if(bright[i])white++;
  }
  if(chromatic+white<6)return;
  // Every angular sector needs an actual dark stroke. The angular samples
  // cannot be satisfied by adjacent colours or by one side of a glyph.
  const radii=rimDirections.map(([dx,dy])=>{
    for(let r=2.5;r<=11;r+=.5)if(dark(x+r*dx,y+r*dy)&&dark(x+(r+.75)*dx,y+(r+.75)*dy))return r;
    return Infinity;
  });
  if(radii.some((r,i)=>r===Infinity&&radii[(i+1)%24]===Infinity))return;
  const present=radii.filter(Number.isFinite);
  if(present.length<22)return;
  const sorted=present.slice().sort((a,b)=>a-b);
  if(sorted[4]<2.5||sorted.at(-4)>10.5)return;
  // The core must be enclosed in the image, including between the rays.
  const cx=Math.round(x),cy=Math.round(y),first=at(cx,cy);
  const pending=[first], seen=new Set(pending);
  for(let i=0;i<pending.length;i++){
    const pos=pending[i], xx=pos%width, yy=Math.floor(pos/width);
    if(Math.abs(xx-cx)>16||Math.abs(yy-cy)>16)return;
    for(const step of [-1,1,-width,width]){
      const next=pos+step;
      if(image.dark[next]||seen.has(next))continue;
      seen.add(next);
      pending.push(next);
    }
  }
  const asymmetry=radii.slice(0,12).map((r,i)=>[r,radii[i+12]]).filter(pair=>pair.every(Number.isFinite))
    .reduce((sum,[a,b])=>sum+Math.abs(a-b),0)/12;
  if(asymmetry>2.5)return;
  return {chromatic,asymmetry,gaps:24-present.length};
}

function darkShapes(image, p, entry, boxes, bounds) {
  const result=[];
  const [xmin,ymin,xmax,ymax]=bounds;
  const visited=new Set();
  const palettes=entry.ids.map(l=>palette[l]);
  for(let y=ymin;y<ymax;y++) for(let x=xmin;x<xmax;x++) {
    const start=at(x,y);
    if(!image.dark[start] || visited.has(start)) continue;
    const stack=[start];
    const points=[];
    visited.add(start);
    for(let i=0;i<stack.length;i++) {
      const k=stack[i], nx=k%width, ny=Math.floor(k/width);
      points.push([nx,ny]);
      for(const delta of [1,-1,width,-width,width+1,width-1,-width+1,-width-1]) {
        const next=k+delta;
        if(next<xmin+ymin*width || next>=ymax*width || next%width<xmin || next%width>=xmax
           || !image.dark[next] || visited.has(next)) continue;
        visited.add(next);stack.push(next);
      }
    }
    if(points.length<13 || points.length>240) continue;
    const part=shapeOf(points);
    if(part.width<7.4 || part.width>32 || part.height<6.6 || part.height>25 || part.height>part.width+1) continue;
    const cx=Math.round(part.x),cy=Math.round(part.y);
    const topology=blackRimAt(image,part.x,part.y,entry.ids);
    if(!topology)continue;
    const supports=palettes.map(c=>{
      let count=0;
      for(let yy=cy-16;yy<=cy+16;yy+=2)for(let xx=cx-16;xx<=cx+16;xx+=2){
        if(deltaAt(image.rgb,at(xx,yy),c)<49**2)count++;
      }
      return count;
    });
    const supported=supports.filter(n=>n>=3).length;
    if (supported!==palettes.length || (topology.chromatic<2&&entry.ids.length===1)) continue;
    const label=Math.min(42,...boxes.map(box=>boxDistance([part.x,part.y],box)));
    const perimeter=2*(part.width-part.height)+Math.PI*part.height;
    const density=points.length/(part.width*part.height);
    const score=distance([part.x,part.y],p)*.54 + label*.83
      + (palettes.length-supported)*17 + Math.abs(density-.37)*37
      + Math.max(0,perimeter*.57-points.length)*2.8
      + topology.asymmetry*3+topology.gaps*2+(topology.chromatic?0:9)
      + (entry.ids.length===1&&!entry.ids.includes('capital-airport')?11:0);
    result.push({...part,type:'black-rim',score,supports,label});
  }
  return result;
}

export async function findAnchors() {
  const image=await raster();
  const overrides=await read(script('anchor-overrides.json'));
  const snapshot = await read(script('amap-beijing-source.json'));
  const ocr = await read(review('ocr-full.json'));
  const aliases = {
    '木樨地': ['木地'], 花庄: ['张家湾车硝股L花庄'], 东直门: ['Q东直门','2东直'],
    东坝北: ['0东坝北'], 新宫: ['O新宫'], 灵境胡同: ['C灵境胡同'], 潞阳: ['●潞阳'],
    潞城: ['路城'], 北运河东: ['北运河东郝家府'], 通州北关: ['C运河商务区','运河商务区'],
    褡裢坡: ['搭链坡','链坡'], 垡头: ['黛头'], 木樨园: ['木椰园'], 潘家园: ['C潘家园'],
    北工大西门: ['C北工大西门'], 红莲南路: ['C红莲南路'], 昌平东关: ['吕平东关'],
    篱笆房: ['离芭房'], 颐和园西门: ['旺和言门','旺和圆言门'],
  };
  const roster = new Map();
  for (const l of snapshot.l) for (const station of l.st) {
    const entry=roster.get(station.n) ?? {name:station.n, gcj:station.sl.split(',').map(Number), ids:[]};
    entry.ids.push(lineId(l.ln));
    roster.set(station.n,entry);
  }
  const initial = [];
  for (const entry of roster.values()) {
    entry.labels = ocr.filter(row => row[2]>660 && (row[0]===entry.name || aliases[entry.name]?.includes(row[0])));
    if (entry.labels.length && entry.labels[0][0]===entry.name) initial.push({
      source: project(entry.gcj), target: [(entry.labels[0][2]+entry.labels[0][4])/2,(entry.labels[0][3]+entry.labels[0][5])/2],
    });
  }
  let registration=fit(initial);
  for (let i=0;i<5;i++) registration=fit(initial.filter(c=>distance(locate(c.source,registration),c.target)<65));

  const result={};
  for(const entry of roster.values()) {
    if(entry.name==='大兴机场')continue;
    const p=locate(project(entry.gcj),registration);
    const boxes=entry.labels.filter(t=>boxDistance(p,t)<90);
    const radius=entry.name==='香山'?100:65;
    const bounds=[Math.max(660,Math.round(p[0]-radius)), Math.max(7,Math.round(p[1]-radius)),
      Math.min(width-24,Math.round(p[0]+radius)),Math.min(height-22,Math.round(p[1]+radius))];
    const candidates=[...findCircles(image,p,entry,boxes,bounds),...darkShapes(image,p,entry,boxes,bounds)];
    for(const c of candidates) if(entry.ids.length>1 && c.type==='white-ring') c.score+=31;
    candidates.sort((a,b)=>a.score-b.score);
    const keep=[];
    for(const c of candidates){
      if(keep.every(k=>distance([k.x,k.y],[c.x,c.y])>4)) keep.push(c);
      if(keep.length===5)break;
    }
    result[entry.name]={prediction:p, labels:boxes, candidates:keep,
      ...(overrides[entry.name]?{reviewedOverride:overrides[entry.name]}:{})};
  }
  await write(review('anchor-candidates.json'),{registration, stations:result});
  const gaps=Object.entries(result).filter(([,e])=>!e.candidates.length);
  console.log('Candidates',Object.keys(result).length,'unmatched',gaps.map(([k,e])=>[k,e.prediction]));
  return {result,gaps};
}

if(globalThis.process?.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)await findAnchors();
