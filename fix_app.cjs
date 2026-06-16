const fs = require('fs');

let code = fs.readFileSync('src/App.tsx', 'utf8');

if (!code.includes("import { translations, Language }")) {
  code = "import { translations, Language } from './i18n';\n" + code;
}

code = code.replace(/const t = \(key: string\) => translations\[lang\]\?\.\[key\] \|\| key;/, "const t = (key: string) => (translations as any)[lang]?.[key] || key;");

code = code.replace(/<ActivityLogView\n\s*key="logs"\n\s*isRtl=\{isRtl\}\n\s*\/>/g, '<ActivityLogView\n                      key="logs"\n                      isRtl={isRtl}\n                      language={isRtl ? "ar" : "fr"}\n                    />');

code = code.replace(/<NotificationsView\n\s*key="notifications"\n\s*isRtl=\{isRtl\}\n\s*\/>/g, '<NotificationsView\n                      key="notifications"\n                      isRtl={isRtl}\n                      language={isRtl ? "ar" : "fr"}\n                    />');

code = code.replace(/<StaffManagementView\n\s*key="staff"\n\s*currentUser=\{currentUser\}\n\s*onRefresh=\{\(\) => setAppData\(storage\.getData\(\)\)\}\n\s*isRtl=\{isRtl\}\n\s*t=\{t\}\n\s*\/>/g, '<StaffManagementView\n                  key="staff"\n                  currentUser={currentUser}\n                  onRefresh={() => setAppData(storage.getData())}\n                  isRtl={isRtl}\n                  t={t}\n                  language={isRtl ? "ar" : "fr"}\n                />');

fs.writeFileSync('src/App.tsx', code);
console.log("Done");
