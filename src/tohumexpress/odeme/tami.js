// Tami adaptörü (Garanti BBVA grubunun ödeme kuruluşu: Garanti Ödeme ve Elektronik Para Hizmetleri A.Ş.) — Ortak Ödeme Sayfası.
// Kart bilgisi Tami'nin barındırdığı sayfada girilir; sunucumuza gelmez.
// Kaynaklar (dev.tami.com.tr ve api.tami.com.tr bu oturumda erişilemedi; açık kaynak kod okundu):
//   github.com/tcgunel/omnipay-tami (Helpers/TamiHelper.php), github.com/klc/tami-laravel (Security/*, Services/HostedPaymentService.php),
//   github.com/FluxWP/FluxWP (flx-pos/drivers/class-flxpos-driver-tami.php)
// Kimlik:
//   PG-Auth-Token  = merchantId + ":" + terminalId + ":" + base64(sha256(merchantId + terminalId + secretKey))
//   securityHash   = JWS (HS512): base64url({"alg":"HS512","typ":"JWT","kid":kid}) + "." + base64url(gövde JSON) + "." +
//                    base64url(hmac_sha512(ilk iki parça, base64url_decode(k)))   — gövdeye en sona eklenir
//   3D geri çağrı  = base64(hmac_sha256(hashParams'taki alanların değerleri art arda, secretKey))  (hashedData)
// Akış: /hosted/create-one-time-hosted-token → portal/hostedPaymentPage?token=… (yönlendirme) → müşteri dönüş adresine gelir →
//   sunucu /payment/query ile siparişi sorgular; ödeme durumu, sipariş no, para birimi ve tutar tutarsa ödendi.
// Ayar KV "odeme:saglayici:tami": { aktif, test, merchant_id, terminal_id, secret_key, kid, k }.
import { esitMi, istek, jsonOku, tutarEsit, yuvarla, tutarStr, hmacSha256B64 } from './yardimci.js';

const API = { canli: 'https://paymentapi.tami.com.tr', test: 'https://sandbox-paymentapi.tami.com.tr' };
// DOKÜMANLA DOĞRULA: canlı portal adresi yalnız tami-laravel README örneğinden (portal.tami.com.tr); sandbox adresi iki kaynakta aynı.
const PORTAL = { canli: 'https://portal.tami.com.tr', test: 'https://sandbox-portal.tami.com.tr' };
const ortam = (a) => (a.test ? 'test' : 'canli');

const enc = new TextEncoder();
const b64 = (u) => { let s = ''; u = new Uint8Array(u); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
export const b64url = (x) => b64(typeof x === 'string' ? enc.encode(x) : x).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64urlCoz = (s) => { s = String(s || '').trim().replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; const b = atob(s); return Uint8Array.from(b, (c) => c.charCodeAt(0)); };

export async function yetkiBasligi(a) {
  const ozet = await crypto.subtle.digest('SHA-256', enc.encode(String(a.merchant_id) + String(a.terminal_id) + String(a.secret_key)));
  return a.merchant_id + ':' + a.terminal_id + ':' + b64(ozet);
}
// Gövde imzası (JWS Compact, HS512). govdeJson: gönderilecek gövdenin securityHash'siz JSON metni.
export async function guvenlikOzeti(a, govdeJson) {
  const bas = b64url(JSON.stringify({ alg: 'HS512', typ: 'JWT', kid: String(a.kid || '') })), yuk = b64url(govdeJson);
  const anahtar = await crypto.subtle.importKey('raw', b64urlCoz(a.k), { name: 'HMAC', hash: 'SHA-512' }, false, ['sign']);
  return bas + '.' + yuk + '.' + b64url(await crypto.subtle.sign('HMAC', anahtar, enc.encode(bas + '.' + yuk)));
}
// 3D/ortak sayfa geri çağrısının hashedData'sı (omnipay-tami computeCallbackHash ile aynı)
const VARSAYILAN_HASH_ALANLARI = 'cardOrganization+cardBrand+cardType+maskedNumber+installmentCount+currencyCode+txnAmount+orderId+systemTime+success';
export function geriCagriImzasi(secretKey, g) {
  const alanlar = String(g.hashParams || VARSAYILAN_HASH_ALANLARI).split('+').map((x) => x.trim()).filter(Boolean);
  const metin = alanlar.map((f) => { const v = g[f]; if (f === 'success') { if (v === true || String(v) === '1' || String(v) === 'true') return 'true'; if (v === false || String(v) === '0' || String(v) === 'false') return 'false'; } return v == null ? '' : String(v); }).join('');
  return hmacSha256B64(secretKey, metin);
}

const korelasyon = () => 'Correlation' + Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
async function cagir(ctx, a, yol, veri, { imzasiz = false } = {}) {
  const govde = { ...veri };
  if (!imzasiz) govde.securityHash = await guvenlikOzeti(a, JSON.stringify(veri));
  const r = await istek(ctx, API[ortam(a)] + yol, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'Accept-Language': 'tr', 'PG-Api-Version': 'v3', 'PG-Auth-Token': await yetkiBasligi(a), correlationId: korelasyon() }, body: JSON.stringify(govde) });
  const d = jsonOku(r.metin);
  if (r.durum === 401) return { success: false, yetki: true, _durum: 401, errorMessage: 'Tami kimlik bilgilerini reddetti (401)' };
  if (!d) { if (r.durum >= 400 && r.durum < 500) return { success: false, _durum: r.durum, errorMessage: 'Tami isteği reddetti (HTTP ' + r.durum + ')' }; throw new Error('Tami yanıtı anlaşılamadı'); }
  if (d && typeof d === 'object') Object.defineProperty(d, '_durum', { value: r.durum, enumerable: false });
  return d;
}
// İmzasız token isteği reddedildiyse (imza hatası ya da 4xx; 401 kimlik hatasıdır, tekrarlanmaz) imzalı tekrar gerekir
const imzaTekrari = (d) => !!d && d.success !== true && String(d.success) !== 'true' && !d.oneTimeToken && !d.yetki && ((d._durum >= 400 && d._durum < 500) || /hash|imza|signature|securityHash/i.test(String(d.errorMessage || '') + ' ' + String(d.errorCode || '')));
const basarili = (d) => !!d && (d.success === true || String(d.success) === 'true');
const tamamlanmisHareket = (t) => /^(AUTH|SALE|PAYMENT)$/i.test(String(t.transactionType || t.type || '')) && /^SUCCESS/i.test(String(t.transactionStatus || t.status || 'SUCCESS'));

// /payment/query sonucunu yorumlar: { ok, durum: 'odendi'|'red'|'kontrol', … }
function sorguYorumla(d, islemNo, tutar) {
  if (!basarili(d)) return { ok: false, bulunamadi: /bulunamad|not\s*found/i.test(String(d && d.errorMessage)) || String(d && d.errorCode) === '4040', kod: (d && d.errorCode) || null, mesaj: (d && d.errorMessage) || 'Tami sorgusu başarısız' };
  if (d.orderId != null && String(d.orderId).toLowerCase() !== String(islemNo).toLowerCase()) return { ok: false, sahte: true, mesaj: 'Sipariş numarası bu ödemeye ait değil (' + String(d.orderId).slice(0, 40) + ')' };
  const ps = String(d.paymentStatus || '').toUpperCase(), os = String(d.orderStatus || '').toUpperCase();
  const hareketler = Array.isArray(d.transactions) ? d.transactions : [];
  // DOKÜMANLA DOĞRULA: orderStatus değerleri (örneklerde AUTH, COMPLETED). İptal/iade içeren durum ödendi sayılmaz.
  if (/CANCEL|REVERS|REFUND|VOID/.test(os) || hareketler.some((t) => /CANCEL|REVERS|REFUND|VOID/i.test(String(t.transactionType || t.type || '')))) return { ok: false, iptal: true, mesaj: 'Ödeme iptal/iade edilmiş (' + (os || ps) + ')' };
  if (ps !== 'SUCCESS' || (hareketler.length && !hareketler.some(tamamlanmisHareket))) return { ok: false, basarisiz: /FAIL|DECLIN|ERROR/.test(ps), kod: ps || os || null, mesaj: 'Ödeme tamamlanmadı (' + (ps || os || 'durum yok') + ')' };
  const para = String(d.currency || d.currencyCode || 'TRY').toUpperCase();
  if (para !== 'TRY' && para !== '949') return { ok: false, tutarFarki: true, mesaj: 'Para birimi uyuşmuyor (' + para + ')' };
  if (d.amount != null && !tutarEsit(d.amount, tutar)) return { ok: false, tutarFarki: true, mesaj: 'Tutar uyuşmuyor (' + d.amount + ')' };
  if (d.amount == null) return { ok: false, tutarFarki: true, mesaj: 'Sorgu yanıtında tutar yok' };
  const h = hareketler.find(tamamlanmisHareket) || {};
  return { ok: true, taksit: +d.installmentCount || 1, onay: h.bankAuthCode || null, ref: h.bankReferenceNumber || null, kart: (d.card && (d.card.maskedNumber || d.card.number)) || null };
}

export default {
  kod: 'tami',
  sira: 40,
  ad: 'Tami',
  baslik: 'Tami (Garanti BBVA)',
  aciklama: 'Garanti BBVA grubunun ödeme kuruluşu. Müşteri Tami’nin ortak ödeme sayfasına yönlendirilir; sonuç sunucudan Tami’ye sorgulanıp tutarla doğrulanır.',
  tur: 'odeme-kurulusu',
  kv: 'odeme:saglayici:tami', // katmanın tek KV biçimi
  akis: 'yonlendir',
  kartAlani: false,
  taksit: true,
  testOrtami: true,
  bildirimUrl: false,
  alanlar: [
    { ad: 'merchant_id', etiket: 'Üye işyeri numarası', zorunlu: true, uzunluk: 20, ipucu: '8 hane' },
    { ad: 'terminal_id', etiket: 'Terminal numarası', zorunlu: true, uzunluk: 20, ipucu: '8 hane' },
    { ad: 'secret_key', etiket: 'Güvenlik anahtarı (Secret key)', zorunlu: true, gizli: true, uzunluk: 100 },
    { ad: 'kid', etiket: 'İmza anahtarı kimliği (Kid değeri)', zorunlu: true, uzunluk: 100 },
    { ad: 'k', etiket: 'İmza anahtarı (K değeri)', zorunlu: true, gizli: true, uzunluk: 200 },
  ],
  panelNotu: (u) => [
    'Bilgiler: Tami üye işyeri portalı › İş Yerim › POS Yetkileri (üye işyeri no, terminal no, güvenlik anahtarı, Kid ve K değeri). Test için sandbox-portal.tami.com.tr bilgileri ve “Test” seçimi.',
    'Dönüş adresi her ödemede otomatik gönderilir: ' + u.donus + ' — Tami panelinde ayrıca tanımlanması gerekmez.',
    'Ortak ödeme sayfası müşterinin cep telefonunu ister (905xxxxxxxxx); telefonu olmayan siparişte Tami başlatılamaz ve yedek sağlayıcıya geçilir.',
    'Tek çekim kuralı: Tami ortak ödeme sayfasında taksit seçeneklerini Tami’den kapattırın. Taksitli bir ödeme gelirse sipariş “kontrol” durumunda kalır.',
    'İptal ve iade aynı uçtan (/payment/reverse) yapılır; Tami aynı gün iptal ile sonraki gün iadeyi kendisi ayırır.',
  ],

  async baslat(ctx, a, s) {
    const m = s.musteri || {}, tel = String(m.tel || '').replace(/\D/g, '').slice(-10);
    if (!/^5\d{9}$/.test(tel)) throw new Error('Tami ödeme sayfası için geçerli bir cep telefonu gerekir.');
    const veri = { amount: tutarStr(s.tutar), orderId: String(s.islemNo), successCallbackUrl: s.donus, failCallbackUrl: s.donus + (s.donus.includes('?') ? '&' : '?') + 'd=f', mobilePhoneNumber: '90' + tel };
    // DOKÜMANLA DOĞRULA: ortak sayfa token isteği securityHash'siz gönderiliyor (tami-laravel skipSecurityHash); taksiti kapatan bir alan bulunamadı.
    // İmza hatası ya da 4xx dönerse aynı istek bir kez imzalı (securityHash) tekrarlanır.
    let d; try { d = await cagir(ctx, a, '/hosted/create-one-time-hosted-token', veri, { imzasiz: true });
      if (imzaTekrari(d)) d = await cagir(ctx, a, '/hosted/create-one-time-hosted-token', veri); } catch (e) { throw new Error('Tami’ye ulaşılamadı'); }
    const token = d && d.oneTimeToken;
    if (!token || d.success === false) throw new Error('Tami ödeme başlatılamadı' + (d && d.errorMessage ? ': ' + String(d.errorMessage).slice(0, 200) : ''));
    return { tip: 'yonlendir', url: PORTAL[ortam(a)] + '/hostedPaymentPage?token=' + encodeURIComponent(token) };
  },

  // Dönüş: { islemNo, tutar, govde, sorgu }. Tarayıcıdan gelen alanlara güvenilmez; karar /payment/query ile verilir.
  async sonuc(ctx, a, { islemNo, tutar, govde, sorgu }) {
    const g = govde || {}, basarisizDonus = (sorgu && sorgu.get && sorgu.get('d') === 'f') || String(g.success) === 'false';
    // DOKÜMANLA DOĞRULA: ortak sayfanın dönüşte gönderdiği alanlar. hashedData gelirse doğrulanır; tutmazsa yalnız günlüğe not düşülür (karar sorguda).
    const imzaVar = !!g.hashedData, imzaTutar = imzaVar ? esitMi(await geriCagriImzasi(a.secret_key, g), g.hashedData) : null;
    // DOKÜMANLA DOĞRULA: ortak sayfada çekimi Tami'nin kendisinin tamamladığı (API 3D akışındaki /payment/complete-3ds çağrısının gerekmediği).
    let d; try { d = await cagir(ctx, a, '/payment/query', { orderId: String(islemNo), isTransactionDetail: true }); } catch (e) { d = null; }
    if (!d || d.yetki) return { durum: 'kontrol', bankaKod: null, bankaMesaj: imzaTutar === false ? 'Dönüş imzası tutmadı' : null, sorgu: d && d.yetki ? d.errorMessage : 'Tami’ye ulaşılamadı' };
    const v = sorguYorumla(d, islemNo, tutar);
    if (v.ok && v.taksit > 1) return { durum: 'kontrol', bankaKod: 'taksit', bankaMesaj: 'Ödeme ' + v.taksit + ' taksitle alınmış (tek çekim kuralı)', sorgu: 'Tami sorgusu' };
    if (v.ok) return { durum: 'odendi', onay: v.onay, ref: v.ref || String(islemNo), kart: v.kart, taksit: v.taksit, dogrulama: 'sorgu' };
    if (v.tutarFarki || v.iptal) return { durum: 'kontrol', bankaKod: null, bankaMesaj: v.mesaj, sorgu: 'Tami sorgusu' };
    if (v.sahte) return { durum: 'kontrol', bankaKod: 'SIPARIS', bankaMesaj: v.mesaj, sorgu: 'Tami sorgusu' }; // K-17: sipariş no uyuşmazlığı kontrol
    // K-17: "red" yalnız sunucu sorgusu açıkça başarısız/bulunamadı derse; tarayıcının "başarısız" demesi tek başına yetmez
    if (!v.bulunamadi && !v.basarisiz) return { durum: 'kontrol', bankaKod: v.kod, bankaMesaj: v.mesaj + (basarisizDonus ? ' (tarayıcı başarısız dönüş bildirdi)' : ''), sorgu: 'Tami sorgusu' };
    const msj = g.errorMessage || g.mdErrorMessage || v.mesaj;
    return { durum: 'red', kod: g.errorCode || v.kod || null, mesaj: msj || null, logMesaj: 'Tami: ' + (v.kod ? v.kod + ' ' : '') + (msj || 'bilinmeyen') + (imzaTutar === false ? ' (dönüş imzası tutmadı)' : ''), musteriMesaji: msj && /[^\x00-\x7f]/.test(msj) ? String(msj).slice(0, 200) : 'Ödeme tamamlanamadı.' };
  },

  async sorgu(ctx, a, islemNo) {
    let d; try { d = await cagir(ctx, a, '/payment/query', { orderId: String(islemNo), isTransactionDetail: true }); } catch (e) { return { ok: false, ag: true, mesaj: 'Tami’ye ulaşılamadı' }; }
    const ok = basarili(d) && String(d.paymentStatus || '').toUpperCase() === 'SUCCESS' && (d.orderId == null || String(d.orderId).toLowerCase() === String(islemNo).toLowerCase());
    const h = (Array.isArray(d.transactions) ? d.transactions : []).find(tamamlanmisHareket) || {};
    return { ok, kod: d.errorCode || d.paymentStatus || null, mesaj: d.errorMessage || (ok ? 'Ödeme bulundu (' + (d.orderStatus || '') + ')' : ''), tutar: +d.amount || 0, onay: h.bankAuthCode || null, ref: h.bankReferenceNumber || null, kart: (d.card && (d.card.maskedNumber || d.card.number)) || null };
  },
  // İptal (tam tutar) ve iade (kısmi olabilir) aynı uçtur.
  async iptal(ctx, a, { islemNo }) { return ters(ctx, a, { orderId: String(islemNo) }); },
  async iade(ctx, a, { islemNo, tutar }) { return ters(ctx, a, { orderId: String(islemNo), amount: tutarStr(tutar) }); },

  // Bağlantı testi: kimlikli BIN sorgusu (para çekmez)
  async test(ctx, a) {
    let d; try { d = await cagir(ctx, a, '/installment/bin-info', { binNumber: '45438877' }); } catch (e) { return { ok: false, mesaj: 'Tami’ye ulaşılamadı' }; }
    if (basarili(d)) return { ok: true, mesaj: 'Tami bilgileri kabul etti (' + (a.test ? 'test' : 'canlı') + ' ortamı). Para birimi: TRY.' };
    return { ok: false, mesaj: (d.errorMessage || 'Tami bilgileri reddetti') + (d.errorCode ? ' (' + d.errorCode + ')' : '') };
  },
};

async function ters(ctx, a, veri) {
  let d; try { d = await cagir(ctx, a, '/payment/reverse', veri); } catch (e) { return { ok: false, belirsiz: true, mesaj: 'Tami’ye ulaşılamadı (sonuç belirsiz)' }; }
  return basarili(d) ? { ok: true, kod: null, mesaj: '', onay: d.bankReferenceNumber || null } : { ok: false, kod: d.errorCode || null, mesaj: d.errorMessage || 'İşlem yapılamadı' };
}
