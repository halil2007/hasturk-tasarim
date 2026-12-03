# Paynkolay: N Kolay Ödeme ve Elektronik Para Kuruluşu A.Ş.

Araştırma tarihi: 3 Aralık 2026.

Kaynaklar:
- **[ankapix]**: gitlab.com/Ankapix/sanalpos-entegrasyonlari (2026-11-23): `src/PaynkolayPos.php` (doküman yorumu ve kod), `config/sanalpos.php`
- **[resmi]**: `https://paynkolay.com.tr/entegrasyon/03-api-documentation.php`. [ankapix] bu sayfayı kaynak gösteriyor; sayfa bu oturumda açılmadı.
- **[tcmb]**: TCMB elektronik para kuruluşları listesi. N Kolay, no 852, "faaliyette".

Paynkolay, Aktif Bank grubuna aittir (WebSearch bilgisi; DOĞRULANAMADI).

## Akış türü ([ankapix])
- **3D form POST**: Kart ve kimlik alanları doğrudan Paynkolay geçidine `multipart/form-data` olarak POST edilir. Sonuç `successUrl` ya da `failUrl` adresine POST edilir.
- Ortak ödeme sayfası ayrıca var gibi görünüyor; DOĞRULANAMADI.

## Uç noktalar ([ankapix] config)
| Ortam | Ödeme / 3D | API kökü (iptal, iade, liste) |
|---|---|---|
| Canlı | `https://paynkolay.nkolayislem.com.tr/Vpos/v1/Payment` | `https://paynkolay.nkolayislem.com.tr/Vpos` |
| Test | `https://paynkolaytest.nkolayislem.com.tr/Vpos/v1/Payment` | `https://paynkolaytest.nkolayislem.com.tr/Vpos` |

API kökünün altındaki yollar:
- `/v1/CancelRefundPayment`: iptal ve iade.
- `/Payment/PaymentList`: liste ve sorgu.

## Kimlik bilgileri ([ankapix])
| Alan | Kullanım |
|---|---|
| `sx` | Satış için |
| `cancel_sx` / `refund_sx` | İptal ve iade için; satış `sx` değerinden farklıdır |
| `list_sx` | Liste ve sorgu için |
| `merchantSecretKey` | Hash anahtarı |
| `customerKey` | Kart saklama içindir. Normal ödemede **boş** gönderilir. |

## Hash ([ankapix])
Tüm hash'ler `base64( SHA512( alanlar '|' ile birleşik ) )` biçimindedir; SHA512'nin ham çıktısı kullanılır.
| İşlem | Alan sırası |
|---|---|
| Ödeme isteği (`hashDatav2`) | `sx` \| `clientRefCode` \| `amount` \| `successUrl` \| `failUrl` \| `rnd` \| `customerKey` \| `merchantSecretKey` |
| 3D yanıtı (`hashDataV2` ile karşılaştırılır) | `MERCHANT_NO` \| `REFERENCE_CODE` \| `AUTH_CODE` \| `RESPONSE_CODE` \| `USE_3D` \| `RND` \| `INSTALLMENT` \| `AUTHORIZATION_AMOUNT` \| `CURRENCY_CODE` \| `merchantSecretKey` |
| İptal ve iade | `sx` \| `referenceCode` \| `type` \| `amount` \| `trxDate` \| `merchantSecretKey` |
| Liste | `sx` \| `startDate` \| `endDate` \| `clientRefCode` \| `merchantSecretKey` |

**Tuzak:** Yanıtta dönen `RND`, istekteki değerden farklıdır (sunucu üretir). Doğrulamada her zaman dönen değeri kullanın.

## Ödeme alanları ([ankapix])
- **Kimlik ve sipariş**: `sx`, `clientRefCode` (sipariş no), `amount`.
- **Dönüş**: `successUrl`, `failUrl`.
- **Taksit**: `installmentNo`.
- **Kart**: `cardHolderName`, `month` (2 hane), `year`, `cvv`, `cardNumber`.
- **İşlem**: `transactionType=SALES`, `cardHolderIP`, `rnd`, `environment=API`, `currencyNumber`, `MerchantCustomerNo`.
- **3D ve imza**: `use3D`, `hashDatav2`.

## Başarı koşulu ([ankapix])
- 3D dönüşünde: `RESPONSE_CODE == 2` **ve** `AUTH_CODE` geçerli (boş, `0` ya da `00` değil).
- İptal, iade ve liste servislerinde: `responseCode == 2`.

## Doğrulanamayanlar
- Tutar biçimi (ondalık mı kuruş mu), para birimi kodu, test kartları ve test hesabı.
