// Moka United adaptörü — 3D ödeme (PaymentDealer/DoDirectPaymentThreeD).
// Akış: kart bilgisi ödeme sayfasında girilir ve SUNUCUMUZA gelir (s.kart); sunucu Moka'ya DoDirectPaymentThreeD gönderir →
// Moka bankanın 3D sayfasının adresini (Data.Url) ve CodeForHash döner → müşteri o adrese yönlendirilir → Moka müşteriyi
// RedirectUrl'e (/odeme/sonuc) POST ile döndürür: hashValue, resultCode, resultMessage, trxCode, OtherTrxCode →
// sunucu GetDealerPaymentTrxDetailList ile ödemeyi sorgular (OtherTrxCode = islemNo, tutar ve durum kontrolü).
// Moka'nın ortak ödeme sayfası bu adaptörde kullanılmadı (herkese açık dokümanda bulunamadı); bu yüzden kart sunucudan geçer:
// Worker kart bilgisini saklamaz ve loglamaz, yalnız Moka'ya iletir (PCI DSS SAQ A-EP kapsamı; mağaza sahibi bilmeli).
//
// Kaynak: developer.mokaunited.com (3D'li ödeme, hash_value_hesapla) — sayfalar bu oturumdan açılamadı, içerik arama özetinden ve
// iki bağımsız uygulamadan (moka-client 1.0.0 npm, @voxyfy/anadolupay 1.4.2) doğrulandı:
//   CheckKey  = sha256hex(DealerCode + "MK" + Username + "PD" + Password)
//   hashValue = sha256hex(CodeForHash.toUpperCase() + "T")  başarı,  ... + "F" başarısızlık (ReturnHash = 1 ile)
// Tutar ondalık sayı (150.5), para birimi "TL".
//
// Sözleşmeye ek alanlar ve parametreler:
//   - kartSunucuda: true  → katman kartı tarayıcıdan doğrudan sağlayıcıya değil, baslat(s.kart) ile sunucuya vermelidir.
//     s.kart = { ad, no, ay, yil, cvv } (yil 4 hane ya da 2 hane).
//   - baslat() dönüşünde "sakla": { codeForHash } — katman siparişle saklarsa sonuc(..., { sakla }) ile hashValue da doğrulanır.
//     Saklanmasa da sonuç sunucu sorgusuyla doğrulanır.
import { istek, jsonOku, yuvarla, tutarEsit, temiz, esitMi, gsm } from './yardimci.js';
import { sha256Hex } from './ek-yardimci.js';

// Adresler: resmî Moka WooCommerce eklentisi (optimisthub) ve tarfin-labs/moka service.moka.com / service.refmoka.com kullanır → varsayılan.
// Panelden "Moka United adresleri" (service.mokaunited.com / service.refmokaunited.com) seçilebilir. DOKÜMANLA DOĞRULA: United geçişinden sonraki adres.
export const ADRESLER = { '': { canli: 'https://service.moka.com', test: 'https://service.refmoka.com' }, united: { canli: 'https://service.mokaunited.com', test: 'https://service.refmokaunited.com' } };
const kok = (a) => { const x = ADRESLER[a.adres] || ADRESLER['']; return a.test ? x.test : x.canli; };
// Özel/ayrılmış IP (ödeme isteğinde müşteri IP'si olarak gönderilemez)
export const ozelIp = (ip) => { const v = String(ip || '').trim().toLowerCase(); if (!v) return true;
  if (/^(10\.|127\.|0\.|169\.254\.|192\.168\.)/.test(v) || /^172\.(1[6-9]|2\d|3[01])\./.test(v) || /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(v)) return true;
  if (v === '::1' || v === '::' || /^(fc|fd|fe80)/.test(v)) return true; return false; };
// Müşteri portu: TCMB düzenlemesi ClientPort ister. Cloudflare Worker'da istemcinin kaynak portu yoktur; yalnız önde bir vekil
// X-Client-Port ya da X-Real-Port başlığı koyarsa okunur (katman.js baglam). Bulunamazsa ClientPort boş gönderilir.
// DOKÜMANLA DOĞRULA: Moka'nın boş ClientPort'u kabul edip etmediği (kabul etmiyorsa Moka ile görüşülmeli; Worker portu bilemez).
const portGecerli = (p) => /^\d{1,5}$/.test(String(p || '')) && +p > 0 && +p < 65536;

export const checkKey = (a) => sha256Hex(a.bayi + 'MK' + a.kullanici + 'PD' + a.sifre);
export const donusHash = (codeForHash, sonuc) => sha256Hex(String(codeForHash).toUpperCase() + sonuc);

async function api(ctx, a, yol, istekGovde, sarmal = 'PaymentDealerRequest') {
  const g = { PaymentDealerAuthentication: { DealerCode: a.bayi, Username: a.kullanici, Password: a.sifre, CheckKey: await checkKey(a) }, [sarmal]: istekGovde };
  let r; try { r = await istek(ctx, kok(a) + yol, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(g) }); }
  catch (e) { return { ok: false, ag: true, mesaj: 'Moka’ya ulaşılamadı' }; }
  const d = jsonOku(r.metin); if (!d) return { ok: false, ag: true, mesaj: 'Moka yanıtı anlaşılamadı (HTTP ' + r.durum + ')' };
  if (d.ResultCode !== 'Success') return { ok: false, kod: d.ResultCode || null, mesaj: d.ResultMessage || d.ResultCode || 'Moka hatası', veri: d.Data || null };
  return { ok: true, veri: d.Data || {} };
}

async function durumSorgu(ctx, a, islemNo) {
  const r = await api(ctx, a, '/PaymentDealer/GetDealerPaymentTrxDetailList', { PaymentId: '', OtherTrxCode: String(islemNo) });
  if (!r.ok) return { ok: false, ag: !!r.ag, kod: r.kod, mesaj: r.mesaj };
  const p = r.veri.PaymentDetail;
  if (!p || typeof p !== 'object' || !Object.keys(p).length) return { ok: false, bulunamadi: true, mesaj: 'Ödeme bulunamadı' };
  const odemeDurum = String(p.PaymentStatus ?? ''), islemDurum = String(p.TrxStatus ?? '');
  // DOKÜMANLA DOĞRULA: PaymentStatus 2 = ödeme tamamlandı (0 bekliyor, 1 ön provizyon, 3 iptal, 4 iade) ve TrxStatus 1 = başarılı (2 = başarısız)
  return { ok: true, odendi: odemeDurum === '2' && islemDurum === '1', basarisiz: islemDurum === '2', durum: odemeDurum + '/' + islemDurum, islemNo: String(p.OtherTrxCode ?? ''),
    tutar: +p.Amount || 0, ref: p.DealerPaymentId != null ? String(p.DealerPaymentId) : null, kart: p.CardNumberFirstSix && p.CardNumberLastFour ? p.CardNumberFirstSix + '******' + p.CardNumberLastFour : null,
    taksit: +p.InstallmentNumber || 1, mesaj: p.ResultMessage || null, kod: p.ResultCode || null };
}

const RED = { 'PaymentDealer.CheckPaymentDealerAuthentication.InvalidAccount': 'Mağaza Moka bilgileri hatalı.', 'PaymentDealer.DoDirectPayment3dRequest.InvalidRequest': 'Ödeme isteği geçersiz.' };

export default {
  kod: 'moka-united',
  ad: 'Moka United',
  baslik: 'Moka United',
  aciklama: 'Ödeme kuruluşu (Moka United). Kart bilgisi sitedeki ödeme formunda girilir, sunucumuz üzerinden Moka’ya iletilir; 3D doğrulama bankada yapılır, sonuç Moka’ya sorgulanarak doğrulanır.',
  tur: 'odeme-kurulusu',
  kv: 'odeme:saglayici:moka-united', // katmanın tek KV biçimi
  akis: 'yonlendir',
  kartAlani: true,
  kartSunucuda: true,
  taksit: true,
  testOrtami: true,
  bildirimUrl: false,
  alanlar: [
    { ad: 'bayi', etiket: 'Bayi kodu (DealerCode)', zorunlu: true, uzunluk: 20 },
    { ad: 'kullanici', etiket: 'API kullanıcı adı (Username)', zorunlu: true, uzunluk: 60 },
    { ad: 'sifre', etiket: 'API şifresi (Password)', zorunlu: true, gizli: true, uzunluk: 60 },
    { ad: 'adres', etiket: 'API adresi', tur: 'secim', uzunluk: 10, secenekler: [{ deger: '', etiket: 'Varsayılan: service.moka.com (test: service.refmoka.com)' }, { deger: 'united', etiket: 'Moka United: service.mokaunited.com (test: service.refmokaunited.com)' }] },
  ],
  panelNotu: () => [
    'Bayi kodu, API kullanıcı adı ve şifresi Moka United tarafından verilir (Moka bayi panelinde Entegrasyon/API bilgileri).',
    'Dönüş adresi (/odeme/sonuc) her ödemede otomatik gönderilir (RedirectUrl).',
    'Kart bilgisi sunucumuzdan geçer; Moka bu kurulum için ek güvenlik beyanı (PCI) isteyebilir.',
    'Müşteri IP’si ve portu (ClientIP, ClientPort) zorunludur. Cloudflare müşterinin portunu iletmez; ClientPort boş gider. Moka bunu kabul etmezse Moka ile görüşün. IP’si alınamayan ödemede Moka başlatılmaz (yedek sağlayıcıya geçilir).',
    'İade Moka’da bir taleptir: siparişte “iade talebi” olarak görünür, Moka onaylayınca karta yansır.',
    'Moka API’si IP kısıtlaması isterse Cloudflare Worker’ların sabit IP’si olmadığını Moka’ya bildirin.', // DOKÜMANLA DOĞRULA: Moka API'de IP izni zorunlu mu
  ],

  async baslat(ctx, a, s) {
    const k = s.kart; if (!k || !k.no) throw new Error('Moka United için kart bilgisi gerekli');
    const ip = String((s.musteri && s.musteri.ip) || s.ip || '').trim();
    if (ozelIp(ip)) throw new Error('Moka United için müşterinin genel IP adresi alınamadı'); // yedek sağlayıcıya geçilir
    const port = [ctx && ctx.port, s.port].find(portGecerli) || '';
    const yil = String(k.yil || '').length === 2 ? '20' + k.yil : String(k.yil || '');
    const m = s.musteri || {};
    const g = { CardHolderFullName: temiz(k.ad || m.ad || '').slice(0, 100), CardNumber: String(k.no).replace(/\D/g, ''), ExpMonth: String(k.ay).padStart(2, '0'), ExpYear: yil, CvcNumber: String(k.cvv || ''),
      Amount: yuvarla(s.tutar), Currency: 'TL', InstallmentNumber: 1, // TEK ÇEKİM (kullanıcı kuralı)
      ClientIP: ip, ClientPort: String(port), OtherTrxCode: String(s.islemNo), IsPoolPayment: 0, IsPreAuth: 0, IsTokenized: 0, Software: 'TohumExpress',
      ReturnHash: 1, RedirectUrl: s.donus, RedirectType: 0,
      BuyerInformation: { BuyerFullName: temiz(m.ad || '').slice(0, 100), BuyerEmail: m.eposta || '', BuyerGsmNumber: (gsm(m.tel) || '').replace('+90', ''), BuyerAddress: temiz([m.adres && m.adres.adres, m.adres && m.adres.ilce, m.adres && m.adres.il].filter(Boolean).join(' ')).slice(0, 200) } };
    const r = await api(ctx, a, '/PaymentDealer/DoDirectPaymentThreeD', g);
    if (!r.ok || !r.veri.Url) throw new Error('Moka ödeme başlatılamadı' + (r.mesaj ? ': ' + (RED[r.kod] || String(r.mesaj).slice(0, 200)) : ''));
    return { tip: 'yonlendir', url: r.veri.Url, sakla: { codeForHash: r.veri.CodeForHash || null } };
  },

  // Dönüş: govde = Moka'nın RedirectUrl'e POST ettiği alanlar. Karar sunucu sorgusuna göre verilir.
  async sonuc(ctx, a, { islemNo, tutar, govde, sakla }) {
    const b = govde || {};
    // imza: true = başarı hash'i (T) tuttu, false = başarısızlık hash'i (F) tuttu (imzalı başarısızlık), null = doğrulanamadı (yok sayılır)
    let imza = null;
    if (sakla && sakla.codeForHash && b.hashValue) {
      const h = String(b.hashValue).toLowerCase(), c = String(sakla.codeForHash), es = async (son) => (await donusHash(c, son)) === h || (await sha256Hex(c + son)) === h; // CodeForHash büyük harfli ve olduğu gibi
      if (await es('T')) imza = true; else if (await es('F')) imza = false;
    }
    const s = await durumSorgu(ctx, a, islemNo);
    if (s.ok && s.islemNo === String(islemNo) && s.odendi && tutarEsit(s.tutar, tutar)) return { durum: 'odendi', onay: null, ref: s.ref, kart: s.kart, taksit: s.taksit, dogrulama: 'sorgu' + (imza ? '+hash' : '') };
    if (s.ok && s.odendi) return { durum: 'kontrol', bankaKod: null, bankaMesaj: s.islemNo !== String(islemNo) ? 'Sipariş numarası uyuşmuyor' : 'Tutar uyuşmuyor (' + s.tutar + ')', sorgu: 'Moka sorgusu' };
    if (s.ag) return { durum: 'kontrol', bankaKod: b.resultCode || null, bankaMesaj: b.resultMessage || null, sorgu: s.mesaj };
    // "red" yalnız sunucu sorgusu açıkça başarısız/bulunamadı derse ya da imzalı başarısızlıkta; imzasız resultCode tek başına yetmez
    if ((s.ok && s.basarisiz) || s.bulunamadi || imza === false) return { durum: 'red', kod: s.kod || b.resultCode || null, mesaj: s.mesaj || b.resultMessage || null, logMesaj: 'Moka: ' + (s.kod || b.resultCode || '') + ' ' + (s.mesaj || b.resultMessage || 'ödeme tamamlanmadı'), musteriMesaji: 'Ödeme bankanız tarafından onaylanmadı.' };
    return { durum: 'bekle' };
  },

  // Panel sorgusu: işlem no ve (verilmişse) tutar eşleşmeden "ödeme bulundu" denmez.
  async sorgu(ctx, a, islemNo, args = {}) { const s = await durumSorgu(ctx, a, islemNo); const eslesir = s.ok && s.islemNo === String(islemNo) && (args.tutar == null || tutarEsit(s.tutar, args.tutar));
    return { ok: !!(s.ok && s.odendi && eslesir), kod: s.kod || null, mesaj: s.ok && s.odendi && !eslesir ? 'İşlem no ya da tutar uyuşmuyor' : (s.mesaj || ''), tutar: s.tutar || 0, kart: s.kart || null, onay: null, ref: s.ref || null, ag: !!s.ag }; },

  // İptal: aynı gün (Moka: 22:00'ye kadar) DoVoid. İade: DoCreateRefundRequest (iade talebi oluşturur, hemen sonuçlanmayabilir).
  async iptal(ctx, a, { islemNo, ip }) {
    const r = await api(ctx, a, '/PaymentDealer/DoVoid', { VirtualPosOrderId: '', OtherTrxCode: String(islemNo), ClientIP: String(ip || ''), VoidRefundReason: 2 });
    if (r.ag) return { ok: false, belirsiz: true, mesaj: r.mesaj + ' (iptal sonucu belirsiz)' };
    return r.ok && r.veri.IsSuccessful === true ? { ok: true, kod: null, mesaj: '', onay: r.veri.VirtualPosOrderId || null } : { ok: false, kod: r.kod || (r.veri && r.veri.ResultCode) || null, mesaj: r.mesaj || (r.veri && r.veri.ResultMessage) || 'İptal yapılamadı' };
  },
  async iade(ctx, a, { islemNo, tutar }) {
    const g = { VirtualPosOrderId: '', OtherTrxCode: String(islemNo) }; if (tutar != null) g.Amount = yuvarla(tutar);
    const r = await api(ctx, a, '/PaymentDealer/DoCreateRefundRequest', g);
    if (r.ag) return { ok: false, belirsiz: true, mesaj: r.mesaj + ' (iade sonucu belirsiz)' };
    // DOKÜMANLA DOĞRULA: DoCreateRefundRequest yanıtında Data.IsSuccessful alanının bulunduğu
    return r.ok && r.veri.IsSuccessful === true ? { ok: true, kod: null, mesaj: 'İade talebi oluşturuldu; Moka onayından sonra karta yansır.', onay: r.veri.RefundRequestId != null ? String(r.veri.RefundRequestId) : null, talep: true } : { ok: false, kod: r.kod || null, mesaj: r.mesaj || 'İade yapılamadı' };
  },

  // Bağlantı testi: var olmayan sipariş sorgulanır; kimlik hatası yoksa bilgiler doğrudur.
  async test(ctx, a) {
    const r = await api(ctx, a, '/PaymentDealer/GetDealerPaymentTrxDetailList', { PaymentId: '', OtherTrxCode: 'TEST' + Date.now().toString(36) });
    if (r.ag) return { ok: false, mesaj: r.mesaj };
    if (r.ok || !/Authentication|InvalidAccount|CheckKey/i.test(String(r.kod))) return { ok: true, mesaj: 'Moka yanıt verdi; bilgiler kabul edildi' + (r.ok ? '.' : ' (' + r.kod + ').') };
    return { ok: false, mesaj: RED[r.kod] || r.mesaj || 'Moka bilgileri kabul etmedi' };
  },
};
