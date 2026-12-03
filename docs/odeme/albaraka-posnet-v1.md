# Albaraka Türk: PosNet V1 (JSON)

Araştırma tarihi: 3 Aralık 2026. Kaynaklar:
- **[mws]**: mewebstudio/pos (2026-10-25): `PosNetV1Pos.php`, `PosNetV1PosCrypt.php`, `PosNetV1PosRequestDataMapper.php`, config
- **[anp]**: Voxyfy/anadolupay TEST-KARTLARI.md

> Kullanıcının listesinde Albaraka "PayFor" grubunda gösterilmiş. Albaraka **PayFor kullanmaz**; Yapı Kredi altyapılı PosNet V1 JSON API'sini kullanır ([mws] config `albaraka` → `PosNetV1Pos`).

## Resmî doküman
Herkese açık doküman bulunamadı. DOĞRULANAMADI.

## Akış türleri ([mws])
- 3D Model.
- 3D Host: `UseOOS=1` ile kart formu bankada.
- API: satış, iptal, iade ve sorgu.

## Uç noktalar ([mws])
| Ortam | API | 3D |
|---|---|---|
| Canlı | `https://epos.albarakaturk.com.tr/ALBMerchantService/MerchantJSONAPI.svc` | `https://epos.albarakaturk.com.tr/ALBSecurePaymentUI/SecureProcess/SecureVerification.aspx` |
| Test | `https://epostest.albarakaturk.com.tr/ALBMerchantService/MerchantJSONAPI.svc` | `https://epostest.albarakaturk.com.tr/ALBSecurePaymentUI/SecureProcess/SecureVerification.aspx` |

## Kimlik bilgileri
- `MerchantNo`, `TerminalNo`.
- `secret`: ENCKEY ([mws]).

## Hash / MAC ([mws] `PosNetV1PosCrypt`)
**3D formu**:
```
Mac = base64( SHA256( MerchantNo + TerminalNo + CardNo + Cvv + ExpiredDate + Amount + secret ) )
```
- 3D Host akışında (`UseOOS=1`) kart alanları boş string olur.
- Bu akışta `MacParams` değeri `MerchantNo:TerminalNo:Amount` olarak gönderilir.

**Yanıt**:
- `MacParams` alanında `:` ile ayrılmış alan adları gelir.
- Bu alanların değerleri birleştirilir ve sona `secret` eklenir.
- `base64(SHA256(...))` hesaplanıp `Mac` alanıyla karşılaştırılır.

**Ödeme (provizyon) MAC'i**:
```
base64( SHA256( MerchantNo + TerminalNo + SecureTransactionId + CavvData + Eci + MdStatus + secret ) )
```

## İstek gövdesi ([mws])
JSON gövdede şu alanlar bulunur:
- Genel: `ApiType: "JSON"`, `ApiVersion: "V100"`, `MerchantNo`, `TerminalNo`, `MAC`, `MACParams`;
- İşlem: `OrderId`, `Amount`, `CurrencyCode`, `InstallmentCount`.

`TransactionType` değerleri: `Sale`, `Auth`, `Capture`, `Reverse` (iptal), `Return` (iade), `TransactionInquiry` (sorgu).

İşlem tipine göre ayrı metotlar çağrılır. Örnek: `.../MerchantJSONAPI.svc/Sale`. Metot adları [mws]'de tanımlı.

## Taksit, para birimi, tutar ([mws])
| Konu | Değer |
|---|---|
| Para birimi | `TL` (harf kodu) |
| Tutar | Kuruş, tam sayı |
| OrderId | 20 karakter; 3D işlemlerinde `TDS_` öneki |
| Taksit | Tek çekimde `0`. DOĞRULANAMADI; [mws] eşlemesine göre. |

## Test ([anp])
- Kart: `4506347010299085`, son kullanma `09/26`, CVV `000`.
- 3D doğrulama kodu: `34020`.
- Test işyeri bilgileri herkese açık değil. DOĞRULANAMADI.

## Callback
- Tarayıcı POST'unda `MdStatus`, `SecureTransactionId`, `CavvData`, `Eci`, `Mac` ve `MacParams` gelir.
- `MdStatus` `1` olmalıdır.

## Tuzaklar
- PayFor ya da NestPay kodu bu bankada çalışmaz; ayrı bir adaptör gerekir.
- IP kaydı DOĞRULANAMADI.
