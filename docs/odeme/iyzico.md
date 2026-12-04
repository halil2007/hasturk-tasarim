# iyzico: İyzi Ödeme ve Elektronik Para Hizmetleri A.Ş.

Araştırma tarihi: 3 Aralık 2026.

Kaynaklar:
- **[sdk]**: resmî Node SDK `github.com/iyzico/iyzipay-node`: `lib/utils.js` (IYZWSv2 ve imza), `lib/resources/*`, örnekler
- **[anp]**: Voxyfy/anadolupay (IyzicoGateway, TEST-KARTLARI.md)
- **[resmi]**: `https://docs.iyzico.com`. Bu oturumda doğrudan açılmadı; WebSearch özetleri kullanıldı.
- **[tcmb]**: TCMB elektronik para kuruluşları listesi. İyzi, no 864, "faaliyette". PayU TR ve Paynet birleşmeyle İyzi'ye katıldı.

## Akış türleri ([sdk])
- **API 3DS**: `POST /payment/3dsecure/initialize` çağrısı `threeDSHtmlContent` (base64) döndürür; bu HTML tarayıcıya basılır. Banka sonrası callback gelir, ardından `POST /payment/v2/3dsecure/auth` çağrılır.
- **Checkout Form (ortak ödeme formu / iframe / popup)**: `POST /payment/iyzipos/checkoutform/initialize/auth/ecom` çağrısı `token`, `checkoutFormContent` ve `paymentPageUrl` döndürür. Sonuç `POST /payment/iyzipos/checkoutform/auth/ecom/detail` ile `{token}` gönderilerek alınır.
- **Non3D**: `POST /payment/auth`.

## Uç noktalar ([sdk])
- **Canlı**: `https://api.iyzipay.com`
- **Sandbox**: `https://sandbox-api.iyzipay.com`. Sandbox hesabı sandbox-merchant.iyzipay.com'dan açılır (WebSearch).

## Kimlik doğrulama: IYZWSv2 ([sdk] `utils.js`)
```
randomKey = zaman damgası + rastgele dize
signature = hex( HMAC-SHA256( key = secretKey, data = randomKey + uriPath + JSON(body) ) )
Authorization: IYZWSv2 base64( "apiKey:" + apiKey + "&randomKey:" + randomKey + "&signature:" + signature )
x-iyzi-rnd: randomKey
```
`uriPath`, query string olmadan yazılan yoldur (ör. `/payment/3dsecure/initialize`).

## Callback ve webhook
- **3DS callback**: `callbackUrl` adresine `status`, `paymentId`, `conversationData`, `conversationId` ve `mdStatus` POST edilir ([sdk], [anp]).
  - Ödemeyi tamamlamak için `mdStatus == 1` olmalı ve `/payment/v2/3dsecure/auth` çağrılmalıdır.
- **Yanıt imzası**: Yanıtlardaki `signature` alanı şöyle hesaplanır ([sdk] `utils.calculateHmacSHA256Signature`; sıralar `samples/IyzipaySamples.js` dosyasındaki `verifySignature` çağrılarından; SDK 2026-10-22):
  ```
  signature = hex( HMAC-SHA256( key = secretKey, data = alanlar ':' ile birleşik ) )
  ```
  | Yanıt | Alan sırası |
  |---|---|
  | 3DS initialize | `paymentId:conversationId` |
  | 3DS auth (v1/v2), ödeme, ödeme sorgu, postAuth | `paymentId:currency:basketId:conversationId:paidPrice:price` |
  | Checkout Form initialize | `conversationId:token` |
  | Checkout Form sonuç sorgusu | `paymentStatus:paymentId:currency:basketId:conversationId:paidPrice:price:token` |
  | İade (`/payment/refund`, `/v2/payment/refund`) | `paymentId:price:currency:conversationId` (iyzico "Yanıt imzasının doğrulanması" sayfası, Refund Endpoints tablosu; önceki `paymentId:conversationId` satırı yanlıştı) |
  - Tutar alanları, yanıtta geldiği biçimde imzaya girer.
- **Callback POST'unun kendi imzası**: [anp] şu sırayı kullanıyor: `conversationData:conversationId:mdStatus:paymentId:status`. Resmî SDK'da bu imza yok; DOĞRULANAMADI. Sonuç, auth yanıtının imzasıyla kesinleşir.
- **Webhook** (docs.iyzico.com › Ek Servisler › Webhook): İmza `X-IYZ-SIGNATURE-V3` başlığında gelir; `hex(HMAC-SHA256(key = secretKey, data = alanlar ayraçsız))`.
  - Doğrudan ödeme biçimi: `secretKey + iyziEventType + paymentId + paymentConversationId + status`.
  - HPP (Checkout Form) biçimi: `secretKey + iyziEventType + iyziPaymentId + token + paymentConversationId + status`.
  - Başlığın gönderilmesi için hesapta "webhook signature" özelliğinin açılması gerekir (entegrasyon@iyzico.com). `X-Iyz-Signature` ve `-V2` desteklenmiyor.
  - Not: denetim bulgusundaki formül token içermiyordu; yerel doküman kopyasındaki HPP biçimi token içerir. Kod token varsa HPP biçimini kullanır.

## Temel alanlar ([sdk] örnekleri)
- **Dil ve sipariş**: `locale` (`tr`), `conversationId`, `basketId`.
- **Tutar**: `price` (sepet toplamı), `paidPrice` (vade farkı dahil), `currency` (`TRY`), `installment` (`1`).
- **Kategori**: `paymentChannel` (`WEB`), `paymentGroup` (`PRODUCT`).
- **Kart**: `paymentCard{cardHolderName, cardNumber, expireMonth, expireYear, cvc, registerCard}`.
- **Alıcı**: `buyer{id, name, surname, gsmNumber, email, identityNumber, registrationAddress, ip, city, country}`.
  - **Tuzak:** `identityNumber` zorunludur. Misafir alışverişte örnek kodlarda `11111111111` kullanılıyor; bunun kabul edilip edilmediği DOĞRULANAMADI.
- **Adres**: `shippingAddress`, `billingAddress`.
- **Sepet**: `basketItems[{id, name, category1, itemType: PHYSICAL, price}]`. Kalemlerin toplamı `price`'a eşit olmalıdır.
- **3DS**: `callbackUrl`.

## Sorgu, iptal, iade ([sdk], [anp])
| Uç nokta | Amaç |
|---|---|
| `POST /payment/detail` | Sorgu; `paymentId` ya da `paymentConversationId` ile |
| `POST /payment/cancel` | Aynı gün tam iptal; `paymentId` ile |
| `POST /v2/payment/refund` | İade; `paymentId` ve `price` zorunlu. Kısmi iade yapılabilir. (Eski v1 sürüm `paymentTransactionId` ile kalem bazında çalışıyordu.) |
| `POST /payment/iyzipos/installment` | Taksit |
| `POST /payment/bin/check` | BIN |

## Biçimler
| Konu | Değer |
|---|---|
| Tutar | Ondalıklı string. [sdk] `formatPrice` sondaki sıfırları atar: `"1.0"`, `"199.9"` |
| Para birimi | `TRY` |
| Taksit | Tek çekimde `1` |

## Test kartları ([anp], [resmi])
- Başarılı: `5528790000000008` (Halkbank MC), son kullanma gelecekte bir tarih (ör. `12/2030`), CVC `123`. Diğer başarılı kartlar docs.iyzico.com test kartları sayfasında.
- Hata senaryosu kartları: `4111111111111129` (yetersiz bakiye) ve diğerleri.
