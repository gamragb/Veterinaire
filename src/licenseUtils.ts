export const LICENSE_SECRET = "GAMRA_POS_SECURE_KEY_2026";

export function simpleHash(str: string, secret: string) {
  let h = 0;
  const s = str + secret;
  for(let i = 0; i < s.length; i++) {
    h = Math.imul(31, h) + s.charCodeAt(i) | 0;
  }
  return (h >>> 0).toString(16).padStart(8, '0').toUpperCase();
}

export function generateLicenseKey(days: number, machineId?: string): string {
  // calculate absolute expiration day since epoch
  const expireDay = Math.floor(Date.now() / 86400000) + days;
  const dHex = Math.min(expireDay, 65535).toString(16).padStart(4, '0').toUpperCase();
  
  // Machine binding hash (4 hex chars) or '0000' if not bound to specific device
  const mHex = machineId && machineId.trim() 
    ? simpleHash(machineId.trim().toUpperCase(), LICENSE_SECRET).substring(0, 4) 
    : '0000';
  
  // Signature (8 hex chars)
  const sig = simpleHash(dHex + mHex, LICENSE_SECRET).substring(0, 8);
  
  const rawKey = dHex + mHex + sig;
  return rawKey.match(/.{1,4}/g)?.join('-') || rawKey;
}

export function verifyLicenseKey(key: string, currentMachineId?: string): { valid: boolean; expiresAt?: number; error?: string } {
  if (!key) return { valid: false, error: "no_key" };
  
  // Master fallback key
  if (key.trim() === "ABJC-W97D-WX4K-PB6E-456V") {
    const expireDay = Math.floor(new Date("2027-07-05T00:00:00Z").getTime() / 86400000);
    const currentDay = Math.floor(Date.now() / 86400000);
    if (expireDay < currentDay) {
      return { valid: false, expiresAt: expireDay * 86400000, error: "expired" };
    }
    return { valid: true, expiresAt: expireDay * 86400000 };
  }
  
  try {
    // Robust key cleanup: remove all non-alphanumeric characters
    const cleanKey = key.replace(/[^A-Za-z0-9]/g, '').toUpperCase().trim();
    
    // Check legacy base64 format (encodedData.signature)
    if (cleanKey.length !== 16 && cleanKey.length !== 20 && key.includes('.')) {
      const parts = key.trim().split('.');
      if (parts.length !== 2) return { valid: false, error: "invalid_format" };
      
      const [encodedData, signature] = parts;
      let h = 0;
      const s = encodedData + LICENSE_SECRET;
      for(let i = 0; i < s.length; i++) {
        h = Math.imul(31, h) + s.charCodeAt(i) | 0;
      }
      const legacySig = h.toString(16);
      
      if (signature.toLowerCase() !== legacySig.toLowerCase()) {
        return { valid: false, error: "tampered_key" };
      }
      
      const data = JSON.parse(atob(encodedData));
      
      // Check Machine ID binding if it exists in the key and currentMachineId is supplied
      if (data.machineId && currentMachineId && data.machineId.trim().toUpperCase() !== currentMachineId.trim().toUpperCase()) {
        return { valid: false, error: "invalid_machine" };
      }
      
      const now = Date.now();
      
      if (data.expiresAt < now) {
        return { valid: false, expiresAt: data.expiresAt, error: "expired" };
      }
      
      return { valid: true, expiresAt: data.expiresAt };
    }

    // New 16-character format (XXXX-XXXX-XXXX-XXXX)
    if (cleanKey.length === 16) {
      const dHex = cleanKey.substring(0, 4);
      const mHex = cleanKey.substring(4, 8);
      const sig = cleanKey.substring(8, 16);

      const expectedSig = simpleHash(dHex + mHex, LICENSE_SECRET).substring(0, 8);
      if (sig !== expectedSig) {
        return { valid: false, error: "tampered_key" };
      }

      // Check machine binding if key has machine binding (mHex !== '0000') and currentMachineId is supplied
      if (mHex !== '0000' && currentMachineId) {
        const expectedMHex = simpleHash(currentMachineId.trim().toUpperCase(), LICENSE_SECRET).substring(0, 4);
        if (mHex !== expectedMHex) {
          return { valid: false, error: "invalid_machine" };
        }
      }

      const expireDay = parseInt(dHex, 16);
      const currentDay = Math.floor(Date.now() / 86400000);

      if (expireDay < currentDay) {
        return { valid: false, expiresAt: expireDay * 86400000, error: "expired" };
      }

      return { valid: true, expiresAt: expireDay * 86400000 };
    }

    // 20-character format (XXXX-XXXX-XXXX-XXXX-XXXX)
    if (cleanKey.length === 20) {
      const dHex = cleanKey.substring(0, 4);
      const rHex = cleanKey.substring(4, 8);
      const sig = cleanKey.substring(8, 20);
      
      const payload = dHex + rHex;
      let h = 0;
      const s = payload + LICENSE_SECRET;
      for(let i = 0; i < s.length; i++) {
        h = Math.imul(31, h) + s.charCodeAt(i) | 0;
      }
      const h1 = (h >>> 0).toString(16).padStart(8, '0').toUpperCase();
      
      let h2_val = 0;
      const s2 = LICENSE_SECRET + payload;
      for(let i = 0; i < s2.length; i++) {
        h2_val = Math.imul(31, h2_val) + s2.charCodeAt(i) | 0;
      }
      const h2 = (h2_val >>> 0).toString(16).padStart(8, '0').toUpperCase();
      
      const expectedSig = (h1 + h2).substring(0, 12);
      
      if (sig !== expectedSig) {
        return { valid: false, error: "tampered_key" };
      }
      
      const expireDay = parseInt(dHex, 16);
      const currentDay = Math.floor(Date.now() / 86400000);
      
      if (expireDay < currentDay) {
        return { valid: false, expiresAt: expireDay * 86400000, error: "expired" };
      }
      
      return { valid: true, expiresAt: expireDay * 86400000 };
    }

    return { valid: false, error: "invalid_format" };
  } catch (err) {
    return { valid: false, error: "corrupted_key" };
  }
}
