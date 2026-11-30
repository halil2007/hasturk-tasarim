// Çapraz satış teklifleri: ödeme sayfasında müşteriye süreli, indirimli bir ürün önerilir (kabul / ret).
// KV "ayar:capraz" [{ id, aktif, urun (slug), oran (%), sure (dk), baslik, metin, min (TL), tetik [slug…], olusturma }]
//    "capraz-say:<id>" { g: gösterim, k: kabul, r: ret, s: siparişe dönüşen, ciro }
// İndirim sunucuda hesaplanır: yalnız teklifteki ürünün 1 adedine, sipariş başına bir teklif.
import { katalogOku, birimFiyat, urunDisa } from './katalog-api.js';

const AYAR = 'ayar:capraz';
const temiz = (x, n) => String(x == null ? '' : x).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
const yuv = (n) => Math.round((+n || 0) * 100) / 100;
export async function teklifler(env) { return ((await env.SIPARIS.get(AYAR, 'json')) || []).filter((t) => t && t.id); }
async function sayac(env, id, alan, ek) {
  const k = 'capraz-say:' + id, s = (await env.SIPARIS.get(k, 'json')) || { g: 0, k: 0, r: 0, s: 0, ciro: 0 };
  s[alan] = (+s[alan] || 0) + 1; if (ek) s.ciro = yuv((+s.ciro || 0) + ek); await env.SIPARIS.put(k, JSON.stringify(s));
}

// Ürünün satılabilir seçenekleri (stokta olanlar)
function urunBilgi(slug, BASE, K) {
  const x = urunDisa(slug, BASE, K); if (!x || !x.active) return null;
  const V = (x.variants || []).filter((v) => v.active !== false && v.in_stock !== false && !(v.stock != null && v.stock <= 0));
  if (!V.length) return null;
  const tek = (x.variants || []).length <= 1;
  return { slug, ad: x.name, img: x.image || (V[0] && V[0].image) || '', tek, secenekler: V.map((v) => ({ ad: tek ? '' : v.variant_name, fiyat: v.price, stok: v.stock ?? null, img: v.image || '' })) };
}

// Ödeme sayfası: GET /api/teklif?s=slug1,slug2&ara=123  → { teklif } ya da { teklif: null }
// POST /api/teklif { id, olay: 'g'|'k'|'r' } → sayaç
export async function teklifIstek(req, env, BASE, j) {
  if (req.method === 'POST') {
    let v; try { v = JSON.parse((await req.text()).slice(0, 300)); } catch (e) { return j({ ok: false }, 400); }
    const id = temiz(v.id, 20), o = { g: 'g', k: 'k', r: 'r' }[v.olay]; if (!id || !o) return j({ ok: false }, 400);
    const ip = (req.headers.get('cf-connecting-ip') || '0').split(':').slice(0, 4).join(':'), hk = 'capraz-ip:' + id + ':' + o + ':' + ip;
    if (await env.SIPARIS.get(hk)) return j({ ok: true }); await env.SIPARIS.put(hk, '1', { expirationTtl: 1800 }); // aynı ziyaretçi yarım saatte bir sayılır
    if ((await teklifler(env)).some((t) => t.id === id)) await sayac(env, id, o);
    return j({ ok: true });
  }
  const u = new URL(req.url), sepet = String(u.searchParams.get('s') || '').split(',').map((x) => x.split('|')[0]).filter(Boolean).slice(0, 60), ara = +u.searchParams.get('ara') || 0;
  if (!sepet.length) return j({ teklif: null });
  const L = (await teklifler(env)).filter((t) => t.aktif), K = await katalogOku(env);
  for (const t of L) {
    if (sepet.includes(t.urun)) continue;
    if (+t.min > 0 && ara < +t.min) continue;
    if (t.tetik && t.tetik.length && !t.tetik.some((x) => sepet.includes(x))) continue;
    const b = urunBilgi(t.urun, BASE, K); if (!b) continue;
    return j({ teklif: { id: t.id, baslik: t.baslik || '', metin: t.metin || '', oran: +t.oran, sure: +t.sure || 10, urun: b } });
  }
  return j({ teklif: null });
}

// Sipariş kaydında: { indirim, kayit } — teklif geçerliyse teklifteki ürünün 1 adedine indirim
export async function teklifIndirimi(env, v, kalemler, BASE) {
  try {
    const id = temiz(v && v.teklif && v.teklif.id, 20); if (!id) return null;
    const t = (await teklifler(env)).find((x) => x.id === id && x.aktif); if (!t) return null;
    const k = kalemler.find((x) => String(x.anahtar).split('|')[0] === t.urun); if (!k) return null;
    const ind = yuv(k.birim * (+t.oran || 0) / 100); if (!(ind > 0)) return null;
    return { indirim: ind, kayit: { id: t.id, urun: k.anahtar, oran: +t.oran, indirim: ind } };
  } catch (e) { return null; }
}
export async function teklifSatis(env, o) { try { if (o && o.teklif && o.teklif.id) await sayac(env, o.teklif.id, 's', o.toplam); } catch (e) {} }

// Panel: GET /cross-sell, POST /cross-sell, PATCH /cross-sell/:id, DELETE /cross-sell/:id
const disa = (t, s) => ({ id: t.id, active: !!t.aktif, product: t.urun, percent: +t.oran, minutes: +t.sure || 10, title: t.baslik || '', text: t.metin || '', min_total: +t.min || 0, trigger_products: t.tetik || [], created_at: t.olusturma || null, stats: { shown: +(s && s.g) || 0, accepted: +(s && s.k) || 0, rejected: +(s && s.r) || 0, ordered: +(s && s.s) || 0, revenue: +(s && s.ciro) || 0 } });
function al(v, eski) {
  const t = { ...(eski || {}) };
  if (v.product != null) t.urun = temiz(v.product, 120).split('|')[0];
  if (v.percent != null) t.oran = Math.round((+String(v.percent).replace(',', '.') || 0) * 10) / 10;
  if (v.minutes != null) t.sure = Math.max(1, Math.min(120, parseInt(v.minutes, 10) || 10));
  if (v.title != null) t.baslik = temiz(v.title, 90);
  if (v.text != null) t.metin = temiz(v.text, 300);
  if (v.min_total != null) t.min = Math.max(0, +String(v.min_total).replace(',', '.') || 0);
  if (v.trigger_products != null) t.tetik = (Array.isArray(v.trigger_products) ? v.trigger_products : String(v.trigger_products).split(',')).map((x) => temiz(x, 120).split('|')[0]).filter(Boolean).slice(0, 50);
  if (v.active != null) t.aktif = !!v.active;
  if (!t.urun) return { hata: 'Önerilecek ürünü seçin.' };
  if (!(t.oran > 0 && t.oran <= 90)) return { hata: 'İndirim %1 ile %90 arasında olmalı.' };
  if (!t.sure) t.sure = 10;
  return { t };
}
export async function caprazApi(req, env, p, j, BASE) {
  if (p !== '/cross-sell' && !p.startsWith('/cross-sell/')) return null;
  const L = await teklifler(env);
  if (p === '/cross-sell' && req.method === 'GET') { const S = await Promise.all(L.map((t) => env.SIPARIS.get('capraz-say:' + t.id, 'json'))); return j({ data: L.map((t, i) => disa(t, S[i])) }); }
  let v = {}; if (req.method === 'POST' || req.method === 'PATCH') { try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); } }
  const K = await katalogOku(env);
  if (p === '/cross-sell' && req.method === 'POST') {
    const r = al({ active: true, minutes: 10, ...v }); if (r.hata) return j({ hata: r.hata }, 422);
    if (!urunDisa(r.t.urun, BASE, K)) return j({ hata: 'Ürün bulunamadı.' }, 422);
    r.t.id = 'T' + Date.now().toString(36).toUpperCase(); r.t.olusturma = new Date().toISOString();
    L.push(r.t); await env.SIPARIS.put(AYAR, JSON.stringify(L.slice(-50))); return j({ data: disa(r.t) }, 201);
  }
  const m = p.match(/^\/cross-sell\/([A-Za-z0-9]{2,20})(\/move)?$/); if (!m) return j({ hata: 'uç nokta bulunamadı' }, 404);
  const i = L.findIndex((t) => t.id === m[1]); if (i < 0) return j({ hata: 'Teklif bulunamadı.' }, 404);
  if (m[2] && req.method === 'POST') { const y = Math.max(0, Math.min(L.length - 1, i + (v.dir === 'up' ? -1 : 1))); const [x] = L.splice(i, 1); L.splice(y, 0, x); await env.SIPARIS.put(AYAR, JSON.stringify(L)); return j({ data: { ok: true } }); }
  if (req.method === 'PATCH') { const r = al(v, L[i]); if (r.hata) return j({ hata: r.hata }, 422); if (!urunDisa(r.t.urun, BASE, K)) return j({ hata: 'Ürün bulunamadı.' }, 422); L[i] = r.t; await env.SIPARIS.put(AYAR, JSON.stringify(L)); return j({ data: disa(r.t) }); }
  if (req.method === 'DELETE') { L.splice(i, 1); await env.SIPARIS.put(AYAR, JSON.stringify(L)); return j({ data: { silindi: m[1] } }); }
  return j({ hata: 'yöntem' }, 405);
}
