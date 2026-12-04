# Yeni ödeme sağlayıcıları ve adaptör sözleşmesi

Ziraat Katılım sanal POS'u canlıda çalışır ve **bu katmanın parçası değildir**. Kodu `src/tohumexpress/pos.js` içinde, ayarı KV `ayar:pos` anahtarında, paneldeki "Kartla ödeme (Ziraat Katılım sanal POS)" kartında ve dönüş adresleri (`/odeme/sonuc`, `/tahsilat/sonuc`) eskisi gibi kalır. Kullanıcı talimatıyla bunlara dokunulmaz; iptal/iade kodu da buna dahildir.

Yeni sağlayıcılar (PayTR, iyzico, Paratika …) Ziraat'in **yanına** eklenir: `src/tohumexpress/odeme/`.
Yeni katman yalnız panelde (KV `odeme:altyapi`) bir yeni sağlayıcı **açıkça seçilmiş ve etkinleştirilmişse** devreye girer. Aksi hâlde katmanın uçları `null` döner ve istek değişmemiş Ziraat koduna düşer.

> Not: Önceki taslakta bulunan `ziraat-katilim.js` adaptörü kullanıcı talimatıyla kaldırıldı. **Örnek (referans) adaptör artık `paytr.js`'tir.** Sözleşmenin geri kalanı değişmedi.

TE, pompa, matbaa ve petshop temaları aynı ödeme sayfası kodunu kullanır (`scripts/tohumexpress-taslak-yayinla.py` › `KART_JS`, `ODEME_PRO`, `ODEME_YENI_JS`), bu yüzden bir adaptör bütün temalarda çalışır. `KART_JS` ve `ODEME_PRO` Ziraat için olduğu gibi kalır; `ODEME_YENI_JS` yalnız `/api/odeme/durum` yanıtında `saglayici` varsa (yeni sağlayıcı seçili ve etkin) bir şey yapar.

| Dosya | Görevi |
|---|---|
| `kayit.js` | Sağlayıcı kaydı: her adaptör için bir satır (Ziraat burada yoktur) |
| `katman.js` | Seçim, yedeğe geçiş, KV, panel API'si (`/pos/altyapi…`), tarayıcı yardımcısı `teOdemeGit` |
| `akis.js` | Uçlar: sipariş ve tahsilat başlatma, dönüş, bildirim, ödeme linki ve tahsilat sayfaları, yeni sağlayıcının iade/iptal/sorgusu |
| `yardimci.js` | Ortak yardımcılar: HMAC/SHA, tutar biçimleri, `istek`/`formPost`, `esitMi` (sabit süreli karşılaştırma) |
| `paytr.js` | PayTR iFrame API (**referans adaptör**) |
| `iyzico.js` | iyzico Ödeme Formu (Checkout Form) |
| `paratika.js` | Paratika Ortak Ödeme Sayfası (HPP) |
| `sipay.js` · `qnbpay.js` · `_ccpayment.js` | Sipay (markalı ödeme sayfası, yönlendirme) ve QNB Pay (paySmart3D form; kart tarayıcıdan doğrudan QNB Pay'e). Ortak "ccpayment" kodu `_ccpayment.js` |
| `moka-united.js` | Moka United 3D (kart sunucuda: `kartSunucuda`; `sakla.codeForHash`) |
| `lidio.js` | Lidio ortak ödeme sayfası (yönlendirme; `sakla.systemTransId`; ham gövdeli bildirim `bildirimHam`; `bekle`) |
| `tosla.js` | Tosla İşim ortak 3D sayfası (yönlendirme; imzalı dönüş + sorgu) |
| `paynkolay.js` | Paynkolay 3D (kart sunucuda; sağlayıcının 3D HTML formu `tip: 'html'`) |
| `tami.js` | Tami ortak ödeme sayfası (yönlendirme) |
| `esnekpos.js` | EsnekPOS ortak ödeme sayfası (yönlendirme) |
| `ek-yardimci.js` | Birkaç adaptörün ortak şifreleme araçları (SHA-1/256/512, AES-CBC) |

## Ziraat ile birlikte nasıl çalışır

`worker.js` yeni katmanı Ziraat yollarından **önce** çağırır; katman işlemediği her istekte `null` döner:

| İstek | Yeni sağlayıcı seçili değil / etkin değil | Yeni sağlayıcı seçili ve etkin |
|---|---|---|
| `/api/odeme/durum`, `/api/odeme/baslat` | `pos.js` (Ziraat) | `akis.js` |
| `/api/tahsilat/baslat`, `/ode/<no>/<anahtar>`, `/tahsil/<id>/<anahtar>` | `pos.js` (Ziraat) | `akis.js` |
| `/odeme/sonuc`, `/tahsilat/sonuc` | `pos.js` | `pos.js` (ödenmiş kayıtta bankaya gitmeden "ödeme alındı" gösterir) |
| `/odeme/donus/<kod>`, `/tahsilat/donus/<kod>`, `/odeme/bildirim/<kod>`, `/api/odeme/istemci.js` | `akis.js` (yalnız yeni sağlayıcıların kendi işlemleri) | `akis.js` |
| Panel `/pos/ayar`, `/pos/elle` | `pos.js` | `pos.js` |
| Panel `/pos/iade`, `/pos/iptal` | `pos.js` | Sipariş yeni sağlayıcıyla ödendiyse (`odeme_bilgi.saglayici_kod`) `akis.js`, değilse `pos.js` |
| Panel `/pos/sorgu` | `pos.js` | İşlemin denemesinde `s: <kod>` varsa `akis.js`, değilse `pos.js` |
| Panel `/orders/<no>/payment-link`, `POST /collections` | `pos.js` | Ziraat açıksa `pos.js`; Ziraat kapalıysa `akis.js` |

Müşteri yeni sağlayıcıdan döndüğünde `/odeme/donus/<kod>` ödemeyi adaptörle doğrular, siparişi Ziraat akışındaki adımların aynısıyla "ödendi" yapar ve tarayıcıyı (çerçeve içindeyse üst pencereyi) Ziraat'in değişmemiş `/odeme/sonuc?n=<islemNo>` sayfasına gönderir. O sayfa ödenmiş kayıt için bankaya hiç gitmez.

Sipariş ve teklif modülleri (`siparis-api.js`, `fiyat-teklif.js`) "kartla ödeme açık mı" sorusunu eskisi gibi önce Ziraat'e sorar; yalnız Ziraat kapalıysa `kartHerhangiAcik` ile yeni sağlayıcıya bakar.

## Yeni sağlayıcı eklemek

Bir sağlayıcı eklemek için iki şey yeter: bir dosya ve bir satır.

1. `src/tohumexpress/odeme/<kod>.js` dosyasını yazın; dosya aşağıdaki sözleşmeye uyan bir nesneyi `export default` ile verir. Örnek olarak `paytr.js`'e bakın.
2. `kayit.js` dosyasına tek satır ekleyin:
   ```js
   export { default as sipay } from './sipay.js';
   ```

Bundan sonrası otomatiktir:

- Panel › Ayarlar › Ödeme › "Ödeme altyapıları" kartındaki sağlayıcı kartları, "Bağla" ekranındaki alanlar, seçim listesi, dönüş ve bildirim adresleri ve notlar kayıttan üretilir.
- Ödeme sayfası, ödeme linki ve tahsilat sayfası adaptörün `akis` değerine göre çalışır.
- Pompa derlemesi `src/tohumexpress/**` altını olduğu gibi kopyalar, yeni dosya da pakete girer.

Panel HTML'ine, `pos.js`'e ya da `akis.js`'e dokunmanız gerekmez.

## Adaptör sözleşmesi (`export default { … }`)

### Alanlar

| Alan | Zorunlu | Açıklama |
|---|---|---|
| `kod` | evet | Küçük harf, rakam ve `-`. KV anahtarında, dönüş/bildirim adresinde ve kayıtlarda kullanılır. Bir kez yayına çıktıktan sonra değişmez. `ziraat-katilim` ayrılmıştır. |
| `ad` | evet | Kısa ad: panel kartı, sipariş kaydı ve günlükte görünür ("PayTR"). |
| `baslik` | hayır | "Bağla" penceresinin başlığı (yoksa `ad`). |
| `aciklama` | evet | Panel kartındaki kısa açıklama (1–2 cümle; logo yok). |
| `tur` | evet | `'banka'` (sanal POS) ya da `'odeme-kurulusu'`. Müşteriye gösterilen güven metnini belirler. |
| `kv` | hayır | Bilgi amaçlı. Katman ayarları **her zaman** `odeme:saglayici:<kod>` anahtarında tutar; verilirse bu değere eşit olmalıdır (sözleşme testi denetler, farklı değer yok sayılır). `ayar:pos` hiçbir koşulda kullanılmaz (Ziraat'e aittir). |
| `akis` | evet | `'form'`: tarayıcı bir formu POST eder. `'iframe'`: sayfa içinde pencere açılır. `'yonlendir'`: tarayıcı adrese gider. |
| `kartAlani` | evet | `false`: kart bilgisi sağlayıcının sayfasında girilir (yönlendirme/iframe). `true`: kart ödeme sayfamızdaki alanlarda girilir; ya tarayıcıdan doğrudan sağlayıcının formuna gider (`akis: 'form'`, baslat dönüşünde `kartAlanlari`) ya da `kartSunucuda: true` ise sunucuya gelir. |
| `kartSunucuda` | hayır | `true` ise (Moka United, Paynkolay) kart, ödeme sayfasının kendi formuyla `POST /odeme/3d/siparis` (ya da `/odeme/3d/tahsilat`) adresine gelir; katman kartı doğrular (`kartDogrula`) ve yalnız bu adaptörün `baslat`'ına `s.kart = { ad, no, ay, yil, cvv }` (ay 2 hane, yıl 4 hane) olarak verir. Kart yalnız istek belleğinde kalır: KV'ye, günlüğe, hata metnine (12+ haneli rakamlar maskelenir) ve yanıta girmez. `kartAlani: true` gerektirir. |
| `bildirimHam` | hayır | `true` ise `bildirim(ctx, a, hamGovdeMetni, basliklar)` çağrılır (imza ham gövde üzerinden hesaplanan sağlayıcılar, ör. Lidio). |
| `taksit` | evet | Sağlayıcı taksit destekliyor mu (bilgi). **Mağaza kuralı TEK ÇEKİM**: katman `baslat`'a her zaman `taksit: 0` gönderir, adaptör taksit seçeneğini kapatmalıdır. |
| `testOrtami` | evet | `true` ise panelde "Test / Canlı" seçimi çıkar ve ayarda `a.test` olur. |
| `bildirimUrl` | evet | `true` ise sağlayıcı sonucu sunucudan sunucuya bildirir. Panel `https://<alan>/odeme/bildirim/<kod>` adresini kopyalanabilir biçimde gösterir. |
| `alanlar` | evet | Panel alanları (aşağıda). |
| `panelNotu(u)` | hayır | `u = { donus, tahsilat, bildirim }` alır (`donus` = `https://<alan>/odeme/donus/<kod>`, `tahsilat` = `https://<alan>/tahsilat/donus/<kod>`), panelde madde madde gösterilecek metin dizisini döner (sağlayıcı panelinde yapılacaklar, IP izni vb.). |
| `sira` | hayır | Panelde sıralama (küçük önce; varsayılan 100). |
| `cerceveAdresi` | hayır | Yalnız `akis: 'iframe'`: çerçevenin kaynağı (ör. `'https://www.paytr.com'`). Sağlayıcı dönüş adresini çerçevenin içinde açarsa `/odeme/donus/<kod>` ve `/tahsilat/donus/<kod>` bu kaynağın içinde gösterilebilir (CSP `frame-ancestors`); sayfa kendini üst pencereye taşır. |
| `hazir(a)` | hayır | Ayar tamam mı. Verilmezse `zorunlu` alanların hepsinin dolu olması aranır. |

`alanlar[]` öğesi şu biçimdedir:

```js
{ ad: 'merchant_key', etiket: 'Mağaza parolası', zorunlu: true, gizli: true, uzunluk: 100, ipucu: '…',
  tur: 'metin' | 'url' | 'onay' | 'secim', secenekler: [{ deger, etiket }] }
```

- `gizli: true`: değer KV'ye yazılır ama panele **hiçbir zaman geri gönderilmez**. Panel yalnız "kayıtlı" rozeti gösterir. Boş gönderilirse eski değer korunur.
- `tur: 'url'`: yalnız `https://` kabul edilir.
- `tur: 'onay'`: onay kutusu.
- `secenekler` (ve `tur: 'secim'`): panelde açılır liste. Boş değer (`deger: ''`) "varsayılan" seçeneği olabilir; listede olmayan değer kaydedilmez (422). Ör. Sipay/QNB Pay `hash_surumu`.
- `taksitAcik`, `azamiTaksit` alan adı olamaz: katman bunları ayardan her zaman siler (tek çekim).
- `aktif` ve `test` alanları katmana aittir; `alanlar` içinde tanımlanmaz.

### Fonksiyonlar

Her fonksiyon `(ctx, a, …)` alır:

- `ctx = { ip, origin, fetch? }`: `ip` müşterinin IP'sidir (CF-Connecting-IP), `origin` site adresidir. Testler `ctx.fetch` verebilir; `yardimci.istek`/`formPost` onu kullanır.
- `a`: KV'deki ayar nesnesidir (`{ aktif, test, …alanlar }`).

Ağ çağrıları için `yardimci.js` içindeki `istek`/`formPost` kullanılmalıdır (20 sn zaman aşımı, `ctx.fetch` desteği).

#### `baslat(ctx, a, s)`: ödemeyi başlatır

`s` şu alanları taşır:

```js
{ islemNo, tutar /* sayı, TL */, donus /* müşterinin döneceği adres: /odeme/donus/<kod>?n=<islemNo> */, bildirim /* /odeme/bildirim/<kod> */, ip,
  kart: false, taksit: 0,
  musteri: { ad, eposta, tel, tckn, adres: { il, ilce, mahalle, adres, posta } }, sepet?: [{ ad, birim, adet }], aciklama, fiziksel }
```

`islemNo` sipariş için `<siparişNo>T<zaman>`, tahsilat için `TH<id>T<zaman>` biçimindedir (en çok 40 karakter, yalnız harf ve rakam).

Döndürdüğü değer:

- `{ tip: 'form', gateway, inputs: { … } }`
- `{ tip: 'iframe', url }`
- `{ tip: 'yonlendir', url }`
- `{ tip: 'form', gateway, inputs, kartAlanlari: { ad, no, skt, cvv } | { ad, no, ay, yil, cvv }, kartYil?: 2|4 }`: kart tarayıcıdan doğrudan sağlayıcıya eklenir. `ay`/`yil` verilirse `teOdemeGit` AA/YY'yi böler; `kartYil: 4` ise yıl `20YY` olur (QNB Pay).
- `{ tip: 'html', html }`: yalnız `kartSunucuda` adaptöründe. Sağlayıcının 3D formu `/odeme/3d/…` yanıtı olarak **kendi sayfasında** basılır; CSP: `default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src https: data:; form-action https:; base-uri 'none'; object-src 'none'; frame-ancestors 'none'` (+ `X-Frame-Options: DENY`, `Cache-Control: no-store`). `worker.js` bu yolun CSP'sini ezmez.

Her dönüş biçimine `sakla: { … }` eklenebilir (ör. Moka `codeForHash`, Lidio `systemTransId`). Katman bunu temizleyip (en çok 8 düz alan, 200 karakter; kart numarası/CVV içeren değer atılır) denemeyle birlikte (`pos_deneme[].sakla` / `deneme[].sakla`) saklar ve `sonuc`, `sorgu`, `iade`, `iptal` çağrılarına `sakla` olarak geri verir. Tarayıcıdan gelen değer hiçbir zaman `sakla` yerine geçmez.

`yonlendir`/`iframe` adresi ve `form` hedefi `https://` olmalıdır; değilse katman yanıtı reddeder ve yedeğe geçer. Kart sunucuya gelmediyse (`/api/odeme/baslat` JSON yolu) `kartSunucuda` adaptörü atlanır; kart sunucuya geldiyse tarayıcıdan kart isteyen (`kartAlani`, `kartSunucuda` değil) adaptör atlanır.

Başlatılamazsa `throw new Error('müşteriye gösterilebilir kısa metin')` yapılır. Katman bu durumda yedek sağlayıcıyı (yalnız yeni sağlayıcılar arasından) dener.

#### `sonuc(ctx, a, { islemNo, tutar, govde, sorgu, sakla })`: müşteri dönüş sayfasına geldiğinde

- `govde`: dönüş isteğinin form ya da JSON alanları.
- `sorgu`: `URLSearchParams`.
- **Tarayıcıdan gelen veriye güvenilmez.** İmza doğrulanır, sağlayıcının sorgu API'siyle işlem sorgulanır ve tutar karşılaştırılır.

Dönüş değerleri:

- `{ durum: 'odendi', onay, ref, kart, taksit, dogrulama: 'sorgu'|'imza'|'bildirim' }`: `ref`, iade ve iptalde gerekirse sağlayıcının işlem kimliğidir (ör. iyzico `paymentId`); `odeme_bilgi.ref` olarak saklanır.
- `{ durum: 'kontrol', bankaKod, bankaMesaj, sorgu }`: ödeme alınmış olabilir ama doğrulanamadı. Sipariş "kontrol edin" notuyla kalır.
- `{ durum: 'red', kod, mesaj, logMesaj, musteriMesaji }`
- `{ durum: 'bekle' }`: sonuç henüz belli değil (bildirim ya da sağlayıcının sahtekârlık kontrolü bekleniyor). Sipariş **ödendi sayılmaz**; müşteriye "Ödemeniz kontrol ediliyor" denir ve sayfa 5 sn'de bir (`&b=<sayaç>` ile, en çok 24 kez ≈ 2 dk) kendini yeniler; her yenilemede sağlayıcıya yeniden sorulur. Süre dolunca sipariş `kontrol` olur (tahsilatta `durum: 'kontrol'`, `bekle_islem`); bundan sonra geçerli bildirim, müşterinin dönüş sayfasına yeniden gelmesi ya da paneldeki **sorgu** (`/pos/sorgu`, yalnız panel oturumu) aynı doğrulamayla ödemeyi tamamlar.

Katman, adaptör `odendi` dese de `taksit > 1` ise sonucu `kontrol`e çevirir (tek çekim kuralı); adaptör hata fırlatırsa ya da tanınmayan bir durum dönerse sonuç `kontrol` olur.

#### `bildirim(ctx, a, govde, basliklar)`: yalnız `bildirimUrl: true` olan sağlayıcılarda

Katman isteğin gövdesini bir kez **ham** okur (en çok 64 KB). `bildirimHam: true` adaptöre ham metin, diğerlerine bu metinden ayrıştırılmış alanlar (JSON ya da form; 300 karakter kesmesi yok) verilir; 4. parametre istek başlıklarıdır (`Headers`).

`durum` `'odendi'` ya da `'red'` dışında bir değerse (ör. `'bekle'`) ya da adaptör `durumKodu` verirse (ör. sorgu yapılamadı → 503) kayda hiçbir şey yazılmaz ve yanıt o kodla döner; sağlayıcı yeniden bildirir.

`POST /odeme/bildirim/<kod>` isteğiyle çağrılır. İmza tutmazsa şunu döner: `{ gecerli: false, yanit, durumKodu }`.

Geçerliyse şunu döner:

```js
{ gecerli: true, islemNo, durum: 'odendi'|'red', yanit /* sağlayıcının beklediği gövde, ör. 'OK' */, kod?, mesaj?, …tutar bilgisi }
```

Sağlayıcının bildirim tutarı katmanın `tutar` (TL) varsayımından farklıysa adaptör `bildirimTutarUyar(r, beklenenTL) → boolean` verir (PayTR kuruş gönderir).

Katman tutarı ve siparişi denetler. Uyuşmazlıkta sipariş `kontrol` olur. Bildirim ile dönüş sayfası aynı anda gelirse KV kilidi (`odeme-kilit:<islemNo>`) çift işlemeyi önler. Bildirim yalnız denemesi bu sağlayıcıya ait (`s: <kod>`) sipariş ve tahsilatları işler; Ziraat kayıtlarına dokunmaz.

#### Diğer fonksiyonlar

- `sorgu(ctx, a, islemNo)` → `{ ok, tutar, onay, kart, kod, mesaj, ag? }`.
- `iptal(ctx, a, { islemNo, tutar, bilgi, ip })` → `{ ok, kod, mesaj, onay? }`.
- `iade(ctx, a, { islemNo, tutar, bilgi, ip, sakla, ref, tarih })` → aynı biçimi döner. `bilgi` siparişin `odeme_bilgi` nesnesidir (`ref`, `onay`…). `ref` panelden verilmezse `bilgi.ref`'tir; `tarih` (YYYY-AA-GG) yalnız panelden verilirse gelir (Paynkolay: verilmezse işlem listesinden bulunur). Panel isteği: `POST /pos/iade { no, tutar, ref?, tarih? }`, `POST /pos/iptal { no, ref?, tarih? }`.
- `test(ctx, a)` → `{ ok, mesaj }`. Para çekmeyen bir bağlantı denemesi yapar (ödeme anahtarı ya da oturum isteme vb.). Panel kaydetmeden önce de çağırabilir. Boş gizli alanlar kayıtlı değerle tamamlanır.

### Kurallar

- Kimlik bilgisi, kart verisi ve müşteri verisi loglanmaz ve hata metnine konmaz.
- Hash ve imza karşılaştırmasında `esitMi` kullanılır.
- Tutar karşılaştırmasında `tutarEsit` (1 kuruş tolerans) ya da kuruş tamsayısı kullanılır.
- Dokümanla doğrulanamayan her ayrıntının yanına kodda `// DOKÜMANLA DOĞRULA:` notu yazılır ve aşağıdaki listeye eklenir.
- Worker ortamı: yalnız Web Crypto ve `fetch`; Node modülü yok.

## KV anahtarları

| Anahtar | İçerik |
|---|---|
| `odeme:altyapi` | `{ kart: 'ziraat-katilim' | <kod>, yedek: <kod>|null, taksit: false }`. Yoksa kart = `ziraat-katilim` (yeni katman devre dışı). `ziraat-katilim` seçiliyken yedek olmaz. |
| `odeme:saglayici:<kod>` | Yeni sağlayıcıların ayarları `{ aktif, test, … }`. |
| `odeme-kilit:<kayıt anahtarı>` | Sonuç işleme kilidi (`odeme-kilit:siparis:<no>`, `odeme-kilit:tahsilat:<id>`, 120 sn). Kilidi alan kaydı **yeniden okur**, bir kez yazar, kilidi siler. Kilit tutuluyorsa bildirim 503 alır (sağlayıcı yeniden dener), dönüş sayfası "bekleniyor" gösterir. |
| `odeme-kilit:iade:<no>` | Panel iade/iptal kilidi: aynı siparişe eşzamanlı ikinci iade 409. |
| `odeme-hiz:<ip>:<dakika>` | Dönüş/3D uçlarında IP başına dakikada 30 istek (aşılırsa 429). |

Durable Object kullanılmadı: KV'de kesin karşılıklı dışlama yoktur (yazma birkaç saniyede yayılır). Kilit + yazmadan önce yeniden okuma + "odendi kaydı hiçbir sonuçla geri çevrilmez" kuralı birlikte çift işlemeyi önler; kalan yarış penceresi saatlik mutabakat ve `pos_uyari` (mükerrer ödeme) kaydıyla görünür kalır.

Kart verisi hiçbir KV anahtarına yazılmaz. Denemede yalnız `id`, `t`, `tutar`, `s` ve temizlenmiş `sakla` tutulur.
| `ayar:pos` | Ziraat Katılım ayarları. **Bu katman okumaz/yazmaz** (yalnız "Ziraat açık mı" sorusu için `pos.js`'in `posAyar`/`kartAcik` fonksiyonları çağrılır). |

Yeni sağlayıcının denemesi siparişte `pos_deneme[]`, tahsilatta `deneme[]` içinde `s: <kod>` alanıyla tutulur. Ödenen siparişin `odeme_bilgi` nesnesi `saglayici`/`saglayici_kod` taşır. Bu alanları taşımayan her kayıt Ziraat'indir ve `pos.js` tarafından işlenir.

## Uçlar (yeni katman)

| Yol | Görevi |
|---|---|
| `GET /api/odeme/istemci.js` | `window.teOdemeGit(yanit, kart, pencere)` |
| `GET /api/odeme/durum` | Yalnız yeni sağlayıcı etkinken: `{ kart: true, taksit: false, saglayici, ad, tur, akis, kartAlani, kartSunucuda }` |
| `POST /odeme/3d/siparis`, `POST /odeme/3d/tahsilat` | Yalnız yeni sağlayıcı etkinken; kart sunucuya gelen sağlayıcılar. Form alanları: `no, t, link` (ya da `id, t`) ve `kart_ad, kart_no, kart_ay, kart_yil, kart_cvv`. Başka kaynaktan (Origin) gelen istek 403, geçersiz kart 422. Yanıt: 303 yönlendirme ya da 3D HTML sayfası |
| `POST /api/odeme/baslat` | Yalnız yeni sağlayıcı etkinken: adaptörün `baslat` sonucu + `saglayici` |
| `GET/POST /odeme/donus/<kod>/<islemNo>` | Sipariş dönüş sayfası (`sonuc`). İşlem no yolun içindedir (bazı sağlayıcılar dönüş adresindeki sorgu dizesini atar); eski `?n=` biçimi de kabul edilir. Sonuç sayfası doğrudan basılır (Ziraat'in `/odeme/sonuc`'una gönderilmez). |
| `GET/POST /tahsilat/donus/<kod>/<islemNo>` | Tahsilat dönüş sayfası (aynı kurallar) |
| `GET /odeme/sonuc?n=`, `/tahsilat/sonuc?n=` | Yalnız işlem no yeni sağlayıcı denemesine aitse ve ödenmemişse 303 ile yukarıdaki dönüşe yönlendirilir; Ziraat denemesinde `null` (pos.js işler). |
| `POST /odeme/bildirim/<kod>` | Sunucu bildirimi (`bildirim`); sipariş ve tahsilat ortak. Ham gövde baytları adaptöre verilir (Lidio imzası). |
| `POST /api/tahsilat/baslat`, `/ode/…`, `/tahsil/…` | Yalnız yeni sağlayıcı etkinken |
| `GET /api/v1/pos/altyapi` | Panel: sağlayıcı listesi (gizli alanlar maskeli), seçim, Ziraat durumu (yalnız açık/kapalı) |
| `PUT /api/v1/pos/altyapi` | `{ kart, yedek }`. `taksit: true` gönderilirse 409 döner. |
| `GET/PUT /api/v1/pos/altyapi/<kod>` | Sağlayıcı ayarı |
| `POST /api/v1/pos/altyapi/<kod>/test` | Bağlantı testi |
| `POST /api/v1/pos/iade`, `/pos/iptal` | Yalnız yeni sağlayıcıyla ödenmiş sipariş için. Ağ hatası "sonucu belirsiz" olarak kaydedilir (`pos_iade_belirsiz`, 502); sonraki istek önce sağlayıcıya sorar ve 409 `{ hata, belirsiz }` döner, yönetici `belirsiz: "yapildi" | "yapilmadi"` ile karar verir. Talep olarak dönen iade (Moka, Sipay/QNB 101, EsnekPOS) `talep: true` kaydedilir, ödeme durumu değişmez. |
| `POST /api/v1/pos/sorgu` | `{ islem }`: işlem no yalnız yeni sağlayıcı denemesine (`s`) aitse; istekteki sağlayıcı yok sayılır. Ödenmişse kayıt tamamlanır (mutabakat gibi, sessiz). |

### Ödeme sonucu kuralları (denetim düzeltmeleri)

- **Tek yol:** dönüş, bildirim, panel sorgusu, yeni deneme öncesi sorgu, saatlik mutabakat ve otomatik iptal öncesi sorgu aynı `sonucIsle` fonksiyonundan geçer.
- **Mükerrer ödeme:** sipariş başka denemeyle ödenmişken ikinci deneme de ödenirse sipariş değişmez; `pos_uyari` dizisine bir kez `{ tur: 'mukerrer', islem, saglayici }` yazılır, geçmişe "MÜKERRER ÖDEME – iade gerekli" düşülür, API dışa aktarımında `payment_warnings`, panelde kırmızı uyarı görünür.
- **Kapalı sipariş:** iptal edilmiş/kapanmış siparişe ödeme gelirse `odeme_durum: 'kontrol'`, `pos_son.banka_mesaj: 'Sipariş kapalıyken ödeme alındı'` ve `pos_uyari` (`tur: 'kapali'`).
- **Yeni deneme:** açmadan önce son bitmemiş (24 saat içi) yeni sağlayıcı denemesi sorgulanır; ödenmişse sipariş tamamlanır ve 409 döner. `kontrol`deki sipariş yeniden ödenemez (409).
- **Red:** yalnız sunucu sorgusu açıkça başarısız/bulunamadı dediğinde ya da imzalı başarısız dönüşte; sipariş no uyuşmazlığı `kontrol`dür (büyük/küçük harf duyarsız). Red denemeye bir kez `bitti` yazılır; sonraki ziyaretlerde sağlayıcıya yeniden sorulmaz.
- **Test modu:** test modundaki sağlayıcı vitrinde sunulmaz (`/api/odeme/durum` yok); test işlemi hiçbir zaman `odendi` olmaz (`kontrol` + "TEST ödemesi").
- **Saatlik mutabakat** (`12 * * * *` cronu): 15 dakika–24 saat arası, bitmemiş yeni sağlayıcı denemeleri (sipariş + tahsilat), en çok 25 sorgu. Ziraat denemelerine dokunmaz.
- **Otomatik iptal** (`odenmeyenKartIptal`): yalnız yeni sağlayıcı denemesi olan siparişte iptalden önce sorgulanır; ödenmişse tamamlanır, sonuç alınamazsa iptal 24 saat ertelenir. Ziraat siparişlerinde davranış aynıdır.

Panelde yeni sağlayıcılar Ayarlar › Ödeme altında, Ziraat kartının **altındaki ayrı** "Ödeme altyapıları" kartında yönetilir; test modundaki sağlayıcıda "Test modu: müşteriye gösterilmez" rozeti görünür. Ziraat kartı değişmedi. Sipariş ekranındaki kart ödemesi kutusu yalnız yeni sağlayıcı kayıtlarında oluşan alanlar için ek gösterim alır (mükerrer/kapalı uyarısı, iade talebi, sonucu belirsiz iade ve "Yapıldı / Yapılmadı" düğmeleri); Ziraat siparişinde çıktı aynıdır.

## Sağlayıcı panelinde yapılacaklar

### PayTR

- Mağaza Paneli › Destek & Kurulum › Ayarlar › **Bildirim URL** alanına `https://<alan>/odeme/bildirim/paytr` yazılır.
- merchant_id, merchant_key ve merchant_salt: Entegrasyon Bilgileri sayfasındadır.
- Taksit katmanda kapalıdır (`no_installment=1`).

### iyzico

- API anahtarı ve gizli anahtar: iyzico Üye İşyeri Paneli › Ayarlar.
- Sandbox için sandbox-merchant.iyzipay.com anahtarları ve "Test" seçimi kullanılır.
- Geri dönüş adresi her istekte (`callbackUrl`) gönderilir.
- İsteğe bağlı webhook: Ayarlar › Firma Ayarları › İşyeri Bildirimleri'ne `https://<alan>/odeme/bildirim/iyzico`. `X-IYZ-SIGNATURE-V3` imzası doğrulanır (yerel dokümandaki HPP biçimi: `secretKey + iyziEventType + iyziPaymentId + token + paymentConversationId + status`, token yoksa doğrudan biçim), karar yine CF Retrieve sorgusuyla verilir. Sahte imza 401. İmza başlığı için hesapta webhook imzası açtırılmalıdır (entegrasyon@iyzico.com).
- Müşteri telefonu yoksa `gsmNumber` için geçerli biçimde yer tutucu gönderilir (iyzico alanı zorunlu tutar).

### Paratika

- MERCHANT, MERCHANTUSER (API kullanıcısı) ve MERCHANTPASSWORD girilir.
- Dönüş imzası için gizli anahtar isteğe bağlıdır. Yazılmasa da ödeme QUERYTRANSACTION ile doğrulanır; imzasız dönüş verisi yok sayılır.
- API adresi (isteğe bağlı) yalnız `*.paratika.com.tr` kabul edilir; test adresi `test.paratika.com.tr`.
- Taksit üye işyeri panelinden kapatılmalıdır. Etkinleştirmek için "Taksit panelden kapatıldı" onayı işaretlenmelidir. API IP kısıtı varsa Cloudflare çıkışına izin verilmelidir.

### Sipay ve QNB Pay

- Merchant Key, App Key (app_id), App Secret girilir. Satış bildirimi için sağlayıcı panelinde bildirim (webhook) tanımlanır, adresi `https://<alan>/odeme/bildirim/sipay` (ya da `/qnbpay`); tanımın anahtar adı "Satış bildirimi anahtar adı" alanına yazılır.
- "Hash sürümü" açılır listeden seçilir (Varsayılan ikisinde de v1). v2 seçiliyken hash uyuşmazlığı (68) gelirse istek bir kez v1 ile tekrarlanır.
- Token `expires_at` süresince önbellekte tutulur (dilimsiz tarih Türkiye saati sayılır); 401'de bir kez yenilenir.
- İade yanıtı 101 "iade talebi" sayılır (`talep`); kalan tutar `total_refunded_amount` ile hesaplanır.
- QNB Pay'de kart ödeme sayfamızda girilir ve tarayıcıdan doğrudan QNB Pay'e (paySmart3D) gönderilir; ay ve yıl ayrı alanlardır.
- Sonuç her zaman `checkstatus` sorgusuyla doğrulanır; `Pending` sonuç "bekle"dir.

### Moka United ve Paynkolay (kart sunucuda)

- Kart ödeme sayfamızda girilir, `POST /odeme/3d/…` ile sunucuya gelir ve yalnız bellekte sağlayıcıya iletilir. Site PCI DSS SAQ A-EP kapsamına girer; sağlayıcı ek beyan isteyebilir.
- Moka: bayi kodu, API kullanıcı adı ve şifresi; varsayılan adres `service.moka.com`, panelden "Moka United adresleri" seçilebilir. `ClientIP` müşterinin genel IP'si olmalıdır; özel/boş IP ile ödeme başlatılmaz (yedek sağlayıcıya geçilir). İade `DoCreateRefundRequest` talep olarak kaydedilir.
- Paynkolay: satış/liste/iptal SX değerleri ve Merchant Secret Key (liste SX zorunlu: ödeme sipariş numarasıyla PaymentList'ten eşleştirilir). Panelde AutoComplete kapalıysa dönüşten sonra `CompletePayment` çağrılır. İade/iptal tarihi ödeme tarihinden Türkiye saatiyle `Y.m.d`.
- Paynkolay'ın döndürdüğü 3D formu kendi sayfasında sıkı CSP ile basılır.

### Lidio, Tosla, Tami, EsnekPOS (ortak ödeme sayfası)

- Kart sağlayıcının sayfasında girilir. Lidio'ya bildirim adresi `https://<alan>/odeme/bildirim/lidio` bildirilir (JSON, başarı yanıtı "OK"); Lidio canlıda sunucu IP izni ister, Cloudflare Worker'ların sabit IP'si yoktur.
- Tami ve EsnekPOS'ta taksit seçenekleri sağlayıcıya kapattırılmalıdır; taksitli ödeme gelirse sipariş "kontrol"de kalır.
- Lidio: API şifresi zorunludur; telefon `5xxxxxxxxx` biçiminde değilse gönderilmez. `InvalidCredential` (IP izni) sonuç "kontrol"dür.
- EsnekPOS iadesi talep olarak döner (STATUS `ORDER_CANCEL`); ikinci iade, talep sonuçlanana kadar gönderilmez. EsnekPOS komisyonu iade edilmez (panel notu). Telefon 10 hane değilse EsnekPOS başlatılmaz (yedeğe geçilir).

## Testler

```
node --import ./tests/odeme/cf-yukle.mjs --test 'tests/odeme/*.test.mjs'
```

`cf-yukle.mjs`, Worker'a özgü `cloudflare:sockets` modülünü Node'da taslakla değiştirir.

| Dosya | Neyi doğrular |
|---|---|
| `saglayicilar.test.mjs` | PayTR, iyzico ve Paratika hash ve imza vektörleri (iyzico dokümanındaki örnek dahil); sahte imza ve yanlış tutar reddi |
| `entegre.test.mjs` | Kayda bağlı 8 kuruluş (Sipay, QNB Pay, Moka United, Lidio, Tosla, Paynkolay, Tami, EsnekPOS) için akış uçtan uca: başlat (yönlendirme, QNB form + ay/yıl, Moka 303, Paynkolay 3D HTML + CSP) → dönüş red / yanlış tutar / ödendi → tekrar çift işlemez → iade ve iptal sağlayıcı ucuna; sahte imza (bildirim/dönüş), Lidio ham gövde imzası, `bekle` → kontrol → bildirim/dönüş/panel sorgusu tamamlar; kart verisinin KV'ye ve hata metnine girmediği; tek çekim; KV biçimi; panel seçim alanları; Ziraat varsayılanında `/odeme/3d` devre dışı |
| `sipay.test.mjs`, `qnbpay.test.mjs`, `moka-united.test.mjs`, `lidio.test.mjs`, `tosla.test.mjs`, `paynkolay.test.mjs`, `tami.test.mjs`, `esnekpos.test.mjs` | Adaptörlerin kendi hash/imza vektörleri ve sonuç kuralları |
| `denetim.test.mjs` | Ödeme denetimi bulguları (K-1…K-17 ve sağlayıcı maddeleri): mükerrer ödeme, kilit ve yeniden okuma, kapalı sipariş, mutabakat, test modu, eski sonuç yönlendirmesi, belirsiz iade, red/hız sınırı, yol biçimli dönüş, pompa mağaza adı, Origin null, GUID maskesi, CSP, Lidio BOM ve sağlayıcıya özel düzeltmeler; Ziraat kaydı ve ayarı değişmez |
| `katman.test.mjs` | Sözleşme testi (kayıttaki her adaptör: alanlar, panel notu, KV biçimi, akış/kart bayrakları, `test()`); Ziraat varsayılanken yeni katmanın hiçbir ödeme/panel ucuna karışmadığı (`null`) ve `ayar:pos`'a dokunmadığı; PayTR seçiliyken başlatma, bildirim (sahte, yanlış tutar, tekrar), dönüş yönlendirmesi; yedeğe geçiş; iyzico dönüşü; tahsilat; iade yönlendirmesi; panel API'sinde gizli alan maskesi |

Yeni adaptör yazan, `saglayicilar.test.mjs` dosyasına kendi vektörlerini ve en az bir "sahte imza reddedilir" ile bir "yanlış tutar ödendi sayılmaz" testini eklemelidir. `katman.test.mjs` içindeki sözleşme testi kayıttaki her adaptörü kendiliğinden denetler.

## DOKÜMANLA DOĞRULA listesi

Bu ayrıntılar resmî dokümanla doğrulanamadı. Canlıya almadan önce sağlayıcıdan teyit edin.

### Katman (kart sunucuda / 3D HTML)

- Paynkolay `BANK_REQUEST_MESSAGE` formunun yalnız satır içi betik ve `https://` form hedefi kullandığı (3D sayfasının CSP'si harici betik/stil yüklemeye izin vermez).

### Sipay ve QNB Pay (`_ccpayment.js`)

- Sipay test adresi `provisioning.sipay.com.tr` (topluluk paketinden; resmî SDK'da yok).
- `Authorization` başlığının biçimi: öneksiz token mı, `Bearer <token>` mı (resmî SDK öneksiz gönderiyor; kod öneksiz).
- `expires_at` saat dilimi (dilimsizse Türkiye saati varsayıldı).
- İade yanıtında 101'in "iade talebi oluşturuldu" anlamı ve `checkstatus`'taki `total_refunded_amount` alanı.
- QNB Pay `paySmart3D` formunda müşteri IP alan adı (`ip`).
- `checkstatus` yanıtında başarılı satışın `transaction_status` değeri ("Completed") ve tutar alanı (`transaction_amount` / `product_price`).
- `paySmart3D`'nin tarayıcı form POST'unu Bearer token olmadan kabul ettiği.
- `expiry_year`'ın 4 hane beklendiği (katman `kartYil: 4` ile 20YY gönderir).
- `max_installment=1`'in yalnız peşin gösterdiği.
- Satış bildirimi alan adları (`status, total, invoice_id, order_id, currency_code`) ve beklenen yanıt gövdesi.
- Ayrı iptal ucu kullanılmadı; tam tutarlı iade aynı gün iptal olarak işlenir mi.
- QNB Pay: hash v2 desteği (varsayılan v1), `/api/refund` ucunun ve alanlarının Sipay ile aynı olduğu, satış bildirimi (`sale_web_hook_key`) desteği, `checkstatus` yanıt alanları.

### Moka United

- United geçişinden sonraki adres: varsayılan `service.moka.com` / `service.refmoka.com`, panelden `service.mokaunited.com` / `service.refmokaunited.com`.
- Boş `ClientPort` kabul edilip edilmediği (Worker müşteri portunu her zaman bilemez).
- `DoCreateRefundRequest` yanıtında `Data.IsSuccessful` alanı (iade talep olarak kaydedilir).
- Dönüş `hashValue` değerinin büyük/küçük harf biçimi (kod iki biçimi de kabul eder).
- `PaymentStatus` 2 = tamamlandı, `TrxStatus` 1 = başarılı kodları.
- API'de IP izni zorunlu mu.

### Lidio

- Canlı adres `api.lidio.com`.
- `StartHostedPaymentProcess` adres alan adları.
- Bildirim gövdesinde sipariş no alanı.
- `Refund` metodunun adı, alanları, kısmi iade desteği ve aynı gün iptal ayrımı.
- Canlıda IP izni olmadan `InvalidCredential` döndüğü (kod "kontrol" sayar).

### Tosla

- Sorgu yanıtında sipariş durumu alanının adı (`OrderStatus` / `RequestStatus`) ve kodları.
- Başarılı yanıtta `Code` alanı (iptal/iadede `Code === 0` başarı sayılır).
- Sorgu yanıtında taksit alanı (`InstallmentCount`).

### Paynkolay

- `rnd` ve liste tarihlerinin Türkiye saatiyle beklendiği.
- PaymentList yanıtının sarmalı (omnipay-paynkolay fikstüründe `TRANSACTION_LIST`; kod ilk nesne listesini alır), satır alanları (`CLIENT_REFERENCE_CODE, REFERENCE_CODE, AUTH_CODE`, tutar ve tarih alan adları; `STATUS` zorunlu değil) ve en geniş tarih aralığı.
- `CURRENCY_CODE` dönüşte yoksa imza dizisinde boş parça mı yoksa hiç parça olmadığı (kod iki adayı da dener).
- `AUTO_COMPLETE` alanı ve `{kök}/v1/CompletePayment` (`sx`, `referenceCode`) çağrısı; yanıtta `RESPONSE_CODE` 2 ve `AUTH_CODE`.
- `BANK_REQUEST_MESSAGE` içindeki `\r`, `\n`, `\"` kaçışları (kod temizler).
- İade/iptal `trxDate` biçimi (`Y.m.d`, Türkiye saati).
- Kart yılının 4 hane mi 2 hane mi beklendiği.
- `AUTHORIZATION_AMOUNT` biçimi ve komisyon dahil olup olmadığı.
- Yanlış SX/anahtar için liste yanıtındaki hata kodu.

### Tami

- Canlı portal adresi `portal.tami.com.tr`.
- `orderStatus` değerleri.
- Ortak sayfa token isteğinin `securityHash`'siz gönderildiği; taksiti kapatan bir alan bulunamadı.
- Ortak sayfanın dönüşte gönderdiği alanlar (`hashedData`).
- Ortak sayfada çekimi Tami'nin kendisinin tamamladığı (`/payment/complete-3ds` gerekmediği).
- İmza hatasında (4xx / hash hatası) token isteğinin `securityHash` ile bir kez tekrarlanmasının doğru olduğu.
- `/payment/query` için `isTransactionDetail: true` ve tutarın `"1234.50"` biçimi.

### EsnekPOS

- Dönüşteki `HASH` formülü (bilinmiyor; karar yalnız `ProcessQuery`'de).
- Tutar ondalık ayracı (nokta).
- Ortak sayfada taksiti kapatan istek alanı.
- `SYNC_WITH_POS` alanının anlamı ve `AMOUNT` biçimi.
- Ayrı iptal ucu (iptal, tam tutarlı iade olarak yapılır).
- `OrderReturn` yanıtında `STATUS: ORDER_CANCEL` + `RETURN_CODE: "0"`ın "iade talebi alındı" anlamı; komisyonun iade edilmediği.
- Telefon alanının (`PHONE`) 10 hane beklendiği.

### Paratika

docs.paratika.com.tr bu oturumda erişilemedi.

- API adresleri: canlı `https://vpos.paratika.com.tr/paratika/api/v2`, test `https://test.paratika.com.tr/paratika/api/v2`.
- HPP adresleri: `…/payment/<sessionToken>`. Panelden değiştirilebilir.
- sdSha512 alan sırası.
- ORDERITEMS biçimi (`code` ve `productCode` ikisi de gönderiliyor).
- HPP'de taksit kapatma parametresi.

### PayTR

dev.paytr.com erişilemedi. Hash ve alanlar resmî örneklerle aynı olan npm paketlerinden doğrulandı.

- durum-sorgu yanıtındaki tutar biçimi (TL mi, kuruş mu). Kod ikisini de kabul ediyor.
- Aynı gün yapılan tam iadenin iptal sayılıp sayılmadığı.
- durum-sorgu yanıtında `test_mode` alanı (bildirimde `test_mode=1` canlı ayarda "kontrol" sayılır).
- Bildirimde taksit alanı adı (`installment_count`).

### iyzico

Doküman (docs.iyzico.com) ve resmî SDK (iyzipay 2.0.71) ile doğrulandı. Açık noktalar:

- Webhook `X-IYZ-SIGNATURE-V3` biçimi: yerel doküman kopyasındaki HPP biçimi `token` içeriyor (denetim bulgusundaki formülden farklı). Kod token varsa HPP biçimini, yoksa doğrudan ödeme biçimini kullanır; ilk canlı bildirimde teyit edin.
- İade yanıtı imza sırası (`paymentId, price, currency, conversationId`); imzasız ya da imzası tutmayan iade yanıtı başarı sayılmaz.
