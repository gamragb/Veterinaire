const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

code = code.replace(/<ActivityLogView\s*key="logs"\s*isRtl=\{isRtl\}\s*\/>/g, '<ActivityLogView key="logs" isRtl={isRtl} language={lang} />');
code = code.replace(/<NotificationsView\s*key="notifications"\s*isRtl=\{isRtl\}\s*\/>/g, '<NotificationsView key="notifications" isRtl={isRtl} language={lang} />');
code = code.replace(/<StaffManagementView\s*key="staff"\s*currentUser=\{currentUser\}\s*onRefresh=\{\(\) => setAppData\(storage\.getData\(\)\)\}\s*isRtl=\{isRtl\}\s*t=\{t\}\s*\/>/g, '<StaffManagementView key="staff" currentUser={currentUser} onRefresh={() => setAppData(storage.getData())} isRtl={isRtl} t={t} language={lang} />');

fs.writeFileSync('src/App.tsx', code);
console.log("Done fix2");
