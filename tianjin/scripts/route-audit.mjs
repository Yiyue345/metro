import { crop, excludedCorner, imageGeometry } from './reference-geometry.mjs';
import { crossSection, distance, outlineDistance, regression } from './station-routes.mjs';

const toSource = ([x,y]) => [x+crop[0],y+crop[1]];
const cubic = ([a,b,c,d],t) => [0,1].map(k=>a[k]*(1-t)**3+3*b[k]*t*(1-t)**2+3*c[k]*t*t*(1-t)+d[k]*t**3);

export function readPath(d) {
  const tokens=d.trim().split(/\s+/);
  const point=token=> {
    const coords = token?.split(',').map(Number);
    if (coords?.length!==2 || !coords.every(Number.isFinite)) throw new Error('Invalid SVG point: '+token);
    return coords;
  };
  if (tokens[0]!=='M' || (tokens.length-2)%4) throw new Error('Expected one M followed by cubic segments');
  let start=point(tokens[1]);
  const result=[];
  for (let i=2;i<tokens.length;i+=4) {
    if (tokens[i]!=='C') throw new Error('Expected C at token '+i);
    const end=point(tokens[i+3]);
    result.push([start,point(tokens[i+1]),point(tokens[i+2]),end]);
    start=end;
  }
  return result;
}

export function sampleCurve(segment, spacing=.8) {
  const length=segment.slice(1).reduce((sum,p,i)=>sum+distance(segment[i],p),0);
  const count=Math.max(2,Math.ceil(length/spacing));
  return Array.from({length:count+1},(_,i)=>cubic(segment,i/count));
}

export function auditCoverage(image, routes, review, anchors) {
  const {weight}=imageGeometry(image);
  const results=[];
  for (const line of routes) {
    const subpaths=review.filter(path=>path.line===line.id);
    for (const [pathIndex,d] of line.paths.entries()) {
      const record=subpaths[pathIndex], curves=readPath(d);
      let cursor=0;
      for (const [i,count] of record.segments.entries()) {
        const names=record.stops.slice(i,i+2);
        const points=curves.slice(cursor,cursor+count).flatMap(segment=>sampleCurve(segment,1.6)).map(toSource);
        cursor+=count;
        const shapes=names.flatMap(n=>anchors[n].parts);
        let supported=0, total=0, run=0, longest=0, trunk, misses=[];
        for (const [index,p] of points.entries()) {
          if (shapes.some(shape=>outlineDistance(p,shape)<6)) continue;
          const b=points[Math.max(0,index-1)], a=points[Math.min(points.length-1,index+1)];
          const length=distance(a,b)||1, u=-(a[1]-b[1])/length, v=(a[0]-b[0])/length;
          const local=[-4,-2,0,2,4].map(offset=>weight(p[0]+offset*u,p[1]+offset*v,line.id));
          total++;
          if (Math.max(...local)>.25) {
            supported++; run=0;
          } else {
            run++;
            if(run>longest){longest=run;trunk=p.map(Math.round);}
            if(misses.length<80 && run%4===1) misses.push(p.map(Math.round));
          }
        }
        results.push({ path:record.path, from:names[0], to:names[1], supported, total, longest, point:trunk, misses });
      }
    }
  }
  return results;
}

export const reviewAreas = {
  'overview':[50,135,4875,2955, .27],
  'central':[575,1360,1500,1978,1],
  'yudongcheng':[1236,1361,1494,1483,3],
  'tianjin-station':[866,1397,1103,1613,2],
  'west-station':[593,1210,860,1418,2],
  'line-4-north':[190,140,822,1372,.75],
  'line-4-south':[820,1410,2040,1878,.8],
  'line-6-8':[1230,2091,1515,2291,2],
  'jinjing':[150,2218,849,2950,1],
  'line-9':[1042,1610,4170,2484,.45],
  'z4':[3980,728,4867,1855,.8],
};

export function makeOverlay(raw, routes, anchors, box) {
  const [x0,y0,x1,y1,scale]=box, width=Math.ceil((x1-x0)*scale), height=Math.ceil((y1-y0)*scale);
  const data=Buffer.alloc(width*height*4);
  for(let y=0;y<height;y++) for(let x=0;x<width;x++) {
    const X=x0+Math.floor(x/scale), Y=y0+Math.floor(y/scale), p=(Y*raw.width+X)*4, i=(y*width+x)*4;
    const omitted=X>=excludedCorner[0]&&Y>=excludedCorner[1];
    data[i]=omitted?255:raw.data[p]; data[i+1]=omitted?255:raw.data[p+1]; data[i+2]=omitted?255:raw.data[p+2]; data[i+3]=255;
  }
  const put=([x,y],color)=>{
    const u=Math.round((x-x0)*scale),v=Math.round((y-y0)*scale);
    if(u>=0&&u<width&&v>=0&&v<height) data.set(color,(v*width+u)*4);
  };
  for(const line of routes)for(const d of line.paths)for(const curve of readPath(d))
    for(const point of sampleCurve(curve,.35))put(toSource(point),[255,35,160,255]);
  for(const {parts} of Object.values(anchors))for(const p of parts) {
    for(let k=6;k<=10;k++)for(const [x,y] of [[p.x-k,p.y],[p.x+k,p.y],[p.x,p.y-k],[p.x,p.y+k]])
      put([x,y],[5,50,245,255]);
  }
  return {width,height,data};
}

// Each cell is centered on the measured symbol and retains the surrounding
// source typography so adjacent same-color stations can be told apart.
export function makeAnchorSheet(raw, path, anchors) {
  const columns=5,cellWidth=144,cellHeight=96;
  const width=columns*cellWidth,height=Math.ceil(path.stops.length/columns)*cellHeight;
  const data=Buffer.alloc(width*height*4,255);
  for(const [i,{n}] of path.stops.entries()){
    const {parts}=anchors[n];
    const originX=Math.round(parts[0].x)-cellWidth/2,originY=Math.round(parts[0].y)-cellHeight/2;
    const left=(i%columns)*cellWidth,top=Math.floor(i/columns)*cellHeight;
    for(let y=1;y<cellHeight-1;y++)for(let x=1;x<cellWidth-1;x++){
      const X=originX+x,Y=originY+y,p=(Y*raw.width+X)*4,dst=((top+y)*width+left+x)*4;
      const tick=parts.some(part=>{
        const dx=Math.abs(X-Math.round(part.x)),dy=Math.abs(Y-Math.round(part.y));
        return (dx===0&&dy>=6&&dy<=10)||(dy===0&&dx>=6&&dx<=10);
      });
      data.set(tick?[228,22,147]:raw.data.subarray(p,p+3),dst);
    }
  }
  return {data,width,height};
}

const difference=([x,y],[u,v])=>[x-u,y-v];
const normal=([x,y])=>[-y,x];
const dot=([x,y],[u,v])=>x*u+y*v;
const lateral=(p,{p:origin,tangent})=>dot(difference(p,origin),normal(tangent));
const range=values=>Math.max(...values)-Math.min(...values);
const degrees=(a,b)=>Math.abs(Math.atan2(dot(b,normal(a)),dot(a,b)))*180/Math.PI;
const round=n=>+n.toFixed(3);

function straightBand(points,minCount,minLength,tolerance=1.4) {
  if(points.length<minCount||distance(points[0],points.at(-1))<minLength)return undefined;
  const fit=regression(points,difference(points.at(-1),points[0]));
  if(points.every(p=>Math.abs(lateral(p,fit))<=tolerance))return fit;
}

// Measure the emitted SVG against independent transverse cuts of the source
// raster. A candidate straight window needs evidence at both ends and across
// its length. The station check uses only clear two-sided straight approaches.
export function auditGeometry(raw,routes,review,anchors,recordWindow) {
  const {clean}=imageGeometry(raw);
  const jitterWarnings=[],stationWarnings=[],stationChecks=[];
  let windows=0,straightStations=0,maxStraightJitter=0,maxStationDeviation=0,straightCubics=0,cubics=0;
  for(const line of routes)for(const [j,d] of line.paths.entries()){
    const record=review.filter(r=>r.line===line.id)[j], curves=readPath(d);
    const points=[], indices=[], parameters=[];
    let cursor=0;
    for(const count of record.segments){
      indices.push(points.length);
      for(let k=cursor;k<cursor+count;k++){
        const curve=curves[k];
        const axis=regression([curve[0],curve[3]],difference(curve[3],curve[0]));
        if(curve.every(p=>Math.abs(lateral(p,axis))<=.002))straightCubics++;
        const samples=sampleCurve(curve,1.3).slice(0,-1);
        points.push(...samples.map(toSource));
        parameters.push(...samples.map((_,i)=>k+i/samples.length));
      }
      cursor+=count;
    }
    cubics+=curves.length;
    indices.push(points.length);
    points.push(toSource(curves.at(-1)[3]));
    parameters.push(curves.length);
    const lengths=[0];
    for(let i=1;i<points.length;i++)lengths.push(lengths.at(-1)+distance(points[i],points[i-1]));
    const shapes=record.stops.map(name=>anchors[name].parts.find(p=>p.lines.includes(line.id)));
    const witnesses=points.map((p,i)=>{
      if(shapes.some(s=>Math.abs(p[0]-s.x)<22&&Math.abs(p[1]-s.y)<22&&outlineDistance(p,s)<2))return undefined;
      const a=points[Math.max(0,i-5)],b=points[Math.min(points.length-1,i+5)],v=difference(b,a);
      const n=Math.hypot(...v);
      return n>0?crossSection(p,normal(v.map(x=>x/n)),clean,line.id):undefined;
    });
    const span=(i,min,max)=>{
      const start=lengths[i]+min,end=lengths[i]+max;
      return points.filter((_,j)=>lengths[j]>=start&&lengths[j]<=end);
    };
    for(let s=1;s+1<indices.length;s++){
      const i=indices[s],shape=shapes[s],a=[],b=[],near=[];
      for(let k=indices[s-1];k<=indices[s+1];k++){
        if(!witnesses[k]||Math.abs(lengths[k]-lengths[i])>45)continue;
        const gap=outlineDistance(witnesses[k],shape);
        if(gap>=6&&gap<=28)(k<i?a:b).push(witnesses[k]);
        if(gap>=2&&gap<6)near.push(witnesses[k]);
      }
      const entry=straightBand(a,4,7),exit=straightBand(b,4,7);
      const both=straightBand([...a,...b],8,20);
      const left=span(i,-13,-2),right=span(i,2,13);
      const deflection=left.length>=2&&right.length>=2?degrees(difference(left.at(-1),left[0]),
        difference(right.at(-1),right[0])):0;
      const station={path:record.path,station:record.stops[s],turn:round(deflection)};
      stationChecks.push(station);
      if(!entry||!exit||!both||degrees(entry.tangent,exit.tangent)>=9||
         near.some(p=>Math.abs(lateral(p,both))>1.65))continue;
      straightStations++;
      const deviation=Math.max(...span(i,-11,11).map(p=>Math.abs(lateral(p,both))));
      maxStationDeviation=Math.max(maxStationDeviation,deviation);
      if(deviation>2||deflection>9){
        stationWarnings.push({...station,deviation:round(deviation)});
        let first=i,last=i;
        while(first>0&&lengths[i]-lengths[first]<13)first--;
        while(last+1<points.length&&lengths[last]-lengths[i]<13)last++;
        recordWindow?.(record.path,{first:parameters[first],last:parameters[last],jitter:0,station:true,
          fit:{...both,p:difference(both.p,crop)},ends:[points[first],points[last]].map(p=>difference(p,crop))});
      }
    }
    for(let first=0,last=0,previous=-20;first<points.length;first++){
      if(lengths[first]-previous<7)continue;
      while(last+1<points.length&&lengths[last]-lengths[first]<60)last++;
      if(lengths[last]-lengths[first]<59)break;
      previous=lengths[first];
      const cuts=witnesses.slice(first,last+1).filter(Boolean);
      const fit=straightBand(cuts,15,52);
      if(!fit||cuts.some((p,i)=>i&&distance(p,cuts[i-1])>22))continue;
      if(Math.abs(dot(difference(cuts[0],points[first]),fit.tangent))>4||
         Math.abs(dot(difference(cuts.at(-1),points[last]),fit.tangent))>4||
         range(cuts.map(p=>lateral(p,fit)))>1.5)continue;
      windows++;
      const jitter=range(points.slice(first,last+1).map(p=>lateral(p,fit)));
      maxStraightJitter=Math.max(maxStraightJitter,jitter);
      recordWindow?.(record.path,{first:parameters[first],last:parameters[last],jitter,
        fit:{...fit,p:difference(fit.p,crop)},ends:[cuts[0],cuts.at(-1)].map(p=>difference(p,crop))});
      if(jitter>1.8)jitterWarnings.push({path:record.path,point:points[first].map(round),jitter:round(jitter)});
    }
  }
  return {cubics,straightCubics,windows,straightStations,maxStraightJitter:round(maxStraightJitter),
    maxStationDeviation:round(maxStationDeviation),stationWarnings,jitterWarnings,stationChecks};
}

const interpolate=(a,b,t)=>a.map((n,i)=>n+(b[i]-n)*t);
function split([a,b,c,d],t) {
  const ab=interpolate(a,b,t),bc=interpolate(b,c,t),cd=interpolate(c,d,t);
  const abc=interpolate(ab,bc,t),bcd=interpolate(bc,cd,t),p=interpolate(abc,bcd,t);
  return [[a,ab,abc,p],[p,bcd,cd,d]];
}

function project(point,{p,tangent}) {
  const s=dot(difference(point,p),tangent);
  return p.map((v,i)=>v+s*tangent[i]);
}

function alignWindows(curves,record,windows,anchors) {
  const stationAt=new Map([[0,0]]);
  record.segments.reduce((offset,n,i)=>{
    stationAt.set(offset+n,i+1);
    return offset+n;
  },0);
  const chosen=[];
  for(const span of windows.filter(w=>w.station||w.jitter>1.8).sort((a,b)=>Number(Boolean(b.station))-Number(Boolean(a.station))||b.jitter-a.jitter)){
    const window={...span};
    const sameBand=windows.filter(w=>w.last>span.first&&w.first<span.last
      &&w.ends.every(p=>Math.abs(lateral(p,span.fit))<.55));
    window.first=Math.min(window.first,...sameBand.map(w=>w.first));
    window.last=Math.max(window.last,...sameBand.map(w=>w.last));
    // A window ending partway through a bend must leave enough of
    // that cubic for a smooth tangent change after projection.
    for(const key of ['first','last']){
      const t=window[key],i=Math.floor(t);
      if(t===i)continue;
      const curve=curves[i], [a,b]=split(curve,t-i);
      const outside=key==='first'?a:b;
      if(distance(outside[0],outside[3])<6&&distance(curve[0],curve[3])<16)
        window[key]=key==='first'?i+1:i;
    }
    if(chosen.some(w=>window.first<w.last+.01&&window.last>w.first-.01))continue;
    const covered=[...stationAt].filter(([index])=>index>=window.first&&index<=window.last);
    if(covered.some(([,i])=>{
      const part=anchors[record.stops[i]].parts.find(p=>p.lines.includes(record.line));
      return outlineDistance(toSource(project(record.contacts[i],window.fit)),part)>-.65||
        (part.centerContact&&Math.abs(lateral(record.contacts[i],window.fit))>.001);
    }))continue;
    chosen.push(window);
  }
  if(!chosen.length)return;
  const pieces=[], contacts=[], counts=[];
  let interval=0;
  for(const [i,curve] of curves.entries()){
    if(stationAt.has(i))interval=stationAt.get(i);
    const overlaps=chosen.filter(w=>w.first<i+1&&w.last>i);
    const cuts=overlaps.flatMap(w=>[w.first,w.last]).filter(t=>t>i+.0001&&t<i+1-.0001).sort((a,b)=>a-b);
    let remaining=curve,last=i;
    for(const cut of [...cuts,i+1]){
      const [part,right]=cut===i+1?[remaining,null]:split(remaining,(cut-last)/(i+1-last));
      const middle=(last+cut)/2, window=overlaps.find(w=>middle>=w.first&&middle<=w.last);
      const axis=window?.fit.tangent;
      let points=part;
      if(window){
        const start=project(part[0],window.fit),end=project(part[3],window.fit);
        points=[start,interpolate(start,end,1/3),interpolate(start,end,2/3),end];
      }
      pieces.push({points,axis,interval});
      remaining=right;last=cut;
    }
  }
  for(let i=1;i<pieces.length;i++){
    const left=pieces[i-1], right=pieces[i];
    if(Boolean(left.axis)===Boolean(right.axis))continue;
    const axis=left.axis??right.axis;
    if(left.axis){
      const p=left.points[3];
      const handle=Math.min(distance(right.points[0],right.points[1]),distance(p,right.points[3])*.4);
      right.points[0]=p;
      right.points[1]=p.map((v,k)=>v+axis[k]*handle);
    } else {
      const p=right.points[0];
      const handle=Math.min(distance(left.points[3],left.points[2]),distance(p,left.points[0])*.4);
      left.points[3]=p;
      left.points[2]=p.map((v,k)=>v-axis[k]*handle);
    }
  }
  for(const {points,interval} of pieces){
    contacts[interval]??=points[0].map(round);
    counts[interval]=(counts[interval]??0)+1;
  }
  contacts.push(pieces.at(-1).points[3].map(round));
  record.contacts=contacts;
  record.segments=counts;
  const pair=p=>p.map(round).join(',');
  return 'M '+pair(pieces[0].points[0])+' '+pieces.map(({points})=>'C '+points.slice(1).map(pair).join(' ')).join(' ');
}



export function softenTransitions(routes,review) {
  for(const line of routes){
    const records=review.filter(r=>r.line===line.id);
    line.paths=line.paths.map((d,j)=>{
      const record=records[j], curves=readPath(d);
      let start=0;
      for(const count of record.segments){
        for(let i=start+1;i<start+count-1;i++){
          const a=curves[i-1], b=curves[i], c=curves[i+1];
          const length=distance(b[0],b[3]), left=distance(a[0],a[3]), right=distance(c[0],c[3]);
          if(length>12||left<11||right<11)continue;
          const axis=(curve)=>regression([curve[0],curve[3]],difference(curve[3],curve[0]));
          const collinear=(curve,fit)=>curve.every(p=>Math.abs(lateral(p,fit))<.004);
          const u=axis(a),v=axis(c);
          if(!collinear(a,u)||!collinear(c,v)||collinear(b,axis(b)))continue;
          const reach=Math.max(3,8-length*.25);
          const [before,tail]=split(a,1-reach/left), [head,after]=split(c,reach/right);
          const first=tail[0], last=head[3], handle=distance(first,last)/3;
          const link=[first,first.map((x,k)=>x+u.tangent[k]*handle),
            last.map((x,k)=>x-v.tangent[k]*handle),last];
          const original=[...sampleCurve(tail,.45),...sampleCurve(b,.45),...sampleCurve(head,.45)];
          if(sampleCurve(link,.55).some(p=>original.every(q=>distance(p,q)>1.28)))continue;
          curves[i-1]=before; curves[i]=link; curves[i+1]=after;
        }
        start+=count;
      }
      const pair=p=>p.map(round).join(',');
      return 'M '+pair(curves[0][0])+' '+curves.map(c=>'C '+c.slice(1).map(pair).join(' ')).join(' ');
    });
  }
}

// The source scan can detect a longer invariant axis through an obstruction
// than the first fit could infer from its sparse trace witnesses.
export function alignStraightTracks(raw,routes,review,anchors) {
  for(let pass=0;pass<12;pass++){
    const byPath=new Map();
    const quality=auditGeometry(raw,routes,review,anchors,(path,span)=>{
      if(!byPath.has(path))byPath.set(path,[]);
      byPath.get(path).push(span);
    });
    if(!quality.jitterWarnings.length&&!quality.stationWarnings.length)break;
    let changed=false;
    for(const route of routes){
      const records=review.filter(r=>r.line===route.id);
      route.paths=route.paths.map((d,i)=>{
        const record=records[i],windows=byPath.get(record.path);
        const fitted=windows&&alignWindows(readPath(d),record,windows,anchors);
        if(fitted&&fitted!==d)changed=true;
        return fitted??d;
      });
    }
    if(!changed)break;
  }
}
