# İlaçlama Pompası API (v1)

Ürünleri, stokları ve fiyatları yönetmek; siparişleri almak ve kargo, fatura, iptal/iade bilgisini geri yazmak için.

- **Adres:** `https://ilaclamapompasi.com.tr/api/v1`
- **Kimlik doğrulama:** Her istekte `Authorization: Bearer <API anahtarı>`. Anahtarsız ya da yanlış anahtarlı istek `401` döner.
- **İzinler:** Ana anahtar bütün izinlere sahiptir. Entegrasyon için yalnız gereken izinleri taşıyan ayrı bir anahtar oluşturun (aşağıda "API anahtarları"); ana anahtarı üçüncü kişilere vermeyin.
- **İstek sınırı:** Anahtar başına dakikada 120 istek. Aşılırsa `429` ve `Retry-After: 60` döner. Toplu uçlarla tek istekte 500 kayda kadar gönderin.
- **Biçim:** JSON (UTF-8). Tutarlar sayı ve TL cinsinden, KDV dahil (`619.00`). Tarihler ISO 8601, UTC (`2026-11-29T11:38:39.989Z`).
- **Kapsam dışı:** SEO alanları (meta başlık, meta açıklama, adres), kampanya ve indirim kuponu API'den yönetilmez.

## Kimlikler

Her ürün ve her seçenek (paket) ikas'taki kimlikleriyle gelir. ikas ile kurulmuş eşleştirmeler aynen kullanılabilir.

| Alan | Açıklama |
|---|---|
| `product_id` | Ürün kimliği (ikas "Ürün Grup ID") |
| `variant_id` | Seçenek kimliği (ikas "Varyant ID"). Seçeneksiz üründe de vardır; ürünün tek satırıdır. |
| `sku`, `barcode` | Stok kodu ve barkod (ikas'tan; boş olanlar `null`) |
| `slug` | Ürün adresi: `https://ilaclamapompasi.com.tr/<slug>` |

Stok ve fiyat yazarken kaydı `variant_id`, `sku`, `barcode` ya da `slug` (+ seçenekli üründe `variant_name`) ile belirtebilirsiniz.

## Ürünler

### Ürün listesi (seçenekleriyle)

`GET /products`

| Parametre | Açıklama |
|---|---|
| `page`, `per_page` | Sayfa (1'den) ve sayfa başına kayıt (en çok 200, varsayılan 100) |
| `since` | Yalnız bu tarihten sonra değişenler (ör. `2026-11-29T00:00:00Z`) |
| `q` | Ad, adres, SKU ya da barkodda arama |

```json
{
  "data": [{
    "product_id": "bf67813b-152a-4f21-9349-1d7274d78011",
    "slug": "uzman-20-lt-manuel-ilaclama-pompasi-k-105",
    "name": "Uzman 20 Lt Manuel İlaçlama Pompası K-105",
    "brand": "Uzman",
    "category": "pompa",
    "subcategories": ["Manuel İlaçlama Pompaları"],
    "active": true,
    "image": "https://ilaclamapompasi.com.tr/g/…/image_540.webp",
    "url": "https://ilaclamapompasi.com.tr/uzman-20-lt-manuel-ilaclama-pompasi-k-105",
    "variant_type": null,
    "bundle": null,
    "variants": [{
      "variant_id": "dc6cb641-1966-4d96-90b4-b3024ea9f344",
      "sku": "K-105",
      "barcode": "8699250181052",
      "product_name": "Uzman 20 Lt Manuel İlaçlama Pompası K-105",
      "variant_name": null,
      "price": 1350,
      "list_price": null,
      "stock": 16,
      "in_stock": true,
      "active": true,
      "image": "https://ilaclamapompasi.com.tr/g/…/image_540.webp"
    }],
    "updated_at": null
  }],
  "meta": { "page": 1, "per_page": 100, "total": 33 }
}
```

- `price`: müşterinin ödediği satış fiyatı. `list_price`: indirim öncesi fiyat (üstü çizili gösterilir); indirim yoksa `null`.
- `stock`: stok adedi. API'den hiç stok gönderilmemiş üründe `null`; o zaman `in_stock` sitedeki var/yok bilgisini verir. Bir kez adet gönderildiğinde adet tutulur ve her siparişte düşer.
- `variant_name`: seçeneksiz üründe `null`.
- `bundle`: paket üründe (set) içerik listesi. Paketin stoğu içerikten hesaplanır: içerikteki ürünlerden biri tükenirse paket de tükenir. Paketin kendi stoğu gönderilmez.
- `category`: bu sitede tek ana kategori var: `pompa`.
- `subcategories`: ürünün göründüğü alt kategoriler (bir ürün birden çok alt kategoride olabilir): `Manuel İlaçlama Pompaları`, `Akülü İlaçlama Pompaları`, `El Tipi İlaçlama Pompaları`, `Pompa Yedek Parçaları`.

### Düz seçenek listesi

`GET /variants`: aynı parametreler; her satır bir seçenek. `product_id`, `slug`, `brand` alanları satıra eklenir. Eşleştirme için en pratik uç budur.

### Tek ürün

`GET /products/{slug}`

### Toplu stok güncelleme

`PATCH /products/stock` (POST da kabul edilir). Tek istekte 1–500 kayıt.

```json
[
  { "sku": "K-105", "quantity": 25 },
  { "variant_id": "f900271f-3042-4927-a0ef-85f22b3fe974", "quantity": 0 },
  { "barcode": "8690000000001", "quantity": 12 },
  { "slug": "delta-2-lt-ilaclama-pompasi", "quantity": 40 }
]
```

Stoğu sıfırlamak için `quantity: 0` gönderin. Yanıtta her kaydın sonucu ayrı ayrı yazar:

```json
{
  "data": [
    { "index": 0, "sku": "K-105", "slug": "uzman-20-lt-manuel-ilaclama-pompasi-k-105", "variant_name": null, "ok": true },
    { "index": 1, "sku": "YOK-123", "ok": false, "error": "eşleşen ürün/seçenek yok" }
  ],
  "meta": { "total": 2, "ok": 1, "failed": 1 }
}
```

### Toplu fiyat güncelleme

`PATCH /products/price` (POST da kabul edilir). Tek istekte 1–500 kayıt. İki biçimden birini kullanın:

```json
[
  { "sku": "K-105", "sale_price": 1500, "discount_price": 1350 },
  { "sku": "USR-403", "sale_price": 2450 },
  { "variant_id": "…", "price": 95, "list_price": 120 }
]
```

- **ikas biçimi:** `sale_price` (satış fiyatı) ve isteğe bağlı `discount_price` (indirimli fiyat). İndirimli fiyat varsa müşteri onu öder, satış fiyatı üstü çizili görünür. Yalnız `sale_price` gönderilirse indirim kalkar.
- **Doğrudan:** `price` (müşterinin ödediği) ve isteğe bağlı `list_price` (üstü çizili; `null` gönderirseniz kalkar).

Yanıt stok güncellemesiyle aynı biçimdedir.

### Yeni ürün

`POST /products`

```json
{
  "name": "Uzman 16 Lt Akülü İlaçlama Pompası (USR-403)",
  "brand": "Uzman",
  "category": "pompa",
  "subcategories": ["Akülü İlaçlama Pompaları"],
  "price": 2450,
  "quantity": 12,
  "sku": "USR-403",
  "barcode": "8690000000001",
  "images": ["https://…/kapak.webp", "https://…/arka.webp"],
  "description": "<p>Ürün açıklaması (HTML)</p>"
}
```

Seçenekli ürün için `price` ve `quantity` yerine:

```json
"variant_type": "Depo hacmi",
"variants": [
  { "variant_name": "5 Lt", "price": 249, "quantity": 30, "sku": "X-05" },
  { "variant_name": "10 Lt", "sale_price": 498, "discount_price": 349, "quantity": 20, "sku": "X-10" }
]
```

- Zorunlu: `name`, `category` (`pompa`), `images` (https adresleri; ilki kapak), seçeneksizde `price` + `quantity`, seçeneklide `variants`.
- `subcategories` gönderilmezse ürün yalnız tüm pompalar listesinde görünür; alt kategori sayfalarında çıkması için gönderin.
- Ürün adresi addan üretilir (ya da `slug` gönderin). Aynı adreste ürün varsa `409`.
- Açıklamadaki `<script>`, `<iframe>` ve olay öznitelikleri temizlenir.
- Yanıt: `201` ve oluşan ürün (`product_id`, `variant_id` üretilmiş olarak).

### Ürün güncelle

`PATCH /products/{slug}`: `name`, `brand`, `category`, `subcategories` (gönderilen liste öncekinin yerine geçer), `description`, `images`, `active`, seçeneksizde `price`/`sale_price`/`discount_price`/`quantity`/`sku`/`barcode`, seçeneklide `variants` (gönderilen liste seçenekleri baştan tanımlar; aynı adlı seçeneğin kimliği korunur).

`active: false` ürünü sitede gizler. `DELETE /products/{slug}`: API ile açılmış ürünü siler, diğerlerini pasif yapar.

## Siparişler

### Siparişleri listele

`GET /orders`

| Parametre | Açıklama |
|---|---|
| `status` | `yeni`, `odeme_bekleniyor`, `hazirlaniyor`, `kargoda`, `teslim_edildi`, `iptal`, `iade` |
| `since` | Bu tarihten sonra oluşturulan **ya da değişen** siparişler (durum, iptal, iade, kargo, fatura). Düzenli çekmede son çekme zamanını verin. |
| `page`, `per_page` | En çok 100, varsayılan 50. En yeni sipariş başta. |

```json
{
  "data": [{
    "order_no": 10501,
    "created_at": "2026-11-29T11:38:39.989Z",
    "updated_at": "2026-11-29T12:02:10.114Z",
    "status": "odeme_bekleniyor",
    "payment_method": "bank_transfer",
    "currency": "TRY",
    "subtotal": 853.00,
    "shipping_fee": 110.00,
    "discount": 0,
    "total": 963.00,
    "customer": { "name": "Ad Soyad", "phone": "05321234567", "email": "ornek@eposta.com" },
    "shipping_address": { "name": "Ad Soyad", "phone": "05321234567", "city": "İstanbul", "district": "Kadıköy", "neighbourhood": "Caferağa", "address": "Gül Sk. No:1 D:4", "postal_code": null },
    "invoice": { "type": "individual", "name": "Ad Soyad", "national_id": "11111111111", "address": { "city": "İstanbul", "district": "Kadıköy", "neighbourhood": "Caferağa", "address": "…", "postal_code": null, "name": null, "phone": null }, "url": null },
    "items": [{
      "line_id": "10501-1",
      "product_id": "bf67813b-…", "variant_id": "dc6cb641-…", "sku": "K-105", "barcode": "8699250181052",
      "slug": "uzman-20-lt-manuel-ilaclama-pompasi-k-105", "product_name": "Uzman 20 Lt Manuel İlaçlama Pompası K-105", "variant_name": null,
      "quantity": 2, "unit_price": 1350, "line_total": 2700,
      "cancelled_quantity": 0, "returned_quantity": 0
    }],
    "note": null,
    "shipment": null,
    "history": [{ "at": "2026-11-29T11:38:39.989Z", "message": "Sipariş oluşturuldu" }]
  }],
  "meta": { "page": 1, "per_page": 50, "total": 1 }
}
```

- `payment_method`: `bank_transfer` (havale/EFT; sipariş `odeme_bekleniyor` başlar), `card` (kartla; banka onayından sonra `yeni` olur), `gift_card` (tamamı hediye kartıyla), `open_account` (bayi cari hesabı), `free` (0 TL sipariş).
- Fiyatlar sipariş anında sunucuda katalogdan hesaplanır; müşteri tarafından değiştirilemez. Kargo ücreti ve ücretsiz kargo eşiği panelde (Ayarlar › Kargo) tanımlıdır; siparişte `shipping_fee` alanında gelir.
- Kurumsal faturada `invoice`: `{ "type": "corporate", "company", "tax_number", "tax_office", "address", "url" }`.
- `postal_code`: ödeme sayfasında posta kodu alanı olmadığı için şu an `null`.

### Sipariş detayı

`GET /orders/{order_no}`. Bulunamazsa `404`.

### Sipariş güncelle

`PATCH /orders/{order_no}`. Alanların hepsi isteğe bağlı; yalnız gönderilenler değişir.

```json
{
  "status": "hazirlaniyor",
  "shipment": { "carrier": "Aras Kargo", "tracking_number": "123456789", "tracking_url": "https://…" },
  "invoice_url": "https://…/fatura.pdf",
  "cancelled_items": [{ "line_id": "10501-1", "quantity": 1 }],
  "returned_items": [{ "line_id": "10501-2", "quantity": 1 }],
  "note": "Paketlendi"
}
```

- `shipment` gönderilip `status` gönderilmezse sipariş `kargoda` olur.
- `cancelled_items` / `returned_items`: satır bazında kısmi iptal ve iade. Bir satırda iptal + iade toplamı sipariş adedini geçemez. Bütün satırlar iptal/iade olursa sipariş durumu kendiliğinden `iptal` / `iade` olur.
- İptal edilen adet stoğa geri eklenir (adedi tutulan stoklarda). `status: "iptal"` gönderilirse kalan bütün adetler iptal sayılır ve stoğa döner. İade edilen adet stoğa kendiliğinden eklenmez; ürün depoya dönünce stok API'siyle gönderin.
- `invoice_url`: https ile başlamalı. Sipariş kaydına eklenir; müşteri hesabı açılınca müşterinin sipariş sayfasında görünecek.
- Her değişiklik `history` listesine yazılır ve `updated_at` güncellenir; `GET /orders?since=…` bu siparişleri yeniden döndürür.

## API anahtarları

Panelde **API ve entegrasyonlar** ekranından (Ayarlar sayfasındaki kart) ya da ana anahtarla API'den yönetilir. Anahtar yalnız oluşturulduğu yanıtta bir kez gösterilir; sistemde yalnız özeti saklanır.

| İzin | Kapsam |
|---|---|
| `products:read` | Ürünleri, stokları ve fiyatları okuma |
| `products:write` | Ürün ekleme ve düzenleme, stok ve fiyat güncelleme |
| `orders:read` | Siparişleri okuma |
| `orders:write` | Sipariş güncelleme (durum, kargo, fatura, iptal/iade) |
| `webhooks:manage` | Webhook ekleme ve silme |

- `GET /keys`: anahtar listesi (anahtarın kendisi değil, ilk ve son karakterleri).
- `POST /keys` `{ "name": "Depo programı", "permissions": ["products:read", "products:write", "orders:read"] }` → `201`, yanıtta `key` (ör. `te_live_…`).
- `DELETE /keys/{id}`: anahtarı iptal eder; o anahtarla gelen istekler hemen `401` döner.

Bu üç uç yalnız ana anahtarla çalışır. İzni olmayan bir uca istek `403` döner.

## Webhook'lar

Yeni sipariş ve sipariş değişikliği anında sizin adresinize bildirilir; `GET /orders?since=…` ile sorgulamaya gerek kalmaz.

- Olaylar: `order.created`, `order.updated` (durum, kargo, fatura, iptal/iade değişince).
- `GET /webhooks`: kayıtlı webhook'lar.
- `POST /webhooks` `{ "name": "CRM", "url": "https://ornek.com/bildirim", "events": ["order.created", "order.updated"] }` → `201`, yanıtta imza anahtarı `secret` (`whsec_…`, yalnız bu yanıtta tam gösterilir). En çok 10 webhook.
- `POST /webhooks/{id}/test`: deneme bildirimi gönderir.
- `DELETE /webhooks/{id}`: siler.

Bildirim `POST` ile JSON gövdeyle gelir:

```json
{ "event": "order.created", "id": "a1b2c3d4e5f60718", "created_at": "2026-12-04T10:00:00.000Z", "data": { "order_no": 10501, "…": "sipariş, GET /orders/{order_no} ile aynı biçimde" } }
```

Başlıklar: `X-Tohumexpress-Event` (olay adı) ve `X-Tohumexpress-Signature: sha256=<imza>`. İmza, ham gövdenin `secret` ile HMAC-SHA256 özetidir (hex). Doğrulama örneği (Node.js):

```js
const imza = 'sha256=' + crypto.createHmac('sha256', secret).update(hamGovde).digest('hex');
const gecerli = crypto.timingSafeEqual(Buffer.from(imza), Buffer.from(req.headers['x-tohumexpress-signature']));
```

Adresiniz 2xx dönmezse bildirim bir kez daha denenir. Aynı `id` ikinci kez gelirse yok sayın. Kaçan bildirimler için `GET /orders?since=…` ile düzenli kontrol yine önerilir.

## Hata yanıtları

| Kod | Anlamı |
|---|---|
| 401 | Anahtar yok, yanlış ya da iptal edilmiş |
| 403 | Anahtarın bu uç için izni yok |
| 404 | Kayıt ya da uç nokta bulunamadı |
| 405 | Bu adreste bu yöntem yok |
| 409 | Çakışma (aynı adreste ürün var; siparişteki ürün stokta yok) |
| 422 | Geçersiz değer; gövdede nedeni yazar |
| 429 | İstek sınırı aşıldı; 60 saniye sonra tekrar deneyin |
| 500 / 503 | Sunucu ya da kayıt alanı hatası; biraz sonra tekrar deneyin |

Gövde: `{ "hata": "açıklama" }`. Toplu uçlarda kayıt hataları `data[].error` alanındadır; istek yine `200` döner.

## Henüz olmayanlar

- Posta kodu (ödeme sayfasına alan eklenirse gelir).
