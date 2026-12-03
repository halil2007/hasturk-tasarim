# Payten / Asseco NestPay (EST): İş Bankası, Akbank, Halkbank, Ziraat, TEB, ING, Şekerbank, Türkiye Finans, Alternatif, eski Finansbank

Araştırma tarihi: 3 Aralık 2026. Kaynaklar:

- **[mws]**: mewebstudio/pos (commit 2026-10-25): `src/Gateways/EstV3Pos.php`, `src/Crypt/EstV3PosCrypt.php`, `src/DataMapper/RequestDataMapper/EstPosRequestDataMapper.php`, `ResponseDataMapper/EstPosResponseDataMapper.php`, `config/pos_production.php`, `config/pos_test.php`
- **[anp]**: Voxyfy/anadolupay README ve TEST-KARTLARI.md (sandbox'ta ölçülmüş)
- **[tf]**: Türkiye Finans'ın herkese açık Asseco dokümanı `https://www.turkiyefinans.com.tr/Documents/sanal_pos_asseco.pdf`. Bu PDF bu oturumda indirilemedi; içeriği DOĞRULANAMADI.

## Resmî doküman
- Payten/Asseco dokümanı işyerine banka tarafından verilir. Herkese açık tek kopya Türkiye Finans PDF'idir [tf].
- Destek: `destek@payten.com` (WebSearch özeti; DOĞRULANAMADI).
- Akbank'ın yeni JSON API'si ayrı bir sistemdir; `akbank-pos.md` dosyasına bakın.
- Ziraat Bankası'nın NestPay dışında PayFlex POS'u da vardır; `vakifbank-payflex.md` dosyasına bakın.

## Akış türleri (`storetype`) ([mws] `EstV3Pos`)
| Değer | Açıklama |
|---|---|
| `3d` | 3D Model. Kart formu sizde; provizyonu siz API ile alırsınız. |
| `3d_pay` | 3D Pay. Kart formu sizde; provizyonu banka alır. |
| `3d_pay_hosting` | Ödeme sayfası bankada; provizyonu banka alır (HPP). |
| `3d_host` | Ödeme sayfası bankada; provizyonu siz alırsınız. |
| (API) `regular` | 3D'siz doğrudan satış. Bankanın izni gerekir. |

## Uç noktalar ([mws] pos_production / pos_test)
| Banka | API (`/fim/api`) | 3D form (`/fim/est3Dgate`) |
|---|---|---|
| Akbank | `https://www.sanalakpos.com/fim/api` | `https://www.sanalakpos.com/fim/est3Dgate` (3D Host: `https://sanalpos.sanalakpos.com.tr/fim/est3Dgate`) |
| İş Bankası | `https://sanalpos.isbank.com.tr/fim/api` | `https://sanalpos.isbank.com.tr/fim/est3Dgate` |
| Halkbank | `https://sanalpos.halkbank.com.tr/fim/api` | `https://sanalpos.halkbank.com.tr/fim/est3Dgate` |
| TEB | `https://sanalpos.teb.com.tr/fim/api` | `https://sanalpos.teb.com.tr/fim/est3Dgate` |
| Şekerbank | `https://sanalpos.sekerbank.com.tr/fim/api` | `.../fim/est3Dgate` |
| ING | `https://sanalpos.ing.com.tr/fim/api` | `.../fim/est3Dgate` |
| Alternatif Bank | `https://sanalpos.alternatifbank.com.tr/fim/api` | `.../fim/est3Dgate` |
| Türkiye Finans | `https://sanalpos.turkiyefinans.com.tr/fim/api` | `.../fim/est3Dgate` |
| Ziraat Bankası | `https://sanalpos2.ziraatbank.com.tr/fim/api` | `https://sanalpos2.ziraatbank.com.tr/fim/est3Dgate` |
| Finansbank (eski) | `https://www.fbwebpos.com/fim/api` | Alan adı artık çözülmüyor [anp]. QNB şimdi PayFor kullanıyor (`payfor.md`). |
| **Test (ortak)** | `https://entegrasyon.asseco-see.com.tr/fim/api` | `https://entegrasyon.asseco-see.com.tr/fim/est3Dgate` |
| Ziraat stage | `https://torus-stage-ziraat.asseco-see.com.tr/fim/api` | `.../fim/est3Dgate` |

Not: Bazı bankaların (ör. Akbank) 3D Host formu farklı bir alt alan adında olabilir. Canlıya geçerken bankanın verdiği URL esas alınmalıdır ([mws] yorumları).

## Kimlik bilgileri ([mws])
| Alan | Açıklama |
|---|---|
| `clientid` / `ClientId` | Mağaza no |
| `Name` | API kullanıcı adı (yalnız XML) |
| `Password` | API şifresi (yalnız XML) |
| `storekey` | 3D anahtarı. Hash'te kullanılır, hiçbir zaman gönderilmez. |

## 3D formu alanları ([mws] `EstPosRequestDataMapper::create3DFormData`)
`clientid`, `storetype`, `amount`, `oid`, `okUrl`, `failUrl`, `rnd`, `lang` (`tr`/`en`), `currency` (`949`), `taksit`, `TranType` (`Auth` / `PreAuth`), `hashAlgorithm=ver3`, `hash`.

İsteğe bağlı alanlar: `email`, `BillToName`, `refreshtime`, `callbackUrl`.

3D Pay ve 3D Model akışlarında kart alanları: `pan`, `Ecom_Payment_Card_ExpDate_Month` (2 hane), `Ecom_Payment_Card_ExpDate_Year` (2 hane), `cv2`, `cardType` (`1` Visa, `2` MasterCard).

## Hash: ver3 ([mws] `EstV3PosCrypt`)
1. Gönderilecek **bütün form alanlarını** anahtar adına göre sırala. Sıralama doğal sıradır ve büyük/küçük harf duyarsızdır (`natcasesort` / `ksort SORT_NATURAL | SORT_FLAG_CASE`).
2. `hash` ve `encoding` anahtarlarını çıkar. Yanıt doğrulamasında `countdown` ve `nationalidno` da çıkarılır ([mws] `EstV3PosCrypt` hariç tutulan anahtarlar).
3. Her değerde önce `\` karakterini `\\` ile, sonra `|` karakterini `\|` ile değiştir.
4. Sona kaçışlanmış `storekey` ekle.
5. Değerleri `|` ile birleştir.
6. `hash = base64( SHA512( metin ) )`. SHA512'nin ham ikili çıktısı kullanılır. Metin UTF-8'dir.

```
hash = base64(sha512( "v1|v2|...|vN|storekey" ))   // vi = alan adına göre sıralı değerler
```

**Yanıt doğrulama**:
- Bankanın POST ettiği bütün alanlar aynı algoritmayla hash'lenir ve `HASH` alanıyla karşılaştırılır ([mws] `check3DHash`).
- Önce `HASHPARAMSVAL` alanına bakmayın; ver3'te yalnız sıralı tüm alanlar kullanılır.

Tuzak: değeri boş olan alanlar `null` değil, boş string olarak hash'e girmelidir ([mws]).

## Callback
- Banka tarayıcı üzerinden `okUrl` ya da `failUrl` adresine POST yapar. Sunucudan sunucuya bildirim için `callbackUrl` isteğe bağlıdır; davranışı DOĞRULANAMADI.
- Önemli yanıt alanları:
  - `mdStatus`: `1` tam doğrulama. [mws] yalnız `1`'i başarılı sayar. `2`, `3` ve `4` yarı başarılı durumlardır ve banka yapılandırmasına bağlıdır.
  - `Response`: `Approved`, `Declined` ya da `Error`.
  - `ProcReturnCode`: `00` başarılı.
  - Diğer alanlar: `AuthCode`, `TransId`, `HostRefNum`, `oid`, `ErrMsg`.
  - 3D Model için ayrıca `md`, `xid`, `eci`, `cavv` gelir.
- **3D Model** akışında callback'ten sonra API ile provizyon alınır (aşağıya bakın).
- **3D Pay ve 3D Pay Hosting** akışlarında provizyon sonucu callback'in içindedir.

## XML API ([mws])
İstek `CC5Request` kökünde, **ISO-8859-9** kodlamasıyla `/fim/api` adresine POST edilir.
```xml
<?xml version="1.0" encoding="ISO-8859-9"?>
<CC5Request>
  <Name>API_KULLANICI</Name><Password>…</Password><ClientId>…</ClientId>
  <Type>Auth</Type><IPAddress>1.2.3.4</IPAddress>
  <OrderId>SIP123</OrderId><Total>199.90</Total><Currency>949</Currency><Taksit></Taksit>
  <!-- 3D Model provizyonu: -->
  <Number>{md}</Number><PayerTxnId>{xid}</PayerTxnId><PayerSecurityLevel>{eci}</PayerSecurityLevel>
  <PayerAuthenticationCode>{cavv}</PayerAuthenticationCode><Mode>P</Mode>
</CC5Request>
```
| İşlem | Alanlar |
|---|---|
| Satış (3D Model sonrası) | `Type=Auth` ve yukarıdaki MPI alanları |
| Ön provizyon / kapama | `Type=PreAuth`, ardından `Type=PostAuth` ile `OrderId` |
| İptal | `Type=Void`, `OrderId` |
| İade (kısmi olabilir) | `Type=Credit`, `OrderId`, `Total` |
| Durum sorgu | `<Extra><ORDERSTATUS>QUERY</ORDERSTATUS></Extra>` ve `OrderId` |
| İşlem geçmişi | `<Extra><ORDERHISTORY>QUERY</ORDERHISTORY></Extra>` |

Yanıt `CC5Response` kökünde gelir: `Response`, `ProcReturnCode`, `ErrMsg`, `AuthCode`, `TransId`, `HostRefNum`, `Extra/*`.

Tuzak: `ORDERSTATUS` yanıtındaki tutarlar kuruş cinsindendir ([mws] ResponseDataMapper).

## Taksit, para birimi, tutar ([mws])
| Konu | Değer |
|---|---|
| Taksit | Tek çekimde **boş string** (`''`); taksitte `2`–`12` |
| Para birimi | `949` TRY, `840` USD, `978` EUR |
| Tutar | Ondalıklı, nokta ayraçlı (`199.9` ya da `199.90`). 3D formunda ve API'de aynıdır. |

## Test bilgileri ([anp] TEST-KARTLARI.md, sandbox'ta doğrulanmış)
**Test mağazaları**:

| Banka | clientid | API kullanıcı / şifre | storekey | Not |
|---|---|---|---|---|
| Akbank | `100100000` | `AKTESTAPI` / `AKBANK01` | `123456` | |
| İş Bankası | `700655000200` | `ISBANKAPI` / `ISBANK07` | `TRPS0200` | |
| Türkiye Finans | `280000100` | `TFKBAPI` / `TFKB2828` | `TRPS2828` | Yalnız 3D |
| Finansbank (paylaşımlı) | `600100000` | `FINANSAPI` / `FINANS06` | `123456` | 3D geçiyor ama provizyon başarısız |

**Test kartları**:
- `5571135571135575` ve `4546711234567894` (ayrıca [anp] listesindeki diğerleri).
- CVV `000`. 3D şifresi `a`.
- Son kullanma tarihi: [anp] listesinde kart başına belirtilmiş.

## Ön koşullar
- Canlıda API kullanıcısı bankanın sanal POS panelinden tanımlanır. `storekey` de aynı panelden belirlenir ([mws] yorumları).
- IP kısıtlaması bankaya göre değişir. DOĞRULANAMADI.
- 3D Pay Hosting için banka ödeme sayfası tasarımı panelden yapılır. DOĞRULANAMADI.

## Bilinen tuzaklar
1. **Hash sırası**: ver3 hash'i gönderilen **her** alanı kapsar. Hash hesaplandıktan sonra forma alan eklenirse hash bozulur.
2. **Kodlama**: XML'in kodlaması ISO-8859-9'dur. Türkçe karakterleri doğru kodlayın.
3. **Taksit değeri**: Tek çekim boş string'dir. `0` ya da `1` gönderilirse hata alınabilir. Hata kodu DOĞRULANAMADI.
4. **Eski Finansbank**: Alan adı ölü ([anp]).
5. **Cross-site POST**: Callback POST'u cross-site gelir. SameSite çerezleri bu istekte gelmez.
