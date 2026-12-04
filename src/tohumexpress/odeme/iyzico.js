// iyzico adaptörü — Ödeme Formu (Checkout Form), iyzico'nun barındırdığı ödeme sayfasına yönlendirme.
// Yetkilendirme (docs.iyzico.com › HMACSHA256 Auth):
//   Authorization: "IYZWSv2 " + base64("apiKey:" + apiKey + "&randomKey:" + rnd + "&signature:" + hex(hmac_sha256(rnd + uri.path + body, secretKey)))
// Yanıt imzası (docs.iyzico.com › Response Signature Validation): hex(hmac_sha256(alanlar.join(':'), secretKey));
//   fiyat alanlarının sondaki sıfırları atılır ("10.50" → "10.5").
//   CF Initialize: conversationId, token
//   CF Retrieve  : paymentStatus, paymentId, currency, basketId, conversationId, paidPrice, price, token
//   /payment/detail: paymentId, currency, basketId, conversationId, paidPrice, price
//   Refund (v2)  : paymentId, price, currency, conversationId
// Akış: CF Initialize → paymentPageUrl'e yönlendirme → iyzico callbackUrl'e (POST /odeme/sonuc) yalnız "token" gönderir →
// sunucu token ile CF Retrieve yapar; imza, sepet no ve tutar doğrulanınca ödendi.
// Bildirim (webhook, docs.iyzico.com › Ek Servisler › Webhook): POST /odeme/bildirim/iyzico, JSON. Başlık X-IYZ-SIGNATURE-V3 =
//   hex(hmac_sha256(secretKey + iyziEventType + iyziPaymentId + token + paymentConversationId + status, secretKey))  (HPP/CF biçimi, token varsa)
//   hex(hmac_sha256(secretKey + iyziEventType + paymentId + paymentConversationId + status, secretKey))            (doğrudan biçim)
// İmza doğrulandıktan sonra karar yine sunucu sorgusuyla (CF Retrieve / payment detail, imzalı yanıt) verilir.
// Ayar KV "odeme:saglayici:iyzico": { aktif, test, api_key, secret_key }.
import { hmacSha256Hex, base64Utf8, esitMi, istek, jsonOku, tutarStr, tutarEsit, adSoyad, gsm } from './yardimci.js';

const URL_CANLI = 'https://api.iyzipay.com', URL_TEST = 'https://sandbox-api.iyzipay.com';
const taban = (a) => (a.test ? URL_TEST : URL_CANLI);
// iyzico fiyat biçimi (resmî SDK formatPrice ile aynı): "12.5", tam sayıda "12.0"
export const fiyat = (n) => { const s = String(parseFloat(tutarStr(n))); return s.includes('.') ? s : s + '.0'; };
// İmza için sondaki sıfırlar atılır
export const sifirsiz = (x) => { const s = String(x ?? ''); return s.includes('.') ? s.replace(/0+$/, '').replace(/\.$/, '') : s; };
const rastgele = () => String(Date.now()) + Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => String(b % 10)).join('');

export async function yetkiBasligi(a, rnd, yol, govde) {
  const imza = await hmacSha256Hex(a.secret_key, rnd + yol + (govde || ''));
  return 'IYZWSv2 ' + base64Utf8('apiKey:' + a.api_key + '&randomKey:' + rnd + '&signature:' + imza);
}
export const yanitImzasi = (a, alanlar) => hmacSha256Hex(a.secret_key, alanlar.map((x) => String(x ?? '')).join(':'));
// Webhook X-IYZ-SIGNATURE-V3 (token varsa HPP biçimi, yoksa doğrudan biçim)
export const webhookImzasi = (a, b) => hmacSha256Hex(a.secret_key, String(a.secret_key) + String(b.iyziEventType ?? '')
  + (b.token ? String(b.iyziPaymentId ?? b.paymentId ?? '') + String(b.token) : String(b.paymentId ?? b.iyziPaymentId ?? '')) + String(b.paymentConversationId ?? '') + String(b.status ?? ''));

async function cagir(ctx, a, yol, veri, yontem = 'POST') {
  const rnd = rastgele(), govde = yontem === 'GET' ? '' : JSON.stringify(veri || {});
  const r = await istek(ctx, taban(a) + yol, { method: yontem, headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'x-iyzi-rnd': rnd, Authorization: await yetkiBasligi(a, rnd, yol, govde) }, ...(govde ? { body: govde } : {}) });
  const d = jsonOku(r.metin); if (!d) throw new Error('iyzico yanıtı anlaşılamadı');
  return d;
}

// CF Retrieve / payment detail yanıtını doğrular: { ok, durum, ... }
async function odemeDogrula(a, d, islemNo, tutar, yol) {
  if (!d || d.status !== 'success') return { ok: false, kod: d && d.errorCode, mesaj: (d && d.errorMessage) || 'iyzico sorgusu başarısız' };
  const alanlar = yol === 'cf' ? [d.paymentStatus, d.paymentId, d.currency, d.basketId, d.conversationId, sifirsiz(d.paidPrice), sifirsiz(d.price), d.token]
    : [d.paymentId, d.currency, d.basketId, d.conversationId, sifirsiz(d.paidPrice), sifirsiz(d.price)];
  if (!d.signature || !esitMi(await yanitImzasi(a, alanlar), d.signature)) return { ok: false, sahte: true, mesaj: 'iyzico yanıt imzası doğrulanamadı' };
  if (String(d.basketId) !== String(islemNo)) return { ok: false, sahte: true, mesaj: 'Sepet numarası bu ödemeye ait değil' };
  const basarili = (d.paymentStatus || '').toUpperCase() === 'SUCCESS' || (yol !== 'cf' && !d.paymentStatus && d.status === 'success');
  if (!basarili) return { ok: false, kod: d.errorCode || d.paymentStatus || null, mesaj: d.errorMessage || 'Ödeme tamamlanmadı' };
  if (tutar != null && !tutarEsit(d.paidPrice, tutar)) return { ok: false, tutarFarki: true, mesaj: 'Tutar uyuşmuyor (' + d.paidPrice + ')' };
  return { ok: true, tutar: +d.paidPrice || 0, paymentId: d.paymentId, fraud: d.fraudStatus, onay: d.authCode || null, kart: d.binNumber && d.lastFourDigits ? d.binNumber + '******' + d.lastFourDigits : null, taksit: +d.installment || 1 };
}

export default {
  kod: 'iyzico',
  sira: 30,
  ad: 'iyzico',
  baslik: 'iyzico',
  aciklama: 'Ödeme kuruluşu. Müşteri iyzico’nun güvenli ödeme sayfasına yönlendirilir; sonuç sunucudan iyzico’ya sorgulanıp imzayla doğrulanır.',
  tur: 'odeme-kurulusu',
  akis: 'yonlendir',
  kartAlani: false,
  taksit: true,
  testOrtami: true,
  bildirimUrl: true,
  alanlar: [
    { ad: 'api_key', etiket: 'API anahtarı', zorunlu: true, uzunluk: 120, ipucu: 'sandbox-… ya da canlı anahtar' },
    { ad: 'secret_key', etiket: 'Güvenlik anahtarı (Secret key)', zorunlu: true, gizli: true, uzunluk: 120 },
  ],
  panelNotu: (u) => [
    'API ve güvenlik anahtarı: iyzico Üye İşyeri Paneli › Ayarlar › Firma Ayarları (test için sandbox-merchant.iyzipay.com).',
    'Dönüş adresi (callbackUrl) her ödemede otomatik gönderilir: ' + u.donus + ' — iyzico panelinde ayrıca tanımlanması gerekmez; alan adınız https olmalı.',
    'Taksit kapalıdır: her ödemede yalnız tek çekim (enabledInstallments: [1]) gönderilir.',
    'İsteğe bağlı bildirim (webhook): iyzico panelinde Ayarlar › Firma Ayarları › İşyeri Bildirimleri’ne şu adresi yazın: ' + (u.bildirim || '/odeme/bildirim/iyzico') + '. İmzalı bildirim (X-IYZ-SIGNATURE-V3) için iyzico’dan imza özelliğini açtırın (entegrasyon@iyzico.com); imzasız bildirim kabul edilmez. Bildirim olmasa da sonuç dönüşte ve saatlik mutabakatta sunucudan sorgulanır.',
  ],

  async baslat(ctx, a, s) {
    const m = s.musteri || {}, ad = m.adres || {}, [isim, soyisim] = adSoyad(m.ad), fiziksel = s.fiziksel !== false;
    const adresMetni = String([ad.mahalle, ad.adres, ad.ilce].filter(Boolean).join(' ') || 'Türkiye').slice(0, 300), sehir = String(ad.il || 'İstanbul').slice(0, 60);
    const adres = { contactName: String(m.ad || isim + ' ' + soyisim).slice(0, 100), city: sehir, country: 'Turkey', address: adresMetni, ...(ad.posta ? { zipCode: String(ad.posta) } : {}) };
    const veri = {
      locale: 'tr', conversationId: s.islemNo, price: fiyat(s.tutar), paidPrice: fiyat(s.tutar), currency: 'TRY', basketId: s.islemNo, paymentGroup: 'PRODUCT', callbackUrl: s.donus,
      enabledInstallments: [1], // TEK ÇEKİM (kullanıcı kuralı)
      // gsmNumber zorunlu (CF Initialize şeması). Telefon yoksa diğer sağlayıcılardaki yedekle (PayTR 05000000000) aynı numara gönderilir.
      buyer: { id: String(m.eposta || s.islemNo).slice(0, 100), name: isim, surname: soyisim, gsmNumber: gsm(m.tel) || '+905000000000', email: m.eposta || ('odeme@' + new URL(s.donus).hostname),
        identityNumber: /^\d{11}$/.test(String(m.tckn || '')) ? String(m.tckn) : '11111111111', registrationAddress: adresMetni, city: sehir, country: 'Turkey', ip: s.ip || undefined },
      ...(fiziksel ? { shippingAddress: adres } : {}), billingAddress: adres,
      // Sepet tek satır: indirim/kargo/puan düşülmüş toplam tutar (iyzico satır toplamının fiyata eşit olmasını ister)
      basketItems: [{ id: s.islemNo, name: String(s.aciklama || 'Sipariş ' + s.islemNo).slice(0, 100), category1: s.kategori || 'Genel', itemType: fiziksel ? 'PHYSICAL' : 'VIRTUAL', price: fiyat(s.tutar) }],
    };
    let d; try { d = await cagir(ctx, a, '/payment/iyzipos/checkoutform/initialize/auth/ecom', veri); } catch (e) { throw new Error('iyzico’ya ulaşılamadı'); }
    if (d.status !== 'success' || !d.paymentPageUrl) throw new Error('iyzico ödeme başlatılamadı' + (d.errorMessage ? ': ' + String(d.errorMessage).slice(0, 200) : ''));
    if (!d.signature || !esitMi(await yanitImzasi(a, [d.conversationId, d.token]), d.signature)) throw new Error('iyzico yanıt imzası doğrulanamadı');
    return { tip: 'yonlendir', url: d.paymentPageUrl };
  },

  // iyzico callbackUrl'e POST ile yalnız token gönderir. Token ile sunucudan sonuç alınır.
  async sonuc(ctx, a, { islemNo, tutar, govde }) {
    const token = String((govde || {}).token || '').slice(0, 200);
    let v;
    try {
      v = token ? await odemeDogrula(a, await cagir(ctx, a, '/payment/iyzipos/checkoutform/auth/ecom/detail', { locale: 'tr', conversationId: islemNo, token }), islemNo, tutar, 'cf')
        : await odemeDogrula(a, await cagir(ctx, a, '/payment/detail', { locale: 'tr', conversationId: islemNo, paymentConversationId: islemNo }), islemNo, tutar, 'detay');
    } catch (e) { return token ? { durum: 'kontrol', bankaKod: null, bankaMesaj: null, sorgu: 'iyzico’ya ulaşılamadı' } : { durum: 'bekle' }; }
    if (v.ok && String(v.fraud) === '0') return { durum: 'kontrol', bankaKod: 'fraud', bankaMesaj: 'iyzico ödemeyi incelemeye aldı (fraudStatus 0)', sorgu: null }; // iyzico onaylayınca panelden kontrol
    if (v.ok) return { durum: 'odendi', onay: v.onay, ref: v.paymentId, kart: v.kart, taksit: v.taksit, dogrulama: 'sorgu' };
    // imzası tutmayan yanıt ya da başka sepetin sonucu: "red" verilmez (para çekilmiş olabilir), elle kontrol
    if (v.tutarFarki || v.sahte) return { durum: 'kontrol', bankaKod: null, bankaMesaj: v.mesaj, sorgu: 'iyzico sorgusu' };
    if (!token) return { durum: 'bekle' };
    return { durum: 'red', kod: v.kod || null, mesaj: v.mesaj || null, logMesaj: 'iyzico: ' + (v.kod ? v.kod + ' ' : '') + (v.mesaj || 'bilinmeyen'), musteriMesaji: v.mesaj && /[^\x00-\x7f]/.test(v.mesaj) ? v.mesaj : 'Ödeme tamamlanamadı.' };
  },

  // Webhook (isteğe bağlı; iyzico panelinde "İşyeri Bildirimleri" ve imza özelliği açılmalı). İmza tutmazsa 401 (iyzico yeniden dener).
  async bildirim(ctx, a, b, basliklar) {
    const imza = String((basliklar && typeof basliklar.get === 'function' ? basliklar.get('X-IYZ-SIGNATURE-V3') : '') || '').trim().toLowerCase();
    const islemNo = String((b && b.paymentConversationId) || '');
    if (!b || !imza || !islemNo || !a.secret_key) return { gecerli: false, yanit: 'bad signature', durumKodu: 401 };
    if (!esitMi(await webhookImzasi(a, b), imza)) return { gecerli: false, yanit: 'bad signature', durumKodu: 401 };
    const st = String(b.status || '').toUpperCase();
    if (st !== 'SUCCESS' && st !== 'FAILURE') return { gecerli: true, islemNo, yanit: 'OK', durum: 'bekle' }; // INIT_THREEDS, CALLBACK_THREEDS …: ara olay
    let v;
    try {
      v = b.token ? await odemeDogrula(a, await cagir(ctx, a, '/payment/iyzipos/checkoutform/auth/ecom/detail', { locale: 'tr', conversationId: islemNo, token: String(b.token).slice(0, 200) }), islemNo, null, 'cf')
        : await odemeDogrula(a, await cagir(ctx, a, '/payment/detail', { locale: 'tr', conversationId: islemNo, paymentConversationId: islemNo }), islemNo, null, 'detay');
    } catch (e) { return { gecerli: true, islemNo, yanit: 'RETRY', durumKodu: 503 }; }
    if (v.ok && String(v.fraud) === '0') return { gecerli: true, islemNo, yanit: 'OK', durum: 'kontrol', bankaMesaj: 'iyzico ödemeyi incelemeye aldı (fraudStatus 0)' };
    if (v.ok) return { gecerli: true, islemNo, yanit: 'OK', durum: 'odendi', tutar: v.tutar, onay: v.onay, ref: v.paymentId, kart: v.kart, taksit: v.taksit };
    if (v.sahte) return { gecerli: true, islemNo, yanit: 'OK', durum: 'kontrol', bankaMesaj: v.mesaj };
    return { gecerli: true, islemNo, yanit: 'OK', durum: 'red', kod: v.kod || null, mesaj: v.mesaj || null };
  },
  bildirimTutarUyar: (r, beklenen) => tutarEsit(r.tutar, beklenen),

  // Panel sorgusu: yanıt imzası ve sepet numarası doğrulanmadan "ödeme bulundu" denmez.
  async sorgu(ctx, a, islemNo, args = {}) {
    let d; try { d = await cagir(ctx, a, '/payment/detail', { locale: 'tr', conversationId: islemNo, paymentConversationId: islemNo }); } catch (e) { return { ok: false, ag: true, mesaj: 'iyzico’ya ulaşılamadı' }; }
    const v = await odemeDogrula(a, d, islemNo, args.tutar != null ? args.tutar : null, 'detay');
    return { ok: !!v.ok, kod: v.kod || d.errorCode || null, mesaj: v.ok ? 'Ödeme bulundu' : (v.mesaj || d.errorMessage || ''), tutar: +d.paidPrice || 0, onay: d.authCode || null, ref: d.paymentId || null, kart: d.lastFourDigits ? '****' + d.lastFourDigits : null };
  },

  // İade (v2, ödeme numarasıyla; sepet tek satır olduğundan önerilen yöntem). Kısmi olabilir.
  async iade(ctx, a, { islemNo, tutar, bilgi, ip }) {
    const pid = bilgi && bilgi.ref; if (!pid) return { ok: false, mesaj: 'iyzico ödeme numarası (paymentId) kayıtlı değil.' };
    const cid = islemNo + '-I' + Date.now().toString(36);
    let d; try { d = await cagir(ctx, a, '/v2/payment/refund', { locale: 'tr', conversationId: cid, paymentId: String(pid), price: fiyat(tutar), currency: 'TRY', ip: ip || '127.0.0.1' }); }
    catch (e) { return { ok: false, belirsiz: true, mesaj: 'iyzico’ya ulaşılamadı (iade sonucu belirsiz)' }; }
    if (d.status !== 'success') return { ok: false, kod: d.errorCode || null, mesaj: d.errorMessage || 'İade yapılamadı' };
    // Başarılı iade yanıtında imza ZORUNLU (paymentId, price, currency, conversationId). İmzasız/tutmayan yanıt: iade yapılmış olabilir → belirsiz.
    if (!d.signature || !esitMi(await yanitImzasi(a, [d.paymentId, sifirsiz(d.price), d.currency, d.conversationId]), d.signature)) return { ok: false, belirsiz: true, mesaj: 'iyzico iade yanıtının imzası doğrulanamadı; sonucu iyzico panelinden kontrol edin.' };
    return { ok: true, kod: null, mesaj: '', onay: d.paymentTransactionId || null };
  },
  // İptal: yalnız ödemenin alındığı gün, tutarın tamamı.
  async iptal(ctx, a, { islemNo, bilgi, ip }) {
    const pid = bilgi && bilgi.ref; if (!pid) return { ok: false, mesaj: 'iyzico ödeme numarası (paymentId) kayıtlı değil.' };
    let d; try { d = await cagir(ctx, a, '/payment/cancel', { locale: 'tr', conversationId: islemNo + '-C', paymentId: String(pid), ip: ip || '127.0.0.1' }); }
    catch (e) { return { ok: false, belirsiz: true, mesaj: 'iyzico’ya ulaşılamadı (iptal sonucu belirsiz)' }; }
    return d.status === 'success' ? { ok: true, kod: null, mesaj: '', onay: d.authCode || null } : { ok: false, kod: d.errorCode || null, mesaj: d.errorMessage || 'İptal yapılamadı' };
  },

  // Bağlantı testi: kimlik doğrulaması gerektiren BIN sorgusu (ödeme oluşturmaz)
  async test(ctx, a) {
    try { const d = await cagir(ctx, a, '/payment/bin/check', { locale: 'tr', conversationId: 'baglanti-testi', binNumber: '535805' });
      return d.status === 'success' ? { ok: true, mesaj: 'iyzico anahtarları kabul etti (' + (a.test ? 'test' : 'canlı') + ' ortamı).' } : { ok: false, mesaj: d.errorMessage || 'iyzico anahtarları reddetti' + (d.errorCode ? ' (' + d.errorCode + ')' : '') };
    } catch (e) { return { ok: false, mesaj: 'iyzico’ya ulaşılamadı' }; }
  },
};
