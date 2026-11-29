// Tohum Express üyelik: kayıt, giriş, çıkış, şifre sıfırlama, hesabım (bilgiler, adresler, siparişler).
// KV: "uye:<eposta>" üye kaydı (şifre PBKDF2-SHA256 ile), "uye-sip:<eposta>" sipariş numaraları, "uye-sifirla:<jeton>" (1 saat).
// Oturum: imzalı, HttpOnly "te_uye" çerezi (30 gün). Üyelik isteğe bağlıdır; üye olmadan sipariş verilebilir.
import { guvenliMetin } from './temizlik.js';
import { epostaOlay } from './eposta.js';
import { ipAgi } from './canli.js';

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

// Oturumdaki üye (yoksa null). Şifre değişince "surum" artar, eski oturumlar geçersiz olur.
export async function uyeOturum(req, env) {
  if (!env.SIPARIS) return null;
  const c = cerezAl(req); if (!c) return null;
  const p = c.split('|'); if (p.length !== 4) return null;
  const [e, bitis, surum, im] = p; if (+bitis < Date.now() / 1000) return null;
  if (!esit(im, await imza(env, e + '|' + bitis + '|' + surum))) return null;
  const u = await env.SIPARIS.get('uye:' + e, 'json'); if (!u || String(u.surum || 1) !== surum) return null;
  return u;
}
const disa = (u) => ({ ad: u.ad, eposta: u.eposta, tel: u.tel, bulten: !!u.bulten, adresler: u.adresler || [], olusturma: u.olusturma });
const metin = (x, n) => guvenliMetin(x, n);
const adresAl = (a) => ({ id: String((a && a.id) || crypto.randomUUID().slice(0, 8)).replace(/[^\w-]/g, '').slice(0, 12), baslik: metin(a && a.baslik, 30) || 'Adres', ad: metin(a && a.ad, 120), tel: metin(a && a.tel, 20).replace(/[^\d+]/g, ''), il: metin(a && a.il, 40), ilce: metin(a && a.ilce, 60), mahalle: metin(a && a.mahalle, 120), adres: metin(a && a.adres, 400), varsayilan: !!(a && a.varsayilan) });

async function sinir(env, req, ad, n, sure = 3600) { const k = ad + ':' + ipAgi(req), s = +(await env.SIPARIS.get(k)) || 0; if (s >= n) return false; await env.SIPARIS.put(k, String(s + 1), { expirationTtl: sure }); return true; }

// Üyenin siparişleri: kayıtlı numaralar + aynı e-posta ya da telefonla verilmiş siparişler (bir kez taranır, sonra dizinde tutulur)
async function siparisleriBagla(env, u) {
  const k = 'uye-sip:' + u.eposta, var_ = new Set((await env.SIPARIS.get(k, 'json')) || []); let c;
  const ad = []; do { const r = await env.SIPARIS.list({ prefix: 'siparis:', cursor: c }); ad.push(...r.keys.map((x) => x.name)); c = r.list_complete ? null : r.cursor; } while (c);
  const tel = normT(u.tel);
  for (const n of ad) { const no = +n.split(':')[1]; if (var_.has(no)) continue; const o = await env.SIPARIS.get(n, 'json'); if (!o || !o.musteri) continue; if (normE(o.musteri.eposta) === u.eposta || (tel.length === 10 && normT(o.musteri.tel) === tel)) var_.add(no); }
  await env.SIPARIS.put(k, JSON.stringify([...var_].sort((a, b) => b - a).slice(0, 500)));
}
// Sipariş kaydında çağrılır: oturumdaki üyeye ya da aynı e-postalı üyeye bağlar
export async function siparisiUyeyeBagla(env, req, kayit) {
  try {
    const u = (await uyeOturum(req, env)) || (kayit.musteri.eposta ? await env.SIPARIS.get('uye:' + normE(kayit.musteri.eposta), 'json') : null);
    if (!u) return; const k = 'uye-sip:' + u.eposta, L = (await env.SIPARIS.get(k, 'json')) || [];
    if (!L.includes(kayit.no)) { L.unshift(kayit.no); await env.SIPARIS.put(k, JSON.stringify(L.slice(0, 500))); }
  } catch (e) {}
}

const siparisOzet = (o) => ({ no: o.no, tarih: o.tarih, durum: o.durum, odeme: o.odeme, toplam: o.toplam, kargo: o.kargo, ara_toplam: o.ara_toplam, kalemler: o.kalemler.map((x) => ({ ad: x.ad, adet: x.adet, birim: x.birim, slug: x.slug, iptal: x.iptal || 0, iade: x.iade || 0 })), kargo_bilgi: o.kargo_bilgi || null, teslimat: { il: o.teslimat && o.teslimat.il, ilce: o.teslimat && o.teslimat.ilce } });

export async function uyeApi(req, env, p, j) {
  if (!p.startsWith('/api/uye/')) return null;
  if (!env.SIPARIS) return j({ hata: 'kayıt alanı yok' }, 503);
  if (req.method !== 'GET') { const o = req.headers.get('origin'), sfs = req.headers.get('sec-fetch-site'); let oh = null; try { oh = o ? new URL(o).host : null; } catch (e) { oh = '?'; } if ((oh && oh !== new URL(req.url).host) || (sfs && !['same-origin', 'none'].includes(sfs))) return j({ hata: 'yetkisiz istek' }, 403); }
  const yol = p.slice(9), oku = async () => { try { return JSON.parse((await req.text()).slice(0, 20000)); } catch (e) { return null; } };
  const jc = (d, s, cerez) => { const r = j(d, s); const y = new Response(r.body, r); y.headers.append('Set-Cookie', cerez); y.headers.set('Cache-Control', 'no-store'); return y; };

  if (yol === 'kayit' && req.method === 'POST') {
    const v = await oku(); if (!v) return j({ hata: 'biçim' }, 400);
    const e = normE(v.eposta), ad = metin(v.ad, 120), tel = metin(v.tel, 20).replace(/[^\d+]/g, ''), sifre = String(v.sifre || '');
    if (ad.length < 3) return j({ hata: 'Adınızı ve soyadınızı yazın.' }, 422);
    if (!EPOSTA.test(e)) return j({ hata: 'Geçerli bir e-posta adresi yazın.' }, 422);
    if (tel && normT(tel).length !== 10) return j({ hata: 'Telefon numarasını 10 haneli yazın (5XX XXX XX XX).' }, 422);
    if (sifre.length < 8 || sifre.length > 128) return j({ hata: 'Şifre en az 8 karakter olmalı.' }, 422);
    if (v.kvkk !== true) return j({ hata: 'Devam etmek için Üyelik Sözleşmesi ve KVKK Aydınlatma Metni onayını işaretleyin.' }, 422);
    if (!(await sinir(env, req, 'uye-kayit', 10))) return j({ hata: 'Kısa sürede çok fazla deneme yapıldı; biraz sonra tekrar deneyin.' }, 429);
    if (await env.SIPARIS.get('uye:' + e)) return j({ hata: 'Bu e-posta adresiyle zaten bir hesap var. Giriş yapın ya da şifrenizi sıfırlayın.', var: true }, 409);
    const tuz = crypto.randomUUID(), simdi = new Date().toISOString();
    const u = { id: crypto.randomUUID(), ad, eposta: e, tel, tuz, sifre: await sifreOzet(sifre, tuz), surum: 1, olusturma: simdi, bulten: v.bulten === true, kvkk: { t: simdi, ip_ag: ipAgi(req), metin: 'Üyelik Sözleşmesi ve KVKK Aydınlatma Metni onaylandı' }, adresler: [], kaynak: v.siparis_no ? 'siparis-sonrasi' : 'kayit' };
    await env.SIPARIS.put('uye:' + e, JSON.stringify(u));
    await siparisleriBagla(env, u);
    await epostaOlay(env, 'hosgeldin', { ad: u.ad, eposta: u.eposta });
    return jc({ data: disa(u) }, 201, await oturumCerezi(env, u));
  }
  if (yol === 'giris' && req.method === 'POST') {
    const v = await oku(); if (!v) return j({ hata: 'biçim' }, 400);
    const e = normE(v.eposta);
    if (!(await sinir(env, req, 'uye-giris', 20, 900))) return j({ hata: 'Çok fazla hatalı deneme. 15 dakika sonra tekrar deneyin.' }, 429);
    const u = EPOSTA.test(e) ? await env.SIPARIS.get('uye:' + e, 'json') : null;
    const ozet = await sifreOzet(String(v.sifre || ''), u ? u.tuz : 'yok');
    if (!u || !esit(ozet, u.sifre)) return j({ hata: 'E-posta adresi ya da şifre hatalı.' }, 401);
    u.son_giris = new Date().toISOString(); await env.SIPARIS.put('uye:' + e, JSON.stringify(u));
    return jc({ data: disa(u) }, 200, await oturumCerezi(env, u));
  }
  if (yol === 'cikis' && req.method === 'POST') return jc({ ok: true }, 200, cikisCerezi);
  if (yol === 'sifre-unuttum' && req.method === 'POST') {
    const v = await oku(); const e = normE(v && v.eposta);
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
    u.tuz = crypto.randomUUID(); u.sifre = await sifreOzet(sifre, u.tuz); u.surum = (u.surum || 1) + 1;
    await env.SIPARIS.put('uye:' + e, JSON.stringify(u)); await env.SIPARIS.delete('uye-sifirla:' + t);
    return jc({ data: disa(u) }, 200, await oturumCerezi(env, u));
  }
  // Oturum gerektirenler
  const u = await uyeOturum(req, env);
  if (!u) return j({ hata: 'Giriş yapmanız gerekiyor.' }, 401);
  if (yol === 'ben' && req.method === 'GET') return j({ data: disa(u) });
  if (yol === 'ben' && req.method === 'PUT') {
    const v = await oku(); if (!v) return j({ hata: 'biçim' }, 400);
    if (v.ad !== undefined) { const a = metin(v.ad, 120); if (a.length < 3) return j({ hata: 'Adınızı ve soyadınızı yazın.' }, 422); u.ad = a; }
    if (v.tel !== undefined) { const t = metin(v.tel, 20).replace(/[^\d+]/g, ''); if (t && normT(t).length !== 10) return j({ hata: 'Telefon numarası 10 haneli olmalı.' }, 422); u.tel = t; }
    if (v.bulten !== undefined) u.bulten = !!v.bulten;
    if (v.adresler !== undefined) { if (!Array.isArray(v.adresler) || v.adresler.length > 10) return j({ hata: 'En çok 10 adres kaydedilebilir.' }, 422); u.adresler = v.adresler.map(adresAl); if (u.adresler.length && !u.adresler.some((a) => a.varsayilan)) u.adresler[0].varsayilan = true; }
    if (v.yeni_sifre !== undefined) {
      if (!esit(await sifreOzet(String(v.eski_sifre || ''), u.tuz), u.sifre)) return j({ hata: 'Mevcut şifre hatalı.' }, 422);
      if (String(v.yeni_sifre).length < 8) return j({ hata: 'Yeni şifre en az 8 karakter olmalı.' }, 422);
      u.tuz = crypto.randomUUID(); u.sifre = await sifreOzet(String(v.yeni_sifre), u.tuz); u.surum = (u.surum || 1) + 1;
      await env.SIPARIS.put('uye:' + u.eposta, JSON.stringify(u)); return jc({ data: disa(u) }, 200, await oturumCerezi(env, u));
    }
    await env.SIPARIS.put('uye:' + u.eposta, JSON.stringify(u)); return j({ data: disa(u) });
  }
  if (yol === 'siparisler' && req.method === 'GET') {
    const L = (await env.SIPARIS.get('uye-sip:' + u.eposta, 'json')) || [];
    const S = (await Promise.all(L.slice(0, 100).map((n) => env.SIPARIS.get('siparis:' + n, 'json')))).filter(Boolean).map(siparisOzet);
    return j({ data: S });
  }
  if (yol === 'hesap-sil' && req.method === 'POST') {
    const v = await oku(); if (!v || !esit(await sifreOzet(String(v.sifre || ''), u.tuz), u.sifre)) return j({ hata: 'Şifre hatalı.' }, 422);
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
