const fs = require('fs');
const path = require('path');
function walk(dir) {
  const files = fs.readdirSync(dir);
  for (const f of files) {
    if (f === 'node_modules' || f === 'dist' || f === 'build' || f === '.git') continue;
    const full = path.join(dir, f);
    if (fs.statSync(full).isDirectory()) {
      walk(full);
    } else if (full.endsWith('.tsx') || full.endsWith('.ts') || full.endsWith('.jsx')) {
      const content = fs.readFileSync(full, 'utf8');
      // match Download as a whole word, but exclude strings/comments ideally
      // to be safe, just see if 'Download' exists
      if (/\bDownload\b/.test(content)) {
        // check if it's imported
        const isImported = /import\s+\{[^\}]*\bDownload\b[^\}]*\}\s+from\s+['"]lucide-react['"]/.test(content);
        if (!isImported) {
          console.log('MISSING IMPORT OR COMMENT ONLY IN:', full);
        }
      }
    }
  }
}
walk(process.cwd());
