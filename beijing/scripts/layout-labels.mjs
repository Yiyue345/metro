import { cropOrigin, mapWidth } from './reference.mjs';
import { readPath, sampleCurve } from './curves.mjs';

export const rectDistance=(x,y,[l,t,r,b])=>Math.hypot(Math.max(l-x,0,x-r),Math.max(t-y,0,y-b));
const overlap=([l,t,r,b],[L,T,R,B])=>Math.max(0,Math.min(r,R)-Math.max(l,L))*Math.max(0,Math.min(b,B)-Math.max(t,T));
// Nearest pair of visible rows (including transport badges), in map pixels.
export function labelGap(boxes, other) {
  let gap=Infinity;
  for(const [l,t,r,b] of boxes)for(const [L,T,R,B] of other){
    gap=Math.min(gap,Math.hypot(Math.max(l-R,L-r,0),Math.max(t-B,T-b,0)));
  }
  return gap;
}
const intersects=(a,b,pad)=>a[0]<b[2]+pad&&a[2]>b[0]-pad&&a[1]<b[3]+pad&&a[3]>b[1]-pad;
const envelope=boxes=>[Math.min(...boxes.map(b=>b[0])),Math.min(...boxes.map(b=>b[1])),
  Math.max(...boxes.map(b=>b[2])),Math.max(...boxes.map(b=>b[3]))];
const stationSpace=({x,y,width,height,angle})=>{
  const radians=angle*Math.PI/180, reach=(width-height)/2;
  const dx=height/2+Math.abs(reach*Math.cos(radians))+2;
  const dy=height/2+Math.abs(reach*Math.sin(radians))+2;
  return [x-dx,y-dy,x+dx,y+dy];
};
const chineseWidth=(name,s)=>[...name].reduce((width,c)=>width+(c.codePointAt(0)<128?.6:1)*s,0);
const englishWidth=line=>[...line.toUpperCase()].reduce((sum,c)=>sum+(' MWQGONH'.includes(c)?5.9:'I1JL'.includes(c)?3.5:5.55),0);
function wrap(text,limit) {
  const result=[];
  for(const word of text.split(/\s+/)) {
    if(result.length && result.at(-1).length+word.length+1<=limit) result[result.length-1]+=' '+word;
    else result.push(word);
  }
  return result;
}
export function boxesFor(station, label, english, badges) {
  const {x,y,fontSize:s,anchor}=label, textWidth=chineseWidth(station.name,s);
  const box=(w,t,b)=> {
    const origin=x-(anchor==='end'?w:anchor==='middle'?w/2:0);
    return [origin-1,t,origin+w+1,b];
  };
  const boxes=[box(textWidth,y-s*.88-1,y+s*.16+1)];
  for(const [i,line] of wrap(english,label.englishLineLength).entries())boxes.push(box(englishWidth(line),y+2+i*9,y+11+i*9));
  const end=x+(anchor==='start'?textWidth:anchor==='middle'?textWidth/2:0);
  for(let i=0;i<badges;i++){
    const x1=end+5+(label.badgeOffsetX??0)+i*(s+6), y1=y-s-3+(label.badgeOffsetY??0);
    boxes.push([x1-1,y1-1,x1+s+3,y1+s+3]);
  }
  return boxes;
}
function routeMask(routes,height,width) {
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

export function placeLabels(stations, symbols, anchors, english, routes, transfers, height, overrides={}, { origin:[left,top]=cropOrigin, width=mapWidth, prioritizeProximity=false }={}) {
  const occupied=routeMask(routes,height,width);
  const inside=([l,t,r,b])=>l>=0&&t>=0&&r<=width&&b<=height;
  const taken=[], positions={}, scores={};
  const rings=Object.entries(symbols).flatMap(([id,s])=>s.parts.map(p=>({id,box:stationSpace(p)})));
  // Place constrained names before flexible neighbours.
  const constrained=new Set(['车公庄西','健德门','动物园','北土城']);
  const ordered=stations.slice().sort((a,b)=>{
    const priority=s=>(constrained.has(s.id)?36:0)+(s.id==='安贞桥'?45:0)+(transfers[s.id]?.length??0)*8+s.lines.length*3+s.name.length+english[s.id].length*.1;
    return priority(b)-priority(a);
  });
  // Reconsider both participants of tight pairs once later labels are known.
  const tight=new Set();
  for(const station of ordered){
    place(station);
  }
  for(const station of ordered)if(tight.has(station.id)){
    taken.splice(taken.findIndex(p=>p.id===station.id),1);
    place(station);
  }
  if(prioritizeProximity) {
    // Give displaced labels first pick when reflowing their neighbourhood.
    const priority=new Map();
    for(let pass=0;pass<10;pass++){
      const displaced=ordered.filter(({id})=>scores[id].stationDistance>22||scores[id].confusion>2||scores[id].crowded);
      if(displaced.every(({id})=>scores[id].stationDistance<=26&&scores[id].confusion<=2&&!scores[id].crowded))break;
      const cluster=ordered.filter(s=>displaced.some(d=>Math.hypot(s.x-d.x,s.y-d.y)<105));
      for(const {id} of displaced)priority.set(id,(priority.get(id)??0)+1);
      cluster.sort((a,b)=>(priority.get(b.id)??0)-(priority.get(a.id)??0));
      for(const s of cluster)taken.splice(taken.findIndex(p=>p.id===s.id),1);
      for(const s of cluster)place(s);
    }
  }
  function place(station){
    const {id,x,y}=station, [l,t,r,b]=anchors[id].label;
    const preferred=[(l+r)/2-left,b-top-1], badgeCount=transfers[id]?.length??0;
    const nearby=rings.filter(p=>rectDistance(x,y,p.box)<245);
    const neighbors=stations.filter(s=>s.id!==id&&Math.hypot(s.x-x,s.y-y)<110);
    const nearbyLabels=taken.filter(p=>Math.hypot(p.x-x,p.y-y)<350);
    const options=[];
    const candidates=english[id].includes(' ')&&english[id].length>14?[36,22,16,12]:[36];
    if(id==='甘家口')candidates.push(7);
    const limit=[...new Map(candidates.map(n=>[wrap(english[id],n).join('\n'),n])).values()];
    const protectedSize=station.lines.length>1||badgeCount>0;
    const ownBoxes=rings.filter(p=>p.id===id).map(p=>p.box);
    const [west,north,east,south]=[
      Math.min(...ownBoxes.map(b=>b[0])),Math.min(...ownBoxes.map(b=>b[1])),
      Math.max(...ownBoxes.map(b=>b[2])),Math.max(...ownBoxes.map(b=>b[3])),
    ];
    const cx=(west+east)/2, cy=(north+south)/2;
    for(const fontSize of protectedSize?[14]:[14,13,12,11])for(const englishLineLength of limit){
      const label={fontSize,englishLineLength};
      const rows=wrap(english[id],englishLineLength).length;
      const badgeRise=badgeCount?fontSize+4:0;
      for(const gap of [2,4,6,9,13,18,24,32,44,56,68]){
        for(const shift of [0,-1,1,-3,3,-6,6,-10,10,-15,15,-17,17,-22,22,-30,30,-34,34,-36,36]){
          const sideY=cy+fontSize*.36+shift;
          options.push({...label,x:east+gap,y:sideY,anchor:'start'});
          const badgeWidth=badgeCount?badgeCount*(fontSize+6)+3:0;
          options.push({...label,x:west-gap-badgeWidth,y:sideY,anchor:'end'});
          options.push({...label,x:cx+shift,y:north-gap-(rows*9+2),anchor:'middle'});
          options.push({...label,x:cx+shift,y:south+gap+Math.max(fontSize*.88+1,badgeRise),anchor:'middle'});
        }
      }
      // OCR gives a directional preference at every size. Its original glyph
      // edges are only valid placement candidates at the standard size.
      if(fontSize===14){
        const anchor=cx<preferred[0]?'start':'end';
        options.push({...label,x:(anchor==='start'?l:r)-left,y:preferred[1],anchor});
      }
    }
    let best;
    for(const option of overrides[id]?[overrides[id]]:options) {
      const boxes=boxesFor(station,option,english[id],badgeCount);
      if(!boxes.every(inside)) continue;
      const range=boxes[0], ownDistance=prioritizeProximity?rectDistance(x,y,range):rectDistance(cx,cy,range);
      const minimum=ownDistance*2.6+Math.max(0,ownDistance-22)*3+(14-option.fontSize)*110;
      if(best?.tier===0&&minimum>=best.value)continue;
      const bounds=envelope(boxes);
      const close=nearbyLabels.filter(p=>intersects(bounds,p.bounds,7));
      let collision=0;
      for(const p of nearby)if(intersects(bounds,p.box,0))
        for(const box of boxes)collision+=overlap(box,p.box);
      for(const p of close)for(const old of p.boxes)for(const box of boxes)collision+=overlap(box,old);
      if(collision>0&&best?.tier===0)continue;
      const crowding=close.reduce((sum,p)=>sum+Math.max(0,7-labelGap(boxes,p.boxes))**2,0);
      const cover=boxes.reduce((sum,box)=>sum+occupied(box),0);
      const confusion=neighbors.reduce((sum,s)=>sum+Math.max(0,ownDistance-rectDistance(s.x,s.y,range)+3),0);
      const original=Math.hypot((range[0]+range[2])/2-preferred[0],option.y-preferred[1]);
      // Stagger dense parallel rows toward the open side of the corridor.
      const sideCost=(id==='安华桥'&&!prioritizeProximity&&option.anchor!=='end')||
        (prioritizeProximity&&id==='木樨地'&&option.y<cy)||
        (prioritizeProximity&&id==='南礼士路'&&(bounds[3]>north||range[2]>cx+18||option.x<cx-18))||
        (id==='车公庄西'&&wrap(english[id],option.englishLineLength).at(-1)==='(W)')||(id==='甘家口'&&option.anchor!=='end')||
        (id==='健德门'&&option.y>north)||(id==='北土城'&&(option.x<cx||option.y>north))?350:0;
      // A clear label must be closer to its own station than to a neighbour.
      const centerDistance=s=>Math.hypot(s.x-(range[0]+range[2])/2,s.y-(range[1]+range[3])/2);
      const centerPenalty=prioritizeProximity ? Math.max(0,...neighbors.map(s=>centerDistance(station)+2-centerDistance(s))) : 0;
      const proximity=prioritizeProximity ? centerPenalty*55+ Math.max(0,ownDistance-14)*12+confusion*60+
        (option.anchor==='middle'?Math.abs(option.x-cx)*.9:0) : 0;
      const value=proximity+sideCost+collision*500+crowding*15+(boxes.length-1-badgeCount)*4+cover*(id==='甘家口' ? .82 : .36)+minimum+confusion*6+original*.19;
      const tier=collision>0?2:prioritizeProximity&&close.some(p=>labelGap(boxes,p.boxes)<5.1)?1:0;
      if(!best||tier<best.tier||(tier===best.tier&&value<best.value)){
        best={option,boxes,centerPenalty,value,tier,collision,cover,ownDistance,confusion};
      }
    }
    if(!best)throw new Error('No label position for '+id);
    const {option,boxes,collision,cover,ownDistance,confusion}=best;
    positions[id]={...option,x:+option.x.toFixed(2),y:+option.y.toFixed(2)};
    scores[id]={...(prioritizeProximity&&(best.tier||best.centerPenalty>1)?{crowded:true}:{}),collisionPixels:+collision.toFixed(1),routePixels:cover,stationDistance:+ownDistance.toFixed(2),confusion:+confusion.toFixed(2)};
    for(const p of nearbyLabels)if(labelGap(boxes,p.boxes)<6){
      tight.add(id);
      tight.add(p.id);
    }
    taken.push({id,x,y,boxes,bounds:envelope(boxes)});
  }
  return { positions, scores };
}
