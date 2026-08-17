const fs = require('fs');
const path = require('path');
const png2icons = require('png2icons');

async function convertIcon() {
  try {
    const srcPath = path.join(__dirname, 'build', 'icon_new.jpg');
    const srcBuffer = fs.readFileSync(srcPath);
    console.log('Source image loaded:', srcBuffer.length, 'bytes');
    
    // Copy to public/logo.png
    fs.copyFileSync(srcPath, path.join(__dirname, 'public', 'logo.png'));
    console.log('Logo updated in public/logo.png');
    
    // Copy to build/icon.png
    fs.copyFileSync(srcPath, path.join(__dirname, 'build', 'icon.png'));
    console.log('Icon PNG updated: build/icon.png');

    // Create ICO using png2icons
    // createICO(input, scalingAlgorithm, numOfColors, usePNG)
    const icoOutput = png2icons.createICO(srcBuffer, png2icons.BILINEAR, 0, false);
    if (icoOutput && icoOutput.length > 0) {
      fs.writeFileSync(path.join(__dirname, 'build', 'icon.ico'), icoOutput);
      console.log('ICO created! Size:', icoOutput.length, 'bytes');
    } else {
      console.log('ICO output was empty, trying with PNG mode...');
      const icoOutput2 = png2icons.createICO(srcBuffer, png2icons.BILINEAR, 0, true);
      if (icoOutput2 && icoOutput2.length > 0) {
        fs.writeFileSync(path.join(__dirname, 'build', 'icon.ico'), icoOutput2);
        console.log('ICO created (PNG mode)! Size:', icoOutput2.length, 'bytes');
      } else {
        console.log('WARNING: Could not create ICO. Keeping existing icon.ico');
      }
    }
    
    console.log('Done!');
  } catch (e) {
    console.error('Error:', e.message);
    console.error(e.stack);
  }
}

convertIcon();
