// Ölçüm ve reklam bağlantıları (Panel › Ayarlar › Ölçüm ve reklam): Meta Pixel + Conversions API, TikTok Pixel,
// Google Tag Manager, GA4 (ölçüm kimliği + Measurement Protocol). KV "olcum": { meta_pixel, meta_token, meta_test, tiktok_pixel, gtm, ga4, ga4_secret }.
// Tarayıcı kodları yalnız çerezleri reddetmemiş ziyaretçide çalışır (te_cerez !== 'red'); satış olayı sunucudan da gönderilir
// (event_id "sip-<no>" ile tarayıcıdakiyle eşleşir, çift sayılmaz). Reddeden müşterinin siparişi sunucudan da gönderilmez.
const K = 'olcum';
let BELLEK = null, ZAMAN = 0;
const temiz = (x, re, n) => { const s = String(x == null ? '' : x).trim(); return re.test(s) ? s.slice(0, n) : ''; };
export async function olcumAyar(env, taze) { if (!taze && BELLEK && Date.now() - ZAMAN < 60e3) return BELLEK; BELLEK = (await env.SIPARIS.get(K, 'json')) || {}; ZAMAN = Date.now(); return BELLEK; }
const disa = (a) => ({ meta_pixel: a.meta_pixel || '', meta_token_var: !!a.meta_token, meta_test: a.meta_test || '', tiktok_pixel: a.tiktok_pixel || '', gtm: a.gtm || '', ga4: a.ga4 || '', ga4_secret_var: !!a.ga4_secret, son: a.son || {} });

// Ürün akışı kimliği kaynağı (worker.js kaydeder): sepet anahtarları → Meta kataloğundaki g:id (katalog-api.js akisKimlikleri).
// Kayıt yoksa (birim testleri) siparişte saklanan seçenek kimliği / SKU / slug kullanılır.
let KIMLIK = null;
export function olcumKimlikKaynagi(fn) { KIMLIK = typeof fn === 'function' ? fn : null; }

// Sitedeki sayfalara eklenen kod (</head> öncesi). Olay eşlemesi teGA() üzerinden: view_item, add_to_cart, begin_checkout, purchase.
//  - Meta/TikTok content_ids: ürün akışındaki (google-urunler.xml) kimlik. Ürün sayfasında o ürünün eşlemesi gömülür (ek.kimlik);
//    diğer anahtarlar /api/olcum/kimlik ile alınıp oturumda saklanır.
//  - Sepete ekleme: sepet ('teSepet') hangi yoldan kaydedilirse kaydedilsin artan adet add_to_cart olarak bildirilir (ürün sayfası,
//    kart/hızlı ekle, Ürün Bul, çapraz satış, tekrar sipariş…); sayfaların kendi add_to_cart çağrıları bu durumda çift sayılmasın diye yok sayılır.
//  - Satış: Conversions API açıksa (meta_token) kartlı siparişte tarayıcı Meta Purchase göndermez; satış banka onayından sonra sunucudan gider.
export async function olcumBetik(env, ek) {
  const a = await olcumAyar(env); if (!a.meta_pixel && !a.tiktok_pixel && !a.gtm && !a.ga4) return '';
  let i = {}; if ((a.meta_pixel || a.tiktok_pixel) && ek && ek.kimlik) { try { i = (typeof ek.kimlik === 'function' ? await ek.kimlik() : ek.kimlik) || {}; } catch (e) { i = {}; } }
  const J = JSON.stringify({ m: a.meta_pixel || '', t: a.tiktok_pixel || '', g: a.gtm || '', a: a.ga4 || '', s: !!(a.meta_pixel && a.meta_token), i }).replace(/</g, '\\u003c');
  return `<script>/* OLCUM */(function(){var C=${J},izin=true;try{izin=localStorage.getItem('te_cerez')!=='red'}catch(e){}if(!izin)return;
var ek=function(src){var s=document.createElement('script');s.async=true;s.src=src;document.head.appendChild(s)};
if(C.g){window.dataLayer=window.dataLayer||[];dataLayer.push({'gtm.start':Date.now(),event:'gtm.js'});ek('https://www.googletagmanager.com/gtm.js?id='+encodeURIComponent(C.g))}
if(C.a&&!document.querySelector('script[data-ga4]')){window.dataLayer=window.dataLayer||[];window.gtag=window.gtag||function(){dataLayer.push(arguments)};gtag('js',new Date());gtag('config',C.a);ek('https://www.googletagmanager.com/gtag/js?id='+encodeURIComponent(C.a))}
if(C.m){!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init',C.m);fbq('track','PageView')}
if(C.t){!function(w,d,t){w.TiktokAnalyticsObject=t;var q=w[t]=w[t]||[];q.methods=['page','track','identify','instances','debug','on','off','once','ready','alias','group','enableCookie','disableCookie'];q.setAndDefer=function(o,m){o[m]=function(){o.push([m].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<q.methods.length;i++)q.setAndDefer(q,q.methods[i]);q.load=function(e){var s=d.createElement('script');s.async=true;s.src='https://analytics.tiktok.com/i18n/pixel/events.js?sdkid='+e+'&lib='+t;var x=d.getElementsByTagName('script')[0];x.parentNode.insertBefore(s,x)};q.load(C.t);q.page()}(window,document,'ttq')}
var eski=window.teGA,FB={view_item:'ViewContent',add_to_cart:'AddToCart',begin_checkout:'InitiateCheckout',purchase:'Purchase'},TT={view_item:'ViewContent',add_to_cart:'AddToCart',begin_checkout:'InitiateCheckout',purchase:'CompletePayment'};
var ID=C.i||{},SK='te_fid',H=0;try{var o0=JSON.parse(sessionStorage.getItem(SK)||'{}'),y0=0;for(var k0 in o0)if(!(k0 in ID))ID[k0]=o0[k0];for(k0 in C.i)if(o0[k0]!==C.i[k0]){o0[k0]=C.i[k0];y0=1}if(y0)sessionStorage.setItem(SK,JSON.stringify(o0))}catch(e){}
var an=function(x){return String(x.item_id)+(x.item_variant?'|'+x.item_variant:'')},ana=function(k){return String(k).split('~')[0]};
var kid=function(x){var k=ana(an(x));return String(ID[k]||x.item_id)};
var coz=function(L,cb){var eks=[];L.forEach(function(k){k=ana(k);if(!(k in ID)&&eks.indexOf(k)<0)eks.push(k)});if(!eks.length||!window.fetch||!(C.m||C.t))return cb();
 var bitti=0,son=function(){if(!bitti){bitti=1;cb()}};setTimeout(son,2500);
 fetch('/api/olcum/kimlik?k='+encodeURIComponent(JSON.stringify(eks.slice(0,60))),{credentials:'omit'}).then(function(r){return r.json()}).then(function(d){var m=(d&&d.data)||{},c={};try{c=JSON.parse(sessionStorage.getItem(SK)||'{}')}catch(e){}
  eks.forEach(function(k){ID[k]=m[k]||null;c[k]=ID[k]});try{sessionStorage.setItem(SK,JSON.stringify(c))}catch(e){}son()})['catch'](son)};
var odm=function(){try{var o=document.querySelector('input[name=od]:checked');return o?o.value:''}catch(e){return ''}};
var gonder=function(ev,it,val,id,kart){var n=it.reduce(function(s,x){return s+(+x.quantity||1)},0);
 if(C.m&&window.fbq&&FB[ev]&&!kart)fbq('track',FB[ev],{content_ids:it.map(kid),contents:it.map(function(x){return{id:kid(x),quantity:+x.quantity||1,item_price:+x.price||0}}),content_type:'product',value:val,currency:'TRY',num_items:n},id?{eventID:id}:undefined);
 if(C.t&&window.ttq&&TT[ev])ttq.track(TT[ev],{contents:it.map(function(x){return{content_id:kid(x),content_name:x.item_name,quantity:+x.quantity||1,price:+x.price||0}}),content_type:'product',value:val,currency:'TRY'},id?{event_id:id}:undefined)};
window.teGA=function(ev,p,o){if(ev==='add_to_cart'&&H&&!(o&&o.oto))return;
 if(eski)try{eski(ev,p)}catch(e){}else if(C.a&&window.gtag)try{gtag('event',ev,Object.assign({currency:'TRY'},p))}catch(e){}
 try{p=p||{};var it=p.items||[],val=+p.value||it.reduce(function(s,x){return s+(+x.price||0)*(+x.quantity||1)},0),id=p.transaction_id?'sip-'+p.transaction_id:undefined;
  if(C.g&&window.dataLayer)dataLayer.push({event:ev,ecommerce:{currency:'TRY',value:val,transaction_id:p.transaction_id,items:it}});
  var kart=ev==='purchase'&&C.s&&((o&&o.odeme)||odm())==='kart';
  if((C.m&&window.fbq&&FB[ev]&&!kart)||(C.t&&window.ttq&&TT[ev]))coz(it.map(an),function(){try{gonder(ev,it,val,id,kart)}catch(e){}})}catch(e){}};
var kalem=function(k,n){k=ana(k);try{if(window.teKalem){var i=teKalem(k,n);if(i)return i}}catch(e){}
 try{var U=window.URUN||(typeof URUN!=='undefined'?URUN:null),s=k.split('|'),u=U&&(U[k]||U[s[0]]);return u?{item_id:s[0],item_name:u[0],item_brand:u[1]||undefined,item_variant:s[1]||undefined,price:+u[2]||0,quantity:n}:null}catch(e){return null}};
var oku=function(st){var m={};try{var L=JSON.parse(st.getItem('teSepet')||'[]');(Array.isArray(L)?L:[]).forEach(function(x){if(x&&x[0]!=null)m[x[0]]=(m[x[0]]||0)+(+x[1]||0)})}catch(e){}return m};
['localStorage','sessionStorage'].forEach(function(ad){try{var st=window[ad],orj=st.setItem,G=window.__teOlc=window.__teOlc||{};if(!orj||G[ad])return;
 st.setItem=function(k,v){if(k!=='teSepet')return orj.apply(st,arguments);var once=oku(st),r=orj.apply(st,arguments);
  try{var sonra=oku(st),it=[],x,d,i;for(x in sonra){d=sonra[x]-(once[x]||0);if(d>0&&(i=kalem(x,d)))it.push(i)}
   if(it.length)window.teGA('add_to_cart',{value:it.reduce(function(s,y){return s+(+y.price||0)*y.quantity},0),items:it},{oto:1})}catch(e){}return r};
 G[ad]=1;H=1}catch(e){}});
try{if(C.m||C.t){var sp=Object.keys(Object.assign(oku(sessionStorage),oku(localStorage)));if(sp.length)coz(sp,function(){})}}catch(e){}})();</script>`;
}

const sha = async (s) => { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join(''); };
const cerez = (req, ad) => { const m = String(req.headers.get('cookie') || '').match(new RegExp('(?:^|;\\s*)' + ad + '=([^;]+)')); return m ? decodeURIComponent(m[1]) : ''; };
// Sipariş anında saklanan ölçüm bilgisi (kart ödemesi bankadan dönünce çerezler gelmeyebilir)
export function olcumIz(req, v) {
  try { if (v && v.cerez === 'red') return { izin: false };
    const ga = cerez(req, '_ga').split('.').slice(-2).join('.');
    return { izin: true, fbp: cerez(req, '_fbp').slice(0, 120) || null, fbc: cerez(req, '_fbc').slice(0, 200) || null, ttp: cerez(req, '_ttp').slice(0, 120) || null, ga: /^\d+\.\d+$/.test(ga) ? ga : null, ip: req.headers.get('cf-connecting-ip') || null, ua: String(req.headers.get('user-agent') || '').slice(0, 300) || null };
  } catch (e) { return null; }
}
const zamanla = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(() => r(null), ms))]);
async function sonYaz(env, k, ok, msj) { try { const a = await olcumAyar(env, true); a.son = { ...(a.son || {}), [k]: { t: new Date().toISOString(), ok, msj: String(msj || '').slice(0, 300) } }; await env.SIPARIS.put(K, JSON.stringify(a)); BELLEK = a; } catch (e) {} }

// Conversions API kullanıcı alanları: küçük harf, Türkçe karakterler Latin harfe, harf dışı karakterler atılır (Meta önerisi), sonra SHA-256
export const metaNormal = (x) => String(x == null ? '' : x).replace(/İ/g, 'i').toLocaleLowerCase('tr').replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c')
  .normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z]/g, '');
// fbclid (reklam tıklaması) → _fbc biçimi: fb.1.<ilk geliş zamanı ms>.<fbclid>; çerez yoksa siparişteki oturum kaydından (ilk giriş adresi) üretilir
function fbcUret(o) {
  try {
    const ot = o.oturum || {}, L = [ot.ilk, ...((ot.sayfalar || []).map((y) => y && y.u))].filter(Boolean);
    for (const u of L) { const m = String(u).match(/[?&]fbclid=([^&#\s]+)/); if (m) { const t = Date.parse(o.tarih || '') || Date.now(); return 'fb.1.' + Math.max(0, t - (+ot.sure || 0) * 1000) + '.' + decodeURIComponent(m[1]).slice(0, 180); } }
  } catch (e) {}
  return null;
}
// Sipariş satırının akış kimliği (kaynak yoksa): seçenek kimliği, SKU ya da slug
const satirKimlik = (x) => String(x.varyant_id || x.sku || String(x.anahtar).split('~')[0].split('|')[0]);
// Meta Conversions API Purchase gövdesi (ids: sepet anahtarı → ürün akışı kimliği)
export async function metaGovde(o, SITE, ids, test) {
  const iz = o.olcum || {}, m = o.musteri || {}, t0 = o.teslimat || {}, ud = {};
  const kal = (o.kalemler || []).filter((x) => (x.iptal || 0) < x.adet), I = ids || {};
  const e = String(m.eposta || '').trim().toLowerCase(), t = String(m.tel || '').replace(/\D/g, '');
  if (e) ud.em = [await sha(e)]; if (t) ud.ph = [await sha(t.length === 10 ? '90' + t : t)];
  const adP = String(m.ad || t0.ad || '').trim().split(/\s+/).filter(Boolean);
  if (adP.length) { const fn = metaNormal(adP.length > 1 ? adP.slice(0, -1).join('') : adP[0]), ln = adP.length > 1 ? metaNormal(adP[adP.length - 1]) : ''; if (fn) ud.fn = [await sha(fn)]; if (ln) ud.ln = [await sha(ln)]; }
  const ct = metaNormal(t0.il); if (ct) ud.ct = [await sha(ct)];
  const zp = String(t0.posta_kodu || '').replace(/\D/g, ''); if (zp.length === 5) ud.zp = [await sha(zp)];
  ud.country = [await sha('tr')];
  const dis = e || (t ? (t.length === 10 ? '90' + t : t) : ''); if (dis) ud.external_id = [await sha(dis)];
  if (iz.ip) ud.client_ip_address = iz.ip; if (iz.ua) ud.client_user_agent = iz.ua; if (iz.fbp) ud.fbp = iz.fbp;
  { const fbc = iz.fbc || fbcUret(o); if (fbc) ud.fbc = fbc; }
  const kim = (x) => I[x.anahtar] || I[String(x.anahtar).split('~')[0]] || satirKimlik(x);
  return { data: [{ event_name: 'Purchase', event_time: Math.floor(Date.parse(o.tarih || Date.now()) / 1000) || Math.floor(Date.now() / 1000), event_id: 'sip-' + o.no, action_source: 'website', event_source_url: String(SITE || '').replace(/\/+$/, '') + '/odeme', user_data: ud,
    custom_data: { currency: 'TRY', value: +o.toplam || 0, content_ids: kal.map(kim), contents: kal.map((x) => ({ id: kim(x), quantity: x.adet, item_price: +x.birim || 0 })), content_type: 'product', num_items: kal.reduce((s, x) => s + x.adet, 0), order_id: String(o.no) } }], ...(test ? { test_event_code: test } : {}) };
}

// Satış olayı: kart ödemesinde ödeme onaylanınca, havalede sipariş oluşunca
export async function olcumSatis(env, o, SITE, test) {
  try {
    const a = await olcumAyar(env); const iz = o.olcum || {}; if (iz.izin === false && !test) return;
    const kal = (o.kalemler || []).filter((x) => (x.iptal || 0) < x.adet);
    const is = [];
    if (a.meta_pixel && a.meta_token) {
      let ids = {}; if (KIMLIK) { try { ids = (await KIMLIK(env, kal.map((x) => x.anahtar))) || {}; } catch (e) { ids = {}; } }
      const govde = await metaGovde(o, SITE, ids, test || a.meta_test);
      is.push(zamanla(fetch('https://graph.facebook.com/v21.0/' + encodeURIComponent(a.meta_pixel) + '/events?access_token=' + encodeURIComponent(a.meta_token), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(govde) })
        .then(async (r) => { const x = await r.text(); let m = x; if (!r.ok) { try { const er = (JSON.parse(x) || {}).error || {}; m = [er.error_user_title, er.error_user_msg || er.message].filter(Boolean).join(': ') + (er.code ? ' (kod ' + er.code + (er.error_subcode ? '/' + er.error_subcode : '') + ')' : ''); } catch (e) {} } await sonYaz(env, 'meta', r.ok, r.ok ? 'Satış gönderildi (#' + o.no + ')' : m || x); return r.ok; }).catch(async (e) => { await sonYaz(env, 'meta', false, e.message); return false; }), 5000));
    }
    if (a.ga4 && a.ga4_secret && iz.ga && !test) {
      const govde = { client_id: iz.ga || ('555.' + Date.now()), events: [{ name: 'purchase', params: { transaction_id: String(o.no), value: +o.toplam || 0, currency: 'TRY', shipping: +o.kargo || 0, items: kal.map((x) => ({ item_id: String(x.anahtar).split('|')[0], item_name: x.ad, item_variant: String(x.anahtar).split('|')[1] || undefined, price: x.birim, quantity: x.adet })) } }] };
      is.push(zamanla(fetch('https://www.google-analytics.com/mp/collect?measurement_id=' + encodeURIComponent(a.ga4) + '&api_secret=' + encodeURIComponent(a.ga4_secret), { method: 'POST', body: JSON.stringify(govde) })
        .then(async (r) => { await sonYaz(env, 'ga4', r.status < 300, r.status < 300 ? 'Satış gönderildi (#' + o.no + ')' : 'HTTP ' + r.status); return r.status < 300; }).catch(async (e) => { await sonYaz(env, 'ga4', false, e.message); return false; }), 5000));
    }
    return await Promise.all(is);
  } catch (e) { return null; }
}

// Panel API: /measurement GET|PUT, /measurement/test POST
export async function olcumApi(req, env, p, j, SITE) {
  if (!p.startsWith('/measurement')) return null;
  const a = await olcumAyar(env, true);
  if (p === '/measurement' && req.method === 'GET') return j({ data: disa(a) });
  if (p === '/measurement' && req.method === 'PUT') {
    let v = {}; try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); }
    const alan = { meta_pixel: [/^\d{6,20}$/, 20, 'Meta Pixel kimliği yalnız rakamlardan oluşur (ör. 1234567890123456).'], meta_test: [/^TEST\w{1,20}$/i, 24, 'Test olay kodu TEST ile başlar.'], tiktok_pixel: [/^[A-Z0-9]{10,30}$/i, 30, 'TikTok Pixel kimliği harf ve rakamlardan oluşur.'], gtm: [/^GTM-[A-Z0-9]{4,12}$/i, 16, 'Tag Manager kimliği GTM-XXXXXXX biçiminde olmalı.'], ga4: [/^G-[A-Z0-9]{4,14}$/i, 16, 'GA4 ölçüm kimliği G-XXXXXXXXXX biçiminde olmalı.'] };
    for (const [k, [re, n, h]] of Object.entries(alan)) if (v[k] !== undefined) { const s = String(v[k] || '').trim(); if (s && !re.test(s)) return j({ hata: h }, 422); a[k] = s ? temiz(s, re, n).replace(/^gtm-/i, 'GTM-').replace(/^g-/i, 'G-') : ''; }
    if (v.meta_token !== undefined) { const s = String(v.meta_token || '').trim(); if (s && !/^[A-Za-z0-9_-]{40,600}$/.test(s)) return j({ hata: 'Conversions API erişim anahtarı geçersiz görünüyor.' }, 422); if (s || v.meta_token === null) a.meta_token = s || undefined; }
    if (v.ga4_secret !== undefined) { const s = String(v.ga4_secret || '').trim(); if (s && !/^[A-Za-z0-9_-]{10,80}$/.test(s)) return j({ hata: 'GA4 API gizli anahtarı geçersiz görünüyor.' }, 422); if (s || v.ga4_secret === null) a.ga4_secret = s || undefined; }
    await env.SIPARIS.put(K, JSON.stringify(a)); BELLEK = a; ZAMAN = Date.now(); return j({ data: disa(a) });
  }
  if (p === '/measurement/test' && req.method === 'POST') {
    let v = {}; try { v = await req.json(); } catch (e) {}
    if (!a.meta_pixel || !a.meta_token) return j({ hata: 'Önce Meta Pixel kimliğini ve Conversions API anahtarını kaydedin.' }, 412);
    const kod = String(v.test_kodu || a.meta_test || '').trim(); if (!/^TEST\w{1,20}$/i.test(kod)) return j({ hata: 'Meta Olay Yöneticisi › Olayları test et ekranındaki test kodunu yazın (TEST… ile başlar).' }, 422);
    const r = await olcumSatis(env, { no: 'TEST' + Date.now().toString(36).toUpperCase(), tarih: new Date().toISOString(), toplam: 1, kargo: 0, kalemler: [{ anahtar: 'test', ad: 'Test', adet: 1, birim: 1 }], musteri: {}, olcum: { izin: true, ip: req.headers.get('cf-connecting-ip') || undefined, ua: req.headers.get('user-agent') || undefined } }, SITE, kod); // Meta, test olayında da müşteri bilgisi ister: paneli açan tarayıcının IP ve tarayıcı bilgisi gönderilir
    const s = (await olcumAyar(env, true)).son || {}; return j({ data: { meta: s.meta || null } });
  }
  return j({ hata: 'uç nokta bulunamadı' }, 404);
}
