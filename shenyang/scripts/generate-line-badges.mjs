import { readFileSync, writeFileSync } from 'node:fs';

const { lines } = JSON.parse(readFileSync(new URL('line-sign-research.json', import.meta.url), 'utf8'));
for (const [id, {color, digit}] of Object.entries(lines)) {
  const path = new URL(`../public/lines/${id}.svg`, import.meta.url);
  // Keep the four original local vectors intact.
  if (!digit) {
    if (!readFileSync(path, 'utf8').includes(color)) throw new Error('Check original badge '+id);
    continue;
  }
  writeFileSync(path, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 136 136">
  <circle cx="68" cy="68" r="68" fill="${color}"/>
  <path fill="white" d="${digit}"/>
</svg>
`);
}
