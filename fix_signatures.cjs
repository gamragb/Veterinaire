const fs = require('fs');
const path = require('path');

function processFile(filePath) {
  let code = fs.readFileSync(filePath, 'utf8');

  // Add t to the destructured parameters if it's not there
  // It usually looks like: function GamraClientsView({ permissions, appData, setAppData, language }: { ... })
  
  const regex = /export (default )?function\s+([A-Za-z0-9_]+)\s*\(\{\s*([^}]+)\s*\}\s*:\s*\{\s*([^}]+)\s*\}\)/g;
  
  let changed = false;
  code = code.replace(regex, (match, def, name, params, types) => {
    let newParams = params;
    let newTypes = types;
    if (!newParams.includes(' t ') && !newParams.includes('t,')) {
      newParams += ', t';
    }
    if (!newTypes.includes('t:') && !newTypes.includes('t :')) {
      newTypes += ', t: (key: string) => string';
    }
    changed = true;
    return `export ${def || ''}function ${name}({ ${newParams} }: { ${newTypes} })`;
  });

  if (changed) {
    fs.writeFileSync(filePath, code);
    console.log(`Updated signature in ${filePath}`);
  }
}

const files = [
  'src/views/ActivityLogView.tsx',
  'src/views/GamraClientsView.tsx',
  'src/views/GamraStockView.tsx',
  'src/views/GamraSupplierView.tsx',
  'src/views/NotificationsView.tsx',
  'src/views/StaffManagementView.tsx'
];

for (const file of files) {
  processFile(path.join(process.cwd(), file));
}
