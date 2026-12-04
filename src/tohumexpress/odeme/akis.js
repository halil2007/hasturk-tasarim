// Yeni ödeme sağlayıcılarının (PayTR, iyzico, Paratika …) uçları. Ziraat Katılım'a ait hiçbir kod burada değildir.
// worker.js bu modülü pos.js'ten ÖNCE çağırır; modül yalnız şu durumlarda yanıt verir, aksi hâlde null döner ve istek pos.js'e
// (Ziraat akışına, değişmeden) düşer:
//   - Panelde (KV "odeme:altyapi") yeni bir sağlayıcı açıkça seçilmiş ve etkinse: /api/odeme/durum, /api/odeme/baslat,
//     /api/tahsilat/baslat, /ode/<no>/<anahtar>, /tahsil/<id>/<anahtar>.
//   - Her zaman (yalnız yeni sağlayıcılara ait yollar): /api/odeme/istemci.js, /odeme/donus/<kod>, /tahsilat/donus/<kod>,
//     /odeme/bildirim/<kod>, panel /pos/altyapi…, yeni sağlayıcıyla ödenmiş siparişin /pos/iade|iptal|sorgu isteği.
// Ödeme alındığında müşteri Ziraat'in değişmemiş sonuç sayfasına (/odeme/sonuc, /tahsilat/sonuc) gönderilir; o sayfa
// ödenmiş kayıt için bankaya hiç gitmeden "ödeme alındı" gösterir.
import { posAyar, kartAcik, odemeAnahtari, esitMi, benzersizNo, odemeLinki, tahsilatLinki, tahsilatOlustur } from '../pos.js';
import { epostaOlay } from '../eposta.js';
import { dizinEkle } from '../dizin.js';
import { dijitalTeslimKontrol } from '../dijital.js';
import { olayYay } from '../yetki-api.js';
import { siparisDisa } from '../siparis-api.js';
import { sepetSiparis } from '../sepet-terk.js';
import { teklifSatis } from '../capraz.js';
import { olcumSatis } from '../olcum.js';
import { smsSiparisSec, smsSiparisGonder, smsGonder } from '../sms.js';
import { yeniDurum, odemeBaslat, sonucDogrula, bildirimAl, bildirimTutarUyar, islemYap, katmanApi, baglam, guvenMetni, saglayici, kartDogrula, kartsiz, ODEME_ISTEMCI_JS } from './katman.js';
import { temiz, tutarStr, tutarEsit } from './yardimci.js';

const MAGAZA = 'Tohum Express';
const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tl = (n) => (+n || 0).toLocaleString('tr-TR', { style: 'currency', currency: 'TRY' });
const ziraatAcik = async (env) => kartAcik(await posAyar(env));
const thAnahtar = (env, id) => odemeAnahtari(env, 'tahsil-' + id); // pos.js'teki tahsilat anahtarıyla aynı formül

// Kartla ödeme açık mı (Ziraat ya da seçili yeni sağlayıcı). Sipariş ve teklif modülleri kullanır.
export async function kartHerhangiAcik(env) { return (await ziraatAcik(env)) || !!(await yeniDurum(env)); }
// Tahsilat linki: Ziraat açıksa ya da yeni sağlayıcı yoksa pos.js'in kendi fonksiyonu (değişmeden); yalnız Ziraat kapalı ve
// yeni sağlayıcı açıkken aynı kayıt biçimiyle burada oluşturulur.
export async function tahsilatOlusturHerhangi(env, v, origin) {
  if ((await ziraatAcik(env)) || !(await yeniDurum(env))) return tahsilatOlustur(env, v, origin);
  return tahsilatKaydi(env, v, origin);
}
async function tahsilatKaydi(env, { tutar, aciklama = '', ad = '', eposta = '', tel = '', ref = null }, origin) {
  tutar = Math.round((+tutar || 0) * 100) / 100; if (!(tutar >= 1 && tutar <= 1000000)) return { hata: 'Tutar 1 TL ile 1.000.000 TL arasında olmalı.' };
  const id = await benzersizNo(env, 'tahsilat:', 7), t = new Date().toISOString();
  const x = { id, tutar, aciklama: temiz(aciklama).slice(0, 500), ad: temiz(ad).slice(0, 120), eposta: temiz(eposta).slice(0, 160), tel: temiz(tel).slice(0, 20), durum: 'bekliyor', t, ref: ref || undefined, gecmis: [{ t, m: 'Oluşturuldu' + (ref ? ' (' + temiz(ref).slice(0, 60) + ')' : '') }] };
  await env.SIPARIS.put('tahsilat:' + id, JSON.stringify(x)); await dizinEkle(env, 'tahsilat-i:', id, x.t);
  return { id, url: await tahsilatLinki(env, id, origin), x };
}

async function kilit(env, ad) { const k = 'odeme-kilit:' + ad, b = crypto.randomUUID(); if (await env.SIPARIS.get(k)) return false; await env.SIPARIS.put(k, b, { expirationTtl: 120 }); return (await env.SIPARIS.get(k)) === b; }
// Sağlayıcıya giden müşteri bilgisi (yalnız istek içinde kullanılır; hiçbir yere yazılmaz)
const musteriBilgi = (o) => { const m = o.musteri || {}, t = o.teslimat || {}, f = o.fatura || {}; return { ad: m.ad || t.ad || '', eposta: m.eposta || '', tel: m.tel || t.tel || '', tckn: f.tckn || '', adres: { il: t.il || '', ilce: t.ilce || '', mahalle: t.mahalle || '', adres: t.adres || '', posta: t.posta_kodu || '' } }; };
const fizikselMi = (o) => !(o.dijital && (o.dijital.kalemler || []).length >= (o.kalemler || []).length);
const BEKLE_AZAMI = 24; // "bekle" sonucunda dönüş sayfası en çok 24 kez (5 sn arayla, ~2 dk) yenilenir
const formOku = async (req) => { const b = {}; if (req.method !== 'POST') return b; try { if (/json/.test(req.headers.get('content-type') || '')) { const v = await req.json(); for (const [x, y] of Object.entries(v || {})) b[x] = temiz(y).slice(0, 300); } else { const fd = await req.formData(); for (const [x, y] of fd) b[x] = temiz(y).slice(0, 300); } } catch (e) {} return b; };
// Ham bildirim gövdesinden alan nesnesi (JSON ya da form). Ayrıştırılamazsa boş nesne.
const govdeAyristir = (ham, tip) => {
  const b = {}; const koy = (x, y) => { if (typeof x === 'string' && x.length <= 100) b[x] = temiz(typeof y === 'object' && y !== null ? JSON.stringify(y) : y).slice(0, 4000); };
  try { if (/json/i.test(tip) || /^\s*\{/.test(ham)) { const v = JSON.parse(ham || '{}'); if (v && typeof v === 'object') for (const [x, y] of Object.entries(v)) koy(x, y); } else for (const [x, y] of new URLSearchParams(ham)) koy(x, y); } catch (e) {}
  return b;
};
const hd = { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'no-referrer' };
// Sade sayfa. Sağlayıcı dönüşü çerçeve (iframe) içinde açarsa sayfa kendini üst pencereye taşır.
const sayfa = (ic, { durum = 200, yenile = false, git = null } = {}) => new Response(`<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow">${yenile ? '<meta http-equiv="refresh" content="5' + (typeof yenile === 'string' ? ';url=' + esc(yenile) : '') + '">' : ''}<script>${git ? `try{(top||window).location.href=${JSON.stringify(git).replace(/</g, '\\u003c')}}catch(e){location.href=${JSON.stringify(git).replace(/</g, '\\u003c')}}` : 'if(top!==self)try{top.location.href=location.href}catch(e){}'}</script><title>Ödeme · ${MAGAZA}</title>
<style>body{margin:0;font:15px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#f5f7f4;color:#17201a;padding:28px 16px}.k{max-width:520px;margin:0 auto;background:#fff;border-radius:18px;padding:26px 22px;box-shadow:0 14px 40px rgba(0,0,0,.07)}h1{font-size:22px;margin:0 0 8px}.alt{color:#4b5a50;margin:0 0 12px}.t{font-size:26px;font-weight:800;margin:6px 0 14px}table{width:100%;border-collapse:collapse;margin:8px 0 14px;font-size:14px}td{padding:6px 0;border-top:1px solid #eef2ec}td.r{text-align:right;white-space:nowrap}button{width:100%;height:52px;border:0;border-radius:14px;background:#1d6b34;color:#fff;font-weight:800;font-size:16px;cursor:pointer}button:disabled{opacity:.6}.h{color:#b42318;font-weight:600;margin:10px 0 0;min-height:1em}.kf{display:grid;gap:10px;margin:4px 0 14px}.kf label{display:grid;gap:4px;font-size:13px;color:#4b5a50;font-weight:600}.kf input{height:48px;border:1.5px solid #dfe5dc;border-radius:12px;padding:0 14px;font:inherit;font-size:16px;width:100%;box-sizing:border-box;color:#17201a}.kf input:focus{outline:2px solid #1d6b34;outline-offset:1px}.kf .iki{display:grid;grid-template-columns:1fr 1fr;gap:10px}.g{color:#6b7a70;font-size:13px;margin-top:10px}a.b{display:block;text-align:center;margin-top:14px;color:#1d6b34;font-weight:700}</style></head><body><div class="k">${ic}</div></body></html>`, { status: durum, headers: hd });
// Kart alanı sitede olan sağlayıcılar (yeniDurum.kartAlani) için sade kart formu. Değerler yalnız teKartliOde'ye verilir.
const KART_FORM = '<div class="kf"><label>Kart üzerindeki ad soyad<input id="kAd" autocomplete="cc-name" maxlength="50"></label><label>Kart numarası<input id="kNo" inputmode="numeric" autocomplete="cc-number" maxlength="23" placeholder="1234 5678 9012 3456"></label><div class="iki"><label>Son kullanma (AA/YY)<input id="kSkt" inputmode="numeric" autocomplete="cc-exp" maxlength="5" placeholder="AA/YY"></label><label>Güvenlik kodu<input id="kCvv" inputmode="numeric" autocomplete="cc-csc" maxlength="4" placeholder="CVV"></label></div></div>';
const KART_AL_JS = "var g=function(i){return document.getElementById(i)};g('kNo').oninput=function(e){e.target.value=e.target.value.replace(/\\D/g,'').slice(0,19).replace(/(\\d{4})(?=\\d)/g,'$1 ')};g('kSkt').oninput=function(e){var d=e.target.value.replace(/\\D/g,'').slice(0,4);e.target.value=d.length>2?d.slice(0,2)+'/'+d.slice(2):d};"
  + "var kartAl=function(h){var no=g('kNo').value.replace(/\\D/g,''),sk=g('kSkt').value.replace(/\\D/g,''),cv=g('kCvv').value.replace(/\\D/g,''),ad=g('kAd').value.trim(),t=0,c=false,ay=+sk.slice(0,2),yl=+sk.slice(2),n=new Date(),yy=n.getFullYear()%100,e='';for(var i=no.length-1;i>=0;i--){var x=+no[i];if(c){x*=2;if(x>9)x-=9}t+=x;c=!c}"
  + "if(ad.length<3)e='Kart üzerindeki adı yazın.';else if(no.length<15||no.length>19||t%10)e='Kart numarasını kontrol edin.';else if(sk.length!==4||ay<1||ay>12||yl<yy||(yl===yy&&ay<n.getMonth()+1))e='Son kullanma tarihini AA/YY biçiminde yazın.';else if(cv.length<3)e='Güvenlik kodunu (CVV) yazın.';h.textContent=e;return e?null:{ad:ad.slice(0,50),no:no,skt:sk,cvv:cv}};";
const baslatSayfasi = (baslik, ust, adres, govde, d) => {
  const gv = JSON.stringify(JSON.stringify(govde)).replace(/</g, '\\u003c');
  if (d && d.kartAlani) { // kart sitede girilir: sunucuda (POST /odeme/3d/…) ya da tarayıcıdan doğrudan sağlayıcıya
    const o = JSON.stringify({ sunucu: !!d.kartSunucuda, tur: adres === '/api/tahsilat/baslat' ? 'tahsilat' : 'siparis', adres }).replace(/</g, '\\u003c');
    return sayfa(`${baslik}${ust}${KART_FORM}<button type="button" id="b">Kartla öde</button><div class="h" id="h" role="alert"></div><div class="g">${esc(guvenMetni(d))}</div>
<script src="/api/odeme/istemci.js"></script><script>${KART_AL_JS}g('b').onclick=function(){var b=this,h=g('h'),k=kartAl(h);if(!k||!window.teKartliOde)return;b.disabled=true;b.textContent='Bankanıza yönlendiriliyor…';var o=${o};o.govde=JSON.parse(${gv});window.teKartliOde(o,k).catch(function(e){b.disabled=false;b.textContent='Kartla öde';h.textContent=String(e&&e.message||'Bağlantı sorunu; tekrar deneyin.')})};</script>`);
  }
  return sayfa(`${baslik}${ust}<button type="button" id="b">Kartla öde</button><div class="h" id="h"></div><div class="g">${esc(guvenMetni(d))}</div>
<script src="/api/odeme/istemci.js"></script><script>document.getElementById('b').onclick=function(){var b=this,h=document.getElementById('h');b.disabled=true;h.textContent='';fetch(${JSON.stringify(adres)},{method:'POST',headers:{'Content-Type':'application/json'},body:${gv}}).then(function(r){return r.json()}).then(function(d){if(!d.tip||!window.teOdemeGit){b.disabled=false;h.textContent=d.hata||'Ödeme başlatılamadı.';return}window.teOdIfrKapat=function(){b.disabled=false};window.teOdemeGit(d)}).catch(function(){b.disabled=false;h.textContent='Bağlantı sorunu; tekrar deneyin.'})};</script>`);
};

// Sipariş ödendi: Ziraat akışındaki (pos.js) ödendi adımlarının aynısı; kayıtta sağlayıcı adı ve kodu tutulur
async function siparisOdendi(env, ctx, o, orderId, S, r, simdi, log) {
  const k = 'siparis:' + o.no;
  const linkle = (o.pos_deneme || []).some((d) => d.id === orderId && d.link) && o.odeme !== 'kart'; // ödeme linkiyle ödenen havale/manuel sipariş
  if (linkle) { o.odeme_once = o.odeme; o.odeme = 'kart'; }
  o.durum = 'yeni'; o.odeme_durum = 'odendi'; o.guncelleme = simdi;
  o.odeme_bilgi = { saglayici: S.ad, saglayici_kod: S.kod, islem: orderId, onay: r.onay || null, ref: r.ref || null, kart: r.kart || null, taksit: +r.taksit || 0, dogrulama: r.dogrulama, tarih: simdi };
  log('Kartla ödeme alındı (onay ' + (r.onay || '-') + ')');
  const sm = smsSiparisSec(o, null);
  await env.SIPARIS.put(k, JSON.stringify(o));
  try { await dijitalTeslimKontrol(env, null, o); } catch (e) {}
  if (linkle) { log('Ödeme linkiyle kartla ödendi'); await env.SIPARIS.put(k, JSON.stringify(o)); const is2 = (async () => { try { await olayYay(env, ctx, 'order.paid', siparisDisa(o)); } catch (e) {} await epostaOlay(env, 'odeme_alindi', o); await epostaOlay(env, 'yeni_siparis', { ...o, not: 'Ödeme linkiyle kartla ödendi. ' + (o.not || '') }); })(); if (ctx && ctx.waitUntil) ctx.waitUntil(is2); else await is2; return; }
  const is = (async () => { try { await olayYay(env, ctx, 'order.created', siparisDisa(o)); } catch (e) {} try { await olcumSatis(env, o, 'https://tohumexpress.com'); } catch (e) {} await sepetSiparis(env, o.sid, (o.musteri || {}).eposta, o); await teklifSatis(env, o); await epostaOlay(env, 'musteri_siparis', o); await epostaOlay(env, 'yeni_siparis', o); await smsSiparisGonder(env, o, sm); })();
  if (ctx && ctx.waitUntil) ctx.waitUntil(is); else await is;
}
function tahsilatOdendi(x, orderId, S, r, simdi, log) {
  x.durum = 'odendi'; x.odeme_bilgi = { islem: orderId, onay: r.onay || null, ref: r.ref || null, kart: r.kart || null, dogrulama: r.dogrulama, tarih: simdi, saglayici: S.ad, saglayici_kod: S.kod };
  log('Kartla ödeme alındı (' + S.ad + ', onay ' + (x.odeme_bilgi.onay || '-') + ')');
}

// ---------- Halka açık uçlar ----------
export async function odemeYeniIstek(req, env, p, j, ctx) {
  if (!env || !env.SIPARIS) return null;
  if (p === '/api/odeme/istemci.js') return new Response(ODEME_ISTEMCI_JS, { headers: { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'public, max-age=300' } });
  if (p.startsWith('/odeme/bildirim/')) return odemeBildirim(req, env, p, ctx);
  if (p.startsWith('/odeme/donus/')) return siparisDonus(req, env, p, ctx);
  if (p.startsWith('/tahsilat/donus/')) return tahsilatDonus(req, env, p);
  if (p === '/odeme/3d/siparis' || p === '/odeme/3d/tahsilat') { if (!(await yeniDurum(env))) return null; return kart3d(req, env, p); } // kart sunucuya gelen sağlayıcılar
  const yeniYol = p === '/api/odeme/durum' || p === '/api/odeme/baslat' || p === '/api/tahsilat/baslat' || /^\/ode\/\d{3,9}\/[a-f0-9]{24}$/.test(p) || /^\/tahsil\/\d{3,9}\/[a-f0-9]{24}$/.test(p);
  if (!yeniYol) return null;
  const d = await yeniDurum(env); if (!d) return null; // yeni sağlayıcı seçili/etkin değil → Ziraat akışı (pos.js) aynen
  if (p === '/api/odeme/durum') return j(d);
  if (p === '/api/odeme/baslat' && req.method === 'POST') return siparisBaslat(req, env, j);
  if (p === '/api/tahsilat/baslat' && req.method === 'POST') return tahsilatBaslat(req, env, j);
  if (p.startsWith('/ode/')) return odemeLinkiSayfa(env, p, d);
  if (p.startsWith('/tahsil/')) return tahsilSayfa(env, p, d);
  return null;
}

// Sipariş için deneme başlatır. kart: null (JSON yolu) ya da doğrulanmış kart (yalnız /odeme/3d/siparis; bellekte kalır).
// → { hata, durum } ya da { r } (r.yanit sağlayıcının yanıtı). Denemeye kart verisi yazılmaz; yalnız temizlenmiş "sakla" yazılır.
async function siparisDenemesi(req, env, v, kart) {
  const no = parseInt(v.no, 10); const k = 'siparis:' + no, o = no ? await env.SIPARIS.get(k, 'json') : null;
  if (!o || (o.odeme !== 'kart' && !v.link) || !esitMi(String(v.t || ''), await odemeAnahtari(env, no))) return { hata: 'sipariş bulunamadı', durum: 404 };
  if (o.durum !== 'odeme_bekleniyor') return { hata: 'Bu siparişin ödemesi zaten alınmış ya da sipariş kapanmış.', durum: 409 };
  if ((o.pos_deneme || []).length >= 8) return { hata: 'Çok fazla ödeme denemesi yapıldı. Lütfen bizi arayın.', durum: 429 };
  const orderId = no + 'T' + Date.now().toString(36).toUpperCase(), tutar = tutarStr(o.toplam), site = new URL(req.url).origin;
  let r; try { r = await odemeBaslat(env, baglam(req), { islemNo: orderId, tutar: +tutar, donus: (kod) => site + '/odeme/donus/' + kod + '?n=' + encodeURIComponent(orderId), kart: kart || null, musteri: musteriBilgi(o), aciklama: MAGAZA + ' sipariş ' + no, fiziksel: fizikselMi(o) }); }
  catch (e) { return { hata: kartsiz((e && e.message) || 'Ödeme başlatılamadı.'), durum: 502 }; }
  o.pos_deneme = [...(o.pos_deneme || []), { id: orderId, t: new Date().toISOString(), tutar, s: r.kod, ...(v.link ? { link: true } : {}), ...(r.sakla ? { sakla: r.sakla } : {}) }];
  await env.SIPARIS.put(k, JSON.stringify(o));
  return { r, no };
}
async function siparisBaslat(req, env, j) {
  let v; try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); }
  const x = await siparisDenemesi(req, env, v, null); if (x.hata) return j({ hata: x.hata }, x.durum);
  return j({ ...x.r.yanit, saglayici: x.r.ad });
}

// POST /odeme/3d/siparis | /odeme/3d/tahsilat: kartı sunucuya alan sağlayıcılar (kartSunucuda: Moka United, Paynkolay).
// Ödeme sayfasının kendi formu kartı (kart_ad, kart_no, kart_ay, kart_yil, kart_cvv) ve sipariş/tahsilat anahtarını POST eder.
// Kart yalnız bu isteğin belleğinde kalır: KV'ye, günlüğe, hata metnine ve yanıta girmez. Yanıt: sağlayıcının 3D adresine 303
// yönlendirme ya da sağlayıcının 3D HTML formu (kendi sayfası, sıkı CSP ile; worker.js bu yolun CSP'sini ezmez).
// DOKÜMANLA DOĞRULA: Paynkolay BANK_REQUEST_MESSAGE formunun yalnız satır içi betik ve https form hedefi kullandığı (CSP harici betik yüklemez).
const CSP_3D = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src https: data:; form-action https:; base-uri 'none'; object-src 'none'; frame-ancestors 'none'";
export const ucBoyutHtml = (h) => (/<html[\s>]/i.test(h) ? h : `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>3D Secure · ${MAGAZA}</title></head><body style="font:15px system-ui,sans-serif;padding:24px;color:#17201a"><p>Bankanızın 3D Secure sayfasına yönlendiriliyorsunuz…</p>${h}</body></html>`);
async function kart3d(req, env, p) {
  if (req.method !== 'POST') return sayfa('<h1>Geçersiz istek</h1>', { durum: 405 });
  const kaynak = req.headers.get('Origin'); if (kaynak && kaynak !== 'null' && kaynak !== new URL(req.url).origin) return sayfa('<h1>Geçersiz istek</h1>', { durum: 403 });
  let f = {}; try { const fd = await req.formData(); for (const [a, b] of fd) if (typeof b === 'string') f[a] = b.slice(0, 200); } catch (e) {}
  const tah = p.endsWith('/tahsilat'), v = tah ? { id: f.id, t: f.t } : { no: f.no, t: f.t, link: f.link === 'true' || f.link === '1' };
  const geri = async () => { if (tah) { const id = parseInt(v.id, 10) || 0; return id ? '/tahsil/' + id + '/' + (await thAnahtar(env, id)) : '/'; } const no = parseInt(v.no, 10) || 0; if (!no) return '/'; const t = await odemeAnahtari(env, no); return v.link ? '/ode/' + no + '/' + t : '/odeme?tekrar=' + no + '&t=' + t; };
  const hataSayfa = async (m, durum = 200) => sayfa(`<h1>Ödeme başlatılamadı</h1><p class="alt">${esc(kartsiz(m))} Kartınızdan çekim yapılmadı.</p><a class="b" href="${esc(await geri())}">Tekrar dene</a>`, { durum });
  const kart = kartDogrula({ ad: f.kart_ad, no: f.kart_no, ay: f.kart_ay, yil: f.kart_yil, cvv: f.kart_cvv });
  for (const a of ['kart_ad', 'kart_no', 'kart_ay', 'kart_yil', 'kart_cvv']) delete f[a]; // ham kart alanları bu noktadan sonra kullanılmaz
  if (!kart) return hataSayfa('Kart bilgileri eksik ya da hatalı.', 422);
  const x = tah ? await tahsilatDenemesi(req, env, v, kart) : await siparisDenemesi(req, env, v, kart);
  if (x.hata) return hataSayfa(x.hata, x.durum === 404 ? 404 : 200);
  const y = x.r.yanit, hd3 = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' };
  if (y.tip === 'yonlendir' || y.tip === 'iframe') return new Response(null, { status: 303, headers: { ...hd3, Location: y.url } });
  if (y.tip === 'html') return new Response(ucBoyutHtml(String(y.html)), { headers: { ...hd3, 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': CSP_3D, 'X-Frame-Options': 'DENY' } });
  if (y.tip === 'form') { // kart alanı istemeyen form (ör. yedek sağlayıcı): kendiliğinden gönderilen form
    const g = Object.entries(y.inputs || {}).map(([a, b]) => `<input type="hidden" name="${esc(a)}" value="${esc(b)}">`).join('');
    return new Response(ucBoyutHtml(`<form id="f" method="POST" action="${esc(y.gateway)}">${g}<noscript><button type="submit">Devam</button></noscript></form><script>document.getElementById('f').submit()</script>`), { headers: { ...hd3, 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': CSP_3D, 'X-Frame-Options': 'DENY' } });
  }
  return hataSayfa('Ödeme başlatılamadı.');
}

// Müşterinin sağlayıcıdan döndüğü sayfa: tarayıcıdan gelen veriye güvenilmez, adaptör imzayı ve sağlayıcı sorgusunu doğrular
async function siparisDonus(req, env, p, ctx) {
  const u = new URL(req.url), kod = p.slice('/odeme/donus/'.length).replace(/[^a-z0-9-]/g, ''), orderId = temiz(u.searchParams.get('n')).slice(0, 40), no = parseInt(orderId, 10);
  const govde = await formOku(req), k = 'siparis:' + no, o = no ? await env.SIPARIS.get(k, 'json') : null, den = o && (o.pos_deneme || []).find((d) => d.id === orderId && d.s === kod);
  if (!o || !den || !saglayici(kod)) return sayfa('<h1>Sipariş bulunamadı</h1><p class="alt">Lütfen bizimle iletişime geçin.</p>', { durum: 404 });
  const sonuc = u.origin + '/odeme/sonuc?n=' + encodeURIComponent(orderId);
  if (o.odeme_durum === 'odendi') return sayfa('<h1>Ödemeniz alındı</h1><p class="alt">Yönlendiriliyorsunuz…</p>', { git: sonuc });
  if (o.durum !== 'odeme_bekleniyor' || ['iade', 'iptal'].includes(o.odeme_durum)) return sayfa('<h1>Ödeme durumu değişmiş</h1><p class="alt">Lütfen bizimle iletişime geçin.</p>');
  const { S, r } = await sonucDogrula(env, baglam(req), kod, { islemNo: orderId, tutar: o.toplam, govde, sorgu: u.searchParams, sakla: den.sakla || null }), simdi = new Date().toISOString();
  const log = (m) => { o.gecmis = [...(o.gecmis || []), { t: simdi, m, k: S.ad, tur: 'odeme' }]; };
  // "bekle": sonuç henüz belli değil (sağlayıcı onayı/sahtekârlık kontrolü sürüyor). Sipariş ödendi SAYILMAZ; sayfa 5 sn'de bir
  // kendini yeniler (her yenilemede sağlayıcıya yeniden sorulur). ~2 dk sonra hâlâ belli değilse sipariş "kontrol"e alınır;
  // bildirim, müşterinin bu sayfaya yeniden gelmesi ya da paneldeki sorgu işlemi tamamlar.
  const kac = Math.min(+u.searchParams.get('b') || 0, BEKLE_AZAMI);
  const bekle = () => sayfa(`<h1>Ödemeniz kontrol ediliyor</h1><p class="alt">Sipariş numaranız <b>${no}</b>. Onay bekleniyor; bu sayfa birkaç saniyede bir kendini yeniler. Kartınızdan çekim yapıldıysa tekrar ödeme yapmayın.</p>`, { yenile: u.pathname + '?n=' + encodeURIComponent(orderId) + '&b=' + (kac + 1) });
  if (r.durum === 'odendi') {
    if (S.bildirim && !(await kilit(env, orderId))) return bekle(); // bildirim aynı anda işliyor
    await siparisOdendi(env, ctx, o, orderId, S, r, simdi, log);
    return sayfa('<h1>Ödemeniz alındı</h1><p class="alt">Yönlendiriliyorsunuz…</p>', { git: sonuc });
  }
  if (r.durum === 'bekle' && kac < BEKLE_AZAMI) return bekle();
  if (r.durum === 'bekle') { r.durum = 'kontrol'; r.bankaMesaj = 'Sağlayıcı onayı bekleniyor (sonuç henüz belli değil)'; r.sorgu = S.ad; }
  if (r.durum === 'kontrol') {
    if (o.odeme_durum === 'kontrol' && o.pos_son && o.pos_son.islem === orderId) return sayfa(`<h1>Ödemeniz kontrol ediliyor</h1><p class="alt">Sipariş numaranız <b>${no}</b>. Onay bekleniyor; kontrol tamamlanınca size bilgi vereceğiz. Kartınızdan çekim yapıldıysa tekrar ödeme yapmayın.</p>`);
    o.odeme_durum = 'kontrol'; o.guncelleme = simdi; o.pos_son = { islem: orderId, banka_kod: r.bankaKod || null, banka_mesaj: r.bankaMesaj || null, sorgu: r.sorgu || null };
    log('Kart ödemesi doğrulanamadı: ' + S.ad + ' panelinden kontrol edin (' + orderId + ')'); await env.SIPARIS.put(k, JSON.stringify(o));
    return sayfa(`<h1>Ödemeniz kontrol ediliyor</h1><p class="alt">Sipariş numaranız <b>${no}</b>. Onay bekleniyor; kontrol tamamlanınca size bilgi vereceğiz. Kartınızdan çekim yapıldıysa tekrar ödeme yapmayın.</p>`);
  }
  o.pos_son = { islem: orderId, kod: r.kod || null, mesaj: r.mesaj || null, t: simdi }; log('Kart ödemesi başarısız: ' + (r.logMesaj || 'bilinmeyen')); await env.SIPARIS.put(k, JSON.stringify(o));
  const t = await odemeAnahtari(env, no), tekrar = den.link ? '/ode/' + no + '/' + t : '/odeme?tekrar=' + no + '&t=' + t;
  return sayfa(`<h1>Ödeme tamamlanamadı</h1><p class="alt">${esc(r.musteriMesaji || 'Ödeme onaylanmadı.')} Kartınızdan çekim yapılmadı.</p><a class="b" href="${esc(tekrar)}">Tekrar dene</a>`);
}

// Sağlayıcıdan sunucuya bildirim (ör. PayTR Bildirim URL): POST /odeme/bildirim/<kod>. İmza adaptörde doğrulanır.
async function odemeBildirim(req, env, p, ctx) {
  const kod = p.slice('/odeme/bildirim/'.length).replace(/[^a-z0-9-]/g, ''), metin = (t, s = 200) => new Response(t, { status: s, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
  if (req.method !== 'POST') return metin('method', 405);
  // Gövde bir kez HAM okunur (en çok 64 KB): bildirimHam adaptörü (Lidio) imzayı bu metin üzerinden doğrular; diğerlerine
  // aynı metinden ayrıştırılmış alanlar verilir (formOku'daki 300 karakter kesmesi burada yok; değerler yalnız temizlenir).
  let ham = ''; try { ham = (await req.text()).slice(0, 65536); } catch (e) {}
  const x = await bildirimAl(env, baglam(req), kod, govdeAyristir(ham, req.headers.get('content-type') || ''), ham, req.headers); if (!x) return metin('not found', 404);
  const { S, r } = x; if (!r.gecerli) return metin(r.yanit || 'invalid', r.durumKodu || 400);
  const tamam = () => metin(r.yanit || 'OK', r.durumKodu || 200), islemNo = String(r.islemNo || '').slice(0, 40), simdi = new Date().toISOString();
  if (r.durum !== 'odendi' && r.durum !== 'red') return tamam(); // 'bekle' ya da sorgu yapılamadı (ör. RETRY 503): hiçbir şey yazılmaz, sağlayıcı yeniden bildirir
  const th = islemNo.match(/^TH(\d+)T/);
  if (th) { await tahsilatBildirim(env, +th[1], islemNo, S, r, simdi); return tamam(); }
  const no = parseInt(islemNo, 10), k = 'siparis:' + no, o = no ? await env.SIPARIS.get(k, 'json') : null;
  const den = o && (o.pos_deneme || []).find((d) => d.id === islemNo && d.s === S.kod);
  if (!o || !den || o.odeme_durum === 'odendi') return tamam(); // bize ait değil (ör. bağlantı testi) ya da zaten işlendi
  const log = (m) => { o.gecmis = [...(o.gecmis || []), { t: simdi, m, k: S.ad, tur: 'odeme' }]; };
  if (r.durum === 'odendi') {
    if (o.durum !== 'odeme_bekleniyor' || ['iade', 'iptal'].includes(o.odeme_durum) || !bildirimTutarUyar(S, r, o.toplam) || +r.taksit > 1) {
      o.odeme_durum = 'kontrol'; o.guncelleme = simdi; o.pos_son = { islem: islemNo, banka_kod: null, banka_mesaj: o.durum !== 'odeme_bekleniyor' ? 'Sipariş kapalıyken ödeme bildirimi geldi' : +r.taksit > 1 ? 'Taksitli ödeme bildirildi (tek çekim kuralı)' : 'Bildirim tutarı uyuşmuyor', sorgu: null };
      log('Kart ödemesi bildirildi ama doğrulanamadı: ' + S.ad + ' panelinden kontrol edin (' + islemNo + ')'); await env.SIPARIS.put(k, JSON.stringify(o)); return tamam();
    }
    if (!(await kilit(env, islemNo))) return tamam();
    await siparisOdendi(env, ctx, o, islemNo, S, { onay: r.onay || null, ref: r.ref || islemNo, kart: r.kart || null, taksit: r.taksit || 0, dogrulama: 'bildirim' }, simdi, log);
    return tamam();
  }
  if (o.durum === 'odeme_bekleniyor' && o.odeme_durum !== 'kontrol') { o.pos_son = { islem: islemNo, kod: r.kod || null, mesaj: r.mesaj || null, t: simdi }; log('Kart ödemesi başarısız: ' + (r.kod ? r.kod + ' ' : '') + (r.mesaj || 'bilinmeyen')); await env.SIPARIS.put(k, JSON.stringify(o)); }
  return tamam();
}

// ---------- Ödeme linki (/ode/…) ve özel tahsilat (/tahsil/…) sayfaları: yalnız yeni sağlayıcı etkinken ----------
async function odemeLinkiSayfa(env, p, d) {
  const m = p.match(/^\/ode\/(\d{3,9})\/([a-f0-9]{24})$/), no = +m[1], o = await env.SIPARIS.get('siparis:' + no, 'json');
  if (!o || !esitMi(m[2], await odemeAnahtari(env, no))) return sayfa('<h1>Bağlantı geçersiz</h1><p class="alt">Bu ödeme bağlantısı geçersiz. Lütfen bize ulaşın.</p>', { durum: 404 });
  if (o.odeme_durum === 'odendi' || o.odeme_bilgi) return sayfa(`<h1>Ödeme alındı</h1><p class="alt">#${no} numaralı siparişinizin ödemesi alınmıştır. Teşekkür ederiz.</p>`);
  if (o.durum !== 'odeme_bekleniyor') return sayfa(`<h1>Ödeme alınamıyor</h1><p class="alt">#${no} numaralı sipariş ödeme beklemiyor (iptal edilmiş ya da kapanmış olabilir). Lütfen bize ulaşın.</p>`);
  const L = (o.kalemler || []).filter((x) => (x.iptal || 0) + (x.iade || 0) < x.adet);
  const ust = `<p class="alt">${esc((o.musteri || {}).ad || '')} için hazırlanan siparişin tutarını kartla ödeyebilirsiniz.</p><table>${L.map((x) => `<tr><td>${x.adet - (x.iptal || 0) - (x.iade || 0)} × ${esc(x.ad)}</td><td class="r">${tl(x.birim * (x.adet - (x.iptal || 0) - (x.iade || 0)))}</td></tr>`).join('')}<tr><td><b>Toplam</b></td><td class="r"><b>${tl(o.toplam)}</b></td></tr></table>`;
  return baslatSayfasi(`<h1>Sipariş #${no} · ödeme</h1>`, ust, '/api/odeme/baslat', { no, t: m[2], link: true }, d);
}
async function tahsilSayfa(env, p, d) {
  const m = p.match(/^\/tahsil\/(\d{3,9})\/([a-f0-9]{24})$/), id = +m[1], x = await env.SIPARIS.get('tahsilat:' + id, 'json');
  if (!x || !esitMi(m[2], await thAnahtar(env, id))) return sayfa('<h1>Bağlantı geçersiz</h1><p class="alt">Bu ödeme bağlantısı geçersiz. Lütfen bize ulaşın.</p>', { durum: 404 });
  if (x.durum === 'odendi') return sayfa(`<h1>Ödeme alındı</h1><p class="alt">${tl(x.tutar)} tutarındaki ödemeniz alınmıştır. Teşekkür ederiz.</p>`);
  if (x.durum === 'kontrol') return sayfa('<h1>Ödemeniz kontrol ediliyor</h1><p class="alt">Onay bekleniyor. Kartınızdan çekim yapıldıysa tekrar ödeme yapmayın.</p>');
  if (x.durum !== 'bekliyor') return sayfa('<h1>Ödeme alınamıyor</h1><p class="alt">Bu ödeme bağlantısı kapatılmış. Lütfen bize ulaşın.</p>');
  return baslatSayfasi('<h1>Ödeme</h1>', `${x.ad ? `<p class="alt">${esc(x.ad)}</p>` : ''}<div class="t">${tl(x.tutar)}</div>${x.aciklama ? `<p class="alt">${esc(x.aciklama)}</p>` : ''}`, '/api/tahsilat/baslat', { id, t: m[2] }, d);
}

// Tahsilat için deneme başlatır (siparisDenemesi ile aynı kurallar; kart yalnız /odeme/3d/tahsilat yolunda ve bellekte).
async function tahsilatDenemesi(req, env, v, kart) {
  const id = parseInt(v.id, 10), k = 'tahsilat:' + id, x = id ? await env.SIPARIS.get(k, 'json') : null;
  if (!x || !esitMi(String(v.t || ''), await thAnahtar(env, id))) return { hata: 'Ödeme bulunamadı.', durum: 404 };
  if (x.durum !== 'bekliyor') return { hata: 'Bu ödeme zaten alınmış ya da kapatılmış.', durum: 409 };
  if ((x.deneme || []).length >= 10) return { hata: 'Çok fazla ödeme denemesi yapıldı. Lütfen bizi arayın.', durum: 429 };
  const orderId = 'TH' + id + 'T' + Date.now().toString(36).toUpperCase(), site = new URL(req.url).origin;
  let r; try { r = await odemeBaslat(env, baglam(req), { islemNo: orderId, tutar: +tutarStr(x.tutar), donus: (kod) => site + '/tahsilat/donus/' + kod + '?n=' + encodeURIComponent(orderId), kart: kart || null, musteri: { ad: x.ad || '', eposta: x.eposta || '', tel: x.tel || '', adres: {} }, aciklama: x.aciklama ? String(x.aciklama).slice(0, 90) : MAGAZA + ' ödeme ' + id, fiziksel: false }); }
  catch (e) { return { hata: kartsiz((e && e.message) || 'Ödeme başlatılamadı.'), durum: 502 }; }
  x.deneme = [...(x.deneme || []), { id: orderId, t: new Date().toISOString(), s: r.kod, ...(r.sakla ? { sakla: r.sakla } : {}) }]; await env.SIPARIS.put(k, JSON.stringify(x));
  return { r, id };
}
async function tahsilatBaslat(req, env, j) {
  let v; try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); }
  const x = await tahsilatDenemesi(req, env, v, null); if (x.hata) return j({ hata: x.hata }, x.durum);
  return j({ ...x.r.yanit, saglayici: x.r.ad });
}
async function tahsilatDonus(req, env, p) {
  const u = new URL(req.url), kod = p.slice('/tahsilat/donus/'.length).replace(/[^a-z0-9-]/g, ''), orderId = temiz(u.searchParams.get('n')).slice(0, 40), mm = orderId.match(/^TH(\d+)T/), id = mm ? +mm[1] : 0, k = 'tahsilat:' + id;
  const govde = await formOku(req), x = id ? await env.SIPARIS.get(k, 'json') : null, den = x && (x.deneme || []).find((d) => d.id === orderId && d.s === kod);
  if (!x || !den || !saglayici(kod)) return sayfa('<h1>Ödeme bulunamadı</h1>', { durum: 404 });
  const sonuc = u.origin + '/tahsilat/sonuc?n=' + encodeURIComponent(orderId);
  if (x.durum === 'odendi') return sayfa('<h1>Ödeme alındı</h1><p class="alt">Yönlendiriliyorsunuz…</p>', { git: sonuc });
  const bekleyen = x.durum === 'kontrol' && x.bekle_islem === orderId; // "bekle" süresi dolmuş deneme: sonuç gelince tamamlanabilir
  if (x.durum !== 'bekliyor' && !bekleyen) return sayfa('<h1>Ödeme durumu değişmiş</h1><p class="alt">Lütfen bizimle iletişime geçin.</p>');
  const { S, r } = await sonucDogrula(env, baglam(req), kod, { islemNo: orderId, tutar: x.tutar, govde, sorgu: u.searchParams, sakla: den.sakla || null }), simdi = new Date().toISOString();
  const log = (m2) => { x.gecmis = [...(x.gecmis || []), { t: simdi, m: m2 }]; };
  const kac = Math.min(+u.searchParams.get('b') || 0, BEKLE_AZAMI);
  const bekle = () => sayfa('<h1>Ödemeniz kontrol ediliyor</h1><p class="alt">Onay bekleniyor; bu sayfa birkaç saniyede bir kendini yeniler. Kartınızdan çekim yapıldıysa tekrar ödeme yapmayın.</p>', { yenile: u.pathname + '?n=' + encodeURIComponent(orderId) + '&b=' + (kac + 1) });
  if (r.durum === 'odendi') {
    if (S.bildirim && !(await kilit(env, orderId))) return bekle();
    delete x.bekle_islem; tahsilatOdendi(x, orderId, S, r, simdi, log); await env.SIPARIS.put(k, JSON.stringify(x));
    return sayfa('<h1>Ödeme alındı</h1><p class="alt">Yönlendiriliyorsunuz…</p>', { git: sonuc });
  }
  if (r.durum === 'bekle' && kac < BEKLE_AZAMI && !bekleyen) return bekle();
  if (bekleyen && (r.durum === 'bekle' || r.durum === 'kontrol')) return sayfa('<h1>Ödemeniz kontrol ediliyor</h1><p class="alt">Onay bekleniyor. Kartınızdan çekim yapıldıysa tekrar ödeme yapmayın.</p>');
  if (r.durum === 'bekle') { x.durum = 'kontrol'; x.bekle_islem = orderId; log('Ödeme onayı bekleniyor: ' + S.ad + ' sonucu bildirim ya da sorguyla tamamlanır (' + orderId + ')'); await env.SIPARIS.put(k, JSON.stringify(x)); return sayfa('<h1>Ödemeniz kontrol ediliyor</h1><p class="alt">Onay bekleniyor. Kartınızdan çekim yapıldıysa tekrar ödeme yapmayın.</p>'); }
  if (bekleyen) { delete x.bekle_islem; }
  if (r.durum === 'kontrol') { x.durum = 'kontrol'; log('Ödeme doğrulanamadı: ' + S.ad + ' panelinden kontrol edin (' + orderId + ')'); await env.SIPARIS.put(k, JSON.stringify(x)); return sayfa('<h1>Ödemeniz kontrol ediliyor</h1><p class="alt">Onay bekleniyor. Kartınızdan çekim yapıldıysa tekrar ödeme yapmayın.</p>'); }
  log('Kart ödemesi başarısız: ' + (r.logMesaj || 'bilinmeyen')); await env.SIPARIS.put(k, JSON.stringify(x));
  return sayfa(`<h1>Ödeme tamamlanamadı</h1><p class="alt">${esc(r.musteriMesaji || 'Ödeme onaylanmadı.')} Kartınızdan çekim yapılmadı.</p><a class="b" href="/tahsil/${id}/${await thAnahtar(env, id)}">Tekrar dene</a>`);
}
async function tahsilatBildirim(env, id, islemNo, S, r, simdi) {
  const k = 'tahsilat:' + id, x = await env.SIPARIS.get(k, 'json'), den = x && (x.deneme || []).find((d) => d.id === islemNo && d.s === S.kod);
  if (!x || !den || x.durum === 'odendi') return;
  const log = (m) => { x.gecmis = [...(x.gecmis || []), { t: simdi, m }]; };
  const acik = x.durum === 'bekliyor' || (x.durum === 'kontrol' && x.bekle_islem === islemNo); // "bekle"de kalmış deneme bildirimle tamamlanır
  if (r.durum === 'odendi') {
    if (!acik || !bildirimTutarUyar(S, r, x.tutar) || +r.taksit > 1) { x.durum = 'kontrol'; delete x.bekle_islem; log('Ödeme bildirildi ama doğrulanamadı: ' + S.ad + ' panelinden kontrol edin (' + islemNo + ')'); await env.SIPARIS.put(k, JSON.stringify(x)); return; }
    if (!(await kilit(env, islemNo))) return;
    delete x.bekle_islem; tahsilatOdendi(x, islemNo, S, { onay: r.onay || null, ref: r.ref || islemNo, kart: r.kart || null, dogrulama: 'bildirim' }, simdi, log); await env.SIPARIS.put(k, JSON.stringify(x)); return;
  }
  if (acik) { if (x.bekle_islem === islemNo) { x.durum = 'bekliyor'; delete x.bekle_islem; } log('Kart ödemesi başarısız: ' + (r.kod ? r.kod + ' ' : '') + (r.mesaj || 'bilinmeyen')); await env.SIPARIS.put(k, JSON.stringify(x)); }
}

// ---------- Panel (/api/v1 …) ----------
// /pos/altyapi… her zaman; /pos/iade|iptal yalnız yeni sağlayıcıyla ödenmiş siparişte; /pos/sorgu yalnız yeni sağlayıcının işleminde.
// Ziraat kapalı ve yeni sağlayıcı açıkken: /orders/<no>/payment-link ve POST /collections (pos.js Ziraat'i açık bekler).
// Diğer her istek null döner ve pos.js'e düşer.
export async function odemeYeniApi(req, env, p, j, kim) {
  if (!env || !env.SIPARIS) return null;
  const panelMi = !!(kim && kim.panel);
  if (p === '/pos/altyapi' || p.startsWith('/pos/altyapi/')) {
    if (req.method !== 'GET' && !panelMi) return j({ hata: 'Bu işlem yalnız yönetim panelinden yapılabilir.' }, 403);
    return katmanApi(req, env, p, j, ziraatAcik);
  }
  if ((p === '/pos/iptal' || p === '/pos/iade') && req.method === 'POST') {
    let v; try { v = await req.clone().json(); } catch (e) { return null; }
    const no = parseInt(String(v.no || '').replace(/\D/g, ''), 10), k = 'siparis:' + no, o = no ? await env.SIPARIS.get(k, 'json') : null;
    const kod = o && o.odeme_bilgi && o.odeme_bilgi.saglayici_kod; if (!kod || !saglayici(kod)) return null; // Ziraat ödemesi → pos.js
    if (!panelMi) return j({ hata: 'Bu işlem yalnız yönetim panelinden yapılabilir.' }, 403);
    if (o.odeme !== 'kart' || o.odeme_durum !== 'odendi') return j({ hata: 'Bu siparişte alınmış bir kart ödemesi yok.' }, 404);
    const iadeli = (o.pos_iade || []).reduce((s, x) => s + (+x.tutar || 0), 0), kalan = Math.round(((+o.toplam || 0) - iadeli) * 100) / 100;
    if (kalan <= 0) return j({ hata: 'Bu ödemenin tamamı zaten iade/iptal edilmiş.' }, 409);
    const iptal = p === '/pos/iptal', tutar = iptal ? kalan : Math.round((+String(v.tutar || '').replace(',', '.') || 0) * 100) / 100;
    if (iptal && iadeli > 0) return j({ hata: 'Kısmi iade yapılmış ödemede iptal yapılamaz; kalan tutarı iade edin.' }, 409);
    if (!iptal && !(tutar > 0 && tutar <= kalan)) return j({ hata: 'İade tutarı 0 ile ' + kalan.toFixed(2) + ' TL arasında olmalı.' }, 422);
    // ref ve tarih isteğe bağlıdır (ör. Paynkolay REFERENCE_CODE ve işlem tarihi); verilmezse ref ödeme kaydından gelir, tarihi adaptör bulur.
    const den = (o.pos_deneme || []).find((d) => d.id === o.odeme_bilgi.islem && d.s === kod) || {};
    const ref = /^[A-Za-z0-9._-]{1,60}$/.test(String(v.ref || '')) ? String(v.ref) : (o.odeme_bilgi.ref || undefined), tarih = /^\d{4}-\d{2}-\d{2}$/.test(String(v.tarih || '')) ? String(v.tarih) : undefined;
    const s = await islemYap(env, baglam(req), kod, iptal ? 'iptal' : 'iade', { islemNo: o.odeme_bilgi.islem, tutar, bilgi: o.odeme_bilgi, sakla: den.sakla || null, ref, tarih }), simdi = new Date().toISOString();
    if (s.hazirDegil) return j({ hata: s.mesaj }, 412);
    o.gecmis = [...(o.gecmis || []), { t: simdi, m: (iptal ? 'Kart ödemesi iptal' : 'Kart iadesi ' + tutar.toFixed(2) + ' TL') + ' (' + o.odeme_bilgi.saglayici + ')' + (s.ok ? ' yapıldı' : ' başarısız: ' + (s.mesaj || s.kod)) }];
    if (s.ok) { o.pos_iade = [...(o.pos_iade || []), { tip: iptal ? 'iptal' : 'iade', tutar, t: simdi, onay: s.onay || null }]; if (iptal || tutar >= kalan) o.odeme_durum = iptal ? 'iptal' : 'iade'; }
    o.guncelleme = simdi; await env.SIPARIS.put(k, JSON.stringify(o));
    if (!s.ok) return j({ hata: (iptal ? 'İptal' : 'İade') + ' ' + o.odeme_bilgi.saglayici + ' tarafında başarısız: ' + (s.mesaj || 'kod ' + s.kod) }, 502);
    return j({ data: { tamam: true, tip: iptal ? 'iptal' : 'iade', tutar, kalan: Math.round((kalan - tutar) * 100) / 100 } });
  }
  if (p === '/pos/sorgu' && req.method === 'POST') {
    let v; try { v = await req.clone().json(); } catch (e) { return null; }
    const islem = temiz(v.islem).slice(0, 40); let kod = v.saglayici && saglayici(String(v.saglayici)) ? String(v.saglayici) : null;
    const mt = islem.match(/^TH(\d+)T/), no = mt ? 0 : parseInt(islem, 10), kk = mt ? 'tahsilat:' + mt[1] : no ? 'siparis:' + no : null, x = kk ? await env.SIPARIS.get(kk, 'json') : null;
    const den = x && ((mt ? x.deneme : x.pos_deneme) || []).find((y) => y.id === islem);
    if (!kod) kod = den && den.s && saglayici(den.s) ? den.s : null;
    if (!kod) return null; // Ziraat işlemi → pos.js
    const s = await islemYap(env, baglam(req), kod, 'sorgu', { islemNo: islem, sakla: (den && den.sakla) || null });
    if (s.hazirDegil) return j({ hata: 'Önce ' + saglayici(kod).ad + ' bilgilerini kaydedin.' }, 412);
    // Sonucu bekleyen (ödeme bekleniyor / kontrol) deneme sağlayıcıdan doğrulanırsa sorgu onu tamamlar: dönüş sayfasıyla aynı doğrulama
    // (sonuc: sunucu sorgusu + tutar + tek çekim) kullanılır; tarayıcı verisi yoktur. Ödendi dışındaki sonuçlar kayda yazılmaz.
    let tamamlandi = false;
    if (panelMi && den && den.s === kod && x) { // yalnız panel oturumu kaydı değiştirebilir
      const bekliyor = mt ? (x.durum === 'bekliyor' || (x.durum === 'kontrol' && x.bekle_islem === islem)) : (x.durum === 'odeme_bekleniyor' && x.odeme_durum !== 'odendi' && !['iade', 'iptal'].includes(x.odeme_durum));
      if (bekliyor) {
        const { S, r } = await sonucDogrula(env, baglam(req), kod, { islemNo: islem, tutar: mt ? x.tutar : x.toplam, govde: {}, sorgu: new URLSearchParams(), sakla: den.sakla || null });
        if (r.durum === 'odendi' && (await kilit(env, islem))) {
          const simdi = new Date().toISOString(), r2 = { ...r, dogrulama: (r.dogrulama || 'sorgu') + '+panel' };
          if (mt) { delete x.bekle_islem; tahsilatOdendi(x, islem, S, r2, simdi, (m) => { x.gecmis = [...(x.gecmis || []), { t: simdi, m }]; }); await env.SIPARIS.put(kk, JSON.stringify(x)); }
          else await siparisOdendi(env, null, x, islem, S, r2, simdi, (m) => { x.gecmis = [...(x.gecmis || []), { t: simdi, m: m + ' (panel sorgusu)', k: S.ad, tur: 'odeme' }]; });
          tamamlandi = true;
        }
      }
    }
    return j({ data: { ...s, saglayici: saglayici(kod).ad, tamamlandi } });
  }
  const pl = p.match(/^\/orders\/(\d+)\/payment-link$/), kol = p === '/collections' && req.method === 'POST';
  if (!pl && !kol) return null;
  if ((await ziraatAcik(env)) || !(await yeniDurum(env))) return null; // Ziraat açıksa pos.js aynen
  const origin = new URL(req.url).origin; let v = {}; try { v = JSON.parse((await req.text()) || '{}'); } catch (e) {}
  if (pl) {
    if (req.method !== 'POST') return j({ hata: 'yöntem' }, 405);
    const no = +pl[1], k = 'siparis:' + no, o = await env.SIPARIS.get(k, 'json'); if (!o) return j({ hata: 'Sipariş bulunamadı.' }, 404);
    if (o.durum !== 'odeme_bekleniyor' || o.odeme_bilgi) return j({ hata: 'Bu sipariş ödeme beklemiyor.' }, 409);
    const url = await odemeLinki(env, no, origin); let gitti = null;
    if (v.gonder === 'eposta') { if (!(o.musteri || {}).eposta) return j({ hata: 'Siparişte müşterinin e-posta adresi yok.' }, 422); await epostaOlay(env, 'odeme_linki', { ...o, link: url }); gitti = 'e-posta'; }
    if (v.gonder === 'sms') { const r = await smsGonder(env, (o.musteri || {}).tel, `${MAGAZA}: #${no} numaralı siparişinizin ödemesini kartla yapabilirsiniz: ${url}`, 'odeme_linki'); if (!r.ok) return j({ hata: 'SMS gönderilemedi: ' + (r.hata || '') }, 502); gitti = 'SMS'; }
    if (gitti || v.gonder === 'kopya') { o.gecmis = [...(o.gecmis || []), { t: new Date().toISOString(), m: 'Ödeme linki ' + (gitti ? gitti + ' ile gönderildi' : 'oluşturuldu'), k: 'Panel' }]; await env.SIPARIS.put(k, JSON.stringify(o)); }
    return j({ data: { url, gonderildi: gitti } });
  }
  const tutar = Math.round(parseFloat(String(v.tutar || '').replace(/\./g, '').replace(',', '.')) * 100) / 100;
  if (!(tutar >= 1 && tutar <= 1000000)) return j({ hata: 'Tutarı yazın (en az 1 TL).' }, 422);
  const r = await tahsilatKaydi(env, { tutar, aciklama: v.aciklama, ad: v.ad, eposta: v.eposta, tel: v.tel }, origin); if (r.hata) return j({ hata: r.hata }, 422);
  const x = r.x; let h = null;
  if (v.gonder === 'eposta') { if (!x.eposta) h = 'E-posta adresi yazılmamış.'; else await epostaOlay(env, 'tahsilat_linki', { ...x, musteri: { ad: x.ad || '', eposta: x.eposta }, link: r.url }); }
  if (v.gonder === 'sms') { if (!x.tel) h = 'Telefon numarası yazılmamış.'; else { const s = await smsGonder(env, x.tel, `${MAGAZA}: ${tl(x.tutar)} tutarındaki ödemenizi kartla yapabilirsiniz: ${r.url}`, 'odeme_linki'); if (!s.ok) h = 'SMS gönderilemedi: ' + (s.hata || ''); } }
  if (v.gonder && !h) { x.gecmis.push({ t: new Date().toISOString(), m: 'Link ' + (v.gonder === 'sms' ? 'SMS' : 'e-posta') + ' ile gönderildi' }); await env.SIPARIS.put('tahsilat:' + x.id, JSON.stringify(x)); }
  return j({ data: { ...x, deneme: undefined, deneme_sayi: 0, url: r.url, uyari: h || undefined } }, 201);
}
