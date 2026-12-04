// Siparişler › Taslaklar, Etiketler, Hediye kartları
// Hediye kartı: KV "hediye:<KOD>" { kod, ilk, bakiye, aktif, son (bitiş), alici, not, olusturma, hareket:[{ t, tutar, m, no }] }
//   Ödeme sayfasında kupon alanına yazılır; bakiye kadar (toplamı aşmadan) düşülür; sipariş iptalinde iade edilir.
// Taslak: KV "taslak-sip" [{ id, ad, veri (manuel sipariş formu), toplam, olusturma, guncelleme, yapan }]
// Etiket kütüphanesi: KV "siparis-etiketleri" [{ ad, renk }]
import { pazarlamaEpostasi, epostaDugme } from './eposta.js';
import { hediyeDO } from './canli.js';

const temiz = (x, n) => String(x == null ? '' : x).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
const yuv = (n) => Math.round((+n || 0) * 100) / 100;
const kodT = (k) => String(k || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 24);
const tlS = (n) => (+n || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' TL';
const EPOSTA = /^[^\s@<>"']{1,64}@[^\s@<>"']{1,190}\.[a-z]{2,24}$/i;

// ---------- Hediye kartı ----------
export async function hediyeKarti(env, kod) {
  const k = kodT(kod); if (!k) return null; const h = await env.SIPARIS.get('hediye:' + k, 'json'); if (!h) return null;
  if (!h.aktif) return { hata: 'Bu hediye kartı kullanıma kapalı.' };
  if (h.son && Date.parse(h.son) < Date.now()) return { hata: 'Bu hediye kartının süresi dolmuş.' };
  if (!(+h.bakiye > 0)) return { hata: 'Bu hediye kartının bakiyesi kalmadı.' };
  return h;
}
// Eşzamanlı siparişler için düşüm/iade tek Durable Object'ten geçer (canli.js hediyeIslem); DO yoksa (yerel) eski yol
export async function hediyeDus(env, o) {
  const g = o.hediye_karti; if (!g || !(g.tutar > 0)) return null;
  if (env.CANLI) { const r = await hediyeDO(env, { islem: 'dus', kod: g.kod, tutar: g.tutar, no: o.no }); return r.ok ? null : (r.hata || 'Hediye kartı kullanılamadı.'); }
  try { const g = o.hediye_karti; if (!g || !(g.tutar > 0)) return; const h = await env.SIPARIS.get('hediye:' + g.kod, 'json'); if (!h) return;
    h.bakiye = yuv(Math.max(0, h.bakiye - g.tutar)); h.hareket = [...(h.hareket || []), { t: new Date().toISOString(), tutar: -g.tutar, m: 'Sipariş #' + o.no, no: o.no }].slice(-200); await env.SIPARIS.put('hediye:' + g.kod, JSON.stringify(h)); } catch (e) {}
}
export async function hediyeIade(env, o) {
  if (env.CANLI) { const g = o.hediye_karti; if (!g || !(g.tutar > 0) || g.iade) return; try { const r = await hediyeDO(env, { islem: 'iade', kod: g.kod, tutar: g.tutar, no: o.no }); if (r.ok) g.iade = true; } catch (e) {} return; }
  try { const g = o.hediye_karti; if (!g || !(g.tutar > 0) || g.iade) return; const h = await env.SIPARIS.get('hediye:' + g.kod, 'json'); if (!h) return;
    if (!(h.hareket || []).some((x) => x.no === o.no && x.tutar < 0)) return;
    h.bakiye = yuv(h.bakiye + g.tutar); h.hareket = [...(h.hareket || []), { t: new Date().toISOString(), tutar: g.tutar, m: 'Sipariş #' + o.no + ' iptal edildi, bakiye iade', no: o.no }].slice(-200);
    await env.SIPARIS.put('hediye:' + g.kod, JSON.stringify(h)); g.iade = true; } catch (e) {}
}
const hkDisa = (h) => ({ code: h.kod, initial: h.ilk, balance: h.bakiye, active: !!h.aktif, expires_at: h.son || null, recipient: h.alici || '', note: h.not || '', created_at: h.olusturma, sent_at: h.gonderim || null, history: h.hareket || [] });
async function hediyeEposta(env, h) {
  if (!EPOSTA.test(h.alici || '')) return { ok: false, hata: 'Alıcının e-posta adresi yok.' };
  const govde = `<h1 style="font-size:22px;margin:0 0 10px">Size bir hediye kartı var 🎁</h1><p style="margin:0 0 14px">${h.not ? String(h.not).replace(/[<>&]/g, '') : 'Tohum Express alışverişlerinizde kullanabileceğiniz hediye kartınız aşağıda.'}</p>
<div style="border:2px dashed #1f6b3a;border-radius:14px;padding:18px;text-align:center;margin:16px 0"><div style="font-size:13px;color:#4b5a50">Hediye kartı kodu</div><div style="font-size:26px;font-weight:bold;letter-spacing:2px;color:#1f6b3a">${h.kod}</div><div style="font-size:15px;margin-top:6px">Bakiye: <b>${tlS(h.bakiye)}</b>${h.son ? ' · Son kullanım: ' + new Date(h.son).toLocaleDateString('tr-TR') : ''}</div></div>
<p style="margin:0 0 10px;font-size:14px">Kodu ödeme sayfasındaki “İndirim kuponu” alanına yazmanız yeterli. Bakiye birden çok alışverişte kullanılabilir.</p>${epostaDugme('https://tohumexpress.com/', 'Alışverişe başla')}`;
  const r = await pazarlamaEpostasi(env, { kime: h.alici, konu: 'Hediye kartınız: ' + tlS(h.bakiye), govde, alt: '' });
  if (r.ok) h.gonderim = new Date().toISOString(); return r;
}

export async function siparisEkApi(req, env, p, j, kim) {
  if (!/^\/(gift-cards|order-drafts|order-tags)(\/|$)/.test(p)) return null;
  let v = {}; if (['POST', 'PATCH', 'PUT'].includes(req.method)) { const t = await req.text(); if (t) { try { v = JSON.parse(t); } catch (e) { return j({ hata: 'biçim' }, 400); } } }
  const yapan = kim ? (kim.panel ? 'Panel' : (kim.ad || 'API')) : 'Panel';
  // ---- hediye kartları
  if (p === '/gift-cards' && req.method === 'GET') { const L = []; let c; do { const r = await env.SIPARIS.list({ prefix: 'hediye:', cursor: c }); for (const k of r.keys) { const h = await env.SIPARIS.get(k.name, 'json'); if (h) L.push(hkDisa(h)); } c = r.list_complete ? null : r.cursor; } while (c && L.length < 3000); return j({ data: L.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))) }); }
  if (p === '/gift-cards' && req.method === 'POST') {
    const tutar = yuv(String(v.amount || '').replace(',', '.')), adet = Math.max(1, Math.min(200, parseInt(v.count, 10) || 1)); if (!(tutar >= 1 && tutar <= 100000)) return j({ hata: 'Tutar 1 ile 100.000 TL arasında olmalı.' }, 422);
    const son = v.expires_at && !isNaN(Date.parse(v.expires_at)) ? new Date(v.expires_at).toISOString() : null, alici = temiz(v.recipient, 160).toLowerCase(); if (alici && !EPOSTA.test(alici)) return j({ hata: 'Alıcı e-postası geçersiz.' }, 422);
    const H = 'ABCDEFGHJKLMNPRSTUVYZ23456789', on = kodT(v.prefix || 'HK').slice(0, 6) || 'HK', out = [];
    for (let i = 0; i < adet; i++) { let kod; for (let d = 0; d < 5; d++) { kod = on + '-' + Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => H[b % H.length]).join('').replace(/^(.{4})/, '$1-'); if (!(await env.SIPARIS.get('hediye:' + kod)) && !(await env.SIPARIS.get('kupon:' + kod))) break; }
      const h = { kod, ilk: tutar, bakiye: tutar, aktif: true, son, alici: adet === 1 ? alici : '', not: temiz(v.note, 300), olusturma: new Date().toISOString(), hareket: [{ t: new Date().toISOString(), tutar, m: 'Kart oluşturuldu (' + yapan + ')' }] };
      if (adet === 1 && alici && v.send) await hediyeEposta(env, h);
      await env.SIPARIS.put('hediye:' + kod, JSON.stringify(h)); out.push(hkDisa(h)); }
    return j({ data: out }, 201);
  }
  let m = p.match(/^\/gift-cards\/([A-Z0-9-]{4,24})(\/send)?$/i);
  if (m) { const k = kodT(m[1]), h = await env.SIPARIS.get('hediye:' + k, 'json'); if (!h) return j({ hata: 'Hediye kartı bulunamadı.' }, 404);
    if (m[2] && req.method === 'POST') { if (v.recipient) { const a = temiz(v.recipient, 160).toLowerCase(); if (!EPOSTA.test(a)) return j({ hata: 'E-posta geçersiz.' }, 422); h.alici = a; } const r = await hediyeEposta(env, h); await env.SIPARIS.put('hediye:' + k, JSON.stringify(h)); return r.ok ? j({ data: hkDisa(h) }) : j({ hata: r.hata }, 502); }
    if (req.method === 'GET') return j({ data: hkDisa(h) });
    if (req.method === 'PATCH') { if (v.active != null) { h.aktif = !!v.active; h.hareket.push({ t: new Date().toISOString(), tutar: 0, m: (h.aktif ? 'Kullanıma açıldı' : 'Kullanıma kapatıldı') + ' (' + yapan + ')' }); }
      if (v.adjust != null) { const d = yuv(String(v.adjust).replace(',', '.')); if (d && h.bakiye + d >= 0) { h.bakiye = yuv(h.bakiye + d); h.hareket.push({ t: new Date().toISOString(), tutar: d, m: temiz(v.reason, 120) || 'Bakiye düzeltme (' + yapan + ')' }); } else if (d) return j({ hata: 'Bakiye eksiye düşemez.' }, 422); }
      if (v.expires_at !== undefined) h.son = v.expires_at && !isNaN(Date.parse(v.expires_at)) ? new Date(v.expires_at).toISOString() : null;
      if (v.note != null) h.not = temiz(v.note, 300); if (v.recipient != null) h.alici = temiz(v.recipient, 160).toLowerCase();
      await env.SIPARIS.put('hediye:' + k, JSON.stringify(h)); return j({ data: hkDisa(h) }); } }
  // ---- taslaklar
  const T = (await env.SIPARIS.get('taslak-sip', 'json')) || [];
  if (p === '/order-drafts' && req.method === 'GET') return j({ data: T });
  if (p === '/order-drafts' && req.method === 'POST') { if (!v.veri) return j({ hata: 'Taslak boş.' }, 422); const x = { id: 'D' + Date.now().toString(36).toUpperCase(), ad: temiz(v.ad, 120) || 'Taslak', veri: v.veri, toplam: yuv(v.toplam), olusturma: new Date().toISOString(), guncelleme: new Date().toISOString(), yapan };
    if (JSON.stringify(x.veri).length > 30000) return j({ hata: 'Taslak çok büyük.' }, 413); T.unshift(x); await env.SIPARIS.put('taslak-sip', JSON.stringify(T.slice(0, 200))); return j({ data: x }, 201); }
  m = p.match(/^\/order-drafts\/([A-Z0-9]{2,20})$/i);
  if (m) { const i = T.findIndex((x) => x.id === m[1]); if (i < 0) return j({ hata: 'Taslak bulunamadı.' }, 404);
    if (req.method === 'GET') return j({ data: T[i] });
    if (req.method === 'PATCH') { if (v.veri) T[i].veri = v.veri; if (v.ad != null) T[i].ad = temiz(v.ad, 120); if (v.toplam != null) T[i].toplam = yuv(v.toplam); T[i].guncelleme = new Date().toISOString(); await env.SIPARIS.put('taslak-sip', JSON.stringify(T)); return j({ data: T[i] }); }
    if (req.method === 'DELETE') { T.splice(i, 1); await env.SIPARIS.put('taslak-sip', JSON.stringify(T)); return j({ data: { silindi: m[1] } }); } }
  // ---- etiketler
  if (p === '/order-tags' && req.method === 'GET') return j({ data: (await env.SIPARIS.get('siparis-etiketleri', 'json')) || [] });
  if (p === '/order-tags' && req.method === 'PUT') { const L = (Array.isArray(v.tags) ? v.tags : []).map((x) => ({ ad: temiz(x.ad, 40), renk: /^#[0-9a-f]{6}$/i.test(x.renk || '') ? x.renk : '#64748b', aciklama: temiz(x.aciklama, 120) })).filter((x) => x.ad).slice(0, 60); await env.SIPARIS.put('siparis-etiketleri', JSON.stringify(L)); return j({ data: L }); }
  if (p === '/order-tags/rename' && req.method === 'POST') { // tüm siparişlerde etiketi yeniden adlandır ya da kaldır (yeni boşsa)
    const eski = temiz(v.from, 40), yeni = temiz(v.to, 40); if (!eski) return j({ hata: 'Etiket seçin.' }, 422); let n = 0, c;
    do { const r = await env.SIPARIS.list({ prefix: 'siparis:', cursor: c }); for (const k of r.keys) { const o = await env.SIPARIS.get(k.name, 'json'); if (!o || !(o.etiketler || []).includes(eski)) continue;
      o.etiketler = [...new Set(o.etiketler.map((x) => (x === eski ? yeni : x)).filter(Boolean))]; o.gecmis = [...(o.gecmis || []), { t: new Date().toISOString(), m: yeni ? `Etiket “${eski}” → “${yeni}”` : `Etiket “${eski}” kaldırıldı`, k: yapan }]; await env.SIPARIS.put(k.name, JSON.stringify(o)); n++; } c = r.list_complete ? null : r.cursor; } while (c);
    return j({ data: { degisen: n } }); }
  return j({ hata: 'uç nokta bulunamadı' }, 404);
}
