const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  isElectron: true,
  platform: process.platform,
  version: process.versions.electron,
  hostname: typeof process !== 'undefined' && process.env ? (process.env.COMPUTERNAME || process.env.HOSTNAME || 'POS-Terminal-01') : 'POS-Terminal-01',
  toggleKiosk: () => ipcRenderer.send('pos:toggle-kiosk'),
  printReceipt: (html) => ipcRenderer.invoke('pos:print-receipt', html),
  openCashDrawer: () => ipcRenderer.invoke('pos:open-cash-drawer'),
  getSystemInfo: () => ipcRenderer.invoke('pos:get-system-info'),
  readScaleWeight: () => ipcRenderer.invoke('pos:read-scale-weight'),
});
