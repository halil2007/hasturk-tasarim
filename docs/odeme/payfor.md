# PayFor (Cordis/Innova altyapısı): QNB, Ziraat Katılım

Araştırma tarihi: 3 Aralık 2026. Kaynak kısaltmaları:

- **[mws]**: mewebstudio/pos (PHP, GitHub, commit 2026-10-25): `src/Gateways/PayForPos.php`, `src/Crypt/PayForPosCrypt.php`, `src/DataMapper/RequestDataMapper/PayForPosRequestDataMapper.php`, `config/pos_production.php`, `config/pos_test.php`
- **[anp]**: Voxyfy/anadolupay (PHP, GitHub, 2026-11-09): README, TEST-KARTLARI.md (sandbox'ta gerçekten ölçülmüş notlar)
- **[pos.js]**: bu depodaki mevcut canlı entegrasyon `src/tohumexpress/pos.js`
- **[hafıza]**: kullanıcı hafızası `project_tohumexpress_odeme_uyelik.md`. Ziraat Katılım sanal POS'u bağlı ve canlı; yalnız tek çekim; misafir ödeme korunmalı.

> **Gruplama düzeltmesi:**
> - **Albaraka Türk** PayFor değildir. PosNet V1 (JSON) kullanır ([mws] `PosNetV1Pos`); ayrıntı için `albaraka-posnet-v1.md` dosyasına bakın.
> - **Vakıf Katılım** PayFor değildir. Kuveyt Türk benzeri BOA altyapısıdır ([mws] `VakifKatilimPos`); ayrıntı için `vakif-katilim.md` dosyasına bakın.
> - Bu dosyada PayFor ailesinden yalnız **QNB** ve **Ziraat Katılım** doğrulanmıştır ([mws] config).
> - "Finansbank" adıyla anılan eski POS NestPay idi ve artık kapalıdır. Ayrıntı `nestpay-est.md` dosyasındadır.

## Resmî doküman
- QNB: resmî entegrasyon dokümanı herkese açık değil; üye işyerine banka tarafından veriliyor. DOĞRULANAMADI.
- Ziraat Katılım: banka, işyerine PDF olarak veriyor; herkese açık URL bulunamadı. DOĞRULANAMADI.
- Bu nedenle bütün alan adları ve sıralar [mws] ile [pos.js] üzerinden doğrulandı.

## Akış türleri ([mws] `PayForPos::$supportedTransactions`)
| Model | SecureType değeri | Not |
|---|---|---|
| 3D Model | `3DModel` | Kart formu sizde. Callback'ten sonra `3DModelPayment` ile provizyon alınır. |
| 3D Pay | `3DPay` | Kart formu sizde. Provizyonu banka alır. |
| 3D Host | `3DHost` | Kart formu bankada. PCI yükü en az olan model. **Mevcut canlı akış budur** [pos.js]. |
| NonSecure | `NonSecure` | QNB'de yok ([anp] README). |

QNB test ortamında SecureType değerleri `Payfor3DModel`, `Payfor3DPay` ve `Payfor3DHost`'tur ([anp] config). DOĞRULANAMADI: canlıda da bu değerlerin geçip geçmediği.

## Uç noktalar
| Banka | Ortam | XML API | 3D Pay/Model formu | 3D Host formu | Kaynak |
|---|---|---|---|---|---|
| QNB | Canlı | `https://vpos.qnb.com.tr/Gateway/XMLGate.aspx` | `https://vpos.qnb.com.tr/Gateway/Default.aspx` | `https://vpos.qnb.com.tr/Gateway/3DHost.aspx` | [mws] pos_production |
| QNB | Test | `https://vpostest.qnb.com.tr/Gateway/XMLGate.aspx` | `.../Gateway/Default.aspx` | `.../Gateway/3DHost.aspx` | [mws] pos_test |
| Ziraat Katılım | Canlı | `https://vpos.ziraatkatilim.com.tr/Mpi/XMLGate.aspx` | `https://vpos.ziraatkatilim.com.tr/Mpi/Default.aspx` | `https://vpos.ziraatkatilim.com.tr/Mpi/3DHost.aspx` | [mws], [pos.js] |
| Ziraat Katılım | Test | `https://payfortestziraatkatilim.cordisnetwork.com/Mpi/XMLGate.aspx` | `.../Mpi/Default.aspx` | `.../Mpi/3DHost.aspx` | [mws] pos_test |

## Kimlik bilgileri
| Alan | Açıklama | Kaynak |
|---|---|---|
| `MbrId` | Kurum kodu. QNB'de `5`. Ziraat Katılım'da banka verir. | [mws], [pos.js] |
| `MerchantID` / `MerchantId` | Üye işyeri no (15 hane) | [mws] |
| `UserCode` | API kullanıcısı | [mws] |
| `UserPass` | API şifresi; yalnız XML isteklerinde kullanılır | [mws] |
| `MerchantPass` | 3D anahtarı (store key); hash'te kullanılır | [mws] |

## 3D formu alanları (POST, `application/x-www-form-urlencoded`) ([mws] RequestDataMapper, [pos.js])
`MbrId`, `MerchantID`, `UserCode`, `SecureType`, `TxnType`, `InstallmentCount`, `Currency`, `OkUrl`, `FailUrl`, `OrderId`, `PurchAmount`, `Lang` (`TR`/`EN`), `Rnd`, `Hash`.

3D Pay ve 3D Model akışlarında ek olarak şu kart alanları gönderilir: `CardHolderName`, `Pan`, `Expiry` (biçim `my`, yani ay+yıl iki hane: `0130`), `Cvv2`.

`TxnType` değerleri ([mws]): `Auth` (satış), `PreAuth`, `PostAuth`, `Void`, `Refund`, `OrderInquiry`, `TxnHistory`.

## Hash formülleri ([mws] `PayForPosCrypt`, [pos.js])
**İstek hash'i**:
```
Hash = base64( SHA1( MbrId + OrderId + PurchAmount + OkUrl + FailUrl + TxnType + InstallmentCount + Rnd + MerchantPass ) )
```
- SHA1'in **ham ikili çıktısı** base64'e çevrilir; hex değil.
- Metin UTF-8 olarak işlenir.
- Ayraç yoktur; değerler düz birleştirilir.

**Yanıt hash'i** (callback'te gelen `ResponseHash` alanı) ([mws] `check3DHash`):
```
base64( SHA1( MerchantID + MerchantPass + OrderId + AuthCode + ProcReturnCode + 3DStatus + ResponseRnd + UserCode ) )
```
- [pos.js] iki varyantı deniyor:
  - yukarıdaki uzun form;
  - `3DStatus` ve `UserCode` alanları olmadan kısa form.
- Hangisinin Ziraat Katılım canlıda doğru olduğu bankaya göre değişebilir. DOĞRULANAMADI. Mevcut kod ikisini de kabul ediyor.
- [mws] test config'inde Ziraat Katılım için hash kontrolü kapalı. Kod yorumu: "Ziraat Katilim için hash kontrolü çalışmıyor".
- **Öneri**: callback hash'i tutsa da tutmasa da, sonucu `OrderInquiry` ile sunucudan doğrulayın. [pos.js] zaten böyle yapıyor.

## Callback
- Banka, tarayıcı üzerinden `OkUrl` ya da `FailUrl` adresine POST yapar.
- Dönen alanlar ([mws] ResponseDataMapper): `OrderId`, `AuthCode`, `ProcReturnCode` (`00` başarılı), `3DStatus` (`1` başarılı), `ResponseRnd`, `ResponseHash`, `ErrMsg`, `TransId`, `HostRefNum`.
- Ayrı bir sunucudan sunucuya webhook yoktur. DOĞRULANAMADI: dokümanda geçmiyor; [mws] ve [anp] böyle bir şey kullanmıyor.
- Callback POST'u bankadan gelen cross-site bir istektir. `SameSite=Lax` ya da `Strict` çerezleri bu istekte gelmez. Oturum bağlamını `OkUrl` sorgu dizesinde ya da `OrderId` üzerinden taşıyın ([anp] README tuzaklar).

## XML API: sorgu, iptal, iade ([mws])
`PayforRequest` kök öğesi kullanılır, kodlama UTF-8'dir. İstek `XMLGate.aspx` adresine `Content-Type: text/xml` ile POST edilir.
```xml
<PayforRequest>
  <MbrId>5</MbrId><MerchantId>…</MerchantId><UserCode>…</UserCode><UserPass>…</UserPass>
  <SecureType>Inquiry</SecureType><TxnType>OrderInquiry</TxnType>
  <OrgOrderId>SIPARIS123</OrgOrderId><Currency>949</Currency><Lang>TR</Lang>
</PayforRequest>
```
- **Sorgu**: `TxnType=OrderInquiry`, `SecureType=Inquiry`.
  - [pos.js] önce `OrderId` ile, sonra `OrgOrderId` ile deniyor.
  - [anp]: sorgu, şifreyi doğrulamıyor.
- **İptal**: `TxnType=Void`, `SecureType=NonSecure`, `OrgOrderId` ([mws]).
- **İade**: `TxnType=Refund`, `SecureType=NonSecure`, `OrgOrderId`, `PurchAmount` ([mws]). Kısmi iade tutarla yapılır.
- **3D Model provizyon**: `SecureType=3DModelPayment`, `TxnType=Auth`, `RequestGuid` (callback'ten gelir), `OrderId`, `UserCode`, `UserPass` ([mws]).
- **Yanıt**: XML ya da `Alan=Değer;;` biçiminde dönebilir. Ayrıştırıcı ikisini de desteklemeli [pos.js].

## Taksit, para birimi, tutar
| Konu | Değer | Kaynak |
|---|---|---|
| Taksit | Tek çekim `0`; taksit için `2`–`12` | [mws], [pos.js] |
| Para birimi | ISO 4217 sayısal: `949` TRY, `840` USD, `978` EUR | [mws] |
| Tutar | Ondalıklı, nokta ayraçlı. [mws] `199.9` biçiminde doğal format kullanır; [pos.js] `x.xx` gönderir. İki biçim de çalışıyor. | [mws], [pos.js] |

Hafızaya göre Ziraat Katılım sözleşmesi yalnız tek çekimdir [hafıza]. Taksit gönderilmemeli.

## Test bilgileri
- QNB test işyerleri: `MbrId=5`, `MerchantPass=12345678` ([anp] TEST-KARTLARI.md, [mws] örnekleri).
  - 3D Model: MerchantId `085300000009597`, UserCode `QNB_API_KULLANICI`, UserPass `FwCX2`
  - 3D Pay: `085300000009704` / `QNB_API_KULLANICI_3DPAY` / `UcBN0`
  - 3D Host: `085300000009746` / `QNB_API_KULLANICI_HOST` / `Rxs42`
- QNB test kartı: `4022780198283155`, son kullanma `01/50` ([anp]). Test kartının CVV ve 3D şifresi DOĞRULANAMADI.
- Ziraat Katılım test işyeri herkese açık değil. Banka verir. DOĞRULANAMADI.

## Ön koşullar
- Banka, isteğin geldiği sunucu IP'sini kaydeder. Kaydın zorunlu olup olmadığı DOĞRULANAMADI. Ancak [pos.js] tecrübesi bankanın IP'ye baktığını gösteriyor (bir sonraki bölüme bakın).
- OkUrl ve FailUrl HTTPS olmalıdır. Bu genel PayFor pratiğidir; resmî kaynak DOĞRULANAMADI.

## Bilinen tuzaklar
1. **IPv6 hatası**: Ziraat Katılım, Cloudflare Worker'dan gelen IPv6 adresini reddediyor. Hata: `M025 RequestIp alanı hatalı uzunlukta` [pos.js].
   - Çözüm: XML isteklerini IPv4 çıkışlı bir sunucudan yapın ya da IP alanını IPv4 gönderin.
2. **Callback hash varyantları**: Ziraat Katılım yanıt hash'i belgelenen formülle her zaman tutmayabilir ([mws] test config; [pos.js] iki varyant). Sonucu mutlaka `OrderInquiry` ile doğrulayın.
3. **Aynı gün iade hatası (QNB)**: Aynı gün `Refund` gönderilirse `V014` hatası döner. Aynı gün `Void` kullanılmalı ([anp] TEST-KARTLARI.md).
4. **OrderId benzersizliği**: OrderId benzersiz olmalı. Başarısız denemeden sonra aynı OrderId tekrar kullanılırsa hata döner. Hata kodu DOĞRULANAMADI. [pos.js] her denemede yeni OrderId üretiyor.
5. **Yanıt biçimi**: Yanıt kimi zaman XML, kimi zaman `Alan=Değer;;` biçiminde gelir [pos.js].
