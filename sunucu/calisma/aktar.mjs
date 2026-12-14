#!/usr/bin/env node
// Geçiş günü: Cloudflare'deki canlı veriyi yerel SQLite'a aktarır.
//   CF_HESAP=<hesap> CF_TOKEN=<salt-okur KV token'ı> VERI_DIZIN=<veri klasörü> node aktar.mjs [--site https://tohumexpress.com] [--kv <namespace>] [--gorsel-anahtar <GORSEL_YUKLE>]
// Yapılanlar:
//   1) KV: tüm anahtarlar, değerler (ikili güvenli), metadata ve son kullanma tarihleriyle
//   2) Görsel deposu (Gorsel Durable Object): GORSEL_YUKLE verilirse tam liste, yoksa KV ve sitedeki /g/ bağlantıları taranır;
//      her dosya sitenin herkese açık /g/ adresinden indirilir ve yerel görsel deposuna yazılır.
//   --yalniz-yeni: yalnız yerelde OLMAYAN anahtarları ekler (DNS geçişi sırasında Cloudflare'e düşen siparişler için);
//      yerelde değişmiş kayıtların üstüne yazmaz, görsellere dokunmaz.
//   3) Sipariş sayacı ayrıca taşınmaz: kod yeni numarayı KV'deki en büyük sipariş numarasından türetir ve çakışmayı denetler.
// Betik yalnız OKUR; Cloudflare'de hiçbir şeyi değiştirmez. Token'ı iş bitince Cloudflare panelinden silin.
import { anaVt, islem, vt } from './depo.mjs';

const arg = (ad, vars) => { const i = process.argv.indexOf(ad); return i > 0 ? process.argv[i + 1] : vars; };
const HESAP = process.env.CF_HESAP || 'b2b24cfb7e9f7306c5b8f438c49c9bb1';
const NS = arg('--kv', 'bbb7fc66714d485d868ba1fcfde25a30');
const SITE = arg('--site', 'https://tohumexpress.com').replace(/\/$/, '');
const GA = arg('--gorsel-anahtar', process.env.GORSEL_YUKLE || '');
const YENI = process.argv.includes('--yalniz-yeni');
const TOKEN = process.env.CF_TOKEN || process.env.CLOUDFLARE_API_TOKEN;
if (!TOKEN) { console.error('CF_TOKEN gerekli (Cloudflare › My Profile › API Tokens › Workers KV Storage: Read)'); process.exit(1); }
const API = `https://api.cloudflare.com/client/v4/accounts/${HESAP}/storage/kv/namespaces/${NS}`;
const H = { Authorization: 'Bearer ' + TOKEN };
const TARAYICI = { 'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36' };

async function tekrar(fn, n = 5) { for (let i = 0; ; i++) { try { return await fn(); } catch (e) { if (i >= n - 1) throw e; await new Promise((r) => setTimeout(r, 1000 * 2 ** i)); } } }
async function havuz(liste, es, fn) { let i = 0; await Promise.all(Array.from({ length: es }, async () => { while (i < liste.length) { const x = liste[i++]; await fn(x); } })); }

// ---- 1) KV ----
console.log('KV anahtarları listeleniyor…');
const anahtarlar = []; let imlec = '';
do {
  const j = await tekrar(async () => { const r = await fetch(API + '/keys?limit=1000' + (imlec ? '&cursor=' + encodeURIComponent(imlec) : ''), { headers: H }); if (!r.ok) throw new Error('liste ' + r.status); return r.json(); });
  anahtarlar.push(...j.result); imlec = j.result_info?.cursor || '';
} while (imlec);
console.log(anahtarlar.length, 'anahtar');

const db = anaVt();
const ekle = db.prepare((YENI ? 'INSERT OR IGNORE' : 'INSERT OR REPLACE') + ' INTO kv (ns, k, v, exp, meta) VALUES (?, ?, ?, ?, ?)');
let bitti = 0, bayt = 0; const kayitlar = [];
const varolan = YENI ? new Set(db.prepare("SELECT k FROM kv WHERE ns = 'SIPARIS'").all().map((r) => r.k)) : null;
const alinacak = YENI ? anahtarlar.filter((a) => !varolan.has(a.name)) : anahtarlar;
if (YENI) console.log('yerelde olmayan', alinacak.length, 'anahtar alınacak');
await havuz(alinacak, 8, async (a) => {
  const v = await tekrar(async () => { const r = await fetch(API + '/values/' + encodeURIComponent(a.name), { headers: H }); if (r.status === 404) return null; if (!r.ok) throw new Error(a.name + ' ' + r.status); return new Uint8Array(await r.arrayBuffer()); });
  if (v) { kayitlar.push([a.name, v, a.expiration || null, a.metadata == null ? null : JSON.stringify(a.metadata)]); bayt += v.byteLength; }
  if (++bitti % 100 === 0) console.log('  ', bitti, '/', alinacak.length);
});
islem(db, () => { for (const k of kayitlar) { try { ekle.run('SIPARIS', ...k); } catch (e) { throw new Error('KV yazılamadı: ' + k[0] + ' (' + typeof k[1] + ' ' + (k[1] && k[1].byteLength) + '): ' + e.message); } } });
console.log('KV aktarıldı:', kayitlar.length, 'kayıt,', (bayt / 1048576).toFixed(1), 'MB');
if (YENI) { for (const [k] of kayitlar) console.log('  eklendi:', k.replace(/[^:]*@[^:]*/g, '…')); console.log('Bitti (yalnız yeni kayıtlar).'); process.exit(0); }

// ---- 2) Görsel deposu ----
let yollar = [];
if (GA) {
  const r = await fetch(SITE + '/api/gorsel', { headers: { 'x-yukle': GA, ...TARAYICI } });
  if (r.ok) yollar = await r.json(); else console.warn('Görsel listesi alınamadı (' + r.status + '), bağlantı taramasına geçiliyor');
}
if (!yollar.length) {
  const S = new Set(), dec = new TextDecoder();
  const tara = (t) => { for (const m of t.matchAll(/\/g\/([A-Za-z0-9_.\/-]{3,200}\.(?:webp|jpe?g|png|gif|svg|mp4|webm|avif))/g)) S.add(m[1]); };
  for (const [, v] of kayitlar) if (v.byteLength < 8e6) tara(dec.decode(v));
  for (const sayfa of ['/', '/sitemap.xml']) try { tara(await (await fetch(SITE + sayfa, { headers: TARAYICI })).text()); } catch (e) {}
  yollar = [...S];
  console.log('Bağlantı taramasında', yollar.length, 'görsel yolu bulundu (tam liste için --gorsel-anahtar verin)');
}
const gdb = vt('do-GORSEL-gorsel.db');
gdb.exec('CREATE TABLE IF NOT EXISTS g (yol TEXT NOT NULL, parca INTEGER NOT NULL, veri BLOB NOT NULL, PRIMARY KEY (yol, parca))');
const gsil = gdb.prepare('DELETE FROM g WHERE yol = ?'), gekle = gdb.prepare('INSERT INTO g (yol, parca, veri) VALUES (?, ?, ?)');
const PARCA = 1900000; let gn = 0, gyok = 0, gb = 0;
await havuz(yollar, 6, async (y) => {
  const r = await tekrar(() => fetch(SITE + '/g/' + y, { headers: TARAYICI }), 3).catch(() => null);
  if (!r || !r.ok) { gyok++; return; }
  const b = new Uint8Array(await r.arrayBuffer());
  islem(gdb, () => { gsil.run(y); for (let i = 0, p = 0; i < b.length || p === 0; i += PARCA, p++) gekle.run(y, p, b.slice(i, i + PARCA)); });
  gn++; gb += b.length; if (gn % 200 === 0) console.log('  görsel', gn, '/', yollar.length);
});
console.log('Görseller:', gn, 'aktarıldı,', (gb / 1048576).toFixed(1), 'MB;', gyok, 'bulunamadı (bunlar ilk istekte eski kaynaktan getirilir)');
console.log('Bitti. Sunucuyu yeniden başlatın.');
