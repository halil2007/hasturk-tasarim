# Ödeme katmanı ve adaptör sözleşmesi

Kartla ödeme, sağlayıcıdan bağımsız bir katmandan geçer: `src/tohumexpress/odeme/`.
Sipariş ödemesi (`/odeme`), ödeme linki (`/ode/…`) ve özel tahsilat (`/tahsil/…`) kartla ödemeyi yalnız bu katman üzerinden başlatır, doğrular, iade ve iptal eder (`src/tohumexpress/pos.js`).
TE, pompa, matbaa ve petshop temaları aynı ödeme sayfası kodunu kullanır (`scripts/tohumexpress-taslak-yayinla.py` › `KART_JS`, `ODEME_PRO`), bu yüzden bir adaptör bütün temalarda çalışır.

| Dosya | Görevi |
|---|---|
| `kayit.js` | Sağlayıcı kaydı: her adaptör için bir satır |
| `katman.js` | Seçim, yedeğe geçiş, KV, panel API'si (`/pos/altyapi…`), tarayıcı yardımcısı `teOdemeGit` |
| `yardimci.js` | Ortak yardımcılar: HMAC/SHA, tutar biçimleri, `istek`/`formPost`, `esitMi` (sabit süreli karşılaştırma) |
| `ziraat-katilim.js` | Ziraat Katılım (PayFor 3D Pay / 3D Host). Eski kodun birebir taşınmış hâli |
| `paytr.js` | PayTR iFrame API |
| `iyzico.js` | iyzico Ödeme Formu (Checkout Form) |
| `paratika.js` | Paratika Ortak Ödeme Sayfası (HPP) |

## Yeni sağlayıcı eklemek

Bir sağlayıcı eklemek için iki şey yeter: bir dosya ve bir satır.

1. `src/tohumexpress/odeme/<kod>.js` dosyasını yazın; dosya aşağıdaki sözleşmeye uyan bir nesneyi `export default` ile verir.
2. `kayit.js` dosyasına tek satır ekleyin:
   ```js
   export { default as sipay } from './sipay.js';
   ```

Bundan sonrası otomatiktir:

- Panel kartları, "Bağla" ekranındaki alanlar, seçim listesi, bildirim adresi ve notlar kayıttan üretilir.
- Ödeme sayfası, ödeme linki ve tahsilat sayfası adaptörün `akis` değerine göre çalışır.
- Pompa derlemesi `src/tohumexpress/**` altını olduğu gibi kopyalar, yeni dosya da pakete girer.

Panel HTML'ine ya da `pos.js`'e dokunmanız gerekmez.

## Adaptör sözleşmesi (`export default { … }`)

### Alanlar

| Alan | Zorunlu | Açıklama |
|---|---|---|
| `kod` | evet | Küçük harf, rakam ve `-`. KV anahtarında, bildirim adresinde ve kayıtlarda kullanılır. Bir kez yayına çıktıktan sonra değişmez. |
| `ad` | evet | Kısa ad: panel kartı, sipariş kaydı ve günlükte görünür ("PayTR"). |
| `baslik` | hayır | "Bağla" penceresinin başlığı (yoksa `ad`). |
| `aciklama` | evet | Panel kartındaki kısa açıklama (1–2 cümle; logo yok). |
| `tur` | evet | `'banka'` (sanal POS) ya da `'odeme-kurulusu'`. Müşteriye gösterilen güven metnini belirler. |
| `kv` | hayır | Ayarların KV anahtarı. Verilmezse `odeme:saglayici:<kod>`. Yalnız Ziraat eski anahtarı (`ayar:pos`) kullanır. |
| `akis` | evet | `'form'`: tarayıcı bir formu POST eder. `'iframe'`: sayfa içinde pencere açılır. `'yonlendir'`: tarayıcı adrese gider. |
| `kartAlani` | evet | `true` ise kart alanları bizim ödeme sayfamızda gösterilir ve tarayıcıdan doğrudan sağlayıcının formuna gider; sunucumuza gelmez. Yalnız `akis: 'form'` ile anlamlıdır. `false` ise kart bilgisi sağlayıcının sayfasında girilir. |
| `taksit` | evet | Sağlayıcı taksit destekliyor mu (bilgi). **Mağaza kuralı TEK ÇEKİM**: katman `baslat`'a her zaman `taksit: 0` gönderir, adaptör taksit seçeneğini kapatmalıdır. |
| `testOrtami` | evet | `true` ise panelde "Test / Canlı" seçimi çıkar ve ayarda `a.test` olur. |
| `bildirimUrl` | evet | `true` ise sağlayıcı sonucu sunucudan sunucuya bildirir. Panel `https://<alan>/odeme/bildirim/<kod>` adresini kopyalanabilir biçimde gösterir. |
| `alanlar` | evet | Panel alanları (aşağıda). |
| `panelNotu(u)` | hayır | `u = { donus, tahsilat, bildirim }` alır, panelde madde madde gösterilecek metin dizisini döner (sağlayıcı panelinde yapılacaklar, IP izni vb.). |
| `sira` | hayır | Panelde sıralama (küçük önce; varsayılan 100). *Ek alan* |
| `cerceveAdresi` | hayır | Yalnız `akis: 'iframe'`: çerçevenin kaynağı (ör. `'https://www.paytr.com'`). Sağlayıcı dönüş adresini çerçevenin içinde açarsa `/odeme/sonuc` ve `/tahsilat/sonuc` bu kaynağın içinde gösterilebilir (CSP `frame-ancestors`); sayfa kendini üst pencereye taşır. *Ek alan* |
| `hazir(a)` | hayır | Ayar tamam mı. Verilmezse `zorunlu` alanların hepsinin dolu olması aranır. *Ek alan* |

`alanlar[]` öğesi şu biçimdedir:

```js
{ ad: 'merchant_key', etiket: 'Mağaza parolası', zorunlu: true, gizli: true, uzunluk: 100, ipucu: '…',
  tur: 'metin' | 'url' | 'onay', secenekler: [{ deger, etiket }] }
```

- `gizli: true`: değer KV'ye yazılır ama panele **hiçbir zaman geri gönderilmez**. Panel yalnız "kayıtlı" rozeti gösterir. Boş gönderilirse eski değer korunur.
- `tur: 'url'`: yalnız `https://` kabul edilir.
- `tur: 'onay'`: onay kutusu.
- `aktif` ve `test` alanları katmana aittir; `alanlar` içinde tanımlanmaz.

### Fonksiyonlar

Her fonksiyon `(ctx, a, …)` alır:

- `ctx = { ip, origin, fetch? }`: `ip` müşterinin IP'sidir (CF-Connecting-IP), `origin` site adresidir. Testler `ctx.fetch` verebilir; `yardimci.istek`/`formPost` onu kullanır.
- `a`: KV'deki ayar nesnesidir (`{ aktif, test, …alanlar }`).

Ağ çağrıları için `yardimci.js` içindeki `istek`/`formPost` kullanılmalıdır (20 sn zaman aşımı, `ctx.fetch` desteği).

#### `baslat(ctx, a, s)`: ödemeyi başlatır

`s` şu alanları taşır:

```js
{ islemNo, tutar /* sayı, TL */, donus /* müşterinin döneceği adres */, bildirim /* /odeme/bildirim/<kod> */, ip,
  kart /* true: kart alanları tarayıcıdan gelecek (yalnız kartAlani) */, taksit: 0,
  musteri: { ad, eposta, tel, adres: { adres, ilce, il } }, sepet?: [{ ad, birim, adet }], aciklama, fiziksel }
```

`islemNo` sipariş için `<siparişNo>T<zaman>`, tahsilat için `TH<id>T<zaman>` biçimindedir (en çok 40 karakter, yalnız harf ve rakam).

Döndürdüğü değer:

- `{ tip: 'form', gateway, inputs: { … }, kartAlanlari: { ad, no, skt, cvv } | null }`: kart alanı adları sağlayıcının form alan adlarıdır. *`kartAlanlari` ek alandır.*
- `{ tip: 'iframe', url }`
- `{ tip: 'yonlendir', url }`

Başlatılamazsa `throw new Error('müşteriye gösterilebilir kısa metin')` yapılır. Katman bu durumda yedek sağlayıcıyı dener.

#### `sonuc(ctx, a, { islemNo, tutar, govde, sorgu })`: müşteri dönüş sayfasına geldiğinde

- `govde`: dönüş isteğinin form ya da JSON alanları.
- `sorgu`: `URLSearchParams`.
- **Tarayıcıdan gelen veriye güvenilmez.** İmza doğrulanır, sağlayıcının sorgu API'siyle işlem sorgulanır ve tutar karşılaştırılır.

Dönüş değerleri:

- `{ durum: 'odendi', onay, ref, kart, taksit, dogrulama: 'sorgu'|'imza'|'bildirim', logOnay? }`: `ref`, iade ve iptalde gerekirse sağlayıcının işlem kimliğidir (ör. iyzico `paymentId`); `odeme_bilgi.ref` olarak saklanır.
- `{ durum: 'kontrol', bankaKod, bankaMesaj, sorgu }`: ödeme alınmış olabilir ama doğrulanamadı. Sipariş "kontrol edin" notuyla kalır.
- `{ durum: 'red', kod, mesaj, logMesaj, musteriMesaji }`
- `{ durum: 'bekle' }`: sonuç henüz belli değil (bildirim bekleniyor). Sayfa 5 sn'de bir yenilenir. *Ek durum*

#### `bildirim(ctx, a, govde)`: yalnız `bildirimUrl: true` olan sağlayıcılarda

`POST /odeme/bildirim/<kod>` isteğiyle çağrılır. İmza tutmazsa şunu döner: `{ gecerli: false, yanit, durumKodu }`.

Geçerliyse şunu döner:

```js
{ gecerli: true, islemNo, durum: 'odendi'|'red', yanit /* sağlayıcının beklediği gövde, ör. 'OK' */, kod?, mesaj?, …tutar bilgisi }
```

Sağlayıcının bildirim tutarı katmanın `tutar` (TL) varsayımından farklıysa adaptör `bildirimTutarUyar(r, beklenenTL) → boolean` verir (PayTR kuruş gönderir). *Ek alan*

Katman tutarı ve siparişi denetler. Uyuşmazlıkta sipariş `kontrol` olur. Bildirim ile dönüş sayfası aynı anda gelirse KV kilidi (`odeme-kilit:<islemNo>`) çift işlemeyi önler.

#### Diğer fonksiyonlar

- `sorgu(ctx, a, islemNo)` → `{ ok, tutar, onay, kart, kod, mesaj, ag? }`. Panelin "Ödeme sorgula" kutusu bunu kullanır.
- `iptal(ctx, a, { islemNo, tutar, bilgi, ip })` → `{ ok, kod, mesaj, onay?, elleYap? }`.
- `iade(ctx, a, { islemNo, tutar, bilgi, ip })` → aynı biçimi döner. `bilgi` siparişin `odeme_bilgi` nesnesidir (`ref`, `onay`…).
  - `elleYap: 'metin'`: API işlemi kabul etmedi, sağlayıcı panelinden yapılmalı (ör. Ziraat M025). Panel "Panelden yaptım, siparişe işle" düğmesini gösterir.
- `test(ctx, a)` → `{ ok, mesaj }`. Para çekmeyen bir bağlantı denemesi yapar (ödeme anahtarı ya da oturum isteme, BIN sorgusu vb.). Panel kaydetmeden önce de çağırabilir. Boş gizli alanlar kayıtlı değerle tamamlanır.

### Kurallar

- Kimlik bilgisi, kart verisi ve müşteri verisi loglanmaz ve hata metnine konmaz.
- Hash ve imza karşılaştırmasında `esitMi` kullanılır.
- Tutar karşılaştırmasında `tutarEsit` (1 kuruş tolerans) ya da kuruş tamsayısı kullanılır.
- Dokümanla doğrulanamayan her ayrıntının yanına kodda `// DOKÜMANLA DOĞRULA:` notu yazılır ve aşağıdaki listeye eklenir.
- Worker ortamı: yalnız Web Crypto ve `fetch`; Node modülü yok.

## Sözleşmeye yapılan ekler (koordinatör notu)

Ziraat adaptörünün ilk hâline göre yalnız **ekleme** yapıldı; var olan alanların hiçbiri değişmedi veya kaldırılmadı. Eklenenler:

- `sira`, `cerceveAdresi`
- `hazir(a)`
- `bildirim` ve `bildirimTutarUyar`
- `baslat` sonucunda `kartAlanlari`
- `sonuc` için `durum: 'bekle'`

Bu alanları kullanmayan adaptörler olduğu gibi çalışır. `kartAlanlari` verilmeyen `form` akışında kart alanları forma **eklenmez**: kart alanlı akış isteyen adaptör bu alanı vermelidir.

## KV anahtarları

| Anahtar | İçerik |
|---|---|
| `odeme:altyapi` | `{ kart: <kod>, yedek: <kod>|null, taksit: false }`. Yoksa kart = `ziraat-katilim`. |
| `ayar:pos` | Ziraat Katılım ayarları (eski anahtar, aynen korunur). |
| `odeme:saglayici:<kod>` | Diğer sağlayıcıların ayarları `{ aktif, test, … }`. |
| `odeme-kilit:<islemNo>` | Bildirim ve dönüş yarışını önleyen kilit (120 sn). |

Siparişteki deneme kaydı (`pos_deneme[]`, tahsilatta `deneme[]`) Ziraat dışındaki sağlayıcılarda `s: <kod>` taşır. Ödenen siparişin `odeme_bilgi` nesnesi de Ziraat dışında `saglayici`/`saglayici_kod` taşır. Eski kayıtlarda bu alan yoktur ve Ziraat sayılır.

## Uçlar

| Yol | Görevi |
|---|---|
| `GET /api/odeme/durum` | `{ kart, taksit:false, saglayici, ad, tur, akis, kartAlani }`: ödeme sayfası için, gizli bilgi yok |
| `GET /api/odeme/istemci.js` | `window.teOdemeGit(yanit, kart, pencere)` |
| `POST /api/odeme/baslat` | Sipariş ödemesini başlatır → adaptörün `baslat` sonucu + `saglayici` |
| `GET/POST /odeme/sonuc?n=<islemNo>` | Dönüş sayfası (`sonuc`) |
| `POST /odeme/bildirim/<kod>` | Sunucu bildirimi (`bildirim`); sipariş ve tahsilat ortak |
| `POST /api/tahsilat/baslat`, `/tahsilat/sonuc` | Özel tahsilat |
| `GET /api/v1/pos/altyapi` | Panel: sağlayıcı listesi (gizli alanlar maskeli) ve seçim |
| `PUT /api/v1/pos/altyapi` | `{ kart, yedek }`. `taksit: true` gönderilirse 409 döner. |
| `GET/PUT /api/v1/pos/altyapi/<kod>` | Sağlayıcı ayarı |
| `POST /api/v1/pos/altyapi/<kod>/test` | Bağlantı testi |
| `/api/v1/pos/ayar` | Ziraat için eski uç (geri uyumluluk) |
| `/api/v1/pos/iptal`, `/pos/iade`, `/pos/elle`, `/pos/sorgu` | Siparişin sağlayıcısına göre çalışır |

## Sağlayıcı panelinde yapılacaklar

### Ziraat Katılım

- Bankanın verdiği MbrId, MerchantID, API kullanıcı adı ve şifresi ile Merchant Pass yazılır.
- OkUrl/FailUrl her istekte gönderilir.
- İptal ve iade API'si yalnız IPv4 kabul eder (M025). Bu düzelene kadar iptal ve iade vpos.ziraatkatilim.com.tr üzerinden yapılır ve siparişe "elle işle" ile kaydedilir.

### PayTR

- Mağaza Paneli › Destek & Kurulum › Ayarlar › **Bildirim URL** alanına `https://<alan>/odeme/bildirim/paytr` yazılır.
- merchant_id, merchant_key ve merchant_salt: Entegrasyon Bilgileri sayfasındadır.
- Taksit katmanda kapalıdır (`no_installment=1`).

### iyzico

- API anahtarı ve gizli anahtar: iyzico Üye İşyeri Paneli › Ayarlar.
- Sandbox için sandbox-merchant.iyzipay.com anahtarları ve "Test" seçimi kullanılır.
- Geri dönüş adresi her istekte (`callbackUrl`) gönderilir.
- Webhook kullanılmaz: doğrulama CF Retrieve ile yapılır.

### Paratika

- MERCHANT, MERCHANTUSER (API kullanıcısı) ve MERCHANTPASSWORD girilir.
- Dönüş imzası için gizli anahtar isteğe bağlıdır. Yazılmasa da ödeme QUERYTRANSACTION ile doğrulanır.
- Taksit üye işyeri panelinden kapatılmalıdır.

## Testler

```
node --import ./tests/odeme/cf-yukle.mjs --test 'tests/odeme/*.test.mjs'
```

`cf-yukle.mjs`, Worker'a özgü `cloudflare:sockets` modülünü Node'da taslakla değiştirir.

| Dosya | Neyi doğrular |
|---|---|
| `ziraat.test.mjs` | Ziraat'ın formu, Hash'i, dönüş sonucu, iade ve iptal XML'i taşımadan önceki koddan alınan fikstürlerle (`ziraat-eski-*.json`) birebir aynı |
| `saglayicilar.test.mjs` | PayTR, iyzico ve Paratika hash ve imza vektörleri (iyzico dokümanındaki örnek dahil); sahte imza ve yanlış tutar reddi |
| `katman.test.mjs` | Uçtan uca: seçim, yedeğe geçiş, PayTR bildirimi (sahte, yanlış tutar, tekrar), iyzico dönüşü, tahsilat, panel API'sinde gizli alan maskesi |

Yeni adaptör yazan, `saglayicilar.test.mjs` dosyasına kendi vektörlerini ve en az bir "sahte imza reddedilir" ile bir "yanlış tutar ödendi sayılmaz" testini eklemelidir. `katman.test.mjs` içindeki sözleşme testi kayıttaki her adaptörü kendiliğinden denetler.

## DOKÜMANLA DOĞRULA listesi

Bu ayrıntılar resmî dokümanla doğrulanamadı. Canlıya almadan önce sağlayıcıdan teyit edin.

### Paratika

docs.paratika.com.tr bu oturumda erişilemedi.

- API adresleri: canlı `https://vpos.paratika.com.tr/paratika/api/v2`, test `https://test.paratika.com.tr/paratika/api/v2`.
- HPP adresleri: `…/payment/<sessionToken>`. Panelden değiştirilebilir.
- sdSha512 alan sırası.
- ORDERITEMS biçimi.
- HPP'de taksit kapatma parametresi.

### PayTR

dev.paytr.com erişilemedi. Hash ve alanlar resmî örneklerle aynı olan npm paketlerinden doğrulandı.

- durum-sorgu yanıtındaki tutar biçimi (TL mi, kuruş mu). Kod ikisini de kabul ediyor.
- Aynı gün yapılan tam iadenin iptal sayılıp sayılmadığı.

### Ziraat Katılım

- Test ortamı adresi bankadan alınmalı. Panelde "Test ortamı adresi" alanına yazılır.

### iyzico

Doküman (docs.iyzico.com) ve resmî SDK (iyzipay 2.0.71) ile doğrulandı. Bilinen eksik yok.
