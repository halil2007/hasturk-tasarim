// "Kendi Toprak Karışımını Oluştur" ürünü için Ürün Bul'un Toprağını Hazırla sihirbazı (Bilge Bey'in karışım tarifi):
//   GET /urunbul/karisim.json : sihirbazın bileşen ve litre fiyat listesi. Her istekte ürünün kişiselleştirme setinden
//       (Panel › Ürünler › Tanımlamalar › Kişiselleştirmeler) üretilir; panelde fiyat değişince sihirbaz da aynı fiyatı gösterir.
//       Set biçimi: her bileşen için "evet" kutucuğu (kimliği = Bilge Bey tarif anahtarı, ör. sphagnum) ve ona bağlı
//       "<kimlik>-l" litre seçimi (değer adı "10 Litre", "0,5 Litre"). Not alanı kimliği "not".
//       Ürün yoksa, pasifse ya da stokta yoksa 404 (sihirbaz görünmez, Bilge Bey hazır toprak önerir).
//   GET /urunbul/tarif : bitkiye göre karışım oranları. İstekte bitki adı varsa (b=…, sihirbazda yazılan ad; köprü
//       taslak/tohumexpress-urunbul/kopru.js ekler) ve bitki karışım tablosunda bulunursa (Türkçe ad, Latince ad ya da
//       eşleştirme adı) oranlar tablodan verilir; yoksa istek Bilge Bey'in /tarif ucuna (hasturk-arama) olduğu gibi iletilir.
//       Tablo: veri/tohumexpress/karisim-formuller.json (yayın betiği worker'a KARISIM_FORMUL olarak gömer; bkz.
//       scripts/tohumexpress-karisim-formul.py). Yanıt biçimi Bilge Bey'inkiyle aynı: { ok, kaynak, parts: [[ölçü, anahtar]] };
//       ölçüler toplam 10 (10 litrede 1 ölçü = 1 litre). kaynak "hg-…" ile başlamalı: Ürün Bul yalnız onu sunucu tarifi sayar.
// Sepete ekleme ürün sayfasındaki kişiselleştirmeyle aynı yoldan gider (teKis + "slug~iz" satırı); fiyat ödemede
// kisiselHesapla ile sunucuda yeniden hesaplanır.
import { kisiselSetler } from './kisisel.js';

export const KARISIM_SLUG = 'kendi-toprak-karisimini-olustur';
const UZAK = 'https://hasturk-arama.halilc2007.workers.dev';
const js = (o, st = 200, cc = 'public, max-age=300') => new Response(JSON.stringify(o), { status: st, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': st === 200 ? cc : 'no-store' } });

// "0,5 Litre" → 0.5
export const litre = (ad) => { const m = String(ad || '').replace(',', '.').match(/^\s*(\d+(?:\.\d+)?)\s*(?:l|lt|litre)\b/i); return m ? +m[1] : null; };

export function karisimVeri(c, set) {
  if (!c || c.aktif === false || !set || !Array.isArray(set.secenekler)) return null;
  if (c.stok != null && +c.stok <= 0) return null;
  const S = set.secenekler, bilesen = [];
  for (const x of S) {
    if (x.tur !== 'evet') continue;
    const l = S.find((y) => y.id === x.id + '-l' && y.tur === 'secim' && y.kosul && y.kosul.secenek === x.id);
    if (!l) continue;
    const d = l.degerler.map((v) => [litre(v.ad), v.ad, Math.round(((+v.fiyat || 0) + (+x.fiyat || 0)) * 100) / 100]).filter((r) => r[0] > 0).sort((a, b) => a[0] - b[0]);
    if (d.length) bilesen.push({ k: x.id, ad: x.baslik, cb: x.id, ch: l.id, d });
  }
  if (!bilesen.length) return null;
  const n = S.find((y) => y.id === 'not' && (y.tur === 'yazi' || y.tur === 'paragraf'));
  return { urun: KARISIM_SLUG, varyant: KARISIM_SLUG, set: set.id, taban: +c.fiyat || 0, bilesen, not: n ? { id: n.id, ad: n.baslik, max: n.uzunluk || 250 } : undefined };
}

// Türkçe harfsiz küçük harf, yalnız harf/rakam (tablodaki "adlar" ile aynı biçim)
export const katla = (s) => String(s || '').toLocaleLowerCase('tr-TR').replace(/[çğıöşüâîû]/g, (c) => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' })[c])
  .normalize('NFKD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter(Boolean).join(' ');

// Bitki adı → tablodaki bitki. Ad yazılan metinde tam kelime olarak (kısa bir ekle: "güller", "kahvem") geçmeli; birden
// fazla ad uyarsa en uzunu kazanır ("hercai menekşe" > "menekşe").
const DIZIN = new WeakMap();
export function formulBul(tablo, ad) {
  const L = tablo && Array.isArray(tablo.bitkiler) ? tablo.bitkiler : null, q = katla(ad);
  if (!L || q.replace(/ /g, '').length < 3) return null;
  let D = DIZIN.get(tablo);
  if (!D) {
    D = [];
    for (const b of L) for (const n of b.adlar || []) if (n.length >= 3) D.push([new RegExp('(^| )' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[a-z]{0,' + (n.length <= 3 ? 3 : 4) + '}( |$)'), n.length, b]);
    DIZIN.set(tablo, D);
  }
  let en = null, bl = 0;
  for (const [re, n, b] of D) if (n > bl && re.test(q)) { en = b; bl = n; }
  return en;
}

// Ürün Bul (public/pm-search.js, KAR_AD) dere kumu ve zeoliti henüz tanımıyor: tarif metninde adı "undefined" çıkar,
// bileşen satırı görünmez. Widget bu iki anahtarı tanıyana kadar sihirbaza en yakın bileşenle verilir (tam=1 isteyen
// istemciye tablodaki gerçek anahtarlar). Dere kumu → kırmızı pomza lav taşı (süzülmeyi artıran iri mineral),
// zeolit → vermikülit (su ve besin tutan mineral). Widget'a eklenince bu eşleme silinebilir.
export const WIDGET_KARSILIK = { 'dere-kumu': 'pomza', zeolit: 'vermikulit' };
export function widgetParca(parts) {
  const x = [];
  for (const [n, k0] of parts) {
    const k = WIDGET_KARSILIK[k0] || k0, v = x.find((r) => r[1] === k);
    if (v) v[0] = Math.round((v[0] + n) * 100) / 100; else x.push([n, k]);
  }
  return x;
}

export function tabloTarif(tablo, ad, tam) {
  const b = formulBul(tablo, ad);
  if (!b) return null;
  return { ok: true, kaynak: 'hg-tablo', bitki: b.ad, latin: b.latin || undefined, parts: tam ? b.parts : widgetParca(b.parts) };
}

export async function karisimYanit(req, env, p, url, katalogOku, tablo) {
  if (p === '/urunbul/karisim.json') {
    if (req.method !== 'GET' && req.method !== 'HEAD') return js({ ok: false }, 405);
    let K = null, setler = []; try { K = await katalogOku(env); setler = await kisiselSetler(env); } catch (e) {}
    const c = K && K[KARISIM_SLUG], set = c && c.kisisel && setler.find((s) => s.id === c.kisisel);
    const v = karisimVeri(c, set);
    return v ? js(v) : js({ ok: false, why: 'yok' }, 404);
  }
  if (p === '/urunbul/tarif') {
    if (req.method !== 'GET') return js({ ok: false }, 405);
    const ad = (url.searchParams.get('b') || url.searchParams.get('bitki') || '').slice(0, 80);
    const t = ad && tabloTarif(tablo, ad, url.searchParams.get('tam') === '1');
    if (t) return js(t, 200, 'public, max-age=3600');
    const istek = new Request(UZAK + '/tarif' + url.search.slice(0, 600), { method: 'GET' });
    let r; try { r = await (env.BILGE && env.BILGE.fetch ? env.BILGE.fetch(istek) : fetch(istek)); } catch (e) { return js({ ok: false, why: 'baglanti' }, 502); }
    return new Response(await r.text(), { status: r.status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': r.ok ? 'public, max-age=3600' : 'no-store' } });
  }
  return null;
}
