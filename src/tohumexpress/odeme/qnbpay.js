// QNB Pay adaptörü (Qnbpay Ödeme Hizmetleri A.Ş.; QNB Bank'ın PayFor sanal POS'u DEĞİL, ayrı ödeme kuruluşu).
// QNB Pay, Sipay ile aynı "ccpayment" API'sini kullanır; kod Sipay ile ortaktır: src/tohumexpress/odeme/_ccpayment.js.
// Akış: sunucu ödeme alanlarını ve hash_key'i hazırlar → tarayıcı kart alanlarıyla birlikte {kök}/api/paySmart3D adresine doğrudan
// form POST eder (kart bilgisi sunucumuzdan geçmez) → 3D sonrası QNB Pay müşteriyi return_url/cancel_url'e (/odeme/sonuc) döndürür →
// sunucu /api/checkstatus ile sorgular (fatura no = islemNo, durum "Completed", tutar eşit). Tarayıcı alanlarına güvenilmez.
// Ödeme hash'i (v1): total|installments_number|currency_code|merchant_key|invoice_id; checkstatus: invoice_id|merchant_key.
//
// Kaynak: QNB Pay'in herkese açık dokümanı bulunamadı. Adresler, alanlar ve v1 hash resmî olmayan Ankapix/sanalpos-entegrasyonlari
// QnbPayPos sürücüsünden; API'nin Sipay ile aynı olduğu bu sürücüden ve Sipay resmî SDK'sıyla karşılaştırmadan. Ayrıntı: docs/odeme/qnbpay.md.
// DOKÜMANLA DOĞRULA: QNB Pay'in hash v2'yi destekleyip desteklemediği (varsayılan v1), /api/refund ucunun ve alanlarının Sipay ile aynı olduğu,
// satış bildirimi (sale_web_hook_key) desteği, checkstatus yanıt alanları.
//
// Sözleşmeye ek (bkz. _ccpayment.js): baslat dönüşünde kartAlanlari = { ad, no, ay, yil, cvv }; son kullanma ayı ve yılı ayrı alanlardır.
import { ccpaymentAdaptoru } from './_ccpayment.js';

export default ccpaymentAdaptoru({
  kod: 'qnbpay',
  ad: 'QNB Pay',
  aciklama: 'Ödeme kuruluşu (Qnbpay Ödeme Hizmetleri A.Ş.). Kart bilgisi ödeme sayfasından doğrudan QNB Pay’e gönderilir; sonuç sunucudan QNB Pay’e sorgulanarak doğrulanır. QNB Bank sanal POS’undan farklı bir hizmettir.',
  urlCanli: 'https://portal.qnbpay.com.tr/ccpayment',
  urlTest: 'https://test.qnbpay.com.tr/ccpayment',
  hashSurumu: 'v1',
  baslatma: 'form',
  panelNotu: (u) => [
    'Merchant Key, App Key ve App Secret QNB Pay üye işyeri panelinden (Entegrasyon/API bölümü) ya da QNB Pay entegrasyon ekibinden alınır.',
    'Satış bildirimi destekleniyorsa panelde bildirim adresi olarak şunu tanımlayın: ' + (u && u.bildirim ? u.bildirim : '/odeme/bildirim/qnbpay') + '; anahtar adını buraya girin.',
    'Dönüş adresi (/odeme/sonuc) her ödemede otomatik gönderilir.',
    'Hash sürümü “Varsayılan” bırakılırsa v1 kullanılır; QNB Pay v2 (HMAC) istiyorsa “v2”yi seçin.',
  ],
});
