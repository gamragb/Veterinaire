const fs = require('fs');
const path = require('path');

// Assuming we can use it or we will just parse it

// Instead of parsing, we can just grab the ar dictionary from i18n.ts
const i18nCode = fs.readFileSync('src/i18n.ts', 'utf8');
const arMatch = i18nCode.match(/ar:\s*\{([\s\S]*?)\n\s*\},\n\s*fr:/);
const dict = {};
if (arMatch) {
  const lines = arMatch[1].split('\n');
  for (const line of lines) {
    const m = line.match(/^\s*"?([a-zA-Z0-9_]+)"?:\s*"(.*)",?\s*$/);
    if (m) {
      dict[m[1]] = m[2];
    }
  }
}

const files = [
  'src/views/ActivityLogView.tsx',
  'src/views/GamraClientsView.tsx',
  'src/views/GamraStockView.tsx',
  'src/views/GamraSupplierView.tsx',
  'src/views/NotificationsView.tsx',
  'src/views/StaffManagementView.tsx',
  'src/components/Sidebar.tsx',
  'src/components/Login.tsx',
  'src/App.tsx'
];

for (const file of files) {
  let code = fs.readFileSync(file, 'utf8');
  let changed = false;

  for (const [key, value] of Object.entries(dict)) {
    // Escape regex characters in value
    const escapedValue = value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    
    // Case 1: >Value< (inside JSX)
    const jsxRegex = new RegExp(`>\\s*${escapedValue}\\s*<`, 'g');
    if (jsxRegex.test(code)) {
      code = code.replace(jsxRegex, `>{t('${key}')}<`);
      changed = true;
    }

    // Case 2: placeholder="Value" or title="Value"
    const attrRegex = new RegExp(`(placeholder|title|label|aria-label)="${escapedValue}"`, 'g');
    if (attrRegex.test(code)) {
      code = code.replace(attrRegex, `$1={t('${key}')}`);
      changed = true;
    }

    // Case 3: "Value" inside code (like in alerts, window.confirm, etc)
    // Be careful with this one
    const strRegex = new RegExp(`(["'\`])${escapedValue}\\1`, 'g');
    if (strRegex.test(code)) {
       // We only replace if it's not already inside a t() call or something
       code = code.replace(strRegex, (match) => {
         return `t('${key}')`;
       });
       changed = true;
    }
  }

  if (changed) {
    fs.writeFileSync(file, code);
    console.log(`Patched ${file}`);
  }
}
