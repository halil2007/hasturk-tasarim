# DenizBank InterVPOS (InterPos)

Araştırma tarihi: 3 Aralık 2026. Kaynaklar:
- **[mws]**: mewebstudio/pos (2026-10-25): `InterPos.php`, `InterPosCrypt.php`, `InterPosRequestDataMapper.php`, `InterPosResponseDataMapper.php`, config
- **[anp]**: Voxyfy/anadolupay README

## Resmî doküman
Herkese açık değil. DOĞRULANAMADI.

## Akış türleri ([mws])
`SecureType` değerleri: `3DModel`, `3DPay`, `3DHost`, `NonSecure`.

## Uç noktalar ([mws])
| Ortam | API ve 3D form | 3D Host |
|---|---|---|
| Canlı | `https://inter-vpos.com.tr/mpi/Default.aspx` | `https://inter-vpos.com.tr/mpi/3DHost.aspx` |
| Test | `https://test.inter-vpos.com.tr/mpi/Default.aspx` | `https://test.inter-vpos.com.tr/mpi/3DHost.aspx` |

## Kimlik bilgileri
`ShopCode`, `UserCode`, `UserPass`, `MerchantPass` (3D anahtarı).

## Hash ([mws] `InterPosCrypt`)
```
Hash = base64( SHA1( ShopCode + OrderId + PurchAmount + OkUrl + FailUrl + TxnType + InstallmentCount + Rnd + MerchantPass ) )
```
PayFor formülüyle aynıdır; tek farkı `MbrId` yerine `ShopCode` kullanılmasıdır.

**Yanıt doğrulama**:
1. `HASHPARAMS` alanında `:` ile ayrılmış alan adları gelir.
2. Bu alanların değerleri sırayla birleştirilir ve sona `MerchantPass` eklenir.
3. `base64(SHA1(...))` hesaplanıp `HASH` alanıyla karşılaştırılır.

## 3D form alanları ([mws])
- Kimlik ve akış: `ShopCode`, `TxnType` (`Auth` / `PreAuth`), `SecureType`.
- Sipariş: `PurchAmount`, `Currency` (`949`), `OrderId`, `InstallmentCount`.
- Dönüş ve güvenlik: `OkUrl`, `FailUrl`, `Rnd`, `Hash`, `Lang` (`tr`).
- Kart alanları (3D Pay ve 3D Model):
  - `CardType`: `0` Visa, `1` MasterCard, `2` Amex, `3` Troy;
  - `Pan`, `Expiry` (`my` biçimi, örnek `0130`), `Cvv2`.

## API ([mws])
- İstek `Default.aspx` adresine `application/x-www-form-urlencoded` ile POST edilir.
- Ortak alanlar: `UserCode`, `UserPass`, `ShopCode`, `SecureType=NonSecure`, `Lang`, `MOTO=0`.
- `TxnType` değerleri:
  - `Auth`: 3D Model sonrası provizyon. Ek alanlar: `MD`, `PayerTxnId`, `Eci`, `PayerAuthenticationCode`, `OrderId`, `PurchAmount`, `Currency`.
  - `Void`: iptal. `orgOrderId` gerekir.
  - `Refund`: iade. `orgOrderId` ve `PurchAmount` gerekir.
  - `StatusHistory`: sorgu. `orgOrderId` gerekir.
  - `PreAuth` / `PostAuth`.
- Yanıt `Alan=Değer;;` biçimindedir (XML değil).
- Önemli yanıt alanları: `ProcReturnCode` (`00`), `ErrorMessage`, `AuthCode`, `TransId`, `HostRefNum`.

## Callback
- Tarayıcı `OkUrl` ya da `FailUrl` adresine POST yapar.
- `mdStatus` değeri: [mws] `1`, `2`, `3` ve `4`'ü başarılı kabul ediyor.
- Diğer alanlar: `ProcReturnCode`, `HASH`, `HASHPARAMS`, `HASHPARAMSVAL`.

## Tutar, para birimi, taksit ([mws])
- Tutar: ondalıklı, doğal biçim (`199.9`).
- Para birimi: `949`.
- Taksit: tek çekimde `0`. DOĞRULANAMADI; [mws] eşlemesine göre.

## Test
- Test ortamı IP kaydı istiyor ([anp]).
- Herkese açık test işyeri bulunamadı. DOĞRULANAMADI.

## Tuzaklar
- Yanıt `;;` ayraçlı düz metindir; XML ya da JSON değildir.
- Test için önce bankadan IP izni alınmalıdır.
