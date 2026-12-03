// Kartla ödeme akışları: sipariş (/api/odeme/baslat → /odeme/sonuc), ödeme linki (/ode/…) ve özel tahsilat (/tahsil/…).
// Sağlayıcıya (banka / ödeme kuruluşu) özgü her şey ödeme katmanındadır: src/tohumexpress/odeme/ (sözleşme: docs/odeme/README.md).
// Kart bilgisi sunucumuza hiç gelmez: ya sağlayıcının sayfasında (3D Host, iFrame, yönlendirme) ya da ödeme sayfasından doğrudan
// sağlayıcının formuna (3D Pay) girilir. Akış:
//   1) Ödeme sayfası siparişi "kart" olarak oluşturur → POST /api/odeme/baslat { no } → katman seçili sağlayıcıyla başlatır
//      (yanıt: { tip:'form', gateway, inputs } | { tip:'iframe', url } | { tip:'yonlendir', url }); seçili sağlayıcı hata verirse yedeğe geçer.
//   2) Sağlayıcı müşteriyi /odeme/sonuc?n=<deneme>'ye döndürür; bildirim gönderen sağlayıcılar ayrıca POST /odeme/bildirim/<kod>'a yazar.
//   3) Tarayıcıdan gelen sonuca güvenilmez: adaptör imzayı doğrular ve sağlayıcıya sunucudan sorgu yapar; tutar eşleşince
//      sipariş "yeni" (ödendi) olur; e-posta ve SMS o anda gider.
// Ziraat Katılım ayarları KV "ayar:pos"ta kalır (canlı ayar korunur); seçim KV "odeme:altyapi".
import { epostaOlay } from './eposta.js';
import { dizinEkle, dizinIdler, dizinGecis } from './dizin.js';
import { dijitalTeslimKontrol } from './dijital.js';
import { olayYay } from './yetki-api.js';
import { siparisDisa } from './siparis-api.js';
import { sepetSiparis } from './sepet-terk.js';
import { teklifSatis } from './capraz.js';
import { olcumSatis } from './olcum.js';
import { smsSiparisSec, smsSiparisGonder, smsGonder } from './sms.js';
import { kartDurum, odemeBaslat, sonucDogrula, bildirimAl, bildirimTutarUyar, islemYap, katmanApi, baglam, guvenMetni, saglayici, ayarOku, acikMi, hazirMi, ayarBirlestir, kvAnahtari, VARSAYILAN, ODEME_ISTEMCI_JS } from './odeme/katman.js';
export { CERCEVE_KAYNAKLARI } from './odeme/katman.js'; // worker.js: ödeme çerçevesi içinde açılan dönüş sayfalarının CSP'si

const SITE = 'https://tohumexpress.com', MAGAZA = 'Tohum Express';
const temiz = (x) => String(x == null ? '' : x).replace(/[\u0000-\u001f<>]/g, '').trim();
const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Kartla ödeme durumu (diğer modüller: kartAcik(await posAyar(env))). Seçili ya da yedek sağlayıcı açıksa kart açıktır.
export async function posAyar(env) { return kartDurum(env); }
export const kartAcik = (d) => !!(d && d.kart);
// Siparişe özel ödeme anahtarı: yalnız siparişi oluşturan tarayıcı ödeme başlatabilir (sıralı sipariş numarasıyla başkası deneme hakkını tüketemesin)
export async function odemeAnahtari(env, no) {
  const gz = env.API_ANAHTARI || env.PANEL_SIFRE; if (!gz) throw new Error('Gizli anahtar (API_ANAHTARI ya da PANEL_SIFRE) tanımlı değil; imzalı bağlantılar üretilemez.'); // tahmin edilebilir sabit anahtar kullanılmaz
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode('odeme|' + gz), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return Array.from(new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(String(no)))).slice(0, 12), (b) => b.toString(16).padStart(2, '0')).join('');
}
// Sabit zamanlı karşılaştırma (imza/anahtar doğrulama)
export const esitMi = (a, b) => { a = String(a ?? ''); b = String(b ?? ''); if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; };
// Çakışmasız numara: KV'de atomik sayaç olmadığından rastgele numara seçilir, kayıt anahtarı boş mu bakılır,
// kısa ömürlü bir kilit anahtarına rastgele belirteç yazılıp geri okunur; yarışı kaybeden başka numarayla yeniden dener.
export async function benzersizNo(env, kayitOnEk, basamak = 7) {
  const alt = 10 ** (basamak - 1), ust = 10 ** basamak - 1;
  for (let i = 0; i < 8; i++) {
    const r = crypto.getRandomValues(new Uint32Array(1))[0], no = alt + (r % (ust - alt + 1));
    if (await env.SIPARIS.get(kayitOnEk + no)) continue;
    const kk = 'no-kilit:' + kayitOnEk + no, bel = crypto.randomUUID();
    if (await env.SIPARIS.get(kk)) continue;
    await env.SIPARIS.put(kk, bel, { expirationTtl: 3600 });
    if ((await env.SIPARIS.get(kk)) !== bel || (await env.SIPARIS.get(kayitOnEk + no))) continue;
    return no;
  }
  throw new Error('Benzersiz numara üretilemedi.');
}
const tutarStr = (n) => (Math.round((+n || 0) * 100) / 100).toFixed(2);
const yuv = (n) => Math.round((+n || 0) * 100) / 100;
// Aynı ödemenin bildirim ve dönüş sayfasıyla iki kez işlenmesine karşı kısa kilit (bildirim gönderen sağlayıcılarda)
async function kilit(env, ad) { const k = 'odeme-kilit:' + ad, b = crypto.randomUUID(); if (await env.SIPARIS.get(k)) return false; await env.SIPARIS.put(k, b, { expirationTtl: 120 }); return (await env.SIPARIS.get(k)) === b; }
// Sağlayıcıya giden müşteri bilgisi (yalnız istek içinde kullanılır; hiçbir yere yazılmaz)
const musteriBilgi = (o) => { const m = o.musteri || {}, t = o.teslimat || {}, f = o.fatura || {}; return { ad: m.ad || t.ad || '', eposta: m.eposta || '', tel: m.tel || t.tel || '', tckn: f.tckn || '', adres: { il: t.il || '', ilce: t.ilce || '', mahalle: t.mahalle || '', adres: t.adres || '', posta: t.posta_kodu || '' } }; };
const fizikselMi = (o) => !(o.dijital && (o.dijital.kalemler || []).length >= (o.kalemler || []).length);
const denemeKaydi = (kod, x) => (kod && kod !== VARSAYILAN ? { ...x, s: kod } : x); // eski kayıtlarda "s" yok → Ziraat
const formOku = async (req) => { const b = {}; if (req.method !== 'POST') return b; try { if (/json/.test(req.headers.get('content-type') || '')) { const v = await req.json(); for (const [x, y] of Object.entries(v || {})) b[x] = temiz(y).slice(0, 300); } else { const fd = await req.formData(); for (const [x, y] of fd) b[x] = temiz(y).slice(0, 300); } } catch (e) {} return b; };

// Ödeme sonucu sayfası (sağlayıcıdan dönüşte gösterilir). Başarıda sipariş özeti ve (üye değilse) tek şifreyle hesap oluşturma.
const tlS = (n) => (+n || 0).toLocaleString('tr-TR', { style: 'currency', currency: 'TRY' });
function sonucSayfasi(ok, no, mesaj, bekle, t, o, yenile) {
  const renk = ok ? '#1d6b34' : bekle ? '#b26a00' : '#b42318';
  const baslik = ok ? 'Siparişiniz alındı, teşekkür ederiz' : bekle ? 'Ödemeniz kontrol ediliyor' : 'Ödeme tamamlanamadı';
  const metin = ok ? `Kartla ödemeniz onaylandı. Sipariş numaranız <b>${esc(no)}</b>.${o && o.musteri && o.musteri.eposta ? ` Sipariş özetini <b>${esc(o.musteri.eposta)}</b> adresine gönderdik.` : ''} Siparişiniz hazırlanmaya başladığında ve kargoya verildiğinde size haber vereceğiz.`
    : bekle ? `Sipariş numaranız <b>${esc(no)}</b>. ${yenile ? 'Ödeme kuruluşundan onay bekleniyor; bu sayfa birkaç saniyede bir kendini yeniler.' : 'Bankadan onay bekleniyor; kontrol tamamlanınca size bilgi vereceğiz.'} Kartınızdan çekim yapıldıysa tekrar ödeme yapmayın.`
    : `${esc(mesaj || 'Ödeme bankanız tarafından onaylanmadı.')} Kartınızdan çekim yapılmadı. Bilgilerinizi kontrol edip tekrar deneyebilirsiniz.`;
  let ozet = '', hesap = '';
  if (ok && o) {
    const a = o.teslimat || {};
    ozet = `<div class="oz"><div class="oh"><span>Sipariş özeti</span><span>${(o.kalemler || []).reduce((x, y) => x + (+y.adet || 0), 0)} ürün</span></div>
${(o.kalemler || []).map((x) => `<div class="ki">${x.gorsel ? `<img src="${esc(x.gorsel)}" alt="" width="52" height="52">` : '<span class="ph"></span>'}<div class="kn"><b>${esc(x.ad)}</b><small>${x.adet} adet × ${tlS(x.birim)}${x.onsiparis ? ' · <b style="color:#4338ca">Ön sipariş · tahmini gönderim ' + esc(x.onsiparis.gonderim) + '</b>' : ''}</small></div><b class="kt">${tlS(x.birim * x.adet)}</b></div>`).join('')}
<div class="tr"><span>Ara toplam</span><span>${tlS(o.ara_toplam)}</span></div><div class="tr"><span>Kargo</span><span>${+o.kargo ? tlS(o.kargo) : 'Ücretsiz'}</span></div>${+o.indirim ? `<div class="tr"><span>İndirim</span><span>−${tlS(o.indirim)}</span></div>` : ''}${+o.puan_kullanilan ? `<div class="tr"><span>Mağaza puanı</span><span>−${tlS(o.puan_kullanilan)}</span></div>` : ''}<div class="tr tt"><span>Toplam</span><span>${tlS(o.toplam)}</span></div>
${+o.puan_kazanilacak ? `<div class="ad" style="background:#ecf7ef;border-color:#cfe8d6">Bu siparişle <b>${tlS(o.puan_kazanilacak)} mağaza puanı</b> kazanacaksınız. Puan, siparişiniz teslim edildiğinde hesabınıza tanımlanır ve bir sonraki siparişinizde kullanılabilir.</div>` : ''}${a.adres ? `<div class="ad"><span>Teslimat adresi</span><b>${esc(a.ad || '')}</b><br>${esc([a.mahalle, a.adres].filter(Boolean).join(' '))}<br>${esc([a.ilce, a.il].filter(Boolean).join(' / '))}</div>` : ''}</div>`;
    const m = o.musteri || {};
    if (m.eposta) hesap = `<div class="hs" id="hs" hidden><b class="hb">Hesap oluşturun, siparişinizi takip edin</b><p>Yalnız bir şifre belirleyin. Bu sipariş hesabınıza kaydedilir; kargo durumunu takip eder, sonraki siparişlerde adresinizi yeniden yazmazsınız, mağaza puanı kazanırsınız.</p>
<div class="hf"><div class="he">E-posta: <b>${esc(m.eposta)}</b></div><input type="password" id="hsS" placeholder="Şifre belirleyin (en az 8 karakter)" autocomplete="new-password">
<label class="hk"><input type="checkbox" id="hsK"><span><a href="/gizlilik-politikasi" target="_blank">Gizlilik Politikası</a>'nı ve KVKK aydınlatma metnini okudum; hesabımın oluşturulmasını kabul ediyorum.</span></label>
<p class="hh" id="hsH"></p><button type="button" id="hsG">Hesabımı oluştur</button></div></div>
<script>(function(){var V=${JSON.stringify({ ad: m.ad || '', eposta: m.eposta, tel: m.tel || '', no: o.no }).replace(/</g, '\\u003c')};var hs=document.getElementById('hs');
fetch('/api/uye/ben',{credentials:'same-origin'}).then(function(r){if(!r.ok)hs.hidden=false}).catch(function(){hs.hidden=false});
var H=function(x){var e=document.getElementById('hsH');e.textContent=x;e.style.display=x?'block':'none'};
document.getElementById('hsG').onclick=function(){H('');if(!document.getElementById('hsK').checked)return H('Devam etmek için onay kutusunu işaretleyin.');var s=document.getElementById('hsS').value;if(s.length<8)return H('Şifre en az 8 karakter olmalı.');var b=this;b.disabled=true;
fetch('/api/uye/kayit',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({ad:V.ad,eposta:V.eposta,tel:V.tel,sifre:s,kvkk:true,siparis_no:V.no})}).then(function(r){return r.json().catch(function(){return{}}).then(function(d){
if(r.status===409){hs.innerHTML='<b class="hb">Bu e-postayla zaten bir hesabınız var</b><p>Siparişinizi görmek için giriş yapın.</p><a class="a1" href="/giris?don=/hesabim">Giriş yap</a>';return}
if(!r.ok)throw new Error(d.hata||'Hesap oluşturulamadı.');hs.innerHTML='<b class="hb">✓ Hesabınız oluşturuldu</b><p>Siparişiniz hesabınıza kaydedildi. E-postanıza gelen doğrulama bağlantısına tıklamayı unutmayın.</p><a class="a1" href="/hesabim">Hesabıma git</a>'})}).catch(function(e){H(e.message);b.disabled=false})}})();</script>`;
    hesap += `<div id="tkSonra"></div><script src="/teklif.js"></script><script>window.teTeklifGoster&&teTeklifGoster('sonra',document.getElementById('tkSonra'),${JSON.stringify((o.kalemler || []).map((x) => String(x.anahtar || '').split('|')[0]).filter(Boolean)).replace(/</g, '\\u003c')},${+o.ara_toplam || 0})</script>`; // ödeme sonrası kampanya teklifi
  }
  return new Response(`<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">${yenile ? '<meta http-equiv="refresh" content="5">' : ''}<script>if(top!==self)try{top.location.href=location.href}catch(e){}</script><title>${baslik} | ${MAGAZA}</title><link rel="icon" href="/tohumexpress-foto/favicon-32.png">
<style>*{box-sizing:border-box}body{margin:0;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#f5f7f4;color:#17201a;padding:28px 16px}.k{max-width:620px;margin:0 auto;background:#fff;border-radius:22px;padding:30px 28px;box-shadow:0 20px 50px rgba(0,0,0,.07)}
.lg{display:block;text-align:center;margin:0 auto 18px}.lg img{height:40px}.top{text-align:center}.i{width:64px;height:64px;border-radius:50%;margin:0 auto 14px;display:grid;place-items:center;font-size:32px;font-weight:800;color:#fff;background:${renk}}
h1{font-size:24px;margin:0 0 8px;line-height:1.25}.top p{margin:0 auto;color:#4b5a50;line-height:1.6;max-width:500px}.bt{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:20px}
.a1,.a2{display:inline-flex;align-items:center;height:48px;padding:0 20px;border-radius:12px;font-weight:700;text-decoration:none}.a1{background:#1d6b34;color:#fff}.a2{border:1.5px solid #dfe5dc;color:#17201a}
.oz{margin-top:24px;border:1px solid #e3e9e0;border-radius:16px;padding:16px 18px}.oh{display:flex;justify-content:space-between;font-weight:700;margin-bottom:10px}.oh span+span{color:#6b7a70;font-weight:600;font-size:14px}
.ki{display:flex;gap:12px;align-items:center;padding:10px 0;border-top:1px solid #eef2ec}.ki img,.ph{width:52px;height:52px;border-radius:10px;object-fit:cover;background:#f1f4ef;flex:none}.kn{flex:1;min-width:0}.kn b{display:block;font-size:14.5px;line-height:1.35}.kn small{color:#6b7a70}.kt{font-size:14.5px;white-space:nowrap}
.tr{display:flex;justify-content:space-between;font-size:14.5px;padding:4px 0;color:#4b5a50}.tr:first-of-type{border-top:1px solid #eef2ec;margin-top:4px;padding-top:10px}.tt{font-size:17px;font-weight:800;color:#17201a;padding-top:8px}
.ad{margin-top:12px;padding-top:12px;border-top:1px solid #eef2ec;font-size:14px;line-height:1.55;color:#4b5a50}.ad span{display:block;font-size:12.5px;color:#6b7a70;margin-bottom:2px}.ad b{color:#17201a}
.hs{margin-top:20px;border:1.5px solid #1d6b34;border-radius:16px;padding:18px 20px;background:#f3f9f2}.hb{display:block;font-size:17px;margin-bottom:4px}.hs p{margin:0 0 12px;color:#4b5a50;font-size:14.5px;line-height:1.55}
.hf{display:grid;gap:10px}.he{font-size:14px}.hf input[type=password]{height:48px;border:1.5px solid #dfe5dc;border-radius:12px;padding:0 14px;font:inherit;font-size:15px}.hk{display:flex;gap:10px;align-items:flex-start;font-size:13.5px;line-height:1.5}.hk input{width:18px;height:18px;flex:none;margin-top:2px;accent-color:#1d6b34}.hk a{color:#1d6b34}
.hh{display:none;background:#fef3f2;border:1px solid #fecdca;color:#b42318;border-radius:10px;padding:9px 12px;font-size:14px;margin:0}#hsG{height:48px;border:0;border-radius:12px;background:#1d6b34;color:#fff;font-weight:700;font-size:15px;cursor:pointer}
@media(max-width:520px){.k{padding:24px 18px}h1{font-size:21px}}</style></head>
<body><div class="k"><a class="lg" href="/"><img src="/tohumexpress-foto/te-logo-menu.webp" alt="${MAGAZA}" onerror="this.parentNode.textContent='${MAGAZA}'"></a><div class="top"><div class="i">${ok ? '✓' : bekle ? '…' : '!'}</div><h1>${baslik}</h1><p>${metin}</p>
<div class="bt">${ok || bekle ? `<a class="a1" href="/">Alışverişe devam et</a><a class="a2" href="/hesabim#siparisler">Siparişlerim</a>` : `<a class="a1" href="/odeme?tekrar=${encodeURIComponent(no)}&t=${encodeURIComponent(t || '')}">Tekrar dene</a><a class="a2" href="/sepet">Sepete dön</a>`}</div></div>
${ozet}${hesap}</div>${ok ? '<script>try{localStorage.setItem("teSepet","[]");sessionStorage.setItem("teSepet","[]")}catch(e){}</script>' : ''}</body></html>`, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
}

// Sipariş kartla ödendi: kayıt, dijital teslim, olaylar, e-posta ve SMS (sonuç sayfası ve sunucu bildirimi ortak kullanır)
async function siparisOdendi(env, ctx, o, orderId, S, r, simdi, log) {
  const k = 'siparis:' + o.no;
  const linkle = (o.pos_deneme || []).some((d) => d.id === orderId && d.link) && o.odeme !== 'kart'; // ödeme linkiyle ödenen havale/manuel sipariş
  if (linkle) { o.odeme_once = o.odeme; o.odeme = 'kart'; }
  o.durum = 'yeni'; o.odeme_durum = 'odendi'; o.guncelleme = simdi;
  o.odeme_bilgi = { saglayici: S.ad, islem: orderId, onay: r.onay || null, ref: r.ref || null, kart: r.kart || null, taksit: +r.taksit || 0, dogrulama: r.dogrulama, tarih: simdi, ...(S.kod !== VARSAYILAN ? { saglayici_kod: S.kod } : {}) };
  log('Kartla ödeme alındı (onay ' + (('logOnay' in r ? r.logOnay : r.onay) || '-') + ')');
  const sm = smsSiparisSec(o, null);
  await env.SIPARIS.put(k, JSON.stringify(o));
  try { await dijitalTeslimKontrol(env, null, o); } catch (e) {} // kartla ödendi: dijital ürünler e-postayla teslim
  if (linkle) { log('Ödeme linkiyle kartla ödendi'); await env.SIPARIS.put(k, JSON.stringify(o)); const is2 = (async () => { try { await olayYay(env, ctx, 'order.paid', siparisDisa(o)); } catch (e) {} await epostaOlay(env, 'odeme_alindi', o); await epostaOlay(env, 'yeni_siparis', { ...o, not: 'Ödeme linkiyle kartla ödendi. ' + (o.not || '') }); })(); if (ctx && ctx.waitUntil) ctx.waitUntil(is2); else await is2; return; }
  const is = (async () => { try { await olayYay(env, ctx, 'order.created', siparisDisa(o)); } catch (e) {} try { await olcumSatis(env, o, 'https://tohumexpress.com'); } catch (e) {} await sepetSiparis(env, o.sid, (o.musteri || {}).eposta, o); await teklifSatis(env, o); await epostaOlay(env, 'musteri_siparis', o); await epostaOlay(env, 'yeni_siparis', o); await smsSiparisGonder(env, o, sm); })();
  if (ctx && ctx.waitUntil) ctx.waitUntil(is); else await is;
}

// Halka açık uçlar: /api/odeme/durum, /api/odeme/baslat, /odeme/sonuc, /odeme/bildirim/<sağlayıcı>
export async function odemeIstek(req, env, p, j, ctx) {
  if (p === '/api/odeme/durum') return j(await kartDurum(env)); // { kart, taksit:false, saglayici, ad, akis, kartAlani }
  if (p.startsWith('/odeme/bildirim/')) return odemeBildirim(req, env, p, ctx);
  if (p === '/api/odeme/istemci.js') return new Response(ODEME_ISTEMCI_JS, { headers: { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'public, max-age=300' } }); // ödeme sayfası: sağlayıcı akışı (form/iframe/yönlendirme)
  if (p === '/api/odeme/baslat' && req.method === 'POST') {
    if (!(await kartDurum(env)).kart) return j({ hata: 'Kartla ödeme şu an kapalı.' }, 409);
    let v; try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); }
    const no = parseInt(v.no, 10); const k = 'siparis:' + no, o = no ? await env.SIPARIS.get(k, 'json') : null;
    if (!o || (o.odeme !== 'kart' && !v.link) || !esitMi(String(v.t || ''), await odemeAnahtari(env, no))) return j({ hata: 'sipariş bulunamadı' }, 404); // v.link: panelden gönderilen ödeme linki (havale/manuel siparişte de kartla ödeme)
    if (o.durum !== 'odeme_bekleniyor') return j({ hata: 'Bu siparişin ödemesi zaten alınmış ya da sipariş kapanmış.' }, 409);
    if ((o.pos_deneme || []).length >= 8) return j({ hata: 'Çok fazla ödeme denemesi yapıldı. Lütfen bizi arayın.' }, 429);
    const orderId = no + 'T' + Date.now().toString(36).toUpperCase(), tutar = tutarStr(o.toplam);
    const site = new URL(req.url).origin, donus = site + '/odeme/sonuc?n=' + encodeURIComponent(orderId);
    let r; try { r = await odemeBaslat(env, baglam(req), { islemNo: orderId, tutar: +tutar, donus, kart: !!v.pay, musteri: musteriBilgi(o), aciklama: MAGAZA + ' sipariş ' + no, fiziksel: fizikselMi(o) }); }
    catch (e) { return j({ hata: (e && e.message) || 'Ödeme başlatılamadı.' }, 502); }
    o.pos_deneme = [...(o.pos_deneme || []), denemeKaydi(r.kod, { id: orderId, t: new Date().toISOString(), tutar, ...(v.link ? { link: true } : {}) })];
    await env.SIPARIS.put(k, JSON.stringify(o));
    return j({ ...r.yanit, saglayici: r.ad }); // form: kart alanları (3D Pay) tarayıcıda forma eklenip doğrudan sağlayıcıya gider; sunucumuza gelmez
  }
  if (p === '/odeme/sonuc') {
    const u = new URL(req.url), orderId = temiz(u.searchParams.get('n')).slice(0, 40), no = parseInt(orderId, 10);
    const banka = await formOku(req);
    const k = 'siparis:' + no, o = no ? await env.SIPARIS.get(k, 'json') : null, den = o && (o.pos_deneme || []).find((d) => d.id === orderId);
    if (!o || !den) return sonucSayfasi(false, no || '', 'Sipariş bulunamadı.');
    if (o.odeme_durum === 'odendi') { // sipariş özeti ve adres yalnız siparişi veren tarayıcıya (te_sip çerezi) gösterilir
      const iz = String((req.headers.get('cookie') || '').match(/(?:^|;\s*)te_sip=([^;]+)/)?.[1] || '').split(','), benim = iz.includes(no + '.' + (await odemeAnahtari(env, no)));
      return sonucSayfasi(true, no, '', false, '', benim ? o : null);
    }
    if (o.durum !== 'odeme_bekleniyor' || ['iade', 'iptal'].includes(o.odeme_durum)) return sonucSayfasi(false, no, 'Bu siparişin ödeme durumu değişmiş; lütfen bizimle iletişime geçin.'); // eski sonucun yeniden gönderilmesine karşı
    const { S, r } = await sonucDogrula(env, baglam(req), den.s, { islemNo: orderId, tutar: o.toplam, govde: banka, sorgu: u.searchParams }), simdi = new Date().toISOString();
    const log = (m) => { o.gecmis = [...(o.gecmis || []), { t: simdi, m, k: S.ad, tur: 'odeme' }]; };
    if (r.durum === 'odendi') {
      if (S.bildirim && !(await kilit(env, orderId))) return sonucSayfasi(false, no, '', true, '', null, true); // bildirim aynı anda işliyor
      await siparisOdendi(env, ctx, o, orderId, S, r, simdi, log);
      return Response.redirect(u.origin + '/odeme/sonuc?n=' + encodeURIComponent(orderId), 303); // sağlayıcının siteler arası POST'unda çerez gelmez; GET'te gelir
    }
    if (r.durum === 'bekle') return sonucSayfasi(false, no, '', true, '', null, true); // sağlayıcının bildirimi bekleniyor; durum değişmez
    if (r.durum === 'kontrol') { // sağlayıcı başarılı dedi ama sorguyla doğrulanamadı: elle kontrol
      o.odeme_durum = 'kontrol'; o.guncelleme = simdi; o.pos_son = { islem: orderId, banka_kod: r.bankaKod || null, banka_mesaj: r.bankaMesaj || null, sorgu: r.sorgu || null };
      log('Kart ödemesi doğrulanamadı: ' + (S.kod === VARSAYILAN ? 'banka' : S.ad) + ' raporundan kontrol edin (' + orderId + ')');
      await env.SIPARIS.put(k, JSON.stringify(o));
      return sonucSayfasi(false, no, '', true);
    }
    o.pos_son = { islem: orderId, kod: r.kod || null, mesaj: r.mesaj || null, t: simdi };
    log('Kart ödemesi başarısız: ' + (r.logMesaj || 'bilinmeyen'));
    await env.SIPARIS.put(k, JSON.stringify(o));
    return sonucSayfasi(false, no, r.musteriMesaji, false, await odemeAnahtari(env, no));
  }
  return null;
}

// Sağlayıcıdan sunucuya ödeme bildirimi (ör. PayTR Bildirim URL): POST /odeme/bildirim/<kod>
// İmza adaptörde doğrulanır; geçersizse reddedilir. Geçerliyse sağlayıcının beklediği yanıt (PayTR: "OK") döner.
async function odemeBildirim(req, env, p, ctx) {
  const kod = p.slice('/odeme/bildirim/'.length).replace(/[^a-z0-9-]/g, ''), metin = (t, s = 200) => new Response(t, { status: s, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
  if (req.method !== 'POST') return metin('method', 405);
  const x = await bildirimAl(env, baglam(req), kod, await formOku(req)); if (!x) return metin('not found', 404);
  const { S, r } = x; if (!r.gecerli) return metin(r.yanit || 'invalid', r.durumKodu || 400);
  const tamam = () => metin(r.yanit || 'OK'), islemNo = String(r.islemNo || '').slice(0, 40), simdi = new Date().toISOString();
  const th = islemNo.match(/^TH(\d+)T/);
  if (th) { await tahsilatBildirim(env, +th[1], islemNo, S, r, simdi); return tamam(); }
  const no = parseInt(islemNo, 10), k = 'siparis:' + no, o = no ? await env.SIPARIS.get(k, 'json') : null;
  const den = o && (o.pos_deneme || []).find((d) => d.id === islemNo && (d.s || VARSAYILAN) === S.kod);
  if (!o || !den || o.odeme_durum === 'odendi') return tamam(); // bize ait değil (ör. bağlantı testi) ya da zaten işlendi
  const log = (m) => { o.gecmis = [...(o.gecmis || []), { t: simdi, m, k: S.ad, tur: 'odeme' }]; };
  if (r.durum === 'odendi') {
    if (o.durum !== 'odeme_bekleniyor' || ['iade', 'iptal'].includes(o.odeme_durum) || !bildirimTutarUyar(S, r, o.toplam)) {
      o.odeme_durum = 'kontrol'; o.guncelleme = simdi; o.pos_son = { islem: islemNo, banka_kod: null, banka_mesaj: o.durum !== 'odeme_bekleniyor' ? 'Sipariş kapalıyken ödeme bildirimi geldi' : 'Bildirim tutarı uyuşmuyor', sorgu: null };
      log('Kart ödemesi bildirildi ama doğrulanamadı: ' + S.ad + ' panelinden kontrol edin (' + islemNo + ')'); await env.SIPARIS.put(k, JSON.stringify(o)); return tamam();
    }
    if (!(await kilit(env, islemNo))) return tamam();
    await siparisOdendi(env, ctx, o, islemNo, S, { onay: r.onay || null, ref: r.ref || islemNo, kart: r.kart || null, taksit: r.taksit || 0, dogrulama: 'bildirim' }, simdi, log);
    return tamam();
  }
  if (o.durum === 'odeme_bekleniyor' && o.odeme_durum !== 'kontrol') { o.pos_son = { islem: islemNo, kod: r.kod || null, mesaj: r.mesaj || null, t: simdi }; log('Kart ödemesi başarısız: ' + (r.kod ? r.kod + ' ' : '') + (r.mesaj || 'bilinmeyen')); await env.SIPARIS.put(k, JSON.stringify(o)); }
  return tamam();
}

// Panel: /pos/ayar GET|PUT (Ziraat, eski uç), /pos/altyapi… (ödeme altyapıları), /pos/sorgu POST { islem, saglayici? },
// /pos/iptal POST { no }, /pos/iade POST { no, tutar }, /pos/elle POST { no, tip, tutar }
// İptal, iade ve ayar değişikliği yalnız yönetim panelinden (oturumla) yapılır; API anahtarıyla yapılamaz.
export async function posApi(req, env, p, j, kim) {
  if (!p.startsWith('/pos/')) return null;
  if (req.method !== 'GET' && p !== '/pos/sorgu' && !(kim && kim.panel)) return j({ hata: 'Bu işlem yalnız yönetim panelinden yapılabilir.' }, 403);
  { const r = await katmanApi(req, env, p, j); if (r) return r; }
  if ((p === '/pos/iptal' || p === '/pos/iade') && req.method === 'POST') {
    let v; try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); }
    const no = parseInt(String(v.no || '').replace(/\D/g, ''), 10), k = 'siparis:' + no, o = no ? await env.SIPARIS.get(k, 'json') : null;
    if (!o || o.odeme !== 'kart' || o.odeme_durum !== 'odendi' || !o.odeme_bilgi) return j({ hata: 'Bu siparişte alınmış bir kart ödemesi yok.' }, 404);
    const iadeli = (o.pos_iade || []).reduce((s, x) => s + (+x.tutar || 0), 0), kalan = Math.round(((+o.toplam || 0) - iadeli) * 100) / 100;
    if (kalan <= 0) return j({ hata: 'Bu ödemenin tamamı zaten iade/iptal edilmiş.' }, 409);
    const iptal = p === '/pos/iptal', tutar = iptal ? kalan : Math.round((+String(v.tutar || '').replace(',', '.') || 0) * 100) / 100;
    if (iptal && iadeli > 0) return j({ hata: 'Kısmi iade yapılmış ödemede iptal yapılamaz; kalan tutarı iade edin.' }, 409);
    if (!iptal && !(tutar > 0 && tutar <= kalan)) return j({ hata: 'İade tutarı 0 ile ' + kalan.toFixed(2) + ' TL arasında olmalı.' }, 422);
    const s = await islemYap(env, baglam(req), o.odeme_bilgi.saglayici_kod || VARSAYILAN, iptal ? 'iptal' : 'iade', { islemNo: o.odeme_bilgi.islem, tutar, bilgi: o.odeme_bilgi }), simdi = new Date().toISOString();
    if (s.hazirDegil) return j({ hata: s.mesaj }, 412);
    o.gecmis = [...(o.gecmis || []), { t: simdi, m: (iptal ? 'Kart ödemesi iptal' : 'Kart iadesi ' + tutar.toFixed(2) + ' TL') + (s.ok ? ' yapıldı' : ' başarısız: ' + (s.mesaj || s.kod)) }];
    if (s.ok) { o.pos_iade = [...(o.pos_iade || []), { tip: iptal ? 'iptal' : 'iade', tutar, t: simdi, onay: s.onay || null }]; if (iptal || tutar >= kalan) o.odeme_durum = iptal ? 'iptal' : 'iade'; }
    o.guncelleme = simdi; await env.SIPARIS.put(k, JSON.stringify(o));
    if (!s.ok && s.elleYap) return j({ hata: s.elleYap, banka_panel: true }, 502);
    if (!s.ok) return j({ hata: (iptal ? 'İptal' : 'İade') + ' ' + (o.odeme_bilgi.saglayici || 'banka') + ' tarafında başarısız: ' + (s.mesaj || 'kod ' + s.kod) + (iptal && /batch|gün|V0/i.test(s.mesaj + s.kod) ? ' — gün sonu geçtiyse iade kullanın.' : '') }, 502);
    return j({ data: { tamam: true, tip: iptal ? 'iptal' : 'iade', tutar, kalan: Math.round((kalan - tutar) * 100) / 100 } });
  }
  if (p === '/pos/elle' && req.method === 'POST') { // sağlayıcı panelinden yapılmış iptal/iade siparişe işlenir; sağlayıcıya istek gitmez
    let v; try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); }
    const no = parseInt(String(v.no || '').replace(/\D/g, ''), 10), k = 'siparis:' + no, o = no ? await env.SIPARIS.get(k, 'json') : null;
    if (!o || o.odeme !== 'kart' || o.odeme_durum !== 'odendi' || !o.odeme_bilgi) return j({ hata: 'Bu siparişte alınmış bir kart ödemesi yok.' }, 404);
    const iadeli = (o.pos_iade || []).reduce((x, y) => x + (+y.tutar || 0), 0), kalan = Math.round(((+o.toplam || 0) - iadeli) * 100) / 100;
    const iptal = v.tip === 'iptal', tutar = iptal ? kalan : Math.round((+String(v.tutar || '').replace(',', '.') || 0) * 100) / 100;
    if (!(tutar > 0 && tutar <= kalan)) return j({ hata: 'Tutar 0 ile ' + kalan.toFixed(2) + ' TL arasında olmalı.' }, 422);
    const simdi = new Date().toISOString();
    o.pos_iade = [...(o.pos_iade || []), { tip: iptal ? 'iptal' : 'iade', tutar, t: simdi, onay: null, elle: true }]; if (iptal || tutar >= kalan) o.odeme_durum = iptal ? 'iptal' : 'iade';
    o.gecmis = [...(o.gecmis || []), { t: simdi, m: (iptal ? 'Kart ödemesi iptali' : 'Kart iadesi ' + tutar.toFixed(2) + ' TL') + ' banka panelinden yapıldı (elle işlendi)' }];
    o.guncelleme = simdi; await env.SIPARIS.put(k, JSON.stringify(o));
    return j({ data: { tamam: true, tip: iptal ? 'iptal' : 'iade', tutar, kalan: Math.round((kalan - tutar) * 100) / 100 } });
  }
  // Eski uç (Ziraat Katılım ayarı): panelin önceki sürümleri ve dış araçlar için korunur
  if (p === '/pos/ayar') {
    const S = saglayici(VARSAYILAN), a = await ayarOku(env, S);
    const disa = (x) => ({ formSifre: !!x.formSifre, aktif: !!x.aktif, mbr: x.mbr || '', isyeri: x.isyeri || '', kullanici: x.kullanici || '', sifre_var: !!x.sifre, anahtar_var: !!x.anahtar, hazir: hazirMi(S, x), acik: acikMi(S, x) });
    if (req.method === 'GET') return j({ data: disa(a) });
    if (req.method === 'PUT') {
      let v; try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); }
      let y; try { y = ayarBirlestir(S, a, v); } catch (e) { return j({ hata: e.durum ? 'Açmadan önce tüm bilgileri (API şifresi dahil) kaydedin.' : e.message }, 422); }
      await env.SIPARIS.put(kvAnahtari(S), JSON.stringify(y)); return j({ data: disa(y) });
    }
  }
  if (p === '/pos/sorgu' && req.method === 'POST') {
    let v; try { v = await req.json(); } catch (e) { v = {}; }
    const islem = temiz(v.islem).slice(0, 40); let kod = v.saglayici && saglayici(String(v.saglayici)) ? String(v.saglayici) : null;
    if (!kod) { const mt = islem.match(/^TH(\d+)T/), no = mt ? 0 : parseInt(islem, 10); const x = mt ? await env.SIPARIS.get('tahsilat:' + mt[1], 'json') : no ? await env.SIPARIS.get('siparis:' + no, 'json') : null;
      const d = x && (mt ? x.deneme : x.pos_deneme || []).find((y) => y.id === islem); kod = d ? d.s || VARSAYILAN : (await kartDurum(env)).saglayici || VARSAYILAN; }
    const s = await islemYap(env, baglam(req), kod, 'sorgu', { islemNo: islem });
    if (s.hazirDegil) return j({ hata: 'Önce ' + saglayici(kod).ad + ' bilgilerini kaydedin.' }, 412);
    return j({ data: { ...s, saglayici: saglayici(kod).ad } });
  }
  return null;
}

// ---------- Ödeme linki: panelden müşteriye gönderilen ya da panelde açılan kartla ödeme sayfası ----------
// /ode/<no>/<anahtar>: sipariş özeti + "Kartla öde" (bankanın 3D sayfası; kart bilgisi sunucumuza gelmez)
export async function odemeLinki(env, no, origin) { return (origin || SITE) + '/ode/' + no + '/' + (await odemeAnahtari(env, no)); }
export async function odemeLinkiSayfa(req, env, p) {
  const m = p.match(/^\/ode\/(\d{3,9})\/([a-f0-9]{24})$/); if (!m) return null;
  const hd = { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'no-referrer' };
  const no = +m[1], o = await env.SIPARIS.get('siparis:' + no, 'json'), ok = o && esitMi(m[2], await odemeAnahtari(env, no)), a = await posAyar(env);
  const tl = (n) => (+n || 0).toLocaleString('tr-TR', { style: 'currency', currency: 'TRY' });
  const kabuk = (ic) => `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Ödeme · ${MAGAZA}</title><style>body{margin:0;font:15px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#f4f6f3;color:#17201a}main{max-width:520px;margin:0 auto;padding:28px 16px 60px}.k{background:#fff;border:1px solid #e2e6e3;border-radius:16px;padding:20px}h1{font-size:21px;margin:0 0 4px}.alt{color:#5b6660;margin:0 0 16px;font-size:14px}table{width:100%;border-collapse:collapse;font-size:14px}td{padding:8px 0;border-top:1px solid #eef1ee;vertical-align:top}td:last-child{text-align:right;white-space:nowrap}.t td{font-weight:700;font-size:16px}button{width:100%;height:52px;border:0;border-radius:12px;background:#1f6b3a;color:#fff;font:inherit;font-weight:700;font-size:16px;cursor:pointer;margin-top:16px}button:disabled{opacity:.6}.g{display:flex;gap:8px;align-items:center;justify-content:center;color:#5b6660;font-size:12.5px;margin-top:12px}.h{color:#b42318;font-size:14px;margin-top:10px;min-height:18px}.ok{background:#eaf5ee;border:1px solid #bfe3c8;border-radius:12px;padding:14px;color:#1d6b34}</style></head><body><main><p style="font-weight:800;font-size:18px;margin:0 0 14px;color:#1f6b3a">${MAGAZA}</p><div class="k">${ic}</div></main></body></html>`;
  if (!ok) return new Response(kabuk('<h1>Bağlantı geçersiz</h1><p class="alt">Bu ödeme bağlantısı geçersiz. Lütfen bize ulaşın.</p>'), { status: 404, headers: hd });
  if (o.odeme_durum === 'odendi' || o.odeme_bilgi) return new Response(kabuk(`<h1>Ödeme alındı</h1><div class="ok">#${no} numaralı siparişinizin ödemesi alınmıştır. Teşekkür ederiz.</div>`), { headers: hd });
  if (o.durum !== 'odeme_bekleniyor') return new Response(kabuk(`<h1>Ödeme alınamıyor</h1><p class="alt">#${no} numaralı sipariş ödeme beklemiyor (iptal edilmiş ya da kapanmış olabilir). Lütfen bize ulaşın.</p>`), { headers: hd });
  if (!kartAcik(a)) return new Response(kabuk('<h1>Kartla ödeme şu an kapalı</h1><p class="alt">Lütfen daha sonra yeniden deneyin ya da bize ulaşın.</p>'), { headers: hd });
  const L = (o.kalemler || []).filter((x) => (x.iptal || 0) + (x.iade || 0) < x.adet);
  const ic = `<h1>Sipariş #${no} · ödeme</h1><p class="alt">${esc((o.musteri || {}).ad || '')} için hazırlanan siparişin tutarını kartla ödeyebilirsiniz.</p>
<table>${L.map((x) => `<tr><td>${x.adet - (x.iptal || 0) - (x.iade || 0)} × ${esc(x.ad)}${x.onsiparis ? `<br><span style="display:inline-block;margin-top:4px;background:#eef2ff;color:#3730a3;border:1px solid #c7d2fe;border-radius:6px;padding:2px 7px;font-size:12px;font-weight:700">Ön sipariş · tahmini gönderim ${esc(x.onsiparis.gonderim)}</span>` : ''}</td><td>${tl(x.birim * (x.adet - (x.iptal || 0) - (x.iade || 0)))}</td></tr>`).join('')}<tr><td>Kargo</td><td>${o.kargo ? tl(o.kargo) : 'Ücretsiz'}</td></tr>${o.indirim ? `<tr><td>İndirim</td><td>−${tl(o.indirim)}</td></tr>` : ''}<tr class="t"><td>Ödenecek tutar</td><td>${tl(o.toplam)}</td></tr></table>
<button type="button" id="b">Kartla öde · ${tl(o.toplam)}</button><div class="h" id="h"></div><div class="g"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>${esc(guvenMetni(a))}</div>
<script>${ODEME_ISTEMCI_JS}window.teOdIfrKapat=function(){document.getElementById('b').disabled=false};document.getElementById('b').onclick=function(){var b=this;b.disabled=true;document.getElementById('h').textContent='';fetch('/api/odeme/baslat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({no:${no},t:'${m[2]}',link:true})}).then(function(r){return r.json()}).then(function(d){if(!d.tip&&!d.gateway){b.disabled=false;document.getElementById('h').textContent=d.hata||'Ödeme başlatılamadı.';return}window.teOdemeGit(d,null)}).catch(function(){b.disabled=false;document.getElementById('h').textContent='Bağlantı sorunu; tekrar deneyin.'})};</script>`;
  return new Response(kabuk(ic), { headers: hd });
}
// Panel: POST /orders/<no>/payment-link { gonder: 'eposta'|'sms'|null } → { url }
export async function odemeLinkiApi(req, env, p, j) {
  const m = p.match(/^\/orders\/(\d+)\/payment-link$/); if (!m) return null; if (req.method !== 'POST') return j({ hata: 'yöntem' }, 405);
  let v = {}; try { v = JSON.parse((await req.text()) || '{}'); } catch (e) {}
  const no = +m[1], k = 'siparis:' + no, o = await env.SIPARIS.get(k, 'json'); if (!o) return j({ hata: 'Sipariş bulunamadı.' }, 404);
  if (o.durum !== 'odeme_bekleniyor' || o.odeme_bilgi) return j({ hata: 'Bu sipariş ödeme beklemiyor.' }, 409);
  if (!kartAcik(await posAyar(env))) return j({ hata: 'Kartla ödeme kapalı; önce Ayarlar › Ödeme › Ödeme altyapıları’ndan kartla ödemeyi açın.' }, 409);
  const url = await odemeLinki(env, no, new URL(req.url).origin.replace(/^http:\/\/localhost:\d+/, (x) => x)); let gitti = null;
  if (v.gonder === 'eposta') { if (!(o.musteri || {}).eposta) return j({ hata: 'Siparişte müşterinin e-posta adresi yok.' }, 422); await epostaOlay(env, 'odeme_linki', { ...o, link: url }); gitti = 'e-posta'; }
  if (v.gonder === 'sms') { const r = await smsGonder(env, (o.musteri || {}).tel, `${MAGAZA}: #${no} numaralı siparişinizin ödemesini kartla yapabilirsiniz: ${url}`, 'odeme_linki'); if (!r.ok) return j({ hata: 'SMS gönderilemedi: ' + (r.hata || '') }, 502); gitti = 'SMS'; }
  if (gitti || v.gonder === 'kopya') { o.gecmis = [...(o.gecmis || []), { t: new Date().toISOString(), m: 'Ödeme linki ' + (gitti ? gitti + ' ile gönderildi' : 'oluşturuldu'), k: 'Panel' }]; await env.SIPARIS.put(k, JSON.stringify(o)); }
  return j({ data: { url, gonderildi: gitti } });
}

// ---------- Özel tahsilat: siparişe bağlı olmayan, serbest tutarlı kartla çekim (Siparişler › Özel tahsilat) ----------
// KV "tahsilat:<id>" { id, tutar, aciklama, ad, eposta, tel, durum: bekliyor|odendi|kontrol|iptal, t, deneme:[{id,t}], odeme_bilgi, gecmis }, "tahsilat-say", "tahsilat-liste" [id, …]
// Müşteri sayfası /tahsil/<id>/<anahtar>; ödeme seçili sağlayıcının güvenli sayfasında (tek çekim); sonuç /tahsilat/sonuc, sağlayıcıya sorguyla doğrulanır.
const thAnahtar = (env, id) => odemeAnahtari(env, 'tahsil-' + id);
const thTl = (n) => (+n || 0).toLocaleString('tr-TR', { style: 'currency', currency: 'TRY' });
const thKabuk = (ic) => `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><script>if(top!==self)try{top.location.href=location.href}catch(e){}</script><title>Ödeme · ${MAGAZA}</title><style>body{margin:0;font:15px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#f4f6f3;color:#17201a}main{max-width:480px;margin:0 auto;padding:28px 16px 60px}.k{background:#fff;border:1px solid #e2e6e3;border-radius:16px;padding:22px}h1{font-size:21px;margin:0 0 6px}.alt{color:#5b6660;margin:0 0 16px;font-size:14px}.t{font-size:32px;font-weight:800;margin:6px 0 18px;font-variant-numeric:tabular-nums}.a{background:#f6f8f6;border-radius:10px;padding:10px 12px;margin:0 0 16px;font-size:14px;white-space:pre-line}button{width:100%;height:52px;border:0;border-radius:12px;background:#1f6b3a;color:#fff;font-weight:700;font-size:16px;cursor:pointer}button:disabled{opacity:.6}.h{color:#b42318;font-size:14px;margin-top:10px}.g{display:flex;gap:6px;align-items:center;color:#5b6660;font-size:12.5px;margin-top:14px}.ok{background:#ecfdf3;border:1px solid #abefc6;color:#067647;border-radius:12px;padding:14px}.mg{font-weight:700;color:#1f6b3a;margin:0 0 14px;font-size:17px}</style></head><body><main><p class="mg">${MAGAZA}</p><div class="k">${ic}</div></main></body></html>`;
const thHd = { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'no-referrer' };
export async function tahsilatLinki(env, id, origin) { return (origin || SITE) + '/tahsil/' + id + '/' + (await thAnahtar(env, id)); }
// Başka modüllerin (Fiyat teklifleri) serbest tutarlı tahsilat linki oluşturması; kayıt biçimi /collections ile aynı. { id, url } ya da { hata }
export async function tahsilatOlustur(env, { tutar, aciklama = '', ad = '', eposta = '', tel = '', ref = null }, origin) {
  tutar = Math.round((+tutar || 0) * 100) / 100; if (!(tutar >= 1 && tutar <= 1000000)) return { hata: 'Tutar 1 TL ile 1.000.000 TL arasında olmalı.' };
  if (!kartAcik(await posAyar(env))) return { hata: 'Kartla ödeme kapalı (Ayarlar › Ödeme › Ödeme altyapıları).' };
  const id = await benzersizNo(env, 'tahsilat:', 7); // sıralı sayaç eşzamanlı isteklerde çakışıyordu
  const t = new Date().toISOString(), x = { id, tutar, aciklama: temiz(aciklama).slice(0, 500), ad: temiz(ad).slice(0, 120), eposta: temiz(eposta).slice(0, 160), tel: temiz(tel).slice(0, 20), durum: 'bekliyor', t, ref: ref || undefined, gecmis: [{ t, m: 'Oluşturuldu' + (ref ? ' (' + temiz(ref).slice(0, 60) + ')' : '') }] };
  await env.SIPARIS.put('tahsilat:' + id, JSON.stringify(x)); await dizinEkle(env, 'tahsilat-i:', id, x.t);
  return { id, url: await tahsilatLinki(env, id, origin) };
}
// beklenen { ref, tutar } verilirse tahsilat kaydı ona ait değilse (başka teklifin/ödemenin kaydı) durum döndürülmez
export async function tahsilatDurum(env, id, beklenen = null) { const x = id ? await env.SIPARIS.get('tahsilat:' + id, 'json') : null; if (!x) return null;
  if (beklenen && (x.ref !== beklenen.ref || (beklenen.tutar != null && Math.abs((+x.tutar || 0) - (+beklenen.tutar || 0)) >= 0.01))) return null; return x.durum; }

// Bekleyen tahsilatı kapatır (ör. teklif için yeni ödeme linki oluşturulunca eskisi ödenemesin)
export async function tahsilatKapat(env, id, neden = 'Link kapatıldı') { const k = 'tahsilat:' + id, x = id ? await env.SIPARIS.get(k, 'json') : null; if (!x || x.durum !== 'bekliyor') return false; x.durum = 'iptal'; x.gecmis = [...(x.gecmis || []), { t: new Date().toISOString(), m: String(neden).slice(0, 200) }]; await env.SIPARIS.put(k, JSON.stringify(x)); return true; }
export async function tahsilatIstek(req, env, p, j) {
  let m = p.match(/^\/tahsil\/(\d{3,9})\/([a-f0-9]{24})$/);
  if (m) {
    const id = +m[1], x = await env.SIPARIS.get('tahsilat:' + id, 'json'), a = await posAyar(env);
    if (!x || !esitMi(m[2], await thAnahtar(env, id))) return new Response(thKabuk('<h1>Bağlantı geçersiz</h1><p class="alt">Bu ödeme bağlantısı geçersiz. Lütfen bize ulaşın.</p>'), { status: 404, headers: thHd });
    if (x.durum === 'odendi') return new Response(thKabuk(`<h1>Ödeme alındı</h1><div class="ok">${thTl(x.tutar)} tutarındaki ödemeniz alınmıştır. Teşekkür ederiz.</div>`), { headers: thHd });
    if (x.durum === 'kontrol') return new Response(thKabuk('<h1>Ödemeniz kontrol ediliyor</h1><p class="alt">Bankadan onay bekleniyor. Kartınızdan çekim yapıldıysa tekrar ödeme yapmayın.</p>'), { headers: thHd });
    if (x.durum !== 'bekliyor') return new Response(thKabuk('<h1>Ödeme alınamıyor</h1><p class="alt">Bu ödeme bağlantısı kapatılmış. Lütfen bize ulaşın.</p>'), { headers: thHd });
    if (!kartAcik(a)) return new Response(thKabuk('<h1>Kartla ödeme şu an kapalı</h1><p class="alt">Lütfen daha sonra yeniden deneyin ya da bize ulaşın.</p>'), { headers: thHd });
    const ic = `<h1>Ödeme</h1>${x.ad ? `<p class="alt">${esc(x.ad)}</p>` : ''}<div class="t">${thTl(x.tutar)}</div>${x.aciklama ? `<div class="a">${esc(x.aciklama)}</div>` : ''}
<button type="button" id="b">Kartla öde · ${thTl(x.tutar)}</button><div class="h" id="h"></div><div class="g"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>${esc(guvenMetni(a))}</div>
<script>${ODEME_ISTEMCI_JS}window.teOdIfrKapat=function(){document.getElementById('b').disabled=false};document.getElementById('b').onclick=function(){var b=this;b.disabled=true;document.getElementById('h').textContent='';fetch('/api/tahsilat/baslat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:${id},t:'${m[2]}'})}).then(function(r){return r.json()}).then(function(d){if(!d.tip&&!d.gateway){b.disabled=false;document.getElementById('h').textContent=d.hata||'Ödeme başlatılamadı.';return}window.teOdemeGit(d,null)}).catch(function(){b.disabled=false;document.getElementById('h').textContent='Bağlantı sorunu; tekrar deneyin.'})}</script>`;
    return new Response(thKabuk(ic), { headers: thHd });
  }
  if (p === '/api/tahsilat/baslat' && req.method === 'POST') {
    if (!(await kartDurum(env)).kart) return j({ hata: 'Kartla ödeme şu an kapalı.' }, 409);
    let v; try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); }
    const id = parseInt(v.id, 10), k = 'tahsilat:' + id, x = id ? await env.SIPARIS.get(k, 'json') : null;
    if (!x || !esitMi(String(v.t || ''), await thAnahtar(env, id))) return j({ hata: 'Ödeme bulunamadı.' }, 404);
    if (x.durum !== 'bekliyor') return j({ hata: 'Bu ödeme zaten alınmış ya da kapatılmış.' }, 409);
    if ((x.deneme || []).length >= 10) return j({ hata: 'Çok fazla ödeme denemesi yapıldı. Lütfen bizi arayın.' }, 429);
    const orderId = 'TH' + id + 'T' + Date.now().toString(36).toUpperCase(), tutar = tutarStr(x.tutar), donus = new URL(req.url).origin + '/tahsilat/sonuc?n=' + encodeURIComponent(orderId);
    let r; try { r = await odemeBaslat(env, baglam(req), { islemNo: orderId, tutar: +tutar, donus, kart: !!v.pay, musteri: { ad: x.ad || '', eposta: x.eposta || '', tel: x.tel || '', adres: {} }, aciklama: x.aciklama ? String(x.aciklama).slice(0, 90) : MAGAZA + ' ödeme ' + id, fiziksel: false }); } // v.pay: kart panelde girilir, kart alanları tarayıcıdan doğrudan sağlayıcıya gider
    catch (e) { return j({ hata: (e && e.message) || 'Ödeme başlatılamadı.' }, 502); }
    x.deneme = [...(x.deneme || []), denemeKaydi(r.kod, { id: orderId, t: new Date().toISOString() })]; await env.SIPARIS.put(k, JSON.stringify(x));
    return j({ ...r.yanit, saglayici: r.ad });
  }
  if (p === '/tahsilat/sonuc') {
    const u = new URL(req.url), orderId = temiz(u.searchParams.get('n')).slice(0, 40), mm = orderId.match(/^TH(\d+)T/), id = mm ? +mm[1] : 0, k = 'tahsilat:' + id;
    const banka = await formOku(req);
    const x = id ? await env.SIPARIS.get(k, 'json') : null, sayfa = (h, s = 200, yenile) => new Response(thKabuk(h).replace('<title>', yenile ? '<meta http-equiv="refresh" content="5"><title>' : '<title>'), { status: s, headers: thHd });
    const den = x && (x.deneme || []).find((d) => d.id === orderId);
    if (!x || !den) return sayfa('<h1>Ödeme bulunamadı</h1>', 404);
    if (x.durum === 'odendi') return sayfa(`<h1>Ödeme alındı</h1><div class="ok">${thTl(x.tutar)} tutarındaki ödemeniz alınmıştır. Teşekkür ederiz.</div>`);
    if (x.durum !== 'bekliyor') return sayfa('<h1>Ödeme durumu değişmiş</h1><p class="alt">Lütfen bizimle iletişime geçin.</p>');
    const { S, r } = await sonucDogrula(env, baglam(req), den.s, { islemNo: orderId, tutar: x.tutar, govde: banka, sorgu: u.searchParams }), simdi = new Date().toISOString();
    const log = (m2) => { x.gecmis = [...(x.gecmis || []), { t: simdi, m: m2 }]; };
    const bekle = () => sayfa('<h1>Ödemeniz kontrol ediliyor</h1><p class="alt">Onay bekleniyor; bu sayfa birkaç saniyede bir kendini yeniler. Kartınızdan çekim yapıldıysa tekrar ödeme yapmayın.</p>', 200, true);
    if (r.durum === 'odendi') {
      if (S.bildirim && !(await kilit(env, orderId))) return bekle();
      tahsilatOdendi(x, orderId, S, r, simdi, log); await env.SIPARIS.put(k, JSON.stringify(x));
      return Response.redirect(u.origin + '/tahsilat/sonuc?n=' + encodeURIComponent(orderId), 303);
    }
    if (r.durum === 'bekle') return bekle();
    if (r.durum === 'kontrol') { x.durum = 'kontrol'; log('Ödeme doğrulanamadı: ' + (S.kod === VARSAYILAN ? 'banka' : S.ad) + ' raporundan kontrol edin (' + orderId + ')'); await env.SIPARIS.put(k, JSON.stringify(x)); return sayfa('<h1>Ödemeniz kontrol ediliyor</h1><p class="alt">Bankadan onay bekleniyor. Kartınızdan çekim yapıldıysa tekrar ödeme yapmayın.</p>'); }
    log('Kart ödemesi başarısız: ' + (r.logMesaj || 'bilinmeyen')); await env.SIPARIS.put(k, JSON.stringify(x));
    return sayfa(`<h1>Ödeme tamamlanamadı</h1><p class="alt">${esc(r.musteriMesaji || 'Ödeme bankanız tarafından onaylanmadı.')} Kartınızdan çekim yapılmadı.</p><a href="/tahsil/${id}/${await thAnahtar(env, id)}" style="display:block;text-align:center;margin-top:14px;color:#1f6b3a;font-weight:700">Tekrar dene</a>`);
  }
  return null;
}

// Özel tahsilat kartla ödendi (sonuç sayfası ve sunucu bildirimi ortak)
function tahsilatOdendi(x, orderId, S, r, simdi, log) {
  x.durum = 'odendi'; x.odeme_bilgi = { islem: orderId, onay: r.onay || null, ref: r.ref || null, kart: r.kart || null, dogrulama: r.dogrulama, tarih: simdi, ...(S.kod !== VARSAYILAN ? { saglayici: S.ad, saglayici_kod: S.kod } : {}) };
  log('Kartla ödeme alındı (onay ' + (x.odeme_bilgi.onay || '-') + ')');
}
async function tahsilatBildirim(env, id, islemNo, S, r, simdi) {
  const k = 'tahsilat:' + id, x = await env.SIPARIS.get(k, 'json'), den = x && (x.deneme || []).find((d) => d.id === islemNo && (d.s || VARSAYILAN) === S.kod);
  if (!x || !den || x.durum === 'odendi') return;
  const log = (m) => { x.gecmis = [...(x.gecmis || []), { t: simdi, m }]; };
  if (r.durum === 'odendi') {
    if (x.durum !== 'bekliyor' || !bildirimTutarUyar(S, r, x.tutar)) { x.durum = 'kontrol'; log('Ödeme bildirildi ama doğrulanamadı: ' + S.ad + ' panelinden kontrol edin (' + islemNo + ')'); await env.SIPARIS.put(k, JSON.stringify(x)); return; }
    if (!(await kilit(env, islemNo))) return;
    tahsilatOdendi(x, islemNo, S, { onay: r.onay || null, ref: r.ref || islemNo, kart: r.kart || null, dogrulama: 'bildirim' }, simdi, log); await env.SIPARIS.put(k, JSON.stringify(x)); return;
  }
  if (x.durum === 'bekliyor') { log('Kart ödemesi başarısız: ' + (r.kod ? r.kod + ' ' : '') + (r.mesaj || 'bilinmeyen')); await env.SIPARIS.put(k, JSON.stringify(x)); }
}

// Panel: GET /collections, POST /collections {tutar, aciklama?, ad?, eposta?, tel?, gonder?}, POST /collections/<id>/send {gonder}, POST /collections/<id>/cancel, POST /collections/<id>/paid (elle ödendi işaretle — "kontrol" durumunda)
export async function tahsilatApi(req, env, p, j) {
  if (!/^\/collections(\/|$)/.test(p)) return null;
  const origin = new URL(req.url).origin, oku = async () => { try { return JSON.parse((await req.text()) || '{}'); } catch (e) { return {}; } };
  const disa = async (x) => ({ ...x, deneme: undefined, deneme_sayi: (x.deneme || []).length, url: await tahsilatLinki(env, x.id, origin) });
  const gonder = async (x, g) => { if (g === 'eposta') { if (!x.eposta) return 'E-posta adresi yazılmamış.'; await epostaOlay(env, 'tahsilat_linki', { ...x, musteri: { ad: x.ad || '', eposta: x.eposta }, link: await tahsilatLinki(env, x.id, origin) }); return null; }
    if (g === 'sms') { if (!x.tel) return 'Telefon numarası yazılmamış.'; const r = await smsGonder(env, x.tel, `${MAGAZA}: ${thTl(x.tutar)} tutarındaki ödemenizi kartla yapabilirsiniz: ${await tahsilatLinki(env, x.id, origin)}`, 'odeme_linki'); return r.ok ? null : 'SMS gönderilemedi: ' + (r.hata || ''); } return null; };
  if (p === '/collections' && req.method === 'GET') { try { await dizinGecis(env, 'tahsilat-i:', 'tahsilat-liste', async (id) => ((await env.SIPARIS.get('tahsilat:' + id, 'json')) || {}).t); } catch (e) {} const L = [...new Set(await dizinIdler(env, 'tahsilat-i:', 200))]; const X = (await Promise.all(L.map((id) => env.SIPARIS.get('tahsilat:' + id, 'json')))).filter(Boolean); return j({ data: await Promise.all(X.map(disa)), pos: kartAcik(await posAyar(env)) }); }
  if (p === '/collections' && req.method === 'POST') {
    const v = await oku(), tutar = Math.round(parseFloat(String(v.tutar || '').replace(/\./g, '').replace(',', '.')) * 100) / 100;
    if (!(tutar >= 1 && tutar <= 1000000)) return j({ hata: 'Tutarı yazın (en az 1 TL).' }, 422);
    if (!kartAcik(await posAyar(env))) return j({ hata: 'Kartla ödeme kapalı; önce Ayarlar › Ödeme › Ödeme altyapıları’ndan kartla ödemeyi açın.' }, 409);
    const id = await benzersizNo(env, 'tahsilat:', 7);
    const x = { id, tutar, aciklama: temiz(v.aciklama).slice(0, 500), ad: temiz(v.ad).slice(0, 120), eposta: temiz(v.eposta).slice(0, 160), tel: temiz(v.tel).slice(0, 20), durum: 'bekliyor', t: new Date().toISOString(), gecmis: [{ t: new Date().toISOString(), m: 'Oluşturuldu' }] };
    await env.SIPARIS.put('tahsilat:' + id, JSON.stringify(x)); await dizinEkle(env, 'tahsilat-i:', id, x.t);
    const h = v.gonder ? await gonder(x, v.gonder) : null; if (v.gonder && !h) { x.gecmis.push({ t: new Date().toISOString(), m: 'Link ' + (v.gonder === 'sms' ? 'SMS' : 'e-posta') + ' ile gönderildi' }); await env.SIPARIS.put('tahsilat:' + id, JSON.stringify(x)); }
    return j({ data: { ...(await disa(x)), uyari: h || undefined } }, 201);
  }
  const m = p.match(/^\/collections\/(\d+)\/(send|cancel|paid)$/); if (!m || req.method !== 'POST') return j({ hata: 'uç nokta bulunamadı' }, 404);
  const k = 'tahsilat:' + m[1], x = await env.SIPARIS.get(k, 'json'); if (!x) return j({ hata: 'Tahsilat bulunamadı.' }, 404);
  if (m[2] === 'send') { if (x.durum !== 'bekliyor') return j({ hata: 'Bu tahsilat ödeme beklemiyor.' }, 409); const v = await oku(), h = await gonder(x, v.gonder); if (h) return j({ hata: h }, 422); x.gecmis.push({ t: new Date().toISOString(), m: 'Link ' + (v.gonder === 'sms' ? 'SMS' : 'e-posta') + ' ile gönderildi' }); }
  if (m[2] === 'cancel') { if (x.durum !== 'bekliyor') return j({ hata: 'Yalnız ödeme bekleyen tahsilat kapatılabilir.' }, 409); x.durum = 'iptal'; x.gecmis.push({ t: new Date().toISOString(), m: 'Link kapatıldı' }); }
  if (m[2] === 'paid') { if (x.durum !== 'kontrol') return j({ hata: 'Yalnız kontrol bekleyen tahsilat elle onaylanabilir.' }, 409); x.durum = 'odendi'; x.gecmis.push({ t: new Date().toISOString(), m: 'Banka raporuna göre elle ödendi işaretlendi' }); }
  await env.SIPARIS.put(k, JSON.stringify(x)); return j({ data: await disa(x) });
}
