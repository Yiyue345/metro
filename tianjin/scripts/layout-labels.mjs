import { crop } from './reference-geometry.mjs';
import { readPath, sampleCurve } from './route-audit.mjs';

const [left,top,right,bottom]=crop;
const width=right-left, height=bottom-top;
const rectDistance=(x,y,[l,t,r,b])=>Math.hypot(Math.max(l-x,0,x-r),Math.max(t-y,0,y-b));
const overlap=([l,t,r,b],[L,T,R,B])=>Math.max(0,Math.min(r,R)-Math.max(l,L))*Math.max(0,Math.min(b,B)-Math.max(t,T));
const inside=([l,t,r,b])=>l>=0&&t>=0&&r<=width&&b<=height;
const stationSpace=({x,y,width,height,angle},padding=0)=>{
  const radians=angle*Math.PI/180, reach=(width-height)/2;
  const dx=height/2+Math.abs(reach*Math.cos(radians))+padding;
  const dy=height/2+Math.abs(reach*Math.sin(radians))+padding;
  return [x-dx,y-dy,x+dx,y+dy];
};
// The shared map uses 8 px Segoe UI for English with a one-pixel halo.
const latinAdvances=[5.16,4.59,4.95,5.61,4.05,3.91,5.49,5.68,2.13,2.86,4.64,3.77,7.18,5.98,6.03,4.48,6.03,4.79,4.25,4.19,5.5,4.97,7.47,4.72,4.42,4.56];
const englishWidth=line=>[...line.toUpperCase()].reduce((sum,c)=>{
  const letter=latinAdvances[c.charCodeAt(0)-65];
  return sum+(letter??(c===' '?2.19:c==='-'?3.2:/[0-9]/.test(c)?4.31:5));
},0);
function wrap(text,limit) {
  const result=[];
  for(const word of text.split(/\s+/)) {
    if(result.length && result.at(-1).length+word.length+1<=limit) result[result.length-1]+=' '+word;
    else result.push(word);
  }
  return result;
}
function boxesFor(station, label, english, badges) {
  const {x,y,fontSize:s,anchor}=label, textWidth=[...station.name].reduce((sum,c)=>sum+s*(/^[\x00-\x7f]$/.test(c)?.6:1),0);
  const box=(w,t,b)=> {
    const origin=x-(anchor==='end'?w:anchor==='middle'?w/2:0);
    return [origin-1,t,origin+w+1,b];
  };
  const boxes=[box(textWidth,y-s-1,y+s*.28)];
  for(const [i,line] of wrap(english,label.englishLineLength).entries())boxes.push(box(englishWidth(line),y+2+i*9,y+11+i*9));
  const end=x+(anchor==='start'?textWidth:anchor==='middle'?textWidth/2:0);
  for(let i=0;i<badges;i++){
    const x1=end+5+(label.badgeOffsetX??0)+i*(s+6), y1=y-s-3+(label.badgeOffsetY??0);
    boxes.push([x1-1,y1-1,x1+s+3,y1+s+3]);
  }
  return boxes;
}
function routeMask(routes) {
  const stride=width+1, map=new Uint32Array(stride*(height+1));
  for(const { paths, width:weight } of routes)for(const d of paths)for(const c of readPath(d))
    for(const [x,y] of sampleCurve(c,1.35)) {
      const r=weight/2;
      for(let v=Math.max(1,Math.floor(y-r));v<=Math.min(height,Math.ceil(y+r));v++)
        for(let u=Math.max(1,Math.floor(x-r));u<=Math.min(width,Math.ceil(x+r));u++)
          if(Math.hypot(u-x,v-y)<=r)map[v*stride+u]=1;
    }
  for(let y=1;y<=height;y++){
    let row=0;
    for(let x=1;x<=width;x++){const i=y*stride+x;row+=map[i];map[i]=row+map[i-stride];}
  }
  return ([l,t,r,b])=>{
    const L=Math.floor(l),T=Math.floor(t),R=Math.ceil(r),B=Math.ceil(b);
    return map[B*stride+R]-map[T*stride+R]-map[B*stride+L]+map[T*stride+L];
  };
}

export function placeLabels(stations, symbols, anchors, english, routes, transfers, overrides={}) {
  const occupied=routeMask(routes);
  const taken=[], positions={}, scores={};
  const rings=Object.entries(symbols).flatMap(([id,s])=>s.parts.map(p=>({id,box:stationSpace(p,2)})));
  const ordered=stations.slice().sort((a,b)=>{
    const priority=s=>(transfers[s.id]?.length??0)*8+s.lines.length*3+s.name.length+english[s.id].length*.1;
    return priority(b)-priority(a);
  });
  for(const station of ordered){
    const {id,x,y}=station, [l,t,r,b]=anchors[id].label;
    const preferred=[(l+r)/2-left,b-top-1], badgeCount=transfers[id]?.length??0;
    const nearby=rings.filter(p=>rectDistance(x,y,p.box)<245);
    const neighbors=stations.filter(s=>s.id!==id&&Math.hypot(s.x-x,s.y-y)<110);
    const nearbyLabels=taken.filter(p=>Math.hypot(p.x-x,p.y-y)<255);
    const options=[];
    const limit=english[id].includes(' ')&&english[id].length>22?[22,28,36]:[36];
    const protectedStation=station.lines.length>1||badgeCount>0;
    const parts=symbols[id].parts.map(part=>stationSpace(part,part.transfer?.8:0));
    const symbol=[Math.min(...parts.map(box=>box[0])),Math.min(...parts.map(box=>box[1])),
      Math.max(...parts.map(box=>box[2])),Math.max(...parts.map(box=>box[3]))];
    const [minX,minY,maxX,maxY]=symbol;
    const centerX=(minX+maxX)/2, centerY=(minY+maxY)/2;
    // A compact label can fit between two rings even when the coarse
    // shift grid misses the gap. Align the widest row to the padded ring.
    const preferredShift=anchors[id].labelShiftY;
    const shifts=[0,-3,3,-6,6,-10,10,-15,15,-21,21];
    if(preferredShift!=null)shifts.push(preferredShift);
    for(const fontSize of protectedStation?[14,13]:[14,12,11])for(const englishLineLength of limit){
      const rows=wrap(english[id],englishLineLength).length;
      const offsets=[...shifts];
      if(fontSize<14){
        const half=Math.max(station.name.length*fontSize,...wrap(english[id],englishLineLength).map(englishWidth))/2+1;
        for(const {id:other,box} of nearby){
          if(other===id)continue;
          const shift=box[0]>centerX?box[0]-half-centerX:box[2]+half-centerX;
          if(Math.abs(shift)<=21)offsets.push(shift);
        }
      }
      for(const gap of [4,6,8,11,15,20,26,34,43,53])for(const shift of offsets){
        const baseline=centerY+fontSize*.36+shift;
        options.push({x:maxX+gap,y:baseline,anchor:'start',fontSize,englishLineLength});
        options.push({x:minX-gap,y:baseline,anchor:'end',fontSize,englishLineLength});
        options.push({x:centerX+shift,y:minY-gap-11-(rows-1)*9,anchor:'middle',fontSize,englishLineLength});
        options.push({x:centerX+shift,y:maxY+gap+fontSize+1,anchor:'middle',fontSize,englishLineLength});
      }
    }
    let best;
    for(const option of overrides[id]?[overrides[id]]:options) {
      const boxes=boxesFor(station,option,english[id],badgeCount);
      if(!boxes.every(inside)) continue;
      const range=boxes[0], ownDistance=rectDistance(x,y,range);
      if(!protectedStation&&option.fontSize<14&&ownDistance>19)continue;
      const collision=boxes.reduce((sum,box)=>sum+nearby.reduce((v,p)=>v+overlap(box,p.box),0)
        +nearbyLabels.reduce((v,p)=>v+p.boxes.reduce((u,old)=>u+overlap(box,old),0),0),0);
      if(best&&!best.collision&&(collision||(protectedStation&&option.fontSize===13&&best.option.fontSize===14)))continue;
      const cover=boxes.reduce((sum,box)=>sum+occupied(box),0);
      const confusion=neighbors.reduce((sum,s)=>sum+Math.max(0,ownDistance-rectDistance(s.x,s.y,range)+3),0);
      const original=Math.hypot((range[0]+range[2])/2-preferred[0],option.y-preferred[1]);
      const shrink=option.fontSize===14?0:protectedStation?1000:option.fontSize===12?28:48;
      const crowding=option.fontSize<14&&cover>0?12:0;
      const shiftCost=preferredShift==null?0:Math.abs(option.y-centerY-option.fontSize*.36-preferredShift);
      // Do not trade a clearly wrong station association for less line ink.
      const attribution=confusion*5+Math.max(0,confusion-10)*4;
      const value=cover*.48+crowding+shiftCost+ownDistance*2.1+attribution+original*.2+shrink;
      if(!best||collision<best.collision||(collision===best.collision&&value<best.value))
        best={option,boxes,value,collision,cover,ownDistance,confusion};
    }
    if(!best)throw new Error('No label position for '+id);
    const {option,boxes,collision,cover,ownDistance,confusion}=best;
    positions[id]={...option,x:+option.x.toFixed(2),y:+option.y.toFixed(2)};
    scores[id]={collisionPixels:+collision.toFixed(1),routePixels:cover,stationDistance:+ownDistance.toFixed(2),confusion:+confusion.toFixed(2)};
    taken.push({x,y,boxes});
  }
  return { positions, scores };
}
