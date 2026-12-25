import { width as sourceWidth, height as sourceHeight, palette, cropOrigin, mapWidth } from './reference.mjs';

const crop=[cropOrigin[0],cropOrigin[1],cropOrigin[0]+mapWidth,sourceHeight];
const outlined = new Set(['t1','xijiao']);

const add = ([x, y], [u, v], k = 1) => [x + u * k, y + v * k];
const subtract = ([x, y], [u, v]) => [x - u, y - v];
const dot = ([x, y], [u, v]) => x * u + y * v;
export const distance = (a, b) => Math.hypot(...subtract(a, b));
const unit = ([x, y]) => { const scale = Math.hypot(x, y) || 1; return [x / scale, y / scale]; };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const negate = p => add([0,0],p,-1);
const center = ({ x, y }) => [x, y];
const vector = ({ angle }) => [Math.cos(angle*Math.PI/180), Math.sin(angle*Math.PI/180)];

export function outlineDistance(p, shape) {
  const axis = vector(shape), shift = subtract(p, center(shape));
  const half = (shape.width - shape.height) / 2;
  const cap = add([0,0], axis, clamp(dot(shift, axis), -half, half));
  return distance(shift, cap) - shape.height / 2;
}

class MinQueue {
  values = [];
  push(node, priority) {
    const v = this.values, item = { node, priority };
    let i = v.length;
    v.push(item);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (v[p].priority <= priority) break;
      v[i] = v[p];
      i = p;
    }
    v[i] = item;
  }
  pop() {
    const v = this.values, first = v[0], last = v.pop();
    if (v.length) {
      let i = 0;
      while (2*i+1 < v.length) {
        let child = 2*i+1;
        if (v[child+1]?.priority < v[child].priority) child++;
        if (v[child].priority >= last.priority) break;
        v[i] = v[child];
        i = child;
      }
      v[i] = last;
    }
    return first.node;
  }
}

const steps = [[0,1],[1,0],[0,-1],[-1,0],[1,1],[1,-1],[-1,1],[-1,-1]];

function trace(weight, from, to, id, bounds=crop) {
  const pad = Math.max(66, Math.min(195, distance(from, to) * .32));
  const x0 = Math.max(bounds[0], Math.floor(Math.min(from[0], to[0]) - pad));
  const y0 = Math.max(bounds[1], Math.floor(Math.min(from[1], to[1]) - pad));
  const stride = 2;
  const width = Math.ceil((Math.min(bounds[2], Math.max(from[0], to[0]) + pad) - x0) / stride);
  const height = Math.ceil((Math.min(bounds[3]-1, Math.max(from[1], to[1]) + pad)+2 - y0) / stride);
  const size = width * height;
  const nodeOf = ([x,y]) => Math.round((y-y0)/stride)*width+Math.round((x-x0)/stride);
  const pointOf = i => [x0+(i%width)*stride, y0+Math.floor(i/width)*stride];
  const start = nodeOf(from), end = nodeOf(to), goal = pointOf(end);
  const costs = new Float64Array(size).fill(Infinity), parent = new Int32Array(size).fill(-1);
  const closed = new Uint8Array(size), prices = new Float32Array(size);
  const queue = new MinQueue();
  const doubled = outlined.has(id);
  function price(node, x, y) {
    if (prices[node]) return prices[node];
    const X = x0+x*stride, Y = y0+y*stride;
    const c = weight(X,Y,id), sides = weight(X-2,Y,id)+weight(X+2,Y,id)+weight(X,Y-2,id)+weight(X,Y+2,id);
    const support = doubled ? (5*c + sides)/9 : (4*c + sides)/8;
    return prices[node] = 1 + 23 * Math.pow(1-support, 2.6);
  }
  costs[start] = 0;
  queue.push(start, 0);
  while (queue.values.length) {
    const current = queue.pop();
    if (current === end) {
      const points = [];
      for (let i = end; i >= 0; i = parent[i]) points.push(pointOf(i));
      return points.reverse();
    }
    if (closed[current]) continue;
    closed[current] = 1;
    const x = current%width, y = Math.floor(current/width);
    for (const [dx,dy] of steps) {
      const xx=x+dx, yy=y+dy, i=yy*width+xx;
      if (xx<0 || yy<0 || xx>=width || yy>=height || closed[i]) continue;
      const next = costs[current] + (dx&&dy ? Math.SQRT2 : 1)*price(i,xx,yy);
      if (next >= costs[i]) continue;
      costs[i]=next;
      parent[i]=current;
      queue.push(i, next + distance(pointOf(i),goal)/stride);
    }
  }
  throw new Error('Cannot trace ' + id + ' from ' + from + ' to ' + to);
}

// Measure a connected, full-width cross-section. Partial bands next to
// text, watermarks or crossings are gaps in the evidence.
export function crossSection(p, normal, clean, id) {
  const runs=[];
  let run;
  for(let offset=-8;offset<=8;offset+=.5){
    if(clean(...add(p,normal,offset),id)){
      if(!run) runs.push(run=[offset,offset]);
      else run[1]=offset;
    } else run=undefined;
  }
  const candidates=outlined.has(id)
    ? runs.slice(1).flatMap((right,i)=>{
        const left=runs[i], span=right[1]-left[0];
        return span>=4&&span<=11&&right[0]-left[1]>=1
          ? [(right[1]+left[0])/2] : [];
      })
    : runs.filter(([a,b])=>b-a>=4.5&&b-a<=10&&a>-8&&b<8).map(([a,b])=>(a+b)/2);
  if(!candidates.length)return undefined;
  const offset=candidates.sort((a,b)=>Math.abs(a)-Math.abs(b))[0];
  return Math.abs(offset)<=4.5?add(p,normal,offset):undefined;
}

function recenter(points, clean, id, first, last) {
  return points.flatMap((p,i)=>{
    if(Math.min(outlineDistance(p,first),outlineDistance(p,last))<3)return [];
    const a=points[Math.max(0,i-5)],b=points[Math.min(points.length-1,i+5)];
    const [dx,dy]=unit(subtract(b,a));
    const middle=crossSection(p,[-dy,dx],clean,id);
    return middle?[middle]:[];
  });
}

// This is the centre of the pair of outlines, including the white channel.
export function bandWeight(raw) {
  // Only the opening section uses the registered planning sheet.
  const plan=raw.plan && bandWeight(raw.plan);
  const stride=raw.width??sourceWidth;
  const {rgb}=raw;
  const samples=[[2,0],[0,2],[2,2],[2,-2],[3,0],[0,3],[3,2],[2,3],[3,-2],[2,-3]];
  function color(x,y,id) {
    if(plan && id==='22')return plan.color(x,y,id);
    x=Math.round(x); y=Math.round(y);
    if(x<0||x>=stride||y<0||y>=sourceHeight)return 0;
    const i=(y*stride+x)*3;
    const [r,g,b]=palette[id];
    const pixel=[rgb[i],rgb[i+1],rgb[i+2]];
    const distance=Math.hypot(pixel[0]-r,pixel[1]-g,pixel[2]-b);
    if (outlined.has(id) && pixel[0]>140 && pixel[1]<160 && pixel[0]-pixel[1]>70 && pixel[0]-pixel[2]>70) {
      return Math.max(.6, 1-distance/129);
    }
    return Math.max(0,1-distance/(id==='capital-airport'?64:71));
  }
  function weight(x,y,id) {
    const central=color(x,y,id);
    if (!outlined.has(id)) return central;
    let pair=0;
    for (const [dx,dy] of samples) pair=Math.max(pair,Math.min(color(x-dx,y-dy,id),color(x+dx,y+dy,id)));
    return Math.max(central*.32,pair);
  }
  // A soft palette score guides A* across obstructions. Only this strict
  // pixel classification can influence a fitted centreline.
  const keys=Object.keys(palette);
  const rivals=Object.fromEntries(keys.map(id=>[id,keys.filter(key=>key!=='22'&&key!==id&&
    Math.hypot(...palette[id].map((v,i)=>v-palette[key][i]))>27)]));
  function clean(x,y,id) {
    if(plan && id==='22')return plan.clean(x,y,id);
    x=Math.round(x);y=Math.round(y);
    if(x<0||x>=stride||y<0||y>=sourceHeight)return false;
    const at=(y*stride+x)*3, r=rgb[at], g=rgb[at+1], b=rgb[at+2];
    const chroma=Math.max(r,g,b)-Math.min(r,g,b);
    if(chroma<(id==='capital-airport'?18:29)||Math.max(r,g,b)<76)return false;
    const error=([R,G,B])=>(r-R)**2+(g-G)**2+(b-B)**2;
    const own=error(palette[id]);
    return own<35**2&&rivals[id].every(other=>own<error(palette[other]));
  }
  return { color, weight, clean };
}

export function regression(points, direction) {
  const mean=points.reduce((p,next)=>add(p,next,1/points.length),[0,0]);
  let xx=0,xy=0,yy=0;
  for(const p of points){
    const [x,y]=subtract(p,mean);
    xx+=x*x;xy+=x*y;yy+=y*y;
  }
  const angle=.5*Math.atan2(2*xy,xx-yy);
  const axis=[Math.cos(angle),Math.sin(angle)];
  return {p:mean,tangent:dot(axis,direction)>=0?axis:negate(axis)};
}

function visibleSide(points, shape, other) {
  const origin=center(shape);
  const limit=Math.min(42,distance(origin,center(other))*.52);
  const far=points.filter(p=>outlineDistance(p,shape)>=7&&distance(p,origin)<=Math.min(limit,32));
  const near=points.filter(p=>distance(p,origin)<=limit);
  const sample=far.length>=4?far:near;
  const sign=subtract(sample.at(-1)??center(other),origin);
  if(sample.length<3)return {p:sample[0]??origin,tangent:unit(sign),measured:false};
  const straight=regression(sample,sign);
  const normal=[-straight.tangent[1],straight.tangent[0]];
  const offsets=sample.map(p=>dot(subtract(p,straight.p),normal)).sort((a,b)=>a-b);
  const median=offsets[Math.floor(offsets.length/2)];
  const robust=sample.filter(p=>Math.abs(dot(subtract(p,straight.p),normal)-median)<2.2);
  return {...regression(robust.length>=3?robust:sample,sign),measured:far.length>=4};
}

function contact(shape, sides) {
  const p=center(shape), axis=vector(shape), half=(shape.width-shape.height)/2;
  const constraints=sides.filter(side=>side.measured);
  if(!constraints.length)return p;
  const normals=constraints.map(({tangent:[x,y]})=>[-y,x]);
  const offsets=constraints.map((side,i)=>dot(subtract(side.p,p),normals[i]));
  const agreement=constraints.length===2?-dot(constraints[0].tangent,constraints[1].tangent):0;
  let shift;
  if(constraints.length===2&&agreement<Math.cos(10*Math.PI/180)){
    const [[a,b],[c,d]]=normals, [m,n]=offsets, det=a*d-b*c;
    if(Math.abs(det)>.16)shift=[(m*d-b*n)/det,(a*n-m*c)/det];
  }
  if(!shift){
    const n=normals[0];
    const offset=offsets.reduce((sum,d,i)=>sum+d*Math.sign(dot(n,normals[i])),0)/offsets.length;
    shift=add([0,0],n,offset);
  }
  // Estimate the crossing inside the measured station outline.
  return inSymbol(p,axis,half,shape.height,shift);
}

function inSymbol(p,axis,half,height,shift) {
  const base=add(p,axis,clamp(dot(shift,axis),-half,half));
  const radial=subtract(add(p,shift),base);
  return add(base,unit(radial),Math.min(height/2-.7,Math.hypot(...radial)));
}

function stationStem(shape,left,right,contact) {
  if(!left||!right)return;
  const limit=shape.height/2+(shape.width-shape.height)/2+30;
  const origin=center(shape);
  const near=points=>points.filter(p=>distance(p,origin)<=limit&&outlineDistance(p,shape)>=6);
  const a=near(left),b=near(right);
  if(a.length<4||b.length<4)return;
  const dir=unit(subtract(b.at(-1),a[0]));
  const fitted=regression([...a,...b],dir);
  const deviation=p=>Math.abs(cross(subtract(p,fitted.p),fitted.tangent));
  if(![...left,...right].filter(p=>distance(p,origin)<=limit).every(p=>deviation(p)<=1.4))return;
  const before=regression(a,dir),after=regression(b,dir);
  if(dot(before.tangent,after.tangent)<straightAngle)return;
  const projected=add(fitted.p,fitted.tangent,dot(subtract(contact,fitted.p),fitted.tangent));
  if(outlineDistance(projected,shape)>-.55)return;
  return {axis:fitted.tangent,point:projected};
}

const cross=([x,y],[u,v])=>x*v-y*u;
const straightAngle=Math.cos(10*Math.PI/180);
const collinear=(a,b)=>dot(a,b)>1-1e-12;
const midAt=(a,b,t)=>add(a,subtract(b,a),t);
const straightCurve=(a,b)=>[midAt(a,b,1/3),midAt(a,b,2/3),b];

function smoothSamples(points) {
  return points.map((point,i)=>{
    const window=points.slice(Math.max(0,i-5),i+6).filter(p=>distance(p,point)<13);
    if(window.length<4)return point;
    const {p,tangent}=regression(window,subtract(window.at(-1),window[0]));
    const normal=[-tangent[1],tangent[0]];
    const deviations=window.map(q=>dot(subtract(q,p),normal)).sort((a,b)=>a-b);
    const median=deviations[Math.floor(deviations.length/2)];
    return add(point,normal,median-dot(subtract(point,p),normal));
  });
}

// Trim both ends of a supported corridor. A shallow arc can pass a
// residual test over a short chord, so also compare the two local slopes.
function fitInterval(points, a, b, startTangent, endTangent) {
  const samples=[a,...smoothSamples(points).filter(p=>distance(p,a)>5&&distance(p,b)>5),b];
  const result=[];
  let cursor=0,tangent=startTangent;
  for(let first=1;first<samples.length-7;first++){
    let accepted;
    for(let last=first+7;last<samples.length-1;last++){
      const chord=subtract(samples[last],samples[first]);
      const run=samples.slice(first,last+1);
      const fit=regression(run,chord);
      if(run.some(p=>Math.abs(cross(subtract(p,fit.p),fit.tangent))>.62))break;
      if(Math.hypot(...chord)<38)continue;
      if([run.slice(0,7),run.slice(-7)].every(side=>
        dot(regression(side,chord).tangent,fit.tangent)>Math.cos(3*Math.PI/180))){
        accepted={last,...fit};
      }
    }
    if(!accepted)continue;
    const {last,p,tangent:axis}=accepted;
    let lo=first,hi=last;
    while(lo<hi&&distance(samples[lo],samples[first])<9)lo++;
    while(hi>lo&&distance(samples[hi],samples[last])<9)hi--;
    if(distance(samples[lo],samples[hi])<15||distance(samples[cursor],samples[lo])<16||
      distance(samples[hi],b)<16)continue;
    const project=q=>add(p,axis,dot(subtract(q,p),axis));
    samples[lo]=project(samples[lo]);
    samples[hi]=project(samples[hi]);
    result.push(...fitCurves(samples.slice(cursor,lo+1),tangent,axis),straightCurve(samples[lo],samples[hi]));
    cursor=hi;tangent=axis;
    first=last;
  }
  result.push(...fitCurves(samples.slice(cursor),tangent,endTangent));
  return result;
}

// Resample by distance so gaps in the colour evidence do not bias the
// filter. Smooth with the uniform cubic B-spline kernel, keeping
// both anchors fixed.
function fitCurves(points, u, v) {
  const lengths=[0];
  for(let i=1;i<points.length;i++)lengths.push(lengths.at(-1)+distance(points[i-1],points[i]));
  const span=lengths.at(-1), a=points[0],b=points.at(-1);
  const count=Math.max(1,Math.round(span/16)), step=span/count;
  if(count===1)return [[add(a,u,step/3),add(b,v,-step/3),b]];
  const controls=[a];
  for(let i=1,j=1;i<count;i++){
    const s=i*step;
    while(lengths[j]<s)j++;
    const q=midAt(points[j-1],points[j],(s-lengths[j-1])/(lengths[j]-lengths[j-1]));
    controls.push(q);
  }
  controls.push(b);
  const knots=controls.map((p,i)=>i===0||i===count?p:
    midAt(p,midAt(controls[i-1],controls[i+1],.5),1/3));
  // Solve the clamped cubic spline system for continuous second
  // derivatives even next to the two prescribed end tangents.
  const slopes=[add([0,0],u,step/3)], upper=[0];
  for(let i=1;i<count;i++){
    const factor=1/(4-upper[i-1]);
    const rhs=subtract(subtract(knots[i+1],knots[i-1]),slopes[i-1]);
    slopes.push(add([0,0],rhs,factor));
    upper.push(factor);
  }
  slopes.push(add([0,0],v,step/3));
  for(let i=count-1;i>0;i--)slopes[i]=add(slopes[i],slopes[i+1],-upper[i]);
  return knots.slice(1).map((p,i)=>[add(knots[i],slopes[i]),subtract(p,slopes[i+1]),p]);
}

const round = x => Math.round(x*1000)/1000;
const pair = ([x,y]) => [round(x-crop[0]),round(y-crop[1])].join(',');
export const routeWidth = id => outlined.has(id) ? 3.8 : 7.4;

export function traceNetwork(raw, paths, anchors, waypoints = {}, inset) {
  const { weight, clean } = bandWeight(raw);
  const routes = new Map(), review = [];
  for (const path of paths) {
    const stops = path.stops.map(stop=>stop.n);
    const shapes = stops.map(name=>anchors[name].parts.find(part=>part.lines.includes(path.id)));
    const traces = stops.slice(1).map((name,i)=>{
      const first=shapes[i], last=shapes[i+1];
      if(path.id==='daxing-airport' && name==='大兴机场') {
        const main=trace(weight,center(first),inset.mainEdge,path.id);
        const south=trace(weight,inset.insetEdge,inset.terminal,path.id,[310,1648,420,1805]);
        const northTail=recenter(main,clean,path.id,first,last);
        const southTail=recenter(south,clean,path.id,{...first,x:inset.insetEdge[0],y:inset.insetEdge[1]},
          {...last,x:inset.terminal[0],y:inset.terminal[1]}).map(inset.transform);
        return [...northTail.filter(p=>p[1]<inset.mainEdge[1]),inset.mainEdge,
          ...inset.bridge,inset.transform(inset.insetEdge),...southTail];
      }
      const guides = [center(first), ...(waypoints[path.key]?.[stops[i]+' → '+name] ?? []), center(last)];
      return guides.slice(1).flatMap((p,j)=>{
        const points=trace(weight,guides[j],p,path.id);
        const visible=recenter(points,clean,path.id,first,last);
        if(j===guides.length-2)return visible;
        // Reviewed guides identify the intended track where same-colour
        // strokes merge. Keep one measured point at each such junction.
        return [...visible.filter(sample=>distance(sample,p)>3),p];
      });
    });
    const sides=traces.map((points,i)=>[
      visibleSide(points,shapes[i],shapes[i+1]),
      visibleSide(points.slice().reverse(),shapes[i+1],shapes[i]),
    ]);
    const loop=stops[0]===stops.at(-1);
    const incoming=i=>sides[i-1]?.[1]??(loop?sides.at(-1)[1]:undefined);
    const outgoing=i=>sides[i]?.[0]??(loop?sides[0][0]:undefined);
    const contacts = shapes.map((shape,i)=>{
      const measured=anchors[stops[i]].contacts?.[path.id];
      if (!measured) return contact(shape,[incoming(i),outgoing(i)].filter(Boolean));
      if (!measured.every(Number.isFinite) || outlineDistance(measured,shape)>0) {
        throw new Error('Invalid measured contact: '+path.id+' / '+stops[i]);
      }
      return measured;
    });
    const tangents=contacts.map((_,i)=>{
      const into=incoming(i), out=outgoing(i);
      if(!into)return out.tangent;
      if(!out)return negate(into.tangent);
      return unit(add(out.tangent,into.tangent,-1));
    });
    const stems=contacts.map((p,i)=>{
      const left=traces[i-1]??(loop?traces.at(-1):undefined);
      const right=traces[i]??(loop?traces[0]:undefined);
      const stem=stationStem(shapes[i],left,right,p);
      if(stem)contacts[i]=stem.point;
      return stem;
    });
    for(const [i,stem] of stems.entries())if(stem)tangents[i]=stem.axis;
    // Tangents extrapolated from beyond a tight bend can intersect on
    // the wrong side of a symbol. Use the local chord across the blind area.
    for(let i=0;i<contacts.length;i++){
      if(stems[i])continue;
      const left=traces[i-1]??(loop?traces.at(-1):[]);
      const right=traces[i]??(loop?traces[0]:[]);
      const shape=shapes[i],origin=center(shape);
      const near=ps=>ps.find(p=>distance(p,origin)>=12);
      const l=near(left.slice().reverse()),r=near(right);
      // At a terminus only the near side is available. Use its first
      // visible chord when the far-field line misses the approach.
      if(!loop&&(i===0||i===contacts.length-1)&&!anchors[stops[i]].contacts?.[path.id]){
        const samples=i===0?right:left.slice().reverse();
        const a=samples[0],b=a&&samples.find(p=>distance(p,a)>=10);
        if(b&&distance(a,origin)<16&&distance(b,origin)<30){
          const axis=unit(subtract(b,a));
          if(Math.abs(cross(subtract(contacts[i],a),axis))>3){
            const projection=add(a,axis,dot(subtract(origin,a),axis));
            contacts[i]=shape.width===shape.height?origin:
              inSymbol(origin,vector(shape),(shape.width-shape.height)/2,shape.height,subtract(projection,origin));
            tangents[i]=i===0?axis:negate(axis);
          }
        }
      }
      if(!l||!r||Math.max(distance(l,origin),distance(r,origin))>33)continue;
      const axis=unit(subtract(r,l));
      if(!anchors[stops[i]].contacts?.[path.id]){
        const projection=add(l,axis,dot(subtract(origin,l),axis));
        contacts[i]=inSymbol(origin,vector(shape),(shape.width-shape.height)/2,shape.height,subtract(projection,origin));
      }
      tangents[i]=unit(add(unit(subtract(contacts[i],l)),unit(subtract(r,contacts[i]))));
    }
    const straight=traces.map((points,i)=>{
      const a=contacts[i], b=contacts[i+1], axis=unit(subtract(b,a));
      const [entry,exit]=sides[i];
      return points.length>=4 && dot(axis,entry.tangent)>straightAngle && dot(axis,negate(exit.tangent))>straightAngle
        && points.every(p=>Math.abs(cross(subtract(p,a),axis))<=1.4)?axis:undefined;
    });
    // A straight span owns its tangent at both ends. Competing slopes use
    // smooth cubics at the shared station.
    const directions=straight.map((axis,i)=>{
      const before=straight[i-1]??(loop&&i===0?straight.at(-1):undefined);
      const after=straight[i+1]??(loop&&i===straight.length-1?straight[0]:undefined);
      const entry=stems[i]?.axis,exit=stems[i+1]?.axis;
      return axis&&(!before||dot(before,axis)>straightAngle)&&(!after||dot(axis,after)>straightAngle)
        &&(!entry||dot(axis,entry)>.9998)&&(!exit||dot(axis,exit)>.9998)?axis:undefined;
    });
    for(const [i,axis] of directions.entries()){
      if(!axis)continue;
      const previous=directions[i-1]??(loop&&i===0?directions.at(-1):undefined);
      const next=directions[i+1]??(loop&&i===directions.length-1?directions[0]:undefined);
      if((previous&&!collinear(previous,axis))||(next&&!collinear(next,axis)))continue;
      tangents[i]=tangents[i+1]=axis;
    }
    if(loop)tangents[tangents.length-1]=tangents[0];
    const intervals=traces.map((points,i)=>{
      const a=contacts[i],b=contacts[i+1];
      const axis=directions[i];
      if(axis&&collinear(tangents[i],axis)&&collinear(tangents[i+1],axis))return [straightCurve(a,b)];
      return fitInterval(points,a,b,tangents[i],tangents[i+1]);
    });
    if (!routes.has(path.id)) routes.set(path.id,{ id:path.id,width:routeWidth(path.id),paths:[] });
    const route = routes.get(path.id);
    route.paths.push('M '+pair(contacts[0])+' '+intervals.flat().map(c=>'C '+c.map(pair).join(' ')).join(' '));
    review.push({ path:path.key,line:path.id,stops,contacts:contacts.map(p=>pair(p).split(',').map(Number)),
      segments:intervals.map(v=>v.length), measuredStems:sides.map(pair=>pair.map(s=>s.measured)) });
  }
  return { routes:[...routes.values()], review };
}
