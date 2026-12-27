// HasTürk Gübre ve Tarım Dünyası (ikas) fidelerini Perlit Market ile birebir aynı yapar (kullanıcı isteği, 27 Aralık 2026:
// "Perlitçi'yle her şeyi birebir aynı yap, 3 sitede de"). Eski GitHub iş akışının (fide-karsilastir.mjs + urun-guncelle.mjs)
// yerini alır; ikas anahtarları paneldeki "HasTürk ve Tarım Dünyası stok eşitleme" ayarından (KV ikas-esitle:ayar) okunur.
// Kaynak: Tohum Express'in Perlit Market turu (fide-esitle.js > pmHedef): son tam tur + sürmekte olan turda okunanlar.
//   - Eşleşme: ikas'taki "Fideler" kategorisinde (ve alt kategorilerinde) SKU; PF-00NN ↔ PF-00NN, HF-00NN (HG Fide) ↔ PF-00NN.
//   - Fiyat: ürünün kendi satış fiyatı (fiyat listesi olmayan, sellPrice) Perlit Market fiyatı olur, üstü çizili fiyat kaldırılır.
//     Yalnız saveVariantPrices ile yazılır (ürünün diğer alanları yeniden kaydedilmez). Kampanya, kupon, bayi (B2B) ve
//     Hepsiburada fiyat listeleri ikas'ta ayrıdır; onlara dokunulmaz.
//   - Perlit Market'te tükendi ya da kalktı: stok 0 ve stoksuz satış kapalı (sellIfOutOfStock=false).
//   - Perlit Market'te stokta, bizde 0 (ya da depo kaydı yok): stok ACIK_STOK (50) yazılır. Stokta olan ürünün adedine dokunulmaz.
//   - Perlit Market'te olup mağazada karşılığı olmayan fide raporlanır (eklenmez: özgün içerik gerekir).
//   - Yazımdan sonra ürünler yeniden okunur; fiyat/stok beklenenden farklıysa ya da başka bir alan değiştiyse durur ve uyarır.
// Güvenlik: son tam turda MIN_URUN'dan az ürün okunduysa kalkan fidelere dokunulmaz; MAX_KALKAN'dan fazla fide "kalkan"
// görünürse kalkanlara dokunulmaz; eşleşen fidelerin yarısından fazlası birden kapanacaksa hiçbir şey yazılmaz. Her durdurma e-postalanır.
// Zamanlama: 5 dakikalık zamanlayıcı; Perlit Market turunda yeni okuma oldukça (saatlik parti) ve en geç 6 saatte bir, her çağrıda bir mağaza.
// Yalnız Tohum Express'te çalışır: Toprak Karışımları aynı kodu kullanır ama ikas'a yazmaz (TE_MI).
import { ikasIstemci, AYAR, TE_MI } from './ikas-esitle.js';
export { TE_MI };
import { DURUM as FIDE_DURUM, pmHedef, pmKarsiligi, MAX_KALKAN, ACIK_STOK } from './fide-esitle.js';
import { fideUyar, fideUyariKapat, UYARI } from './fide-uyari.js';

export const DURUM = 'fide-ikas:durum';
const ARA = 6 * 3600e3, HATA_ARA = 30 * 60e3, TUR_GECIKME = 26 * 3600e3, KAYIT_MAX = 400;
// Mağazanın tek deposu (yeni depo kaydı açmak gerekirse; ürünlerden okunamazsa)
export const DEPO = { hasturkgubre: '1c85d4b4-f4d3-48b1-9c86-318a2e18a4d2', hasturktarimdunyasi: 'b5686f45-ee9c-437d-bd37-95f03244fe42' };

const TAM = `id name type categoryIds description shortDescription weight brandId tagIds salesChannelIds vendorId
  salesChannels { id status minQuantityPerCart maxQuantityPerCart productVolumeDiscountId }
  metaData { id slug pageTitle description }
  productVariantTypes { variantTypeId variantValueIds order }
  variants { id sku isActive barcodeList sellIfOutOfStock weight variantValueIds { variantTypeId variantValueId }
    prices { sellPrice discountPrice buyPrice currency priceListId } images { imageId isMain order isVideo } stocks { stockCount stockLocationId } }`;

// "Fideler" kategorisi ve alt kategorilerindeki ürünler (tam kayıt)
export async function ikasFideler(c) {
  const cats = (await c.gql('{ listCategory { id name parentId } }')).listCategory || [];
  const fk = cats.find((x) => String(x.name).trim() === 'Fideler');
  if (!fk) throw new Error('ikas\'ta "Fideler" kategorisi bulunamadı');
  const ids = new Set([fk.id]); for (let n = 0; n < 3; n++) for (const x of cats) if (ids.has(x.parentId)) ids.add(x.id);
  const L = [];
  for (let page = 1; page < 20; page++) {
    const d = (await c.gql(`query($c: CategoryFilterInput, $p: PaginationInput) { listProduct(categoryIds: $c, pagination: $p) { hasNext data { ${TAM} } } }`, { c: { in: [...ids] }, p: { page, limit: 50 } })).listProduct;
    L.push(...d.data); if (!d.hasNext || !d.data.length) break;
  }
  return L;
}

const anaFiyat = (v) => (v.prices || []).find((x) => !x.priceListId) || null;
const stokTop = (v) => (v.stocks || []).reduce((t, s) => t + (+s.stockCount || 0), 0);
const kurus = (n) => Math.round(+n * 100);

// Yapılacaklar. H: pmHedef sonucu. → { is: [...], eksik, atla, eslesen, kapanacak, kalkanSay, durdur }
export function fidePlan(urunler, H, { store } = {}) {
  const is = [], atla = [], gorulen = new Set(); let eslesen = 0, kapanacak = 0;
  const yerler = new Map(); for (const p of urunler) for (const v of p.variants || []) for (const s of v.stocks || []) yerler.set(s.stockLocationId, (yerler.get(s.stockLocationId) || 0) + 1);
  const depo = [...yerler.entries()].sort((a, b) => b[1] - a[1]).map((x) => x[0])[0] || DEPO[store] || null;
  const kalkanlar = [];
  for (const p of urunler) {
    if (p.type === 'BUNDLE') continue;
    for (const v of p.variants || []) {
      const ps = pmKarsiligi(v.sku); if (!ps) continue;
      const x = H.P[ps], kalkan = !x && H.kalkanMi(ps);
      gorulen.add(ps);
      if (!x && !kalkan) continue; // bu turda henüz okunmadı
      eslesen++;
      const ad = p.name + (p.variants.length > 1 ? ' / ' + v.sku : ''), r = { productId: p.id, variantId: v.id, sku: v.sku, pm: ps, ad, d: [] };
      if (x) {
        const f = anaFiyat(v);
        if (!f || kurus(f.sellPrice) !== kurus(x.fiyat) || f.discountPrice != null) { r.fiyat = { once: f ? (f.discountPrice ?? f.sellPrice) : null, yeni: x.fiyat, buyPrice: f ? f.buyPrice : null, currency: (f && f.currency) || null }; r.d.push(`fiyat ${r.fiyat.once ?? '–'} → ${x.fiyat} TL`); }
      } else kalkanlar.push(ps);
      const acik = !!(x && x.stokta);
      if ((v.stocks || []).length > 1) { if (!acik) atla.push({ ad, neden: 'birden çok depo' }); }
      else {
        const once = stokTop(v), yeni = acik ? (once > 0 ? once : ACIK_STOK) : 0, yer = (v.stocks[0] || {}).stockLocationId || depo;
        if (yeni !== once && !(yeni === 0 && !(v.stocks || []).length)) {
          if (!yer) atla.push({ ad, neden: 'depo bulunamadı' });
          else { r.stok = { once, yeni, yer }; r.d.push(yeni ? `stok ${once} → ${yeni} (Perlit Market'te stokta)` : `stok ${once} → 0 (${x ? 'Perlit Market\'te tükendi' : 'Perlit Market\'te yok'})`); if (!yeni) kapanacak++; }
        }
      }
      if (!acik && v.sellIfOutOfStock !== false) { r.sio = true; r.d.push('stoksuz satış kapatıldı'); }
      if (r.d.length) is.push({ ...r, kalkan, urun: p });
    }
  }
  const eksik = Object.entries(H.P).filter(([s]) => !gorulen.has(s)).map(([s, x]) => ({ sku: s, ad: x.ad, fiyat: x.fiyat, stokta: x.stokta }));
  let durdur = null, L = is;
  if (kalkanlar.length > MAX_KALKAN) { durdur = `${kalkanlar.length} fide Perlit Market'te görülmedi (en fazla ${MAX_KALKAN}); bunlara dokunulmadı: ${kalkanlar.slice(0, 30).join(', ')}`; L = is.filter((x) => !x.kalkan); kapanacak = L.filter((x) => x.stok && !x.stok.yeni).length; }
  if (eslesen >= 10 && kapanacak > eslesen / 2) return { is: [], eksik, atla, eslesen, kapanacak, kalkanSay: kalkanlar.length, durdur: `${kapanacak} fide birden kapanacaktı (eşleşen ${eslesen}); güvenlik için hiçbir şey yazılmadı`, tam: true };
  return { is: L, eksik, atla, eslesen, kapanacak, kalkanSay: kalkanlar.length, durdur };
}

// saveProduct için girdi (urun-guncelle.mjs ile aynı yöntem: girdi tipinde olmayan ve boş alanlar atılır)
export async function urunKaydet(c, p, degis, onb) {
  const T = 'fragment T on __Type { kind name ofType { kind name ofType { kind name ofType { kind name } } } }';
  const tname = (t) => (t ? t.name || tname(t.ofType) : '');
  if (!onb.tip) { const m = (await c.gql(`${T} { __schema { mutationType { fields { name args { name type { ...T } } } } } }`)).__schema.mutationType.fields; onb.tip = tname(m.find((f) => f.name === 'saveProduct').args.find((a) => a.name === 'input').type); onb.alan = new Map(); }
  const uyarla = async (v, tn) => {
    if (Array.isArray(v)) return Promise.all(v.map((x) => uyarla(x, tn)));
    if (v === null || typeof v !== 'object') return v;
    if (!onb.alan.has(tn)) onb.alan.set(tn, ((await c.gql(`${T} query($n: String!) { __type(name: $n) { inputFields { name type { ...T } } } }`, { n: tn })).__type || {}).inputFields || []);
    const o = {}; for (const f of onb.alan.get(tn)) if (v[f.name] != null) o[f.name] = await uyarla(v[f.name], tname(f.type));
    return o;
  };
  const girdi = { ...p, variants: p.variants.map((v) => ({ ...v, ...(degis[v.id] || {}), stocks: undefined })) };
  await c.gql(`mutation($input: ${onb.tip}!) { saveProduct(input: $input) { id } }`, { input: await uyarla(girdi, onb.tip) });
}

// Ürünün yazılan alanlar (fiyat, stok, stoksuz satış) dışındaki hali: yazımdan sonra aynı kalmalı
const disi = (p) => JSON.stringify({ ...p, updatedAt: undefined, variants: (p.variants || []).map((v) => ({ ...v, prices: (v.prices || []).filter((x) => x.priceListId), stocks: undefined, sellIfOutOfStock: undefined })) });

// Bir mağaza: oku → planla → yaz → yeniden oku → doğrula. uygula=false: yalnız plan.
export async function magazaFide(m, H, { uygula = true, f = fetch, sinir = 25 } = {}) {
  const c = ikasIstemci(m, f), once = await ikasFideler(c), P = fidePlan(once, H, { store: m.store });
  const r = { t: Date.now(), ad: m.ad, store: m.store, urun: once.length, eslesen: P.eslesen, eksik: P.eksik, atlanan: P.atla, degisen: [], yazilan: 0, surum: H.surum, tamTur: H.tam.t };
  if (P.durdur) r.durduruldu = P.durdur;
  if (!uygula) { r.degisen = P.is.map((x) => ({ ad: x.ad, sku: x.sku, d: x.d.join('; ') })); return r; }
  const is = P.is.slice(0, sinir); if (P.is.length > is.length) r.devam = true;
  if (!is.length) return r;
  const fy = is.filter((x) => x.fiyat), st = is.filter((x) => x.stok), so = is.filter((x) => x.sio);
  for (let i = 0; i < fy.length; i += 50) await c.gql('mutation($input: SaveVariantPricesInput!) { saveVariantPrices(input: $input) }', { input: { variantPriceInputs: fy.slice(i, i + 50).map((x) => ({ productId: x.productId, variantId: x.variantId, price: { sellPrice: x.fiyat.yeni, discountPrice: null, ...(x.fiyat.currency ? { currency: x.fiyat.currency } : {}), ...(x.fiyat.buyPrice != null ? { buyPrice: x.fiyat.buyPrice } : {}) } })) } });
  const onb = {}, urunler = new Map(); for (const x of so) { const u = urunler.get(x.productId) || { p: x.urun, d: {} }; u.d[x.variantId] = { sellIfOutOfStock: false }; urunler.set(x.productId, u); }
  for (const { p, d } of urunler.values()) { // saveProduct ürünün tamamını yazar: önce son hali okunur, yalnız stoksuz satış değişir
    const son = (await c.gql(`query($id: StringFilterInput) { listProduct(id: $id) { data { ${TAM} } } }`, { id: { eq: p.id } })).listProduct.data[0] || p;
    await urunKaydet(c, son, d, onb);
  }
  for (let i = 0; i < st.length; i += 50) await c.gql('mutation($input: SaveStockLocationsInput!) { saveProductStockLocations(input: $input) }', { input: { productStockLocationInputs: st.slice(i, i + 50).map((x) => ({ productId: x.productId, variantId: x.variantId, stockLocationId: x.stok.yer, stockCount: x.stok.yeni })) } });
  // Doğrulama
  const sonra = new Map((await ikasFideler(c)).map((p) => [p.id, p])), hata = [];
  for (const x of is) {
    const p = sonra.get(x.productId), v = p && p.variants.find((y) => y.id === x.variantId);
    if (!v) { hata.push(`${x.ad}: yazımdan sonra okunamadı`); continue; }
    const fv = anaFiyat(v);
    if (x.fiyat && (!fv || kurus(fv.sellPrice) !== kurus(x.fiyat.yeni) || fv.discountPrice != null)) hata.push(`${x.ad}: fiyat ${fv ? fv.sellPrice : '–'} okundu, ${x.fiyat.yeni} bekleniyordu`);
    if (x.stok && stokTop(v) !== x.stok.yeni) hata.push(`${x.ad}: stok ${stokTop(v)} okundu, ${x.stok.yeni} bekleniyordu`);
    if (x.sio && v.sellIfOutOfStock !== false) hata.push(`${x.ad}: stoksuz satış kapanmadı`);
    if (disi(x.urun) !== disi(p)) hata.push(`${x.ad}: fiyat ve stok dışında bir alan değişti`);
    if (!hata.length || !hata[hata.length - 1].startsWith(x.ad)) r.degisen.push({ ad: x.ad, sku: x.sku, d: x.d.join('; ') });
  }
  r.yazilan = is.length;
  if (hata.length) r.dogrulama = hata.slice(0, 20);
  return r;
}

const sure = (ms) => { const s = Math.round(ms / 36e5); return s >= 1 ? s + ' saat' : Math.round(ms / 6e4) + ' dakika'; };

// 5 dakikalık zamanlayıcı: gerekiyorsa sıradaki mağazayı eşitler; çalıştıysa sonucu döner (aynı çağrıda stok eşitlemesi beklesin)
export async function fideIkasZamanla(env, opt = {}) {
  if (!TE_MI || !env || !env.SIPARIS) return null;
  const simdi = opt.simdi || Date.now(), uyar = opt.uyar || ((k, b, a) => fideUyar(env, k, b, a, { simdi })), kapat = opt.kapat || ((k) => fideUyariKapat(env, k, { simdi }));
  const D = await env.SIPARIS.get(FIDE_DURUM, 'json').catch(() => null), H = pmHedef(D);
  // (c) 26 saattir başarılı tam tur yok
  const sonTam = (D && (D.sonBasarili || (H && H.tam.guvenli ? H.tam.t : 0))) || 0;
  if (D && sonTam && simdi - sonTam > TUR_GECIKME) await uyar('tur-gecikme', 'Fide eşitleme: 26 saattir tamamlanan Perlit Market turu yok', `Son başarılı tam tur: ${new Date(sonTam).toISOString()} (${sure(simdi - sonTam)} önce). Fiyat ve stoklar bu süre boyunca güncellenmemiş olabilir.`);
  else if (sonTam) await kapat('tur-gecikme');
  const a = (await env.SIPARIS.get(AYAR, 'json')) || {};
  const M = (a.magazalar || []).filter((m) => m.store && m.id && m.secret);
  if ((!a.acik && !opt.zorla) || !M.length || !H) return null;
  const S = (await env.SIPARIS.get(DURUM, 'json')) || { son: {}, kayit: [] };
  const m = M.find((x) => { if (opt.store) return x.store === opt.store; const s = S.son[x.store]; return opt.zorla || !s || (s.surum || 0) < H.surum || s.devam || (s.hata ? simdi - s.t > HATA_ARA : simdi - s.t > ARA); });
  if (!m) return null;
  const onceki = S.son[m.store] || {};
  let r;
  try { r = await magazaFide(m, H, { f: opt.fetch || fetch }); }
  catch (e) { r = { t: simdi, ad: m.ad, store: m.store, surum: H.surum, hata: String(e.message || e).slice(0, 300) }; }
  r.tamam = !r.hata && !r.dogrulama && !r.durduruldu ? r.t : onceki.tamam || 0;
  r.sonHata = r.hata || (r.dogrulama && r.dogrulama.join(' · ')) ? { t: r.t, d: r.hata || r.dogrulama.join(' · ') } : onceki.sonHata || null;
  if (r.tamam && r.tamTur) r.tamTurUygulandi = r.tamTur; else r.tamTurUygulandi = onceki.tamTurUygulandi || 0;
  S.son[m.store] = r;
  S.kayit = [...(r.degisen || []).map((x) => ({ t: r.t, store: m.store, magaza: m.ad, ...x })), ...(S.kayit || [])].filter((x) => simdi - x.t < 4 * 86400e3).slice(0, KAYIT_MAX);
  await env.SIPARIS.put(DURUM, JSON.stringify(S));
  if (r.hata) await uyar('ikas:' + m.store, `${m.ad}: ikas'a bağlanılamadı ya da yazılamadı`, r.hata + (/401|girişi/.test(r.hata) ? ' · Panel › Ayarlar › Otomasyonlar › "HasTürk ve Tarım Dünyası stok eşitleme" bölümünde client id ve secret bilgisini kontrol edin.' : ''));
  else if (r.dogrulama) await uyar('ikas-dogrula:' + m.store, `${m.ad}: fide yazımı doğrulanamadı, durduruldu`, r.dogrulama.join(' · '));
  else { await kapat('ikas:' + m.store); await kapat('ikas-dogrula:' + m.store); }
  if (r.durduruldu) await uyar('ikas-guvenlik:' + m.store, `${m.ad}: fide güvenlik durdurması`, r.durduruldu); else if (!r.hata) await kapat('ikas-guvenlik:' + m.store);
  return r;
}

// Panel: GET /ikas-sync/fide (durum, son uyarılar) | POST /ikas-sync/fide/run { store, uygula }
export async function fideIkasApi(req, env, p, j) {
  if (!p.startsWith('/ikas-sync/fide')) return null;
  if (p === '/ikas-sync/fide' && req.method === 'GET') {
    const [D, S, U, R] = await Promise.all([FIDE_DURUM, DURUM, UYARI, 'fide-esitle:rapor'].map((k) => env.SIPARIS.get(k, 'json').catch(() => null)));
    const H = pmHedef(D);
    const son = Object.fromEntries(Object.entries((S && S.son) || {}).map(([k, r]) => [k, { ad: r.ad, t: r.t, tamam: r.tamam || 0, tamTurUygulandi: r.tamTurUygulandi || 0, hata: r.hata || null, dogrulama: r.dogrulama || null, durduruldu: r.durduruldu || null, sonHata: r.sonHata || null, eslesen: r.eslesen || 0, degisen: r.degisen || [], eksik: r.eksik || [] }]));
    return j({ data: { acik: TE_MI, tur: { surer: !!(D && Array.isArray(D.yollar)), ilerleme: D && D.yollar ? `${D.i}/${D.yollar.length}` : null, sonTam: H ? H.tam.t : 0, okunan: H ? H.tam.okunan : 0, guvenli: H ? H.tam.guvenli : false, sonOkuma: (D && D.t) || 0 }, te: R ? { tarih: R.tarih, okunan: R.okunan, degisen: (R.degisen || []).length, yeni: R.yeni || [], kalkanUygulandi: R.kalkanUygulandi } : null, son, uyari: U || {}, kayit: ((S && S.kayit) || []).slice(0, 60) } });
  }
  if (p === '/ikas-sync/fide/run' && req.method === 'POST') {
    if (!TE_MI) return j({ hata: 'Bu sitede fide eşitlemesi kapalı.' }, 422);
    let v = {}; try { v = await req.json(); } catch (e) { v = {}; }
    const a = (await env.SIPARIS.get(AYAR, 'json')) || {}, m = (a.magazalar || []).find((x) => x.store === v.store && x.id && x.secret);
    if (!m) return j({ hata: 'Mağaza bilgileri eksik.' }, 422);
    const H = pmHedef(await env.SIPARIS.get(FIDE_DURUM, 'json'));
    if (!H) return j({ hata: 'Henüz Perlit Market taraması yok.' }, 422);
    if (v.uygula === false) { try { return j({ data: await magazaFide(m, H, { uygula: false }) }); } catch (e) { return j({ hata: String(e.message || e).slice(0, 300) }, 502); } }
    return j({ data: await fideIkasZamanla(env, { zorla: true, store: m.store }) });
  }
  return null;
}
