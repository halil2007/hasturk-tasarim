// Personel giriş ve ilk kurulum sayfaları (iki sütun: marka paneli + form)
import { nonce, html, csp, esc } from '../yardimci.js';
import { botWidget } from '../bot.js';

const CSS = `*{box-sizing:border-box}html,body{height:100%}body{margin:0;font:15px/1.5 "Inter",system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;color:#141a1f;background:#fff}
.g{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,1fr);min-height:100vh}
.sol{position:relative;overflow:hidden;color:#fff;padding:56px 8% 40px;display:flex;flex-direction:column;background:radial-gradient(820px 520px at 105% -10%,rgba(200,38,30,.42),transparent 62%),radial-gradient(760px 560px at -15% 110%,rgba(34,140,70,.38),transparent 62%),linear-gradient(160deg,#151b23 0%,#0d1117 100%)}
.sol:before{content:"";position:absolute;inset:0;background-image:linear-gradient(rgba(255,255,255,.035) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.035) 1px,transparent 1px);background-size:44px 44px;-webkit-mask-image:radial-gradient(ellipse at 30% 40%,#000 20%,transparent 75%);mask-image:radial-gradient(ellipse at 30% 40%,#000 20%,transparent 75%);pointer-events:none}.sol:after{content:"";position:absolute;left:0;top:0;bottom:0;width:5px;background:linear-gradient(#c8261e 0 50%,#1f8a45 50% 100%)}
.ic{margin:auto 0;max-width:580px;position:relative;z-index:1}
.et{display:inline-flex;align-items:center;gap:9px;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.06);color:#fff;border-radius:999px;padding:8px 16px;font-size:12px;font-weight:800;letter-spacing:.16em;text-transform:uppercase}
.et i{width:8px;height:8px;border-radius:50%;background:#3ccf6e;box-shadow:0 0 0 4px rgba(60,207,110,.2)}
h2{font-size:clamp(40px,4.6vw,64px);line-height:1.02;letter-spacing:-.04em;margin:26px 0 18px;font-weight:900;color:#fff}h2 em{font-style:normal;background:linear-gradient(90deg,#ff5a4e,#ff8a5b);-webkit-background-clip:text;background-clip:text;color:transparent}
.ac{font-size:18px;line-height:1.6;color:rgba(255,255,255,.72);margin:0 0 36px;max-width:520px}
.oz{display:grid;gap:14px;margin:0;padding:0;list-style:none;max-width:540px}.oz li{display:flex;gap:16px;align-items:center;padding:14px 16px;border-radius:14px;background:rgba(255,255,255,.045);border:1px solid rgba(255,255,255,.08)}
.oz .s{flex:none;width:46px;height:46px;border-radius:12px;background:linear-gradient(140deg,#1f8a45,#156a33);color:#fff;display:grid;place-items:center;box-shadow:0 6px 16px -6px rgba(31,138,69,.7)}.oz svg{width:22px;height:22px}
.oz b{display:block;font-size:16px;color:#fff}.oz span{color:rgba(255,255,255,.62);font-size:14.5px}
.mk{position:relative;z-index:1;margin-top:44px}.mk small{display:block;font-size:11.5px;letter-spacing:.16em;text-transform:uppercase;color:rgba(255,255,255,.5);font-weight:800;margin-bottom:12px}
.mk div{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;max-width:640px}.mk span{background:#fff;border-radius:14px;height:78px;padding:10px 14px;display:flex;align-items:center;justify-content:center;box-shadow:0 10px 24px -14px rgba(0,0,0,.7)}.mk img{max-height:54px;max-width:100%;width:auto;height:auto;object-fit:contain}
.ft{position:relative;z-index:1;margin-top:28px;font-size:13px;color:rgba(255,255,255,.45)}
.sag{display:flex;align-items:center;justify-content:center;padding:48px 24px}
form{width:100%;max-width:440px}.lg{display:flex;align-items:center;gap:14px;margin:0 0 40px}.lg img{height:44px}.lg div{border-left:1px solid #e4e8ec;padding-left:14px}.lg b{display:block;font-size:19px;letter-spacing:-.01em}.lg span{font-size:13px;color:#56606b;font-weight:600}
h1{font-size:30px;letter-spacing:-.025em;margin:0 0 6px;font-weight:800}p.a{margin:0 0 30px;color:#56606b;font-size:15.5px}
label{display:block;margin:0 0 18px}label>span{display:block;font-size:14px;font-weight:700;margin-bottom:8px}
.gi{position:relative}.gi input{width:100%;height:56px;border:1.5px solid #cfd6dc;border-radius:12px;padding:0 16px;font:inherit;font-size:16px;outline:none;background:#fff;transition:border-color .15s,box-shadow .15s}
.gi input:focus{border-color:#1d6b34;box-shadow:0 0 0 4px #1d6b341f}.gi.goz input{padding-right:52px}
.gi button{position:absolute;right:6px;top:6px;width:44px;height:44px;border:0;background:none;border-radius:9px;cursor:pointer;color:#56606b;display:grid;place-items:center}.gi button:hover{background:#f2f4f7}.gi button svg{width:22px;height:22px}
.kod input{letter-spacing:.5em;font-size:22px;font-weight:700;text-align:center}
.gd{width:100%;height:58px;border:0;border-radius:12px;background:#1d6b34;box-shadow:0 8px 20px -10px rgba(29,107,52,.6);color:#fff;font:inherit;font-weight:800;font-size:17px;cursor:pointer;margin-top:6px;transition:background .15s}.gd:hover{background:#155027}.gd[disabled]{opacity:.65;cursor:wait}
.h{display:none;margin:0 0 16px;padding:12px 14px;border-radius:11px;background:#fdeceb;color:#b42318;font-size:14.5px;font-weight:500}.h.g2{display:block}
.bilgi{margin:0 0 18px;padding:12px 14px;border-radius:11px;background:#eaf6ee;color:#155027;font-size:14px}
.alt{margin-top:22px;font-size:13px;color:#8a949e;text-align:center;line-height:1.6}
@media(max-width:900px){.g{grid-template-columns:1fr}.sol{order:2;padding:26px 18px 30px}.sol:after{width:100%;height:4px;bottom:auto}.ic{display:none}.mk{margin-top:0}.mk small{text-align:center}.mk div{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.mk span{height:70px;padding:8px 12px}.mk img{max-height:48px}.ft{display:block;text-align:center;margin-top:18px}.sag{padding:28px 20px 40px;align-items:flex-start}.lg{margin-bottom:26px}h1{font-size:25px}}`;

const SVG = {
  kart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19M6.5 15h4"/></svg>',
  kalkan: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6l8-3z"/><path d="M8.5 12l2.5 2.5 4.5-5"/></svg>',
  grafik: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20V4M4 20h16M8 16l3.5-4 3 2.5L20 8"/></svg>',
  goz: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
};
const LOGOLAR = [['hasturk', 'HasTürk Gübre'], ['tohumexpress', 'Tohum Express'], ['ilaclamapompasi', 'İlaçlama Pompası'], ['perlitmarket', 'Perlit Market']];

export function girisSayfasi(kurulum = false, bot = '', kodGerekli = false) {
  const n = nonce();
  const sifre = (id, oto) => `<div class="gi goz"><input id="${id}" type="password" autocomplete="${oto}"><button type="button" data-goz="${id}" aria-label="Şifreyi göster">${SVG.goz}</button></div>`;
  const form = kurulum
    ? `<h1>İlk kurulum</h1><p class="a">Sistem sahibi (yönetici) hesabını oluşturun. Bu hesap tüm yetkilere sahip olur; POS, SMS ve diğer tüm ayarları panelden girersiniz.</p>
${kodGerekli ? '<label><span>Kurulum kodu</span><div class="gi"><input id="kk" autocomplete="off"></div></label>' : '<input id="kk" type="hidden" value="">'}<label><span>Ad soyad</span><div class="gi"><input id="ad" autocomplete="name"></div></label><label><span>E-posta</span><div class="gi"><input id="ep" type="email" autocomplete="username"></div></label><label><span>Şifre <small style="font-weight:500;color:#8a949e">(en az 10 karakter, harf ve rakam)</small></span>${sifre('sf', 'new-password')}</label>`
    : `<h1>Hesabınıza giriş yapın</h1><p class="a">Tahsilat paneline erişmek için kurumsal e-posta adresinizi ve şifrenizi girin.</p>
<div id="adim1"><label><span>E-posta</span><div class="gi"><input id="ep" type="email" autocomplete="username" autofocus></div></label><label><span>Şifre</span>${sifre('sf', 'current-password')}</label></div>
<div id="adim2" hidden><div class="bilgi">Doğrulama uygulamanızdaki 6 haneli kodu girin.</div><label><span>Doğrulama kodu</span><div class="gi kod"><input id="kod" inputmode="numeric" autocomplete="one-time-code" maxlength="6"></div></label></div>`;
  const js = `(function(){var $=function(i){return document.getElementById(i)},h=$('h'),b=$('g'),ilk=b.textContent;function hata(m){h.textContent=m;h.className='h'+(m?' g2':'');if(m&&window.turnstile)try{turnstile.reset()}catch(x){}}var gc='';var tk=function(){var i=document.querySelector('[name="cf-turnstile-response"]');return i?i.value:''};
document.querySelectorAll('[data-goz]').forEach(function(x){x.addEventListener('click',function(){var i=$(x.dataset.goz);i.type=i.type==='password'?'text':'password';x.setAttribute('aria-label',i.type==='password'?'Şifreyi göster':'Şifreyi gizle')})});
document.querySelector('form').addEventListener('submit',function(e){e.preventDefault();hata('');b.disabled=true;b.textContent='Kontrol ediliyor…';var v=${kurulum ? "{kod:$('kk').value,bot:tk(),ad:$('ad').value,eposta:$('ep').value,sifre:$('sf').value}" : "{eposta:$('ep').value,sifre:$('sf').value,kod:$('kod').value,bot:tk(),gecis:gc}"};
fetch('${kurulum ? '/api/kurulum' : '/api/giris'}',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(v)}).then(function(r){return r.json()}).then(function(x){b.disabled=false;b.textContent=ilk;if(x.iki_adim){if(x.gecis)gc=x.gecis;$('adim1').hidden=true;$('botA').hidden=true;$('adim2').hidden=false;b.textContent='Doğrula ve giriş yap';$('kod').focus();return hata(x.hata&&v.kod?x.hata:'')}if(x.hata)return hata(x.hata);b.textContent='Yönlendiriliyor…';location.href='/panel'}).catch(function(){b.disabled=false;b.textContent=ilk;hata('Bağlantı kurulamadı. İnternetinizi kontrol edip yeniden deneyin.')})})})();`;
  return html(`<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${kurulum ? 'Kurulum' : 'Giriş'} · HasTürk Tahsilat</title><link rel="icon" type="image/png" href="/ikon/hasturk-64.png"><link rel="apple-touch-icon" href="/ikon/hasturk-180.png"><style>${CSS}</style></head>
<body><div class="g"><aside class="sol"><div class="ic"><span class="et"><i></i>HasTürk Tahsilat</span><h2>Tahsilatlarınız<br><em>tek panelde</em></h2><p class="ac">Markalarımızın tahsilatlarını tek ekrandan güvenle yönetin.</p>
<ul class="oz"><li><div class="s">${SVG.kart}</div><div><b>Güvenli ödeme bağlantısı</b><span>Müşteriye özel, süreli ve 3D Secure korumalı ödeme sayfası</span></div></li><li><div class="s">${SVG.kalkan}</div><div><b>Anlık takip</b><span>Tahsilat durumu, banka sonucu ve logolu tahsilat belgesi</span></div></li><li><div class="s">${SVG.grafik}</div><div><b>Raporlar</b><span>Günlük tahsilat, iade ve marka bazlı raporlar</span></div></li></ul></div>
<div class="mk"><div>${LOGOLAR.map(([k, a]) => `<span><img src="/logo/${k}.webp" alt="${a}"></span>`).join('')}</div></div><div class="ft">© ${new Date().getFullYear()} HasTürk Gübre</div></aside>
<main class="sag"><form novalidate><div class="lg"><img src="/logo/hasturk.webp" alt="HasTürk"><div><b>Tahsilat</b><span>Personel paneli</span></div></div>${form}<div id="botA">${botWidget(bot, n)}</div><div class="h" id="h" role="alert"></div><button class="gd" id="g" type="submit">${kurulum ? 'Hesabı oluştur' : 'Giriş yap'}</button><div class="alt">Güvenliğiniz için oturum 8 saat sonra ya da 30 dakika işlem yapılmazsa kapanır.<br>Tüm girişler ve işlemler kayıt altındadır.</div></form></main></div><script nonce="${n}">${js}</script></body></html>`, 200, { 'Content-Security-Policy': csp(n, [], !!bot) });
}
export { esc };
