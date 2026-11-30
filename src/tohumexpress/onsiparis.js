// Uygulama: Ön sipariş (Panel › Ayarlar › Uygulamalar; açıkken Ürünler menüsünde).
// Tükenen ürün ya da seçenek ön siparişe açılır: ürün sayfasında "Ön Sipariş Ver" düğmesi ve tahmini gönderim (kesin tarih ya da
// iş günü aralığı; hafta sonları sayılmaz). Adet sınırı ve bitiş tarihi; sınır dolunca ya da süre bitince kapanır.
// Stok gelince kendiliğinden kapanır ve bekleyen müşterilere "ürününüz stoğa girdi" e-postası gider. Sipariş "Ön sipariş" etiketiyle,
// satırda tahmini gönderim notuyla gelir. Stokta olan seçenekler normal satılır. Ödeme normal akıştadır (kapora yok).
// KV "app:onsiparis" { aktif, etiket, dugme, bilgi, oto_kapat, u: { "slug|seçenek": { aktif, tur:'tarih'|'gun', tarih, min, max, limit, bitis, satilan, siparisler:[no], kapandi, neden, t } } }
import { katalogOku, urunDisa } from './katalog-api.js';
import { epostaOlay } from './eposta.js';

const VAR = { aktif: false, etiket: 'Ön sipariş', dugme: 'Ön Sipariş Ver', bilgi: 'Bu ürün ön siparişle satılıyor. Tahmini gönderim: {tarih}.', oto_kapat: true, u: {} };
let BEL = null, BT = 0;
export async function onAyar(env, taze) { if (!taze && BEL && Date.now() - BT < 30e3) return BEL; BEL = { ...VAR, ...((await env.SIPARIS.get('app:onsiparis', 'json')) || {}) }; BEL.u = BEL.u || {}; BT = Date.now(); return BEL; }
const yaz = async (env, a) => { await env.SIPARIS.put('app:onsiparis', JSON.stringify(a)); BEL = a; BT = Date.now(); };
const AY = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const isGunu = (n) => { const d = new Date(Date.now() + 3 * 3600e3); let k = 0; while (k < n) { d.setUTCDate(d.getUTCDate() + 1); const g = d.getUTCDay(); if (g !== 0 && g !== 6) k++; } return d; };
const tarihYaz = (d) => d.getUTCDate() + ' ' + AY[d.getUTCMonth()];
export function gonderimMetni(x) {
  if (x.tur === 'tarih' && x.tarih) { const d = new Date(x.tarih + 'T12:00:00Z'); return tarihYaz(d) + (d.getUTCFullYear() !== new Date().getUTCFullYear() ? ' ' + d.getUTCFullYear() : ''); }
  const a = isGunu(Math.max(1, +x.min || 1)), b = isGunu(Math.max(+x.min || 1, +x.max || +x.min || 1));
  return a.getTime() === b.getTime() ? tarihYaz(a) : a.getUTCMonth() === b.getUTCMonth() ? a.getUTCDate() + '–' + tarihYaz(b) : tarihYaz(a) + ' – ' + tarihYaz(b);
}
const acikMi = (x) => x && x.aktif && !x.kapandi && (!x.bitis || Date.parse(x.bitis) > Date.now()) && (!(+x.limit > 0) || (+x.satilan || 0) < +x.limit);
// Satılabilir ön sipariş kaydı (anahtar: "slug|seçenek"; seçeneksiz ürün "slug|")
export async function onsiparisBul(env, anahtar) { const a = await onAyar(env); if (!a.aktif) return null; const [s, d] = String(anahtar).split('|'), k = s + '|' + (d || ''), x = a.u[k]; return acikMi(x) ? { anahtar: k, x, kalan: +x.limit > 0 ? +x.limit - (+x.satilan || 0) : 1e9, metin: gonderimMetni(x), etiket: a.etiket } : null; }

// Siteye giden katman: stoğu bitmiş ön sipariş ürünlerini satılabilir göster, düğme ve gönderim bilgisi ekle
export async function onsiparisKatman(env, O, K, BASE) {
  const a = await onAyar(env); if (!a.aktif) return;
  for (const [k, x] of Object.entries(a.u)) { if (!acikMi(x)) continue; const [s, d] = k.split('|'), u = urunDisa(s, BASE, K); if (!u || !u.active) continue;
    const v = d ? u.variants.find((y) => y.variant_name === d) : u.variants[0]; if (!v || (v.stock != null && v.stock > 0) || (v.stock == null && v.in_stock)) continue;
    const kalan = +x.limit > 0 ? +x.limit - (+x.satilan || 0) : 999, o = O[s] = O[s] || {};
    if (d) { if (!o.v) { const c = K[s]; if (c && c.secenekler) o.v = c.secenekler.map((y) => [y.deger, +y.fiyat || 0, y.eski == null ? null : +y.eski, (y.stok != null ? y.stok > 0 : y.var) ? 1 : 0]); } if (o.v) { const r = o.v.find((y) => y[0] === d); if (r) r[3] = 1; } o.vs = { ...(o.vs || {}), [d]: kalan }; }
    else o.stok = kalan;
    o.on = { ...(o.on || {}), [d || '']: gonderimMetni(x) }; o.onm = { d: a.dugme, b: a.bilgi };
  }
}

// Sipariş kaydı sonrası: sayaç, sipariş listesi
export async function onsiparisSatis(env, no, L) {
  if (!L.length) return; const a = await onAyar(env, true);
  for (const [k, n] of L) { const x = a.u[k]; if (!x) continue; x.satilan = (+x.satilan || 0) + n; x.siparisler = [...(x.siparisler || []), no].slice(-2000); if (+x.limit > 0 && x.satilan >= +x.limit) { x.kapandi = new Date().toISOString(); x.neden = 'limit'; } }
  await yaz(env, a);
}

// Saatlik: stok gelince kapat (+ "stoğa girdi" e-postası), süresi biteni kapat
export async function onsiparisKontrol(env, BASE) {
  try { const a = await onAyar(env, true); if (!a.aktif) return; const K = await katalogOku(env); let d = false;
    for (const [k, x] of Object.entries(a.u)) {
      if (!x.aktif && !x.kapandi) continue; const [s, dg] = k.split('|'), u = urunDisa(s, BASE, K); const v = u && (dg ? u.variants.find((y) => y.variant_name === dg) : u.variants[0]);
      const stokta = v && v.stock != null && v.stock > 0;
      if (stokta && !x.stok_bildirildi && (x.siparisler || []).length) { // bekleyenlere haber (ön sipariş kapanmış olsa da)
        for (const no of x.siparisler) { const o = await env.SIPARIS.get('siparis:' + no, 'json'); if (!o || ['iptal', 'iade', 'kargoda', 'teslim_edildi'].includes(o.durum)) continue; await epostaOlay(env, 'onsiparis_stok', { ...o, urun: u.name + (dg ? ' – ' + dg : '') }); }
        x.stok_bildirildi = new Date().toISOString(); d = true; }
      if (x.aktif && !x.kapandi && stokta && a.oto_kapat) { x.kapandi = new Date().toISOString(); x.neden = 'stok'; d = true; }
      if (x.aktif && !x.kapandi && x.bitis && Date.parse(x.bitis) <= Date.now()) { x.kapandi = new Date().toISOString(); x.neden = 'sure'; d = true; }
    }
    if (d) await yaz(env, a); } catch (e) {}
}

// Panel: /apps/preorder GET|PUT
export async function onsiparisApi(req, env, p, j, BASE) {
  if (p !== '/apps/preorder') return null;
  const a = await onAyar(env, true);
  if (req.method === 'GET') { const K = await katalogOku(env); return j({ data: { ...a, u: Object.fromEntries(Object.entries(a.u).map(([k, x]) => { const [s, d] = k.split('|'), u = urunDisa(s, BASE, K), v = u && (d ? u.variants.find((y) => y.variant_name === d) : u.variants[0]);
    return [k, { ...x, ad: u ? u.name + (d ? ' – ' + d : '') : k, stok: v ? v.stock : null, gonderim: gonderimMetni(x), acik: acikMi(x) }]; })) } }); }
  if (req.method !== 'PUT') return j({ hata: 'yöntem' }, 405);
  let v = {}; try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); }
  const t = (x, n) => String(x == null ? '' : x).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
  if (v.aktif !== undefined) a.aktif = !!v.aktif; if (v.oto_kapat !== undefined) a.oto_kapat = !!v.oto_kapat;
  if (v.etiket !== undefined) a.etiket = t(v.etiket, 30) || VAR.etiket; if (v.dugme !== undefined) a.dugme = t(v.dugme, 30) || VAR.dugme; if (v.bilgi !== undefined) a.bilgi = t(v.bilgi, 200) || VAR.bilgi;
  if (v.tumunu_kapat) for (const x of Object.values(a.u)) if (!x.kapandi) { x.kapandi = new Date().toISOString(); x.neden = 'elle'; }
  if (v.sil) delete a.u[String(v.sil)];
  if (v.urun) { const k = String(v.urun.anahtar || '').slice(0, 200); if (!/^[a-z0-9-]+\|/.test(k)) return j({ hata: 'Ürün seçin.' }, 422); const K = await katalogOku(env), [s, d] = k.split('|'), u = urunDisa(s, BASE, K);
    if (!u) return j({ hata: 'Ürün bulunamadı.' }, 404); if (d && !u.variants.some((y) => y.variant_name === d)) return j({ hata: 'Seçenek bulunamadı.' }, 404); if (!d && u.variant_type) return j({ hata: 'Bu ürün seçenekli; seçenek seçin.' }, 422);
    const x = { ...(a.u[k] || { satilan: 0, siparisler: [], t: new Date().toISOString() }) }, q = v.urun;
    x.aktif = q.aktif !== false; x.tur = q.tur === 'tarih' ? 'tarih' : 'gun';
    if (x.tur === 'tarih') { if (!/^\d{4}-\d{2}-\d{2}$/.test(q.tarih || '') || Date.parse(q.tarih) < Date.now() - 864e5) return j({ hata: 'Gelecekte bir tahmini gönderim tarihi seçin.' }, 422); x.tarih = q.tarih; }
    else { x.min = Math.max(1, Math.min(180, parseInt(q.min, 10) || 1)); x.max = Math.max(x.min, Math.min(180, parseInt(q.max, 10) || x.min)); }
    x.limit = Math.max(0, parseInt(q.limit, 10) || 0); x.bitis = q.bitis ? new Date(q.bitis).toISOString() : null;
    if (q.yeniden || (x.kapandi && x.aktif)) { x.kapandi = null; x.neden = null; x.stok_bildirildi = null; }
    a.u[k] = x; }
  await yaz(env, a); return j({ data: a });
}

// Ürün sayfası: seçili seçenek ön siparişteyse düğme "Ön Sipariş Ver" olur ve tahmini gönderim kutusu görünür
export const ONSIPARIS_JS = `(function(){var sl=String(new URLSearchParams(location.search).get('u')||decodeURIComponent(location.pathname.slice(1))).split('|')[0],c=(window.CANLI||{})[sl];if(!c||!c.on)return;
var es=function(x){return String(x==null?'':x).replace(/[&<>"']/g,function(z){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[z]})};
var st=document.createElement('style');st.textContent='.teOn{display:flex;gap:10px;align-items:flex-start;margin:12px 0 4px;padding:11px 13px;border:1px solid #c7d2fe;background:#eef2ff;border-radius:12px;font-size:14px;line-height:1.45;color:#1e1b4b}.teOn svg{flex:none;margin-top:1px}.teOnR{display:inline-block;margin-left:8px;font-size:11.5px;font-weight:700;letter-spacing:.03em;text-transform:uppercase;background:#4338ca;color:#fff;border-radius:6px;padding:2px 7px;vertical-align:middle}';document.head.appendChild(st);
var D={};var ciz=function(){var v=document.getElementById('vSec'),ad=v?v.textContent.trim():'',m=c.on[ad]!=null?c.on[ad]:(c.on['']!=null&&!v?c.on['']:null);
 document.querySelectorAll('.buy .add2,.stickybuy button').forEach(function(b){if(D.b==null)D.b=b.textContent;b.textContent=m!=null?(c.onm&&c.onm.d||'Ön Sipariş Ver'):D.b});
 var sk=document.querySelector('.stock');if(sk){if(D.s==null)D.s=sk.textContent;if(m!=null){sk.textContent='Ön sipariş · tahmini gönderim '+m;sk.style.color='#4338ca'}else if(sk.textContent.indexOf('Ön sipariş')===0){sk.textContent=D.s;sk.style.color=''}}
 var k=document.querySelector('.teOn'),p=document.querySelector('.buy .price');if(m==null){if(k)k.remove();return}
 var h='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg><span>'+es((c.onm&&c.onm.b||'Tahmini gönderim: {tarih}').replace('{tarih}',m))+'</span>';
 if(k)k.innerHTML=h;else if(p)p.insertAdjacentHTML('afterend','<div class="teOn">'+h+'</div>')};
addEventListener('DOMContentLoaded',function(){setTimeout(ciz,80);var v=document.getElementById('vSec');if(v)new MutationObserver(ciz).observe(v,{childList:true,characterData:true,subtree:true});var bx=document.querySelector('.buy');if(bx)bx.addEventListener('click',function(){setTimeout(ciz,30)})});if(document.readyState!=='loading')setTimeout(ciz,80)})();`;

// Sepet, sepet çekmecesi ve ödeme sayfası: ön sipariş ürünü olan satıra rozet + uyarı; ödeme sayfasında ayrıca onay kutusu
// (müşteri tahmini gönderim tarihini görmeden ödeme yapamaz)
export const ONSIPARIS_SEPET_JS = `(function(){var C=window.CANLI||{};
var es=function(x){return String(x==null?'':x).replace(/[&<>"']/g,function(z){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[z]})};
var bul=function(k){var b=String(k||'').split('~')[0].split('|'),c=C[b[0]];if(!c||!c.on)return null;var d=b.slice(1).join('|');return c.on[d]!=null?c.on[d]:(!d&&c.on['']!=null?c.on['']:null)};
var sepet=function(){try{return(JSON.parse(sessionStorage.getItem('teSepet')||'[]')||[]).filter(function(x){return typeof URUN==='undefined'||URUN[x[0]]})}catch(e){return[]}};
var st=document.createElement('style');st.textContent='.teOnB{display:inline-block;margin:4px 0 2px;background:#eef2ff;color:#3730a3;border:1px solid #c7d2fe;border-radius:6px;padding:2px 7px;font-size:12px;font-weight:700;line-height:1.4}.teOnU{display:flex;gap:10px;align-items:flex-start;margin:0 0 14px;padding:12px 14px;border:1px solid #c7d2fe;background:#eef2ff;border-radius:12px;font-size:14px;line-height:1.5;color:#1e1b4b}.teOnU svg{flex:none;margin-top:2px}.teOnU ul{margin:4px 0 0;padding-left:18px}.teOnC{display:flex;gap:10px;align-items:flex-start;margin:10px 0 0;font-size:13.5px;line-height:1.5}.teOnC input{width:18px;height:18px;flex:none;margin-top:2px;accent-color:#4338ca}.teOnC.hata{color:#b42318}';document.head.appendChild(st);
var ik='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
var rozet=function(row,m){if(!row||row.querySelector('.teOnB'))return;var n=row.querySelector('.nm');if(n)n.insertAdjacentHTML('afterend','<span class="teOnB">Ön sipariş · tahmini gönderim '+es(m)+'</span>')};
var ciz=function(){var S=sepet(),L=[];S.forEach(function(x){var m=bul(x[0]);if(m!=null)L.push([x[0],m])});
 document.querySelectorAll('.row,.li').forEach(function(r){if(r.closest('.oItems'))return;var a=r.querySelector('a.pi,a.nm');if(!a)return;var u;try{var q=new URL(a.href,location.href);if(q.origin!==location.origin)return;u=q.searchParams.get('u')||decodeURIComponent(q.pathname.slice(1))}catch(e){return}var m=bul(u);if(m!=null)rozet(r,m)});
 document.querySelectorAll('.oItems').forEach(function(o){var R=o.querySelectorAll(':scope>.li');if(R.length!==S.length)return;S.forEach(function(x,i){var m=bul(x[0]);if(m!=null)rozet(R[i],m)})});
 var ad=function(k){var p=typeof URUN!=='undefined'&&URUN[k];return p?p[0]:String(k).split('~')[0].replace('|',' – ')};
 var liste=L.map(function(x){return'<li>'+es(ad(x[0]))+': tahmini gönderim <b>'+es(x[1])+'</b></li>'}).join('');
 var ca=document.getElementById('cartArea'),u=document.querySelector('.teOnU');
 if(!L.length){document.querySelectorAll('.teOnU,.teOnC').forEach(function(e){e.remove()});return}
 var h=ik+'<div><b>Sepetinizde ön sipariş ürünü var</b><br>Bu ürünler henüz stokta değil; belirtilen tarih aralığında kargoya verilir.<ul>'+liste+'</ul></div>';
 if(ca&&ca.firstElementChild&&!ca.querySelector('.teOnU'))ca.insertAdjacentHTML('afterbegin','<div class="teOnU">'+h+'</div>');
 var cf=document.querySelector('.confirm');if(cf){var x=document.getElementById('teOnUo');if(!x){cf.insertAdjacentHTML('beforebegin','<div class="teOnU" id="teOnUo">'+h+'</div>');cf.insertAdjacentHTML('beforeend','<label class="teOnC"><input type="checkbox" id="teOnOnay"><span>Ön sipariş ürünlerinin tahmini gönderim tarihini gördüm; bu ürünlerin belirtilen tarih aralığında kargoya verileceğini kabul ediyorum.</span></label>');kur()}else x.innerHTML=h}};
var kur=function(){var on=document.getElementById('teOnOnay'),o=document.getElementById('onay'),b=document.getElementById('payBtn');if(!on||!b)return;
 var g=function(){b.disabled=!((!o||o.checked)&&on.checked)};on.addEventListener('change',function(){on.closest('.teOnC').classList.remove('hata');g()});if(o)o.addEventListener('change',g);g();
 b.addEventListener('click',function(e){if(document.getElementById('teOnOnay')&&!on.checked){e.preventDefault();e.stopImmediatePropagation();on.closest('.teOnC').classList.add('hata')}},true)};
var t;var gec=function(){clearTimeout(t);t=setTimeout(ciz,60)};
var bas=function(){ciz();new MutationObserver(function(M){for(var i=0;i<M.length;i++){var n=M[i].target;if(n.closest&&n.closest('.teOnU,.teOnC'))continue;return gec()}}).observe(document.body,{childList:true,subtree:true})};
if(document.readyState==='loading')addEventListener('DOMContentLoaded',bas);else bas()})();`;
