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

// Cloudflare Turnstile (bot koruması): anahtarlar panelden (KV "ayar:turnstile") ya da Worker gizlilerinden (TURNSTILE_SITEKEY / TURNSTILE_SECRET).
// Panelden kayıt yalnız anahtarlarla başarılı bir deneme doğrulamasından sonra yapılır; böylece yanlış anahtar girişi kilitlemez.
const TS_K = 'ayar:turnstile', SK_RE = /^[\w-]{10,100}$/, SC_RE = /^[\w-]{10,200}$/;
async function tsAyar(env) {
  try { const a = env.SIPARIS ? await env.SIPARIS.get(TS_K, 'json') : null; if (a && a.sitekey && a.secret) return { sitekey: a.sitekey, secret: a.secret, kaynak: 'panel', t: a.t }; } catch (e) {}
  return env.TURNSTILE_SITEKEY && env.TURNSTILE_SECRET ? { sitekey: env.TURNSTILE_SITEKEY, secret: env.TURNSTILE_SECRET, kaynak: 'worker' } : null;
}
// true: geçti, false: geçmedi, null: Cloudflare'e ulaşılamadı ya da gizli anahtar geçersiz (giriş kilitlenmesin)
async function tsSor(secret, req, token) {
  try {
    const f = new FormData(); f.append('secret', secret); f.append('response', String(token).slice(0, 2048)); const ip = req.headers.get('cf-connecting-ip'); if (ip) f.append('remoteip', ip);
    const d = await (await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: f })).json();
    return d;
  } catch (e) { return null; }
}
async function tsDogrula(ts, req, token) {
  if (!token) return false;
  { const d = await tsSor(ts.secret, req, token); if (!d) return null; if (d.success === true) return true; return (d['error-codes'] || []).some((c) => /secret/.test(c)) ? null : false; }
}
// Müşteri formları (üye girişi, kayıt, şifre sıfırlama, SMS kodu, iletişim): aynı panel anahtarlarıyla.
// Jeton "X-Turnstile" başlığıyla gelir (sitedeki /te-ts.js ekler). Turnstile kapalıysa ya da Cloudflare'e ulaşılamazsa geçer.
export async function tsMusteri(env, req) {
  const ts = await tsAyar(env); if (!ts) return true;
  return (await tsDogrula(ts, req, req.headers.get('x-turnstile'))) !== false;
}
export async function tsSiteAnahtar(env) { const ts = await tsAyar(env); return ts ? ts.sitekey : ''; }
export const TS_HATA = 'Robot doğrulaması tamamlanmadı. Sayfayı yenileyip yeniden deneyin.';
export const TS_JS = `/* Tohum Express: müşteri formlarında Cloudflare Turnstile */
(function(){if(window.teTsK)return;window.teTsK=1;
var Y=/^\\/api\\/(uye\\/(giris|kayit|sifre-unuttum|sms-kod)|iletisim)$/,sk=null,yuk=null,al_=null,hz=null,hzT=0,kutu=null,wid=null,kul={};
function anahtar(){return sk!==null?Promise.resolve(sk):of.call(window,'/api/ts',{credentials:'same-origin'}).then(function(r){return r.json()}).then(function(d){return sk=(d&&d.sitekey)||''})['catch'](function(){return ''})}
function api(){return yuk||(yuk=new Promise(function(res){if(window.turnstile)return res(true);window.teTsY=function(){res(true)};var s=document.createElement('script');s.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=teTsY';s.async=true;s.onerror=function(){yuk=null;res(false)};document.head.appendChild(s)}))}
function al(f){if(al_)return al_;al_=anahtar().then(function(k){if(!k)return '';return api().then(function(ok){if(!ok)return '';return new Promise(function(res){
if(!kutu){kutu=document.createElement('div');kutu.className='te-ts';kutu.style.cssText='margin:10px 0 0;max-width:100%;overflow:hidden'}
if(f){if(kutu.parentNode!==f)f.appendChild(kutu)}else if(!kutu.parentNode)document.body.appendChild(kutu);
if(wid!==null){try{turnstile.remove(wid)}catch(e){}wid=null}
var b=0,son=function(t){if(b)return;b=1;res(t||'')};
try{wid=turnstile.render(kutu,{sitekey:k,appearance:'interaction-only',language:'tr',callback:son,'error-callback':function(){son('')},'timeout-callback':function(){son('')}})}catch(e){son('')}
setTimeout(function(){son('')},60000)})})}).then(function(t){al_=null;return t});return al_}
function form(){var a=document.activeElement;return a&&a.closest?a.closest('form'):null}
function jeton(){if(hz&&!kul[hz]&&Date.now()-hzT<240000){var t=hz;hz=null;kul[t]=1;return Promise.resolve(t)}hz=null;return al(form()).then(function(t){if(t)kul[t]=1;return t})}
document.addEventListener('focusin',function(e){var f=e.target&&e.target.closest&&e.target.closest('form');if(!f||hz||al_||!f.querySelector('input[type=email],input[type=password],input[type=tel],textarea'))return;al(f).then(function(t){if(t&&!kul[t]){hz=t;hzT=Date.now()}})});
var of=window.fetch;window.fetch=function(u,o){try{var p=new URL(typeof u==='string'?u:(u&&u.url)||String(u),location.href),m=String((o&&o.method)||(u&&u.method)||'GET').toUpperCase();
if(p.origin===location.origin&&m==='POST'&&Y.test(p.pathname)){var a=arguments;return jeton().then(function(t){var x={};for(var k in (o||{}))x[k]=o[k];var h=new Headers((o&&o.headers)||{});if(t)h.set('X-Turnstile',t);x.headers=h;return of.call(window,u,x)})}}catch(e){}return of.apply(window,arguments)}})();`;
const IK = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const sayfa = (hata = '', sk = '') => `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow">
<title>Yönetim paneli girişi | Tohum Express</title><link rel="icon" href="/favicon.ico?v=2">${sk ? '<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>' : ''}
<style>*{box-sizing:border-box}html,body{height:100%}body{margin:0;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#14261b;background:#fff;display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,1fr);min-height:100vh}
.sol{position:relative;overflow:hidden;background:linear-gradient(150deg,#163f26 0%,#1f6b3a 55%,#2f8a4c 100%);color:#fff;padding:56px clamp(32px,6vw,96px);display:flex;flex-direction:column;justify-content:center}
.sol::before,.sol::after{content:"";position:absolute;border-radius:50%;border:56px solid rgba(255,255,255,.05);pointer-events:none}.sol::before{width:620px;height:620px;right:-260px;bottom:-280px}.sol::after{width:380px;height:380px;right:-120px;bottom:-140px;border-width:36px}
.rozet{align-self:flex-start;border:1px solid rgba(255,255,255,.35);background:rgba(255,255,255,.1);border-radius:999px;padding:7px 14px;font-size:12.5px;font-weight:800;letter-spacing:.12em}
.sol h2{font-size:clamp(34px,4vw,52px);line-height:1.06;letter-spacing:-.02em;margin:22px 0 18px;font-weight:800}.sol h2 span{color:#bfe7c8}
.sol>p{font-size:17px;line-height:1.6;color:rgba(255,255,255,.86);max-width:520px;margin:0 0 40px}
.oz{display:grid;gap:20px;max-width:520px;position:relative;z-index:1}.oz div{display:grid;grid-template-columns:46px 1fr;gap:14px;align-items:center}.oz i{width:46px;height:46px;border-radius:12px;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.22);display:grid;place-items:center}.oz svg{width:21px;height:21px}.oz b{display:block;font-size:16px;margin-bottom:3px}.oz span{font-size:14px;color:rgba(255,255,255,.78)}
.telif{position:absolute;left:clamp(32px,6vw,96px);bottom:28px;font-size:13px;color:rgba(255,255,255,.6)}
.sag{display:grid;place-items:center;padding:40px 24px}form{width:min(420px,100%);display:grid;gap:16px}
.logo{display:flex;align-items:center;gap:12px;justify-content:center;margin-bottom:18px}.logo img{width:52px;height:52px}.logo b{font-size:22px;letter-spacing:-.01em;line-height:1.1}.logo small{display:block;font-size:12.5px;color:#5b6b60;font-weight:600;letter-spacing:.04em}
h1{font-size:28px;margin:0;letter-spacing:-.01em}.alt{margin:-8px 0 6px;color:#5b6b60;font-size:15px;line-height:1.5}
label{font-weight:700;font-size:14px;display:grid;gap:8px}.sf{position:relative}input{width:100%;height:54px;border:1.5px solid #d6ddd5;border-radius:12px;padding:0 52px 0 16px;font-size:16px;font-family:inherit;color:inherit;background:#fff}input:focus{outline:none;border-color:#1f6b3a;box-shadow:0 0 0 4px rgba(31,107,58,.12)}
.goz{position:absolute;right:6px;top:7px;width:40px;height:40px;border:0;background:none;border-radius:10px;color:#5b6b60;cursor:pointer;display:grid;place-items:center}.goz:hover{background:#f1f5f1}.goz svg{width:21px;height:21px}
.cf-turnstile{min-height:65px}button.gir{height:56px;border:0;border-radius:12px;background:#1f6b3a;color:#fff;font-weight:800;font-size:17px;cursor:pointer;font-family:inherit}button.gir:hover{background:#185a30}button.gir:focus-visible{outline:3px solid #9fd5ad;outline-offset:2px}
.h{background:#fef3f2;border:1px solid #fecdca;color:#b42318;border-radius:12px;padding:12px 14px;font-size:14px}.not{font-size:13px;color:#6b7a70;text-align:center;margin:4px 0 0;line-height:1.5}
@media (max-width:900px){body{grid-template-columns:1fr}.sol{display:none}.sag{padding:32px 16px;align-items:start;padding-top:12vh}}</style></head>
<body><aside class="sol"><span class="rozet">TOHUM EXPRESS</span><h2>Mağazanız<br><span>tek panelde</span></h2><p>Siparişlerinizi, ürün ve stoklarınızı, ziyaretçi ve satış raporlarınızı tek ekrandan yönetin.</p>
<div class="oz"><div><i>${IK('<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/>')}</i><p style="margin:0"><b>Siparişler tek listede</b><span>İşleme alın, kargo etiketini panelden oluşturun</span></p></div>
<div><i>${IK('<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/>')}</i><p style="margin:0"><b>Ürün ve stok her an güncel</b><span>Fiyat, stok ve varyantları tek yerden düzenleyin</span></p></div>
<div><i>${IK('<path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 5-6"/>')}</i><p style="margin:0"><b>Dönüşüm ve ciro takibi</b><span>Oturum, dönüşüm oranı ve canlı ziyaretçiler</span></p></div></div>
<span class="telif">© ${new Date().getFullYear()} Tohum Express</span></aside>
<main class="sag"><form method="post" action="/yonetim/giris" id="f"><div class="logo"><img src="/tohumexpress-foto/favicon-192.png?v=2" alt="" width="52" height="52"><b>Tohum Express<small>Yönetim paneli</small></b></div>
<h1>Hesabınıza giriş yapın</h1><p class="alt">Yönetim paneline erişmek için panel şifrenizi girin.</p>
${hata ? `<div class="h" role="alert">${hata}</div>` : ''}<label for="sifre">Şifre<span class="sf"><input type="password" id="sifre" name="sifre" autocomplete="current-password" required autofocus><button type="button" class="goz" id="goz" aria-label="Şifreyi göster" aria-pressed="false">${IK('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>')}</button></span></label>
${sk ? `<div class="cf-turnstile" data-sitekey="${String(sk).replace(/[^\w-]/g, '')}" data-language="tr" data-theme="light" data-size="flexible"></div>` : ''}
<button class="gir">Giriş yap</button><p class="not">Güvenliğiniz için 12 saat sonra oturum kapanır.</p></form></main>
<script>(function(){var g=document.getElementById('goz'),i=document.getElementById('sifre');g.onclick=function(){var a=i.type==='password';i.type=a?'text':'password';g.setAttribute('aria-pressed',a);g.setAttribute('aria-label',a?'Şifreyi gizle':'Şifreyi göster');i.focus();};})();</script></body></html>`;
const html = (s, durum = 200, ek = {}) => new Response(s, { status: durum, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', 'X-Frame-Options': 'DENY', ...ek } });

// /yonetim, /yonetim/giris, /yonetim/cikis. Oturum varsa null döner (panel sayfası gösterilir).
export async function adminIstek(req, env, p) {
  const url = new URL(req.url);
  if (p === '/yonetim/cikis') return new Response(null, { status: 302, headers: { Location: '/yonetim', 'Set-Cookie': `${CEREZ}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict`, 'Cache-Control': 'no-store' } });
  const ts = await tsAyar(env), sk = ts ? ts.sitekey : '';
  if (p === '/yonetim/giris' && req.method === 'POST') {
    if (!env.PANEL_SIFRE) return html(sayfa('Panel şifresi henüz tanımlanmadı.', sk), 503);
    // Hatalı denemeler Durable Object'te sayılır (atomik): IP/ağ başına 8, tüm girişlerde 40 hata → 15 dk kilit
    if ((await girisDenemesi(env, req, 'sor')).kilit) return html(sayfa('Çok fazla hatalı deneme. 15 dakika sonra yeniden deneyin.', sk), 429);
    const f = await req.formData().catch(() => null), s = f ? String(f.get('sifre') || '') : '';
    if (ts && (await tsDogrula(ts, req, f && f.get('cf-turnstile-response'))) === false) return html(sayfa('Robot doğrulaması tamamlanmadı. Kutunun onaylanmasını bekleyip yeniden deneyin.', sk), 403);
    if (!esit(s, env.PANEL_SIFRE)) {
      await girisDenemesi(env, req, 'hata');
      await new Promise((r) => setTimeout(r, 600));
      return html(sayfa('Şifre hatalı.', sk), 401);
    }
    await girisDenemesi(env, req, 'basari');
    const bitis = String(Math.floor(Date.now() / 1000) + SURE);
    return new Response(null, { status: 303, headers: { Location: '/yonetim', 'Set-Cookie': `${CEREZ}=${bitis}.${await imza(env, bitis)}; Path=/; Max-Age=${SURE}; HttpOnly; Secure; SameSite=Strict`, 'Cache-Control': 'no-store' } });
  }
  if (await oturumVar(req, env)) return null;
  return html(sayfa('', sk), url.pathname === '/yonetim' ? 200 : 401);
}

// Panel › Ayarlar › Güvenlik: GET/PUT/DELETE /security/turnstile (yalnız panel oturumu)
export async function guvenlikApi(req, env, p, j, kim) {
  if (p !== '/security/turnstile') return null;
  if (!kim || !kim.panel) return j({ hata: 'Bu ayar yalnız yönetim panelinden değiştirilebilir.' }, 403);
  const ts = await tsAyar(env);
  if (req.method === 'GET') return j({ data: { acik: !!ts, kaynak: ts ? ts.kaynak : null, sitekey: ts ? ts.sitekey : '', tarih: ts && ts.t || null } });
  if (req.method === 'DELETE') { await env.SIPARIS.delete(TS_K); const k = await tsAyar(env); return j({ data: { acik: !!k, kaynak: k ? k.kaynak : null } }); }
  if (req.method === 'PUT') {
    let v; try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); }
    const sitekey = String(v.sitekey || '').trim(), secret = String(v.secret || '').trim();
    if (!SK_RE.test(sitekey)) return j({ hata: 'Site Key biçimi geçersiz. Cloudflare Turnstile ekranındaki "Site Key" değerini yapıştırın.' }, 422);
    if (!SC_RE.test(secret)) return j({ hata: 'Secret Key biçimi geçersiz. Cloudflare Turnstile ekranındaki "Secret Key" değerini yapıştırın.' }, 422);
    if (!v.token) return j({ hata: 'Önce doğrulama kutusunun onaylanmasını bekleyin.' }, 422);
    const d = await tsSor(secret, req, v.token);
    if (!d) return j({ hata: 'Cloudflare doğrulama servisine ulaşılamadı. Biraz sonra yeniden deneyin.' }, 502);
    if (d.success !== true) { const c = (d['error-codes'] || []).join(', '); return j({ hata: /secret/.test(c) ? 'Secret Key hatalı. Turnstile ekranındaki "Secret Key" değerini kontrol edin.' : 'Deneme doğrulaması geçmedi (' + (c || 'bilinmeyen') + '). Site Key ile Secret Key aynı tanıma ait olmalı; alan adına tohumexpress.com eklenmiş olmalı.' }, 422); }
    await env.SIPARIS.put(TS_K, JSON.stringify({ sitekey, secret, t: new Date().toISOString(), host: d.hostname || '' }));
    return j({ data: { acik: true, kaynak: 'panel', sitekey } });
  }
  return j({ hata: 'yöntem' }, 405);
}
