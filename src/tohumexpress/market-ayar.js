// Market teması teslimat ayarları (panel › Temalar › Market teslimat ayarları): KV "ayar:market".
// Bölge metni, teslimat saat aralıkları, hazırlık süresi, gösterilecek gün sayısı, minimum sepet tutarı,
// saat aralığı seçimi (açık/kapalı) ve "ürün yoksa" tercihi (açık/kapalı). Teslimat ücreti ve ücretsiz teslimat eşiği
// mağaza ayarındaki kargo ücreti/eşiğidir (magaza.js). Sayfalara window.MK_AYAR olarak yazılır (yalnız /~market şablonları ve /market-demo).
// Seçilen teslimat zamanı ve "ürün yoksa" tercihi siparişin notuna yazılır (ortak sipariş altyapısı değişmez).
import { VARSAYILAN as MG_V } from './magaza.js';
export const MK_VARSAYILAN = { bolge: 'Merkez ve yakın ilçeler', bolgeler: [], saatler: ['09:00-12:00', '12:00-15:00', '15:00-18:00', '18:00-21:00'], hazirlik: 2, gun: 4, min: 250, slot: true, yoksa: true };
let BEL = null, BT = 0;
export async function marketAyar(env, taze) {
  if (!taze && BEL && Date.now() - BT < 30e3) return BEL;
  let k = {}; try { k = (env && env.SIPARIS && (await env.SIPARIS.get('ayar:market', 'json'))) || {}; } catch (e) {}
  BEL = { ...MK_VARSAYILAN, ...k }; BT = Date.now(); return BEL;
}
export const marketAyarJs = (a) => '<script>window.MK_AYAR=' + JSON.stringify(a || MK_VARSAYILAN).replace(/</g, '\\u003c') + ';</script>';
// sayfaya ekle: market betiği gövde sonunda çalışır; ayar <head>'de tanımlı olmalı
// teslimat ücreti ve ücretsiz teslimat eşiği mağaza ayarından gelir (m: magazaAyar; yoksa ortak varsayılan)
export const marketAyarEkle = (h, a, m) => {
  if (!h.includes('id="mkStil"')) return h;
  const x = { ...(a || MK_VARSAYILAN) }, e = m && m.esik != null ? +m.esik : MG_V.esik, k = m && m.kargo != null ? +m.kargo : MG_V.kargo;
  if (Number.isFinite(e)) x.esik = e; if (Number.isFinite(k)) x.ucret = k;
  return h.replace('</head>', marketAyarJs(x) + '</head>');
};

const temiz = (x, n) => String(x == null ? '' : x).replace(/[<>"`\u0000-\u001f]/g, '').trim().slice(0, n);
// Panel: GET/PUT /settings/market
export async function marketAyarApi(req, env, p, j) {
  if (p !== '/settings/market') return null;
  if (req.method === 'GET') return j({ data: { ...(await marketAyar(env, true)), varsayilan: MK_VARSAYILAN } });
  if (req.method !== 'PUT') return j({ hata: 'yöntem' }, 405);
  let v; try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); }
  v = v && v.data ? v.data : v || {};
  const a = { ...((await env.SIPARIS.get('ayar:market', 'json')) || {}) };
  if (v.bolge !== undefined) a.bolge = temiz(v.bolge, 120);
  if (v.bolgeler !== undefined) a.bolgeler = (Array.isArray(v.bolgeler) ? v.bolgeler : String(v.bolgeler).split(/[,\n]/)).map((x) => temiz(x, 60)).filter(Boolean).slice(0, 60);
  if (v.saatler !== undefined) {
    const L = (Array.isArray(v.saatler) ? v.saatler : String(v.saatler).split(/[,\n]/)).map((x) => String(x).replace(/\s|–/g, (c) => (c === '–' ? '-' : ''))).filter(Boolean);
    if (!L.length || L.length > 12 || !L.every((x) => /^([01]\d|2[0-3]):[0-5]\d-([01]\d|2[0-3]):[0-5]\d$/.test(x) && x.split('-')[0] < x.split('-')[1])) return j({ hata: 'Saat aralıklarını 09:00-12:00 biçiminde, virgülle ayırarak yazın (en çok 12).' }, 422);
    a.saatler = L.sort();
  }
  if (v.hazirlik !== undefined) { const n = +v.hazirlik; if (!(n >= 0 && n <= 48)) return j({ hata: 'Hazırlık süresi 0–48 saat olmalı.' }, 422); a.hazirlik = n; }
  if (v.gun !== undefined) { const n = Math.round(+v.gun); if (!(n >= 1 && n <= 7)) return j({ hata: 'Gösterilecek gün sayısı 1–7 olmalı.' }, 422); a.gun = n; }
  if (v.min !== undefined) { const n = Math.round(+String(v.min).replace(',', '.') * 100) / 100; if (!(n >= 0 && n <= 100000)) return j({ hata: 'Minimum sepet tutarı 0–100.000 TL olmalı.' }, 422); a.min = n; }
  if (v.slot !== undefined) a.slot = !!v.slot;
  if (v.yoksa !== undefined) a.yoksa = !!v.yoksa;
  await env.SIPARIS.put('ayar:market', JSON.stringify(a)); BEL = null;
  return j({ data: { ...(await marketAyar(env, true)), varsayilan: MK_VARSAYILAN } });
}
