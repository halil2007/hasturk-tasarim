import { girisDenemesi } from './canli.js';
// Yönetim paneli girişi: tohumexpress.com/yonetim
// Şifre Worker gizlisi PANEL_SIFRE'de durur (depoda yok). Başarılı girişte imzalı, HttpOnly bir oturum çerezi verilir.
// Çerez yalnız bu alan adında, yalnız aynı siteden gelen isteklerde geçerlidir (SameSite=Strict).
const CEREZ = 'te_oturum', SURE = 12 * 3600; // 12 saat
const enc = new TextEncoder();
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');

async function imza(env, veri) {
  const k = await crypto.subtle.importKey('raw', enc.encode('panel:' + (env.PANEL_SIFRE || '') + ':' + (env.API_ANAHTARI || '')), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', k, enc.encode(veri)));
}
function esit(a, b) {
  a = String(a); b = String(b); let f = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) f |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return f === 0;
}
const cerezAl = (req) => { const m = (req.headers.get('cookie') || '').match(new RegExp('(?:^|;\\s*)' + CEREZ + '=([^;]+)')); return m ? m[1] : ''; };

export async function oturumVar(req, env) {
  if (!env.PANEL_SIFRE) return false;
  const [bitis, im] = cerezAl(req).split('.');
  if (!bitis || !im || +bitis < Date.now() / 1000) return false;
  return esit(im, await imza(env, bitis));
}

// API isteği panelden mi (aynı site + geçerli oturum)? Başka sitelerden gelen istekler kabul edilmez.
export async function paneldenApi(req, env) {
  const o = req.headers.get('origin'), sfs = req.headers.get('sec-fetch-site');
  if (o) { let oh; try { oh = new URL(o).host; } catch (e) { return false; } if (oh !== new URL(req.url).host) return false; }
  if (sfs && sfs !== 'same-origin') return false;
  return oturumVar(req, env);
}

const sayfa = (hata = '') => `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow">
<title>Yönetim paneli girişi | Tohum Express</title><link rel="icon" href="/favicon.ico?v=2">
<style>*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f3f6f1;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#163a24;padding:16px}
form{background:#fff;border-radius:20px;padding:32px 28px;width:min(400px,100%);box-shadow:0 20px 50px rgba(22,58,36,.12);display:grid;gap:14px}
img{height:56px;width:56px;justify-self:center}h1{font-size:21px;margin:4px 0 0;text-align:center}p{margin:0;color:#5b6b60;font-size:14px;text-align:center}
label{font-weight:600;font-size:14px;display:grid;gap:6px}input{height:48px;border:1.5px solid #d6ddd5;border-radius:12px;padding:0 14px;font-size:16px}input:focus{outline:none;border-color:#1f6b3a}
button{height:50px;border:0;border-radius:12px;background:#1f6b3a;color:#fff;font-weight:800;font-size:16px;cursor:pointer}.h{background:#fef3f2;border:1px solid #fecdca;color:#b42318;border-radius:10px;padding:10px 12px;font-size:14px}</style></head>
<body><form method="post" action="/yonetim/giris"><img src="/tohumexpress-foto/favicon-192.png?v=2" alt="Tohum Express" width="56" height="56"><h1>Yönetim paneli</h1><p>Devam etmek için panel şifresini girin.</p>
${hata ? `<div class="h">${hata}</div>` : ''}<label>Şifre<input type="password" name="sifre" autocomplete="current-password" required autofocus></label><button>Giriş yap</button></form></body></html>`;
const html = (s, durum = 200, ek = {}) => new Response(s, { status: durum, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', 'X-Frame-Options': 'DENY', ...ek } });

// /yonetim, /yonetim/giris, /yonetim/cikis. Oturum varsa null döner (panel sayfası gösterilir).
export async function adminIstek(req, env, p) {
  const url = new URL(req.url);
  if (p === '/yonetim/cikis') return new Response(null, { status: 302, headers: { Location: '/yonetim', 'Set-Cookie': `${CEREZ}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict`, 'Cache-Control': 'no-store' } });
  if (p === '/yonetim/giris' && req.method === 'POST') {
    if (!env.PANEL_SIFRE) return html(sayfa('Panel şifresi henüz tanımlanmadı.'), 503);
    // Hatalı denemeler Durable Object'te sayılır (atomik): IP/ağ başına 8, tüm girişlerde 40 hata → 15 dk kilit
    if ((await girisDenemesi(env, req, 'sor')).kilit) return html(sayfa('Çok fazla hatalı deneme. 15 dakika sonra yeniden deneyin.'), 429);
    const f = await req.formData().catch(() => null), s = f ? String(f.get('sifre') || '') : '';
    if (!esit(s, env.PANEL_SIFRE)) {
      await girisDenemesi(env, req, 'hata');
      await new Promise((r) => setTimeout(r, 600));
      return html(sayfa('Şifre hatalı.'), 401);
    }
    await girisDenemesi(env, req, 'basari');
    const bitis = String(Math.floor(Date.now() / 1000) + SURE);
    return new Response(null, { status: 303, headers: { Location: '/yonetim', 'Set-Cookie': `${CEREZ}=${bitis}.${await imza(env, bitis)}; Path=/; Max-Age=${SURE}; HttpOnly; Secure; SameSite=Strict`, 'Cache-Control': 'no-store' } });
  }
  if (await oturumVar(req, env)) return null;
  return html(sayfa(), url.pathname === '/yonetim' ? 200 : 401);
}
