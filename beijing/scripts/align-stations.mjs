// BJ and TJ share a tracing format: each interval ends at a line-specific
// contact, even when the measured source ring was off the fitted axis.
// Never feed display corrections back into tracing or map registration.
import { readPath } from './curves.mjs';

const round = x => +x.toFixed(3);
const distance = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1]);
const mean = points => [0,1].map(k => points.reduce((sum,p)=>sum+p[k],0)/points.length);
const sub = (a,b) => [a[0]-b[0],a[1]-b[1]];
const cross = (a,b) => a[0]*b[1]-a[1]*b[0];

// Parameterize each half-curve away from the contact. Use an actual
// intersection only if both paths cross locally, not a distant extension.
function sample([a,b,c,d],t) {
  const s=1-t;
  return [0,1].map(k=>s**3*a[k]+3*s*s*t*b[k]+3*s*t*t*c[k]+t**3*d[k]);
}
function intersection(a,b) {
  let t=0, u=0;
  for(let i=0;i<8;i++) {
    const p=sample(a,t), q=sample(b,u), delta=sub(q,p);
    if(Math.hypot(...delta)<.0001)return p;
    const v=sub(sample(a,t+.00001),p), w=sub(sample(b,u+.00001),q);
    const det=cross(v,w);
    if(Math.abs(det)<.25*Math.hypot(...v)*Math.hypot(...w)||!det)return;
    t+=.00001*cross(delta,w)/det;
    u+=.00001*cross(delta,v)/det;
    if(t<-.00001||u<-.00001||t>1.00001||u>1.00001)return;
  }
}

function target(part, contacts, joined) {
  const origin=[part.x,part.y];
  // A second, joined lobe constrains travel along the long axis; use
  // its two contacts instead of stretching toward an off-center crossing.
  if(!joined && contacts.length===2 && part.lines.length===2) {
    for(const a of contacts[0].sides)for(const b of contacts[1].sides) {
      const p=intersection(a,b);
      if(p && distance(p,origin)<=3 && contacts.every(c=>distance(c.point,p)<part.height/2-.5))return p;
    }
  }
  // Parallel tracks and branch terminals should straddle the symbol.
  // A loop repeats its start; count that physical contact only once.
  const points=[...new Map(contacts.map(c=>[c.point.join(),c.point])).values()];
  // Airport paths meet with slightly different fitted end points (<.12 px).
  // Use a real contact, not a synthetic point in the gap between them.
  if(part.lines.length===1 && points.length>1) {
    if(points.some(p=>distance(p,points[0])>.15))throw new Error('Inconsistent branch contacts: '+origin);
    return points.sort((a,b)=>distance(a,origin)-distance(b,origin))[0];
  }
  const center=mean(points);
  if(distance(center,origin)>part.height/2)throw new Error('Contact outside source ring: '+origin);
  return center;
}

export function alignStations(stations,symbols,routes,review,{midpoint=false}={}) {
  const contacts=new Map();
  for(const {id,paths} of routes) {
    const records=review.filter(r=>r.line===id);
    paths.forEach((path,index)=>{
      const curves=readPath(path), r=records[index];
      let j=0;
      r.stops.forEach((name,i)=>{
        const part=symbols[name].parts.find(p=>p.lines.includes(id));
        const point=r.contacts[i], knot=curves[j]?.[0]??curves.at(-1)[3];
        if(!part||distance(knot,point)>.002)throw new Error('Unmatched station contact: '+name+' / '+id);
        const sides=[curves[j-1]?.slice().reverse(),curves[j]].filter(Boolean);
        if(!contacts.has(part))contacts.set(part,[]);
        contacts.get(part).push({point,sides});
        j+=r.segments[i]??0;
      });
    });
  }
  for(const station of stations) {
    const {parts,gradient,connections=[]}=symbols[station.id];
    for(const part of parts) {
      const [x,y]=target(part,contacts.get(part),symbols[station.id].joined).map(round);
      Object.assign(part,{x,y});
    }
    const centers=parts.map(p=>[p.x,p.y]);
    [station.x,station.y]=(midpoint?mean(centers):centers[0]).map(round);
    if(parts.length>1)for(const link of [gradient,...connections].filter(Boolean)) {
      [link.x1,link.y1]=centers[0];
      [link.x2,link.y2]=centers.at(-1);
    }
  }
}
