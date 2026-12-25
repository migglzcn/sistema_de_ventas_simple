'use strict';
const {BrowserWindow,dialog}=require('electron');
const fs=require('node:fs');
const path=require('node:path');
const {randomUUID}=require('node:crypto');
const {check,localDate,UserError}=require('../core/rules.cjs');
const {printDoc}=require('../core/print.cjs');
const {reportSheets,makeBook}=require('../core/export.cjs');
const {saveCopy}=require('../core/backups.cjs');

function writeFile(target,content){
  const temp=path.join(path.dirname(target),'.ventas-'+randomUUID()+'.tmp');
  try{
    fs.writeFileSync(temp,content,{flag:'wx'});
    fs.renameSync(temp,target);
  } finally {fs.rmSync(temp,{force:true});}
}
async function choose(parent,description,extension,base){
  const options={title:'Guardar '+description,defaultPath:base+'.'+extension,
    filters:[{name:description,extensions:[extension]}]};
  const choice=await dialog.showSaveDialog(parent,options);
  if(choice.canceled || !choice.filePath) return null;
  check(path.extname(choice.filePath).toLowerCase()==='.'+extension,'Elige un archivo con extensión .'+extension+'.');
  return choice.filePath;
}
async function backup(parent,store){
  const file=await choose(parent,'respaldo de la base','sqlite','Respaldo de ventas '+localDate());
  if(!file) return false;
  saveCopy(store,file);
  return true;
}
async function report(parent,store,{from,to},demo){
  const sheets=reportSheets(store,from,to,demo);
  const file=await choose(parent,'reporte de Excel','xlsx',(demo?'Demo - ':'')+'Ventas '+from+' al '+to);
  if(!file)return false;
  writeFile(file,makeBook(sheets));
  return true;
}

async function documentOutput(parent,store,input,demo) {
  check(['pdf','print'].includes(input.output),'Selecciona PDF o impresión.');
  const {html,title,number}=printDoc(store,input,demo);
  const pdf=input.output==='pdf';
  const file=pdf?await choose(parent,'documento PDF','pdf',(demo?'Demo - ':'')+title+' '+number):null;
  if(pdf && !file)return false;
  const win=new BrowserWindow({show:false,parent,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,devTools:false}});
  try{
    win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
    await win.loadURL('data:text/html;charset=utf-8,'+encodeURIComponent(html));
    if(pdf){
      const data=await win.webContents.printToPDF({printBackground:true,preferCSSPageSize:true,pageSize:'Letter'});
      writeFile(file,data);
      return true;
    }
    return await new Promise((resolve,reject)=>{
      win.webContents.print({silent:false,printBackground:true},(success,reason)=>{
        if(success) resolve(true);
        else if(!reason || /cancel/i.test(reason)) resolve(false);
        else reject(new UserError('No se pudo imprimir. Revisa la impresora o guarda el PDF.'));
      });
    });
  }finally {if(!win.isDestroyed()) win.destroy();}
}
module.exports={backup,report,documentOutput};

