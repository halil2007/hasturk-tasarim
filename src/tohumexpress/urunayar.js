// Ayarlar › Ürün ve stok: panelden açılıp kapanan ürün/stok davranışları. KV "urun-ayar".
// Varsayılanlar bugünkü davranışı aynen korur (hepsi açık, stok bitince ürün görünür + "Gelince haber ver").
//   stok_bitince: 'haber' (ürün görünür, "Gelince haber ver") | 'gizle' (kategori listelerinde görünmez; ürün sayfası açık kalır)
//   stok_sona: tükenen ürün listelerin sonuna
//   set_stok: paket ürünlerde stok içerikten hesaplanır ve satışta içerikten düşülür (kapalıysa paketin kendi stoğu)
//   ekim_kutu, devamini_gor, whatsapp, hemen_al, birlikte: ürün sayfası öğeleri
import { URUN_AYAR } from './katalog-api.js';

const KEY = 'urun-ayar';
export const UVARS = { stok_bitince: 'haber', stok_sona: true, set_stok: true, ekim_kutu: true, devamini_gor: true, whatsapp: true, hemen_al: true, birlikte: true };
const BOOL = ['stok_sona', 'set_stok', 'ekim_kutu', 'devamini_gor', 'whatsapp', 'hemen_al', 'birlikte'];
let C = null, CT = 0;
export async function urunAyar(env, taze) {
  if (!taze && C && Date.now() - CT < 30e3) return C;
  let v = null; try { v = env && env.SIPARIS ? await env.SIPARIS.get(KEY, 'json') : null; } catch (e) {}
  C = { ...UVARS, ...(v || {}) }; CT = Date.now(); URUN_AYAR.set = C.set_stok !== false; return C;
}
const temizle = (b) => { const r = {}; for (const k of BOOL) if (k in (b || {})) r[k] = !!b[k]; if (b && ['haber', 'gizle'].includes(b.stok_bitince)) r.stok_bitince = b.stok_bitince; return r; };

export async function urunAyarApi(req, env, p, j) {
  if (p !== '/settings/product') return null;
  if (req.method === 'GET') return j({ data: await urunAyar(env, true), varsayilan: UVARS });
  if (req.method === 'PUT') {
    let b = {}; try { b = await req.json(); } catch (e) {}
    const yeni = { ...(await urunAyar(env, true)), ...temizle(b.data || b) };
    await env.SIPARIS.put(KEY, JSON.stringify(yeni)); C = yeni; CT = Date.now(); URUN_AYAR.set = yeni.set_stok !== false;
    return j({ data: yeni });
  }
  return j({ error: 'yöntem desteklenmiyor' }, 405);
}

// Site katmanı: kategori ve ürün sayfalarına bayraklar + kapalı öğeleri gizleyen stil
export async function urunAyarKatman(env, p) {
  const urun = p === '/tohumexpress-urun.html', kat = p === '/tohumexpress-kategori.html' || p === '/tohumexpress-ana-sayfa.html';
  if (!urun && !kat) return '';
  const A = await urunAyar(env);
  const bayrak = { stok_sona: A.stok_sona !== false, stok_bitince: A.stok_bitince, birlikte: A.birlikte !== false };
  let css = '';
  if (urun) {
    if (A.ekim_kutu === false) css += '.facts{display:none!important}';
    if (A.devamini_gor === false) css += '.rich.clamp{max-height:none!important;overflow:visible!important}.rich.clamp::after{display:none!important}#moreb{display:none!important}';
    if (A.whatsapp === false) css += '#waBtn,.stickybuy .wa3{display:none!important}';
    if (A.hemen_al === false) css += '.now2{display:none!important}';
    if (A.whatsapp === false && A.hemen_al === false) css += '.row2{display:none!important}';
    if (A.birlikte === false) css += '.blk:has(#birlikte){display:none!important}';
  }
  return `<script>window.UAYAR=${JSON.stringify(bayrak)}</script>` + (css ? `<style id="uAyar">${css}</style>` : '');
}
