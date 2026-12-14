#!/usr/bin/env node
// Sunucuda kurulum denetimi: node kontrol.mjs   (uygulama klasöründe çalıştırılır)
// Node sürümü, .env, veri klasörü, aktarılan veri, e-posta sunucusu ve Bilge bağlantısını sınar.
// Müşteriye hiçbir şey göndermez, veriyi değiştirmez.
import { readFileSync, existsSync, accessSync, constants } from 'node:fs';
import { join, resolve } from 'node:path';
import net from 'node:net';

const KOK = new URL('.', import.meta.url).pathname;
let hata = 0, uyari = 0;
const tamam = (m) => console.log('  ✓ ' + m);
const kotu = (m) => { hata++; console.log('  ✗ ' + m); };
const dikkat = (m) => { uyari++; console.log('  ! ' + m); };

console.log('1) Node.js');
const [ana, ara] = process.versions.node.split('.').map(Number);
if (ana > 22 || (ana === 22 && ara >= 13)) tamam('Node ' + process.versions.node);
else kotu('Node ' + process.versions.node + ': en az 22.13 gerekli (panelden Node sürümünü değiştirin)');

console.log('2) .env');
const envYol = process.env.ENV_DOSYA || join(KOK, '.env'), E = {};
if (!existsSync(envYol)) kotu('.env yok: ornek.env dosyasını .env adıyla kopyalayıp doldurun');
else for (const s of readFileSync(envYol, 'utf8').split(/\r?\n/)) { const m = s.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/); if (m) E[m[1]] = m[2].replace(/^(["'])(.*)\1$/, '$2'); }
const TK = existsSync(join(KOK, 'package.json')) && /toprakkarisimlari/.test(readFileSync(join(KOK, 'package.json'), 'utf8'));
for (const k of TK ? [] : ['PANEL_SIFRE', 'API_ANAHTARI', 'GORSEL_YUKLE']) E[k] ? tamam(k + ' dolu') : kotu(k + ' boş (Cloudflare\'deki değerin aynısı girilmeli)');
E.CRON_ANAHTAR && E.CRON_ANAHTAR.length >= 32 ? tamam('CRON_ANAHTAR dolu') : kotu('CRON_ANAHTAR boş ya da kısa (en az 32 karakter; openssl rand -hex 32)');

console.log('3) Veri klasörü');
const VD = resolve(E.VERI_DIZIN || process.env.VERI_DIZIN || join(KOK, 'veri'));
process.env.VERI_DIZIN = VD;
if (/httpdocs|public_html|htdocs|www\/?$/.test(VD)) kotu(VD + ' web kökü içinde görünüyor: veri dışarıdan indirilebilir, web kökü dışına alın');
else tamam(VD);
try { if (existsSync(VD)) { accessSync(VD, constants.W_OK); tamam('yazılabilir'); } else dikkat('klasör yok: ilk çalışmada oluşturulur'); } catch (e) { kotu('yazılamıyor: ' + e.message); }

console.log('4) Aktarılan veri');
if (!existsSync(join(VD, 'tohumexpress.db'))) kotu('tohumexpress.db yok: önce node veri-yukle.mjs tema-kv.json, geçişte node aktar.mjs');
else {
  const { anaVt, vt } = await import('./depo.mjs');
  const db = anaVt(), say = (q) => db.prepare(q).get().n;
  const kv = say("SELECT count(*) n FROM kv"), sip = say("SELECT count(*) n FROM kv WHERE k LIKE 'siparis:%'"), uye = say("SELECT count(*) n FROM kv WHERE k LIKE 'uye:%'");
  kv > 600 ? tamam(kv + ' KV kaydı') : dikkat(kv + ' KV kaydı: yalnız tema verisi var gibi (geçişte node aktar.mjs çalıştırılacak)');
  sip ? tamam(sip + ' sipariş, ' + uye + ' üye kaydı') : dikkat('sipariş kaydı yok (aktarım henüz yapılmamış)');
  for (const [k, ad] of [['ayar:eposta', 'e-posta ayarı'], ['ayar:pos', 'ödeme (POS) ayarı'], ['ayar:magaza', 'mağaza bilgileri']]) say(`SELECT count(*) n FROM kv WHERE k = '${k}'`) ? tamam(ad + ' var') : dikkat(ad + ' yok');
  const dkv = say("SELECT count(*) n FROM do_kv WHERE ns = 'CANLI'");
  dkv ? tamam('canlı takip deposu: ' + dkv + ' kayıt') : dikkat('canlı takip deposu boş (aktarımda gelir; gelmezse yalnız rapor geçmişi eksik kalır)');
  const g = existsSync(join(VD, 'do-GORSEL-gorsel.db')) ? vt('do-GORSEL-gorsel.db').prepare('SELECT count(DISTINCT yol) n FROM g').get().n : 0;
  g ? tamam(g + ' görsel') : dikkat('görsel deposu boş (aktarımda gelir; gelmezse görseller ilk istekte eski kaynaktan alınır)');
  // e-posta sunucusuna bağlantı (yalnız TCP; oturum açılmaz)
  const ep = db.prepare("SELECT v FROM kv WHERE k = 'ayar:eposta'").get();
  if (ep) { try {
    const a = JSON.parse(Buffer.from(ep.v).toString()), port = +a.port || 465;
    await new Promise((ok, red) => { const s = net.connect({ host: a.host, port, timeout: 8000 }, () => { s.destroy(); ok(); }); s.on('error', red); s.on('timeout', () => { s.destroy(); red(new Error('zaman aşımı')); }); });
    tamam('e-posta sunucusuna bağlanıldı (' + a.host + ':' + port + ')');
  } catch (e) { kotu('e-posta sunucusuna bağlanılamadı: ' + e.message + ' (hosting giden ' + 'SMTP portunu kapatıyor olabilir)'); } }
}

console.log('5) Dış bağlantılar');
for (const [ad, u] of [['Bilge (Ürün Bul asistanı)', 'https://hasturk-arama.halilc2007.workers.dev/'], ['Kargonomi', 'https://app.kargonomi.com.tr/'], ['Ziraat Katılım sanal POS', 'https://vpos.ziraatkatilim.com.tr/'], ['NetGSM', 'https://api.netgsm.com.tr/']]) {
  try { const r = await fetch(u, { method: 'HEAD', signal: AbortSignal.timeout(8000) }); tamam(ad + ' erişilebilir (HTTP ' + r.status + ')'); }
  catch (e) { dikkat(ad + ' erişilemedi: ' + (e.cause?.code || e.message)); }
}

console.log('\nSonuç: ' + (hata ? hata + ' hata' : 'hata yok') + (uyari ? ', ' + uyari + ' uyarı' : ''));
process.exit(hata ? 1 : 0);
