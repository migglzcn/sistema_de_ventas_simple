import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const require=createRequire(import.meta.url);
let sharp;
try{sharp=require('sharp');}catch{sharp=require(path.join(process.env.USERPROFILE,'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/sharp'));}
const dest=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../desktop/ventas.ico');
// Pictograma de recibo exclusivamente para los accesos de Windows.
const svg=Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
<defs><linearGradient id="b" x1="0" y1="0" x2="0.7" y2="1">
<stop stop-color="#3d8dff"/><stop offset="1" stop-color="#0848c6"/></linearGradient></defs>
<rect x="8" y="8" width="240" height="240" rx="53" fill="url(#b)"/>
<path d="M61 62Q61 46 77 46H179Q195 46 195 62V209L172 193 150 209 128 193 106 209 84 193 61 209Z" fill="white"/>
<path d="M89 83H167M89 115H117M89 151H115" stroke="#2263d9" stroke-width="13" stroke-linecap="round"/>
<path d="M140 136L151 147 174 121" fill="none" stroke="#03a694" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`);
const sizes=[16,24,32,48,64,128,256],images=[];
const head=Buffer.alloc(6+16*sizes.length);
head.writeUInt16LE(1,2);head.writeUInt16LE(sizes.length,4);
let pos=head.length;
for(const [i,size] of sizes.entries()){
  const png=await sharp(svg,{density:200}).resize(size,size).png().toBuffer();
  const n=6+16*i;
  head[n]=head[n+1]=size%256;head.writeUInt16LE(1,n+4);head.writeUInt16LE(32,n+6);
  head.writeUInt32LE(png.length,n+8);head.writeUInt32LE(pos,n+12);
  images.push(png);pos+=png.length;
}
fs.writeFileSync(dest,Buffer.concat([head,...images]));

