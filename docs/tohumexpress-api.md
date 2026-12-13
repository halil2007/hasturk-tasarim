# Tohum Express API (v1)

Ürünleri, stokları ve fiyatları yönetmek; siparişleri almak ve kargo, fatura, iptal/iade bilgisini geri yazmak için.

- **Adres:** `https://tohumexpress.com/api/v1`
- **Kimlik doğrulama:** Her istekte `Authorization: Bearer <API anahtarı>`. Anahtarsız ya da yanlış anahtarlı istek `401` döner.
- **İzinler:** Şu an tek anahtar var ve tüm izinlere sahip: siparişleri okuma ve güncelleme, ürünleri okuma, ürün ekleme, stok ve fiyat yazma. İzin seçilerek anahtar oluşturma, panel girişi kurulunca panelden yapılacak.
- **İstek sınırı:** Anahtar başına dakikada 120 istek. Aşılırsa `429` ve `Retry-After: 60` döner. Toplu uçlarla tek istekte 500 kayda kadar gönderin.
- **Biçim:** JSON (UTF-8). Tutarlar sayı ve TL cinsinden, KDV dahil (`619.00`). Tarihler ISO 8601, UTC (`2026-11-29T11:38:39.989Z`).
- **Ürün soruları:** Soru-cevap uçları (`/questions`) ve `question.created` / `question.answered` webhook'ları ayrı belgede: [tohumexpress-soru-api.md](tohumexpress-soru-api.md).
- **Kapsam dışı:** SEO alanları (meta başlık, meta açıklama, adres), kampanya ve indirim kuponu API'den yönetilmez.

## Kimlikler

Her ürün ve her seçenek (paket) ikas'taki kimlikleriyle gelir. ikas ile kurulmuş eşleştirmeler aynen kullanılabilir.

| Alan | Açıklama |
|---|---|
| `product_id` | Ürün kimliği (ikas "Ürün Grup ID") |
| `variant_id` | Seçenek kimliği (ikas "Varyant ID"). Seçeneksiz üründe de vardır; ürünün tek satırıdır. |
| `sku`, `barcode` | Stok kodu ve barkod (ikas'tan; boş olanlar `null`) |
| `slug` | Ürün adresi: `https://tohumexpress.com/<slug>` |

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
    "product_id": "178d87cf-fbe3-483c-b73f-fac396293648",
    "slug": "hg-premium-fide-topragi",
    "name": "Premium Fide Toprağı",
    "brand": "HG",
    "category": null,
    "active": true,
    "image": "https://cdn.myikas.com/images/…/image_540.webp",
    "url": "https://tohumexpress.com/hg-premium-fide-topragi",
    "variant_type": "Farklı Paket Seçeneği",
    "bundle": null,
    "variants": [{
      "variant_id": "56d56e02-f382-4f39-b496-26780f35f5fc",
      "sku": "HG-PFD-10L",
      "barcode": null,
      "product_name": "Premium Fide Toprağı",
      "variant_name": "10 Lt",
      "price": 349,
      "list_price": 598,
      "stock": null,
      "in_stock": true,
      "active": true,
      "image": "https://cdn.myikas.com/images/…/image_540.webp"
    }],
    "updated_at": null
  }],
  "meta": { "page": 1, "per_page": 100, "total": 159 }
}
```

- `price`: müşterinin ödediği satış fiyatı. `list_price`: indirim öncesi fiyat (üstü çizili gösterilir); indirim yoksa `null`.
- `stock`: stok adedi. API'den hiç stok gönderilmemiş üründe `null`; o zaman `in_stock` sitedeki var/yok bilgisini verir. Bir kez adet gönderildiğinde adet tutulur ve her siparişte düşer.
- `variant_name`: seçeneksiz üründe `null`.
- `bundle`: paket üründe (set) içerik listesi. Paketin stoğu içerikten hesaplanır: içerikteki ürünlerden biri tükenirse paket de tükenir. Paketin kendi stoğu gönderilmez.
- `category`: API ile atanmışsa `fide`, `sebze`, `ata`, `aroma`, `cicek`, `cim`, `meyve`, `set`, `toprak`.

### Düz seçenek listesi

`GET /variants`: aynı parametreler; her satır bir seçenek. `product_id`, `slug`, `brand` alanları satıra eklenir. Eşleştirme için en pratik uç budur.

### Tek ürün

`GET /products/{slug}`

### Toplu stok güncelleme

`PATCH /products/stock` (POST da kabul edilir). Tek istekte 1–500 kayıt.

```json
[
  { "sku": "HG-PFD-10L", "quantity": 25 },
  { "variant_id": "f900271f-3042-4927-a0ef-85f22b3fe974", "quantity": 0 },
  { "barcode": "8690000000001", "quantity": 12 },
  { "slug": "arzuman-nane-tohumu", "quantity": 40 }
]
```

Stoğu sıfırlamak için `quantity: 0` gönderin. Yanıtta her kaydın sonucu ayrı ayrı yazar:

```json
{
  "data": [
    { "index": 0, "sku": "HG-PFD-10L", "slug": "hg-premium-fide-topragi", "variant_name": "10 Lt", "ok": true },
    { "index": 1, "sku": "YOK-123", "ok": false, "error": "eşleşen ürün/seçenek yok" }
  ],
  "meta": { "total": 2, "ok": 1, "failed": 1 }
}
```

### Toplu fiyat güncelleme

`PATCH /products/price` (POST da kabul edilir). Tek istekte 1–500 kayıt. İki biçimden birini kullanın:

```json
[
  { "sku": "HG-PFD-10L", "sale_price": 598, "discount_price": 329 },
  { "sku": "HG-PFD-20L", "sale_price": 549 },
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
  "name": "Altınvadi Biber Tohumu 10 Gr",
  "brand": "Altınvadi",
  "category": "sebze",
  "price": 65,
  "quantity": 12,
  "sku": "ALT-BBR-10",
  "barcode": "8690000000001",
  "images": ["https://…/kapak.webp", "https://…/arka.webp"],
  "description": "<p>Ürün açıklaması (HTML)</p>"
}
```

Seçenekli ürün için `price` ve `quantity` yerine:

```json
"variant_type": "Paket boyutu",
"variants": [
  { "variant_name": "5 Lt", "price": 249, "quantity": 30, "sku": "X-05" },
  { "variant_name": "10 Lt", "sale_price": 498, "discount_price": 349, "quantity": 20, "sku": "X-10" }
]
```

- Zorunlu: `name`, `category`, `images` (https adresleri; ilki kapak), seçeneksizde `price` + `quantity`, seçeneklide `variants`.
- Ürün adresi addan üretilir (ya da `slug` gönderin). Aynı adreste ürün varsa `409`.
- Açıklamadaki `<script>`, `<iframe>` ve olay öznitelikleri temizlenir.
- Yanıt: `201` ve oluşan ürün (`product_id`, `variant_id` üretilmiş olarak).

### Ürün güncelle

`PATCH /products/{slug}`: `name`, `brand`, `category`, `description`, `images`, `active`, seçeneksizde `price`/`sale_price`/`discount_price`/`quantity`/`sku`/`barcode`, seçeneklide `variants` (gönderilen liste seçenekleri baştan tanımlar; aynı adlı seçeneğin kimliği korunur).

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
      "product_id": "178d87cf-…", "variant_id": "56d56e02-…", "sku": "HG-PFD-10L", "barcode": null,
      "slug": "hg-premium-fide-topragi", "product_name": "Premium Fide Toprağı – 10 Lt", "variant_name": "10 Lt",
      "quantity": 2, "unit_price": 329, "line_total": 658,
      "cancelled_quantity": 0, "returned_quantity": 0
    }],
    "note": null,
    "shipment": null,
    "history": [{ "at": "2026-11-29T11:38:39.989Z", "message": "Sipariş oluşturuldu" }]
  }],
  "meta": { "page": 1, "per_page": 50, "total": 1 }
}
```

- `payment_method`: `bank_transfer` (havale/EFT; sipariş `odeme_bekleniyor` başlar) ya da `card`.
- Fiyatlar sipariş anında sunucuda katalogdan hesaplanır; müşteri tarafından değiştirilemez. Kargo: 975 TL altı 110 TL, üstü ücretsiz.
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

## Hata yanıtları

| Kod | Anlamı |
|---|---|
| 401 | Anahtar yok ya da yanlış |
| 404 | Kayıt ya da uç nokta bulunamadı |
| 405 | Bu adreste bu yöntem yok |
| 409 | Çakışma (aynı adreste ürün var; siparişteki ürün stokta yok) |
| 422 | Geçersiz değer; gövdede nedeni yazar |
| 429 | İstek sınırı aşıldı; 60 saniye sonra tekrar deneyin |
| 500 / 503 | Sunucu ya da kayıt alanı hatası; biraz sonra tekrar deneyin |

Gövde: `{ "hata": "açıklama" }`. Toplu uçlarda kayıt hataları `data[].error` alanındadır; istek yine `200` döner.

## Henüz olmayanlar

- Yeni siparişte webhook bildirimi (şimdilik birkaç dakikada bir `GET /orders?since=…`).
- İzin seçerek anahtar oluşturma (panel girişi kurulunca panelden).
- Posta kodu (ödeme sayfasına alan eklenirse gelir).
