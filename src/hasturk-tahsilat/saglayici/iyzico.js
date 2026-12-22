// iyzico — 3D Secure API (kart formu bizde). iyzico'nun kart alanlarını doğrudan alan bir form ucu yoktur:
// kart bilgisi şifreli bağlantıyla sunucumuza gelir ve anında iyzico'ya iletilir; SAKLANMAZ, günlüğe yazılmaz (Tami ile aynı model).
// Akış: /payment/3dsecure/initialize (callbackUrl ile) → threeDSHtmlContent (base64) müşteriye gösterilir (banka SMS ekranı) →
//       iyzico callbackUrl'e POST eder (status, paymentId, conversationData, conversationId, mdStatus, signature) →
//       imza doğrulanır → /payment/3dsecure/auth → imzalı yanıtta sepet no ve tutar doğrulanır.
// Yetkilendirme (docs.iyzico.com › HMACSHA256 Auth):
//   Authorization: "IYZWSv2 " + base64("apiKey:" + apiKey + "&randomKey:" + rnd + "&signature:" + hex(hmac_sha256(rnd + uri.path + body, secretKey)))
// Yanıt imzası: hex(hmac_sha256(alanlar.join(':'), secretKey)); fiyatların sondaki sıfırları atılır ("10.50" → "10.5").
//   3DS initialize: paymentId, conversationId · 3DS callback: conversationData, conversationId, mdStatus, paymentId, status
//   3DS auth / payment detail: paymentId, currency, basketId, conversationId, paidPrice, price · Refund v2: paymentId, price, currency, conversationId
// Taksit oranları: /payment/iyzipos/installment (binNumber verilmezse tüm kart aileleri için taksit toplamları döner).
// Kaynak: TE src/tohumexpress/odeme/iyzico.js (aynı imza kuralları) ve iyzico resmî SDK alan adları.
import { hmacHex, base64Utf8, esitMi, istek, jsonOku, tutarStr, tutarEsit, adSoyad, kartsiz } from '../yardimci.js';

const API = { canli: 'https://api.iyzipay.com', test: 'https://sandbox-api.iyzipay.com' };
const taban = (a) => (a.test ? API.test : API.canli);
// iyzico fiyat biçimi (resmî SDK formatPrice ile aynı): "12.5", tam sayıda "12.0"
export const fiyat = (n) => { const s = String(parseFloat(tutarStr(n))); return s.includes('.') ? s : s + '.0'; };
export const sifirsiz = (x) => { const s = String(x ?? ''); return s.includes('.') ? s.replace(/0+$/, '').replace(/\.$/, '') : s; };
const rnd = () => String(Date.now()) + Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => String(b % 10)).join('');
const imzala = (a, alanlar) => hmacHex('SHA-256', a.secret_key, alanlar.map((x) => String(x ?? '')).join(':'));

async function cagir(a, yol, veri) {
  const r0 = rnd(), govde = JSON.stringify(veri || {});
  const yetki = 'IYZWSv2 ' + base64Utf8('apiKey:' + a.api_key + '&randomKey:' + r0 + '&signature:' + (await hmacHex('SHA-256', a.secret_key, r0 + yol + govde)));
  const r = await istek(taban(a) + yol, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'x-iyzi-rnd': r0, Authorization: yetki }, body: govde });
  const d = jsonOku(r.metin); if (!d) throw new Error('iyzico yanıtı anlaşılamadı (HTTP ' + r.durum + ')');
  return d;
}

// 3DS auth / payment detail yanıtı: imza, sepet numarası, durum ve tutar doğrulanmadan "ödendi" denmez
async function dogrula(a, d, islemNo, tutar) {
  if (!d || d.status !== 'success') return { ok: false, kod: d && d.errorCode, mesaj: (d && d.errorMessage) || 'iyzico sorgusu başarısız', bulunamadi: true };
  if (!d.signature || !esitMi(await imzala(a, [d.paymentId, d.currency, d.basketId, d.conversationId, sifirsiz(d.paidPrice), sifirsiz(d.price)]), d.signature)) return { ok: false, sahte: true, mesaj: 'iyzico yanıt imzası doğrulanamadı' };
  if (String(d.basketId) !== String(islemNo)) return { ok: false, sahte: true, mesaj: 'Sepet numarası bu ödemeye ait değil' };
  const ps = String(d.paymentStatus || '').toUpperCase();
  if (ps && ps !== 'SUCCESS') return { ok: false, kod: d.errorCode || ps, mesaj: d.errorMessage || 'Ödeme tamamlanmadı' };
  const s = { ok: true, tutar: +d.paidPrice || 0, ref: d.paymentId || null, onay: d.authCode || null, fraud: d.fraudStatus, kart: d.binNumber && d.lastFourDigits ? d.binNumber + '******' + d.lastFourDigits : null, taksit: +d.installment || 1 };
  if (tutar != null && !tutarEsit(s.tutar, tutar)) return { ...s, ok: false, tutarFarki: true, mesaj: 'iyzico’daki tutar farklı (' + d.paidPrice + ')' };
  return s;
}
const detay = async (a, islemNo, tutar) => dogrula(a, await cagir(a, '/payment/detail', { locale: 'tr', conversationId: islemNo, paymentConversationId: islemNo }), islemNo, tutar);

// Taksit oranları: kart ailesi (Bonus, World, Axess…) başına, 100 TL'lik sepette müşterinin ödeyeceği toplamdan (%)
async function oranlar(a) {
  let d; try { d = await cagir(a, '/payment/iyzipos/installment', { locale: 'tr', conversationId: 'oran' + Date.now(), price: '100.0' }); } catch (e) { return { ok: false, mesaj: 'iyzico’ya ulaşılamadı' }; }
  if (d.status !== 'success' || !Array.isArray(d.installmentDetails)) return { ok: false, mesaj: 'iyzico: ' + String(d.errorMessage || 'taksit bilgisi alınamadı').slice(0, 150) };
  const aileler = {}, en = {};
  for (const x of d.installmentDetails) {
    const A = {}, taban0 = +x.price || 100;
    for (const p of x.installmentPrices || []) { const n = +p.installmentNumber, o = Math.round(((+p.totalPrice || 0) / taban0 - 1) * 10000) / 100; if (n >= 2 && n <= 12 && o >= 0 && o < 100) { A[n] = o; en[n] = Math.max(en[n] || 0, o); } }
    if (Object.keys(A).length) aileler[String(x.cardFamilyName || x.bankName || 'kart').slice(0, 30)] = A;
  }
  const secenekler = Object.keys(en).map(Number).sort((x, y) => x - y).map((n) => ({ n, oran: en[n] }));
  if (!secenekler.length) return { ok: false, mesaj: 'iyzico taksit seçeneği bildirmedi (hesabınızda taksit kapalı olabilir).' };
  if (secenekler.every((x) => x.oran === 0)) return { ok: false, mesaj: 'iyzico taksitlerde müşteriye vade farkı yansıtmıyor (komisyonu siz ödüyorsunuz). Oranları sözleşmenize göre elle girin.' };
  return { ok: true, secenekler, aileler };
}

export default {
  kod: 'iyzico', ad: 'iyzico', tur: 'Ödeme kuruluşu', kartTarayicidan: false,
  formHostlari: [], // 3D ekranı iyzico'nun döndürdüğü HTML ile açılır
  alanlar: [
    { ad: 'api_key', etiket: 'API anahtarı', zorunlu: true },
    { ad: 'secret_key', etiket: 'Güvenlik anahtarı (Secret key)', zorunlu: true, gizli: true },
  ],
  not: ['Anahtarlar: iyzico Üye İşyeri Paneli › Ayarlar › Firma Ayarları (test için sandbox-merchant.iyzipay.com).', 'Kart bilgisi şifreli bağlantıyla sunucumuzdan iyzico’ya iletilir (saklanmaz). iyzico’dan API ile 3D ödeme yetkisinin açık olduğundan emin olun.', 'Vade farkını bu sistem hesaplar. iyzico panelinde “vade farkını müşteri öder” ayarı açıksa iyzico tutara ayrıca ekler ve ödeme “Kontrol gerekli”ye düşer; bu ayarı kapalı tutun.'],

  // Kart sunucu üzerinden gider: { islemNo, tutar, taksit, donus, ip, musteri, aciklama }, kart: { ad, no, ay, yil(YYYY), cvv }
  async kartla(a, s, kart) {
    const m = s.musteri || {}, [isim, soyisim] = adSoyad(m.ad || kart.ad), adres = { contactName: String(m.ad || kart.ad || 'Müşteri').slice(0, 100), city: 'İstanbul', country: 'Turkey', address: 'Türkiye' };
    const veri = {
      locale: 'tr', conversationId: s.islemNo, price: fiyat(s.tutar), paidPrice: fiyat(s.tutar), currency: 'TRY', installment: Math.max(1, s.taksit || 1), basketId: s.islemNo, paymentChannel: 'WEB', paymentGroup: 'PRODUCT', callbackUrl: s.donus,
      paymentCard: { cardHolderName: kart.ad, cardNumber: kart.no, expireMonth: kart.ay, expireYear: kart.yil, cvc: kart.cvv, registerCard: 0 },
      buyer: { id: s.islemNo, name: isim, surname: soyisim, gsmNumber: m.tel ? '+90' + m.tel : '+905000000000', email: m.eposta || 'tahsilat@' + new URL(s.donus).hostname, identityNumber: '11111111111', registrationAddress: 'Türkiye', city: 'İstanbul', country: 'Turkey', ip: s.ip || '127.0.0.1' },
      billingAddress: adres,
      basketItems: [{ id: s.islemNo, name: String(s.aciklama || 'Tahsilat ' + s.islemNo).slice(0, 100), category1: 'Tahsilat', itemType: 'VIRTUAL', price: fiyat(s.tutar) }],
    };
    let d; try { d = await cagir(a, '/payment/3dsecure/initialize', veri); } catch (e) { throw new Error('iyzico’ya ulaşılamadı'); }
    if (d.status !== 'success' || !d.threeDSHtmlContent) throw new Error(kartsiz('iyzico ödemeyi başlatamadı' + (d.errorMessage ? ': ' + d.errorMessage : ''), 200));
    if (d.signature && !esitMi(await imzala(a, [d.paymentId, d.conversationId]), d.signature)) throw new Error('iyzico yanıt imzası doğrulanamadı');
    let h = ''; try { h = new TextDecoder().decode(Uint8Array.from(atob(d.threeDSHtmlContent), (c) => c.charCodeAt(0))); } catch (e) {}
    if (!h) throw new Error('iyzico doğrulama sayfası açılamadı');
    return { tip: 'html', html: h };
  },

  async sonuc(a, { islemNo, tutar, govde }) {
    const g = govde || {};
    let v;
    try {
      if (g.paymentId && g.status) {
        if (g.conversationId && String(g.conversationId) !== islemNo) return { durum: 'kontrol', mesaj: 'Dönüşteki işlem numarası bu tahsilata ait değil' };
        const imzaOk = !!g.signature && esitMi(await imzala(a, [g.conversationData, g.conversationId, g.mdStatus, g.paymentId, g.status]), String(g.signature).toLowerCase());
        if (g.status === 'success' && String(g.mdStatus) === '1') {
          if (!imzaOk) return { durum: 'kontrol', mesaj: 'Dönüş imzası tutmadı' };
          v = await dogrula(a, await cagir(a, '/payment/3dsecure/auth', { locale: 'tr', conversationId: islemNo, paymentId: g.paymentId, ...(g.conversationData ? { conversationData: g.conversationData } : {}) }), islemNo, tutar);
        } else return { durum: 'red', kod: 'md' + (g.mdStatus || ''), mesaj: '3D doğrulama tamamlanmadı.' };
      } else v = await detay(a, islemNo, tutar);
    } catch (e) { return { durum: 'kontrol', mesaj: 'iyzico’ya ulaşılamadı' }; }
    if (v.ok && String(v.fraud) === '0') return { durum: 'kontrol', mesaj: 'iyzico ödemeyi incelemeye aldı' };
    if (v.ok) return { durum: 'odendi', onay: v.onay, ref: v.ref, kart: v.kart, taksit: v.taksit, dogrulama: 'iyzico imzalı yanıt' };
    if (v.tutarFarki || v.sahte) return { durum: 'kontrol', mesaj: v.mesaj };
    if (!g.paymentId) return { durum: 'bekle' };
    return { durum: 'red', kod: v.kod || null, mesaj: v.mesaj || 'İşlem bankanız tarafından onaylanmadı.' };
  },
  async sorgu(a, islemNo) { try { return await detay(a, islemNo, null); } catch (e) { return { ok: false, ag: true, mesaj: 'iyzico’ya ulaşılamadı' }; } },
  // İade (v2, ödeme numarasıyla); kısmi olabilir. Başarılı yanıtta imza zorunlu, tutmazsa sonuç belirsiz.
  async iade(a, { islemNo, tutar, ref }) {
    if (!ref) return { ok: false, mesaj: 'iyzico ödeme numarası (paymentId) kayıtlı değil.' };
    let d; try { d = await cagir(a, '/v2/payment/refund', { locale: 'tr', conversationId: islemNo + '-I' + Date.now().toString(36), paymentId: String(ref), price: fiyat(tutar), currency: 'TRY', ip: '127.0.0.1' }); } catch (e) { return { ok: false, belirsiz: true, mesaj: 'iyzico’ya ulaşılamadı (sonuç belirsiz)' }; }
    if (d.status !== 'success') return { ok: false, kod: d.errorCode || null, mesaj: d.errorMessage || 'İade yapılamadı' };
    if (!d.signature || !esitMi(await imzala(a, [d.paymentId, sifirsiz(d.price), d.currency, d.conversationId]), d.signature)) return { ok: false, belirsiz: true, mesaj: 'iyzico iade yanıtının imzası doğrulanamadı; sonucu iyzico panelinden kontrol edin.' };
    return { ok: true, ref: d.paymentTransactionId || null };
  },
  // İptal: yalnız ödemenin alındığı gün, tutarın tamamı
  async iptal(a, { islemNo, ref }) {
    if (!ref) return { ok: false, mesaj: 'iyzico ödeme numarası (paymentId) kayıtlı değil.' };
    let d; try { d = await cagir(a, '/payment/cancel', { locale: 'tr', conversationId: islemNo + '-C', paymentId: String(ref), ip: '127.0.0.1' }); } catch (e) { return { ok: false, belirsiz: true, mesaj: 'iyzico’ya ulaşılamadı (sonuç belirsiz)' }; }
    return d.status === 'success' ? { ok: true, ref: d.authCode || null } : { ok: false, kod: d.errorCode || null, mesaj: d.errorMessage || 'İptal yapılamadı' };
  },
  async bin(a, bin) {
    try { const d = await cagir(a, '/payment/bin/check', { locale: 'tr', conversationId: 'bin' + Date.now(), binNumber: String(bin) });
      if (d.status !== 'success') return null;
      const b = { banka: d.bankName || null, aile: String(d.cardFamily || '').toLowerCase() || null, tip: d.cardType || null, ticari: +d.commercial === 1 };
      // Bu kartla yapılabilecek taksitler (iyzico taksit sorgusu, BIN ile). Alınamazsa bilinmiyor sayılır.
      try { const t = await cagir(a, '/payment/iyzipos/installment', { locale: 'tr', conversationId: 'bint' + Date.now(), binNumber: String(bin), price: '100.0' });
        if (t.status === 'success' && Array.isArray(t.installmentDetails)) { const L = new Set(); for (const x of t.installmentDetails) for (const p of x.installmentPrices || []) if (+p.installmentNumber >= 1) L.add(+p.installmentNumber); if (L.size) b.taksitler = [...L].sort((x, y) => x - y); } } catch (e) { /* bilinmiyor */ }
      return b; } catch (e) { return null; }
  },
  oranlar,
  async test(a) {
    try { const d = await cagir(a, '/payment/bin/check', { locale: 'tr', conversationId: 'baglanti-testi', binNumber: '554960' });
      // Kimlik hatası (1000 imza, 1001 API bilgisi) dışındaki yanıtlar (ör. 5066 BIN bulunamadı) anahtarların kabul edildiğini gösterir
      const kimlikHatasi = ['1000', '1001'].includes(String(d.errorCode)) || /imza|signature|api bilgi|api key|apikey/i.test(String(d.errorMessage));
      return d.status === 'success' || (d.status === 'failure' && d.errorCode && !kimlikHatasi) ? { ok: true, mesaj: 'iyzico anahtarları kabul etti (' + (a.test ? 'test' : 'canlı') + ' ortamı).' } : { ok: false, mesaj: 'iyzico: ' + (d.errorMessage || 'anahtarlar reddedildi') + (d.errorCode ? ' (' + d.errorCode + ')' : '') };
    } catch (e) { return { ok: false, mesaj: 'iyzico’ya ulaşılamadı' }; }
  },
};
