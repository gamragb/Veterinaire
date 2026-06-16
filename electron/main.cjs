const { app, BrowserWindow, dialog, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const { autoUpdater } = require('electron-updater');
const log = require('electron-log');

// Configure logging for auto-updater
log.transports.file.level = "info";
autoUpdater.logger = log;

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true
    }
  });

  // Load Vite dev server if in dev mode, else load built index.html
  const isDev = !app.isPackaged;
  mainWindow.webContents.on('console-message', (event, level, message, line, sourceId) => {
    log.info(`[RENDERER] ${message} (line ${line})`);
  });

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
    // mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.once('ready-to-show', () => {
    mainWindow.maximize();
    mainWindow.show();
  });
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });

  // Check for updates if running in production
  if (app.isPackaged) {
    autoUpdater.checkForUpdatesAndNotify();
  }
});

app.on('window-all-closed', function () {
  if (process.platform !== 'darwin') app.quit();
});

// Auto-Updater Events
autoUpdater.on('update-available', (info) => {
  log.info('Update available.');
  mainWindow.webContents.send('update_available', info);
});

autoUpdater.on('update-not-available', (info) => {
  log.info('Update not available.');
  mainWindow.webContents.send('update_not_available');
});

autoUpdater.on('update-downloaded', (info) => {
  log.info('Update downloaded');
  mainWindow.webContents.send('update_downloaded', info);
});

autoUpdater.on('download-progress', (progressObj) => {
  mainWindow.webContents.send('download_progress', progressObj);
});

autoUpdater.on('error', (err) => {
  log.error('Error in auto-updater. ' + err);
  mainWindow.webContents.send('update_error', err == null ? "Error" : err.toString());
});

ipcMain.on('check_for_updates', () => {
  log.info('Manual update check requested');
  autoUpdater.checkForUpdatesAndNotify();
});

ipcMain.on('install_update', () => {
  log.info('Install update requested by frontend');
  autoUpdater.quitAndInstall();
});

// --- Database & Storage IPC ---
const dbPath = path.join(app.getPath('userData'), 'database.json');

ipcMain.handle('read_db', async () => {
  try {
    if (!fs.existsSync(dbPath)) return null;
    const data = fs.readFileSync(dbPath, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    log.error('Failed to read database:', error);
    return null;
  }
});

ipcMain.handle('write_db', async (event, data) => {
  try {
    fs.writeFileSync(dbPath, JSON.stringify(data), 'utf8');
    return true;
  } catch (error) {
    log.error('Failed to write database:', error);
    return false;
  }
});

// --- Backup & Restore IPC ---
ipcMain.handle('export_backup', async (event, data) => {
  const { canceled, filePath } = await dialog.showSaveDialog({
    title: 'Export Backup',
    defaultPath: `MOURAD_Backup_${new Date().toISOString().slice(0,10)}.json`,
    filters: [{ name: 'JSON Files', extensions: ['json'] }]
  });
  
  if (canceled || !filePath) return false;
  
  try {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
    return true;
  } catch (error) {
    log.error('Backup export failed:', error);
    return false;
  }
});

ipcMain.handle('import_backup', async () => {
  const { canceled, filePaths } = await dialog.showOpenDialog({
    title: 'Import Backup',
    properties: ['openFile'],
    filters: [{ name: 'JSON Files', extensions: ['json'] }]
  });
  
  if (canceled || filePaths.length === 0) return null;
  
  try {
    const data = fs.readFileSync(filePaths[0], 'utf8');
    return JSON.parse(data);
  } catch (error) {
    log.error('Backup import failed:', error);
    return null;
  }
});
