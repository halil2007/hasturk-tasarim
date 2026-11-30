// Uygulamalar (2. grup): Adede göre indirim (anahtar), Ürün soru-cevap, Arkadaşını getir, Bayi / toptan fiyat.
// KV: "app:adet" { aktif }  — kapalıyken "adede göre" kampanyalar uygulanmaz (kampanya.js)
//     "app:soru" { aktif, alanlar:{ ad, eposta, tel: 'zorunlu'|'istege'|'gizli' }, bildir }, "soru:<id>", "soru-liste" [id], "soru-u:<slug>" [yayındaki]
//     "app:davet" { aktif, gelen:{ tur:'yuzde'|'tutar', deger, min }, getiren:{ tur:'tutar'|'yuzde', deger } }, "davet-e:<eposta>" KOD,
//        davet kodu bir "genel" kupondur: "kupon:<KOD>" { genel, davet:<eposta> } (indirim/limitler cuzdan.js'te), "davet-log" [..]
//     "app:bayi" { aktif, birlesir, basvuru, seviyeler:[{ id, ad, oran, min }] }, "bayi-liste" [{ eposta, firma, ad, tel, il, seviye, t }],
//        "bayi-basvuru" [{ id, ..., durum }], "bayi-fiyat" { <seviye>: { <slug|varyant ya da slug>: fiyat } }
import { epostaOlay } from './eposta.js';
import { cuzdan, cuzdanHareket, kalanOran } from './cuzdan.js';
import { uyeOturum } from './uye-api.js';
import { ipAgi } from './canli.js';
import { guvenliMetin } from './temizlik.js';

const SITE = 'https://tohumexpress.com';
const ep = (e) => String(e || '').trim().toLowerCase();
const yuv = (n) => Math.round((+n || 0) * 100) / 100;
const metin = (x, n) => guvenliMetin(x, n);
const metinCok = (x, n) => guvenliMetin(x, n, true);
const EPOSTA = /^[^\s@<>"'`,;()]+@[^\s@<>"'`,;()]+\.[a-zA-Z]{2,}$/;
const kimlik = () => Date.now().toString(36) + crypto.randomUUID().replace(/-/g, '').slice(0, 6);
async function hiz(env, req, ad, n, sn = 3600) { const k = ad + ':' + ipAgi(req), s = +(await env.SIPARIS.get(k)) || 0; if (s >= n) return false; await env.SIPARIS.put(k, String(s + 1), { expirationTtl: sn }); return true; }

export const VAR = {
  adet: { aktif: true },
  soru: { aktif: false, alanlar: { ad: 'zorunlu', eposta: 'zorunlu', tel: 'istege' }, bildir: true },
  davet: { aktif: false, gelen: { tur: 'yuzde', deger: 10, min: 0 }, getiren: { tur: 'tutar', deger: 50 } },
  bayi: { aktif: false, birlesir: false, basvuru: true, seviyeler: [{ id: 'bayi', ad: 'Bayi', oran: 15, min: 0 }, { id: 'toptan', ad: 'Toptan', oran: 10, min: 0 }] },
};
const C = new Map();
export async function appAyar(env, k, taze) {
  const c = C.get(k); if (!taze && c && Date.now() - c.t < 30e3) return c.v;
  let v = {}; try { v = (await env.SIPARIS.get('app:' + k, 'json')) || {}; } catch (e) {}
  const r = { ...VAR[k], ...v }; if (k === 'soru') r.alanlar = { ...VAR.soru.alanlar, ...(v.alanlar || {}) }; if (k === 'davet') { r.gelen = { ...VAR.davet.gelen, ...(v.gelen || {}) }; r.getiren = { ...VAR.davet.getiren, ...(v.getiren || {}) }; }
  C.set(k, { t: Date.now(), v: r }); return r;
}
async function appYaz(env, k, v) { await env.SIPARIS.put('app:' + k, JSON.stringify(v)); C.delete(k); return appAyar(env, k, true); }
export async function uyg2Durum(env) { const [a, s, d, b] = await Promise.all(['adet', 'soru', 'davet', 'bayi'].map((k) => appAyar(env, k))); return { adet: !!a.aktif, soru: !!s.aktif, davet: !!d.aktif, bayi: !!b.aktif }; }

// ================= Ürün soru-cevap =================
const soruDisa = (q) => ({ ad: q.ad ? String(q.ad).trim().split(/\s+/).map((x, i) => (i ? x[0] + '.' : x)).join(' ') : 'Müşteri', soru: q.soru, cevap: q.cevap, t: q.t, ct: q.ct || null });
async function soruYayinYaz(env, slug) {
  const L = (await env.SIPARIS.get('soru-liste', 'json')) || [], Y = [];
  for (const id of L) { const q = await env.SIPARIS.get('soru:' + id, 'json'); if (q && q.slug === slug && q.durum === 'yayinda' && q.cevap) Y.push(soruDisa(q)); if (Y.length >= 50) break; }
  await env.SIPARIS.put('soru-u:' + slug, JSON.stringify(Y));
}
async function soruPublic(req, env, j, url, K) {
  const A = await appAyar(env, 'soru');
  if (req.method === 'GET') { const u = String(url.searchParams.get('u') || '').split('|')[0].slice(0, 160); if (!A.aktif) return j({ aktif: false });
    return j({ aktif: true, alanlar: A.alanlar, liste: u ? (await env.SIPARIS.get('soru-u:' + u, 'json')) || [] : [] }); }
  if (req.method !== 'POST') return j({ hata: 'yöntem' }, 405);
  if (!A.aktif) return j({ hata: 'Soru gönderimi şu an kapalı.' }, 403);
  let v; try { v = JSON.parse((await req.text()).slice(0, 6000)); } catch (e) { return j({ hata: 'biçim' }, 400); }
  if (v.web) return j({ ok: true }); // bal tuzağı
  const slug = metin(v.u, 160).split('|')[0], soru = metinCok(v.soru, 1000).trim();
  if (!slug || !K || !K[slug]) return j({ hata: 'Ürün bulunamadı.' }, 404);
  if (soru.length < 8) return j({ hata: 'Lütfen sorunuzu biraz daha ayrıntılı yazın.' }, 422);
  const q = { id: kimlik(), slug, urun_ad: K[slug].ad || slug, soru, t: new Date().toISOString(), durum: 'bekliyor' };
  for (const [k, ad] of [['ad', 'Ad soyad'], ['eposta', 'E-posta'], ['tel', 'Telefon']]) { const kural = A.alanlar[k]; if (kural === 'gizli') continue;
    let x = k === 'tel' ? metin(v.tel, 20).replace(/[^\d+]/g, '') : k === 'eposta' ? metin(v.eposta, 160).toLowerCase() : metin(v.ad, 80);
    if (!x && kural === 'zorunlu') return j({ hata: ad + ' alanını doldurun.' }, 422);
    if (x && k === 'eposta' && !EPOSTA.test(x)) return j({ hata: 'Geçerli bir e-posta adresi yazın.' }, 422);
    if (x && k === 'tel' && x.replace(/\D/g, '').length < 10) return j({ hata: 'Geçerli bir telefon numarası yazın.' }, 422);
    if (x) q[k] = x; }
  if ((q.eposta || q.tel) && v.onay !== true) return j({ hata: 'İletişim bilgilerinizin sorunuzu yanıtlamak için kullanılmasını onaylayın.' }, 422);
  if (!(await hiz(env, req, 'soru-ip', 8))) return j({ hata: 'Kısa sürede çok fazla soru gönderildi. Lütfen biraz sonra tekrar deneyin.' }, 429);
  await env.SIPARIS.put('soru:' + q.id, JSON.stringify(q));
  const L = (await env.SIPARIS.get('soru-liste', 'json')) || []; L.unshift(q.id); await env.SIPARIS.put('soru-liste', JSON.stringify(L.slice(0, 3000)));
  if (A.bildir) try { await epostaOlay(env, 'soru_yeni', q); } catch (e) {}
  return j({ ok: true });
}
async function soruPanel(req, env, p, j) {
  if (p === '/apps/qa' && req.method === 'GET') { const L = (await env.SIPARIS.get('soru-liste', 'json')) || [];
    const Q = (await Promise.all(L.slice(0, 500).map((id) => env.SIPARIS.get('soru:' + id, 'json')))).filter(Boolean); return j({ data: { ayar: await appAyar(env, 'soru', true), liste: Q } }); }
  let v = {}; if (['PUT', 'PATCH'].includes(req.method)) { try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); } }
  if (p === '/apps/qa' && req.method === 'PUT') { const A = await appAyar(env, 'soru', true), Y = { aktif: A.aktif, alanlar: { ...A.alanlar }, bildir: A.bildir };
    if (v.aktif !== undefined) Y.aktif = !!v.aktif; if (v.bildir !== undefined) Y.bildir = !!v.bildir;
    if (v.alanlar) for (const k of ['ad', 'eposta', 'tel']) if (['zorunlu', 'istege', 'gizli'].includes(v.alanlar[k])) Y.alanlar[k] = v.alanlar[k];
    if (Y.alanlar.eposta === 'gizli' && Y.alanlar.tel === 'gizli') return j({ hata: 'Yanıtı iletebilmek için e-posta ya da telefondan en az biri alınmalı.' }, 422);
    return j({ data: await appYaz(env, 'soru', Y) }); }
  const m = p.match(/^\/apps\/qa\/([a-z0-9]{6,24})$/); if (!m) return j({ hata: 'uç nokta bulunamadı' }, 404);
  const k = 'soru:' + m[1], q = await env.SIPARIS.get(k, 'json'); if (!q) return j({ hata: 'Soru bulunamadı.' }, 404);
  if (req.method === 'DELETE') { await env.SIPARIS.delete(k); const L = ((await env.SIPARIS.get('soru-liste', 'json')) || []).filter((x) => x !== m[1]); await env.SIPARIS.put('soru-liste', JSON.stringify(L)); await soruYayinYaz(env, q.slug); return j({ data: { silindi: true } }); }
  if (req.method !== 'PATCH') return j({ hata: 'yöntem' }, 405);
  const ilkCevap = v.cevap && !q.cevap;
  if (v.cevap !== undefined) { q.cevap = metinCok(v.cevap, 2000).trim(); q.ct = new Date().toISOString(); if (q.cevap && q.durum === 'bekliyor') q.durum = 'yayinda'; }
  if (['yayinda', 'gizli', 'bekliyor'].includes(v.durum)) q.durum = v.durum;
  if (q.durum === 'yayinda' && !q.cevap) return j({ hata: 'Yayınlamadan önce yanıt yazın.' }, 422);
  await env.SIPARIS.put(k, JSON.stringify(q)); await soruYayinYaz(env, q.slug);
  let bildirim = null; if ((ilkCevap || v.tekrar_bildir) && q.cevap && q.eposta) { try { await epostaOlay(env, 'soru_cevap', { ...q, eposta: q.eposta }); bildirim = 'eposta'; } catch (e) {} }
  return j({ data: { ...q, bildirim } });
}

// ================= Arkadaşını getir =================
const KOD_H = 'ABCDEFGHJKLMNPRSTUVYZ23456789';
async function davetKodu(env, e, ad) {
  const v = await env.SIPARIS.get('davet-e:' + e); if (v) return v;
  const on = String(ad || e).normalize('NFKD').replace(/[^A-Za-z]/g, '').toUpperCase().slice(0, 5) || 'DAVET'; let kod;
  do { kod = on + '-' + Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => KOD_H[b % KOD_H.length]).join(''); } while (await env.SIPARIS.get('kupon:' + kod));
  await env.SIPARIS.put('kupon:' + kod, JSON.stringify({ kod, genel: true, davet: e, aktif: true, kisi_basi: true, tip: 'yuzde', deger: 10, kullanim: 0, olusturma: new Date().toISOString(), aciklama: 'Davet kodu' }));
  await env.SIPARIS.put('davet-e:' + e, kod); return kod;
}
// cuzdan.js › genelKuponDogrula: davet kodu kuralları (ayar her zaman güncel değerden okunur)
export async function davetKontrol(env, k, e, ara) {
  const A = await appAyar(env, 'davet'); if (!A.aktif) return { hata: 'Davet programı şu an kapalı.' };
  if (!e) return { hata: 'Davet kodunu kullanmak için önce e-posta adresinizi yazın.' };
  if (e === ep(k.davet)) return { hata: 'Kendi davet kodunuzu kullanamazsınız.' };
  const L = (await env.SIPARIS.get('musteri-sip:' + e, 'json')) || []; if (L.length) return { hata: 'Davet kodu yalnız ilk siparişte geçerlidir.' };
  if (ara != null && +A.gelen.min > 0 && ara < +A.gelen.min) return { hata: 'Davet indirimi ' + yuv(A.gelen.min).toLocaleString('tr-TR') + ' TL ve üzeri alışverişte geçerli.' };
  return { k: { ...k, tip: A.gelen.tur === 'tutar' ? 'tutar' : 'yuzde', deger: +A.gelen.deger || 0, min_tutar: +A.gelen.min || 0, limit: 0, son: null, baslangic: null, aktif: true, kisi_basi: true } };
}
async function davetLog(env, x) { const L = (await env.SIPARIS.get('davet-log', 'json')) || []; L.unshift({ t: new Date().toISOString(), ...x }); await env.SIPARIS.put('davet-log', JSON.stringify(L.slice(0, 1000))); }
// Teslimde: davet kodlu ilk siparişte getirene ödül (cuzdan.js › teslimSonrasi)
export async function davetOdul(env, o) {
  try {
    if (!o.kupon) return; const k = await env.SIPARIS.get('kupon:' + o.kupon, 'json'); if (!k || !k.davet) return;
    const A = await appAyar(env, 'davet'), e = ep(k.davet), ref = 'davet:' + o.no; if ((await cuzdan(env, e)).hareket.some((h) => h.ref === ref)) return;
    const taban = Math.max(0, (+o.ara_toplam || 0) - (+o.indirim || 0) - (+o.puan_kullanilan || 0)) * kalanOran(o);
    const tutar = yuv(A.getiren.tur === 'yuzde' ? taban * (+A.getiren.deger || 0) / 100 : +A.getiren.deger || 0); if (!(tutar > 0) || !(taban > 0)) return;
    const c = await cuzdanHareket(env, e, tutar, 'Davet ödülü (arkadaşınızın siparişi ' + o.no + ')', ref);
    if (c) { await davetLog(env, { no: o.no, getiren: e, kod: k.kod, odul: tutar, olay: 'odul' }); try { await epostaOlay(env, 'puan', { tip: 'davet', eposta: e, ad: '', no: o.no, tutar, bakiye: c.bakiye }); } catch (x) {} }
  } catch (e) {}
}
// İptal/iadede: davet ödülü geri alınır (sipariş tamamen iptal/iade edilirse)
export async function davetGeriAl(env, o) {
  try {
    if (!o.kupon || !(['iptal', 'iade'].includes(o.durum) || kalanOran(o) === 0)) return; const k = await env.SIPARIS.get('kupon:' + o.kupon, 'json'); if (!k || !k.davet) return;
    const e = ep(k.davet), c0 = await cuzdan(env, e), h = c0.hareket.find((x) => x.ref === 'davet:' + o.no); if (!h || c0.hareket.some((x) => x.ref === 'davet-geri:' + o.no)) return;
    const d = yuv(Math.min(h.tutar, Math.max(0, c0.bakiye)));
    if (d > 0) await cuzdanHareket(env, e, -d, 'Sipariş ' + o.no + ' iptal/iade: davet ödülü geri alındı', 'davet-geri:' + o.no);
    await davetLog(env, { no: o.no, getiren: e, kod: k.kod, odul: -d, olay: 'geri' });
  } catch (e) {}
}
async function davetUye(req, env, j) {
  const A = await appAyar(env, 'davet'), u = await uyeOturum(req, env); if (!u) return j({ hata: 'Giriş yapın.' }, 401);
  if (!A.aktif) return j({ aktif: false });
  const e = ep(u.eposta), kod = await davetKodu(env, e, u.ad), L = ((await env.SIPARIS.get('davet-log', 'json')) || []).filter((x) => x.getiren === e);
  return j({ aktif: true, kod, link: SITE + '/?davet=' + encodeURIComponent(kod), gelen: A.gelen, getiren: A.getiren, sayi: L.filter((x) => x.olay === 'odul').length, kazanc: yuv(L.reduce((t, x) => t + (+x.odul || 0), 0)) });
}
async function davetPanel(req, env, p, j) {
  if (p === '/apps/referral' && req.method === 'GET') return j({ data: { ayar: await appAyar(env, 'davet', true), log: ((await env.SIPARIS.get('davet-log', 'json')) || []).slice(0, 200) } });
  if (p === '/apps/referral' && req.method === 'PUT') { let v = {}; try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); }
    const A = await appAyar(env, 'davet', true), Y = { aktif: A.aktif, gelen: { ...A.gelen }, getiren: { ...A.getiren } }, n = (x) => +String(x ?? '').replace(',', '.') || 0;
    if (v.aktif !== undefined) Y.aktif = !!v.aktif;
    if (v.gelen) { Y.gelen.tur = v.gelen.tur === 'tutar' ? 'tutar' : 'yuzde'; Y.gelen.deger = Math.max(0, n(v.gelen.deger)); Y.gelen.min = Math.max(0, n(v.gelen.min)); }
    if (v.getiren) { Y.getiren.tur = v.getiren.tur === 'yuzde' ? 'yuzde' : 'tutar'; Y.getiren.deger = Math.max(0, n(v.getiren.deger)); }
    if (Y.gelen.tur === 'yuzde' && Y.gelen.deger > 50) return j({ hata: 'Arkadaşa indirim en çok %50 olabilir.' }, 422);
    if (Y.getiren.tur === 'yuzde' && Y.getiren.deger > 50) return j({ hata: 'Getiren ödülü en çok %50 olabilir.' }, 422);
    if (Y.aktif && !(Y.gelen.deger > 0) && !(Y.getiren.deger > 0)) return j({ hata: 'Arkadaş indirimi ya da getiren ödülünden en az birini girin.' }, 422);
    return j({ data: await appYaz(env, 'davet', Y) }); }
  return j({ hata: 'uç nokta bulunamadı' }, 404);
}

// ================= Bayi / toptan fiyat =================
export async function bayiBul(env, eposta) { const e = ep(eposta); if (!e) return null; const A = await appAyar(env, 'bayi'); if (!A.aktif) return null;
  const b = ((await env.SIPARIS.get('bayi-liste', 'json')) || []).find((x) => x.eposta === e); if (!b) return null; const s = (A.seviyeler || []).find((x) => x.id === b.seviye); return s ? { ...b, sv: s, birlesir: !!A.birlesir } : null; }
// kampanya.js › kampanyaHesapla: giriş yapmış bayiye indirim satırı (ürüne özel fiyat ya da seviye oranı)
export async function bayiHesap(env, uye, kalemler, ara) {
  if (!uye || !uye.eposta) return null; const b = await bayiBul(env, uye.eposta); if (!b) return null;
  const F = ((await env.SIPARIS.get('bayi-fiyat', 'json')) || {})[b.seviye] || {}; let tutar = 0;
  for (const x of kalemler) { const an = String(x.anahtar).split('~')[0], sl = an.split('|')[0], oz = F[an] ?? F[sl];
    tutar += oz != null && +oz >= 0 && +oz < x.birim ? (x.birim - +oz) * x.adet : x.birim * x.adet * (+b.sv.oran || 0) / 100; }
  tutar = yuv(Math.min(tutar, ara)); const min = +b.sv.min || 0;
  return { id: 'bayi', baslik: b.sv.ad + ' fiyatı', tutar, kargo: false, birlesir: b.birlesir, kod: null, bayi: true, hata: min && ara < min ? `${b.sv.ad} siparişlerinde en az sipariş tutarı ${yuv(min).toLocaleString('tr-TR')} TL'dir.` : null };
}
async function bayiPublic(req, env, j, p) {
  const A = await appAyar(env, 'bayi');
  if (p === '/api/bayi' && req.method === 'GET') { if (!A.aktif) return j({ aktif: false }); const u = await uyeOturum(req, env), b = u ? await bayiBul(env, u.eposta) : null;
    if (!b) return j({ aktif: true, bayi: false, basvuru: !!A.basvuru });
    return j({ aktif: true, bayi: true, seviye: b.sv.ad, oran: +b.sv.oran || 0, min: +b.sv.min || 0, birlesir: !!A.birlesir, fiyat: ((await env.SIPARIS.get('bayi-fiyat', 'json')) || {})[b.seviye] || {} }); }
  if (p === '/api/bayi/basvuru' && req.method === 'POST') {
    if (!A.aktif || !A.basvuru) return j({ hata: 'Bayi başvurusu şu an kapalı.' }, 403);
    let v; try { v = JSON.parse((await req.text()).slice(0, 6000)); } catch (e) { return j({ hata: 'biçim' }, 400); } if (v.web) return j({ ok: true });
    const b = { id: kimlik(), firma: metin(v.firma, 160), ad: metin(v.ad, 80), eposta: metin(v.eposta, 160).toLowerCase(), tel: metin(v.tel, 20).replace(/[^\d+]/g, ''), il: metin(v.il, 40), vkn: metin(v.vkn, 11).replace(/\D/g, ''), not: metinCok(v.not, 1000), t: new Date().toISOString(), durum: 'bekliyor' };
    if (b.firma.length < 2 || b.ad.length < 3) return j({ hata: 'Firma ve yetkili adını yazın.' }, 422);
    if (!EPOSTA.test(b.eposta)) return j({ hata: 'Geçerli bir e-posta adresi yazın.' }, 422);
    if (b.tel.replace(/\D/g, '').length < 10) return j({ hata: 'Geçerli bir telefon numarası yazın.' }, 422);
    if (v.onay !== true) return j({ hata: 'Başvurunuzu değerlendirebilmemiz için aydınlatma metnini onaylayın.' }, 422);
    if (!(await hiz(env, req, 'bayi-ip', 4))) return j({ hata: 'Kısa sürede çok fazla başvuru yapıldı. Lütfen daha sonra tekrar deneyin.' }, 429);
    const L = (await env.SIPARIS.get('bayi-basvuru', 'json')) || []; if (L.some((x) => x.eposta === b.eposta && x.durum === 'bekliyor')) return j({ ok: true, zaten: true });
    L.unshift(b); await env.SIPARIS.put('bayi-basvuru', JSON.stringify(L.slice(0, 1000))); try { await epostaOlay(env, 'bayi_basvuru', b); } catch (e) {}
    return j({ ok: true }); }
  return j({ hata: 'uç nokta bulunamadı' }, 404);
}
async function bayiPanel(req, env, p, j) {
  const g = async (k, d) => (await env.SIPARIS.get(k, 'json')) || d;
  if (p === '/apps/dealer' && req.method === 'GET') return j({ data: { ayar: await appAyar(env, 'bayi', true), liste: await g('bayi-liste', []), basvuru: await g('bayi-basvuru', []), fiyat: await g('bayi-fiyat', {}) } });
  let v = {}; if (['PUT', 'POST'].includes(req.method)) { try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); } }
  const n = (x) => +String(x ?? '').replace(',', '.') || 0;
  if (p === '/apps/dealer' && req.method === 'PUT') { const A = await appAyar(env, 'bayi', true), Y = { aktif: A.aktif, birlesir: A.birlesir, basvuru: A.basvuru, seviyeler: A.seviyeler };
    for (const k of ['aktif', 'birlesir', 'basvuru']) if (v[k] !== undefined) Y[k] = !!v[k];
    if (Array.isArray(v.seviyeler)) { const S = v.seviyeler.slice(0, 10).map((s, i) => ({ id: String(s.id || '').replace(/[^a-z0-9-]/g, '').slice(0, 24) || 's' + Date.now().toString(36) + i, ad: metin(s.ad, 40), oran: Math.max(0, Math.min(90, n(s.oran))), min: Math.max(0, n(s.min)) })).filter((s) => s.ad);
      if (!S.length) return j({ hata: 'En az bir fiyat seviyesi olmalı.' }, 422); Y.seviyeler = S; }
    return j({ data: await appYaz(env, 'bayi', Y) }); }
  if (p === '/apps/dealer/dealers' && req.method === 'PUT') { // { eposta, firma, ad, tel, il, seviye } ekle/güncelle; { eposta, sil:true } kaldır
    const L = await g('bayi-liste', []), e = metin(v.eposta, 160).toLowerCase(); if (!EPOSTA.test(e)) return j({ hata: 'Geçerli bir e-posta adresi yazın.' }, 422);
    const i = L.findIndex((x) => x.eposta === e);
    if (v.sil) { if (i >= 0) L.splice(i, 1); }
    else { const A = await appAyar(env, 'bayi'); if (!(A.seviyeler || []).some((s) => s.id === v.seviye)) return j({ hata: 'Fiyat seviyesi seçin.' }, 422);
      const b = { ...(i >= 0 ? L[i] : { t: new Date().toISOString() }), eposta: e, firma: metin(v.firma, 160), ad: metin(v.ad, 80), tel: metin(v.tel, 20).replace(/[^\d+]/g, ''), il: metin(v.il, 40), seviye: v.seviye };
      if (i >= 0) L[i] = b; else L.unshift(b);
      if (v.basvuru) { const B = await g('bayi-basvuru', []), x = B.find((y) => y.id === v.basvuru); if (x) { x.durum = 'onaylandi'; await env.SIPARIS.put('bayi-basvuru', JSON.stringify(B)); } }
      if (v.bildir && i < 0) { const s = A.seviyeler.find((z) => z.id === v.seviye); try { await epostaOlay(env, 'bayi_onay', { eposta: e, ad: b.ad, firma: b.firma, min: s ? s.min : 0 }); } catch (x) {} } }
    await env.SIPARIS.put('bayi-liste', JSON.stringify(L.slice(0, 5000))); return j({ data: L }); }
  if (p === '/apps/dealer/applications' && req.method === 'PUT') { const B = await g('bayi-basvuru', []), x = B.find((y) => y.id === v.id); if (!x) return j({ hata: 'Başvuru bulunamadı.' }, 404);
    if (v.sil) B.splice(B.indexOf(x), 1); else if (['bekliyor', 'reddedildi', 'onaylandi'].includes(v.durum)) x.durum = v.durum; await env.SIPARIS.put('bayi-basvuru', JSON.stringify(B)); return j({ data: B }); }
  if (p === '/apps/dealer/prices' && req.method === 'PUT') { // { seviye, anahtar, fiyat } (fiyat boş = kaldır)
    const F = await g('bayi-fiyat', {}), A = await appAyar(env, 'bayi'); if (!(A.seviyeler || []).some((s) => s.id === v.seviye)) return j({ hata: 'Fiyat seviyesi seçin.' }, 422);
    const an = metin(v.anahtar, 200); if (!an) return j({ hata: 'Ürün seçin.' }, 422); F[v.seviye] = F[v.seviye] || {};
    if (v.fiyat === '' || v.fiyat == null) delete F[v.seviye][an]; else { const f = n(v.fiyat); if (!(f > 0)) return j({ hata: 'Geçerli bir fiyat yazın.' }, 422); F[v.seviye][an] = yuv(f); }
    await env.SIPARIS.put('bayi-fiyat', JSON.stringify(F)); return j({ data: F }); }
  return j({ hata: 'uç nokta bulunamadı' }, 404);
}

// ================= Yönlendirme =================
// Herkese açık: /api/soru, /api/uye/davet, /api/bayi, /api/bayi/basvuru
export async function uyg2Public(req, env, p, j, url, K) {
  if (p === '/api/soru') return soruPublic(req, env, j, url, K);
  if (p === '/api/uye/davet') return davetUye(req, env, j);
  if (p === '/api/bayi' || p === '/api/bayi/basvuru') return bayiPublic(req, env, j, p);
  return null;
}
// Panel: /apps/qty-discount, /apps/qa…, /apps/referral, /apps/dealer…
export async function uyg2Panel(req, env, p, j) {
  if (p === '/apps/qty-discount') { if (req.method === 'GET') return j({ data: await appAyar(env, 'adet', true) }); if (req.method === 'PUT') { let v = {}; try { v = await req.json(); } catch (e) {} return j({ data: await appYaz(env, 'adet', { aktif: !!v.aktif }) }); } }
  if (p === '/apps/qa' || p.startsWith('/apps/qa/')) return soruPanel(req, env, p, j);
  if (p === '/apps/referral') return davetPanel(req, env, p, j);
  if (p === '/apps/dealer' || p.startsWith('/apps/dealer/')) return bayiPanel(req, env, p, j);
  return null;
}
