require('dotenv').config();
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const pkgPath = path.join(__dirname, 'package.json');
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));

console.log(`\n========================================`);
console.log(`🚀 GAMRA POS - PUBLISH TO GITHUB RELEASES`);
console.log(`📦 Application: ${pkg.build?.productName || pkg.name}`);
console.log(`🏷️  Version: v${pkg.version}`);
console.log(`🌐 Repository: gamragb/Veterinaire`);
console.log(`========================================\n`);

const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN;
if (!token) {
  console.warn("⚠️  Warning: GH_TOKEN or GITHUB_TOKEN not found in .env. electron-builder will try to use git credentials.");
} else {
  console.log("🔑 GitHub Token detected from .env");
  process.env.GH_TOKEN = token;
  process.env.GITHUB_TOKEN = token;
}

try {
  console.log("\n🔨 [1/2] Building frontend and server bundle...");
  execSync('npm run build', { env: process.env, stdio: 'inherit' });

  console.log("\n📦 [2/2] Packaging Electron app and publishing to GitHub Releases...");
  execSync('npx electron-builder --publish always', { env: process.env, stdio: 'inherit' });

  console.log(`\n========================================`);
  console.log(`✅ SUCCESS: Version v${pkg.version} has been published to GitHub!`);
  console.log(`🔗 Link: https://github.com/gamragb/MOURAD/releases/tag/v${pkg.version}`);
  console.log(`Clients will now receive the update automatically! 🎉`);
  console.log(`========================================\n`);
} catch (err) {
  console.error("\n❌ Publish failed:", err.message);
  process.exit(1);
}
