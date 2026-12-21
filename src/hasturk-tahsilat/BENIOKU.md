# HasTürk Tahsilat

Müşteriye özel ödeme linki ve sanal POS ile kartla tahsilat (Ziraat Katılım, Paratika, PayTR, Tami, iyzico), çok markalı ödeme sayfası ve logolu tahsilat belgesi, kullanıcı bazlı yetki/limit/taksit, çift onaylı iade, kullanıcı analizi, raporlar, denetim kaydı, Cloudflare Turnstile bot doğrulaması.

- Statik dosyalar (logolar, panel betiği) değişince: `node statik-paketle.mjs` (statik.gen.js üretir).
- İlk açılışta `/kurulum` sayfasından sistem sahibi hesabı oluşturulur (iki adımlı doğrulama zorunlu). İsteğe bağlı `KURULUM_KODU` ortam değişkeni tanımlıysa kurulum bu kodu ister.
- POS, SMS, marka, bot doğrulama ve tüm ayarlar panelden girilir.
