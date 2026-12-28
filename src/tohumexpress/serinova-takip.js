// Serinova takibi: serinovashop.com'daki tüm satış kalemlerini okur, bir önceki turla karşılaştırır ve bizdeki
// Serinova ürünlerini Serinova'ya eşitler (kullanıcı isteği, 13, 18 ve 28 Aralık 2026).
// Kaynak: site haritasındaki (sitemap.xml → sitemap_product_N.xml ve sitemap_image_N.xml) her /urun/ sayfası. Serinova her seçeneğe ayrı bir sayfa açar;
//   seçenek sayfasında stok kodu (sku), satış fiyatı (pageParams.salePrice, yoksa JSON-LD offers.price), stok (data-stockamount),
//   barkod, ana görsel ve üst ürün kimliği (parentId) vardır. Üst ürün sayfaları (parentId 0 ve seçenek grubu olan, ör. ...VTRN)
//   satış kalemi değildir; yalnız seçenekleri bağlamak için kullanılır. Sayfa başına tek istek (sepete dokunulmaz).
// Her turun sonunda (tur güvenli bittiyse):
//   - Stok: bizdeki Serinova seçeneklerinin stoğu Serinova'nınkine eşitlenir (ayar serinova_otomatik; Tohum Express'te depo sayımıyla).
//   - Fiyat: bizim fiyatımız = Serinova fiyatı × çarpan (Panel › Ayarlar › Otomasyonlar › Serinova fiyat çarpanı, varsayılan 1,25),
//     kuruşa yuvarlanır (yarım yukarı: 189,90 × 1,25 = 237,375 → 237,38). Yalnız bu turda başarıyla okunan sayfaların fiyatı uygulanır.
//     Serinova fiyatı bir turda ±%40'tan fazla değiştiyse otomatik uygulanmaz, e-postada "elle kontrol" listesine düşer
//     (bizdeki fiyat elle yeni hedefe getirilirse kabul edilmiş sayılır).
//   - Yeni seçenek: Serinova'da olup bizde olmayan satış kalemi, aynı üst üründen bir kardeşi bizde varsa o ürüne otomatik eklenir
//     (fiyat × çarpan, stok Serinova'dan, görsel Serinova sayfasındaki ana görsel; kendi alanımızda saklanır). Kardeşi olmayan
//     (tamamen yeni) ürün otomatik açılmaz: özgün açıklama ve SEO metni gerekir; e-postada "Serinova'da var, bizde yok" olarak bildirilir.
//   - Hariç tutulanlar (ayar serinova_haric; varsayılan Dr. Plant Cocopeat Toprak serisi): eklenmez, eksik sayılmaz.
//   - HasTürk ve Tarım Dünyası (ikas): aynı fiyat, stok ve yeni seçenek kuralları serinova-ikas.js ile (yalnız Tohum Express'ten).
// E-posta: eklenen, elle kontrol edilecek, eksik ya da hata varsa bildirim adresine hemen gider ("serinova_degisim"); yalnız olağan
// stok/fiyat değişikliği varsa günlük tedarikçi özetine (açıksa) bırakılır. Son rapor KV'de (RAPOR).
// Güvenlik: turda önceki turun %80'inden az kalem okunursa ya da sayfaların %10'undan fazlası okunamazsa tur "güvensiz" sayılır:
// kalkanlar raporlanmaz, kaybolan kalemlere dokunulmaz. Bir turda ürünlerimizin yarısından fazlası birden kapanacaksa stok uygulanmaz.
// İstek sınırı: saatlik zamanlayıcıda her seferinde en fazla ISTEK sayfa, PARALEL eşzamanlı; tur birkaç saatte biter, TUR_ARA sonra yenisi.
import { katalogOku, katalogYaz } from './katalog-api.js';
import { epostaOlay } from './eposta.js';
import { depoSayim, depolarOku } from './depo.js';
import { depoKoy } from './gorsel.js';

const SITE = 'https://www.serinovashop.com';
const UA = { 'User-Agent': 'Mozilla/5.0 (compatible; TohumExpressStokTakip)', 'Accept-Language': 'tr-TR,tr' };
export const DURUM = 'serinova-takip:durum', RAPOR = 'serinova-takip:rapor', ISTEK = 120, PARALEL = 4, TUR_ARA = 10 * 36e5;
export const CARPAN = 1.25, FIYAT_SINIR = 0.4;
// Sahibinin kararıyla satılmayan Serinova kalemleri (28 Aralık 2026): Dr. Plant Cocopeat Toprak 3/10/20/40 LT ve üst sayfası
export const HARIC = ['10-DRTOP111300', '10-DRTOP311300', '10-DRTOP411300', '10-DRTOP511300', 'COCOPEATTOPRAK081VTRN'];
export const KLASOR = '953a2786-2703-4f73-8ce6-cd126f76e942/';

const htmlCoz = (s) => String(s || '').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const BUYUK = (s) => String(s || '').trim().toUpperCase();

// Bizim fiyatımız: Serinova'nın kuruşa yuvarlanmış fiyatı × çarpan, kuruşa yarım yukarı yuvarlanır (199,89996 → 199,90 × 1,25 = 249,875 → 249,88)
export function bizFiyat(f, c = CARPAN) {
  const k = Math.round(+f * 100), m = +c > 0 ? +c : CARPAN; if (!(k > 0)) return null;
  return Math.round(k * m + 1e-6) / 100;
}
export const ayarCarpan = (a) => { const c = +((a || {}).serinova_carpan); return c >= 1 && c <= 5 ? c : CARPAN; };
export const ayarHaric = (a) => new Set((Array.isArray((a || {}).serinova_haric) ? a.serinova_haric : HARIC).map(BUYUK).filter(Boolean));

// Site haritası: /urun/ yolları ve alt haritalar (.xml)
export function haritaYollari(x) {
  return [...new Set([...String(x || '').matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => { try { return new URL(htmlCoz(m[1])).pathname; } catch (e) { return ''; } }).filter((y) => y.startsWith('/urun/')))];
}
export function altHaritalar(x) {
  return [...new Set([...String(x || '').matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => { try { return new URL(htmlCoz(m[1])).pathname; } catch (e) { return ''; } }).filter((y) => /sitemap_(product|image)_\d+\.xml$/i.test(y)))]; // seçenek sayfaları ürün haritasında değil, görsel haritalarında
}

// Ürün sayfası: kimlik, üst ürün, stok kodu, ad, fiyat, stok, barkod, ana görsel ve seçenek grupları
export function sayfaCoz(h) {
  h = String(h || ''); const i = h.indexOf('pageParams = {product:'); if (i < 0) return null;
  const pp = h.slice(i, i + 3000), al = (k) => { const m = new RegExp('[{,]\\s*' + k + ':\\s*("(?:[^"\\\\]|\\\\.)*"|[-\\d.]+|null)').exec(pp); if (!m || m[1] === 'null') return null; try { return JSON.parse(m[1]); } catch (e) { return null; } };
  const id = al('id'), sku = al('sku'); if (!id) return null;
  const st = /data-stockamount=['"]?(-?[\d.]+)/.exec(h);
  const ld = /"offers":\{[^}]*"price":"?([\d.]+)/.exec(h), av = /"availability":"https?:\/\/schema\.org\/(\w+)"/.exec(h);
  const bar = /Barkod Kodu[\s\S]{0,600}?(\d{8,14})/.exec(h);
  let img = String(al('primaryImageUrl') || ''); if (img) img = (img.startsWith('//') ? 'https:' + img : img).replace(/\?.*$/, '').replace(/_min(\.\w+)$/, '$1');
  const gruplar = h.split('data-group-id="').slice(1).map((p) => {
    const gid = (/^(\d+)/.exec(p) || [])[1], ops = [], gor = new Set();
    for (const m of p.matchAll(/data-option-id="(\d+)"\s+data-option-title="([^"]*)"/g)) if (!gor.has(m[1])) { gor.add(m[1]); ops.push({ id: m[1], ad: htmlCoz(m[2]) }); }
    return { id: gid, ops };
  }).filter((g) => g.id && g.ops.length);
  const stokta = av ? av[1] === 'InStock' : null;
  const fiyat = +al('salePrice') || (ld ? +ld[1] : 0) || null;
  return { id: String(id), ust: String(al('parentId') ?? '0'), sku: String(sku || '').trim(), ad: String(al('fullName') || ''), fiyat, stok: st ? Math.max(0, Math.floor(+st[1])) : stokta === false ? 0 : null, stokta, barkod: bar ? bar[1] : '', img, gruplar };
}

// Sayfa → satış kalemi (seçenek ya da seçeneksiz ürün) ya da üst ürün sayfası
export function sayfaKalem(s, yol) {
  if (!s || !s.sku) return null;
  if ((s.ust === '0' || !s.ust) && s.gruplar.length) return { ana: { id: s.id, sku: s.sku, ad: s.ad, u: yol } };
  return { kalem: { [s.sku]: { ad: s.ad.slice(0, 140), stok: s.stok == null ? 0 : s.stok, fiyat: s.fiyat, u: yol, p: s.ust && s.ust !== '0' ? s.ust : '', bar: s.barkod || '', img: s.img || '' } } };
}

// Bizdeki Serinova ürünleri: stok kodu → { slug, a (stok anahtarı), ad, stok, fiyat, deger, aktif } (KV kataloğu)
export function bizdekiler(K) {
  const M = {}; for (const [slug, u] of Object.entries(K || {})) { if (!u || !/serinova|dr\.? ?plant/i.test(String(u.marka || '') + ' ' + slug)) continue;
    const sec = Array.isArray(u.secenekler) ? u.secenekler : [];
    if (sec.length) for (const x of sec) { if (x && x.sku) M[BUYUK(x.sku)] = { slug, deger: x.deger || '', a: slug + '|' + (x.deger || ''), ad: (u.ad || slug) + ' – ' + (x.deger || ''), stok: x.stok != null ? +x.stok : (x.var ? null : 0), fiyat: x.fiyat != null ? +x.fiyat : null, aktif: u.aktif !== false }; }
    else if (u.sku) M[BUYUK(u.sku)] = { slug, deger: null, a: slug, ad: u.ad || slug, stok: u.stok != null ? +u.stok : null, fiyat: u.fiyat != null ? +u.fiyat : null, aktif: u.aktif !== false }; }
  return M;
}

// İki tur arasındaki farklar ve bizimle çelişkiler (saf işlev; test edilebilir)
export function karsilastir(once, simdi, biz, esik, oncekiYollar, yollar, guvenli) {
  const ilk = !once || !Object.keys(once).length, ad = (s) => (biz[s] && biz[s].ad) || (simdi[s] || once[s] || {}).ad || s;
  const kapanan = [], acilan = [], yeni = [], degisen = [], esikAlti = [], celiski = [];
  if (!ilk) {
    for (const [s, x] of Object.entries(simdi)) { const o = once[s];
      if (!o) { yeni.push({ sku: s, ad: ad(s), d: `Yeni seçenek/ürün · ${x.stok} adet${biz[s] ? '' : ' · bizde yok'}` }); continue; }
      if (o.stok > 0 && x.stok <= 0) kapanan.push({ sku: s, ad: ad(s), d: `Tükendi (önceki ${o.stok} adet)` });
      else if (o.stok <= 0 && x.stok > 0) acilan.push({ sku: s, ad: ad(s), d: `Yeniden stokta · ${x.stok} adet` });
      else if (o.stok !== x.stok) degisen.push({ sku: s, ad: ad(s), d: `${o.stok} → ${x.stok} adet (${x.stok - o.stok > 0 ? '+' : ''}${x.stok - o.stok})` });
    }
    if (guvenli) for (const [s, o] of Object.entries(once)) if (!simdi[s]) kapanan.push({ sku: s, ad: ad(s), d: 'Serinova\'dan kaldırıldı' });
    const oy = new Set(oncekiYollar || []); for (const y of yollar || []) if (oy.size && !oy.has(y)) yeni.push({ sku: '', ad: y.replace(/^\/urun\//, ''), d: 'Yeni ürün sayfası · ' + SITE + y });
  }
  for (const [s, x] of Object.entries(simdi)) if (x.stok > 0 && x.stok <= esik) esikAlti.push({ sku: s, ad: ad(s), stok: x.stok, d: `${x.stok} adet${(once[s] && once[s].stok > esik) ? ' · bugün eşiğin altına indi' : ''}`, yeniDustu: !!(once[s] && once[s].stok > esik) });
  esikAlti.sort((a, b) => a.stok - b.stok);
  for (const [s, b] of Object.entries(biz)) { if (!b.aktif) continue; const x = simdi[s];
    if (!x) { if (guvenli) celiski.push({ sku: s, ad: b.ad, d: 'Serinova\'da bulunamadı, bizde satışta' }); continue; }
    if (x.stok <= 0 && b.stok !== 0) celiski.push({ sku: s, ad: b.ad, d: `Serinova'da tükendi, bizde ${b.stok == null ? 'satışta' : b.stok + ' adet'}` });
    else if (x.stok > 0 && b.stok === 0) celiski.push({ sku: s, ad: b.ad, d: `Serinova'da ${x.stok} adet, bizde 0` });
  }
  return { ilk, kapanan, acilan, yeni, degisen, esikAlti, celiski };
}

// Serinova'da satışta olup bizde (hiçbir ürünümüzde) olmayan kalemler; hariç tutulanlar ve bu turda okunamayanlar sayılmaz
export function eksikler(simdi, biz, haric) {
  const H = haric || new Set(); return Object.entries(simdi).filter(([s, x]) => !x.eski && !biz[BUYUK(s)] && !H.has(BUYUK(s))).map(([s, x]) => ({ sku: s, ad: x.ad, fiyat: x.fiyat, stok: x.stok, u: x.u, p: x.p, img: x.img || '', bar: x.bar || '' }));
}

// Fiyat planı (saf işlev): bizdeki her Serinova kalemi için hedef = bizFiyat(Serinova, çarpan).
// Yalnız bu turda okunan (eski değil) ve fiyatı olan sayfalar; kabul edilmiş son Serinova fiyatına (kf) göre ±FIYAT_SINIR'dan büyük sıçrama elle kontrole.
// Dönen: { yaz: [{sku, slug, deger, once, yeni}], onay: [...], kabul: {sku: kabul edilen Serinova fiyatı} }
export function fiyatPlani(simdi, once, biz, carpan) {
  const yaz = [], onay = [], kabul = {};
  for (const [s, b] of Object.entries(biz)) {
    const x = simdi[s]; if (!x || x.eski || !(+x.fiyat > 0)) continue;
    const hedef = bizFiyat(x.fiyat, carpan), o = once && once[s], kf = o ? (o.kf ?? o.fiyat) : null;
    const sicrama = kf > 0 && Math.abs(+x.fiyat / kf - 1) > FIYAT_SINIR;
    if (sicrama && Math.round((b.fiyat || 0) * 100) !== Math.round(hedef * 100)) { onay.push({ sku: s, ad: b.ad, d: `Serinova ${kf} → ${x.fiyat} TL (%${Math.round((x.fiyat / kf - 1) * 100)}); bizde ${b.fiyat ?? '–'} TL, hedef ${hedef} TL · uygulanmadı` }); kabul[s] = kf; continue; }
    kabul[s] = +x.fiyat;
    if (Math.round((b.fiyat ?? -1) * 100) !== Math.round(hedef * 100)) yaz.push({ sku: s, slug: b.slug, deger: b.deger, ad: b.ad, once: b.fiyat, yeni: hedef, d: `${b.fiyat ?? '–'} → ${hedef} TL (Serinova ${Math.round(x.fiyat * 100) / 100} TL)` });
  }
  return { yaz, onay, kabul };
}

// Fiyatları KV kataloğuna yazar: en son katalog okunur, yalnız fiyat alanları değişir (seçenekli üründe ürün fiyatı = en düşük seçenek)
export async function fiyatYaz(env, yaz) {
  if (!yaz.length) return [];
  const K = await katalogOku(env), simdi = new Date().toISOString(), yapilan = [], dokunulan = new Set();
  for (const x of yaz) { const c = K[x.slug]; if (!c) continue;
    if (x.deger != null && Array.isArray(c.secenekler)) { const y = c.secenekler.find((z) => (z.deger || '') === x.deger && BUYUK(z.sku) === BUYUK(x.sku)); if (!y) continue; y.fiyat = x.yeni; }
    else if (x.deger == null && BUYUK(c.sku) === BUYUK(x.sku)) c.fiyat = x.yeni; else continue;
    dokunulan.add(x.slug); yapilan.push(x);
  }
  for (const s of dokunulan) { const c = K[s]; if (Array.isArray(c.secenekler) && c.secenekler.length) c.fiyat = Math.min(...c.secenekler.map((z) => +z.fiyat || Infinity)); c.guncelleme = simdi; }
  if (yapilan.length) await katalogYaz(env, K);
  return yapilan;
}

// Serinova adından seçenek parçaları: "Zambak Saksı 4 NO - Antrasit" → { renk: 'Antrasit', boy: '4 No' }
export function secenekParca(ad) {
  const m = /^(.*?)(?:\s+-\s+|\s+–\s+)([^-–]+)$/.exec(String(ad || '').trim()); if (!m) return null;
  const renk = m[2].trim(), b = /(\d+(?:[.,]\d+)?\s*(?:NO|LT|L)|Set|Full Takım)$/i.exec(m[1].trim());
  const boy = b ? b[1].replace(/\s*NO$/i, ' No').replace(/\s*LT$/i, ' Lt').replace(/^set$/i, 'Set') : '';
  return { renk, boy };
}
// Bizdeki seçenek adı, ürünün seçenek tipine göre (Renk / Boy, Renk, Boy); kardeşlerin adını aynı kuralla üretebiliyorsa güvenilir
export function degerKur(tip, p) {
  if (!p) return null; const t = String(tip || '').toLocaleLowerCase('tr');
  if (/^renk\s*\/\s*(boy|numara|no)$/.test(t)) return p.renk && p.boy ? `${p.renk} / ${p.boy}` : null;
  if (/^renk$/.test(t)) return p.renk || null;
  if (/^(boy|numara)$/.test(t)) return p.boy || null;
  return null;
}

// Yeni seçeneklerin planı (saf işlev): kardeşi (aynı Serinova üst ürünü) bizde olan eksik kalem → { slug, deger, ... }; olmayan → bekleyen
export function eklemePlani(eksik, simdi, biz, K) {
  const ekle = [], bekle = [];
  for (const x of eksik) {
    const kardes = Object.entries(simdi).filter(([s, y]) => s !== x.sku && x.p && y.p === x.p && biz[BUYUK(s)]).map(([s, y]) => [s, y, biz[BUYUK(s)]]);
    const slugs = [...new Set(kardes.map((k) => k[2].slug))];
    if (!kardes.length) { bekle.push({ ...x, d: 'Tamamen yeni ürün: bizde aynı üründen seçenek yok; özgün açıklama ve SEO metniyle eklenmeli · ' + SITE + x.u }); continue; }
    if (slugs.length !== 1) { bekle.push({ ...x, d: 'Kardeş seçenekler bizde birden çok üründe: ' + slugs.join(', ') }); continue; }
    const slug = slugs[0], c = K[slug];
    if (!c || !Array.isArray(c.secenekler) || !c.secenekler.length) { bekle.push({ ...x, d: 'Bizdeki ürün (' + slug + ') seçeneksiz; seçenek elle eklenmeli' }); continue; }
    const tutar = kardes.every(([, y, b]) => degerKur(c.secenekTip, secenekParca(y.ad)) === b.deger);
    const deger = degerKur(c.secenekTip, secenekParca(x.ad));
    if (!tutar || !deger) { bekle.push({ ...x, d: `Seçenek adı çıkarılamadı (${slug}, tip ${c.secenekTip || '–'}); elle eklenmeli` }); continue; }
    if (c.secenekler.some((z) => (z.deger || '').toLocaleLowerCase('tr') === deger.toLocaleLowerCase('tr'))) { bekle.push({ ...x, d: `${slug} ürününde "${deger}" seçeneği zaten var (başka stok koduyla)` }); continue; }
    ekle.push({ ...x, slug, deger, tip: c.secenekTip });
  }
  return { ekle, bekle };
}

// Görsel adı: <ürün adresi>-v-<seçenek> (içe aktarmadaki biçim)
export const gorselAdi = (slug, deger) => slug + '-v-' + String(deger).toLocaleLowerCase('tr').replace(/ı/g, 'i').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Yeni seçenekleri Tohum Express kataloğuna ekler (görsel Serinova'dan alınıp kendi depomuza konur). Dönen: { eklenen, hata }
export async function secenekEkle(env, ekle, carpan, f = fetch) {
  const eklenen = [], hata = [];
  if (!ekle.length) return { eklenen, hata };
  const K = await katalogOku(env), simdi = new Date().toISOString();
  for (const x of ekle) {
    const c = K[x.slug]; if (!c || !Array.isArray(c.secenekler)) { hata.push({ sku: x.sku, ad: x.ad, d: 'ürün bulunamadı: ' + x.slug }); continue; }
    if (c.secenekler.some((z) => BUYUK(z.sku) === BUYUK(x.sku))) continue;
    const fiyat = bizFiyat(x.fiyat, carpan); if (!fiyat) { hata.push({ sku: x.sku, ad: x.ad, d: 'fiyat okunamadı; eklenmedi' }); continue; }
    let img = c.img || '';
    if (x.img && env.GORSEL) {
      try { let r = await f(x.img, { headers: UA, signal: AbortSignal.timeout(20000), cf: { image: { width: 1080, format: 'webp', quality: 85 } } }); // bölgede görsel dönüştürme açıksa 1080 px webp; değilse özgün dosya
        if (!r.ok) r = await f(x.img, { headers: UA, signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error('görsel ' + r.status);
        const b = await r.arrayBuffer(), ad = KLASOR + gorselAdi(x.slug, x.deger); let ok = true;
        for (const n of [360, 540, 720, 1080]) ok = (await depoKoy(env, ad + '/image_' + n + '.webp', b)) && ok;
        if (ok) img = ad + '/image_540.webp'; else hata.push({ sku: x.sku, ad: x.ad, d: 'görsel depoya yazılamadı; ürün görseli kullanıldı' });
      } catch (e) { hata.push({ sku: x.sku, ad: x.ad, d: 'görsel alınamadı (' + String(e.message || e).slice(0, 80) + '); ürün görseli kullanıldı' }); }
    }
    const stok = Math.max(0, Math.floor(+x.stok || 0));
    c.secenekler.push({ deger: x.deger, fiyat, eski: null, stok, var: stok > 0, img, id: crypto.randomUUID(), sku: x.sku, barkod: x.bar || '' });
    c.fiyat = Math.min(...c.secenekler.map((z) => +z.fiyat || Infinity)); c.guncelleme = simdi;
    eklenen.push({ sku: x.sku, ad: (c.ad || x.slug) + ' – ' + x.deger, slug: x.slug, deger: x.deger, d: `${fiyat} TL · ${stok} adet · ${SITE + x.u}` });
  }
  if (eklenen.length) await katalogYaz(env, K);
  return { eklenen, hata };
}

// Bizdeki stoğu Serinova'ya eşitlenecek kalemler (saf işlev). hataYol: bu turda okunamayan sayfalar (önceki bilgi, uygulanmaz)
export function eslesecek(simdi, biz, hataYol, guvenli) {
  const H = new Set(hataYol || []), S = [];
  for (const [s, b] of Object.entries(biz)) { const x = simdi[s]; if (x && (x.eski || H.has(x.u))) continue;
    const t = x ? Math.max(0, Math.floor(+x.stok || 0)) : guvenli && !H.size ? 0 : null; // sayfası okunamamış olabilir: hata varken kaybolan kaleme dokunulmaz
    if (t != null && b.stok !== t) S.push([b.a, t, { sku: s, ad: b.ad, d: `Stok ${b.stok == null ? '—' : b.stok} → ${t}` + (x ? (t === 0 ? ' (Serinova\'da tükendi)' : b.stok === 0 ? ' (yeniden satışta)' : '') : ' (Serinova\'dan kaldırıldı)') }]); }
  const kapa = S.filter((x) => x[1] === 0).length, n = Object.keys(biz).length;
  return { S, fazla: n > 0 && kapa > Math.max(10, n * 0.5) };
}

export async function serinovaUygula(env, BASE, simdi, hataYol, guvenli) {
  const { S, fazla } = eslesecek(simdi, bizdekiler(await katalogOku(env)), hataYol, guvenli);
  if (fazla) return { stok: [], onay: S.map((x) => x[2]), fazla: true };
  if (S.length) { const L = await depolarOku(env), d = L && [...L].filter((x) => x.aktif !== false && x.satis !== false && x.id !== 'bitkim').sort((x, y) => (+x.oncelik || 99) - (+y.oncelik || 99))[0];
    if (d) await depoSayim(env, BASE, S.map(([a, n]) => [a, n]), d.id, { ref: 'Serinova takibi', kim: 'Sistem (Serinova)' });
    else { const { stokAyarla } = await import('./katalog-api.js'); await stokAyarla(env, BASE, S.map(([a, n]) => [a, n]), 'esitle'); } }
  return { stok: S.map((x) => x[2]), onay: [] };
}

const hataMetni = (e) => String((e && e.message) || e).slice(0, 200);

export async function serinovaTakip(env, opt = {}) {
  if (!env || !env.SIPARIS) return null;
  const f = opt.fetch || fetch, simdi = opt.simdi || Date.now();
  // Kaynağı yormamak için her işçi istekler arası bekler; 429'da (çok istek) bekleyip en fazla iki kez yeniden dener
  const ara = opt.bekle ?? 250, uyu = (ms) => (ms > 0 ? new Promise((r) => setTimeout(r, ms)) : null);
  const al = async (y) => { for (let d = 0; ; d++) { await uyu(ara); const r = await f(SITE + y, { headers: UA, signal: AbortSignal.timeout(20000) });
    if (r.ok) return r.text(); if (r.status === 429 && d < 2) { await uyu((ara || 1) * 20 * (d + 1)); continue; } throw new Error(y + ' ' + r.status); } };
  let D = (await env.SIPARIS.get(DURUM, { type: 'json' })) || {};
  if (!D.yollar || D.i >= D.yollar.length) {
    if (D.bitis && simdi - D.bitis < TUR_ARA && !opt.zorla) return null; // son turun üzerinden yeterli süre geçmedi
    if (!Object.keys(bizdekiler(await katalogOku(env))).length) { await env.SIPARIS.put(DURUM, JSON.stringify({ ...D, bitis: simdi, yok: true })); return null; } // Serinova ürünü olmayan site
    let y = [];
    try { const k = await al('/sitemap.xml'); y = haritaYollari(k); for (const a of altHaritalar(k)) y.push(...haritaYollari(await al(a))); } catch (e) { y = []; }
    if (!y.length) try { y = haritaYollari(await al('/xml/sitemap_product_1.xml')); } catch (e) { y = []; }
    y = [...new Set(y)];
    if (!y.length) { // site haritası okunamadı: sessiz kalınmaz, günde en fazla bir kez bildirilir
      if (!D.haritaHata || simdi - D.haritaHata > 20 * 36e5) { D.haritaHata = simdi; await env.SIPARIS.put(DURUM, JSON.stringify(D)); await (opt.acil || ((v) => epostaOlay(env, 'serinova_degisim', v)))({ tarih: new Date(simdi).toISOString(), urun: 0, okunan: 0, hatalar: [{ ad: 'Serinova site haritası', d: 'okunamadı; tarama başlamadı (bir saat sonra yeniden denenir)' }] }); }
      return null;
    }
    D = { yollar: y, i: 0, gorulen: {}, ana: {}, hata: [], onceki: D.gorulen || {}, oncekiYollar: D.sonYollar || [], basla: simdi };
  }
  D.ana = D.ana || {};
  const sinir = Math.min(D.yollar.length, D.i + (opt.istek || ISTEK));
  const isci = async () => { while (D.i < sinir) { const y = D.yollar[D.i++];
    try { const k = sayfaKalem(sayfaCoz(await al(y)), y); if (!k) throw new Error('çözülemedi ' + y); if (k.ana) D.ana[k.ana.id] = k.ana; else Object.assign(D.gorulen, k.kalem); }
    catch (e) { D.hata.push(y); for (const [s, o] of Object.entries(D.onceki)) if (o.u === y && !D.gorulen[s]) D.gorulen[s] = { ...o, eski: 1 }; } } }; // okunamayan sayfa: önceki bilgi korunur, uygulanmaz
  await Promise.all(Array.from({ length: opt.paralel || PARALEL }, isci));
  if (D.i >= D.yollar.length) { D = await turBitti(env, D, simdi, opt); }
  await env.SIPARIS.put(DURUM, JSON.stringify(D));
  return D;
}

async function turBitti(env, D, simdi, opt) {
  const a = { ...(opt.ayar || {}) }, esik = Math.max(0, +(a.serinova_esik ?? 10) || 0), carpan = ayarCarpan(a), haric = ayarHaric(a);
  for (const s of Object.keys(D.gorulen)) if (haric.has(BUYUK(s))) delete D.gorulen[s]; // satmadığımız kalemler hiç sayılmaz
  const K0 = await katalogOku(env), biz = bizdekiler(K0), n = Object.keys(D.gorulen).length, no = Object.keys(D.onceki).length;
  const guvenli = n > 0 && (!no || n >= no * 0.8) && D.hata.length <= Math.max(3, D.yollar.length * 0.1);
  const k = karsilastir(D.onceki, D.gorulen, biz, esik, D.oncekiYollar, D.yollar, guvenli);
  const hatalar = [], otomatik = a.serinova_otomatik !== false;
  let u = { otomatik: false, stok: [], onay: [] }, fiyat = { yaz: [], onay: [], kabul: {} }, fiyatYapilan = [], eklenen = [], bekleyen = [];
  // Yeni seçenekler (önce eklenir ki aynı turda fiyat/stok da doğru olsun)
  const eksik = eksikler(D.gorulen, biz, haric);
  if (n > 0) {
    const P = eklemePlani(eksik, D.gorulen, biz, K0); bekleyen = P.bekle;
    if (otomatik && P.ekle.length) { try { const r = await secenekEkle(env, P.ekle, carpan, opt.fetch || fetch); eklenen = r.eklenen; hatalar.push(...r.hata); } catch (e) { hatalar.push({ ad: 'Tohum Express: yeni seçenek ekleme', d: hataMetni(e) }); } }
    else bekleyen.push(...P.ekle.map((x) => ({ ...x, d: 'Otomatik ekleme kapalı (Stoğu otomatik güncelle): ' + x.slug + ' / ' + x.deger })));
  }
  if (n > 0 && !k.ilk && otomatik && opt.BASE) { try { u = { ...(await serinovaUygula(env, opt.BASE, D.gorulen, D.hata, guvenli)), otomatik: true }; const Y = new Set(u.stok.map((x) => x.sku)); k.celiski = k.celiski.filter((x) => !Y.has(x.sku)); } catch (e) { u.hata = hataMetni(e); hatalar.push({ ad: 'Tohum Express: stok eşitleme', d: u.hata }); } }
  if (n > 0 && otomatik) { try { fiyat = fiyatPlani(D.gorulen, D.onceki, bizdekiler(await katalogOku(env)), carpan); fiyatYapilan = await fiyatYaz(env, fiyat.yaz); } catch (e) { hatalar.push({ ad: 'Tohum Express: fiyat eşitleme', d: hataMetni(e) }); } }
  for (const [s, x] of Object.entries(D.gorulen)) { const kf = fiyat.kabul[s] ?? (D.onceki[s] && (D.onceki[s].kf ?? D.onceki[s].fiyat)); if (kf != null) x.kf = kf; } // kabul edilmiş son Serinova fiyatı (sıçrama denetimi)
  // HasTürk ve Tarım Dünyası (ikas)
  let ikas = [];
  if (n > 0 && otomatik && opt.ikas) { try { ikas = await opt.ikas({ simdi: D.gorulen, onceki: D.onceki, hataYol: D.hata, guvenli, carpan, haric, ana: D.ana }); } catch (e) { hatalar.push({ ad: 'HasTürk / Tarım Dünyası (ikas)', d: hataMetni(e) }); } }
  for (const m of ikas) { if (m.hata) hatalar.push({ ad: m.ad + ' (ikas)', d: m.hata }); for (const h of m.dogrulama || []) hatalar.push({ ad: m.ad + ' (ikas doğrulama)', d: h }); }
  const eklenenSku = new Set([...eklenen.map((x) => x.sku), ...ikas.flatMap((m) => (m.eklenen || []).map((x) => x.sku))]);
  const rapor = { tarih: new Date(simdi).toISOString(), urun: D.yollar.length, ust: Object.keys(D.ana).length, okunan: n, hata: D.hata.slice(0, 50), esik, carpan, guvenli, ...k,
    eksik: bekleyen.filter((x) => !eklenenSku.has(x.sku)), eklenen, hatalar,
    fiyat: { yapilan: fiyatYapilan.map((x) => ({ sku: x.sku, ad: x.ad, d: x.d })), onay: fiyat.onay },
    ikas: ikas.map((m) => ({ ad: m.ad, store: m.store, eslesen: m.eslesen, fiyat: m.fiyat || [], stok: m.stok || [], eklenen: m.eklenen || [], bekleyen: m.bekleyen || [], onay: m.onay || [], durduruldu: m.durduruldu || null, hata: m.hata || null })),
    uygulanan: u };
  await env.SIPARIS.put(RAPOR, JSON.stringify(rapor));
  const ikasIs = rapor.ikas.some((m) => m.fiyat.length || m.stok.length || m.eklenen.length || m.bekleyen.length || m.durduruldu);
  const acil = eklenen.length || hatalar.length || fiyat.onay.length || rapor.eksik.length || rapor.ikas.some((m) => m.eklenen.length || m.bekleyen.length || m.onay.length || m.durduruldu) || u.onay.length;
  const var_ = acil || ikasIs || fiyatYapilan.length || k.kapanan.length || k.acilan.length || k.yeni.length || k.degisen.length || k.celiski.length || u.stok.length || k.esikAlti.some((x) => x.yeniDustu) || (k.ilk && k.esikAlti.length);
  if (acil && a.serinova_takip !== false) await (opt.acil || ((v) => epostaOlay(env, 'serinova_degisim', v)))(rapor); // eklenen, eksik, elle kontrol ve hatalar beklemeden
  else if (var_ && a.serinova_takip !== false) await (opt.bildir || ((v) => epostaOlay(env, 'serinova_degisim', v)))(rapor);
  return { bitis: simdi, gorulen: D.gorulen, ana: D.ana, sonYollar: D.yollar };
}
