# Ödeal: Ödeal Ödeme Kuruluşu A.Ş.

Araştırma tarihi: 3 Aralık 2026.

Kaynaklar:
- **[omni]**: `github.com/tcgunel/omnipay-odeal` (resmî olmayan, 2026-10-13): README, `src/Constants/Endpoint.php`, `Auth.php`, `PaymentStatus.php`, `ReasonType.php`, `src/Message/*`
- **[resmi]**: `https://docs.odeal.com/sanalpos/tr/` ve `https://docs.odeal.com/entegrasyon/tr/api/...`. Bu oturumda açılmadı; [omni] bu adresleri kaynak gösteriyor.
- **[tcmb]**: TCMB ödeme kuruluşları listesi. Ödeal "faaliyette" (3 Aralık 2026).

## Akış türleri ([omni])
- **3D**: `init-3d` çağrısı yapılır; yanıtta HTML içerik (3D challenge sayfası) gelir. Sonuç `returnUrl` adresine **sunucudan sunucuya** gönderilir. Ardından tarayıcı `successRedirectUrl` ya da `failureRedirectUrl` adresine yönlendirilir.
- **Non3D**: `init-with-card`. Banka 3D isterse yanıtta `force3DPayment` gelir.
- **Ödeme linki**: `pay-by-link`. Yanıtta `checkout3DUrl` gelir.

## Uç noktalar ([omni] `Endpoint.php`)
| Ortam | Token | Gateway |
|---|---|---|
| Canlı | `https://auth.odeal.com/api/v1/token` | `https://api.odeal.com/vpos/` |
| Test | `https://auth-sandbox.odeal.com/api/v1/token` | `https://api-stg.odeal.com/vpos/` |

Gateway yolları (hepsi POST, JSON):
- Ödeme: `init-3d`, `init-with-card`, `pay-by-link`;
- İşlem: `cancel`, `refund`;
- Sorgu: `check-status`, `transaction-details`.

## Kimlik doğrulama ([omni])
1. `POST /token` çağrılır; gövde `{clientId, clientSecret, grantType: "client_credentials", scope: "vpos"}`.
2. Yanıtta `accessToken` ve `expiresIn` gelir. Token yaklaşık 30 dakika geçerlidir.
3. Sonraki isteklerde `Authorization: Bearer {accessToken}` gönderilir.
4. İsteğe bağlı başlık: `X-ODEAL-AGENT`.

**Tuzaklar**:
- **Yeni token önceki token'ı geçersiz kılar.** Paralel işlemlerde token paylaşılmalıdır; örneğin Workers KV'de tutulabilir.
- `401` alınırsa yeni token alınıp istek bir kez tekrarlanır.

İmza ya da hash kullanılmaz; güvenlik bearer token ile sağlanır.

## Ödeme gövdesi ([omni] `basePaymentPayload`)
- **Tutar**: `amount` (ondalıklı sayı), `installment` (`1`–`12`; `1` tek çekim), `currency` (`TRY`).
- **Kart**: `card{cardNumber, month, year (2 hane), cvv, cardHolderName}`.
- **Sipariş ve iletişim**: `externalId` (sizin sipariş no'nuz), `phone` (`5XXXXXXXXX`).
- **Konum (isteğe bağlı)**: `latitude`, `longitude`.
- **3D akışında ek alanlar**: `returnUrl`, `successRedirectUrl`, `failureRedirectUrl`.
- **Müşteri (isteğe bağlı)**: `buyerName`, `buyerCity`, `buyerMail`, `buyerAddress`.

**Yanıt**: `result.success`, `result.message`, `result.id`, `result.payment_status`.

## Callback
- **Callback imzasızdır** ve gecikebilir ya da kaybolabilir ([omni] README).
- Sonuç her zaman `check-status` ile doğrulanmalıdır; `id` ya da `externalId` kullanılır.
- `payment_status` değerleri ([omni]):
  - `PENDING`, `COMPLETED`, `FAILED`, `CANCELLED`;
  - `NOTFOUND`, `REFUND`, `PARTIAL_REFUND`.

## İptal, iade, sorgu ([omni])
| İşlem | Ayrıntı |
|---|---|
| `cancel` | Gün sonundan önce yapılır; yalnız tam tutar iptal edilebilir. Gövde: `{id}` ya da `{externalId}`. |
| `refund` | Tam ya da kısmi. Toplamı orijinal tutarı aşmadığı sürece birden çok kısmi iade yapılabilir. Gövde: `{id \| externalId, amount, reason?, reasonType?}`. `reasonType` değerleri: `DUPLICATE`, `FRAUDULENT`, `REQUESTEDBYCUSTOMER`. |
| `transaction-details` | Durum, tutar, iade edilen tutar ve iade geçmişi |

## Test
- Test hesabı ve kartları Ödeal tarafından işyerine verilir.
- Sandbox kimlik bilgileri canlıda çalışmaz ([omni]).
- Herkese açık test kartı DOĞRULANAMADI. ([omni] örneğindeki `4026719999999999` doğrulanmadı.)
