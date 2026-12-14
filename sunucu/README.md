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
- Sabit çıkış IP'si: Ziraat sanal POS'a ve (varsa) NetGSM IP kısıtına bu IP bildirilecek.
- Disk: veri yaklaşık 500 MB, zamanla büyür. 2 GB boş alan yeterli.
- Bellek: süreç başına yaklaşık 170 MB.

## 1. Paketi üret (bu depoda)

```bash
node sunucu/paketle.mjs                # Tohum Express  → dist-sunucu/
```

```bash
node sunucu/paketle.mjs --tk           # Toprak Karışımları → dist-sunucu-tk/
```

Çıkan klasörde `app.js`, `sunucu.mjs`, `worker.bundle.mjs`, uyum katmanı dosyaları, `tema-kv.json`, `ornek.env`, `aktar.mjs`, `veri-yukle.mjs` bulunur. Pakette gizli anahtar ya da müşteri verisi **yoktur**.

## 2. Sunucuya kur

1. Paketi alan adının **web kökü dışındaki** bir klasöre yükleyin. Örnek: `/var/www/vhosts/tohumexpress.com/uygulama`.
2. Node.js uygulaması oluşturun:
   - Plesk: Alan adı › Node.js. "Application Root" = uygulama klasörü, "Application Startup File" = `app.js`, Node sürümü 22+ seçin.
   - DirectAdmin: Setup Node.js App. "Application root" = klasör, "Application startup file" = `app.js`.
3. `ornek.env` dosyasını `.env` adıyla kopyalayın ve doldurun.
   - `PANEL_SIFRE`, `API_ANAHTARI`, `TURNSTILE_*`, `KARGONOMI_TOKEN`, `GORSEL_YUKLE`: Cloudflare'deki değerlerin aynısı.
   - `CRON_ANAHTAR`: yeni, uzun ve rastgele bir değer, örneğin `openssl rand -hex 32` çıktısı.
   - `VERI_DIZIN`: web kökü dışında bir klasör, örneğin `/var/www/vhosts/tohumexpress.com/veri`.
4. Tema verisini yükleyin (SSH'de, uygulama klasöründe):
   ```bash
   node veri-yukle.mjs tema-kv.json
   ```
5. Uygulamayı başlatın ("Restart App"). Alan adı henüz Cloudflare'de olduğu için deneme yolu `curl --resolve` ya da bilgisayarınızdaki `hosts` dosyasıdır:
   ```bash
   curl -sI --resolve tohumexpress.com:443:SUNUCU_IP https://tohumexpress.com/
   ```

## 3. Zamanlanmış işler (cron)

Plesk › Zamanlanmış Görevler (DirectAdmin › Cron Jobs) bölümüne iki satır eklenir. `--resolve` isteği bu sunucunun kendisine yollar; DNS nereyi gösterirse göstersin doğru yere gider.

Her saatin 12. dakikası (e-posta yeniden deneme, SMS, stok, hatırlatmalar):
```bash
curl -s --resolve tohumexpress.com:443:127.0.0.1 -H "x-cron: CRON_ANAHTAR" "https://tohumexpress.com/__zamanla?c=12+*+*+*+*"
```

Her gün 09:05 Türkiye saati (06:05 UTC; günlük raporlar, Perlit/Serinova/fide kontrolleri):
```bash
curl -s --resolve tohumexpress.com:443:127.0.0.1 -H "x-cron: CRON_ANAHTAR" "https://tohumexpress.com/__zamanla?c=5+6+*+*+*"
```

**Geçiş gününe kadar bu cron satırlarını eklemeyin ya da kapalı tutun.** Aksi hâlde aynı e-posta ve SMS'ler hem Cloudflare'den hem buradan iki kez gider.

## 4. Geçiş günü ("geçiyoruz" denince)

Hazırlık (bir gün önce):
- Cloudflare DNS'te `tohumexpress.com` ve `www` kayıtlarının TTL'ini 60 saniyeye indirin.
- Ziraat Bankası sanal POS'a yeni sunucu IP'sini bildirin ve onayı bekleyin. Onay gelmeden geçilmez: kartla ödeme durur.
- NetGSM'de IP kısıtı varsa yeni IP'yi ekleyin.
- SSL: Plesk/DirectAdmin'de Let's Encrypt sertifikası (DNS geçince otomatik alınır; geçiş sırasında birkaç dakika uyarı çıkabilir).

Geçiş (yaklaşık 30 dakika, gece saatlerinde):
1. Cloudflare'deki son veriyi alın. Cloudflare'de salt-okur bir API token'ı oluşturun (yetki: Workers KV Storage, Read), sonra sunucuda çalıştırın:
   ```bash
   CF_TOKEN=... node aktar.mjs --gorsel-anahtar GORSEL_YUKLE
   ```
   Betik bütün KV'yi (siparişler, müşteriler, ayarlar, blog) ve görsel deposunu yerel veritabanına yazar; Cloudflare'de hiçbir şeyi değiştirmez. Bitince token'ı Cloudflare'den silin.
2. Uygulamayı yeniden başlatın. `--resolve` ile ana sayfayı, bir ürünü ve paneli deneyin.
3. DNS: Cloudflare'de A kaydını yeni sunucu IP'sine çevirin ve **turuncu bulutu kapatın** (DNS only). Böylece trafik Cloudflare'den geçmez. İsterseniz alan adının DNS'ini tamamen Türk hosting'e de taşıyabilirsiniz.
4. Cloudflare worker'ının cron tetikleyicilerini kapatın ve sunucudaki iki cron satırını açın.
5. DNS yayılırken birkaç dakika bazı ziyaretçiler hâlâ Cloudflare'e düşer. 10–15 dakika sonra şunu çalıştırın:
   ```bash
   CF_TOKEN=... node aktar.mjs --yalniz-yeni
   ```
   Bu komut yalnız yeni sunucuda olmayan kayıtları (o arada gelen sipariş, üyelik, yorum) ekler; yeni sunucuda değişmiş kayıtların üstüne yazmaz. Eklenen anahtarları listeler; o siparişleri panelden kontrol edin.
6. Kontrol: bir havale siparişi (sonra iptal), panelde e-posta testi, Kargonomi etiketi, bir kartla ödeme denemesi.

Geri dönüş: Cloudflare worker'ı silinmez. Sorun çıkarsa DNS kaydı eski hâline (turuncu bulut açık) döndürülür; site birkaç dakikada eski yerinden çalışır. O arada yeni sunucuya gelen siparişler panelden elle aktarılır.

## Toprak Karışımları

Aynı adımlar `--tk` paketiyle ve ayrı bir klasör, ayrı `VERI_DIZIN` ve ayrı Node uygulamasıyla uygulanır. Aktarım:

```bash
CF_TOKEN=... node aktar.mjs --kv 988168cafa494e919f76280adfa6965f --site https://toprakkarisimlari.com
```

Cron satırlarında alan adı `toprakkarisimlari.com` olur.

## Bilmekte fayda var

- **Yedek:** `VERI_DIZIN` klasörü bütün veriyi tutar. Günlük yedek için hosting yedeği yeterlidir. Elle yedek almak için `sqlite3 tohumexpress.db ".backup yedek.db"` kullanın (uygulama açıkken bile güvenlidir).
- **Güncelleme:** kod değişince yeniden `node sunucu/paketle.mjs` çalıştırılır. Yalnız `worker.bundle.mjs` (ve değiştiyse katman dosyaları) yüklenip uygulama yeniden başlatılır. `tema-kv.json` değiştiyse `node veri-yukle.mjs tema-kv.json` çalıştırılır; bu yalnız tema anahtarlarını yazar, siparişlere dokunmaz.
- **Bilge Bey** (hasturk-arama) Cloudflare'de kalır; sunucu ona `BILGE_URL` üzerinden HTTPS ile sorar. Müşteri verisi gönderilmez, yalnız soru metni gider.
- **Turnstile** (robot doğrulaması) bir Cloudflare hizmetidir. Yalnız doğrulama jetonu gönderilir, müşteri verisi gitmez; istenirse panelden kapatılabilir.
- **Sıkıştırma:** Node yanıtları sıkıştırmaz; Plesk/DirectAdmin'in nginx/LiteSpeed katmanı gzip/brotli uygular (varsayılan açık).
- **Uyarılar:** günlükte görülen `ExperimentalWarning: SQLite` uyarısı zararsızdır (Node'un yerleşik SQLite modülü).
- **Yerel deneme:** `cd dist-sunucu && VERI_DIZIN=./veri PORT=3000 HTTPS_VARSAY=0 node app.js`. Gerçek veriyle yerel denemede cron'u **çalıştırmayın**: müşterilere gerçek e-posta ve SMS gider.
