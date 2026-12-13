// Fide eşitleme (Perlit Market): perlitmarket.com/fideler ile Tohum Express fidelerini SKU ile (PF-0001 …) karşılaştırır.
// HasTürk Gübre ve Tarım Dünyası için aynı işi .github/workflows/fide-esitle.yml yapar; Tohum Express'te Worker kendisi yapar.
//   - Fiyatı farklı olan fide Perlit Market fiyatına çekilir.
//   - Perlit Market'te tükenen fidenin stoğu 0 yapılır.
//   - Perlit Market'te yeniden stoğa giren fide, bizde 0 ise yeniden açılır (stok ACIK_STOK).
//   - Perlit Market'ten kalkan fide (bir tur boyunca görülmeyen) stok 0 yapılır.
//   - Perlit Market'te olup bizde olmayan fide yalnız raporlanır (içerik gerektirir, elle eklenir).
//   - HG Fide ürünleri (HF-00NN, Perlit Market'teki PF-00NN'nin karşılığı) yalnız takip edilir: tarama onlarda hiçbir şeyi
//     değiştirmez, fark varsa (fiyat, stok, Perlit Market'ten kalkma) e-postada "Elle güncellenecekler" altında bildirir
//     (kullanıcı isteği, Aralık 2026: değişikliği kendisi yapar).
// Bir istekte açılabilecek dış bağlantı sayısı sınırlı olduğu için saatlik zamanlayıcıda her seferinde PARTI ürün sayfası okunur;
// bir tur (~45 fide) birkaç saatte biter, yeni tur günde bir kez başlar. Durum ve son rapor KV'de: DURUM, RAPOR.
// Güvenlik: turda 30'dan az ürün okunursa ya da 10'dan fazla ürün "kalkan" görünürse kalkan ürünlere dokunulmaz.
import { katalogOku, katalogYaz } from './katalog-api.js';
import { epostaOlay } from './eposta.js';

const SITE = 'https://perlitmarket.com', UA = { 'User-Agent': 'Mozilla/5.0 (TohumExpressFideEsitle)' };
export const DURUM = 'fide-esitle:durum', RAPOR = 'fide-esitle:rapor', PARTI = 6, ACIK_STOK = 50, TUR_ARA = 20 * 36e5;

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
// SKU → slug (yalnız Perlit Market fideleri: PF-)
export const skuHaritasi = (BASE) => { const M = {}; for (const [k, v] of Object.entries(BASE.kimlik || {})) if (!k.includes('|') && v && /^PF-\d+$/.test(v.sku || '')) M[v.sku] = k; return M; };

// Yalnız takip edilen HG Fide ürünleri: PF-00NN → slug (katalogdaki HF-00NN). K: KV kataloğu.
export const takipHaritasi = (BASE, K) => {
  const T = {}, ekle = (k, sku) => { const m = /^HF-(\d+)$/.exec(sku || ''); if (m && !k.includes('|')) T['PF-' + m[1]] = k; };
  for (const [k, v] of Object.entries((BASE && BASE.kimlik) || {})) ekle(k, v && v.sku);
  for (const [k, v] of Object.entries(K || {})) ekle(k, v && v.sku);
  return T;
};
// Takip edilen ürünle Perlit Market arasındaki fark (katalog değişmez); yoksa null
export function takipFarki(K, BASE, slug, pm, onceTukendi) {
  const b = (BASE.urun || {})[slug], c = K[slug] || {}; if (!b && !c.yeni) return null;
  const deg = [], fiyat = +(c.fiyat ?? (b ? b[2] : NaN));
  if (Number.isFinite(fiyat) && Math.abs(fiyat - pm.fiyat) >= 0.5) deg.push(`fiyat bizde ${fiyat} TL, Perlit Market'te ${pm.fiyat} TL`);
  const stok = c.stok != null ? +c.stok : (b && !b[4] ? 0 : null);
  if (!pm.stokta && stok !== 0) deg.push('Perlit Market\'te tükendi, bizde satışta');
  if (pm.stokta && stok === 0 && onceTukendi) deg.push('Perlit Market\'te yeniden stokta, bizde stok 0');
  return deg.length ? deg.join('; ') : null;
}

// Tek ürünün kataloğa uygulanması; değişiklik açıklamasını döner (yoksa null). onceTukendi: önceki turda PM'de tükendi miydi.
export function uygula(K, BASE, slug, pm, onceTukendi) {
  const b = BASE.urun[slug]; if (!b) return null; const c = K[slug] || {}, deg = [];
  const fiyat = c.fiyat ?? b[2], eski = c.eski !== undefined ? c.eski : b[3];
  if (Math.abs(+fiyat - pm.fiyat) >= 0.5) { c.fiyat = pm.fiyat; if (eski != null && +eski <= pm.fiyat) c.eski = null; deg.push(`fiyat ${fiyat} → ${pm.fiyat}`); }
  const stok = c.stok != null ? +c.stok : (b[4] ? null : 0);
  if (!pm.stokta && stok !== 0) { c.stok = 0; c.pmKapatti = true; deg.push('Perlit Market\'te tükendi, stok 0'); }
  if (pm.stokta && stok === 0 && (c.pmKapatti || onceTukendi)) { c.stok = ACIK_STOK; delete c.pmKapatti; deg.push(`yeniden stokta, stok ${ACIK_STOK}`); }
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

export async function fideEsitle(env, BASE, opt = {}) {
  if (!env || !env.SIPARIS || !BASE || !BASE.urun) return null;
  if (!Object.keys(skuHaritasi(BASE)).length) return null; // Perlit Market fidesi olmayan sitelerde (pompa, MamaJet) tarama ve e-posta yok
  const al = (y) => (opt.fetch || fetch)(SITE + y, { headers: UA, signal: AbortSignal.timeout(20000) }).then((r) => (r.ok ? r.text() : Promise.reject(new Error(y + ' ' + r.status))));
  const simdi = opt.simdi || Date.now();
  let D = (await env.SIPARIS.get(DURUM, { type: 'json' })) || {};
  if (!D.yollar || D.i >= D.yollar.length) {
    if (D.bitis && simdi - D.bitis < TUR_ARA && !opt.zorla) return null; // bugünün turu bitti
    const y = izgaraYollari(await al('/fideler')); if (!y.length) return null;
    D = { yollar: y, i: 0, gorulen: {}, onceki: D.gorulen || {}, basla: simdi, degisen: [], elle: [] };
  }
  const M = skuHaritasi(BASE), parti = D.yollar.slice(D.i, D.i + (opt.parti || PARTI)), okunan = [];
  for (const y of parti) { D.i++; let pm = null; try { pm = urunLd(await al(y)); } catch (e) {} if (pm) okunan.push(pm); }
  const K = await katalogOku(env); // dış okumalar bittikten sonra: arada panelde yapılan değişiklik ezilmez
  const T = takipHaritasi(BASE, K); if (!D.elle) D.elle = [];
  let yaz = false;
  for (const pm of okunan) {
    D.gorulen[pm.sku] = { fiyat: pm.fiyat, stokta: pm.stokta, ad: pm.ad.slice(0, 120) };
    const once = D.onceki[pm.sku] && D.onceki[pm.sku].stokta === false;
    if (!M[pm.sku] && T[pm.sku]) { const d = takipFarki(K, BASE, T[pm.sku], pm, once); if (d) D.elle.push({ slug: T[pm.sku], sku: (K[T[pm.sku]] || {}).sku || pm.sku, ad: pm.ad.slice(0, 120), d }); continue; }
    const slug = M[pm.sku]; if (!slug) continue;
    const d = uygula(K, BASE, slug, pm, once);
    if (d) { yaz = true; D.degisen.push({ slug, sku: pm.sku, ad: pm.ad.slice(0, 120), d }); }
  }
  if (D.i >= D.yollar.length) { // tur bitti: kalkanlar ve yeniler
    const gor = Object.keys(D.gorulen), kalkan = Object.entries(M).filter(([s]) => !D.gorulen[s]).map(([, slug]) => slug);
    const yeni = gor.filter((s) => !M[s] && !T[s]).map((s) => ({ sku: s, ad: D.gorulen[s].ad, fiyat: D.gorulen[s].fiyat }));
    const kalkanUyg = gor.length >= 30 && kalkan.length <= 10;
    if (kalkanUyg) for (const slug of kalkan) { const c = K[slug] || {}; if (c.stok === 0) continue; c.stok = 0; c.pmKapatti = true; c.guncelleme = new Date().toISOString(); K[slug] = c; yaz = true; D.degisen.push({ slug, sku: Object.keys(M).find((s) => M[s] === slug), ad: (BASE.urun[slug] || [slug])[0], d: 'Perlit Market\'te yok, stok 0' }); }
    if (gor.length >= 30) for (const [s, slug] of Object.entries(T)) if (!M[s] && !D.gorulen[s] && (K[slug] || {}).stok !== 0) D.elle.push({ slug, sku: (K[slug] || {}).sku || s, ad: (K[slug] || {}).ad || ((BASE.urun || {})[slug] || [slug])[0], d: 'Perlit Market\'te görülmedi, bizde satışta' });
    const pmDeg = pmDegisim(D.onceki, D.gorulen, { ...M, ...T });
    const rapor = { tarih: new Date(simdi).toISOString(), okunan: gor.length, degisen: D.degisen, elle: D.elle, yeni, kalkan, kalkanUygulandi: kalkanUyg, pm: pmDeg };
    await env.SIPARIS.put(RAPOR, JSON.stringify(rapor));
    // Size bildirim: Perlit Market'te değişen her fide (diğer satış kanallarında da güncellemek için) ve bizde yapılanlar
    if (pmDeg.length || D.degisen.length || D.elle.length || yeni.length) await (opt.bildir || ((v) => epostaOlay(env, 'fide_degisim', v)))(rapor);
    D = { bitis: simdi, gorulen: D.gorulen };
  }
  if (yaz) await katalogYaz(env, K);
  await env.SIPARIS.put(DURUM, JSON.stringify(D));
  return D;
}
