const { app, BrowserWindow, dialog, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const { autoUpdater } = require('electron-updater');
const log = require('electron-log');
const crypto = require('crypto');
const os = require('os');

// Configure logging for auto-updater
log.transports.file.level = "info";
autoUpdater.logger = log;

log.info("=== GAMRA POS Starting Up ===");

process.on('uncaughtException', (error) => {
  log.error('Uncaught Exception in Main process:', error);
});

process.on('unhandledRejection', (reason, promise) => {
  log.error('Unhandled Rejection in Main process:', reason);
});

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    show: false,
    title: "GAMRA POS",
    icon: path.join(__dirname, '../build/icon.png'),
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
    // Start local server to serve the app on http://localhost:3010
    // This is required for Google OAuth to work (it rejects file:// origins)
    process.env.NODE_ENV = 'production';
    try {
      require(path.join(__dirname, '../dist/server.cjs'));
      log.info('Local server module loaded successfully');
    } catch (err) {
      log.error("Failed to start local server:", err);
    }
    
    // Wait for server to be ready before loading (with retry)
    const tryLoad = (attempt) => {
      const http = require('http');
      const req = http.get('http://localhost:3010', (res) => {
        log.info(`Server ready on attempt ${attempt}, loading app...`);
        mainWindow.loadURL('http://localhost:3010');
      });
      req.on('error', () => {
        if (attempt < 20) {
          log.info(`Server not ready yet (attempt ${attempt}), retrying in 300ms...`);
          setTimeout(() => tryLoad(attempt + 1), 300);
        } else {
          log.error('Server failed to start after 20 attempts, loading anyway...');
          mainWindow.loadURL('http://localhost:3010');
        }
      });
      req.setTimeout(200, () => { req.destroy(); });
    };
    setTimeout(() => tryLoad(1), 500);
  }

  mainWindow.once('ready-to-show', () => {
    mainWindow.maximize();
    mainWindow.show();
  });

  // Force Save As dialog for any downloads
  mainWindow.webContents.session.on('will-download', (event, item, webContents) => {
    item.setSaveDialogOptions({
      title: 'Enregistrer sous',
      defaultPath: item.getFilename()
    });
  });
}

const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', (event, commandLine, workingDirectory) => {
    // Someone tried to run a second instance, we should focus our window.
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
  createWindow();

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });

  // Check for updates if running in production (only if update config exists)
  if (app.isPackaged) {
    const updateYmlPath = path.join(process.resourcesPath || '', 'app-update.yml');
    if (fs.existsSync(updateYmlPath)) {
      try {
        autoUpdater.checkForUpdatesAndNotify();
      } catch (e) {
        log.warn('Auto-updater skipped:', e.message);
      }
    } else {
      log.info('No app-update.yml found, skipping auto-update check.');
    }
  }
});

app.on('window-all-closed', function () {
  if (process.platform !== 'darwin') app.quit();
});
}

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
  // Send not_available instead of error so the UI shows "Up to date" instead of a red error
  mainWindow.webContents.send('update_not_available');
});

ipcMain.on('check_for_updates', () => {
  log.info('Manual update check requested');
  autoUpdater.checkForUpdatesAndNotify();
});

ipcMain.on('install_update', () => {
  log.info('Install update requested by frontend');
  autoUpdater.quitAndInstall(true, true);
});

// --- Database & Storage IPC ---
const dbPathJson = path.join(app.getPath('userData'), 'database.json');
const dbPathSqlite = path.join(app.getPath('userData'), 'database.sqlite');
let db = null;

try {
  const Database = require('better-sqlite3');
  db = new Database(dbPathSqlite);
  db.pragma('journal_mode = WAL');

  // Initialize tables
  const tables = [
    'products', 'categories', 'clients', 'cheques', 'sales', 
    'suppliers', 'users', 'activityLogs', 'notifications',
    'stockAdjustments', 'damagedProducts'
  ];
  
  for (const table of tables) {
    db.exec(`CREATE TABLE IF NOT EXISTS ${table} (id TEXT PRIMARY KEY, data TEXT)`);
  }
  db.exec(`CREATE TABLE IF NOT EXISTS store_kv (key TEXT PRIMARY KEY, value TEXT)`);

  // Auto-migrate from JSON if SQLite is empty but JSON exists
  const isNew = db.prepare('SELECT COUNT(*) as count FROM store_kv').get().count === 0;
  if (isNew && fs.existsSync(dbPathJson)) {
    log.info('Migrating data from JSON to SQLite...');
    const rawData = fs.readFileSync(dbPathJson, 'utf8');
    const appData = JSON.parse(rawData);
    
    const insertTransaction = db.transaction((data) => {
      for (const table of tables) {
        if (data[table] && Array.isArray(data[table])) {
          const stmt = db.prepare(`INSERT OR REPLACE INTO ${table} (id, data) VALUES (?, ?)`);
          for (const item of data[table]) {
            stmt.run(item.id || Math.random().toString(), JSON.stringify(item));
          }
        }
      }
      const kvStmt = db.prepare('INSERT OR REPLACE INTO store_kv (key, value) VALUES (?, ?)');
      if (data.settings) kvStmt.run('settings', JSON.stringify(data.settings));
      if (data.user) kvStmt.run('user', JSON.stringify(data.user));
      if (data.reorderList) kvStmt.run('reorderList', JSON.stringify(data.reorderList));
      if (data.activeUserId) kvStmt.run('activeUserId', JSON.stringify(data.activeUserId));
    });
    
    insertTransaction(appData);
    fs.renameSync(dbPathJson, dbPathJson + '.bak');
    log.info('Migration complete!');
  }
} catch (err) {
  log.error('SQLite initialization failed:', err);
}

ipcMain.handle('read_db', async () => {
  try {
    if (!db) return null;
    
    const tables = [
      'products', 'categories', 'clients', 'cheques', 'sales', 
      'suppliers', 'users', 'activityLogs', 'notifications',
      'stockAdjustments', 'damagedProducts'
    ];
    
    const appData = {};
    for (const table of tables) {
      const rows = db.prepare(`SELECT data FROM ${table}`).all();
      appData[table] = rows.map(r => JSON.parse(r.data));
    }
    
    const kvRows = db.prepare('SELECT key, value FROM store_kv').all();
    for (const row of kvRows) {
      appData[row.key] = JSON.parse(row.value);
    }
    
    return appData;
  } catch (error) {
    log.error('Failed to read database:', error);
    return null;
  }
});

ipcMain.handle('write_db', async (event, data) => {
  try {
    if (!db) return false;
    
    const tables = [
      'products', 'categories', 'clients', 'cheques', 'sales', 
      'suppliers', 'users', 'activityLogs', 'notifications',
      'stockAdjustments', 'damagedProducts'
    ];
    
    const saveTransaction = db.transaction((appData) => {
      for (const table of tables) {
        db.prepare(`DELETE FROM ${table}`).run();
        if (appData && appData[table] && Array.isArray(appData[table])) {
          const stmt = db.prepare(`INSERT OR REPLACE INTO ${table} (id, data) VALUES (?, ?)`);
          for (const item of appData[table]) {
            stmt.run(item.id || Math.random().toString(), JSON.stringify(item));
          }
        }
      }
      
      const kvStmt = db.prepare('INSERT OR REPLACE INTO store_kv (key, value) VALUES (?, ?)');
      if (appData && appData.settings) kvStmt.run('settings', JSON.stringify(appData.settings));
      if (appData && appData.user) kvStmt.run('user', JSON.stringify(appData.user));
      if (appData && appData.reorderList) kvStmt.run('reorderList', JSON.stringify(appData.reorderList));
      if (appData && appData.activeUserId) kvStmt.run('activeUserId', JSON.stringify(appData.activeUserId));
    });
    
    saveTransaction(data);
    
    // Auto-Backup Logic
    if (data?.settings?.autoBackup) {
      const backupDir = path.join(app.getPath('userData'), 'AutoBackups');
      if (!fs.existsSync(backupDir)) {
        fs.mkdirSync(backupDir, { recursive: true });
      }
      const today = new Date().toISOString().split('T')[0];
      const backupFile = path.join(backupDir, `POS_Backup_${today}.json`);
      if (!fs.existsSync(backupFile)) {
        try {
          fs.writeFileSync(backupFile, JSON.stringify(data, null, 2), 'utf8');
          log.info(`Auto-backup created for ${today}`);
        } catch (e) {
          log.error('Auto-backup failed:', e);
        }
      }
    }

    return true;
  } catch (error) {
    log.error('Failed to write database:', error);
    return false;
  }
});

// --- Hardware ID IPC ---
ipcMain.handle('get_machine_id', () => {
  try {
    const networkInterfaces = os.networkInterfaces();
    const macs = [];
    for (const key in networkInterfaces) {
      for (const net of networkInterfaces[key]) {
        if (!net.internal && net.mac && net.mac !== '00:00:00:00:00:00') {
          macs.push(net.mac);
        }
      }
    }
    const cpus = os.cpus();
    const cpuInfo = cpus.length > 0 ? cpus[0].model : '';
    const id = macs.sort().join(',') + cpuInfo;
    
    // Fallback if no network or cpu
    if (!id) return 'GAMRA-0000';
    
    return crypto.createHash('sha256').update(id).digest('hex').substring(0, 8).toUpperCase();
  } catch (error) {
    log.error('Failed to get machine ID:', error);
    return 'GAMRA-0000';
  }
});

// --- Backup & Restore IPC ---
ipcMain.handle('export_backup', async (event, data) => {
  const { canceled, filePath } = await dialog.showSaveDialog({
    title: 'Export Backup',
    defaultPath: `GAMRA-POS_Backup_${new Date().toISOString().slice(0,10)}.json`,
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

// --- Print HTML to PDF IPC ---
ipcMain.handle('print_html_to_pdf', async (event, htmlString, defaultFilename) => {
  try {
    const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
      title: 'Enregistrer sous',
      defaultPath: defaultFilename || 'document.pdf',
      filters: [{ name: 'Fichiers PDF', extensions: ['pdf'] }]
    });

    if (canceled || !filePath) return false;

    // Create a hidden window to render the HTML
    const printWin = new BrowserWindow({ 
      show: false, 
      webPreferences: { nodeIntegration: false, contextIsolation: true } 
    });

    await printWin.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(htmlString)}`);
    
    // Wait for everything to load properly
    await new Promise(resolve => setTimeout(resolve, 500));

    const pdfData = await printWin.webContents.printToPDF({
      printBackground: true,
      pageSize: 'A4'
    });

    fs.writeFileSync(filePath, pdfData);
    printWin.close();
    return true;
  } catch (error) {
    log.error('Print HTML to PDF failed:', error);
    return false;
  }
});
