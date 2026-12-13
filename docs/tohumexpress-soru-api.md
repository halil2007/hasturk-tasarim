# Tohum Express Soru-Cevap API'si (v1)

Müşterilerin ürün sayfalarından sorduğu soruları kendi sisteminizde listelemek ve yanıtlamak için.
Yanıt API'den verildiğinde Tohum Express yanıtı ürün sayfasında yayınlar ve müşteriye **SMS ve e-postayla** kendisi bildirir. Sizin ayrıca SMS ya da e-posta göndermeniz gerekmez.

- **Adres:** `https://tohumexpress.com/api/v1`
- **Kimlik doğrulama:** Her istekte `Authorization: Bearer <API anahtarı>` başlığı. Anahtarsız ya da yanlış anahtarlı istek `401` döner.
- **Biçim:** JSON (UTF-8). Tarihler ISO 8601, UTC (`2026-12-13T18:23:27.235Z`).
- **İstek sınırı:** Anahtar başına dakikada 120 istek. Aşılırsa `429` ve `Retry-After: 60` döner.

## 1. API anahtarı

Mağaza yöneticisi anahtarı panelden oluşturur: **Ayarlar › API ve entegrasyonlar › + Yeni API anahtarı**. Pencerede **"Soru-cevap"** şablonu seçilir. Bu şablon şu izinleri işaretler:

| İzin | Ne sağlar |
|---|---|
| `questions:read` | Soruları okuma (liste ve tek soru) |
| `questions:write` | Soruyu yanıtlama, gizleme, yeniden yayınlama ve silme |
| `webhooks:manage` | Yeni soru ve yanıt bildirimleri için webhook kurma |

Anahtar `te_` ile başlar ve **yalnız oluşturulduğu anda bir kez** gösterilir. Kaybolursa panelden iptal edilip yenisi oluşturulur.

## 2. Soru kaydı

```json
{
  "id": "mxm6dc4me13f84",
  "status": "waiting",
  "product": {
    "slug": "altinvadi-cherry-domates-tohumu-5-gr",
    "name": "Altınvadi Cherry Domates Tohumu 5 gr",
    "url": "https://tohumexpress.com/altinvadi-cherry-domates-tohumu-5-gr"
  },
  "question": "Bu tohum balkonda saksıda yetişir mi?",
  "answer": null,
  "customer": { "name": "Ad Soyad", "email": "ornek@eposta.com", "phone": "05051234567" },
  "custom_fields": {},
  "added_by_store": false,
  "created_at": "2026-12-13T18:26:23.014Z",
  "answered_at": null,
  "updated_at": "2026-12-13T18:26:23.014Z"
}
```

| Alan | Açıklama |
|---|---|
| `id` | Sorunun kimliği. Yanıtlarken bu kullanılır. |
| `status` | `waiting` (yanıt bekliyor), `published` (yanıtlandı, ürün sayfasında görünüyor), `hidden` (gizlendi, sitede görünmüyor) |
| `product` | Sorunun sorulduğu ürün: adres (`slug`), ad ve sayfa bağlantısı |
| `question`, `answer` | Soru metni; yanıt metni (yanıtlanmadıysa `null`) |
| `customer` | Soran müşterinin adı, e-postası, telefonu. Formda istenmeyen alan `null` gelir. Mağazanın kendi eklediği soru-cevapta `customer` `null`'dır. |
| `custom_fields` | Soru formuna mağazanın eklediği özel alanlar (ör. `{ "Kullanım alanı": "Balkon" }`) |
| `added_by_store` | `true` ise soru mağaza tarafından eklenmiş bir SSS kaydıdır |
| `created_at`, `answered_at`, `updated_at` | Soru zamanı, ilk/son yanıt zamanı, son değişiklik zamanı |

Müşteri iletişim bilgileri yalnız soruyu yanıtlamak için kullanılmak üzere alınmıştır (müşteri formda bunu onaylar). Pazarlama amacıyla kullanılmamalıdır.

## 3. Uç noktalar

### Soruları listele

`GET /questions`

| Parametre | Açıklama |
|---|---|
| `status` | `waiting`, `published` ya da `hidden`. Verilmezse hepsi. |
| `since` | Yalnız bu tarihten sonra **oluşturulan ya da değişen** sorular (ör. `2026-12-13T00:00:00Z`). Düzenli çekmede son çekme zamanını verin. |
| `page`, `per_page` | Sayfa (1'den) ve sayfa başına kayıt (en çok 100, varsayılan 50). En yeni soru başta. |

```
GET /api/v1/questions?status=waiting
Authorization: Bearer te_xxxxxxxx
```

```json
{ "data": [ { "id": "mxm6dc4me13f84", "status": "waiting", "...": "..." } ], "meta": { "page": 1, "per_page": 50, "total": 1 } }
```

### Tek soru

`GET /questions/{id}`. Bulunamazsa `404`.

### Soruyu yanıtla / güncelle

`PATCH /questions/{id}`. Alanların hepsi isteğe bağlı; yalnız gönderilenler değişir.

```json
{ "answer": "Evet. Günde en az 6 saat güneş alan balkonda, 20 litrelik saksıda yetişir." }
```

| Alan | Açıklama |
|---|---|
| `answer` | Yanıt metni (en çok 2000 karakter, boş olamaz). Bekleyen soru yanıtlanınca kendiliğinden `published` olur. |
| `status` | `published`, `hidden` ya da `waiting`. Yanıtsız soru `published` yapılamaz (`422`). |
| `notify` | Dikkate alınmaz. Müşteriye SMS ve e-posta bildirimini Tohum Express kendisi yapar; entegrasyonun bildirim göndermesine ya da kapatmasına gerek yoktur. |
| `renotify` | `true` gönderilirse daha önce yanıtlanmış soruda yanıt müşteriye yeniden bildirilir. |

**Müşteriye bildirim:** Soru ilk kez yanıtlandığında Tohum Express müşteriye:
- e-posta gönderir (müşteri e-posta bıraktıysa),
- SMS gönderir (müşteri telefon bıraktıysa). SMS metni: `Tohum Express: "<ürün adı>" hakkındaki sorunuz yanıtlandı: <yanıtın ilk 220 karakteri> Ürün sayfası: <bağlantı>`.

Soruya ilk yanıt verildiğinde müşteriye SMS ve e-posta otomatik gider. Daha önce bildirimi gitmemiş bir soruya yanıt gönderilirse de gider. Bildirimi gitmiş bir yanıtın güncellenmesi müşteriye yeniden bildirim göndermez (`renotify: true` gönderilmedikçe).

Yanıt:

```json
{
  "data": {
    "id": "mxm6dc4me13f84",
    "status": "published",
    "answer": "Evet. Günde en az 6 saat güneş alan balkonda, 20 litrelik saksıda yetişir.",
    "...": "...",
    "notification": { "email": true, "sms": true, "sms_error": null }
  }
}
```

`notification.sms_error` SMS gönderilemediyse nedenini yazar (ör. geçersiz numara, SMS kredisi yetersiz). Yanıt yine kaydedilmiş ve yayınlanmıştır.

Gizlemek için: `{ "status": "hidden" }`. Yeniden yayınlamak için: `{ "status": "published" }`.

### Soruyu sil

`DELETE /questions/{id}` → `{ "data": { "id": "…", "deleted": true } }`. Geri alınamaz; soru ürün sayfasından da kalkar.

## 4. Yeni soru bildirimi (webhook)

Sorular için iki yol var:
1. **Webhook (önerilen):** Yeni soru gelince Tohum Express sizin adresinize anında bildirim gönderir.
2. **Düzenli çekme:** Birkaç dakikada bir `GET /questions?since=<son çekme zamanı>`.

### Webhook kurma

`POST /webhooks`

```json
{ "name": "Soru entegrasyonu", "url": "https://sizin-sisteminiz.com/tohumexpress/webhook", "events": ["question.created", "question.answered"] }
```

- `url` `https://` ile başlamalı, 443 dışı port ve IP adresi kabul edilmez.
- Yanıtta `secret` (`whsec_…`) **bir kez** döner; imza doğrulaması için saklayın.
- `GET /webhooks` kurulu webhook'ları, `DELETE /webhooks/{id}` silmeyi, `POST /webhooks/{id}/test` deneme bildirimini sağlar.

| Olay | Ne zaman |
|---|---|
| `question.created` | Müşteri ürün sayfasından yeni soru gönderdiğinde |
| `question.answered` | Soru ilk kez yanıtlandığında (panelden ya da API'den) |

### Bildirim gövdesi

```
POST https://sizin-sisteminiz.com/tohumexpress/webhook
Content-Type: application/json
X-Tohumexpress-Event: question.created
X-Tohumexpress-Signature: sha256=<imza>
```

```json
{
  "event": "question.created",
  "id": "3f9a1c2b7d4e5f60",
  "created_at": "2026-12-13T18:26:23.100Z",
  "data": { "id": "mxm6dc4me13f84", "status": "waiting", "product": { "...": "..." }, "question": "…", "customer": { "...": "..." } }
}
```

`data` alanı yukarıdaki soru kaydının aynısıdır.

### İmza doğrulama

`X-Tohumexpress-Signature` = `sha256=` + gövdenin (ham bayt) `secret` ile HMAC-SHA256 özeti (küçük harf hex). Gövdeyi JSON olarak çözmeden önce ham hâliyle doğrulayın.

Node.js:

```js
const crypto = require('crypto');
function dogrula(hamGovde, imzaBasligi, secret) {
  const beklenen = 'sha256=' + crypto.createHmac('sha256', secret).update(hamGovde).digest('hex');
  return imzaBasligi && crypto.timingSafeEqual(Buffer.from(imzaBasligi), Buffer.from(beklenen));
}
```

PHP:

```php
$beklenen = 'sha256=' . hash_hmac('sha256', file_get_contents('php://input'), $secret);
$gecerli = hash_equals($beklenen, $_SERVER['HTTP_X_TOHUMEXPRESS_SIGNATURE'] ?? '');
```

- Bildirime 10 saniye içinde `2xx` ile yanıt verin; işi arka planda yapın.
- Sunucu hatasında (`5xx`, `429`) bildirim bir kez daha denenir. Kaçan bildirimleri `GET /questions?since=…` ile tamamlayın.
- Aynı soru için birden çok bildirim gelebilir; soruyu `data.id` ile tekilleştirin.

## 5. Önerilen akış

1. Panelden "Soru-cevap" şablonlu anahtar oluşturulur.
2. Entegrasyon `POST /webhooks` ile `question.created` ve `question.answered` olaylarına abone olur.
3. Yeni soru bildirimi gelince soru sizin ekranınızda "bekleyen" olarak gösterilir.
4. Personel yanıtı yazınca entegrasyon `PATCH /questions/{id}` ile `{ "answer": "…" }` gönderir.
5. Tohum Express yanıtı ürün sayfasında yayınlar, müşteriye SMS ve e-posta gönderir. Dönen `notification` alanı ekranda gösterilebilir.
6. Güvenlik ağı olarak birkaç dakikada bir `GET /questions?status=waiting` ile bekleyen sorular eşitlenir.

Panelden verilen yanıtlar da `question.answered` bildirimiyle entegrasyona düşer; iki taraf aynı listeyi görür.

## 6. Hata yanıtları

| Kod | Anlamı |
|---|---|
| 401 | Anahtar yok ya da yanlış |
| 403 | Anahtarın bu işlem için izni yok (gövdede eksik izin yazar) |
| 404 | Soru ya da uç nokta bulunamadı |
| 405 | Bu adreste bu yöntem yok |
| 422 | Geçersiz değer; gövdede nedeni yazar |
| 429 | İstek sınırı aşıldı; 60 saniye sonra tekrar deneyin |
| 500 / 503 | Sunucu hatası; biraz sonra tekrar deneyin |

Hata gövdesi: `{ "hata": "açıklama" }`.
