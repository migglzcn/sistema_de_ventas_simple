import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import engine from './engine.cjs';

const project=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
process.chdir(project);
const app=JSON.parse(fs.readFileSync('package.json','utf8'));
const runtime=path.resolve(process.argv[2]||path.dirname(engine()));
const stage=path.resolve(process.argv[3]||'../.build/windows');
const binary=path.join(stage,'CRM de Ventas.exe');
const version=fs.readFileSync(path.join(runtime,'version'),'utf8').trim();
console.log('Electron '+version+' / CRM de Ventas '+app.version);
if(version!==app.devDependencies.electron)throw Error('El motor no coincide con la versión fijada en package.json.');
if(!fs.existsSync(path.join(runtime,'electron.exe')))throw Error('No se encontró el motor de escritorio.');
if(!fs.existsSync('desktop/ventas.ico'))execFileSync(process.execPath,['scripts/icon.mjs']);
fs.mkdirSync(stage,{recursive:true});
for(const item of fs.readdirSync(runtime,{withFileTypes:true})){
  if(!item.isFile() || item.name==='electron.exe')continue;
  const dest=path.join(stage,item.name);
  if(!fs.existsSync(dest)||fs.statSync(dest).size!==fs.statSync(path.join(runtime,item.name)).size)
    fs.copyFileSync(path.join(runtime,item.name),dest);
}
fs.mkdirSync(path.join(stage,'locales'),{recursive:true});
for(const lang of ['en-US','es','es-419']) fs.copyFileSync(path.join(runtime,'locales',lang+'.pak'),path.join(stage,'locales',lang+'.pak'));
const releaseStamp=path.resolve(stage,'../windows-version.txt');
const stamp=version+'-'+app.version+'-'+digest(fs.readFileSync('desktop/ventas.ico'));
if(!fs.existsSync(binary) || !fs.existsSync(releaseStamp) || fs.readFileSync(releaseStamp,'utf8')!==stamp || process.env.VENTAS_REBUILD_EXE==='1'){
  fs.copyFileSync(path.join(runtime,'electron.exe'),binary);
  execFileSync('python',['scripts/resources.py',binary,app.version],{stdio:'inherit'});
  fs.writeFileSync(releaseStamp,stamp);
}

// Archivo ASAR sin compresión. Los programas de datos y presentación se distribuyen juntos.
function digest(content){return createHash('sha256').update(content).digest('hex');}
function makeArchive(files){
  const tree={files:{}},chunks=[];
  let pos=0;
  for(const [name,content] of files){
    const data=Buffer.from(content);
    const levels=name.split('/'),file=levels.pop();
    let parent=tree;
    for(const key of levels){parent.files[key]??={files:{}};parent=parent.files[key];}
    const blockSize=4194304,blocks=[];
    for(let i=0;i<data.length;i+=blockSize)blocks.push(digest(data.subarray(i,i+blockSize)));
    parent.files[file]={size:data.length,offset:String(pos),integrity:{algorithm:'SHA256',hash:digest(data),blockSize,blocks}};
    pos+=data.length;chunks.push(data);
  }
  const json=Buffer.from(JSON.stringify(tree)),aligned=Math.ceil(json.length/4)*4;
  const header=Buffer.alloc(16+aligned);
  header.writeUInt32LE(4,0);header.writeUInt32LE(aligned+8,4);header.writeUInt32LE(aligned+4,8);header.writeUInt32LE(json.length,12);json.copy(header,16);
  return Buffer.concat([header,...chunks]);
}
const files=[['package.json',JSON.stringify({name:app.name,productName:app.productName,version:app.version,main:app.main,private:true})]];
for(const sub of ['core','desktop','dist']){
  for(const name of fs.readdirSync(sub).sort()){
    if(name==='app.css' || !/\.(sql|cjs|ico|js|css|html)$/.test(name))continue;
    files.push([sub+'/'+name,fs.readFileSync(path.join(sub,name))]);
  }
}
files.push(['node_modules/fflate/index.js',fs.readFileSync('node_modules/fflate/lib/browser.cjs')]);
const archive=makeArchive(files);
fs.mkdirSync(path.join(stage,'resources'),{recursive:true});
fs.writeFileSync(path.join(stage,'resources/app.asar'),archive);
fs.copyFileSync('dist/LICENCIAS.txt',path.join(stage,'LICENCIAS.txt'));
console.log('Paquete de '+files.length+' archivos en '+stage);

