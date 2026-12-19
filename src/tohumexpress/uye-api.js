// Tohum Express üyelik: kayıt, giriş, çıkış, şifre sıfırlama, hesabım (bilgiler, adresler, siparişler).
// KV: "uye:<eposta>" üye kaydı (şifre PBKDF2-SHA256 ile), "uye-sip:<eposta>" sipariş numaraları, "uye-sifirla:<jeton>" (1 saat).
// Oturum: imzalı, HttpOnly "te_uye" çerezi (30 gün). Üyelik isteğe bağlıdır; üye olmadan sipariş verilebilir.
import { odemeAyar } from './odemeayar.js';
import { odenmemisKart } from './siparis-api.js';
import { guvenliMetin } from './temizlik.js';
import { epostaOlay } from './eposta.js';
import { ipAgi } from './canli.js';
import { yorumOdulu, uyeCuzdan } from './cuzdan.js';
import { odemeAnahtari, esitMi } from './pos.js';
import { smsGonder, smsAyar } from './sms.js';
import { tsMusteri, TS_HATA } from './oturum.js';
import { depoKoy, depoAl, depoSil } from './gorsel.js';

const CEREZ = 'te_uye', SURE = 30 * 86400, ITER = 100000;
const EPOSTA = /^[^\s@<>"'`,;()]+@[^\s@<>"'`,;()]+\.[a-zA-Z]{2,}$/;
const enc = new TextEncoder();
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
const esit = (a, b) => { a = String(a); b = String(b); let f = a.length ^ b.length; for (let i = 0; i < Math.max(a.length, b.length); i++) f |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0); return f === 0; };
const normE = (e) => String(e || '').trim().toLocaleLowerCase('tr').slice(0, 160);
const normT = (t) => String(t || '').replace(/\D/g, '').replace(/^90/, '').replace(/^0/, '').slice(-10);

async function sifreOzet(sifre, tuz) {
  const k = await crypto.subtle.importKey('raw', enc.encode(sifre), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(tuz), iterations: ITER }, k, 256));
}
async function anahtar(env) {
  const g = (env.API_ANAHTARI || '') + '|' + (env.PANEL_SIFRE || '') + '|uye-oturum';
  return crypto.subtle.importKey('raw', enc.encode(g), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
}
async function imza(env, s) { return hex(await crypto.subtle.sign('HMAC', await anahtar(env), enc.encode(s))); }
const cerezAl = (req) => { const m = (req.headers.get('cookie') || '').match(new RegExp('(?:^|;\\s*)' + CEREZ + '=([^;]+)')); return m ? decodeURIComponent(m[1]) : ''; };
async function oturumCerezi(env, u) { const bitis = Math.floor(Date.now() / 1000) + SURE, g = u.eposta + '|' + bitis + '|' + (u.surum || 1); return `${CEREZ}=${encodeURIComponent(g + '|' + (await imza(env, g)))}; Path=/; Max-Age=${SURE}; HttpOnly; Secure; SameSite=Lax`; }
const cikisCerezi = `${CEREZ}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`;

// Tek tıkla ayrılma bağlantısı (ekim hatırlatmaları ve bülten) — imzalı, giriş gerektirmez
export async function ayrilmaBaglantisi(env, eposta) { return 'https://tohumexpress.com/api/uye/ayril?e=' + encodeURIComponent(eposta) + '&t=' + (await imza(env, 'ayril|' + eposta)).slice(0, 32); }
// Oturumdaki üye (yoksa null). Şifre değişince "surum" artar, eski oturumlar geçersiz olur.
export async function uyeOturum(req, env) {
  if (!env.SIPARIS) return null;
  const c = cerezAl(req); if (!c) return null;
  const p = c.split('|'); if (p.length !== 4) return null;
  const [e, bitis, surum, im] = p; if (+bitis < Date.now() / 1000) return null;
  if (!esit(im, await imza(env, e + '|' + bitis + '|' + surum))) return null;
  const u = await env.SIPARIS.get('uye:' + e, 'json'); if (!u || String(u.surum || 1) !== surum) return null;
  // Hesap silinip aynı e-postayla yeniden açıldıysa, hesap kurulmadan önce verilmiş eski çerez geçmez
  if (u.olusturma && (+bitis - SURE) * 1000 < Date.parse(u.olusturma) - 5000) return null;
  return u;
}
const disa = (u) => ({ ad: u.ad, eposta: u.eposta, tel: u.tel, tel_dogrulandi: !!u.tel_dogrulandi, sifresiz: !!u.sifresiz, bulten: !!u.bulten, ekim_hatirlatma: (u.ekim_hatirlatma ?? !!u.bulten) === true, adresler: u.adresler || [], fatura: u.fatura || null, favoriler: u.favoriler || [], olusturma: u.olusturma });
const faturaAl = (f) => f && f.tip === 'kurumsal' ? { tip: 'kurumsal', unvan: guvenliMetin(f.unvan, 200), vd: guvenliMetin(f.vd, 80), vkn: String(f.vkn || '').replace(/\D/g, '').slice(0, 11) } : { tip: 'bireysel', ad: guvenliMetin(f && f.ad, 120), tckn: String((f && f.tckn) || '').replace(/\D/g, '').slice(0, 11) };
const metin = (x, n) => guvenliMetin(x, n);
const adresAl = (a) => ({ id: String((a && a.id) || crypto.randomUUID().slice(0, 8)).replace(/[^\w-]/g, '').slice(0, 12), baslik: metin(a && a.baslik, 30) || 'Adres', ad: metin(a && a.ad, 120), tel: metin(a && a.tel, 20).replace(/[^\d+]/g, ''), il: metin(a && a.il, 40), ilce: metin(a && a.ilce, 60), mahalle: metin(a && a.mahalle, 120), adres: metin(a && a.adres, 400), varsayilan: !!(a && a.varsayilan) });

async function sinir(env, req, ad, n, sure = 3600) { const k = ad + ':' + ipAgi(req), s = +(await env.SIPARIS.get(k)) || 0; if (s >= n) return false; await env.SIPARIS.put(k, String(s + 1), { expirationTtl: sure }); return true; }

// Üyenin siparişleri: kayıtlı numaralar + aynı e-posta ya da telefonla verilmiş siparişler (bir kez taranır, sonra dizinde tutulur)
async function siparisleriBagla(env, u) {
  const k = 'uye-sip:' + u.eposta, var_ = new Set((await env.SIPARIS.get(k, 'json')) || []); let c;
  const ad = []; do { const r = await env.SIPARIS.list({ prefix: 'siparis:', cursor: c }); ad.push(...r.keys.map((x) => x.name)); c = r.list_complete ? null : r.cursor; } while (c);
  const tel = normT(u.tel);
  for (const n of ad) { const no = +n.split(':')[1]; if (var_.has(no)) continue; const o = await env.SIPARIS.get(n, 'json'); if (!o || !o.musteri) continue; if (normE(o.musteri.eposta) === u.eposta || (false && tel.length === 10 && normT(o.musteri.tel) === tel)) var_.add(no); }
  await env.SIPARIS.put(k, JSON.stringify([...var_].sort((a, b) => b - a).slice(0, 500)));
}
// Sipariş kaydında çağrılır: oturumdaki üyeye ya da aynı e-postalı üyeye bağlar
export async function siparisiUyeyeBagla(env, req, kayit) {
  try {
    let u = await uyeOturum(req, env); if (!u && kayit.musteri.eposta) { const x = await env.SIPARIS.get('uye:' + normE(kayit.musteri.eposta), 'json'); if (x && x.dogrulandi !== false) u = x; } // doğrulanmamış hesaba e-postayla bağlanmaz
    if (!u) return; const k = 'uye-sip:' + u.eposta, L = (await env.SIPARIS.get(k, 'json')) || [];
    if (!L.includes(kayit.no)) { L.unshift(kayit.no); await env.SIPARIS.put(k, JSON.stringify(L.slice(0, 500))); }
  } catch (e) {}
}

const siparisOzet = (o) => ({ no: o.no, tarih: o.tarih, durum: o.durum, odeme: o.odeme, toplam: o.toplam, kargo: o.kargo, ara_toplam: o.ara_toplam, kalemler: o.kalemler.map((x) => ({ ad: x.ad, adet: x.adet, birim: x.birim, slug: x.slug, iptal: x.iptal || 0, iade: x.iade || 0 })), kargo_bilgi: o.kargo_bilgi || null, teslimat: { il: o.teslimat && o.teslimat.il, ilce: o.teslimat && o.teslimat.ilce } });


// ---------- SMS ile giriş / kayıt (NetGSM, tek kullanımlık kod) ----------
// KV "otp:<amac>:<tel>" {h, d (deneme), n (gönderim)} 5 dk; "uye-tel:<5xxxxxxxxx>" → e-posta (yalnız SMS koduyla doğrulanmış numara); "otp-ok:<jeton>" → tel (15 dk, kayıt formu için)
const OTP_SURE = 300;
const smsAcik = async (env) => { const a = await smsAyar(env); return !!(a.kullanici && a.sifre && a.baslik) && (await odemeAyar(env)).sms_giris !== false; };
const siteAdi = (req) => /ilaclamapompasi/.test(new URL(req.url).hostname) ? 'İlaçlama Pompası' : 'Tohum Express';
async function otpGonder(env, req, tel, amac) {
  const k = 'otp:' + amac + ':' + tel, onceki = (await env.SIPARIS.get(k, 'json')) || null;
  if (onceki && Date.now() - onceki.t < 60e3) return { hata: 'Yeni kod için ' + Math.ceil((60e3 - (Date.now() - onceki.t)) / 1000) + ' saniye bekleyin.', s: 429 };
  if (onceki && onceki.n >= 4) return { hata: 'Bu numaraya çok fazla kod gönderildi; birkaç dakika sonra tekrar deneyin.', s: 429 };
  const kod = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
  const r = await smsGonder(env, tel, `${siteAdi(req)} ${amac === 'kayit' ? 'üyelik' : amac === 'bagla' ? 'telefon doğrulama' : 'giriş'} kodunuz: ${kod}. Kod 5 dakika geçerlidir; kimseyle paylaşmayın.`, 'otp');
  if (!r.ok) return { hata: /çok fazla/.test(r.hata || '') ? 'Bu numaraya bugün çok fazla SMS gönderildi; e-postayla devam edin.' : 'SMS gönderilemedi; biraz sonra tekrar deneyin ya da e-postayla devam edin.', s: 502 };
  await env.SIPARIS.put(k, JSON.stringify({ h: await sifreOzet(kod, k), d: 0, n: (onceki ? onceki.n : 0) + 1, t: Date.now() }), { expirationTtl: OTP_SURE });
  return { ok: true };
}
async function otpDogrula(env, tel, amac, kod) {
  const k = 'otp:' + amac + ':' + tel, x = await env.SIPARIS.get(k, 'json');
  if (!x || Date.now() - x.t > OTP_SURE * 1000) return 'Kodun süresi doldu; yeni kod isteyin.';
  if (x.d >= 5) { await env.SIPARIS.delete(k); return 'Çok fazla hatalı deneme; yeni kod isteyin.'; }
  if (!/^\d{6}$/.test(kod) || !esit(await sifreOzet(kod, k), x.h)) { x.d++; await env.SIPARIS.put(k, JSON.stringify(x), { expirationTtl: OTP_SURE }); return 'Kod hatalı.'; }
  await env.SIPARIS.delete(k); return null;
}
const telUye = async (env, tel) => { const e = await env.SIPARIS.get('uye-tel:' + tel); if (!e) return null; const u = await env.SIPARIS.get('uye:' + e, 'json'); return u && u.tel_dogrulandi && normT(u.tel) === tel ? u : null; };
// E-posta doğrulanmadan önce kurulan SMS bağlantısını kaldırır (başkası kurbanın e-postasıyla kendi telefonunu bağlamış olabilir); eski oturumlar da düşer
async function onDogrulamaTelKaldir(env, u) {
  if (!u.tel_dogrulandi) return;
  const t = normT(u.tel); if (t && (await env.SIPARIS.get('uye-tel:' + t)) === u.eposta) await env.SIPARIS.delete('uye-tel:' + t);
  u.tel_dogrulandi = false; delete u.sifresiz; u.surum = (u.surum || 1) + 1;
}
// Ödeme sonrası "Hesabımı oluştur": bu tarayıcıya imzalı izi verilmiş sipariş (gerçek bir sipariş gerektirir; robot doğrulaması aranmaz)
async function sipIzli(req, env, no) {
  try { const iz = String((req.headers.get('cookie') || '').match(/(?:^|;\s*)te_sip=([^;]+)/)?.[1] || '').split(','); for (const x of iz.slice(-5)) { const [n, t] = x.split('.'); if (String(n) === String(no) && /^\d+$/.test(n) && esitMi(t, await odemeAnahtari(env, +n))) return true; } } catch (e) {}
  return false;
}
export async function uyeApi(req, env, p, j) {
  if (!p.startsWith('/api/uye/')) return null;
  if (!env.SIPARIS) return j({ hata: 'kayıt alanı yok' }, 503);
  if (req.method !== 'GET') { const o = req.headers.get('origin'), sfs = req.headers.get('sec-fetch-site'); let oh = null; try { oh = o ? new URL(o).host : null; } catch (e) { oh = '?'; } if ((oh && oh !== new URL(req.url).host) || (sfs && !['same-origin', 'none'].includes(sfs))) return j({ hata: 'yetkisiz istek' }, 403); }
  if (p === '/api/uye/dogrula' && req.method === 'GET') {
    const q = new URL(req.url).searchParams, e = normE(q.get('e')), t = String(q.get('t') || '');
    if (!EPOSTA.test(e) || !esit(t, (await imza(env, 'dogrula|' + e)).slice(0, 32))) return new Response(null, { status: 302, headers: { Location: '/giris?dogrulama=gecersiz' } });
    const u = await env.SIPARIS.get('uye:' + e, 'json');
    if (u && u.dogrulandi === false) {
      const o = await uyeOturum(req, env).catch(() => null), yabanci = !o || o.eposta !== u.eposta;
      // Bağlantı, hesabı açan tarayıcıdan başka yerde açıldıysa: hesabı başkası bu e-postayla açmış olabilir.
      // Kayıtta verilen şifre ve oturumlar geçersiz olur; e-postanın sahibi yeni şifresini belirler.
      let jeton = null;
      if (yabanci) { await onDogrulamaTelKaldir(env, u); delete u.sifresiz; u.tuz = crypto.randomUUID(); u.sifre = await sifreOzet(hex(crypto.getRandomValues(new Uint8Array(24))), u.tuz); u.surum = (u.surum || 1) + 1; jeton = hex(crypto.getRandomValues(new Uint8Array(24))); await env.SIPARIS.put('uye-sifirla:' + jeton, e, { expirationTtl: 3600 }); }
      u.dogrulandi = true; u.dogrulama_t = new Date().toISOString(); await env.SIPARIS.put('uye:' + e, JSON.stringify(u)); await siparisleriBagla(env, u); await epostaOlay(env, 'hosgeldin', { ad: u.ad, eposta: u.eposta });
      if (jeton) return new Response(null, { status: 302, headers: { Location: '/giris?sifirla=' + jeton + '&dogrulandi=1' } });
    }
    return new Response(null, { status: 302, headers: { Location: '/hesabim?dogrulandi=1' } });
  }
  if (p === '/api/uye/ayril' && req.method === 'GET') {
    const q = new URL(req.url).searchParams, e = normE(q.get('e')), t = String(q.get('t') || '');
    const sayfa = (m) => new Response(`<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>E-posta tercihi | Tohum Express</title></head><body style="font-family:system-ui,sans-serif;background:#f3f6f1;display:grid;place-items:center;min-height:100vh;margin:0;padding:16px"><div style="background:#fff;border-radius:16px;padding:28px;max-width:420px;text-align:center"><h1 style="font-size:20px;color:#163a24;margin:0 0 8px">${m}</h1><p style="color:#5b6b60;margin:0 0 16px">Tercihlerinizi istediğiniz zaman Hesabım › Hesap ve bildirimler bölümünden değiştirebilirsiniz.</p><a href="/" style="color:#1f6b3a;font-weight:700">tohumexpress.com</a></div></body></html>`, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
    if (!EPOSTA.test(e) || !esit(t, (await imza(env, 'ayril|' + e)).slice(0, 32))) return sayfa('Bağlantı geçersiz');
    const u = await env.SIPARIS.get('uye:' + e, 'json'); if (u) { u.ekim_hatirlatma = false; u.bulten = false; await env.SIPARIS.put('uye:' + e, JSON.stringify(u)); }
    await env.SIPARIS.delete('abone:' + e); await env.SIPARIS.put('abone-ret:' + e, new Date().toISOString());
    return sayfa('E-posta bildirimleri kapatıldı');
  }
  const yol = p.slice(9), oku = async () => { try { return JSON.parse((await req.text()).slice(0, 20000)); } catch (e) { return null; } };
  const jc = (d, s, cerez) => { const r = j(d, s); const y = new Response(r.body, r); y.headers.append('Set-Cookie', cerez); y.headers.set('Cache-Control', 'no-store'); return y; };

  if (yol === 'sms-durum' && req.method === 'GET') return j({ data: { acik: await smsAcik(env) } });
  if (yol === 'sms-kod' && req.method === 'POST') {
    const v = await oku(); if (!v) return j({ hata: 'biçim' }, 400);
    const tel = normT(v.tel), amac = v.amac === 'kayit' ? 'kayit' : 'giris';
    if (!/^5\d{9}$/.test(tel)) return j({ hata: 'Cep telefonu numaranızı 5XX XXX XX XX biçiminde yazın.' }, 422);
    if (!(await smsAcik(env))) return j({ hata: 'SMS ile giriş şu an kullanılamıyor; e-postayla devam edin.' }, 503);
    if (!(await tsMusteri(env, req))) return j({ hata: TS_HATA, ts: true }, 403);
    if (!(await sinir(env, req, 'uye-otp', 8))) return j({ hata: 'Kısa sürede çok fazla kod istendi; biraz sonra tekrar deneyin.' }, 429);
    const var_ = await telUye(env, tel);
    if (amac === 'giris' && !var_) return j({ hata: 'Bu numarayla doğrulanmış bir üyelik yok. Üye olun ya da e-postayla giriş yapın.', yok: true }, 404);
    if (amac === 'kayit' && var_) return j({ hata: 'Bu numarayla bir üyelik var; SMS ile giriş yapın.', var: true }, 409);
    const r = await otpGonder(env, req, tel, amac); return r.ok ? j({ ok: true, sure: OTP_SURE }) : j({ hata: r.hata }, r.s);
  }
  if (yol === 'sms-dogrula' && req.method === 'POST') {
    const v = await oku(); if (!v) return j({ hata: 'biçim' }, 400);
    const tel = normT(v.tel), amac = v.amac === 'kayit' ? 'kayit' : 'giris';
    if (!(await sinir(env, req, 'uye-otp-d', 30, 900))) return j({ hata: 'Çok fazla deneme; 15 dakika sonra tekrar deneyin.' }, 429);
    const h = await otpDogrula(env, tel, amac, String(v.kod || '').replace(/\D/g, '')); if (h) return j({ hata: h }, 422);
    if (amac === 'kayit') { const t = hex(crypto.getRandomValues(new Uint8Array(18))); await env.SIPARIS.put('otp-ok:' + t, tel, { expirationTtl: 900 }); return j({ data: { jeton: t, tel } }); }
    const u = await telUye(env, tel); if (!u) return j({ hata: 'Üyelik bulunamadı.' }, 404);
    if (u.dogrulandi === false) return j({ hata: 'SMS ile giriş için önce e-posta adresinizi doğrulayın: size gönderdiğimiz bağlantıyı açın.', dogrulama: true }, 403);
    u.son_giris = new Date().toISOString(); await env.SIPARIS.put('uye:' + u.eposta, JSON.stringify(u));
    return jc({ data: disa(u) }, 200, await oturumCerezi(env, u));
  }
  if (yol === 'kayit' && req.method === 'POST') {
    const v = await oku(); if (!v) return j({ hata: 'biçim' }, 400);
    if (!(v.siparis_no && (await sipIzli(req, env, v.siparis_no))) && !(await tsMusteri(env, req))) return j({ hata: TS_HATA, ts: true }, 403);
    const jt = /^[0-9a-f]{36}$/.test(String(v.tel_jeton || '')) ? await env.SIPARIS.get('otp-ok:' + v.tel_jeton) : null; if (v.tel_jeton && !jt) return j({ hata: 'Telefon doğrulamasının süresi doldu; kodu yeniden isteyin.' }, 422);
    const e = normE(v.eposta), ad = metin(v.ad, 120), tel = jt || metin(v.tel, 20).replace(/[^\d+]/g, ''), sifre = jt && !v.sifre ? hex(crypto.getRandomValues(new Uint8Array(24))) : String(v.sifre || '');
    if (ad.length < 3) return j({ hata: 'Adınızı ve soyadınızı yazın.' }, 422);
    if (!EPOSTA.test(e)) return j({ hata: 'Geçerli bir e-posta adresi yazın.' }, 422);
    if (tel && normT(tel).length !== 10) return j({ hata: 'Telefon numarasını 10 haneli yazın (5XX XXX XX XX).' }, 422);
    if (sifre.length < 8 || sifre.length > 128) return j({ hata: 'Şifre en az 8 karakter olmalı.' }, 422);
    if (v.kvkk !== true) return j({ hata: 'Devam etmek için Üyelik Sözleşmesi ve KVKK Aydınlatma Metni onayını işaretleyin.' }, 422);
    if (!(await sinir(env, req, 'uye-kayit', 10))) return j({ hata: 'Kısa sürede çok fazla deneme yapıldı; biraz sonra tekrar deneyin.' }, 429);
    if (await env.SIPARIS.get('uye:' + e)) return j({ hata: 'Bu e-posta adresiyle zaten bir hesap var. Giriş yapın ya da şifrenizi sıfırlayın.', var: true }, 409);
    const tuz = crypto.randomUUID(), simdi = new Date().toISOString();
    const u = { id: crypto.randomUUID(), ad, eposta: e, tel, tuz, sifre: await sifreOzet(sifre, tuz), surum: 1, olusturma: simdi, bulten: v.bulten === true, kvkk: { t: simdi, ip_ag: ipAgi(req), metin: 'Üyelik Sözleşmesi ve KVKK Aydınlatma Metni onaylandı' }, adresler: [], kaynak: v.siparis_no ? (v.kanal === 'eposta' ? 'siparis-eposta' : 'siparis-sonrasi') : 'kayit', kaynak_siparis: v.siparis_no ? String(v.siparis_no).replace(/\D/g, '').slice(0, 12) || null : null };
    if (jt) { if (await telUye(env, jt)) return j({ hata: 'Bu numarayla bir üyelik var; SMS ile giriş yapın.', var: true }, 409); u.tel_dogrulandi = true; u.sifresiz = !v.sifre; await env.SIPARIS.put('uye-tel:' + jt, e); await env.SIPARIS.delete('otp-ok:' + v.tel_jeton); }
    u.dogrulandi = false; // e-posta doğrulanana kadar eski siparişler bağlanmaz, puan/kupon görünmez
    await env.SIPARIS.put('uye:' + e, JSON.stringify(u));
    try { // bu tarayıcıdan az önce verilmiş (imzalı izi olan) ve aynı e-postalı siparişler hemen bağlanır
      const iz = String((req.headers.get('cookie') || '').match(/(?:^|;\s*)te_sip=([^;]+)/)?.[1] || '').split(','), L = [];
      for (const x of iz.slice(-5)) { const [no, t] = x.split('.'); if (!/^\d+$/.test(no) || !esitMi(t, await odemeAnahtari(env, +no))) continue; const o = await env.SIPARIS.get('siparis:' + no, 'json'); if (o && normE(o.musteri && o.musteri.eposta) === e) L.push(+no); }
      if (L.length) await env.SIPARIS.put('uye-sip:' + e, JSON.stringify(L.sort((a, b) => b - a)));
    } catch (x) {}
    await epostaOlay(env, 'dogrula', { ad: u.ad, eposta: u.eposta, baglanti: new URL(req.url).origin + '/api/uye/dogrula?e=' + encodeURIComponent(e) + '&t=' + (await imza(env, 'dogrula|' + e)).slice(0, 32) });
    return jc({ data: disa(u) }, 201, await oturumCerezi(env, u));
  }
  if (yol === 'giris' && req.method === 'POST') {
    const v = await oku(); if (!v) return j({ hata: 'biçim' }, 400);
    if (!(await tsMusteri(env, req))) return j({ hata: TS_HATA, ts: true }, 403);
    const e = normE(v.eposta);
    if (!(await sinir(env, req, 'uye-giris', 20, 900))) return j({ hata: 'Çok fazla hatalı deneme. 15 dakika sonra tekrar deneyin.' }, 429);
    const u = EPOSTA.test(e) ? await env.SIPARIS.get('uye:' + e, 'json') : null;
    const ozet = await sifreOzet(String(v.sifre || ''), u ? u.tuz : 'yok');
    if (!u || !esit(ozet, u.sifre)) return j({ hata: 'E-posta adresi ya da şifre hatalı.' }, 401);
    if (u.dogrulandi === false && (await odemeAyar(env)).eposta_dogrulama) return j({ hata: 'Giriş için e-posta adresinizi doğrulayın: size gönderdiğimiz bağlantıyı açın.', dogrulama: true }, 403);
    u.son_giris = new Date().toISOString(); await env.SIPARIS.put('uye:' + e, JSON.stringify(u));
    return jc({ data: disa(u) }, 200, await oturumCerezi(env, u));
  }
  if (yol === 'cikis' && req.method === 'POST') return jc({ ok: true }, 200, cikisCerezi);
  if (yol === 'sifre-unuttum' && req.method === 'POST') {
    const v = await oku(); const e = normE(v && v.eposta);
    if (!(await tsMusteri(env, req))) return j({ hata: TS_HATA, ts: true }, 403);
    if (!(await sinir(env, req, 'uye-sifre', 5))) return j({ hata: 'Çok fazla istek; biraz sonra tekrar deneyin.' }, 429);
    const u = EPOSTA.test(e) ? await env.SIPARIS.get('uye:' + e, 'json') : null;
    if (u) { const t = hex(crypto.getRandomValues(new Uint8Array(24))); await env.SIPARIS.put('uye-sifirla:' + t, e, { expirationTtl: 3600 }); await epostaOlay(env, 'sifre', { ad: u.ad, eposta: u.eposta, baglanti: 'https://tohumexpress.com/giris?sifirla=' + t }); }
    return j({ ok: true }); // hesap var mı yok mu belli edilmez
  }
  if (yol === 'sifre-sifirla' && req.method === 'POST') {
    const v = await oku(); const t = String((v && v.jeton) || '').replace(/[^a-f0-9]/g, ''), sifre = String((v && v.sifre) || '');
    if (sifre.length < 8 || sifre.length > 128) return j({ hata: 'Şifre en az 8 karakter olmalı.' }, 422);
    const e = t.length === 48 ? await env.SIPARIS.get('uye-sifirla:' + t) : null; if (!e) return j({ hata: 'Bağlantının süresi dolmuş ya da daha önce kullanılmış. Yeni bağlantı isteyin.' }, 410);
    const u = await env.SIPARIS.get('uye:' + e, 'json'); if (!u) return j({ hata: 'Hesap bulunamadı.' }, 404);
    if (u.dogrulandi === false) { await onDogrulamaTelKaldir(env, u); u.dogrulandi = true; u.dogrulama_t = new Date().toISOString(); await siparisleriBagla(env, u); }
    delete u.sifresiz; u.tuz = crypto.randomUUID(); u.sifre = await sifreOzet(sifre, u.tuz); u.surum = (u.surum || 1) + 1;
    await env.SIPARIS.put('uye:' + e, JSON.stringify(u)); await env.SIPARIS.delete('uye-sifirla:' + t);
    return jc({ data: disa(u) }, 200, await oturumCerezi(env, u));
  }
  // Oturum gerektirenler
  const u = await uyeOturum(req, env);
  if (yol === 'durum' && req.method === 'GET') return j({ giris: !!u }); // oturum var mı (401 üretmeden): tema katmanı /api/uye/ben çağrısını buna göre atlar
  if (!u) return j({ hata: 'Giriş yapmanız gerekiyor.' }, 401);
  if (yol === 'ben' && req.method === 'GET') return j({ data: disa(u) });
  if (yol === 'ben' && req.method === 'PUT') {
    const v = await oku(); if (!v) return j({ hata: 'biçim' }, 400);
    if (v.ad !== undefined) { const a = metin(v.ad, 120); if (a.length < 3) return j({ hata: 'Adınızı ve soyadınızı yazın.' }, 422); u.ad = a; }
    if (v.tel !== undefined) { const t = metin(v.tel, 20).replace(/[^\d+]/g, ''); if (t && normT(t).length !== 10) return j({ hata: 'Telefon numarası 10 haneli olmalı.' }, 422); if (normT(t) !== normT(u.tel) && u.tel_dogrulandi) { u.tel_dogrulandi = false; if ((await env.SIPARIS.get('uye-tel:' + normT(u.tel))) === u.eposta) await env.SIPARIS.delete('uye-tel:' + normT(u.tel)); } u.tel = t; }
    if (v.bulten !== undefined) { u.bulten = !!v.bulten; if (u.bulten) await env.SIPARIS.delete('abone-ret:' + u.eposta); else { await env.SIPARIS.delete('abone:' + u.eposta); await env.SIPARIS.put('abone-ret:' + u.eposta, new Date().toISOString()); } }
    if (v.ekim_hatirlatma !== undefined) u.ekim_hatirlatma = !!v.ekim_hatirlatma;
    if (v.fatura !== undefined) u.fatura = v.fatura ? faturaAl(v.fatura) : null;
    if (v.favoriler !== undefined) { if (!Array.isArray(v.favoriler)) return j({ hata: 'favoriler dizi olmalı' }, 422); u.favoriler = [...new Set(v.favoriler.map((x) => String(x).replace(/[^a-z0-9-]/g, '').slice(0, 120)).filter(Boolean))].slice(0, 200); }
    if (v.adresler !== undefined) { if (!Array.isArray(v.adresler) || v.adresler.length > 10) return j({ hata: 'En çok 10 adres kaydedilebilir.' }, 422); u.adresler = v.adresler.map(adresAl); if (u.adresler.length && !u.adresler.some((a) => a.varsayilan)) u.adresler[0].varsayilan = true; }
    if (v.yeni_sifre !== undefined) {
      if (!u.sifresiz && !esit(await sifreOzet(String(v.eski_sifre || ''), u.tuz), u.sifre)) return j({ hata: 'Mevcut şifre hatalı.' }, 422); delete u.sifresiz;
      if (String(v.yeni_sifre).length < 8) return j({ hata: 'Yeni şifre en az 8 karakter olmalı.' }, 422);
      u.tuz = crypto.randomUUID(); u.sifre = await sifreOzet(String(v.yeni_sifre), u.tuz); u.surum = (u.surum || 1) + 1;
      await env.SIPARIS.put('uye:' + u.eposta, JSON.stringify(u)); return jc({ data: disa(u) }, 200, await oturumCerezi(env, u));
    }
    await env.SIPARIS.put('uye:' + u.eposta, JSON.stringify(u)); return j({ data: disa(u) });
  }
  if (yol === 'cuzdan' && req.method === 'GET') { if (u.dogrulandi === false) return j({ data: { dogrulanmadi: true, bakiye: 0, hareket: [], kuponlar: [], ayar: { aktif: true } } }); return j({ data: await uyeCuzdan(env, u.eposta) }); }
  if (yol === 'dogrula-gonder' && req.method === 'POST') {
    if (u.dogrulandi !== false) return j({ ok: true });
    if (!(await sinir(env, req, 'uye-dogrula', 5))) return j({ hata: 'Kısa sürede çok fazla istek; biraz sonra tekrar deneyin.' }, 429);
    await epostaOlay(env, 'dogrula', { ad: u.ad, eposta: u.eposta, baglanti: new URL(req.url).origin + '/api/uye/dogrula?e=' + encodeURIComponent(u.eposta) + '&t=' + (await imza(env, 'dogrula|' + u.eposta)).slice(0, 32) });
    return j({ ok: true });
  }
  if (yol === 'siparisler' && req.method === 'GET') {
    const L = (await env.SIPARIS.get('uye-sip:' + u.eposta, 'json')) || [];
    const S = (await Promise.all(L.slice(0, 100).map((n) => env.SIPARIS.get('siparis:' + n, 'json')))).filter(Boolean).filter((o) => !odenmemisKart(o)).map(siparisOzet);
    return j({ data: S });
  }
  // Gelince haber ver: üyenin e-postasıyla verilmiş talepler
  if (yol === 'haberler' && req.method === 'GET') {
    const ad = []; let c; do { const r = await env.SIPARIS.list({ prefix: 'haber:', cursor: c }); ad.push(...r.keys.map((x) => x.name)); c = r.list_complete ? null : r.cursor; } while (c);
    const L = []; for (const k of ad) { const T = (await env.SIPARIS.get(k, 'json')) || []; T.filter((x) => x.e === u.eposta).forEach((x) => L.push({ slug: k.slice(6), secenek: x.v || '', tarih: x.t })); }
    return j({ data: L.sort((a, b) => (b.tarih || '').localeCompare(a.tarih || '')) });
  }
  if (yol === 'haberler' && req.method === 'DELETE') {
    const v = await oku(); const slug = String((v && v.slug) || '').replace(/[^a-z0-9-]/g, ''); if (!slug) return j({ hata: 'ürün' }, 422);
    const k = 'haber:' + slug, T = (await env.SIPARIS.get(k, 'json')) || []; await env.SIPARIS.put(k, JSON.stringify(T.filter((x) => !(x.e === u.eposta && (x.v || '') === String(v.secenek || ''))))); return j({ ok: true });
  }
  // Yorumlar: yalnız teslim edilmiş siparişlerdeki ürünlere, ürün başına bir yorum
  if (yol === 'yorumlar' && req.method === 'GET') {
    const L = (await env.SIPARIS.get('uye-sip:' + u.eposta, 'json')) || [], S = (await Promise.all(L.slice(0, 100).map((n) => env.SIPARIS.get('siparis:' + n, 'json')))).filter(Boolean).filter((o) => !odenmemisKart(o));
    const yaz = (await env.SIPARIS.get('uye-yorum:' + u.eposta, 'json')) || [], yazilan = (await Promise.all(yaz.map((id) => env.SIPARIS.get('yorum:' + id, 'json')))).filter(Boolean);
    const yazSlug = new Set(yazilan.map((x) => x.slug)), bek = new Map();
    S.filter((o) => o.durum === 'teslim_edildi').forEach((o) => o.kalemler.forEach((x) => { const s = String(x.slug || '').split('|')[0]; if (s && !yazSlug.has(s) && x.adet > (x.iptal || 0) + (x.iade || 0) && !bek.has(s)) bek.set(s, { slug: s, ad: x.ad, siparis_no: o.no, tarih: o.guncelleme || o.tarih }); }));
    return j({ data: { bekleyen: [...bek.values()], yazilan: yazilan.map((x) => ({ id: x.id, slug: x.slug, urun_ad: x.urun_ad, puan: x.puan, metin: x.metin, durum: x.durum, tarih: x.tarih })) } });
  }
  if (yol === 'yorum' && req.method === 'POST') {
    const v = await oku(); if (!v) return j({ hata: 'biçim' }, 400);
    const slug = String(v.slug || '').replace(/[^a-z0-9-]/g, ''), puan = parseInt(v.puan, 10), metin = guvenliMetin(v.metin, 1000, true);
    if (!(puan >= 1 && puan <= 5)) return j({ hata: 'Puan verin (1–5 yıldız).' }, 422);
    if (!(await sinir(env, req, 'uye-yorum', 30))) return j({ hata: 'Çok fazla deneme; biraz sonra tekrar deneyin.' }, 429);
    const L = (await env.SIPARIS.get('uye-sip:' + u.eposta, 'json')) || []; let kalem = null, sno = null;
    for (const n of L.slice(0, 100)) { const o = await env.SIPARIS.get('siparis:' + n, 'json'); if (!o || o.durum !== 'teslim_edildi') continue; const x = o.kalemler.find((y) => String(y.slug || '').split('|')[0] === slug); if (x) { kalem = x; sno = o.no; break; } }
    if (!kalem) return j({ hata: 'Bu ürüne yalnız teslim edilmiş bir siparişinizden sonra yorum yazabilirsiniz.' }, 403);
    const yaz = (await env.SIPARIS.get('uye-yorum:' + u.eposta, 'json')) || [];
    for (const id of yaz) { const y = await env.SIPARIS.get('yorum:' + id, 'json'); if (y && y.slug === slug) return j({ hata: 'Bu ürüne zaten yorum yazdınız.' }, 409); }
    const p = String(u.ad || '').trim().split(/\s+/), k = p.length > 1 ? p[0] + ' ' + p[p.length - 1][0] + '.' : (p[0] || 'Müşteri');
    const id = new Date().toISOString().replace(/\D/g, '').slice(0, 14) + '-' + crypto.randomUUID().slice(0, 6);
    const y = { id, slug, urun_ad: String(kalem.ad || '').slice(0, 200), puan, metin, k, eposta: u.eposta, siparis_no: sno, durum: 'bekliyor', tarih: new Date().toISOString() };
    await env.SIPARIS.put('yorum:' + id, JSON.stringify(y)); yaz.unshift(id); await env.SIPARIS.put('uye-yorum:' + u.eposta, JSON.stringify(yaz.slice(0, 500)));
    return j({ data: { id, durum: 'bekliyor' } }, 201);
  }
  if (yol === 'tel-kod' && req.method === 'POST') { const tel = normT(u.tel); if (!/^5\d{9}$/.test(tel)) return j({ hata: 'Önce geçerli bir cep telefonu kaydedin.' }, 422); if (!(await smsAcik(env))) return j({ hata: 'SMS şu an kullanılamıyor.' }, 503);
    if (!(await sinir(env, req, 'uye-otp', 8))) return j({ hata: 'Kısa sürede çok fazla kod istendi.' }, 429); const o = await telUye(env, tel); if (o && o.eposta !== u.eposta) return j({ hata: 'Bu numara başka bir üyelikte doğrulanmış.' }, 409);
    const r = await otpGonder(env, req, tel, 'bagla'); return r.ok ? j({ ok: true }) : j({ hata: r.hata }, r.s); }
  if (yol === 'tel-dogrula' && req.method === 'POST') { const v = await oku() || {}, tel = normT(u.tel); if (!(await sinir(env, req, 'uye-otp-d', 30, 900))) return j({ hata: 'Çok fazla deneme.' }, 429);
    const h = await otpDogrula(env, tel, 'bagla', String(v.kod || '').replace(/\D/g, '')); if (h) return j({ hata: h }, 422);
    u.tel_dogrulandi = true; await env.SIPARIS.put('uye:' + u.eposta, JSON.stringify(u)); await env.SIPARIS.put('uye-tel:' + tel, u.eposta); return j({ data: disa(u) }); }
  if (yol === 'hesap-sil' && req.method === 'POST') {
    const v = await oku(); if (!v || (!u.sifresiz && !esit(await sifreOzet(String(v.sifre || ''), u.tuz), u.sifre))) return j({ hata: 'Şifre hatalı.' }, 422);
    if (u.tel_dogrulandi && (await env.SIPARIS.get('uye-tel:' + normT(u.tel))) === u.eposta) await env.SIPARIS.delete('uye-tel:' + normT(u.tel));
    await env.SIPARIS.delete('uye:' + u.eposta); await env.SIPARIS.delete('uye-sip:' + u.eposta);
    return jc({ ok: true }, 200, cikisCerezi);
  }
  return j({ hata: 'uç nokta bulunamadı' }, 404);
}

// Panel: üye listesi (şifre ve tuz verilmez)
export async function uyeListesi(env) {
  const ad = []; let c; do { const r = await env.SIPARIS.list({ prefix: 'uye:', cursor: c }); ad.push(...r.keys.map((x) => x.name)); c = r.list_complete ? null : r.cursor; } while (c);
  return (await Promise.all(ad.slice(0, 2000).map((k) => env.SIPARIS.get(k, 'json')))).filter(Boolean).map((u) => ({ ad: u.ad, eposta: u.eposta, tel: u.tel, bulten: !!u.bulten, olusturma: u.olusturma, son_giris: u.son_giris || null, kaynak: u.kaynak || 'kayit' }));
}

// Panel: yorumlar (liste, onay/ret, sil). Onaylananlar "yorum-urun:<slug>" listesinde ürün sayfası biçiminde tutulur.
async function urunYorumlariniYaz(env, slug) {
  const ad = []; let c; do { const r = await env.SIPARIS.list({ prefix: 'yorum:', cursor: c }); ad.push(...r.keys.map((x) => x.name)); c = r.list_complete ? null : r.cursor; } while (c);
  const L = (await Promise.all(ad.map((k) => env.SIPARIS.get(k, 'json')))).filter((y) => y && y.slug === slug && y.durum === 'onayli').sort((a, b) => b.tarih.localeCompare(a.tarih));
  await env.SIPARIS.put('yorum-urun:' + slug, JSON.stringify(L.map((y) => ({ y: y.puan, b: null, m: y.metin || null, t: y.tarih.slice(0, 10), k: y.k, a: 0, yeni: 1, ...((y.fotolar || []).length ? { f: y.fotolar.map((_, i) => '/yorum-foto/' + y.id + '/' + i) } : {}) }))));
}
export async function urunYorumlari(env, slug) { if (!env.SIPARIS || !/^[a-z0-9-]{3,}$/.test(slug)) return []; return (await env.SIPARIS.get('yorum-urun:' + slug, 'json')) || []; }
export async function yorumApi(req, env, p, j) {
  if (!(p === '/reviews' || p.startsWith('/reviews/'))) return null;
  if (p === '/reviews' && req.method === 'GET') {
    const ad = []; let c; do { const r = await env.SIPARIS.list({ prefix: 'yorum:', cursor: c }); ad.push(...r.keys.map((x) => x.name)); c = r.list_complete ? null : r.cursor; } while (c);
    return j({ data: (await Promise.all(ad.slice(-1000).map((k) => env.SIPARIS.get(k, 'json')))).filter(Boolean).sort((a, b) => b.tarih.localeCompare(a.tarih)) });
  }
  { const f = p.match(/^\/reviews\/([\w-]{8,40})\/foto\/(\d)$/); if (f && req.method === 'GET') { const y = await env.SIPARIS.get('yorum:' + f[1], 'json'); return fotoYanit(env, y, +f[2], 'private, no-store'); } }
  const m = p.match(/^\/reviews\/([\w-]{8,40})$/); if (!m) return j({ hata: 'bulunamadı' }, 404);
  const k = 'yorum:' + m[1], y = await env.SIPARIS.get(k, 'json'); if (!y) return j({ hata: 'yorum bulunamadı' }, 404);
  if (req.method === 'PATCH') { let v; try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); } if (!['onayli', 'red', 'bekliyor'].includes(v.durum)) return j({ hata: 'durum: onayli, red ya da bekliyor' }, 422); const ilkOnay = v.durum === 'onayli' && y.durum !== 'onayli'; y.durum = v.durum; y.karar = new Date().toISOString(); await env.SIPARIS.put(k, JSON.stringify(y)); await urunYorumlariniYaz(env, y.slug); if (ilkOnay) { const c = await yorumOdulu(env, y); if (c) await epostaOlay(env, 'puan', { eposta: y.eposta, ad: y.k, tutar: c.hareket[0].tutar, bakiye: c.bakiye, neden: c.hareket[0].neden }); } return j({ data: y }); }
  if (req.method === 'DELETE') { await env.SIPARIS.delete(k); for (const f of y.fotolar || []) await depoSil(env, f); await urunYorumlariniYaz(env, y.slug); return j({ data: { silindi: true } }); }
  return j({ hata: 'yöntem' }, 405);
}

// İletişim izni (üye olmayanlar dahil): altbilgideki abone formu ya da ödeme sayfasındaki onay kutusu. KV "abone:<eposta>"
export async function aboneKaydet(env, req, eposta, kaynak) {
  const e = normE(eposta); if (!EPOSTA.test(e)) return false;
  const k = 'abone:' + e; if (await env.SIPARIS.get(k)) return true;
  if (await env.SIPARIS.get('abone-ret:' + e)) return true; // abonelikten çıkmış: herkese açık formla yeniden eklenmez (kendisi Hesabım'dan açabilir)
  await env.SIPARIS.put(k, JSON.stringify({ eposta: e, t: new Date().toISOString(), kaynak, ip_ag: ipAgi(req), onay: 'Ekim hatırlatmaları ve yeni ürünler hakkında e-posta almayı kabul etti' }));
  return true;
}
export async function aboneApi(req, env, j) {
  if (req.method !== 'POST') return j({ hata: 'yöntem' }, 405);
  if (!env.SIPARIS) return j({ hata: 'kayıt alanı yok' }, 503);
  const o = req.headers.get('origin'); try { if (o && new URL(o).host !== new URL(req.url).host) return j({ hata: 'yetkisiz istek' }, 403); } catch (e) { return j({ hata: 'yetkisiz istek' }, 403); }
  let v; try { v = JSON.parse((await req.text()).slice(0, 2000)); } catch (e) { return j({ hata: 'biçim' }, 400); }
  if (!EPOSTA.test(normE(v.eposta))) return j({ hata: 'Geçerli bir e-posta adresi yazın.' }, 422);
  if (!(await sinir(env, req, 'abone-ip', 10))) return j({ hata: 'Çok fazla deneme; biraz sonra tekrar deneyin.' }, 429);
  await aboneKaydet(env, req, v.eposta, 'altbilgi'); return j({ ok: true });
}
export async function aboneListesi(env) {
  const ad = []; let c; do { const r = await env.SIPARIS.list({ prefix: 'abone:', cursor: c }); ad.push(...r.keys.map((x) => x.name)); c = r.list_complete ? null : r.cursor; } while (c);
  return ad.map((k) => k.slice(6));
}

// Değerlendirme bağlantısı (yorum e-postası): giriş gerektirmez. Bağlantı sipariş no + e-posta ile imzalıdır; müşteri
// siparişindeki ürünleri tek sayfada sırayla değerlendirir, her gönderim anında kaydedilir (yarıda bırakırsa kalanlar sonra aynı bağlantıdan).
// Yorumlar üye akışıyla aynı biçimde "yorum:<id>" olarak "bekliyor" durumunda yazılır; panelde onaylanınca yayınlanır.
const DEG_GUN = 180;
const degImza = async (env, no, e) => (await imza(env, 'degerlendir|' + no + '|' + normE(e))).slice(0, 32);
export async function degerlendirmeBaglantisi(env, no, eposta) {
  if (!no || !EPOSTA.test(normE(eposta))) return null;
  return 'https://tohumexpress.com/degerlendir?s=' + encodeURIComponent(no) + '&t=' + (await degImza(env, no, eposta));
}
// SMS için kısa bağlantı: /d/<no>/<imzanın ilk 16 hanesi> → tam değerlendirme bağlantısına yönlenir (açılma siparişin zaman çizelgesine yazılır)
export async function degerlendirmeKisa(env, o) { if (!o || !o.no || !o.musteri || !EPOSTA.test(normE(o.musteri.eposta))) return null; return 'https://tohumexpress.com/d/' + encodeURIComponent(o.no) + '/' + (await degImza(env, o.no, o.musteri.eposta)).slice(0, 16); }
export async function degerlendirmeKisaAc(env, p) {
  const m = p.match(/^\/d\/(\d{1,12})\/([0-9a-f]{16})$/); if (!m || !env.SIPARIS) return null;
  const k = 'siparis:' + m[1], o = await env.SIPARIS.get(k, 'json'); if (!o || !o.musteri || !EPOSTA.test(normE(o.musteri.eposta))) return Response.redirect('https://tohumexpress.com/', 302);
  const t = await degImza(env, o.no, o.musteri.eposta); if (!esit(m[2], t.slice(0, 16))) return Response.redirect('https://tohumexpress.com/', 302);
  if (!o.deg_sms_acildi) { o.deg_sms_acildi = new Date().toISOString(); o.gecmis = o.gecmis || []; o.gecmis.push({ t: o.deg_sms_acildi, m: 'Müşteri değerlendirme bağlantısını SMS’ten açtı', k: 'Müşteri', tur: 'sms' }); await env.SIPARIS.put(k, JSON.stringify(o)); }
  return new Response(null, { status: 302, headers: { Location: 'https://tohumexpress.com/degerlendir?s=' + encodeURIComponent(o.no) + '&t=' + t, 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'Referrer-Policy': 'no-referrer' } });
}
// Siparişteki tüm ürünler bu müşteri tarafından değerlendirilmiş mi (değerlendirme SMS'i gereksizse gönderilmez)
export async function siparisDegerlendirildi(env, o) {
  const e = normE(o && o.musteri && o.musteri.eposta); if (!e) return false;
  const S = new Set((o.kalemler || []).filter((x) => x.adet > (x.iptal || 0) + (x.iade || 0)).map(degSlug).filter(Boolean)); if (!S.size) return true;
  const yaz = (await env.SIPARIS.get('uye-yorum:' + e, 'json')) || [];
  for (const y of (await Promise.all(yaz.slice(0, 300).map((id) => env.SIPARIS.get('yorum:' + id, 'json')))).filter(Boolean)) S.delete(y.slug);
  return S.size === 0;
}
const degSlug = (x) => String(x.slug || x.anahtar || '').split('|')[0].split('~')[0].replace(/[^a-z0-9-]/g, '');
async function degSiparis(env, s, t) {
  s = String(s || '').replace(/[^\w-]/g, '').slice(0, 40); t = String(t || '');
  if (!s || !/^[0-9a-f]{32}$/.test(t)) return null;
  const o = await env.SIPARIS.get('siparis:' + s, 'json'); if (!o || !o.musteri || !EPOSTA.test(normE(o.musteri.eposta))) return null;
  if (!esit(t, await degImza(env, o.no || s, o.musteri.eposta))) return null;
  if (!['kargoda', 'teslim_edildi'].includes(o.durum) || odenmemisKart(o)) return { o, kapali: 'Bu sipariş için değerlendirme şu an açık değil.' };
  const t0 = Date.parse(o.guncelleme || o.tarih || ''); if (t0 && Date.now() - t0 > DEG_GUN * 864e5) return { o, kapali: 'Bu değerlendirme bağlantısının süresi doldu.' };
  return { o };
}
export async function degerlendirApi(req, env, j) {
  if (!env.SIPARIS) return j({ hata: 'kayıt alanı yok' }, 503);
  const q = new URL(req.url).searchParams;
  if (req.method === 'GET') {
    const r = await degSiparis(env, q.get('s'), q.get('t')); if (!r) return j({ hata: 'Bağlantı geçersiz.' }, 404);
    if (r.kapali) return j({ hata: r.kapali }, 410);
    const o = r.o, e = normE(o.musteri.eposta);
    const yaz = (await env.SIPARIS.get('uye-yorum:' + e, 'json')) || [], Y = new Map();
    for (const y of (await Promise.all(yaz.slice(0, 300).map((id) => env.SIPARIS.get('yorum:' + id, 'json')))).filter(Boolean)) if (!Y.has(y.slug)) Y.set(y.slug, y);
    const U = [], g = new Set();
    for (const x of o.kalemler || []) { const sl = degSlug(x); if (!sl || g.has(sl) || x.adet <= (x.iptal || 0) + (x.iade || 0)) continue; g.add(sl);
      const y = Y.get(sl); U.push({ slug: sl, ad: String(x.ad || '').slice(0, 200), gorsel: /^https:\/\//.test(x.gorsel || '') ? x.gorsel : (x.gorsel ? 'https://tohumexpress.com/g/' + String(x.gorsel).replace(/^\/+/, '') : null), yazildi: y ? { puan: y.puan, metin: y.metin || '' } : null }); }
    const r2 = j({ data: { no: o.no, ad: String(o.musteri.ad || '').trim().split(/\s+/)[0] || '', urunler: U } }); r2.headers.set('Cache-Control', 'no-store'); return r2;
  }
  if (req.method !== 'POST') return j({ hata: 'yöntem' }, 405);
  { const o = req.headers.get('origin'); let oh = null; try { oh = o ? new URL(o).host : null; } catch (e) { oh = '?'; } if (oh && oh !== new URL(req.url).host) return j({ hata: 'yetkisiz istek' }, 403); }
  let v; try { v = JSON.parse((await req.text()).slice(0, 6000)); } catch (e) { return j({ hata: 'biçim' }, 400); }
  const r = await degSiparis(env, v.s, v.t); if (!r) return j({ hata: 'Bağlantı geçersiz.' }, 404);
  if (r.kapali) return j({ hata: r.kapali }, 410);
  const slug = String(v.slug || '').replace(/[^a-z0-9-]/g, ''), puan = parseInt(v.puan, 10), metin = guvenliMetin(v.metin, 1000, true);
  if (!(puan >= 1 && puan <= 5)) return j({ hata: 'Puan verin (1–5 yıldız).' }, 422);
  const o = r.o, kalem = (o.kalemler || []).find((x) => degSlug(x) === slug && x.adet > (x.iptal || 0) + (x.iade || 0));
  if (!kalem) return j({ hata: 'Bu ürün siparişinizde yok.' }, 422);
  if (!(await sinir(env, req, 'deg-yorum', 40))) return j({ hata: 'Çok fazla deneme; biraz sonra tekrar deneyin.' }, 429);
  const e = normE(o.musteri.eposta), yaz = (await env.SIPARIS.get('uye-yorum:' + e, 'json')) || [];
  for (const id of yaz.slice(0, 300)) { const y = await env.SIPARIS.get('yorum:' + id, 'json'); if (y && y.slug === slug) return j({ hata: 'Bu ürünü zaten değerlendirdiniz.', zaten: true }, 409); }
  const p = String(o.musteri.ad || '').trim().split(/\s+/), k = p.length > 1 ? p[0] + ' ' + p[p.length - 1][0] + '.' : (p[0] || 'Müşteri');
  const id = new Date().toISOString().replace(/\D/g, '').slice(0, 14) + '-' + crypto.randomUUID().slice(0, 6);
  const y = { id, slug, urun_ad: String(kalem.ad || '').slice(0, 200), puan, metin, k, eposta: e, siparis_no: o.no, durum: 'bekliyor', tarih: new Date().toISOString(), kaynak: 'eposta-baglanti' };
  await env.SIPARIS.put('yorum:' + id, JSON.stringify(y)); yaz.unshift(id); await env.SIPARIS.put('uye-yorum:' + e, JSON.stringify(yaz.slice(0, 500)));
  try { const k2 = 'siparis:' + o.no, o2 = await env.SIPARIS.get(k2, 'json'); if (o2) { o2.gecmis = o2.gecmis || []; o2.gecmis.push({ t: y.tarih, m: 'Müşteri ürünü değerlendirdi: ' + y.urun_ad + ' (' + puan + ' yıldız)', k: 'Müşteri', tur: 'yorum' }); await env.SIPARIS.put(k2, JSON.stringify(o2)); } } catch (e2) {} // panel: siparişin zaman çizelgesi
  return j({ data: { id, durum: 'bekliyor' } }, 201);
}

// ---------- Yorum fotoğrafları ----------
// POST /api/yorum-foto?id=<yorum>[&s=<sipariş>&t=<imza>]  gövde: image/webp | image/jpeg (tarayıcıda küçültülmüş, EXIF/konum silinmiş)
// Yetki: imzalı değerlendirme bağlantısı (aynı sipariş) ya da yorumun sahibi üye oturumu. Yalnız onay bekleyen, son 2 saatte yazılmış yorum; en çok 3 fotoğraf, her biri en çok 1,5 MB.
// Fotoğraf sitede yalnız yorum onaylanınca görünür: GET /yorum-foto/<id>/<n> (onaylı değilse 404). Panel önizlemesi: /api/v1/reviews/<id>/foto/<n>
const FOTO_EN = 3, FOTO_BOY = 1500000;
const fotoTur = (b) => (b.length > 12 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50 ? 'webp' : b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff ? 'jpg' : null);
async function fotoYanit(env, y, n, cc) {
  const f = y && (y.fotolar || [])[n]; if (!f) return new Response(null, { status: 404 });
  const v = await depoAl(env, f); if (!v) return new Response(null, { status: 404 });
  return new Response(v, { headers: { 'Content-Type': f.endsWith('.jpg') ? 'image/jpeg' : 'image/webp', 'Cache-Control': cc, 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'", 'Cross-Origin-Resource-Policy': 'same-origin' } });
}
export async function yorumFotoVer(req, env, p) {
  const m = p.match(/^\/yorum-foto\/([\w-]{8,40})\/(\d)$/); if (!m || !env.SIPARIS) return new Response(null, { status: 404 });
  const y = await env.SIPARIS.get('yorum:' + m[1], 'json'); if (!y || y.durum !== 'onayli') return new Response(null, { status: 404 });
  return fotoYanit(env, y, +m[2], 'public, max-age=3600');
}
export async function yorumFotoApi(req, env, j) {
  if (req.method !== 'POST') return j({ hata: 'yöntem' }, 405);
  { const o = req.headers.get('origin'); let oh = null; try { oh = o ? new URL(o).host : null; } catch (e) { oh = '?'; } if (oh !== new URL(req.url).host) return j({ hata: 'yetkisiz istek' }, 403); }
  const q = new URL(req.url).searchParams, id = String(q.get('id') || '');
  if (!/^[\w-]{8,40}$/.test(id)) return j({ hata: 'Yorum bulunamadı.' }, 404);
  const k = 'yorum:' + id, y = await env.SIPARIS.get(k, 'json'); if (!y) return j({ hata: 'Yorum bulunamadı.' }, 404);
  let yetki = false;
  if (q.get('s')) { const r = await degSiparis(env, q.get('s'), q.get('t')); yetki = !!(r && r.o && String(r.o.no) === String(y.siparis_no) && normE(r.o.musteri && r.o.musteri.eposta) === normE(y.eposta)); }
  else { const u = await uyeOturum(req, env); yetki = !!(u && normE(u.eposta) === normE(y.eposta)); }
  if (!yetki) return j({ hata: 'Bu yoruma fotoğraf ekleme yetkiniz yok.' }, 403);
  if (y.durum !== 'bekliyor' || Date.now() - Date.parse(y.tarih) > 2 * 3600e3) return j({ hata: 'Bu yoruma artık fotoğraf eklenemez.' }, 409);
  if ((y.fotolar || []).length >= FOTO_EN) return j({ hata: 'En çok ' + FOTO_EN + ' fotoğraf ekleyebilirsiniz.' }, 409);
  if (!(await sinir(env, req, 'yorum-foto', 30))) return j({ hata: 'Çok fazla deneme; biraz sonra tekrar deneyin.' }, 429);
  const n0 = +(req.headers.get('content-length') || 0); if (n0 > FOTO_BOY) return j({ hata: 'Fotoğraf çok büyük.' }, 413);
  const b = new Uint8Array(await req.arrayBuffer()); if (!b.length || b.length > FOTO_BOY) return j({ hata: b.length ? 'Fotoğraf çok büyük.' : 'Fotoğraf boş.' }, b.length ? 413 : 400);
  const tur = fotoTur(b); if (!tur) return j({ hata: 'Yalnız fotoğraf (JPEG ya da WebP) yüklenebilir.' }, 415);
  const yol = 'yorum/' + id + '/' + crypto.randomUUID().replace(/-/g, '').slice(0, 16) + '.' + tur;
  if (!(await depoKoy(env, yol, b))) return j({ hata: 'Fotoğraf kaydedilemedi; tekrar deneyin.' }, 502);
  const y2 = (await env.SIPARIS.get(k, 'json')) || y; y2.fotolar = [...(y2.fotolar || []), yol].slice(0, FOTO_EN); await env.SIPARIS.put(k, JSON.stringify(y2));
  return j({ data: { adet: y2.fotolar.length } }, 201);
}
