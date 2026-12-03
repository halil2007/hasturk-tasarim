# Tosla İşim (Aköde Elektronik Para ve Ödeme Hizmetleri A.Ş., Akbank)

Araştırma tarihi: 3 Aralık 2026.

Kaynaklar:
- **[omni]**: `github.com/tcgunel/omnipay-tosla` (resmî olmayan, 2026-11-10): `src/Message/*`, `src/Models/ChargeRequestModel.php`, `src/Traits/PurchaseGettersSetters.php`
- **[mws]**: mewebstudio/pos (2026-10-25): `ToslaPos.php`
- **[anp]**: Voxyfy/anadolupay
- **[resmi]**: `https://tosla.com/isim-icin/gelistirici-merkezi`. [omni] README bu sayfanın bölümlerine bağlantı veriyor; sayfa bu oturumda açılmadı.
- **[tcmb]**: TCMB elektronik para kuruluşları listesi. "Aköde Elektronik Para ve Ödeme Hizmetleri A.Ş. (836)" faaliyette.

Tosla İşim'in Aköde markası olduğu ve Aköde'nin %100 Akbank iştiraki olduğu bilgisi WebSearch'ten alındı (ticimax.com).

## Akış türleri ([omni])
- **3D**: Sunucu `threeDPayment` çağrısı yapar ve `ThreeDSessionId` alır. Ardından tarayıcı iki yoldan biriyle 3D'ye gider:
  - `ProcessCardForm` adresine kart bilgisiyle form POST;
  - ya da `GET /threeDSecure/{ThreeDSessionId}` ortak ödeme sayfası.
- **Non3D**: `/Payment`.
- **Ortak ödeme sayfası**: `threeDPayment` ve `/threeDSecure/{id}` ile.

## Uç noktalar ([omni], [mws])
- **Canlı**: `https://entegrasyon.tosla.com/api/Payment`
- **Test**: `https://prepentegrasyon.tosla.com/api/Payment`

| Yol | Amaç |
|---|---|
| `/threeDPayment` | 3D oturumu açma |
| `/ProcessCardForm` | Kart formu POST'u |
| `/threeDSecure/{sessionId}` | Ortak ödeme sayfası |
| `/Payment` | Non3D ödeme |
| `/void` | İptal |
| `/refund` | İade |
| `/inquiry` | Sorgu |
| `/history` | İşlem listesi |
| `/GetCommissionAndInstallmentInfo` | Taksit ve komisyon bilgisi |
| `/GetInstallmentOptions` | Taksit seçenekleri |

## Kimlik bilgileri
`clientId`, `apiUser`, `apiPass`.

## İstek hash'i ([omni] `VoidRequest::hash`, `ChargeRequest`; [mws])
```
hash = base64( SHA512( apiPass + clientId + apiUser + rnd + timeSpan ) )   // ham SHA512 çıktısı
```
- `timeSpan`: `YmdHis` biçimi, **Europe/Istanbul** saatiyle. Başka saat dilimi `998` hatası verir ([anp]).
- `rnd`: rastgele sayı.

## Ödeme gövdesi ([omni] `ChargeRequestModel`)
- **Kimlik ve imza**: `clientId`, `apiUser`, `rnd`, `timeSpan`, `hash`.
- **Sipariş ve dönüş**: `callbackUrl`, `orderId`, `description`, `echo`, `extraParameters`.
- **Tutar**: `amount`, `currency` (`949`), `installmentCount`.
- **Komisyon**: `isCommission` (`0` ya da `1`). `1` gönderilirse `totalAmount` zorunludur ve değeri `GetInstallmentOptions` çıktısından alınır.
- **Kart**: `cardHolderName`, `cardNo`, `expireDate` (`my` biçimi), `cvv`.

## Callback doğrulama ([omni] `VerifyEnrolmentResponse::validateHash`)
1. `callbackUrl` adresine şu alanlar POST edilir: `OrderId`, `BankResponseCode`, `BankResponseMessage`, `MdStatus`, `Hash`, `HashParameters` ve diğerleri.
2. `HashParameters` virgülle ayrılmış alan adları listesidir. `OrderId` ve `BankResponseCode` bu listede bulunmak zorundadır.
3. Hash şöyle hesaplanır:
   ```
   beklenen = base64( SHA512( apiPass + değer(HashParameters[0]) + değer(HashParameters[1]) + ... ) )
   ```
   `apiPass` başa eklenir; ayraç kullanılmaz.
4. Ödeme başarılı sayılır: `BankResponseCode == "00"` ve hash geçerli.

> **Not:** Bu formülde gizli anahtar başa eklenir ([omni]). Önceki not "sona" diyordu; kod incelemesi "başa" olduğunu gösterdi.

## Biçimler
| Konu | Değer | Kaynak |
|---|---|---|
| Tutar | **Kuruş**, tam sayı. Model yorumu: "son iki hane kuruştur. 1522 = 15 TL 22 Kuruş" | [omni] |
| Para birimi | `949` (sayı) | [omni] |
| Taksit | Tek çekimde `0` | [omni] |

## Test ([mws] örnekleri; kaynak tosla.com geliştirici merkezi)
Herkese açık test hesabı:
- ClientId: `1000000494`
- apiUser: `POS_ENT_Test_001`
- apiPass: `POS_ENT_Test_001!*!*`

Test kartları DOĞRULANAMADI.

## Tuzaklar
- Saat dilimi `Europe/Istanbul` olmalı; aksi halde `998` hatası alınır.
- Komisyon müşteriye yansıtılıyorsa `totalAmount` gönderilmesi zorunludur.
