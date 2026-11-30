// Müşteri segmentleri (Pazarlama › Müşteri segmentleri; Müşteriler › Müşteri grupları).
// Müşteri tablosu siparişlerden çıkarılır (e-postaya göre) ve KV'de 15 dakika önbellekte tutulur.
// KV "segmentler" [{ id, ad, aciklama, eslesme: 'hepsi'|'herhangi', kurallar: [{ alan, op, deger }], olusturma }]
import { katalogOku, urunDisa } from './katalog-api.js';

const ep = (e) => String(e || '').trim().toLowerCase();
const temiz = (x, n) => String(x == null ? '' : x).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
const GUN = 864e5;
export const ALANLAR = {
  siparis_sayisi: { ad: 'Sipariş sayısı', tur: 'sayi' }, toplam_harcama: { ad: 'Toplam harcama (TL)', tur: 'sayi' }, ortalama_sepet: { ad: 'Ortalama sepet (TL)', tur: 'sayi' },
  son_siparis_gun: { ad: 'Son siparişten bu yana geçen gün', tur: 'sayi' }, ilk_siparis_gun: { ad: 'İlk siparişten bu yana geçen gün', tur: 'sayi' },
  il: { ad: 'İl', tur: 'metin' }, urun_aldi: { ad: 'Satın aldığı ürün', tur: 'urun' }, kategori_aldi: { ad: 'Satın aldığı kategori', tur: 'kategori' },
  uye: { ad: 'Üyeliği var', tur: 'evet' }, eposta_izni: { ad: 'Ticari e-posta izni var', tur: 'evet' }, sms_izni: { ad: 'Ticari SMS izni var', tur: 'evet' },
};

// Siparişlerden müşteri tablosu: { eposta: { ad, eposta, tel, il, n, harcama, ilk, son, urunler[] } }
export async function musteriTablosu(env, taze) {
  if (!taze) { const c = await env.SIPARIS.get('pz:musteri', 'json'); if (c && Date.now() - c.t < 15 * 60e3) return c.M; }
  const ad = []; let cur; do { const r = await env.SIPARIS.list({ prefix: 'siparis:', cursor: cur }); ad.push(...r.keys.map((x) => x.name)); cur = r.list_complete ? null : r.cursor; } while (cur);
  const M = {};
  for (const k of ad.slice(-3000)) {
    const o = await env.SIPARIS.get(k, 'json'); if (!o || !o.musteri || ['iptal', 'iade'].includes(o.durum)) continue;
    if (o.odeme === 'kart' && !o.odeme_bilgi) continue; // ödenmemiş kart siparişi sayılmaz
    const e = ep(o.musteri.eposta); if (!/@/.test(e)) continue;
    const m = M[e] || (M[e] = { ad: o.musteri.ad || '', eposta: e, tel: o.musteri.tel || '', il: (o.teslimat || {}).il || '', n: 0, harcama: 0, ilk: o.tarih, son: o.tarih, urunler: [] });
    m.n++; m.harcama = Math.round((m.harcama + (+o.toplam || 0)) * 100) / 100;
    if (o.tarih < m.ilk) m.ilk = o.tarih; if (o.tarih > m.son) { m.son = o.tarih; m.ad = o.musteri.ad || m.ad; m.tel = o.musteri.tel || m.tel; m.il = (o.teslimat || {}).il || m.il; }
    (o.kalemler || []).forEach((x) => { const s = String(x.anahtar || x.slug || '').split('|')[0]; if (s && !m.urunler.includes(s) && m.urunler.length < 80) m.urunler.push(s); });
  }
  await env.SIPARIS.put('pz:musteri', JSON.stringify({ t: Date.now(), M }));
  return M;
}
// İzinler: üyelikte bülten / SMS onayı, ödeme sayfası ve altbilgi aboneliği ("abone:<e-posta>"), SMS aboneliği ("abone-sms:<tel>")
export async function izinler(env, e, tel) {
  const u = await env.SIPARIS.get('uye:' + ep(e), 'json'), abone = !!(await env.SIPARIS.get('abone:' + ep(e)));
  const t = String(tel || (u && u.tel) || '').replace(/\D/g, '').slice(-10);
  return { uye: !!u, eposta: u ? u.bulten === true || abone : abone, sms: (u && u.sms_izin === true) || (t.length === 10 && !!(await env.SIPARIS.get('abone-sms:' + t))) };
}
function kuralUyar(k, m, iz, BASE, K) {
  const n = Date.now(), d = (x) => (x ? Math.floor((n - Date.parse(x)) / GUN) : null), v = k.deger;
  const sayi = (x) => { const a = +String(v).replace(',', '.'); if (x == null) return false; return k.op === 'gte' ? x >= a : k.op === 'lte' ? x <= a : k.op === 'eq' ? x === a : false; };
  switch (k.alan) {
    case 'siparis_sayisi': return sayi(m ? m.n : 0);
    case 'toplam_harcama': return sayi(m ? m.harcama : 0);
    case 'ortalama_sepet': return sayi(m && m.n ? m.harcama / m.n : 0);
    case 'son_siparis_gun': return m ? sayi(d(m.son)) : false;
    case 'ilk_siparis_gun': return m ? sayi(d(m.ilk)) : false;
    case 'il': { const a = String(v || '').toLocaleLowerCase('tr'), b = String((m && m.il) || '').toLocaleLowerCase('tr'); return k.op === 'neq' ? a !== b : a === b; }
    case 'urun_aldi': { const var_ = !!m && m.urunler.includes(v); return k.op === 'neq' ? !var_ : var_; }
    case 'kategori_aldi': { const var_ = !!m && m.urunler.some((s) => { const u = urunDisa(s, BASE, K); return u && (u.category === v || (u.subcategories || []).includes(v)); }); return k.op === 'neq' ? !var_ : var_; }
    case 'uye': return (k.op === 'neq') !== !!iz.uye;
    case 'eposta_izni': return (k.op === 'neq') !== !!iz.eposta;
    case 'sms_izni': return (k.op === 'neq') !== !!iz.sms;
  }
  return false;
}
export async function segmentler(env) { return ((await env.SIPARIS.get('segmentler', 'json')) || []).filter((s) => s && s.id); }
const izinGerek = (s) => (s.kurallar || []).some((k) => ['uye', 'eposta_izni', 'sms_izni'].includes(k.alan));
async function uyarMi(env, s, m, e, BASE, K) {
  const iz = izinGerek(s) ? await izinler(env, e, m && m.tel) : {};
  const R = (s.kurallar || []).map((k) => kuralUyar(k, m, iz, BASE, K)); if (!R.length) return true;
  return s.eslesme === 'herhangi' ? R.some(Boolean) : R.every(Boolean);
}
// Segment üyeleri (sipariş vermiş müşteriler + kurallar izin/üyelik ise üyeler ve aboneler)
export async function segmentUyeleri(env, s, BASE) {
  const M = await musteriTablosu(env), K = await katalogOku(env), L = [];
  const adaylar = new Set(Object.keys(M));
  if (izinGerek(s) && !(s.kurallar || []).some((k) => ['siparis_sayisi', 'toplam_harcama', 'ortalama_sepet', 'son_siparis_gun', 'ilk_siparis_gun', 'urun_aldi', 'kategori_aldi'].includes(k.alan) && k.op !== 'neq' && !(k.alan === 'siparis_sayisi' && (k.op === 'lte' || (k.op === 'eq' && +k.deger === 0))))) {
    let c; do { const r = await env.SIPARIS.list({ prefix: 'uye:', cursor: c }); r.keys.forEach((x) => adaylar.add(x.name.slice(4))); c = r.list_complete ? null : r.cursor; } while (c);
    c = undefined; do { const r = await env.SIPARIS.list({ prefix: 'abone:', cursor: c }); r.keys.forEach((x) => adaylar.add(x.name.slice(6))); c = r.list_complete ? null : r.cursor; } while (c);
  }
  for (const e of adaylar) { if (L.length >= 20000) break; const m = M[e] || null; if (await uyarMi(env, s, m, e, BASE, K)) L.push(m || { eposta: e, ad: '', tel: '', il: '', n: 0, harcama: 0, ilk: null, son: null, urunler: [] }); }
  return L;
}
// Kampanya / kupon için: bu e-posta seçilen segmentlerden birinde mi?
export async function segmentteMi(env, ids, eposta, BASE) {
  const e = ep(eposta); if (!e || !ids || !ids.length) return false;
  const S = (await segmentler(env)).filter((s) => ids.includes(s.id)); if (!S.length) return false;
  const M = await musteriTablosu(env), K = await katalogOku(env);
  for (const s of S) if (await uyarMi(env, s, M[e] || null, e, BASE, K)) return true;
  return false;
}

// Panel: GET/POST /segments, GET/PATCH/DELETE /segments/:id, GET /segments/:id/members, POST /segments/preview
function al(v, eski) {
  const s = { ...(eski || {}) };
  if (v.name != null) s.ad = temiz(v.name, 80); if (v.description != null) s.aciklama = temiz(v.description, 200);
  if (v.match != null) s.eslesme = v.match === 'herhangi' ? 'herhangi' : 'hepsi';
  if (Array.isArray(v.rules)) s.kurallar = v.rules.slice(0, 12).map((k) => ({ alan: ALANLAR[k.field] ? k.field : null, op: ['gte', 'lte', 'eq', 'neq'].includes(k.op) ? k.op : 'eq', deger: temiz(k.value, 120) })).filter((k) => k.alan);
  if (!s.ad) return { hata: 'Segment adını yazın.' };
  if (!s.kurallar || !s.kurallar.length) return { hata: 'En az bir kural ekleyin.' };
  s.eslesme = s.eslesme || 'hepsi';
  return { s };
}
const disa = (s, n) => ({ id: s.id, name: s.ad, description: s.aciklama || '', match: s.eslesme, rules: (s.kurallar || []).map((k) => ({ field: k.alan, op: k.op, value: k.deger })), created_at: s.olusturma || null, count: n ?? null });
const uyeDisa = (m) => ({ email: m.eposta, name: m.ad, phone: m.tel, city: m.il, orders: m.n, spent: m.harcama, first_order: m.ilk, last_order: m.son });
export async function segmentApi(req, env, p, j, BASE) {
  if (!/^\/segments(\/|$)/.test(p)) return null;
  const L = await segmentler(env); let v = {};
  if (['POST', 'PATCH'].includes(req.method)) { try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); } }
  if (p === '/segments' && req.method === 'GET') { const say = new URL(req.url).searchParams.get('counts') === '1'; const N = say ? await Promise.all(L.map((s) => segmentUyeleri(env, s, BASE).then((x) => x.length))) : []; return j({ data: L.map((s, i) => disa(s, say ? N[i] : null)), fields: ALANLAR }); }
  if (p === '/segments/preview' && req.method === 'POST') { const r = al({ name: 'önizleme', ...v }); if (r.hata) return j({ hata: r.hata }, 422); const U = await segmentUyeleri(env, r.s, BASE); return j({ data: { count: U.length, sample: U.slice(0, 20).map(uyeDisa) } }); }
  if (p === '/segments' && req.method === 'POST') { const r = al(v); if (r.hata) return j({ hata: r.hata }, 422); r.s.id = 'S' + Date.now().toString(36).toUpperCase(); r.s.olusturma = new Date().toISOString(); L.push(r.s); await env.SIPARIS.put('segmentler', JSON.stringify(L.slice(-100))); return j({ data: disa(r.s) }, 201); }
  const m = p.match(/^\/segments\/([A-Za-z0-9]{2,20})(\/members)?$/); if (!m) return j({ hata: 'uç nokta bulunamadı' }, 404);
  const i = L.findIndex((s) => s.id === m[1]); if (i < 0) return j({ hata: 'Segment bulunamadı.' }, 404);
  if (m[2] && req.method === 'GET') { const U = await segmentUyeleri(env, L[i], BASE); return j({ data: U.map(uyeDisa) }); }
  if (req.method === 'GET') return j({ data: disa(L[i]) });
  if (req.method === 'PATCH') { const r = al(v, L[i]); if (r.hata) return j({ hata: r.hata }, 422); L[i] = r.s; await env.SIPARIS.put('segmentler', JSON.stringify(L)); return j({ data: disa(r.s) }); }
  if (req.method === 'DELETE') { L.splice(i, 1); await env.SIPARIS.put('segmentler', JSON.stringify(L)); return j({ data: { silindi: m[1] } }); }
  return j({ hata: 'yöntem' }, 405);
}
