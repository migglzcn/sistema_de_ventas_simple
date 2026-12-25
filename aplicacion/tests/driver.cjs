'use strict';
const path=require('node:path'),fs=require('node:fs'),os=require('node:os');
let api;
try{api=require('playwright');}catch{
  api=require(path.join(process.env.USERPROFILE,'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'));
}
const project=path.resolve(__dirname,'..'),out=path.resolve(project,'../.qa');
fs.mkdirSync(out,{recursive:true});
async function start(dir,config={}){
  dir=dir||fs.mkdtempSync(path.join(os.tmpdir(),'crm-qa-'));
  const errors=[];
  const executablePath=config.packaged||require('../scripts/engine.cjs')();
  const args=[...(process.env.CRM_QA_ISOLATED==='1'?['--no-sandbox']:[]),...(config.packaged?[]:[project])];
  const env={...process.env,LOCALAPPDATA:dir,VENTAS_TEST:'1',TEMP:dir,TMP:dir};
  delete env.ELECTRON_RUN_AS_NODE;
  const app=await api._electron.launch({executablePath,args,env,cwd:project,timeout:30000});
  app.process().stderr.on('data',s=>{if(process.env.VERBOSE)console.log('[proceso]',String(s));});
  const page=await app.firstWindow({timeout:20000});
  page.on('pageerror',e=>{console.log('pageerror',e.message);errors.push(e.message);});
  page.on('console',msg=>{if(['error','warning'].includes(msg.type)){console.log('[UI]',msg.text().slice(0,280));errors.push(msg.text());}});
  page.setDefaultTimeout(6200);
  const size=async (w,h)=>{
    await app.evaluate(({BrowserWindow},[w,h])=>{
      const win=BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().includes('index.html'))||BrowserWindow.getAllWindows()[0];
      if(win.isMaximized())win.unmaximize();
      win.setContentSize(w,h,false);
    },[w,h]);
    await page.waitForTimeout(210);
  };
  const snap=async name=>{
    await page.waitForTimeout(330);
    const data=await app.evaluate(async({BrowserWindow})=>{
      const win=BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().includes('index.html'));
      return (await win.webContents.capturePage(undefined,{stayHidden:true})).toPNG().toString('base64');
    });
    fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(data,'base64'));
  };
  const close=async()=>{
    try{await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().forEach(w=>w.removeAllListeners('close')));}catch{}
    await app.close().catch(()=>{});
  };
  return {app,page,dir,errors,snap,size,close};
}
module.exports={start,project,out};

