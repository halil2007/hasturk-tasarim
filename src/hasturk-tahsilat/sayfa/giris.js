// Personel giriş ve ilk kurulum sayfaları (iki sütun: marka paneli + form)
import { nonce, html, csp, esc } from '../yardimci.js';
import { botWidget } from '../bot.js';

const CSS = `*{box-sizing:border-box}html,body{height:100%}body{margin:0;font:15px/1.5 "Inter",system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;color:#141a1f;background:#fff}
.g{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,1fr);min-height:100vh}
.sol{position:relative;overflow:hidden;color:#fff;padding:56px 8% 40px;display:flex;flex-direction:column;background:linear-gradient(160deg,#173f26 0%,#1d6b34 55%,#24803f 100%)}
.sol:before,.sol:after{content:"";position:absolute;border-radius:50%;border:70px solid rgba(255,255,255,.045);pointer-events:none}.sol:before{width:760px;height:760px;right:-300px;bottom:-320px}.sol:after{width:420px;height:420px;right:-120px;bottom:-150px;border-width:40px}
.ic{margin:auto 0;max-width:560px;position:relative;z-index:1}
.et{display:inline-flex;align-items:center;gap:8px;border:1.5px solid rgba(255,255,255,.35);border-radius:999px;padding:7px 16px;font-size:12px;font-weight:800;letter-spacing:.14em;text-transform:uppercase}
.et i{width:8px;height:8px;border-radius:50%;background:#7ee2a0;box-shadow:0 0 0 4px rgba(126,226,160,.2)}
h2{font-size:clamp(38px,4.6vw,64px);line-height:1.02;letter-spacing:-.035em;margin:26px 0 18px;font-weight:850}h2 em{font-style:normal;color:#bfe9cc}
.ac{font-size:17px;line-height:1.6;color:rgba(255,255,255,.86);margin:0 0 34px;max-width:520px}
.oz{display:grid;gap:20px;margin:0;padding:0;list-style:none}.oz li{display:flex;gap:16px;align-items:flex-start}
.oz .s{flex:none;width:50px;height:50px;border-radius:13px;border:1.5px solid rgba(255,255,255,.22);background:rgba(255,255,255,.06);display:grid;place-items:center}.oz svg{width:22px;height:22px}
.oz b{display:block;font-size:16.5px;margin-top:2px}.oz span{color:rgba(255,255,255,.78);font-size:14.5px}
.mk{position:relative;z-index:1;margin-top:40px}.mk small{display:block;font-size:11.5px;letter-spacing:.12em;text-transform:uppercase;color:rgba(255,255,255,.6);font-weight:700;margin-bottom:12px}
.mk div{display:flex;gap:10px;flex-wrap:wrap}.mk span{background:#fff;border-radius:10px;height:46px;padding:7px 14px;display:flex;align-items:center}.mk img{max-height:32px;max-width:120px;object-fit:contain}
.ft{position:relative;z-index:1;margin-top:28px;font-size:13px;color:rgba(255,255,255,.6)}
.sag{display:flex;align-items:center;justify-content:center;padding:48px 24px}
form{width:100%;max-width:440px}.lg{display:flex;align-items:center;gap:14px;margin:0 0 40px}.lg img{height:44px}.lg div{border-left:1px solid #e4e8ec;padding-left:14px}.lg b{display:block;font-size:19px;letter-spacing:-.01em}.lg span{font-size:13px;color:#56606b;font-weight:600}
h1{font-size:30px;letter-spacing:-.025em;margin:0 0 6px;font-weight:800}p.a{margin:0 0 30px;color:#56606b;font-size:15.5px}
label{display:block;margin:0 0 18px}label>span{display:block;font-size:14px;font-weight:700;margin-bottom:8px}
.gi{position:relative}.gi input{width:100%;height:56px;border:1.5px solid #cfd6dc;border-radius:12px;padding:0 16px;font:inherit;font-size:16px;outline:none;background:#fff;transition:border-color .15s,box-shadow .15s}
.gi input:focus{border-color:#1d6b34;box-shadow:0 0 0 4px #1d6b341f}.gi.goz input{padding-right:52px}
.gi button{position:absolute;right:6px;top:6px;width:44px;height:44px;border:0;background:none;border-radius:9px;cursor:pointer;color:#56606b;display:grid;place-items:center}.gi button:hover{background:#f2f4f7}.gi button svg{width:22px;height:22px}
.kod input{letter-spacing:.5em;font-size:22px;font-weight:700;text-align:center}
.gd{width:100%;height:58px;border:0;border-radius:12px;background:#1d6b34;color:#fff;font:inherit;font-weight:800;font-size:17px;cursor:pointer;margin-top:6px;transition:background .15s}.gd:hover{background:#155027}.gd[disabled]{opacity:.65;cursor:wait}
.h{display:none;margin:0 0 16px;padding:12px 14px;border-radius:11px;background:#fdeceb;color:#b42318;font-size:14.5px;font-weight:500}.h.g2{display:block}
.bilgi{margin:0 0 18px;padding:12px 14px;border-radius:11px;background:#eaf6ee;color:#155027;font-size:14px}
.alt{margin-top:22px;font-size:13px;color:#8a949e;text-align:center;line-height:1.6}
@media(max-width:900px){.g{grid-template-columns:1fr}.sol{padding:28px 22px 26px}.ic{margin:0}h2{font-size:34px;margin:18px 0 10px}.ac{font-size:15px;margin:0}.oz,.mk{display:none}.ft{display:none}.sag{padding:32px 20px 40px;align-items:flex-start}.lg{margin-bottom:28px}h1{font-size:25px}}`;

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
  return html(`<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${kurulum ? 'Kurulum' : 'Giriş'} · HasTürk Tahsilat</title><link rel="icon" href="/logo/hasturk.webp"><style>${CSS}</style></head>
<body><div class="g"><aside class="sol"><div class="ic"><span class="et"><i></i>HasTürk Tahsilat</span><h2>Tahsilatlarınız<br><em>tek panelde</em></h2><p class="ac">Müşteriye özel ödeme linki, sanal POS ile kartla tahsilat, iade onayı ve kullanıcı bazlı raporlar tek ekranda.</p>
<ul class="oz"><li><div class="s">${SVG.kart}</div><div><b>Dört ödeme altyapısı</b><span>Ziraat Katılım, Paratika, PayTR ve Tami; taksit kullanıcıya göre</span></div></li><li><div class="s">${SVG.kalkan}</div><div><b>Yetki ve çift onay</b><span>Kişiye özel POS, marka, limit; limit üstü iadeye ikinci onay</span></div></li><li><div class="s">${SVG.grafik}</div><div><b>Kullanıcı bazlı analiz</b><span>Kim, hangi tahsilatı, ne zaman yaptı; tüm hareketler kayıtta</span></div></li></ul></div>
<div class="mk"><small>Markalarımız</small><div>${LOGOLAR.map(([k, a]) => `<span><img src="/logo/${k}.webp" alt="${a}"></span>`).join('')}</div></div><div class="ft">© ${new Date().getFullYear()} HasTürk Gübre</div></aside>
<main class="sag"><form novalidate><div class="lg"><img src="/logo/hasturk.webp" alt="HasTürk"><div><b>Tahsilat</b><span>Personel paneli</span></div></div>${form}<div id="botA">${botWidget(bot, n)}</div><div class="h" id="h" role="alert"></div><button class="gd" id="g" type="submit">${kurulum ? 'Hesabı oluştur' : 'Giriş yap'}</button><div class="alt">Güvenliğiniz için oturum 8 saat sonra ya da 30 dakika işlem yapılmazsa kapanır.<br>Tüm girişler ve işlemler kayıt altındadır.</div></form></main></div><script nonce="${n}">${js}</script></body></html>`, 200, { 'Content-Security-Policy': csp(n, [], !!bot) });
}
export { esc };
