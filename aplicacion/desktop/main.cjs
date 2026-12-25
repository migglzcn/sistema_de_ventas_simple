'use strict';
const {app,BrowserWindow,dialog,ipcMain,Menu,session,shell,nativeTheme,screen}=require('electron');
const path=require('node:path');
const fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const {inspect}=require('../core/backups.cjs');
const {openChecked,activateRecovery,mayRecover}=require('../core/recover.cjs');
const {demoData}=require('../core/demo.cjs');
const {UserError,check,localDate}=require('../core/rules.cjs');
const {backup,report,documentOutput}=require('./output.cjs');

const root=path.resolve(__dirname,'..');
const home=path.join(process.env.LOCALAPPDATA || app.getPath('appData'),'CRM de Ventas');
const profile=path.join(home,'perfil');
const page=pathToFileURL(path.join(root,'dist','index.html')).href;
const testing=!app.isPackaged && process.env.VENTAS_TEST==='1';
let live, demo=null, win=null, dirty=false, pending=false;
if(testing){
  app.disableHardwareAcceleration();
  process.on('uncaughtException',err=>{console.error('[QA startup]',err.stack);app.exit(1);});
  dialog.showErrorBox=(title,text)=>{console.error('[QA]',title,text);app.exit(1);};
  app.on('child-process-gone',(_event,details)=>console.warn('Proceso Electron',details.type,details.exitCode));
}

app.setName('CRM de Ventas');
app.setAppUserModelId('local.CRMdeVentas.Desktop');
fs.mkdirSync(profile,{recursive:true});
app.setPath('userData',profile);
app.setPath('sessionData',profile);
app.commandLine.appendSwitch('disable-background-networking');
const source=()=>demo||live.store;

function messageFor(error){
  if(error instanceof UserError) return error.message;
  if(/ENOSPC|SQLITE_FULL|disk is full/i.test(error.message)) return 'Se agotó el espacio en disco. Libera espacio e inténtalo otra vez.';
  if(/SQLITE_BUSY|locked|EBUSY|EPERM|EACCES|readonly/i.test(error.message)) return 'El archivo está en uso o no permite escritura. Ciérralo o elige otra ubicación.';
  console.error('Operación interrumpida',error);
  return 'No se completó la operación. Revisa los datos y los permisos de la carpeta e inténtalo de nuevo.';
}
async function openData(dir){
  try{return openChecked(dir);}
  catch(problem){
    if(!mayRecover(problem,dir))throw problem;
    const choice=await dialog.showMessageBox({
      type:'warning',title:'Recuperar datos',message:'No se pudo leer la base de ventas.',
      detail:'Puedes seleccionar una copia verificada. El archivo original se conservará en la carpeta de respaldos.\n\n'+dir,
      buttons:['Cerrar','Elegir respaldo'],defaultId:0,cancelId:0,noLink:true
    });
    if(choice.response!==1)return null;
    const pick=await dialog.showOpenDialog({
      title:'Seleccionar respaldo de recuperación',defaultPath:path.join(dir,'respaldos'),
      properties:['openFile'],filters:[{name:'Base de CRM de Ventas',extensions:['sqlite','db']}]
    });
    if(pick.canceled||!pick.filePaths.length)return null;
    const file=pick.filePaths[0],data=inspect(file);
    const ok=await dialog.showMessageBox({
      type:'question',title:'Recuperar datos',message:'¿Usar esta copia como base de ventas?',
      detail:path.basename(file)+'\n'+(data.business||'CRM de Ventas')+' · '+data.currency+'\n'+data.customers+' clientes y '+data.sales+' ventas.',
      buttons:['Cancelar','Recuperar'],defaultId:0,cancelId:0,noLink:true
    });
    return ok.response===1?activateRecovery(dir,file,problem):null;
  }
}
async function restore(){
  const choice=await dialog.showOpenDialog(win,{title:'Seleccionar respaldo',defaultPath:live.backups,
    filters:[{name:'Respaldo de CRM de Ventas',extensions:['sqlite','db']}],properties:['openFile']});
  if(choice.canceled || !choice.filePaths.length)return false;
  const {staged,summary}=live.prepare(choice.filePaths[0]);
  try{
    const {response}=await dialog.showMessageBox(win,{
      type:'warning',title:'Restaurar respaldo',message:'¿Reemplazar la base actual por este respaldo?',
      detail:`${path.basename(choice.filePaths[0])}\n${summary.business||'CRM de Ventas'} · ${summary.currency}\n${summary.customers} clientes y ${summary.sales} ventas\n\nSe guardará una copia de la base actual en la carpeta de respaldos antes de continuar.`,
      buttons:['Cancelar','Restaurar respaldo'],defaultId:0,cancelId:0,noLink:true
    });
    if(response!==1)return false;
    live.restore(staged);
    return true;
  } finally {fs.rmSync(staged,{force:true});}
}

async function command(action,input) {
  check(typeof input==='object' && input && !Array.isArray(input),'Datos incorrectos.');
  const store=source();
  if(action==='dirty'){dirty=!!input.value;return true;}
  if(action==='close'){dirty=false;win.close();return true;}
  if(action==='snapshot') return {...store.snapshot(),demo:!!demo,today:localDate(),dbPath:live.file,backupPath:live.backups,
    lastBackup:live.last,backupWarning:live.notice,version:app.getVersion()};
  if(action==='details') return store.details(input.saleId);
  if(action==='items') return store.itemsBetween(input.from,input.to);
  check(!pending,'Termina la operación actual antes de continuar.');
  if(!demo)live.daily();
  switch(action){
    case 'saveSettings': return store.saveSettings(input);
    case 'saveCustomer': return store.saveCustomer(input);
    case 'saveProduct': return store.saveProduct(input);
    case 'setActive': return store.setActive(input);
    case 'followup': return store.followup(input);
    case 'closeTask': return store.closeTask(input);
    case 'createSale': return store.createSale(input);
    case 'pay': return store.pay(input);
    case 'void': return store.voidRecord(input);
    case 'demo':
      if(input.enabled && !demo) demo=demoData();
      else if(!input.enabled && demo){demo.close();demo=null;}
      return !!demo;
  }
  pending=true;
  try {
    switch(action){
      case 'document': return await documentOutput(win,store,input,!!demo);
      case 'export': return await report(win,store,input,!!demo);
      case 'backup':
        check(!demo,'Sal de la demostración para guardar un respaldo.');
        return await backup(win,store);
      case 'restore':
        check(!demo,'Sal de la demostración para restaurar tu base.');
        return await restore();
      case 'openFolder':{
        check(!demo,'Sal de la demostración para abrir los respaldos.');
        const result=await shell.openPath(live.backups);
        check(!result,'No se pudo abrir la carpeta.');
        return true;
      }
      default: throw new UserError('Esta acción no está disponible.');
    }
  }finally { pending=false; }
}

function createWindow(){
  const {width,height}=screen.getPrimaryDisplay().workAreaSize;
  const icon=path.join(root,'desktop','ventas.ico');
  win=new BrowserWindow({
    width:Math.min(1480,width),height:Math.min(930,height),minWidth:Math.min(950,width),minHeight:Math.min(595,height),
    show:false,title:'CRM de Ventas',backgroundColor:'#f5f8fe',autoHideMenuBar:true,
    titleBarStyle:'hidden',titleBarOverlay:{color:'#ffffff',symbolColor:'#53657d',height:56},
    ...(fs.existsSync(icon)?{icon}:{}),
    webPreferences:{preload:path.join(__dirname,'preload.cjs'),nodeIntegration:false,contextIsolation:true,sandbox:true,
      webSecurity:true,devTools:!app.isPackaged,spellcheck:false,backgroundThrottling:!testing,offscreen:testing}
  });
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  win.webContents.on('will-navigate',e=>e.preventDefault());
  win.webContents.on('will-attach-webview',e=>e.preventDefault());
  win.webContents.on('before-input-event',(e,i)=>{
    if(i.key==='F5'||(i.control && i.key?.toLowerCase()==='r'))e.preventDefault();
  });
  win.webContents.on('render-process-gone',(_e,details)=>{
    if(details.reason!=='clean-exit' && win && !win.isDestroyed()){
      dirty=false;
      dialog.showErrorBox('CRM de Ventas','La ventana se cerró de forma inesperada. Se volverá a abrir con los movimientos guardados.');
      win?.loadURL(page);
    }
  });
  win.on('close',e=>{
    if(pending){e.preventDefault();return;}
    if(dirty && !win.webContents.isCrashed()){
      e.preventDefault();win.webContents.send('ventas:confirm-close');
    }
  });
  win.on('closed',()=>{win=null;});
  win.once('ready-to-show',()=>{
    if(testing)return;
    if(width<=1380||height<=850)win.maximize();
    win.show();
  });
  win.loadURL(page).catch(error=>{
    dialog.showErrorBox('No se pudo abrir CRM de Ventas',messageFor(error));app.quit();
  });
}
if(!app.requestSingleInstanceLock())app.quit();
else{
  app.on('second-instance',()=>{if(win){if(win.isMinimized()) win.restore();win.show();win.focus();}});
  app.whenReady().then(async()=>{
    nativeTheme.themeSource='light';
    Menu.setApplicationMenu(null);
    session.defaultSession.setPermissionRequestHandler((_w,_p,cb)=>cb(false));
    session.defaultSession.setPermissionCheckHandler(()=>false);
    live=await openData(path.join(home,'datos'));
    if(!live){app.quit();return;}
    ipcMain.handle('ventas:action',async(event,action,data)=>{
      try {
        check(event.sender===win?.webContents && event.senderFrame===win.webContents.mainFrame && event.senderFrame.url===page,'Origen no autorizado.');
        return {ok:true,value:await command(action,data)};
      }catch(error){return {ok:false,message:messageFor(error)};}
    });
    createWindow();
    setInterval(()=>live?.daily(),60*60*1000).unref();
  }).catch(e=>{
    dialog.showErrorBox('CRM de Ventas',messageFor(e)+'\n\nCarpeta de datos\n'+path.join(home,'datos')+'\n\nSe conservó el archivo original.');app.quit();
  });
  app.on('window-all-closed',()=>app.quit());
  app.on('will-quit',()=>{demo?.close();live?.close();});
}

