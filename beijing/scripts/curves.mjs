import { distance } from './reference.mjs';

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

