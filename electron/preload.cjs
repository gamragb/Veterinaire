const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electron', {
  checkForUpdates: () => ipcRenderer.send('check_for_updates'),
  onUpdateAvailable: (callback) => {
    ipcRenderer.removeAllListeners('update_available');
    ipcRenderer.on('update_available', (e, info) => callback(info));
  },
  onUpdateDownloaded: (callback) => {
    ipcRenderer.removeAllListeners('update_downloaded');
    ipcRenderer.on('update_downloaded', (e, info) => callback(info));
  },
  onDownloadProgress: (callback) => {
    ipcRenderer.removeAllListeners('download_progress');
    ipcRenderer.on('download_progress', (e, progressObj) => callback(progressObj));
  },
  installUpdate: () => ipcRenderer.send('install_update'),
  onUpdateError: (callback) => {
    ipcRenderer.removeAllListeners('update_error');
    ipcRenderer.on('update_error', (e, err) => callback(err));
  },
  onUpdateNotAvailable: (callback) => {
    ipcRenderer.removeAllListeners('update_not_available');
    ipcRenderer.on('update_not_available', () => callback());
  },
  getMachineId: () => ipcRenderer.invoke('get_machine_id'),
  readDatabase: () => ipcRenderer.invoke('read_db'),
  writeDatabase: (data) => ipcRenderer.invoke('write_db', data),
  exportBackup: (data) => ipcRenderer.invoke('export_backup', data),
  importBackup: () => ipcRenderer.invoke('import_backup'),
  printHtmlToPdf: (html, filename) => ipcRenderer.invoke('print_html_to_pdf', html, filename)
});
