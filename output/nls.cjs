const {chromium}=require('C:/Users/MR/AppData/Local/npm-cache/_npx/31e32ef8478fbf80/node_modules/playwright-core');
const {spawn}=require('node:child_process');
const assert=require('node:assert/strict');
(async()=>{
const server=spawn('python',['-m','http.server','4387','--bind','127.0.0.1','--directory','shenzhen/dist'],{windowsHide:true,stdio:'ignore'});
let browser;
try{
browser=await chromium.launch({channel:'msedge',headless:true});
const page=await browser.newPage({viewport:{width:1350,height:820}});
for(const [city,box,w,h] of [['beijing','1790 2075 440 265',1320,795],['beijing','1700 1900 365 205',1095,615],['beijing','1950 1710 380 170',1140,510]]){
await page.goto('http://127.0.0.1:4387/'+city+'/',{waitUntil:'domcontentloaded'});
await page.locator("#geographic-diagram").waitFor({state:"attached",timeout:5000});await page.evaluate(([box,w,h])=>{
const svg=(document.querySelector('#geographic-diagram') ?? document.querySelector('#metro-diagram-source').content.firstElementChild).cloneNode(true);
document.body.replaceChildren(svg);
svg.setAttribute('viewBox',box);svg.style.cssText='position:fixed!important;left:0;top:0;width:'+w+'px!important;height:'+h+'px!important;transform:none!important;background:white';
},[box,w,h]);
if(box.startsWith('1790'))console.log(await page.evaluate(async stations=>{
await document.fonts.ready;
const s=document.querySelector('#geographic-diagram');
let labels=[],centers=[],bad=[],pairs=[],far=[],hits=[];
for(const g of s.querySelectorAll('.station-label-group')){
const n=g.dataset.label, b=g.querySelector('tspan').getBBox(),d=t=>Math.hypot(Math.max(b.x-t.x,0,t.x-b.x-b.width),Math.max(b.y-t.y,0,t.y-b.y-b.height)),self=stations.find(t=>t.id===n),other=stations.filter(t=>t!==self).sort((a,b)=>d(a)-d(b))[0];
const dc=t=>Math.hypot(b.x+b.width/2-t.x,b.y+b.height/2-t.y);if(stations.some(t=>dc(t)<dc(self)))centers.push(n);if(d(other)<=d(self)+1)bad.push([n,other.id,d(self),d(other)]);
if(d(self)>26)far.push(n);
for(const el of g.querySelectorAll('tspan,svg')){
const a=el.getBoundingClientRect();
for(const [k,r] of labels)if(k!==n&&a.x<r.x+r.width&&a.x+a.width>r.x&&a.y<r.y+r.height&&a.y+a.height>r.y)pairs.push([k,n]);
labels.push([n,a]);
}
}
return {bad,centers,far,pairs: pairs.slice(0,8),total:labels.length}
},[...require('../beijing/data/operating-stations.json'),...require('../beijing/data/planned-stations.json')]));
await page.screenshot({path:'output/'+box.split(' ')[1]+'.png',clip:{x:0,y:0,width:w,height:h}});
}
}finally{await browser?.close();server.kill()}
})();

