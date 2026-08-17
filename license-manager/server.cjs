const http = require('http');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');

const PORT = 4000;
const DB_FILE = path.join(__dirname, 'clients.json');
const LICENSE_SECRET = "GAMRA_POS_SECURE_KEY_2026";

function simpleHash(str, secret) {
  let h = 0;
  const s = str + secret;
  for(let i = 0; i < s.length; i++) {
    h = Math.imul(31, h) + s.charCodeAt(i) | 0;
  }
  return (h >>> 0).toString(16).padStart(8, '0').toUpperCase();
}

function generateLicenseKey(days, machineId) {
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + parseInt(days));
  
  const expireDay = Math.floor(Date.now() / 86400000) + parseInt(days);
  const dHex = Math.min(expireDay, 65535).toString(16).padStart(4, '0').toUpperCase();
  
  const mHex = machineId && machineId.trim() 
    ? simpleHash(machineId.trim().toUpperCase(), LICENSE_SECRET).substring(0, 4) 
    : '0000';
  
  const sig = simpleHash(dHex + mHex, LICENSE_SECRET).substring(0, 8);
  const rawKey = dHex + mHex + sig;
  const key = rawKey.match(/.{1,4}/g).join('-');
  
  return { key, expiresAt: expiresAt.getTime() };
}

function getClients() {
  if (!fs.existsSync(DB_FILE)) return [];
  try {
    return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  } catch (e) {
    return [];
  }
}

function saveClients(clients) {
  fs.writeFileSync(DB_FILE, JSON.stringify(clients, null, 2));
}

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');

  if (req.method === 'OPTIONS') {
    res.writeHead(200);
    return res.end();
  }

  if (req.method === 'GET' && req.url === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(fs.readFileSync(path.join(__dirname, 'index.html')));
  }

  if (req.method === 'GET' && req.url === '/clients') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify(getClients()));
  }

  if (req.method === 'POST' && req.url === '/clients') {
    let body = '';
    req.on('data', chunk => body += chunk.toString());
    req.on('end', () => {
      const data = JSON.parse(body);
      const { name, phone, days, machineId } = data;
      const license = generateLicenseKey(days, machineId);
      const client = {
        id: Date.now().toString(),
        name,
        phone,
        machineId: machineId || '',
        key: license.key,
        expiresAt: license.expiresAt,
        createdAt: Date.now()
      };
      const clients = getClients();
      clients.push(client);
      saveClients(clients);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify(client));
    });
    return;
  }

  if (req.method === 'POST' && req.url === '/clients/renew') {
    let body = '';
    req.on('data', chunk => body += chunk.toString());
    req.on('end', () => {
      const data = JSON.parse(body);
      const { id, days, machineId } = data;
      const clients = getClients();
      const clientIndex = clients.findIndex(c => c.id === id);
      if (clientIndex !== -1) {
        // If they provide a new machineId during renew, update it, else keep old
        const finalMachineId = machineId || clients[clientIndex].machineId || '';
        const license = generateLicenseKey(days, finalMachineId);
        clients[clientIndex].key = license.key;
        clients[clientIndex].expiresAt = license.expiresAt;
        clients[clientIndex].machineId = finalMachineId;
        saveClients(clients);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify(clients[clientIndex]));
      } else {
        res.writeHead(404);
        return res.end();
      }
    });
    return;
  }

  if (req.method === 'POST' && req.url === '/clients/delete') {
    let body = '';
    req.on('data', chunk => body += chunk.toString());
    req.on('end', () => {
      const data = JSON.parse(body);
      const { id } = data;
      let clients = getClients();
      clients = clients.filter(c => c.id !== id);
      saveClients(clients);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ success: true }));
    });
    return;
  }

  res.writeHead(404);
  res.end();
});

server.listen(PORT, () => {
  console.log(`GAMRA License Manager running at http://localhost:${PORT}`);
  // Auto open browser on Windows
  exec(`start http://localhost:${PORT}`);
});
