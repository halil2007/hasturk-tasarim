// Fide eşitleme (Perlit Market): perlitmarket.com/fideler ile Tohum Express fidelerini SKU ile karşılaştırır ve birebir aynı yapar.
// Kullanıcı isteği (27 Aralık 2026): fidelerde stok açma/kapama ve fiyat elle yapılmaz; üç sitede de (Tohum Express, HasTürk,
// Tarım Dünyası) her şey Perlit Market ile aynı olur. HasTürk ve Tarım Dünyası'na aynı turun sonucu fide-ikas.js ile yazılır.
//   - Eşleşme: önce SKU (PF-0001 …); HG Fide ürünleri (HF-00NN) Perlit Market'teki PF-00NN'nin karşılığıdır ve aynı kurala uyar
//     (eski "HF yalnız takip edilir" kuralı kaldırıldı).
//   - Fiyatı farklı olan fide Perlit Market fiyatına çekilir; üstü çizili fiyat kaldırılır (Perlit Market tek fiyat gösterir).
//   - Perlit Market'te tükenen fidenin stoğu 0 yapılır; stokta olan fidenin stoğu her zaman ACIK_STOK (50) yapılır (sahibinin kuralı, 30 Aralık 2026).
//   - Perlit Market'ten kalkan fide (bir tur boyunca görülmeyen) stok 0 yapılır.
//   - Perlit Market'te olup bizde olmayan fide yalnız raporlanır (özgün içerik gerektirir, elle eklenir).
// Bir istekte açılabilecek dış bağlantı sayısı sınırlı olduğu için saatlik zamanlayıcıda her seferinde PARTI ürün sayfası okunur;
// bir tur (~70 sayfa) ~6 saatte biter, yeni tur bir önceki bittikten TUR_ARA sonra başlar (tam tur ~22 saatte bir).
// Durum ve son rapor KV'de: DURUM, RAPOR. Sorunlar (site okunamadı, az ürün, güvenlik durdurması) fide-uyari.js ile e-postalanır.
// Güvenlik: turda MIN_URUN'dan az ürün okunursa ya da MAX_KALKAN'dan fazla ürün "kalkan" görünürse kalkan ürünlere dokunulmaz.
import { katalogOku, katalogYaz } from './katalog-api.js';
import { epostaOlay } from './eposta.js';
import { fideUyar, fideUyariKapat } from './fide-uyari.js';

const SITE = 'https://perlitmarket.com', UA = { 'User-Agent': 'Mozilla/5.0 (TohumExpressFideEsitle)' };
export const DURUM = 'fide-esitle:durum', RAPOR = 'fide-esitle:rapor', PARTI = 12, ACIK_STOK = 50, TUR_ARA = 16 * 36e5, MIN_URUN = 30, MAX_KALKAN = 10;

// Kategori ızgarasından ürün yolları
export function izgaraYollari(h) {
  const i = h.indexOf('pmv-izgara'); if (i < 0) return [];
  return [...new Set(h.slice(i).split('<li>').slice(1).map((l) => (/href="(\/[^"]+)"/.exec(l.split('</li>')[0]) || [])[1]).filter((y) => y && !/^\/(pages|blog)/.test(y)))];
}
// Ürün sayfasındaki Product LD'den SKU, ad, fiyat, stok
export function urunLd(h) {
  for (const m of h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    let x; try { x = JSON.parse(m[1]); } catch (e) { continue; }
    if (!x || x['@type'] !== 'Product' || !x.sku) continue;
    const o = Array.isArray(x.offers) ? x.offers[0] || {} : x.offers || {};
    const fiyat = Number(o.price); if (!(fiyat > 0)) return null;
    return { sku: String(x.sku), ad: String(x.name || ''), fiyat, stokta: /InStock/.test(o.availability || '') };
  }
  return null;
}
// Bizdeki SKU'nun Perlit Market karşılığı: PF-00NN → PF-00NN, HF-00NN (HG Fide) → PF-00NN; fide değilse null
export const pmKarsiligi = (sku) => { const m = /^(PF|HF)-(\d+)$/.exec(String(sku || '').trim().toUpperCase()); return m ? 'PF-' + m[2] : null; };
// Perlit Market SKU → bizdeki adresler (slug listesi). Temel katalog (BASE.kimlik) ve panelden eklenen ürünler (K, KV kataloğu).
export const skuHaritasi = (BASE, K) => {
  const M = {}, ekle = (k, sku) => { const p = pmKarsiligi(sku); if (!p || k.includes('|')) return; (M[p] = M[p] || []); if (!M[p].includes(k)) M[p].push(k); };
  for (const [k, v] of Object.entries((BASE && BASE.kimlik) || {})) ekle(k, v && v.sku);
  for (const [k, v] of Object.entries(K || {})) if (v && (v.yeni || ((BASE && BASE.urun) || {})[k])) ekle(k, v.sku);
  return M;
};

// Tek ürünün kataloğa uygulanması; değişiklik açıklamasını döner (yoksa null). Temel katalogda olmayan (panelden eklenen) ürünler de olur.
export function uygula(K, BASE, slug, pm) {
  const b = ((BASE && BASE.urun) || {})[slug], c = K[slug] || {}; if (!b && !c.yeni) return null; const deg = [];
  const fiyat = c.fiyat ?? (b ? b[2] : NaN), eski = c.eski !== undefined ? c.eski : b ? b[3] : null;
  if (!(Math.abs(+fiyat - pm.fiyat) < 0.5)) { c.fiyat = pm.fiyat; deg.push(`fiyat ${fiyat} → ${pm.fiyat}`); }
  if (eski != null) { c.eski = null; deg.push(`üstü çizili ${eski} TL kaldırıldı (Perlit Market'te tek fiyat)`); }
  const stok = c.stok != null ? +c.stok : (b && !b[4] ? 0 : null);
  if (!pm.stokta && stok !== 0) { c.stok = 0; c.pmKapatti = true; deg.push('Perlit Market\'te tükendi, stok 0'); }
  if (pm.stokta && stok !== ACIK_STOK) { c.stok = ACIK_STOK; delete c.pmKapatti; deg.push(stok === 0 ? `yeniden stokta, stok ${ACIK_STOK}` : `stok ${stok ?? '–'} → ${ACIK_STOK} (açık fide her zaman ${ACIK_STOK})`); }
  if (!deg.length) return null;
  c.guncelleme = new Date().toISOString(); K[slug] = c; return deg.join('; ');
}

// Perlit Market'in iki tur arasındaki değişiklikleri (bizim sitemizden bağımsız): fiyat, stok, yeni, kaldırılan
// bilinen: bizde karşılığı olan SKU'lar; önceki turda görülmeyip yeniden listelenen bilinen fide "yeni" sayılmaz.
export function pmDegisim(once, simdi, bilinen = {}) {
  const L = []; if (!once || !Object.keys(once).length) return L;
  for (const [s, x] of Object.entries(simdi)) {
    const o = once[s];
    if (!o) { L.push(bilinen[s] ? { sku: s, ad: x.ad, tur: 'stok', d: `Yeniden listelendi · ${x.fiyat} TL${x.stokta ? '' : ' · tükendi'}` } : { sku: s, ad: x.ad, tur: 'yeni', d: `Yeni fide · ${x.fiyat} TL${x.stokta ? '' : ' · tükendi'}` }); continue; }
    if (Math.abs(+o.fiyat - x.fiyat) >= 0.5) L.push({ sku: s, ad: x.ad, tur: 'fiyat', d: `Fiyat ${o.fiyat} TL → ${x.fiyat} TL` });
    if (o.stokta !== x.stokta) L.push({ sku: s, ad: x.ad, tur: 'stok', d: x.stokta ? 'Yeniden stokta' : 'Tükendi' });
  }
  for (const [s, o] of Object.entries(once)) if (!simdi[s]) L.push({ sku: s, ad: o.ad, tur: 'kalkan', d: 'Perlit Market\'ten kaldırıldı' });
  return L;
}

// Diğer mağazalar (fide-ikas.js) için Perlit Market hedefi: son tamamlanan tur + sürmekte olan turda okunanlar.
// { surum, tam: { t, okunan, guvenli }, P: { sku: { fiyat, stokta, ad } }, kalkanMi(sku): son tam turda ve sürmekte olan turda görülmedi (tur güvenliyse) }
export function pmHedef(D) {
  if (!D) return null;
  const surer = Array.isArray(D.yollar);
  const tam = surer ? { t: D.oncekiBitis || 0, gorulen: D.onceki || {}, guvenli: D.oncekiGuvenli !== false } : { t: D.bitis || 0, gorulen: D.gorulen || {}, guvenli: D.guvenli !== false };
  const P = { ...tam.gorulen, ...(surer ? D.gorulen || {} : {}) };
  if (!Object.keys(P).length) return null;
  const okunan = Object.keys(tam.gorulen).length, guvenli = tam.guvenli && okunan >= MIN_URUN;
  return { surum: D.t || D.bitis || 0, tam: { t: tam.t, okunan, guvenli }, P, kalkanMi: (s) => guvenli && !P[s] };
}

export async function fideEsitle(env, BASE, opt = {}) {
  if (!env || !env.SIPARIS || !BASE || !BASE.urun) return null;
  const simdi = opt.simdi || Date.now(), uyar = opt.uyar || ((kod, baslik, ayrinti) => fideUyar(env, kod, baslik, ayrinti, { simdi }));
  let K0 = null;
  if (!Object.keys(skuHaritasi(BASE)).length && !Object.keys(skuHaritasi(BASE, (K0 = await katalogOku(env)))).length) return null; // Perlit Market fidesi olmayan sitelerde (pompa, MamaJet) tarama ve e-posta yok
  const al = (y) => (opt.fetch || fetch)(SITE + y, { headers: UA, signal: AbortSignal.timeout(20000) }).then((r) => (r.ok ? r.text() : Promise.reject(new Error(y + ' ' + r.status))));
  let D = (await env.SIPARIS.get(DURUM, { type: 'json' })) || {};
  if (!D.yollar || D.i >= D.yollar.length) {
    if (D.bitis && simdi - D.bitis < TUR_ARA && !opt.zorla) return null; // bu turun arası dolmadı
    let y = [];
    try { y = izgaraYollari(await al('/fideler')); } catch (e) { await uyar('pm-okuma', 'Perlit Market fide sayfası açılamadı', String(e.message || e).slice(0, 200)); return null; }
    if (!y.length) { await uyar('pm-okuma', 'Perlit Market fide sayfasında ürün bulunamadı', 'Sayfa açıldı ama ürün listesi okunamadı (site yapısı değişmiş olabilir). Hiçbir fideye dokunulmadı.'); return null; }
    await (opt.kapat || ((k) => fideUyariKapat(env, k, { simdi })))('pm-okuma');
    D = { yollar: y, i: 0, gorulen: {}, onceki: D.gorulen || {}, oncekiBitis: D.bitis || 0, oncekiGuvenli: D.guvenli !== false, sonBasarili: D.sonBasarili || (D.guvenli !== false && D.bitis) || 0, basla: simdi, degisen: [], hata: 0 };
  }
  const parti = D.yollar.slice(D.i, D.i + (opt.parti || PARTI)), okunan = [];
  for (const y of parti) { D.i++; let pm = null; try { pm = urunLd(await al(y)); } catch (e) { D.hata = (D.hata || 0) + 1; } if (pm) okunan.push(pm); }
  const K = await katalogOku(env); // dış okumalar bittikten sonra: arada panelde yapılan değişiklik ezilmez
  const M = skuHaritasi(BASE, K);
  let yaz = false;
  for (const pm of okunan) {
    D.gorulen[pm.sku] = { fiyat: pm.fiyat, stokta: pm.stokta, ad: pm.ad.slice(0, 120) };
    for (const slug of M[pm.sku] || []) {
      const d = uygula(K, BASE, slug, pm);
      if (d) { yaz = true; D.degisen.push({ slug, sku: (K[slug] || {}).sku || ((BASE.kimlik || {})[slug] || {}).sku || pm.sku, ad: pm.ad.slice(0, 120), d }); }
    }
  }
  D.t = simdi;
  if (D.i >= D.yollar.length) { // tur bitti: kalkanlar ve yeniler
    const gor = Object.keys(D.gorulen), kalkanSku = Object.keys(M).filter((s) => !D.gorulen[s]);
    const kalkan = kalkanSku.flatMap((s) => M[s]);
    const yeni = gor.filter((s) => !M[s]).map((s) => ({ sku: s, ad: D.gorulen[s].ad, fiyat: D.gorulen[s].fiyat }));
    const guvenli = gor.length >= MIN_URUN, kalkanUyg = guvenli && kalkanSku.length <= MAX_KALKAN;
    const kapat = opt.kapat || ((k) => fideUyariKapat(env, k, { simdi }));
    if (guvenli) await kapat('pm-az'); if (kalkanUyg) await kapat('kalkan-te');
    if (!guvenli) await uyar('pm-az', 'Perlit Market turunda çok az fide okundu', `${D.yollar.length} sayfadan ${gor.length} fide okunabildi (${D.hata || 0} sayfa açılamadı; en az ${MIN_URUN} gerekir). Kalkan fidelere dokunulmadı.`);
    else if (!kalkanUyg) await uyar('kalkan-te', 'Fide güvenlik durdurması (Tohum Express)', `${kalkanSku.length} fide Perlit Market'te görülmedi (en fazla ${MAX_KALKAN}); bunlar kapatılmadı: ${kalkanSku.slice(0, 30).join(', ')}`);
    if (kalkanUyg) for (const s of kalkanSku) for (const slug of M[s]) { const c = K[slug] || {}; if (c.stok === 0 || (!c.yeni && !(BASE.urun || {})[slug])) continue; c.stok = 0; c.pmKapatti = true; c.guncelleme = new Date().toISOString(); K[slug] = c; yaz = true; D.degisen.push({ slug, sku: c.sku || ((BASE.kimlik || {})[slug] || {}).sku || s, ad: c.ad || ((BASE.urun || {})[slug] || [slug])[0], d: 'Perlit Market\'te yok, stok 0' }); }
    const pmDeg = pmDegisim(D.onceki, D.gorulen, M);
    const rapor = { tarih: new Date(simdi).toISOString(), okunan: gor.length, sayfa: D.yollar.length, hata: D.hata || 0, degisen: D.degisen, elle: [], yeni, kalkan: kalkanUyg ? kalkan : [], kalkanSku, kalkanUygulandi: kalkanUyg, guvenli, pm: pmDeg };
    await env.SIPARIS.put(RAPOR, JSON.stringify(rapor));
    // Bildirim: Perlit Market'te değişen her fide ve bizde yapılanlar (günlük tedarikçi özeti açıkken bu e-posta yerine özet gider)
    if (pmDeg.length || D.degisen.length || yeni.length) await (opt.bildir || ((v) => epostaOlay(env, 'fide_degisim', v)))(rapor);
    D = { bitis: simdi, t: simdi, gorulen: D.gorulen, guvenli, okunan: gor.length, sonBasarili: guvenli ? simdi : D.sonBasarili || 0 };
  }
  if (yaz) await katalogYaz(env, K);
  await env.SIPARIS.put(DURUM, JSON.stringify(D));
  return D;
}
