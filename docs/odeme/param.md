# Param (TurkPos / ParamPOS): Turk Elektronik Para A.Ş.

Araştırma tarihi: 3 Aralık 2026.

> ## DURUM: KULLANILAMAZ
> - **30.04.2026:** TCMB, Param'ın faaliyetlerini geçici olarak durdurdu.
> - **13.07.2026:** TMSF, Turk Elektronik Para A.Ş. ve grup şirketlerine 7145 sayılı Kanun Geçici 2. madde uyarınca kayyım oldu.
> - **ParamPOS hak edişleri parça parça ödeniyor:**
>   - 12.08.2026: 100.000 TL'ye kadar;
>   - 08.09.2026: 250.000 TL'ye kadar;
>   - 23.09.2026: hak edişin %8'i.
> - **Kaynaklar** (WebSearch özetleri):
>   - alomaliye.com, 24.07.2026, 05.08.2026 ve 23.09.2026 basın duyuruları;
>   - foreks.com, 23.09.2026;
>   - cnbce.com.
> - TCMB elektronik para kuruluşları listesinde "Turk Elektronik Para A.Ş. (827)" hâlâ görünüyor, ama yıldız (\*) dipnotuyla.
>   - Bazı hizmet kutucuklarında "ü" yerine "r" işareti var; sayfa bu işaretin anlamını açıklamıyor.
>   - Kaynak: tcmb.gov.tr Elektronik Para Kuruluşları sayfası, 3 Aralık 2026'da okundu.
> - Kasım 2026 durumu DOĞRULANAMADI.
> - **Öneri:** Yeni entegrasyon yapılmamalı. Aşağıdaki teknik bilgiler yalnız kayıt için tutuluyor.

Kaynaklar:
- **[mws]**: mewebstudio/pos (2026-10-25): `ParamPos.php`, `ParamPosCrypt.php`, `ParamPosRequestDataMapper.php`, config
- **[anp]**: Voxyfy/anadolupay README
- **[resmi]**: `https://dev.param.com.tr`. Bu oturumda açılamadı.

## Akış türleri ([mws])
- **3D Model**: `TP_WMD_UCD` → banka 3D → `TP_WMD_Pay`.
- **3D Pay**: `TP_WMD_UCD`; provizyonu Param alır.
- **3D Host (ortak ödeme)**: `TO_Pre_Encrypting_OOS` + yönlendirme.
- **Non3D**: `TP_WMD_UCD` ile `Islem_Guvenlik_Tip=NS`.

## Uç noktalar ([mws])
- **Canlı SOAP**: `https://posws.param.com.tr/turkpos.ws/service_turkpos_prod.asmx`
- **3D Host**: `https://pos.param.com.tr/Tahsilat/to.ws/Service_Odeme.asmx` ve `https://pos.param.com.tr/Tahsilat/Default.aspx`
- **Test**:
  - Eski `test-dmz.param.com.tr` adresi 404 döndürüyor.
  - Güncel test adresi `testposws.param.com.tr` ([anp]).
  - 3D Host testi `test-pos.param.com.tr` üzerinde.

## Kimlik bilgileri
SOAP isteklerinde `G` öğesi gönderilir: `{CLIENT_CODE, CLIENT_USERNAME, CLIENT_PASSWORD}`. Ayrıca bir `GUID` (işyeri anahtarı) kullanılır.

## Hash ([mws] `ParamPosCrypt`)
Metin ISO-8859-9'a çevrilir; SHA1'in ham çıktısı base64'e kodlanır.
```
Islem_Hash = base64( SHA1( CLIENT_CODE + GUID + Taksit + Islem_Tutar + Toplam_Tutar + Siparis_ID ) )
```
- 3D Pay akışında formüle `Hata_URL` ve `Basarili_URL` eklenir.

**Callback hash'leri**:
- 3D Model: `islemHash = base64(SHA1(islemGUID + md + mdStatus + orderId + GUID))`
- 3D Pay ve Host: `TURKPOS_RETVAL_Hash = base64(SHA1(CLIENT_CODE + GUID + Dekont_ID + Tahsilat_Tutari + Siparis_ID + Islem_ID))`

## Diğer metotlar ([mws])
- `TP_Islem_Iptal_Iade_Kismi2`: iptal ya da iade. `Durum` alanı `IPTAL` ya da `IADE` olur.
- `TP_Islem_Sorgulama4`: işlem sorgu.
- `TP_Ozel_Oran_SK_Liste`: taksit oranları.
- `BIN_SanalPos`: BIN sorgusu.

## Biçimler ([mws])
- **Para birimi**: `1000` TRY, `1001` USD, `1002` EUR.
- **Tutar**: ödemede virgül ayraçlı (`199,90`); iptal ve iadede nokta ayraçlı.
- **Taksit**: tek çekimde `1`.

## Ön koşul ve tuzaklar
IP beyaz listesi bir WAF ile uygulanıyor; kayıtsız IP'ler `403` alıyor ([anp]).
