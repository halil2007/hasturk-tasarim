// Uygulamalar › Ürün Bul menüsü: sitenin Ürün Bul (arama + kategori) menüsünü panelden özelleştirme.
// Ürün Bul bileşeni (public/pm-search.js) DEĞİŞTİRİLMEZ; davranışı /urunbul/menu.json ve /urunbul/products.json içindeki
// "config" ve "cats" ile yönetilir. Bu modül yayınlanmış temel veriyi ayara göre dönüştürür (sunucuda, önbellekli) ve
// bileşenin sabit yazıları / sekmeleri / duyuru ve kartları için küçük bir ek betik (URUNBUL_OZEL_JS) sağlar.
// Ayar yoksa temel veri BAYT BAYT aynen döner (bugünkü menü). KV:
//   "app:urunbul"   { aktif, kurulu, surum, ozellik:{...}, tema, buton, arama, kategoriler, oneCikan, sekmeler, sayfalar, ozelAlanlar, capraz, kargo, iletisim, metinler }
//   "urunbul-taslak" (panel önizlemesi, 1 gün), "urunbul-veri" { t, x:{slug:[[slug,n]]}, best:[slug], siparis } (otomatik çapraz satış / çok satanlar)
// Kapalıyken (aktif:false) Ürün Bul sitede gösterilmez (urunbulHtml etiketi kaldırır); açınca kaldığı ayarla döner.

const ANAHTAR = 'app:urunbul', TASLAK = 'urunbul-taslak', VERI = 'urunbul-veri';
const temiz = (x, n) => String(x == null ? '' : x).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
const hexMi = (x) => /^#[0-9a-f]{6}$/i.test(String(x || ''));
const urlMi = (x) => { const u = String(x || '').trim(); return /^(\/(?!\/)[^\s"'<>]*|https:\/\/[^\s"'<>]+|tel:\+?[\d ]+|mailto:[^\s"'<>]+|#[\w-]*)$/.test(u) ? u.slice(0, 400) : ''; };
const gorselMi = (x) => { const u = String(x || '').trim(); return /^(\/(?!\/)[^\s"'<>]+|https:\/\/[^\s"'<>]+)$/.test(u) ? u.slice(0, 400) : ''; };

// Özellikler (her bölüm ayrı açılıp kapanır)
export const OZELLIKLER = [
  { k: 'kategoriler', ad: 'Kategori düzeni', aciklama: 'Kategorilerin sırası, adları, görselleri ve görünürlüğü sizin seçiminizle.', varsayilan: true },
  { k: 'oneCikan', ad: 'Öne çıkan kategoriler', aciklama: 'Menü açılınca görselli kategori kartları.', varsayilan: true },
  { k: 'sikAranan', ad: 'Sık arananlar', aciklama: 'Arama kutusunun altında tıklanabilir arama önerileri.', varsayilan: true },
  { k: 'sayfalar', ad: 'Sayfalar sekmesi', aciklama: 'Kurumsal sayfalar, blog ve kendi bağlantılarınız için sekme.', varsayilan: true },
  { k: 'ozelAlan', ad: 'Özel alanlar', aciklama: 'Duyuru şeridi ve kendi bağlantı kartlarınız.', varsayilan: true },
  { k: 'capraz', ad: 'Çapraz satış', aciklama: 'Ürün sepete eklenince “Yanına iyi gider” önerileri.', varsayilan: true },
  { k: 'cokSatan', ad: 'Çok satan rozeti', aciklama: 'Çok satan ürünlerde rozet ve aramada öne çıkarma.', varsayilan: true },
  { k: 'sepet', ad: 'Menüden sepete ekleme', aciklama: 'Ürün kartında doğrudan “Sepete ekle”.', varsayilan: true },
  { k: 'kargoCubugu', ad: 'Ücretsiz kargo çubuğu', aciklama: 'Ücretsiz kargoya ne kadar kaldığını gösteren çubuk.', varsayilan: true },
  { k: 'kargoTamamla', ad: 'Kargoyu tamamla önerisi', aciklama: 'Ücretsiz kargoya az kalınca farkı kapatan ürün önerileri.', varsayilan: true },
  { k: 'iletisim', ad: 'İletişim çubuğu', aciklama: 'Menünün altında telefon ve WhatsApp.', varsayilan: true },
  { k: 'esAnlam', ad: 'Eş anlamlı arama', aciklama: '“hıyar” yazana “salatalık” ürünlerini de göstermek gibi.', varsayilan: true },
  { k: 'buton', ad: 'Sitedeki Ürün Bul düğmesi', aciklama: 'Sayfanın köşesindeki yüzen düğme.', varsayilan: true },
  { k: 'bilge', ad: 'Bilge Bey (tarım asistanı)', aciklama: 'Müşterinin bitki, toprak ve gübre sorularını cevaplar; yalnız bu sitede satılan ürünleri önerir. Cevaplardaki telefon, Mağaza bilgilerindeki numaradır.', varsayilan: false },
];
export const URUNBUL_TANIM = {
  key: 'urunbul', ad: 'Ürün Bul menüsü',
  kisa: 'Sitenin arama ve kategori menüsünü markanıza göre düzenleyin: renkler, kategoriler, sayfalar, öneriler ve tüm yazılar.',
  faydalar: ['Müşteri aradığını iki dokunuşta bulur; telefonda tek elle kullanılır', 'Kategori sırası ve görselleri satış önceliğinize göre', 'Sepete eklerken tamamlayıcı ürün önerisiyle sepet tutarı artar',
    'Ücretsiz kargo çubuğu ve “kargoyu tamamla” önerileriyle eşik altında kalan sepetler azalır', 'Duyuru şeridi ve kendi kartlarınızla kampanyalarınızı menüde gösterin', 'Canlı önizlemeyle her değişikliği kaydetmeden görün'],
  ozellikler: OZELLIKLER, menu: { v: 'urunbul', ad: 'Ürün Bul menüsü', grup: 'İçerik' }, renk: '#1d6b34',
  ikon: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/><path d="M8 11h6M11 8v6"/>', varsayilanKurulu: true,
};

// Hazır renk paketleri ("dogal" = bugünkü site renkleri, menu.json'daki config.colors ile aynı)
export const TEMALAR = {
  dogal: { ad: 'Doğal yeşil', primary: '#1d6b34', dark: '#0f4220', accent: '#f08a00', soft: '#eef5e8', hover: '#dcebd3', light: '#d6e9cc', light2: '#b9dba5', dash: '#9cc98a', bg: '#f5f7f4', line: '#e3e7e1' },
  okyanus: { ad: 'Okyanus', primary: '#0b5d73', dark: '#07404f', accent: '#d7372f', soft: '#e8f3f6', hover: '#d6eaf0', light: '#cfe3e9', light2: '#b9d3db', dash: '#9cc7d3', bg: '#f3f6f7', line: '#e3e8eb' },
  gece: { ad: 'Gece', primary: '#1f2937', dark: '#0b1220', accent: '#f59e0b', soft: '#f1f3f6', hover: '#e3e7ed', light: '#dde2e9', light2: '#c7ced8', dash: '#9aa4b2', bg: '#f6f7f9', line: '#e4e7ec' },
  sade: { ad: 'Sade', primary: '#3f3f46', dark: '#18181b', accent: '#2563eb', soft: '#f4f4f5', hover: '#e7e7ea', light: '#e4e4e7', light2: '#d4d4d8', dash: '#a1a1aa', bg: '#fafafa', line: '#e7e7ea' },
  toprak: { ad: 'Toprak', primary: '#8a4b22', dark: '#5c2f12', accent: '#2f7d32', soft: '#f8efe6', hover: '#f0dfcc', light: '#ead3bb', light2: '#dcbb98', dash: '#c89a6c', bg: '#faf6f1', line: '#ebe1d6' },
  lavanta: { ad: 'Lavanta', primary: '#6d28d9', dark: '#4c1d95', accent: '#db2777', soft: '#f3effd', hover: '#e7defb', light: '#ddd0f8', light2: '#c7b2f2', dash: '#a78bea', bg: '#f8f6fd', line: '#e8e2f5' },
};
const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const rgbHex = (a) => '#' + a.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const karis = (h, h2, t) => { const a = hexRgb(h), b = hexRgb(h2); return rgbHex(a.map((v, i) => v + (b[i] - v) * t)); };
// Ana renkten diğer tonlar (özel renk seçildiğinde)
export function renkTuret(primary, accent, bg) {
  const p = hexMi(primary) ? primary.toLowerCase() : '#1d6b34';
  return { primary: p, dark: karis(p, '#000000', 0.38), accent: hexMi(accent) ? accent.toLowerCase() : '#f08a00', soft: karis(p, '#ffffff', 0.92), hover: karis(p, '#ffffff', 0.84),
    light: karis(p, '#ffffff', 0.8), light2: karis(p, '#ffffff', 0.68), dash: karis(p, '#ffffff', 0.5), bg: hexMi(bg) ? bg.toLowerCase() : karis(p, '#ffffff', 0.96), line: karis(p, '#e5e7eb', 0.85) };
}

// Bileşendeki sabit yazılardan değiştirilebilenler (gölge DOM'da tam eşleşen metin değiştirilir)
export const METINLER = ['Sık arananlar', 'Öne çıkan kategoriler', 'Kategoriler', 'Tüm kategoriler', 'Alt kategoriler', 'Sayfalar', 'Çok satanlar', 'Çok satan', 'Sezonun ürünü', 'Yükselen',
  'Stoktakiler', 'Sadece stoktakiler', 'Tüm ürünleri göster', 'Sonuçları göster', 'Sepete ekle', 'Sepete eklendi', 'Sepete git', 'Yanına iyi gider', 'Bunu alanlar bunları da aldı',
  'Bununla kargonuz ücretsiz', 'Önerilen ürünler', 'Tükendi', 'Stokta ürün yok', 'Stokta eşleşen ürün yok', 'Bizi arayın', 'Müşteri hizmetlerimize sorun', 'Toplu alım için bize yazın',
  'Filtrele', 'Kategoriler ve filtreler', 'Filtreleri temizle', 'Geçmişi temizle', 'Müşteri yorumları', 'Bu ürün hakkında', 'Arama şu an yüklenemedi', 'Ürünler'];

// ---------------- Ayar ----------------
let BEL = null, BT = 0;
export async function urunbulAyar(env, taze) {
  if (!taze && BEL && Date.now() - BT < 30e3) return BEL.v;
  let v = null; try { v = await env.SIPARIS.get(ANAHTAR, 'json'); } catch (e) {}
  BEL = { v }; BT = Date.now(); return v;
}
const oz = (A, k) => !A || !A.ozellik || A.ozellik[k] !== false;
const liste = (x, n, f) => (Array.isArray(x) ? x.slice(0, n).map(f).filter(Boolean) : null);
// Panelden gelen ayarı doğrula / temizle
export function ayarTemizle(v, eski) {
  v = v || {}; const A = { aktif: v.aktif !== false, kurulu: (eski && eski.kurulu) || v.kurulu || new Date().toISOString(), surum: ((eski && eski.surum) || 0) + 1, ozellik: {} };
  for (const o of OZELLIKLER) A.ozellik[o.k] = o.varsayilan === false
    ? (v.ozellik && v.ozellik[o.k] !== undefined ? v.ozellik[o.k] === true : !!(eski && eski.ozellik && eski.ozellik[o.k] === true)) // varsayılanı kapalı özellik yalnız açıkça açılırsa açık
    : !(v.ozellik && v.ozellik[o.k] === false);
  const t = v.tema || {}; A.tema = { paket: TEMALAR[t.paket] || t.paket === 'ozel' ? t.paket : 'dogal', kose: ['varsayilan', 'orta', 'keskin'].includes(t.kose) ? t.kose : 'varsayilan', yogunluk: ['normal', 'ferah', 'siki'].includes(t.yogunluk) ? t.yogunluk : 'normal' };
  if (A.tema.paket === 'ozel') A.tema.renk = { primary: hexMi(t.renk && t.renk.primary) ? t.renk.primary : '#1d6b34', accent: hexMi(t.renk && t.renk.accent) ? t.renk.accent : '#f08a00', bg: hexMi(t.renk && t.renk.bg) ? t.renk.bg : '' };
  for (const k of ['yazi', 'yaziAcik']) if (hexMi(t[k])) A.tema[k] = t[k];
  const b = v.buton || {}; A.buton = { metin: temiz(b.metin, 24), taraf: b.taraf === 'left' ? 'left' : 'right', alt: Math.max(0, Math.min(200, parseInt(b.alt, 10) || 20)) };
  const a = v.arama || {}; A.arama = { placeholder: temiz(a.placeholder, 80), populer: liste(a.populer, 16, (x) => temiz(x, 40)),
    esAnlam: a.esAnlam && typeof a.esAnlam === 'object' ? Object.fromEntries(Object.entries(a.esAnlam).slice(0, 300).map(([k, L]) => [temiz(k, 30).toLocaleLowerCase('tr'), (Array.isArray(L) ? L : String(L).split(',')).map((y) => temiz(y, 30).toLocaleLowerCase('tr')).filter(Boolean).slice(0, 10)]).filter(([k, L]) => k && L.length)) : null,
    bos: temiz(a.bos, 120), bosAlt: temiz(a.bosAlt, 240) };
  const kt = v.kategoriler || {}; A.kategoriler = { sira: liste(kt.sira, 400, (x) => temiz(x, 120)) || null, ozel: {} };
  if (kt.ozel && typeof kt.ozel === 'object') for (const [id, o] of Object.entries(kt.ozel).slice(0, 400)) { const r = {}; if (temiz(o.ad, 60)) r.ad = temiz(o.ad, 60); if (gorselMi(o.img)) r.img = gorselMi(o.img); if (o.gizli) r.gizli = true; if (o.urunGizli) r.urunGizli = true; if (Object.keys(r).length) A.kategoriler.ozel[temiz(id, 120)] = r; }
  A.oneCikan = liste(v.oneCikan, 16, (x) => (x && temiz(x.category, 80) ? { category: temiz(x.category, 80), img: gorselMi(x.img) } : null));
  const s = v.sekmeler || {}; A.sekmeler = { sira: liste(s.sira, 4, (x) => (['home', 'pages'].includes(x) ? x : null)) || ['home', 'pages'], adlar: { home: temiz(s.adlar && s.adlar.home, 24), pages: temiz(s.adlar && s.adlar.pages, 24) } };
  A.sayfalar = liste(v.sayfalar, 30, (x) => (x && temiz(x.title, 60) && urlMi(x.url) ? { title: temiz(x.title, 60), url: urlMi(x.url), ...(x.gizli ? { gizli: true } : {}) } : null));
  const o = v.ozelAlanlar || {}, d = o.duyuru || {};
  A.ozelAlanlar = { duyuru: { aktif: !!d.aktif, metin: temiz(d.metin, 160), link: urlMi(d.link), renk: hexMi(d.renk) ? d.renk : '', yazi: hexMi(d.yazi) ? d.yazi : '' }, baslik: temiz(o.baslik, 60), konum: o.konum === 'alt' ? 'alt' : 'ust',
    kartlar: liste(o.kartlar, 8, (x) => (x && temiz(x.baslik, 60) ? { baslik: temiz(x.baslik, 60), metin: temiz(x.metin, 140), link: urlMi(x.link), gorsel: gorselMi(x.gorsel) } : null)) || [] };
  const c = v.capraz || {}; A.capraz = { mod: ['kural', 'otomatik', 'ikisi'].includes(c.mod) ? c.mod : 'ikisi', cokSatan: ['yok', 'otomatik', 'elle'].includes(c.cokSatan) ? c.cokSatan : 'otomatik',
    kurallar: liste(c.kurallar, 40, (r) => { const w = liste(r && r.when, 12, (x) => temiz(x, 80)) || [], f = liste(r && r.offer, 8, (x) => temiz(x, 160)) || []; return w.length && f.length ? { when: w, offer: f } : null; }),
    cokSatanListe: liste(c.cokSatanListe, 40, (x) => temiz(x, 160)) || [], baslangic: /^\d{4}-\d{2}-\d{2}$/.test(c.baslangic || '') ? c.baslangic : VERI_BASLANGIC };
  const kg = v.kargo || {}; A.kargo = { metin: temiz(kg.metin, 140), esik: kg.esik === '' || kg.esik == null ? null : Math.max(0, +String(kg.esik).replace(',', '.') || 0), tamamlaMax: kg.tamamlaMax == null || kg.tamamlaMax === '' ? null : Math.max(50, Math.min(5000, +kg.tamamlaMax || 0)) };
  const il = v.iletisim || {}; A.iletisim = { telefon: temiz(il.telefon, 30), whatsapp: String(il.whatsapp || '').replace(/\D/g, '').slice(0, 15) };
  A.metinler = {}; if (v.metinler && typeof v.metinler === 'object') for (const k of METINLER) { const y = temiz(v.metinler[k], 60); if (y && y !== k) A.metinler[k] = y; }
  return A;
}

// ---------------- Dönüşüm (saf işlev) ----------------
// base: temel menu.json ya da products.json (nesne); tur: 'menu' | 'products'; veri: otomatik çapraz/çok satan; urunlerBase: products (sayılar için)
// Ayar kaydedilmemişse (panelde hiç kaydedilmedi) yalnız otomatik veri uygulanır: bu sitenin siparişlerinde birlikte
// alınanlar (items[].x başına) ve çok satanlar; gerisi temel dosyadaki gibi.
export const xBirlestir = (it, L0) => { const L = (L0 || []).filter((z) => z[0] !== it.s).slice(0, 6); if (!L.length) return it;
  const ilk = L.map((z) => z[0]); return { ...it, x: [...ilk, ...(it.x || []).filter((s) => !ilk.includes(s))].slice(0, 8), xn: L.map((z) => z[1]) }; };
// Eğilim: bu sitenin çok satan/yükselenleri önde, temel dosyadakiler (HasTürk Gübre siparişleri) arkada
export const trendBirlestir = (t0, veri) => { const t = { ...(t0 || {}) }; if (!veri) return t0;
  for (const k of ['best', 'rising']) if (Array.isArray(veri[k]) && veri[k].length) t[k] = [...new Set([...veri[k], ...(t[k] || [])])].slice(0, k === 'best' ? 16 : 10); return t; };
export function uygula(base0, A, veri, tur, urunlerBase) {
  const base = veri && veri.ortak ? ortakUygula(base0, veri.ortak, urunlerBase) : base0;
  if (!A) {
    if (!veri) return base;
    const out = { ...base, config: { ...(base.config || {}) }, trend: trendBirlestir(base.trend, veri) };
    if (veri.x && tur === 'products' && Array.isArray(base.items)) out.items = base.items.map((it) => (veri.x[it.s] ? xBirlestir(it, veri.x[it.s]) : it));
    if (Array.isArray(veri.best) && veri.best.length) out.config.bestsellers = veri.best.slice(0, 40);
    return out;
  }
  const C0 = base.config || {}, cfg = { ...C0 };
  const K = A.kategoriler || {}, OZ = (oz(A, 'kategoriler') && K.ozel) || {};
  // Kategoriler: gizli (alt kategorileriyle), ad, görsel, sıra
  const cats0 = base.cats || [], byId = Object.fromEntries(cats0.map((c) => [c.id, c]));
  const gizliMi = (id) => { for (let x = id, i = 0; x && i < 10; x = (byId[x] || {}).p, i++) if (OZ[x] && OZ[x].gizli) return true; return false; };
  const urunGizliMi = (id) => { for (let x = id, i = 0; x && i < 10; x = (byId[x] || {}).p, i++) if (OZ[x] && OZ[x].gizli && OZ[x].urunGizli) return true; return false; };
  const gorunurAta = (id) => { for (let x = id, i = 0; x && i < 10; x = (byId[x] || {}).p, i++) if (!gizliMi(x)) return x; return null; };
  const adEski = {}; // eski ad → yeni ad
  let cats = cats0.filter((c) => !gizliMi(c.id)).map((c) => { const o = OZ[c.id]; if (!o || (!o.ad && !o.img)) return c; const y = { ...c }; if (o.ad) { adEski[c.n] = o.ad; y.n = o.ad; } if (o.img) y.img = o.img; return y; });
  const sira = oz(A, 'kategoriler') && K.sira ? K.sira : null;
  if (sira) { const idx = Object.fromEntries(sira.map((id, i) => [id, i])); cats = cats.map((c, i) => [c, idx[c.id] ?? 1e6 + i]).sort((a, b) => a[1] - b[1]).map((x) => x[0]); }
  const yAd = (n) => adEski[n] || n;
  const gizliAd = new Set(cats0.filter((c) => gizliMi(c.id)).map((c) => c.n.toLocaleLowerCase('tr')));
  if (sira) cfg.categoryOrder = cats.filter((c) => !c.p).map((c) => c.n);
  else if (Array.isArray(C0.categoryOrder)) cfg.categoryOrder = C0.categoryOrder.filter((n) => !gizliAd.has(String(n).toLocaleLowerCase('tr'))).map(yAd);
  // Ürünler: gizli kategorideki ürün (urunGizli) çıkarılır, diğerleri görünür üst kategoriye taşınır; otomatik çapraz satış verisi
  const xMod = oz(A, 'capraz') && A.capraz && (A.capraz.mod === 'otomatik' || A.capraz.mod === 'ikisi') && veri && veri.x;
  let silinen = null;
  const itemsYap = (items) => { const out = []; for (const it of items) { const c0 = (it.c || [])[0]; if (c0 && urunGizliMi(c0)) { (silinen = silinen || new Set()).add(it.id); continue; }
      let y = it; if (c0 && gizliMi(c0)) { const g = gorunurAta(c0); y = { ...it, c: g ? [g] : [] }; }
      if (xMod && veri.x[it.s] && veri.x[it.s].length) y = xBirlestir(y, veri.x[it.s]); // bu sitenin siparişleri önde, ürün eşleşmeleri (temel x) arkada
      out.push(y); } return out; };
  const out = { ...base, config: cfg, cats, ...(veri && (oz(A, 'cokSatan') || oz(A, 'capraz')) ? { trend: trendBirlestir(base.trend, veri) } : {}) };
  if (tur === 'products' && Array.isArray(base.items)) out.items = itemsYap(base.items);
  else if (urunlerBase && Array.isArray(urunlerBase.items) && Object.values(OZ).some((o) => o.gizli && o.urunGizli)) itemsYap(urunlerBase.items);
  if (silinen && silinen.size) { // sayıları düzelt
    const src = tur === 'products' ? base.items : (urunlerBase && urunlerBase.items) || [], dus = {};
    for (const it of src) if (silinen.has(it.id)) for (let x = (it.c || [])[0], i = 0; x && i < 10; x = (byId[x] || {}).p, i++) dus[x] = (dus[x] || 0) + 1;
    out.cats = out.cats.map((c) => (dus[c.id] ? { ...c, k: Math.max(0, c.k - dus[c.id]) } : c)).filter((c) => c.k > 0);
    if (tur === 'menu' && typeof base.n === 'number') out.n = Math.max(0, base.n - silinen.size);
  }
  // Öne çıkan kategoriler
  if (!oz(A, 'oneCikan')) cfg.featured = [];
  else { const F = A.oneCikan || C0.featured || []; cfg.featured = F.filter((f) => !f.category || !gizliAd.has(String(f.category).toLocaleLowerCase('tr'))).map((f) => (f.category ? { ...f, category: yAd(f.category), ...(f.img ? {} : { img: (cats.find((c) => c.n === yAd(f.category)) || {}).img || '' }) } : f)); }
  // Arama
  if (A.arama && A.arama.placeholder) cfg.placeholder = A.arama.placeholder;
  if (!oz(A, 'sikAranan')) { cfg.popular = []; cfg.trendPopular = false; } else if (A.arama && A.arama.populer) cfg.popular = A.arama.populer;
  if (!oz(A, 'esAnlam')) cfg.synonyms = {}; else if (A.arama && A.arama.esAnlam) cfg.synonyms = A.arama.esAnlam;
  // Sayfalar
  if (!oz(A, 'sayfalar')) cfg.pages = []; else if (A.sayfalar) cfg.pages = A.sayfalar.filter((x) => !x.gizli).map((x) => ({ title: x.title, url: x.url }));
  // Çapraz satış ve çok satanlar
  if (!oz(A, 'capraz')) { cfg.crossSell = []; cfg.siteCross = false; }
  else if (A.capraz) { if (A.capraz.mod === 'otomatik') cfg.crossSell = []; else if (A.capraz.kurallar) cfg.crossSell = A.capraz.kurallar; if (Array.isArray(cfg.crossSell)) cfg.crossSell = cfg.crossSell.map((r) => ({ ...r, when: (r.when || []).map(yAd), offer: (r.offer || []).map((o) => (String(o).charAt(0) === '#' ? '#' + yAd(String(o).slice(1)) : o)) })); }
  if (oz(A, 'cokSatan') && A.capraz && A.capraz.cokSatan !== 'yok') { const L = A.capraz.cokSatan === 'elle' ? A.capraz.cokSatanListe : (veri && veri.best) || []; if (L.length) cfg.bestsellers = L.slice(0, 40); }
  // Sepet, kargo, iletişim, düğme
  if (!oz(A, 'sepet')) cfg.cart = { ...(C0.cart || {}), enabled: false };
  if (!oz(A, 'kargoCubugu')) cfg.promo = {}; else if (A.kargo && (A.kargo.metin || A.kargo.esik != null)) cfg.promo = { ...(C0.promo || {}), ...(A.kargo.metin ? { shipping: A.kargo.metin } : {}), ...(A.kargo.esik != null ? { freeShipping: A.kargo.esik } : {}) };
  if (!oz(A, 'kargoTamamla')) cfg.kargoTamamla = false; else if (A.kargo && A.kargo.tamamlaMax) cfg.kargoTamamla = { ...(C0.kargoTamamla || {}), max: A.kargo.tamamlaMax };
  if (!oz(A, 'iletisim')) { cfg.phone = ''; cfg.whatsapp = ''; } else if (A.iletisim) { if (A.iletisim.telefon) cfg.phone = A.iletisim.telefon; if (A.iletisim.whatsapp) cfg.whatsapp = A.iletisim.whatsapp; }
  { const b = A.buton || {}, f0 = C0.fab || {}; cfg.fab = { ...f0, enabled: oz(A, 'buton') && f0.enabled !== false, ...(b.metin ? { text: b.metin } : {}), ...(b.taraf ? { side: b.taraf } : {}), ...(b.alt != null ? { bottom: b.alt } : {}) }; }
  // Renkler
  const t = A.tema || {};
  if (t.paket === 'ozel' && t.renk) cfg.colors = renkTuret(t.renk.primary, t.renk.accent, t.renk.bg);
  else if (t.paket && TEMALAR[t.paket] && t.paket !== 'dogal') { const { ad, ...r } = TEMALAR[t.paket]; cfg.colors = r; }
  // Ek betik ayarları (bileşenin tanımadığı alan; bileşen yok sayar)
  const ek = {};
  if (t.kose && t.kose !== 'varsayilan') ek.kose = t.kose; if (t.yogunluk && t.yogunluk !== 'normal') ek.yogunluk = t.yogunluk; if (t.yazi) ek.yazi = t.yazi; if (t.yaziAcik) ek.yaziAcik = t.yaziAcik;
  const sk = A.sekmeler || {}; if ((sk.sira && sk.sira[0] === 'pages') || (sk.adlar && (sk.adlar.home || sk.adlar.pages))) ek.sekme = { sira: sk.sira, adlar: sk.adlar };
  if (oz(A, 'ozelAlan') && A.ozelAlanlar) { const o = A.ozelAlanlar; if ((o.duyuru && o.duyuru.aktif && o.duyuru.metin) || (o.kartlar && o.kartlar.length)) ek.alan = o; }
  { const M = { ...((C0.teUB && C0.teUB.metin) || {}), ...(A.metinler || {}) }; if (Object.keys(M).length) ek.metin = M; } // temel dosyadaki varsayılan metinler + panel
  if (A.arama && (A.arama.bos || A.arama.bosAlt)) ek.bos = { b: A.arama.bos, p: A.arama.bosAlt };
  if (Object.keys(ek).length) cfg.teUB = ek;
  // Bilge Bey (varsayılan kapalı; bkz. bilge.js): cevaplar /urunbul/ak üzerinden gelir
  if (A.aktif !== false && A.ozellik && A.ozellik.bilge === true) cfg.akbilge = { ...BILGE_CFG, ...(C0.akbilge || {}), enabled: true };
  else delete cfg.akbilge;
  return out;
}

// Bilge Bey penceresi (adı; diğer ayarlarda bileşenin varsayılanları)
const BILGE_CFG = { name: 'Bilge Bey' };

// ---------------- Yanıtlar ----------------
const ONB = new Map(); // anahtar → string
function donustur(baseStr, p, A, veri, urunlerStr, imza) {
  const k = p + '|' + imza; const h = ONB.get(k); if (h) return h;
  let s; try { const b = JSON.parse(baseStr), ub = urunlerStr && p !== '/urunbul/products.json' ? JSON.parse(urunlerStr) : null; s = JSON.stringify(uygula(b, A, veri, p.endsWith('products.json') ? 'products' : 'menu', ub)); } catch (e) { s = baseStr; }
  if (ONB.size > 20) ONB.clear(); ONB.set(k, s); return s;
}
async function veriOku(env, A) { if (!A) { try { return await env.SIPARIS.get(VERI, 'json'); } catch (e) { return null; } } if (!oz(A, 'capraz') && !oz(A, 'cokSatan')) return null; const c = A.capraz || {}; if (c.mod === 'kural' && c.cokSatan !== 'otomatik') return null; try { return await env.SIPARIS.get(VERI, 'json'); } catch (e) { return null; } }
// /urunbul/menu.json ve /urunbul/products.json (taslak: panel önizlemesi)
export async function urunbulYanit(env, p, baseStr, h, opt = {}) {
  const tip = { 'Content-Type': 'application/json; charset=utf-8' };
  let A = null; if (env && env.SIPARIS) { if (opt.taslak) { try { A = await env.SIPARIS.get(TASLAK, 'json'); } catch (e) {} if (!A) A = await urunbulAyar(env, true); } else A = await urunbulAyar(env); }
  const veri = baseStr && env && env.SIPARIS ? await veriOku(env, A) : null;
  // Canlı stok/fiyat (products.json) ve tükenen ürünlerin Ürün Bul'dan çıkarılması (iki dosyada da; menu.json için ürünler opt.urunlerStr'den)
  const canli = (x) => (/products\.json$/.test(p) ? urunbulStoktakiler(opt.canli ? urunbulCanli(x, opt.canli) : x) : urunbulStoktakiler(x, opt.urunlerStr ? (opt.canli ? urunbulCanli(opt.urunlerStr, opt.canli) : opt.urunlerStr) : null));
  if (!baseStr || (!A && !veri)) return new Response(canli(baseStr || '{}'), { headers: { ...h, ...tip, ...(opt.taslak ? { 'Cache-Control': 'no-store' } : {}) } });
  const s = canli(donustur(baseStr, p, A, veri, opt.urunlerStr, (opt.taslak ? 't' + Date.now() : A ? (A.surum || 0) : 'v') + ':' + ((veri && veri.t) || '')));
  return new Response(s, { headers: { ...h, ...tip, ...(opt.taslak ? { 'Cache-Control': 'no-store' } : {}) } });
}
// Canlı fiyat, stok, görsel ve ad: products.json yayın anındaki katalogla üretilir; panelde değişen fiyat/stok (ve Perlit Market
// eşitlemesi) her istekte buradan uygulanır. dis(slug) → katalog-api urunDisa çıktısı (yoksa null: dokunulmaz).
export function urunbulCanli(s, dis) {
  let J; try { J = JSON.parse(s); } catch (e) { return s; }
  if (!J || !Array.isArray(J.items)) return s;
  const fiyat = (o, x) => { delete o.d; if (x.list_price != null && +x.list_price > +x.price) { o.p = +x.list_price; o.d = +x.price; } else o.p = +x.price; };
  for (const it of J.items) {
    let u = null; try { u = dis(it.s); } catch (e) {} if (!u || !Array.isArray(u.variants) || !u.variants.length) continue;
    // Görsel ve ad da canlı katalogdan (panelde/eşitlemede değişen fide görselleri eski kalmasın; Aralık 2026)
    if (typeof u.image === 'string' && /^https:\/\//.test(u.image)) it.img = u.image;
    if (typeof u.name === 'string' && u.name.trim()) it.n = u.name;
    if (!u.active) { it.st = 0; if (it.v) it.v.forEach((v) => { v.st = 0; }); continue; }
    if (it.v && u.variant_type) {
      const V = new Map(u.variants.map((x) => [x.variant_name, x]));
      for (const v of it.v) { const x = V.get(v.name); if (!x) continue; v.st = x.in_stock ? 1 : 0; if (x.price != null) fiyat(v, x); }
      const ok = u.variants.filter((x) => x.in_stock && x.price != null), hepsi = ok.length ? ok : u.variants.filter((x) => x.price != null);
      if (hepsi.length) fiyat(it, hepsi.reduce((a, x) => (+x.price < +a.price ? x : a)));
      it.st = ok.length ? 1 : 0;
    } else { const x = u.variants[0]; it.st = x.in_stock ? 1 : 0; if (x.price != null) fiyat(it, x); }
  }
  return JSON.stringify(J);
}
// Ürün Bul aramasında stokta olmayan ürün gösterilmez (kullanıcı isteği, Aralık 2026): canlı stok uygulandıktan sonra
// tükenen ürünler (st 0 ya da bütün seçenekleri st 0) products.json'dan çıkar; öneri (x/xr), çok satan/yükselen/sezon
// ve kural önerilerinden (config.crossSell) de düşer. Kategori ve ürün sayfaları, site haritası temel dosyayı (F) okur: değişmez.
export const stoktaMi = (it) => !!(it && it.st && (!Array.isArray(it.v) || !it.v.length || it.v.some((v) => v && v.st)));
export function urunbulStoktakiler(s, urunlerStr) {
  let J; try { J = JSON.parse(s); } catch (e) { return s; }
  if (!J) return s;
  let U = Array.isArray(J.items) ? J.items : null; // menu.json'da ürün yok: tükenenler (canlı stoklu) products.json'dan
  if (!U && urunlerStr) { try { const P = JSON.parse(urunlerStr); U = P && Array.isArray(P.items) ? P.items : null; } catch (e) {} }
  if (!U) return s;
  const yok = new Set(U.filter((it) => it && !stoktaMi(it)).map((it) => it.s));
  if (!yok.size) return s;
  const L = (A) => (Array.isArray(A) ? A.filter((z) => !yok.has(z)) : A);
  if (Array.isArray(J.items)) J.items = J.items.filter((it) => !yok.has(it.s)).map((it) => {
    if (!Array.isArray(it.x) || !it.x.some((z) => yok.has(z))) return it;
    const o = { ...it, x: [], ...(Array.isArray(it.xr) ? { xr: [] } : {}) };
    it.x.forEach((z, i) => { if (yok.has(z)) return; o.x.push(z); if (o.xr) o.xr.push(it.xr[i] == null ? '' : it.xr[i]); });
    return o;
  });
  if (J.trend) { const t = { ...J.trend }; for (const k of Object.keys(t)) if (Array.isArray(t[k])) t[k] = L(t[k]); J.trend = t; }
  const C = J.config;
  if (C) {
    if (Array.isArray(C.crossSell)) C.crossSell = C.crossSell.map((r) => (r && Array.isArray(r.offer) ? { ...r, offer: L(r.offer) } : r));
    for (const k of ['bestsellers', 'boost']) if (Array.isArray(C[k])) C[k] = L(C[k]);
  }
  if (J.dmp && typeof J.dmp === 'object') for (const k of Object.keys(J.dmp)) J.dmp[k] = L(J.dmp[k]);
  // Kategori sayıları (k = alt ağaçtaki ürün sayısı) menüde kalan ürünlere göre
  if (Array.isArray(J.cats)) {
    const ust = {}; for (const c of J.cats) if (c && c.id) ust[c.id] = c.p;
    const n = {}; for (const it of U) { if (!it || yok.has(it.s)) continue; const S = new Set(); for (let c of it.c || []) { let g = 0; while (c && !S.has(c) && g++ < 20) { S.add(c); c = ust[c]; } } for (const c of S) n[c] = (n[c] || 0) + 1; }
    J.cats = J.cats.map((c) => (c && typeof c.k === 'number' ? { ...c, k: n[c.id] || 0 } : c));
  }
  return JSON.stringify(J);
}
// Menünün canlı fiyat/stok anlık görüntüsü KV'de tutulur ve CANLI_ARA'da bir (6 saat) yenilenir; yayından sonra
// (temel dosya değişince) hemen yenilenir. Böylece menü 6 saatte bir kendini günceller, her istekte katalog okunmaz.
export const CANLI = 'urunbul-canli', CANLI_ARA = 6 * 36e5;
const kisa = (u) => (u ? { name: u.name, image: u.image, active: u.active, variant_type: u.variant_type || null, variants: u.variants.map((x) => ({ variant_name: x.variant_name, price: x.price, list_price: x.list_price, in_stock: x.in_stock })) } : null);
export async function urunbulCanliHarita(env, baseStr, katalog, dis, simdi = Date.now()) {
  const imza = String((baseStr || '').length);
  let H = null; try { H = await env.SIPARIS.get(CANLI, { type: 'json' }); } catch (e) {}
  if (H && H.imza === imza && simdi - H.t < CANLI_ARA) return H.m;
  let J; try { J = JSON.parse(baseStr); } catch (e) { return H ? H.m : null; }
  const K = await katalog(), m = {};
  for (const it of J.items || []) { try { const u = kisa(dis(it.s, K)); if (u) m[it.s] = u; } catch (e) {} }
  try { await env.SIPARIS.put(CANLI, JSON.stringify({ t: simdi, imza, m })); } catch (e) {}
  return m;
}
// Site HTML: kapalıysa Ürün Bul etiketini kaldırır; ek betik gerekiyorsa ekler
const ETIKET = /<!-- URUNBUL --><script src="\/urunbul\/kopru\.js"><\/script><script src="\/urunbul\/pm-search\.js"[^>]*><\/script>/;
export async function urunbulHtml(env, html) {
  if (!html || html.indexOf('<!-- URUNBUL -->') < 0 || !env || !env.SIPARIS) return html;
  const A = await urunbulAyar(env);
  // Ek betik her zaman: temel dosyadaki varsayılan metinler (ör. kural önerilerinde "Yanına iyi gider") de onunla uygulanır
  const OZEL = '<!-- URUNBUL --><script src="/urunbul/ozel.js?v=' + ((A && A.surum) || 0) + '" defer></script>';
  if (!A) return html.replace('<!-- URUNBUL -->', OZEL);
  if (A.aktif === false) return html.replace(ETIKET, '');
  if (A.ozellik && A.ozellik.bilge === true) html = html.replace(/(<script src="\/urunbul\/pm-search\.js"[^>]*?) data-akfab="off" data-ak="off"/, '$1 data-ak="/urunbul/ak"');
  return html.replace('<!-- URUNBUL -->', OZEL);
}

// ---------------- Ortak veri (HasTürk Gübre, Tarım Dünyası, Tohum Express) ----------------
// Üç sitenin Ürün Bul'u aynı arka planı paylaşır (hasturk-arama: ziyaretçi olayları + HasTürk Gübre siparişleri → public/products.json,
// scripts/sync.mjs). Tohum Express bu ortak sonucu günlük zamanlayıcıda servis bağıyla (env.BILGE) canlı okur; derleme anındaki
// kopyanın eskimesi beklenmez. Sıra: bu sitenin kendi siparişleri (veri.x / best) en önde, ürün eşleştirmeleri (temel x) ortada,
// ortak veride olup temelde olmayan birliktelikler arkada. Yalnız bu sitede olan ürünler kullanılır; kişisel veri yok.
export const ORTAK_ADRES = 'https://hasturk-arama.halilc2007.workers.dev/products.json';
export function ortakOzet(ht) {
  if (!ht || !Array.isArray(ht.items)) return null;
  const x = {}, h = {};
  for (const it of ht.items) { if (!it || typeof it.s !== 'string') continue; if (+it.h > 0) h[it.s] = +it.h; const L = (it.x || []).filter((z) => typeof z === 'string' && z !== it.s).slice(0, 6); if (L.length) x[it.s] = L; }
  const tr = ht.trend || {}, liste = (L, n) => (Array.isArray(L) ? L.filter((z) => typeof z === 'string').slice(0, n) : []);
  return { t: ht.updated || null, x, h, best: liste(tr.best, 40), rising: liste(tr.rising, 30), q: liste(tr.q, 20) };
}
export function ortakUygula(base, o, urunlerBase) {
  if (!base || !o) return base;
  const L = Array.isArray(base.items) ? base.items : (urunlerBase && Array.isArray(urunlerBase.items) ? urunlerBase.items : null);
  if (!L) return base;
  const VAR = new Set(L.map((it) => it.s)), out = { ...base };
  if (Array.isArray(base.items)) out.items = base.items.map((it) => {
    const h = o.h && o.h[it.s], X = ((o.x && o.x[it.s]) || []).filter((z) => z !== it.s && VAR.has(z) && !(it.x || []).includes(z));
    if (!h && !X.length) return it;
    return { ...it, ...(h ? { h } : {}), ...(X.length ? { x: [...(it.x || []), ...X].slice(0, 8) } : {}) };
  });
  const t = { ...(base.trend || {}) };
  for (const [k, n] of [['best', 16], ['rising', 10]]) { const Y = (o[k] || []).filter((z) => VAR.has(z)); if (Y.length) t[k] = [...new Set([...Y, ...(t[k] || [])])].slice(0, n); }
  if (Array.isArray(o.q) && o.q.length) t.q = o.q.slice(0, 20); // ortak aranan kelimeler: bileşen sonuç vermeyeni zaten göstermez
  out.trend = t;
  return out;
}
async function ortakOku(env) {
  const istek = new Request(ORTAK_ADRES, { headers: { 'User-Agent': 'tohumexpress-urunbul' } });
  const r = await (env.BILGE && env.BILGE.fetch ? env.BILGE.fetch(istek) : fetch(istek));
  if (!r.ok) throw new Error('ortak ' + r.status);
  const o = ortakOzet(await r.json());
  if (!o || Object.keys(o.h).length < 50) throw new Error('ortak veri eksik');
  return o;
}

// ---------------- Otomatik veri (siparişlerden) ----------------
// HasTürk Gübre'nin Ürün Bul algoritmasıyla aynı (scripts/sync.mjs > coPurchase, momentum), bu sitenin siparişlerine uygulanır:
//  - Birlikte alınanlar: çift en az 2 farklı siparişte geçmeli; kaldıraç (lift) = birlikte ÷ tesadüfen beklenen ≥ 1
//    (yalnız ikisi de çok sattığı için yan yana düşen çift sayılmaz); puan = birlikte sipariş × √min(kaldıraç, 6);
//    her ürüne en fazla 4 öneri. 15'ten çok kalemli (toptan) siparişler çift üretmez.
//  - Çok satanlar: son 90 gün, en az 2 adet, en fazla 12.
//  - Yükselen: son 7 günün hızı ÷ önceki 3 haftanın hızı ≥ 1,5 ve son 7 günde en az 2 adet; en fazla 8.
// Günlük zamanlayıcıdan ya da panelden çağrılır. İptal/iade, ödenmemiş kart ve ödeme bekleyen siparişler sayılmaz.
// Başlangıç: bu tarihten önceki siparişler (sitenin açılışından önceki test siparişleri) sayılmaz. Panel ayarı
// capraz.baslangic (YYYY-AA-GG) ile değiştirilir. Sonradan verilen test siparişleri iptal edilirse zaten sayılmaz.
export const CO_MIN = 2, CO_MAX = 4, CO_BASKET = 15, VERI_BASLANGIC = '2026-12-06';
export function urunbulVeriHesapla_(siparisler, simdi = Date.now(), baslangic = VERI_BASLANGIC) {
  const t0 = Date.parse(String(baslangic || VERI_BASLANGIC) + 'T00:00:00+03:00') || 0;
  const D = 864e5, sepetler = [], sat = {}, s7 = {}, s28 = {}; let n = 0;
  for (const o of siparisler) {
    if (!o || ['iptal', 'iade'].includes(o.durum) || o.durum === 'odeme_bekleniyor' || (o.odeme === 'kart' && !o.odeme_bilgi) || Date.parse(o.tarih || 0) < t0) continue; n++;
    const yas = simdi - Date.parse(o.tarih || 0), S = new Set();
    for (const x of o.kalemler || []) { const s = String(x.anahtar || '').split('~')[0].split('|')[0]; if (!s) continue; S.add(s); const a = +x.adet || 1;
      if (yas < 90 * D) sat[s] = (sat[s] || 0) + a; if (yas < 28 * D) s28[s] = (s28[s] || 0) + a; if (yas < 7 * D) s7[s] = (s7[s] || 0) + a; }
    if (S.size) sepetler.push(S);
  }
  const N = sepetler.length, tek = new Map(), cift = new Map();
  for (const b of sepetler) { for (const s of b) tek.set(s, (tek.get(s) || 0) + 1); if (b.size < 2 || b.size > CO_BASKET) continue;
    const A = [...b].sort(); for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) { const k = A[i] + '|' + A[j]; cift.set(k, (cift.get(k) || 0) + 1); } }
  const per = {};
  for (const [k, cnt] of cift) { if (cnt < CO_MIN) continue; const [a, b] = k.split('|'), lift = (cnt * N) / (tek.get(a) * tek.get(b)); if (lift < 1) continue;
    const puan = cnt * Math.sqrt(Math.min(lift, 6)); for (const [x, y] of [[a, b], [b, a]]) (per[x] = per[x] || []).push([y, cnt, puan]); }
  const x = {}; for (const [s, L] of Object.entries(per)) x[s] = L.sort((p, q) => q[2] - p[2] || (p[0] < q[0] ? -1 : 1)).slice(0, CO_MAX).map((z) => [z[0], z[1]]);
  const best = Object.entries(sat).filter((z) => z[1] >= 2).sort((p, q) => q[1] - p[1]).slice(0, 12).map((z) => z[0]);
  const rising = Object.keys(s7).map((s) => { const m7 = s7[s], once = Math.max(0, (s28[s] || 0) - m7), oran = (m7 / 7 + 0.3) / (once / 21 + 0.3); return [s, m7, oran]; })
    .filter((z) => z[1] >= 2 && z[2] >= 1.5).sort((p, q) => 0.5 * q[1] * (Math.min(q[2], 4) - 1) - 0.5 * p[1] * (Math.min(p[2], 4) - 1)).slice(0, 8).map((z) => z[0]);
  return { t: new Date(simdi).toISOString(), x, best, rising, siparis: n };
}
export async function urunbulVeriHesapla(env, enCok = 3000) {
  const ad = []; let c; do { const r = await env.SIPARIS.list({ prefix: 'siparis:', cursor: c }); ad.push(...r.keys.map((k) => k.name)); c = r.list_complete ? null : r.cursor; } while (c && ad.length < 20000);
  ad.sort((a, b) => +b.split(':')[1] - +a.split(':')[1]);
  const T = [];
  for (let i = 0; i < Math.min(ad.length, enCok); i += 50) T.push(...await Promise.all(ad.slice(i, i + 50).map((k) => env.SIPARIS.get(k, 'json'))));
  let A = null; try { A = await urunbulAyar(env, true); } catch (e) {}
  const v = urunbulVeriHesapla_(T, Date.now(), A && A.capraz && A.capraz.baslangic);
  try { v.ortak = await ortakOku(env); } catch (e) { try { const eski = await env.SIPARIS.get(VERI, 'json'); if (eski && eski.ortak) v.ortak = eski.ortak; } catch (e2) {} }
  await env.SIPARIS.put(VERI, JSON.stringify(v)); ONB.clear(); return v;
}

// ---------------- Panel API ----------------
// GET /apps/urunbul → { ayar, varsayilan:{ config, cats }, urunler:[{ s, n, img }], veri, temalar, ozellikler, metinler }
// PUT /apps/urunbul (kaydet), POST /apps/urunbul/draft (önizleme taslağı), DELETE /apps/urunbul (varsayılana dön), POST /apps/urunbul/refresh (otomatik veriyi yenile)
export async function urunbulApi(req, env, p, j, taban) {
  if (p !== '/apps/urunbul' && !p.startsWith('/apps/urunbul/')) return null;
  const menuStr = taban && taban.menu, urunStr = taban && taban.urunler;
  if (p === '/apps/urunbul' && req.method === 'GET') {
    if (!menuStr) return j({ data: { yok: true } });
    let m = {}, u = {}; try { m = JSON.parse(menuStr); u = urunStr ? JSON.parse(urunStr) : {}; } catch (e) {}
    const veri = await env.SIPARIS.get(VERI, 'json');
    return j({ data: { ayar: await urunbulAyar(env, true), varsayilan: { config: m.config || {}, cats: m.cats || [] }, urunler: (u.items || []).map((x) => ({ s: x.s, n: x.n, img: x.img || '', c: (x.c || [])[0] || '' })),
      veri: veri ? { t: veri.t, siparis: veri.siparis, cift: Object.keys(veri.x || {}).length, best: veri.best || [], ortak: veri.ortak ? { t: veri.ortak.t, urun: Object.keys(veri.ortak.h || {}).length } : null } : null, temalar: TEMALAR, ozellikler: OZELLIKLER, metinler: METINLER, tanim: URUNBUL_TANIM } });
  }
  let v = {}; if (['PUT', 'POST'].includes(req.method)) { try { const t = await req.text(); v = t ? JSON.parse(t) : {}; } catch (e) { return j({ hata: 'biçim' }, 400); } }
  if (p === '/apps/urunbul' && req.method === 'PUT') { const A = ayarTemizle(v, await urunbulAyar(env, true)); await env.SIPARIS.put(ANAHTAR, JSON.stringify(A)); BEL = null; ONB.clear(); return j({ data: A }); }
  if (p === '/apps/urunbul' && req.method === 'DELETE') { const e = await urunbulAyar(env, true); const A = ayarTemizle({ aktif: e ? e.aktif !== false : true }, e); await env.SIPARIS.put(ANAHTAR, JSON.stringify(A)); BEL = null; ONB.clear(); return j({ data: A }); }
  if (p === '/apps/urunbul/draft' && req.method === 'POST') { const A = ayarTemizle(v, await urunbulAyar(env, true)); await env.SIPARIS.put(TASLAK, JSON.stringify(A), { expirationTtl: 86400 }); return j({ data: { ok: true } }); }
  if (p === '/apps/urunbul/refresh' && req.method === 'POST') { const r = await urunbulVeriHesapla(env); return j({ data: { t: r.t, siparis: r.siparis, cift: Object.keys(r.x).length, best: r.best, ortak: r.ortak ? { t: r.ortak.t, urun: Object.keys(r.ortak.h || {}).length } : null } }); }
  return j({ hata: 'uç nokta bulunamadı' }, 404);
}

// ---------------- Panel önizleme sayfası (/urunbul/onizleme) ----------------
export function urunbulOnizleme(url) {
  const ac = url && url.searchParams.get('ac') !== '0', v = Date.now();
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Ürün Bul önizleme</title>
<style>html,body{margin:0;height:100%;font-family:Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;background:#f4f6f3;color:#17201a}.on{max-width:720px;margin:0 auto;padding:28px 18px;font-size:14px;color:#5f6b62;line-height:1.5}.on b{color:#17201a}</style>
</head><body><div class="on"><b>Önizleme</b><br>Bu sayfa yalnız panelde, kaydetmediğiniz ayarlarla Ürün Bul menüsünü göstermek içindir. Sağ alttaki düğmeyle menüyü açıp kapatabilirsiniz.</div>
<script src="/urunbul/kopru.js"></script><script src="/urunbul/pm-search.js" async data-json="/urunbul/onizleme/products.json?v=${v}" data-menu-json="/urunbul/onizleme/menu.json?v=${v}" data-akfab="off" data-ak="off" data-collect="off" data-dmenu="off" data-footer="off" data-catpage="off"></script>
<script src="/urunbul/ozel.js?v=${v}" defer></script>
${ac ? `<script>(function(){var n=0,t=setInterval(function(){if(window.UrunArama&&window.UrunArama.open){clearInterval(t);setTimeout(function(){try{window.UrunArama.open()}catch(e){}},350)}else if(++n>80)clearInterval(t)},150)})();</script>` : ''}
</body></html>`;
}

export { URUNBUL_OZEL_JS } from './urunbul-site.js';
