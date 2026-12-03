# Moka United: Moka United Ödeme Hizmetleri ve Elektronik Para Kuruluşu A.Ş.

Araştırma tarihi: 3 Aralık 2026.

Kaynaklar:
- **[resmi]**: `https://developer.mokaunited.com`. Bu oturumda ağ engeli var (ENOTFOUND); WebSearch özetleri kullanıldı.
- **[mws]**: mewebstudio/pos (2026-10-25)
- **[anp]**: Voxyfy/anadolupay (MokaGateway, TEST-KARTLARI.md)
- **[ankapix]**: gitlab.com/Ankapix/sanalpos-entegrasyonlari config (2026-11-23)
- **[tcmb]**: TCMB elektronik para kuruluşları listesi, 3 Aralık 2026'da okundu

## Lisans
- TCMB listesinde faaliyette: no 825 [tcmb].
- Dipnot: Birleşik Ödeme ile Moka Ödeme birleşti. Eski "Moka Ödeme ve Elektronik Para Kuruluşu A.Ş." birleşmeyle sona erdi [tcmb].
- Sahibi İş Bankası (WebSearch; DOĞRULANAMADI).

## Akış türleri
- **3D**: `DoDirectPaymentThreeD`. Kart formu sizde; yanıtta 3D yönlendirme URL'i gelir.
- **Non3D**: `DoDirectPayment`.
- Ortak ödeme sayfası ya da link: [resmi] dokümanda var gibi görünüyor; uç noktası DOĞRULANAMADI.

## Uç noktalar ([anp], [ankapix])
- **Canlı**: `https://service.mokaunited.com`
- **Test**: `https://service.refmokaunited.com`

| Yol | Amaç |
|---|---|
| `/PaymentDealer/DoDirectPaymentThreeD` | 3D ödeme |
| `/PaymentDealer/DoDirectPayment` | Non3D ödeme |
| `/PaymentDealer/DoVoid` | İptal |
| `/PaymentDealer/DoCreateRefundRequest` | İade talebi |
| `/PaymentDealer/DoCapture` | Ön provizyon kapama |
| `/PaymentDealer/GetDealerPaymentTrxDetailList` | Sorgu |
| `/PaymentDealer/GetBankCardInformation` | BIN sorgusu |

Yolların tam listesi [anp]'dan alındı.

## Kimlik doğrulama ([anp], [mws])
Her istek iki bölümden oluşan bir JSON'dur:
```json
{
  "PaymentDealerAuthentication": { "DealerCode": "...", "Username": "...", "Password": "...", "CheckKey": "..." },
  "PaymentDealerRequest": { ... }
}
```
```
CheckKey = hex( SHA256( DealerCode + "MK" + Username + "PD" + Password ) )
```

## DoDirectPaymentThreeD alanları ([anp])
- **Kart**: `CardHolderFullName`, `CardNumber`, `ExpMonth`, `ExpYear` (4 hane), `CvcNumber`.
- **Tutar**: `Amount` (ondalıklı sayı, ör. `199.9`), `Currency` (`TL` / `USD` / `EUR`), `InstallmentNumber` (tek çekimde `0` ya da `1`; taksitte `2`–`12`).
- **İstemci ve sipariş**: `ClientIP`, `OtherTrxCode` (sizin sipariş no'nuz).
- **Bayraklar**: `IsPoolPayment` (`0`), `IsPreAuth` (`0`), `IsTokenized` (`0`), `ReturnHash` (`1`).
- **Yönlendirme**: `Software`, `RedirectUrl`, `RedirectType` (`0`).
- **Müşteri**: `BuyerInformation{BuyerFullName, BuyerEmail, BuyerGsmNumber, BuyerAddress}`.

**Yanıt**: `Data.Url` (3D sayfası) ve `Data.CodeForHash` gelir. **CodeForHash değerini saklayın.**

## Callback ([anp])
- `RedirectUrl` adresine şu alanlar POST edilir: `hashValue`, `OtherTrxCode`, `trxCode`, `resultCode`, `resultMessage`.
- Doğrulama:
```
başarılı:   hashValue == hex( SHA256( UPPER(CodeForHash) + "T" ) )
başarısız:  hashValue == hex( SHA256( UPPER(CodeForHash) + "F" ) )
```
- Başarılı işlemde `resultCode` boştur.
- Dönen `trxCode` saklanmalıdır; iptal ve iade bu kodla yapılır.
- Ayrıca panelden tanımlanan bir webhook vardır. Webhook'a **düz "OK"** ile yanıt verilmelidir ([anp]).

## İptal ve iade ([anp])
- **İptal (DoVoid)**: `VirtualPosOrderId` (trxCode) ya da `OtherTrxCode` ile yapılır. `VoidRefundReason` `2` gönderilir.
  - Yalnız **aynı gün saat 22:00'ye kadar** yapılabilir.
- **İade (DoCreateRefundRequest)**: Bu yalnız bir iade **talebi**dir; onay süreci Moka'dadır. Kısmi iade `Amount` ile yapılır.

## Biçimler
| Konu | Değer |
|---|---|
| Tutar | Ondalıklı sayı (kuruş değil) |
| Para birimi | `TL` (`TRY` değil) |
| Taksit | Tek çekimde `0` |

## Test ([anp] TEST-KARTLARI.md; kaynak developer.mokaunited.com test-kartlari)
- Kartlar: `5406681122223338` (İş), `5127541122223332` (Akbank), `5136621122223331` (Ziraat).
- Son kullanma `12/2030`, CVC `000`.
- Test bayi hesabı Moka'dan istenir. DOĞRULANAMADI.

## Tuzaklar ([anp])
- `VirtualPosNotAvailable` hatası, bayiye sanal POS tanımlanmadığı anlamına gelir.
- `GetBankCardInformation` isteğinde sarmalayıcı öğe adı `BankCardInformationRequest` olmalıdır.
- CodeForHash saklanmazsa callback doğrulanamaz.
