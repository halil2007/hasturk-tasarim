// KALDIRILDI (kullanıcı isteği, 28 Aralık 2026): bitkim.com ürünleri tüm mağazalardan silindi; takip, fiyat/stok eşitleme ve eşik kapatma
// çalışmaz (worker zamanlayıcısından çağrılmaz, iki işlev de hemen döner). Kod yalnız geçmiş raporların biçimi için duruyor.
// Canlı bitki tedarikçi takibi (kullanıcı isteği, 17 Aralık 2026; otomatik güncelleme aynı gün eklendi):
// Bitkiler kategorisindeki (canlı ve yapay) ürünlerin tedarikçi sayfalarını (bitkim.com, ikas mağazası) günde üç tur (TSİ 06, 12, 21) okur ve
// bir önceki turla karşılaştırır:
//   - Fiyatı değişenler (tedarikçinin müşteriye satış fiyatı; indirimli fiyat ve sepette oran kampanyası dahil) ve bizim fiyatın hedefe (× 1,25) uymadığı seçenekler
//   - Satışa kapananlar (stoğu biten, sayfası ya da seçeneği kalkan) ve yeniden açılanlar
//   - Bizdeki stokla çelişenler (bizde satışta ama tedarikçide tükenmiş; tedarikçide stokta ama bizde 0)
//   - Tedarikçinin ürün site haritasında yeni görünen sayfalar
// Tur bitince (ve okuma güvenliyse) bizdeki fiyat tedarikçi fiyatı × 1,25'e, stok tedarikçinin seçenek stoğuna eşitlenir
// (ayar bitkim_otomatik, varsayılan açık). Stok "bitkim" deposuna sayım olarak yazılır, katalog toplamı depodan eşitlenir.
// Fiyat 3 katından fazla ya da üçte birinden aza değişecekse uygulanmaz, "onay" listesine düşer (okuma hatasına karşı).
// Fark varsa bildirim adresine "bitkim_degisim" e-postası gider (uygulananlar dahil); son rapor KV'de (RAPOR).
// Eşleşme: katalog kaydındaki `kaynak` (sayfa adresi) ve seçenek stok kodu (BK + tedarikçi seçenek kimliğinin ilk 10 hanesi).
// Stok ve fiyat sayfadaki ikas ürün verisinden (pageSpecificData) okunur; sepete dokunulmaz. robots.txt'te yasak yollar okunmaz.
// Tur saatleri (kullanıcı isteği, 22 Aralık 2026): günde üç tur, TSİ 06.00, 12.00 ve 21.00'de başlar (SLOTLAR, UTC saat).
// 5 dakikalık zamanlayıcıda her seferinde en fazla ISTEK sayfa (aralarında ~1,2 sn); ~330 sayfalık tur ~45 dakikada biter.
// Güvenlik: turda önceki turun %80'inden az seçenek okunursa "kalkan" listesi raporlanmaz (site geçici olarak açılmamış olabilir).
import { katalogOku, katalogYaz } from './katalog-api.js';
import { depoSayim, depolarOku } from './depo.js';
import { epostaOlay } from './eposta.js';

const SITE = 'https://bitkim.com';
const UA = { 'User-Agent': 'Mozilla/5.0 (compatible; TohumExpressStokTakip)', 'Accept-Language': 'tr-TR,tr' };
export const DURUM = 'bitkim-takip:durum', RAPOR = 'bitkim-takip:rapor', ISTEK = 40, KAR = 1.25, ESIK = 5;
export const SLOTLAR = [3, 9, 18];
export const KAPALI = true; // bitkim.com ürünleri kaldırıldı (28 Aralık 2026)
// Şu andan önceki son tur başlangıç saati (ms)
export function sonSlot(simdi) {
  const g = new Date(simdi); g.setUTCMinutes(0, 0, 0);
  for (let i = 0; i < 48; i++) { if (SLOTLAR.includes(g.getUTCHours()) && +g <= simdi) return +g; g.setUTCHours(g.getUTCHours() - 1); }
  return 0;
}
// Fiyat (kullanıcı isteği, 17 Aralık 2026): tedarikçinin müşteriye sattığı son fiyat (indirimli fiyat ve sepette uygulanan oran kampanyası dahil) × KAR.
// Stok eşiği (kullanıcı isteği, 17 Aralık 2026; 7 → 5 aynı gün): tedarikçi stoğu ya da bizdeki stok ESIK'in (ayar bitkim_esik) altındaysa seçenek satışa kapatılır (stok 0); tedarikçide eşik ve üzerine çıkınca tur sonunda yeniden açılır.
// Kampanyanın bitişine KAMPANYA_PAY'dan az kaldıysa kampanya düşülmez: tur ~1 saat sürer; kampanya bitince bir an bile tedarikçi fiyatının altında satılmasın.
const KAMPANYA_PAY = 24 * 36e5;
const esikAl = (a) => { const n = parseInt(a && a.bitkim_esik, 10); return Number.isFinite(n) && n >= 0 ? n : ESIK; };

export const skuKod = (vid) => 'BK' + String(vid || '').replace(/-/g, '').slice(0, 10).toUpperCase();
const yuvarla = (x) => Math.round(x * 100) / 100;
export const hedefFiyat = (f) => yuvarla(f * KAR);

export function haritaYollari(x) {
  return [...new Set([...String(x || '').matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => { try { return new URL(m[1].replace(/&amp;/g, '&')).pathname; } catch (e) { return ''; } }).filter((y) => y.length > 1))];
}

// Ürün sayfası → { id, ad, kalem: { sku: {ad, fiyat, stok} } } ya da null (ürün sayfası değil / kaldırılmış)
export function sayfaCoz(h) {
  h = String(h || ''); const i = h.indexOf('{"props":{"pageProps"'); if (i < 0) return null;
  const j = h.indexOf('</script>', i); let d; try { d = JSON.parse(h.slice(i, j < 0 ? undefined : j)); } catch (e) { return null; }
  const u = d && d.props && d.props.pageProps && d.props.pageProps.pageSpecificData; if (!u || !Array.isArray(u.variants)) return null;
  const kalem = {}, an = Date.now();
  // Sepette uygulanan oran kampanyaları (ör. "Tüm ürünlerde sepette %25"): tarihi geçerli, TRY, tüm seçeneklerde ya da bu seçenekte
  const KP = (Array.isArray(u.campaigns) ? u.campaigns : []).map((x) => ({ c: x && x.campaign, v: (x && Array.isArray(x.variantIds)) ? x.variantIds : [] }))
    .filter(({ c }) => c && c.type === 'RATIO' && c.fixedDiscount && +c.fixedDiscount.amount > 0 && +c.fixedDiscount.amount < 90 && !c.tieredDiscount
      && (!c.dateRange || ((!c.dateRange.start || c.dateRange.start <= an) && (!c.dateRange.end || c.dateRange.end > an + KAMPANYA_PAY)))
      && (!Array.isArray(c.currencyCodes) || !c.currencyCodes.length || c.currencyCodes.includes('TRY')));
  for (const v of u.variants) {
    if (!v || v.isActive === false || v.deleted) continue;
    const p = (v.prices || [])[0] || {}, sat = +p.sellPrice || 0, ind = +p.discountPrice || 0, liste = ind > 0 && ind < sat ? ind : sat;
    const oran = KP.filter((k) => !k.v.length || k.v.includes(v.id)).reduce((m, k) => Math.max(m, +k.c.fixedDiscount.amount), 0);
    const fiyat = oran ? yuvarla(liste * (1 - oran / 100)) : liste;
    const stok = (v.stocks || []).reduce((t, s) => t + Math.max(0, +s.stockCount || 0), 0);
    const deger = (v.variantValues || []).map((x) => String((x && x.name) || '').trim()).filter(Boolean).join(' / ');
    kalem[skuKod(v.id)] = { ad: String(u.name || '').trim().slice(0, 140) + (deger ? ' – ' + deger : ''), fiyat, stok, ...(oran ? { liste, oran } : {}) };
  }
  return { id: u.id, ad: String(u.name || '').trim(), kalem };
}

// Bizdeki tedarikçi ürünleri: stok kodu → { slug, ad, fiyat, stok, aktif, u }
export function bizdekiler(K) {
  const M = {};
  for (const [slug, c] of Object.entries(K || {})) {
    if (!c || typeof c !== 'object' || !/^https:\/\/bitkim\.com\//.test(String(c.kaynak || ''))) continue;
    let u; try { u = new URL(c.kaynak).pathname; } catch (e) { continue; }
    const sec = Array.isArray(c.secenekler) && c.secenekler.length ? c.secenekler : null;
    for (const x of sec || [c]) {
      if (!x || !/^BK[0-9A-F]{10}$/.test(String(x.sku || ''))) continue;
      M[x.sku] = { slug, a: sec ? slug + '|' + x.deger : slug, ad: (c.ad || slug) + (sec ? ' – ' + (x.deger || '') : ''), fiyat: +x.fiyat || 0, stok: x.stok != null ? +x.stok : (x.var === false ? 0 : null), aktif: c.aktif !== false, u };
    }
  }
  return M;
}

// İki tur arasındaki farklar ve bizimle çelişkiler (saf işlev)
export function karsilastir(once, simdi, biz, oncekiHarita, harita, guvenli) {
  const ilk = !once || !Object.keys(once).length, ad = (s) => (biz[s] && biz[s].ad) || (simdi[s] || once[s] || {}).ad || s;
  const fiyat = [], kapanan = [], acilan = [], yeni = [], celiski = [], hedef = [];
  if (!ilk) {
    for (const [s, x] of Object.entries(simdi)) { const o = once[s]; if (!o) continue;
      if (o.fiyat !== x.fiyat) fiyat.push({ sku: s, ad: ad(s), d: `Tedarikçi fiyatı ${o.fiyat} → ${x.fiyat} TL (${x.fiyat > o.fiyat ? '+' : ''}${yuvarla(x.fiyat - o.fiyat)}) · hedef satış ${hedefFiyat(x.fiyat)} TL` });
      if (o.stok > 0 && x.stok <= 0) kapanan.push({ sku: s, ad: ad(s), d: `Tükendi (önceki ${o.stok} adet)` });
      else if (o.stok <= 0 && x.stok > 0) acilan.push({ sku: s, ad: ad(s), d: `Yeniden stokta · ${x.stok} adet` });
    }
    if (guvenli) for (const [s, o] of Object.entries(once)) if (!simdi[s]) kapanan.push({ sku: s, ad: ad(s), d: 'Tedarikçi sayfasından kaldırıldı' });
    const oh = new Set(oncekiHarita || []); if (oh.size) for (const y of harita || []) if (!oh.has(y)) yeni.push({ sku: '', ad: decodeURIComponent(y.slice(1)), d: 'Yeni ürün sayfası · ' + SITE + y });
  }
  for (const [s, b] of Object.entries(biz)) { if (!b.aktif) continue; const x = simdi[s];
    if (!x) { if (guvenli) celiski.push({ sku: s, ad: b.ad, d: 'Tedarikçide bulunamadı, bizde satışta' }); continue; }
    if (x.stok <= 0 && b.stok !== 0) celiski.push({ sku: s, ad: b.ad, d: `Tedarikçide tükendi, bizde ${b.stok == null ? 'satışta' : b.stok + ' adet'}` });
    else if (x.stok > 0 && b.stok === 0) celiski.push({ sku: s, ad: b.ad, d: `Tedarikçide ${x.stok} adet, bizde 0` });
    const h = hedefFiyat(x.fiyat); if (x.fiyat > 0 && Math.abs(b.fiyat - h) >= 0.5) hedef.push({ sku: s, ad: b.ad, d: `Bizde ${b.fiyat} TL, hedef ${h} TL (tedarikçi ${x.fiyat} TL × ${String(KAR).replace('.', ',')})` });
  }
  return { ilk, fiyat, kapanan, acilan, yeni, celiski, hedef };
}

// Bizi tedarikçiye eşitle: { fiyat: [...], stok: [...], onay: [...] } (yazılan satırlar)
export async function bitkimUygula(env, BASE, simdi, guvenli, esik = ESIK) {
  const K = await katalogOku(env), biz = bizdekiler(K), F = [], S = [], onay = [], zaman = new Date().toISOString(); let degisti = false;
  for (const [s, b] of Object.entries(biz)) { const x = simdi[s];
    if (x && x.fiyat > 0) { const h = hedefFiyat(x.fiyat);
      if (Math.abs(b.fiyat - h) >= 0.5) {
        if (b.fiyat > 0 && (h > b.fiyat * 3 || h < b.fiyat / 3)) onay.push({ sku: s, ad: b.ad, d: `Bizde ${b.fiyat} TL, hedef ${h} TL: fark çok büyük, uygulanmadı; elle kontrol edin` });
        else { const c = K[b.slug], v = Array.isArray(c.secenekler) && c.secenekler.length ? c.secenekler.find((y) => y.sku === s) : c;
          if (v) { v.fiyat = h; if (v.eski != null && v.eski <= h) v.eski = null; c.guncelleme = zaman; degisti = true; F.push({ sku: s, ad: b.ad, d: `Fiyat ${b.fiyat} → ${h} TL` }); } } } }
    const t = x ? Math.max(0, +x.stok || 0) : null, yeni = t == null ? (guvenli ? 0 : null) : t < esik ? 0 : t;
    if (yeni != null && b.stok !== yeni) S.push([b.a, yeni, { sku: s, ad: b.ad, d: `Stok ${b.stok == null ? '—' : b.stok} → ${yeni}` + (t != null && t > 0 && t < esik ? ` (tedarikçide ${t}; ${esik} altı, satışa kapatıldı)` : '') }]); }
  if (degisti) await katalogYaz(env, K);
  if (S.length) { const L = await depolarOku(env);
    if (L && L.some((d) => d.id === 'bitkim')) await depoSayim(env, BASE, S.map(([a, n]) => [a, n]), 'bitkim', { ref: 'bitkim.com takibi', kim: 'Sistem (bitkim.com)' });
    else { const { stokAyarla } = await import('./katalog-api.js'); await stokAyarla(env, BASE, S.map(([a, n]) => [a, n]), 'esitle'); } }
  return { fiyat: F, stok: S.map((x) => x[2]), onay };
}

// Saatlik: bizde (sipariş sonrası) eşiğin altına düşen bitkim seçeneklerini hemen kapat
export async function bitkimEsikKapat(env, BASE, a = {}) {
  if (KAPALI) return 0;
  if (!env || !env.SIPARIS || a.bitkim_otomatik === false) return 0; const esik = esikAl(a);
  const S = Object.values(bizdekiler(await katalogOku(env))).filter((b) => b.stok != null && b.stok > 0 && b.stok < esik).map((b) => [b.a, 0]);
  if (!S.length) return 0; const L = await depolarOku(env);
  if (L && L.some((d) => d.id === 'bitkim')) await depoSayim(env, BASE, S, 'bitkim', { ref: 'stok eşiği ' + esik, kim: 'Sistem (bitkim.com)' });
  else { const { stokAyarla } = await import('./katalog-api.js'); await stokAyarla(env, BASE, S, 'esitle'); }
  return S.length;
}

export async function bitkimTakip(env, opt = {}) {
  if (KAPALI) return null;
  if (!env || !env.SIPARIS) return null;
  const f = opt.fetch || fetch, simdi = opt.simdi || Date.now();
  const ara = opt.bekle ?? 1200, uyu = (ms) => (ms > 0 ? new Promise((r) => setTimeout(r, ms)) : null);
  const al = async (y) => { for (let d = 0; ; d++) { await uyu(ara); const r = await f(SITE + y, { headers: UA, signal: AbortSignal.timeout(20000) });
    if (r.ok) return r.text(); if (r.status === 404 || r.status === 410) return ''; if (r.status === 429 && d < 2) { await uyu((ara || 1) * 6 * (d + 1)); continue; } throw new Error(y + ' ' + r.status); } };
  let D = (await env.SIPARIS.get(DURUM, { type: 'json' })) || {};
  if (!D.yollar || D.i >= D.yollar.length) {
    if (D.bitis && (D.basla || D.bitis) >= sonSlot(simdi) && !opt.zorla) return null; // bu saatin turu yapıldı; sıradaki tur saatini bekle
    const biz = bizdekiler(await katalogOku(env)), y = [...new Set(Object.values(biz).map((b) => b.u))];
    if (!y.length) { await env.SIPARIS.put(DURUM, JSON.stringify({ ...D, bitis: simdi, yok: true })); return null; } // tedarikçi ürünü olmayan site
    let harita = []; try { harita = haritaYollari(await al('/products.xml')); } catch (e) { harita = D.sonHarita || []; }
    D = { yollar: y, i: 0, gorulen: {}, hata: [], onceki: D.gorulen || {}, oncekiHarita: D.sonHarita || [], harita, basla: simdi };
  }
  let istek = 0;
  while (D.i < D.yollar.length && istek < (opt.istek || ISTEK)) {
    const y = D.yollar[D.i++]; istek++;
    try { const h = await al(y), s = h ? sayfaCoz(h) : null;
      if (s) for (const [k, v] of Object.entries(s.kalem)) D.gorulen[k] = { ...v, u: y };
      else if (h) throw new Error('çözülemedi'); // 404: sayfa kalkmış, seçenekleri görülmez (kalkan sayılır)
    } catch (e) { D.hata.push(y); for (const [s, o] of Object.entries(D.onceki)) if (o.u === y) D.gorulen[s] = o; } // okunamayan sayfa: önceki bilgi korunur
  }
  if (D.i >= D.yollar.length) { // tur bitti
    const a = { ...(opt.ayar || {}) }, biz = bizdekiler(await katalogOku(env)), n = Object.keys(D.gorulen).length, no = Object.keys(D.onceki).length;
    const guvenli = n > 0 && (!no || n >= no * 0.8) && D.hata.length <= Math.max(3, D.yollar.length * 0.1);
    const k = karsilastir(D.onceki, D.gorulen, biz, D.oncekiHarita, D.harita, guvenli);
    let u = { fiyat: [], stok: [], onay: [] };
    if (guvenli && a.bitkim_otomatik !== false && opt.BASE) { try { u = await bitkimUygula(env, opt.BASE, D.gorulen, guvenli, esikAl(a)); u.otomatik = true; k.celiski = []; k.hedef = []; } catch (e) { u.hata = String(e && e.message || e).slice(0, 200); } }
    const rapor = { tarih: new Date(simdi).toISOString(), urun: D.yollar.length, okunan: n, hata: D.hata.slice(0, 50), guvenli, ...k, uygulanan: u };
    await env.SIPARIS.put(RAPOR, JSON.stringify(rapor));
    const var_ = k.fiyat.length || k.kapanan.length || k.acilan.length || k.yeni.length || k.celiski.length || k.hedef.length || u.fiyat.length || u.stok.length || u.onay.length;
    if (var_ && a.bitkim_takip !== false) await (opt.bildir || ((v) => epostaOlay(env, 'bitkim_degisim', v)))(rapor);
    D = { bitis: simdi, basla: D.basla, gorulen: D.gorulen, sonHarita: D.harita && D.harita.length ? D.harita : D.oncekiHarita };
  }
  await env.SIPARIS.put(DURUM, JSON.stringify(D));
  return D;
}
