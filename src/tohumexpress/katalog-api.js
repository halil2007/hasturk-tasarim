import { setDisa } from './kisisel.js';
// Tohum Express ürün kataloğu: canlı katman (Cloudflare KV, anahtar "katalog") ve ürün API'si.
import { gkatBul, gkatVar, gkatVarsayilan } from './google-kategori.js';
import { guvenliHtml } from './temizlik.js';
// Yayın betiği (scripts/tohumexpress-taslak-yayinla.py) BASE'i (sayfalara gömülü ürünler, seçenekler, paketler, ikas kimlikleri) Worker'a gömer.
//
// Canlı katman yalnız değişenleri tutar: { slug: { ad, marka, fiyat, eski, stok, img, kategori, aciklama, galeri, secenekler, secenekTip, aktif, yeni, urun_id, id, sku, barkod, guncelleme } }
//   stok: sayı. Hiç stok gönderilmemiş üründe stok bilinmez (null); o zaman sayfadaki var/yok bilgisi geçerli kalır.
//   secenekler: [{ deger, fiyat, eski, stok, var, img, id, sku, barkod }] — bir seçenek değişince tam liste saklanır.
// Sayfalar açılırken bu katman window.CANLI olarak sayfaya eklenir; sayfa kodu ürün listesine uygular.

export const KATEGORILER = ['fide', 'sebze', 'ata', 'aroma', 'cicek', 'cim', 'meyve', 'set', 'toprak', 'gubre', 'yatak', 'saksi', 'ekipman', 'hasere', 'bitki'];
const CDN = 'https://tohumexpress.com/g/';
const IKAS = 'https://cdn.myikas.com/images/'; // eski adres: yapıştırılan ikas bağlantıları da kendi yolumuza çevrilir

export async function katalogOku(env) {
  if (!env || !env.SIPARIS) return {};
  return (await env.SIPARIS.get('katalog', { type: 'json' })) || {};
}
// Ürün kartında fareyle ikinci görsel (KART2, yayın betiği): katalog ürünlerinin ana görselden farklı ilk galeri görseli { anahtar: yol }.
// Herkese açık, yalnız görsel yolları; 10 dk bellekte. Gizli/pasif ürünler verilmez.
let K2 = null;
export async function kart2(env) {
  if (!K2 || Date.now() - K2.t > 600e3) {
    const K = await katalogOku(env), o = {}, dir = (x) => { const a = String(x || '').split('/'); return a.length > 1 ? a[a.length - 2] : x; };
    for (const [s, c] of Object.entries(K)) { if (!c || c.aktif === false || c.gizle || !Array.isArray(c.galeri) || c.galeri.length < 2) continue; const ana = dir(c.img || c.galeri[0]), y = c.galeri.find((x) => x && dir(x) !== ana); if (y) o[s] = y; }
    K2 = { t: Date.now(), b: JSON.stringify(o) };
  }
  return new Response(K2.b, { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=600' } });
}
export async function katalogYaz(env, K) { await env.SIPARIS.put('katalog', JSON.stringify(K)); try { await env.SIPARIS.delete('urunbul-canli'); } catch (e) {} } // Ürün Bul canlı görüntüsü hemen yenilensin
// Stok ekle ya da eşitle (satın alma teslimi, stok sayımı): [[anahtar, adet]]; bilinmeyen stok 0'dan başlar. Değişenleri döner.
export async function stokAyarla(env, BASE, kalemler, mod = 'ekle') {
  const K = await katalogOku(env), out = [];
  for (const [anahtar, n0] of kalemler) { const n = Math.max(0, parseInt(n0, 10) || 0), [slug, deger] = String(anahtar).split('|');
    if (!Object.hasOwn(BASE.urun, slug) && !(K[slug] && K[slug].yeni)) continue; const c = K[slug] || (K[slug] = {});
    if (deger) { if (!c.secenekler) { const S = secenekler(slug, BASE, c); if (!S) continue; c.secenekler = S.map((x) => ({ ...x })); } const x = c.secenekler.find((y) => y.deger === deger); if (!x) continue; const once = x.stok; x.stok = mod === 'esitle' ? n : (+x.stok || 0) + n; x.var = x.stok > 0; out.push({ anahtar, once, sonra: x.stok }); }
    else { const once = c.stok; c.stok = mod === 'esitle' ? n : (+c.stok || 0) + n; out.push({ anahtar, once: once ?? null, sonra: c.stok }); }
    c.guncelleme = new Date().toISOString(); }
  if (out.length) await katalogYaz(env, K); return out;
}
const uuid = () => crypto.randomUUID();
const resim = (x) => (!x ? null : /^https?:\/\//.test(x) ? x : CDN + x);
const stoktaMi = (x) => (x.stok != null ? x.stok > 0 : !!x.var);

// Bir ürünün seçenek listesi (canlı katman, yoksa temel). Seçeneksiz üründe null.
function secenekler(slug, BASE, c) {
  if (c.secenekler) return c.secenekler;
  const bv = BASE.vary[slug]; if (!bv) return null;
  return bv.v.map(([d, f, e, st, im]) => { const k = BASE.kimlik[slug + '|' + d] || {}; return { deger: d, fiyat: f, eski: e, stok: null, var: !!st, img: im, id: k.id || null, sku: k.sku || '', barkod: k.barkod || '' }; });
}

// Paket ürün içeriği: panelden girilen (K[slug].paket; boş dizi = paket değil) yoksa yayındaki tanım
// Ayarlar › Ürün ve stok: set_stok kapalıysa paket stoğu içerikten hesaplanmaz/düşülmez (urunayar.js her istekte günceller)
export const URUN_AYAR = { set: true };
export const paketStok = (slug, BASE, K) => URUN_AYAR.set === false ? null : paketi(slug, BASE, K);
export function paketi(slug, BASE, K) {
  const c = Object.hasOwn(K, slug) ? K[slug] : null, p = c && c.paket !== undefined ? c.paket : Object.hasOwn(BASE.paket, slug) ? BASE.paket[slug] : null;
  return p && p.length ? p : null;
}
function paketOku(v, slug, BASE, K) {
  if (v === null || (Array.isArray(v) && !v.length)) return { paket: [] };
  if (!Array.isArray(v) || v.length > 20) return { hata: 'bundle en çok 20 öğeli dizi olmalı: [{ product: "slug" ya da "slug|seçenek", quantity }]' };
  const P = [];
  for (const x of v) {
    const k = String((x && (x.product || x.slug)) || '').trim(), [s, d] = k.split('|'), q = parseInt(x && x.quantity, 10);
    if (!s || s === slug) return { hata: 'paket içinde geçersiz ürün: ' + k };
    const u = urunDisa(s, BASE, K); if (!u) return { hata: 'ürün bulunamadı: ' + k };
    if (paketi(s, BASE, K)) return { hata: 'paket içinde başka paket olamaz: ' + u.name };
    if (d ? !u.variants.some((y) => y.variant_name === d) : u.variants.length > 1) return { hata: u.name + ': seçenek belirtin (' + u.variants.map((y) => y.variant_name).join(', ') + ')' };
    if (!(q >= 1 && q <= 99)) return { hata: u.name + ': adet 1–99 olmalı' };
    P.push([d ? s + '|' + d : s, q]);
  }
  return { paket: P };
}
// KDV oranı: panelden girilen (K[slug].kdv) yoksa varsayılan — solucan gübresi %0 (kullanıcı bilgisi), diğerleri %20
export const KDV_ORANLARI = [0, 1, 10, 20];
export function kdvOrani(slug, BASE, K) {
  const c = (Object.hasOwn(K, slug) && K[slug]) || {}; if (c.kdv != null) return c.kdv;
  if (BASE.kdv && Object.hasOwn(BASE.kdv, slug)) return BASE.kdv[slug];
  return 20;
}
// Temel ürün + canlı katman → dışa verilen ürün
export function urunDisa(slug, BASE, K, detay) {
  const b = Object.hasOwn(BASE.urun, slug) ? BASE.urun[slug] : undefined, c = (Object.hasOwn(K, slug) && K[slug]) || {};
  if (!b && !c.yeni) return null;
  const ad = c.ad ?? (b ? b[0] : slug), marka = c.marka ?? (b ? b[1] : ''), img = c.img ?? (b && b[5]), aktif = c.aktif !== false;
  const kim = BASE.kimlik[slug] || {}, S = secenekler(slug, BASE, c), paket = paketi(slug, BASE, K);
  const paketVar = () => paket.every(([k]) => { const [s, d] = k.split('|'); const u = urunDisa(s, BASE, K); return !!u && u.active && u.variants.some((v) => (d ? v.variant_name === d : true) && v.in_stock); });
  const satir = (x, tek) => ({
    variant_id: x.id || null, sku: x.sku || null, barcode: x.barkod || null,
    product_name: ad, variant_name: tek ? null : x.deger,
    price: x.fiyat, list_price: x.eski ?? null, stock: x.stok ?? null,
    in_stock: aktif && (paket && URUN_AYAR.set !== false ? paketVar() : stoktaMi(x)), active: aktif, image: resim(x.img || img),
  });
  const variants = S ? S.map((x) => satir(x, false)) : [satir({ id: c.id || kim.id, sku: c.sku ?? kim.sku, barkod: c.barkod ?? kim.barkod, fiyat: c.fiyat ?? (b ? b[2] : null), eski: c.eski !== undefined ? c.eski : (b ? b[3] : null), stok: c.stok ?? null, var: b ? !!b[4] : false }, true)];
  return {
    product_id: c.urun_id || kim.urun_id || (S && S[0] && BASE.kimlik[slug + '|' + S[0].deger] || {}).urun_id || null,
    slug, name: ad, brand: marka, category: c.kategori || null, subcategories: c.alt || [], active: aktif, image: resim(img), tax_rate: kdvOrani(slug, BASE, K), tax_rate_set: c.kdv != null,
    url: 'https://tohumexpress.com/' + slug, variant_type: S ? (c.secenekTip || (BASE.vary[slug] && BASE.vary[slug].t) || 'Paket boyutu') : null,
    bundle: paket ? paket.map(([k, n]) => ({ product: k, quantity: n })) : null,
    variants, updated_at: c.guncelleme || null, custom_fields: c.ozel || {}, tags: c.etiket || [], google_category: (() => { const id = c.gkat || gkatVarsayilan(c.kategori || null, ad), g = gkatBul(id); return id ? { id, name: g ? g[1] : null, path: g ? g[2] : null, auto: !c.gkat } : null; })(), seo: { noindex: !!c.noindex, canonical: c.kanon || null }, min_qty: c.minA || null, max_qty: c.maxA || null, hide_in_listing: !!c.gizle, unit: c.birim ? { code: c.birim.k, amounts: c.birim.m || {} } : null, supplier: c.tedarikci || null, personalization: c.kisisel || null,
    ...(detay ? { description: c.aciklama ?? (BASE.parca && BASE.parca.DESC[slug]) ?? null, meta_title: c.metab ?? (BASE.parca && BASE.parca.METAB[slug]) ?? null, meta_description: c.meta ?? (BASE.parca && BASE.parca.META[slug]) ?? null, images: (c.galeri && c.galeri.length ? c.galeri : [img]).map(resim).filter(Boolean) } : {}),
  };
}

const sayi = (x) => (x === null || x === undefined || x === '' ? undefined : Number.isFinite(+x) ? Math.round(+x * 100) / 100 : NaN);
const tamSayi = (x) => (x === null || x === undefined || x === '' ? undefined : Number.isInteger(+x) && +x >= 0 ? +x : NaN);
const temizHtml = (h) => guvenliHtml(h, 20000);
const gorselYolu = (u) => { const s = String(u || '').trim(); if (!/^https:\/\/[^\s"'<>]+$/.test(s)) return null; return s.startsWith(CDN) ? s.slice(CDN.length) : s.startsWith(IKAS) ? s.slice(IKAS.length) : s; };
const slugYap = (t) => String(t).toLocaleLowerCase('tr').replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 120);

// Fiyat alanları: price/list_price ya da ikas biçimi sale_price/discount_price
function fiyatOku(v) {
  if (v.discount_price !== undefined || v.sale_price !== undefined) {
    const sat = sayi(v.sale_price), ind = sayi(v.discount_price);
    if (sat !== undefined && !(sat > 0)) return { hata: 'sale_price sıfırdan büyük olmalı' };
    if (ind !== undefined && !(ind > 0)) return { hata: 'discount_price sıfırdan büyük ya da null olmalı' };
    if (ind && sat && ind < sat) return { fiyat: ind, eski: sat };
    if (ind && !sat) return { fiyat: ind };
    if (sat) return { fiyat: sat, eski: null };
    return {};
  }
  const o = {};
  if (v.price !== undefined) { const f = sayi(v.price); if (!(f > 0)) return { hata: 'price sıfırdan büyük olmalı' }; o.fiyat = f; }
  if (v.list_price !== undefined) { const e = sayi(v.list_price); if (e !== undefined && !(e > 0)) return { hata: 'list_price sayı ya da null olmalı' }; o.eski = e ?? null; }
  return o;
}
const stokOku = (v) => { const q = v.quantity !== undefined ? v.quantity : v.stock; if (q === undefined) return {}; const s = tamSayi(q); return Number.isNaN(s) || s === undefined ? { hata: 'quantity 0 ya da pozitif tam sayı olmalı' } : { stok: s }; };

// Ürün düzeyindeki alanlar
function alanlariUygula(c, v, BASE, slug, K) {
  if (v.name !== undefined) { const s = String(v.name).replace(/[<>`\u0000-\u001f]/g, '').trim(); if (s.length < 3) return 'name en az 3 karakter'; c.ad = s.slice(0, 200); }
  if (v.brand !== undefined) c.marka = String(v.brand).replace(/[<>`\u0000-\u001f]/g, '').trim().slice(0, 80);
  if (v.active !== undefined) c.aktif = !!v.active;
  // Tanımlamalar: özel alanlar { alanId: değer }, iç etiketler, birim (birim fiyat için seçenek başına miktar), tedarikçi
  if (v.custom_fields !== undefined) { const o = {}; for (const [k, x] of Object.entries(v.custom_fields || {})) { const kk = String(k).replace(/[^\w-]/g, '').slice(0, 30), d = Array.isArray(x) ? x.map((y) => String(y).replace(/[<>`\u0000-\u001f]/g, '').trim().slice(0, 80)).filter(Boolean).slice(0, 20) : String(x ?? '').replace(/[<>`\u0000-\u001f]/g, '').trim().slice(0, 300); if (kk && (Array.isArray(d) ? d.length : d)) o[kk] = d; } c.ozel = o; }
  // ikas Ürün formu: Google ürün kategorisi, gelişmiş SEO (noindex, canonical), sepet başına en az/en çok adet, arama ve kategori sayfalarında gizle
  if (v.google_category !== undefined) { const id = v.google_category && typeof v.google_category === 'object' ? v.google_category.id : v.google_category; if (!id) delete c.gkat; else { if (!/^\d{1,7}$/.test(String(id))) return 'google_category Google taksonomi kimliği (sayı) olmalı'; if (!gkatVar(id)) return 'google_category: bu kimlik Google ürün taksonomisinde yok'; c.gkat = String(id); } }
  if (v.seo !== undefined && v.seo && typeof v.seo === 'object') { if (v.seo.noindex !== undefined) { if (v.seo.noindex) c.noindex = true; else delete c.noindex; } if (v.seo.canonical !== undefined) { const u = String(v.seo.canonical || '').trim(); if (!u) delete c.kanon; else { if (!/^https:\/\/[^\s<>"]{4,300}$/.test(u)) return 'seo.canonical https:// ile başlayan bir adres olmalı'; c.kanon = u; } } }
  if (v.min_qty !== undefined) { const n = parseInt(v.min_qty, 10); if (!v.min_qty || n <= 1) delete c.minA; else if (!(n <= 9999)) return 'min_qty 1–9999 olmalı'; else c.minA = n; }
  if (v.max_qty !== undefined) { const n = parseInt(v.max_qty, 10); if (!v.max_qty) delete c.maxA; else if (!(n >= 1 && n <= 9999)) return 'max_qty 1–9999 olmalı'; else c.maxA = n; }
  if (c.minA && c.maxA && c.maxA < c.minA) return 'en çok adet, en az adetten küçük olamaz';
  if (v.hide_in_listing !== undefined) { if (v.hide_in_listing) c.gizle = true; else delete c.gizle; }
  if (v.tags !== undefined) c.etiket = (Array.isArray(v.tags) ? v.tags : []).map((x) => String(x).replace(/[<>`\u0000-\u001f]/g, '').trim().slice(0, 40)).filter(Boolean).slice(0, 30);
  if (v.unit !== undefined) { const u = v.unit; c.birim = u && u.code ? { k: String(u.code).replace(/[^\wçğıöşüÇĞİÖŞÜ.]/g, '').slice(0, 10), m: Object.fromEntries(Object.entries(u.amounts || {}).map(([a, b]) => [String(a).slice(0, 80), Math.max(0, +String(b).replace(',', '.') || 0)]).filter((x) => x[1] > 0)) } : null; }
  if (v.personalization !== undefined) { if (v.personalization) c.kisisel = String(v.personalization).replace(/[^\w-]/g, '').slice(0, 30); else delete c.kisisel; }
  if (v.supplier !== undefined) c.tedarikci = String(v.supplier || '').replace(/[^\w-]/g, '').slice(0, 30) || null;
  if (v.bundle !== undefined) { const p = paketOku(v.bundle, slug, BASE, K); if (p.hata) return p.hata; if (p.paket.length && (v.variants || secenekler(slug, BASE, c))) return "seçenekli ürün paket olamaz; her seçenek için ayrı paket ürünü açın"; c.paket = p.paket; }
  if (v.tax_rate !== undefined) { if (v.tax_rate === null) delete c.kdv; else { const k = Number(v.tax_rate); if (!KDV_ORANLARI.includes(k)) return 'tax_rate şunlardan biri olmalı: ' + KDV_ORANLARI.join(', '); c.kdv = k; } }
  if (v.category !== undefined) { if (!KATEGORILER.includes(v.category)) return 'category şunlardan biri olmalı: ' + KATEGORILER.join(', '); c.kategori = v.category; }
  if (v.subcategories !== undefined) { if (!Array.isArray(v.subcategories) || v.subcategories.some((x) => typeof x !== 'string' || !x.trim() || x.length > 80)) return 'subcategories alt kategori adlarından oluşan bir dizi olmalı'; c.alt = [...new Set(v.subcategories.map((x) => x.trim()))].slice(0, 10); }
  if (v.description !== undefined) c.aciklama = temizHtml(v.description);
  if (v.meta_title !== undefined) c.metab = String(v.meta_title || '').trim().slice(0, 120);
  if (v.meta_description !== undefined) c.meta = String(v.meta_description || '').trim().slice(0, 320);
  if (v.images !== undefined) { if (!Array.isArray(v.images) || !v.images.length) return 'images en az bir https adresi içeren dizi olmalı'; const G = v.images.slice(0, 12).map(gorselYolu); if (G.some((x) => !x)) return 'images yalnız https:// adresleri içermeli'; c.img = G[0]; c.galeri = G; }
  if (v.variant_type !== undefined) c.secenekTip = String(v.variant_type).replace(/[<>`"'&\u0000-\u001f]/g, '').trim().slice(0, 40);
  if (v.variants !== undefined) {
    if (!Array.isArray(v.variants) || !v.variants.length || v.variants.length > 100) return 'variants 1–100 öğeli dizi olmalı';
    const eski = secenekler(slug, BASE, c) || [], S = [];
    for (const x of v.variants) {
      const d = String(x.variant_name || x.value || '').replace(/[<>`"\u0000-\u001f]/g, '').trim(); if (!d) return 'her seçenekte variant_name gerekli';
      const o = eski.find((y) => y.deger === d) || {}, f = fiyatOku(x), s = stokOku(x);
      if (f.hata || s.hata) return `"${d}": ${f.hata || s.hata}`;
      const fiyat = f.fiyat ?? o.fiyat; if (!(fiyat > 0)) return `"${d}" için price gerekli`;
      const stok = s.stok !== undefined ? s.stok : o.stok; if (stok === undefined && o.var === undefined) return `"${d}" için quantity gerekli`;
      S.push({ deger: d.slice(0, 40), fiyat, eski: f.eski !== undefined ? f.eski : o.eski ?? null, stok, var: stok == null ? (o.var ?? true) : stok > 0, img: x.image ? gorselYolu(x.image) : o.img || c.img || (BASE.urun[slug] && BASE.urun[slug][5]), id: o.id || x.variant_id || uuid(), sku: x.sku !== undefined ? String(x.sku).slice(0, 60) : o.sku || '', barkod: x.barcode !== undefined ? String(x.barcode).slice(0, 60) : o.barkod || '', ...(o.alis != null ? { alis: o.alis } : {}) }); // alış fiyatı (yalnız KV, vitrine gitmez) korunur
    }
    if (new Set(S.map((x) => x.deger)).size !== S.length) return 'seçenek adları benzersiz olmalı';
    c.secenekler = S;
    return null;
  }
  // Seçeneksiz üründe fiyat, stok, SKU, barkod
  const f = fiyatOku(v), s = stokOku(v); if (f.hata || s.hata) return f.hata || s.hata;
  if ((f.fiyat !== undefined || s.stok !== undefined) && secenekler(slug, BASE, c)) return 'bu ürün seçenekli; fiyat ve stoğu seçenek bazında gönderin (variant_id, sku ya da variants)';
  if (f.fiyat !== undefined) c.fiyat = f.fiyat; if (f.eski !== undefined) c.eski = f.eski; if (s.stok !== undefined) c.stok = s.stok;
  if (v.sku !== undefined) c.sku = String(v.sku).slice(0, 60); if (v.barcode !== undefined) c.barkod = String(v.barcode).slice(0, 60);
  return null;
}

// variant_id / SKU / barkod / slug(+variant_name) → { slug, deger|null }
export function bul(x, BASE, K) {
  const ara = (alan, deger) => {
    const d = String(deger || '').trim().toLowerCase(); if (!d) return null;
    for (const [slug, c] of Object.entries(K)) {
      if ((c[alan] || '').toLowerCase() === d && !c.secenekler) return { slug, deger: null };
      for (const y of c.secenekler || []) if ((y[alan] || '').toLowerCase() === d) return { slug, deger: y.deger };
    }
    const kAlan = alan === 'id' ? 'id' : alan;
    for (const [k, v] of Object.entries(BASE.kimlik)) if ((v[kAlan] || '').toLowerCase() === d) { const [slug, deger] = k.split('|'); if (K[slug] && K[slug].secenekler && deger && !K[slug].secenekler.some((y) => y.deger === deger)) continue; return { slug, deger: deger || null }; }
    return null;
  };
  if (x.variant_id) return ara('id', x.variant_id);
  if (x.sku) return ara('sku', x.sku);
  if (x.barcode) return ara('barkod', x.barcode);
  if (x.slug) return { slug: x.slug, deger: x.variant_name || null };
  return null;
}

export function tekGuncelle(K, BASE, hedef, alan) {
  const { slug, deger } = hedef;
  if (!BASE.urun[slug] && !(K[slug] && K[slug].yeni)) return 'ürün bulunamadı';
  const c = K[slug] || (K[slug] = {});
  const S = secenekler(slug, BASE, c);
  if (S && !deger) return 'bu ürün seçenekli; variant_id, sku ya da variant_name gönderin';
  if (!S && deger) return 'bu ürünün seçeneği yok';
  const f = fiyatOku(alan), s = stokOku(alan); if (f.hata || s.hata) return f.hata || s.hata;
  if (S) {
    const L = S.map((y) => ({ ...y })), y = L.find((z) => z.deger.toLocaleLowerCase('tr') === String(deger).toLocaleLowerCase('tr'));
    if (!y) return `"${deger}" seçeneği yok; seçenekler: ${L.map((z) => z.deger).join(', ')}`;
    if (f.fiyat !== undefined) y.fiyat = f.fiyat; if (f.eski !== undefined) y.eski = f.eski; if (s.stok !== undefined) { y.stok = s.stok; y.var = s.stok > 0; }
    c.secenekler = L;
  } else {
    if (f.fiyat !== undefined) c.fiyat = f.fiyat; if (f.eski !== undefined) c.eski = f.eski; if (s.stok !== undefined) c.stok = s.stok;
  }
  c.guncelleme = new Date().toISOString();
  return null;
}

export async function urunApi(req, env, p, BASE, j) {
  const K = await katalogOku(env);
  const detayli = new URL(req.url).searchParams.get('detail') === '1'; // açıklama, meta ve tüm görseller (Excel ile dışa aktarma)
  const tumu = () => [...new Set([...Object.keys(BASE.urun), ...Object.keys(K).filter((s) => K[s].yeni)])].map((s) => urunDisa(s, BASE, K, detayli)).filter(Boolean);
  const u = new URL(req.url), sayfa = Math.max(1, +u.searchParams.get('page') || 1), adet = Math.min(200, Math.max(1, +u.searchParams.get('per_page') || 100)), since = u.searchParams.get('since');
  const sayfala = (L) => ({ data: L.slice((sayfa - 1) * adet, sayfa * adet), meta: { page: sayfa, per_page: adet, total: L.length } });
  // Ürünler (seçenekleriyle) ve düz seçenek listesi
  if ((p === '/products' || p === '/variants') && req.method === 'GET') {
    let L = tumu();
    if (since) L = L.filter((x) => x.updated_at && x.updated_at > since);
    const q = (u.searchParams.get('q') || '').toLocaleLowerCase('tr');
    if (q) L = L.filter((x) => (x.name + ' ' + x.slug + ' ' + x.variants.map((v) => (v.sku || '') + ' ' + (v.barcode || '')).join(' ')).toLocaleLowerCase('tr').includes(q));
    if (p === '/variants') return j(sayfala(L.flatMap((x) => x.variants.map((v) => ({ ...v, product_id: x.product_id, slug: x.slug, brand: x.brand, updated_at: x.updated_at })))));
    return j(sayfala(L));
  }
  // Yeni ürün
  if (p === '/products' && req.method === 'POST') {
    let v; try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); }
    if (!v.name || !v.category || !v.images) return j({ hata: 'name, category ve images gerekli' }, 422);
    if (!v.variants && !v.bundle && (v.quantity === undefined && v.stock === undefined)) return j({ hata: 'seçeneksiz üründe quantity, seçenekli üründe variants gerekli' }, 422);
    const slug = slugYap(v.slug || v.name);
    if (slug.length < 3) return j({ hata: 'geçersiz slug' }, 422);
    if (BASE.urun[slug] || K[slug]) return j({ hata: 'bu adresle ürün zaten var', slug }, 409);
    const c = { yeni: true, aktif: true, urun_id: uuid(), marka: '' };
    if (!v.variants) c.id = uuid();
    if (!v.variants && v.price === undefined && v.sale_price === undefined && v.discount_price === undefined) return j({ hata: 'price gerekli' }, 422);
    const h = alanlariUygula(c, v, BASE, slug, K); if (h) return j({ hata: h }, 422);
    if (c.secenekler) c.fiyat = Math.min(...c.secenekler.map((x) => x.fiyat));
    c.guncelleme = new Date().toISOString(); K[slug] = c; await katalogYaz(env, K);
    return j({ data: urunDisa(slug, BASE, K) }, 201);
  }
  // Toplu stok / fiyat (PATCH ya da POST; en çok 500 kayıt; kayıt kayıt sonuç)
  if ((p === '/products/stock' || p === '/products/price' || p === '/products/prices') && (req.method === 'PATCH' || req.method === 'POST')) {
    let v; try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); }
    const L = Array.isArray(v) ? v : v.items; if (!Array.isArray(L) || !L.length || L.length > 500) return j({ hata: 'gövde 1–500 kayıtlı dizi olmalı' }, 422);
    const stokMu = p === '/products/stock', sonuc = [];
    for (const [i, x] of L.entries()) {
      const kimlik = { variant_id: x.variant_id, sku: x.sku, barcode: x.barcode, slug: x.slug, variant_name: x.variant_name };
      const hedef = bul(x, BASE, K);
      if (!hedef) { sonuc.push({ index: i, ...kimlik, ok: false, error: 'eşleşen ürün/seçenek yok' }); continue; }
      const alan = stokMu ? { quantity: x.quantity ?? x.stock } : x;
      if (stokMu && alan.quantity === undefined) { sonuc.push({ index: i, ...kimlik, ok: false, error: 'quantity gerekli' }); continue; }
      if (!stokMu && x.price === undefined && x.sale_price === undefined && x.discount_price === undefined) { sonuc.push({ index: i, ...kimlik, ok: false, error: 'price ya da sale_price gerekli' }); continue; }
      const h = tekGuncelle(K, BASE, hedef, alan);
      sonuc.push(h ? { index: i, ...kimlik, ok: false, error: h } : { index: i, ...kimlik, slug: hedef.slug, variant_name: hedef.deger, ok: true });
    }
    if (sonuc.some((x) => x.ok)) await katalogYaz(env, K);
    return j({ data: sonuc, meta: { total: sonuc.length, ok: sonuc.filter((x) => x.ok).length, failed: sonuc.filter((x) => !x.ok).length } });
  }
  // Tek ürün
  const m = p.match(/^\/products\/([a-z0-9-]+)$/);
  if (m) {
    const slug = m[1];
    if (!Object.hasOwn(BASE.urun, slug) && !(Object.hasOwn(K, slug) && K[slug].yeni)) return j({ hata: 'ürün bulunamadı' }, 404);
    if (req.method === 'GET') return j({ data: urunDisa(slug, BASE, K, true) });
    if (req.method === 'PATCH') {
      let v; try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); }
      const c = K[slug] || (K[slug] = {});
      const h = alanlariUygula(c, v, BASE, slug, K); if (h) return j({ hata: h }, 422);
      c.guncelleme = new Date().toISOString(); await katalogYaz(env, K);
      return j({ data: urunDisa(slug, BASE, K) });
    }
    if (req.method === 'DELETE') {
      if (K[slug] && K[slug].yeni) delete K[slug]; else { (K[slug] = K[slug] || {}).aktif = false; K[slug].guncelleme = new Date().toISOString(); }
      await katalogYaz(env, K);
      return j({ data: { slug, deleted: true } });
    }
    return j({ hata: 'yöntem' }, 405);
  }
  return null;
}

// Sunucu tarafında birim fiyat (sepetteki "ürün|seçenek" anahtarı için)
export function birimFiyat(anahtar, BASE, K) {
  const [slug, d] = String(anahtar).split('~')[0].split('|'), x = urunDisa(slug, BASE, K); if (!x) return null; // "~" sonrası kişiselleştirme izi
  const v = d ? x.variants.find((y) => y.variant_name === d) : x.variants[0];
  return v ? { ...v, product_id: x.product_id, slug, aktif: x.active, tax_rate: x.tax_rate } : null;
}

// Sipariş gelince stok düşer (yalnız sayısı bilinen stoklar; paket üründe içerikten)
export async function stokDus(env, kalemler, BASE, yon = -1) {
  const K = await katalogOku(env); let degisti = false;
  const dus = (anahtar, n) => {
    const [slug, deger] = String(anahtar).split('|'), c = K[slug]; if (!c) return;
    if (deger && c.secenekler) { const x = c.secenekler.find((y) => y.deger === deger); if (x && x.stok != null) { x.stok = Math.max(0, x.stok + yon * n); x.var = x.stok > 0; degisti = true; } }
    else if (!deger && c.stok != null) { c.stok = Math.max(0, c.stok + yon * n); degisti = true; }
    if (degisti) c.guncelleme = new Date().toISOString();
  };
  for (const [k, n] of kalemler) { const pk = paketStok(String(k).split('|')[0], BASE, K); if (pk) pk.forEach(([kk, nn]) => dus(kk, nn * n)); else dus(k, n); }
  if (degisti) await katalogYaz(env, K);
}

// Sayfaya eklenecek canlı katman
// Sayfaya giden katman: paket ürünlerin stoğu içindekilerden hesaplanıp eklenir (vitrin ile ödeme aynı durumu görür)
// Sayfa hızı: sayfaya yalnız vitrinin kullandığı alanlar gider; açıklama ve galeri yalnız açık olan ürün sayfasında (tam = slug)
const VITRIN = ['ad', 'marka', 'fiyat', 'eski', 'stok', 'img', 'kategori', 'alt', 'aktif', 'yeni', 'secenekTip', 'gizle', 'minA', 'maxA'];
// Seçenekler sıkıştırılır: [değer, fiyat, eski, var(1/0), görsel, sku]; sayfadaki (VARY) görselle aynıysa görsel gönderilmez, boş sonlar kırpılır.
function vitrinAlanlari(c, tam, V) {
  const o = {}; for (const k of VITRIN) if (c[k] !== undefined) o[k] = c[k];
  if (c.secenekler) { const eskiG = {}; for (const r of (V && V.v) || []) eskiG[r[0]] = r[4];
    o.v = c.secenekler.map((x) => { const a = [x.deger, +x.fiyat || 0, x.eski == null ? null : +x.eski, (x.stok != null ? x.stok > 0 : x.var) ? 1 : 0, x.img && x.img !== eskiG[x.deger] ? x.img : '', x.sku || ''];
      while (a.length > 4 && a[a.length - 1] === '') a.pop(); return a; }); }
  // "Tükeniyor": stoğu 1–4 adet kalan ürün ve seçenekler (sayı sayfada gösterilir; 0 = tükendi, bilinmeyen stok işaretlenmez)
  const AZ = 5;
  if (c.secenekler) { const vaz = {}; let top = 0, bil = true;
    for (const x of c.secenekler) { if (x.stok == null) { bil = false; continue; } if (x.stok > 0) top += x.stok; if (x.stok > 0 && x.stok < AZ) vaz[x.deger] = x.stok; }
    if (Object.keys(vaz).length) o.vaz = vaz; if (bil && top > 0 && top < AZ) o.az = top;
    const vs = {}; for (const x of c.secenekler) if (x.stok != null) vs[x.deger] = Math.max(0, +x.stok || 0); if (Object.keys(vs).length) o.vs = vs; } // sepette seçenek başına üst sınır
  else if (c.stok != null && c.stok > 0 && c.stok < AZ) o.az = c.stok;
  if (tam) { if (c.aciklama) o.aciklama = c.aciklama; if (c.galeri) o.galeri = c.galeri; }
  return o;
}
export function canliKatman(K, BASE, tam, T) {
  const O = {}; for (const s of Object.keys(K)) { const c = K[s]; if (c && typeof c === 'object') O[s] = vitrinAlanlari(c, s === tam, (BASE.vary || {})[s]); }
  // Açık ürün: sayfada gösterilecek özel alanlar (Özellikler tablosu) ve birim fiyat için miktarlar
  if (tam && T) { const c0 = K[tam] || {}, set = c0.kisisel && (T.kisisel || []).find((x) => x.id === c0.kisisel); if (set) O[tam] = { ...(O[tam] || {}), kis: setDisa(set) };
    const g = (T.gruplar || []).find((x) => (x.urunler || []).some((y) => y.slug === tam)); if (g) O[tam] = { ...(O[tam] || {}), grp: { b: g.baslik || 'Diğer seçenekler', u: g.urunler.map((y) => { const u = urunDisa(y.slug, BASE, K); return u && u.active ? [y.slug, y.etiket || u.name, u.image || '', y.renk || ''] : null; }).filter(Boolean) } }; }
  if (tam && K[tam] && T) { const c = K[tam], oz = (T.alanlar || []).filter((a) => a.goster !== false && c.ozel && c.ozel[a.id] != null).map((a) => { const d = c.ozel[a.id]; return [a.ad, a.tur === 'evet' ? (d === 'evet' || d === true ? 'Evet' : 'Hayır') : Array.isArray(d) ? d.join(', ') : String(d) + (a.birim ? ' ' + a.birim : '')]; }); if (oz.length) O[tam] = { ...(O[tam] || {}), oz }; if (c.birim && c.birim.k && Object.keys(c.birim.m || {}).length) O[tam] = { ...(O[tam] || {}), bf: { k: c.birim.k, m: c.birim.m } }; }
  const P = new Set([...Object.keys(BASE.paket || {}), ...Object.keys(K).filter((k) => K[k] && K[k].paket && K[k].paket.length)]);
  for (const s of P) { if (!paketStok(s, BASE, K)) continue; const u = urunDisa(s, BASE, K); if (u) O[s] = { ...(O[s] || {}), stok: u.variants[0].in_stock ? 1 : 0 }; }
  return O;
}
export const canliBetik = (K) => '<script>window.CANLI=' + JSON.stringify(K).replace(/</g, '\\u003c') + ';</script>';

// Tema havuzu, çapraz şablon setleri (tema-capraz-sablon.py): bu sayfalar gömülü ürün verisi taşımaz, ürünleri yalnız window.CANLI'daki
// "yeni" kayıtlardan çizer. Sitenin temel ürünleri (BASE.urun, K'de yeni olmayanlar) burada vitrin biçiminde "yeni" kayıt olarak verilir;
// K'deki değişiklikler (fiyat, stok, ad, seçenekler, aktiflik…) üste yazılır. Kategori sayfalarda tahminle bulunduğundan katHarita ile gelir:
//   katHarita: { slug: 'kat' | ['kat', ['alt', …]] | { k, alt } }  (tema-capraz-sablon.py te_kat_harita)
//   opt.tam: açık ürün sayfasının slug'ı (açıklama BASE.parca.DESC'ten); opt.CK: canliKatman çıktısı verilirse onunla birleştirilip o döner.
// Stoğu bilinmeyen (sayısı girilmemiş) ama satışta olan temel üründe stok 9999 yazılır: sayfa ürünü stokta gösterir, sepet üst sınırı oluşmaz.
export function temaVitrin(K, BASE, katHarita = {}, opt = {}) {
  const O = {}, U = (BASE && BASE.urun) || {}, VY = (BASE && BASE.vary) || {}, H = katHarita || {};
  const satir = (r) => { const a = [r[0], +r[1] || 0, r[2] == null ? null : +r[2], r[3] ? 1 : 0, r[4] || '', r[5] || '']; while (a.length > 4 && a[a.length - 1] === '') a.pop(); return a; };
  for (const s of Object.keys(U)) {
    const c = Object.hasOwn(K, s) && K[s] && typeof K[s] === 'object' ? K[s] : null;
    if (c && c.yeni) continue;
    const b = U[s] || [], h = Object.hasOwn(H, s) ? H[s] : null, bv = Object.hasOwn(VY, s) ? VY[s] : null;
    const kat = Array.isArray(h) ? h[0] : h && typeof h === 'object' ? h.k : h, alt = Array.isArray(h) ? h[1] : h && typeof h === 'object' ? h.alt : null;
    const o = { yeni: 1, ad: b[0] || s, marka: b[1] || '', fiyat: +b[2] || 0, img: b[5] || '', stok: b[4] ? 9999 : 0 };
    if (b[3] != null) o.eski = +b[3];
    if (kat) o.kategori = String(kat);
    if (Array.isArray(alt) && alt.length) o.alt = alt.map(String);
    if (bv && Array.isArray(bv.v) && bv.v.length) { o.secenekTip = bv.t || 'Paket boyutu'; o.v = bv.v.map(satir); if (!o.v.some((x) => x[3])) o.stok = 0; }
    if (BASE.paket && Object.hasOwn(BASE.paket, s)) o.stok = b[4] ? 9999 : 0; // paket stoğu canliKatman'da içerikten hesaplanır (opt.CK)
    if (c) Object.assign(o, vitrinAlanlari(c, s === opt.tam, null)); // seçenek görselleri tam gider (sayfada VARY boş)
    if (s === opt.tam && o.aciklama === undefined && BASE.parca && BASE.parca.DESC && BASE.parca.DESC[s]) o.aciklama = BASE.parca.DESC[s];
    O[s] = o;
  }
  if (!opt.CK) return O;
  const CK = opt.CK;
  for (const [s, o] of Object.entries(O)) {
    const x = CK[s] ? { ...o, ...CK[s], yeni: 1 } : o;
    if (x.v && o.v) { const g = {}; for (const r of o.v) g[r[0]] = r[4] || ''; x.v = x.v.map((r) => (r.length < 5 || !r[4]) && g[r[0]] ? [r[0], r[1], r[2], r[3], g[r[0]], ...r.slice(5)] : r); }
    CK[s] = x;
  }
  return CK;
}

// Google Merchant Center ürün akışı (RSS 2.0 + g: alanları): her seçenek ayrı ürün, aynı ürünün seçenekleri item_group_id ile bağlı.
// Kimlikler ikas'taki seçenek kimlikleriyle aynı tutulur; böylece Merchant Center'daki geçmiş ve onaylar korunur.
// Ürün akışı kimliği (g:id): Google Merchant ve Meta kataloğu bu kimlikle eşleşir; reklam ölçümü (Meta Pixel / Conversions API
// content_ids) de aynı kimliği gönderir. Seçenek kimliği, yoksa SKU, yoksa slug (çok seçenekli üründe slug-<sıra>); 50 karakteri aşan kısaltılıp özetlenir.
export function akisKimlik(slug, v, i, cok) {
  let id = v.variant_id || v.sku || (slug + (cok ? '-' + (i + 1) : ''));
  if (String(id).length > 50) { let h = 5381; for (const ch of String(id)) h = ((h * 33) ^ ch.charCodeAt(0)) >>> 0; id = String(id).slice(0, 38) + '-' + h.toString(36); } // Google: en çok 50 karakter
  return id;
}
// Sepet anahtarı → akış kimliği. Anahtar "slug" ya da "slug|seçenek" (kişiselleştirme eki "~…" yok sayılır). Seçeneksiz yazılmış çok seçenekli
// üründe sayfanın varsayılan seçtiği seçenek (stoktaki ilk, yoksa ilk) alınır. Bulunamayan anahtar sonuçta yer almaz.
export function akisKimlikleri(BASE, K, anahtarlar) {
  const out = {}, U = {};
  for (const a of anahtarlar || []) {
    const [slug, deger] = String(a).split('~')[0].split('|');
    if (!Object.hasOwn(U, slug)) { try { U[slug] = urunDisa(slug, BASE, K); } catch (e) { U[slug] = null; } }
    const u = U[slug]; if (!u || !u.variants || !u.variants.length) continue;
    let i = deger !== undefined ? u.variants.findIndex((v) => v.variant_name === deger) : u.variants.length > 1 ? Math.max(0, u.variants.findIndex((v) => v.in_stock)) : 0;
    if (i < 0) continue;
    out[a] = String(akisKimlik(slug, u.variants[i], i, u.variants.length > 1));
  }
  return out;
}
// Bir ürünün tüm sepet anahtarları (slug ve slug|seçenek) → akış kimliği (ürün sayfasına gömülen küçük eşleme)
export function urunAkisKimlikleri(BASE, K, slug) {
  let u = null; try { u = urunDisa(slug, BASE, K); } catch (e) {}
  if (!u) return {};
  return akisKimlikleri(BASE, K, [slug, ...(u.variants.length > 1 || u.variants.some((v) => v.variant_name) ? u.variants.map((v) => slug + '|' + v.variant_name) : [])]);
}

export function merchantAkisi(BASE, K, URUNLER) {
  const x = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
  const duz = (h) => String(h || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
  const buyuk = (u) => String(u || '').replace('/image_540.webp', '/image_1080.webp').replace(/\/540\//, '/1080/');
  const tl = (n) => Number(n).toFixed(2) + ' TRY';
  const out = [];
  const tum = [...new Set([...URUNLER, ...Object.keys(K).filter((k) => K[k] && K[k].yeni)])];
  for (const slug of tum) {
    if (K[slug] && K[slug].kategori === 'hasere') continue; // biyosidal ürünler Google Alışveriş'e gönderilmez (politika riski)
    const u = urunDisa(slug, BASE, K, true);
    if (!u || !u.active || !u.image) continue;
    const ac = (duz(u.description) || duz(u.meta_description) || u.name).slice(0, 4900);
    const ekler = (u.images || []).slice(1, 11).map(buyuk);
    const cok = u.variants.length > 1;
    u.variants.forEach((v, i) => {
      if (v.price == null || !(+v.price > 0)) return;
      const id = akisKimlik(slug, v, i, cok);
      const indirim = v.list_price != null && +v.list_price > +v.price;
      const gtin = /^\d{8}$|^\d{12,14}$/.test(String(v.barcode || '')) ? v.barcode : null;
      out.push(`<item><g:id>${x(id)}</g:id>${cok ? `<g:item_group_id>${x(u.product_id || slug)}</g:item_group_id>` : ''}<title>${x((u.name + (v.variant_name ? ' – ' + v.variant_name : '')).slice(0, 150))}</title><description>${x(ac)}</description><link>${x(u.url)}</link><g:image_link>${x(buyuk(v.image || u.image))}</g:image_link>${ekler.map((e) => `<g:additional_image_link>${x(e)}</g:additional_image_link>`).join('')}<g:availability>${v.in_stock ? 'in_stock' : 'out_of_stock'}</g:availability><g:price>${tl(indirim ? v.list_price : v.price)}</g:price>${indirim ? `<g:sale_price>${tl(v.price)}</g:sale_price>` : ''}<g:brand>${x(u.brand || 'Tohum Express')}</g:brand><g:condition>new</g:condition>${gtin ? `<g:gtin>${gtin}</g:gtin>` : '<g:identifier_exists>no</g:identifier_exists>'}${v.sku ? `<g:mpn>${x(v.sku)}</g:mpn>` : ''}${u.google_category ? `<g:google_product_category>${x(u.google_category.id)}</g:google_product_category>` : ''}${u.category ? `<g:product_type>${x(u.category)}</g:product_type>` : ''}${cok && u.variant_type ? `<g:size>${x(v.variant_name)}</g:size>` : ''}</item>`);
    });
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel><title>Tohum Express</title><link>https://tohumexpress.com</link><description>Tohum Express ürünleri</description>\n${out.join('\n')}\n</channel></rss>`;
}
