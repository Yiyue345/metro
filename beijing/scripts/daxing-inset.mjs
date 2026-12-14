import { colorAt, difference, locate, palette } from './reference.mjs';

export const insetTop=1648;

function centerOnRow(raw, y, lo, hi) {
  const pixels=[];
  for(let x=lo;x<=hi;x++)if(difference(colorAt(raw,x,y),palette['daxing-airport'])<45**2)pixels.push(x);
  if(pixels.length<4)throw new Error('Missing Daxing airport line on row '+y);
  return (pixels[0]+pixels.at(-1))/2;
}

// All rows in this part of the southbound track are ordered north to south.
export function trackXAt(track, y) {
  const i=track.findIndex(p=>p[1]>=y);
  if(i<1)return NaN;
  const [x0,y0]=track[i-1], [x1,y1]=track[i];
  return x0+(x1-x0)*(y-y0)/(y1-y0);
}

export function registerAirportInset(raw, airportTarget, track) {
  const mainEdge=[centerOnRow(raw,3999,2725,2760),3999];
  const insetEdge=[centerOnRow(raw,insetTop,338,370),insetTop];
  const terminal=[386.9,1792.1];
  // The north and south ends of the visible bend distinguish its scale.
  // Compare in inset pixels so shrinking the inset cannot reduce the error.
  const rows=[];
  for(let y=1650;y<=1730;y+=2)rows.push([centerOnRow(raw,y,338,388),y]);
  let bestError=Infinity, fit;
  const maxScale=(airportTarget[1]-track[0][1])/(terminal[1]-rows[0][1]);
  for(let n=100;n<=maxScale*1000;n++){
    const scale=n/1000;
    const candidate={scale,offset:airportTarget.map((v,i)=>v-scale*terminal[i])};
    const errors=rows.map(p=>{
      const [x,y]=locate(p,candidate);
      return (x-trackXAt(track,y))/scale;
    });
    const mse=errors.reduce((sum,e)=>sum+e*e,0)/rows.length;
    if(mse<bestError){bestError=mse;fit=candidate;}
  }
  if(!(bestError<2**2))throw new Error('Daxing inset bend does not match geographic track');
  const transform=p=>locate(p,fit);
  const start=transform(insetEdge);
  const bridge=track.filter(p=>p[1]>mainEdge[1]&&p[1]<start[1]);
  if(!bridge.length)throw new Error('Missing track between Daxing reference panels');
  return {mainEdge,insetEdge,terminal,transform,fit,bridge,
    insetFitRmse:Math.sqrt(bestError),fitRows:rows.length,
    seamResiduals:[mainEdge,start].map(([x,y])=>Math.abs(x-trackXAt(track,y)))};
}
