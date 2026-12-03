# Yapı Kredi POSNET

Araştırma tarihi: 3 Aralık 2026. Kaynaklar:
- **[resmi]**: Yapı Kredi "POSNET 3D Secure" entegrasyon PDF'i v2.0.1.5 (yapikredipos.com.tr). PDF bu oturumda indirilemedi; adı ve sürümü WebSearch'ten alındı.
- **[mws]**: mewebstudio/pos (2026-10-25): `PosNetPos.php`, `PosNetCrypt.php`, `PosNetRequestDataMapper.php`, config
- **[anp]**: Voxyfy/anadolupay TEST-KARTLARI.md
- Destek adresi `posnet.support@yapikredi.com.tr`. WebSearch'ten alındı, DOĞRULANAMADI.

## Akış türü
- 3D Model (OOS). Kart bilgisi sunucudan Posnet'e gönderilir, şifrelenmiş `posnetData` alınır ve tarayıcı bankaya yönlendirilir ([mws]).
- [mws] 3D Pay ve Host modellerini desteklemiyor. DOĞRULANAMADI.
- Not: Albaraka'nın "PosNet V1" JSON sistemi farklıdır; `albaraka-posnet-v1.md` dosyasına bakın.

## Uç noktalar ([mws])
| Ortam | XML API | 3D yönlendirme |
|---|---|---|
| Canlı | `https://posnet.yapikredi.com.tr/PosnetWebService/XML` | `https://posnet.yapikredi.com.tr/3DSWebService/YKBPaymentService` |
| Test | `https://setmpos.ykb.com/PosnetWebService/XML` | `https://setmpos.ykb.com/3DSWebService/YKBPaymentService` |

## Kimlik bilgileri
- `mid`: üye işyeri no, 10 hane.
- `tid`: terminal no, 8 hane.
- `posnetId`.
- `ENCKEY`: 3D anahtarı.

## XML gönderimi
- `posnetRequest` XML'i `xmldata=` form alanının içinde POST edilir.
- `Content-Type: application/x-www-form-urlencoded`.
- Kodlama **ISO-8859-9** ([mws]).

## 3D akışı ([mws])
1. **oosRequestData**: Sunucu XML gönderir. Örnek:
   ```xml
   <posnetRequest><mid>…</mid><tid>…</tid>
     <oosRequestData><posnetid>…</posnetid><XID>{orderId 20 hane}</XID><amount>19990</amount><currencyCode>TL</currencyCode>
       <installment>00</installment><tranType>Sale</tranType><cardHolderName>…</cardHolderName><ccno>…</ccno><expDate>YYMM</expDate><cvc>…</cvc>
     </oosRequestData></posnetRequest>
   ```
   Yanıtta `oosRequestDataResponse/data1`, `data2` ve `sign` gelir.
2. **Tarayıcı formu**: `YKBPaymentService` adresine şu alanlar gönderilir: `mid`, `posnetID`, `posnetData`=data1, `posnetData2`=data2, `digest`=sign, `vftCode`, `merchantReturnURL`, `lang` (`tr`), `url`, `openANewWindow=0`.
3. **Callback**: `merchantReturnURL` adresine `MerchantPacket`, `BankPacket` ve `Sign` gelir.
4. **oosResolveMerchantData**: Sunucu `bankData`, `merchantData`, `sign` ve `mac` gönderir. Yanıtta `mdStatus`, `amount`, `xid` ve diğer alanlar gelir. Yanıttaki MAC doğrulanır.
5. **oosTranData**: Sunucu `bankData`, `wpAmount=0` ve `mac` ile provizyon alır.

## Hash / MAC ([mws] `PosNetCrypt`)
```
securityData = base64( SHA256( ENCKEY + ';' + terminalId ) )
mac (istek)  = base64( SHA256( xid + ';' + amount + ';' + currency + ';' + mid + ';' + securityData ) )
mac (yanıt)  = base64( SHA256( mdStatus + ';' + xid + ';' + amount + ';' + currency + ';' + mid + ';' + securityData ) )
```
- SHA256'nın ham ikili çıktısı base64'e çevrilir.

## Sorgu, iptal, iade ([mws])
- **İptal**: `<reverse><transaction>sale</transaction><hostLogKey>…</hostLogKey></reverse>` ya da `orderID` ile.
- **İade**: `<return><amount>…</amount><currencyCode>TL</currencyCode><hostLogKey|orderID>…</return>`.
- **Sorgu**: `<agreement><orderID>…</orderID></agreement>`.
- İade ve sorguda orderID 24 haneye doldurulur. 3D işlemlerinde `TDSC` öneki eklenir ([mws]).
- Yanıt alanları: `approved` (`1` başarılı, `0` başarısız, `2` daha önce onaylanmış), `respCode`, `respText`, `hostlogkey`, `authCode`.

## Taksit, para birimi, tutar ([mws])
| Konu | Değer |
|---|---|
| Taksit | Tek çekimde `00`; taksitte `02`–`12` (iki hane) |
| Para birimi | **Harf kodu**: `TL`, `US`, `EU` |
| Tutar | **Kuruş**, tam sayı |
| Son kullanma | `YYMM` |
| Sipariş no | Satışta 20 haneye sola sıfırla doldurulur; iade ve sorguda 24 hane ve `TDSC` öneki |

## Test bilgileri ([mws] örnekleri, [anp])
- Test işyeri: mid `6706598320`, tid `67005551`, posnetId `9644`.
- Test ENCKEY: `10,10,10,10,10,10,10,10`.
- Test kartı: `5400637500005263`, son kullanma `3012`, CVC `111`. DOĞRULANAMADI; [anp] IP kaydı olmadığı için deneyemedi.

## Ön koşullar
- **IP kaydı zorunlu.** Kayıtsız IP'den gelen istek `0148 UNAUTHORIZED` hatası alır ([anp]).
- Test ortamı için de IP kaydı gerekir. Kayıt `posnet.support@yapikredi.com.tr` adresinden istenir (WebSearch; DOĞRULANAMADI).

## Bilinen tuzaklar
- Kart verisi sunucudan geçer; PCI DSS kapsamı genişler.
- XML `xmldata` form alanının içinde gönderilir; ham gövde olarak gönderilmez.
- Para birimi harf kodudur, sayısal değildir.
- Order ID dolgu kuralları işlem tipine göre değişir.
