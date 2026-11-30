// Ölçüm ve reklam bağlantıları (Panel › Ayarlar › Ölçüm ve reklam): Meta Pixel + Conversions API, TikTok Pixel,
// Google Tag Manager, GA4 (ölçüm kimliği + Measurement Protocol). KV "olcum": { meta_pixel, meta_token, meta_test, tiktok_pixel, gtm, ga4, ga4_secret }.
// Tarayıcı kodları yalnız çerezleri reddetmemiş ziyaretçide çalışır (te_cerez !== 'red'); satış olayı sunucudan da gönderilir
// (event_id "sip-<no>" ile tarayıcıdakiyle eşleşir, çift sayılmaz). Reddeden müşterinin siparişi sunucudan da gönderilmez.
const K = 'olcum';
let BELLEK = null, ZAMAN = 0;
const temiz = (x, re, n) => { const s = String(x == null ? '' : x).trim(); return re.test(s) ? s.slice(0, n) : ''; };
export async function olcumAyar(env, taze) { if (!taze && BELLEK && Date.now() - ZAMAN < 60e3) return BELLEK; BELLEK = (await env.SIPARIS.get(K, 'json')) || {}; ZAMAN = Date.now(); return BELLEK; }
const disa = (a) => ({ meta_pixel: a.meta_pixel || '', meta_token_var: !!a.meta_token, meta_test: a.meta_test || '', tiktok_pixel: a.tiktok_pixel || '', gtm: a.gtm || '', ga4: a.ga4 || '', ga4_secret_var: !!a.ga4_secret, son: a.son || {} });

// Sitedeki sayfalara eklenen kod (</head> öncesi). Olay eşlemesi teGA() üzerinden: view_item, add_to_cart, begin_checkout, purchase.
export async function olcumBetik(env) {
  const a = await olcumAyar(env); if (!a.meta_pixel && !a.tiktok_pixel && !a.gtm && !a.ga4) return '';
  const J = JSON.stringify({ m: a.meta_pixel || '', t: a.tiktok_pixel || '', g: a.gtm || '', a: a.ga4 || '' }).replace(/</g, '\\u003c');
  return `<script>/* OLCUM */(function(){var C=${J},izin=true;try{izin=localStorage.getItem('te_cerez')!=='red'}catch(e){}if(!izin)return;
var ek=function(src){var s=document.createElement('script');s.async=true;s.src=src;document.head.appendChild(s)};
if(C.g){window.dataLayer=window.dataLayer||[];dataLayer.push({'gtm.start':Date.now(),event:'gtm.js'});ek('https://www.googletagmanager.com/gtm.js?id='+encodeURIComponent(C.g))}
if(C.a&&!document.querySelector('script[data-ga4]')){window.dataLayer=window.dataLayer||[];window.gtag=window.gtag||function(){dataLayer.push(arguments)};gtag('js',new Date());gtag('config',C.a);ek('https://www.googletagmanager.com/gtag/js?id='+encodeURIComponent(C.a))}
if(C.m){!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init',C.m);fbq('track','PageView')}
if(C.t){!function(w,d,t){w.TiktokAnalyticsObject=t;var q=w[t]=w[t]||[];q.methods=['page','track','identify','instances','debug','on','off','once','ready','alias','group','enableCookie','disableCookie'];q.setAndDefer=function(o,m){o[m]=function(){o.push([m].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<q.methods.length;i++)q.setAndDefer(q,q.methods[i]);q.load=function(e){var s=d.createElement('script');s.async=true;s.src='https://analytics.tiktok.com/i18n/pixel/events.js?sdkid='+e+'&lib='+t;var x=d.getElementsByTagName('script')[0];x.parentNode.insertBefore(s,x)};q.load(C.t);q.page()}(window,document,'ttq')}
var eski=window.teGA,FB={view_item:'ViewContent',add_to_cart:'AddToCart',begin_checkout:'InitiateCheckout',purchase:'Purchase'},TT={view_item:'ViewContent',add_to_cart:'AddToCart',begin_checkout:'InitiateCheckout',purchase:'CompletePayment'};
window.teGA=function(ev,p){if(eski)try{eski(ev,p)}catch(e){}else if(C.a&&window.gtag)try{gtag('event',ev,Object.assign({currency:'TRY'},p))}catch(e){}
 try{p=p||{};var it=p.items||[],ids=it.map(function(x){return String(x.item_id)}),val=+p.value||it.reduce(function(s,x){return s+(+x.price||0)*(+x.quantity||1)},0),id=p.transaction_id?'sip-'+p.transaction_id:undefined;
  if(C.g&&window.dataLayer)dataLayer.push({event:ev,ecommerce:{currency:'TRY',value:val,transaction_id:p.transaction_id,items:it}});
  if(C.m&&window.fbq&&FB[ev])fbq('track',FB[ev],{content_ids:ids,content_type:'product',value:val,currency:'TRY',num_items:it.length},id?{eventID:id}:undefined);
  if(C.t&&window.ttq&&TT[ev])ttq.track(TT[ev],{contents:it.map(function(x){return{content_id:String(x.item_id),content_name:x.item_name,quantity:+x.quantity||1,price:+x.price||0}}),content_type:'product',value:val,currency:'TRY'},id?{event_id:id}:undefined)}catch(e){}}})();</script>`;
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

// Satış olayı: kart ödemesinde ödeme onaylanınca, havalede sipariş oluşunca
export async function olcumSatis(env, o, SITE, test) {
  try {
    const a = await olcumAyar(env); const iz = o.olcum || {}; if (iz.izin === false && !test) return;
    const kal = (o.kalemler || []).filter((x) => (x.iptal || 0) < x.adet), ids = kal.map((x) => String(x.anahtar).split('|')[0]);
    const is = [];
    if (a.meta_pixel && a.meta_token) {
      const ud = {}; const e = String((o.musteri || {}).eposta || '').trim().toLowerCase(), t = String((o.musteri || {}).tel || '').replace(/\D/g, '');
      if (e) ud.em = [await sha(e)]; if (t) ud.ph = [await sha(t.length === 10 ? '90' + t : t)];
      if (iz.ip) ud.client_ip_address = iz.ip; if (iz.ua) ud.client_user_agent = iz.ua; if (iz.fbp) ud.fbp = iz.fbp; if (iz.fbc) ud.fbc = iz.fbc;
      const govde = { data: [{ event_name: 'Purchase', event_time: Math.floor(Date.parse(o.tarih || Date.now()) / 1000) || Math.floor(Date.now() / 1000), event_id: 'sip-' + o.no, action_source: 'website', event_source_url: SITE + '/odeme', user_data: ud,
        custom_data: { currency: 'TRY', value: +o.toplam || 0, content_ids: ids, content_type: 'product', num_items: kal.reduce((s, x) => s + x.adet, 0), order_id: String(o.no) } }], ...(test || a.meta_test ? { test_event_code: test || a.meta_test } : {}) };
      is.push(zamanla(fetch('https://graph.facebook.com/v21.0/' + encodeURIComponent(a.meta_pixel) + '/events?access_token=' + encodeURIComponent(a.meta_token), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(govde) })
        .then(async (r) => { const x = await r.text(); await sonYaz(env, 'meta', r.ok, r.ok ? 'Satış gönderildi (#' + o.no + ')' : x); return r.ok; }).catch(async (e) => { await sonYaz(env, 'meta', false, e.message); return false; }), 5000));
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
    const r = await olcumSatis(env, { no: 'TEST' + Date.now().toString(36).toUpperCase(), tarih: new Date().toISOString(), toplam: 1, kargo: 0, kalemler: [{ anahtar: 'test', ad: 'Test', adet: 1, birim: 1 }], musteri: {}, olcum: { izin: true } }, SITE, kod);
    const s = (await olcumAyar(env, true)).son || {}; return j({ data: { meta: s.meta || null } });
  }
  return j({ hata: 'uç nokta bulunamadı' }, 404);
}
