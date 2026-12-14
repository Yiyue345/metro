import { insetTop } from './daxing-inset.mjs';
import { readPath, sampleCurve } from './curves.mjs';
import { bandWeight, crossSection, outlineDistance, regression } from './station-routes.mjs';
import { cropOrigin, distance, unlocate } from './reference.mjs';

const shifted = ([x,y]) => [x+cropOrigin[0],y+cropOrigin[1]];
const delta = ([x,y],[u,v]) => [x-u,y-v];
const along = ([x,y],[u,v]) => x*u+y*v;
const lateral = ([x,y],[u,v]) => u*y-v*x;
const absTurn = (u,v) => Math.abs(Math.atan2(lateral(u,v),along(u,v)))*180/Math.PI;
const round = x => +x.toFixed(3);
const straightDeviation = 1.4;
const stationDeviation = 2;
const jitterLimit = 1.8;

// Compare two adjacent 6 px chords every pixel of arc length. Keep
// only the strongest local peak within 12 px on the same path.
export function sharpTurns(routes) {
  const turns=[];
  for(const {id,paths} of routes)for(const [path,d] of paths.entries()){
    const curves=readPath(d);
    const points=curves.flatMap(c=>sampleCurve(c,.28).slice(0,-1));
    points.push(curves.at(-1)[3]);
    const samples=[points[0]], candidates=[];
    let length=0;
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],span=distance(a,b);
      while(samples.length<=length+span){
        const t=(samples.length-length)/span;
        samples.push(a.map((v,k)=>v+(b[k]-v)*t));
      }
      length+=span;
    }
    const peaks=[];
    const closed=distance(points[0],points.at(-1))<.002;
    const count=samples.length;
    for(let i=closed?0:6;i<(closed?count:count-6);i++){
      const p=samples[i];
      const angle=absTurn(delta(p,samples[(i+count-6)%count]),delta(samples[(i+6)%count],p));
      if(angle>28)candidates.push({id,path,arc:i,point:p.map(round),angle:round(angle)});
    }
    for(const candidate of candidates.sort((a,b)=>b.angle-a.angle)){
      if(peaks.every(p=>{
        const gap=Math.abs(p.arc-candidate.arc);
        return gap>12&&(!closed||count-gap>12);
      }))peaks.push(candidate);
    }
    turns.push(...peaks);
  }
  return turns.sort((a,b)=>b.angle-a.angle);
}

// Measure independent transverse cuts across the reference raster. A
// 60 px window must have a sustained straight colour band on both ends.
export function measureGeometry(routes, review, raw, inset, recordWindow) {
  const {clean}=bandWeight(raw);
  const stationWarnings=[], jitterWarnings=[];
  let stations=0, windows=0, maxStationDeviation=0, maxStraightJitter=0;
  for(const line of routes) {
    const records=review.filter(r=>r.line===line.id);
    for(const [pathIndex,path] of line.paths.entries()) {
      const record=records[pathIndex], curves=readPath(path), points=[], locations=[];
      const stationIndex=[];
      let offset=0;
      for(const count of record.segments) {
        stationIndex.push(points.length);
        for(let c=offset;c<offset+count;c++){
          const samples=sampleCurve(curves[c],1.4).slice(0,-1);
          points.push(...samples);
          locations.push(...samples.map((_,i)=>c+i/samples.length));
        }
        offset+=count;
      }
      stationIndex.push(points.length);
      points.push(curves.at(-1).at(-1));
      locations.push(curves.length);
      const length=[0];
      for(let i=1;i<points.length;i++)length.push(length.at(-1)+distance(points[i],points[i-1]));
      const witnesses=points.map((p,i)=>{
        const a=points[Math.max(0,i-6)],b=points[Math.min(points.length-1,i+6)];
        const [x,y]=delta(b,a), span=Math.hypot(x,y);
        if(!span)return undefined;
        const source=shifted(p);
        const isInset=line.id==='daxing-airport'&&source[1]>=4000;
        const reference=isInset?unlocate(source,inset):source;
        if(isInset&&reference[1]<insetTop)return undefined;
        const witness=crossSection(reference,[-y/span,x/span],clean,line.id);
        if(!witness)return undefined;
        return isInset?witness.map((v,k)=>v*inset.scale+inset.offset[k]-cropOrigin[k]):delta(witness,cropOrigin);
      });
      const band = (first,last) => witnesses.slice(first,last+1).filter(Boolean);
      const straight = (witnesses, min=5) => {
        if(witnesses.length<min||distance(witnesses[0],witnesses.at(-1))<7)return undefined;
        const fit=regression(witnesses,delta(witnesses.at(-1),witnesses[0]));
        if(witnesses.every(p=>Math.abs(lateral(delta(p,fit.p),fit.tangent))<=straightDeviation))return fit;
      };

      for(let s=1;s+1<stationIndex.length;s++) {
        const i=stationIndex[s];
        const left=[],right=[];
        for(let j=i-1;j>=stationIndex[s-1]&&length[i]-length[j]<=37;j--){
          if(length[i]-length[j]>=15&&witnesses[j])left.unshift(witnesses[j]);
        }
        for(let j=i+1;j<stationIndex[s+1]&&length[j]-length[i]<=37;j++){
          if(length[j]-length[i]>=15&&witnesses[j])right.push(witnesses[j]);
        }
        const a=straight(left),b=straight(right), both=straight([...left,...right]);
        if(!a||!b||!both||absTurn(a.tangent,b.tangent)>=10)continue;
        const approachA=lateral(delta(points[i],a.p),a.tangent);
        const approachB=lateral(delta(points[i],b.p),b.tangent);
        if(Math.abs(approachA-approachB)>2.4)continue;
        // A genuine turn through a symbol can appear straight in the far
        // field. Reject that classification when near-field colour proves it.
        const near=[];
        for(let j=i;j>=0&&length[i]-length[j]<=15;j--)if(witnesses[j])near.push(witnesses[j]);
        for(let j=i+1;j<points.length&&length[j]-length[i]<=15;j++)if(witnesses[j])near.push(witnesses[j]);
        if(near.some(p=>Math.abs(lateral(delta(p,both.p),both.tangent))>1.65))continue;
        stations++;
        let excursion=0;
        for(let j=i;j>=0&&length[i]-length[j]<=11;j--)excursion=Math.max(excursion,Math.abs(lateral(delta(points[j],both.p),both.tangent)));
        for(let j=i+1;j<points.length&&length[j]-length[i]<=11;j++)excursion=Math.max(excursion,Math.abs(lateral(delta(points[j],both.p),both.tangent)));
        maxStationDeviation=Math.max(maxStationDeviation,excursion);
        if(excursion>stationDeviation)stationWarnings.push({path:record.path,station:record.stops[s],deviation:round(excursion)});
      }

      for(let first=0,last=0,previous=-20;first<points.length;first++) {
        if(length[first]-previous<10)continue;
        while(last+1<points.length&&length[last]-length[first]<60)last++;
        if(length[last]-length[first]<59)break;
        previous=length[first];
        const w=band(first,last),fit=straight(w,15);
        if(!fit||distance(w[0],w.at(-1))<53)continue;
        if(w.some((p,i)=>i&&distance(p,w[i-1])>20))continue;
        if(Math.abs(along(delta(w[0],points[first]),fit.tangent))>3||Math.abs(along(delta(w.at(-1),points[last]),fit.tangent))>3)continue;
        const sourceOffsets=w.map(p=>lateral(delta(p,fit.p),fit.tangent));
        if(Math.max(...sourceOffsets)-Math.min(...sourceOffsets)>1.5)continue;
        windows++;
        const deviations=points.slice(first,last+1).map(p=>lateral(delta(p,fit.p),fit.tangent));
        const jitter=Math.max(...deviations)-Math.min(...deviations);
        maxStraightJitter=Math.max(maxStraightJitter,jitter);
        recordWindow?.(record.path,{first:locations[first],last:locations[last],fit,jitter,ends:[w[0],w.at(-1)]});
        if(jitter>jitterLimit){
          jitterWarnings.push({path:record.path,point:points[first].map(round),jitter:round(jitter)});
        }
      }
    }
  }
  return {stations,windows,maxStationDeviation:round(maxStationDeviation),maxStraightJitter:round(maxStraightJitter),stationWarnings,jitterWarnings};
}

function project(point,{p,tangent}) {
  const s=along(delta(point,p),tangent);
  return p.map((v,i)=>v+s*tangent[i]);
}

function alignWindows(curves,record,windows,symbols) {
  const stationAt=new Map([[0,0]]);
  record.segments.reduce((offset,n,i)=>{
    stationAt.set(offset+n,i+1);
    return offset+n;
  },0);
  const chosen=[];
  for(const span of windows.filter(w=>w.jitter>jitterLimit).sort((a,b)=>b.jitter-a.jitter)){
    const window={...span};
    const sameBand=windows.filter(w=>w.last>span.first&&w.first<span.last
      &&w.ends.every(p=>Math.abs(lateral(delta(p,span.fit.p),span.fit.tangent))<.55));
    window.first=Math.min(window.first,...sameBand.map(w=>w.first));
    window.last=Math.max(window.last,...sameBand.map(w=>w.last));
    if(chosen.some(w=>window.first<w.last+.01&&window.last>w.first-.01))continue;
    const covered=[...stationAt].filter(([index])=>index>=window.first&&index<=window.last);
    if(covered.some(([,i])=>{
      const part=symbols[record.stops[i]].parts.find(p=>p.lines.includes(record.line));
      return outlineDistance(project(record.contacts[i],window.fit),part)>-.4;
    }))continue;
    // Closed paths share a single endpoint. Defer seam corrections to the
    // fit of the two adjacent station intervals.
    if(record.stops[0]===record.stops.at(-1)&&(window.first===0||window.last===curves.length))continue;
    chosen.push(window);
  }
  if(!chosen.length)return;
  // Shift knots and their two handles together. Cutting at the window
  // boundary can leave a subpixel stub with the entire turn on it.
  const knots=[...curves.map(c=>c[0]),curves.at(-1)[3]];
  const lengths=[0];
  for(const c of curves)lengths.push(lengths.at(-1)+distance(c[0],c[3]));
  const arc=t=>lengths[Math.floor(t)]+(t%1)*(lengths[Math.ceil(t)]-lengths[Math.floor(t)]);
  const loop=record.stops[0]===record.stops.at(-1);
  const shifts=knots.map((p,i)=>{
    if(loop&&(i===0||i===curves.length))return [0,0];
    let best=0,shift=[0,0];
    for(const window of chosen){
      const gap=Math.max(arc(window.first)-lengths[i],lengths[i]-arc(window.last),0);
      const t=Math.max(0,1-gap/19);
      const weight=t*t*(3-2*t);
      if(weight<=best)continue;
      const tEdge=Math.max(window.first,Math.min(i,window.last));
      const edge=knots[Math.floor(tEdge)].map((v,k)=>v+(tEdge%1)*(knots[Math.ceil(tEdge)][k]-v));
      const offset=delta(project(edge,window.fit),edge);
      const scale=weight*Math.min(.8*(window.jitter-1.45)/window.jitter,2.2/(Math.hypot(...offset)||1));
      const target=p.map((v,k)=>v+offset[k]*scale);
      if(stationAt.has(i)){
        const part=symbols[record.stops[stationAt.get(i)]].parts.find(p=>p.lines.includes(record.line));
        if(outlineDistance(target,part)>-.4)continue;
      }
      shift=delta(target,p);
      best=weight;
    }
    return shift;
  });
  const move=(p,i)=>p.map((v,k)=>round(v+shifts[i][k]));
  const handle=(p,i,side)=>{
    if(i===0||i===curves.length)return move(p,i);
    const slope=delta(shifts[i+1],shifts[i-1]);
    const scale=side*distance(p,knots[i])/(lengths[i+1]-lengths[i-1]);
    return move(p.map((v,k)=>v+slope[k]*scale),i);
  };
  for(const [i,s] of stationAt)record.contacts[s]=move(knots[i],i);
  const pair=p=>p.join(',');
  return 'M '+pair(record.contacts[0])+' '+curves.map(([,b,c,d],i)=>
    'C '+[handle(b,i,1),handle(c,i+1,-1),move(d,i+1)].map(pair).join(' ')).join(' ');
}

// A fitted path can still cross a symbol or a watermark where individual
// interval samples are sparse. Straighten only independently supported
// windows and keep the adjacent cubic tangents joined to the new axis.
export function alignStraightTracks(routes,review,raw,inset,symbols) {
  for(let pass=0;pass<9;pass++){
    const byPath=new Map();
    const quality=measureGeometry(routes,review,raw,inset,(path,span)=>{
      if(!byPath.has(path))byPath.set(path,[]);
      byPath.get(path).push(span);
    });
    if(!quality.jitterWarnings.length)break;
    for(const route of routes){
      const records=review.filter(r=>r.line===route.id);
      route.paths=route.paths.map((d,i)=>{
        const record=records[i],windows=byPath.get(record.path);
        return windows?alignWindows(readPath(d),record,windows,symbols)??d:d;
      });
    }
  }
}
