const fs=require('fs'),read=n=>require('../beijing/data/'+n+'.json'),anchors=require('../beijing/scripts/station-anchors.json'),before=require('./pre-nls.json');
const stations=[...read('operating-stations'),...read('planned-stations')],english=read('station-english'),trans=read('transport-transfers');
(async()=>{const {placeLabels,boxesFor,labelGap}=await import('../beijing/scripts/layout-labels.mjs');
const {positions:p,scores:s}=placeLabels(stations,read('station-symbols'),anchors,english,read('route-paths'),trans,read("source-meta").canvas.height,{}, {prioritizeProximity:true});
fs.writeFileSync('output/temp-pos.json',JSON.stringify(p));
for(let l of [before,p]){
const a=[];let gap=1e3,max=0,far=0,ambiguity=0;
for(const t of stations){
const k=t.id,b=boxesFor(t,l[k],english[k],trans[k]?.length??0),[x,y,r,d]=b[0],dist=v=>Math.hypot(Math.max(x-v.x,0,v.x-r),Math.max(y-v.y,0,v.y-d)),own=dist(t),other=Math.min(...stations.filter(v=>v!==t).map(dist));
for(let u of a)if(Math.abs(u.x-t.x)<260&&Math.abs(u.y-t.y)<200){let g=labelGap(b,u.b);if(g<5&&l===p)console.log(k,u.k,g.toFixed(1));gap=Math.min(g,gap)}
a.push({...t,b,k});max=Math.max(max,own);if(own>22)far++;if(other<=own+1)ambiguity++;
if(l===p&&(other<=own+1||own>22||k==='南礼士路'||k==='复兴门')) console.log(k,own.toFixed(1),other.toFixed(1),l[k].x,l[k].y,l[k].fontSize)
}console.log({gap,max,far,ambiguity,changed:Object.keys(l).filter(k=>JSON.stringify(l[k])!==JSON.stringify(before[k])).length})}
})();

