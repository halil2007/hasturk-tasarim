// Sipay adaptörü (Sipay Elektronik Para ve Ödeme Hizmetleri A.Ş.) — Markalı Ödeme Sayfası (/purchase/link).
// Akış: sunucu /api/token ile Bearer token alır → /purchase/link ile sipariş için Sipay ödeme bağlantısı oluşturur → müşteri Sipay
// sayfasına yönlendirilir (kart bilgisi Sipay'de girilir, sunucumuza gelmez) → Sipay müşteriyi return_url'e (/odeme/sonuc) döndürür →
// sunucu /api/checkstatus ile ödemeyi sorgular (fatura no = islemNo, tutar ve durum kontrol edilir). Tarayıcı alanlarına güvenilmez.
// Satış bildirimi (sale webhook) gelirse hash_key doğrulanır ve yine checkstatus ile teyit edilir.
// Sipay'in doğrudan kartlı 3D ucu (paySmart3D) burada kullanılmadı; ortak kod (_ccpayment.js) QNB Pay için onu da destekler.
// Kod QNB Pay ile ortaktır: src/tohumexpress/odeme/_ccpayment.js (algoritmalar, alan sıraları ve sözleşmeye ekler orada).
// Hash sürümü varsayılan v1 (link ve ortak sayfa sonuçları v1 döner); panelden v2 seçilebilir, v2 ile "hash uyuşmuyor" (68)
// alınırsa istek bir kez v1 ile tekrarlanır.
//
// Kaynak: apidocs.sipay.com.tr bu oturumdan açılamadı (ağ engeli); resmî Sipay PHP SDK'sı ve topluluk Node SDK'sı esas alındı.
// Ayrıntı: docs/odeme/sipay.md.
import { ccpaymentAdaptoru, hashKeyUret, hashKeyCoz, hashKeyV2, yanitHashDogru } from './_ccpayment.js';

export { hashKeyUret, hashKeyCoz, hashKeyV2, yanitHashDogru };

export default ccpaymentAdaptoru({
  kod: 'sipay',
  ad: 'Sipay',
  aciklama: 'Ödeme kuruluşu (Sipay Elektronik Para ve Ödeme Hizmetleri A.Ş.). Kart bilgisi Sipay’in ödeme sayfasında girilir; sonuç sunucudan Sipay’e sorgulanarak doğrulanır. '
    + 'Lisans notu: TCMB Ekim 2025’te Sipay’in bazı izinleri için kısmi durdurma kararı verdi; idare mahkemesi bu kararın yürütmesini durdurdu ve Sipay faaliyetine devam ediyor. Kullanmadan önce güncel durumu TCMB listesinden kontrol edin.',
  urlCanli: 'https://app.sipay.com.tr/ccpayment',
  urlTest: 'https://provisioning.sipay.com.tr/ccpayment', // DOKÜMANLA DOĞRULA: test adresi (topluluk paketi ve arama sonucundan; resmî SDK'da yok)
  hashSurumu: 'v1',
  baslatma: 'link',
  panelNotu: (u) => [
    'Merchant Key, App Key ve App Secret: Sipay Üye İşyeri Paneli › Ayarlar › Entegrasyon ve API.',
    'Satış bildirimi için Sipay panelinde Webhook (Satış) tanımı açıp adres olarak şunu yazın: ' + (u && u.bildirim ? u.bildirim : '/odeme/bildirim/sipay') + '; tanımda verdiğiniz anahtar adını buraya “Satış bildirimi anahtar adı” olarak girin.',
    'Dönüş adresi (/odeme/sonuc) her ödemede otomatik gönderilir.',
    'Hash sürümü “Varsayılan” bırakılırsa v1 kullanılır; Sipay hesabınız v2 (HMAC) istiyorsa “v2”yi seçin (hash hatasında bir kez v1 denenir).',
    'Test bilgileri Sipay’den istenir (pos.support@sipay.com.tr); test modunda provisioning.sipay.com.tr kullanılır.',
  ],
});
