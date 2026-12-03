# Esnekpos (Elekse / hoppa)

Araştırma tarihi: 3 Aralık 2026.

Kaynaklar:
- **[omni]**: `github.com/tcgunel/omnipay-esnekpos` (resmî olmayan, 2026-10-15): `src/Message/*Request.php`, `src/Traits/PurchaseGettersSetters.php`, `src/Constants/Statuses.php`, `src/Models/*`
- **[yp]**: `github.com/yildizpay/esnekpos-adapter` (resmî olmayan TypeScript, 2026-04-09). Yalnız tip ve sözleşme tanımları içerir.
- **[resmi]**: `https://developer.esnekpos.com` ve `https://developer-eng.esnekpos.com`. Bu oturumda ağ engeli var (ENOTFOUND); WebSearch özetleri kullanıldı.

## Lisans
- **Marka ilişkisi**: EsnekPOS, hoppa ve Esnek mPos markaları Elekse'ye aittir. App Store açıklamasında şirket "Elekse Elektronik Para ve Ödeme Kuruluşu A.Ş." diye geçiyor (WebSearch).
- **TCMB kaydı**: 3 Aralık 2026 tarihli TCMB listelerinde "Elekse" adı görünmüyor. Ödeme kuruluşları listesinde "Payhoppa Ödeme Kuruluşu A.Ş." var.
  - Bunun Elekse'nin yeni unvanı olması muhtemel, ama **DOĞRULANAMADI**.
- **Öneri**: Sözleşmeden önce lisans sahibi tüzel kişi teyit edilmeli.

## Akış türleri
- **3D**: Kart formu sizde. İstek `EYV3DPay` uç noktasına JSON olarak gönderilir. Yanıtta `URL_3DS` gelir ve tarayıcı bu adrese yönlendirilir. Sonuç, `BACK_URL` adresine FORM POST olarak döner ([omni], [resmi]).
- **Ortak ödeme sayfası ve ödeme isteği (link)**: [resmi] dokümanda "Ödeme İsteği Servisi" bölümü var. Alan ayrıntısı DOĞRULANAMADI.
- **Diğer**: BKM Express uç noktası `https://posservice.esnekpos.com/api/bkm/BkmPayment` ([resmi] WebSearch). Pazaryeri ve tekrarlayan ödeme de var ([yp]).

## Uç noktalar ([omni], [yp])
- **Canlı**: `https://posservice.esnekpos.com`
- **Test**: `https://posservicetest.esnekpos.com`

| Yol | Amaç |
|---|---|
| `/api/pay/EYV3DPay` | 3D ödeme |
| `/api/services/ProcessQuery` | Sorgu |
| `/api/services/OrderReturn` | İade |
| `/api/services/GetInstallments` | Taksit |
| `/api/services/EYVBinService` | BIN |

## Kimlik bilgileri
`MERCHANT` ve `MERCHANT_KEY` ([omni]). [yp] örneğindeki `merchantKey` değeri base64 görünümlü.

## 3D istek gövdesi ([omni] `PurchaseRequest`)
```json
{
  "Config": { "MERCHANT": "...", "MERCHANT_KEY": "...", "BACK_URL": "https://...", "PRICES_CURRENCY": "TRY",
              "ORDER_REF_NUMBER": "SIP123", "ORDER_AMOUNT": "199.90" },
  "CreditCard": { "CC_NUMBER": "...", "EXP_MONTH": "08", "EXP_YEAR": "2030", "CC_CVV": "...", "CC_OWNER": "...", "INSTALLMENT_NUMBER": "1" },
  "Customer": { "FIRST_NAME": "...", "LAST_NAME": "...", "MAIL": "...", "PHONE": "...", "CITY": "...", "STATE": "-", "ADDRESS": "...", "CLIENT_IP": "..." },
  "Product": [ { "PRODUCT_ID": "-", "PRODUCT_NAME": "...", "PRODUCT_CATEGORY": "-", "PRODUCT_DESCRIPTION": "...", "PRODUCT_AMOUNT": "199.90" } ]
}
```
- Kimlik bilgisi gövdenin içinde gönderilir. Ayrı bir imza başlığı yoktur.
- E-posta, telefon, şehir ve adres zorunludur ([omni] doğrulama kuralları).
- **Yanıt** ([omni] `EnrollmentResponseModel`): `STATUS` (`SUCCESS`), `RETURN_CODE` (`0`), `RETURN_MESSAGE`, `URL_3DS`, `REFNO`, `HASH`, `ORDER_REF_NUMBER`, `IS_NOT_3D_PAYMENT`, `BANK_AUTH_CODE`, `COMMISSION_RATE`.

## Callback ([yp] `callback.types.ts`)
- `BACK_URL` adresine FORM POST yapılır.
- Alanlar:
  - zorunlu: `DATE`, `HASH`, `ORDER_REF_NUMBER`, `REFNO`, `RETURN_CODE`, `RETURN_MESSAGE`, `STATUS`;
  - isteğe bağlı: `AMOUNT`, `INSTALLMENT`, `COMMISSION`, `CUSTOMER_*`, `BANK_AUTH_CODE` (yalnız 3D), `ERROR_CODE`.
- [yp], `HASH` alanının HMAC ile doğrulandığını söylüyor. **Formül hiçbir açık kaynakta bulunamadı: DOĞRULANAMADI.**
- **Öneri**: Sonucu her zaman `ProcessQuery` ile sunucudan doğrulayın ([omni] README de böyle yapıyor).

## Sorgu ve iade ([omni])
- **ProcessQuery**: `{MERCHANT, MERCHANT_KEY, ORDER_REF_NUMBER}` gönderilir.
  - Yanıtta `TRANSACTIONS[].STATUS_ID` gelir.
  - Durum kodları: `3` ödeme başarılı, `4` başarısız, `5` iptal başarılı, `6` iptal başarısız, `7` iade başarılı, `8` iade başarısız.
- **OrderReturn**: `{MERCHANT, MERCHANT_KEY, ORDER_REF_NUMBER, AMOUNT, SYNC_WITH_POS}` gönderilir. Kısmi iade tutarla yapılır.
  - `SYNC_WITH_POS` alanının anlamı DOĞRULANAMADI.
- Ayrı bir iptal uç noktası DOĞRULANAMADI.

## Biçimler
| Konu | Değer |
|---|---|
| Tutar | Ondalıklı ([omni] örneği `600`; ondalık ayracın nokta olduğu tahmin ediliyor, DOĞRULANAMADI) |
| Para birimi | `TRY` |
| Taksit | Tek çekimde `1` |
| Son kullanma yılı | 4 hane |

## Test
- Test kartları ve hesap DOĞRULANAMADI.
- [omni] örneğindeki kart (`4159560047417732`) test kartı olarak doğrulanmadı.
