// Müşterinin ödeme sayfası (/o/<id>/<anahtar>): kart formu bizde; yalnız 3D/SMS doğrulaması bankanın ekranında.
import { esc, tl, trTarih, nonce, jsonGom } from '../yardimci.js';
import { botWidget } from '../bot.js';
import { kabuk, IKON, KART_SEMALARI } from './ortak.js';

const CSS = `
.ana{max-width:1040px;margin:0 auto;padding:28px 20px 8px;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);gap:24px;align-items:start}
.kt{background:var(--kart);border:1px solid var(--cizgi);border-radius:var(--r);box-shadow:0 1px 2px rgba(16,24,40,.04),0 12px 32px -12px rgba(16,24,40,.10)}
.oz{padding:26px 26px 22px}.oz h1{font-size:13px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:var(--ikinci);margin:0 0 6px}
.tut{font-size:40px;font-weight:750;letter-spacing:-.03em;line-height:1.1;margin:0}.tut small{font-size:20px;font-weight:650;color:var(--ikinci);margin-left:4px}
.aln{margin:6px 0 0;color:var(--ikinci)}.aln b{color:var(--yazi);font-weight:600}
.dl{margin:22px 0 0;padding:16px 0 0;border-top:1px dashed var(--cizgi);display:grid;grid-template-columns:auto 1fr;gap:9px 16px;font-size:14px}.dl dt{color:var(--ikinci)}.dl dd{margin:0;text-align:right;font-weight:600;word-break:break-word}
.gl{list-style:none;margin:20px 0 0;padding:16px;border-radius:12px;background:var(--zemin);display:grid;gap:10px;font-size:13.5px;color:var(--ikinci)}.gl li{display:flex;gap:10px;align-items:flex-start}.gl svg{color:var(--yesil);flex:none;margin-top:1px}.gl b{color:var(--yazi);font-weight:600}
.fm{padding:26px}.fm h2{font-size:18px;margin:0 0 4px;letter-spacing:-.01em}.fm .ac{margin:0 0 20px;color:var(--ikinci);font-size:14px}
.al{display:block;margin:0 0 14px}.al>span{display:block;font-size:13px;font-weight:600;margin:0 0 6px;color:#2b343c}
.gi{width:100%;height:50px;border:1.5px solid #d3d9df;border-radius:11px;padding:0 14px;font-size:16px;background:#fff;transition:border-color .15s,box-shadow .15s;outline:none}
.gi:focus{border-color:var(--ana);box-shadow:0 0 0 4px var(--ana-k)}.gi.hata{border-color:var(--kirmizi);box-shadow:0 0 0 4px var(--kirmizi-k)}
.hrc{display:flex;gap:12px;align-items:flex-start;margin:4px 0 18px;padding:14px 16px;border:1px solid var(--cizgi);border-radius:12px;background:var(--zemin);color:var(--ikinci);font-size:14px}.hrc svg{width:22px;height:22px;flex:none;color:var(--yesil)}.hrc b{color:var(--yazi)}
.ks{position:relative}.ks .gi{padding-right:70px;letter-spacing:.06em}.ks .sk{position:absolute;right:12px;top:50%;transform:translateY(-50%)}.ks .sk[hidden]{display:none}.ks .sk b{height:26px;min-width:44px;font-size:12px}.ks .sk .mc{width:44px}.ks .sk .mc i{width:16px;height:16px;top:4px}.ks .sk .mc i:first-child{left:7px}.ks .sk .mc i:last-child{left:17px}.sm .ax{color:#2e77bc}
.ik{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.bin{min-height:20px;margin:-6px 0 12px;font-size:12.5px;color:var(--ikinci)}
.ts{border:0;margin:6px 0 16px;padding:0}.tsn{margin:2px 0 14px;font-size:13px;color:var(--ikinci)}.tsn:empty{display:none}.ts legend{font-size:13px;font-weight:600;margin:0 0 8px;padding:0;color:#2b343c}
.tl{display:grid;gap:8px}.to{display:flex;align-items:center;gap:12px;border:1.5px solid #d3d9df;border-radius:11px;padding:12px 14px;cursor:pointer;transition:border-color .15s,background .15s}
.to:hover{border-color:#b8c1ca}.to input{accent-color:var(--ana);width:18px;height:18px;margin:0;flex:none}.to .tn{font-weight:650}.to .td{margin-left:auto;text-align:right;font-size:13px;color:var(--ikinci);line-height:1.35}.to .td b{display:block;color:var(--yazi);font-size:14.5px}
.to:has(input:checked){border-color:var(--ana);background:var(--ana-k)}
.ode{width:100%;height:54px;border:0;border-radius:12px;background:var(--ana);color:#fff;font-size:16.5px;font-weight:700;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:10px;box-shadow:0 8px 20px -8px var(--ana);transition:filter .15s,transform .05s}
.ode:hover{filter:brightness(1.06)}.ode:active{transform:translateY(1px)}.ode[disabled]{opacity:.65;cursor:progress}
.uy{display:none;margin:0 0 14px;padding:11px 14px;border-radius:10px;font-size:14px;background:var(--kirmizi-k);color:var(--kirmizi);border:1px solid #f5c2bd}.uy.g{display:block}
.alb{margin:14px 0 0;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;font-size:12.5px;color:var(--soluk)}
.pr{margin:0 0 18px;padding:10px 14px;border-radius:10px;background:var(--sari-k);color:var(--sari);font-size:13.5px;font-weight:600}
.dur{max-width:620px;margin:32px auto 8px;padding:0 20px}.dur .kt{padding:34px 30px;text-align:center}
.ic2{width:68px;height:68px;border-radius:50%;margin:0 auto 16px;display:grid;place-items:center}.ic2 svg{width:34px;height:34px}
.ic2.ok{background:var(--yesil-k);color:var(--yesil)}.ic2.bk{background:var(--sari-k);color:var(--sari)}.ic2.no{background:var(--kirmizi-k);color:var(--kirmizi)}
.dur h1{font-size:24px;letter-spacing:-.02em;margin:0 0 8px}.dur p{margin:0 auto;color:var(--ikinci);max-width:460px}.dur .dl{text-align:left;max-width:420px;margin:22px auto 0}
.bt{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:24px}.b1,.b2{display:inline-flex;align-items:center;justify-content:center;height:48px;padding:0 22px;border-radius:12px;font-weight:700;text-decoration:none;cursor:pointer;border:0;font-size:15px}
.b1{background:var(--ana);color:#fff}.b2{background:#fff;border:1.5px solid var(--cizgi);color:var(--yazi)}
.yk{width:44px;height:44px;margin:0 auto 18px;border-radius:50%;border:4px solid var(--ana-k);border-top-color:var(--ana);animation:dn 1s linear infinite}@keyframes dn{to{transform:rotate(360deg)}}
.ort{position:fixed;inset:0;background:rgba(244,246,248,.92);backdrop-filter:blur(3px);display:none;place-items:center;z-index:9;text-align:center;padding:20px}.ort.g{display:grid}.ort div{max-width:360px}.ort b{display:block;font-size:18px;margin-bottom:6px}.ort p{margin:0;color:var(--ikinci)}
@media(max-width:860px){.ana{grid-template-columns:1fr;padding:18px 16px 4px;gap:16px}.oz{padding:20px}.tut{font-size:34px}.fm{padding:20px}.gl{display:none}}
@media(prefers-reduced-motion:reduce){.yk{animation:none}}`;

const IK_OK = '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4L9 16.2Z"/></svg>';
const IK_NO = '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm1 15h-2v-2h2v2Zm0-4h-2V7h2v6Z"/></svg>';

function ozet(t, M, P) {
  const satir = [['Ödeme no', t.no], t.musteri && t.musteri.ad ? ['Ödeyen', t.musteri.ad] : null, t.link && t.link.son && !t.personel ? ['Son geçerlilik', trTarih(t.link.son).slice(0, 16)] : null, ['Ödeme altyapısı', P.ad]].filter(Boolean);
  return `<section class="kt oz" aria-labelledby="oh"><h1 id="oh">Ödeme tutarı</h1><p class="tut">${esc(tl(t.tutar).replace(' TL', ''))}<small>TL</small></p>
${t.aciklama ? `<p class="aln">${esc(t.aciklama)}</p>` : ''}
<dl class="dl">${satir.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl>
<ul class="gl"><li>${IKON.kalkan}<span><b>3D Secure doğrulama.</b> Ödemeyi onaylamak için bankanız cep telefonunuza tek kullanımlık şifre gönderir.</span></li>
<li>${IKON.kilit}<span><b>Şifreli bağlantı.</b> Bilgileriniz 256 bit TLS ile şifrelenerek iletilir.</span></li></ul></section>`;
}

export function odemeSayfasi({ t, M, P, S, secenekler, hataMesaji, personel, bot = '' }) {
  const n = nonce();
  const ts = secenekler.length > 1 ? `${S.kartHarici ? '' : '<p class="tsn" id="tsn" aria-live="polite"></p>'}<fieldset class="ts" id="ts"><legend>Taksit seçimi</legend><div class="tl">${secenekler.map((x, i) => `<label class="to"><input type="radio" name="taksit" value="${x.n}"${i === 0 ? ' checked' : ''}><span class="tn">${x.n === 1 ? 'Tek çekim' : x.n + ' taksit'}</span><span class="td">${x.n === 1 ? `<b>${esc(tl(x.toplam))}</b>` : `<b>${esc(x.n + ' × ' + tl(x.aylik))}</b>Toplam ${esc(tl(x.toplam))}`}</span></label>`).join('')}</div></fieldset>` : '';
  const govde = `<main class="ana">${ozet(t, M, P)}
<section class="kt fm" aria-labelledby="fh"><h2 id="fh">Kart bilgileri</h2><p class="ac">Kredi kartı, banka kartı ve ön ödemeli kartlarla ödeyebilirsiniz.</p>
${personel ? '<div class="pr">Personel ekranı: kart bilgilerini müşterinin onayıyla girin. Bilgiler kaydedilmez.</div>' : ''}
<div class="uy${hataMesaji ? ' g' : ''}" id="uy" role="alert">${esc(hataMesaji || '')}</div>
<form id="f" novalidate autocomplete="on">
${S.kartHarici ? `<p class="hrc">${IKON.kart}<span>Kart bilgilerinizi bir sonraki adımda <b>${esc(P.ad)}</b> güvenli ödeme sayfasında gireceksiniz.</span></p>\n` : `<label class="al"><span>Kart üzerindeki ad soyad</span><input class="gi" id="kad" autocomplete="cc-name" maxlength="50" required></label>
<label class="al"><span>Kart numarası</span><span class="ks"><input class="gi" id="kno" inputmode="numeric" autocomplete="cc-number" placeholder="0000 0000 0000 0000" maxlength="23" required><span class="sk sm" id="sk" hidden></span></span></label>
<div class="bin" id="bin" aria-live="polite"></div>
<div class="ik"><label class="al"><span>Son kullanma (AA/YY)</span><input class="gi" id="ksk" inputmode="numeric" autocomplete="cc-exp" placeholder="AA/YY" maxlength="5" required></label>
<label class="al"><span>Güvenlik kodu (CVV)</span><input class="gi" id="kcv" inputmode="numeric" autocomplete="cc-csc" placeholder="•••" maxlength="4" required></label></div>
`}${ts}
${botWidget(bot, n)}<button class="ode" id="ode" type="submit">${IKON.kilit}<span id="odeT">${esc(tl(secenekler[0].toplam))} öde</span></button>
<div class="alb"><span>Ödeme ${esc(P.ad)} altyapısıyla 3D Secure korumasında alınır.</span>${KART_SEMALARI}</div>
</form></section></main>
<div class="ort" id="ort" role="status" aria-live="assertive"><div><div class="yk"></div><b>Bankanıza bağlanılıyor</b><p>Birazdan bankanızın doğrulama ekranı açılacak. Telefonunuza gelen SMS şifresini girerek ödemeyi onaylayın.</p></div></div>
<script nonce="${n}">var __name = function (f) { return f; }; // paketleyicinin (esbuild keepNames) eklediği yardımcı tarayıcıda yok
(${istemci.toString()})(${jsonGom({ id: t.id, tok: t.link.tok, sec: secenekler.map((x) => ({ n: x.n, toplam: x.toplam })), tarayici: !!S.kartTarayicidan, harici: !!S.kartHarici })});</script>`;
  return kabuk({ M, baslik: 'Güvenli ödeme', govde, n, formlar: S.formHostlari || [], ekCss: CSS, bot: !!bot });
}

// Durum sayfaları: ödendi / bekleniyor / geçersiz
export function durumSayfasi({ t, M, tur, slipUrl, mesaj, donus, otomatik, tekrarUrl }) {
  const n = nonce();
  let ic;
  // Entegrasyon (bayi sitesi) dönüşü: düğme + isteğe bağlı 3 sn sonra kendiliğinden yönlendirme (betiksiz, meta refresh)
  const donusDugme = donus ? `<a class="${tur === 'odendi' ? 'b2' : 'b1'}" href="${esc(donus)}">Bayi sitesine dön</a>` : '';
  const donusNot = donus && otomatik ? `<p class="yn" style="margin:18px 0 0;font-size:13px;color:var(--ikinci)">Birkaç saniye içinde bayi sitesine yönlendirileceksiniz.</p>` : '';
  if (tur === 'odendi') {
    const o = t.odeme || {}, dl = [['Ödeme no', t.no], ['Tutar', tl(t.cekilen)], o.taksit > 1 ? ['Taksit', o.taksit + ' taksit'] : ['Taksit', 'Tek çekim'], o.kart ? ['Kart', '•••• •••• •••• ' + String(o.kart).slice(-4)] : null, o.onay ? ['Onay kodu', o.onay] : null, ['Tarih', trTarih(o.tarih).slice(0, 16)]].filter(Boolean);
    ic = `<div class="ic2 ok">${IK_OK}</div><h1>Ödemeniz alındı</h1><p>Teşekkür ederiz. ${esc(M.ad)} adına yapılan ödemeniz onaylandı.${t.slip_sms ? ' Tahsilat belgesi cep telefonunuza SMS ile gönderildi.' : ''}</p>
<dl class="dl">${dl.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl><div class="bt"><a class="b1" href="${esc(slipUrl)}"${donus ? ' target="_blank" rel="noopener"' : ''}>Tahsilat belgesini görüntüle</a>${donusDugme}</div>${donusNot}`;
  } else if (tur === 'basarisiz') {
    ic = `<div class="ic2 no">${IK_NO}</div><h1>${esc(mesaj.baslik)}</h1><p>${esc(mesaj.metin)}</p><dl class="dl"><dt>Ödeme no</dt><dd>${esc(t.no)}</dd></dl><div class="bt">${donusDugme}${tekrarUrl ? `<a class="b2" href="${esc(tekrarUrl)}">Tekrar dene</a>` : ''}</div>${donusNot}`;
  } else if (tur === 'bekle') {
    ic = `<div class="yk"></div><h1>Ödemeniz kontrol ediliyor</h1><p>Bankanızdan onay bekleniyor; bu sayfa kendiliğinden yenilenecek. Lütfen tekrar ödeme yapmayın.</p>
<script nonce="${n}">(function(){var i=0;function d(){fetch('/api/o/durum',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(${jsonGom({ id: t.id, tok: t.link.tok })})}).then(function(r){return r.json()}).then(function(x){if(x.durum!=='3d'&&x.durum!=='bekliyor'||++i>40)location.reload();else setTimeout(d,3000)}).catch(function(){setTimeout(d,5000)})}setTimeout(d,2500)})();</script>`;
  } else if (tur === 'kontrol') {
    ic = `<div class="ic2 bk">${IK_NO}</div><h1>Ödemeniz inceleniyor</h1><p>İşleminiz bankayla mutabakat için incelemeye alındı. Kartınızdan çekim yapıldıysa tekrar ödeme yapmayın; ${esc(M.ad)} yetkilisi sizinle iletişime geçecektir.</p><dl class="dl"><dt>Ödeme no</dt><dd>${esc(t.no)}</dd></dl>`;
  } else {
    ic = `<div class="ic2 no">${IK_NO}</div><h1>${esc(mesaj && mesaj.baslik || 'Bağlantı geçerli değil')}</h1><p>${esc(mesaj && mesaj.metin || 'Bu ödeme bağlantısı kullanılamıyor. Yeni bir bağlantı için ' + M.ad + ' yetkilisiyle görüşün.')}</p>${t ? `<dl class="dl"><dt>Ödeme no</dt><dd>${esc(t.no)}</dd></dl>` : ''}`;
  }
  return kabuk({ M, baslik: tur === 'odendi' ? 'Ödeme alındı' : 'Ödeme', govde: `<main class="dur"><section class="kt">${ic}</section></main>`, n, ekCss: CSS, ekBas: donus && otomatik ? `<meta http-equiv="refresh" content="3;url=${esc(donus)}">` : '' });
}

// ---- Tarayıcı tarafı (sunucuda metne çevrilip nonce'lu betik olarak gömülür) ----
function istemci(V) {
  var $ = function (i) { return document.getElementById(i); }, aile = null, sonBin = '', mesgul = false;
  var tl = function (n) { return n.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' TL'; };
  var uyar = function (m) { var e = $('uy'); e.textContent = m || ''; e.className = 'uy' + (m ? ' g' : ''); if (m) e.scrollIntoView({ block: 'center', behavior: 'smooth' }); };
  var luhn = function (n) { var t = 0, c = false; for (var i = n.length - 1; i >= 0; i--) { var d = +n[i]; if (c) { d *= 2; if (d > 9) d -= 9; } t += d; c = !c; } return n.length >= 13 && t % 10 === 0; };
  var sema = function (d) { return /^4/.test(d) ? 'VISA' : /^(5[1-5]|2[2-7])/.test(d) ? 'MASTERCARD' : /^(9792|65)/.test(d) ? 'TROY' : /^3[47]/.test(d) ? 'AMEX' : ''; };
  var LOGO = { VISA: '<b class="v">VISA</b>', MASTERCARD: '<b class="mc"><i></i><i></i></b>', TROY: '<b class="tr">troy</b>', AMEX: '<b class="ax">AMEX</b>' };
  var secili = function () { var r = document.querySelector('input[name=taksit]:checked'); return r ? +r.value : 1; };
  var guncelle = function () { var s = V.sec.filter(function (x) { return x.n === secili(); })[0] || V.sec[0]; $('odeT').textContent = tl(s.toplam) + ' öde'; };
  document.querySelectorAll('input[name=taksit]').forEach(function (r) { r.addEventListener('change', guncelle); });
  // Taksitler kart numarası girilip kart tanınınca açılır; kart taksit yapmıyorsa yalnız tek çekim kalır
  var tekVar = V.sec.some(function (x) { return x.n === 1; }), cokVar = V.sec.length > 1;
  var taksitGoster = function (izin, bilinen) {
    if (!cokVar || V.harici) return;
    var gorunen = 0;
    document.querySelectorAll('input[name=taksit]').forEach(function (r) {
      var n = +r.value, ac = n === 1 || (bilinen && (izin === null || izin.indexOf(n) >= 0)) || (!tekVar && !bilinen);
      r.closest('label').hidden = !ac; r.disabled = !ac; if (ac) gorunen++; if (!ac && r.checked) r.checked = false;
    });
    if (!document.querySelector('input[name=taksit]:checked')) { var ilk = document.querySelector('input[name=taksit]:not([disabled])'); if (ilk) ilk.checked = true; }
    $('ts').hidden = gorunen < 2;
    var yok = bilinen && izin !== null && !izin.some(function (n) { return V.sec.some(function (x) { return x.n === n; }); });
    $('tsn').textContent = !bilinen ? (tekVar ? 'Taksit seçenekleri kart numaranızı yazınca görünür.' : '') : yok ? (tekVar ? 'Bu kartla taksit yapılamıyor; ödeme tek çekim alınır.' : 'Bu kartla taksit yapılamıyor. Taksitli ödeme için kredi kartı kullanın.') : '';
    $('ode').disabled = bilinen && !document.querySelector('input[name=taksit]:checked');
    guncelle();
  };
  taksitGoster(null, false);
  if (!V.harici) {
  $('kno').addEventListener('input', function (e) {
    var d = e.target.value.replace(/\D/g, '').slice(0, 19); e.target.value = d.replace(/(\d{4})(?=\d)/g, '$1 '); e.target.classList.remove('hata');
    var s = sema(d), sk = $('sk'); sk.hidden = !s; sk.innerHTML = LOGO[s] || ''; sk.setAttribute('aria-label', s);
    if (d.length >= 8 && d.slice(0, 8) !== sonBin) { sonBin = d.slice(0, 8); var istenen = sonBin; fetch('/api/o/bin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: V.id, tok: V.tok, bin: sonBin }) }).then(function (r) { return r.json(); }).then(function (x) { if (istenen !== sonBin) return; aile = x.aile || null; $('bin').textContent = [x.banka, x.program, x.tip].filter(Boolean).join(' · '); taksitGoster(Array.isArray(x.taksit) ? x.taksit : null, true); }).catch(function () { taksitGoster(null, true); }); }
    if (d.length < 8 && sonBin) { $('bin').textContent = ''; sonBin = ''; aile = null; taksitGoster(null, false); }
  });
  $('ksk').addEventListener('input', function (e) { var d = e.target.value.replace(/\D/g, '').slice(0, 4); e.target.value = d.length > 2 ? d.slice(0, 2) + '/' + d.slice(2) : d; e.target.classList.remove('hata'); });
  $('kcv').addEventListener('input', function (e) { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 4); e.target.classList.remove('hata'); });
  $('kad').addEventListener('input', function (e) { e.target.classList.remove('hata'); });
  ['kad', 'kno', 'ksk', 'kcv'].forEach(function (i) { $(i).addEventListener('input', function () { if ($('uy').textContent) uyar(''); }); });
  }
  var hataAlan = function (id, m) { $(id).classList.add('hata'); $(id).focus(); uyar(m); };
  $('f').addEventListener('submit', function (e) {
    e.preventDefault(); if (mesgul) return; uyar('');
    var X = function (i) { return $(i) ? $(i).value : ''; };
    var ad = X('kad').trim().replace(/\s+/g, ' '), no = X('kno').replace(/\D/g, ''), sk = X('ksk').replace(/\D/g, ''), cv = X('kcv').replace(/\D/g, '');
    var ay = +sk.slice(0, 2), yl = +sk.slice(2), n = new Date(), yy = n.getFullYear() % 100;
    if (!V.harici) {
    if (ad.length < 3 || !/\s/.test(ad)) return hataAlan('kad', 'Kart üzerindeki adı ve soyadı yazın.');
    if (!luhn(no)) return hataAlan('kno', 'Kart numarası hatalı görünüyor; kontrol edin.');
    if (sk.length !== 4 || ay < 1 || ay > 12 || yl < yy || (yl === yy && ay < n.getMonth() + 1)) return hataAlan('ksk', 'Son kullanma tarihini AA/YY biçiminde yazın.');
    if (cv.length < 3) return hataAlan('kcv', 'Kartın arkasındaki 3 haneli güvenlik kodunu yazın.');
    }
    mesgul = true; $('ode').disabled = true; $('ort').className = 'ort g';
    var bitir = function (m) { if (window.turnstile) try { window.turnstile.reset(); } catch (x) {} mesgul = false; $('ode').disabled = false; $('ort').className = 'ort'; uyar(m); };
    fetch('/api/o/baslat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: V.id, tok: V.tok, taksit: secili(), aile: aile, bot: (document.querySelector('[name="cf-turnstile-response"]') || {}).value || '' }) })
      .then(function (r) { return r.json(); }).then(function (r) {
        if (r.hata) return bitir(r.hata);
        if (r.tip === 'git') { location.href = r.url; return; }
        var ayS = String(ay).padStart(2, '0'), yS = String(yl).padStart(2, '0');
        if (r.tip === 'sunucu') {
          return fetch(r.url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ad: ad, no: no, ay: ayS, yil: '20' + yS, cvv: cv }) }).then(function (q) { return q.json(); }).then(function (q) { if (q.url) location.href = q.url; else bitir(q.hata || 'Ödeme başlatılamadı.'); });
        }
        var f = document.createElement('form'); f.method = 'POST'; f.action = r.action; f.style.display = 'none';
        var ek = function (k, v) { if (!k) return; var i = document.createElement('input'); i.type = 'hidden'; i.name = k; i.value = v; f.appendChild(i); };
        Object.keys(r.alanlar || {}).forEach(function (k) { ek(k, r.alanlar[k]); });
        var K = r.kart || {}; ek(K.ad, ad.slice(0, 50)); ek(K.no, no); ek(K.cvv, cv);
        if (K.sk) ek(K.sk, K.skBicim === 'YYAA' ? yS + ayS : ayS + yS); else { ek(K.ay, ayS); ek(K.yil, K.yilBicim === 'YYYY' ? '20' + yS : yS); }
        document.body.appendChild(f); $('kno').value = ''; $('kcv').value = ''; f.submit();
      }).catch(function () { bitir('Bağlantı kurulamadı. İnternet bağlantınızı kontrol edip tekrar deneyin.'); });
  });
  window.addEventListener('pageshow', function (e) { if (e.persisted) { mesgul = false; $('ode').disabled = false; $('ort').className = 'ort'; } });
}
