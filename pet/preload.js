'use strict';
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('desktop',{
  reactionBytes:action=>ipcRenderer.invoke('reaction-bytes',action),
  napBytes:()=>ipcRenderer.invoke('nap-bytes'),
  napSetup:()=>ipcRenderer.send('nap-setup'),
  state:()=>ipcRenderer.invoke('read-state'),
  launch:profile=>ipcRenderer.invoke('launch',profile),
  resize:width=>ipcRenderer.invoke('resize-pet',width),
  menu:()=>ipcRenderer.send('menu'),
  drag:phase=>ipcRenderer.send('drag',phase),
  hover:on=>ipcRenderer.send('hover',on),
  onEvent:fn=>ipcRenderer.on('companion',(_event,data)=>fn(data))
});
