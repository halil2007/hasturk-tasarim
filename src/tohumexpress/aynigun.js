// Aynı gün kargo geri sayımı (kullanıcı isteği, 17 Aralık 2026): "15:00'e kadar verilen siparişler aynı gün kargoda".
// Ayar: Panel › Ayarlar › Kargo › Aynı gün kargo (KV "ayar:aynigun"). Sitede iki yerde görünür:
//   - Ürün sayfası: "Sepete ekle" düğmelerinin altında (ücretsiz kargo çubuğunun hemen altı), seçili ürün/seçenek uygunsa
//   - Sepet: "Güvenli ödemeye geç" düğmesinin üstünde, sepetteki ürünlerin HEPSİ uygunsa
// Uygunluk sunucuda hesaplanır, müşteriye yalnız "uygun / değil" gider (tedarikçi bilgisi sayfaya girmez):
//   - Stok ana depoda (depo kurulmamışsa katalog stoğu) 0'dan fazla
//   - Ön sipariş, dijital ve paket olmayan ürün; panelde hariç tutulan markada değil
// Saat Türkiye saatidir (UTC+3, yaz saati yok). Kargo günleri ve tatil günleri panelden; sabit resmî tatiller varsayılan olarak kapalıdır.
import { katalogOku, urunDisa } from './katalog-api.js';

const ANAHTAR = 'ayar:aynigun';
export const AYG_VARSAYILAN = { aktif: true, saat: '15:00', gunler: [1, 2, 3, 4, 5], tatil: [], resmi: true, haric_marka: ['HG Bitki', 'HG Fide', 'Serinova'] };
export const RESMI_TATIL = ['01-01', '04-23', '05-01', '05-19', '07-15', '08-30', '10-29']; // sabit tarihli resmî tatiller (dinî bayramlar her yıl değişir: panelden eklenir)
const temiz = (x, n) => String(x == null ? '' : x).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);

export async function aygAyar(env) {
  let k = {}; try { k = (await env.SIPARIS.get(ANAHTAR, 'json')) || {}; } catch (e) {}
  return { ...AYG_VARSAYILAN, ...k };
}
// Sayfaya giden ayar (yalnız saat hesabı için gerekenler)
export const aygIstemci = (a) => ({ s: a.saat, g: a.gunler, t: [...(a.tatil || []), ...(a.resmi !== false ? RESMI_TATIL : [])] });

// Bu anahtarlar (slug ya da slug|seçenek) aynı gün kargoya uygun mu? → { anahtar: 1 } (yalnız uygunlar)
export async function aygUygun(env, BASE, anahtarlar, a, K) {
  a = a || (await aygAyar(env)); if (!a.aktif) return {};
  K = K || (await katalogOku(env)); let D = null; try { D = await env.SIPARIS.get('depo-stok', 'json'); } catch (e) {}
  const haric = new Set((a.haric_marka || []).map((x) => String(x).toLocaleLowerCase('tr'))), cikti = {};
  for (const k0 of anahtarlar.slice(0, 120)) { // [anahtar, adet] ya da anahtar
    const [k1, n1] = Array.isArray(k0) ? k0 : [k0, 1], k = String(k1 || '').slice(0, 240), n = Math.max(1, parseInt(n1, 10) || 1), [s, d] = k.split('|'), u = urunDisa(s, BASE, K); if (!u || !u.active || u.bundle) continue;
    if (haric.has(String(u.brand || '').toLocaleLowerCase('tr'))) continue;
    const v = d ? u.variants.find((x) => x.variant_name === d) : u.variants[0]; if (!v || !(v.stock != null ? v.stock >= n : v.in_stock) || !(v.price > 0)) continue; // ön siparişteki (stoksuz) ve ücretsiz/dijital ürün uygun değil
    if (D) { const anaS = (D[k] || {}).ana; if (!(+anaS >= n)) continue; } // stok ana depoda (tedarikçi deposundaki ürün aynı gün çıkmaz)
    cikti[k] = 1;
  }
  return cikti;
}

// Ürün sayfası katmanı: açık ürünün seçenekleri için uygunluk + saat ayarı
export async function aygKatman(env, BASE, K, acik) {
  if (!acik) return ''; const a = await aygAyar(env); if (!a.aktif) return '';
  const u = urunDisa(acik, BASE, K); if (!u) return '';
  const L = u.variant_type ? u.variants.map((x) => acik + '|' + x.variant_name) : [acik];
  const ok = await aygUygun(env, BASE, L, a, K); if (!Object.keys(ok).length) return '';
  return '<script>window.AYG=' + JSON.stringify({ ...aygIstemci(a), u: Object.keys(ok) }).replace(/</g, '\\u003c') + ';</script><script src="/aynigun.js" defer></script>';
}

// /api/aynigun POST { k: [anahtar…] } → { ...saat, u: [uygun anahtarlar], hepsi } (sepet)
export async function aygApi(req, env, BASE, j) {
  let v; try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); }
  const a = await aygAyar(env); if (!a.aktif) return j({ data: null });
  const L = Array.isArray(v.k) ? v.k.filter((x) => Array.isArray(x) && x[0]).map((x) => [String(x[0]).slice(0, 240), parseInt(x[1], 10) || 1]).slice(0, 120) : [];
  const ok = await aygUygun(env, BASE, L, a);
  return j({ data: { ...aygIstemci(a), hepsi: L.length > 0 && L.every((x) => ok[x[0]]) } });
}

// Panel: GET/PUT /settings/same-day
export async function aygPanelApi(req, env, p, j, BASE) {
  if (p !== '/settings/same-day') return null;
  if (req.method === 'GET') { const K = await katalogOku(env), M = new Map();
    for (const s of new Set([...Object.keys(BASE.urun || {}), ...Object.keys(K)])) { const u = urunDisa(s, BASE, K); if (u && u.active && u.brand) M.set(u.brand, (M.get(u.brand) || 0) + 1); }
    return j({ data: { ...(await aygAyar(env)), resmi_liste: RESMI_TATIL, markalar: [...M].sort((x, y) => y[1] - x[1]).map(([ad, n]) => ({ ad, n })), varsayilan: AYG_VARSAYILAN } }); }
  if (req.method !== 'PUT') return j({ hata: 'yöntem' }, 405);
  let v; try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); }
  const a = await aygAyar(env);
  if (v.aktif !== undefined) a.aktif = !!v.aktif;
  if (v.saat !== undefined) { const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(String(v.saat).trim()); if (!m) return j({ hata: 'Saati SS:DD biçiminde yazın (ör. 15:00).' }, 422); a.saat = m[1].padStart(2, '0') + ':' + m[2]; }
  if (v.gunler !== undefined) { const g = [...new Set((Array.isArray(v.gunler) ? v.gunler : []).map((x) => parseInt(x, 10)).filter((x) => x >= 0 && x <= 6))].sort(); if (!g.length) return j({ hata: 'En az bir kargo günü seçin.' }, 422); a.gunler = g; }
  if (v.tatil !== undefined) { const L = (Array.isArray(v.tatil) ? v.tatil : String(v.tatil).split(/[\s,;]+/)).map((x) => temiz(x, 10)).filter(Boolean);
    const kotu = L.find((x) => !/^\d{4}-\d{2}-\d{2}$/.test(x) || isNaN(Date.parse(x + 'T00:00:00Z'))); if (kotu) return j({ hata: 'Tatil gününü YYYY-AA-GG biçiminde yazın: ' + kotu }, 422); a.tatil = [...new Set(L)].sort().slice(-120); }
  if (v.resmi !== undefined) a.resmi = !!v.resmi;
  if (v.haric_marka !== undefined) a.haric_marka = (Array.isArray(v.haric_marka) ? v.haric_marka : []).map((x) => temiz(x, 60)).filter(Boolean).slice(0, 200);
  await env.SIPARIS.put(ANAHTAR, JSON.stringify(a));
  return j({ data: a });
}

// Sitedeki betik: ürün sayfası ve sepet. Saat hesabı tarayıcıda Türkiye saatiyle yapılır, her saniye güncellenir.
export const AYG_JS = String.raw`(function(){
var GUN=['Pazar','Pazartesi','Salı','Çarşamba','Perşembe','Cuma','Cumartesi'];
function p2(n){return (n<10?'0':'')+n}
function plan(A,simdi){var o=3*36e5,sa=A.s.split(':'),kes=(+sa[0])*60+(+sa[1]),T=A.t||[];
 function isGunu(d){var g=d.getUTCDay(),y=d.getUTCFullYear()+'-'+p2(d.getUTCMonth()+1)+'-'+p2(d.getUTCDate());return A.g.indexOf(g)>=0&&T.indexOf(y)<0&&T.indexOf(y.slice(5))<0}
 var tr=new Date(simdi+o),dk=tr.getUTCHours()*60+tr.getUTCMinutes();
 if(isGunu(tr)&&dk<kes){var b=Date.UTC(tr.getUTCFullYear(),tr.getUTCMonth(),tr.getUTCDate())+kes*6e4-o;return {bugun:1,kalan:b-simdi}}
 for(var i=1;i<15;i++){var d=new Date(Date.UTC(tr.getUTCFullYear(),tr.getUTCMonth(),tr.getUTCDate()+i));if(isGunu(d))return {bugun:0,gun:i===1?'yarın':GUN[d.getUTCDay()]}}
 return null}
function ek(sa){var p=String(sa).split(':'),h=+p[0],m=+p[1],n=m||h,b=n%10,o=n%100;if(n===0)return 'a';if(b){return ['','e','ye','e','e','e','ya','ye','e','a'][b]}return ({10:'a',20:'ye',30:'a',40:'a',50:'ye'})[o]||'e'}
function sayi(ms){var s=Math.max(0,Math.floor(ms/1e3));return [Math.floor(s/3600),Math.floor(s%3600/60),s%60]}
function metin(A){var P=plan(A,Date.now());if(!P)return '';var saat=A.s+'’'+ek(A.s);
 if(P.bugun){var z=sayi(P.kalan),az=P.kalan<36e5;
  return '<div class="aygS"><span class="aygB"><i class="aygN"></i>Bugün kargoda</span><span class="aygT">Saat '+saat+' kadar verilen siparişler bugün kargoya teslim edilir</span></div>'
   +'<div class="aygC'+(az?' az':'')+'" aria-hidden="true"><span><b>'+p2(z[0])+'</b><i>saat</i></span><em>:</em><span><b>'+p2(z[1])+'</b><i>dakika</i></span><em>:</em><span><b>'+p2(z[2])+'</b><i>saniye</i></span></div>'}
 var g=P.gun==='yarın'?'Yarın':P.gun;
 return '<div class="aygS"><span class="aygB">'+g+' kargoda</span><span class="aygT">Şimdi verilen siparişler '+(P.gun==='yarın'?'yarın':P.gun+' günü')+' kargoya teslim edilir</span></div>'}
var css='.ayg{position:relative;margin:0 0 14px;border:1px solid #f3cfc9;border-radius:14px;background:linear-gradient(100deg,#fff6f4 0%,#fff 70%);overflow:hidden;color:#3a1d19}'
+'.ayg::before{content:"";position:absolute;left:0;top:0;bottom:0;width:4px;background:#c8261b}'
+'.ayg .aygI{display:flex;align-items:center;gap:14px;padding:12px 14px 12px 16px}'
+'.ayg .aygI::before{content:"";flex:none;width:38px;height:38px;border-radius:10px;background:#c8261b no-repeat center/22px url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27%23fff%27 stroke-width=%272%27 stroke-linecap=%27round%27 stroke-linejoin=%27round%27%3E%3Cpath d=%27M3 6h11v10H3zM14 9h4l3 3v4h-7z%27/%3E%3Ccircle cx=%277%27 cy=%2717.5%27 r=%271.8%27 fill=%27%23c8261b%27/%3E%3Ccircle cx=%2717%27 cy=%2717.5%27 r=%271.8%27 fill=%27%23c8261b%27/%3E%3C/svg%3E")}'
+'.ayg .aygS{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}'
+'.ayg .aygB{display:flex;align-items:center;gap:7px;font-size:15px;font-weight:800;letter-spacing:.01em;color:#b3231a;text-transform:uppercase;line-height:1.2}'
+'.ayg .aygN{width:8px;height:8px;border-radius:50%;background:#e0362a;box-shadow:0 0 0 0 rgba(224,54,42,.55);animation:aygP 1.8s infinite}'
+'@keyframes aygP{0%{box-shadow:0 0 0 0 rgba(224,54,42,.5)}70%{box-shadow:0 0 0 7px rgba(224,54,42,0)}100%{box-shadow:0 0 0 0 rgba(224,54,42,0)}}'
+'@media (prefers-reduced-motion:reduce){.ayg .aygN{animation:none}}'
+'.ayg .aygT{font-size:13px;line-height:1.35;color:#5a3a35}'
+'.ayg .aygC{flex:none;display:flex;align-items:flex-start;gap:3px}'
+'.ayg .aygC span{display:flex;flex-direction:column;align-items:center;min-width:44px}'
+'.ayg .aygC b{display:block;min-width:44px;padding:6px 0 5px;border-radius:8px;background:#2b1513;color:#fff;font-size:20px;font-weight:700;line-height:1;text-align:center;font-variant-numeric:tabular-nums;box-shadow:inset 0 -2px 0 rgba(0,0,0,.25)}'
+'.ayg .aygC.az b{background:#c8261b}'
+'.ayg .aygC i{font-style:normal;font-size:10.5px;color:#8a5e57;margin-top:3px;letter-spacing:.02em}'
+'.ayg .aygC em{font-style:normal;font-weight:700;color:#c8261b;font-size:18px;line-height:31px}'
+'.ayg small{display:block;padding:0 14px 10px 68px;margin-top:-4px;color:#7a5a55;font-size:12px}'
+'.ayg.ertesi{border-color:#e7e2dc;background:#faf8f5}.ayg.ertesi::before{background:#8a5e57}.ayg.ertesi .aygI::before{background-color:#8a5e57}.ayg.ertesi .aygB{color:#4a2f2a}'
+'@media (max-width:420px){.ayg .aygI{flex-wrap:wrap;gap:10px 12px}.ayg .aygC{width:100%;justify-content:flex-start;padding-left:52px}.ayg .aygC span,.ayg .aygC b{min-width:40px}.ayg .aygC b{font-size:18px}.ayg small{padding-left:16px}}'
+'.sum .ayg{margin:12px 0 10px}.sum .ayg .aygI{flex-wrap:wrap;gap:10px 12px}.sum .ayg .aygC{width:100%;padding-left:52px}.sum .ayg small{padding-left:16px}';
var st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
var A=window.AYG,kutu=null,sr=null,zam=null;
function ciz(){if(!kutu)return;var m=metin(kutu._A);if(!m){kutu.hidden=true;return}kutu.hidden=false;var P=plan(kutu._A,Date.now());kutu.classList.toggle('ertesi',!(P&&P.bugun));var ic=kutu.querySelector('.aygI'),key=P?(P.bugun?'b'+(P.kalan<36e5?1:0):'g'+P.gun):'',B=ic.querySelectorAll('.aygC b');if(key===kutu._k&&P&&P.bugun&&B.length===3){var z=sayi(P.kalan);for(var q=0;q<3;q++){var t=p2(z[q]);if(B[q].textContent!==t)B[q].textContent=t}}else{ic.innerHTML=m;kutu._k=key}var n=kutu.querySelector('small');if(kutu._not&&!n)kutu.querySelector('.aygI').insertAdjacentHTML('afterend',kutu._not)}
function baslat(){if(zam)return;zam=setInterval(function(){if(kutu&&kutu.isConnected)ciz()},1000)}
function kutuYap(not){var d=document.createElement('div');d.className='ayg';d.innerHTML='<div class="aygI"></div>';d._not=not||'';var s=document.createElement('span');s.className='sr-only';s.setAttribute('role','status');s.style.cssText='position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)';d.appendChild(s);return d}
// Ürün sayfası
if(A&&document.querySelector('.buy')){var U=A.u||[];
 function uygun(){var k=window.SECILI||'';if(k)return U.indexOf(k)>=0;return U.length===1&&U[0].indexOf('|')<0}
 function urunCiz(){var y=document.querySelector('.buy .ship')||document.querySelector('.buy .row2');if(!y)return;
  if(!kutu||!kutu.isConnected){kutu=kutuYap();kutu._A=A;y.insertAdjacentElement('afterend',kutu)}
  if(!uygun()){kutu.hidden=true;return}ciz();var P=plan(A,Date.now());kutu.lastChild.textContent=P?(P.bugun?'Bugün kargoda, saat '+A.s+'’'+ek(A.s)+' kadar sipariş verin':(P.gun==='yarın'?'Yarın':P.gun)+' kargoda'):'';baslat()}
 urunCiz();var sk=document.querySelector('.buy .stock');if(sk)new MutationObserver(urunCiz).observe(sk,{childList:true,characterData:true,subtree:true});
 var _r=history.replaceState;history.replaceState=function(){var r=_r.apply(this,arguments);setTimeout(urunCiz,0);return r};}
// Sepet
var alan=document.getElementById('cartArea');
if(alan){var son='',SA=null;
 function anahtarlar(){try{return (JSON.parse(sessionStorage.getItem('teSepet')||'[]')||[]).filter(function(x){return x&&x[0]}).map(function(x){return [String(x[0]),+x[1]||1]}).sort()}catch(e){return []}}
 function yerlestir(){var go=alan.querySelector('.sum .go2');if(!go)return;if(!SA||!SA.hepsi){if(kutu)kutu.hidden=true;return}
  if(!kutu||!kutu.isConnected){kutu=kutuYap('<small>Havale/EFT ile ödenen siparişler, ödeme hesabımıza geçince kargoya verilir.</small>');kutu._A=SA;go.insertAdjacentElement('beforebegin',kutu)}ciz();baslat()}
 function kontrol(){var L=anahtarlar(),k=JSON.stringify(L);if(!L.length){SA=null;yerlestir();return}if(k===son){yerlestir();return}son=k;
  fetch('/api/aynigun',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({k:L})}).then(function(r){return r.json()}).then(function(d){if(son!==k)return;SA=d&&d.data;yerlestir()})['catch'](function(){})}
 new MutationObserver(function(){if(!kutu||!kutu.isConnected)kontrol()}).observe(alan,{childList:true});kontrol();}
})();`;
