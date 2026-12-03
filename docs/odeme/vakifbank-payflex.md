# VakıfBank VPOS (PayFlex V4 MPI + VPOS) ve Common Payment; Ziraat Bankası PayFlex

Araştırma tarihi: 3 Aralık 2026. Kaynaklar:
- **[resmi]**: VakıfBank sanal POS entegrasyon dokümanı v2.4. URL: `https://vbassets.vakifbank.com.tr/.../vakifbank-sanal-pos-entegrasyon-dokumani-2.4-versiyon.pdf` (yolun tamamı DOĞRULANAMADI; PDF indirilemedi). Sandbox portalı: `sanalpossandbox-test.vakifbank.com.tr`.
- **[mws]**: mewebstudio/pos (2026-10-25): `PayFlexV4Pos.php`, `PayFlexCPV4Pos.php`, `PayFlexCPV4Crypt.php`, ilgili RequestDataMapper sınıfları, config
- **[anp]**: Voxyfy/anadolupay README, TEST-KARTLARI.md, config (sandbox'ta ölçülmüş)
- **[innova]**: Ziraat PayFlex resmî dokümanı `https://sanalpos.innova.com.tr/ziraatbankasi`. WebSearch özeti; sayfa açılamadı.

## Akış türleri
- **PayFlex V4 (MPI + VPOS)**: 3D Model.
  - Kart sizin formunuzda toplanır.
  - Sunucu MPI Enrollment çağrısı yapar.
  - Tarayıcı ACS'ye yönlendirilir.
  - Callback'ten sonra provizyon VPOS XML ile alınır ([mws]).
- **Common Payment (CP) V4**: banka ortak ödeme sayfası (HPP). Kart bilgisi bankada girilir ([mws] `PayFlexCPV4Pos`).
- **3D'siz satış**: VPOS XML ile yapılır; banka izni gerekir.

## Uç noktalar
| Sistem | Canlı | Test | Kaynak |
|---|---|---|---|
| VakıfBank VPOS | `https://onlineodeme.vakifbank.com.tr:4443/VposService/v3/Vposreq.aspx` | **Yeni:** `https://apiportalprep.vakifbank.com.tr:8443/virtualPos/Vposreq` | [mws], [anp] |
| VakıfBank MPI | `https://3dsecure.vakifbank.com.tr:4443/MPIAPI/MPI_Enrollment.aspx` | **Yeni:** `https://inbound.apigatewaytest.vakifbank.com.tr:8443/threeDGateway/Enrollment` | [mws], [anp] |
| VakıfBank sorgu | `https://onlineodeme.vakifbank.com.tr:4443/UIService/Search.aspx` | `https://apiportalprep.vakifbank.com.tr:8443/virtualPos/Search` | [mws], [anp] |
| VakıfBank Common Payment | `https://cpweb.vakifbank.com.tr/CommonPayment/api` | `https://cptest.vakifbank.com.tr/CommonPayment/api` | [mws] |
| Ziraat PayFlex VPOS | `https://sanalpos.ziraatbank.com.tr/v4/v3/Vposreq.aspx` | `https://preprod.payflex.com.tr/Ziraatbank/VposWeb/v3/Vposreq.aspx` | [mws] |
| Ziraat PayFlex MPI | `https://mpi.ziraatbank.com.tr/Enrollment.aspx` | `https://preprod.payflex.com.tr/ZiraatBank/MpiWeb/Enrollment.aspx` | [mws], [anp] |
| Ziraat PayFlex sorgu | `https://sanalpos.ziraatbank.com.tr/v4/UIWebService/Search.aspx` | `https://preprod.payflex.com.tr/ZIRAATBANK/UIWebService/Search.aspx` | [mws] |

**Eski test uç noktaları**: `onlineodemetest.vakifbank.com.tr:4443` ve `3dsecuretest.vakifbank.com.tr:4443`.
- Bu adresler yanıltıcı bir `1008 Invalid money amount` hatası döndürüyor ([anp]).
- Yeni `apiportalprep` ve `apigatewaytest` adresleri kullanılmalı.

**Ziraat PayFlex Enrollment adı**: Resmî dokümanda dosya adı `Enrollment.aspx`'tir, `MPI_Enrollment.aspx` değil ([anp], [innova]).

## Kimlik bilgileri ([mws])
- `MerchantId`.
- `Password`: VPOS şifresi.
- `TerminalNo`: örnek `VP000123`.
- MPI tarafı için ayrıca `MerchantPassword`.
- **Tuzak:** MPI şifresi ile VPOS şifresi farklı olabilir ([anp]).
- Hash kullanılmaz; kimlik doğrulama şifreyle yapılır ([mws]).

## 1) MPI Enrollment (form POST, sunucudan) ([mws])
| Alan | Değer |
|---|---|
| `MerchantId`, `MerchantPassword` | Kimlik bilgisi |
| `MerchantType` | `0` standart, `2` alt bayi |
| `PurchaseAmount` | `x.xx` biçiminde |
| `VerifyEnrollmentRequestId` | Benzersiz istek no (sipariş no) |
| `Currency` | `949` |
| `SuccessUrl`, `FailureUrl` | Dönüş adresleri |
| `Pan` | Kart no |
| `ExpiryDate` | `YYMM` |
| `BrandName` | `100` Visa, `200` MasterCard, `300` Troy, `400` Amex |
| `InstallmentCount` | Yalnız taksitli satışta gönderilir |
| `SessionInfo` | İsteğe bağlı |

**Yanıt** (XML): `Message/VERes/Status` alanı `Y` olmalıdır. Aynı yanıttan `PaReq`, `TermUrl`, `MD` ve `ACSUrl` okunur.

**Yönlendirme**: Tarayıcı, `ACSUrl` adresine `PaReq`, `TermUrl` ve `MD` alanlarıyla otomatik POST yapar.

## 2) Callback
`SuccessUrl` ya da `FailureUrl` adresine şu alanlar gelir:
- `Status` (`Y`);
- `MerchantId`, `VerifyEnrollmentRequestId`, `PurchAmount`, `Xid`;
- `Eci`, `Cavv`, `ErrorCode`;
- `ExpiryDate`, `Pan` (maskeli) ([mws]).

Callback'te imza alanı yoktur ([mws]). Sonuç, sunucu tarafındaki provizyon yanıtıyla kesinleşir.

## 3) Provizyon (VPOS XML) ([mws])
İstek `prmstr=` form alanının içinde POST edilir.
```xml
<VposRequest>
  <MerchantId>…</MerchantId><Password>…</Password><TerminalNo>…</TerminalNo>
  <TransactionType>Sale</TransactionType><TransactionId>{benzersiz}</TransactionId>
  <CurrencyAmount>199.90</CurrencyAmount><CurrencyCode>949</CurrencyCode>
  <Pan>…</Pan><Cvv>…</Cvv><Expiry>YYYYMM</Expiry>
  <ECI>…</ECI><CAVV>…</CAVV><MpiTransactionId>{VerifyEnrollmentRequestId}</MpiTransactionId>
  <OrderId>…</OrderId><ClientIp>…</ClientIp><TransactionDeviceSource>0</TransactionDeviceSource>
  <NumberOfInstallments>…</NumberOfInstallments>
</VposRequest>
```
- **Tuzak:** Enrollment'ta son kullanma `YYMM`, provizyonda `YYYYMM` biçimindedir.
- Provizyonda kart verisi yeniden gönderilir. Kart verisi işyeri sunucusundan geçtiği için PCI kapsamı genişler.
- Yanıt alanları: `ResultCode` (`0000` başarılı), `ResultDetail`, `AuthCode`, `Rrn`, `TransactionId`.

## Sorgu, iptal, iade ([mws])
| İşlem | Nasıl yapılır |
|---|---|
| İptal | `TransactionType=Cancel` ve `ReferenceTransactionId` (orijinal TransactionId) |
| İade | `TransactionType=Refund`, `ReferenceTransactionId` ve `CurrencyAmount` |
| Sorgu | `Search.aspx` adresine `MerchantCriteria`, `TransactionCriteria` (`TransactionId` / `OrderId`) |

Sorgu isteğinin alan ayrıntısı DOĞRULANAMADI; [mws]'de kısmen uygulanmış.

## Common Payment (HPP) ([mws] `PayFlexCPV4Pos`, `PayFlexCPV4Crypt`)
1. **Kayıt**: `RegisterTransaction` çağrısı yapılır. Alanlar:
   - `HostMerchantId`, `MerchantPassword`, `HostTerminalId`;
   - `TransactionType=Sale`, `AmountCode=949`, `Amount`, `OrderID`;
   - `IsSecure=true`, `AllowNotEnrolledCard=false`;
   - `SuccessUrl`, `FailUrl`, `HashedData`, `InstallmentCount`.
2. **Hash**:
   ```
   HashedData = base64( SHA1( HostMerchantId + AmountCode + Amount + MerchantPassword + '' + 'VBank3DPay2014' ) )
   ```
   [mws]'de bu formülün üstünde "todo" notu var. Sabit tuz değeri DOĞRULANAMADI.
3. **Yönlendirme**: Yanıtta `CommonPaymentUrl` ve `PaymentToken` gelir. Tarayıcı `CommonPaymentUrl?Ptkn={PaymentToken}` adresine yönlendirilir.
4. **Sonuç**: Callback'ten sonra işlem `TransactionId` ve `PaymentToken` ile sorgulanır ([mws] `VposTransaction` sorgusu).

## Taksit, para birimi, tutar
| Konu | Değer |
|---|---|
| Tutar | `x.xx` (iki ondalık, nokta) |
| Para birimi | `949` |
| Taksit | Tek çekimde alan gönderilmez; taksitte sayı yazılır ([mws]) |

## Test bilgileri ([anp], kaynak `sanalpossandbox-test.vakifbank.com.tr`)
- Ortak test işyeri: MerchantId `000000000007955`, Password `123Ab456`, TerminalNo `VP000123`.
- Test kartları sandbox portalında listeleniyor. [anp] TEST-KARTLARI.md'de kart no ayrıntıları var.
- Ziraat PayFlex preprod ortamı çok yavaş: [anp] 46–62 saniye yanıt süresi ölçtü. Zaman aşımı en az 90 saniye olmalı.

## Ön koşullar
- IP kaydı gerekebilir. DOĞRULANAMADI.
- Sandbox için portalda kayıt gerekir ([anp]).

## Tuzaklar
1. Eski test URL'leri yanıltıcı `1008` hatası döndürür.
2. Son kullanma biçimi Enrollment'ta (`YYMM`) ve provizyonda (`YYYYMM`) farklıdır.
3. MPI ve VPOS şifreleri ayrıdır.
4. Callback'te imza yoktur; sonuca provizyon ya da sorgu yanıtıyla karar verilmelidir.
5. Ziraat Bankası'nın NestPay POS'u da vardır (`nestpay-est.md`). Hangisinin verildiği sözleşmede yazar.
