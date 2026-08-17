const fs = require('fs');
const path = require('path');
function walk(dir) {
  const files = fs.readdirSync(dir);
  for (const f of files) {
    if (f === 'node_modules' || f === 'dist' || f === 'build' || f === '.git') continue;
    const full = path.join(dir, f);
    if (fs.statSync(full).isDirectory()) {
      walk(full);
    } else if (full.endsWith('.tsx') || full.endsWith('.jsx')) {
      const content = fs.readFileSync(full, 'utf8');
      if (content.includes('<Download')) {
        const importMatch = content.match(/import\s+\{[^\}]*Download[^\}]*\}\s+from\s+['"]lucide-react['"]/);
        if (!importMatch) console.log('MISSING IMPORT IN:', full);
      }
    }
  }
}
walk(path.join(process.cwd(), 'gamra'));
