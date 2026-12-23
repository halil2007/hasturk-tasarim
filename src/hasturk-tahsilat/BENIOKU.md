# HasTürk Tahsilat

Müşteriye özel ödeme linki ve sanal POS ile kartla tahsilat (Ziraat Katılım, Paratika, PayTR, Tami, iyzico), çok markalı ödeme sayfası ve logolu tahsilat belgesi, kullanıcı bazlı yetki/limit/taksit, çift onaylı iade, kullanıcı analizi, raporlar, denetim kaydı, Cloudflare Turnstile bot doğrulaması.

- Statik dosyalar (logolar, panel betiği) değişince: `node statik-paketle.mjs` (statik.gen.js üretir).
- İlk açılışta `/kurulum` sayfasından sistem sahibi hesabı oluşturulur (iki adımlı doğrulama zorunlu). İsteğe bağlı `KURULUM_KODU` ortam değişkeni tanımlıysa kurulum bu kodu ister.
- POS, SMS, marka, bot doğrulama ve tüm ayarlar panelden girilir.

## Entegrasyon API

Başka bir sistem (ör. HasTürk Bayi) sunucudan sunucuya ödeme linki açar; kart bilgisi yalnız bu sistemin ödeme sayfasında girilir. Bağlantılar panelde **Yönetim › Entegrasyonlar (API)** bölümünden tanımlanır (sistem sahibi ya da `entegrasyon_yonet` yetkisi): ad, marka, POS hesabı, taksit (yalnız tek çekim ya da vade farkıyla taksit; peşin fiyatına taksit yoktur, oranı tanımlı olmayan taksit gösterilmez), link geçerliliği (dk, varsayılan 60), izinli dönüş alan adları, bildirim adresi. API anahtarı sistemce üretilir, yalnız oluşturma/yenileme anında bir kez gösterilir; KV'de şifreli ve SHA-256 özetiyle durur.

- `POST /api/entegrasyon/odeme-linki` (`Authorization: Bearer <anahtar>`), gövde `{ ref, tutar, aciklama?, musteri: { ad, tel?, eposta? }, donus_url }` → `{ ok, id, url, son }`. Aynı `ref` + aynı tutar aynı linki döner; tutar değişirse eski link iptal edilip yenisi açılır; ödenmiş `ref` için `409 { hata, id, durum }`.
- `GET /api/entegrasyon/odeme/<id>` → `{ id, ref, durum, tutar, vade_farki, cekilen, odenen, odeme_tarihi, taksit, kart_son4 }` (yalnız o bağlantının tahsilatları).
- Dönüş: ödeme sonucu sayfası "Bayi sitesine dön" düğmesi gösterir ve 3 sn sonra `donus_url?id=&ref=&durum=&ts=&imza=` adresine gider; `imza = hex HMAC-SHA256(anahtar, "id|ref|durum|ts")`.
- Bildirim: durum `odendi / basarisiz / iade / kismi_iade / iptal` olduğunda bildirim adresine `{ id, ref, durum, tutar, vade_farki, cekilen, ts }` POST edilir, başlık `X-Imza: hex HMAC-SHA256(anahtar, ham gövde)`; 8 sn zaman aşımı, en çok 3 deneme; sonuç tahsilat geçmişine yazılır.
- Testler: `node --test tests/tahsilat/entegrasyon.test.mjs`.
