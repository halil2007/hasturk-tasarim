# Craftgate (ödeme orkestrasyonu)

Araştırma tarihi: 3 Aralık 2026.

Kaynaklar:
- **[sdk]**: resmî Node istemcisi `github.com/craftgate/craftgate-node-client`: `src/adapter/*`, `src/lib/utils.ts` (imza)
- **[resmi]**: `https://developer.craftgate.io`. Bu oturumda ağ engeli var (ENOTFOUND).
- **[web]**: WebSearch özetleri (craftgate.io blog, webrazzi.com 2021, ekonomist.com.tr)

> **Model farkı:**
> - Craftgate, lisanslı bir ödeme kuruluşu değildir ve TCMB listelerinde yer almaz ([tcmb] listeleri 3 Aralık 2026'da okundu).
> - Kendini "ödeme orkestrasyonu" olarak tanımlar. Para akışına girmez ve kendi sanal POS'u yoktur ([web] craftgate.io blog).
> - İşyeri; kendi banka POS'larını ya da ödeme kuruluşu hesaplarını Craftgate'e bağlar. Craftgate bunlar arasında yönlendirme, ortak ödeme formu, taksit ve raporlama sağlar.
> - Yani "kartla ödemeyi kendi altyapısıyla alan aracı kuruluş" modeline uymaz.
> - Örnek kullanım: Ziraat Katılım POS'u gibi mevcut bir POS'u tek API arkasına almak.

## Akış türleri ([sdk])
- **API 3DS**: `/payment/v1/card-payments/3ds-init` → `htmlContent` (base64) → bankanın callback'i → `/3ds-complete`.
- **Ortak ödeme formu (Checkout)**: `/payment/v1/checkout-payments/init` çağrısı `token` ve `pageUrl` döndürür. Sonuç `GET /payment/v1/checkout-payments/{token}` ile alınır.
- **Non3D**: `/payment/v1/card-payments`.

## Uç noktalar ([sdk])
- **Canlı**: `https://api.craftgate.io`
- **Sandbox**: `https://sandbox-api.craftgate.io`

## Kimlik doğrulama ve imza ([sdk] `utils.ts`)
Gerekli başlıklar:
- `x-api-key`;
- `x-rnd-key`: rastgele değer;
- `x-auth-version`: `1`;
- `x-signature`.

```
x-signature = base64( SHA256( decodeURIComponent(tamURL) + apiKey + secretKey + rnd + body ) )
```
`body` boşsa imzaya hiçbir şey eklenmez.

## 3DS callback doğrulama ([sdk])
```
hash = hex( SHA256( callbackKey + "###" + status + "###" + completeStatus + "###" + paymentId + "###" + conversationData + "###" + conversationId + "###" + callbackStatus ) )
```
Boş alanlar boş string olarak girer. Kesin ayraç ve sıra [sdk]'daki `is3DSecureCallbackVerified` fonksiyonundadır.

## Webhook doğrulama ([sdk])
```
signature = base64( HMAC-SHA256( key = merchantHookKey, data = eventType + eventTimestamp + status + payloadId ) )
```

## Ödeme isteği alanları ([sdk] `CreatePaymentRequest`)
- **Tutar**: `price` ve `paidPrice` (ondalıklı), `currency` (`TRY`), `installment` (`1`).
- **Sipariş**: `conversationId`, `paymentGroup` (`PRODUCT` / `LISTING` / `SUBSCRIPTION`), `paymentPhase` (`AUTH` / `PRE_AUTH`).
- **Kart**: `card{cardHolderName, cardNumber, expireYear, expireMonth, cvc}`.
- **Sepet**: `items[{name, price, externalId}]`.
- **3DS**: `callbackUrl`.

## Sorgu ve iade ([sdk])
- **Sorgu**: `GET /payment/v1/card-payments/{id}`.
- **Tam iade ya da iptal**: `POST /payment/v1/refunds`. Aynı gün işlemlerde iptal olarak işlenir.
- **Kısmi iade**: `POST /payment/v1/refund-transactions`. Kalem bazında yapılır.
- **Taksit**: `GET /installment/v1/installments`.
- **BIN**: `GET /installment/v1/bins/{bin}`.

## Biçimler
- Para birimi: `TRY` (string).
- Tutar: ondalıklı.
- Taksit: tek çekimde `1`.

## Test ([sdk] örnekleri)
- Kart: `5258640000000001`, son kullanma `07/2044`, CVC `000`.
- Sandbox hesabı panelden açılır. DOĞRULANAMADI.
