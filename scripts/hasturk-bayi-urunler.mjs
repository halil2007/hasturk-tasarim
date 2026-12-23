// HasTürk Bayi ürün listesini HasTürk Ürün Bul verisinden (products.json) üretir: mağazadaki bütün HasTürk ürünleri (tüm markalar).
// Üst kategori = kök kategori adı, alt = ürünün doğrudan kategorisi. Ücretsiz rehber, kişiselleştirilen karışım ve fiyatsız ürünler girmez.
// Açıklamalar docs/bilgi/urunler-hasturk.json'dan alınır. Liste fiyatı = ikas satış fiyatı (KDV dahil); bayi iskontosu bunun üstünden hesaplanır.
// Bayi kataloğuna girmeyenler (sahip kararı, Aralık 2026): çiçekler (canlı çiçekli bitkiler, orkideler, yapay çiçek ve buketler) ve galvaniz yapılar (seralar, kemerler).
// Fideler ve bahçe yatakları kendi üst kategorisine çıkar (kategori bazlı bayi iskontosu için).
// Kullanım: node scripts/hasturk-bayi-urunler.mjs <products.json> <çıktı.json> [--ornek-kural] [--kategoriler <kategoriler.json>]
//   --kategoriler: KV "kategoriler" için başlangıç değeri (sıra, görünürlük, varsayılan kategori iskontosu)
//   --ornek-kural: birkaç üründe örnek koli / en az adet / kademe kuralı (yönetimden değiştirilir)
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const [, , GIRDI, CIKTI, ...EK] = process.argv;
if (!GIRDI || !CIKTI) { console.error('Kullanım: node scripts/hasturk-bayi-urunler.mjs <products.json> <çıktı.json> [--ornek-kural]'); process.exit(1); }
const HARIC = [/kullanım rehberi/i, /kendi toprak karışımını oluştur/i]; // ücretsiz rehber ve kişiselleştirilen ürün bayi kataloğuna girmez
const d = JSON.parse(readFileSync(GIRDI, 'utf8'));
const bilgi = new Map(JSON.parse(readFileSync(new URL('../docs/bilgi/urunler-hasturk.json', import.meta.url), 'utf8')).map((x) => [x.id, x]));
const C = new Map(d.cats.map((c) => [c.id, c]));
const KAT_HARIC = /^(çiçekli bitkiler|çiçekli saksı bitkileri|orkideler|yapay çiçekler ve buketler|galvaniz modüler yapılar|bahçe kemerleri|sera ve sebze yatağı setleri)$/i;
const UST_YAP = new Map([['Fideler', 'Fideler'], ['Bahçe Yatakları ve Kuleleri', 'Bahçe Yatakları ve Kuleleri']]); // alt kategori → kendi üst kategorisi
const zincir = (id) => { const L = []; let c = C.get(id); while (c) { L.push(c); c = C.get(c.p); } return L; }; // kendisinden köke
const kok = (id) => { const L = zincir(id); for (const c of L) if (UST_YAP.has(c.n)) return UST_YAP.get(c.n); return L.length ? L[L.length - 1].n : 'Diğer'; };
const KOK_HARIC = new Set(['Bitkiler', 'Kedi Ürünleri', 'Köpek Ürünleri', 'Halk Sağlığı Ürünleri']); // sahibin isteğiyle bayi kataloğuna girmeyen üst kategoriler (canlı bitki, evcil hayvan, halk sağlığı)
const haric = {}; // dışlanan ürün sayısı, kategori adına göre
const kod = (id) => 'HB-' + createHash('sha1').update(id).digest('hex').slice(0, 6).toUpperCase(); // SKU'su olmayan seçeneğe kalıcı kod
const kisa = (t) => String(t || '').replace(/\s+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, 1800);

const U = [];
for (const i of d.items) {
  if (!(+i.p > 0) || HARIC.some((r) => r.test(i.n))) continue;
  const hk = (i.c || []).flatMap(zincir).find((c) => KAT_HARIC.test(c.n)); if (hk) { haric[hk.n] = (haric[hk.n] || 0) + 1; continue; }
  { const ust = kok((i.c || [])[0]); if (KOK_HARIC.has(ust)) { haric[ust] = (haric[ust] || 0) + 1; continue; } }
  // ana kategori: öne çıkarılan (fide, yatak) dalda olan kategori, yoksa ilk kategori
  const c = (i.c || []).find((x) => zincir(x).some((z) => UST_YAP.has(z.n))) || (i.c || [])[0], b = bilgi.get(i.id);
  const varyantlar = (i.v && i.v.length ? i.v : [{ id: i.v1 || i.id, sku: i.sku, name: '', p: i.p, st: i.st }])
    .map((v) => ({ sku: String(v.sku || '').trim() || kod(v.id || i.id), ad: v.name || '', liste: +v.p || +i.p, stok: v.st == null ? null : +v.st, aktif: true }));
  U.push({ id: i.id, ad: i.n.trim(), slug: i.s, marka: String(i.b || '').trim() || 'HasTürk', kategori: c ? kok(c) : 'Diğer', alt: c && C.get(c) && C.get(c).p ? C.get(c).n : '', img: i.img || '', aciklama: b ? kisa(b.aciklama) : '', kdv: 20, aktif: true, varyantlar, kural: { koli: 0, sadece_koli: false, min: 1, adim: 1, kademe: [] } });
}
// SKU tekrarı olmasın (aynı kod iki seçenekte geçerse ikincisine ek)
const gor = new Set(); for (const u of U) for (const v of u.varyantlar) { let s = v.sku, n = 2; while (gor.has(s)) s = v.sku + '-' + n++; v.sku = s; gor.add(s); }

if (EK.includes('--ornek-kural')) {
  for (const u of U) {
    const ad = u.ad.toLocaleLowerCase('tr'), lt = u.varyantlar.some((v) => /^\d+ lt$/i.test(v.ad));
    if (u.kategori === 'Topraklar' && lt) u.kural.kademe = [{ min: 10, iskonto: 3 }, { min: 50, iskonto: 6 }];
    if (/^hastürk sıvı solucan gübresi/i.test(u.ad.trim()) || /hümix/i.test(ad)) { u.kural.koli = 12; u.kural.kademe = [{ min: 12, iskonto: 4 }, { min: 48, iskonto: 8 }]; }
    if (/torfu tablet/i.test(ad)) { u.kural.koli = 20; u.kural.sadece_koli = true; u.kural.min = 20; }
    if (/^hasturk solucan gübresi\s*$/i.test(u.ad.trim().replace('ü', 'u'))) u.kural.min = 2;
    if (/sıkıştırılmış cocopeat.*4-5/i.test(ad)) { u.kural.min = 5; u.kural.adim = 5; }
  }
}
writeFileSync(CIKTI, JSON.stringify(U));
const say = {}; for (const u of U) say[u.kategori] = (say[u.kategori] || 0) + 1;
console.log(U.length, 'ürün,', U.reduce((a, u) => a + u.varyantlar.length, 0), 'seçenek', JSON.stringify(say), '· kurallı:', U.filter((u) => u.kural.koli || u.kural.min > 1 || u.kural.kademe.length).length);
console.log('Dışlanan:', JSON.stringify(haric), 'toplam', Object.values(haric).reduce((a, b) => a + b, 0));
const ki = EK.indexOf('--kategoriler');
if (ki >= 0 && EK[ki + 1]) {
  const ISK = { Fideler: 15, Tohumlar: 20, 'Bahçe Yatakları ve Kuleleri': 10 }; // başlangıç varsayılan bayi iskontoları (yönetimden değiştirilir)
  const K = Object.entries(say).sort((a, b) => b[1] - a[1]).map(([ad], n) => ({ ad, sira: n + 1, gorunur: true, gorsel: '', iskonto: ISK[ad] ?? null }));
  writeFileSync(EK[ki + 1], JSON.stringify(K)); console.log('kategoriler:', K.map((k) => k.ad + (k.iskonto != null ? ' %' + k.iskonto : '')).join(', '));
}
