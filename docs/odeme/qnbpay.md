# QNB Pay: Qnbpay Ödeme Hizmetleri A.Ş.

Araştırma tarihi: 3 Aralık 2026.

Kaynaklar:
- **[ankapix]**: gitlab.com/Ankapix/sanalpos-entegrasyonlari (2026-11-23): `src/QnbPayPos.php`, `config/sanalpos.php`
- **[sipay]**: `sipay.md` (resmî Sipay PHP SDK)
- **[tcmb]**: TCMB ödeme kuruluşları listesi. Qnbpay "faaliyette" (3 Aralık 2026).

> QNB Bank'ın kendi sanal POS'u (PayFor) değil, ayrı bir ödeme kuruluşudur.

## API: Sipay ile aynı yapı
[ankapix] `QnbPayPos`, Sipay ile **aynı `ccpayment` API'sini** kullanıyor. Aynı olan noktalar:
- yollar: `api/token`, `api/paySmart3D`, `api/paySmart2D`, `api/checkstatus`, `api/getpos`;
- alan adları;
- hash v1 AES biçimi.

Bu nedenle alanlar ve akış için `sipay.md` dosyasına bakın.

## Uç noktalar ([ankapix])
- **Canlı**: `https://portal.qnbpay.com.tr/ccpayment`
- **Test**: `https://test.qnbpay.com.tr/ccpayment`

## Hash
- [ankapix] **hash v1** (AES-256-CBC, `iv:salt:base64`) kullanıyor. Ödeme hash'i: `total|installment|currency_code|merchant_key|invoice_id`.
- QNB Pay'in Sipay gibi hash v2'ye (HMAC-SHA256 hex) geçip geçmediği **DOĞRULANAMADI**.

## Doğrulanamayanlar
Resmî doküman, test kartları ve iade uç noktası DOĞRULANAMADI. [ankapix]'te yalnız `checkstatus` ve `refund` hash'i görüldü.
