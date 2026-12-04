# Paratika: Paratika Ödeme Hizmetleri A.Ş.

Araştırma tarihi: 3 Aralık 2026.

Kaynaklar:
- **[anp]**: Voxyfy/anadolupay `src/Gateways/Provider/ParatikaGateway.php` ve config. Bu kod şu kaynaklara dayanıyor:
  - `https://docs.paratika.com.tr`;
  - `https://entegrasyon.paratika.com.tr/paratika/api/v2/doc`;
  - resmî örnek kod `github.com/PaytenASEE/paratika-samples`.
- **[tcmb]**: TCMB ödeme kuruluşları listesi. Paratika "faaliyette" (3 Aralık 2026).

## Akış türleri ([anp])
Her akış bir oturum anahtarıyla başlar: `ACTION=SESSIONTOKEN`. Yanıtta `sessionToken` gelir.

| Model | Tarayıcı ne yapar |
|---|---|
| `3d_pay` | Kart verisiyle `POST {api}/post/sale3d/{sessionToken}`. 3D ve satışı Paratika yapar. |
| `3d` | `POST {api}/post/auth3d/{sessionToken}`. Dönüşte satış `ACTION=SALE` + `SESSIONTOKEN` ile tamamlanır. |
| `3d_host` (HPP) | `https://vpos.paratika.com.tr/payment/{sessionToken}` ortak ödeme sayfası. Yol yapısı DOĞRULANAMADI. |
| Non3D | `ACTION=SALE` ve kart bilgisi |

## Uç noktalar ([anp] config)
- **Canlı**: `https://vpos.paratika.com.tr/paratika/api/v2`
- **Test**: `https://test.paratika.com.tr/paratika/api/v2` (kodla aynı; [anp] config'teki `entegrasyon.paratika.com.tr` doküman sunucusudur, ödeme ucu değil. DOKÜMANLA DOĞRULA)
- Panelden girilebilen API adresi yalnız `*.paratika.com.tr` olabilir.
- İstekler `application/x-www-form-urlencoded` ile POST edilir.

## Kimlik doğrulama ([anp])
- İstek imzası yoktur.
- Her istekte şu alanlar gönderilir: `MERCHANT`, `MERCHANTUSER`, `MERCHANTPASSWORD`. Panelde bir "Merchant API User" oluşturulmalıdır.
- `secretKey` ayrı bir değerdir; yalnız 3D dönüş imzasını doğrulamak için kullanılır.

## SESSIONTOKEN alanları ([anp])
- **Oturum**: `ACTION=SESSIONTOKEN`, `SESSIONTYPE=PAYMENTSESSION`.
- **Sipariş**: `MERCHANTPAYMENTID` (sipariş no), `AMOUNT` (ondalıklı), `CURRENCY` (`TRY`), `RETURNURL`.
- **Müşteri**: `CUSTOMER` (müşteri id), `CUSTOMERNAME`, `CUSTOMEREMAIL`, `CUSTOMERPHONE`, `CUSTOMERIP`.
- **Sepet**: `ORDERITEMS` (JSON). Kalemde `code` ve `productCode` ikisi de gönderilir (hangisinin zorunlu olduğu DOKÜMANLA DOĞRULA).

Satış alanları: `ACTION=SALE` (ya da `PREAUTH`), `SESSIONTOKEN`, `CARDPAN`, `CARDEXPIRY` (`m.Y`), `CARDCVV`, `NAMEONCARD`, `INSTALLMENTS`.

## Callback doğrulama ([anp])
```
sdSha512 = hex( SHA512( merchantPaymentId + "|" + customerId + "|" + sessionToken + "|" + responseCode + "|" + random + "|" + secretKey ) )
```
- **Tuzak:** Dönüşte `SD_SHA512` alanı da gelir, ama dokümanda "Deprecated / Legacy – Do not use!" diye işaretli. Doğrulamada `sdSha512` alanını kullanın ([anp]).
- Başarı koşulu: `responseCode == "00"`.

## Sorgu, iptal, iade ([anp])
`ACTION` değerleriyle:
- `QUERYTRANSACTION`: `MERCHANTPAYMENTID` ile sorgu. Yanıt siparişe ait **tüm** işlemleri döndürür; ana işlem filtrelenmelidir.
- `VOID`: iptal.
- `REFUND`: iade; kısmi iade yapılabilir.
- `POSTAUTH`: ön provizyon kapama.
- `QUERYBIN`, `QUERYINSTALLMENT`: BIN ve taksit sorgusu.

## Biçimler
- Tutar: ondalıklı.
- Para birimi: `TRY` (alfabetik).
- Taksit: `INSTALLMENTS`, tek çekimde `1`. DOĞRULANAMADI.

## Test kartları ([anp]; kaynak docs.paratika.com.tr/test-kartlari)
- `4546711234567894` (Visa) ve `5401341234567891` (Mastercard).
- Son kullanma `12/2026`, CVV `000`.
- **Tuzak:** Bu tarih yakında geçecek. Güncel tablo kontrol edilmeli.
