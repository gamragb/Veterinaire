const fs = require('fs');
const path = require('path');
const Jimp = require('jimp');
const png2icons = require('png2icons');

async function processIcon() {
  try {
    const srcPath = path.join(__dirname, 'build', 'icon_new.jpg');
    console.log('Reading:', srcPath);
    const img = await Jimp.read(srcPath);
    
    // Resize to max 256x256 for icon compatibility
    img.resize(256, 256);
    
    const pngPath = path.join(__dirname, 'build', 'icon_new.png');
    await img.writeAsync(pngPath);
    console.log('Converted to PNG at:', pngPath);
    
    const pngBuffer = fs.readFileSync(pngPath);
    
    // Update public/logo.png and build/icon.png
    fs.copyFileSync(pngPath, path.join(__dirname, 'public', 'logo.png'));
    fs.copyFileSync(pngPath, path.join(__dirname, 'build', 'icon.png'));
    
    // Create ICO
    const icoOutput = png2icons.createICO(pngBuffer, png2icons.BILINEAR, 0, false);
    if (icoOutput && icoOutput.length > 0) {
      fs.writeFileSync(path.join(__dirname, 'build', 'icon.ico'), icoOutput);
      console.log('ICO created successfully!');
    } else {
      console.log('ICO fallback PNG mode...');
      const icoOutput2 = png2icons.createICO(pngBuffer, png2icons.BILINEAR, 0, true);
      fs.writeFileSync(path.join(__dirname, 'build', 'icon.ico'), icoOutput2);
    }
  } catch (err) {
    console.error(err);
  }
}

processIcon();
