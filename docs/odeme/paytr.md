# PayTR: Paytr Ödeme ve Elektronik Para Kuruluşu A.Ş.

Araştırma tarihi: 3 Aralık 2026.

Kaynaklar:
- **[anp]**: Voxyfy/anadolupay (PayTrGateway, TEST-KARTLARI.md)
- **[mws]**: mewebstudio/pos
- **[ankapix]**: Ankapix `PayTrPos`
- **[resmi]**: `https://dev.paytr.com`. Bu oturumda doğrudan açılmadı.
- **[tcmb]**: TCMB elektronik para kuruluşları listesi. Paytr, no 863, "faaliyette".

## Akış türleri
- **iFrame API (önerilen)**: Sunucu `get-token` çağrısı yapar. Sayfaya `https://www.paytr.com/odeme/guvenli/{token}` iframe'i konur. Kart formu ve 3D PayTR'dedir ([anp]).
- **Direkt API**: Kart formu sizdedir; form `POST https://www.paytr.com/odeme` adresine gönderilir. Alan ayrıntısı bu çalışmada DOĞRULANAMADI.
- Bunların yanında Link API ve tekrarlayan ödeme de var ([resmi] WebSearch).

## Uç noktalar ([anp])
Sabit host: `https://www.paytr.com`. Test, ayrı bir host yerine `test_mode=1` ile yapılır.

| Yol | Amaç |
|---|---|
| `/odeme/api/get-token` | iFrame token'ı |
| `/odeme/iade` | İade |
| `/odeme/durum-sorgu` | Durum sorgu |
| `/odeme/taksit-oranlari` | Taksit oranları |
| `/odeme/api/bin-detail` | BIN sorgusu |

## Kimlik bilgileri
`merchant_id`, `merchant_key`, `merchant_salt`.

## iFrame token isteği ([anp])
**Alanlar**:
- **Kimlik ve imza**: `merchant_id`, `paytr_token`.
- **Müşteri**: `user_ip`, `email`, `user_name`, `user_address`, `user_phone`.
- **Sipariş**: `merchant_oid` (yalnız harf ve rakam), `payment_amount` (**kuruş**), `currency` (`TL`), `user_basket`.
  - `user_basket` şu biçimde hazırlanır: `base64(JSON [[ad, birimFiyat, adet], ...])`.
- **Taksit**: `no_installment` (`1` tek çekim zorunlu), `max_installment` (`0`).
- **Dönüş**: `merchant_ok_url`, `merchant_fail_url`.
- **Diğer**: `timeout_limit`, `debug_on`, `test_mode`, `lang`.

**Token hash'i**:
```
hash_str   = merchant_id + user_ip + merchant_oid + email + payment_amount + user_basket + no_installment + max_installment + currency + test_mode
paytr_token = base64( HMAC-SHA256( key = merchant_key, data = hash_str + merchant_salt ) )
```

## Bildirim URL'i (callback) ([anp])
- Panelde tanımlanan "Bildirim URL" adresine **sunucudan sunucuya** POST yapılır.
- Alanlar: `merchant_oid`, `status` (`success` / `failed`), `total_amount` (kuruş), `hash`, `failed_reason_code`, `failed_reason_msg`, `payment_type`, `installment_count`.
- Doğrulama:
```
hash == base64( HMAC-SHA256( key = merchant_key, data = merchant_oid + merchant_salt + status + total_amount ) )
```
- Yanıt olarak **düz metin `OK`** dönülmelidir. Dönülmezse PayTR bildirimi tekrarlar.
- `merchant_ok_url` yalnız kullanıcıyı yönlendirmek içindir; siparişi onaylamak için kullanılmaz.

## İade ve sorgu ([anp])
- **İade**: Gövde `merchant_id`, `merchant_oid`, `return_amount` (TL, ondalıklı), `paytr_token`.
  - Token: `base64(HMAC-SHA256(merchant_key, merchant_id + merchant_oid + return_amount + merchant_salt))`.
  - Kısmi iade yapılabilir. Ayrı bir iptal uç noktası yoktur; iade kullanılır.
- **Durum sorgu**: Gövde `merchant_id`, `merchant_oid`, `paytr_token`.
  - Token: `base64(HMAC-SHA256(merchant_key, merchant_id + merchant_oid + merchant_salt))`.

## Biçimler
| Konu | Değer |
|---|---|
| Tutar (token isteği) | **Kuruş**, tam sayı |
| Tutar (iade) | TL, ondalıklı |
| Para birimi | `TL` |
| Taksit | `no_installment=1` ise tek çekim |

## Test kartları ([anp], [resmi])
`4355084355084358`, `5406675406675403`, `9792030394440796`; son kullanma `12/30`, CVV `000`.

## Tuzaklar
- `merchant_oid` özel karakter kabul etmez.
- Bildirim URL'i panelde tanımlanır, istekte gönderilmez.
- `user_ip` müşterinin gerçek IP'si olmalıdır; sunucu IP'si gönderilmemeli.
