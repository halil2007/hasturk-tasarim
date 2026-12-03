# Shopier

Araştırma tarihi: 3 Aralık 2026.

Kaynaklar:
- **[ek]**: `github.com/erkineren/shopier` (resmî olmayan PHP SDK, 2026-09-25): `src/Shopier.php`, `src/Models/ShopierParams.php`, `ShopierResponse.php`, `Enums/*`
- **[mb]**: `github.com/mebularts-dev/shopier` (resmî olmayan PHP SDK, 2026-07-03): README, `src/Webhook/WebhookVerifier.php`, `src/Api/*`
- **[web]**: WebSearch özetleri

## Lisans ve model
- **Lisans**: "Shopier" adı TCMB ödeme ve e-para listelerinde **yok** (3 Aralık 2026).
  - Shopier'in hangi lisanslı kuruluş üzerinden tahsilat yaptığı **DOĞRULANAMADI**.
- **Model**: Shopier bir satış platformu ya da pazar yeri gibi çalışır.
  - Ödeme Shopier'in kendi ödeme sayfasında alınır.
  - Para önce Shopier'e geçer, sonra işyerine aktarılır.
- **Risk**: Kendi sitesinin markasıyla doğrudan kart tahsilatı arayan bir işyeri için uygun olmayabilir.

## İki ayrı entegrasyon

### 1) Eski "API modülü" (form POST, `api_pay4.php`) ([ek])
- Ödeme sayfası: `https://www.shopier.com/ShowProduct/api_pay4.php`. Tarayıcıdan form POST edilir; iframe de desteklenir.
- Kimlik bilgileri: `API_key`, `API_secret`.
- Form alanları:
  - **Kimlik ve sipariş**: `API_key`, `website_index`, `platform_order_id`, `product_name`, `product_type`.
  - **Alıcı**: `buyer_name`, `buyer_surname`, `buyer_email`, `buyer_account_age`, `buyer_id_nr`, `buyer_phone`.
  - **Adres**: `billing_*`, `shipping_*`.
  - **Tutar**: `total_order_value`, `currency` (`0` TL, `1` USD, `2` EUR).
  - **Teknik**: `platform`, `is_in_frame`, `current_language`, `modul_version`.
  - **İmza**: `random_nr` (6 hane), `signature`.
- **İstek imzası**:
  ```
  signature = base64( HMAC-SHA256( key = API_secret, data = random_nr + platform_order_id + total_order_value + currency ) )
  ```
- **Dönüş** ("geri dönüş URL'i", panelde tanımlanır):
  - POST alanları: `platform_order_id`, `status`, `installment`, `payment_id`, `random_nr`, `signature`.
  - Doğrulama:
  ```
  base64_decode(signature) == HMAC-SHA256( key = API_secret, data = random_nr + platform_order_id )   // ham ikili
  ```
  - Tutar imzaya girmez. Tutarı kendi siparişinizden kontrol edin.
- **OSB (otomatik sipariş bildirimi)**: Panel ayarı `https://www.shopier.com/m/notificationaccess.php` (WebSearch: gist). Alanları ve imzası DOĞRULANAMADI.

### 2) Yeni REST API v1 ([mb])
- Taban adres: `https://api.shopier.com/v1`.
- Kimlik doğrulama: `Authorization: Bearer {Personal Access Token}`.
- Uç noktalar:
  - `GET /orders`, `GET /orders/{id}`, `PUT /orders/{id}`;
  - `GET /refunds`, `POST /refunds`;
  - ürünler, bakiye ve webhook yönetimi.
- **Ödeme akışı** ([mb] README): Kendi sisteminizde siparişi "bekliyor" olarak açın, sepet tutarında **dinamik bir Shopier ürünü** oluşturun ve müşteriyi o ürünün ödeme URL'ine yönlendirin. Sonuç webhook ya da API ile yeniden kontrol edilir.
- **Webhook imzası**: `X-Shopier-Hmac-SHA256` başlığında gelir.
  ```
  HMAC-SHA256( key = webhook_secret, data = rawBody )
  ```
  - Çıktı kodlaması (hex ya da base64) resmî dokümanda net değil ([mb] kod yorumu). DOĞRULANAMADI.
  - [mb]'nin önerisi: webhook'u kanıt saymayın; siparişi PAT ile `GET /orders/{id}` üzerinden yeniden doğrulayın.

## Sorgu, iade, iptal
- Eski modülde sorgu ya da iade API'si yok. DOĞRULANAMADI.
- REST v1'de `POST /refunds` var ([mb]). Gövde alanları DOĞRULANAMADI.

## Taksit, tutar, para birimi
- **Taksit**: Ödeme sayfasında müşteri seçer; dönüşte `installment` alanı gelir.
- **Tutar**: ondalıklı.
- **Para birimi**: eski modülde sayısal kod (`0` = TL).

## Test
Sandbox ya da test kartı DOĞRULANAMADI.
