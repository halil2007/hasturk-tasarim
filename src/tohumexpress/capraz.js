// Kampanya teklifleri (Cross Sell / Up Sell): müşteriye süreli, indirimli ürün teklifi.
// KV "ayar:capraz" [{ id, aktif, ad, tur: 'cross'|'up', sayfa: 'odeme'|'sonra'|'urun',
//    teklifler: [{ urun, kaynak (Up Sell: sepetteki ürün), baslik, metin, oranTur: 'yuzde'|'tutar', oran, fiyat: 'satis'|'indirimli', geri, sure, gizle }],
//    kapsam: 'tum'|'belirli', kosul: { tip: 'kategori'|'urun', L: [...] }, min, max, bas, bit, olusturma }]
//    "capraz-say:<id>" { g: gösterim, k: kabul, r: ret, s: siparişe dönüşen, ciro }
// İndirim sunucuda hesaplanır: teklifteki ürünün yalnız 1 adedine, sipariş başına bir teklif.
// Teklif sayfası: "odeme" ödeme sayfasında; "sonra" sipariş tamamlandıktan sonra (yeni sepete eklenir);
// "urun" koşula uyan ürünün sayfasında. Up Sell: sepetteki ürünün yerine daha üst ürün önerilir.
import { katalogOku, urunDisa } from './katalog-api.js';

const AYAR = 'ayar:capraz';
const temiz = (x, n) => String(x == null ? '' : x).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
const yuv = (n) => Math.round((+n || 0) * 100) / 100;
const sayi = (x) => +String(x == null ? '' : x).replace(',', '.') || 0;

// Eski (tek ürünlü) kayıtları yeni yapıya çevirir
function yeni(t) {
  if (!t || t.teklifler) return t;
  return { id: t.id, aktif: !!t.aktif, ad: t.baslik || 'Kampanya teklifi', tur: 'cross', sayfa: 'odeme',
    teklifler: [{ urun: t.urun, baslik: t.baslik || '', metin: t.metin || '', oranTur: 'yuzde', oran: +t.oran || 0, fiyat: 'indirimli', geri: true, sure: +t.sure || 10, gizle: true }],
    kapsam: t.tetik && t.tetik.length ? 'belirli' : 'tum', kosul: { tip: 'urun', L: t.tetik || [] }, min: +t.min || 0, max: 0, bas: null, bit: null, olusturma: t.olusturma || null };
}
export async function teklifler(env) { return ((await env.SIPARIS.get(AYAR, 'json')) || []).filter((t) => t && t.id).map(yeni); }
async function sayac(env, id, alan, ek) {
  const k = 'capraz-say:' + id, s = (await env.SIPARIS.get(k, 'json')) || { g: 0, k: 0, r: 0, s: 0, ciro: 0 };
  s[alan] = (+s[alan] || 0) + 1; if (ek) s.ciro = yuv((+s.ciro || 0) + ek); await env.SIPARIS.put(k, JSON.stringify(s));
}
const tarihUygun = (t, n = Date.now()) => (!t.bas || Date.parse(t.bas) <= n) && (!t.bit || Date.parse(t.bit) >= n);

// Teklif fiyatı: satış (liste) fiyatı ya da güncel (indirimli) fiyat üzerinden
export function teklifFiyati(x, fiyat, eski) {
  const taban = x.fiyat === 'satis' && eski > fiyat ? eski : fiyat;
  const y = x.oranTur === 'tutar' ? taban - (+x.oran || 0) : taban * (100 - (+x.oran || 0)) / 100;
  return yuv(Math.max(0, Math.min(fiyat, y)));
}

// Ürünün satılabilir seçenekleri (stokta olanlar)
function urunBilgi(slug, BASE, K) {
  const x = urunDisa(slug, BASE, K); if (!x || !x.active) return null;
  const V = (x.variants || []).filter((v) => v.active !== false && v.in_stock !== false && !(v.stock != null && v.stock <= 0));
  if (!V.length) return null;
  const tek = (x.variants || []).length <= 1;
  return { slug, ad: x.name, img: x.image || (V[0] && V[0].image) || '', tek, secenekler: V.map((v) => ({ ad: tek ? '' : v.variant_name, fiyat: v.price, eski: v.list_price || null, stok: v.stock ?? null, img: v.image || '' })) };
}
// Koşul: ürün ya da kategori listesi (kategori "Ana" ya da "Ana › Alt")
function kosulUyar(t, sluglar, BASE, K) {
  if (t.kapsam !== 'belirli') return true;
  const L = (t.kosul && t.kosul.L) || []; if (!L.length) return true;
  if ((t.kosul.tip || 'urun') === 'urun') return sluglar.some((s) => L.includes(s));
  return sluglar.some((s) => { const u = urunDisa(s, BASE, K); if (!u) return false;
    return L.some((k) => { const [a, b] = String(k).split(' › '); return b ? u.category === a && (u.subcategories || []).includes(b) : u.category === a || (u.subcategories || []).includes(a); }); });
}

// GET /api/teklif?s=slug1,slug2&ara=123&sayfa=odeme|sonra|urun&u=<ürün sayfası>  → { teklif } ya da { teklif: null }
// POST /api/teklif { id, olay: 'g'|'k'|'r' } → sayaç
export async function teklifIstek(req, env, BASE, j) {
  if (req.method === 'POST') {
    let v; try { v = JSON.parse((await req.text()).slice(0, 300)); } catch (e) { return j({ ok: false }, 400); }
    const id = temiz(v.id, 20), o = { g: 'g', k: 'k', r: 'r' }[v.olay]; if (!id || !o) return j({ ok: false }, 400);
    const ip = (req.headers.get('cf-connecting-ip') || '0').split(':').slice(0, 4).join(':'), hk = 'capraz-ip:' + id + ':' + o + ':' + ip;
    if (await env.SIPARIS.get(hk)) return j({ ok: true }); await env.SIPARIS.put(hk, '1', { expirationTtl: 1800 }); // aynı ziyaretçi yarım saatte bir sayılır
    if ((await teklifler(env)).some((t) => t.id === id)) await sayac(env, id, o);
    return j({ ok: true });
  }
  const u = new URL(req.url), sepet = String(u.searchParams.get('s') || '').split(',').map((x) => x.split('|')[0]).filter(Boolean).slice(0, 60), ara = +u.searchParams.get('ara') || 0;
  const sayfa = ['odeme', 'sonra', 'urun'].includes(u.searchParams.get('sayfa')) ? u.searchParams.get('sayfa') : 'odeme', acik = temiz(u.searchParams.get('u'), 120).split('|')[0];
  const bakilan = sayfa === 'urun' ? (acik ? [acik] : []) : sepet; if (!bakilan.length) return j({ teklif: null });
  const L = (await teklifler(env)).filter((t) => t.aktif && t.sayfa === sayfa && tarihUygun(t)), K = await katalogOku(env);
  for (const t of L) {
    if (+t.min > 0 && ara < +t.min && sayfa !== 'urun') continue;
    if (+t.max > 0 && ara > +t.max && sayfa !== 'urun') continue;
    if (!kosulUyar(t, bakilan, BASE, K)) continue;
    for (let i = 0; i < t.teklifler.length; i++) {
      const x = t.teklifler[i];
      if (x.gizle !== false && sepet.includes(x.urun)) continue;
      if (t.tur === 'up' && !(x.kaynak && (sayfa === 'urun' ? acik === x.kaynak : sepet.includes(x.kaynak)))) continue;
      if (x.urun === acik && sayfa === 'urun') continue;
      const b = urunBilgi(x.urun, BASE, K); if (!b) continue;
      const kaynak = t.tur === 'up' && x.kaynak ? ((urunDisa(x.kaynak, BASE, K) || {}).name || '') : '';
      return j({ teklif: { id: t.id, tid: i, tur: t.tur, sayfa, baslik: x.baslik || '', metin: x.metin || '', oranTur: x.oranTur || 'yuzde', oran: +x.oran, fiyat: x.fiyat || 'indirimli', sure: x.geri === false ? 0 : (+x.sure || 10), kaynak: t.tur === 'up' ? { slug: x.kaynak, ad: kaynak } : null, urun: b } });
    }
  }
  return j({ teklif: null });
}

// Sipariş kaydında: { indirim, kayit } — teklif geçerliyse teklifteki ürünün 1 adedine indirim
export async function teklifIndirimi(env, v, kalemler, BASE) {
  try {
    const id = temiz(v && v.teklif && v.teklif.id, 20); if (!id) return null;
    const t = (await teklifler(env)).find((x) => x.id === id && x.aktif && tarihUygun(x)); if (!t) return null;
    const ara = kalemler.reduce((s, k) => s + k.birim * k.adet, 0);
    const tid = Math.max(0, parseInt(v.teklif.tid, 10) || 0), x = t.teklifler[tid] || t.teklifler.find((y) => kalemler.some((k) => String(k.anahtar).split('|')[0] === y.urun)); if (!x) return null;
    const k = kalemler.find((y) => String(y.anahtar).split('|')[0] === x.urun); if (!k) return null;
    const digerAra = ara - k.birim * k.adet;
    if (t.sayfa === 'odeme' && (+t.min > 0 && digerAra < +t.min || +t.max > 0 && digerAra > +t.max)) return null;
    if (t.sayfa === 'odeme' && t.tur === 'cross') { const K = await katalogOku(env); if (!kosulUyar(t, kalemler.filter((y) => y !== k).map((y) => String(y.anahtar).split('|')[0]), BASE, K)) return null; }
    let eski = null; try { const K = await katalogOku(env), u = urunDisa(x.urun, BASE, K), sec = String(k.anahtar).split('|')[1] || null; const vv = u && (u.variants || []).find((y) => (y.variant_name || null) === sec || (u.variants.length === 1)); eski = vv && vv.list_price; } catch (e) {}
    const ind = yuv(k.birim - teklifFiyati(x, k.birim, eski)); if (!(ind > 0)) return null;
    return { indirim: ind, kayit: { id: t.id, tid, tur: t.tur, urun: k.anahtar, oran: +x.oran, oranTur: x.oranTur || 'yuzde', indirim: ind } };
  } catch (e) { return null; }
}
export async function teklifSatis(env, o) { try { if (o && o.teklif && o.teklif.id) await sayac(env, o.teklif.id, 's', o.toplam); } catch (e) {} }

// Panel: GET /cross-sell, POST /cross-sell, PATCH /cross-sell/:id, DELETE /cross-sell/:id, POST /cross-sell/:id/move
const disa = (t, s) => ({ id: t.id, active: !!t.aktif, name: t.ad || '', type: t.tur || 'cross', page: t.sayfa || 'odeme',
  offers: (t.teklifler || []).map((x) => ({ product: x.urun, source: x.kaynak || null, title: x.baslik || '', text: x.metin || '', discount_type: x.oranTur || 'yuzde', amount: +x.oran || 0, price_base: x.fiyat || 'indirimli', countdown: x.geri !== false, minutes: +x.sure || 10, hide_if_in_cart: x.gizle !== false })),
  scope: t.kapsam || 'tum', condition: { type: (t.kosul && t.kosul.tip) || 'urun', values: (t.kosul && t.kosul.L) || [] }, min_total: +t.min || 0, max_total: +t.max || 0, starts_at: t.bas || null, ends_at: t.bit || null, created_at: t.olusturma || null,
  stats: { shown: +(s && s.g) || 0, accepted: +(s && s.k) || 0, rejected: +(s && s.r) || 0, ordered: +(s && s.s) || 0, revenue: +(s && s.ciro) || 0 } });
function al(v, eski, BASE, K) {
  const t = { ...(eski || {}) };
  if (v.name != null) t.ad = temiz(v.name, 90);
  if (v.type != null) t.tur = v.type === 'up' ? 'up' : 'cross';
  if (v.page != null) t.sayfa = ['odeme', 'sonra', 'urun'].includes(v.page) ? v.page : 'odeme';
  if (v.active != null) t.aktif = !!v.active;
  if (v.scope != null) t.kapsam = v.scope === 'belirli' ? 'belirli' : 'tum';
  if (v.condition != null) t.kosul = { tip: v.condition.type === 'kategori' ? 'kategori' : 'urun', L: (Array.isArray(v.condition.values) ? v.condition.values : []).map((x) => temiz(x, 120).split('|')[0]).filter(Boolean).slice(0, 200) };
  if (v.min_total != null) t.min = Math.max(0, sayi(v.min_total));
  if (v.max_total != null) t.max = Math.max(0, sayi(v.max_total));
  if (v.starts_at !== undefined) t.bas = v.starts_at && !isNaN(Date.parse(v.starts_at)) ? new Date(v.starts_at).toISOString() : null;
  if (v.ends_at !== undefined) t.bit = v.ends_at && !isNaN(Date.parse(v.ends_at)) ? new Date(v.ends_at).toISOString() : null;
  if (Array.isArray(v.offers)) t.teklifler = v.offers.slice(0, 10).map((x) => ({ urun: temiz(x.product, 120).split('|')[0], kaynak: x.source ? temiz(x.source, 120).split('|')[0] : null, baslik: temiz(x.title, 90), metin: temiz(x.text, 300),
    oranTur: x.discount_type === 'tutar' ? 'tutar' : 'yuzde', oran: Math.round(sayi(x.amount) * 100) / 100, fiyat: x.price_base === 'satis' ? 'satis' : 'indirimli', geri: x.countdown !== false, sure: Math.max(1, Math.min(120, parseInt(x.minutes, 10) || 10)), gizle: x.hide_if_in_cart !== false }));
  if (!t.ad) return { hata: 'Kampanya teklifi adını yazın.' };
  if (!t.teklifler || !t.teklifler.length) return { hata: 'En az bir teklif ekleyin.' };
  for (const [i, x] of t.teklifler.entries()) {
    const n = (i + 1) + '. teklif: ';
    if (!x.urun || !urunDisa(x.urun, BASE, K)) return { hata: n + 'önerilecek ürünü seçin.' };
    if (t.tur === 'up' && (!x.kaynak || !urunDisa(x.kaynak, BASE, K))) return { hata: n + 'Up Sell için sepetteki (yükseltilecek) ürünü seçin.' };
    if (!x.baslik) return { hata: n + 'teklif başlığını yazın.' };
    if (x.oranTur === 'yuzde' ? !(x.oran > 0 && x.oran <= 90) : !(x.oran > 0)) return { hata: n + (x.oranTur === 'yuzde' ? 'indirim %1 ile %90 arasında olmalı.' : 'indirim tutarını yazın.') };
  }
  if (t.min && t.max && t.max < t.min) return { hata: 'En çok sepet tutarı en az tutardan küçük olamaz.' };
  if (t.bas && t.bit && t.bit < t.bas) return { hata: 'Bitiş tarihi başlangıçtan önce olamaz.' };
  t.tur = t.tur || 'cross'; t.sayfa = t.sayfa || 'odeme'; t.kapsam = t.kapsam || 'tum'; t.kosul = t.kosul || { tip: 'urun', L: [] };
  return { t };
}
export async function caprazApi(req, env, p, j, BASE) {
  if (p !== '/cross-sell' && !p.startsWith('/cross-sell/')) return null;
  const L = await teklifler(env);
  if (p === '/cross-sell' && req.method === 'GET') { const S = await Promise.all(L.map((t) => env.SIPARIS.get('capraz-say:' + t.id, 'json'))); return j({ data: L.map((t, i) => disa(t, S[i])) }); }
  let v = {}; if (req.method === 'POST' || req.method === 'PATCH') { try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); } }
  const K = await katalogOku(env);
  if (p === '/cross-sell' && req.method === 'POST') {
    const r = al({ active: true, ...v }, null, BASE, K); if (r.hata) return j({ hata: r.hata }, 422);
    r.t.id = 'T' + Date.now().toString(36).toUpperCase(); r.t.olusturma = new Date().toISOString();
    L.push(r.t); await env.SIPARIS.put(AYAR, JSON.stringify(L.slice(-50))); return j({ data: disa(r.t) }, 201);
  }
  const m = p.match(/^\/cross-sell\/([A-Za-z0-9]{2,20})(\/move)?$/); if (!m) return j({ hata: 'uç nokta bulunamadı' }, 404);
  const i = L.findIndex((t) => t.id === m[1]); if (i < 0) return j({ hata: 'Teklif bulunamadı.' }, 404);
  if (req.method === 'GET') return j({ data: disa(L[i], await env.SIPARIS.get('capraz-say:' + L[i].id, 'json')) });
  if (m[2] && req.method === 'POST') { const y = Math.max(0, Math.min(L.length - 1, i + (v.dir === 'up' ? -1 : 1))); const [x] = L.splice(i, 1); L.splice(y, 0, x); await env.SIPARIS.put(AYAR, JSON.stringify(L)); return j({ data: { ok: true } }); }
  if (req.method === 'PATCH') { const r = al(v, L[i], BASE, K); if (r.hata) return j({ hata: r.hata }, 422); L[i] = r.t; await env.SIPARIS.put(AYAR, JSON.stringify(L)); return j({ data: disa(r.t) }); }
  if (req.method === 'DELETE') { L.splice(i, 1); await env.SIPARIS.put(AYAR, JSON.stringify(L)); return j({ data: { silindi: m[1] } }); }
  return j({ hata: 'yöntem' }, 405);
}

// Ödeme sonrası ve ürün sayfası teklifleri için küçük istemci betiği (/teklif.js)
export const TEKLIF_JS = `(function(){
var S=function(k,v){try{if(v===undefined)return sessionStorage.getItem(k);if(v===null)sessionStorage.removeItem(k);else sessionStorage.setItem(k,v)}catch(e){return null}};
var tl=function(n){return (+n||0).toLocaleString('tr-TR',{style:'currency',currency:'TRY'})},es=function(x){return String(x==null?'':x).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
var olay=function(id,o){try{fetch('/api/teklif',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:id,olay:o}),keepalive:true})}catch(e){}};
var fy=function(t,v){var b=t.fiyat==='satis'&&v.eski>v.fiyat?v.eski:v.fiyat,y=t.oranTur==='tutar'?b-t.oran:b*(100-t.oran)/100;return Math.round(Math.max(0,Math.min(v.fiyat,y))*100)/100};
var et=function(t){return t.oranTur==='tutar'?tl(t.oran)+' İndirim':'%'+t.oran+' İndirim'};
if(!document.getElementById('tkCss')){var st=document.createElement('style');st.id='tkCss';st.textContent='.tkK{border:1px solid #e2e6e3;border-radius:14px;background:#fff;padding:14px 16px;margin:14px 0;text-align:left;font-family:inherit}.tkK .tH{display:flex;align-items:center;gap:8px;margin:0 0 10px}.tkK .tH b{flex:1;min-width:0;font-size:14.5px;color:#17201a}.tkK .ty{font-size:11.5px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:#5b6660;margin-right:4px}.tkK .tr{width:28px;height:28px;flex:none;border:0;border-radius:50%;background:#f2f4f2;color:#5b6660;cursor:pointer;display:grid;place-items:center;padding:0}.tkK .tr:hover{background:#e6e9e6}.tkK p{margin:-4px 0 10px;color:#5b6660;font-size:13px;line-height:1.45}.tkK .tR{display:grid;grid-template-columns:60px minmax(0,1fr) auto;gap:12px;align-items:center}.tkK .tI{width:60px;height:60px;border-radius:10px;border:1px solid #eceeec;background:#f7f8f6;object-fit:contain;display:block}.tkK .ad{font-size:14px;line-height:1.35;color:#17201a;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.tkK .tF{display:flex;align-items:baseline;flex-wrap:wrap;gap:6px;margin-top:3px}.tkK .tF b{font-size:15px;color:#17201a}.tkK .tF s{font-size:12.5px;color:#98a29c}.tkK .tF i{font-style:normal;font-size:11.5px;font-weight:700;color:#1d6b34;background:#eaf5ee;border-radius:6px;padding:1px 6px}.tkK .tk{height:38px;border:0;border-radius:10px;background:var(--g,#1f6b3a);color:#fff;font:inherit;font-weight:700;font-size:13.5px;padding:0 14px;cursor:pointer;white-space:nowrap}.tkK select{margin-top:10px;width:100%;height:38px;border:1px solid #e2e6e3;border-radius:9px;padding:0 10px;font:inherit;font-size:13.5px;background:#fff}.tkK .tS{display:flex;align-items:center;gap:5px;margin-top:10px;font-size:12px;color:#5b6660}.tkK .tS b{font-variant-numeric:tabular-nums;color:#17201a}@media(max-width:520px){.tkK .tR{grid-template-columns:50px minmax(0,1fr) auto}.tkK .tI{width:50px;height:50px}}';document.head.appendChild(st)}
// sayfa: 'sonra' (sipariş tamamlandı) ya da 'urun'; yer: kutunun ekleneceği öğe; s: sepet/sipariş ürünleri; u: ürün sayfası
window.teTeklifGoster=function(sayfa,yer,s,ara,u){if(!yer)return;
 fetch('/api/teklif?sayfa='+sayfa+'&s='+encodeURIComponent((s||[]).join(','))+'&ara='+(+ara||0)+(u?'&u='+encodeURIComponent(u):'')).then(function(r){return r.json()}).then(function(d){var t=d&&d.teklif;if(!t||S('teTeklifR:'+t.id))return;
  var son=0;if(t.sure){son=+S('teTeklifG:'+t.id);if(!son){son=Date.now()+t.sure*60000;S('teTeklifG:'+t.id,String(son))}if(Date.now()>son)return}olay(t.id,'g');
  var u2=t.urun,sec=u2.secenekler,v0=sec[0];
  var h='<section class="tkK" aria-label="Size özel teklif"><div class="tH"><b><span class="ty">Öneri</span>'+es(t.baslik||'Birlikte alın')+'</b><button type="button" class="tr" aria-label="Öneriyi kapat"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>'+(t.metin?'<p>'+es(t.metin)+'</p>':'')+(t.kaynak?'<p>'+es(t.kaynak.ad)+' yerine</p>':'')
   +'<div class="tR"><img class="tI" src="'+es(u2.img)+'" alt="" loading="lazy"><div style="min-width:0"><span class="ad">'+es(u2.ad)+'</span><div class="tF"><b class="tkY">'+tl(fy(t,v0))+'</b><s class="tkE">'+tl(v0.fiyat)+'</s><i>'+(t.oranTur==='tutar'?'−'+tl(t.oran):'%'+t.oran)+'</i></div></div><button type="button" class="tk">'+(sayfa==='sonra'?'Sipariş ver':'Sepete ekle')+'</button></div>'
   +(u2.tek?'':'<select class="tkSec" aria-label="Seçenek">'+sec.map(function(v,i){return '<option value="'+i+'">'+es(v.ad)+'</option>'}).join('')+'</select>')
   +(t.sure?'<div class="tS"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>Bu fiyat <b class="tkS">--:--</b> boyunca geçerli</div>':'')+'</section>';
  yer.insertAdjacentHTML('beforeend',h);var k=yer.lastElementChild;k.querySelectorAll('img.tI').forEach(function(m){m.onerror=function(){var y=document.createElement('span');y.className='tI';y.style.background='#f2f4f2';m.replaceWith(y)}});var sl=k.querySelector('.tkSec'),sv=function(){return sec[sl?+sl.value:0]};
  if(sl)sl.onchange=function(){var v=sv();k.querySelector('.tkE').textContent=tl(v.fiyat);k.querySelector('.tkY').textContent=tl(fy(t,v))};
  var z=t.sure?setInterval(function(){var r=Math.max(0,son-Date.now());var e=k.querySelector('.tkS');if(e)e.textContent=String(Math.floor(r/60000)).padStart(2,'0')+':'+String(Math.floor(r/1000)%60).padStart(2,'0');if(!r){clearInterval(z);k.remove()}},500):0;
  k.querySelector('.tr').onclick=function(){S('teTeklifR:'+t.id,'1');olay(t.id,'r');clearInterval(z);k.remove()};
  k.querySelector('.tk').onclick=function(){var v=sv(),an=u2.slug+(v.ad?'|'+v.ad:''),L=[];try{L=JSON.parse(S('teSepet')||'[]')||[]}catch(e){}
   if(sayfa==='sonra')L=[];if(t.kaynak)L=L.filter(function(x){return String(x[0]).split('|')[0]!==t.kaynak.slug});if(!L.some(function(x){return x[0]===an}))L.push([an,1]);
   S('teSepet',JSON.stringify(L));S('teTeklif',JSON.stringify({id:t.id,tid:t.tid,anahtar:an,oran:t.oran,oranTur:t.oranTur,fiyat:t.fiyat,eski:v.eski||null}));olay(t.id,'k');clearInterval(z);
   location.href=sayfa==='sonra'?'/odeme':'/sepet'};
 }).catch(function(){})};
})();`;
