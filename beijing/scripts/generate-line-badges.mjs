import { mkdir, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { read, script } from './reference.mjs';

export async function generateLineBadges() {
  const output=new URL('../public/lines/',import.meta.url);
  await mkdir(output,{recursive:true});
  const source=await read(script('line-sign-research.json'));
  const glyphs=await read(script('line-sign-glyphs.json'));
  for(const line of source.lines) {
    const {id,name,width,height,foreground,background}=line;
    const body=glyphs[id];
    if(!body||/<text\b|<image\b/.test(body))throw new Error('Missing local outline '+id);
    const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'" viewBox="0 0 '+width+' '+height+
      '" role="img" aria-label="'+name+'"><title>'+name+'</title><rect width="'+width+'" height="'+height+'" rx="5" fill="'+background+'"/><g fill="'+foreground+'">'+body+'</g></svg>\n';
    await writeFile(new URL(id+'.svg',output),svg);
  }
}

if(globalThis.process?.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)await generateLineBadges();
