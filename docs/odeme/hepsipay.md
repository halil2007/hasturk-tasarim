# Hepsipay (Hepsiburada)

Araştırma tarihi: 3 Aralık 2026.

Kaynaklar:
- **[resmi-web]**: `https://dev.hepsipay.com/docs/...`. Sayfalar doğrudan açılamadı; içerik WebSearch özetlerinden alındı.
- **[gh]**: resmî GitHub dokümanı `github.com/pay-with-hepsipay/documentation` (2025-08-08): web-sdk, android, ios ve mobile README dosyaları
- **[tcmb]**: TCMB elektronik para kuruluşları listesi

## Lisans
- Hepsipay, Şubat 2016'da 6493 sayılı Kanun kapsamında lisans almış; hepsiburada.com'un %100 iştirakidir (WebSearch: itnetwork.com.tr).
- TCMB listesinde "D Ödeme Elektronik Para ve Ödeme Hizmetleri A.Ş. (830)" var [tcmb]. Hepsipay markasının bu şirket olduğu DOĞRULANAMADI.

## İki ayrı ürün
1. **Pay with Hepsipay**: cüzdan ve frame ürünü. Müşteri Hepsipay hesabıyla ya da kayıtlı kartıyla öder.
2. **APIPay**: kartla doğrudan ödeme API'si (3DS). Bu dosyanın odağı budur; kart ödemesini Hepsipay altyapısıyla alır.

## APIPay (dev.hepsipay.com/docs/apipay)
| Konu | Bilgi | Kaynak |
|---|---|---|
| Canlı | `https://merchantpfpayment-gateway.hepsipay.com/apipay` | [resmi-web] |
| QA (test) | `https://merchantpfpayment-gateway-qa.hepsipay.com/apipay` | [resmi-web] |
| Kimlik | `MerchantNo`, `TerminalNo`, `StoreKey` (Hepsipay verir) | [resmi-web] Ön Hazırlıklar |
| Başlıklar | `merchant-no`, `terminal-no`, `signature` | [resmi-web] |
| İmza | Tam URL (protokol, host ve query string dahil) + merchantNo + terminalNo + body (varsa). PHP örneğinde `HMAC-SHA512(..., StoreKey)` kullanılıyor; algoritma sayfası ise düz SHA-512 diyor. **Doküman kendi içinde çelişkili.** Çıktı kodlaması (hex/base64) DOĞRULANAMADI. | [resmi-web] İmza Hesaplama Algoritması |
| Ödeme alanları | tutar, hesap anahtarı, sepet kalemleri, `force3ds`, kart bilgileri, `clientIp`. Tam alan adları DOĞRULANAMADI. | [resmi-web] Ödeme Alma |
| 3DS | Yanıtta `Bank3DFormUrl` doluysa kullanıcı bu adrese yönlendirilir | [resmi-web] |
| 3DS dönüşü | **GET** isteğidir. Alanlar: sipariş no, ödeme ID, başarı bayrağı, `MdStatus` (int) | [resmi-web] |
| Tutar | **Kuruş**, tam sayı (×100) | [resmi-web] |
| Webhook | Gövdede `Hash` alanı var; hesaplanışı DOĞRULANAMADI | [resmi-web] |
| Uç nokta yolları | DOĞRULANAMADI | |
| İade, iptal, sorgu | "Ek Servisler" sayfasında `GET /payment/{token}/status` geçiyor (frame ürünü için). APIPay iadesi DOĞRULANAMADI. | [resmi-web] |
| Test kartları | DOĞRULANAMADI | |

## Pay with Hepsipay (frame) ([gh] web-sdk README)
1. **Backend**: `HepsipayFrameInit` çağrılır; yanıtta `frameUrl` ve `token` gelir. İstek gövdesi DOĞRULANAMADI.
2. **Frontend**: Script yüklenir: `https://images.hepsipay.com/checkout/packages/hepsipay-0.4.0.min.js` (ya da `hepsipay-latest.min.js`). Ardından şu çağrılar yapılır:
   - `HepsipaySdk.init({frameUrl, frameDivId, paymentStatusCallback, onPaymentSuccessCallback, onPaymentFailureLogCallback, ...})`;
   - `initPayment()`.
3. **Başarı**: `onPaymentSuccessCallback` geri çağrısı `{merchantOrderNumber, merchantCallBackUrl, token}` döndürür. Sonuç sunucuda status servisiyle doğrulanmalıdır.

## Değerlendirme
- Teknik doküman var, ama bu oturumda erişilemedi.
- İmza algoritması belgede çelişkili. Entegrasyondan önce Hepsipay'den yazılı teyit alınmalı.
- Hepsipay'e yeni işyeri kabulü olup olmadığı DOĞRULANAMADI.
