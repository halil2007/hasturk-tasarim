# Tohum Express API (v1)

Siparişleri başka bir sisteme (CRM, muhasebe, kargo entegrasyonu) almak ve kargo bilgisini geri yazmak için.

- **Adres:** `https://tohumexpress.com/api/v1`
- **Kimlik doğrulama:** Her istekte `Authorization: Bearer <API anahtarı>` başlığı. Anahtarsız ya da yanlış anahtarlı istek `401` döner.
- **Biçim:** JSON (UTF-8). Tarihler ISO 8601, UTC (`2026-11-29T11:38:39.989Z`).

## Uç noktalar

### Siparişleri listele

`GET /orders`

| Parametre | Açıklama |
|---|---|
| `status` | İsteğe bağlı. Yalnız bu durumdakiler: `yeni`, `odeme_bekleniyor`, `hazirlaniyor`, `kargoda`, `teslim_edildi`, `iptal`, `iade` |
| `since` | İsteğe bağlı. Bu tarihten sonra oluşturulan ya da güncellenenler (ör. `2026-11-29T00:00:00Z`). Düzenli çekmede son çekme zamanını verin. |
| `page`, `per_page` | Sayfa (1'den) ve sayfa başına kayıt (en çok 100, varsayılan 50). En yeni sipariş başta. |

```bash
curl -H "Authorization: Bearer $ANAHTAR" "https://tohumexpress.com/api/v1/orders?status=yeni"
```

Yanıt:

```json
{
  "data": [
    {
      "order_no": 10501,
      "created_at": "2026-11-29T11:38:39.989Z",
      "updated_at": "2026-11-29T11:38:39.989Z",
      "status": "yeni",
      "payment_method": "bank_transfer",
      "total": "₺619,00",
      "customer": { "name": "Ad Soyad", "phone": "05321234567", "email": "ornek@eposta.com" },
      "shipping_address": "Gül Sk. No:12, Cumhuriyet Mah., Kadıköy / İstanbul",
      "invoice": { "type": "corporate", "company": "Örnek Ltd. Şti.", "tax_number": "1234567890", "tax_office": "Kadıköy", "address": "…" },
      "items": [
        { "product_slug": "hg-premium-fide-topragi", "variant": "10 Lt", "name": "Premium Fide Toprağı – 10 Lt", "quantity": 1, "unit_price": 349, "line_total": 349 },
        { "product_slug": "arzuman-nane-tohumu", "variant": null, "name": "Arzuman Nane Tohumu", "quantity": 2, "unit_price": 80, "line_total": 160 }
      ],
      "note": "",
      "shipment": null
    }
  ],
  "meta": { "page": 1, "per_page": 50, "total": 1 }
}
```

- `payment_method`: `bank_transfer` (havale/EFT) ya da `card`.
- `invoice.type`: `individual` (bireysel; `name`, `national_id`) ya da `corporate` (kurumsal; `company`, `tax_number`, `tax_office`).
- `items[].variant`: seçenekli üründe seçilen paket (ör. `10 Lt`, `1 KG`), değilse `null`.
- `total`: müşteriye gösterilen toplam (kargo dahil), metin olarak.

### Sipariş detayı

`GET /orders/{order_no}` → `{ "data": { …yukarıdaki sipariş… } }`. Bulunamazsa `404`.

### Sipariş güncelle (durum, kargo bilgisi, not)

`PATCH /orders/{order_no}`

```json
{
  "status": "hazirlaniyor",
  "shipment": { "carrier": "Aras Kargo", "tracking_number": "123456789", "tracking_url": "https://…" },
  "note": "Paketlendi"
}
```

- Alanların hepsi isteğe bağlı; yalnız gönderilenler değişir.
- `shipment` gönderilip `status` gönderilmezse sipariş `kargoda` olur.
- Geçersiz durum `422` döner ve geçerli durumların listesini verir.
- Yanıt: güncellenmiş sipariş.

```bash
curl -X PATCH -H "Authorization: Bearer $ANAHTAR" -H "Content-Type: application/json" \
  -d '{"shipment":{"carrier":"Aras Kargo","tracking_number":"123456789"}}' \
  https://tohumexpress.com/api/v1/orders/10501
```

## Hata yanıtları

| Kod | Anlamı |
|---|---|
| 401 | Anahtar yok ya da yanlış |
| 404 | Sipariş ya da uç nokta bulunamadı |
| 405 | Bu adreste bu yöntem yok |
| 422 | Geçersiz değer (ör. bilinmeyen durum) |
| 503 | Sipariş kayıt alanına ulaşılamadı; biraz sonra tekrar deneyin |

Gövde: `{ "hata": "açıklama" }`.

## Henüz olmayanlar

- Ürün, stok ve fiyat uçları (ürünler veritabanına taşınınca eklenecek).
- Yeni siparişte webhook bildirimi (şimdilik `GET /orders?since=…` ile birkaç dakikada bir çekin).
- Panelden anahtar oluşturma ve izin seçme (panel girişi kurulunca).
