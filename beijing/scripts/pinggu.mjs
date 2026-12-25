import { fileURLToPath } from 'node:url';
import { fit, locate, review, script, read, sha256, sharp, width, height, mapWidth, cropOrigin } from './reference.mjs';
import { readPath } from './curves.mjs';
import { wgs84 } from './coordinates.mjs';

// 3.0-c, December 2026. Main panel and Pinggu inset use different scales.
// Main contacts below follow the pink band, not the planned station names.
const main = {
  红庙:[3194,2144], 慈云寺:[3250,2143], 甘露园:[3401,2133], 定福庄:[3607,2140],
  管庄:[3779,2177], 永顺:[3981,2158], 通州北关:[4075,2127], 芙蓉西路:[4184,2162],
  北运河东:[4287,2188], 潞源:[4377,2175], 潞源东:[4461,2172],
  燕郊:[4821,2027], 神威大街:[4804,1791], 潮白大街:[4798,1666], 高楼:[5033,1595], 齐心庄:[5438,1653],
};
const inset = {马坊物流港:[5047,3509], 马昌营:[5144,3007], 国农港:[5342,2977], 平谷:[5447,2977]};
const planFiles = {
  plain:'dfe923610b8cdd78b4b35189b550ad93aba2eaa69424b9d18ed008fe35b2c449',
  map:'641656be079ad8e8f22c4095f5b9e8b1f0c0b599046b08d1285ae04811aa1818',
};

export async function addPinggu({records,coordinates,paths,anchors,toMain,traced}) {
  const source=script('amap-22.json');
  const line=await read(source);
  const stops=line.st.map(s=>{
    const id=s.n==='运河商务区'?'通州北关':s.n;
    records[id]??={name:id,english:s.multilang.n.en,coord:wgs84(s.sl),gcj:s.sl,lines:[]};
    if(id==='红庙')records[id].lines.push('14');
    records[id].lines.push('22');
    coordinates[id]=records[id].coord;
    return id;
  });
  const north=paths.find(p=>p.id==='14').stops;
  // A knot already lies inside the reserved ring. Split only the stop
  // sequence and interval accounting, leaving the existing cubics intact.
  const r=traced.review.find(r=>r.line==='14');
  const i=north.indexOf('金台路');
  const first=r.segments.slice(0,i).reduce((sum,n)=>sum+n,0);
  const curves=readPath(traced.routes.find(r=>r.id==='14').paths[0]);
  const j=curves.slice(first,first+r.segments[i]-1).findIndex(c=>
    Math.hypot(c[3][0]+cropOrigin[0]-main.红庙[0],c[3][1]-main.红庙[1])<2);
  if(j<0)throw new Error('Check Hongmiao against the line 14 axis');
  const knot=curves[first+j][3];
  north.splice(i+1,0,'红庙');
  r.stops.splice(i+1,0,'红庙');
  r.contacts.splice(i+1,0,knot);
  r.segments.splice(i,1,j+1,r.segments[i]-j-1);
  const [before,after]=r.measuredStems[i];
  r.measuredStems.splice(i,1,[before,false],[false,after]);
  paths.push({id:'22',key:'22',stops});
  const controls=Object.entries(inset).map(([name,source])=>{
    const {lon,lat}=coordinates[name];
    return {source,target:toMain([lon,lat])};
  });
  const transform=fit(controls);
  for(const id of stops) {
    const [x,y]=(main[id]??locate(inset[id],transform)).map(v=>+v.toFixed(3));
    const lines=records[id].lines;
    const part={x,y,width:10,height:10,angle:0,lines,transfer:lines.length>1};
    const anchor={parts:[part],method:main[id]?'3.0-c main':'3.0-c Pinggu inset',
      label:[x+8,y-11,x+35,y+1]};
    // Keep the original line contacts. The planning sheet shows a long
    // connector to line 6 at Tongzhou, with no intervening operating stop.
    if(part.transfer) {
      const old=anchors[id]?.parts[0];
      const [u,v]=old?[old.x,old.y]:[knot[0]+cropOrigin[0],knot[1]];
      Object.assign(part,{x:(x+u)/2,y:(y+v)/2,width:+(Math.hypot(x-u,y-v)+11).toFixed(2),height:11,
        angle:+(Math.atan2(y-v,x-u)*180/Math.PI).toFixed(2)});
      anchor.contacts={[lines[0]]:[u,v],'22':[x,y]};
    }
    anchors[id]=anchor;
  }
  return {date:'2026-12-26',source:'amap-22.json',sha256:await sha256(source),planFiles,transform,controls};
}

export async function planRaster(transform,kind='plain') {
  const file=fileURLToPath(review('plan-'+kind+'.jpg'));
  if(await sha256(file)!==planFiles[kind])throw new Error('Unexpected Beijing 3.0-c reference');
  const panel={left:4977,top:2940,width:540,height:825};
  const [left,top]=locate([panel.left,panel.top],transform).map(Math.round);
  const input=await sharp(file).extract(panel).resize(Math.round(panel.width*transform.scale)).png().toBuffer();
  const stride=mapWidth+cropOrigin[0];
  const image=sharp(file).extend({right:stride-width,background:'#fff'}).composite([{input,left,top}]);
  if(kind==='map')return image.png().toBuffer();
  const rgb=await sharp(await image.png().toBuffer()).removeAlpha().raw().toBuffer();
  if(rgb.length!==stride*height*3)throw new Error('Unexpected planning raster');
  return {rgb,width:stride};
}
