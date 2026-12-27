// HasTürk ve Tarım Dünyası (ikas) stok eşitleme: Tohum Express'teki bitki (HG Bitki: canlı ve yapay) ve fide (HG Fide)
// stokları iki ikas mağazasına yazılır. Saksılara ve diğer kategorilere dokunulmaz (kullanıcı isteği, 23 Aralık 2026). Fiyata, ada, açıklamaya dokunulmaz; yeni ürün eklenmez.
//   - Bitki: ikas'taki seçenek stoğu Tohum Express'teki stoğa eşitlenir (Tohum Express stoğu tedarikçi taramasından gelir).
//   - Fide: yalnız açma/kapama. Tohum Express'te 0 ise ikas'ta 0 yapılır; Tohum Express'te açık, ikas'ta 0 ise açılır. Adet değiştirilmez.
//   - Eşleşme: önce SKU, yoksa ürün adı + seçenek adı. Eşleşmeyen ürüne dokunulmaz.
//   - Birden çok depolu ya da depo kaydı olmayan seçeneğe dokunulmaz.
//   - Güvenlik: bir mağazada eşleşen seçeneklerin yarısından fazlası birden kapanacaksa hiçbir şey yazılmaz (rapor "durduruldu").
// Ayar (panelden): KV 'ikas-esitle:ayar' { acik, magazalar: [{ ad, store, id, secret }] }. Gizli anahtar panele geri gönderilmez.
// Zamanlama: 5 dakikalık zamanlayıcıdan çağrılır; tedarikçi turu bitince ya da 6 saatte bir, her çağrıda bir mağaza işlenir.

export const AYAR = 'ikas-esitle:ayar';
// Toprak Karışımları yayınında alan adı değiştirilir (scripts/toprakkarisimlari-yayinla.py > marka): orada ikas eşitlemesi çalışmaz
const BU_ALAN = 'tohumexpress.com';
export const TE_MI = BU_ALAN === ['tohum', 'express.com'].join('');
export const DURUM = 'ikas-esitle:durum';
export const MARKALAR = ['HG Bitki', 'HG Fide'];
const API = 'https://api.myikas.com/api/v1/admin/graphql';
const ARA = 6 * 3600e3;
const kucuk = (s) => String(s || '').toLocaleLowerCase('tr').replace(/\s+/g, ' ').trim();

// Tohum Express ürünlerinden (urunDisa çıktıları) hedef stoklar: { sku: Map, ad: Map } → { stok, fide, ad }
export function hedefler(urunler) {
  const sku = new Map(), ad = new Map();
  for (const u of urunler || []) {
    if (!u || !MARKALAR.includes(u.brand) || u.bundle) continue;
    const fide = u.brand === 'HG Fide';
    for (const v of u.variants || []) {
      let stok;
      if (fide) stok = u.active && v.in_stock ? (v.stock > 0 ? v.stock : 50) : 0;
      else { if (v.stock == null) continue; stok = u.active ? Math.max(0, +v.stock || 0) : 0; }
      const sec = v.variant_name || '', h = { stok, fide, ad: u.name + (sec ? ' / ' + sec : '') };
      if (v.sku) sku.set(String(v.sku).trim(), h);
      ad.set(kucuk(u.name) + '|' + kucuk(sec), h);
    }
  }
  return { sku, ad };
}

// Yapılacak işler: ikas seçenekleri (fetchIkas sonucu) ile hedefleri karşılaştırır
export function farklar(ikas, H) {
  const yaz = [], atla = []; let eslesen = 0, kapanacak = 0;
  for (const v of ikas) {
    const h = (v.sku && H.sku.get(v.sku)) || H.ad.get(kucuk(v.urun) + '|' + kucuk(v.secenek)) || (!v.secenek ? null : H.ad.get(kucuk(v.urun) + '|'));
    if (!h) continue;
    eslesen++;
    if (v.depolar.length !== 1) { atla.push({ ad: h.ad, neden: v.depolar.length ? 'birden çok depo' : 'depo kaydı yok' }); continue; }
    const once = v.depolar[0].stockCount || 0;
    let yeni = h.stok;
    if (h.fide) yeni = h.stok <= 0 ? 0 : (once > 0 ? once : h.stok);
    if (yeni === once) continue;
    if (yeni === 0 && once > 0) kapanacak++;
    yaz.push({ ad: h.ad, productId: v.productId, variantId: v.variantId, stockLocationId: v.depolar[0].stockLocationId, once, yeni });
  }
  return { yaz, atla, eslesen, kapanacak };
}

export function ikasIstemci(m, f = fetch) {
  let token = null;
  const bekle = (ms) => new Promise((ok) => setTimeout(ok, ms));
  async function gql(query, variables = {}, deneme = 0) {
    if (!token) {
      const r = await f(`https://${m.store}.myikas.com/api/admin/oauth/token`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'client_credentials', client_id: m.id, client_secret: m.secret }) });
      if (!r.ok) throw new Error(`ikas girişi başarısız (${r.status}): mağaza adı, client id ya da secret yanlış olabilir`);
      token = (await r.json()).access_token;
    }
    const r = await f(API, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify({ query, variables }) });
    const j = await r.json().catch(() => ({}));
    if (r.status === 429 && deneme < 6) { await bekle(1000 * ((+j.retryAfter || 1) + 1)); return gql(query, variables, deneme + 1); }
    if (!r.ok || j.errors) throw new Error(`ikas ${r.status}: ${JSON.stringify(j.errors || j).slice(0, 300)}`);
    return j.data;
  }
  return { gql, token: () => token };   // token: görsel yükleme (REST) için, gql bir kez çağrıldıktan sonra
}

// ikas'taki ilgili markaların tüm seçenekleri: [{ productId, variantId, urun, secenek, sku, depolar }]
export async function ikasSecenekler(c) {
  const markalar = (await c.gql('{ listProductBrand { id name } }')).listProductBrand.filter((b) => MARKALAR.includes(String(b.name).trim()));
  if (!markalar.length) return [];
  const turler = new Map();
  for (const t of (await c.gql('{ listVariantType { id name values { id name } } }')).listVariantType) for (const v of t.values || []) turler.set(v.id, v.name);
  const L = [];
  for (let page = 1; page < 200; page++) {
    const d = (await c.gql(`query($b: StringFilterInput, $p: PaginationInput) { listProduct(brandId: $b, pagination: $p) { hasNext data { id name productVariantTypes { order variantTypeId } variants { id sku variantValueIds { variantTypeId variantValueId } stocks { stockCount stockLocationId } } } } }`,
      { b: { in: markalar.map((x) => x.id) }, p: { page, limit: 50 } })).listProduct;
    for (const p of d.data) {
      const sira = (p.productVariantTypes || []).slice().sort((a, b) => a.order - b.order).map((x) => x.variantTypeId);
      for (const v of p.variants || []) {
        const ids = v.variantValueIds || [];
        const secenek = sira.map((t) => ids.find((x) => x.variantTypeId === t)).filter(Boolean).map((x) => turler.get(x.variantValueId) || '').filter(Boolean).join(' / ');
        L.push({ productId: p.id, variantId: v.id, urun: p.name, secenek, sku: v.sku ? String(v.sku).trim() : '', depolar: v.stocks || [] });
      }
    }
    if (!d.hasNext) break;
  }
  return L;
}

// Bir mağazayı eşitler. uygula=false ise yalnız ne yapılacağını döndürür.
export async function magazaEsitle(m, urunler, { uygula = true, f = fetch } = {}) {
  const c = ikasIstemci(m, f), ikas = await ikasSecenekler(c), F = farklar(ikas, hedefler(urunler));
  const r = { t: Date.now(), ad: m.ad, store: m.store, secenek: ikas.length, eslesen: F.eslesen, atlanan: F.atla.length, degisen: F.yaz.map((x) => ({ ad: x.ad, d: `${x.once} → ${x.yeni}` })), yazilan: 0 };
  if (F.eslesen && F.kapanacak > F.eslesen / 2) { r.durduruldu = `${F.kapanacak} seçenek birden kapanacaktı; güvenlik için hiçbir şey yazılmadı`; return r; }
  if (!uygula) return r;
  for (let i = 0; i < F.yaz.length; i += 50) {
    const P = F.yaz.slice(i, i + 50);
    await c.gql('mutation($input: SaveStockLocationsInput!) { saveProductStockLocations(input: $input) }', { input: { productStockLocationInputs: P.map((x) => ({ productId: x.productId, variantId: x.variantId, stockLocationId: x.stockLocationId, stockCount: x.yeni })) } });
    r.yazilan += P.length;
  }
  return r;
}

// Zamanlayıcı: gerekiyorsa sıradaki mağazayı eşitler
export async function ikasEsitleZamanla(env, urunlerOku, { zorla = false } = {}) {
  if (!TE_MI) return null; // Toprak Karışımları aynı kodu kullanır; ikas'a yalnız Tohum Express yazar
  const a = (await env.SIPARIS.get(AYAR, 'json')) || {};
  const M = (a.magazalar || []).filter((m) => m.store && m.id && m.secret);
  if ((!a.acik && !zorla) || !M.length) return null;
  const D = (await env.SIPARIS.get(DURUM, 'json')) || { son: {} };
  const turlar = await Promise.all(['bitkim-takip:durum', 'serinova-takip:durum', 'fide-esitle:durum'].map((k) => env.SIPARIS.get(k, 'json').catch(() => null)));
  if (turlar.some((x) => x && Array.isArray(x.yollar))) return null; // bir tedarikçi turu sürüyorsa bekle (tur bitince eşitlenir)
  const kaynak = Math.max(0, ...turlar.map((x) => (x && (x.bitis || x.t)) || 0));
  const m = M.find((x) => { const s = D.son[x.store]; return zorla || !s || s.t < kaynak || Date.now() - s.t > ARA; });
  if (!m) return null;
  let r;
  try { r = await magazaEsitle(m, await urunlerOku(env)); } catch (e) { r = { t: Date.now(), ad: m.ad, store: m.store, hata: String(e.message || e).slice(0, 300) }; }
  D.son[m.store] = r;
  await env.SIPARIS.put(DURUM, JSON.stringify(D));
  return r;
}

// Panel API: /ikas-sync GET (ayar, gizli anahtarsız + son sonuçlar) | PUT (ayar) | POST /ikas-sync/run (şimdi eşitle)
export async function ikasEsitleApi(req, env, p, j, urunlerOku) {
  if (!p.startsWith('/ikas-sync')) return null;
  const a = (await env.SIPARIS.get(AYAR, 'json')) || { acik: false, magazalar: [] };
  const disa = (x) => ({ acik: !!x.acik, magazalar: (x.magazalar || []).map((m) => ({ ad: m.ad, store: m.store, id: m.id, secret_var: !!m.secret })) });
  if (p === '/ikas-sync' && req.method === 'GET') return j({ data: { ...disa(a), son: ((await env.SIPARIS.get(DURUM, 'json')) || { son: {} }).son } });
  if (p === '/ikas-sync' && req.method === 'PUT') {
    let v = {}; try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); }
    const eski = new Map((a.magazalar || []).map((m) => [m.store, m]));
    const M = [];
    for (const m of (Array.isArray(v.magazalar) ? v.magazalar : []).slice(0, 4)) {
      const store = String(m.store || '').trim().toLowerCase().replace(/\.myikas\.com.*$/, '').replace(/^https?:\/\//, '');
      if (!store) continue;
      if (!/^[a-z0-9-]{2,60}$/.test(store)) return j({ hata: `Mağaza adı yalnız harf, rakam ve tire içerebilir: ${store}` }, 422);
      const e = eski.get(store) || {};
      M.push({ ad: String(m.ad || store).slice(0, 60), store, id: String(m.id || '').trim().slice(0, 200), secret: m.secret ? String(m.secret).trim().slice(0, 300) : (e.secret || '') });
    }
    const yeni = { acik: !!v.acik, magazalar: M };
    if (yeni.acik && !M.some((m) => m.id && m.secret)) return j({ hata: 'Açmak için en az bir mağazanın client id ve secret bilgisi gerekli.' }, 422);
    await env.SIPARIS.put(AYAR, JSON.stringify(yeni));
    return j({ data: disa(yeni) });
  }
  if (p === '/ikas-sync/run' && req.method === 'POST') {
    let v = {}; try { v = await req.json(); } catch (e) { v = {}; }
    const m = (a.magazalar || []).find((x) => x.store === v.store && x.id && x.secret);
    if (!m) return j({ hata: 'Mağaza bilgileri eksik.' }, 422);
    let r;
    try { r = await magazaEsitle(m, await urunlerOku(env), { uygula: v.uygula !== false }); } catch (e) { return j({ hata: String(e.message || e).slice(0, 300) }, 502); }
    if (v.uygula !== false) { const D = (await env.SIPARIS.get(DURUM, 'json')) || { son: {} }; D.son[m.store] = r; await env.SIPARIS.put(DURUM, JSON.stringify(D)); }
    return j({ data: r });
  }
  return null;
}
