const {chromium}=require('C:/Users/MR/AppData/Local/npm-cache/_npx/31e32ef8478fbf80/node_modules/playwright-core');
const {spawn}=require('node:child_process');
const assert=require('node:assert/strict');
(async()=>{
const server=spawn('python',['-m','http.server','4387','--bind','127.0.0.1','--directory','shenzhen/dist'],{windowsHide:true,stdio:'ignore'});
let browser;
try{
browser=await chromium.launch({channel:'msedge',headless:true});
const page=await browser.newPage({viewport:{width:1350,height:820}});
for(const [city,box,w,h] of [['beijing','980 2030 185 110',925,550],['tianjin','708 1445 52 46',312,276],['tianjin','708 1500 52 46',312,276],['tianjin','708 1645 52 46',312,276]]){
await page.goto('http://127.0.0.1:4387/'+city+'/',{waitUntil:'domcontentloaded'});
await page.locator("#geographic-diagram").waitFor({state:"attached",timeout:5000});await page.evaluate(([box,w,h])=>{
const svg=(document.querySelector('#geographic-diagram') ?? document.querySelector('#metro-diagram-source').content.firstElementChild).cloneNode(true);
document.body.replaceChildren(svg);
svg.setAttribute('viewBox',box);svg.style.cssText='position:fixed!important;left:0;top:0;width:'+w+'px!important;height:'+h+'px!important;transform:none!important;background:white';
},[box,w,h]);
await page.screenshot({path:'output/'+box.split(' ')[1]+'.png',clip:{x:0,y:0,width:w,height:h}});
}
}finally{await browser?.close();server.kill()}
})();

