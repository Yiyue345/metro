import { createRequire } from 'node:module';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const require = createRequire(new URL('../../shenzhen/package.json', import.meta.url));
export const sharp = require('sharp');
export const script = name => new URL(name, import.meta.url);
export const data = name => new URL('../data/' + name, import.meta.url);
export const review = name => new URL('../../output/playwright/beijing/' + name, import.meta.url);
export const plain = fileURLToPath(review('source-plain.jpg'));
export const map = fileURLToPath(review('source-map.jpg'));
export const read = async url => JSON.parse(await readFile(url, 'utf8'));
export const write = (url, value) => writeFile(url, JSON.stringify(value, null, 2) + '\n', 'utf8');
export const sha256 = async url => createHash('sha256').update(await readFile(url)).digest('hex');
export const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const quantile = (values, q) => [...values].sort((a,b) => a-b)[Math.floor((values.length-1)*q)];
export const width = 5600;
export const height = 4000;
export const cropOrigin = [660, 0];
export const mapWidth = 5600;

export const ids = {
  '1号线八通线': '1', '4号线大兴线': '4', 'S1线': 's1', '昌平线': 'changping',
  '房山线': 'fangshan', '燕房线': 'yanfang', '亦庄线': 'yizhuang', '西郊线': 'xijiao',
  '首都机场线': 'capital-airport', '大兴机场线': 'daxing-airport', '亦庄T1线': 't1',
};
export const lineId = name => ids[name] ?? name.replace(/号线$/, '');
export const colors = {
  '1': '#c23931', '2': '#006198', '3': '#e70034', '4': '#008d9e', '5': '#a72180',
  '6': '#d29600', '7': '#fac670', '8': '#019a6b', '9': '#8ec21f', '10': '#009bc1',
  '11': '#ed7769', '12': '#c66b00', '13': '#f9e701', '14': '#d7a8a2', '15': '#69357d',
  '16': '#77a22c', '17': '#00a8a9', '18': '#5754a3', '19': '#d6abbf', '22': '#ea6183',
  s1: '#b35a20', changping: '#df80b3', fangshan: '#e96020', yanfang: '#e96020',
  yizhuang: '#ea0078', xijiao: '#e80038', 'capital-airport': '#a49cbb',
  'daxing-airport': '#0048a0', t1: '#eb002a',
};
export const palette = Object.fromEntries(Object.entries(colors).map(([id, hex]) => [id,
  [...Buffer.from(id==='22'?'f6bfc9':hex.slice(1),'hex')]]));
export const difference = (a, b) => (a[0]-b[0])**2 + (a[1]-b[1])**2 + (a[2]-b[2])**2;
export const project = ([lon,lat]) => [lon, -Math.asinh(Math.tan(lat*Math.PI/180))*180/Math.PI];
export const unproject = ([x,y]) => [x, Math.atan(Math.sinh(-y*Math.PI/180))*180/Math.PI];
export const locate = (point, transform) => point.map((v, axis) => v * transform.scale + transform.offset[axis]);
export const unlocate = (point, transform) => point.map((v, axis) => (v-transform.offset[axis])/transform.scale);

export function fit(controls) {
  const mean = key => [0,1].map(axis => controls.reduce((sum,p) => sum+p[key][axis],0)/controls.length);
  const source = mean('source');
  const target = mean('target');
  let numerator = 0, denominator = 0;
  for (const control of controls) for (let axis=0;axis<2;axis++) {
    const delta = control.source[axis]-source[axis];
    numerator += delta*(control.target[axis]-target[axis]);
    denominator += delta**2;
  }
  const scale = numerator/denominator;
  if (!(scale>0)) throw new Error('Invalid control-point scale');
  return {scale, offset: target.map((v, axis) => v-source[axis]*scale)};
}

export async function raster() {
  const {data: rgb, info} = await sharp(plain).removeAlpha().raw().toBuffer({resolveWithObject:true});
  if (info.width!==width || info.height!==height || info.channels!==3) throw new Error('Unexpected raster dimensions');
  const bright = new Uint8Array(width*height);
  const dark = new Uint8Array(width*height);
  for(let i=0;i<bright.length;i++) {
    const r=rgb[i*3],g=rgb[i*3+1],b=rgb[i*3+2];
    bright[i] = Math.min(r,g,b)>215;
    dark[i] = Math.max(r,g,b)<136 && Math.max(r,g,b)-Math.min(r,g,b)<40;
  }
  return {rgb, bright, dark};
}

export function colorAt(image, x, y) {
  const i=(Math.round(y)*width+Math.round(x))*3;
  return [image.rgb[i],image.rgb[i+1],image.rgb[i+2]];
}
