// Lidio adaptörü — Hosted ödeme sayfası (StartHostedPaymentProcess).
// Akış: sunucu StartHostedPaymentProcess ile redirectURL alır (5 dk geçerli) → müşteri Lidio'nun 3D ödeme sayfasına yönlendirilir
// (kart bilgisi Lidio'da girilir) → Lidio müşteriyi returnUrl'e (/odeme/sonuc) sorgu dizgisiyle (OrderId, Result, SystemTransId…) döndürür →
// sunucu GetHostedPaymentStatus ile sorgular: paymentResult = Success, sahtekârlık kontrolü bitmiş ve riskli değil, sipariş no ve
// istenen tutar eşleşiyorsa ödendi. Dönüş sorgu dizgisi kullanıcı tarafından değiştirilebilir; yalnız sorgu anahtarı olarak kullanılır.
// Lidio ayrıca notificationUrl'e (/odeme/bildirim/lidio) bildirim gönderir: ParametersHash = base64(sha256(hamGövde + API şifresi)).
//
// Kaynak: developer.lidio.com ve lab.lidio.com bu oturumdan açılamadı. Alanlar, adresler ve imza resmî olmayan PHP SDK'sından alındı
// (serkannyildirim/lidio-php-sdk v0.1.0, GitHub) ve arama özetindeki resmî sayfa içerikleriyle karşılaştırıldı.
// Tutar JSON sayısı, ondalık TL (150.5); para birimi "TRY".
//
// Sözleşmeye ek:
//   - bildirim(ctx, a, hamGovde, basliklar): imza ham gövde üzerinden hesaplandığı için gövde AYRIŞTIRILMADAN (metin) verilmelidir;
//     4. parametre istek başlıklarıdır (ParametersHash). Lidio'dan bildirimlerin JSON ve başarı yanıtının "OK" olması istenmelidir.
//   - Sonuç "bekle" olabilir (sahtekârlık kontrolü sürerken); katman sayfayı yenileyip tekrar sorar.
//   - iade: POST {kök}/Refund { orderId, totalAmount, currency: "TRY" } (resmî olmayan WHMCS modülünden; başarıda result = "Success").
//     iptal: ayrı bir aynı gün iptal servisi doğrulanamadı; tam tutarlı iade olarak yapılır (tutar verilmezse sorgudaki tutar).
import { esitMi, istek, jsonOku, yuvarla, tutarEsit, temiz, gsm } from './yardimci.js';
import { b64 } from './ek-yardimci.js';

const URL_CANLI = 'https://api.lidio.com'; // DOKÜMANLA DOĞRULA: canlı adres (SDK "dokümandan" diyor, Lidio ile teyit edilmeli)
const URL_TEST = 'https://test.lidio.com/api';
const kok = (a) => (a.test ? URL_TEST : URL_CANLI);

// İmza ham gövde BAYTLARI üzerinden: base64(sha256(gövdeBaytları + utf8(apiŞifresi))). Metne çevirmek BOM'u (EF BB BF) düşürür, bu yüzden
// katman gövdeyi Uint8Array olarak verir; metin verilirse UTF-8 baytlarına çevrilir.
export async function bildirimImzasi(hamGovde, apiSifre) {
  const g = hamGovde instanceof Uint8Array ? hamGovde : new TextEncoder().encode(String(hamGovde)), s = new TextEncoder().encode(String(apiSifre));
  const t = new Uint8Array(g.length + s.length); t.set(g, 0); t.set(s, g.length);
  return b64(await crypto.subtle.digest('SHA-256', t));
}

async function api(ctx, a, yontem, govde) {
  const anahtar = String(a.api_key || '').replace(/^MxS2S\s+/i, '').trim();
  let r; try { r = await istek(ctx, kok(a) + '/' + yontem, { method: 'POST', headers: { MerchantCode: a.isyeri_kodu, Authorization: 'MxS2S ' + anahtar, 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(govde) }); }
  catch (e) { return { ok: false, ag: true, mesaj: 'Lidio’ya ulaşılamadı' }; }
  const d = jsonOku(r.metin); if (!d) return { ok: false, ag: true, mesaj: 'Lidio yanıtı anlaşılamadı (HTTP ' + r.durum + ')' };
  return { ok: true, veri: d };
}

async function durumSorgu(ctx, a, islemNo, systemTransId) {
  const g = { orderId: String(islemNo) }; if (systemTransId) g.systemTransId = String(systemTransId);
  const r = await api(ctx, a, 'GetHostedPaymentStatus', g);
  if (!r.ok) return r;
  const d = r.veri;
  if (d.result !== 'Success') return { ok: false, bulunamadi: d.result === 'TransactionNotFound', kod: d.result || null, mesaj: d.resultMessage || d.resultDetail || d.result || 'Sorgu başarısız' };
  const liste = Array.isArray(d.paymentList) ? d.paymentList : [], p = liste[0] || {}, pi = d.processInfo || {};
  const fraud = (p.fraudControlInfo || {}).fraudControlResult || null, otoIptal = liste.some((x) => x.fraudControlInfo && x.fraudControlInfo.isAutoCancelled === true);
  const sonuc = String(d.paymentResult || '');
  return { ok: true, sonuc, siparis: String(pi.orderId || p.orderId || ''), istenen: +(pi.totalAmountRequested ?? p.amountRequested ?? 0) || 0, islenen: +(pi.totalAmountProcessed ?? p.amountProcessed ?? 0) || 0,
    paraBirimi: p.currency || null, fraud, otoIptal,
    odendi: sonuc === 'Success' && !otoIptal && fraud !== 'RiskDetected' && fraud !== 'InProcess',
    bekliyor: ['NewProcess', 'WaitingForApproval', 'Pending', 'UnexpectedState'].includes(sonuc) || (sonuc === 'Success' && fraud === 'InProcess' && !otoIptal),
    basarisiz: ['Refused', 'CardExpired', 'Cancelled', 'UserAuthError'].includes(sonuc) || otoIptal || (sonuc === 'Success' && fraud === 'RiskDetected'),
    ref: p.systemTransId || null, kart: (p.instrumentDetail && p.instrumentDetail.card && p.instrumentDetail.card.maskedCardNumber) || null, taksit: +p.installmentCount || 1,
    mesaj: (p.resultCategory && p.resultCategory.recommendedUIMessageTR) || d.resultMessage || sonuc };
}

// Para birimi TRY olmalı; istenen tutar ve (sağlayıcı bildiriyorsa, > 0) işlenen tutar sipariş tutarına eşit olmalı (kısmi işlem ödendi sayılmaz).
const paraTamam = (s) => !s.paraBirimi || String(s.paraBirimi).toUpperCase() === 'TRY';
const tutarTamam = (s, tutar) => tutarEsit(s.istenen, tutar) && (!(s.islenen > 0) || tutarEsit(s.islenen, tutar));
const kabul = (s, islemNo, tutar) => s.ok && s.odendi && s.siparis === String(islemNo) && tutarTamam(s, tutar) && paraTamam(s);

export default {
  kod: 'lidio',
  ad: 'Lidio',
  baslik: 'Lidio',
  aciklama: 'Ödeme kuruluşu. Sabit IP izni ister.',
  tur: 'odeme-kurulusu',
  kv: 'odeme:saglayici:lidio', // katmanın tek KV biçimi
  akis: 'yonlendir',
  kartAlani: false,
  taksit: true,
  testOrtami: true,
  bildirimUrl: true,
  bildirimHam: true, // bildirim(ctx, a, hamGövdeMetni, istekBaşlıkları): imza ham gövde üzerinden
  alanlar: [
    { ad: 'isyeri_kodu', etiket: 'Üye işyeri kodu (MerchantCode)', zorunlu: true, uzunluk: 40 },
    { ad: 'api_key', etiket: 'API anahtarı (MxS2S ile ya da onsuz)', zorunlu: true, gizli: true, uzunluk: 200 },
    { ad: 'api_sifre', etiket: 'API şifresi (bildirim imzası için)', zorunlu: true, gizli: true, uzunluk: 200 },
  ],
  panelNotu: (u) => [
    'ÖNEMLİ — IP izni: Lidio canlı ortamda sunucu IP adresinin tanımlanmasını ister (yoksa “InvalidCredential”). Cloudflare Worker’ların sabit IP’si yoktur; etkinleştirmeden önce bu konuyu Lidio ile netleştirin. InvalidCredential alınan ödeme beklemeden “kontrol”e düşer.',
    'Üye işyeri kodu, API anahtarı ve API şifresi Lidio tarafından verilir.',
    'Bildirim adresi olarak şunu Lidio’ya bildirin: ' + (u && u.bildirim ? u.bildirim : '/odeme/bildirim/lidio') + '. Bildirim biçiminin JSON, başarı eşleşme metninin “OK” olmasını isteyin.',
    'İade bu ekrandan yapılır; iptal de tam tutarlı iade olarak gönderilir. Sonucu Lidio panelinden de kontrol edin.',
  ],

  async baslat(ctx, a, s) {
    const tutar = yuvarla(s.tutar), m = s.musteri || {}, adr = m.adres || {};
    let kalemler = (s.sepet || []).map((x) => ({ name: temiz(x.ad || 'Ürün').slice(0, 100), quantity: Math.max(1, parseInt(x.adet, 10) || 1), unitPrice: yuvarla(+(x.fiyat ?? x.birim) || 0) }));
    if (!kalemler.length || !tutarEsit(kalemler.reduce((t, x) => t + x.unitPrice * x.quantity, 0), tutar)) kalemler = [{ name: 'Sipariş ' + s.islemNo, quantity: 1, unitPrice: tutar }];
    const kart = { processType: 'sales', useInstallment: false, newCard: { threeDSecureMode: 'Mandatory' } }; // TEK ÇEKİM: taksit açıkça kapalı
    const tel = (gsm(m.tel) || '').replace('+90', ''); // yalnız 5xxxxxxxxx biçimindeki cep telefonu gönderilir
    const g = { orderId: String(s.islemNo), totalAmount: tutar, currency: 'TRY',
      customerInfo: { customerId: m.eposta || String(s.islemNo), email: m.eposta || undefined, name: temiz(m.ad || 'Müşteri').slice(0, 100), phone: /^5\d{9}$/.test(tel) ? tel : undefined },
      paymentInstruments: ['NewCard'], paymentInstrumentInfo: { card: kart }, basketItems: kalemler,
      invoiceAddress: { contactName: temiz(m.ad || '').slice(0, 100), city: temiz(adr.il || ''), country: 'Turkey', address: temiz(adr.adres || '').slice(0, 200) }, // DOKÜMANLA DOĞRULA: adres alan adları
      returnUrl: s.donus, clientIp: m.ip || s.ip || undefined };
    if (s.bildirim) g.notificationUrl = s.bildirim;
    const r = await api(ctx, a, 'StartHostedPaymentProcess', g);
    if (!r.ok || r.veri.result !== 'Success' || !r.veri.redirectURL) throw new Error('Lidio ödeme başlatılamadı' + ((r.veri && (r.veri.resultMessage || r.veri.result)) || r.mesaj ? ': ' + String((r.veri && (r.veri.resultMessage || r.veri.result)) || r.mesaj).slice(0, 200) : ''));
    return { tip: 'yonlendir', url: r.veri.redirectURL, sakla: { systemTransId: r.veri.systemTransId || null } };
  },

  async sonuc(ctx, a, { islemNo, tutar, govde, sorgu, sakla }) {
    const al = (k) => { const q = sorgu && sorgu.get ? (sorgu.get(k) || sorgu.get(k.toLowerCase())) : null; return q || (govde && (govde[k] || govde[k.toLowerCase()])) || null; };
    const stid = (sakla && sakla.systemTransId) || null; // tarayıcıdan gelen SystemTransId kullanılmaz; yalnız orderId ile sorgulanır
    const s = await durumSorgu(ctx, a, islemNo, stid);
    if (kabul(s, islemNo, tutar)) return { durum: 'odendi', onay: null, ref: s.ref, kart: s.kart, taksit: s.taksit, dogrulama: 'sorgu' };
    if (s.ok && s.odendi) return { durum: 'kontrol', bankaKod: null, bankaMesaj: s.siparis !== String(islemNo) ? 'Sipariş numarası uyuşmuyor' : 'Tutar uyuşmuyor (' + s.istenen + ')', sorgu: 'Lidio sorgusu' };
    if (!s.ok && s.kod === 'InvalidCredential') return { durum: 'kontrol', bankaKod: 'InvalidCredential', bankaMesaj: 'Lidio kimlik/IP izni hatası (InvalidCredential): sonuç sorgulanamadı', sorgu: 'Lidio sorgusu' }; // beklemeden kontrol
    if (s.ok && s.basarisiz) return { durum: 'red', kod: s.sonuc, mesaj: s.mesaj, logMesaj: 'Lidio: ' + s.sonuc + (s.fraud ? ' / ' + s.fraud : ''), musteriMesaji: s.mesaj && !/^[\x00-\x7f]*$/.test(s.mesaj) ? s.mesaj : 'Ödeme tamamlanamadı.' };
    if (s.ag) return { durum: 'kontrol', bankaKod: al('Result'), bankaMesaj: null, sorgu: s.mesaj };
    return { durum: 'bekle' };
  },

  async bildirim(ctx, a, hamGovde, basliklar) {
    const ham = hamGovde instanceof Uint8Array ? new TextDecoder().decode(hamGovde) : typeof hamGovde === 'string' ? hamGovde : JSON.stringify(hamGovde || {}), imzaGirdi = hamGovde instanceof Uint8Array ? hamGovde : ham;
    const imza = (basliklar && typeof basliklar.get === 'function' ? basliklar.get('ParametersHash') : basliklar && (basliklar.ParametersHash || basliklar.parametershash)) || '';
    if (!a.api_sifre || !imza || !esitMi(await bildirimImzasi(imzaGirdi, a.api_sifre), String(imza).trim())) return { gecerli: false, yanit: 'bad signature', durumKodu: 403 };
    let d = jsonOku(ham); if (!d) { const f = new URLSearchParams(ham).get('DATA'); d = f ? jsonOku(f) : null; }
    if (!d) return { gecerli: false, yanit: 'bad body', durumKodu: 400 };
    const islemNo = String((d.processInfo && d.processInfo.orderId) || d.orderId || (Array.isArray(d.paymentList) && d.paymentList[0] && d.paymentList[0].orderId) || ''); // DOKÜMANLA DOĞRULA: bildirim gövdesinde sipariş no alanı
    if (!islemNo) return { gecerli: false, yanit: 'no order', durumKodu: 400 };
    const s = await durumSorgu(ctx, a, islemNo);
    if (s.ag) return { gecerli: true, islemNo, yanit: 'RETRY', durumKodu: 503 };
    // Tutar ve para birimi akis.js'de bildirimTutarUyar ile denetlenir (dönüş yoluyla aynı kural: istenen + işlenen tutar, TRY)
    if (s.ok && s.odendi && s.siparis === islemNo) return { gecerli: true, islemNo, yanit: 'OK', durum: 'odendi', tutar: s.istenen, islenen: s.islenen, paraBirimi: s.paraBirimi || null, ref: s.ref, kart: s.kart, taksit: s.taksit };
    return { gecerli: true, islemNo, yanit: 'OK', durum: s.ok && s.basarisiz ? 'red' : 'bekle', kod: s.sonuc || s.kod || null, mesaj: s.mesaj || null };
  },
  bildirimTutarUyar: (r, beklenen) => tutarTamam({ istenen: r.tutar, islenen: r.islenen }, beklenen) && paraTamam(r),

  async sorgu(ctx, a, islemNo) { const s = await durumSorgu(ctx, a, islemNo); return { ok: !!(s.ok && s.odendi), kod: s.sonuc || s.kod || null, mesaj: s.mesaj || '', tutar: s.istenen || 0, kart: s.kart || null, onay: null, ref: s.ref || null, ag: !!s.ag }; },
  // DOKÜMANLA DOĞRULA: Refund metodunun adı, alanları (orderId, totalAmount, currency), kısmi iade desteği ve aynı gün iptal ayrımı.
  async iade(ctx, a, { islemNo, tutar }) {
    const r = await api(ctx, a, 'Refund', { orderId: String(islemNo), totalAmount: yuvarla(tutar), currency: 'TRY' });
    if (!r.ok) return { ok: false, belirsiz: !!r.ag, mesaj: r.mesaj + (r.ag ? ' (iade sonucu belirsiz)' : '') };
    const ok = r.veri.result === 'Success';
    return { ok, kod: ok ? null : (r.veri.result || null), mesaj: ok ? 'İade edildi' : (r.veri.resultMessage || r.veri.resultDetail || r.veri.result || 'İade reddedildi') };
  },
  async iptal(ctx, a, { islemNo, tutar }) {
    let t = tutar;
    if (!(+t > 0)) { const s = await durumSorgu(ctx, a, islemNo); if (!s.ok || !s.odendi) return { ok: false, mesaj: s.mesaj || 'Ödenmiş işlem bulunamadı' }; t = s.islenen || s.istenen; }
    return this.iade(ctx, a, { islemNo, tutar: t });
  },

  async test(ctx, a) {
    const r = await api(ctx, a, 'GetHostedPaymentStatus', { orderId: 'TEST' + Date.now().toString(36) });
    if (!r.ok) return { ok: false, mesaj: r.mesaj };
    if (r.veri.result === 'TransactionNotFound' || r.veri.result === 'Success') return { ok: true, mesaj: 'Lidio yanıt verdi; bilgiler kabul edildi.' };
    return { ok: false, mesaj: 'Lidio: ' + (r.veri.resultMessage || r.veri.result || 'bilinmeyen yanıt') + (r.veri.result === 'InvalidCredential' ? ' (bilgiler ya da sunucu IP izni)' : '') };
  },
};
