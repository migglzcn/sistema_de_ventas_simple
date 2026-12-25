'use strict';
const {contextBridge,ipcRenderer}=require('electron');

contextBridge.exposeInMainWorld('ventas',{
  request:async(action,payload={})=>{
    const result=await ipcRenderer.invoke('ventas:action',action,payload);
    if(!result.ok) throw new Error(result.message);
    return result.value;
  },
  onCloseRequested:(fn)=>{
    const listener=()=>fn();
    ipcRenderer.on('ventas:confirm-close',listener);
    return ()=>ipcRenderer.removeListener('ventas:confirm-close',listener);
  }
});

