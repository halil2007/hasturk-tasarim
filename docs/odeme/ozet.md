# Ödeme sağlayıcıları: karşılaştırma

Araştırma tarihi: 3 Aralık 2026. Ayrıntı ve kaynaklar her sağlayıcının kendi dosyasındadır.

## Kapsam
- **Odak**: Kartla ödemeyi kendi altyapısıyla alan aracı ödeme kuruluşları (PayTR / iyzico modeli).
- **Bekleyen banka POS'ları**: Banka sanal POS dosyaları yazıldı, ama bu konu şimdilik bekliyor. Liste en alttadır.
- **Kapsam dışı**: Papara ve Paycell (cüzdan ödemesi). Bu iki sağlayıcı için dosya yazılmadı.

## Mevcut durum
Ziraat Katılım sanal POS'u (PayFor 3D Host) canlı ve bağlı; yalnız tek çekim ve misafir ödeme destekleniyor.
- Kaynak 1: kullanıcı hafızası.
- Kaynak 2: `src/tohumexpress/pos.js`.
- Ayrıntı: `payfor.md`.

## Lisans kaynağı
TCMB Ödeme Kuruluşları ve Elektronik Para Kuruluşları sayfaları, 3 Aralık 2026'da okundu.

## Aracı ödeme kuruluşları

| Sağlayıcı | Tür (TCMB) | Akış | İmza | İade API'si | Sandbox | Doküman erişimi | Öncelik |
|---|---|---|---|---|---|---|---|
| **iyzico** (`iyzico.md`) | E-para kuruluşu, faaliyette (İyzi, 864). PayU TR ve Paynet buna katıldı. | API 3DS, Checkout Form (HPP / iframe / popup), Non3D | IYZWSv2: HMAC-SHA256 hex + base64 başlık. Yanıt `signature`: HMAC-SHA256 hex, `:` ile birleşik. | Var: cancel, refund v2 (kısmi) | Var (`sandbox-api.iyzipay.com`) | Resmî SDK GitHub'da açık. docs.iyzico.com bu oturumda açılmadı. | **1**: en olgun belge ve SDK; HPP ile PCI yükü düşük |
| **PayTR** (`paytr.md`) | E-para kuruluşu, faaliyette (Paytr, 863) | iFrame API (önerilen), Direkt API, Link | HMAC-SHA256 base64. Bildirim hash'i `oid+salt+status+total`. | Var: iade (kısmi). Ayrı iptal yok. | `test_mode=1` (aynı host) | dev.paytr.com bu oturumda açılmadı; açık kaynak kütüphaneler var | **2**: en basit entegrasyon (iframe + bildirim) |
| **Moka United** (`moka-united.md`) | E-para kuruluşu, faaliyette (825). İş Bankası grubu (DOĞRULANAMADI). | API 3D, Non3D | CheckKey SHA256 hex. Callback: `SHA256(UPPER(CodeForHash)+"T")`. | Kısmen: DoVoid (aynı gün 22:00'ye kadar). İade yalnız **talep**. | Var (`service.refmokaunited.com`) | developer.mokaunited.com **engelli** (ENOTFOUND) | **3**: kartı kendi formunuzda alırsınız; PCI SAQ-A-EP yükü |
| **Sipay** (`sipay.md`) | E-para kuruluşu, faaliyette (838). Ekim 2025'te kısmi durdurma oldu; mahkeme yürütmeyi durdurdu. Nihai sonuç DOĞRULANAMADI. | 3D, 2D, ödeme linki / HPP, kayıtlı kart | Hash v2: HMAC-SHA256 hex, `\|` ile birleşik (resmî SDK v1.3.0). Link ve HPP hâlâ v1 AES. | Var: refund (kısmi), checkstatus | Var (`provisioning.sipay.com.tr`; resmî SDK'da DOĞRULANAMADI) | Resmî PHP SDK GitHub'da açık. apidocs.sipay.com.tr **engelli**. | **4**: teknik olarak iyi; düzenleyici risk notu var |
| **Paratika** (`paratika.md`) | Ödeme kuruluşu, faaliyette | Session token + 3D Pay / 3D / HPP | İstekte imza yok (kullanıcı ve şifre). Dönüş: `sdSha512` hex. | Var: VOID, REFUND | Var (`entegrasyon.paratika.com.tr`) | Açık kaynak koddan (anadolupay); resmî örnekler GitHub'da (PaytenASEE) | **5** |
| **Lidio** (`lidio.md`) | Ödeme kuruluşu, faaliyette | HPP (tam sayfa / iframe), API 3D, link; BKM, GarantiPay, Apple Pay ve diğer araçlar | `MxS2S` API anahtarı. Bildirim: `base64(SHA256(body+apiPassword))`. | Var (`/Refund`; resmî olmayan WHMCS kaynağı) | Var (`test.lidio.com/api`) | developer.lidio.com açılmadı; resmî olmayan SDK (2026-11) | **5**: HPP iyi; IP kaydı ve fraud bekleme süresi var |
| **Tosla İşim** (`tosla.md`) | E-para kuruluşu, faaliyette (Aköde, 836; Akbank) | 3D (ProcessCardForm), ortak ödeme sayfası, Non3D | `base64(SHA512(apiPass+clientId+apiUser+rnd+timeSpan))`. Callback: `apiPass` + HashParameters değerleri. | Var: void, refund, inquiry | Var (`prepentegrasyon.tosla.com`, herkese açık test hesabıyla) | tosla.com geliştirici merkezi bu oturumda açılmadı; açık kaynak kütüphaneler var | **6** |
| **Ödeal** (`odeal.md`) | Ödeme kuruluşu, faaliyette | 3D (init-3d HTML), Non3D, ödeme linki | Bearer token (client credentials). **Callback imzasız**; check-status zorunlu. | Var: cancel (gün sonundan önce), refund (kısmi) | Var (`api-stg.odeal.com`) | docs.odeal.com açılmadı; resmî olmayan Omnipay paketi (2026-10) | **6** |
| **Craftgate** (`craftgate.md`) | **Lisanslı kuruluş değil**: ödeme orkestrasyonu. Para akışına girmez; işyerinin kendi POS'larını bağlar. | API 3DS, Checkout Form, Non3D | `x-signature`: `base64(SHA256(url+apiKey+secret+rnd+body))`. Callback: SHA256 hex. | Var: refunds, refund-transactions | Var (`sandbox-api.craftgate.io`) | Resmî Node SDK GitHub'da açık. developer.craftgate.io **engelli**. | **Ayrı değerlendirme**: Ziraat Katılım ile birden çok POS tek API'de toplanmak istenirse |
| **Hepsipay** (`hepsipay.md`) | E-para kuruluşu (D Ödeme, 830, ile bağı DOĞRULANAMADI) | APIPay 3DS (kart); Pay with Hepsipay (cüzdan ve frame) | Başlıkta `signature`. HMAC-SHA512 mi düz SHA-512 mi: **belge çelişkili**. | DOĞRULANAMADI | Var (QA host) | dev.hepsipay.com açılmadı; yalnız WebSearch özetleri ve GitHub web SDK | **7**: önce belge teyidi gerekir |
| **Paynkolay** (`paynkolay.md`) | E-para kuruluşu, faaliyette (N Kolay, 852) | 3D form POST | `base64(SHA512(... \| ... \| secretKey))` | Var: CancelRefundPayment | Var (`paynkolaytest...`) | Açık kaynak koddan (Ankapix); resmî sayfa açılmadı | **7** |
| **QNB Pay** (`qnbpay.md`) | Ödeme kuruluşu, faaliyette | Sipay ile aynı `ccpayment` API'si | Hash v1 AES (v2 DOĞRULANAMADI) | Var (Sipay yapısı) | Var (`test.qnbpay.com.tr`) | Yalnız açık kaynak kod | **7**: Sipay adaptörü küçük değişiklikle uyarlanabilir |
| **Esnekpos** (`esnekpos.md`) | Elekse markası. TCMB'de "Elekse" yok; "Payhoppa Ödeme Kuruluşu" var. Aynı şirket olduğu DOĞRULANAMADI. | 3D (EYV3DPay JSON), ödeme isteği, BKM | Kimlik bilgisi gövdede. **Callback HASH formülü bilinmiyor.** | Var: OrderReturn | Var (`posservicetest.esnekpos.com`) | developer.esnekpos.com **engelli**; resmî olmayan kütüphaneler var | **8**: lisans ve hash teyidi gerekir |
| **Shopier** (`shopier.md`) | TCMB listelerinde yok. Pazar yeri ya da satış platformu modeli. | Shopier ödeme sayfası (eski form) veya REST v1 dinamik ürün | Eski: HMAC-SHA256 base64. Webhook: `X-Shopier-Hmac-SHA256`. | REST v1'de `/refunds` var | DOĞRULANAMADI | Yalnız resmî olmayan SDK'lar | **9**: markalı kendi checkout'una uygun değil |
| **Param** (`param.md`) | E-para kuruluşu. TCMB 30.04.2026'da durdurdu; TMSF kayyım 13.07.2026. | SOAP 3D Model / Pay / Host | `base64(SHA1)`, ISO-8859-9 | Var | Var | dev.param.com.tr açılmadı | **KULLANILAMAZ** |
| **Vepara** (`vepara.md`) | Lisansı **iptal** (1 Şubat 2026) | — | — | — | — | Belge yok | **KULLANILAMAZ** |
| **PayU TR** (`payu-tr.md`) | Lisansı sona erdi (iyzico ile birleşti) | — | — | — | — | — | **KULLANILAMAZ** → iyzico |
| **Paynet** (`paynet.md`) | Lisansı sona erdi (iyzico ile birleşti; hizmet 1.1.2026'dan beri iyzico altında) | 3D (tds_initial / tds_charge) | Basic auth (secret key) | Var | Var (`pts-api.paynet.com.tr`) | doc.paynet.com.tr **engelli** | **Önerilmez** → iyzico |

## Bekleyen banka sanal POS'ları (yazıldı, şimdilik ertelendi)

| Sağlayıcı | Tür | Akış | İmza | İade API'si | Sandbox | Doküman erişimi |
|---|---|---|---|---|---|---|
| PayFor: QNB, Ziraat Katılım (`payfor.md`) | Banka | 3D Model / Pay / Host | `base64(SHA1)` | Var (XML Void/Refund) | QNB var; Ziraat Katılım test host'u var | Herkese açık belge yok; açık kaynak kod |
| NestPay EST (`nestpay-est.md`) | Banka | 3d, 3d_pay, 3d_pay_hosting, 3d_host | ver3: `base64(SHA512)`, sıralı alanlar | Var (Void/Credit) | Var (Asseco ortak test) | Türkiye Finans PDF'i |
| Garanti GVP (`garanti-gvp.md`) | Banka | 3D, 3D_PAY | `UPPER(SHA512 hex)` | Var (PROVRFN kullanıcısı gerekir) | Var | dev.garantibbva.com.tr |
| YKB Posnet (`yapikredi-posnet.md`) | Banka | 3D (OOS) | `base64(SHA256)` MAC | Var | Var (IP kaydı gerekir) | PDF (indirilemedi) |
| Albaraka PosNet V1 (`albaraka-posnet-v1.md`) | Banka | 3D, 3D Host | `base64(SHA256)` | Var | Var | Yok |
| VakıfBank / Ziraat PayFlex (`vakifbank-payflex.md`) | Banka | MPI 3D Model, Common Payment | Şifre (hash yok); CP'de `base64(SHA1)` | Var | Var | VakıfBank PDF v2.4 |
| Kuveyt Türk (`kuveyt-turk.md`) | Banka | 3D Model | `base64(SHA1)` | Var (SOAP) | Var | Yok |
| Vakıf Katılım (`vakif-katilim.md`) | Banka | 3D Model, 3D Host | `base64(SHA1)` | Var | DOĞRULANAMADI | Yok |
| DenizBank InterVPOS (`denizbank-intervpos.md`) | Banka | 3D Model / Pay / Host | `base64(SHA1)` | Var | Var (IP kaydı gerekir) | Yok |

## Öneri
1. Ziraat Katılım canlı kalsın.
2. Taksit ya da ikinci bir kanal gerekirse ilk aday **iyzico Checkout Form** olmalı. Sebepler: lisans sağlam; resmî SDK var; sandbox var; HPP sayesinde kart verisi bize gelmez.
3. Daha basit bir kurulum isteniyorsa **PayTR iFrame** kullanılabilir.
4. Kart formunu kendi sayfamızda tutmak gerekirse Moka United ya da Sipay seçilebilir. Bu durumda PCI kapsamı genişler.
5. Hangisi seçilirse seçilsin, callback hash'ine tek başına güvenilmemeli; sonuç sunucudan **durum sorgusuyla** doğrulanmalı.
6. Cloudflare Worker'dan çağrı yapılacaksa IPv6 ve IP beyaz listesi sorunlarına dikkat edilmeli (`payfor.md`: M025). PayTR'de `user_ip`, Lidio'da IP kaydı gerekir.

## Bu oturumda erişilemeyen (izin listesine eklenmesi gereken) belge siteleri
- `apidocs.sipay.com.tr`
- `developer.mokaunited.com`
- `developer.craftgate.io`
- `developer.esnekpos.com`
- `developer-eng.esnekpos.com`
- `doc.paynet.com.tr`
- `www.lexpera.com.tr`

Bunun dışında docs.iyzico.com, dev.paytr.com, dev.hepsipay.com, docs.odeal.com, developer.lidio.com ve tosla.com doğrudan denenmedi; bilgiler GitHub, npm, packagist ve WebSearch üzerinden toplandı.
