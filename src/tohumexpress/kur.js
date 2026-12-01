// Uygulamalar › Kur endeksli fiyat
// Mağaza ürün/seçenek fiyatını dövizle (USD, EUR, GBP… TCMB'deki 22 kod) girer; TCMB kurlarıyla TL fiyat hesaplanıp NORMAL katalog fiyatına
// yazılır. Böylece sepet, ödeme, sipariş, feed ve e-postalar TL ile çalışır; sipariş tutarı sipariş anında donar. Vitrinde fiyat her zaman TL;
// isteğe bağlı olarak ürün sayfasında TL'nin yanında döviz karşılığı gösterilir.
// KV: "app:kur"        { aktif, kurulu, ozellik:{ goster, onay, gecmis }, kaynak:{ tur, paralar, sabit:{KOD:kur|null} }, kural:{…}, para_kural:{KOD:{…}},
//                        kategori_kural:{kat:{…}}, guncelle:{ mod, saat, gun }, esik:{ min_degisim, sicrama, eskime_saat }, gorunum:{ goster, bicim, konum, on_ek } }
//     "kur-son"        son çekilen bülten { tarih, bulten, kaynak, alinma, kurlar:{KOD:{fb,fs,bb,bs,unit,ad}}, hata, hata_t, etag }
//     "kur-uygulanan"  son uygulanan { tarih, bulten, kurlar:{KOD:etkin kur}, t, kaynak }
//     "kur-onay"       eşik aşıldığında bekleyen değişim { kurlar, bulten, tarih, neden:[…], t } | null
//     "kur-fiyat"      { "<slug>" | "<slug>|<seçenek>": { para, fiyat, liste?, alis?, kural?:{…}, uygulandi?, girdi? } }
//     "kur-gecmis"     [{ id, t, kaynak, bulten, kurlar, sayi, degisen:[[anahtar, eskiF, yeniF, eskiL, yeniL]], geri_alindi? }] (en çok 60)
//     "kur-tl"         { anahtar: { 'YYYY-MM-DD': gün içindeki en düşük TL } } — son 14 gün (İndirimli Satış: son 10 günün en düşük fiyatı)
//     "kur-arsiv:<YYYY-MM-DD>" bülten kopyası (400 gün)
import { katalogOku, katalogYaz, urunDisa } from './katalog-api.js';

const TCMB = 'https://www.tcmb.gov.tr/kurlar/today.xml';
export const KODLAR = ['USD', 'EUR', 'GBP', 'CHF', 'JPY', 'CAD', 'AUD', 'DKK', 'SEK', 'NOK', 'SAR', 'KWD', 'QAR', 'AED', 'CNY', 'RUB', 'RON', 'AZN', 'KZT', 'PKR', 'KRW', 'XDR'];
const TUR = { fs: 'ForexSelling', fb: 'ForexBuying', bs: 'BanknoteSelling', bb: 'BanknoteBuying' };
const YUV = ['yok', '2', 'tam', '90', '99', '990', '5', '10'];
const YON = ['iki', 'artis', 'dusus', 'sabit'];
const MOD = ['bulten', 'saatlik', 'gunluk', 'haftalik', 'elle'];
const r2 = (n) => Math.round((+n || 0) * 100) / 100;
const sayi = (x, d = 0) => { if (x === null || x === undefined || x === '') return d; const n = +String(x).replace(',', '.'); return Number.isFinite(n) ? n : d; };
const temiz = (x, n) => String(x == null ? '' : x).replace(/[\u0000-\u001f<>"'`]/g, '').trim().slice(0, n);
const kimlik = () => Date.now().toString(36) + crypto.randomUUID().replace(/-/g, '').slice(0, 6);
const trSaat = (d = new Date()) => new Date(d.getTime() + 3 * 3600e3); // Türkiye UTC+3 (yaz saati yok)
const trGun = (d = new Date()) => trSaat(d).toISOString().slice(0, 10);

// ----- Uygulama tanımı (uygulama pazarı) -----
export const KUR_TANIM = {
  key: 'kur', ad: 'Kur endeksli fiyat', kisa: 'Ürün fiyatlarını dövizle girin; TCMB kuruyla TL fiyat seçtiğiniz aralıkta kendiliğinden güncellenir.',
  faydalar: ['Ürün ya da seçenek fiyatını USD, EUR, GBP gibi dövizle girin; vitrinde ve siparişte fiyat TL', 'TCMB kurları otomatik çekilir: saatlik, günlük, haftalık, her yeni bültende ya da yalnız elle', 'Kur marjı, ek tutar, en düşük fiyat, yuvarlama (x,90 · tam sayı · 5’e/10’a) ve yön kuralı (yalnız artış, yalnız düşüş, sabit)', 'Ani kur sıçramasında onay, fiyat geçmişi, son 10 günün en düşük fiyatı ve tek tıkla geri alma'],
  ozellikler: [
    { k: 'goster', ad: 'Ürün sayfasında döviz karşılığı', aciklama: 'TL fiyatın altında ya da yanında “≈ 25,00 USD” gibi döviz karşılığı görünür. Sepet ve ödeme her zaman TL’dir.', varsayilan: false },
    { k: 'onay', ad: 'Sıçrama korumasında onay', aciklama: 'Kur bir günde belirlediğiniz eşikten fazla değişirse fiyatlar kendiliğinden değişmez; panelde onayınızı bekler.', varsayilan: true },
    { k: 'gecmis', ad: 'Fiyat geçmişi ve geri alma', aciklama: 'Her güncellemede eski ve yeni fiyatlar kaydedilir; son güncellemeyi tek tıkla geri alabilirsiniz.', varsayilan: true }],
  menu: { v: 'kur', ad: 'Kur endeksli fiyat', grup: 'Ürünler' }, ayar: 'kur', renk: '#0369a1',
  ikon: '<circle cx="9" cy="9" r="6"/><path d="M15.5 9.5a6 6 0 1 1-6 6"/><path d="M7.5 7h2.5a1.5 1.5 0 0 1 0 3H8v-4.5M8 10h2.5"/>',
};

// ----- Ayar -----
export const VARS = {
  aktif: false, ozellik: { goster: false, onay: true, gecmis: true },
  kaynak: { tur: 'fs', paralar: ['USD', 'EUR', 'GBP'], sabit: {} },
  kural: { marj: 0, ek_kur: 0, ek_tutar: 0, min: 0, yuvarla: '2', yuvarla_yon: 'yukari', yon: 'iki' },
  para_kural: {}, kategori_kural: {},
  guncelle: { mod: 'bulten', saat: 16, gun: 1 },
  esik: { min_degisim: 0.5, sicrama: 5, eskime_saat: 72 },
  gorunum: { bicim: 'kod', konum: 'alt', on_ek: '≈' },
};
let AC = null, AT = 0;
export async function kurAyar(env, taze) {
  if (!taze && AC && Date.now() - AT < 30e3) return AC;
  let v = {}; try { v = (await env.SIPARIS.get('app:kur', 'json')) || {}; } catch (e) {}
  AC = { ...VARS, ...v, ozellik: { ...VARS.ozellik, ...(v.ozellik || {}) }, kaynak: { ...VARS.kaynak, ...(v.kaynak || {}) }, kural: { ...VARS.kural, ...(v.kural || {}) },
    guncelle: { ...VARS.guncelle, ...(v.guncelle || {}) }, esik: { ...VARS.esik, ...(v.esik || {}) }, gorunum: { ...VARS.gorunum, ...(v.gorunum || {}) },
    para_kural: v.para_kural || {}, kategori_kural: v.kategori_kural || {} };
  AT = Date.now(); return AC;
}
async function ayarYaz(env, v) { let eski = {}; try { eski = (await env.SIPARIS.get('app:kur', 'json')) || {}; } catch (e) {} await env.SIPARIS.put('app:kur', JSON.stringify({ ...eski, ...v })); AC = null; return kurAyar(env, true); }

// Kural doğrulama (kısmi: yalnız gelen alanlar)
export function kuralTemiz(k, kismi) {
  const o = {}; k = k && typeof k === 'object' ? k : {};
  const al = (ad, f) => { if (k[ad] !== undefined && k[ad] !== null && k[ad] !== '') o[ad] = f(k[ad]); else if (!kismi) o[ad] = VARS.kural[ad]; };
  al('marj', (x) => Math.max(-50, Math.min(200, sayi(x)))); al('ek_kur', (x) => Math.max(-1000, Math.min(1000, sayi(x)))); al('ek_tutar', (x) => Math.max(-1e6, Math.min(1e6, sayi(x))));
  al('min', (x) => Math.max(0, sayi(x))); al('yuvarla', (x) => (YUV.includes(String(x)) ? String(x) : '2')); al('yuvarla_yon', (x) => (x === 'yakin' ? 'yakin' : 'yukari')); al('yon', (x) => (YON.includes(x) ? x : 'iki'));
  return o;
}

// ----- TCMB XML -----
// Basit ayrıştırıcı (indexOf): <Tarih_Date Tarih=".." Bulten_No=".."> … <Currency Kod="USD"> <Unit>..</Unit> <ForexSelling>..</ForexSelling> …
function oz(s, ad) { const i = s.indexOf(ad + '="'); if (i < 0) return ''; const j = s.indexOf('"', i + ad.length + 2); return j < 0 ? '' : s.slice(i + ad.length + 2, j); }
function etiket(s, ad) { const a = s.indexOf('<' + ad + '>'); if (a < 0) return ''; const b = s.indexOf('</' + ad + '>', a); return b < 0 ? '' : s.slice(a + ad.length + 2, b).trim(); }
export function tcmbAyristir(xml) {
  xml = String(xml || ''); const h0 = xml.indexOf('<Tarih_Date'); if (h0 < 0) return null; const h1 = xml.indexOf('>', h0), bas = xml.slice(h0, h1);
  const t = oz(bas, 'Tarih'), m = t.match(/^(\d{2})\.(\d{2})\.(\d{4})$/); if (!m) return null;
  const kurlar = {}; let i = 0;
  while ((i = xml.indexOf('<Currency ', i)) >= 0) { const j = xml.indexOf('</Currency>', i); if (j < 0) break; const blk = xml.slice(i, j); i = j;
    const kod = oz(blk, 'Kod') || oz(blk, 'CurrencyCode'); if (!/^[A-Z]{3}$/.test(kod)) continue;
    const unit = Math.max(1, parseInt(etiket(blk, 'Unit'), 10) || 1), n = (x) => { const v = parseFloat(etiket(blk, x)); return v > 0 ? v : null; };
    kurlar[kod] = { unit, fb: n('ForexBuying'), fs: n('ForexSelling'), bb: n('BanknoteBuying'), bs: n('BanknoteSelling'), ad: etiket(blk, 'Isim').replace(/\s+/g, ' ').trim() }; }
  if (!Object.keys(kurlar).length) return null;
  return { tarih: `${m[3]}-${m[2]}-${m[1]}`, bulten: oz(bas, 'Bulten_No') || null, kurlar };
}
// 1 birim dövizin TL karşılığı (Unit'e bölünmüş). Seçilen tür boşsa döviz satışa, o da boşsa döviz alışa düşer.
export function birimKur(k, tur) { if (!k) return null; const v = k[tur] || k.fs || k.fb; return v ? v / (k.unit || 1) : null; }

export async function kurCek(env) {
  const son = (await env.SIPARIS.get('kur-son', 'json')) || null;
  try {
    const r = await fetch(TCMB, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; magaza-kur/1.0)', accept: 'application/xml,text/xml' }, cf: { cacheTtl: 300 } });
    if (!r.ok) throw new Error('TCMB yanıtı ' + r.status);
    const d = tcmbAyristir(await r.text()); if (!d) throw new Error('TCMB verisi okunamadı');
    if (son && son.tarih && d.tarih < son.tarih) throw new Error('TCMB eski tarihli bülten döndü');
    const yeni = { ...d, kaynak: 'TCMB', alinma: new Date().toISOString(), hata: null };
    await env.SIPARIS.put('kur-son', JSON.stringify(yeni));
    if (!son || son.tarih !== d.tarih) await env.SIPARIS.put('kur-arsiv:' + d.tarih, JSON.stringify(yeni), { expirationTtl: 400 * 86400 });
    return { ok: true, son: yeni, yeni_bulten: !son || son.tarih !== d.tarih || son.bulten !== d.bulten };
  } catch (e) {
    const s2 = { ...(son || {}), hata: String(e.message || e).slice(0, 200), hata_t: new Date().toISOString() }; await env.SIPARIS.put('kur-son', JSON.stringify(s2));
    return { ok: false, hata: s2.hata, son: s2 };
  }
}
export function eskimi(son, A) { if (!son || !son.tarih) return true; const t = Date.parse(son.tarih + 'T12:30:00Z'); return Date.now() - t > (sayi(A.esik.eskime_saat, 72) || 72) * 3600e3; }

// Kullanılacak (etkin) kurlar: sabit kur girildiyse o, yoksa bültenden seçilen tür
export function etkinKurlar(A, son) {
  const o = {}; const L = [...new Set([...(A.kaynak.paralar || []), ...Object.keys(A.kaynak.sabit || {}).filter((k) => A.kaynak.sabit[k])])];
  for (const kod of L) { const s = sayi((A.kaynak.sabit || {})[kod], 0); o[kod] = s > 0 ? s : birimKur(son && son.kurlar && son.kurlar[kod], A.kaynak.tur); }
  return o;
}

// ----- Fiyat hesabı -----
export function yuvarla(v, tip, yon) {
  if (!(v > 0)) return 0; const P = { 2: [0.01, 0], tam: [1, 0], 90: [1, 0.9], 99: [1, 0.99], 990: [10, 9.9], 5: [5, 0], 10: [10, 0] }[tip];
  if (!P || tip === 'yok') return r2(v); const [s, o] = P, k0 = (v - o) / s;
  let k = yon === 'yakin' ? Math.round(k0) : Math.ceil(k0 - Math.min(0.3, 0.003 / s)); let x = k * s + o; /* 0,003 TL'lik kur artığı bir üst basamağa taşımasın */ if (x <= 0) x = s + o;
  return r2(x);
}
// Kural birleşimi: genel < para < kategori < ürün < seçenek
export function kuralBirlestir(A, para, kat, urunK, secK) {
  let k = { ...A.kural, ...((A.para_kural || {})[para] || {}) };
  for (const x of kat || []) if ((A.kategori_kural || {})[x]) { k = { ...k, ...A.kategori_kural[x] }; break; }
  return { ...k, ...(urunK || {}), ...(secK || {}) };
}
export function tlHesap(dov, kur, k) {
  if (!(dov > 0) || !(kur > 0)) return null;
  const ek = kur * (1 + sayi(k.marj) / 100) + sayi(k.ek_kur);
  let v = dov * ek + sayi(k.ek_tutar); if (sayi(k.min) > 0) v = Math.max(v, sayi(k.min));
  return yuvarla(v, String(k.yuvarla || '2'), k.yuvarla_yon);
}
// Yön ve eşik: eski TL'den yeni TL'ye geçilsin mi?
export function gecerMi(eski, yeni, k, minDeg, ilk) {
  if (!(yeni > 0)) return false; if (ilk || !(eski > 0)) return true; if (Math.abs(yeni - eski) < 0.005) return false;
  if (k.yon === 'sabit') return false; if (k.yon === 'artis' && yeni < eski) return false; if (k.yon === 'dusus' && yeni > eski) return false;
  return Math.abs(yeni - eski) / eski * 100 >= (sayi(minDeg, 0.5));
}

// Katalogdaki seçenek listesi (katalog-api secenekler() ile aynı kural: canlı katman yoksa yayındaki tanım)
function secListe(slug, BASE, c) {
  if (c.secenekler) return c.secenekler; const bv = (BASE.vary || {})[slug]; if (!bv) return null;
  return bv.v.map(([d, f, e, st, im]) => { const k = (BASE.kimlik || {})[slug + '|' + d] || {}; return { deger: d, fiyat: f, eski: e, stok: null, var: !!st, img: im, id: k.id || null, sku: k.sku || '', barkod: k.barkod || '' }; });
}
// Dövizli girdilerin TL karşılığını hesaplar. Döner: { satir:[{anahtar, ad, para, dov, kur, eskiF, yeniF, eskiL, yeniL, gecer, neden}], eksik:[para] }
export function hesapla(A, F, kurlar, BASE, K) {
  const out = [], eksik = new Set(), urunler = {};
  for (const [an, e] of Object.entries(F || {})) { const [sl, dg] = an.split('|'); (urunler[sl] = urunler[sl] || []).push([dg || null, e]); }
  for (const [sl, L] of Object.entries(urunler)) {
    const u = urunDisa(sl, BASE, K); if (!u) continue; const kat = [u.category, ...(u.subcategories || [])].filter(Boolean).map((x) => String(x).toLowerCase());
    const uE = (L.find(([d]) => !d) || [])[1], varS = (u.variants || []).length > 1 || !!u.variant_type;
    const hedef = varS ? u.variants.map((v) => [v.variant_name, (L.find(([d]) => d === v.variant_name) || [])[1] || uE, v]) : [[null, uE, u.variants[0]]];
    for (const [dg, e, v] of hedef) { if (!e || !v) continue; const kur = kurlar[e.para]; if (!(kur > 0)) { eksik.add(e.para); continue; }
      const k = kuralBirlestir(A, e.para, kat, uE && uE.kural, e !== uE ? e.kural : null), yF = tlHesap(sayi(e.fiyat), kur, k), yL = e.liste ? tlHesap(sayi(e.liste), kur, { ...k, min: 0 }) : null;
      const an = dg ? sl + '|' + dg : sl, ilk = !e.uygulandi || e.girdi !== girdiIzi(e), gecer = gecerMi(+v.price, yF, k, A.esik.min_degisim, ilk);
      out.push({ anahtar: an, ad: u.name + (dg ? ' – ' + dg : ''), para: e.para, dov: sayi(e.fiyat), dovL: e.liste ? sayi(e.liste) : null, kur: r2(kur * 10000) / 10000, eskiF: +v.price, yeniF: gecer ? yF : +v.price, hesapF: yF, eskiL: v.list_price ?? null,
        yeniL: gecer ? (yL && yL > yF ? yL : null) : v.list_price ?? null, gecer, neden: gecer ? (ilk ? 'ilk' : 'kur') : (k.yon === 'sabit' ? 'sabit' : Math.abs((yF || 0) - v.price) < 0.005 ? 'ayni' : (k.yon === 'artis' && yF < v.price) ? 'yalniz_artis' : (k.yon === 'dusus' && yF > v.price) ? 'yalniz_dusus' : 'esik_alti'), kaynak: an === sl || e !== uE ? an : sl }); }
  }
  return { satir: out, eksik: [...eksik] };
}
const girdiIzi = (e) => [e.para, e.fiyat, e.liste || '', JSON.stringify(e.kural || {})].join('/');

// Kur sıçraması: uygulanan kurlara göre en büyük değişim (%)
export function sicramaBul(oncekiKurlar, yeniKurlar, paralar) {
  const N = []; for (const p of paralar) { const a = (oncekiKurlar || {})[p], b = yeniKurlar[p]; if (a > 0 && b > 0) { const d = (b - a) / a * 100; N.push({ para: p, onceki: a, yeni: b, yuzde: Math.round(d * 100) / 100 }); } }
  return N;
}

// ----- Uygula -----
// opt: { kurlar?, kaynak:'oto'|'elle', onizle, zorla (eşik/onay atla), bulten, tarih }
export async function kurUygula(env, BASE, opt = {}) {
  const A = await kurAyar(env, true), son = await env.SIPARIS.get('kur-son', 'json'), F = (await env.SIPARIS.get('kur-fiyat', 'json')) || {};
  const kurlar = opt.kurlar || etkinKurlar(A, son), K = await katalogOku(env), H = hesapla(A, F, kurlar, BASE, K), D = H.satir.filter((x) => x.gecer);
  const ozet = { urun: D.length, toplam: H.satir.length, ort: D.length ? Math.round(D.reduce((t, x) => t + (x.eskiF > 0 ? (x.yeniF - x.eskiF) / x.eskiF * 100 : 0), 0) / D.length * 100) / 100 : 0, eksik: H.eksik };
  if (opt.onizle) return { ozet, satir: H.satir, kurlar };
  const U = (await env.SIPARIS.get('kur-uygulanan', 'json')) || null, kullanilan = [...new Set(H.satir.map((x) => x.para))];
  if (!opt.zorla && A.ozellik.onay !== false && U && U.kurlar) { const S = sicramaBul(U.kurlar, kurlar, kullanilan).filter((x) => Math.abs(x.yuzde) >= sayi(A.esik.sicrama, 5));
    if (S.length) { const onay = { kurlar, bulten: opt.bulten || (son && son.bulten) || null, tarih: opt.tarih || (son && son.tarih) || null, neden: S, ozet, t: new Date().toISOString() }; await env.SIPARIS.put('kur-onay', JSON.stringify(onay)); return { onay_bekliyor: true, ...onay }; } }
  const simdi = new Date().toISOString(), degisen = [];
  for (const x of D) { const [sl, dg] = x.anahtar.split('|'), c = K[sl] || (K[sl] = {});
    if (dg) { if (!c.secenekler) { const S = secListe(sl, BASE, c); if (!S) continue; c.secenekler = S.map((y) => ({ ...y })); } const s = c.secenekler.find((y) => y.deger === dg); if (!s) continue; s.fiyat = x.yeniF; s.eski = x.yeniL; }
    else { c.fiyat = x.yeniF; c.eski = x.yeniL; }
    c.guncelleme = simdi; degisen.push([x.anahtar, x.eskiF, x.yeniF, x.eskiL, x.yeniL]); }
  for (const x of H.satir) { const e = F[x.kaynak]; if (e) { e.uygulandi = simdi; e.girdi = girdiIzi(e); } }
  if (degisen.length) await katalogYaz(env, K);
  await env.SIPARIS.put('kur-fiyat', JSON.stringify(F));
  await env.SIPARIS.put('kur-uygulanan', JSON.stringify({ tarih: opt.tarih || (son && son.tarih) || null, bulten: opt.bulten || (son && son.bulten) || null, kurlar, t: simdi, kaynak: opt.kaynak || 'oto' }));
  await env.SIPARIS.delete('kur-onay');
  if (degisen.length) { await tlGunluk(env, D.map((x) => [x.anahtar, x.yeniF]));
    if (A.ozellik.gecmis !== false) { const G = (await env.SIPARIS.get('kur-gecmis', 'json')) || []; G.unshift({ id: kimlik(), t: simdi, kaynak: opt.kaynak || 'oto', bulten: opt.bulten || (son && son.bulten) || null, kurlar, sayi: degisen.length, degisen: degisen.slice(0, 3000) }); await env.SIPARIS.put('kur-gecmis', JSON.stringify(G.slice(0, 60))); } }
  return { ok: true, ozet, degisen: degisen.length };
}
// Son 14 günün günlük en düşük TL fiyatı (uygulanan fiyatlar)
async function tlGunluk(env, L) {
  const T = (await env.SIPARIS.get('kur-tl', 'json')) || {}, g = trGun(), sinir = trGun(new Date(Date.now() - 14 * 864e5));
  for (const [an, f] of L) { const m = T[an] || (T[an] = {}); m[g] = m[g] ? Math.min(m[g], f) : f; for (const d of Object.keys(m)) if (d < sinir) delete m[d]; }
  await env.SIPARIS.put('kur-tl', JSON.stringify(T));
}
export function min10(T, an) { const m = (T || {})[an] || {}, s = trGun(new Date(Date.now() - 10 * 864e5)), v = Object.entries(m).filter(([d]) => d >= s).map(([, x]) => x); return v.length ? Math.min(...v) : null; }

export async function kurGeriAl(env) {
  const G = (await env.SIPARIS.get('kur-gecmis', 'json')) || [], g = G.find((x) => !x.geri_alindi); if (!g) return { hata: 'Geri alınacak güncelleme yok.' };
  const K = await katalogOku(env); let n = 0, atla = 0; const simdi = new Date().toISOString();
  for (const [an, eF, yF, eL] of g.degisen) { const [sl, dg] = an.split('|'), c = K[sl]; if (!c) continue;
    const s = dg ? (c.secenekler || []).find((y) => y.deger === dg) : c; if (!s) continue;
    if (Math.abs((+s.fiyat || 0) - yF) > 0.005) { atla++; continue; } // o günden sonra elle değiştirilmiş: dokunma
    s.fiyat = eF; s.eski = eL ?? null; c.guncelleme = simdi; n++; }
  if (n) await katalogYaz(env, K);
  g.geri_alindi = simdi; g.geri_sayi = n; await env.SIPARIS.put('kur-gecmis', JSON.stringify(G));
  const F = (await env.SIPARIS.get('kur-fiyat', 'json')) || {}; for (const [an] of g.degisen) { const e = F[an] || F[an.split('|')[0]]; if (e) e.girdi = girdiIzi(e); } // tekrar uygulanmasın; kur değişince yeniden hesaplanır
  await env.SIPARIS.put('kur-fiyat', JSON.stringify(F));
  return { ok: true, geri: n, atlanan: atla };
}

// ----- Zamanlayıcı (saatlik cron içinden) -----
export async function kurZamanla(env, BASE, simdi = new Date()) {
  const A = await kurAyar(env, true); if (!A.aktif) return { atla: 'kapali' };
  const g = A.guncelle, tr = trSaat(simdi), saat = tr.getUTCHours(), gunNo = tr.getUTCDay(), U = (await env.SIPARIS.get('kur-uygulanan', 'json')) || {}, buGun = trGun(simdi);
  const c = await kurCek(env); const son = c.son;
  if (!son || !son.kurlar) return { atla: 'kur_yok', hata: c.hata };
  if (await env.SIPARIS.get('kur-onay')) return { atla: 'onay_bekliyor' };
  let zaman = false;
  if (g.mod === 'bulten' || g.mod === 'saatlik') zaman = !U.bulten || U.tarih !== son.tarih || U.bulten !== son.bulten || g.mod === 'saatlik'; // saatlik: kural/fiyat girişi değiştiyse de uygulanır
  else if (g.mod === 'gunluk') zaman = saat === (+g.saat || 0) && trGun(new Date(U.t || 0)) !== buGun;
  else if (g.mod === 'haftalik') zaman = gunNo === (+g.gun || 0) && saat === (+g.saat || 0) && trGun(new Date(U.t || 0)) !== buGun;
  if (!zaman) return { atla: 'zamani_degil' };
  if (g.mod === 'saatlik' && U.tarih === son.tarih && U.bulten === son.bulten) { const p = await kurUygula(env, BASE, { onizle: true }); if (!p.ozet.urun) return { atla: 'degisiklik_yok' }; }
  return kurUygula(env, BASE, { kaynak: 'oto', bulten: son.bulten, tarih: son.tarih });
}

// ----- Ürün sayfası: döviz karşılığı -----
export async function kurKatman(env, BASE, slug) {
  try {
    if (!slug) return ''; const A = await kurAyar(env); if (!A.aktif || !A.ozellik.goster) return '';
    const F = (await env.SIPARIS.get('kur-fiyat', 'json')) || {}, L = Object.entries(F).filter(([an]) => an === slug || an.startsWith(slug + '|')); if (!L.length) return '';
    const K = await katalogOku(env), u = urunDisa(slug, BASE, K); if (!u) return '';
    const uE = F[slug], V = []; for (const v of u.variants) { const e = (v.variant_name && F[slug + '|' + v.variant_name]) || uE; if (e && e.fiyat > 0) V.push([+v.price, e.para, sayi(e.fiyat), v.variant_name || '']); }
    if (!V.length) return ''; const G = A.gorunum;
    const veri = { v: V, b: G.bicim === 'sembol' ? 'sembol' : 'kod', k: G.konum === 'yan' ? 'yan' : 'alt', o: temiz(G.on_ek, 12) };
    return '<script>window.TE_KUR=' + JSON.stringify(veri).replace(/</g, '\\u003c') + '</script><script src="/kur.js" defer></script>';
  } catch (e) { return ''; }
}

// ----- Panel API (/apps/currency…) -----
export async function kurPanel(req, env, p, j, BASE) {
  if (p !== '/apps/currency' && !p.startsWith('/apps/currency/')) return null;
  let v = {}; if (['PUT', 'POST'].includes(req.method)) { try { v = await req.json(); } catch (e) { v = {}; } }
  if (p === '/apps/currency' && req.method === 'GET') { const A = await kurAyar(env, true), son = await env.SIPARIS.get('kur-son', 'json');
    return j({ data: { ayar: A, son, eski: eskimi(son, A), uygulanan: await env.SIPARIS.get('kur-uygulanan', 'json'), onay: await env.SIPARIS.get('kur-onay', 'json'), etkin: etkinKurlar(A, son), kodlar: KODLAR } }); }
  if (p === '/apps/currency' && req.method === 'PUT') { const A = await kurAyar(env, true), Y = {};
    if (v.aktif !== undefined) { Y.aktif = !!v.aktif; if (v.aktif) { let d = {}; try { d = (await env.SIPARIS.get('app:kur', 'json')) || {}; } catch (e) {} if (!d.kurulu) Y.kurulu = new Date().toISOString(); } }
    if (v.ozellik) Y.ozellik = { ...A.ozellik, ...Object.fromEntries(Object.entries(v.ozellik).filter(([k]) => k in VARS.ozellik).map(([k, x]) => [k, !!x])) };
    if (v.kaynak) { const x = v.kaynak, sab = {}; for (const [k, s] of Object.entries(x.sabit || {})) if (KODLAR.includes(k) && sayi(s) > 0) sab[k] = sayi(s);
      Y.kaynak = { tur: TUR[x.tur] ? x.tur : 'fs', paralar: (Array.isArray(x.paralar) ? x.paralar : []).filter((k) => KODLAR.includes(k)).slice(0, 22), sabit: sab };
      if (!Y.kaynak.paralar.length) return j({ hata: 'En az bir para birimi seçin.' }, 422); }
    if (v.kural) Y.kural = { ...VARS.kural, ...kuralTemiz(v.kural) };
    if (v.para_kural) { const o = {}; for (const [k, x] of Object.entries(v.para_kural)) if (KODLAR.includes(k)) { const t = kuralTemiz(x, true); if (Object.keys(t).length) o[k] = t; } Y.para_kural = o; }
    if (v.kategori_kural) { const o = {}; for (const [k, x] of Object.entries(v.kategori_kural).slice(0, 200)) { const kk = temiz(k, 80).toLowerCase(); const t = kuralTemiz(x, true); if (kk && Object.keys(t).length) o[kk] = t; } Y.kategori_kural = o; }
    if (v.guncelle) Y.guncelle = { mod: MOD.includes(v.guncelle.mod) ? v.guncelle.mod : 'bulten', saat: Math.max(0, Math.min(23, parseInt(v.guncelle.saat, 10) || 0)), gun: Math.max(0, Math.min(6, parseInt(v.guncelle.gun, 10) || 0)) };
    if (v.esik) Y.esik = { min_degisim: Math.max(0, Math.min(50, sayi(v.esik.min_degisim, 0.5))), sicrama: Math.max(0.5, Math.min(100, sayi(v.esik.sicrama, 5))), eskime_saat: Math.max(24, Math.min(720, sayi(v.esik.eskime_saat, 72))) };
    if (v.gorunum) Y.gorunum = { bicim: v.gorunum.bicim === 'sembol' ? 'sembol' : 'kod', konum: v.gorunum.konum === 'yan' ? 'yan' : 'alt', on_ek: temiz(v.gorunum.on_ek, 12) };
    return j({ data: await ayarYaz(env, Y) }); }
  if (p === '/apps/currency/rates' && req.method === 'GET') { const A = await kurAyar(env), son = await env.SIPARIS.get('kur-son', 'json'); return j({ data: { son, eski: eskimi(son, A), etkin: etkinKurlar(A, son), uygulanan: await env.SIPARIS.get('kur-uygulanan', 'json') } }); }
  if (p === '/apps/currency/fetch' && req.method === 'POST') { const r = await kurCek(env); return r.ok ? j({ data: r.son }) : j({ hata: 'Kurlar alınamadı: ' + r.hata + '. Son geçerli kur kullanılmaya devam ediyor.' }, 502); }
  if (p === '/apps/currency/apply' && req.method === 'POST') { const on = await env.SIPARIS.get('kur-onay', 'json');
    if (v.onizle) return j({ data: await kurUygula(env, BASE, { onizle: true, kurlar: v.bekleyen && on ? on.kurlar : undefined }) });
    const r = await kurUygula(env, BASE, { kaynak: 'elle', zorla: true, ...(v.bekleyen && on ? { kurlar: on.kurlar, bulten: on.bulten, tarih: on.tarih } : {}) }); return j({ data: r }); }
  if (p === '/apps/currency/reject' && req.method === 'POST') { const on = await env.SIPARIS.get('kur-onay', 'json'); if (on) { const U = (await env.SIPARIS.get('kur-uygulanan', 'json')) || {}; await env.SIPARIS.put('kur-uygulanan', JSON.stringify({ ...U, tarih: on.tarih, bulten: on.bulten, reddedildi: new Date().toISOString() })); } await env.SIPARIS.delete('kur-onay'); return j({ data: { ok: true } }); }
  if (p === '/apps/currency/undo' && req.method === 'POST') { const r = await kurGeriAl(env); return r.hata ? j({ hata: r.hata }, 422) : j({ data: r }); }
  if (p === '/apps/currency/history' && req.method === 'GET') { const G = (await env.SIPARIS.get('kur-gecmis', 'json')) || []; return j({ data: G }); }
  if (p === '/apps/currency/prices' && req.method === 'GET') { const A = await kurAyar(env), son = await env.SIPARIS.get('kur-son', 'json'), F = (await env.SIPARIS.get('kur-fiyat', 'json')) || {}, T = (await env.SIPARIS.get('kur-tl', 'json')) || {};
    const H = hesapla(A, F, etkinKurlar(A, son), BASE, await katalogOku(env)); return j({ data: { fiyat: F, hesap: H.satir.map((x) => ({ ...x, min10: min10(T, x.anahtar) })), eksik: H.eksik, etkin: etkinKurlar(A, son) } }); }
  if (p === '/apps/currency/prices' && req.method === 'PUT') { // { set:{ anahtar: {para, fiyat, liste, alis, kural} | null } } ya da { toplu:{ kategori?, marka?, slugs?, para, kural? , sil? } }
    const A = await kurAyar(env), F = (await env.SIPARIS.get('kur-fiyat', 'json')) || {}, K = await katalogOku(env), son = await env.SIPARIS.get('kur-son', 'json'), E = etkinKurlar(A, son);
    const giris = (x) => { if (!x) return null; const para = String(x.para || '').toUpperCase(); if (!KODLAR.includes(para)) return { hata: 'Para birimi seçin.' }; const f = sayi(x.fiyat); if (!(f > 0)) return { hata: 'Döviz fiyatı sıfırdan büyük olmalı.' };
      const o = { para, fiyat: Math.round(f * 1e6) / 1e6 }; const l = sayi(x.liste); if (l > f) o.liste = Math.round(l * 1e6) / 1e6; const al = sayi(x.alis); if (al > 0) o.alis = Math.round(al * 1e6) / 1e6; const k = kuralTemiz(x.kural, true); if (Object.keys(k).length) o.kural = k; return o; };
    let n = 0;
    if (v.set && typeof v.set === 'object') for (const [an0, x] of Object.entries(v.set).slice(0, 5000)) { const an = temiz(an0, 200); if (!an) continue; const [sl] = an.split('|'); if (!urunDisa(sl, BASE, K)) continue;
      if (x === null) { if (F[an]) { delete F[an]; n++; } continue; } const o = giris(x); if (o.hata) return j({ hata: an + ': ' + o.hata }, 422); F[an] = { ...(F[an] || {}), ...o, kural: o.kural }; if (!o.kural) delete F[an].kural; n++; }
    if (v.toplu) { const t = v.toplu, para = String(t.para || '').toUpperCase(), kur = E[para]; if (!t.sil && !(kur > 0)) return j({ hata: 'Seçilen para biriminin kuru yok; önce kurları çekin ya da sabit kur girin.' }, 422);
      const kat = t.kategori ? String(t.kategori).toLowerCase() : null, mk = t.marka ? String(t.marka).toLocaleLowerCase('tr') : null, SL = Array.isArray(t.slugs) ? new Set(t.slugs) : null;
      const tum = [...new Set([...Object.keys(BASE.urun || {}), ...Object.keys(K).filter((s) => K[s] && K[s].yeni)])];
      for (const sl of tum) { const u = urunDisa(sl, BASE, K); if (!u) continue; const ks = [u.category, ...(u.subcategories || [])].filter(Boolean).map((x) => String(x).toLowerCase());
        if (SL && !SL.has(sl)) continue; if (kat && !ks.includes(kat)) continue; if (mk && String(u.brand || '').toLocaleLowerCase('tr') !== mk) continue; if (!SL && !kat && !mk) continue;
        const coklu = u.variants.length > 1 || !!u.variant_type;
        for (const vv of u.variants) { const an = coklu ? sl + '|' + vv.variant_name : sl;
          if (t.sil) { if (F[an]) { delete F[an]; n++; } continue; }
          if (F[an] && !t.uzerine) continue; // mevcut döviz fiyatı korunur
          F[an] = { para, fiyat: Math.round(vv.price / kur * 1e6) / 1e6, ...(vv.list_price > vv.price ? { liste: Math.round(vv.list_price / kur * 1e6) / 1e6 } : {}), uygulandi: new Date().toISOString() }; F[an].girdi = girdiIzi(F[an]); n++; } } }
    await env.SIPARIS.put('kur-fiyat', JSON.stringify(F)); return j({ data: { degisen: n, fiyat: F } }); }
  return j({ hata: 'uç nokta bulunamadı' }, 404);
}
export async function kurDurum(env) { return !!(await kurAyar(env)).aktif; }
