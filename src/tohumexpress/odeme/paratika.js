// Paratika adaptörü — Ortak Ödeme Sayfası (HPP), SESSIONTOKEN akışı.
// Akış: sunucu ACTION=SESSIONTOKEN (SESSIONTYPE=PAYMENTSESSION) ile oturum anahtarı alır → müşteri Paratika ödeme sayfasına
// (<hpp_adres>/<sessionToken>) yönlendirilir → Paratika sonucu RETURNURL'e (POST /odeme/sonuc) gönderir →
// sunucu (varsa) sdSha512 imzasını doğrular ve ACTION=QUERYTRANSACTION ile işlemi Paratika'dan sorgular; tutar eşleşince ödendi.
// İade: ACTION=REFUND (kısmi olabilir), iptal: ACTION=VOID (gün sonundan önce). Kimlik: MERCHANT, MERCHANTUSER, MERCHANTPASSWORD.
// Ayar KV "odeme:saglayici:paratika": { aktif, test, merchant, kullanici, sifre, gizli_anahtar, api_adres, hpp_adres }.
//
// DOKÜMANLA DOĞRULA (docs.paratika.com.tr bu oturumda erişilemedi; aşağıdakiler bilinen entegrasyonlardan alındı):
//   - API adresleri: canlı https://vpos.paratika.com.tr/paratika/api/v2, test https://test.paratika.com.tr/paratika/api/v2
//   - HPP adresi: canlı https://vpos.paratika.com.tr/payment/<sessionToken>, test https://test.paratika.com.tr/payment/<sessionToken>
//     (panelde "API adresi" ve "Ödeme sayfası adresi" alanlarından değiştirilebilir)
//   - Dönüş imzası: sdSha512 = hex(sha512(merchantPaymentId|customerId|sessionToken|responseCode|random|<gizli anahtar>))
//     Gizli anahtar yazılmazsa imza denetlenmez; ödeme her durumda QUERYTRANSACTION ile doğrulanır.
//   - ORDERITEMS: URL kodlanmış JSON [{productCode,name,description,quantity,amount}]
//   - HPP'de taksit seçeneğinin kapatılması: oturum parametresi doğrulanamadı; Paratika üye işyeri panelinden taksit kapatılmalı.
import { sha512Hex, esitMi, formPost, jsonOku, tutarStr, tutarEsit } from './yardimci.js';

const ADRES = { canli: { api: 'https://vpos.paratika.com.tr/paratika/api/v2', hpp: 'https://vpos.paratika.com.tr/payment' }, test: { api: 'https://test.paratika.com.tr/paratika/api/v2', hpp: 'https://test.paratika.com.tr/payment' } };
const adres = (a) => { const v = a.test ? ADRES.test : ADRES.canli; return { api: (a.api_adres || v.api).replace(/\/+$/, ''), hpp: (a.hpp_adres || v.hpp).replace(/\/+$/, '') }; };
export const donusImzasi = (a, b) => sha512Hex([b.merchantPaymentId, b.customerId, b.sessionToken, b.responseCode, b.random, a.gizli_anahtar].map((x) => String(x ?? '')).join('|'));

async function cagir(ctx, a, alanlar) {
  const r = await formPost(ctx, adres(a).api, { ...alanlar, MERCHANT: a.merchant, MERCHANTUSER: a.kullanici, MERCHANTPASSWORD: a.sifre });
  const d = jsonOku(r.metin); if (!d) throw new Error('Paratika yanıtı anlaşılamadı'); return d;
}
const hataMetni = (d) => (d && (d.errorMsg || d.responseMsg || d.pgTranErrorText)) || 'Paratika isteği başarısız';

async function oturum(ctx, a, s) {
  const m = s.musteri || {}, kalem = [{ productCode: String(s.islemNo), name: String(s.aciklama || 'Sipariş ' + s.islemNo).slice(0, 100), description: String(s.aciklama || 'Sipariş').slice(0, 100), quantity: 1, amount: +tutarStr(s.tutar) }];
  const d = await cagir(ctx, a, {
    ACTION: 'SESSIONTOKEN', SESSIONTYPE: 'PAYMENTSESSION', MERCHANTPAYMENTID: s.islemNo, AMOUNT: tutarStr(s.tutar), CURRENCY: 'TRY', RETURNURL: s.donus,
    CUSTOMER: String(m.eposta || s.islemNo).slice(0, 100), CUSTOMERNAME: String(m.ad || 'Müşteri').slice(0, 100), ...(m.eposta ? { CUSTOMEREMAIL: m.eposta } : {}), ...(m.tel ? { CUSTOMERPHONE: String(m.tel).replace(/\D/g, '').slice(-10) } : {}),
    ...(s.ip ? { CUSTOMERIP: s.ip } : {}), ORDERITEMS: encodeURIComponent(JSON.stringify(kalem)),
  });
  if (d.responseCode !== '00' || !d.sessionToken) throw new Error('Paratika ödeme başlatılamadı: ' + String(hataMetni(d)).slice(0, 200));
  return d.sessionToken;
}

// QUERYTRANSACTION: siparişe ait tüm işlemler gelir (satış, iade, iptal); onaylı satış ve iptal kayıtları ayrıştırılır.
async function sorgula(ctx, a, islemNo) {
  let d; try { d = await cagir(ctx, a, { ACTION: 'QUERYTRANSACTION', MERCHANTPAYMENTID: islemNo }); } catch (e) { return { ok: false, ag: true, mesaj: 'Paratika’ya ulaşılamadı' }; }
  const L = Array.isArray(d.transactionList) ? d.transactionList : [];
  const satis = L.find((x) => /^(SALE|POSTAUTH)$/i.test(x.transactionType || '') && x.transactionStatus === 'AP');
  const iptal = L.some((x) => /^VOID$/i.test(x.transactionType || '') && x.transactionStatus === 'AP');
  if (!satis) { const son = L[L.length - 1]; return { ok: false, kod: (son && (son.pgTranErrorCode || son.transactionStatus)) || d.errorCode || null, mesaj: (son && son.pgTranErrorText) || (L.length ? 'Onaylı satış yok' : 'İşlem bulunamadı') }; }
  return { ok: !iptal, iptal, tutar: +String(satis.amount ?? 0).replace(',', '.') || 0, onay: satis.authCode || null, ref: satis.pgTranId || null, kart: satis.bin && satis.panLast4 ? satis.bin + '******' + satis.panLast4 : null, taksit: +satis.installmentCount || 0 };
}

export default {
  kod: 'paratika',
  sira: 40,
  ad: 'Paratika',
  baslik: 'Paratika',
  aciklama: 'Ödeme kuruluşu (birden çok banka POS’unu tek yerden yönetir). Müşteri Paratika’nın ortak ödeme sayfasına yönlendirilir; sonuç sunucudan sorgulanır.',
  tur: 'odeme-kurulusu',
  akis: 'yonlendir',
  kartAlani: false,
  taksit: true,
  testOrtami: true,
  bildirimUrl: false,
  alanlar: [
    { ad: 'merchant', etiket: 'Üye işyeri no (MERCHANT)', zorunlu: true, uzunluk: 40 },
    { ad: 'kullanici', etiket: 'API kullanıcısı (MERCHANTUSER)', zorunlu: true, uzunluk: 120 },
    { ad: 'sifre', etiket: 'API şifresi (MERCHANTPASSWORD)', zorunlu: true, gizli: true, uzunluk: 120 },
    { ad: 'gizli_anahtar', etiket: 'Dönüş imzası anahtarı (isteğe bağlı; sdSha512)', gizli: true, uzunluk: 200 },
    { ad: 'api_adres', etiket: 'API adresi (boş: varsayılan)', tur: 'url', uzunluk: 200, ipucu: 'https://vpos.paratika.com.tr/paratika/api/v2' },
    { ad: 'hpp_adres', etiket: 'Ödeme sayfası adresi (boş: varsayılan)', tur: 'url', uzunluk: 200, ipucu: 'https://vpos.paratika.com.tr/payment' },
  ],
  panelNotu: (u) => [
    'Paratika üye işyeri panelinde bir API kullanıcısı (rolü “API”) oluşturun; kullanıcı adı ve şifresini buraya yazın.',
    'Dönüş adresi (RETURNURL) her ödemede otomatik gönderilir: ' + u.donus + '. Paratika panelinde izinli dönüş alan adı istenirse alan adınızı (https) ekleyin.',
    'Ödeme sayfasında taksit seçeneklerini Paratika panelinden kapatın (kural: tek çekim).',
    'Paratika API için IP izni istenirse: Cloudflare Worker’ların sabit IP’si yoktur; IP kısıtlamasını kapatın ya da Paratika ile görüşün.',
  ],

  async baslat(ctx, a, s) {
    let t; try { t = await oturum(ctx, a, s); } catch (e) { throw new Error(/Paratika/.test(e.message) ? e.message : 'Paratika’ya ulaşılamadı'); }
    return { tip: 'yonlendir', url: adres(a).hpp + '/' + encodeURIComponent(t) };
  },

  async sonuc(ctx, a, { islemNo, tutar, govde }) {
    const b = govde || {};
    if (b.merchantPaymentId && String(b.merchantPaymentId) !== String(islemNo)) return { durum: 'red', kod: null, mesaj: 'İşlem numarası uyuşmuyor', logMesaj: 'Paratika: dönüşteki işlem numarası uyuşmuyor', musteriMesaji: 'Ödeme doğrulanamadı.' };
    const imzaVar = !!(a.gizli_anahtar && b.sdSha512), imza = imzaVar && esitMi(await donusImzasi(a, b), String(b.sdSha512).toLowerCase());
    if (imzaVar && !imza) return { durum: 'red', kod: null, mesaj: 'Dönüş imzası geçersiz', logMesaj: 'Paratika: dönüş imzası geçersiz (sahte istek olabilir)', musteriMesaji: 'Ödeme doğrulanamadı.' };
    const s = await sorgula(ctx, a, islemNo);
    if (s.ok && tutarEsit(s.tutar, tutar)) return { durum: 'odendi', onay: s.onay, ref: s.ref, kart: s.kart, taksit: s.taksit, dogrulama: 'sorgu' };
    if (s.ok) return { durum: 'kontrol', bankaKod: null, bankaMesaj: 'Tutar uyuşmuyor (' + s.tutar + ')', sorgu: 'Paratika sorgusu' };
    if (s.ag) return b.responseCode === '00' ? { durum: 'kontrol', bankaKod: '00', bankaMesaj: b.responseMsg || null, sorgu: s.mesaj } : { durum: 'bekle' };
    if (b.responseCode === '00') return { durum: 'kontrol', bankaKod: '00', bankaMesaj: 'Dönüş başarılı ama sorguda onaylı satış yok', sorgu: s.mesaj };
    if (!b.responseCode) return { durum: 'bekle' };
    return { durum: 'red', kod: b.responseCode || s.kod || null, mesaj: b.errorMsg || b.responseMsg || s.mesaj || null, logMesaj: 'Paratika: ' + (b.responseCode ? b.responseCode + ' ' : '') + (b.errorMsg || b.responseMsg || s.mesaj || 'bilinmeyen'), musteriMesaji: 'Ödeme bankanız tarafından onaylanmadı.' };
  },

  async sorgu(ctx, a, islemNo) { const s = await sorgula(ctx, a, islemNo); return { ok: s.ok, kod: s.kod || null, mesaj: s.mesaj || (s.ok ? 'Ödeme bulundu' : s.iptal ? 'İptal edilmiş' : ''), tutar: s.tutar || 0, onay: s.onay || null, ref: s.ref || null, kart: s.kart || null, ag: s.ag }; },

  async iade(ctx, a, { islemNo, tutar }) {
    let d; try { d = await cagir(ctx, a, { ACTION: 'REFUND', MERCHANTPAYMENTID: islemNo, AMOUNT: tutarStr(tutar), CURRENCY: 'TRY' }); } catch (e) { return { ok: false, mesaj: 'Paratika’ya ulaşılamadı' }; }
    return d.responseCode === '00' ? { ok: true, kod: null, mesaj: '', onay: d.pgTranId || null } : { ok: false, kod: d.errorCode || d.responseCode || null, mesaj: hataMetni(d) };
  },
  async iptal(ctx, a, { islemNo }) {
    let d; try { d = await cagir(ctx, a, { ACTION: 'VOID', MERCHANTPAYMENTID: islemNo }); } catch (e) { return { ok: false, mesaj: 'Paratika’ya ulaşılamadı' }; }
    return d.responseCode === '00' ? { ok: true, kod: null, mesaj: '', onay: d.pgTranId || null } : { ok: false, kod: d.errorCode || d.responseCode || null, mesaj: hataMetni(d) };
  },

  // Bağlantı testi: 1,00 TL'lik ödeme oturumu açılır (çekim yapılmaz; kullanılmazsa süresi dolar).
  async test(ctx, a) {
    try { await oturum(ctx, a, { islemNo: 'TEST' + Date.now().toString(36).toUpperCase(), tutar: 1, donus: (ctx.origin || 'https://example.com') + '/odeme/sonuc', ip: ctx.ip, musteri: { ad: 'Test' }, aciklama: 'Bağlantı testi' }); return { ok: true, mesaj: 'Paratika oturum anahtarı verdi; bilgiler doğru.' }; }
    catch (e) { return { ok: false, mesaj: e.message }; }
  },
};
