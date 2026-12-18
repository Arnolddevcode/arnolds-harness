const { contextBridge, ipcRenderer, webUtils } = require('electron');
contextBridge.exposeInMainWorld('qwen', {
  ruf: (name, ...d) => ipcRenderer.invoke('ruf', name, ...d),
  bei: (kanal, f) => { if (['ereignis', 'verbindungen', 'oeffne', 'liste', 'server_frage', 'server_lage', 'update', 'erweitert', 'innen'].includes(kanal)) ipcRenderer.on(kanal, (_, ...d) => f(...d)); },
  pfad: datei => webUtils.getPathForFile(datei)
});
