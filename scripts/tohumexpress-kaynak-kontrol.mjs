// Blog yazılarındaki kaynak bağlantılarını denetler: veri/tohumexpress/blog/kaynak-adresleri.json → kaynak-durum.json
// Her adres için HTTP durumu (yönlendirme izlenir). GitHub Actions'ta çalışır (oturum ağı Wikipedia vb. adreslere kapalı).
import fs from 'node:fs';
const L = JSON.parse(fs.readFileSync('veri/tohumexpress/blog/kaynak-adresleri.json', 'utf8'));
const UA = { 'User-Agent': 'TohumExpressBlog/1.0 (https://tohumexpress.com) link-check', Accept: 'text/html' };
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
const sonuc = {};
for (const u of L) {
  let d = 0;
  for (let i = 0; i < 3 && !d; i++) {
    try { const r = await fetch(u, { headers: UA, redirect: 'follow', signal: AbortSignal.timeout(20000) }); d = r.status; }
    catch (e) { d = 'hata: ' + e.message.slice(0, 60); await bekle(2000); }
  }
  sonuc[u] = d; console.log(d, u);
  await bekle(400);
}
fs.writeFileSync('veri/tohumexpress/blog/kaynak-durum.json', JSON.stringify(sonuc, null, 1));
const kotu = Object.entries(sonuc).filter(([, d]) => d !== 200);
console.log(`${L.length} adres · sorunlu ${kotu.length}`);
