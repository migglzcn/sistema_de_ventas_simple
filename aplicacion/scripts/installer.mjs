import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const dir=path.dirname(fileURLToPath(import.meta.url));
process.chdir(dir);
const version=JSON.parse(fs.readFileSync('../package.json','utf8')).version;
const build=path.resolve('../../.build'),stage=path.join(build,'windows'),delivery=path.resolve('../../entrega');
const result=path.join(delivery,'Instalar CRM de Ventas.exe');
fs.mkdirSync(delivery,{recursive:true});
const all=fs.readdirSync(stage,{recursive:true}).filter(f=>!f.endsWith('.log') && fs.statSync(path.join(stage,f)).isFile());
const kb=Math.ceil(all.map(f=>fs.statSync(path.join(stage,f)).size).reduce((n,a)=>n+a,0)/1024);
const clean=path.join(build,'uninstall-files.nsh');
if(all.some(s=>!/^[- ._a-z0-9\\]+$/i.test(s)||s.includes('..')))throw Error('Revisa los nombres de distribución.');
fs.writeFileSync(clean,all.map(f=>'  Delete "$INSTDIR\\'+f+'"').join('\r\n'));
const cache=path.join(process.env.LOCALAPPDATA,'electron-builder/Cache');
let nsis=process.env.MAKENSIS;
if(!nsis && fs.existsSync(cache)){
  const base=fs.readdirSync(cache).find(f=>/^nsis-3\./.test(f));
  if(base) {
    const folder=path.join(cache,base);
    const exe=fs.readdirSync(folder,{recursive:true}).find(f=>/\\bin\\makensis.exe$/i.test(f));
    if(exe) nsis=path.join(folder,exe);
  }
}
execFileSync(nsis||'makensis.exe',['/INPUTCHARSET','UTF8','/V3','/DVERSION='+version,'/DSTAGE='+stage,'/DRESULT='+result,'/DKILOBYTES='+kb,'/DCLEANLIST='+clean,'instalar.nsi'],{stdio:'inherit'});
console.log('Instalador listo: '+result);

