// Ziraat Katılım sanal POS (PayFor altyapısı) — 3D Host: kart bilgisi bankanın ortak ödeme sayfasında girilir,
// sitemizde kart verisi hiç bulunmaz. Akış:
//   1) Ödeme sayfası siparişi "kart" olarak oluşturur → POST /api/odeme/baslat { no } → banka formu (3DHost.aspx) döner, tarayıcı gönderir
//   2) Banka sonucu OkUrl / FailUrl'e (POST /odeme/sonuc?n=<deneme>) gönderir
//   3) Sonuç tarayıcıdan geldiği için ona güvenilmez: sunucu bankaya Sipariş Sorgulama (XMLGate, OrderInquiry) yapar,
//      tutar ve onay kodu doğrulanınca sipariş "yeni" (ödendi) olur; e-posta ve SMS o anda gider.
// Ayar KV "ayar:pos": { aktif, mbr, isyeri, kullanici, sifre, anahtar, taksit } — şifre ve anahtar panelde bir daha gösterilmez.
// Yanıt imzası: base64(sha1(MerchantID + MerchantPass + OrderId + AuthCode + ProcReturnCode + ResponseRnd)).
// Hash (dokümana göre): base64(sha1(MbrId + OrderId + PurchAmount + OkUrl + FailUrl + TxnType + InstallmentCount + Rnd + MerchantPass))
import { epostaOlay } from './eposta.js';
import { dizinEkle, dizinIdler, dizinGecis } from './dizin.js';
import { dijitalTeslimKontrol } from './dijital.js';
import { olayYay } from './yetki-api.js';
import { girisDenemesi } from './canli.js';
import { siparisDisa } from './siparis-api.js';
import { sepetSiparis } from './sepet-terk.js';
import { teklifSatis } from './capraz.js';
import { olcumSatis } from './olcum.js';
import { smsSiparisSec, smsSiparisGonder, smsGonder } from './sms.js';

const AYAR = 'ayar:pos', SITE = 'https://tohumexpress.com', MAGAZA = 'Tohum Express';
const GW = { pay: 'https://vpos.ziraatkatilim.com.tr/MPI/Default.aspx', host: 'https://vpos.ziraatkatilim.com.tr/MPI/3DHost.aspx', api: 'https://vpos.ziraatkatilim.com.tr/Mpi/XMLGate.aspx' };
const temiz = (x) => String(x == null ? '' : x).replace(/[\u0000-\u001f<>]/g, '').trim();
const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export async function posAyar(env) { return (env && env.SIPARIS && (await env.SIPARIS.get(AYAR, 'json'))) || {}; }
const hazir = (a) => !!(a.mbr && a.isyeri && a.kullanici && a.sifre && a.anahtar);
export const kartAcik = (a) => !!(a.aktif && hazir(a));
const disa = (a) => ({ formSifre: !!a.formSifre, aktif: !!a.aktif, mbr: a.mbr || '', isyeri: a.isyeri || '', kullanici: a.kullanici || '', sifre_var: !!a.sifre, anahtar_var: !!a.anahtar, hazir: hazir(a), acik: kartAcik(a) });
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

async function sha1b64(s) { const h = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(s)); return btoa(String.fromCharCode(...new Uint8Array(h))); }
const rnd = () => String(Date.now()) + Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => String(b % 10)).join(''); // alan tablosunda Rnd sayısal
const xmlAl = (x, ad) => { const m = String(x).match(new RegExp('<' + ad + '>([\\s\\S]*?)</' + ad + '>')) || String(x).match(new RegExp('(?:^|;;)\\s*' + ad + '=([^;]*)')); return m ? m[1].trim() : ''; }; // banka yanıtı XML ya da "Alan=Değer;;" biçiminde
const xmlEsc = (x) => String(x ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

// Bankanın XML servisine sunucudan istek. Not: banka isteği gönderen IP'yi en çok 15 karakter (IPv4) bekliyor; Cloudflare
// Worker'ları IPv6'dan çıktığı için banka "M025 RequestIp alanı hatalı uzunlukta" diyebilir (bankanın düzeltmesi gerekir).
async function bankaPost(xml) {
  const r = await fetch(GW.api, { method: 'POST', headers: { 'Content-Type': 'text/xml; charset=UTF-8' }, body: xml }); return await r.text();
}
const IPV6_UYARI = 'Banka, sunucumuzun IPv6 adresini kabul etmiyor (M025). Banka bu ayarı düzeltene kadar iptal ve iadeyi vpos.ziraatkatilim.com.tr panelinden yapın.';

// Bankaya sipariş sorgusu (sunucudan sunucuya): { ok, kod, mesaj, tutar, onay, ref, kart, tip, iptal }
async function sorgula(a, orderId) {
  const xml = (alan) => `<?xml version="1.0" encoding="UTF-8"?><PayforRequest><MbrId>${xmlEsc(a.mbr)}</MbrId><MerchantID>${xmlEsc(a.isyeri)}</MerchantID><UserCode>${xmlEsc(a.kullanici)}</UserCode><UserPass>${xmlEsc(a.sifre)}</UserPass><${alan}>${xmlEsc(orderId)}</${alan}><SecureType>Inquiry</SecureType><TxnType>OrderInquiry</TxnType><Currency>949</Currency><Lang>TR</Lang></PayforRequest>`;
  let son = '';
  for (const alan of ['OrderId', 'OrgOrderId']) {
    let t;
    try { t = await bankaPost(xml(alan)); }
    catch (e) { return { ok: false, ag: true, mesaj: 'Bankaya ulaşılamadı' }; }
    son = t; const kod = xmlAl(t, 'ProcReturnCode'), tip = xmlAl(t, 'TxnType');
    const s = { ok: kod === '00' && /^(Auth|InstallmentAuth)$/i.test(tip) && !(+xmlAl(t, 'VoidDate') > 0), kod, tip, mesaj: xmlAl(t, 'ErrMsg') || xmlAl(t, 'ErrorMessage'),
      tutar: +String(xmlAl(t, 'PurchAmount')).replace(',', '.') || 0, onay: xmlAl(t, 'AuthCode'), ref: xmlAl(t, 'HostRefNum'), kart: xmlAl(t, 'CardMask'), taksit: xmlAl(t, 'InstallmentCount'), ham: t.slice(0, 2000) };
    if (/^M\d+/i.test(kod)) return { ok: false, ag: true, sorgu_kod: kod, mesaj: s.mesaj || 'Banka sorgusu yapılamadı' }; // istek hatası (ör. M025 IPv6): sipariş hakkında bilgi değil
    if (s.ok || kod) return s;
  }
  return { ok: false, mesaj: 'Banka sorgu yanıtı anlaşılamadı', ham: son.slice(0, 300) };
}

// Bankanın ret kodları müşteriye Türkçe ve anlaşılır biçimde (PayFor / kart şeması kodları)
const RED = {
  MR15: 'Ödeme, bankanızın doğrulama ekranında iptal edildi.', '05': 'Ödeme bankanız tarafından onaylanmadı.', '51': 'Kartınızın bakiyesi ya da limiti yetersiz.',
  '54': 'Kartınızın son kullanma tarihi geçmiş.', '57': 'Kartınız internet alışverişine kapalı olabilir; bankanızla görüşün.', '58': 'Kartınız bu işleme kapalı; bankanızla görüşün.',
  '14': 'Kart numarası geçersiz.', '12': 'İşlem bankanız tarafından reddedildi.', '41': 'Kart kayıp olarak bildirilmiş; bankanızla görüşün.', '43': 'Kart çalıntı olarak bildirilmiş; bankanızla görüşün.',
  '62': 'Kartınız kısıtlı; bankanızla görüşün.', '65': 'Kartınızın günlük işlem sınırı dolmuş.', '82': 'Güvenlik kodu (CVV) hatalı.', 'N7': 'Güvenlik kodu (CVV) hatalı.',
  '91': 'Bankanıza şu an ulaşılamıyor; biraz sonra tekrar deneyin.', '96': 'Banka sisteminde geçici bir sorun var; biraz sonra tekrar deneyin.', '99': 'Ödeme tamamlanamadı.',
};
const redMesaji = (kod, msj) => { const k = String(kod || '').toUpperCase(); if (RED[k]) return RED[k]; if (/^MR/.test(k)) return '3D Secure doğrulaması tamamlanamadı (kartınız internet alışverişine kapalı olabilir ya da doğrulama iptal edildi).'; const m = String(msj || '').trim(); return m && !/^[\x00-\x7f]*$/.test(m) ? m : 'Ödeme bankanız tarafından onaylanmadı.'; };

// Ödeme sonucu sayfası (bankadan dönüşte gösterilir). Başarıda sipariş özeti ve (üye değilse) tek şifreyle hesap oluşturma.
const tlS = (n) => (+n || 0).toLocaleString('tr-TR', { style: 'currency', currency: 'TRY' });
function sonucSayfasi(ok, no, mesaj, bekle, t, o) {
  const renk = ok ? '#1d6b34' : bekle ? '#b26a00' : '#b42318';
  const baslik = ok ? 'Siparişiniz alındı, teşekkür ederiz' : bekle ? 'Ödemeniz kontrol ediliyor' : 'Ödeme tamamlanamadı';
  const metin = ok ? `Kartla ödemeniz onaylandı. Sipariş numaranız <b>${esc(no)}</b>.${o && o.musteri && o.musteri.eposta ? ` Sipariş özetini <b>${esc(o.musteri.eposta)}</b> adresine gönderdik.` : ''} Siparişiniz hazırlanmaya başladığında ve kargoya verildiğinde size haber vereceğiz.`
    : bekle ? `Sipariş numaranız <b>${esc(no)}</b>. Bankadan onay bekleniyor; kontrol tamamlanınca size bilgi vereceğiz. Kartınızdan çekim yapıldıysa tekrar ödeme yapmayın.`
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
  return new Response(`<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${baslik} | ${MAGAZA}</title><link rel="icon" href="/tohumexpress-foto/favicon-32.png">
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

// Halka açık uçlar: /api/odeme/durum, /api/odeme/baslat, /odeme/sonuc
export async function odemeIstek(req, env, p, j, ctx) {
  if (p === '/api/odeme/durum') { const a = await posAyar(env); return j({ kart: kartAcik(a), taksit: false }); }
  if (p === '/api/odeme/baslat' && req.method === 'POST') {
    const a = await posAyar(env); if (!kartAcik(a)) return j({ hata: 'Kartla ödeme şu an kapalı.' }, 409);
    let v; try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); }
    const no = parseInt(v.no, 10); const k = 'siparis:' + no, o = no ? await env.SIPARIS.get(k, 'json') : null;
    if (!o || (o.odeme !== 'kart' && !v.link) || !esitMi(String(v.t || ''), await odemeAnahtari(env, no))) return j({ hata: 'sipariş bulunamadı' }, 404); // v.link: panelden gönderilen ödeme linki (havale/manuel siparişte de kartla ödeme)
    if (o.durum !== 'odeme_bekleniyor') return j({ hata: 'Bu siparişin ödemesi zaten alınmış ya da sipariş kapanmış.' }, 409);
    if ((o.pos_deneme || []).length >= 8) return j({ hata: 'Çok fazla ödeme denemesi yapıldı. Lütfen bizi arayın.' }, 429);
    const orderId = no + 'T' + Date.now().toString(36).toUpperCase(), r = rnd(), tutar = tutarStr(o.toplam);
    const site = new URL(req.url).origin, donus = site + '/odeme/sonuc?n=' + encodeURIComponent(orderId);
    const f = { MbrId: a.mbr, MerchantID: a.isyeri, UserCode: a.kullanici, SecureType: v.pay ? '3DPay' : '3DHost', TxnType: 'Auth', InstallmentCount: '0', Currency: '949',
      OkUrl: donus, FailUrl: donus, OrderId: orderId, PurchAmount: tutar, Lang: 'TR', Rnd: r };
    if (a.formSifre) f.UserPass = a.sifre; // bankanın örnek formunda var; varsayılan kapalı (şifre tarayıcıda görünür olmasın), banka zorunlu tutarsa panelden açılır
    f.Hash = await sha1b64(f.MbrId + f.OrderId + f.PurchAmount + f.OkUrl + f.FailUrl + f.TxnType + f.InstallmentCount + f.Rnd + a.anahtar);
    o.pos_deneme = [...(o.pos_deneme || []), { id: orderId, t: new Date().toISOString(), tutar, ...(v.link ? { link: true } : {}) }];
    await env.SIPARIS.put(k, JSON.stringify(o));
    return j({ gateway: v.pay ? GW.pay : GW.host, inputs: f }); // 3DPay: kart alanları (Pan, Expiry, Cvv2, CardHolderName) tarayıcıda forma eklenip doğrudan bankaya gider; sunucumuza gelmez
  }
  if (p === '/odeme/sonuc') {
    const u = new URL(req.url), orderId = temiz(u.searchParams.get('n')).slice(0, 40), no = parseInt(orderId, 10);
    let banka = {}; if (req.method === 'POST') { try { const fd = await req.formData(); for (const [x, y] of fd) banka[x] = temiz(y).slice(0, 300); } catch (e) {} }
    const k = 'siparis:' + no, o = no ? await env.SIPARIS.get(k, 'json') : null;
    if (!o || !(o.pos_deneme || []).some((d) => d.id === orderId)) return sonucSayfasi(false, no || '', 'Sipariş bulunamadı.');
    if (o.odeme_durum === 'odendi') { // sipariş özeti ve adres yalnız siparişi veren tarayıcıya (te_sip çerezi) gösterilir
      const iz = String((req.headers.get('cookie') || '').match(/(?:^|;\s*)te_sip=([^;]+)/)?.[1] || '').split(','), benim = iz.includes(no + '.' + (await odemeAnahtari(env, no)));
      return sonucSayfasi(true, no, '', false, '', benim ? o : null);
    }
    if (o.durum !== 'odeme_bekleniyor' || ['iade', 'iptal'].includes(o.odeme_durum)) return sonucSayfasi(false, no, 'Bu siparişin ödeme durumu değişmiş; lütfen bizimle iletişime geçin.'); // eski sonucun yeniden gönderilmesine karşı
    const a = await posAyar(env), s = await sorgula(a, orderId), simdi = new Date().toISOString();
    // Bankanın imzası (3DHost dokümanı): base64(sha1(MerchantID + MerchantPass + OrderId + AuthCode + ProcReturnCode + ResponseRnd))
    // Gerçek PayFor yanıtlarında imzaya 3DStatus ve kullanıcı kodu da girer (dokümandaki kısa formül örnek yanıtlarla tutmuyor); ikisi de denenir
    const ib = [(banka.MerchantID || a.isyeri), a.anahtar, (banka.OrderId || orderId), (banka.AuthCode || ''), (banka.ProcReturnCode || '')];
    const imza = !!(banka.ResponseHash && banka.ResponseRnd) && ((await sha1b64(ib.join('') + (banka['3DStatus'] || '') + banka.ResponseRnd + a.kullanici)) === banka.ResponseHash || (await sha1b64(ib.join('') + banka.ResponseRnd)) === banka.ResponseHash);
    const log = (m) => { o.gecmis = [...(o.gecmis || []), { t: simdi, m, k: 'Ziraat Katılım', tur: 'odeme' }]; };
    // Kabul: bankaya sorgu onayı ve tutar eşleşmesi; sorguya ulaşılamazsa bankanın geçerli imzalı "00" yanıtı (sipariş no bize ait, tutar başlatırken sabitlendi)
    const dogru = (s.ok && Math.abs(s.tutar - (+o.toplam || 0)) < 0.01) || (!s.kod && imza && banka.ProcReturnCode === '00' && (banka.OrderId || orderId) === orderId);
    if (dogru) {
      const onceki = o.durum, linkle = (o.pos_deneme || []).some((d) => d.id === orderId && d.link) && o.odeme !== 'kart'; // ödeme linkiyle ödenen havale/manuel sipariş
      if (linkle) { o.odeme_once = o.odeme; o.odeme = 'kart'; }
      o.durum = 'yeni'; o.odeme_durum = 'odendi'; o.guncelleme = simdi;
      o.odeme_bilgi = { saglayici: 'Ziraat Katılım', islem: orderId, onay: s.onay || banka.AuthCode || null, ref: s.ref || banka.HostRefNum || null, kart: s.kart || banka.CardMask || null, taksit: +s.taksit || 0, dogrulama: s.ok ? 'sorgu' : 'imza', tarih: simdi };
      log('Kartla ödeme alındı (onay ' + (s.onay || '-') + ')');
      const sm = smsSiparisSec(o, null);
      await env.SIPARIS.put(k, JSON.stringify(o));
      try { await dijitalTeslimKontrol(env, null, o); } catch (e) {} // kartla ödendi: dijital ürünler e-postayla teslim
      if (linkle) { log('Ödeme linkiyle kartla ödendi'); await env.SIPARIS.put(k, JSON.stringify(o)); const is2 = (async () => { try { await olayYay(env, ctx, 'order.paid', siparisDisa(o)); } catch (e) {} await epostaOlay(env, 'odeme_alindi', o); await epostaOlay(env, 'yeni_siparis', { ...o, not: 'Ödeme linkiyle kartla ödendi. ' + (o.not || '') }); })(); if (ctx && ctx.waitUntil) ctx.waitUntil(is2); else await is2; return Response.redirect(u.origin + '/odeme/sonuc?n=' + encodeURIComponent(orderId), 303); }
      const is = (async () => { try { await olayYay(env, ctx, 'order.created', siparisDisa(o)); } catch (e) {} try { await olcumSatis(env, o, 'https://tohumexpress.com'); } catch (e) {} await sepetSiparis(env, o.sid, (o.musteri || {}).eposta, o); await teklifSatis(env, o); await epostaOlay(env, 'musteri_siparis', o); await epostaOlay(env, 'yeni_siparis', o); await smsSiparisGonder(env, o, sm); })();
      if (ctx && ctx.waitUntil) ctx.waitUntil(is); else await is;
      return Response.redirect(u.origin + '/odeme/sonuc?n=' + encodeURIComponent(orderId), 303); // bankanın siteler arası POST'unda çerez gelmez; GET'te gelir
    }
    const imzaliRed = !dogru && ((banka.ProcReturnCode && banka.ProcReturnCode !== '00') || (!banka.ProcReturnCode && banka['3DStatus'] && !/^[1234]$/.test(banka['3DStatus']))); // ad korunur: bankanın RET bildirimi
    if (!imzaliRed && (s.ag || (!s.kod && banka.ProcReturnCode === '00'))) { // banka sorgusuna ulaşılamadı ama banka başarılı dedi: elle kontrol
      o.odeme_durum = 'kontrol'; o.guncelleme = simdi; o.pos_son = { islem: orderId, banka_kod: banka.ProcReturnCode || null, banka_mesaj: banka.ErrMsg || null, sorgu: s.mesaj || null };
      log('Kart ödemesi doğrulanamadı: banka raporundan kontrol edin (' + orderId + ')');
      await env.SIPARIS.put(k, JSON.stringify(o));
      return sonucSayfasi(false, no, '', true);
    }
    o.pos_son = { islem: orderId, kod: banka.ProcReturnCode || s.kod || null, mesaj: banka.ErrMsg || s.mesaj || null, t: simdi };
    log('Kart ödemesi başarısız: ' + (banka.ProcReturnCode ? banka.ProcReturnCode + ' ' : '') + (banka.ErrMsg || s.mesaj || 'bilinmeyen'));
    await env.SIPARIS.put(k, JSON.stringify(o));
    return sonucSayfasi(false, no, redMesaji(banka.ProcReturnCode, banka.ErrMsg) || (s.ag ? '' : s.mesaj), false, await odemeAnahtari(env, no));
  }
  return null;
}

// Bankaya iptal (Void, aynı gün) ya da iade (Refund, sonraki günler; kısmi tutar olabilir)
async function bankaIslem(a, tip, orgOrderId, tutar) {
  const xml = `<?xml version="1.0" encoding="UTF-8"?><PayforRequest><MbrId>${xmlEsc(a.mbr)}</MbrId><MerchantID>${xmlEsc(a.isyeri)}</MerchantID><UserCode>${xmlEsc(a.kullanici)}</UserCode><UserPass>${xmlEsc(a.sifre)}</UserPass><OrgOrderId>${xmlEsc(orgOrderId)}</OrgOrderId><SecureType>NonSecure</SecureType><TxnType>${tip}</TxnType>${tip === 'Refund' ? `<PurchAmount>${xmlEsc(tutar)}</PurchAmount>` : ''}<Currency>949</Currency><Lang>TR</Lang></PayforRequest>`;
  let t; try { t = await bankaPost(xml); } catch (e) { return { ok: false, mesaj: 'Bankaya ulaşılamadı' }; }
  const kod = xmlAl(t, 'ProcReturnCode'); return { ok: kod === '00', kod, mesaj: xmlAl(t, 'ErrMsg') || xmlAl(t, 'ErrorMessage') || (kod ? '' : 'Banka yanıtı anlaşılamadı'), onay: xmlAl(t, 'AuthCode') };
}

// Panel: /pos/ayar GET|PUT, /pos/sorgu POST { islem }, /pos/iptal POST { no }, /pos/iade POST { no, tutar }
// İptal, iade ve ayar değişikliği yalnız yönetim panelinden (oturumla) yapılır; API anahtarıyla yapılamaz.
export async function posApi(req, env, p, j, kim) {
  if (!p.startsWith('/pos/')) return null;
  const a = await posAyar(env);
  if (req.method !== 'GET' && p !== '/pos/sorgu' && !(kim && kim.panel)) return j({ hata: 'Bu işlem yalnız yönetim panelinden yapılabilir.' }, 403);
  if ((p === '/pos/iptal' || p === '/pos/iade') && req.method === 'POST') {
    let v; try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); }
    if (!hazir(a)) return j({ hata: 'POS bilgileri eksik (API şifresi dahil).' }, 412);
    const no = parseInt(String(v.no || '').replace(/\D/g, ''), 10), k = 'siparis:' + no, o = no ? await env.SIPARIS.get(k, 'json') : null;
    if (!o || o.odeme !== 'kart' || o.odeme_durum !== 'odendi' || !o.odeme_bilgi) return j({ hata: 'Bu siparişte alınmış bir kart ödemesi yok.' }, 404);
    const iadeli = (o.pos_iade || []).reduce((s, x) => s + (+x.tutar || 0), 0), kalan = Math.round(((+o.toplam || 0) - iadeli) * 100) / 100;
    if (kalan <= 0) return j({ hata: 'Bu ödemenin tamamı zaten iade/iptal edilmiş.' }, 409);
    const iptal = p === '/pos/iptal', tutar = iptal ? kalan : Math.round((+String(v.tutar || '').replace(',', '.') || 0) * 100) / 100;
    if (iptal && iadeli > 0) return j({ hata: 'Kısmi iade yapılmış ödemede iptal yapılamaz; kalan tutarı iade edin.' }, 409);
    if (!iptal && !(tutar > 0 && tutar <= kalan)) return j({ hata: 'İade tutarı 0 ile ' + kalan.toFixed(2) + ' TL arasında olmalı.' }, 422);
    const s = await bankaIslem(a, iptal ? 'Void' : 'Refund', o.odeme_bilgi.islem, tutarStr(tutar)), simdi = new Date().toISOString();
    o.gecmis = [...(o.gecmis || []), { t: simdi, m: (iptal ? 'Kart ödemesi iptal' : 'Kart iadesi ' + tutar.toFixed(2) + ' TL') + (s.ok ? ' yapıldı' : ' başarısız: ' + (s.mesaj || s.kod)) }];
    if (s.ok) { o.pos_iade = [...(o.pos_iade || []), { tip: iptal ? 'iptal' : 'iade', tutar, t: simdi, onay: s.onay || null }]; if (iptal || tutar >= kalan) o.odeme_durum = iptal ? 'iptal' : 'iade'; }
    o.guncelleme = simdi; await env.SIPARIS.put(k, JSON.stringify(o));
    if (!s.ok && s.kod === 'M025') return j({ hata: IPV6_UYARI, banka_panel: true }, 502);
    if (!s.ok) return j({ hata: (iptal ? 'İptal' : 'İade') + ' bankada başarısız: ' + (s.mesaj || 'kod ' + s.kod) + (iptal && /batch|gün|V0/i.test(s.mesaj + s.kod) ? ' — gün sonu geçtiyse iade kullanın.' : '') }, 502);
    return j({ data: { tamam: true, tip: iptal ? 'iptal' : 'iade', tutar, kalan: Math.round((kalan - tutar) * 100) / 100 } });
  }
  if (p === '/pos/elle' && req.method === 'POST') { // banka panelinden yapılmış iptal/iade siparişe işlenir; bankaya istek gitmez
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
  // Kayıtlı API şifresi ve 3D anahtarı yalnız yönetici panel oturumunda, panel şifresi yeniden girilince gösterilir (API anahtarlarıyla alınamaz).
  // Hatalı denemeler panel girişiyle aynı sayaçta tutulur (IP/ağ başına 8 hata → 15 dk kilit).
  if (p === '/pos/goster' && req.method === 'POST') {
    if (!(kim && kim.panel && kim.ana)) return j({ hata: 'Bu bilgileri yalnız yönetici panelden görebilir.' }, 403);
    if (!env.PANEL_SIFRE) return j({ hata: 'Panel şifresi tanımlı değil.' }, 503);
    if ((await girisDenemesi(env, req, 'sor')).kilit) return j({ hata: 'Çok fazla hatalı deneme. 15 dakika sonra yeniden deneyin.' }, 429);
    let v; try { v = await req.json(); } catch (e) { v = {}; }
    if (!esitMi(String(v.sifre || ''), env.PANEL_SIFRE)) { await girisDenemesi(env, req, 'hata'); await new Promise((r) => setTimeout(r, 600)); return j({ hata: 'Panel şifresi hatalı.' }, 401); }
    await girisDenemesi(env, req, 'basari');
    return j({ data: { mbr: a.mbr || '', isyeri: a.isyeri || '', kullanici: a.kullanici || '', sifre: a.sifre || '', anahtar: a.anahtar || '' } });
  }
  if (p === '/pos/ayar' && req.method === 'GET') return j({ data: disa(a) });
  if (p === '/pos/ayar' && req.method === 'PUT') {
    let v; try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); }
    for (const [k, n] of [['mbr', 10], ['isyeri', 30], ['kullanici', 60]]) if (v[k] !== undefined) a[k] = temiz(v[k]).slice(0, n);
    if (v.sifre) a.sifre = String(v.sifre).slice(0, 20); // alan tablosu: UserPass en çok 20
    if (v.anahtar) a.anahtar = String(v.anahtar).slice(0, 100);
    if (v.formSifre !== undefined) a.formSifre = !!v.formSifre;
    if (v.aktif !== undefined) { if (v.aktif && !hazir(a)) return j({ hata: 'Açmadan önce tüm bilgileri (API şifresi dahil) kaydedin.' }, 422); a.aktif = !!v.aktif; }
    await env.SIPARIS.put(AYAR, JSON.stringify(a));
    return j({ data: disa(a) });
  }
  if (p === '/pos/sorgu' && req.method === 'POST') {
    let v; try { v = await req.json(); } catch (e) { v = {}; }
    if (!hazir(a)) return j({ hata: 'Önce POS bilgilerini kaydedin.' }, 412);
    const s = await sorgula(a, temiz(v.islem).slice(0, 40)); if (s.kod) delete s.ham; else if (s.ham) s.ham = s.ham.replace(/<UserPass>[^<]*/g, ''); return j({ data: s });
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
<button type="button" id="b">Kartla öde · ${tl(o.toplam)}</button><div class="h" id="h"></div><div class="g"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>Kart bilgileri bankanın güvenli 3D Secure sayfasında girilir; tek çekim.</div>
<script>document.getElementById('b').onclick=function(){var b=this;b.disabled=true;document.getElementById('h').textContent='';fetch('/api/odeme/baslat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({no:${no},t:'${m[2]}',link:true})}).then(function(r){return r.json()}).then(function(d){if(!d.gateway){b.disabled=false;document.getElementById('h').textContent=d.hata||'Ödeme başlatılamadı.';return}var f=document.createElement('form');f.method='POST';f.action=d.gateway;Object.keys(d.inputs).forEach(function(k){var i=document.createElement('input');i.type='hidden';i.name=k;i.value=d.inputs[k];f.appendChild(i)});document.body.appendChild(f);f.submit()}).catch(function(){b.disabled=false;document.getElementById('h').textContent='Bağlantı sorunu; tekrar deneyin.'})};</script>`;
  return new Response(kabuk(ic), { headers: hd });
}
// Panel: POST /orders/<no>/payment-link { gonder: 'eposta'|'sms'|null } → { url }
export async function odemeLinkiApi(req, env, p, j) {
  const m = p.match(/^\/orders\/(\d+)\/payment-link$/); if (!m) return null; if (req.method !== 'POST') return j({ hata: 'yöntem' }, 405);
  let v = {}; try { v = JSON.parse((await req.text()) || '{}'); } catch (e) {}
  const no = +m[1], k = 'siparis:' + no, o = await env.SIPARIS.get(k, 'json'); if (!o) return j({ hata: 'Sipariş bulunamadı.' }, 404);
  if (o.durum !== 'odeme_bekleniyor' || o.odeme_bilgi) return j({ hata: 'Bu sipariş ödeme beklemiyor.' }, 409);
  if (!kartAcik(await posAyar(env))) return j({ hata: 'Kartla ödeme kapalı; önce Ayarlar › Ödeme’den sanal POS’u açın.' }, 409);
  const url = await odemeLinki(env, no, new URL(req.url).origin.replace(/^http:\/\/localhost:\d+/, (x) => x)); let gitti = null;
  if (v.gonder === 'eposta') { if (!(o.musteri || {}).eposta) return j({ hata: 'Siparişte müşterinin e-posta adresi yok.' }, 422); await epostaOlay(env, 'odeme_linki', { ...o, link: url }); gitti = 'e-posta'; }
  if (v.gonder === 'sms') { const r = await smsGonder(env, (o.musteri || {}).tel, `${MAGAZA}: #${no} numaralı siparişinizin ödemesini kartla yapabilirsiniz: ${url}`, 'odeme_linki'); if (!r.ok) return j({ hata: 'SMS gönderilemedi: ' + (r.hata || '') }, 502); gitti = 'SMS'; }
  if (gitti || v.gonder === 'kopya') { o.gecmis = [...(o.gecmis || []), { t: new Date().toISOString(), m: 'Ödeme linki ' + (gitti ? gitti + ' ile gönderildi' : 'oluşturuldu'), k: 'Panel' }]; await env.SIPARIS.put(k, JSON.stringify(o)); }
  return j({ data: { url, gonderildi: gitti } });
}

// ---------- Özel tahsilat: siparişe bağlı olmayan, serbest tutarlı kartla çekim (Siparişler › Özel tahsilat) ----------
// KV "tahsilat:<id>" { id, tutar, aciklama, ad, eposta, tel, durum: bekliyor|odendi|kontrol|iptal, t, deneme:[{id,t}], odeme_bilgi, gecmis }, "tahsilat-say", "tahsilat-liste" [id, …]
// Müşteri sayfası /tahsil/<id>/<anahtar>; ödeme bankanın 3D Secure sayfasında (tek çekim); sonuç /tahsilat/sonuc, bankaya sorguyla doğrulanır.
const thAnahtar = (env, id) => odemeAnahtari(env, 'tahsil-' + id);
const thTl = (n) => (+n || 0).toLocaleString('tr-TR', { style: 'currency', currency: 'TRY' });
const thKabuk = (ic) => `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Ödeme · ${MAGAZA}</title><style>body{margin:0;font:15px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#f4f6f3;color:#17201a}main{max-width:480px;margin:0 auto;padding:28px 16px 60px}.k{background:#fff;border:1px solid #e2e6e3;border-radius:16px;padding:22px}h1{font-size:21px;margin:0 0 6px}.alt{color:#5b6660;margin:0 0 16px;font-size:14px}.t{font-size:32px;font-weight:800;margin:6px 0 18px;font-variant-numeric:tabular-nums}.a{background:#f6f8f6;border-radius:10px;padding:10px 12px;margin:0 0 16px;font-size:14px;white-space:pre-line}button{width:100%;height:52px;border:0;border-radius:12px;background:#1f6b3a;color:#fff;font-weight:700;font-size:16px;cursor:pointer}button:disabled{opacity:.6}.h{color:#b42318;font-size:14px;margin-top:10px}.g{display:flex;gap:6px;align-items:center;color:#5b6660;font-size:12.5px;margin-top:14px}.ok{background:#ecfdf3;border:1px solid #abefc6;color:#067647;border-radius:12px;padding:14px}.mg{font-weight:700;color:#1f6b3a;margin:0 0 14px;font-size:17px}</style></head><body><main><p class="mg">${MAGAZA}</p><div class="k">${ic}</div></main></body></html>`;
const thHd = { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'no-referrer' };
export async function tahsilatLinki(env, id, origin) { return (origin || SITE) + '/tahsil/' + id + '/' + (await thAnahtar(env, id)); }
// Başka modüllerin (Fiyat teklifleri) serbest tutarlı tahsilat linki oluşturması; kayıt biçimi /collections ile aynı. { id, url } ya da { hata }
export async function tahsilatOlustur(env, { tutar, aciklama = '', ad = '', eposta = '', tel = '', ref = null }, origin) {
  tutar = Math.round((+tutar || 0) * 100) / 100; if (!(tutar >= 1 && tutar <= 1000000)) return { hata: 'Tutar 1 TL ile 1.000.000 TL arasında olmalı.' };
  if (!kartAcik(await posAyar(env))) return { hata: 'Kartla ödeme kapalı (Ayarlar › Ödeme › sanal POS).' };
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
<button type="button" id="b">Kartla öde · ${thTl(x.tutar)}</button><div class="h" id="h"></div><div class="g"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>Kart bilgileri bankanın güvenli 3D Secure sayfasında girilir; tek çekim.</div>
<script>document.getElementById('b').onclick=function(){var b=this;b.disabled=true;document.getElementById('h').textContent='';fetch('/api/tahsilat/baslat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:${id},t:'${m[2]}'})}).then(function(r){return r.json()}).then(function(d){if(!d.gateway){b.disabled=false;document.getElementById('h').textContent=d.hata||'Ödeme başlatılamadı.';return}var f=document.createElement('form');f.method='POST';f.action=d.gateway;Object.keys(d.inputs).forEach(function(k){var i=document.createElement('input');i.type='hidden';i.name=k;i.value=d.inputs[k];f.appendChild(i)});document.body.appendChild(f);f.submit()}).catch(function(){b.disabled=false;document.getElementById('h').textContent='Bağlantı sorunu; tekrar deneyin.'})}</script>`;
    return new Response(thKabuk(ic), { headers: thHd });
  }
  if (p === '/api/tahsilat/baslat' && req.method === 'POST') {
    const a = await posAyar(env); if (!kartAcik(a)) return j({ hata: 'Kartla ödeme şu an kapalı.' }, 409);
    let v; try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); }
    const id = parseInt(v.id, 10), k = 'tahsilat:' + id, x = id ? await env.SIPARIS.get(k, 'json') : null;
    if (!x || !esitMi(String(v.t || ''), await thAnahtar(env, id))) return j({ hata: 'Ödeme bulunamadı.' }, 404);
    if (x.durum !== 'bekliyor') return j({ hata: 'Bu ödeme zaten alınmış ya da kapatılmış.' }, 409);
    if ((x.deneme || []).length >= 10) return j({ hata: 'Çok fazla ödeme denemesi yapıldı. Lütfen bizi arayın.' }, 429);
    const orderId = 'TH' + id + 'T' + Date.now().toString(36).toUpperCase(), r = rnd(), tutar = tutarStr(x.tutar), donus = new URL(req.url).origin + '/tahsilat/sonuc?n=' + encodeURIComponent(orderId);
    const f = { MbrId: a.mbr, MerchantID: a.isyeri, UserCode: a.kullanici, SecureType: v.pay ? '3DPay' : '3DHost', TxnType: 'Auth', InstallmentCount: '0', Currency: '949', OkUrl: donus, FailUrl: donus, OrderId: orderId, PurchAmount: tutar, Lang: 'TR', Rnd: r }; // v.pay: kart panelde girilir, kart alanları tarayıcıdan doğrudan bankaya gider
    if (a.formSifre) f.UserPass = a.sifre;
    f.Hash = await sha1b64(f.MbrId + f.OrderId + f.PurchAmount + f.OkUrl + f.FailUrl + f.TxnType + f.InstallmentCount + f.Rnd + a.anahtar);
    x.deneme = [...(x.deneme || []), { id: orderId, t: new Date().toISOString() }]; await env.SIPARIS.put(k, JSON.stringify(x));
    return j({ gateway: v.pay ? GW.pay : GW.host, inputs: f });
  }
  if (p === '/tahsilat/sonuc') {
    const u = new URL(req.url), orderId = temiz(u.searchParams.get('n')).slice(0, 40), mm = orderId.match(/^TH(\d+)T/), id = mm ? +mm[1] : 0, k = 'tahsilat:' + id;
    let banka = {}; if (req.method === 'POST') { try { const fd = await req.formData(); for (const [a2, b2] of fd) banka[a2] = temiz(b2).slice(0, 300); } catch (e) {} }
    const x = id ? await env.SIPARIS.get(k, 'json') : null, sayfa = (h, s = 200) => new Response(thKabuk(h), { status: s, headers: thHd });
    if (!x || !(x.deneme || []).some((d) => d.id === orderId)) return sayfa('<h1>Ödeme bulunamadı</h1>', 404);
    if (x.durum === 'odendi') return sayfa(`<h1>Ödeme alındı</h1><div class="ok">${thTl(x.tutar)} tutarındaki ödemeniz alınmıştır. Teşekkür ederiz.</div>`);
    if (x.durum !== 'bekliyor') return sayfa('<h1>Ödeme durumu değişmiş</h1><p class="alt">Lütfen bizimle iletişime geçin.</p>');
    const a = await posAyar(env), s = await sorgula(a, orderId), simdi = new Date().toISOString();
    const ib = [(banka.MerchantID || a.isyeri), a.anahtar, (banka.OrderId || orderId), (banka.AuthCode || ''), (banka.ProcReturnCode || '')];
    const imza = !!(banka.ResponseHash && banka.ResponseRnd) && ((await sha1b64(ib.join('') + (banka['3DStatus'] || '') + banka.ResponseRnd + a.kullanici)) === banka.ResponseHash || (await sha1b64(ib.join('') + banka.ResponseRnd)) === banka.ResponseHash);
    const log = (m2) => { x.gecmis = [...(x.gecmis || []), { t: simdi, m: m2 }]; };
    const dogru = (s.ok && Math.abs(s.tutar - (+x.tutar || 0)) < 0.01) || (!s.kod && imza && banka.ProcReturnCode === '00' && (banka.OrderId || orderId) === orderId);
    if (dogru) {
      x.durum = 'odendi'; x.odeme_bilgi = { islem: orderId, onay: s.onay || banka.AuthCode || null, ref: s.ref || banka.HostRefNum || null, kart: s.kart || banka.CardMask || null, dogrulama: s.ok ? 'sorgu' : 'imza', tarih: simdi };
      log('Kartla ödeme alındı (onay ' + (x.odeme_bilgi.onay || '-') + ')'); await env.SIPARIS.put(k, JSON.stringify(x));
      return Response.redirect(u.origin + '/tahsilat/sonuc?n=' + encodeURIComponent(orderId), 303);
    }
    const imzaliRed = (banka.ProcReturnCode && banka.ProcReturnCode !== '00') || (!banka.ProcReturnCode && banka['3DStatus'] && !/^[1234]$/.test(banka['3DStatus']));
    if (!imzaliRed && (s.ag || (!s.kod && banka.ProcReturnCode === '00'))) { x.durum = 'kontrol'; log('Ödeme doğrulanamadı: banka raporundan kontrol edin (' + orderId + ')'); await env.SIPARIS.put(k, JSON.stringify(x)); return sayfa('<h1>Ödemeniz kontrol ediliyor</h1><p class="alt">Bankadan onay bekleniyor. Kartınızdan çekim yapıldıysa tekrar ödeme yapmayın.</p>'); }
    log('Kart ödemesi başarısız: ' + (banka.ProcReturnCode ? banka.ProcReturnCode + ' ' : '') + (banka.ErrMsg || s.mesaj || 'bilinmeyen')); await env.SIPARIS.put(k, JSON.stringify(x));
    return sayfa(`<h1>Ödeme tamamlanamadı</h1><p class="alt">${esc(redMesaji(banka.ProcReturnCode, banka.ErrMsg) || 'Ödeme bankanız tarafından onaylanmadı.')} Kartınızdan çekim yapılmadı.</p><a href="/tahsil/${id}/${await thAnahtar(env, id)}" style="display:block;text-align:center;margin-top:14px;color:#1f6b3a;font-weight:700">Tekrar dene</a>`);
  }
  return null;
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
    if (!kartAcik(await posAyar(env))) return j({ hata: 'Kartla ödeme kapalı; önce Ayarlar › Ödeme’den sanal POS’u açın.' }, 409);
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
