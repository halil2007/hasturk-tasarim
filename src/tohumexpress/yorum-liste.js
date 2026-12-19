// Ürün yorumları: özet, süzme, sıralama ve sayfalama (ürün sayfası + /api/yorumlar).
// Kaynaklar (sırayla): sitede yazılıp onaylanan ("yorum-urun:<slug>"), pakete gömülü eski mağaza yorumları (URUN_PARCA.YALL),
// pazaryerinden aktarılan yorumlar ("yorum-ty:<slug>", yayın betiği yazar). a:1 = aktarılan yorum: sayfada görünür,
// arama motorlarına (JSON-LD) bildirilmez.
import { urunYorumlari } from './uye-api.js';

const EK = new Map(); // isolate içi kısa önbellek (büyük listeler her istekte KV'den çözülmesin)
async function ekYorumlar(env, s, TYS) {
  if (!env.SIPARIS || !TYS || !TYS.includes(s)) return [];
  const c = EK.get(s); if (c && Date.now() - c.t < 600000) return c.v;
  let v = []; try { v = (await env.SIPARIS.get('yorum-ty:' + s, { type: 'json', cacheTtl: 600 })) || []; } catch (e) {}
  EK.set(s, { t: Date.now(), v }); if (EK.size > 120) EK.delete(EK.keys().next().value);
  return v;
}

const FOTO = /^(\/yorum-foto\/[\w-]+\/\d|\/g\/ty-yorum\/[0-9a-f]{20}\.webp)$/;
const kucuk = (x) => String(x || '').replace(/İ/g, 'i').replace(/I/g, 'ı').toLocaleLowerCase('tr');
const sade = (y) => { const o = { y: y.y, m: y.m || '', t: y.t || '', k: y.k || '' }; if (y.b) o.b = y.b; if (y.a) o.a = 1; if (y.v) o.v = String(y.v).slice(0, 60); const f = (y.f || []).filter((u) => FOTO.test(u)).slice(0, 6); if (f.length) o.f = f; return o; };
// Önerilen sıra: sitede yeni yazılanlar, fotoğraflı ve dolu yorumlar önce; puanı yüksek, yeni olanlar öne.
// Aktarılan 1-2 yıldızlı yorumlar listenin sonunda durur (kullanıcı isteği).
const puan = (y) => (y.a ? (y.y <= 2 ? -100 : 0) : 40) + ((y.f || []).length ? 12 : 0) + Math.min(10, (y.m || '').length / 30) + (y.m ? 4 : 0) + Math.min(6, (y.l || 0) / 3) + (y.y >= 4 ? 3 : y.y === 3 ? 1 : 0) + (String(y.t) > '2025' ? 2 : 0);

export async function tumYorumlar(env, s, YALL, TYS) {
  const L = [...(await urunYorumlari(env, s)), ...((YALL || {})[s] || []), ...(await ekYorumlar(env, s, TYS))].filter((y) => y && y.y >= 1 && y.y <= 5);
  return L.map((y, i) => [puan(y), i, y]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).map((x) => x[2]);
}

export function yorumOzet(L) {
  const n = L.length, dag = [5, 4, 3, 2, 1].map((k) => L.filter((y) => y.y === k).length), V = {};
  let foto = 0, fotoN = 0, yazi = 0;
  for (const y of L) { const f = (y.f || []).filter((u) => FOTO.test(u)).length; if (f) { foto++; fotoN += f; } if (y.m) yazi++; if (y.v) V[y.v] = (V[y.v] || 0) + 1; }
  return { n, ort: n ? Math.round(L.reduce((t, y) => t + y.y, 0) / n * 10) / 10 : 0, dag, foto, fotoN, yazi, var: Object.entries(V).sort((a, b) => b[1] - a[1]).slice(0, 40) };
}

// q: { y: 1..5, foto: bool, v: varyant, ara: metin, sira: onerilen|yeni|yuksek|dusuk, s: başlangıç, n: adet }
export function yorumSorgu(L, q) {
  let R = L;
  if (q.y >= 1 && q.y <= 5) R = R.filter((y) => y.y === q.y);
  if (q.foto) R = R.filter((y) => (y.f || []).some((u) => FOTO.test(u)));
  if (q.v) R = R.filter((y) => y.v === q.v);
  if (q.ara) { const a = kucuk(q.ara).trim().split(/\s+/).filter(Boolean).slice(0, 5); if (a.length) R = R.filter((y) => { const t = kucuk((y.b || '') + ' ' + y.m + ' ' + (y.v || '')); return a.every((w) => t.includes(w)); }); }
  if (q.sira === 'yeni') R = [...R].sort((a, b) => String(b.t).localeCompare(String(a.t)));
  else if (q.sira === 'yuksek') R = [...R].sort((a, b) => b.y - a.y || String(b.t).localeCompare(String(a.t)));
  else if (q.sira === 'dusuk') R = [...R].sort((a, b) => a.y - b.y || String(b.t).localeCompare(String(a.t)));
  const s = Math.max(0, q.s | 0), n = Math.min(30, Math.max(1, q.n | 0 || 10));
  return { toplam: R.length, liste: R.slice(s, s + n).map(sade) };
}

// Fotoğraf galerisi: her fotoğraf yorumuyla birlikte (büyük görünümde yorum metni de gösterilir)
export function yorumGaleri(L, s, n) {
  const G = []; for (const y of L) for (const u of y.f || []) if (FOTO.test(u)) G.push({ u, y: y.y, m: (y.m || '').slice(0, 400), t: y.t || '', v: y.v || '', k: y.k || '' });
  return { toplam: G.length, liste: G.slice(s, s + n) };
}

export async function yorumlarApi(req, env, url, YALL, TYS, urunVar) {
  if (req.method !== 'GET') return new Response(JSON.stringify({ hata: 'yöntem' }), { status: 405, headers: { 'Content-Type': 'application/json; charset=utf-8' } });
  const g = (k) => url.searchParams.get(k) || '', s = g('u').split('|')[0].slice(0, 160);
  if (!/^[a-z0-9-]{3,160}$/.test(s) || !(await urunVar(s))) return new Response(JSON.stringify({ hata: 'ürün yok' }), { status: 404, headers: { 'Content-Type': 'application/json; charset=utf-8' } });
  const L = await tumYorumlar(env, s, YALL, TYS);
  const d = g('galeri') ? yorumGaleri(L, Math.max(0, +g('s') | 0), Math.min(48, Math.max(1, +g('n') | 0 || 24)))
    : yorumSorgu(L, { y: +g('y') | 0, foto: g('foto') === '1', v: g('v').slice(0, 60), ara: g('ara').slice(0, 80), sira: g('sira'), s: +g('s') | 0, n: +g('n') | 0 });
  if (g('ozet')) d.ozet = yorumOzet(L);
  return new Response(JSON.stringify(d), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=300', 'X-Robots-Tag': 'noindex' } });
}
