// Raporlar için sunucu uçları: dönüşüm (günlük ziyaretçi → sepet → ödeme adımı; canlı takip DO'sundan),
// favori ürünler (sitede favoriye ekleme sayıları). Satış, birlikte satın alınanlar gibi raporlar panelde siparişlerden hesaplanır.
import { canliGunluk } from './canli.js';
import { katalogOku, urunDisa } from './katalog-api.js';

const ipAg = (req) => { const ip = req.headers.get('cf-connecting-ip') || 'x'; return ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip; };

// Site: POST /api/fav { s: slug, on: true|false } — favoriye ekleme/çıkarma sayacı (kişisel veri tutulmaz)
export async function favIstek(req, env, BASE) {
  if (req.method !== 'POST' || !env.SIPARIS) return new Response(null, { status: 204 });
  let v; try { v = JSON.parse((await req.text()).slice(0, 300)); } catch (e) { return new Response(null, { status: 204 }); }
  const s = String(v.s || '').split('|')[0].slice(0, 120); if (!/^[\w-]{2,120}$/.test(s)) return new Response(null, { status: 204 });
  const g = new Date().toISOString().slice(0, 10), hk = 'fav-ip:' + s + ':' + (v.on ? 1 : 0) + ':' + ipAg(req) + ':' + g;
  if (await env.SIPARIS.get(hk)) return new Response(null, { status: 204 }); await env.SIPARIS.put(hk, '1', { expirationTtl: 2 * 86400 });
  const K = await katalogOku(env); if (!urunDisa(s, BASE, K)) return new Response(null, { status: 204 });
  const F = (await env.SIPARIS.get('fav-say', 'json')) || {}, x = F[s] || { n: 0, ekle: 0, cikar: 0, son: null };
  if (v.on) { x.n++; x.ekle++; x.son = new Date().toISOString(); } else { x.n = Math.max(0, x.n - 1); x.cikar++; }
  F[s] = x; await env.SIPARIS.put('fav-say', JSON.stringify(F));
  return new Response(null, { status: 204 });
}

export async function raporApi(req, env, p, j, BASE) {
  if (!p.startsWith('/reports/')) return null;
  const u = new URL(req.url);
  if (p === '/reports/conversion' && req.method === 'GET') return j({ data: await canliGunluk(env, u.searchParams.get('bas'), u.searchParams.get('bit')) });
  if (p === '/reports/favorites' && req.method === 'GET') {
    const F = (await env.SIPARIS.get('fav-say', 'json')) || {}, K = await katalogOku(env);
    return j({ data: Object.entries(F).map(([s, x]) => { const d = urunDisa(s, BASE, K) || {}; const v = (d.variants || [])[0] || {}; return { slug: s, name: d.name || s, image: d.image || '', price: v.price ?? null, in_stock: (d.variants || []).some((y) => y.in_stock), favorites: x.n, added: x.ekle, removed: x.cikar, last: x.son }; }).sort((a, b) => b.favorites - a.favorites) });
  }
  return j({ hata: 'uç nokta bulunamadı' }, 404);
}
