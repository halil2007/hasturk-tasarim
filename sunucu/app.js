// Plesk / DirectAdmin (Phusion Passenger) "Application Startup File": app.js
// Passenger CommonJS dosyası bekler; asıl sunucu ES modülüdür.
import('./sunucu.mjs').catch((e) => { console.error('Başlatılamadı:', e); process.exit(1); });
