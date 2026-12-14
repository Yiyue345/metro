import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const read = async name => JSON.parse(await readFile(new URL(name, import.meta.url), 'utf8'));

// Fit the ink bounds of the whole label while retaining the typeface's spacing.
function lettering(text, glyphs, [x, y, width, height], outlined) {
  let advance = 0;
  let left = Infinity, bottom = Infinity, right = -Infinity, top = -Infinity;
  const paths = [];
  for (const char of text) {
    const { bounds, d, advance: step } = glyphs[char];
    if (bounds) {
      left = Math.min(left, advance + bounds[0]);
      bottom = Math.min(bottom, bounds[1]);
      right = Math.max(right, advance + bounds[2]);
      top = Math.max(top, bounds[3]);
      paths.push('<path transform="translate(' + advance + ' 0)" d="' + d + '"/>');
    }
    advance += step;
  }
  const scale = Math.min(width / (right - left), height / (top - bottom));
  const dx = x + width / 2 - (left + right) * scale / 2;
  const dy = y + height / 2 + (bottom + top) * scale / 2;
  const stroke = outlined ? ' stroke="#342e2b" stroke-width="75" stroke-linejoin="round" paint-order="stroke fill"' : '';
  return '<g transform="translate(' + dx + ' ' + dy + ') scale(' + scale + ' ' + -scale + ')"' + stroke + '>' + paths.join('') + '</g>';
}

export async function generateLineBadges() {
  const [research, glyphs] = await Promise.all([read('line-sign-research.json'), read('line-sign-glyphs.json')]);
  for (const {id, name, background, foreground, outline} of research.lines) {
    const double = id === '10' || id === '11';
    const width = double ? 53 : 44;
    const label = (text, box) => lettering(text, glyphs, box, outline);
    let content;
    if (id === 'jinjing') {
      content = label('津静线', [4, 2, 36, 10]) + label('JINJING Line', [2, 14, 40, 7]);
    } else if (id === 'z4') {
      content = label('Z4', [4, 3, 36, 17]);
    } else {
      const split = double ? 27 : 18;
      content = label(id, [2, 3, split - 2, 17])
        + label('号线', [split, 2, width - split - 2, 10])
        + label('Line ' + id, [split, 14, width - split - 2, 7]);
    }
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="23" viewBox="0 0 ' + width + ' 23" role="img" aria-label="' + name + '">\n'
      + '<rect width="' + width + '" height="23" rx="1.5" fill="' + background + '"/>\n'
      + '<g fill="' + foreground + '">' + content + '</g>\n</svg>\n';
    await writeFile(new URL('../public/lines/' + id + '.svg', import.meta.url), svg);
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) await generateLineBadges();
