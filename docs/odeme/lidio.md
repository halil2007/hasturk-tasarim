# Lidio: Lidio Ödeme Hizmetleri A.Ş.

Araştırma tarihi: 3 Aralık 2026.

Kaynaklar:
- **[sdk]**: `github.com/serkannyildirim/lidio-php-sdk` (resmî olmayan, 2026-11-27). Kod içinde resmî doküman bağlantıları var: `developer.lidio.com/docs/api-documentation/...`.
- **[whmcs]**: `github.com/bakcay/lidio` (resmî olmayan WHMCS modülü, 2023)
- **[tcmb]**: TCMB ödeme kuruluşları listesi. Lidio "faaliyette" görünüyor (3 Aralık 2026).
- **[resmi]**: `https://developer.lidio.com/docs/api-documentation`. Bu oturumda açılmadı.

## Akış türleri
- **Ortak ödeme sayfası (HPP)**: `StartHostedPaymentProcess`. Tam sayfa ya da iframe/popup (`VIEW_COMPACT`) olarak açılabilir. **Önerilen akış budur** [sdk].
- **API 3D**: `ProcessPayment`; yanıtta `redirectForm` gelir. Ardından `FinishPaymentProcess` çağrılır [whmcs].
- **Ödeme linki**: `CreatePaymentLink` [whmcs].
- **Ek ödeme araçları** [sdk]: NewCard, StoredCard, BKMExpress, GarantiPay, MaximumMobil, HepsiPay, YKBWorldPay, ApplePay, Edenred, Emoney, WireTransfer.

## Uç noktalar ([sdk] `Environment.php`)
- **Canlı**: `https://api.lidio.com`. SDK uyarısı: canlı adres Lidio ile teyit edilmeli.
- **Test**: `https://test.lidio.com/api`
- Metot adı URL'e eklenir: `POST {base}/StartHostedPaymentProcess`, `/GetHostedPaymentStatus`, `/Refund` ([whmcs]).

## Kimlik bilgileri ([sdk] `Config.php`, [whmcs])
| Bilgi | Kullanım |
|---|---|
| `MerchantCode` | HTTP başlığı |
| `apiKey` | `Authorization: MxS2S {apiKey}` başlığı |
| `apiPassword` | Bildirim imzasını doğrulamak için |
| `merchantKey` | API 3D callback hash'i için ([whmcs]) |

## StartHostedPaymentProcess alanları ([sdk] `HostedPaymentRequest::toArray`)
- **Sipariş**: `orderId` (1–32 karakter; harf, rakam, `_` ve `-`). Bankaların hepsi için güvenli değer: en çok 20 karakter, yalnız harf ve rakam.
- **Tutar**: `totalAmount` (ondalıklı, en çok 2 hane), `currency` (`TRY`).
- **Müşteri**: `customerInfo{id, email, name, phone}`. Telefon `5xxxxxxxxx` biçiminde olmalı.
- **Ödeme aracı**: `paymentInstruments`, `paymentInstrumentInfo` (taksit ve 3D modu: `MANDATORY` gibi).
- **Sepet ve adres**: `basketItems` (toplamı `totalAmount`'a eşit olmalı; kargo da kalem olarak eklenir), `invoiceAddress`, `deliveryAddress`.
- **Dönüş**: `returnUrl`, `notificationUrl`.
- **İstemci**: `clientIp`, `clientUserAgent`.
- **Diğer**: `uiDesignInfo{viewType, designType}`, `customParameters` (`k:v,k:v` biçiminde).

**Yanıt**: Yönlendirme URL'i döner. Kullanıcı **5 dakika içinde** bu adrese yönlendirilmelidir [sdk].

## Sonuç doğrulama ([sdk] README)
- `returnUrl` query string'inde `OrderId`, `Result` ve `SystemTransId` gelir.
  - **Bu değerler kullanıcı tarafından değiştirilebilir.**
  - Yalnız siparişi bulmak için kullanın, sonucu bunlara göre vermeyin.
- Gerçek durum `GetHostedPaymentStatus` ile alınır; gövde `{orderId, systemTransId?}`.
- `totalAmountProcessed`, istenen tutardan büyük olabilir; müşterinin seçtiği taksit faizi buna dahildir.
- **Fraud kontrolü**: Banka onaylasa bile fraud kontrolü `InProcess` kalabilir. Bu durumda sipariş "incelemede" tutulur ve son bildirim beklenir.

## Bildirim (webhook) ([sdk] `NotificationParser`)
- İmza `ParametersHash` başlığında gelir:
```
ParametersHash = base64( SHA256( rawBody + apiPassword ) )
```
- Bildirim formatı JSON, eşleşme dizesi `OK` olmalıdır. Bunu Lidio ile ayrıca anlaşmak gerekir [sdk].
- Lidio iki bildirim gönderir: biri ödemeden sonra, biri fraud kontrolü bittiğinde.

## API 3D callback hash'i ([whmcs]; eski, resmî olmayan)
```
Hash = base64( SHA256( orderId + ":" + merchantKey + ":" + amount(2 ondalık) + ":" + result + ":" + email ) )
```
DOĞRULANAMADI. Bu akış yerine HPP ve durum sorgusu önerilir.

## İade ([whmcs])
`POST /Refund` çağrısı `{orderId, totalAmount, currency: "TRY"}` gövdesiyle yapılır; başarıda `result == "Success"` döner. Kısmi iade ve aynı gün iptal ayrımı DOĞRULANAMADI.

## Biçimler
| Konu | Değer |
|---|---|
| Tutar | Ondalıklı sayı (`299.80`) |
| Para birimi | `TRY` |
| Taksit | HPP'de müşteri seçer (`useInstallment`) |

## Ön koşullar ([sdk] canlıya geçiş listesi)
- Sunucu IP'si Lidio'ya kaydettirilmeli; aksi halde `InvalidCredential` hatası alınır.
- Bildirim formatı ve `OK` eşleşmesi Lidio ile anlaşılmalı.

## Test
- Test kartları: `developer.lidio.com/docs/api-documentation/74778508f967f-test-card-numbers` (açılmadı).
- Paylaşılan test kartları bankada kilitlenebilir ("max attempts exceeded"); bu durumda başka bir bankanın kartı denenmeli [sdk].
- Destek: `destek@lidio.com` ([whmcs]).
