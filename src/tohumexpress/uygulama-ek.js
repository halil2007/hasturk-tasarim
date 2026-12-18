// Uygulamalar (2. grup): Adede göre indirim (anahtar), Ürün soru-cevap, Arkadaşını getir, Bayi / toptan fiyat.
// KV: "app:adet" { aktif }  — kapalıyken "adede göre" kampanyalar uygulanmaz (kampanya.js)
//     "app:soru" { aktif, alanlar:{ ad, eposta, tel: 'zorunlu'|'istege'|'gizli' }, bildir }, "soru:<id>", "soru-liste" [id], "soru-u:<slug>" [yayındaki]
//     "app:davet" { aktif, gelen:{ tur:'yuzde'|'tutar', deger, min }, getiren:{ tur:'tutar'|'yuzde', deger } }, "davet-e:<eposta>" KOD,
//        davet kodu bir "genel" kupondur: "kupon:<KOD>" { genel, davet:<eposta> } (indirim/limitler cuzdan.js'te), "davet-log" [..]
//     "app:bayi" { aktif, birlesir, basvuru, seviyeler:[{ id, ad, oran, min }] }, "bayi-liste" [{ eposta, firma, ad, tel, il, seviye, t }],
//        "bayi-basvuru" [{ id, ..., durum }], "bayi-fiyat" { <seviye>: { <slug|varyant ya da slug>: fiyat } }
import { epostaOlay, pazarlamaEpostasi, epostaDugme } from './eposta.js';
import { cuzdan, cuzdanHareket, kalanOran, kuponOlustur } from './cuzdan.js';
import { uyeOturum } from './uye-api.js';
import { ipAgi } from './canli.js';
import { guvenliMetin } from './temizlik.js';
import { smsGonder, smsAyar, smsHazir, numara } from './sms.js';
import { olayYay } from './yetki-api.js';

const SITE = 'https://tohumexpress.com';
const ep = (e) => String(e || '').trim().toLowerCase();
const yuv = (n) => Math.round((+n || 0) * 100) / 100;
const metin = (x, n) => guvenliMetin(x, n);
const metinCok = (x, n) => guvenliMetin(x, n, true);
const EPOSTA = /^[^\s@<>"'`,;()]+@[^\s@<>"'`,;()]+\.[a-zA-Z]{2,}$/;
const kimlik = () => Date.now().toString(36) + crypto.randomUUID().replace(/-/g, '').slice(0, 6);
async function hiz(env, req, ad, n, sn = 3600) { const k = ad + ':' + ipAgi(req), s = +(await env.SIPARIS.get(k)) || 0; if (s >= n) return false; await env.SIPARIS.put(k, String(s + 1), { expirationTtl: sn }); return true; }

export const VAR = {
  adet: { aktif: true, ozellik: { urun_sayfasi: true, tek_tik: true } },
  soru: { aktif: false, alanlar: { ad: 'zorunlu', eposta: 'zorunlu', tel: 'istege' }, bildir: true, ozel_alanlar: [], yerler: { urun_alt: true, urun_kisa: true, sss: false, hesabim: true }, sss: { baslik: 'Sıkça sorulan sorular', giris: 'Müşterilerimizin ürünlerimizle ilgili sorduğu sorular ve yanıtlarımız.', alt_link: true }, ozellik: { ozel_alan: true, bildir: true, eposta_yanit: true, sms_yanit: true, sms_bildir: true }, bildir_tel: [] },
  davet: { aktif: false, gelen: { tur: 'yuzde', deger: 10, min: 0 }, getiren: { tur: 'tutar', deger: 50, kupon_gun: 60 }, ilk_siparis: true, sinir: 0, bitis: null, getiren_siparis: false,
    metin: { baslik: 'Arkadaşını getir, mağaza puanı kazan', aciklama: '', paylasim: 'Tohum Express\'te ilk siparişinde {indirim} indirim için davet bağlantım: {link}' }, ozellik: { hesabim: true, whatsapp: true, otomatik_kod: true } },
  bayi: { aktif: false, birlesir: false, basvuru: true, seviyeler: [{ id: 'bayi', ad: 'Bayi', oran: 15, min: 0 }, { id: 'toptan', ad: 'Toptan', oran: 10, min: 0 }],
    sayfa: { baslik: 'Bayimiz olun', giris: 'Düzenli ve yüksek adetli alımlarınızda size özel bayi fiyatlarıyla çalışalım. Başvurunuzu inceleyip kısa sürede size dönüş yapıyoruz.', maddeler: ['Size özel bayi fiyatları', 'Öncelikli sipariş ve sevkiyat', 'Siparişlerinizi tek hesaptan takip', 'Ürün ve kullanım desteği'],
      alanlar: { il: 'zorunlu', vkn: 'istege', not: 'istege' }, ozel_alanlar: [], tesekkur: 'Başvurunuz bize ulaştı, teşekkür ederiz. İnceledikten sonra size e-postayla dönüş yapacağız.', alt_link: true, alt_link_ad: 'Bayilik' },
    ozellik: { basvuru: true, urun_fiyat: true, urun_sayfasi: true, hesabim: true, bayilik_sayfasi: true, cari: true, fiyat_listesi: true } },
};
const C = new Map();
export async function appAyar(env, k, taze) {
  const c = C.get(k); if (!taze && c && Date.now() - c.t < 30e3) return c.v;
  let v = {}; try { v = (await env.SIPARIS.get('app:' + k, 'json')) || {}; } catch (e) {}
  const r = { ...VAR[k], ...v }; r.ozellik = { ...(VAR[k].ozellik || {}), ...(v.ozellik || {}) };
  if (k === 'soru') { r.alanlar = { ...VAR.soru.alanlar, ...(v.alanlar || {}) }; r.yerler = { ...VAR.soru.yerler, ...(v.yerler || {}) }; r.sss = { ...VAR.soru.sss, ...(v.sss || {}) }; }
  if (k === 'davet') { r.gelen = { ...VAR.davet.gelen, ...(v.gelen || {}) }; r.getiren = { ...VAR.davet.getiren, ...(v.getiren || {}) }; r.metin = { ...VAR.davet.metin, ...(v.metin || {}) }; }
  if (k === 'bayi') { r.sayfa = { ...VAR.bayi.sayfa, ...(v.sayfa || {}) }; r.sayfa.alanlar = { ...VAR.bayi.sayfa.alanlar, ...((v.sayfa || {}).alanlar || {}) }; }
  C.set(k, { t: Date.now(), v: r }); return r;
}
async function appYaz(env, k, v) { let eski = {}; try { eski = (await env.SIPARIS.get('app:' + k, 'json')) || {}; } catch (e) {} await env.SIPARIS.put('app:' + k, JSON.stringify({ ...eski, ...v })); C.delete(k); return appAyar(env, k, true); } // kurulum bilgisi (kurulu, ozellik) korunur
const acik = (A, o) => !!A.aktif && (A.ozellik || {})[o] !== false;
export async function adetAyar(env) { const A = await appAyar(env, 'adet'); return { goster: acik(A, 'urun_sayfasi'), tek: A.ozellik.tek_tik !== false }; }
export async function uyg2Durum(env) { const [a, s, d, b] = await Promise.all(['adet', 'soru', 'davet', 'bayi'].map((k) => appAyar(env, k))); return { adet: !!a.aktif, soru: !!s.aktif, davet: !!d.aktif, bayi: !!b.aktif }; }

// ================= Özel form alanları (soru-cevap, bayi başvurusu) =================
const ALAN_TUR = ['metin', 'uzun', 'secim', 'onay', 'tarih', 'sayi'];
export function alanlarAl(L) { return (Array.isArray(L) ? L : []).slice(0, 12).map((x, i) => ({ id: String(x.id || '').replace(/[^a-z0-9]/gi, '').slice(0, 16) || 'a' + Date.now().toString(36) + i, ad: metin(x.ad, 80), tur: ALAN_TUR.includes(x.tur) ? x.tur : 'metin',
  secenekler: (Array.isArray(x.secenekler) ? x.secenekler : String(x.secenekler || '').split(/\n|,/)).map((y) => metin(y, 60)).filter(Boolean).slice(0, 30), zorunlu: !!x.zorunlu, ipucu: metin(x.ipucu, 120) })).filter((x) => x.ad && (x.tur !== 'secim' || x.secenekler.length)); }
export function alanDegerleri(L, v) { const o = {}; v = v && typeof v === 'object' ? v : {};
  for (const a of L || []) { let x = v[a.id]; if (a.tur === 'onay') x = x === true; else x = a.tur === 'uzun' ? metinCok(x, 1000).trim() : metin(x, 200);
    if (a.tur === 'secim' && x && !a.secenekler.includes(x)) return { hata: a.ad + ': listeden seçin.' };
    if (a.tur === 'sayi' && x && !/^-?\d+([.,]\d+)?$/.test(x)) return { hata: a.ad + ': sayı girin.' };
    if (a.tur === 'tarih' && x && !/^\d{4}-\d{2}-\d{2}$/.test(x)) return { hata: a.ad + ': tarih seçin.' };
    if (a.zorunlu && !x) return { hata: a.ad + (a.tur === 'onay' ? ' kutusunu işaretleyin.' : ' alanını doldurun.') };
    if (x) o[a.ad] = a.tur === 'onay' ? 'Evet' : x; }
  return { ozel: o }; }

// ================= Ürün soru-cevap =================
const soruDisa = (q) => ({ ad: q.ad ? String(q.ad).trim().split(/\s+/).map((x, i) => (i ? x[0] + '.' : x)).join(' ') : 'Müşteri', soru: q.soru, cevap: q.cevap, t: q.t, ct: q.ct || null, sec: q.sec || null });
// "soru-s:<slug>" [id]: ürünün tüm soruları (yeni üstte). Yoksa genel listeden bir kez kurulur; böylece liste büyüse de
// yayın listesi yazılırken yalnız o ürünün kayıtları okunur (KV işlem sınırı).
async function soruIndeks(env, slug) { let I = await env.SIPARIS.get('soru-s:' + slug, 'json'); if (Array.isArray(I)) return I;
  const L = (await env.SIPARIS.get('soru-liste', 'json')) || []; I = [];
  for (let i = 0; i < Math.min(L.length, 800); i += 50) for (const q of (await Promise.all(L.slice(i, i + 50).map((id) => env.SIPARIS.get('soru:' + id, 'json'))))) if (q && q.slug === slug) I.push(q.id);
  await env.SIPARIS.put('soru-s:' + slug, JSON.stringify(I)); return I; }
async function soruIndeksDegis(env, slug, id, ekle) { const I = (await soruIndeks(env, slug)).filter((x) => x !== id); if (ekle) I.unshift(id); await env.SIPARIS.put('soru-s:' + slug, JSON.stringify(I.slice(0, 2000))); }
async function soruYayinYaz(env, slug) {
  const I = await soruIndeks(env, slug), Y = [];
  for (let i = 0; i < Math.min(I.length, 800) && Y.length < 700; i += 50) for (const q of (await Promise.all(I.slice(i, i + 50).map((id) => env.SIPARIS.get('soru:' + id, 'json'))))) if (q && q.slug === slug && q.durum === 'yayinda' && q.cevap && Y.length < 700) Y.push(soruDisa(q));
  await env.SIPARIS.put('soru-u:' + slug, JSON.stringify(Y));
}
async function soruPublic(req, env, j, url, K) {
  const A = await appAyar(env, 'soru');
  if (req.method === 'GET') { const u = String(url.searchParams.get('u') || '').split('|')[0].slice(0, 160); if (!A.aktif) return j({ aktif: false });
    return j({ aktif: true, yerler: A.yerler, sss_alt_link: !!(A.yerler.sss && A.sss.alt_link), sss_ad: A.sss.baslik, alanlar: A.alanlar, ozel_alanlar: A.ozellik.ozel_alan !== false ? A.ozel_alanlar || [] : [], liste: u ? (await env.SIPARIS.get('soru-u:' + u, 'json')) || [] : [] }); }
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
  if (A.ozellik.ozel_alan !== false && (A.ozel_alanlar || []).length) { const oz = alanDegerleri(A.ozel_alanlar, v.ozel); if (oz.hata) return j({ hata: oz.hata }, 422); if (Object.keys(oz.ozel).length) q.ozel = oz.ozel; }
  if ((q.eposta || q.tel) && v.onay !== true) return j({ hata: 'İletişim bilgilerinizin sorunuzu yanıtlamak için kullanılmasını onaylayın.' }, 422);
  if (!(await hiz(env, req, 'soru-ip', 8))) return j({ hata: 'Kısa sürede çok fazla soru gönderildi. Lütfen biraz sonra tekrar deneyin.' }, 429);
  await env.SIPARIS.put('soru:' + q.id, JSON.stringify(q));
  const L = (await env.SIPARIS.get('soru-liste', 'json')) || []; L.unshift(q.id); await env.SIPARIS.put('soru-liste', JSON.stringify(L.slice(0, 10000))); await soruIndeksDegis(env, slug, q.id, true);
  if (A.bildir && A.ozellik.bildir !== false) try { await epostaOlay(env, 'soru_yeni', q); } catch (e) {}
  try { await olayYay(env, null, 'question.created', soruApiDis(q)); } catch (e) {}
  if (A.ozellik.sms_bildir !== false && (A.bildir_tel || []).length) { // mağaza personeline: yeni soru var, panele gir
    const sa = await smsAyar(env), ad = q.urun_ad.length > 70 ? q.urun_ad.slice(0, 67) + '…' : q.urun_ad;
    for (const n of A.bildir_tel.slice(0, 5)) try { await smsGonder(env, n, `Tohum Express: Yeni ürün sorusu geldi. Ürün: ${ad}. Yanıtlamak için: ${SITE}/yonetim#soru-cevap`, 'soru_yeni', sa, '0', Infinity); } catch (e) {} }
  return j({ ok: true });
}
// Hesabım › Sorularım (üyenin e-postasıyla sorduğu sorular)
async function soruBenim(req, env, j) { const A = await appAyar(env, 'soru'); if (!A.aktif || !A.yerler.hesabim) return j({ aktif: false }); const u = await uyeOturum(req, env); if (!u) return j({ hata: 'Giriş yapın.' }, 401); if (u.dogrulandi === false) return j({ aktif: true, liste: [], dogrulanmadi: true });
  const e = ep(u.eposta), L = (await env.SIPARIS.get('soru-liste', 'json')) || [], Q = [];
  for (let i = 0; i < Math.min(L.length, 600) && Q.length < 50; i += 50) for (const q of (await Promise.all(L.slice(i, i + 50).map((id) => env.SIPARIS.get('soru:' + id, 'json')))).filter(Boolean)) if (q.eposta === e) Q.push({ slug: q.slug, urun_ad: q.urun_ad, soru: q.soru, cevap: q.durum === 'gizli' ? null : q.cevap || null, t: q.t, durum: q.durum });
  return j({ aktif: true, liste: Q }); }
// /sorular: tüm yayındaki soru-cevaplar (kurumsal sayfa şablonunda) — yer ayarı açıkken
export async function sssAcik(env) { const A = await appAyar(env, 'soru'); return A.aktif && A.yerler.sss ? A : null; }
export async function sssIcerik(env, A) {
  const L = (await env.SIPARIS.get('soru-liste', 'json')) || [], Q = [];
  for (let i = 0; i < Math.min(L.length, 1000) && Q.length < 300; i += 50) Q.push(...(await Promise.all(L.slice(i, i + 50).map((id) => env.SIPARIS.get('soru:' + id, 'json')))).filter((q) => q && q.durum === 'yayinda' && q.cevap));
  const G = {}; Q.forEach((q) => { (G[q.slug] = G[q.slug] || { ad: q.urun_ad, L: [] }).L.push(q); });
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: Q.slice(0, 100).map((q) => ({ '@type': 'Question', name: q.soru, acceptedAnswer: { '@type': 'Answer', text: q.cevap } })) };
  return `<style>.sssS{max-width:900px;margin:0 auto;padding:8px 0 40px}.sssS h1{font-size:clamp(28px,4vw,38px);margin:0 0 10px}.sssS .gr{color:#4b5563;font-size:16.5px;line-height:1.6;margin:0 0 18px}.sssS input{width:100%;box-sizing:border-box;border:1.5px solid #dfe4dd;border-radius:12px;padding:12px 14px;font:inherit;font-size:16px;margin:0 0 18px}.sssS h2{font-size:18px;margin:22px 0 8px}.sssS h2 a{color:inherit}.sssS details{border:1px solid #e4e8e3;border-radius:12px;background:#fff;margin:0 0 8px}.sssS summary{cursor:pointer;padding:13px 16px;font-weight:600;list-style:none}.sssS summary::-webkit-details-marker{display:none}.sssS summary::after{content:'+';float:right;font-weight:700;color:#1d6b34}.sssS details[open] summary::after{content:'–'}.sssS details p{margin:0;padding:0 16px 14px;color:#374151;line-height:1.6;white-space:pre-line}</style>
<div class="sssS"><h1>${es(A.sss.baslik)}</h1>${A.sss.giris ? `<p class="gr">${es(A.sss.giris)}</p>` : ''}${Q.length > 6 ? '<input type="search" id="sssAra" placeholder="Sorularda ara…" aria-label="Sorularda ara">' : ''}
${Object.entries(G).map(([sl, g]) => `<section data-g><h2><a href="/${encodeURI(sl)}">${es(g.ad)}</a></h2>${g.L.map((q) => `<details><summary>${es(q.soru)}</summary><p>${es(q.cevap)}</p></details>`).join('')}</section>`).join('') || '<p class="gr">Henüz yanıtlanmış soru yok.</p>'}</div>
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
<script>(function(){var a=document.getElementById('sssAra');if(!a)return;a.oninput=function(){var t=a.value.toLocaleLowerCase('tr');[].forEach.call(document.querySelectorAll('.sssS details'),function(d){d.style.display=!t||d.textContent.toLocaleLowerCase('tr').indexOf(t)>=0?'':'none'});[].forEach.call(document.querySelectorAll('.sssS [data-g]'),function(g){g.style.display=[].some.call(g.querySelectorAll('details'),function(d){return d.style.display!=='none'})?'':'none'})}})();</script>`;
}
// Ürün sayfası için yapılandırılmış veri (arama motorları): yayındaki soru-cevaplardan FAQPage
export async function soruLd(env, slug) { const A = await appAyar(env, 'soru'); if (!A.aktif || !A.yerler.urun_alt) return ''; const L = (await env.SIPARIS.get('soru-u:' + slug, 'json')) || []; if (!L.length) return '';
  return '<script type="application/ld+json">' + JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: L.slice(0, 20).map((q) => ({ '@type': 'Question', name: q.soru, acceptedAnswer: { '@type': 'Answer', text: q.cevap } })) }).replace(/</g, '\\u003c') + '</script>'; }
// Soru güncelleme (panel ve API ortak): yanıt, durum; ilk yanıtta (ya da tekrar_bildir ile) müşteriye e-posta + SMS, webhook question.answered
async function soruGuncelle(env, k, q, v, ctx) {
  const ilkCevap = v.cevap && !q.cevap;
  if (v.cevap !== undefined) { q.cevap = metinCok(v.cevap, 2000).trim(); q.ct = new Date().toISOString(); if (q.cevap && q.durum === 'bekliyor') q.durum = 'yayinda'; }
  if (['yayinda', 'gizli', 'bekliyor'].includes(v.durum)) q.durum = v.durum;
  if (q.durum === 'yayinda' && !q.cevap) return { hata: 'Yayınlamadan önce yanıt yazın.' };
  q.gt = new Date().toISOString();
  await env.SIPARIS.put(k, JSON.stringify(q)); await soruYayinYaz(env, q.slug);
  // Entegrasyondan (API) gelen yanıtta bildirim tercihi entegrasyona bırakılmaz (kullanıcı isteği, 13 Aralık 2026): yanıt müşteriye her zaman
  // SMS + e-posta ile gider. Daha önce bildirimi gitmemiş bir soruya API'den yanıt gelirse de gönderilir.
  const bilBasarili = !!(q.bildirim_son && (q.bildirim_son.eposta || q.bildirim_son.sms)), apiYanit = v.kaynak === 'api' && v.cevap !== undefined;
  const AY = await appAyar(env, 'soru'), gonder = (ilkCevap || v.tekrar_bildir || (apiYanit && !bilBasarili)) && q.cevap && !q.magaza && (apiYanit || v.bildir !== false), B = [], hataSms = [];
  // Bildirim sonucu sorunun üstüne yazılır (panelde görünür): gitmediyse nedeni de
  const neden = !q.cevap ? null : q.magaza ? 'Mağazanın eklediği soru' : v.bildir === false && !apiYanit ? 'Bildirim istenmedi' : !(ilkCevap || v.tekrar_bildir || (apiYanit && !bilBasarili)) ? 'Yanıt güncellemesi: yeniden bildirim istenmedi' : !q.eposta && !q.tel ? 'Müşterinin e-posta ve telefonu yok' : null;
  if (gonder && q.eposta && AY.ozellik.eposta_yanit !== false) { try { if (await epostaOlay(env, 'soru_cevap', { ...q, eposta: q.eposta })) B.push('eposta'); } catch (e) {} }
  if (gonder && q.tel && AY.ozellik.sms_yanit !== false) { // müşteri e-postasına bakmayabilir: yanıtı SMS ile de bildir (müşterinin kendi sorusuna bilgilendirme)
    const ad = q.urun_ad.length > 60 ? q.urun_ad.slice(0, 57) + '…' : q.urun_ad, c = q.cevap.replace(/\s+/g, ' ').trim(), ck = c.length > 220 ? c.slice(0, 217) + '…' : c;
    const r = await smsGonder(env, q.tel, `Tohum Express: "${ad}" hakkındaki sorunuz yanıtlandı: ${ck} Ürün sayfası: ${SITE}/${q.slug}`, 'soru_cevap', null, '0', Infinity);
    if (r && r.ok) B.push('sms'); else hataSms.push((r && r.hata) || 'SMS gönderilemedi'); }
  if (v.cevap !== undefined || v.tekrar_bildir) { // yanıt yazıldı ya da yeniden bildirim istendi: sonucu kaydet
    const yeni = { t: new Date().toISOString(), kaynak: v.kaynak === 'api' ? 'api' : 'panel', eposta: B.includes('eposta'), sms: B.includes('sms'), sms_hata: hataSms[0] || null, neden: gonder ? (B.length ? null : (!q.eposta && !q.tel ? 'Müşterinin e-posta ve telefonu yok' : 'Bildirim ayarları kapalı ya da gönderim başarısız')) : neden };
    if (gonder || !q.bildirim_son || !(q.bildirim_son.eposta || q.bildirim_son.sms)) { q.bildirim_son = yeni; try { await env.SIPARIS.put(k, JSON.stringify(q)); } catch (e) {} } }
  if (ilkCevap) try { await olayYay(env, ctx, 'question.answered', soruApiDis(q)); } catch (e) {}
  return { q, bildirim: B.length ? B.join('+') : null, sms_hata: hataSms[0] || null };
}

// ================= API v1: /questions (entegrasyon) =================
const DURUM_EN = { bekliyor: 'waiting', yayinda: 'published', gizli: 'hidden' }, DURUM_TR = { waiting: 'bekliyor', published: 'yayinda', hidden: 'gizli' };
export const soruApiDis = (q) => ({ id: q.id, status: DURUM_EN[q.durum] || q.durum, product: { slug: q.slug, name: q.urun_ad || q.slug, url: SITE + '/' + q.slug },
  question: q.soru, variant: q.sec || null, answer: q.cevap || null, customer: q.magaza ? null : { name: q.ad || null, email: q.eposta || null, phone: q.tel || null }, custom_fields: q.ozel || {},
  added_by_store: !!q.magaza, created_at: q.t, answered_at: q.ct || null, updated_at: q.gt || q.ct || q.t });
export async function soruApi(req, env, p, j, ctx) {
  if (p !== '/questions' && !p.startsWith('/questions/')) return null;
  if (p === '/questions') { if (req.method !== 'GET') return j({ hata: 'yöntem' }, 405);
    const u = new URL(req.url), st = u.searchParams.get('status'), since = u.searchParams.get('since'), sn = since ? Date.parse(since) : 0;
    if (st && !DURUM_TR[st]) return j({ hata: 'status şunlardan biri olmalı: waiting, published, hidden' }, 422);
    if (since && !(sn > 0)) return j({ hata: 'since ISO 8601 tarih olmalı (ör. 2026-12-13T00:00:00Z)' }, 422);
    const pp = Math.min(100, Math.max(1, parseInt(u.searchParams.get('per_page'), 10) || 50)), pg = Math.max(1, parseInt(u.searchParams.get('page'), 10) || 1);
    const L = (await env.SIPARIS.get('soru-liste', 'json')) || [], Q = [];
    for (let i = 0; i < Math.min(L.length, 1000); i += 50) Q.push(...(await Promise.all(L.slice(i, i + 50).map((id) => env.SIPARIS.get('soru:' + id, 'json')))).filter(Boolean));
    const S = Q.map(soruApiDis).filter((x) => (!st || x.status === st) && (!sn || Date.parse(x.updated_at) > sn));
    return j({ data: S.slice((pg - 1) * pp, pg * pp), meta: { page: pg, per_page: pp, total: S.length } }); }
  const m = p.match(/^\/questions\/([a-z0-9]{6,24})$/); if (!m) return j({ hata: 'uç nokta bulunamadı' }, 404);
  const k = 'soru:' + m[1], q = await env.SIPARIS.get(k, 'json'); if (!q) return j({ hata: 'Soru bulunamadı.' }, 404);
  if (req.method === 'GET') return j({ data: soruApiDis(q) });
  if (req.method === 'DELETE') { await env.SIPARIS.delete(k); const L = ((await env.SIPARIS.get('soru-liste', 'json')) || []).filter((x) => x !== m[1]); await env.SIPARIS.put('soru-liste', JSON.stringify(L)); await soruIndeksDegis(env, q.slug, m[1], false); await soruYayinYaz(env, q.slug); return j({ data: { id: m[1], deleted: true } }); }
  if (req.method !== 'PATCH') return j({ hata: 'yöntem' }, 405);
  let v; try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); }
  if (v.status !== undefined && !DURUM_TR[v.status]) return j({ hata: 'status şunlardan biri olmalı: waiting, published, hidden' }, 422);
  if (v.answer !== undefined && typeof v.answer !== 'string') return j({ hata: 'answer metin olmalı' }, 422);
  if (v.answer !== undefined && !v.answer.trim()) return j({ hata: 'answer boş olamaz' }, 422);
  const r = await soruGuncelle(env, k, q, { cevap: v.answer, durum: v.status ? DURUM_TR[v.status] : (v.answer !== undefined && q.durum === 'bekliyor' ? 'yayinda' : undefined), tekrar_bildir: v.renotify === true, bildir: v.notify !== false, kaynak: 'api' }, ctx);
  if (r.hata) return j({ hata: r.hata }, 422);
  const bl = r.bildirim || '';
  return j({ data: { ...soruApiDis(r.q), notification: { email: bl.includes('eposta'), sms: bl.includes('sms'), sms_error: r.sms_hata } } });
}
async function soruPanel(req, env, p, j) {
  if (p === '/apps/qa' && req.method === 'GET') { const L = (await env.SIPARIS.get('soru-liste', 'json')) || [], bas = Math.max(0, parseInt(new URL(req.url).searchParams.get('bas'), 10) || 0);
    const Q = (await Promise.all(L.slice(bas, bas + 500).map((id) => env.SIPARIS.get('soru:' + id, 'json')))).filter(Boolean); return j({ data: { ayar: await appAyar(env, 'soru', true), liste: Q, toplam: L.length, sonraki: bas + 500 < L.length ? bas + 500 : null, sms_hazir: smsHazir(await smsAyar(env)) } }); }
  let v = {}; if (['PUT', 'PATCH'].includes(req.method)) { try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); } }
  if (p === '/apps/qa' && req.method === 'PUT') { const A = await appAyar(env, 'soru', true), Y = { aktif: A.aktif, alanlar: { ...A.alanlar }, bildir: A.bildir, ozel_alanlar: A.ozel_alanlar || [], bildir_tel: A.bildir_tel || [] }; if (Array.isArray(v.bildir_tel)) { const T = []; for (const x of v.bildir_tel.slice(0, 10)) { const n = numara(metin(x, 30)); if (!String(x || '').trim()) continue; if (!n) return j({ hata: 'Geçerli bir cep telefonu numarası yazın (ör. 0505 123 45 67): ' + metin(x, 30) }, 422); if (!T.includes(n)) T.push(n); } if (T.length > 5) return j({ hata: 'En çok 5 numara ekleyebilirsiniz.' }, 422); Y.bildir_tel = T; } if (v.ozel_alanlar !== undefined) Y.ozel_alanlar = alanlarAl(v.ozel_alanlar); Y.yerler = { ...A.yerler }; Y.sss = { ...A.sss }; if (v.yerler) for (const k of Object.keys(VAR.soru.yerler)) if (v.yerler[k] !== undefined) Y.yerler[k] = !!v.yerler[k]; if (v.sss) Y.sss = { baslik: metin(v.sss.baslik, 120) || VAR.soru.sss.baslik, giris: metinCok(v.sss.giris, 600), alt_link: !!v.sss.alt_link };
    if (v.aktif !== undefined) Y.aktif = !!v.aktif; if (v.bildir !== undefined) Y.bildir = !!v.bildir;
    if (v.alanlar) for (const k of ['ad', 'eposta', 'tel']) if (['zorunlu', 'istege', 'gizli'].includes(v.alanlar[k])) Y.alanlar[k] = v.alanlar[k];
    if (Y.alanlar.eposta === 'gizli' && Y.alanlar.tel === 'gizli') return j({ hata: 'Yanıtı iletebilmek için e-posta ya da telefondan en az biri alınmalı.' }, 422);
    return j({ data: await appYaz(env, 'soru', Y) }); }
  if (p === '/apps/qa' && req.method === 'POST') { let v2 = {}; try { v2 = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); } // mağazanın eklediği soru-cevap (SSS gibi)
    const slug = metin(v2.slug, 160).split('|')[0], soru = metinCok(v2.soru, 1000).trim(), cevap = metinCok(v2.cevap, 2000).trim(); if (!slug) return j({ hata: 'Ürün seçin.' }, 422); if (soru.length < 5 || !cevap) return j({ hata: 'Soru ve yanıtı yazın.' }, 422);
    const q = { id: kimlik(), slug, urun_ad: metin(v2.urun_ad, 200) || slug, soru, cevap, ad: metin(v2.ad, 80) || 'Mağaza', t: new Date().toISOString(), ct: new Date().toISOString(), durum: 'yayinda', magaza: true };
    await env.SIPARIS.put('soru:' + q.id, JSON.stringify(q)); const L = (await env.SIPARIS.get('soru-liste', 'json')) || []; L.unshift(q.id); await env.SIPARIS.put('soru-liste', JSON.stringify(L.slice(0, 10000))); await soruIndeksDegis(env, slug, q.id, true); await soruYayinYaz(env, slug); return j({ data: q }, 201); }
  const m = p.match(/^\/apps\/qa\/([a-z0-9]{6,24})$/); if (!m) return j({ hata: 'uç nokta bulunamadı' }, 404);
  const k = 'soru:' + m[1], q = await env.SIPARIS.get(k, 'json'); if (!q) return j({ hata: 'Soru bulunamadı.' }, 404);
  if (req.method === 'DELETE') { await env.SIPARIS.delete(k); const L = ((await env.SIPARIS.get('soru-liste', 'json')) || []).filter((x) => x !== m[1]); await env.SIPARIS.put('soru-liste', JSON.stringify(L)); await soruIndeksDegis(env, q.slug, m[1], false); await soruYayinYaz(env, q.slug); return j({ data: { silindi: true } }); }
  if (req.method !== 'PATCH') return j({ hata: 'yöntem' }, 405);
  const r = await soruGuncelle(env, k, q, { ...v, kaynak: 'panel' }); if (r.hata) return j({ hata: r.hata }, 422);
  return j({ data: { ...r.q, bildirim: r.bildirim, sms_hata: r.sms_hata } });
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
async function teslimliSiparisVar(env, e) { const L = ((await env.SIPARIS.get('musteri-sip:' + e, 'json')) || []).slice(0, 20); for (const n of L) { const o = await env.SIPARIS.get('siparis:' + n, 'json'); if (o && o.durum === 'teslim_edildi') return true; } return false; }
export async function davetKampanyaId(env) { const A = await appAyar(env, 'davet'); return A.aktif && A.gelen.tur === 'kampanya' && A.gelen.kampanya_id ? A.gelen.kampanya_id : null; }
// cuzdan.js › genelKuponDogrula: davet kodu kuralları (ayar her zaman güncel değerden okunur)
export async function davetKontrol(env, k, e, ara) {
  const A = await appAyar(env, 'davet'); if (!A.aktif) return { hata: 'Davet programı şu an kapalı.' };
  if (!e) return { hata: 'Davet kodunu kullanmak için önce e-posta adresinizi yazın.' };
  if (A.bitis && Date.parse(A.bitis) < Date.now()) return { hata: 'Davet programı sona erdi.' };
  if (e === ep(k.davet)) return { hata: 'Kendi davet kodunuzu kullanamazsınız.' };
  if (A.ilk_siparis !== false) { const L = (await env.SIPARIS.get('musteri-sip:' + e, 'json')) || []; if (L.length) return { hata: 'Davet kodu yalnız ilk siparişte geçerlidir.' }; }
  if (A.getiren_siparis && !(await teslimliSiparisVar(env, ep(k.davet)))) return { hata: 'Bu davet kodu henüz kullanıma açılmadı.' };
  if (ara != null && +A.gelen.min > 0 && ara < +A.gelen.min) return { hata: 'Davet indirimi ' + yuv(A.gelen.min).toLocaleString('tr-TR') + ' TL ve üzeri alışverişte geçerli.' };
  if (A.gelen.tur === 'kampanya') return { k: { ...k, kampanya: A.gelen.kampanya_id || null } };
  return { k: { ...k, tip: ['tutar', 'kargo'].includes(A.gelen.tur) ? A.gelen.tur : 'yuzde', deger: A.gelen.tur === 'kargo' ? 0 : +A.gelen.deger || 0, min_tutar: +A.gelen.min || 0, limit: 0, son: null, baslangic: null, aktif: true, kisi_basi: true } };
}
async function davetLog(env, x) { const L = (await env.SIPARIS.get('davet-log', 'json')) || []; L.unshift({ t: new Date().toISOString(), ...x }); await env.SIPARIS.put('davet-log', JSON.stringify(L.slice(0, 1000))); }
// Teslimde: davet kodlu ilk siparişte getirene ödül (cuzdan.js › teslimSonrasi)
export async function davetOdul(env, o) {
  try {
    const kod = o.kupon || ((o.kampanyalar || []).find((r) => r.kod) || {}).kod; if (!kod) return; const k = await env.SIPARIS.get('kupon:' + kod, 'json'); if (!k || !k.davet) return;
    const A = await appAyar(env, 'davet'), e = ep(k.davet), ref = 'davet:' + o.no; if ((await cuzdan(env, e)).hareket.some((h) => h.ref === ref)) return;
    if (+A.sinir > 0) { const n = ((await env.SIPARIS.get('davet-log', 'json')) || []).filter((x) => x.getiren === e && x.olay === 'odul').length; if (n >= +A.sinir) { await davetLog(env, { no: o.no, getiren: e, kod: k.kod, odul: 0, olay: 'sinir' }); return; } }
    if (A.getiren.tur === 'kupon') { const kp = await kuponOlustur(env, e, Math.max(1, Math.min(50, +A.getiren.deger || 10)), Math.max(1, +A.getiren.kupon_gun || 60), 'Davet ödülü (sipariş ' + o.no + ')'); if (!kp) return;
      await davetLog(env, { no: o.no, getiren: e, kod: k.kod, odul: 0, kupon: kp.kod, olay: 'odul' });
      try { await pazarlamaEpostasi(env, { kime: e, konu: 'Davet ödülünüz: %' + kp.oran + ' indirim kuponu', alt: '', govde: `<h1 style="font-size:21px;margin:0 0 10px">Davet ödülünüz hazır</h1><p style="margin:0 0 12px">Davet ettiğiniz arkadaşınızın ilk siparişi teslim edildi, teşekkür ederiz. Size özel, tek kullanımlık %${kp.oran} indirim kuponunuz:</p><p style="margin:16px 0;text-align:center"><span style="display:inline-block;border:2px dashed #1f6b3a;border-radius:12px;padding:12px 22px;font-size:20px;font-weight:bold;letter-spacing:2px;color:#1f6b3a">${kp.kod}</span></p><p style="margin:0;font-size:14px;color:#4a5560">Kupon yalnız bu e-posta adresiyle verilen siparişte, ${new Date(kp.son).toLocaleDateString('tr-TR')} tarihine kadar geçerlidir.</p>${epostaDugme(SITE, 'Alışverişe başla')}` }); } catch (x) {}
      return; }
    const taban = Math.max(0, (+o.ara_toplam || 0) - (+o.indirim || 0) - (+o.puan_kullanilan || 0)) * kalanOran(o);
    const tutar = yuv(A.getiren.tur === 'yuzde' ? taban * (+A.getiren.deger || 0) / 100 : +A.getiren.deger || 0); if (!(tutar > 0) || !(taban > 0)) return;
    const c = await cuzdanHareket(env, e, tutar, 'Davet ödülü (arkadaşınızın siparişi ' + o.no + ')', ref);
    if (c) { await davetLog(env, { no: o.no, getiren: e, kod: k.kod, odul: tutar, olay: 'odul' }); try { await epostaOlay(env, 'puan', { tip: 'davet', eposta: e, ad: '', no: o.no, tutar, bakiye: c.bakiye }); } catch (x) {} }
  } catch (e) {}
}
// İptal/iadede: davet ödülü geri alınır (sipariş tamamen iptal/iade edilirse)
export async function davetGeriAl(env, o) {
  try {
    const kod = o.kupon || ((o.kampanyalar || []).find((r) => r.kod) || {}).kod; if (!kod || !(['iptal', 'iade'].includes(o.durum) || kalanOran(o) === 0)) return; const k = await env.SIPARIS.get('kupon:' + kod, 'json'); if (!k || !k.davet) return;
    const e = ep(k.davet), c0 = await cuzdan(env, e), h = c0.hareket.find((x) => x.ref === 'davet:' + o.no); if (!h || c0.hareket.some((x) => x.ref === 'davet-geri:' + o.no)) return;
    const d = yuv(Math.min(h.tutar, Math.max(0, c0.bakiye)));
    if (d > 0) await cuzdanHareket(env, e, -d, 'Sipariş ' + o.no + ' iptal/iade: davet ödülü geri alındı', 'davet-geri:' + o.no);
    await davetLog(env, { no: o.no, getiren: e, kod: k.kod, odul: -d, olay: 'geri' });
  } catch (e) {}
}
async function davetUye(req, env, j) {
  const A = await appAyar(env, 'davet'), u = await uyeOturum(req, env); if (!u) return j({ hata: 'Giriş yapın.' }, 401);
  if (!A.aktif) return j({ aktif: false });
  if (A.ozellik.hesabim === false) return j({ aktif: false });
  if (A.bitis && Date.parse(A.bitis) < Date.now()) return j({ aktif: false });
  if (u.dogrulandi === false) return j({ aktif: true, uygun: false, metin: A.metin, dogrulanmadi: true }); // doğrulanmamış hesap o adresin davet kodunu/geçmişini görmez
  const e = ep(u.eposta); if (A.getiren_siparis && !(await teslimliSiparisVar(env, e))) return j({ aktif: true, uygun: false, metin: A.metin });
  const kod = await davetKodu(env, e, u.ad), L = ((await env.SIPARIS.get('davet-log', 'json')) || []).filter((x) => x.getiren === e);
  return j({ aktif: true, uygun: true, kod, link: SITE + '/?davet=' + encodeURIComponent(kod), gelen: A.gelen, getiren: A.getiren, ilk_siparis: A.ilk_siparis !== false, sinir: +A.sinir || 0, bitis: A.bitis || null, metin: A.metin, whatsapp: A.ozellik.whatsapp !== false, sayi: L.filter((x) => x.olay === 'odul').length, kazanc: yuv(L.reduce((t, x) => t + (+x.odul || 0), 0)) });
}
async function davetPanel(req, env, p, j) {
  if (p === '/apps/referral' && req.method === 'GET') return j({ data: { ayar: await appAyar(env, 'davet', true), log: ((await env.SIPARIS.get('davet-log', 'json')) || []).slice(0, 200) } });
  if (p === '/apps/referral' && req.method === 'PUT') { let v = {}; try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); }
    const A = await appAyar(env, 'davet', true), Y = { aktif: A.aktif, gelen: { ...A.gelen }, getiren: { ...A.getiren }, ilk_siparis: A.ilk_siparis, getiren_siparis: A.getiren_siparis, sinir: A.sinir, bitis: A.bitis, metin: { ...A.metin } }, n = (x) => +String(x ?? '').replace(',', '.') || 0;
    if (v.aktif !== undefined) Y.aktif = !!v.aktif;
    if (v.gelen) { Y.gelen.tur = ['tutar', 'kargo', 'kampanya'].includes(v.gelen.tur) ? v.gelen.tur : 'yuzde'; Y.gelen.kampanya_id = v.gelen.kampanya_id ? String(v.gelen.kampanya_id).replace(/[^\w-]/g, '').slice(0, 30) : null; if (Y.gelen.tur === 'kampanya' && !Y.gelen.kampanya_id) return j({ hata: 'Arkadaşa uygulanacak kampanyayı seçin.' }, 422); Y.gelen.deger = Math.max(0, n(v.gelen.deger)); Y.gelen.min = Math.max(0, n(v.gelen.min)); }
    if (v.getiren) { Y.getiren.tur = ['yuzde', 'kupon'].includes(v.getiren.tur) ? v.getiren.tur : 'tutar'; Y.getiren.deger = Math.max(0, n(v.getiren.deger)); Y.getiren.kupon_gun = Math.max(1, Math.min(365, parseInt(v.getiren.kupon_gun, 10) || 60)); }
    if (v.ilk_siparis !== undefined) Y.ilk_siparis = !!v.ilk_siparis; if (v.getiren_siparis !== undefined) Y.getiren_siparis = !!v.getiren_siparis;
    if (v.sinir !== undefined) Y.sinir = Math.max(0, Math.min(1000, parseInt(v.sinir, 10) || 0));
    if (v.bitis !== undefined) { const t = v.bitis ? Date.parse(v.bitis) : NaN; Y.bitis = isNaN(t) ? null : new Date(t).toISOString(); }
    if (v.metin) Y.metin = { baslik: metin(v.metin.baslik, 120) || VAR.davet.metin.baslik, aciklama: metinCok(v.metin.aciklama, 600), paylasim: metinCok(v.metin.paylasim, 400) || VAR.davet.metin.paylasim };
    if (Y.gelen.tur === 'yuzde' && Y.gelen.deger > 50) return j({ hata: 'Arkadaşa indirim en çok %50 olabilir.' }, 422);
    if (Y.getiren.tur === 'yuzde' && Y.getiren.deger > 50) return j({ hata: 'Getiren ödülü en çok %50 olabilir.' }, 422);
    if (Y.aktif && !(Y.gelen.deger > 0) && !['kargo', 'kampanya'].includes(Y.gelen.tur) && !(Y.getiren.deger > 0)) return j({ hata: 'Arkadaş indirimi ya da getiren ödülünden en az birini girin.' }, 422);
    return j({ data: await appYaz(env, 'davet', Y) }); }
  return j({ hata: 'uç nokta bulunamadı' }, 404);
}

// ================= Bayi / toptan fiyat =================
// Bayi grubu (A.seviyeler: { id, ad, oran, min, liste, cari:{ acik, limit, vade } }), fiyat listesi ("bayi-listeler":
//   [{ id, ad, aciklama, genel, kategori:[{ kat, deger }], urun:[{ anahtar, tur:'fiyat'|'yuzde', deger }] }]); bayiye özel liste ve cari ayarı grubunkini ezer.
export async function bayiListeleri(env) { return (await env.SIPARIS.get('bayi-listeler', 'json')) || []; }
export async function bayiBul(env, eposta) { const e = ep(eposta); if (!e) return null; const A = await appAyar(env, 'bayi'); if (!A.aktif) return null;
  const b = ((await env.SIPARIS.get('bayi-liste', 'json')) || []).find((x) => x.eposta === e); if (!b || b.pasif) return null; const s = (A.seviyeler || []).find((x) => x.id === b.seviye); if (!s) return null;
  const lid = b.liste || s.liste || null, liste = lid ? (await bayiListeleri(env)).find((x) => x.id === lid) || null : null;
  const gc = s.cari || {}, bc = b.cari || {}, cari = { acik: A.ozellik.cari !== false && (bc.acik !== undefined && bc.acik !== null ? !!bc.acik : !!gc.acik), limit: +(bc.limit ?? gc.limit ?? 0) || 0, vade: +(bc.vade ?? gc.vade ?? 30) || 0 };
  return { ...b, sv: s, liste, cari, birlesir: !!A.birlesir };
}
// Alt alta iskonto: "10+5" → %14,5 (1 - 0,90 × 0,95); sayı da kabul edilir
export const iskonto = (x) => { const P = String(x ?? '').replace(',', '.').split('+').map((y) => Math.max(0, Math.min(90, +y || 0))); return Math.min(95, (1 - P.reduce((t, y) => t * (1 - y / 100), 1)) * 100); };
const iskTemiz = (x) => { const t = String(x ?? '').replace(/\s/g, '').replace(/,/g, '.'); return /^\d+(\.\d+)?(\+\d+(\.\d+)?){0,4}$/.test(t) ? t : ''; };
// Tek satırın bayi birim fiyatı: ürün kuralı > (eski) ürüne özel fiyat > kategori kuralı > listenin genel indirimi > grup oranı
export function bayiBirim(x, b, F) {
  const an = String(x.anahtar).split('~')[0], sl = an.split('|')[0], L = b.liste, kat = (x.kat || []).map((k) => String(k).toLowerCase());
  if (L) { const u = (L.urun || []).find((r) => r.anahtar === an) || (L.urun || []).find((r) => r.anahtar === sl);
    if (u) return u.tur === 'fiyat' ? Math.min(x.birim, +u.deger) : x.birim * (1 - iskonto(u.deger) / 100); }
  const oz = F[an] ?? F[sl]; if (oz != null && +oz >= 0 && +oz < x.birim) return +oz;
  if (L) { const kr = (L.kategori || []).filter((r) => kat.includes(String(r.kat).toLowerCase())); if (kr.length) return x.birim * (1 - Math.max(...kr.map((r) => iskonto(r.deger))) / 100);
    if (iskonto(L.genel) > 0) return x.birim * (1 - iskonto(L.genel) / 100); return x.birim; }
  return x.birim * (1 - iskonto(b.sv.oran) / 100);
}
// kampanya.js › kampanyaHesapla: giriş yapmış bayiye indirim satırı (kalemler kategori bilgisiyle gelir)
export async function bayiHesap(env, uye, kalemler, ara) {
  if (!uye || !uye.eposta || uye.dogrulandi === false) return null; const b = await bayiBul(env, uye.eposta); if (!b) return null; // doğrulanmamış hesap bayi fiyatı görmez
  const A0 = await appAyar(env, 'bayi'), F = A0.ozellik.urun_fiyat !== false ? ((await env.SIPARIS.get('bayi-fiyat', 'json')) || {})[b.seviye] || {} : {}; let tutar = 0;
  for (const x of kalemler) tutar += Math.max(0, x.birim - bayiBirim(x, b, F)) * x.adet;
  tutar = yuv(Math.min(tutar, ara)); const min = +b.sv.min || 0;
  return { id: 'bayi', baslik: (b.liste ? b.liste.ad : b.sv.ad + ' fiyatı'), tutar, kargo: false, birlesir: b.birlesir, kod: null, bayi: true, hata: min && ara < min ? `${b.sv.ad} siparişlerinde en az sipariş tutarı ${yuv(min).toLocaleString('tr-TR')} TL'dir.` : null };
}
// ----- Cari hesap (açık hesap): "cari:<eposta>" { bakiye (borç +), hareket:[{ id, t, tur:'siparis'|'odeme'|'iade'|'duzeltme', tutar, no, aciklama, vade }] }
export async function cariOku(env, e) { return (await env.SIPARIS.get('cari:' + ep(e), 'json')) || { bakiye: 0, hareket: [] }; }
async function cariYaz(env, e, h) { const c = await cariOku(env, e); if (h.ref && c.hareket.some((x) => x.ref === h.ref)) return c;
  c.bakiye = yuv(c.bakiye + h.tutar); c.hareket = [{ id: kimlik(), t: new Date().toISOString(), ...h }, ...c.hareket].slice(0, 2000); await env.SIPARIS.put('cari:' + ep(e), JSON.stringify(c)); return c; }
export function cariOzet(c, cari) { const simdi = Date.now(); let gec = 0, acikBorc = 0;
  // vadesi geçen: en eski borçlardan başlayarak ödemeler düşülür (FIFO)
  let odenen = c.hareket.filter((h) => h.tutar < 0).reduce((t, h) => t - h.tutar, 0);
  for (const h of [...c.hareket].reverse()) { if (!(h.tutar > 0)) continue; const kalan = Math.max(0, h.tutar - odenen); odenen = Math.max(0, odenen - h.tutar); acikBorc += kalan; if (kalan > 0 && h.vade && Date.parse(h.vade) < simdi) gec += kalan; }
  return { bakiye: yuv(c.bakiye), limit: cari.limit, kullanilabilir: cari.limit ? yuv(Math.max(0, cari.limit - c.bakiye)) : null, vadesi_gecen: yuv(gec), vade: cari.vade, acik: cari.acik }; }
// Sipariş: ödeme yöntemi "cari" — açık hesabı olan bayi, limit ve vadesi geçmiş borç kontrolü
export async function cariKontrol(env, uye, toplam) { if (!uye || !uye.eposta) return { hata: 'Açık hesapla sipariş için giriş yapın.' }; if (uye.dogrulandi === false) return { hata: 'Açık hesapla sipariş için önce e-posta adresinizi doğrulayın.' }; const b = await bayiBul(env, uye.eposta);
  if (!b || !b.cari.acik) return { hata: 'Hesabınız açık hesapla (cari) sipariş vermeye tanımlı değil.' }; const o = cariOzet(await cariOku(env, uye.eposta), b.cari);
  if (o.vadesi_gecen > 0 && (await appAyar(env, 'bayi')).cari_vade_engel !== false) return { hata: `Vadesi geçmiş ${yuv(o.vadesi_gecen).toLocaleString('tr-TR')} TL borcunuz var; ödeme yapınca açık hesapla sipariş verebilirsiniz.` };
  if (b.cari.limit && o.bakiye + toplam > b.cari.limit + 0.009) return { hata: `Açık hesap limitiniz yetersiz (kullanılabilir: ${yuv(Math.max(0, b.cari.limit - o.bakiye)).toLocaleString('tr-TR')} TL).` };
  return { b }; }
export async function cariSiparis(env, o, b) { const vade = new Date(Date.now() + (b.cari.vade || 0) * 864e5).toISOString(); return cariYaz(env, o.musteri.eposta, { tur: 'siparis', tutar: yuv(o.toplam), no: o.no, aciklama: 'Sipariş #' + o.no, vade, ref: 'sip:' + o.no }); }
// İptal/iade: cari siparişte iptal/iade edilen pay alacak yazılır
export async function cariGeriAl(env, o) { try { if (o.odeme !== 'cari') return; const e = o.musteri.eposta, c = await cariOku(env, e); const borc = c.hareket.find((h) => h.ref === 'sip:' + o.no); if (!borc) return;
  const yazilan = c.hareket.filter((h) => h.ref && h.ref.startsWith('iade:' + o.no + ':')).reduce((t, h) => t - h.tutar, 0), hedef = ['iptal', 'iade'].includes(o.durum) ? borc.tutar : yuv(borc.tutar * (1 - kalanOran(o)));
  const fark = yuv(hedef - yazilan); if (fark > 0.009) await cariYaz(env, e, { tur: 'iade', tutar: -fark, no: o.no, aciklama: 'Sipariş #' + o.no + ' iptal/iade', ref: 'iade:' + o.no + ':' + Date.now().toString(36) }); } catch (x) {} }
async function bayiPublic(req, env, j, p) {
  const A = await appAyar(env, 'bayi');
  if (p === '/api/bayi' && req.method === 'GET') { if (!A.aktif) return j({ aktif: false }); const u = await uyeOturum(req, env), b = u && u.dogrulandi !== false ? await bayiBul(env, u.eposta) : null;
    const sy = { sayfa: acik(A, 'bayilik_sayfasi') && acik(A, 'basvuru') && !!A.basvuru, alt_link: !!A.sayfa.alt_link, alt_link_ad: A.sayfa.alt_link_ad || 'Bayilik', urun_sayfasi: A.ozellik.urun_sayfasi !== false, hesabim: A.ozellik.hesabim !== false };
    if (!b) return j({ aktif: true, bayi: false, basvuru: sy.sayfa, ...sy });
    return j({ aktif: true, bayi: true, ...sy, seviye: b.sv.ad, oran: b.liste ? 0 : iskonto(b.sv.oran), min: +b.sv.min || 0, birlesir: !!A.birlesir, liste: b.liste ? { ad: b.liste.ad, genel: iskonto(b.liste.genel), kategori: (b.liste.kategori || []).map((r) => ({ kat: r.kat, deger: iskonto(r.deger) })), urun: (b.liste.urun || []).map((r) => ({ anahtar: r.anahtar, tur: r.tur, deger: r.tur === 'yuzde' ? iskonto(r.deger) : +r.deger })) } : null, fiyat: A.ozellik.urun_fiyat !== false ? ((await env.SIPARIS.get('bayi-fiyat', 'json')) || {})[b.seviye] || {} : {}, cari: b.cari.acik ? cariOzet(await cariOku(env, b.eposta), b.cari) : null }); }
  if (p === '/api/bayi/basvuru' && req.method === 'POST') {
    if (!A.aktif || !A.basvuru || A.ozellik.basvuru === false) return j({ hata: 'Bayi başvurusu şu an kapalı.' }, 403);
    let v; try { v = JSON.parse((await req.text()).slice(0, 6000)); } catch (e) { return j({ hata: 'biçim' }, 400); } if (v.web) return j({ ok: true });
    const b = { id: kimlik(), firma: metin(v.firma, 160), ad: metin(v.ad, 80), eposta: metin(v.eposta, 160).toLowerCase(), tel: metin(v.tel, 20).replace(/[^\d+]/g, ''), il: metin(v.il, 40), vkn: metin(v.vkn, 11).replace(/\D/g, ''), not: metinCok(v.not, 1000), t: new Date().toISOString(), durum: 'bekliyor' };
    if (b.firma.length < 2 || b.ad.length < 3) return j({ hata: 'Firma ve yetkili adını yazın.' }, 422);
    const SA = A.sayfa.alanlar || {}; for (const [k, ad] of [['il', 'İl'], ['vkn', 'Vergi numarası'], ['not', 'Not']]) { if (SA[k] === 'gizli') delete b[k]; else if (SA[k] === 'zorunlu' && !b[k]) return j({ hata: ad + ' alanını doldurun.' }, 422); }
    if (b.vkn && !/^\d{10,11}$/.test(b.vkn)) return j({ hata: 'Vergi numarası 10, T.C. kimlik no 11 haneli olmalı.' }, 422);
    if ((A.sayfa.ozel_alanlar || []).length) { const oz = alanDegerleri(A.sayfa.ozel_alanlar, v.ozel); if (oz.hata) return j({ hata: oz.hata }, 422); if (Object.keys(oz.ozel).length) b.ozel = oz.ozel; }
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
  if (p === '/apps/dealer' && req.method === 'GET') { const L = await g('bayi-liste', []), A = await appAyar(env, 'bayi', true), LL = await bayiListeleri(env);
    const cariler = {}; for (const b of L) { const sv = (A.seviyeler || []).find((x) => x.id === b.seviye) || {}, gc = sv.cari || {}, bc = b.cari || {}, cr = { acik: bc.acik !== undefined && bc.acik !== null ? !!bc.acik : !!gc.acik, limit: +(bc.limit ?? gc.limit ?? 0) || 0, vade: +(bc.vade ?? gc.vade ?? 30) || 0 }; const c = await cariOku(env, b.eposta); if (cr.acik || c.hareket.length) cariler[b.eposta] = cariOzet(c, cr); }
    return j({ data: { ayar: A, liste: L, basvuru: await g('bayi-basvuru', []), fiyat: await g('bayi-fiyat', {}), listeler: LL, cariler } }); }
  let v = {}; if (['PUT', 'POST'].includes(req.method)) { try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); } }
  const n = (x) => +String(x ?? '').replace(',', '.') || 0;
  if (p === '/apps/dealer' && req.method === 'PUT') { const A = await appAyar(env, 'bayi', true), Y = { aktif: A.aktif, birlesir: A.birlesir, basvuru: A.basvuru, cari_vade_engel: A.cari_vade_engel !== false, seviyeler: A.seviyeler, sayfa: A.sayfa };
    for (const k of ['aktif', 'birlesir', 'basvuru', 'cari_vade_engel']) if (v[k] !== undefined) Y[k] = !!v[k];
    if (v.sayfa) { const x = v.sayfa, SA = {}; for (const k of ['il', 'vkn', 'not']) SA[k] = ['zorunlu', 'istege', 'gizli'].includes((x.alanlar || {})[k]) ? x.alanlar[k] : A.sayfa.alanlar[k];
      Y.sayfa = { baslik: metin(x.baslik, 120) || VAR.bayi.sayfa.baslik, giris: metinCok(x.giris, 1500), maddeler: (Array.isArray(x.maddeler) ? x.maddeler : String(x.maddeler || '').split('\n')).map((y) => metin(y, 140)).filter(Boolean).slice(0, 12),
        alanlar: SA, ozel_alanlar: alanlarAl(x.ozel_alanlar), tesekkur: metinCok(x.tesekkur, 500) || VAR.bayi.sayfa.tesekkur, alt_link: !!x.alt_link, alt_link_ad: metin(x.alt_link_ad, 40) || 'Bayilik' }; }
    if (Array.isArray(v.seviyeler)) { const S = v.seviyeler.slice(0, 30).map((s, i) => ({ id: String(s.id || '').replace(/[^a-z0-9-]/g, '').slice(0, 24) || 's' + Date.now().toString(36) + i, ad: metin(s.ad, 40), aciklama: metin(s.aciklama, 160), oran: iskTemiz(s.oran) || '0', min: Math.max(0, n(s.min)), liste: s.liste ? String(s.liste).replace(/[^a-z0-9]/g, '').slice(0, 24) : null, cari: { acik: !!(s.cari && s.cari.acik), limit: Math.max(0, n(s.cari && s.cari.limit)), vade: Math.max(0, Math.min(365, parseInt(s.cari && s.cari.vade, 10) || 0)) } })).filter((s) => s.ad);
      if (!S.length) return j({ hata: 'En az bir fiyat seviyesi olmalı.' }, 422); Y.seviyeler = S; }
    return j({ data: await appYaz(env, 'bayi', Y) }); }
  if (p === '/apps/dealer/dealers' && req.method === 'PUT') { // { eposta, firma, ad, tel, il, seviye } ekle/güncelle; { eposta, sil:true } kaldır
    const L = await g('bayi-liste', []), e = metin(v.eposta, 160).toLowerCase(); if (!EPOSTA.test(e)) return j({ hata: 'Geçerli bir e-posta adresi yazın.' }, 422);
    const i = L.findIndex((x) => x.eposta === e);
    if (v.sil) { if (i >= 0) L.splice(i, 1); }
    else { const A = await appAyar(env, 'bayi'); if (!(A.seviyeler || []).some((s) => s.id === v.seviye)) return j({ hata: 'Fiyat seviyesi seçin.' }, 422);
      const b = { ...(i >= 0 ? L[i] : { t: new Date().toISOString() }), eposta: e, firma: metin(v.firma, 160), ad: metin(v.ad, 80), tel: metin(v.tel, 20).replace(/[^\d+]/g, ''), il: metin(v.il, 40), seviye: v.seviye };
      if (v.liste !== undefined) b.liste = v.liste ? String(v.liste).replace(/[^a-z0-9]/g, '').slice(0, 24) : null;
      if (v.cari !== undefined) b.cari = v.cari === null ? null : { acik: v.cari.acik === null || v.cari.acik === undefined ? null : !!v.cari.acik, limit: v.cari.limit === '' || v.cari.limit == null ? null : Math.max(0, n(v.cari.limit)), vade: v.cari.vade === '' || v.cari.vade == null ? null : Math.max(0, Math.min(365, parseInt(v.cari.vade, 10) || 0)) };
      if (v.pasif !== undefined) b.pasif = !!v.pasif; if (v.not !== undefined) b.not = metinCok(v.not, 500);
      if (i >= 0) L[i] = b; else L.unshift(b);
      if (v.basvuru) { const B = await g('bayi-basvuru', []), x = B.find((y) => y.id === v.basvuru); if (x) { x.durum = 'onaylandi'; await env.SIPARIS.put('bayi-basvuru', JSON.stringify(B)); } }
      if (v.bildir && i < 0) { const s = A.seviyeler.find((z) => z.id === v.seviye); try { await epostaOlay(env, 'bayi_onay', { eposta: e, ad: b.ad, firma: b.firma, min: s ? s.min : 0 }); } catch (x) {} } }
    await env.SIPARIS.put('bayi-liste', JSON.stringify(L.slice(0, 5000))); return j({ data: L }); }
  if (p === '/apps/dealer/applications' && req.method === 'PUT') { const B = await g('bayi-basvuru', []), x = B.find((y) => y.id === v.id); if (!x) return j({ hata: 'Başvuru bulunamadı.' }, 404);
    if (v.sil) B.splice(B.indexOf(x), 1); else if (['bekliyor', 'reddedildi', 'onaylandi'].includes(v.durum)) x.durum = v.durum; await env.SIPARIS.put('bayi-basvuru', JSON.stringify(B)); return j({ data: B }); }
  if (p === '/apps/dealer/lists' && req.method === 'PUT') { // { id?, ad, aciklama, genel, kategori:[{kat, deger}], urun:[{anahtar, tur, deger}] } | { id, sil:true }
    const LL = await bayiListeleri(env); let i = v.id ? LL.findIndex((x) => x.id === v.id) : -1;
    if (v.sil) { if (i >= 0) LL.splice(i, 1); await env.SIPARIS.put('bayi-listeler', JSON.stringify(LL)); return j({ data: LL }); }
    const x = { id: i >= 0 ? LL[i].id : kimlik().slice(0, 12), ad: metin(v.ad, 60), aciklama: metin(v.aciklama, 200), genel: iskTemiz(v.genel),
      kategori: (Array.isArray(v.kategori) ? v.kategori : []).slice(0, 200).map((r) => ({ kat: metin(r.kat, 80), deger: iskTemiz(r.deger) })).filter((r) => r.kat && iskonto(r.deger) > 0),
      urun: (Array.isArray(v.urun) ? v.urun : []).slice(0, 3000).map((r) => ({ anahtar: metin(r.anahtar, 200), tur: r.tur === 'yuzde' ? 'yuzde' : 'fiyat', deger: r.tur === 'yuzde' ? iskTemiz(r.deger) : Math.max(0, n(r.deger)) })).filter((r) => r.anahtar && (r.tur === 'fiyat' ? r.deger > 0 : iskonto(r.deger) > 0)), guncelleme: new Date().toISOString() };
    if (!x.ad) return j({ hata: 'Fiyat listesine ad verin.' }, 422);
    if (i >= 0) LL[i] = x; else LL.push(x); await env.SIPARIS.put('bayi-listeler', JSON.stringify(LL.slice(0, 100))); return j({ data: LL }); }
  const mc = p.match(/^\/apps\/dealer\/cari\/(.+)$/);
  if (mc) { const e = decodeURIComponent(mc[1]).toLowerCase(); if (!EPOSTA.test(e)) return j({ hata: 'e-posta' }, 422);
    if (req.method === 'GET') return j({ data: await cariOku(env, e) });
    if (req.method === 'POST') { const tutar = n(v.tutar); if (!(tutar > 0)) return j({ hata: 'Tutarı yazın.' }, 422); const tur = ['odeme', 'duzeltme_borc', 'duzeltme_alacak'].includes(v.tur) ? v.tur : 'odeme';
      const c = await cariYaz(env, e, { tur: tur === 'odeme' ? 'odeme' : 'duzeltme', tutar: tur === 'duzeltme_borc' ? tutar : -tutar, aciklama: metin(v.aciklama, 200) || (tur === 'odeme' ? 'Tahsilat' : 'Düzeltme'), yontem: ['Havale/EFT', 'Nakit', 'Kredi kartı', 'Mahsup', 'Diğer'].includes(v.yontem) ? v.yontem : null, vade: v.vade && !isNaN(Date.parse(v.vade)) ? new Date(v.vade).toISOString() : null, belge: metin(v.belge, 60) || null, ref: 'p:' + kimlik() });
      return j({ data: c }); } }
  if (p === '/apps/dealer/prices' && req.method === 'PUT') { // { seviye, anahtar, fiyat } (fiyat boş = kaldır)
    const F = await g('bayi-fiyat', {}), A = await appAyar(env, 'bayi'); if (!(A.seviyeler || []).some((s) => s.id === v.seviye)) return j({ hata: 'Fiyat seviyesi seçin.' }, 422);
    const an = metin(v.anahtar, 200); if (!an) return j({ hata: 'Ürün seçin.' }, 422); F[v.seviye] = F[v.seviye] || {};
    if (v.fiyat === '' || v.fiyat == null) delete F[v.seviye][an]; else { const f = n(v.fiyat); if (!(f > 0)) return j({ hata: 'Geçerli bir fiyat yazın.' }, 422); F[v.seviye][an] = yuv(f); }
    await env.SIPARIS.put('bayi-fiyat', JSON.stringify(F)); return j({ data: F }); }
  return j({ hata: 'uç nokta bulunamadı' }, 404);
}

// Bayilik sayfası (/bayilik): kurumsal sayfa şablonunun içerik alanına yazılır; uygulama ve sayfa özelliği açıkken yayında
const es = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export async function bayilikAcik(env) { const A = await appAyar(env, 'bayi'); return acik(A, 'bayilik_sayfasi') && acik(A, 'basvuru') && !!A.basvuru ? A : null; }
export function bayilikIcerik(A) {
  const S = A.sayfa, SA = S.alanlar || {}, alan = (k, ad, tip, ek = '') => SA[k] === 'gizli' ? '' : `<label>${ad}${SA[k] === 'zorunlu' ? '' : ' <small>(isteğe bağlı)</small>'}${tip === 'uzun' ? `<textarea name="${k}" maxlength="1000"${SA[k] === 'zorunlu' ? ' required' : ''}></textarea>` : `<input name="${k}"${SA[k] === 'zorunlu' ? ' required' : ''}${ek}>`}</label>`;
  const oz = (S.ozel_alanlar || []).map((a) => `<label${a.tur === 'uzun' || a.tur === 'onay' ? ' class="tam"' : ''}>${a.tur === 'onay' ? `<span class="ok"><input type="checkbox" data-oz="${a.id}"> ${es(a.ad)}${a.zorunlu ? ' *' : ''}</span>` : `${es(a.ad)}${a.zorunlu ? '' : ' <small>(isteğe bağlı)</small>'}${a.tur === 'uzun' ? `<textarea data-oz="${a.id}" maxlength="1000"></textarea>` : a.tur === 'secim' ? `<select data-oz="${a.id}"><option value="">Seçin</option>${a.secenekler.map((o) => `<option>${es(o)}</option>`).join('')}</select>` : `<input data-oz="${a.id}" type="${a.tur === 'tarih' ? 'date' : a.tur === 'sayi' ? 'number' : 'text'}">`}`}${a.ipucu ? `<small>${es(a.ipucu)}</small>` : ''}</label>`).join('');
  return `<style>.byS{max-width:1100px;margin:0 auto;padding:8px 0 40px}.byS .hero{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:32px;align-items:start}.byS h1{font-size:clamp(28px,4vw,40px);margin:0 0 12px;line-height:1.15}.byS .gr{font-size:17px;line-height:1.6;color:#4b5563;margin:0 0 20px;white-space:pre-line}
.byS ul.mz{list-style:none;margin:0;padding:0;display:grid;gap:10px}.byS ul.mz li{display:flex;gap:10px;align-items:flex-start;font-size:15.5px;background:#f3faf5;border:1px solid #d9eedf;border-radius:12px;padding:12px 14px}.byS ul.mz li::before{content:'✓';font-weight:800;color:#1d6b34}
.byS form{background:#fff;border:1px solid #e4e8e3;border-radius:18px;padding:22px;display:grid;grid-template-columns:1fr 1fr;gap:12px;box-shadow:0 10px 30px -20px rgba(0,0,0,.25)}.byS form h2{grid-column:1/-1;margin:0 0 2px;font-size:20px}.byS label{display:grid;gap:5px;font-size:13.5px;font-weight:600}.byS label small{font-weight:400;color:#6b7280}.byS label.tam,.byS .tam{grid-column:1/-1}
.byS input,.byS textarea,.byS select{border:1.5px solid #dfe4dd;border-radius:10px;padding:11px 12px;font:inherit;font-size:16px;width:100%;box-sizing:border-box;background:#fff}.byS textarea{min-height:90px}.byS .ok{display:flex;gap:8px;align-items:flex-start;font-weight:400;color:#4b5563;font-size:13.5px}.byS .ok input{width:auto;margin-top:3px}
.byS button{grid-column:1/-1;background:#1d6b34;color:#fff;border:0;border-radius:12px;padding:14px 20px;font-weight:700;font-size:16px;cursor:pointer}.byS #byM{grid-column:1/-1;margin:0;font-size:14px}@media(max-width:860px){.byS .hero{grid-template-columns:1fr}.byS form{grid-template-columns:1fr;padding:16px}}</style>
<div class="byS"><div class="hero"><div><h1>${es(S.baslik)}</h1>${S.giris ? `<p class="gr">${es(S.giris)}</p>` : ''}${(S.maddeler || []).length ? `<ul class="mz">${S.maddeler.map((m) => `<li>${es(m)}</li>`).join('')}</ul>` : ''}</div>
<form id="byF" novalidate><h2>Bayi başvurusu</h2><label>Firma adı<input name="firma" required></label><label>Yetkili ad soyad<input name="ad" required></label><label>E-posta<input name="eposta" type="email" required></label><label>Telefon<input name="tel" type="tel" inputmode="tel" required></label>
${alan('il', 'İl', 'metin')}${alan('vkn', 'Vergi no / T.C. kimlik no', 'metin', ' inputmode="numeric" maxlength="11"')}${oz}${SA.not === 'gizli' ? '' : `<div class="tam">${alan('not', 'Not (ilgilendiğiniz ürünler, tahmini alım vb.)', 'uzun')}</div>`}
<input name="web" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true"><label class="ok tam"><input type="checkbox" name="onay"><span>Başvurumun değerlendirilmesi için bilgilerimin işlenmesini kabul ediyorum. <a href="/gizlilik-politikasi" target="_blank">Gizlilik Politikası</a></span></label><p id="byM" role="status"></p><button type="submit">Başvuruyu gönder</button></form></div></div>
<script>(function(){var f=document.getElementById('byF');if(!f)return;f.onsubmit=function(e){e.preventDefault();var m=document.getElementById('byM'),v={ozel:{}};['firma','ad','eposta','tel','il','vkn','not','web'].forEach(function(k){if(f[k])v[k]=f[k].value});v.onay=f.onay.checked;[].forEach.call(f.querySelectorAll('[data-oz]'),function(x){v.ozel[x.dataset.oz]=x.type==='checkbox'?x.checked:x.value});
var b=f.querySelector('button[type=submit]');b.disabled=true;m.style.color='';m.textContent='Gönderiliyor…';fetch('/api/bayi/basvuru',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(v)}).then(function(r){return r.json()}).then(function(r){if(r.ok){f.innerHTML='<p style="grid-column:1/-1;margin:0;font-weight:700;color:#1d6b34;font-size:17px">'+${JSON.stringify(es(S.tesekkur))}+'</p>'}else{b.disabled=false;m.style.color='#b42318';m.textContent=r.hata||'Gönderilemedi.'}})['catch'](function(){b.disabled=false;m.style.color='#b42318';m.textContent='Bağlantı hatası, tekrar deneyin.'})}})();</script>`;
}

// ================= Uygulama kataloğu ve kurulum =================
// Her uygulama: { key (KV "app:<key>"), ad, kisa, faydalar, ozellikler:[{k, ad, aciklama, varsayilan}], menu:{ v, ad, grup }, ayar (panel adresi), renk, ikon (SVG yolları), varsayilan_kurulu }
// Kurulum: "app:<key>" belgesine { kurulu: tarih, aktif: true, ozellik } yazılır (diğer ayarlar korunur). Eski uygulamalarda aktif olanlar kurulu sayılır.
export const TANIMLAR = [
  { key: 'oyun', ad: 'Oyunla indirim', kisa: 'Kazı kazan ya da indirim çarkı; kazanılan ödül tek kullanımlık kupon olur.', faydalar: ['Sepet sayfasında dikkat çeken hediye düğmesi', 'Sepet terkini azaltır, alışverişi tamamlatır', 'Ödül olasılıklarını ve tarih aralığını siz belirlersiniz', 'Her kupon tek kullanımlık, 24 saat tekrar oynama koruması'], ozellikler: [], menu: { v: 'oyun', ad: 'Oyunla indirim', grup: 'İndirimler' }, ayar: 'oyun', renk: '#c2410c', ikon: '<path d="M20 12v9H4v-9M2 7h20v5H2zM12 21V7M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7zM12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"/>' },
  { key: 'drop', ad: 'Tedarikçi XML ve dropshipping', kisa: 'Tedarikçi listesinden stok ve fiyat; siparişleri tedarikçiye iletme.', faydalar: ['Tedarikçinin XML listesiyle stok ve fiyat otomatik güncellenir', 'Kâr kuralı ve onaylı fiyat değişikliği', 'Siparişler tedarikçiye e-postayla ve üyeliksiz sayfayla iletilir', 'Takip numarası gelince müşteriye kargo bildirimi'], ozellikler: [], menu: { v: 'dropshipping', ad: 'Dropshipping', grup: 'Ürünler' }, ayar: 'dropshipping', renk: '#1d4ed8', ikon: '<path d="M3 7h11v10H3z"/><path d="M14 10h4l3 3v4h-7"/><circle cx="7" cy="18" r="1.6"/><circle cx="17" cy="18" r="1.6"/>' },
  { key: 'stok', ad: 'Stok tahmini', kisa: 'Ürünlerin ne zaman tükeneceğini ve ne kadar sipariş vermeniz gerektiğini hesaplar.', faydalar: ['Günlük satış hızı, kalan gün ve tükenme tarihi', 'Yeniden sipariş noktası ve önerilen adet', 'Tedarik süresi ve güvenlik stoğu hesabı', 'Günlük ya da haftalık özet e-postası'], ozellikler: [], menu: { v: 'stok-tahmini', ad: 'Stok tahmini', grup: 'Ürünler' }, ayar: 'stok-tahmini', renk: '#15803d', ikon: '<path d="M3 3v18h18"/><path d="m7 14 4-4 3 3 6-6"/>' },
  { key: 'onsiparis', ad: 'Ön sipariş', kisa: 'Tükenen ürünü “Ön Sipariş Ver” düğmesi ve tahmini gönderim tarihiyle satmaya devam edin.', faydalar: ['Stok bitince satış durmaz', 'Ürün ve seçenek bazında tarih ve adet sınırı', 'Stok gelince ön sipariş kendiliğinden kapanır', 'Sepette, ödemede ve e-postada açık uyarı'], ozellikler: [], menu: { v: 'on-siparis', ad: 'Ön sipariş', grup: 'Ürünler' }, ayar: 'on-siparis', renk: '#7c3aed', ikon: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>' },
  { key: 'adet', ad: 'Adede göre indirim', kisa: 'Çok adet alana kademeli indirim: ör. 10 adet ve üzeri %5, 25 adet ve üzeri %8.', faydalar: ['Sepet tutarını ve sipariş adedini artırır', 'Toptan alıcıyı perakende sitede tutar', 'Ürün sayfasında seçilebilir adet kartları', 'Kampanyalar bölümünden kolay kurulum'], varsayilan_kurulu: true,
    ozellikler: [{ k: 'urun_sayfasi', ad: 'Ürün sayfasında adet kartları', aciklama: 'Ürün sayfasında “1 adet / 10 adet / 25 adet” gibi kademeleri birim fiyat ve kazançla gösterir.' }, { k: 'tek_tik', ad: 'Karttan tek tıkla sepete ekle', aciklama: 'Müşteri bir kademe kartını seçip doğrudan o adetle sepete ekler.' }], menu: { v: 'kampanyalar', ad: 'Kampanyalar', grup: 'İndirimler' }, ayar: 'kampanyalar', renk: '#0e7490', ikon: '<path d="M4 18h4V10H4zM10 18h4V6h-4zM16 18h4V3h-4z"/>' },
  { key: 'soru', ad: 'Ürün soru-cevap', kisa: 'Müşteriler ürün sayfasından soru sorar; siz yanıtlarsınız, yanıt sayfada yayınlanır.', faydalar: ['Satın almadan önceki tereddütleri giderir', 'Yanıtlar herkese açık olur, aynı soru tekrar sorulmaz', 'Arama motorları için ek, özgün içerik', 'Müşteriden istediğiniz bilgileri toplarsınız'],
    ozellikler: [{ k: 'ozel_alan', ad: 'Özel form alanları', aciklama: 'Soru formuna kendi alanlarınızı ekleyin (ör. şehir, kullanım alanı).' }, { k: 'bildir', ad: 'Yeni soru bildirimi', aciklama: 'Yeni soru geldiğinde size e-posta gönderilir.' }, { k: 'eposta_yanit', ad: 'Yanıtı müşteriye e-postayla gönder', aciklama: 'Yanıtladığınızda soruyu soran müşteriye e-posta gider.' }, { k: 'sms_yanit', ad: 'Yanıtı müşteriye SMS ile gönder', aciklama: 'Müşteri telefon bıraktıysa yanıtladığınızda yanıtın kısası ve ürün bağlantısı SMS ile gider (Ayarlar › SMS hesabıyla).' }, { k: 'sms_bildir', ad: 'Yeni soruda bize SMS', aciklama: 'Yeni soru gelince Ayarlar sekmesine yazdığınız numaralara panel bağlantısıyla SMS gider.' }], menu: { v: 'soru-cevap', ad: 'Soru-cevap', grup: 'Ürünler' }, ayar: 'soru-cevap', renk: '#be185d', ikon: '<path d="M4 5h16v11H8l-4 4z"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5M12 15h.01"/>' },
  { key: 'davet', ad: 'Arkadaşını getir', kisa: 'Üyeye özel davet kodu: arkadaş ilk siparişinde indirim alır, davet eden ödül kazanır.', faydalar: ['Müşterileriniz sizin için yeni müşteri getirir', 'Reklama göre çok düşük maliyetli büyüme', 'Ödül yalnız teslim edilen siparişte; iadede geri alınır', 'İndirimi, ödülü ve kuralları siz belirlersiniz'],
    ozellikler: [{ k: 'hesabim', ad: 'Hesabım’da davet kartı', aciklama: 'Üye, kodunu ve bağlantısını Hesabım sayfasında görür.' }, { k: 'whatsapp', ad: 'WhatsApp ile paylaş düğmesi', aciklama: 'Davet bağlantısı hazır mesajla WhatsApp’tan paylaşılır.' }, { k: 'otomatik_kod', ad: 'Bağlantıyla gelince kodu otomatik ekle', aciklama: 'Davet bağlantısıyla gelen arkadaşın kodu ödeme sayfasında kendiliğinden uygulanır.' }], menu: { v: 'davet', ad: 'Arkadaşını getir', grup: 'İndirimler' }, ayar: 'davet', renk: '#b45309', ikon: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M19 8v6M16 11h6"/>' },
  { key: 'bayi', ad: 'Bayi / toptan fiyat', kisa: 'Bayi ve toptan müşterilere grup, fiyat listesi ve cari hesapla çalışın; giriş yapınca kendi fiyatlarını görürler.', faydalar: ['Bayi ve perakende satışı tek sitede, ayrı fiyatlarla yönetin', 'Bayi grupları ve fiyat listeleri: genel, kategoriye ve ürüne özel; alt alta iskonto (10+5)', 'Cari hesap: limit ve vadeyle açık hesap sipariş, ekstre ve tahsilat', 'Düzenlenebilir bayilik sayfası, başvuru formu ve onay e-postası'],
    ozellikler: [{ k: 'basvuru', ad: 'Bayi başvurusu', aciklama: 'Ziyaretçiler başvuru formunu doldurabilir; siz panelden onaylarsınız.' }, { k: 'bayilik_sayfasi', ad: 'Bayilik sayfası', aciklama: 'Site tasarımında, metinlerini sizin düzenlediğiniz /bayilik sayfası (başvuru formu dahil).' }, { k: 'urun_fiyat', ad: 'Ürüne özel bayi fiyatı', aciklama: 'Seviye oranı yerine belirli ürünlere sabit bayi fiyatı.' }, { k: 'urun_sayfasi', ad: 'Ürün sayfasında bayi fiyatı', aciklama: 'Giriş yapan bayi, ürün sayfasında kendi fiyatını görür.' }, { k: 'fiyat_listesi', ad: 'Fiyat listeleri', aciklama: 'Gruplara ya da tek tek bayilere genel, kategoriye ve ürüne özel kurallardan oluşan fiyat listeleri atayın.' }, { k: 'cari', ad: 'Cari hesap (açık hesap)', aciklama: 'Seçtiğiniz bayiler limit ve vade dahilinde ödeme yapmadan sipariş verir; bakiye, ekstre ve tahsilat takibi.' }, { k: 'hesabim', ad: 'Hesabım’da bayi kartı', aciklama: 'Bayi durumu, cari bakiye ve başvuru bağlantısı Hesabım’da görünür.' }], menu: { v: 'bayi', ad: 'Bayiler', grup: 'Müşteriler' }, ayar: 'bayi', renk: '#334155', ikon: '<path d="M3 21V9l9-6 9 6v12"/><path d="M9 21v-6h6v6"/>' },
];
let EK_TANIM = []; export function tanimEkle(...L) { for (const t of L) if (t && t.key && !TANIMLAR.some((x) => x.key === t.key) && !EK_TANIM.some((x) => x.key === t.key)) EK_TANIM.push(t); }
const tumTanim = () => [...TANIMLAR, ...EK_TANIM];
export const tanimlar = tumTanim;
async function katalog(env) {
  return Promise.all(tumTanim().map(async (t) => { let d = {}; try { d = (await env.SIPARIS.get('app:' + t.key, 'json')) || {}; } catch (e) {}
    const kurulu = d.kaldirildi ? false : !!(d.kurulu || d.aktif || ((t.varsayilan_kurulu || t.varsayilanKurulu) && d.aktif !== false)), aktif = kurulu && (d.aktif !== undefined ? !!d.aktif : (VAR[t.key] || {}).aktif !== false && !!(t.varsayilan_kurulu || t.varsayilanKurulu));
    const oz = {}; (t.ozellikler || []).forEach((o) => { oz[o.k] = (d.ozellik || {})[o.k] !== undefined ? !!d.ozellik[o.k] : o.varsayilan !== false; });
    return { ...t, kurulu, kurulum_tarihi: d.kurulu || null, aktif, ozellik: oz }; }));
}
async function kurulumPanel(req, env, p, j) {
  if (p === '/apps/catalog' && req.method === 'GET') return j({ data: await katalog(env) });
  let v = {}; try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); }
  const t = tumTanim().find((x) => x.key === v.key); if (!t) return j({ hata: 'Uygulama bulunamadı.' }, 404);
  const oz = {}; (t.ozellikler || []).forEach((o) => { if (v.ozellik && v.ozellik[o.k] !== undefined) oz[o.k] = !!v.ozellik[o.k]; });
  let d = {}; try { d = (await env.SIPARIS.get('app:' + t.key, 'json')) || {}; } catch (e) {}
  if (p === '/apps/install' && req.method === 'POST') d = { ...d, kurulu: new Date().toISOString(), aktif: true, kaldirildi: false, ozellik: { ...(d.ozellik || {}), ...oz } };
  else if (p === '/apps/uninstall' && req.method === 'POST') d = { ...d, aktif: false, kurulu: null, kaldirildi: true };
  else if (p === '/apps/features' && req.method === 'PUT') d = { ...d, ozellik: { ...(d.ozellik || {}), ...oz } };
  else if (p === '/apps/toggle' && req.method === 'PUT') d = { ...d, aktif: !!v.aktif, ...(v.aktif ? { kurulu: d.kurulu || new Date().toISOString(), kaldirildi: false } : {}) };
  else return j({ hata: 'uç nokta bulunamadı' }, 404);
  await env.SIPARIS.put('app:' + t.key, JSON.stringify(d)); C.delete(t.key);
  return j({ data: (await katalog(env)).find((x) => x.key === t.key) });
}

// ================= Yönlendirme =================
// Herkese açık: /api/soru, /api/uye/davet, /api/bayi, /api/bayi/basvuru
export async function uyg2Public(req, env, p, j, url, K) {
  if (p === '/api/soru') return soruPublic(req, env, j, url, K);
  if (p === '/api/soru/benim') return soruBenim(req, env, j);
  if (p === '/api/uye/davet') return davetUye(req, env, j);
  if (p === '/api/bayi' || p === '/api/bayi/basvuru') return bayiPublic(req, env, j, p);
  return null;
}
// Panel: /apps/qty-discount, /apps/qa…, /apps/referral, /apps/dealer…
export async function uyg2Panel(req, env, p, j) {
  if (['/apps/catalog', '/apps/install', '/apps/uninstall', '/apps/features', '/apps/toggle'].includes(p)) return kurulumPanel(req, env, p, j);
  if (p === '/apps/qty-discount') { if (req.method === 'GET') return j({ data: await appAyar(env, 'adet', true) }); if (req.method === 'PUT') { let v = {}; try { v = await req.json(); } catch (e) {} return j({ data: await appYaz(env, 'adet', { aktif: !!v.aktif }) }); } }
  if (p === '/apps/qa' || p.startsWith('/apps/qa/')) return soruPanel(req, env, p, j);
  if (p === '/apps/referral') return davetPanel(req, env, p, j);
  if (p === '/apps/dealer' || p.startsWith('/apps/dealer/')) return bayiPanel(req, env, p, j);
  return null;
}
