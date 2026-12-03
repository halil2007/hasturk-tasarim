# Garanti BBVA Sanal POS (GVP)

Araştırma tarihi: 3 Aralık 2026. Kaynaklar:

- **[resmi]**: `https://dev.garantibbva.com.tr`. Bu oturumda doğrudan açılamadı; içeriği WebSearch özetlerinden alındı.
- **[mws]**: mewebstudio/pos (2026-10-25): `GarantiPos.php`, `GarantiPosCrypt.php`, `GarantiPosRequestDataMapper.php`, config
- **[anp]**: Voxyfy/anadolupay README ve TEST-KARTLARI.md

## Resmî doküman
- Geliştirici portalı: `https://dev.garantibbva.com.tr`
- Test kartları: `https://dev.garantibbva.com.tr/test-kartlari` ([anp] bu sayfayı kaynak gösteriyor)

## Akış türleri ([mws])
`secure3dsecuritylevel` değerleri:
- `3D`: 3D Model; provizyon sizde.
- `3D_PAY`: provizyonu banka alır.
- `3D_HOST` / `3D_OOS_PAY`: ortak ödeme sayfası. Garanti OOS kullanır; [mws] yalnız 3D ve 3D_PAY destekliyor. 3D Host alanları DOĞRULANAMADI.
- API (`VPServlet`): 3D'siz satış ve sonradan yapılan işlemler.

## Uç noktalar ([mws])
| Ortam | API | 3D form |
|---|---|---|
| Canlı | `https://sanalposprov.garanti.com.tr/VPServlet` | `https://sanalposprov.garanti.com.tr/servlet/gt3dengine` |
| Test | `https://sanalposprovtest.garantibbva.com.tr/VPServlet` | `https://sanalposprovtest.garantibbva.com.tr/servlet/gt3dengine` |

## Kimlik bilgileri ([mws])
| Alan | Açıklama |
|---|---|
| `terminalmerchantid` | Üye işyeri no |
| `terminalid` | Terminal no (8 hane). Hash'te 9 haneye sola sıfırla doldurulur. |
| `terminalprovuserid` | `PROVAUT` (satış) ya da `PROVRFN` (iptal/iade) |
| `terminaluserid` | Kullanıcı |
| provizyon şifresi | `PROVAUT` kullanıcısının şifresi |
| iade şifresi | `PROVRFN` kullanıcısının şifresi |
| `storekey` | 3D güvenlik anahtarı |

## Hash formülleri ([mws] `GarantiPosCrypt`)
```
securityData = UPPER( hex( SHA1( password + str_pad(terminalId, 9, '0', LEFT) ) ) )
```
- `password`: satışta provizyon şifresi, iptal ve iadede `PROVRFN` şifresi.

**3D form hash'i**:
```
secure3dhash = UPPER( hex( SHA512( terminalid + orderid + txnamount + txncurrencycode + successurl + errorurl + txntype + txninstallmentcount + storekey + securityData ) ) )
```

**API (XML) hash'i**:
```
HashData = UPPER( hex( SHA512( OrderID + TerminalID + CardNumber + Amount + CurrencyCode + securityData ) ) )
```
- 3D sonrası provizyonda ve iptal, iade ya da sorgu işlemlerinde `CardNumber` boş string'dir.

**Yanıt doğrulama**:
- `hashparams` alanında `:` ile ayrılmış alan adları gelir.
- Bu alanların değerleri sırayla birleştirilir, sona `storekey` eklenir.
- Sonuç `UPPER(hex(SHA512(...)))` ile hash'lenir ve `hash` alanıyla karşılaştırılır.
- Eski sürümler SHA1 ve base64 kullanıyordu. [mws] v512 kullanıyor.

## 3D form alanları ([mws])
`mode` (`TEST`/`PROD`), `apiversion` (`512`), `secure3dsecuritylevel`, `terminalprovuserid`, `terminaluserid`, `terminalmerchantid`, `terminalid`, `txntype` (`sales` / `preauth`), `txnamount`, `txncurrencycode` (`949`), `txninstallmentcount`, `orderid`, `successurl`, `errorurl`, `customeripaddress`, `customeremailaddress`, `lang` (`tr`), `secure3dhash`, `txntimestamp`.

3D Pay akışında kart alanları: `cardnumber`, `cardexpiredatemonth`, `cardexpiredateyear`, `cardcvv2`.

## API (GVPSRequest XML) ([mws])
```xml
<GVPSRequest>
  <Mode>PROD</Mode><Version>512</Version>
  <Terminal><ProvUserID>PROVAUT</ProvUserID><HashData>…</HashData><UserID>…</UserID><ID>…</ID><MerchantID>…</MerchantID></Terminal>
  <Customer><IPAddress>…</IPAddress><EmailAddress>…</EmailAddress></Customer>
  <Order><OrderID>…</OrderID></Order>
  <Transaction>
    <Type>sales</Type><InstallmentCnt></InstallmentCnt><Amount>19990</Amount><CurrencyCode>949</CurrencyCode>
    <CardholderPresentCode>13</CardholderPresentCode><MotoInd>N</MotoInd>
    <Secure3D><AuthenticationCode>{cavv}</AuthenticationCode><SecurityLevel>{eci}</SecurityLevel><TxnID>{xid}</TxnID><Md>{md}</Md></Secure3D>
  </Transaction>
</GVPSRequest>
```
- 3D provizyonunda `CardholderPresentCode` `13`, 3D'siz satışta `0`'dır.
- `Type` değerleri:
  - `sales`, `preauth`, `postauth`;
  - `void`: iptal. `OriginalRetrefNum` gerekir.
  - `refund`: iade. Kısmi iade için `Amount` kullanılır.
  - `orderinq`: sorgu;
  - `orderhistoryinq`, `orderlistinq`.
- Yanıt alanları:
  - `Transaction/Response/Code` (`00`), `ReasonCode`, `Message`, `ErrorMsg`;
  - `RetrefNum`, `AuthCode`.

## Callback
- Tarayıcı `successurl` ya da `errorurl` adresine POST yapar.
- Önemli alanlar ([mws]):
  - `mdstatus`: `1` tam doğrulama. [mws] Garanti'de `1`, `2`, `3` ve `4`'ü kabul ediyor.
  - `procreturncode` (`00`), `response` (`Approved`);
  - `authcode`, `retrefnum`, `hash`, `hashparams`;
  - 3D Model için `cavv`, `eci`, `xid`, `md`.
- Webhook yok. DOĞRULANAMADI.

## Taksit, para birimi, tutar ([mws])
| Konu | Değer |
|---|---|
| Taksit | Tek çekimde boş string; taksitte `2`–`12` |
| Para birimi | `949` TRY, `840` USD, `978` EUR |
| Tutar | **Kuruş, tam sayı** (`199.90 TL` → `19990`) |

## Test bilgileri
- Test terminali bilgileri [mws] örneklerinde var. Resmî portalda ortak bir test işyeri bulunduğu WebSearch özetlerinde geçiyor; değerler DOĞRULANAMADI.
- Test kartları ([anp], kaynak dev.garantibbva.com.tr/test-kartlari):
  - Önerilen kart: `4282209004348015`, son kullanma `08/27`, CVV `123`. OTP `147852`.
  - `5549600732695519` kartından kaçının; [anp] bu kartla sorun yaşadığını not ediyor.

## Ön koşullar
- Canlıda `PROVRFN` kullanıcısının bankadan ayrıca açtırılması gerekir ([mws] yorumu). Açılmazsa iptal ve iade çalışmaz.
- IP kaydı DOĞRULANAMADI.

## Bilinen tuzaklar ([anp] TEST-KARTLARI.md)
1. Test terminalinde iade ve iptal `05` kodu döndü. Gerçek davranış canlıda test edilmeli.
2. `0809` hatası alt üye işyeri (sub-merchant) tanımıyla ilgilidir.
3. Tutar kuruş cinsindendir. NestPay ve PayFor'dan farklıdır.
4. Hash'teki terminal ID 9 haneye doldurulur. XML'deki `ID` alanı ise 8 hanedir.
