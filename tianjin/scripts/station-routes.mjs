import { imageGeometry, crop } from './reference-geometry.mjs';

const add = ([x, y], [u, v], k = 1) => [x + u * k, y + v * k];
const subtract = ([x, y], [u, v]) => [x - u, y - v];
const dot = ([x, y], [u, v]) => x * u + y * v;
export const distance = (a, b) => Math.hypot(...subtract(a, b));
const unit = ([x, y]) => { const scale = Math.hypot(x, y) || 1; return [x / scale, y / scale]; };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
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

function trace(weight, from, to, id) {
  const pad = Math.max(57, Math.min(180, distance(from, to) * .26));
  const x0 = Math.max(crop[0], Math.floor(Math.min(from[0], to[0]) - pad));
  const y0 = Math.max(crop[1], Math.floor(Math.min(from[1], to[1]) - pad));
  const stride = 2;
  const width = Math.ceil((Math.min(crop[2], Math.max(from[0], to[0]) + pad) - x0) / stride);
  const height = Math.ceil((Math.min(crop[3], Math.max(from[1], to[1]) + pad) - y0) / stride);
  const size = width * height;
  const nodeOf = ([x,y]) => Math.round((y-y0)/stride)*width+Math.round((x-x0)/stride);
  const pointOf = i => [x0+(i%width)*stride, y0+Math.floor(i/width)*stride];
  const start = nodeOf(from), end = nodeOf(to), goal = pointOf(end);
  const costs = new Float64Array(size).fill(Infinity), parent = new Int32Array(size).fill(-1);
  const closed = new Uint8Array(size), prices = new Float32Array(size);
  const queue = new MinQueue();
  const doubled = id === 'z4' || id === 'jinjing';
  function price(node, x, y) {
    if (prices[node]) return prices[node];
    const X = x0+x*stride, Y = y0+y*stride;
    const c = weight(X,Y,id), sides = weight(X-2,Y,id)+weight(X+2,Y,id)+weight(X,Y-2,id)+weight(X,Y+2,id);
    const support = doubled ? (2*c + sides)/6 : (4*c + sides)/8;
    return prices[node] = 1 + 15 * Math.pow(1-support, 3);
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


const normal = ([x,y]) => [-y,x];
const cross = (a,b) => dot(a,normal(b));
const negate = ([x,y]) => [-x,-y];
const midAt = (a,b,t) => add(a,subtract(b,a),t);
const straightCurve = (a,b) => [midAt(a,b,1/3),midAt(a,b,2/3),b];
const collinear = (a,b) => dot(a,b)>1-1e-12;
export const straightAngle = Math.cos(9*Math.PI/180);

export function regression(points, direction) {
  const p = points.reduce((mean,q)=>add(mean,q,1/points.length),[0,0]);
  let xx=0, xy=0, yy=0;
  for(const q of points){
    const [x,y]=subtract(q,p);
    xx+=x*x; xy+=x*y; yy+=y*y;
  }
  const angle=.5*Math.atan2(2*xy,xx-yy), axis=[Math.cos(angle),Math.sin(angle)];
  return {p,tangent:dot(axis,direction)>=0?axis:negate(axis)};
}

const offset = (p,axis) => cross(subtract(p,axis.p),axis.tangent);
const project = (p,axis) => add(p,normal(axis.tangent),-offset(p,axis));

export function crossSection(p, across, clean, id) {
  const runs=[];
  let start;
  for(let d=-11;d<=11.5;d+=.5){
    const [x,y]=add(p,across,d);
    if(d<=11 && clean(x,y,id)){
      start??=d;
    } else if(start!==undefined){
      runs.push({start,end:d-.5,width:d-start,center:(start+d-.5)/2});
      start=undefined;
    }
  }
  // Ground sections can use a pair of narrow outlines instead of a fill.
  // Require both rims wherever the reference uses an outlined stroke.
  for(const [i,a] of runs.entries()){
    const b=runs[i+1];
    if(!b)break;
    const span=b.end-a.start+.5, gap=b.start-a.end-.5, center=(a.start+b.end)/2;
    if(a.width>=.5&&b.width>=.5&&a.width<=3.5&&b.width<=3.5&&
       Math.abs(a.width-b.width)<=1.5&&gap>=2&&gap<=7&&span>=5.5&&span<=11&&Math.abs(center)<=5.5)
      return add(p,across,center);
  }
  if(id==='z4'||id==='jinjing')return undefined;
  const fills=runs.filter(r=>r.width>=4.5&&r.width<=9.5&&Math.abs(r.center)<=5.5);
  if(fills.length===1)return add(p,across,fills[0].center);
}

function recenter(points, clean, id, first, last) {
  // The grid trace suggests search positions and normals only. Missing
  // sections never contribute A* coordinates to the fitted geometry.
  const witnesses=points.map((p,i)=>{
    if(Math.min(outlineDistance(p,first),outlineDistance(p,last))<3)return undefined;
    const before=points[Math.max(0,i-5)],after=points[Math.min(points.length-1,i+5)];
    return crossSection(p,normal(unit(subtract(after,before))),clean,id);
  });
  return witnesses.filter((p,i)=>{
    if(!p)return false;
    const before=witnesses[i-1],after=witnesses[i+1];
    if(!before||!after||distance(before,after)>7)return true;
    const axis=unit(subtract(after,before));
    return Math.abs(cross(subtract(p,before),axis))<=1.45;
  });
}

function visibleSide(points, shape, other) {
  const origin=center(shape), limit=Math.min(28,distance(origin,center(other))*.6);
  const recent=points.filter(p=>outlineDistance(p,shape)<=limit&&outlineDistance(p,other)>=2);
  const far=recent.filter(p=>outlineDistance(p,shape)>=6);
  const measured=far.length>=4&&distance(far[0],far.at(-1))>=8;
  const sample=measured?far:recent;
  const direction=subtract(sample.at(-1)??center(other),origin);
  if(sample.length<3)return {p:sample[0]??origin,tangent:unit(direction),measured:false};
  const axis=regression(sample,direction);
  const robust=sample.filter(p=>Math.abs(offset(p,axis))<=1.6);
  return {...(robust.length>=3?regression(robust,direction):axis),measured};
}

function constrainContact(p,shape) {
  const origin=center(shape), axis=vector(shape), half=(shape.width-shape.height)/2;
  const cap=add(origin,axis,clamp(dot(subtract(p,origin),axis),-half,half));
  const shift=subtract(p,cap);
  return add(cap,unit(shift),Math.min(Math.hypot(...shift),shape.height/2-.8));
}

function stationGeometry(shape, previous, next, left, right) {
  const origin=center(shape);
  const heading=unit(add(next?.tangent??[0,0],previous?.tangent??[0,0],-1));
  if(shape.centerContact)return {p:origin,tangent:heading};
  const cuts=[...left,...right].filter(p=>outlineDistance(p,shape)<=28);
  if(previous?.measured&&next?.measured&&-dot(previous.tangent,next.tangent)>straightAngle&&cuts.length>=8){
    const axis=regression(cuts,heading), p=project(origin,axis);
    if(outlineDistance(p,shape)<-.8&&cuts.every(q=>Math.abs(offset(q,axis))<=1.4))
      return {p,tangent:axis.tangent,straight:true};
  }
  // On a genuine curve the outer reaches of a side have already turned.
  // Estimate the station tangent and contact from the nearest clear cuts.
  function approach(points,side){
    if(!side)return undefined;
    const near=points.filter(p=>outlineDistance(p,shape)<=13);
    if(near.length>=3&&distance(near[0],near.at(-1))>=4)
      return regression(near,side.tangent);
    return side.measured?side:undefined;
  }
  const a=approach(left,previous), b=approach(right,next);
  const tangent=a&&b?unit(subtract(b.tangent,a.tangent)):b?.tangent??(a?negate(a.tangent):heading);
  const estimates=[a,b].filter(Boolean).map(axis=>project(origin,axis));
  const p=estimates.length===2?midAt(...estimates,.5):estimates[0]??origin;
  return {p:constrainContact(p,shape),tangent};
}

function smoothSamples(points) {
  return points.map((p,i)=>{
    const window=points.slice(Math.max(0,i-4),i+5).filter(q=>distance(p,q)<=11);
    if(window.length<3)return p;
    // A small normal-only filter keeps genuine bends while
    // down-weighting single-pixel variation in measured band edges.
    const axis=regression(window,subtract(window.at(-1),window[0]));
    const n=normal(axis.tangent);
    let sum=0,total=0;
    for(const q of window){
      const w=Math.exp(-(distance(p,q)**2)/60);
      sum+=w*dot(subtract(q,p),n); total+=w;
    }
    return add(p,n,clamp(sum/total,-2.5,2.5));
  });
}

// Fit straight bands across station boundaries. Place each intervening
// contact on the shared axis if that axis actually crosses its symbol.
function straightSpans(nodes) {
  const spans=[];
  for(let first=0;first<nodes.length-3;first++){
    if(nodes[first].shape)continue;
    const samples=[nodes[first].p], stations=[];
    let best;
    for(let last=first+1;last<nodes.length;last++){
      const {p,shape,geometry}=nodes[last];
      if(shape){
        stations.push({shape,geometry});
        continue;
      }
      samples.push(p);
      if(samples.length<5)continue;
      const length=distance(samples[0],p);
      if(length<12)continue;
      const axis=regression(samples,subtract(p,samples[0]));
      if(samples.some(q=>Math.abs(offset(q,axis))>0.75)||
         stations.some(s=>outlineDistance(project(center(s.shape),axis),s.shape)>-.8||
           (s.shape.centerContact&&Math.abs(offset(center(s.shape),axis))>.001)||
           dot(s.geometry.tangent,axis.tangent)<straightAngle))break;
      if(length>=30){
        const lead=samples.filter(q=>distance(q,samples[0])<=14);
        const tail=samples.filter(q=>distance(q,p)<=14);
        const aligned=points=>points.length<4||dot(regression(points,axis.tangent).tangent,axis.tangent)>.9925;
        if(aligned(lead)&&aligned(tail))best={first,last,...axis};
      }
    }
    if(best){
      first=best.last;
      // Leave measured samples on both sides of a bend for the tangent fit.
      for(const sign of [1,-1]){
        const edge=sign===1?'first':'last';
        const start=nodes[best[edge]].p;
        for(let i=best[edge]+sign;nodes[i]&&!nodes[i].shape;i+=sign){
          if(distance(start,nodes[i].p)>9)break;
          best[edge]=i;
        }
      }
      spans.push(best);
    }
  }
  return spans;
}

function fitSections(traces, shapes, sides, bands, stops) {
  const geometry=shapes.map((shape,i)=>stationGeometry(shape,sides[i-1]?.[1],sides[i]?.[0],traces[i-1]??[],traces[i]??[]));
  for(const band of bands)for(const name of band.stations){
    const i=stops.indexOf(name),t=center(shapes[i])[band.axis];
    const sign=Math.sign(center(shapes[i+1])[band.axis]-center(shapes[i-1])[band.axis]);
    const tangent=unit(subtract(band.at(t+sign*3),band.at(t-sign*3)));
    geometry[i]={p:constrainContact(band.at(t),shapes[i]),tangent};
  }
  const nodes=[], stationIndices=[];
  for(const [i,entry] of geometry.entries()){
    stationIndices.push(nodes.length);
    nodes.push({p:entry.p,shape:shapes[i],geometry:entry,tangent:entry.tangent});
    nodes.push(...(traces[i]??[]).map(p=>({p})));
  }
  // A straight fit extended through a shallow bend can overshoot the
  // measured centreline, forcing the next section to bend back.
  const inMeasuredBand=p=>bands.some(({axis,from,to,low,high})=>
    p[axis]>=from&&p[axis]<=to&&p[1-axis]>=low&&p[1-axis]<=high);
  const spans=straightSpans(nodes);
  const fixed=new Map();
  for(const axis of spans){
    for(let i=axis.first;i<=axis.last;i++){
      const node=nodes[i];
      if(inMeasuredBand(node.p))continue;
      node.p=project(node.p,axis);
      node.tangent=axis.tangent;
      node.axis=axis;
    }
  }
  for(const index of stationIndices){
    const node=nodes[index];
    if(node.axis||!node.geometry.straight)continue;
    // Where a turn begins close to a straight-through station, the
    // straight axis still owns the first few pixels outside the ring.
    const axis={p:node.p,tangent:node.tangent};
    for(const sign of [-1,1]){
      for(let i=index+sign;nodes[i]&&!nodes[i].shape&&!nodes[i].axis;i+=sign){
        if(outlineDistance(nodes[i].p,node.shape)>6)break;
        nodes[i].p=project(nodes[i].p,axis);
        nodes[i].tangent=axis.tangent;
        fixed.set(i,index);
      }
    }
    fixed.set(index,index);
  }
  const intervals=stationIndices.slice(1).map((end,k)=>{
    const start=stationIndices[k], boundaries=[start];
    for(let i=start+1;i<end;i++){
      const a=nodes[i];
      if(a.axis&&(nodes[i-1].axis!==a.axis||nodes[i+1].axis!==a.axis)||
         fixed.has(i)&&(fixed.get(i-1)!==fixed.get(i)||fixed.get(i+1)!==fixed.get(i)))
        boundaries.push(i);
    }
    boundaries.push(end);
    return boundaries.slice(1).flatMap((last,i)=>{
      const first=boundaries[i], a=nodes[first], b=nodes[last];
      if(a.axis&&a.axis===b.axis||fixed.has(first)&&fixed.get(first)===fixed.get(last))
        return [straightCurve(a.p,b.p)];
      // Include the projected ends in both normal-filter passes, but keep
      // their exact positions and tangents as the fit constraints.
      const measured=nodes.slice(first,last+1).map(v=>v.p);
      const samples=smoothSamples(smoothSamples(measured)).slice(1,-1)
        .filter(p=>distance(p,a.p)>2&&distance(p,b.p)>2);
      return fitCurves([a.p,...samples,b.p],a.tangent,b.tangent);
    });
  });
  return {intervals,contacts:stationIndices.map(i=>nodes[i].p)};
}

// Fit least-squares handles to chord-length samples. At a split the
// two cubics share a tangent, so improving accuracy cannot create corners.
function fitCurves(points, startTangent, endTangent) {
  const output=[];
  function fit(first,last,u,v) {
    const a=points[first], b=points[last], chord=subtract(b,a);
    const length=distance(a,b);
    if(length<.002)return;
    const direction=unit(chord);
    if(collinear(direction,u)&&collinear(direction,v)&&
      points.slice(first+1,last).every(p=>Math.abs(cross(subtract(p,a),direction))<=1.4)){
      output.push(straightCurve(a,b));
      return;
    }
    const lengths=[0];
    for(let i=first+1;i<=last;i++)lengths.push(lengths.at(-1)+distance(points[i],points[i-1]));
    const span=lengths.at(-1);
    let aa=0,ab=0,bb=0,ar=0,br=0;
    const data=[];
    for(let i=1;i<lengths.length-1;i++){
      const t=lengths[i]/span,s=1-t;
      const left=add([0,0],u,3*t*s*s),right=add([0,0],v,-3*t*t*s);
      const base=midAt(a,b,t*t*(3-2*t)), error=subtract(points[first+i],base);
      aa+=dot(left,left);ab+=dot(left,right);bb+=dot(right,right);
      ar+=dot(left,error);br+=dot(right,error);
      data.push({left,right,error});
    }
    const det=aa*bb-ab*ab;
    // Keep sparse or asymmetric samples from pinching one end of the arc.
    const handle=n=>clamp(det>1e-9?n/det:length/3,length*.31,length*.39);
    const h1=handle(ar*bb-br*ab),h2=handle(br*aa-ar*ab);
    let worst=0,split=0;
    for(const [i,{left,right,error}] of data.entries()){
      const residual=distance(error,add(add([0,0],left,h1),right,h2));
      if(residual>worst){worst=residual;split=first+i+1;}
    }
    if(last-first<=2||worst<=.95){
      output.push([add(a,u,h1),add(b,v,-h2),b]);
    } else {
      const lo=Math.max(first,split-3),hi=Math.min(last,split+3);
      const tangent=unit(subtract(points[hi],points[lo]));
      fit(first,split,u,tangent);
      fit(split,last,tangent,v);
    }
  }
  fit(0,points.length-1,startTangent,endTangent);
  return output;
}

const round = x => Math.round(x*1000)/1000;
const pair = ([x,y]) => [round(x-crop[0]),round(y-crop[1])].join(',');
export const routeWidth = id => id==='z4'||id==='jinjing' ? 8 : 7.3;


// In these crossings the grid search can follow a partially occluded edge.
// Scan across the full stroke on a fixed axis instead. Ignore partial rows
// and bridge symbols using the clear band on either side.
const reviewedBands = {
  '8': [{axis:0, from:953, to:1030, low:1723, high:1747, stations:['人民公园']}],
  '11': [{axis:0, from:755, to:864, low:1738, high:1772, stations:['南开大学八里台','吴家窑']}],
  '3': [{axis:1, from:1720, to:1783, low:815, high:832, stations:['吴家窑']}],
};

function measureBands(clean,id,anchors) {
  return (reviewedBands[id]??[]).map(band=>{
    const {axis,from,to,low,high,stations}=band;
    const point=(t,v)=>axis?[v,t]:[t,v];
    const parts=stations.map(n=>anchors[n].parts.find(p=>p.lines.includes(id)));
    const cuts=[];
    for(let t=from;t<=to;t++){
      const pixels=[];
      for(let v=low;v<=high;v++)if(clean(...point(t,v),id))pixels.push(v);
      const a=pixels[0],b=pixels.at(-1);
      if(pixels.length<5||b-a>9||pixels.length!==b-a+1)continue;
      const p=point(t,(a+b)/2);
      if(parts.every(shape=>outlineDistance(p,shape)>3))cuts.push([t,(a+b)/2]);
    }
    if(cuts.length<2)throw new Error('Missing band for '+stations.join(' / '));
    const values=Array.from({length:to-from+1},(_,i)=>{
      const t=from+i,j=cuts.findIndex(q=>q[0]>=t);
      if(j<0)return cuts.at(-1)[1];
      if(!j)return cuts[0][1];
      const [a,b]=cuts.slice(j-1,j+1);
      return a[1]+(b[1]-a[1])*(t-a[0])/(b[0]-a[0]);
    });
    const at=t=>{
      const i=Math.round(t)-from;
      const window=values.slice(Math.max(0,i-4),i+5);
      return point(t,window.reduce((sum,v)=>sum+v,0)/window.length);
    };
    return {...band,at};
  });
}

export function traceNetwork(raw, paths, anchors, waypoints = {}) {
  const { weight, clean } = imageGeometry(raw);
  const routes = new Map(), review = [];
  for (const path of paths) {
    const stops = path.stops.map(stop=>stop.n);
    const shapes = stops.map(name=>anchors[name].parts.find(part=>part.lines.includes(path.id)));
    const bands=measureBands(clean,path.id,anchors);
    const traces = stops.slice(1).map((name,i)=>{
      const guides = [center(shapes[i]), ...(waypoints[path.key]?.[stops[i]+' → '+name] ?? []), center(shapes[i+1])];
      const points = guides.slice(1).flatMap((p,j)=>trace(weight,guides[j],p,path.id).slice(j ? 1 : 0));
      const samples=recenter(points,clean,path.id,shapes[i],shapes[i+1]);
      for(const band of bands.filter(b=>b.stations.includes(stops[i])||b.stations.includes(name))){
        const {axis,from,to,at}=band;
        const first=shapes[i],last=shapes[i+1];
        const start=center(first)[axis],end=center(last)[axis],sign=Math.sign(end-start);
        const lo=Math.max(from,Math.min(start,end)),hi=Math.min(to,Math.max(start,end));
        const measured=[];
        for(let t=Math.ceil(lo);t<=hi;t+=2){
          const p=at(t);
          if(outlineDistance(p,first)>2&&outlineDistance(p,last)>2)measured.push(p);
        }
        if(sign<0)measured.reverse();
        const inside=samples.map(p=>p[axis]>=lo&&p[axis]<=hi&&p[1-axis]>=band.low&&p[1-axis]<=band.high);
        const a=inside.indexOf(true),b=inside.lastIndexOf(true);
        if(a>=0)samples.splice(a,b-a+1,...measured);
      }
      return samples;
    });
    const sides = traces.map((points,i)=>[
      visibleSide(points,shapes[i],shapes[i+1]),
      visibleSide(points.slice().reverse(),shapes[i+1],shapes[i]),
    ]);
    const {intervals,contacts}=fitSections(traces,shapes,sides,bands,stops);
    if (!routes.has(path.id)) routes.set(path.id,{ id:path.id,width:routeWidth(path.id),paths:[] });
    const route = routes.get(path.id);
    route.paths.push('M '+pair(contacts[0])+' '+intervals.flat().map(c=>'C '+c.map(pair).join(' ')).join(' '));
    review.push({path:path.key,line:path.id,stops,contacts:contacts.map(p=>pair(p).split(',').map(Number)),
      segments:intervals.map(v=>v.length)});
  }
  return {routes:[...routes.values()],review};
}
