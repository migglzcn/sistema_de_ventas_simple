'use strict';
const fs=require('node:fs'),path=require('node:path');
const {execFileSync}=require('node:child_process');
const {createHash}=require('node:crypto');
const version=require('../package.json').devDependencies.electron;

function engine(){
  const choices=[
    process.env.CRM_ELECTRON,
    process.env.CRM_RUNTIME&&path.join(process.env.CRM_RUNTIME,'electron.exe'),
    path.resolve(__dirname,'../node_modules/electron/dist/electron.exe'),
    path.resolve(__dirname,'../../.build/electron431/electron.exe')
  ];
  for(const exe of choices) if(exe && fs.existsSync(exe))return exe;
  const cache=path.join(process.env.LOCALAPPDATA||'','electron','Cache');
  const archive='electron-v'+version+'-win32-x64.zip';
  if(version==='43.1.0'&&fs.existsSync(cache)){
    const source=fs.readdirSync(cache).map(dir=>path.join(cache,dir,archive)).find(p=>fs.existsSync(p));
    if(source){
      const known='a07dc1e3d5e589593d37e3b19d1b373e02bb58270e2eb0d6633eee0198ad09f0';
      if(createHash('sha256').update(fs.readFileSync(source)).digest('hex')!==known)throw Error('El archivo en caché no corresponde al motor utilizado.');
      const target=path.dirname(choices.at(-1));
      fs.mkdirSync(target,{recursive:true});
      execFileSync('tar.exe',['-xf',source,'-C',target],{stdio:'inherit',windowsHide:true});
      return path.join(target,'electron.exe');
    }
  }
  throw Error('Falta Electron '+version+'. Instala las dependencias con npm install.');
}
module.exports=engine;

