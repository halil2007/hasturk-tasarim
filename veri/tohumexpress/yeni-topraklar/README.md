# Yeni HG özel toprakları: TE/TK paket biçimi

Her ürün kendi klasörünü bırakır: `veri/tohumexpress/yeni-topraklar/<slug>/`. Tohum Express (TE) ve
Toprak Karışımları (TK) KV yazımını, görsel yayınını ve doğrulamayı tek kişi (entegratör) yapar;
paket hazırlayan ajan TE/TK KV'ye, `tohumexpress.com/api/gorsel`'e ve `veri/toprakkarisimlari/metin/urun.json`'a YAZMAZ.
ikas (HasTürk Gübre, Tarım Dünyası) her ürünün kendi ajanınca yapılır.

## Klasör içeriği

| Dosya | İçerik |
|---|---|
| `metin.json` | Metinler. Anahtarlar: `ad`, `slug`, `kod` (ör. `HG-ORK-`), `karisim` ([[malzeme, yüzde], …]), `ek_katki` (null ya da [ad, "3 g / litre"]), `te`, `tk`, `td`, `hg`, `hasturk_asil`; her biri `{ "aciklama": HTML, "metab": ≤60 karakter, "meta": 110–160 karakter }`. Meta başlık ve açıklamada "HG" yok; paket boyu listesi de yok (aşağıdaki kural). |
| `kaynak.webp` | Sahibinin paket görseli, olduğu gibi (kırpma/üretim yok). HG toprakları 1254×1254. |
| `te.json` | TE KV `katalog[<slug>]` kaydının TAMAMI (aşağıdaki şema). |
| `tk.json` | TK KV kaydı: `te.json` ile aynı, yalnız `aciklama`, `metab`, `meta` TK metni. |

**Meta kuralı (sahibinin isteği, Aralık 2026):** Hiçbir sitede (TE, TK, HasTürk, Tarım Dünyası) meta başlık ya da meta açıklamada
paket boyu listesi olmaz: "5-10-20-40 Lt", "5, 10, 20 ve 40 litre", "5–40 Lt", "| 5 Lt – 40 Lt" gibi ibareler yazılmaz.
Boylar varyant seçeneğinde görünür; meta, ürünün ne olduğunu ve kime uygun olduğunu anlatır. `hg-ozel-toprak-paket.mjs` bu tür bir ibare görürse durur.

`te.json` / `tk.json` elle yazılmaz; şu betik `metin.json`'dan panelin "Yeni ürün" koduyla üretir:

    node scripts/hg-ozel-toprak-paket.mjs <slug>

## te.json şeması (hg-zamia-saksi-topragi ile aynı)

    { "yeni": true, "aktif": true, "urun_id": uuid, "marka": "HG", "ad": "...", "kdv": 20,
      "kategori": "toprak", "alt": ["Özel Bitki Toprakları"], "aciklama": HTML, "metab": "...", "meta": "...",
      "img": "953a2786-2703-4f73-8ce6-cd126f76e942/<slug>/image_540.webp",
      "galeri": ["953a2786-2703-4f73-8ce6-cd126f76e942/<slug>/image_1080.webp"],
      "secenekTip": "Farklı Paket Seçeneği",
      "secenekler": [ { "deger": "5 Lt", "fiyat": 249, "eski": null, "stok": 1000, "var": true, "img": <img>, "id": uuid, "sku": "<KOD>05L", "barkod": "" },
                      10 Lt 349 / 20 Lt 549 / 40 Lt 1075, SKU <KOD>10L, <KOD>20L, <KOD>40L ],
      "fiyat": 249 }

`guncelleme` alanını entegratör yazım anında ekler. `urun_id` ve seçenek `id`leri uuid5 ile slug'dan türetilir
(TE ve TK'da aynı).

## Görseller

Entegratör `kaynak.webp`'yi `veri/tohumexpress/gorsel/953a2786-2703-4f73-8ce6-cd126f76e942/<slug>.webp` olarak saklar ve
360/540/720/1080 px kare WEBP (Lanczos, kalite 64, method 6) üretip
`https://tohumexpress.com/g/953a2786-2703-4f73-8ce6-cd126f76e942/<slug>/image_<n>.webp` adreslerine yükler
(`scripts/hg-ozel-toprak-gorsel.py <slug>`). ikas ürünlerine aynı `kaynak.webp` base64 olarak yüklenir.

## Entegratör adımları (TE ve TK)

    python3 scripts/hg-ozel-toprak-gorsel.py <slug>
    python3 scripts/hg-ozel-toprak-kv.py te <slug> --kv
    python3 scripts/hg-ozel-toprak-kv.py tk <slug> --kv

KV betiği: kilit → katalog yedeği → adres/ad/SKU denetimi → tek kayıt eklenir (diğer kayıtlar aynı kalmalı) →
`urunbul-canli` silinir → geri okuma. TE'de `veri/tohumexpress/yeni-urunler-site.json` satırı, TK'da
`veri/toprakkarisimlari/metin/urun.json` girdisi de eklenir.

## ikas (her ürünün kendi ajanı)

    node scripts/hg-ozel-toprak-ikas.mjs <hg|td> <slug> [--uygula]

Örnek ürün HG Zamia Saksı Toprağı (marka, kategori, KDV etiketi, varyant tipi); Google kategorisi Topraklar (`googleTaxonomyId` "543678", metin).
Satış kanalı yalnız mağazanın kendi vitrini: HasTürk `hasturkgubre`, Tarım Dünyası `hasturktarimdunyasi` (B2B, pazar yeri vb. yok);
betik yazımdan sonra kanal listesini, fiyatı, stoğu (1000) ve görseli geri okuyup denetler.

HasTürk "asıl" metni (sahibi "koy" deyince):

    node --import ./tests/odeme/cf-yukle.mjs scripts/hg-ozel-toprak-hasturk-asil.mjs veri/tohumexpress/<dosya>.json --uygula
