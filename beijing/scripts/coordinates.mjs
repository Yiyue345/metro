const round = (n,d) => +n.toFixed(d);
const rad = Math.PI/180;

function toGCJ({ lat, lon }) {
  const x=lon-105, y=lat-35, a=6378245, ee=.00669342162296594323;
  const sin=(n)=>Math.sin(n*Math.PI);
  const wave=(20*sin(6*x)+20*sin(2*x))*2/3;
  let dy=-100+2*x+3*y+.2*y*y+.1*x*y+.2*Math.sqrt(Math.abs(x));
  dy+=wave+(20*sin(y)+40*sin(y/3)+160*sin(y/12)+320*sin(y/30))*2/3;
  let dx=300+x+2*y+.1*x*x+.1*x*y+.1*Math.sqrt(Math.abs(x));
  dx+=wave+(20*sin(x)+40*sin(x/3)+150*sin(x/12)+300*sin(x/30))*2/3;
  const magic=1-ee*Math.sin(lat*rad)**2;
  return { lat:lat+dy*magic**1.5/(a*(1-ee)*rad),lon:lon+dx*Math.sqrt(magic)/(a*Math.cos(lat*rad)*rad) };
}

export function wgs84(value, [west,south,east,north]=[115.6,39.25,117.5,41.1]) {
  const [lon,lat]=value.split(',').map(Number);
  if (lon<west || lon>east || lat<south || lat>north || !Number.isFinite(lon+lat))
    throw new Error('Invalid GCJ-02 point: '+value);
  const target={lat,lon};
  for(let i=0;i<12;i++){
    const forward=toGCJ(target);
    target.lat+=lat-forward.lat;
    target.lon+=lon-forward.lon;
  }
  return {lat:round(target.lat,7),lon:round(target.lon,7)};
}

export function meters(a,b) {
  const h=Math.sin((a.lat-b.lat)*rad/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin((a.lon-b.lon)*rad/2)**2;
  return 12742000*Math.asin(Math.sqrt(h));
}

