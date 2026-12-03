# Kuveyt Türk Sanal POS (BOA)

Araştırma tarihi: 3 Aralık 2026. Kaynaklar:
- **[mws]**: mewebstudio/pos (2026-10-25): `KuveytPos.php`, `KuveytPosCrypt.php`, `KuveytPosRequestDataMapper.php`, config
- **[anp]**: Voxyfy/anadolupay TEST-KARTLARI.md
- **[omni]**: Omnipay Kuveyt Türk sürücüsü notları (WebSearch özeti). v3 KTPay JSON API'sinden söz ediyor; DOĞRULANAMADI.
- Destek: `sanalposdestek@kuveytturk.com.tr` (WebSearch).

## Resmî doküman
Herkese açık değil; işyerine banka tarafından veriliyor. DOĞRULANAMADI.

## Akış türleri ([mws])
- **3D Model**: kart sizde. İki adımlı akıştır: `ThreeDModelPayGate` → `ThreeDModelProvisionGate`.
- **Non3D**: `Non3DPayGate`.
- 3D Host ya da ortak ödeme sayfası Kuveyt'te [mws] tarafından desteklenmiyor. DOĞRULANAMADI.

## Uç noktalar ([mws])
| Ortam | 3D / Ödeme | Sorgu, iptal, iade (SOAP) |
|---|---|---|
| Canlı | `https://sanalpos.kuveytturk.com.tr/ServiceGateWay/Home/ThreeDModelPayGate`, `.../ThreeDModelProvisionGate`, `.../Non3DPayGate` | `https://boa.kuveytturk.com.tr/BOA.Integration.WCFService/BOA.Integration.VirtualPos/VirtualPosService.svc/Basic` |
| Test | `https://boatest.kuveytturk.com.tr/boa.virtualpos.services/Home/ThreeDModelPayGate` (diğerleri aynı yol düzeniyle) | `https://boatest.kuveytturk.com.tr/BOA.Integration.WCFService/BOA.Integration.VirtualPos/VirtualPosService.svc/Basic` |

[omni]: Yeni bir v3 "KTPay" JSON API'si var (`/KTPay/Payment`, `/KTPay/Provision`). DOĞRULANAMADI.

## Kimlik bilgileri
`MerchantId`, `CustomerId` (müşteri no), `UserName` (API kullanıcısı), `Password`.

## Hash ([mws] `KuveytPosCrypt`)
```
HashedPassword = base64( SHA1( Password ) )
HashData = base64( SHA1( MerchantId + MerchantOrderId + Amount + OkUrl + FailUrl + UserName + HashedPassword ) )
```
- SHA1'in ham ikili çıktısı kullanılır. Kodlama ISO-8859-9 ya da UTF-8 olabilir; [mws] varsayılanı DOĞRULANAMADI.
- Provizyon adımında hash'ten `OkUrl` ve `FailUrl` çıkarılır: `MerchantId + MerchantOrderId + Amount + UserName + HashedPassword` ([mws]).
- **Yanıt hash doğrulaması**: [mws] bunu uygulamıyor. DOĞRULANAMADI. Sonuç provizyon yanıtıyla kesinleşir.

## 1) ThreeDModelPayGate (XML POST, sunucudan) ([mws])
Kök öğe `KuveytTurkVPosMessage`, kodlama ISO-8859-1.
```xml
<KuveytTurkVPosMessage>
  <APIVersion>TDV2.0.0</APIVersion>
  <OkUrl>…</OkUrl><FailUrl>…</FailUrl><HashData>…</HashData>
  <MerchantId>496</MerchantId><CustomerId>400235</CustomerId><UserName>apiuser1</UserName>
  <CardNumber>…</CardNumber><CardExpireDateYear>29</CardExpireDateYear><CardExpireDateMonth>06</CardExpireDateMonth>
  <CardCVV2>…</CardCVV2><CardHolderName>…</CardHolderName><CardType>MasterCard</CardType>
  <TransactionType>Sale</TransactionType><InstallmentCount>0</InstallmentCount>
  <Amount>19990</Amount><DisplayAmount>19990</DisplayAmount><CurrencyCode>0949</CurrencyCode>
  <MerchantOrderId>…</MerchantOrderId><TransactionSecurity>3</TransactionSecurity>
  <DeviceData><DeviceChannel>02</DeviceChannel><ClientIP>…</ClientIP></DeviceData>
  <CardHolderData><BillAddrCity>…</BillAddrCity><BillAddrCountry>792</BillAddrCountry><BillAddrLine1>…</BillAddrLine1>
    <BillAddrPostCode>…</BillAddrPostCode><BillAddrState>…</BillAddrState><Email>…</Email>
    <MobilePhone><Cc>90</Cc><Subscriber>5xxxxxxxxx</Subscriber></MobilePhone></CardHolderData>
</KuveytTurkVPosMessage>
```
- `CardHolderData` ve `DeviceData` alanları 3DS 2.0 için zorunludur ([mws]).
- Yanıt bir **HTML** sayfasıdır. Bu HTML olduğu gibi tarayıcıya basılır; içinde ACS'ye otomatik POST eden form bulunur.

## 2) Callback
- `OkUrl` ya da `FailUrl` adresine `AuthenticationResponse` alanı POST edilir.
- Bu alan URL-encoded bir XML'dir ve kökü `VPosTransactionResponseContract`'tır.
- İçinden şu alanlar okunur: `ResponseCode` (`00`), `ResponseMessage`, `MD`, `MerchantOrderId`, `OrderId`, `HashData`, `VPosMessage/Amount`.

## 3) ThreeDModelProvisionGate ([mws])
- Aynı XML yapısıyla gönderilir; farklı olan alanlar şunlardır:
  - kart alanları yoktur;
  - `KuveytTurkVPosAdditionalData/AdditionalData` içinde `Key=MD` ve `Data={MD}` yer alır;
  - `HashData` provizyon formülüyle hesaplanır.
- Yanıtta `ResponseCode` `00` ise ödeme tamamdır.
- Diğer yanıt alanları: `ProvisionNumber`, `RRN`, `Stan`, `OrderId`.

## Sorgu, iptal, iade (SOAP, [mws])
`VirtualPosService.svc/Basic` servisinde şu metotlar var:
- `GetMerchantOrderDetail` (sorgu);
- `SaleReversal` (aynı gün iptal);
- `DrawBack` (iade);
- `PartialDrawBack` (kısmi iade).

Ortak alanlar: `MerchantId`, `CustomerId`, `UserName`, `HashData`, `MerchantOrderId`, `OrderId`, `RRN`, `Stan`, `ProvisionNumber`, `Amount`, `CurrencyCode`.

## Taksit, para birimi, tutar ([mws])
| Konu | Değer |
|---|---|
| Tutar | **Kuruş**, tam sayı (`Amount` ve `DisplayAmount`) |
| Para birimi | `0949` (4 hane, başta sıfır) |
| Taksit | Tek çekimde `0` |
| `TransactionSecurity` | `3` = 3D |

## Test ([mws] örnekleri, [anp])
- Test işyeri: MerchantId `496`, kullanıcı `apiuser1`, şifre `api123`, CustomerId `400235`.
- Kart: `5188961939192544`, son kullanma `06/29`, CVV `588`. 3D kodu `123456`.

## Tuzaklar
- İlk adımın yanıtı HTML'dir; JSON ya da XML gibi ayrıştırılmamalıdır.
- Callback'teki XML URL-encoded gelir; önce decode edilmelidir.
- Para birimi 4 hanedir: `0949`.
- Kuveyt Türk ile Vakıf Katılım aynı BOA altyapısını kullanır, ama alan adları farklıdır (`vakif-katilim.md`).
