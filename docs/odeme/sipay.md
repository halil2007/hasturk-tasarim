# Sipay: Sipay Elektronik Para ve Ödeme Hizmetleri A.Ş.

Araştırma tarihi: 3 Aralık 2026.

Kaynaklar:
- **[sdk]**: resmî PHP SDK `github.com/sipay-tr/sipay-php-sdk` v1.3.0 (CHANGELOG 2026-11-30): `src/Sipay/Utils/HashKey.php`, `Models/PaymentInvoice.php`, `Requests/*`, `SipayOptions.php`
- **[resmi]**: `https://apidocs.sipay.com.tr`. Bu oturumda ağ engeli var (ENOTFOUND); yalnız WebSearch özetleri görülebildi.
- **[tcmb]**: TCMB elektronik para kuruluşları listesi, 3 Aralık 2026'da okundu.

## Lisans ve durum
- TCMB listesinde faaliyette görünüyor: Sipay Elektronik Para ve Ödeme Hizmetleri A.Ş., no 838 [tcmb].
- **Ekim 2025**: TCMB, Sipay'in bazı izinlerini geçici olarak durdurdu. Kapsam: kullanıcı hesabından transfer, e-para ihracı, ödeme aracı ihracı.
- Ardından idare mahkemesi yürütmeyi durdurdu ve Sipay faaliyetine döndü (WebSearch: bloomberght.com, forbes.com.tr).
- Davanın nihai sonucu DOĞRULANAMADI. Bu bir **risk notu**dur.

## Akış türleri ([sdk])
- **3D**: `POST /api/paySmart3D`. Tarayıcıdan form POST yapılır ya da sunucu HTML alıp tarayıcıya basar.
- **2D (non-3D)**: `POST /api/paySmart2D`.
- **Ortak ödeme sayfası ve ödeme linki**: `POST /purchase/link`.
- **Kayıtlı kartla ödeme**: `/api/payByCardToken`. Kart kaydetme: `/api/saveCard`.

## Uç noktalar
- **Canlı**: `https://app.sipay.com.tr/ccpayment` ([sdk] `SipayOptions::API_BASE_URL`).
- **Test**: `https://provisioning.sipay.com.tr/ccpayment` (WebSearch ve topluluk paketi @muhammedaksam/sipay-node). Resmî SDK'da DOĞRULANAMADI.

## Kimlik doğrulama ([sdk])
1. `POST /api/token` çağrılır; gövde `{ "app_id": "...", "app_secret": "..." }`.
2. Yanıtta `status_code` `100` ise `data.token` alınır.
3. Sonraki isteklerde `Authorization: Bearer {token}` başlığı gönderilir.

Kimlik bilgileri: `app_id`, `app_secret`, `merchant_key`, `merchant_id`.

## Hash v2 ([sdk] `HashKey::generateHashKeyV2`; CHANGELOG 1.3.0)
```
hash_key = hex( HMAC-SHA256( key = app_secret, data = alanlar '|' ile birleşik ) )   // 64 hex karakter
```
| İşlem | Alan sırası |
|---|---|
| Ödeme (2D, 3D, kayıtlı kart) | `total` \| `installments_number` \| `currency_code` \| `merchant_key` \| `invoice_id` |
| Ödeme linki | `total` \| `currency_code` \| `merchant_key` \| `invoice_id` |
| Durum sorgu (checkstatus) | `invoice_id` \| `merchant_key` |
| Ödeme onayı (confirmPayment) | `merchant_key` \| `invoice_id` \| `status` |
| İade (refund) | `amount` \| `invoice_id` \| `merchant_key` |

**Yanıt hash'i** (`validateResponseHashKey`):
- 3D dönüşünde ve 2D yanıtında: `payment_status|total|invoice_id|order_id|currency_code`.
- Satış webhook'unda (`SALE_WEBHOOK_FIELDS`): `status|total|invoice_id|order_id|currency_code`.
- Eksik alan boş string olarak imzaya girer.

**Değer biçimleme** ([sdk] `formatAmount`):
- Tutar ondalıklı string'dir ("100.50").
- Float değerlerde sondaki sıfırlar atılır.
- Sipay değerleri trim ederek hash'i doğrular.

**Hash v1 (eski)**:
- AES-256-CBC kullanır:
  - `password = sha1hex(app_secret)`;
  - `iv`: 16 karakter; `salt`: 4 karakter;
  - `key = sha256hex(password + salt)` değerinin ilk 32 karakteri.
- Çıktı: `iv:salt:base64`; base64'teki `/` karakterleri `__` ile değiştirilir.
- **Tuzak:** Ödeme linki ve ortak sayfa sonuçları, PS-3655 kesim tarihine kadar v1 hash ile döner. Bu sonuçları durum sorgusuyla doğrulayın ([sdk] CHANGELOG).

## 3D ödeme alanları ([sdk] `PaymentInvoice`)
- **Kart**: `cc_holder_name`, `cc_no`, `expiry_month`, `expiry_year`, `cvv`.
- **Tutar**: `currency_code` (`TRY` / `USD` / `EUR`), `installments_number`, `total`.
- **Sipariş**: `merchant_key`, `invoice_id` (benzersiz), `invoice_description`.
- **Sepet**: `items` (JSON: `[{name, price, quantity, description}]`).
- **Müşteri**: `name`, `surname`.
- **Dönüş adresleri**: `cancel_url`, `return_url`.
- **Fatura**: `bill_address1`, `bill_city`, `bill_country`, `bill_email`, `bill_phone` ve diğer `bill_*` alanları.
- **Diğer**: `ip`, `sale_web_hook_key`, `transaction_type` (`Auth` / `PreAuth`), `payment_completed_by`, `hash_key`.

## Callback ve webhook ([sdk])
- 3D sonucu `return_url` ya da `cancel_url` adresine gelir.
  - Alanlar: `payment_status` (`1` başarılı), `invoice_id`, `order_id`, `total`, `currency_code`, `hash_key`, `status_code`, `status_description`.
- Sunucudan sunucuya bildirim için `sale_web_hook_key` gönderilir. Bu anahtar panelde tanımlıdır ve satış webhook'unu tetikler.
- Hash geçerli olsa bile durum, tutar ve para birimi kendi siparişinizle karşılaştırılmalıdır ([sdk] doc-comment).

## Sorgu, iade, diğer ([sdk])
| Uç nokta | Amaç |
|---|---|
| `/api/checkstatus` | Durum sorgu |
| `/api/refund` | İade; kısmi iade `amount` ile yapılır |
| `/api/confirmPayment` | PreAuth onayı |
| `/api/getpos` | BIN ve taksit seçenekleri |
| `/api/installments`, `/api/commissions` | Taksit ve komisyon bilgisi |

Ayrı bir "iptal" uç noktası DOĞRULANAMADI. İade, aynı gün iptal olarak işleniyor olabilir.

## Test
- Test hesabı `pos.support@sipay.com.tr` adresinden istenir (WebSearch).
- SDK örneklerinde test kimlik bilgileri var, ama bu dokümana kopyalanmadı.
- Test kartları: apidocs.sipay.com.tr'de bulunuyor; DOĞRULANAMADI (ağ engeli).

## Hata kodları ([sdk])
- `3`: `INVOICE_ID_ALREADY_PROCESSED`.
- `56`: `INVALID_SALE_WEBHOOK_KEY`.

## Not
QNB Pay aynı `ccpayment` API'sini kullanıyor (`qnbpay.md`). Sipay adaptörü küçük değişikliklerle QNB Pay için de kullanılabilir.
