'use strict';
const path=require('node:path');
const fs=require('node:fs');
const {randomUUID}=require('node:crypto');
const {LocalData,inspect,samePath}=require('./backups.cjs');
const {localDate,check}=require('./rules.cjs');

function mayRecover(error,dir){
  const file=path.join(dir,'ventas.sqlite');
  try{
    if(!fs.statSync(file).isFile())return false;
    // Nunca sustituir una base en uso o de otra versión.
    if(['-journal','-wal','-shm'].some(s=>fs.existsSync(file+s)))return false;
    return error?.errcode===11||error?.errcode===26||error?.name==='DamagedStore';
  }catch{return false;}
}
function openChecked(dir){
  const file=path.join(dir,'ventas.sqlite');
  if(fs.existsSync(file) && !fs.statSync(file).size){
    const error=new Error('El archivo de ventas está vacío.');
    error.name='DamagedStore';throw error;
  }
  const live=new LocalData(dir);
  try{
    if(live.store.get('PRAGMA quick_check').quick_check!=='ok'){
      const error=new Error('La verificación de la base no fue satisfactoria.');
      error.name='DamagedStore';throw error;
    }
    return live;
  }catch(e){live.store.close();throw e;}
}
function activateRecovery(dir,source,problem){
  const file=path.join(dir,'ventas.sqlite');
  check(mayRecover(problem,dir)&&!samePath(file,source),'No es posible reemplazar el archivo actual.');
  const staged=path.join(dir,'recuperacion-'+randomUUID()+'.tmp');
  const copies=path.join(dir,'respaldos');
  const old=path.join(copies,'original-'+localDate()+'-'+Date.now()+'.dañado');
  try{
    fs.copyFileSync(source,staged,fs.constants.COPYFILE_EXCL);
    inspect(staged);
    fs.mkdirSync(copies,{recursive:true});
    fs.copyFileSync(file,old,fs.constants.COPYFILE_EXCL);
    fs.renameSync(staged,file);
    try {
      const live=openChecked(dir);
      live.initialChanges=-1;
      return live;
    } catch(e){
      fs.copyFileSync(old,file);
      throw e;
    }
  } finally {fs.rmSync(staged,{force:true});}
}
module.exports={openChecked,activateRecovery,mayRecover};

