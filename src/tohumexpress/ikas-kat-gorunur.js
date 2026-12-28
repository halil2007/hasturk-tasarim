// HasTürk ve Tarım Dünyası (ikas): boş kategoriler müşteriden gizlenir, ürün gelince yeniden görünür (kullanıcı isteği, 28 Aralık 2026).
// Boş kategori: kendisinde ve alt kategorilerinde mağaza vitrininde satışta ürünü olmayan kategori (ürün silinmemiş, vitrin kanalında
// VISIBLE ve gizli değil, en az bir etkin seçeneği fiyatlı). Tükenen ürün de üründür: stok aranmaz.
//   - Gizleme: vitrin kanalında VISIBLE olan boş kategori HIDDEN yapılır ve arama motorlarına kapatılır (metaData.disableIndex); kategori,
//     ürün bağları ve diğer alanlar aynen kalır (silinmez, taşınmaz). Gizlenenler KV'de kayıtlıdır (önceki disableIndex değeriyle).
//   - Yeniden gösterme: yalnız bu işin gizlediği kategori, satışta ürünü olunca VISIBLE yapılır ve disableIndex eski değerine döner.
//     Panelden elle gizlenen ya da pasife alınan kategoriye dokunulmaz; elle yeniden açılan kategori kayıttan düşer.
//   - Güvenlik: ürün listesi eksik/az gelirse ya da kategorilerin yarısından fazlası birden gizlenecekse hiçbir şey yazılmaz.
// Zamanlama: saatlik zamanlayıcıdan; her mağaza günde bir kez (her çağrıda en çok bir mağaza). Mağaza bilgileri ikas stok eşitlemesinin
// ayarından (KV 'ikas-esitle:ayar'). Toprak Karışımları yayınında çalışmaz (TE_MI).
import { ikasIstemci, AYAR, TE_MI } from './ikas-esitle.js';

export const DURUM = 'ikas-kat-gorunur:durum';
const ARA = 20 * 3600e3;
const KAT = 'id name parentId deleted isAutomated shouldMatchAllConditions orderType imageId description createdAt updatedAt salesChannels { id status } conditions { conditionType method valueList } translations { description locale name } metaData { id slug pageTitle description canonicals disableIndex targetId targetType createdAt updatedAt deleted translations { locale pageTitle description slug } metadataOverrides { description language pageTitle storefrontId storefrontRegionId } }';
const URUN = 'id deleted categoryIds hiddenSalesChannelIds salesChannels { id status } variants { deleted isActive prices { sellPrice priceListId } }';

// Ürün vitrinde satışta mı (sf: vitrin satış kanalı)
export function ikasSatista(p, sf) {
  if (!p || p.deleted) return false;
  if ((p.hiddenSalesChannelIds || []).includes(sf)) return false;
  const k = (p.salesChannels || []).find((x) => x.id === sf);
  if (!k || k.status !== 'VISIBLE') return false;
  return (p.variants || []).some((v) => v && !v.deleted && v.isActive !== false && (v.prices || []).some((x) => x && x.priceListId == null && +x.sellPrice > 0));
}

// Kategori → alt ağaçtaki satıştaki ürün sayısı
export function ikasSayilar(kategoriler, urunler, sf) {
  const dog = new Map(), cocuk = new Map();
  for (const p of urunler) if (ikasSatista(p, sf)) for (const c of new Set(p.categoryIds || [])) dog.set(c, (dog.get(c) || 0) + 1);
  for (const c of kategoriler) if (c.parentId) cocuk.set(c.parentId, [...(cocuk.get(c.parentId) || []), c.id]);
  const n = new Map();
  const say = (id, g = 0) => { if (n.has(id)) return n.get(id); let t = dog.get(id) || 0; if (g < 12) for (const x of cocuk.get(id) || []) t += say(x, g + 1); n.set(id, t); return t; };
  for (const c of kategoriler) say(c.id);
  return n;
}

const durumu = (c, sf) => ((c.salesChannels || []).find((x) => x.id === sf) || {}).status || null;

// Yapılacaklar: { gizle: [kategori], goster: [kategori], dus: [id] (kayıttan düşecek) }
export function ikasPlan(kategoriler, urunler, sf, kayit = {}) {
  const K = kategoriler.filter((c) => c && !c.deleted), n = ikasSayilar(K, urunler, sf), gizle = [], goster = [], dus = [];
  for (const c of K) {
    const d = durumu(c, sf), bos = !(n.get(c.id) > 0), bizim = Object.hasOwn(kayit, c.id);
    if (bos && d === 'VISIBLE' && !c.isAutomated) gizle.push(c); // otomatik (koşullu) kategorinin ürünleri categoryIds'te görünmez: dokunulmaz
    else if (bizim && d === 'HIDDEN' && !bos) goster.push(c);
    else if (bizim && d !== 'HIDDEN') dus.push(c.id);
  }
  for (const id of Object.keys(kayit)) if (!K.some((c) => c.id === id)) dus.push(id); // silinen kategori
  return { gizle, goster, dus, sayilar: n };
}

// saveCategory girdisi: kategorinin tüm alanları aynen; yalnız vitrin kanalının durumu ve disableIndex değişir
const META = ['id', 'slug', 'pageTitle', 'description', 'canonicals', 'disableIndex', 'targetId', 'targetType', 'createdAt', 'updatedAt', 'deleted', 'translations', 'metadataOverrides'];
const ALAN = ['id', 'name', 'parentId', 'deleted', 'isAutomated', 'shouldMatchAllConditions', 'orderType', 'imageId', 'description', 'createdAt', 'updatedAt', 'salesChannels', 'conditions', 'translations', 'metaData'];
export function ikasKatGirdi(c, sf, durum, disableIndex) {
  const i = {}; for (const k of ALAN) if (c[k] != null) i[k] = JSON.parse(JSON.stringify(c[k]));
  if (i.metaData) { const m = {}; for (const k of META) if (i.metaData[k] != null) m[k] = i.metaData[k]; if (disableIndex !== undefined) { if (disableIndex == null) delete m.disableIndex; else m.disableIndex = disableIndex; } i.metaData = m; }
  i.salesChannels = (c.salesChannels || []).map((x) => ({ id: x.id, status: x.id === sf ? durum : x.status }));
  if (!i.salesChannels.some((x) => x.id === sf)) i.salesChannels.push({ id: sf, status: durum });
  return i;
}

export async function ikasVeri(c) {
  const ch = (await c.gql('{ listSalesChannel { id name type } }')).listSalesChannel.filter((x) => x.type === 'STOREFRONT');
  if (ch.length !== 1) throw new Error('vitrin satış kanalı bulunamadı ya da birden çok (' + ch.length + ')');
  const kategoriler = (await c.gql('{ listCategory { ' + KAT + ' } }')).listCategory;
  const urunler = []; let toplam = null;
  for (let page = 1; page < 100; page++) {
    const d = (await c.gql('query($p: PaginationInput) { listProduct(pagination: $p) { count hasNext data { ' + URUN + ' } } }', { p: { page, limit: 200 } })).listProduct;
    urunler.push(...d.data); toplam = d.count;
    if (!d.hasNext) break;
  }
  if (toplam != null && urunler.length < toplam) throw new Error(`ürün listesi eksik (${urunler.length}/${toplam})`);
  return { sf: ch[0].id, kategoriler, urunler };
}

// Bir mağaza: plan + (uygula ise) yazım. kayit: { kategoriId: { ad, idx } } (bu işin gizledikleri; idx önceki disableIndex)
export async function ikasKatMagaza(m, kayit = {}, { uygula = true, f = fetch, veri } = {}) {
  const c = ikasIstemci(m, f), V = veri || (await ikasVeri(c)), P = ikasPlan(V.kategoriler, V.urunler, V.sf, kayit);
  const r = { t: Date.now(), ad: m.ad, store: m.store, kategori: V.kategoriler.length, urun: V.urunler.length, gizlenen: [], gosterilen: [], hata: [] };
  const K = { ...kayit }; for (const id of P.dus) delete K[id];
  if (V.urunler.length < 50) { r.durduruldu = `yalnız ${V.urunler.length} ürün geldi; güvenlik için hiçbir şey yazılmadı`; r.kayit = K; return r; }
  if (P.gizle.length > V.kategoriler.length / 2) { r.durduruldu = `${P.gizle.length}/${V.kategoriler.length} kategori birden gizlenecekti; güvenlik için hiçbir şey yazılmadı`; r.kayit = K; return r; }
  r.plan = { gizle: P.gizle.map((x) => x.name), goster: P.goster.map((x) => x.name) };
  if (!uygula) { r.kayit = K; return r; }
  const yaz = (inp) => c.gql('mutation($input: CategoryInput!) { saveCategory(input: $input) { id salesChannels { id status } metaData { disableIndex } } }', { input: inp }).then((d) => d.saveCategory);
  for (const x of P.gizle) {
    try { const s = await yaz(ikasKatGirdi(x, V.sf, 'HIDDEN', true)); if (durumu(s, V.sf) !== 'HIDDEN') throw new Error('durum okunamadı'); K[x.id] = { ad: x.name, idx: (x.metaData && x.metaData.disableIndex) ?? null, t: Date.now() }; r.gizlenen.push(x.name); }
    catch (e) { r.hata.push(x.name + ': ' + String(e.message || e).slice(0, 200)); }
  }
  for (const x of P.goster) {
    try { const s = await yaz(ikasKatGirdi(x, V.sf, 'VISIBLE', K[x.id] ? K[x.id].idx : undefined)); if (durumu(s, V.sf) !== 'VISIBLE') throw new Error('durum okunamadı'); delete K[x.id]; r.gosterilen.push(x.name); }
    catch (e) { r.hata.push(x.name + ': ' + String(e.message || e).slice(0, 200)); }
  }
  r.kayit = K; r.gizli = Object.keys(K).length;
  return r;
}

// Zamanlayıcı: her mağaza günde bir kez (en eski önce, çağrı başına bir mağaza)
export async function ikasKatGorunurZamanla(env, { zorla = false, f = fetch } = {}) {
  if (!TE_MI || !env.SIPARIS) return null;
  const a = (await env.SIPARIS.get(AYAR, 'json')) || {};
  const M = (a.magazalar || []).filter((m) => m.store && m.id && m.secret);
  if (!M.length) return null;
  const D = (await env.SIPARIS.get(DURUM, 'json')) || { magaza: {} };
  D.magaza = D.magaza || {};
  const m = M.slice().sort((x, y) => ((D.magaza[x.store] || {}).t || 0) - ((D.magaza[y.store] || {}).t || 0)).find((x) => zorla || Date.now() - ((D.magaza[x.store] || {}).t || 0) > ARA);
  if (!m) return null;
  const o = D.magaza[m.store] || {};
  let r;
  try { r = await ikasKatMagaza(m, o.kayit || {}, { f }); } catch (e) { r = { t: Date.now(), ad: m.ad, store: m.store, hata: [String(e.message || e).slice(0, 300)], kayit: o.kayit || {} }; }
  D.magaza[m.store] = { t: r.plan || r.durduruldu ? r.t : r.t - ARA + 3600e3, kayit: r.kayit, son: { ...r, kayit: undefined } }; // okuma hatasında bir saat sonra yeniden
  await env.SIPARIS.put(DURUM, JSON.stringify(D));
  return r;
}
