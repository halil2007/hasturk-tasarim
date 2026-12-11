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
import { magazaAdi } from '../magaza.js';
import { yeniDurum, odemeBaslat, sonucDogrula, bildirimAl, bildirimTutarUyar, islemYap, katmanApi, baglam, guvenMetni, saglayici, kartDogrula, kartsiz, ODEME_ISTEMCI_JS } from './katman.js';
import { temiz, tutarStr, tutarEsit } from './yardimci.js';

const MAGAZA = magazaAdi(''); // varsayılan ad; istek geldiğinde alan adından magazaAdi(host) kullanılır (pompa sitesi ayrı marka)
const magazaOf = (u) => { try { return magazaAdi(new URL(u).hostname); } catch (e) { return MAGAZA; } };
const VARSAYILAN_SITE = 'https://tohumexpress.com'; // istek bağlamı olmayan (zamanlanmış) işlerde, denemede site yoksa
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

// KV kilidi (K-3): atomik değildir; bu yüzden kilit alındıktan sonra kayıt KV'den YENİDEN okunur ve durum tekrar denetlenir,
// iş bitince kilit silinir (yalnız kendi değerimizse). Kilit alınamazsa çağıran bekler (dönüş sayfası yenilenir, bildirim 503 döner).
async function kilitAl(env, ad) { const k = 'odeme-kilit:' + ad, b = crypto.randomUUID(); if (await env.SIPARIS.get(k)) return null; await env.SIPARIS.put(k, b, { expirationTtl: 120 }); return (await env.SIPARIS.get(k)) === b ? { k, b } : null; }
async function kilitBirak(env, l) { if (!l) return; try { if ((await env.SIPARIS.get(l.k)) === l.b) await env.SIPARIS.delete(l.k); } catch (e) {} }
// Dönüş sayfaları için IP başına basit hız sınırı (dakikada 30 istek; K-11). Sayaç KV'de 2 dk yaşar; hata olursa sınır uygulanmaz.
async function hizAsildi(env, req, sinir = 30) {
  try { const ip = String(req.headers.get('CF-Connecting-IP') || '').slice(0, 45); if (!ip) return false;
    const k = 'odeme-hiz:' + ip + ':' + Math.floor(Date.now() / 60000), n = (+(await env.SIPARIS.get(k)) || 0) + 1;
    if (n > sinir) return true; await env.SIPARIS.put(k, String(n), { expirationTtl: 120 }); } catch (e) {}
  return false;
}
// Dönüş yolu (K-12): /odeme/donus/<kod>/<işlem no> (yeni) ya da /odeme/donus/<kod>?n=<işlem no> (eski biçim de kabul edilir)
const donusYolu = (p, onek, u) => { const [kd, ...g] = p.slice(onek.length).split('/'); let id = g.join('/'); try { id = decodeURIComponent(id); } catch (e) { id = ''; }
  return { kod: String(kd || '').replace(/[^a-z0-9-]/g, ''), id: temiz(id || u.searchParams.get('n')).slice(0, 40) }; };
const acikSiparis = (o) => o.durum === 'odeme_bekleniyor' && !['iade', 'iptal'].includes(o.odeme_durum);
const acikTahsilat = (x) => x.durum === 'bekliyor' || x.durum === 'kontrol';
// Kaydın ödendiği işlem no (ödenmemişse null). Siparişte iade/iptal sonrası da odeme_bilgi kalır.
const odenmisIslem = (tur, x) => { const od = tur === 'tahsilat' ? (x.durum === 'odendi' || !!x.odeme_bilgi) : (!!x.odeme_bilgi || x.odeme_durum === 'odendi'); return od ? String((x.odeme_bilgi && x.odeme_bilgi.islem) || '?') : null; };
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
// Referrer-Policy same-origin: aynı kökenli form POST'unda tarayıcı gerçek Origin başlığını gönderir (no-referrer'da "null" gönderir);
// /odeme/3d/… artık "Origin: null"u reddeder (K-13). Başka sitelere yine hiçbir referrer gitmez.
const hd = { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'same-origin' };
// Sade sayfa. Sağlayıcı dönüşü çerçeve (iframe) içinde açarsa sayfa kendini üst pencereye taşır.
const sayfa = (ic, { durum = 200, yenile = false, git = null, magaza = MAGAZA } = {}) => new Response(`<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow">${yenile ? '<meta http-equiv="refresh" content="5' + (typeof yenile === 'string' ? ';url=' + esc(yenile) : '') + '">' : ''}<script>${git ? `try{(top||window).location.href=${JSON.stringify(git).replace(/</g, '\\u003c')}}catch(e){location.href=${JSON.stringify(git).replace(/</g, '\\u003c')}}` : 'if(top!==self)try{top.location.href=location.href}catch(e){}'}</script><title>Ödeme · ${esc(magaza)}</title>
<style>body{margin:0;font:15px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#f5f7f4;color:#17201a;padding:28px 16px}.k{max-width:520px;margin:0 auto;background:#fff;border-radius:18px;padding:26px 22px;box-shadow:0 14px 40px rgba(0,0,0,.07)}h1{font-size:22px;margin:0 0 8px}.alt{color:#4b5a50;margin:0 0 12px}.t{font-size:26px;font-weight:800;margin:6px 0 14px}table{width:100%;border-collapse:collapse;margin:8px 0 14px;font-size:14px}td{padding:6px 0;border-top:1px solid #eef2ec}td.r{text-align:right;white-space:nowrap}button{width:100%;height:52px;border:0;border-radius:14px;background:#1d6b34;color:#fff;font-weight:800;font-size:16px;cursor:pointer}button:disabled{opacity:.6}.h{color:#b42318;font-weight:600;margin:10px 0 0;min-height:1em}.kf{display:grid;gap:10px;margin:4px 0 14px}.kf label{display:grid;gap:4px;font-size:13px;color:#4b5a50;font-weight:600}.kf input{height:48px;border:1.5px solid #dfe5dc;border-radius:12px;padding:0 14px;font:inherit;font-size:16px;width:100%;box-sizing:border-box;color:#17201a}.kf input:focus{outline:2px solid #1d6b34;outline-offset:1px}.kf .iki{display:grid;grid-template-columns:1fr 1fr;gap:10px}.g{color:#6b7a70;font-size:13px;margin-top:10px}a.b{display:block;text-align:center;margin-top:14px;color:#1d6b34;font-weight:700}</style></head><body><div class="k">${ic}</div></body></html>`, { status: durum, headers: hd });
// Kart alanı sitede olan sağlayıcılar (yeniDurum.kartAlani) için sade kart formu. Değerler yalnız teKartliOde'ye verilir.
const KART_FORM = '<div class="kf"><label>Kart üzerindeki ad soyad<input id="kAd" autocomplete="cc-name" maxlength="50"></label><label>Kart numarası<input id="kNo" inputmode="numeric" autocomplete="cc-number" maxlength="23" placeholder="1234 5678 9012 3456"></label><div class="iki"><label>Son kullanma (AA/YY)<input id="kSkt" inputmode="numeric" autocomplete="cc-exp" maxlength="5" placeholder="AA/YY"></label><label>Güvenlik kodu<input id="kCvv" inputmode="numeric" autocomplete="cc-csc" maxlength="4" placeholder="CVV"></label></div></div>';
const KART_AL_JS = "var g=function(i){return document.getElementById(i)};g('kNo').oninput=function(e){e.target.value=e.target.value.replace(/\\D/g,'').slice(0,19).replace(/(\\d{4})(?=\\d)/g,'$1 ')};g('kSkt').oninput=function(e){var d=e.target.value.replace(/\\D/g,'').slice(0,4);e.target.value=d.length>2?d.slice(0,2)+'/'+d.slice(2):d};"
  + "var kartAl=function(h){var no=g('kNo').value.replace(/\\D/g,''),sk=g('kSkt').value.replace(/\\D/g,''),cv=g('kCvv').value.replace(/\\D/g,''),ad=g('kAd').value.trim(),t=0,c=false,ay=+sk.slice(0,2),yl=+sk.slice(2),n=new Date(),yy=n.getFullYear()%100,e='';for(var i=no.length-1;i>=0;i--){var x=+no[i];if(c){x*=2;if(x>9)x-=9}t+=x;c=!c}"
  + "if(ad.length<3)e='Kart üzerindeki adı yazın.';else if(no.length<15||no.length>19||t%10)e='Kart numarasını kontrol edin.';else if(sk.length!==4||ay<1||ay>12||yl<yy||(yl===yy&&ay<n.getMonth()+1))e='Son kullanma tarihini AA/YY biçiminde yazın.';else if(cv.length<3)e='Güvenlik kodunu (CVV) yazın.';h.textContent=e;return e?null:{ad:ad.slice(0,50),no:no,skt:sk,cvv:cv}};";
const sayfaKok = (...a) => sayfa(...a), baslatSayfasiKok = (...a) => baslatSayfasi(...a);
const baslatSayfasi = (baslik, ust, adres, govde, d, M = MAGAZA) => {
  const gv = JSON.stringify(JSON.stringify(govde)).replace(/</g, '\\u003c');
  if (d && d.kartAlani) { // kart sitede girilir: sunucuda (POST /odeme/3d/…) ya da tarayıcıdan doğrudan sağlayıcıya
    const o = JSON.stringify({ sunucu: !!d.kartSunucuda, tur: adres === '/api/tahsilat/baslat' ? 'tahsilat' : 'siparis', adres }).replace(/</g, '\\u003c');
    return sayfa(`${baslik}${ust}${KART_FORM}<button type="button" id="b">Kartla öde</button><div class="h" id="h" role="alert"></div><div class="g">${esc(guvenMetni(d))}</div>
<script src="/api/odeme/istemci.js"></script><script>${KART_AL_JS}g('b').onclick=function(){var b=this,h=g('h'),k=kartAl(h);if(!k||!window.teKartliOde)return;b.disabled=true;b.textContent='Bankanıza yönlendiriliyor…';var o=${o};o.govde=JSON.parse(${gv});window.teKartliOde(o,k).catch(function(e){b.disabled=false;b.textContent='Kartla öde';h.textContent=String(e&&e.message||'Bağlantı sorunu; tekrar deneyin.')})};</script>`, { magaza: M });
  }
  return sayfa(`${baslik}${ust}<button type="button" id="b">Kartla öde</button><div class="h" id="h"></div><div class="g">${esc(guvenMetni(d))}</div>
<script src="/api/odeme/istemci.js"></script><script>document.getElementById('b').onclick=function(){var b=this,h=document.getElementById('h');b.disabled=true;h.textContent='';fetch(${JSON.stringify(adres)},{method:'POST',headers:{'Content-Type':'application/json'},body:${gv}}).then(function(r){return r.json()}).then(function(d){if(!d.tip||!window.teOdemeGit){b.disabled=false;h.textContent=d.hata||'Ödeme başlatılamadı.';return}window.teOdIfrKapat=function(){b.disabled=false};window.teOdemeGit(d)}).catch(function(){b.disabled=false;h.textContent='Bağlantı sorunu; tekrar deneyin.'})};</script>`, { magaza: M });
};

// Sipariş ödendi: Ziraat akışındaki (pos.js) ödendi adımlarının aynısı; kayıtta sağlayıcı adı ve kodu tutulur
async function siparisOdendi(env, ctx, o, orderId, S, r, simdi, log, origin) {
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
  const is = (async () => { try { await olayYay(env, ctx, 'order.created', siparisDisa(o)); } catch (e) {} try { await olcumSatis(env, o, origin || VARSAYILAN_SITE); } catch (e) {} await sepetSiparis(env, o.sid, (o.musteri || {}).eposta, o); await teklifSatis(env, o); await epostaOlay(env, 'musteri_siparis', o); await epostaOlay(env, 'yeni_siparis', o); await smsSiparisGonder(env, o, sm); })();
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
  if (p.startsWith('/tahsilat/donus/')) return tahsilatDonus(req, env, p, ctx);
  if (p === '/odeme/sonuc' || p === '/tahsilat/sonuc') return eskiSonucYonlendir(req, env, p); // K-9: yeni sağlayıcı işlemi ise yeni akışa
  if (p === '/odeme/3d/siparis' || p === '/odeme/3d/tahsilat') { if (!(await yeniDurum(env))) return null; return kart3d(req, env, p); } // kart sunucuya gelen sağlayıcılar
  const yeniYol = p === '/api/odeme/durum' || p === '/api/odeme/baslat' || p === '/api/tahsilat/baslat' || /^\/ode\/\d{3,9}\/[a-f0-9]{24}$/.test(p) || /^\/tahsil\/\d{3,9}\/[a-f0-9]{24}$/.test(p);
  if (!yeniYol) return null;
  const d = await yeniDurum(env); if (!d) return null; // yeni sağlayıcı seçili/etkin değil → Ziraat akışı (pos.js) aynen
  if (p === '/api/odeme/durum') return j(d);
  if (p === '/api/odeme/baslat' && req.method === 'POST') return siparisBaslat(req, env, j);
  if (p === '/api/tahsilat/baslat' && req.method === 'POST') return tahsilatBaslat(req, env, j);
  const M = magazaOf(req.url);
  if (p.startsWith('/ode/')) return odemeLinkiSayfa(env, p, d, M);
  if (p.startsWith('/tahsil/')) return tahsilSayfa(env, p, d, M);
  return null;
}
// K-9: Ziraat'in sonuç sayfası (/odeme/sonuc, /tahsilat/sonuc; pos.js) yeni sağlayıcının işlem numarasıyla açılırsa Ziraat'e sorgu
// atmasın diye istek burada karşılanır: deneme kaydında yeni sağlayıcı (s) varsa ve kayıt "ödendi" değilse yeni dönüş sayfasına
// yönlendirilir. Ziraat denemesi (s yok) ya da ödenmiş kayıt → null (pos.js aynen; ödenmiş kayıtta bankaya gitmeden sonuç gösterir).
async function eskiSonucYonlendir(req, env, p) {
  const u = new URL(req.url), n = temiz(u.searchParams.get('n')).slice(0, 40), tah = p === '/tahsilat/sonuc', mm = n.match(/^TH(\d+)T/);
  const k = tah ? (mm ? 'tahsilat:' + mm[1] : null) : (parseInt(n, 10) ? 'siparis:' + parseInt(n, 10) : null); if (!k) return null;
  const x = await env.SIPARIS.get(k, 'json'); if (!x) return null;
  const den = ((tah ? x.deneme : x.pos_deneme) || []).find((d) => d.id === n);
  if (!den || !den.s || !saglayici(den.s)) return null; // Ziraat denemesi
  if (tah ? x.durum === 'odendi' : x.odeme_durum === 'odendi') return null;
  return new Response(null, { status: 303, headers: { Location: u.origin + (tah ? '/tahsilat/donus/' : '/odeme/donus/') + den.s + '/' + encodeURIComponent(n), 'Cache-Control': 'no-store' } });
}

// Sipariş için deneme başlatır. kart: null (JSON yolu) ya da doğrulanmış kart (yalnız /odeme/3d/siparis; bellekte kalır).
// → { hata, durum } ya da { r } (r.yanit sağlayıcının yanıtı). Denemeye kart verisi yazılmaz; yalnız temizlenmiş "sakla" yazılır.
async function siparisDenemesi(req, env, v, kart) {
  const no = parseInt(v.no, 10); const k = 'siparis:' + no, o = no ? await env.SIPARIS.get(k, 'json') : null;
  if (!o || (o.odeme !== 'kart' && !v.link) || !esitMi(String(v.t || ''), await odemeAnahtari(env, no))) return { hata: 'sipariş bulunamadı', durum: 404 };
  if (o.durum !== 'odeme_bekleniyor' || o.odeme_bilgi) return { hata: 'Bu siparişin ödemesi zaten alınmış ya da sipariş kapanmış.', durum: 409 };
  if ((o.pos_deneme || []).length >= 8) return { hata: 'Çok fazla ödeme denemesi yapıldı. Lütfen bizi arayın.', durum: 429 };
  // K-2: yeni sağlayıcının bir denemesi "kontrol"de bekliyorsa yeniden ödeme açılmaz (çift çekim riski)
  if (o.odeme_durum === 'kontrol' && o.pos_son && (o.pos_deneme || []).some((d) => d.s && d.id === o.pos_son.islem)) return { hata: 'Önceki ödemeniz kontrol ediliyor. Kartınızdan çekim yapıldıysa tekrar ödeme yapmayın; lütfen bizimle iletişime geçin.', durum: 409 };
  const site = new URL(req.url).origin;
  // K-1: açık son deneme sağlayıcıya sorulur; ödenmişse yeni deneme açılmaz, sipariş tamamlanır
  const onceki = await oncekiDeneme(env, baglam(req), 'siparis', k, o.pos_deneme, o.toplam, site);
  if (onceki) return onceki;
  const orderId = no + 'T' + Date.now().toString(36).toUpperCase(), tutar = tutarStr(o.toplam), M = magazaOf(site);
  let r; try { r = await odemeBaslat(env, baglam(req), { islemNo: orderId, tutar: +tutar, donus: (kod) => site + '/odeme/donus/' + kod + '/' + encodeURIComponent(orderId), kart: kart || null, musteri: musteriBilgi(o), aciklama: M + ' sipariş ' + no, fiziksel: fizikselMi(o) }); }
  catch (e) { return { hata: kartsiz((e && e.message) || 'Ödeme başlatılamadı.'), durum: 502 }; }
  const o2 = (await env.SIPARIS.get(k, 'json')) || o; // yazmadan önce yeniden oku (K-4)
  if (o2.odeme_bilgi || o2.odeme_durum === 'odendi') return { hata: 'Bu siparişin ödemesi zaten alınmış.', durum: 409 };
  o2.pos_deneme = [...(o2.pos_deneme || []), { id: orderId, t: new Date().toISOString(), tutar, s: r.kod, site, ...(v.link ? { link: true } : {}), ...(r.sakla ? { sakla: r.sakla } : {}) }];
  await env.SIPARIS.put(k, JSON.stringify(o2));
  return { r, no };
}
// K-1: yeni deneme açmadan önce yeni sağlayıcının bitmemiş son denemesi (24 saat içinde) sağlayıcıya sorulur.
// Ödenmişse kayıt tamamlanır ve 409 döner; red ise deneme "bitti" işaretlenir; başka sonuçta yeni denemeye izin verilir.
async function oncekiDeneme(env, ctx, tur, k, liste, tutar, origin) {
  const son = (liste || []).filter((d) => d.s).slice(-1)[0];
  if (!son || (son.bitti && son.bitti !== 'red') || !saglayici(son.s) || !(Date.now() - Date.parse(son.t) < 24 * 3600e3)) return null;
  try {
    const { S, r } = await sonucDogrula(env, ctx, son.s, { islemNo: son.id, tutar, govde: {}, sorgu: new URLSearchParams(), sakla: son.sakla || null });
    if (r.durum !== 'odendi' && r.durum !== 'red') return null;
    const s = await sonucIsle(env, null, { tur, k, islemNo: son.id, S, r: r.durum === 'odendi' ? { ...r, dogrulama: (r.dogrulama || 'sorgu') + '+yeni-deneme-oncesi' } : r, origin, sessiz: true });
    if (['odendi', 'zaten', 'odenmis', 'mukerrer'].includes(s.sonuc)) return { hata: tur === 'tahsilat' ? 'Bu ödeme zaten alınmış.' : 'Bu siparişin ödemesi alınmış.', durum: 409 };
    if (s.sonuc === 'kilit') return { hata: 'Önceki ödemeniz işleniyor; birkaç saniye sonra tekrar deneyin.', durum: 409 };
  } catch (e) {}
  return null;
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
// frame-src/child-src https: EMV 3DS2 cihaz bilgisi (3DS Method) çerçeveleri için (K-15); betik yalnız satır içi kalır.
export const CSP_3D = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src https: data:; form-action https:; frame-src https:; child-src https:; base-uri 'none'; object-src 'none'; frame-ancestors 'none'";
export const ucBoyutHtml = (h, magaza = MAGAZA) => (/<html[\s>]/i.test(h) ? h : `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>3D Secure · ${esc(magaza)}</title></head><body style="font:15px system-ui,sans-serif;padding:24px;color:#17201a"><p>Bankanızın 3D Secure sayfasına yönlendiriliyorsunuz…</p>${h}</body></html>`);
async function kart3d(req, env, p) {
  const M = magazaOf(req.url), sayfa_ = sayfa, sayfa2 = (ic, o = {}) => sayfa_(ic, { ...o, magaza: M });
  if (req.method !== 'POST') return sayfa2('<h1>Geçersiz istek</h1>', { durum: 405 });
  // Başka kökenden ya da "Origin: null" ile gelen POST reddedilir (ödeme sayfalarımız same-origin referrer politikasıyla gerçek Origin gönderir)
  const kaynak = req.headers.get('Origin'); if (kaynak && kaynak !== new URL(req.url).origin) return sayfa2('<h1>Geçersiz istek</h1>', { durum: 403 });
  let f = {}; try { const fd = await req.formData(); for (const [a, b] of fd) if (typeof b === 'string') f[a] = b.slice(0, 200); } catch (e) {}
  const tah = p.endsWith('/tahsilat'), v = tah ? { id: f.id, t: f.t } : { no: f.no, t: f.t, link: f.link === 'true' || f.link === '1' };
  const geri = async () => { if (tah) { const id = parseInt(v.id, 10) || 0; return id ? '/tahsil/' + id + '/' + (await thAnahtar(env, id)) : '/'; } const no = parseInt(v.no, 10) || 0; if (!no) return '/'; const t = await odemeAnahtari(env, no); return v.link ? '/ode/' + no + '/' + t : '/odeme?tekrar=' + no + '&t=' + t; };
  const hataSayfa = async (m, durum = 200) => sayfa2(`<h1>Ödeme başlatılamadı</h1><p class="alt">${esc(kartsiz(m))} Kartınızdan çekim yapılmadı.</p><a class="b" href="${esc(await geri())}">Tekrar dene</a>`, { durum });
  const kart = kartDogrula({ ad: f.kart_ad, no: f.kart_no, ay: f.kart_ay, yil: f.kart_yil, cvv: f.kart_cvv });
  for (const a of ['kart_ad', 'kart_no', 'kart_ay', 'kart_yil', 'kart_cvv']) delete f[a]; // ham kart alanları bu noktadan sonra kullanılmaz
  if (!kart) return hataSayfa('Kart bilgileri eksik ya da hatalı.', 422);
  const x = tah ? await tahsilatDenemesi(req, env, v, kart) : await siparisDenemesi(req, env, v, kart);
  if (x.hata) return hataSayfa(x.hata, x.durum === 404 ? 404 : 200);
  const y = x.r.yanit, hd3 = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' };
  if (y.tip === 'yonlendir' || y.tip === 'iframe') return new Response(null, { status: 303, headers: { ...hd3, Location: y.url } });
  if (y.tip === 'html') return new Response(ucBoyutHtml(String(y.html), M), { headers: { ...hd3, 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': CSP_3D, 'X-Frame-Options': 'DENY' } });
  if (y.tip === 'form') { // kart alanı istemeyen form (ör. yedek sağlayıcı): kendiliğinden gönderilen form
    const g = Object.entries(y.inputs || {}).map(([a, b]) => `<input type="hidden" name="${esc(a)}" value="${esc(b)}">`).join('');
    return new Response(ucBoyutHtml(`<form id="f" method="POST" action="${esc(y.gateway)}">${g}<noscript><button type="submit">Devam</button></noscript></form><script>document.getElementById('f').submit()</script>`, M), { headers: { ...hd3, 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': CSP_3D, 'X-Frame-Options': 'DENY' } });
  }
  return hataSayfa('Ödeme başlatılamadı.');
}

// Müşterinin sağlayıcıdan döndüğü sayfa: tarayıcıdan gelen veriye güvenilmez, adaptör imzayı ve sağlayıcı sorgusunu doğrular.
// Kayda yazma sonucIsle'de (kilit + yeniden okuma); bu fonksiyon yalnız müşteriye gösterilecek sayfayı seçer.
async function siparisDonus(req, env, p, ctx) {
  const u = new URL(req.url), { kod, id: orderId } = donusYolu(p, '/odeme/donus/', u), no = parseInt(orderId, 10), M = magazaAdi(u.hostname);
  const sf = (ic, o2 = {}) => sayfa(ic, { ...o2, magaza: M });
  const govde = await formOku(req), k = 'siparis:' + no, o = no ? await env.SIPARIS.get(k, 'json') : null, den = o && (o.pos_deneme || []).find((d) => d.id === orderId && d.s === kod);
  if (!o || !den || !saglayici(kod)) return sf('<h1>Sipariş bulunamadı</h1><p class="alt">Lütfen bizimle iletişime geçin.</p>', { durum: 404 });
  const sonuc = u.origin + '/odeme/sonuc?n=' + encodeURIComponent(orderId);
  const alindi = (x) => (x.odeme_durum === 'odendi' ? sf('<h1>Ödemeniz alındı</h1><p class="alt">Yönlendiriliyorsunuz…</p>', { git: sonuc }) : sf(`<h1>Ödeme kaydı</h1><p class="alt">#${no} numaralı siparişin ödemesi alınmış; sonrasında iade/iptal işlemi yapılmış. Lütfen bizimle iletişime geçin.</p>`));
  if (odenmisIslem('siparis', o) === orderId) return alindi(o);
  const t = await odemeAnahtari(env, no), tekrar = den.link ? '/ode/' + no + '/' + t : '/odeme?tekrar=' + no + '&t=' + t;
  const kontrolS = () => sf(`<h1>Ödemeniz kontrol ediliyor</h1><p class="alt">Sipariş numaranız <b>${no}</b>. Onay bekleniyor; kontrol tamamlanınca size bilgi vereceğiz. Kartınızdan çekim yapıldıysa tekrar ödeme yapmayın.</p>`);
  const redS = (m) => sf(`<h1>Ödeme tamamlanamadı</h1><p class="alt">${esc(m || 'Ödeme onaylanmadı.')} Kartınızdan çekim yapılmadı.</p><a class="b" href="${esc(tekrar)}">Tekrar dene</a>`);
  const mukerrerS = () => sf(`<h1>Bu siparişin ödemesi daha önce alınmış</h1><p class="alt">Sipariş numaranız <b>${no}</b>. Bu denemede kartınızdan ikinci bir çekim yapıldı; fazla çekim iade edilecek. Lütfen bizimle iletişime geçin.</p>`);
  if (den.bitti === 'mukerrer') return mukerrerS();
  if (await hizAsildi(env, req)) return sf('<h1>Çok fazla istek</h1><p class="alt">Lütfen bir dakika sonra sayfayı yenileyin.</p>', { durum: 429 });
  const dg = await sonucDogrula(env, baglam(req), kod, { islemNo: orderId, tutar: o.toplam, govde, sorgu: u.searchParams, sakla: den.sakla || null }), S = dg.S; let r = dg.r;
  // K-11: "red" yazılmış deneme kesin değildir (kimliksiz bir dönüş isteği 3D bitmeden red yazdırmış olabilir): sağlayıcıya yine sorulur;
  // sorgu şimdi ödendi derse (sipariş no + tutar eşleşmesiyle) kayıt tamamlanır, başka her sonuçta yalnız "tamamlanamadı" sayfası gösterilir.
  if (den.bitti === 'red' && r.durum !== 'odendi' && !odenmisIslem('siparis', o) && acikSiparis(o)) return redS();
  // "bekle": sonuç henüz belli değil (sağlayıcı onayı/sahtekârlık kontrolü sürüyor). Sipariş ödendi SAYILMAZ; sayfa 5 sn'de bir
  // kendini yeniler (her yenilemede sağlayıcıya yeniden sorulur). ~2 dk sonra hâlâ belli değilse sipariş "kontrol"e alınır;
  // bildirim, müşterinin bu sayfaya yeniden gelmesi, saatlik mutabakat ya da paneldeki sorgu işlemi tamamlar.
  const kac = Math.min(+u.searchParams.get('b') || 0, BEKLE_AZAMI, den && den.t ? Math.floor((Date.now() - Date.parse(den.t)) / 5000) : BEKLE_AZAMI); // adres sayacı denemenin sunucudaki yaşını geçemez (?b=24 ile erken 'kontrol'e alınamaz)
  const bekleS = () => sf(`<h1>Ödemeniz kontrol ediliyor</h1><p class="alt">Sipariş numaranız <b>${no}</b>. Onay bekleniyor; bu sayfa birkaç saniyede bir kendini yeniler. Kartınızdan çekim yapıldıysa tekrar ödeme yapmayın.</p>`, { yenile: u.pathname + '?n=' + encodeURIComponent(orderId) + '&b=' + (kac + 1) });
  if (r.durum === 'bekle') {
    if (acikSiparis(o) && !odenmisIslem('siparis', o) && kac < BEKLE_AZAMI) return bekleS();
    r = { ...r, durum: 'kontrol', bankaMesaj: 'Sağlayıcı onayı bekleniyor (sonuç henüz belli değil)', sorgu: S.ad };
  }
  const s = await sonucIsle(env, ctx, { tur: 'siparis', k, islemNo: orderId, S, r, origin: u.origin });
  if (s.sonuc === 'odendi' || s.sonuc === 'zaten') return alindi(s.x);
  if (s.sonuc === 'kilit') return bekleS(); // başka bir istek (bildirim) aynı anda işliyor
  if (s.sonuc === 'mukerrer') return mukerrerS();
  if (s.sonuc === 'odenmis') return sf(`<h1>Bu siparişin ödemesi alınmış</h1><p class="alt">Sipariş numaranız <b>${no}</b>. Bu deneme için kartınızdan çekim yapıldığını düşünüyorsanız bizimle iletişime geçin.</p>`);
  if (s.sonuc === 'kapali') return sf(`<h1>Ödeme durumu değişmiş</h1><p class="alt">Sipariş numaranız <b>${no}</b>. Sipariş kapanmış görünüyor.${r.durum === 'odendi' ? ' Ödemeniz kayda alındı; sizinle iletişime geçeceğiz.' : ''} Lütfen bizimle iletişime geçin.</p>`);
  if (s.sonuc === 'kontrol') return kontrolS();
  if (s.sonuc === 'red') return redS(r.musteriMesaji);
  return sf('<h1>Sipariş bulunamadı</h1><p class="alt">Lütfen bizimle iletişime geçin.</p>', { durum: 404 });
}

// Sağlayıcıdan sunucuya bildirim (ör. PayTR Bildirim URL): POST /odeme/bildirim/<kod>. İmza adaptörde doğrulanır.
async function odemeBildirim(req, env, p, ctx) {
  const kod = p.slice('/odeme/bildirim/'.length).replace(/[^a-z0-9-]/g, ''), metin = (t, s = 200) => new Response(t, { status: s, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
  if (req.method !== 'POST') return metin('method', 405);
  // Gövde bir kez HAM BAYT olarak okunur (en çok 64 KB): bildirimHam adaptörü (Lidio) imzayı baytlar üzerinden doğrular (K-16, BOM
  // kaybolmaz); diğerlerine aynı gövdeden ayrıştırılmış alanlar verilir (formOku'daki 300 karakter kesmesi burada yok).
  let bayt = new Uint8Array(0); try { bayt = new Uint8Array(await req.arrayBuffer()).slice(0, 65536); } catch (e) {}
  const ham = new TextDecoder().decode(bayt);
  const x = await bildirimAl(env, baglam(req), kod, govdeAyristir(ham, req.headers.get('content-type') || ''), bayt, req.headers); if (!x) return metin('not found', 404);
  const { S, r } = x; if (!r.gecerli) return metin(r.yanit || 'invalid', r.durumKodu || 400);
  const tamam = () => metin(r.yanit || 'OK', r.durumKodu || 200), islemNo = String(r.islemNo || '').slice(0, 40);
  if (!['odendi', 'red', 'kontrol'].includes(r.durum)) return tamam(); // 'bekle' ya da sorgu yapılamadı (ör. RETRY 503): hiçbir şey yazılmaz, sağlayıcı yeniden bildirir
  const th = islemNo.match(/^TH(\d+)T/), tur = th ? 'tahsilat' : 'siparis', k = th ? 'tahsilat:' + th[1] : 'siparis:' + (parseInt(islemNo, 10) || 0);
  const kayit = await env.SIPARIS.get(k, 'json'); if (!kayit) return tamam(); // bize ait değil (ör. bağlantı testi)
  let rr;
  if (r.durum === 'odendi') {
    rr = { durum: 'odendi', onay: r.onay || null, ref: r.ref || islemNo, kart: r.kart || null, taksit: r.taksit || 0, dogrulama: 'bildirim' };
    if (!bildirimTutarUyar(S, r, th ? kayit.tutar : kayit.toplam) || +r.taksit > 1) rr = { durum: 'kontrol', bankaKod: null, bankaMesaj: +r.taksit > 1 ? 'Taksitli ödeme bildirildi (tek çekim kuralı)' : 'Bildirim tutarı uyuşmuyor', sorgu: null, kaynak: 'bildirim' };
  } else if (r.durum === 'kontrol') rr = { durum: 'kontrol', bankaKod: r.bankaKod || null, bankaMesaj: r.bankaMesaj || 'Bildirim doğrulanamadı', sorgu: null, test: !!r.test, kaynak: 'bildirim' };
  else rr = { durum: 'red', kod: r.kod || null, mesaj: r.mesaj || null, logMesaj: (r.kod ? r.kod + ' ' : '') + (r.mesaj || 'bilinmeyen') };
  const s = await sonucIsle(env, ctx, { tur, k, islemNo, S, r: rr, origin: new URL(req.url).origin });
  if (s.sonuc === 'kilit') return metin('busy', 503); // K-3: kilit alınamadı → sağlayıcı yeniden bildirsin (OK dönülmez)
  return tamam();
}

// ---------- Ödeme linki (/ode/…) ve özel tahsilat (/tahsil/…) sayfaları: yalnız yeni sağlayıcı etkinken ----------
async function odemeLinkiSayfa(env, p, d, M = MAGAZA) { const sayfa = (ic, o = {}) => sayfaKok(ic, { ...o, magaza: M }), baslatSayfasi = (...a) => baslatSayfasiKok(...a, M);
  const m = p.match(/^\/ode\/(\d{3,9})\/([a-f0-9]{24})$/), no = +m[1], o = await env.SIPARIS.get('siparis:' + no, 'json');
  if (!o || !esitMi(m[2], await odemeAnahtari(env, no))) return sayfa('<h1>Bağlantı geçersiz</h1><p class="alt">Bu ödeme bağlantısı geçersiz. Lütfen bize ulaşın.</p>', { durum: 404 });
  if (o.odeme_durum === 'odendi' || o.odeme_bilgi) return sayfa(`<h1>Ödeme alındı</h1><p class="alt">#${no} numaralı siparişinizin ödemesi alınmıştır. Teşekkür ederiz.</p>`);
  if (o.durum !== 'odeme_bekleniyor') return sayfa(`<h1>Ödeme alınamıyor</h1><p class="alt">#${no} numaralı sipariş ödeme beklemiyor (iptal edilmiş ya da kapanmış olabilir). Lütfen bize ulaşın.</p>`);
  const L = (o.kalemler || []).filter((x) => (x.iptal || 0) + (x.iade || 0) < x.adet);
  const ust = `<p class="alt">${esc((o.musteri || {}).ad || '')} için hazırlanan siparişin tutarını kartla ödeyebilirsiniz.</p><table>${L.map((x) => `<tr><td>${x.adet - (x.iptal || 0) - (x.iade || 0)} × ${esc(x.ad)}</td><td class="r">${tl(x.birim * (x.adet - (x.iptal || 0) - (x.iade || 0)))}</td></tr>`).join('')}<tr><td><b>Toplam</b></td><td class="r"><b>${tl(o.toplam)}</b></td></tr></table>`;
  return baslatSayfasi(`<h1>Sipariş #${no} · ödeme</h1>`, ust, '/api/odeme/baslat', { no, t: m[2], link: true }, d);
}
async function tahsilSayfa(env, p, d, M = MAGAZA) { const sayfa = (ic, o = {}) => sayfaKok(ic, { ...o, magaza: M }), baslatSayfasi = (...a) => baslatSayfasiKok(...a, M);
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
  // K-1: açık son deneme sağlayıcıya sorulur; ödenmişse yeni deneme açılmaz, tahsilat tamamlanır
  const onceki = await oncekiDeneme(env, baglam(req), 'tahsilat', k, x.deneme, x.tutar, new URL(req.url).origin);
  if (onceki) return onceki;
  const orderId = 'TH' + id + 'T' + Date.now().toString(36).toUpperCase(), site = new URL(req.url).origin;
  let r; try { r = await odemeBaslat(env, baglam(req), { islemNo: orderId, tutar: +tutarStr(x.tutar), donus: (kod) => site + '/tahsilat/donus/' + kod + '/' + encodeURIComponent(orderId), kart: kart || null, musteri: { ad: x.ad || '', eposta: x.eposta || '', tel: x.tel || '', adres: {} }, aciklama: x.aciklama ? String(x.aciklama).slice(0, 90) : magazaOf(site) + ' ödeme ' + id, fiziksel: false }); }
  catch (e) { return { hata: kartsiz((e && e.message) || 'Ödeme başlatılamadı.'), durum: 502 }; }
  const x2 = await env.SIPARIS.get(k, 'json') || x; // yazmadan önce yeniden oku (K-4)
  if (x2.durum === 'odendi') return { hata: 'Bu ödeme zaten alınmış.', durum: 409 };
  x2.deneme = [...(x2.deneme || []), { id: orderId, t: new Date().toISOString(), s: r.kod, site, ...(r.sakla ? { sakla: r.sakla } : {}) }]; await env.SIPARIS.put(k, JSON.stringify(x2));
  return { r, id };
}
async function tahsilatBaslat(req, env, j) {
  let v; try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); }
  const x = await tahsilatDenemesi(req, env, v, null); if (x.hata) return j({ hata: x.hata }, x.durum);
  return j({ ...x.r.yanit, saglayici: x.r.ad });
}
async function tahsilatDonus(req, env, p, ctx) {
  const u = new URL(req.url), { kod, id: orderId } = donusYolu(p, '/tahsilat/donus/', u), mm = orderId.match(/^TH(\d+)T/), id = mm ? +mm[1] : 0, k = 'tahsilat:' + id, M = magazaAdi(u.hostname);
  const sf = (ic, o2 = {}) => sayfa(ic, { ...o2, magaza: M });
  const govde = await formOku(req), x = id ? await env.SIPARIS.get(k, 'json') : null, den = x && (x.deneme || []).find((d) => d.id === orderId && d.s === kod);
  if (!x || !den || !saglayici(kod)) return sf('<h1>Ödeme bulunamadı</h1>', { durum: 404 });
  const sonuc = u.origin + '/tahsilat/sonuc?n=' + encodeURIComponent(orderId), alindi = () => sf('<h1>Ödeme alındı</h1><p class="alt">Yönlendiriliyorsunuz…</p>', { git: sonuc });
  if (odenmisIslem('tahsilat', x) === orderId) return alindi();
  const kontrolS = () => sf('<h1>Ödemeniz kontrol ediliyor</h1><p class="alt">Onay bekleniyor. Kartınızdan çekim yapıldıysa tekrar ödeme yapmayın.</p>');
  const redS = async (m) => sf(`<h1>Ödeme tamamlanamadı</h1><p class="alt">${esc(m || 'Ödeme onaylanmadı.')} Kartınızdan çekim yapılmadı.</p><a class="b" href="/tahsil/${id}/${await thAnahtar(env, id)}">Tekrar dene</a>`);
  const mukerrerS = () => sf('<h1>Bu ödeme daha önce alınmış</h1><p class="alt">Bu denemede kartınızdan ikinci bir çekim yapıldı; fazla çekim iade edilecek. Lütfen bizimle iletişime geçin.</p>');
  if (den.bitti === 'mukerrer') return mukerrerS();
  if (await hizAsildi(env, req)) return sf('<h1>Çok fazla istek</h1><p class="alt">Lütfen bir dakika sonra sayfayı yenileyin.</p>', { durum: 429 });
  const dg = await sonucDogrula(env, baglam(req), kod, { islemNo: orderId, tutar: x.tutar, govde, sorgu: u.searchParams, sakla: den.sakla || null }), S = dg.S; let r = dg.r;
  if (den.bitti === 'red' && r.durum !== 'odendi' && !odenmisIslem('tahsilat', x) && x.durum === 'bekliyor') return redS(); // K-11: red kesin değil, yine sorulur
  const kac = Math.min(+u.searchParams.get('b') || 0, BEKLE_AZAMI, den && den.t ? Math.floor((Date.now() - Date.parse(den.t)) / 5000) : BEKLE_AZAMI); // adres sayacı denemenin sunucudaki yaşını geçemez (?b=24 ile erken 'kontrol'e alınamaz)
  const bekleS = () => sf('<h1>Ödemeniz kontrol ediliyor</h1><p class="alt">Onay bekleniyor; bu sayfa birkaç saniyede bir kendini yeniler. Kartınızdan çekim yapıldıysa tekrar ödeme yapmayın.</p>', { yenile: u.pathname + '?n=' + encodeURIComponent(orderId) + '&b=' + (kac + 1) });
  if (r.durum === 'bekle') {
    if (x.durum === 'bekliyor' && kac < BEKLE_AZAMI) return bekleS();
    r = { ...r, durum: 'kontrol', bankaMesaj: 'Sağlayıcı onayı bekleniyor (sonuç henüz belli değil)', sorgu: S.ad, bekle: true };
  }
  const s = await sonucIsle(env, ctx, { tur: 'tahsilat', k, islemNo: orderId, S, r, origin: u.origin });
  if (s.sonuc === 'odendi' || s.sonuc === 'zaten') return alindi();
  if (s.sonuc === 'kilit') return bekleS();
  if (s.sonuc === 'mukerrer') return mukerrerS();
  if (s.sonuc === 'odenmis') return sf('<h1>Bu ödeme alınmış</h1><p class="alt">Bu deneme için kartınızdan çekim yapıldığını düşünüyorsanız bizimle iletişime geçin.</p>');
  if (s.sonuc === 'kapali') return sf(`<h1>Ödeme durumu değişmiş</h1><p class="alt">Bu ödeme bağlantısı kapatılmış.${r.durum === 'odendi' ? ' Ödemeniz kayda alındı; sizinle iletişime geçeceğiz.' : ''} Lütfen bizimle iletişime geçin.</p>`);
  if (s.sonuc === 'kontrol') return kontrolS();
  if (s.sonuc === 'red') return redS(r.musteriMesaji);
  return sf('<h1>Ödeme bulunamadı</h1>', { durum: 404 });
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
    const no = parseInt(String(v.no || '').replace(/\D/g, ''), 10), k = 'siparis:' + no, o0 = no ? await env.SIPARIS.get(k, 'json') : null;
    const kod = o0 && o0.odeme_bilgi && o0.odeme_bilgi.saglayici_kod; if (!kod || !saglayici(kod)) return null; // Ziraat ödemesi → pos.js
    if (!panelMi) return j({ hata: 'Bu işlem yalnız yönetim panelinden yapılabilir.' }, 403);
    const l = await kilitAl(env, 'iade:' + no); // K-10: aynı siparişte eşzamanlı iki iade/iptal engellenir
    if (!l) return j({ hata: 'Bu sipariş için başka bir iade/iptal işlemi sürüyor; biraz sonra tekrar deneyin.' }, 409);
    try { return await iadeIptal(req, env, p, j, v, k, kod); } finally { await kilitBirak(env, l); }
  }
  if (p === '/pos/sorgu' && req.method === 'POST') {
    let v; try { v = await req.clone().json(); } catch (e) { return null; }
    const islem = temiz(v.islem).slice(0, 40);
    const mt = islem.match(/^TH(\d+)T/), no = mt ? 0 : parseInt(islem, 10), kk = mt ? 'tahsilat:' + mt[1] : no ? 'siparis:' + no : null, x = kk ? await env.SIPARIS.get(kk, 'json') : null;
    const den = x && ((mt ? x.deneme : x.pos_deneme) || []).find((y) => y.id === islem);
    // K-13: sağlayıcı yalnız kayıttaki denemeden (s) alınır; istekteki "saglayici" alanı yok sayılır (Ziraat işlemi yeni sağlayıcıya sorulmaz)
    const kod = den && den.s && saglayici(den.s) ? den.s : null;
    if (!kod) return null; // Ziraat işlemi → pos.js
    const tur = mt ? 'tahsilat' : 'siparis', tutar = mt ? x.tutar : x.toplam;
    const s = await islemYap(env, baglam(req), kod, 'sorgu', { islemNo: islem, sakla: den.sakla || null, tutar });
    if (s.hazirDegil) return j({ hata: 'Önce ' + saglayici(kod).ad + ' bilgilerini kaydedin.' }, 412);
    // Deneme sağlayıcıdan doğrulanırsa sorgu onu tamamlar (dönüş sayfasıyla aynı doğrulama: sunucu sorgusu + tutar + tek çekim + test modu;
    // tarayıcı verisi yoktur). Ödendi → sipariş/tahsilat tamamlanır; başka deneme ödenmişse mükerrer, kayıt kapalıysa "kapalıyken ödeme"
    // uyarısı yazılır. Kontrol/bekle sonucu kayda yazılmaz; red yalnız denemeyi "bitti" işaretler.
    let tamamlandi = false, sonuc = null;
    if (panelMi && odenmisIslem(tur, x) !== islem) { // yalnız panel oturumu kaydı değiştirebilir
      const { S, r } = await sonucDogrula(env, baglam(req), kod, { islemNo: islem, tutar, govde: {}, sorgu: new URLSearchParams(), sakla: den.sakla || null });
      if (r.durum === 'odendi' || r.durum === 'red') {
        const y = await sonucIsle(env, null, { tur, k: kk, islemNo: islem, S, r: r.durum === 'odendi' ? { ...r, dogrulama: (r.dogrulama || 'sorgu') + '+panel' } : r, origin: new URL(req.url).origin, sessiz: true, ek: ' (panel sorgusu)' });
        sonuc = y.sonuc; tamamlandi = y.sonuc === 'odendi';
      }
    }
    return j({ data: { ...s, saglayici: saglayici(kod).ad, tamamlandi, sonuc } });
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
    if (v.gonder === 'sms') { const r = await smsGonder(env, (o.musteri || {}).tel, `${magazaOf(origin)}: #${no} numaralı siparişinizin ödemesini kartla yapabilirsiniz: ${url}`, 'odeme_linki'); if (!r.ok) return j({ hata: 'SMS gönderilemedi: ' + (r.hata || '') }, 502); gitti = 'SMS'; }
    if (gitti || v.gonder === 'kopya') { o.gecmis = [...(o.gecmis || []), { t: new Date().toISOString(), m: 'Ödeme linki ' + (gitti ? gitti + ' ile gönderildi' : 'oluşturuldu'), k: 'Panel' }]; await env.SIPARIS.put(k, JSON.stringify(o)); }
    return j({ data: { url, gonderildi: gitti } });
  }
  const tutar = Math.round(parseFloat(String(v.tutar || '').replace(/\./g, '').replace(',', '.')) * 100) / 100;
  if (!(tutar >= 1 && tutar <= 1000000)) return j({ hata: 'Tutarı yazın (en az 1 TL).' }, 422);
  const r = await tahsilatKaydi(env, { tutar, aciklama: v.aciklama, ad: v.ad, eposta: v.eposta, tel: v.tel }, origin); if (r.hata) return j({ hata: r.hata }, 422);
  const x = r.x; let h = null;
  if (v.gonder === 'eposta') { if (!x.eposta) h = 'E-posta adresi yazılmamış.'; else await epostaOlay(env, 'tahsilat_linki', { ...x, musteri: { ad: x.ad || '', eposta: x.eposta }, link: r.url }); }
  if (v.gonder === 'sms') { if (!x.tel) h = 'Telefon numarası yazılmamış.'; else { const s = await smsGonder(env, x.tel, `${magazaOf(origin)}: ${tl(x.tutar)} tutarındaki ödemenizi kartla yapabilirsiniz: ${r.url}`, 'odeme_linki'); if (!s.ok) h = 'SMS gönderilemedi: ' + (s.hata || ''); } }
  if (v.gonder && !h) { x.gecmis.push({ t: new Date().toISOString(), m: 'Link ' + (v.gonder === 'sms' ? 'SMS' : 'e-posta') + ' ile gönderildi' }); await env.SIPARIS.put('tahsilat:' + x.id, JSON.stringify(x)); }
  return j({ data: { ...x, deneme: undefined, deneme_sayi: 0, url: r.url, uyari: h || undefined } }, 201);
}

// Panel iade/iptal (yalnız yeni sağlayıcıyla ödenmiş sipariş; çağıran "iade:<no>" kilidini tutar).
// K-10: sonucu belirsiz kalan (ağ hatası/zaman aşımı) iade "pos_iade_belirsiz" olarak tutulur; sonraki iade/iptalden önce sağlayıcıya
// durum sorgusu yapılır ve yönetici "yapıldı / yapılmadı" kararı vermeden yeni istek gönderilmez (çift iade önlenir).
// Talep olarak dönen iade (Moka, Sipay/QNB 101, EsnekPOS ORDER_CANCEL) "iade talebi" kaydedilir; ödeme durumu değişmez.
async function iadeIptal(req, env, p, j, v, k, kod) {
  const o = await env.SIPARIS.get(k, 'json'), S = saglayici(kod), iptal = p === '/pos/iptal', simdi = new Date().toISOString(); // kilit sonrası yeniden okundu
  if (!o || o.odeme !== 'kart' || o.odeme_durum !== 'odendi' || !o.odeme_bilgi) return j({ hata: 'Bu siparişte alınmış bir kart ödemesi yok.' }, 404);
  const den = (o.pos_deneme || []).find((d) => d.id === o.odeme_bilgi.islem && d.s === kod) || {}, ctx = baglam(req);
  const log = (m) => { o.gecmis = [...(o.gecmis || []), { t: simdi, m }]; };
  const iadeli = () => (o.pos_iade || []).reduce((s, x) => s + (+x.tutar || 0), 0), kalanH = () => Math.round(((+o.toplam || 0) - iadeli()) * 100) / 100;
  if (o.pos_iade_belirsiz) {
    const b = o.pos_iade_belirsiz, karar = String(v.belirsiz || '');
    if (karar !== 'yapildi' && karar !== 'yapilmadi') {
      const s = await islemYap(env, ctx, kod, 'sorgu', { islemNo: o.odeme_bilgi.islem, sakla: den.sakla || null, tutar: o.toplam });
      return j({ hata: 'Önceki ' + (b.tip === 'iptal' ? 'iptal' : 'iade') + ' isteğinin (' + (+b.tutar).toFixed(2) + ' TL) sonucu belirsiz. ' + S.ad + ' panelinden işlemi kontrol edin, sonra “Yapıldı” ya da “Yapılmadı” seçin.',
        belirsiz: { tip: b.tip, tutar: b.tutar, t: b.t, sorgu: { ok: !!s.ok, mesaj: String(s.mesaj || '').slice(0, 200), tutar: +s.tutar || 0 } } }, 409);
    }
    delete o.pos_iade_belirsiz;
    if (karar === 'yapildi') {
      const kalan0 = kalanH(); o.pos_iade = [...(o.pos_iade || []), { tip: b.tip, tutar: +b.tutar, t: simdi, onay: null, elle: true }];
      if (b.tip === 'iptal' || +b.tutar >= kalan0) o.odeme_durum = b.tip === 'iptal' ? 'iptal' : 'iade';
      log('Belirsiz kalan ' + (b.tip === 'iptal' ? 'iptal' : 'iade (' + (+b.tutar).toFixed(2) + ' TL)') + ' yönetici kararıyla “yapıldı” kaydedildi (' + S.ad + ')');
      o.guncelleme = simdi; await env.SIPARIS.put(k, JSON.stringify(o));
      return j({ data: { tamam: true, kaydedildi: true, tip: b.tip, tutar: +b.tutar, kalan: kalanH() } });
    }
    log('Belirsiz kalan ' + (b.tip === 'iptal' ? 'iptal' : 'iade') + ' isteği yönetici kararıyla “yapılmadı” sayıldı (' + S.ad + ')');
  }
  if (kod === 'esnekpos' && (o.pos_iade || []).some((x) => x.talep)) return j({ hata: 'Bu sipariş için EsnekPOS’ta iade talebi zaten oluşturuldu; sağlayıcı onayını bekleyin (ikinci iade gönderilmez).' }, 409);
  const kalan = kalanH();
  if (kalan <= 0) return j({ hata: 'Bu ödemenin tamamı zaten iade/iptal edilmiş (ya da iade talebi oluşturulmuş).' }, 409);
  const tutar = iptal ? kalan : Math.round((+String(v.tutar || '').replace(',', '.') || 0) * 100) / 100;
  if (iptal && iadeli() > 0) return j({ hata: 'Kısmi iade yapılmış ödemede iptal yapılamaz; kalan tutarı iade edin.' }, 409);
  if (!iptal && !(tutar > 0 && tutar <= kalan)) return j({ hata: 'İade tutarı 0 ile ' + kalan.toFixed(2) + ' TL arasında olmalı.' }, 422);
  // ref ve tarih isteğe bağlıdır (ör. Paynkolay REFERENCE_CODE ve işlem tarihi); verilmezse ref ödeme kaydından, tarih ödeme tarihinden gelir.
  const ref = /^[A-Za-z0-9._-]{1,60}$/.test(String(v.ref || '')) ? String(v.ref) : (o.odeme_bilgi.ref || undefined), tarih = /^\d{4}-\d{2}-\d{2}$/.test(String(v.tarih || '')) ? String(v.tarih) : (o.odeme_bilgi.tarih || undefined);
  const s = await islemYap(env, ctx, kod, iptal ? 'iptal' : 'iade', { islemNo: o.odeme_bilgi.islem, tutar, bilgi: o.odeme_bilgi, sakla: den.sakla || null, ref, tarih });
  if (s.hazirDegil) return j({ hata: s.mesaj }, 412);
  const ad = iptal ? 'Kart ödemesi iptal' : 'Kart iadesi ' + tutar.toFixed(2) + ' TL';
  log(ad + ' (' + o.odeme_bilgi.saglayici + ')' + (s.ok ? (s.talep ? ': iade talebi oluşturuldu (sağlayıcı onayı bekleniyor)' : ' yapıldı') : s.belirsiz ? ' sonucu BELİRSİZ: ' + (s.mesaj || '') + ' — yeniden denemeden önce sağlayıcı panelinden kontrol edin' : ' başarısız: ' + (s.mesaj || s.kod)));
  if (s.ok) { o.pos_iade = [...(o.pos_iade || []), { tip: iptal ? 'iptal' : 'iade', tutar, t: simdi, onay: s.onay || null, ...(s.talep ? { talep: true } : {}) }]; if (!s.talep && (iptal || tutar >= kalan)) o.odeme_durum = iptal ? 'iptal' : 'iade'; }
  else if (s.belirsiz) o.pos_iade_belirsiz = { tip: iptal ? 'iptal' : 'iade', tutar, t: simdi };
  o.guncelleme = simdi; await env.SIPARIS.put(k, JSON.stringify(o));
  if (!s.ok) return j({ hata: (iptal ? 'İptal' : 'İade') + ' ' + o.odeme_bilgi.saglayici + (s.belirsiz ? ' tarafında sonucu belirsiz: ' : ' tarafında başarısız: ') + (s.mesaj || 'kod ' + s.kod), ...(s.belirsiz ? { belirsiz: { tip: iptal ? 'iptal' : 'iade', tutar, t: simdi } } : {}) }, 502);
  return j({ data: { tamam: true, tip: iptal ? 'iptal' : 'iade', tutar, talep: !!s.talep, kalan: Math.round((kalan - tutar) * 100) / 100 } });
}

// ---------- Ortak sonuç işleme (dönüş, bildirim, panel sorgusu, yeni deneme öncesi, saatlik mutabakat, otomatik iptal öncesi) ----------
// Yalnız yeni sağlayıcı denemesi (d.s) olan kayıtlarda çalışır. Kayıt anahtarı üzerinden kilit alınır, kayıt YENİDEN okunur (K-3/K-4),
// sonuca göre bir kez yazılır, kilit silinir. tur: 'siparis' | 'tahsilat'. r: sonucDogrula/bildirim sonucu (testDenetle uygulanmış).
// sessiz: kontrol sonucu yazılmaz, red günlüğe yazılmaz (yalnız deneme "bitti" işaretlenir) — zamanlanmış işler ve panel sorgusu için.
// Dönüş: { sonuc: 'odendi'|'zaten'|'odenmis'|'mukerrer'|'kapali'|'kontrol'|'red'|'bekle'|'kilit'|'yok', x }
export async function sonucIsle(env, ctx, { tur, k, islemNo, S, r, origin, sessiz = false, ek = '' }) {
  if (!r || r.durum === 'bekle') return { sonuc: 'bekle' };
  const l = await kilitAl(env, k); if (!l) return { sonuc: 'kilit' };
  try {
    const tah = tur === 'tahsilat', x = await env.SIPARIS.get(k, 'json'), den = x && ((tah ? x.deneme : x.pos_deneme) || []).find((d) => d.id === islemNo && d.s === S.kod);
    if (!x || !den) return { sonuc: 'yok' };
    const simdi = new Date().toISOString(), yaz = () => env.SIPARIS.put(k, JSON.stringify(x));
    const log = (m) => { x.gecmis = [...(x.gecmis || []), tah ? { t: simdi, m: m + ek } : { t: simdi, m: m + ek, k: S.ad, tur: 'odeme' }]; };
    // Panel uyarısı: aynı işlem ve tür için bir kez yazılır
    const uyar = (tip, m) => { if ((x.pos_uyari || []).some((u) => u.tur === tip && u.islem === islemNo)) return false; x.pos_uyari = [...(x.pos_uyari || []), { tur: tip, islem: islemNo, saglayici: S.ad, kod: S.kod, mesaj: m, t: simdi }]; log(m); x.guncelleme = simdi; return true; };
    const od = odenmisIslem(tur, x);
    if (od) {
      if (od === islemNo) return { sonuc: 'zaten', x };
      if (r.durum === 'odendi') { // K-1: başka denemeyle ödenmiş kayıtta bu deneme de ödenmiş → mükerrer çekim, iade gerekli
        den.bitti = 'mukerrer';
        if (uyar('mukerrer', 'MÜKERRER ÖDEME – iade gerekli (' + islemNo + ', ' + S.ad + ')') && !tah) x.pos_son = { islem: islemNo, banka_kod: 'mukerrer', banka_mesaj: 'MÜKERRER ÖDEME – iade gerekli (' + islemNo + ', ' + S.ad + ')', sorgu: S.ad };
        await yaz(); return { sonuc: 'mukerrer', x };
      }
      if (r.durum === 'red' && !den.bitti) { den.bitti = 'red'; await yaz(); }
      return { sonuc: 'odenmis', x };
    }
    const acik = tah ? acikTahsilat(x) : acikSiparis(x);
    if (!acik) { // K-6: kapalı (iptal edilmiş/kapanmış) kayıt
      if (r.durum === 'odendi') {
        const m = (tah ? 'Ödeme bağlantısı kapalıyken' : 'Sipariş kapalıyken') + ' ödeme alındı – iade ya da yeniden açma kararı verin (' + islemNo + ', ' + S.ad + ')';
        den.bitti = 'kapali';
        if (uyar('kapali', m)) { if (tah) x.durum = 'kontrol'; else { x.odeme_durum = 'kontrol'; x.pos_son = { islem: islemNo, banka_kod: 'kapali', banka_mesaj: 'Sipariş kapalıyken ödeme alındı', sorgu: S.ad }; } }
        await yaz(); return { sonuc: 'kapali', x };
      }
      if (r.durum === 'kontrol' && !sessiz && uyar('kapali-kontrol', (tah ? 'Ödeme bağlantısı kapalıyken' : 'Sipariş kapalıyken') + ' doğrulanamayan ödeme dönüşü: ' + S.ad + ' panelinden kontrol edin (' + islemNo + ')')) await yaz();
      if (r.durum === 'red' && !den.bitti) { den.bitti = 'red'; await yaz(); }
      return { sonuc: 'kapali', x };
    }
    if (r.durum === 'odendi') {
      den.bitti = 'odendi';
      if (tah) { delete x.bekle_islem; tahsilatOdendi(x, islemNo, S, r, simdi, log); await yaz(); }
      else await siparisOdendi(env, ctx, x, islemNo, S, r, simdi, log, origin);
      return { sonuc: 'odendi', x };
    }
    if (r.durum === 'kontrol') {
      if (sessiz) return { sonuc: 'kontrol', x };
      const neden = r.test ? ' – TEST ödemesi, gerçek tahsilat değil' : '';
      if (tah) {
        if (x.durum === 'kontrol' && x.bekle_islem === islemNo) return { sonuc: 'kontrol', x };
        x.durum = 'kontrol'; x.bekle_islem = islemNo; // K-5: panel sorgusu, bildirim ya da mutabakat bu denemeyi tamamlayabilir
        log((r.bekle ? 'Ödeme onayı bekleniyor: ' + S.ad + ' sonucu bildirim ya da sorguyla tamamlanır' : (r.kaynak === 'bildirim' ? 'Ödeme bildirildi ama doğrulanamadı: ' : 'Ödeme doğrulanamadı: ') + S.ad + ' panelinden kontrol edin') + ' (' + islemNo + ')' + neden);
      } else {
        if (x.odeme_durum === 'kontrol' && x.pos_son && x.pos_son.islem === islemNo) return { sonuc: 'kontrol', x };
        x.odeme_durum = 'kontrol'; x.guncelleme = simdi; x.pos_son = { islem: islemNo, banka_kod: r.bankaKod || null, banka_mesaj: r.bankaMesaj || null, sorgu: r.sorgu || null };
        log((r.kaynak === 'bildirim' ? 'Kart ödemesi bildirildi ama doğrulanamadı: ' : 'Kart ödemesi doğrulanamadı: ') + S.ad + ' panelinden kontrol edin (' + islemNo + ')' + neden);
      }
      await yaz(); return { sonuc: 'kontrol', x };
    }
    // red (K-11: aynı deneme için bir kez yazılır)
    if (den.bitti === 'red') return { sonuc: 'red', x };
    den.bitti = 'red';
    if (tah) { if (x.durum === 'kontrol' && x.bekle_islem === islemNo) { x.durum = 'bekliyor'; delete x.bekle_islem; } }
    else {
      if (x.odeme_durum === 'kontrol' && x.pos_son && x.pos_son.islem === islemNo) delete x.odeme_durum; // bu denemenin "kontrol"ü sağlayıcı reddiyle kapandı
      if (x.odeme_durum !== 'kontrol') x.pos_son = { islem: islemNo, kod: r.kod || null, mesaj: r.mesaj || null, t: simdi };
    }
    if (!sessiz) log('Kart ödemesi başarısız: ' + (r.logMesaj || 'bilinmeyen'));
    await yaz(); return { sonuc: 'red', x };
  } finally { await kilitBirak(env, l); }
}

// K-7: saatlik mutabakat. Bildirimi olmayan (ya da bildirimi kaçan) sağlayıcılar için son 24 saatteki, 15 dakikadan eski, bitmemiş yeni
// sağlayıcı denemeleri (d.s) sağlayıcıya sorulur: ödendi → tamamlanır (mükerrer/kapalı kurallarıyla), red → deneme "bitti" işaretlenir,
// diğerleri kayda yazılmaz. Hız sınırı: bir çalıştırmada en çok `azami` sorgu. Ziraat denemeleri (s yok) hiç ele alınmaz.
export async function odemeMutabakat(env, ctx, { azami = 25 } = {}) {
  const ozet = { sorgu: 0, sonuclar: [] };
  if (!env || !env.SIPARIS) return ozet;
  try {
    const simdi = Date.now();
    for (const [onek, tur] of [['siparis:', 'siparis'], ['tahsilat:', 'tahsilat']]) {
      const ad = []; let c; do { const r = await env.SIPARIS.list({ prefix: onek, cursor: c }); ad.push(...r.keys.map((y) => y.name)); c = r.list_complete ? null : r.cursor; } while (c);
      for (const k of ad.filter((y) => /^(siparis|tahsilat):\d+$/.test(y)).slice(-400).reverse()) {
        if (ozet.sorgu >= azami) return ozet;
        const x = await env.SIPARIS.get(k, 'json'); if (!x) continue;
        const od = odenmisIslem(tur, x);
        for (const d of ((tur === 'tahsilat' ? x.deneme : x.pos_deneme) || []).slice().reverse()) {
          if (ozet.sorgu >= azami) return ozet;
          // "red" denemeler de 24 saat içinde yeniden sorulur: red kesin değildir (3D bitmeden gelen kimliksiz dönüş yazdırmış olabilir)
          if (!d.s || (d.bitti && d.bitti !== 'red') || d.id === od || !saglayici(d.s)) continue;
          const yas = simdi - Date.parse(d.t); if (!(yas >= 15 * 60e3 && yas <= 24 * 3600e3)) continue;
          ozet.sorgu++;
          let S, r; try { ({ S, r } = await sonucDogrula(env, { ip: '', port: '', origin: d.site || VARSAYILAN_SITE }, d.s, { islemNo: d.id, tutar: tur === 'tahsilat' ? x.tutar : x.toplam, govde: {}, sorgu: new URLSearchParams(), sakla: d.sakla || null })); } catch (e) { continue; }
          if (r.durum !== 'odendi' && r.durum !== 'red') continue;
          if (r.durum === 'red' && d.bitti === 'red') continue; // zaten red: yazılacak bir şey yok
          const s = await sonucIsle(env, ctx, { tur, k, islemNo: d.id, S, r: r.durum === 'odendi' ? { ...r, dogrulama: (r.dogrulama || 'sorgu') + '+mutabakat' } : r, origin: d.site || VARSAYILAN_SITE, sessiz: true, ek: ' (saatlik mutabakat)' });
          ozet.sonuclar.push({ k, islem: d.id, sonuc: s.sonuc });
        }
      }
    }
  } catch (e) {}
  return ozet;
}

// K-6: ödenmemiş kart siparişini otomatik iptalden önce (siparis-api.js odenmeyenKartIptal, YALNIZ yeni sağlayıcı denemesi olan
// siparişlerde) sağlayıcıya sorar. Ödenmişse tamamlanır ve iptal edilmez; sonuç belirsizse (kontrol/bekle/ağ) deneme 24 saatten
// yeniyse iptal ertelenir. → { iptal: true, o: <yeniden okunan sipariş> } ya da { iptal: false }
export async function odemeIptalOncesi(env, k, o) {
  const liste = (o.pos_deneme || []).filter((d) => d.s && (!d.bitti || d.bitti === 'red') && saglayici(d.s)).slice(-3).reverse(); // red de yeniden sorulur (K-11)
  for (const d of liste) {
    let S = null, r = { durum: 'kontrol' };
    try { ({ S, r } = await sonucDogrula(env, { ip: '', port: '', origin: d.site || VARSAYILAN_SITE }, d.s, { islemNo: d.id, tutar: o.toplam, govde: {}, sorgu: new URLSearchParams(), sakla: d.sakla || null })); } catch (e) {}
    if (S && r.durum === 'red' && d.bitti === 'red') continue;
    if (S && (r.durum === 'odendi' || r.durum === 'red')) {
      const s = await sonucIsle(env, null, { tur: 'siparis', k, islemNo: d.id, S, r: r.durum === 'odendi' ? { ...r, dogrulama: (r.dogrulama || 'sorgu') + '+iptal-oncesi' } : r, origin: d.site || VARSAYILAN_SITE, sessiz: true, ek: ' (otomatik iptal öncesi sorgu)' });
      if (s.sonuc === 'red') continue;
      return { iptal: false };
    }
    if (Date.now() - Date.parse(d.t) < 24 * 3600e3) return { iptal: false }; // sonuç belirsiz: 24 saat iptal edilmez
  }
  return { iptal: true, o: await env.SIPARIS.get(k, 'json') };
}
