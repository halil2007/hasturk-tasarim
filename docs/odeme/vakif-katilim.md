# Vakıf Katılım Sanal POS (BOA)

Araştırma tarihi: 3 Aralık 2026. Kaynak:
- **[mws]**: mewebstudio/pos (2026-10-25): `VakifKatilimPos.php`, `KuveytPosCrypt.php` (ortak), `VakifKatilimPosRequestDataMapper.php`, config

> Kullanıcının listesinde Vakıf Katılım "PayFor" grubunda gösterilmiş. Bu doğru değil: Vakıf Katılım, Kuveyt Türk ile aynı **BOA** altyapısını kullanır ([mws]).

## Resmî doküman
Herkese açık değil. DOĞRULANAMADI.

## Akış türleri ([mws])
- **3D Model**: `ThreeDModelPayGate` → `ThreeDModelProvisionGate`.
- **3D Host**: ortak ödeme sayfası (`CommonPaymentPage`).
- **Non3D**: `Non3DPayGate`.

## Uç noktalar ([mws] pos_production)
- Temel adres: `https://boa.vakifkatilim.com.tr/VirtualPOS.Gateway/Home`. Bu adrese eklenen işlem yolları:
  - Ödeme: `ThreeDModelPayGate`, `ThreeDModelProvisionGate`, `Non3DPayGate`.
  - Ön provizyon: `PreAuthorizaten`, `PreAuthorizatenClose`. Bu yazım [mws]'de böyledir.
  - İptal ve iade: `SaleReversal`, `DrawBack`, `PartialDrawBack`.
  - Sorgu: `SelectOrderByMerchantOrderId`, `SelectOrder`.
- 3D Host: `https://boa.vakifkatilim.com.tr/VirtualPOS.Gateway/CommonPaymentPage/CommonPaymentPage`.
- Test ortamı: [mws] pos_test içinde Vakıf Katılım tanımı yok. DOĞRULANAMADI.

## Kimlik bilgileri
`MerchantId`, `CustomerId`, `UserName`, `Password`, `SubMerchantId` (gerekirse).

## Hash ([mws], Kuveyt ile aynı)
```
HashPassword = base64( SHA1( Password ) )
HashData = base64( SHA1( MerchantId + MerchantOrderId + Amount + OkUrl + FailUrl + UserName + HashPassword ) )
```
Kuveyt Türk'ten farkı: Vakıf Katılım'da `HashPassword` ayrı bir alan olarak da gönderilir ([mws]).

## İstek yapısı ([mws])
- Kök öğe: `VPosMessageContract`.
- `APIVersion`: `1.0.0`.
- Alanlar:
  - kimlik: `MerchantId`, `SubMerchantId`, `CustomerId`, `UserName`, `HashPassword`;
  - sipariş ve tutar: `MerchantOrderId`, `Amount`, `FECCurrencyCode` (`0949`);
  - işlem: `TransactionSecurity` (`3` = 3D, `5` = non-secure), `InstallmentCount`, `PaymentType`;
  - dönüş adresleri: `OkUrl`, `FailUrl`.

## 3D Host formu ([mws])
`CommonPaymentPage` adresine tarayıcıdan POST edilen alanlar:
- kimlik: `UserName`, `HashPassword`, `MerchantId`;
- sipariş: `MerchantOrderId`, `Amount`, `FECCurrencyCode=0949`;
- dönüş ve ödeme tipi: `OkUrl`, `FailUrl`, `PaymentType=1`.

## Callback
- Kuveyt Türk'e benzer: 3D Model akışında `AuthenticationResponse` gelir.
- Host akışında dönen alanlar DOĞRULANAMADI. Sonuç `SelectOrderByMerchantOrderId` ile doğrulanmalıdır.

## Tutar, para birimi, taksit ([mws])
- Tutar: kuruş, tam sayı.
- Para birimi: `0949`.
- Taksit: tek çekimde `0`.

## Test
Herkese açık test işyeri ya da test kartı bulunamadı. DOĞRULANAMADI.

## Tuzaklar
- [mws]'deki yol adı `PreAuthorizaten` şeklinde yazılmış. Yazım hatası gibi görünüyor ama banka uç noktası böyle olabilir. DOĞRULANAMADI.
- Kuveyt Türk ile kök XML adları farklıdır.
