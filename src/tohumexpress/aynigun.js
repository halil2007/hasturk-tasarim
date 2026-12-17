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
function sure(ms){var s=Math.max(0,Math.floor(ms/1e3)),h=Math.floor(s/3600),m=Math.floor(s%3600/60),n=s%60;return (h?h+' sa ':'')+p2(m)+' dk '+p2(n)+' sn'}
function metin(A){var P=plan(A,Date.now());if(!P)return '';
 return P.bugun?'<b>Bugün kargoda</b><span class="aygT">'+A.s+'’e kadar sipariş verin · <span class="aygK" aria-hidden="true">'+sure(P.kalan)+'</span> kaldı</span>'
  :'<b>'+(P.gun==='yarın'?'Yarın':P.gun)+' kargoda</b><span class="aygT">Şimdi verilen siparişler '+(P.gun==='yarın'?'yarın':P.gun+' günü')+' kargoya verilir</span>'}
var css='.ayg{display:flex;align-items:center;gap:10px;background:#f1f8f2;border:1px solid #cfe6d4;border-radius:12px;padding:9px 12px;margin:0 0 12px;font-size:13.5px;line-height:1.35;color:#1f3b25}.ayg::before{content:"";flex:none;width:20px;height:20px;background:no-repeat center/contain url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27%231d6b34%27 stroke-width=%272%27 stroke-linecap=%27round%27%3E%3Ccircle cx=%2712%27 cy=%2712%27 r=%279%27/%3E%3Cpath d=%27M12 7v5l3 2%27/%3E%3C/svg%3E")}.ayg b{color:#1d6b34;font-weight:700;margin-right:6px;white-space:nowrap}.ayg .aygT{color:#3b4a3c}.ayg .aygK{font-variant-numeric:tabular-nums;font-weight:600;color:#1f3b25;white-space:nowrap}.ayg small{display:block;color:#5b6b5e;font-size:12px;margin-top:2px}.sum .ayg{margin:12px 0 10px}';
var st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
var A=window.AYG,kutu=null,sr=null,zam=null;
function ciz(){if(!kutu)return;var m=metin(kutu._A);if(!m){kutu.hidden=true;return}kutu.hidden=false;var ic=kutu.querySelector('.aygI');ic.innerHTML=m+(kutu._not||'');}
function baslat(){if(zam)return;zam=setInterval(function(){if(kutu&&kutu.isConnected)ciz()},1000)}
function kutuYap(not){var d=document.createElement('div');d.className='ayg';d.innerHTML='<div class="aygI"></div>';d._not=not||'';var s=document.createElement('span');s.className='sr-only';s.setAttribute('role','status');s.style.cssText='position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)';d.appendChild(s);return d}
// Ürün sayfası
if(A&&document.querySelector('.buy')){var U=A.u||[];
 function uygun(){var k=window.SECILI||'';if(k)return U.indexOf(k)>=0;return U.length===1&&U[0].indexOf('|')<0}
 function urunCiz(){var y=document.querySelector('.buy .ship')||document.querySelector('.buy .row2');if(!y)return;
  if(!kutu||!kutu.isConnected){kutu=kutuYap();kutu._A=A;y.insertAdjacentElement('afterend',kutu)}
  if(!uygun()){kutu.hidden=true;return}ciz();var P=plan(A,Date.now());kutu.lastChild.textContent=P?(P.bugun?'Bugün kargoda, '+A.s+'’e kadar sipariş verin':(P.gun==='yarın'?'Yarın':P.gun)+' kargoda'):'';baslat()}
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
