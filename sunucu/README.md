# Türk sunucusuna geçiş (Plesk / DirectAdmin, Node.js)

Bu klasör Tohum Express'i (ve Toprak Karışımları'nı) Cloudflare yerine Türkiye'deki bir sunucuda çalıştırır. Site kodu **değişmez**: Cloudflare'de çalışan worker aynen paketlenir. Aradaki fark bu klasördeki uyum katmanıdır:

| Cloudflare | Türk sunucusu |
|---|---|
| Workers KV (`env.SIPARIS`) | SQLite dosyası `tohumexpress.db` (`calisma/kv.mjs`) |
| Durable Object `CANLI` (sipariş sırası, sayaç, giriş kilidi, canlı takip) | Süreçlerden biri "lider" olur, diğerleri Unix soketiyle ona sorar (`calisma/do.mjs`) |
| Durable Object `GORSEL` (ürün görselleri) | SQLite dosyası `do-GORSEL-gorsel.db` |
| `cloudflare:sockets` (SMTP e-posta, banka soketi) | Node `net`/`tls` (`calisma/soket.mjs`) |
| `caches.default` | Süreç belleğinde önbellek (`calisma/kuresel.mjs`) |
| Cron tetikleyicileri | Hosting cron'u → `/__zamanla` |
| Secrets | Sunucuda `.env` dosyası |

Bütün ayarlar (e-posta, SMS, ödeme, kargo, mağaza bilgileri) yine yönetim panelinden girilir; veritabanıyla birlikte taşınır.

## Sunucudan istenenler

- Node.js **22.13 veya üstü** (24 de olur). Plesk'te "Node.js" eklentisi, DirectAdmin/cPanel'de "Setup Node.js App" (CloudLinux Node.js Selector). Yoksa hosting firmasından açılması istenir.
- SSH erişimi (ilk kurulum ve aktarım için çok kolaylaştırır).
- Dakikalık ya da en az saatlik cron.
- Sabit IP (DNS bu IP'ye yönlendirilir). NetGSM'de IP kısıtı tanımlıysa bu IP eklenir.
- Disk: veri yaklaşık 500 MB, zamanla büyür. 2 GB boş alan yeterli.
- Bellek: süreç başına yaklaşık 170 MB.

## 1. Paketi üret (bu depoda)

```bash
node sunucu/paketle.mjs                # Tohum Express  → dist-sunucu/
```

```bash
node sunucu/paketle.mjs --tk           # Toprak Karışımları → dist-sunucu-tk/
```

Çıkan klasörde `app.js`, `sunucu.mjs`, `worker.bundle.mjs`, uyum katmanı dosyaları, `tema-kv.json`, `ornek.env`, `aktar.mjs`, `veri-yukle.mjs`, `kontrol.mjs` ve npm komutları (`tema-yukle`, `kontrol`, `aktar`, `aktar-yeni`) bulunur. Yükleme için klasörü zipleyin. Pakette gizli anahtar ya da müşteri verisi **yoktur**.

## 2. Sunucuya kur

SSH olmadan da yapılabilir: bütün komutlar Plesk › Node.js ekranındaki **Run script** (npm komutu) düğmesiyle çalışır.

1. Paketi (zip) Plesk Dosya Yöneticisi ile alan adının **web kökü dışındaki** bir klasöre yükleyip açın, örnek: `/var/www/vhosts/tohumexpress.com/uygulama` (`httpdocs` içine DEĞİL).
2. Plesk › tohumexpress.com › **Node.js** › Enable Node.js:
   - Node.js Version: 22 ya da 24
   - Application Root: `/uygulama`
   - Document Root: `/httpdocs` (boş kalabilir)
   - Application Startup File: `app.js`
   - Application Mode: production
3. Dosya Yöneticisi'nde `ornek.env` dosyasının kopyasını `.env` adıyla oluşturup doldurun:
   - `PANEL_SIFRE`, `API_ANAHTARI`, `GORSEL_YUKLE`: Cloudflare'deki değerlerin aynısı. Cloudflare değerleri göstermez; elinizdeki kayıttan girin. Bilmediğiniz değer için yeni, uzun bir değer girilebilir. Veri kaybolmaz, yalnız açık panel/üye oturumları kapanır ve geçişten önce müşteriye gönderilmiş, henüz ödenmemiş ödeme linkleri geçersiz olur (yeniden gönderilir).
   - `CRON_ANAHTAR`: en az 32 karakter rastgele değer.
   - `VERI_DIZIN`: örnek `/var/www/vhosts/tohumexpress.com/veri`.
4. Run script → `tema-yukle` (tema verisini yükler).
5. **Restart App**, ardından Run script → `kontrol`. Çıktıda ✗ kalmamalı (aktarım yapılmadığı için "sipariş yok" gibi ! uyarıları normaldir).
6. Plesk › Hosting Settings: "Permanent SEO-safe 301 redirect from HTTP to HTTPS" işaretli olsun.
7. Deneme (bilgisayarınızdan, DNS'e dokunmadan): `python3 sunucu/gecis.py dene --ip SUNUCU_IP` ya da
   ```bash
   curl -sI --resolve tohumexpress.com:443:SUNUCU_IP https://tohumexpress.com/
   ```
   SSL sertifikası DNS geçmeden alınamadığı için bu aşamada `-k` gerekebilir.

## 3. Zamanlanmış işler (cron)

Plesk › Zamanlanmış Görevler › Görev ekle › "Komut çalıştır". `SUNUCU_IP` sunucunun kendi IP'si; `--resolve` isteği DNS nereyi gösterirse göstersin bu sunucuya yollar.

Her saat, 12. dakikada (e-posta yeniden deneme, SMS, stok, hatırlatmalar):
```bash
curl -sk --resolve tohumexpress.com:443:SUNUCU_IP -H "x-cron: CRON_ANAHTAR" "https://tohumexpress.com/__zamanla?c=12+*+*+*+*"
```

Her gün 09:05 Türkiye saati (günlük raporlar, Perlit/Serinova/fide kontrolleri):
```bash
curl -sk --resolve tohumexpress.com:443:SUNUCU_IP -H "x-cron: CRON_ANAHTAR" "https://tohumexpress.com/__zamanla?c=5+6+*+*+*"
```

Komut çalıştırılamıyorsa "URL çağır" türü de olur: `https://tohumexpress.com/__zamanla?c=12+*+*+*+*&k=CRON_ANAHTAR` (geçişten sonra).

**Bu görevleri geçiş anına kadar kapalı (devre dışı) tutun.** Aksi hâlde aynı e-posta/SMS hem Cloudflare'den hem buradan gider.

## 4. Geçiş ("geçiyoruz" denince)

Önceden (bir kez): Cloudflare'deki worker'ın `/__tasima` yolunu içeren sürümü yayında olmalı (canlı takip verisini ve görsel listesini dışa vermek için). Bu yol kalıcı bir anahtar taşımaz; yalnız aktarım sırasında 1 saatlik tek seferlik anahtarla açılır.

Geçiş (gece, yaklaşık 20 dakika):
1. Cloudflare'de bir API token'ı oluşturun: My Profile › API Tokens › Create Token › Custom: *Account › Workers KV Storage › Edit*. Değerini `.env` dosyasına `CF_TOKEN=...` satırı olarak ekleyin.
2. Run script → `aktar`. Bütün KV (siparişler, üyeler, ayarlar, blog), canlı takip deposu (dönüşüm raporları, sipariş sayacı) ve görsel deposu yerel veritabanına yazılır. Cloudflare'de yalnız geçici aktarım anahtarı yazılıp silinir; başka hiçbir şey değişmez.
3. Restart App → Run script → `kontrol` (✗ kalmamalı).
4. DNS ve Cloudflare cron'u (bunu Claude yapar ya da):
   ```bash
   CLOUDFLARE_API_TOKEN=... python3 sunucu/gecis.py gec --ip SUNUCU_IP
   ```
   Sırasıyla: yeni sunucuyu dener, worker'ın Custom Domain bağını kaldırır, `tohumexpress.com` ve `www` için A kaydını yeni IP'ye **DNS only** (turuncu bulut kapalı) açar, Cloudflare cron'larını kapatır. Trafik artık Cloudflare'den geçmez.
5. Plesk › SSL/TLS Certificates › Let's Encrypt: `tohumexpress.com` ve `www` için sertifika alın (DNS geçtikten 1–2 dakika sonra).
6. Plesk'teki iki cron görevini etkinleştirin.
7. 15 dakika sonra Run script → `aktar-yeni`: DNS yayılırken Cloudflare'e düşen kayıtları (sipariş, üyelik, yorum) ekler; yeni sunucuda değişmiş kayıtların üstüne yazmaz. Ardından `.env`'deki `CF_TOKEN` satırını silin ve token'ı Cloudflare'den silin.
8. Kontrol: bir havale siparişi (sonra iptal), panelde e-posta testi, bir kartla ödeme denemesi, Kargonomi etiketi.

Geri dönüş: `python3 sunucu/gecis.py geri` A kayıtlarını siler, Custom Domain'i ve Cloudflare cron'larını geri getirir; site birkaç dakikada Cloudflare'den çalışır. Sunucudaki cron'ları kapatın. Arada yeni sunucuya gelen siparişler panelden elle aktarılır.

## Toprak Karışımları

Aynı adımlar `node sunucu/paketle.mjs --tk` paketiyle, ayrı bir klasör, ayrı `VERI_DIZIN` ve ayrı Node uygulamasıyla uygulanır. `aktar` ve `aktar-yeni` komutları TK paketinde TK'nin KV'sine ve adresine ayarlıdır. TK'de `PANEL_SIFRE` / `API_ANAHTARI` / `GORSEL_YUKLE` yoktur (boş kalır).

Not: `toprakkarisimlari.com` bu Cloudflare hesabında kayıtlı değil; TK şu an yalnız workers.dev adresinde yayında. Alan adı hangi firmadaysa DNS A kaydı orada doğrudan Türk sunucusunun IP'sine yazılır (`gecis.py` yalnız tohumexpress.com içindir). Cron satırlarında alan adı `toprakkarisimlari.com` olur.

## Bilmekte fayda var

- **Kapsam:** taşınan Tohum Express ve Toprak Karışımları'dır. HasTürk sitesi, blog ve MamaJet ayrı sistemlerdir, bu işe dahil değildir.
- **Yedek:** `VERI_DIZIN` klasörü bütün veriyi tutar. Günlük yedek için hosting yedeği yeterlidir. Elle yedek almak için `sqlite3 tohumexpress.db ".backup yedek.db"` kullanın (uygulama açıkken bile güvenlidir).
- **Güncelleme:** kod değişince yeniden `node sunucu/paketle.mjs` çalıştırılır. Yalnız `worker.bundle.mjs` (ve değiştiyse katman dosyaları) yüklenip uygulama yeniden başlatılır. `tema-kv.json` değiştiyse `node veri-yukle.mjs tema-kv.json` çalıştırılır; bu yalnız tema anahtarlarını yazar, siparişlere dokunmaz.
- **Bilge Bey** (Ürün Bul asistanı, hasturk-arama) Cloudflare'de kalır; sunucu ona HTTPS ile doğrudan sorar, ayar gerekmez. Müşterinin ad, telefon, adres gibi verisi gönderilmez; yalnız yazdığı soru metni gider. Bu da yurt dışına çıksın istenmezse Ürün Bul ayarlarından Bilge kapatılabilir.
- **Turnstile** (robot doğrulaması) bir Cloudflare hizmetidir. Yalnız doğrulama jetonu gönderilir, müşteri verisi gitmez; istenirse panelden kapatılabilir.
- **Sıkıştırma:** Node yanıtları sıkıştırmaz; Plesk/DirectAdmin'in nginx/LiteSpeed katmanı gzip/brotli uygular (varsayılan açık).
- **Uyarılar:** günlükte görülen `ExperimentalWarning: SQLite` uyarısı zararsızdır (Node'un yerleşik SQLite modülü).
- **Yerel deneme:** `cd dist-sunucu && VERI_DIZIN=./veri PORT=3000 HTTPS_VARSAY=0 node app.js`. Gerçek veriyle yerel denemede cron'u **çalıştırmayın**: müşterilere gerçek e-posta ve SMS gider.
