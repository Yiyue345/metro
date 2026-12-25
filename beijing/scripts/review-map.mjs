import { planRaster } from './pinggu.mjs';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readPath, sampleCurve } from './curves.mjs';
import { bandWeight, outlineDistance } from './station-routes.mjs';
import {
  cropOrigin, data, distance, plain, map, raster, read, review, script, sharp, write, unlocate,
} from './reference.mjs';

const areas = {
  core:[2290,1710,1020,960], north:[1700,55,1550,1500], northwest:[1410,1120,1130,760],
  east:[3725,1970,900,660], west:[1350,1990,675,395], southwest:[625,2540,1840,990],
  south:[2280,2880,600,930], 'capital-airport':[2860,1090,1070,930],
  'daxing-main':[2500,2490,380,1510], 'xijiao':[1850,1620,485,200], t1:[3290,2825,400,595],
};
const toSource=([x,y])=>[x+cropOrigin[0],y+cropOrigin[1]];
const sourceD=paths=>paths.map(d=>'<path d="'+d+'"/>').join('');
const buf=s=>Buffer.from(s);
const svg=(w,h,content)=>buf('<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'">'+content+'</svg>');

export async function auditRoutes() {
  const routes=await read(data('route-paths.json'));
  const records=await read(script('route-review.json'));
  const anchors=await read(script('station-anchors.json'));
  const registration=await read(script('registration-review.json'));
  const raw=await raster();
  raw.plan=await planRaster(registration.pinggu);
  const {color}=bandWeight(raw);
  const reports=[];
  for(const line of routes) {
    const reviews=records.filter(r=>r.line===line.id);
    for(const [index,path] of line.paths.entries()) {
      const record=reviews[index], curves=readPath(path);
      let cursor=0;
      for(const [i,count] of record.segments.entries()) {
        const names=record.stops.slice(i,i+2);
        const points=curves.slice(cursor,cursor+count).flatMap(c=>sampleCurve(c,1.7)).map(toSource);
        cursor+=count;
        const shapes=names.flatMap(name=>anchors[name].parts);
        const sourcePoints=points.map(p=>p[1]>=4000?unlocate(p,registration.inset.transform):p);
        let supported=0,total=0,run=0,longest=0,miss,geographicSamples=0;
        for(const [j,p] of sourcePoints.entries()) {
          if(line.id==='daxing-airport'&&points[j][1]>=4000&&points[j][1]<registration.inset.insetStart[1]){
            geographicSamples++;
            run=0;
            continue;
          }
          if(shapes.some(shape=>outlineDistance(points[j],shape)<7)) continue;
          const a=sourcePoints[Math.max(0,j-1)],b=sourcePoints[Math.min(points.length-1,j+1)];
          const d=distance(a,b)||1, dx=(a[1]-b[1])/d,dy=(b[0]-a[0])/d;
          total++;
          if([-5,-3,-1,0,1,3,5].some(offset=>color(p[0]+dx*offset,p[1]+dy*offset,line.id)>.23)) {
            supported++;run=0;
          } else {
            run++;
            if(run>longest){longest=run;miss=points[j].map(Math.round);}
          }
        }
        reports.push({line:line.id,from:names[0],to:names[1],supported,total,longest,miss,...(geographicSamples?{geographicSamples}:{})});
      }
    }
  }
  const weak=reports.filter(r=>r.total&&r.supported/r.total<.90&&r.longest>=7);
  await write(script('route-coverage-review.json'),{sample:'1.7 px, transverse color search ±5 px, station outer edge +7 px omitted',weak,intervals:reports});
  return {weak,reports};
}

export async function makeOverlays() {
  const routes=await read(data('route-paths.json'));
  const stations=await read(data('station-symbols.json'));
  const marks=Object.values(stations).flatMap(s=>s.parts).map(part=>
    '<rect x="'+(part.x-part.width/2)+'" y="'+(part.y-part.height/2)+'" width="'+part.width+'" height="'+part.height+'" rx="'+part.height/2+
    '" transform="rotate('+part.angle+' '+part.x+' '+part.y+')" />').join('');
  const connections=Object.values(stations).flatMap(s=>s.connections??[]).map(c=>
    '<polyline points="'+(c.points??(c.x1+','+c.y1+' '+c.x2+','+c.y2))+'"/>').join('');
  const content=sourceD(routes.flatMap(l=>l.paths));
  const style='fill="none" stroke="#581dff" stroke-opacity=".86" stroke-width="1.7"';
  const plot=(dx,dy)=>'<g '+style+' transform="translate('+dx+' '+dy+')">' +content+'<g stroke="#0059e3" stroke-width="1.25" stroke-dasharray="2 2">'+connections+'</g><g stroke="#0059e3" stroke-width="1.25">'+marks+'</g></g>';
  const [ox,oy]=cropOrigin;
  const registration=await read(script('registration-review.json'));
  await Promise.all(Object.entries(areas).map(async ([key,[left,top,width,height]])=>{
    const base=await sharp(plain).extract({left,top,width,height}).png().toBuffer();
    await sharp(base).composite([{input:svg(width,height,plot(ox-left,oy-top))}]).png().toFile(fileURLToPath(review('overlay-'+key+'.png')));
  }));
  const mapMeta=(await read(data('source-meta.json'))).canvas;
  const {scale,offset}=registration.inset.transform;
  const dax=routes.find(l=>l.id==='daxing-airport').paths;
  const insetBox=[310,1648,120,174];
  const [left,top,width,height]=insetBox;
  const insetImage=await sharp(plain).extract({left,top,width,height}).png().toBuffer();
  const insetOverlay='<g fill="none" stroke="#581dff" stroke-width="5" transform="translate('+((ox-offset[0])/scale-left)+' '+((oy-offset[1])/scale-top)+') scale('+(1/scale)+')">'+sourceD(dax)+'</g>';
  const insetClose=await sharp(insetImage).composite([{input:svg(width,height,insetOverlay)}]).png().toBuffer();
  await writeFile(review('overlay-daxing-inset.png'),insetClose);
  const east=await planRaster(registration.pinggu,'map');
  const original=await sharp(map).extract({left:ox,top:oy,width:4050,height:4000}).png().toBuffer();
  const main=await sharp(east).extract({left:ox,top:oy,width:mapMeta.width,height:4000})
    .composite([{input:original,left:0,top:0}]).png().toBuffer();
  const full=await sharp(main).extend({top:0,left:0,right:0,bottom:mapMeta.height-4000,background:'#f9f9f9'}).png().toBuffer();
  const all=await sharp(full).composite([{input:svg(mapMeta.width,mapMeta.height,plot(0,0))}]).png().toBuffer();
  await sharp(all).resize({width:1760}).png().toBuffer().then(v=>writeFile(review('overlay-full.png'),v));
}

export { areas };

if(globalThis.process?.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const report=await auditRoutes();
  await makeOverlays();
  console.log(JSON.stringify({intervals:report.reports.length,weak:report.weak.length}));
}
