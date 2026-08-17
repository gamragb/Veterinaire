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
  const expireDay = Math.floor(Date.now() / 86400000) + parseInt(days);
  const dHex = Math.min(expireDay, 65535).toString(16).padStart(4, '0').toUpperCase();
  
  const mHex = machineId && machineId.trim() 
    ? simpleHash(machineId.trim().toUpperCase(), LICENSE_SECRET).substring(0, 4) 
    : '0000';
  
  const sig = simpleHash(dHex + mHex, LICENSE_SECRET).substring(0, 8);
  const rawKey = dHex + mHex + sig;
  return rawKey.match(/.{1,4}/g).join('-');
}

const args = process.argv.slice(2);
if (args.length === 0) {
  console.log("استخدام الأداة: node gamra_keygen.cjs [عدد_الأيام] [رقم_الجهاز_اختياري]");
  console.log("مثال بدون ربط بجهاز: node gamra_keygen.cjs 30");
  console.log("مثال مع ربط بالجهاز: node gamra_keygen.cjs 30 A8F92B3C");
  process.exit(1);
}

const days = args[0];
const machineId = args[1] || null;
const key = generateLicenseKey(days, machineId);

console.log("\n=============================================");
console.log(`تم توليد كود التفعيل بنجاح لمدة ${days} يوماً!`);
if (machineId) {
  console.log(`الرقم مخصص ومقفل فقط للجهاز: ${machineId}`);
} else {
  console.log("تنبيه: هذا الكود غير مقفل ويعمل على أي جهاز.");
}
console.log("كود التفعيل (License Key):");
console.log(key);
console.log("=============================================\n");
