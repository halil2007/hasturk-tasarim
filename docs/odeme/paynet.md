# Paynet (artık iyzico çatısında)

Araştırma tarihi: 3 Aralık 2026.

> ## DURUM: Ayrı kuruluş olarak sona erdi
> - **TCMB**: "Paynet Ödeme Hizmetleri A.Ş." faaliyet izni sona erenler listesinde. Tüzel kişiliği, İyzi Ödeme ve Elektronik Para Hizmetleri A.Ş. ile birleşme sonucu sona erdi.
>   - Kaynak: tcmb.gov.tr Ödeme Kuruluşları sayfası, 3 Aralık 2026'da okundu.
> - **Tarihler**: Ticaret sicilinde birleşme 31.12.2025. Resmî Gazete'de izin sona erme tebliği Ocak 2026.
> - **Hizmet**: Paynet hizmetleri 1 Ocak 2026'dan bu yana iyzico markası altında sürüyor.
> - Tarih ve hizmet bilgisinin kaynağı WebSearch: cnbce.com, forbes.com.tr, bloomberght.com.
> - **API'nin teknik olarak hâlâ çalıştığı ve yeni işyeri alındığı DOĞRULANAMADI.**
> - **Öneri:** Yeni entegrasyon için doğrudan iyzico kullanılmalı (`iyzico.md`).

Kaynaklar:
- **[lp]**: `github.com/enessvg/laravel-paynet` (resmî olmayan, 2026-09-07): `src/PaynetClient.php`, `src/DTOs/*`
- **[omni]**: `github.com/tcgunel/omnipay-paynet` (resmî olmayan, 2026-03-23)
- **[resmi]**: `https://doc.paynet.com.tr`. Bu oturumda ağ engeli var (ENOTFOUND); WebSearch özeti kullanıldı.

## Kayıt için teknik özet
| Konu | Değer | Kaynak |
|---|---|---|
| Canlı | `https://api.paynet.com.tr/` | [lp], [omni] |
| Test | `https://pts-api.paynet.com.tr/` | [lp], [omni] |
| Kimlik doğrulama | `Authorization: Basic {secret_key}` | [lp], [omni], [resmi] |
| Statik IP | Zorunlu | [resmi] WebSearch özeti |
| 3D başlatma | `POST v2/transaction/tds_initial`. Alanlar: `amount`, `reference_no`, `return_url`, `domain`, `pan`, `month`, `year`, `cvc`, `card_holder`, `instalment`, `ratio_code`, `add_commission`, `transaction_type` ve diğerleri. Yanıtta `session_id`, `token_id`, `post_url`, `html_content` gelir. | [lp] |
| 3D tamamlama | `POST v2/transaction/tds_charge` ile `{session_id, token_id, transaction_type}` | [lp] |
| Non3D | `POST v2/transaction/payment` | [lp] |
| Sorgu | `v1/transaction/check`, `v1/transaction/detail`, `v1/transaction/list` | [lp] |
| İade ve iptal | `v1/transaction/reversed_request` (talep), `v1/transaction/preauth_reversal`, `v1/transaction/capture_reversal` | [lp] |
| Taksit | `v1/ratio/Get` | [lp] |
| Callback hash'i | Yanıtta bir "hash" alanı var; hesaplanışı DOĞRULANAMADI | [resmi] |
| Tutar biçimi | DOĞRULANAMADI. [lp] DTO'larında `amount` sayı olarak geçiyor. | |
