import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const colors = JSON.parse(readFileSync(new URL('data/line-colors.json', root), 'utf8'));
const directory = new URL('public/lines/', root);
mkdirSync(directory, { recursive: true });

// The October opening map uses short colored strips with a number and 号线
// (or 阳逻线). The five auxiliary badges follow the supplied November sheet.
const textLabels = { 21: '阳逻线', chedu: '车都T1', l1: '光谷L1', l2: '光谷L2', l3: '光谷L3', skyrail: '光谷空轨' };
const signColors = {
  1: '#00509a', 2: '#ca2e86', 3: '#b19048', 4: '#68ad20', 5: '#943635',
  6: '#00653e', 7: '#d84d25', 8: '#607d90', 11: '#bb8c18', 12: '#0068cf',
  16: '#a42d48', 19: '#00836f', 21: '#9e145a',
  chedu: '#c9581a', l1: '#766085', l2: '#2f886e', l3: '#2477a7', skyrail: '#087f9f',
};
const research = {};
for (const id of Object.keys(colors)) {
  const text = textLabels[id];
  const width = text ? (id === 'skyrail' ? 98 : 86) : 60;
  const center = width / 2;
  const wording = text
    ? `<text x="${center}" y="28" font-size="23" text-anchor="middle">${text}</text>`
    : `<text x="${id.length === 2 ? 5 : 9}" y="28" font-size="27">${id}</text><text x="${id.length === 2 ? 35 : 28}" y="25" font-size="${id.length === 2 ? 11 : 13}">号线</text>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="38" viewBox="0 0 ${width} 38" aria-label="${text ?? id + '号线'}">
  <rect width="${width}" height="38" rx="5" fill="${signColors[id]}"/>
  <g fill="#fff" font-family="Arial, Microsoft YaHei, sans-serif" font-weight="700">${wording}</g>
</svg>
`;
  writeFileSync(new URL(`${id}.svg`, directory), svg);
  research[id] = {
    source: /^\d+$/.test(id)
      ? 'https://3g.wuhan.gov.cn/hdjl/rdhy/202610/W020261028642603755817.jpg'
      : '武汉地铁3.0-a运营版（至2026年11月）纯色底.jpg',
    method: 'Local SVG reconstruction of the named color-strip variant',
    color: signColors[id],
    label: text ?? id + '号线',
    size: [width, 38],
  };
}
writeFileSync(new URL('scripts/line-sign-research.json', root), `${JSON.stringify(research, null, 2)}\n`);
