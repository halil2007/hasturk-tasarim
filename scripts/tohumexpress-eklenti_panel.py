# Ayarlar › Eklentiler (EKLENTI_PANEL): tek sayfa, aşağı doğru bölümler —
#  Web izleme ve analiz araçları (Meta Pixel, Conversions API, GA4, GA4 Measurement Protocol, Tag Manager, TikTok Pixel, Google raporları),
#  Arama motorları (Search Console, Bing, Yandex doğrulama, IndexNow), Ürün katalog bağlantıları (Google Merchant, Meta Ticaret Yöneticisi),
#  Scriptler (kendi kodunuz: yer, sayfalar, aç/kapa) ve Dosyalar (kök dizine doğrulama/push dosyası).
# Her araç bir kart: simge, ad, kısa açıklama, bağlıysa değer rozeti, "Bağla" ya da ⋮ (Düzenle / Bağlantıyı kes); bağlama formu kartın içinde açılır.
# Veri kendi modülünde kalır: /measurement, /seo/dogrulama, /seo/indexnow, /google/ayar; scriptler ve dosyalar /extensions.
# Ayarlar ana sayfasında "Analiz ve izleme kodları", "Ölçüm ve reklam", "Ürün katalogları" kartlarının yerine tek "Eklentiler" kartı.
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'EKLENTI_PANEL' in s:
    print('zaten'); raise SystemExit

SEC = """<section id="v-eklentiler"><!-- EKLENTI_PANEL --><div class="k2Ust"><a href="#ayarlar" class="g" aria-label="Geri">←</a><span class="y"><a href="#ayarlar">Ayarlar</a> › <b>Eklentiler</b></span></div><div id="ekM" class="kMsj"></div>
 <nav class="ekNav" id="ekNav"><a href="#" data-b="ekIz">İzleme ve analiz</a><a href="#" data-b="ekAr">Arama motorları</a><a href="#" data-b="ekKt">Ürün katalogları</a><a href="#" data-b="ekSc">Scriptler</a><a href="#" data-b="ekDs">Dosyalar</a></nav>
 <div class="card ekB" id="ekIz"><div class="ekBh"><h3>Web izleme ve analiz araçları</h3><p>Kodlar sitedeki her sayfaya eklenir ve yalnız çerezleri reddetmemiş ziyaretçide çalışır. Ürün görüntüleme, sepete ekleme, ödemeye geçme ve satın alma olayları bağlı araçlara aynı anda gider.</p></div><div class="ekL" id="ekIzL"><p class="kN">Yükleniyor…</p></div></div>
 <div class="card ekB" id="ekAr"><div class="ekBh"><h3>Arama motorları</h3><p>Site sahipliğini doğrulayın; değişen sayfalar IndexNow ile Bing ve Yandex'e anında bildirilir. Doğrulamayı dosyayla yapmak isterseniz dosyayı aşağıdaki “Dosyalar” bölümünden yükleyin.</p></div><div class="ekL" id="ekArL"></div></div>
 <div class="card ekB" id="ekKt"><div class="ekBh"><h3>Ürün katalog bağlantıları</h3><p>Ürün akışı her istekte güncel katalogdan üretilir: yayındaki ürünler, her seçenek ayrı satır, fiyat, indirimli fiyat, stok, görseller ve barkod. Biyosidal ürünler reklam politikası nedeniyle akışa girmez.</p></div><div class="ekL" id="ekKtL"></div></div>
 <div class="card ekB" id="ekSc"><div class="ekBh ekBh2"><div><h3>Scriptler</h3><p>Canlı destek, ısı haritası, yorum aracı gibi üçüncü taraf kodlarını sağlayıcının verdiği haliyle yapıştırın. Kod sitenin tüm ziyaretçilerinde çalışır; yalnız güvendiğiniz sağlayıcıların kodunu ekleyin.</p></div><button type="button" class="btn" id="ekScE">+ Script ekle</button></div><div id="ekScF" hidden></div><div class="ekL" id="ekScL"></div></div>
 <div class="card ekB" id="ekDs"><div class="ekBh ekBh2"><div><h3>Dosyalar</h3><p>Sitenin kök dizinine eklenen dosyalar: arama motoru doğrulama dosyası (google…html, yandex_….html, BingSiteAuth.xml), push bildirim servis dosyası, ads.txt gibi. Dosya <code>alanadi/dosya-adi</code> adresinden yayınlanır.</p></div><button type="button" class="btn" id="ekDsE">+ Dosya ekle</button></div><div id="ekDsF" hidden></div><div class="ekL" id="ekDsL"></div></div>
</section>
"""
a = '<section id="v-on-siparis">'
assert s.count(a) == 1
s = s.replace(a, SEC + a, 1)
a = 'const BASLIK = { '
assert a in s
s = s.replace(a, "const BASLIK = { eklentiler: 'Eklentiler', ", 1)

CSS = """<style>/* EKLENTI_PANEL */
#v-eklentiler .ekNav{display:flex;gap:6px;flex-wrap:nowrap;overflow-x:auto;margin:0 0 14px;padding:2px}
#v-eklentiler .ekNav a{flex:none;border:1px solid var(--line);background:#fff;border-radius:999px;padding:7px 14px;font-size:13.5px;font-weight:600;color:#334155;text-decoration:none}
#v-eklentiler .ekNav a:hover{border-color:#94a3b8}
.ekB{padding:0!important;margin-bottom:16px;overflow:hidden;scroll-margin-top:90px}.ekBh{padding:18px 20px 14px;border-bottom:1px solid var(--line)}.ekBh h3{margin:0 0 4px;font-size:17px}.ekBh p{margin:0;color:var(--muted);font-size:13.5px;line-height:1.5}
.ekBh2{display:flex;gap:14px;align-items:flex-start;justify-content:space-between}.ekBh2 .btn{flex:none}
.ekL{padding:14px 16px;display:grid;gap:10px}
.ekK{border:1px solid var(--line);border-radius:14px;background:#fff;padding:14px 16px}.ekK.ac{border-color:#93c5fd;box-shadow:0 0 0 3px rgba(37,99,235,.08)}
.ekKu{display:grid;grid-template-columns:36px minmax(0,1fr) auto;gap:12px;align-items:start}
.ekI{width:36px;height:36px;border-radius:10px;display:grid;place-items:center;background:#f8fafc;border:1px solid var(--line)}.ekI svg{width:20px;height:20px}
.ekT{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:0 0 3px}.ekT b{font-size:14.5px}.ekT .bd{font-size:12px;font-weight:600;border-radius:7px;padding:2px 8px;background:#ecfdf5;border:1px solid #a7f3d0;color:#047857;max-width:320px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:ui-monospace,Menlo,Consolas,monospace}
.ekT .bd.y{background:#fffbeb;border-color:#fde68a;color:#92400e;font-family:inherit}
.ekT .yd{width:20px;height:20px;border-radius:50%;border:1px solid var(--line);background:#fff;color:#64748b;font-size:12px;font-weight:700;cursor:pointer;line-height:1;padding:0}
.ekA{margin:0;color:#475569;font-size:13.5px;line-height:1.5}.ekH{margin:8px 0 0;padding:10px 12px;background:#f8fafc;border-radius:10px;font-size:13px;color:#334155;line-height:1.55}
.ekS{display:flex;gap:6px;align-items:center;position:relative}.ekS .btn{height:36px}.ekS .btn.pri{min-width:76px}
.ekD{width:34px;height:34px;border:1px solid var(--line);border-radius:9px;background:#fff;cursor:pointer;font-size:18px;line-height:1;color:#475569}
.ekMn{position:absolute;right:0;top:40px;background:#fff;border:1px solid var(--line);border-radius:12px;box-shadow:0 12px 30px -12px rgba(15,23,42,.3);z-index:20;min-width:180px;padding:6px;display:grid}
.ekMn button{border:0;background:none;text-align:left;padding:9px 10px;border-radius:8px;font:inherit;font-size:14px;cursor:pointer}.ekMn button:hover{background:#f1f5f9}.ekMn button.r{color:var(--red)}
.ekF{margin:12px 0 0 48px;padding:14px;border:1px dashed #cbd5e1;border-radius:12px;background:#fbfdff;display:grid;gap:10px}
.ekF ol{margin:0;padding-left:18px;font-size:13px;color:#475569;line-height:1.6}.ekF label{display:grid;gap:5px;font-size:13px;font-weight:600}
.ekF input,.ekF textarea,.ekF select{border:1px solid var(--line);border-radius:10px;padding:10px 12px;font:inherit;font-size:14px;background:#fff;width:100%;box-sizing:border-box;min-width:0}
.ekF textarea{min-height:120px;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12.5px}.ekF .al{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.ekF .h{font-size:12.5px;color:var(--muted);font-weight:400}
.ekCk{display:flex;flex-wrap:wrap;gap:6px}.ekCk label{display:inline-flex;gap:6px;align-items:center;border:1px solid var(--line);border-radius:999px;padding:5px 10px;font-weight:500;cursor:pointer}.ekCk input{width:auto}
.ekUy{font-size:12.5px;color:#92400e;background:#fffbeb;border:1px solid #fde68a;border-radius:9px;padding:8px 10px}
.ekKt code{display:block;margin-top:6px;font-size:12.5px;word-break:break-all;color:#1e293b;background:#f8fafc;border:1px solid var(--line);border-radius:8px;padding:6px 8px}
.ekR{display:grid;grid-template-columns:32px minmax(0,1fr) auto;gap:12px;align-items:center;border:1px solid var(--line);border-radius:12px;padding:10px 14px;background:#fff}
.ekR .ekI{width:32px;height:32px}.ekR b{font-size:14px;display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ekR small{color:var(--muted);font-size:12.5px}
.ekR .ekS label.kSw{margin:0;padding:0;border:0}
.ekBos{margin:0;color:var(--muted);font-size:13.5px;padding:6px 2px}
@media (max-width:700px){.ekKu{grid-template-columns:32px minmax(0,1fr)}.ekKu>.ekS{grid-column:1/-1;justify-content:flex-end}.ekF{margin-left:0}.ekBh2{flex-direction:column}.ekT .bd{max-width:100%}.ekL{padding:12px 10px}}
</style></head>"""
s = s.replace('</head>', CSS, 1)

JS = r"""
// ---------- EKLENTI_PANEL ----------
(function () {
  const $e = (x) => document.getElementById(x); if (!$e('v-eklentiler')) return;
  const SV = (d, c) => `<svg viewBox="0 0 24 24" fill="none" stroke="${c || 'currentColor'}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const IK = {
    meta: SV('<path d="M3 15c0-4 2-8 4.5-8 3.5 0 5.5 10 9 10 2 0 3.5-2 3.5-5s-1.5-5-3.5-5c-3.5 0-5.5 10-9 10C5 17 3 16.5 3 15z"/>', '#0866ff'),
    ga: SV('<path d="M6 20v-6M12 20V8M18 20V4"/>', '#e37400'),
    gtm: SV('<path d="m12 3 9 9-9 9-9-9z"/><path d="m12 8 4 4-4 4-4-4z"/>', '#2563eb'),
    tiktok: SV('<path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5"/><path d="M14 3c.5 2.5 2.5 4 5 4"/>', '#111827'),
    rapor: SV('<path d="M3 3v18h18"/><path d="m7 14 4-4 3 3 5-6"/>', '#16a34a'),
    google: SV('<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.4-4.4"/>', '#4285f4'),
    bing: SV('<path d="M7 3v15l5 3 6-4-5-3-2 1V5z"/>', '#0f766e'),
    yandex: SV('<path d="M13.5 4h-2a4 4 0 0 0 0 8h2M13.5 4v16M11.5 12 7 20"/>', '#dc2626'),
    indexnow: SV('<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>', '#7c3aed'),
    merchant: SV('<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/>', '#4285f4'),
    katalog: SV('<path d="M6 7h12l-1 13H7z"/><path d="M9 7a3 3 0 0 1 6 0"/>', '#0866ff'),
    kod: SV('<path d="m8 8-4 4 4 4M16 8l4 4-4 4"/>', '#475569'),
    dosya: SV('<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/>', '#475569'),
  };
  const msj = (t, h) => { const m = $e('ekM'); m.innerHTML = t ? `<span style="color:${h ? 'var(--red)' : 'var(--g)'}">${esc(t)}</span>` : ''; if (t) m.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };
  const iki = (b, f) => { if (!b.dataset.on) { b.dataset.on = 1; b.dataset.e = b.textContent; b.textContent = 'Emin misiniz? Tekrar basın'; setTimeout(() => { if (b.isConnected) { delete b.dataset.on; b.textContent = b.dataset.e; } }, 4000); return; } f(); };
  const maske = (x) => x ? String(x).slice(0, 6) + '••••' : '';
  let D = null;
  // ---- Kart tanımları: değer okuma, form alanları, kayıt ----
  const OL = (k) => (D.olcum || {})[k] || '';
  const olcumKaydet = (v) => sipApi('/measurement', 'PUT', v);
  const dogKaydet = async (k, val) => { const d = { google: (D.dogrulama || {}).google || '', bing: (D.dogrulama || {}).bing || '', yandex: (D.dogrulama || {}).yandex || '' }; d[k] = val; return sipApi('/seo/dogrulama', 'PUT', d); };
  const KART = {
    meta_pixel: { b: 'ekIzL', ik: 'meta', ad: 'Meta Pixel', ac: 'Facebook ve Instagram reklamlarınızın dönüşümlerini ölçün, yeniden pazarlama kitleleri oluşturun.', deger: () => OL('meta_pixel'),
      yardim: 'Tarayıcıdan ürün görüntüleme, sepete ekleme, ödemeye geçme ve satın alma olaylarını gönderir.',
      adim: ['Meta Olay Yöneticisi’ni açın (business.facebook.com/events_manager).', 'Veri kaynakları › Pikselinizi seçin; yoksa “Bağla” ile yeni bir piksel oluşturun.', 'Pikselin adının altındaki 15-16 haneli kimliği kopyalayıp buraya yapıştırın.'],
      alan: [['meta_pixel', 'Pixel kimliği', 'ör. 1234567890123456', /^\d{6,20}$/, 'Pixel kimliği yalnız rakamlardan oluşur.']], kaydet: (v) => olcumKaydet(v), kes: () => olcumKaydet({ meta_pixel: '' }) },
    meta_token: { b: 'ekIzL', ik: 'meta', ad: 'Meta Conversions API', ac: 'Satışları sunucudan Meta’ya iletin; reklam engelleyici ve tarayıcı kısıtlarından etkilenmez, çift sayılmaz.', deger: () => D.olcum.meta_token_var ? 'Anahtar kayıtlı' : '', gizli: 1,
      yardim: 'Satın alma olayı tarayıcıdakiyle aynı kimliği taşır, Meta ikisini tek olay sayar. E-posta ve telefon yalnız SHA-256 ile şifrelenmiş gider. Önce Meta Pixel bağlı olmalı.',
      adim: ['Olay Yöneticisi › Pikseliniz › Ayarlar sekmesine gidin.', '“Conversions API” bölümünde “Erişim anahtarı oluştur”a basın.', 'Oluşan anahtarı kopyalayıp buraya yapıştırın. Kaydettikten sonra anahtar bir daha gösterilmez.'],
      alan: [['meta_token', 'Erişim anahtarı', 'EAA… ile başlayan uzun anahtar', /^[A-Za-z0-9_-]{40,600}$/, 'Erişim anahtarı geçersiz görünüyor.'], ['meta_test', 'Test olay kodu (isteğe bağlı)', 'TEST12345', /^(TEST\w{1,20})?$/i, 'Test olay kodu TEST ile başlar.']],
      ek: () => '<button type="button" class="btn" data-x="test">Test satışı gönder</button>', kaydet: (v) => olcumKaydet(v), kes: () => olcumKaydet({ meta_token: null }) },
    ga4: { b: 'ekIzL', ik: 'ga', ad: 'Google Analytics 4 ölçüm kimliği', ac: 'Trafik ve e-ticaret dönüşümlerinizi GA4’te izleyin: görüntüleme, sepete ekleme, ödeme ve satın alma.', deger: () => OL('ga4'),
      yardim: 'Google Tag Manager kullanıyorsanız GA4’ü Tag Manager içinden de kurabilirsiniz; ikisini birden kurarsanız olaylar çift sayılabilir.',
      adim: ['analytics.google.com › Yönetici › Veri akışları’nı açın.', 'Web akışınızı seçin (yoksa sitenizin adresiyle oluşturun).', 'Sağ üstteki “Ölçüm kimliği”ni (G-XXXXXXXXXX) kopyalayıp buraya yapıştırın.'],
      alan: [['ga4', 'Ölçüm kimliği', 'G-XXXXXXXXXX', /^G-[A-Z0-9]{4,15}$/i, 'Ölçüm kimliği G- ile başlar (ör. G-AB12CD34EF).']], kaydet: (v) => olcumKaydet(v), kes: () => olcumKaydet({ ga4: '' }) },
    ga4_secret: { b: 'ekIzL', ik: 'ga', ad: 'GA4 Measurement Protocol gizli anahtarı', ac: 'Satın alma verisini sunucudan GA4’e gönderin; tarayıcı engelleri yüzünden kaybolan satışlar da raporlara girer.', deger: () => D.olcum.ga4_secret_var ? 'Anahtar kayıtlı' : '', gizli: 1,
      yardim: 'GA4 ölçüm kimliği bağlı olmalı.',
      adim: ['GA4 › Yönetici › Veri akışları › Web akışınızı açın.', '“Measurement Protocol API gizli anahtarları” › “Oluştur”a basın, bir ad verin.', 'Oluşan gizli anahtar değerini kopyalayıp buraya yapıştırın.'],
      alan: [['ga4_secret', 'Gizli anahtar', '', /^[A-Za-z0-9_-]{10,80}$/, 'Gizli anahtar geçersiz görünüyor.']], kaydet: (v) => olcumKaydet(v), kes: () => olcumKaydet({ ga4_secret: null }) },
    gtm: { b: 'ekIzL', ik: 'gtm', ad: 'Google Tag Manager', ac: 'Tüm izleme ve pazarlama etiketlerinizi tek yerden yönetin; kod yazmadan yeni araç ekleyin.', deger: () => OL('gtm'),
      yardim: 'Site, olayları dataLayer’a da yazar (view_item, add_to_cart, begin_checkout, purchase); Tag Manager’da bu olaylarla tetikleyici kurabilirsiniz.',
      adim: ['tagmanager.google.com’da hesabınızı ve “Web” kapsayıcısını açın.', 'Sağ üstteki kapsayıcı kimliğini (GTM-XXXXXXX) kopyalayın.', 'Buraya yapıştırıp kaydedin; Tag Manager’da değişiklikleri “Yayınla” demeyi unutmayın.'],
      alan: [['gtm', 'Kapsayıcı kimliği', 'GTM-XXXXXXX', /^GTM-[A-Z0-9]{4,12}$/i, 'Kimlik GTM-XXXXXXX biçiminde olmalı.']], kaydet: (v) => olcumKaydet(v), kes: () => olcumKaydet({ gtm: '' }) },
    tiktok: { b: 'ekIzL', ik: 'tiktok', ad: 'TikTok Pixel', ac: 'TikTok reklamlarınızın satışa etkisini ölçün, hedef kitle optimizasyonunu güçlendirin.', deger: () => OL('tiktok_pixel'),
      adim: ['TikTok Ads Manager › Araçlar › Olaylar’ı açın.', '“Web olayları” › Pikselinizi seçin; yoksa “Piksel oluştur” ile “Manuel kurulum”u seçin.', 'Piksel adının altındaki kimliği (harf ve rakam) kopyalayıp buraya yapıştırın.'],
      alan: [['tiktok_pixel', 'Pixel kimliği', 'ör. C4ABCDEF12GHIJKL3456', /^[A-Z0-9]{10,30}$/i, 'Pixel kimliği harf ve rakamlardan oluşur.']], kaydet: (v) => olcumKaydet(v), kes: () => olcumKaydet({ tiktok_pixel: '' }) },
    rapor: { b: 'ekIzL', ik: 'rapor', ad: 'Google raporlarını panele bağla', ac: 'Analytics ve Search Console verileri panelde Raporlar › Analizler sayfasında görünür.', deger: () => (D.google || {}).hesap ? 'GA4 ' + (D.google.ga4 || '?') + (D.google.gsc ? ' · ' + D.google.gsc : '') : '', nokes: 1,
      adim: ['console.cloud.google.com’da bir proje açın; “Google Analytics Data API” ve “Google Search Console API”yi etkinleştirin.', 'IAM › Hizmet hesapları › Hizmet hesabı oluşturun; Anahtarlar › Anahtar ekle › JSON indirin.', 'GA4 › Yönetici › Mülk erişim yönetimi: hizmet hesabının e-postasını “Görüntüleyen” olarak ekleyin; mülk kimliği “Mülk ayrıntıları”ndadır.', 'Search Console › Ayarlar › Kullanıcılar ve izinler: aynı e-postayı “Kısıtlı” kullanıcı olarak ekleyin.', 'Mülk kimliğini, Search Console mülkünü ve JSON dosyasını aşağıya girin. Anahtar sunucuda saklanır, bir daha gösterilmez.'],
      alan: [['ga4', 'GA4 mülk kimliği (sayısal)', 'ör. 412345678', /^\d{5,15}$/, 'Mülk kimliği yalnız rakamlardan oluşur.'], ['gsc', 'Search Console mülkü', 'sc-domain:alanadi.com', /^(sc-domain:|https?:\/\/)\S+$/i, 'Mülk “sc-domain:alanadi.com” ya da “https://alanadi.com/” biçiminde olmalı.'], ['hesap', 'Hizmet hesabı anahtarı (JSON dosyası)', '', null, '', 'dosya']],
      oku: () => ({ ga4: (D.google || {}).ga4 || '', gsc: (D.google || {}).gsc || '' }), kaydet: (v) => sipApi('/google/ayar', 'PUT', v) },
    dg_google: { b: 'ekArL', ik: 'google', ad: 'Google Search Console', ac: 'Sitenizin Google aramadaki görünürlüğünü, tıklamaları ve dizine ekleme sorunlarını izleyin.', deger: () => (D.dogrulama || {}).google || '',
      adim: ['search.google.com/search-console › “Mülk ekle” › “URL ön eki” seçeneğine sitenizin adresini yazın.', 'Doğrulama yöntemlerinden “HTML etiketi”ni seçin ve etiketi kopyalayın.', 'Etiketi (ya da yalnız content değerini) buraya yapıştırıp kaydedin, sonra Search Console’da “Doğrula”ya basın. “HTML dosyası” yöntemini seçerseniz dosyayı aşağıdaki Dosyalar bölümünden yükleyin.'],
      alan: [['google', 'Doğrulama etiketi', '<meta name="google-site-verification" content="…">', null, '']], kaydet: (v) => dogKaydet('google', v.google), kes: () => dogKaydet('google', '') },
    dg_bing: { b: 'ekArL', ik: 'bing', ad: 'Bing Webmaster Tools', ac: 'Bing ve Bing’i kullanan arama motorlarında (Yahoo, DuckDuckGo) görünürlüğü izleyin.', deger: () => (D.dogrulama || {}).bing || '',
      adim: ['bing.com/webmasters › “Site ekle” ile sitenizi ekleyin (Search Console’dan içe aktarmak da mümkündür).', '“HTML meta etiketi” yöntemini seçip etiketi kopyalayın.', 'Buraya yapıştırıp kaydedin, sonra Bing’de “Doğrula”ya basın. BingSiteAuth.xml dosyası verildiyse Dosyalar bölümünden yükleyin.'],
      alan: [['bing', 'Doğrulama etiketi', '<meta name="msvalidate.01" content="…">', null, '']], kaydet: (v) => dogKaydet('bing', v.bing), kes: () => dogKaydet('bing', '') },
    dg_yandex: { b: 'ekArL', ik: 'yandex', ad: 'Yandex Webmaster', ac: 'Yandex aramadaki görünürlüğü izleyin; Türkiye’de Yandex trafiği önemli bir paya sahip.', deger: () => (D.dogrulama || {}).yandex || '',
      adim: ['webmaster.yandex.com.tr › “Site ekle” ile sitenizi ekleyin.', '“Meta etiketi” yöntemini seçip etiketi kopyalayın.', 'Buraya yapıştırıp kaydedin, sonra Yandex’te “Kontrol et”e basın. “HTML dosyası” (yandex_….html) seçerseniz Dosyalar bölümünden yükleyin.'],
      alan: [['yandex', 'Doğrulama etiketi', '<meta name="yandex-verification" content="…">', null, '']], kaydet: (v) => dogKaydet('yandex', v.yandex), kes: () => dogKaydet('yandex', '') },
  };
  const kartCiz = (k) => { const K = KART[k], v = K.deger();
    return `<div class="ekK" data-k="${k}"><div class="ekKu"><span class="ekI">${IK[K.ik]}</span><div><div class="ekT"><b>${esc(K.ad)}</b>${K.yardim ? `<button type="button" class="yd" data-x="yd" aria-label="Bilgi" title="${esc(K.yardim)}">i</button>` : ''}${v ? `<span class="bd" title="${esc(v)}">${esc(v)}</span>` : ''}</div><p class="ekA">${esc(K.ac)}</p>${K.yardim ? `<p class="ekH" hidden>${esc(K.yardim)}</p>` : ''}</div>
      <div class="ekS">${v ? `${K.ek ? '' : ''}<button type="button" class="ekD" data-x="mn" aria-label="Seçenekler">⋮</button>` : `<button type="button" class="btn pri" data-x="bagla">Bağla</button>`}</div></div><div class="ekFw"></div></div>`; };
  const formAc = (kart, k) => { const K = KART[k], w = kart.querySelector('.ekFw'); if (w.innerHTML) { w.innerHTML = ''; kart.classList.remove('ac'); return; }
    const o = K.oku ? K.oku() : {};
    w.innerHTML = `<div class="ekF"><ol>${K.adim.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>${K.alan.map(([ad, et, ph, , , tur]) => tur === 'dosya' ? `<label>${esc(et)}<input type="file" data-f="${ad}" accept="application/json,.json"></label>` : `<label>${esc(et)}<input data-f="${ad}" ${K.gizli && /token|secret/.test(ad) ? 'type="password" autocomplete="off"' : ''} placeholder="${esc(ph)}" value="${esc(o[ad] !== undefined ? o[ad] : (K.gizli && /token|secret/.test(ad)) ? '' : (ad === 'meta_test' ? OL('meta_test') : K.deger()))}"></label>`).join('')}
      <div class="al"><button type="button" class="btn pri" data-x="kaydet">Kaydet</button><button type="button" class="btn" data-x="vaz">Vazgeç</button>${K.ek ? K.ek() : ''}<span class="kMsj" data-m></span></div></div>`;
    kart.classList.add('ac'); const i0 = w.querySelector('input'); if (i0) i0.focus(); };
  const kartMsj = (kart, t, h) => { const m = kart.querySelector('[data-m]'); if (m) m.innerHTML = t ? `<span style="color:${h ? 'var(--red)' : 'var(--g)'}">${esc(t)}</span>` : ''; else msj(t, h); };
  const dosyaOku = (f) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result || '')); r.onerror = () => no(new Error('Dosya okunamadı')); r.readAsText(f); });
  const kaydet = async (kart, k) => { const K = KART[k], v = {};
    for (const [ad, , , re, hata, tur] of K.alan) { const i = kart.querySelector(`[data-f="${ad}"]`); if (!i) continue;
      if (tur === 'dosya') { if (i.files && i.files[0]) v[ad] = await dosyaOku(i.files[0]); continue; }
      const x = i.value.trim(); if (re && x && !re.test(x)) return kartMsj(kart, hata, 1); if (!x && K.gizli && /token|secret/.test(ad)) continue; v[ad] = x; }
    if (!Object.values(v).some((x) => x)) return kartMsj(kart, 'Bağlamak için gerekli bilgiyi girin.', 1);
    try { await K.kaydet(v); await yukle(); msj('✓ ' + K.ad + ' kaydedildi.'); } catch (z) { kartMsj(kart, z.message, 1); } };
  document.addEventListener('click', async (e) => { const b = e.target.closest('#v-eklentiler [data-x]'); if (!b) { document.querySelectorAll('.ekMn').forEach((m) => m.remove()); return; }
    const kart = b.closest('.ekK'), k = kart && kart.dataset.k, x = b.dataset.x;
    if (x !== 'mn' && !b.closest('.ekMn')) document.querySelectorAll('.ekMn').forEach((m) => m.remove());
    if (x === 'yd') { const h = kart.querySelector('.ekH'); if (h) h.hidden = !h.hidden; return; }
    if (x === 'bagla' || x === 'duzenle') { document.querySelectorAll('.ekMn').forEach((m) => m.remove()); formAc(kart, k); return; }
    if (x === 'vaz') { kart.querySelector('.ekFw').innerHTML = ''; kart.classList.remove('ac'); return; }
    if (x === 'kaydet') { b.disabled = true; await kaydet(kart, k); b.disabled = false; return; }
    if (x === 'mn') { const v = kart.querySelector('.ekMn'); document.querySelectorAll('.ekMn').forEach((m) => m.remove()); if (v) return; const K = KART[k];
      b.parentElement.insertAdjacentHTML('beforeend', `<div class="ekMn"><button type="button" data-x="duzenle">Düzenle</button>${K.nokes ? '' : '<button type="button" class="r" data-x="kes">Bağlantıyı kes</button>'}</div>`); return; }
    if (x === 'kes') iki(b, async () => { try { await KART[k].kes(); await yukle(); msj(KART[k].ad + ' bağlantısı kesildi.'); } catch (z) { msj(z.message, 1); } });
    if (x === 'test') { const t = kart.querySelector('[data-f="meta_test"]'); try { const r = await sipApi('/measurement/test', 'POST', { test_kodu: t ? t.value.trim() : '' }); const m = r && r.meta; kartMsj(kart, m && m.ok ? '✓ Test satışı gönderildi; Olay Yöneticisi › Olayları test et ekranında görünür.' : 'Gönderilemedi: ' + ((m && (m.msj || m.hata)) || 'bilinmeyen hata'), !(m && m.ok)); } catch (z) { kartMsj(kart, z.message, 1); } }
  });
  // ---- IndexNow ve katalog kartları ----
  const ixKart = () => `<div class="ekK"><div class="ekKu"><span class="ekI">${IK.indexnow}</span><div><div class="ekT"><b>IndexNow</b>${D.indexnow && D.indexnow.anahtar ? '<span class="bd">Etkin</span>' : ''}</div><p class="ekA">Ürün ve blog sayfaları değişince Bing, Yandex ve IndexNow’u kullanan diğer arama motorlarına anında bildirilir; ek ayar gerekmez.${D.indexnow && D.indexnow.son ? ' Son bildirim: ' + esc(new Date(D.indexnow.son.t || D.indexnow.son.zaman || Date.now()).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' })) + '.' : ''}</p></div><div class="ekS"><button type="button" class="btn" id="ekIxT">Tüm siteyi bildir</button></div></div></div>`;
  const ktKart = (ik, ad, ac, adim) => { const u = location.origin + '/google-urunler.xml'; return `<div class="ekK ekKt"><div class="ekKu"><span class="ekI">${IK[ik]}</span><div><div class="ekT"><b>${ad}</b></div><p class="ekA">${ac}</p><code>${esc(u)}</code><details class="ekH" style="margin-top:8px"><summary style="cursor:pointer;font-weight:600">Nasıl eklenir?</summary><ol style="margin:6px 0 0;padding-left:18px">${adim.map((x) => `<li>${x}</li>`).join('')}</ol></details></div><div class="ekS"><button type="button" class="btn" data-kop="${esc(u)}">Kopyala</button><a class="btn" href="${esc(u)}" target="_blank" rel="noopener">Aç</a></div></div></div>`; };
  // ---- Scriptler ----
  const SAY = [['tum', 'Tüm sayfalar'], ['ana', 'Ana sayfa'], ['kategori', 'Kategori'], ['urun', 'Ürün'], ['sepet', 'Sepet'], ['hesabim', 'Hesabım'], ['blog', 'Blog'], ['odeme', 'Ödeme']];
  const scForm = (x) => { x = x || { ad: '', kod: '', yer: 'head', sayfalar: ['tum'], aktif: true };
    return `<div class="ekF" style="margin:12px 16px 0" data-id="${esc(x.id || '')}"><label>Ad<input data-s="ad" value="${esc(x.ad)}" maxlength="80" placeholder="ör. Canlı destek"></label>
      <label>Kod <span class="h">Sağlayıcının verdiği kodu olduğu gibi yapıştırın (&lt;script&gt;…&lt;/script&gt;).</span><textarea data-s="kod" spellcheck="false">${esc(x.kod)}</textarea></label>
      <label>Yer<select data-s="yer"><option value="head"${x.yer !== 'body' ? ' selected' : ''}>&lt;head&gt; içinde (çoğu araç)</option><option value="body"${x.yer === 'body' ? ' selected' : ''}>Sayfa sonunda (&lt;/body&gt; öncesi)</option></select></label>
      <div><b style="font-size:13px">Hangi sayfalarda?</b><div class="ekCk" style="margin-top:6px">${SAY.map(([k, a]) => `<label><input type="checkbox" data-sy="${k}"${(x.sayfalar || ['tum']).includes(k) ? ' checked' : ''}>${a}</label>`).join('')}</div></div>
      <div class="ekUy">Ödeme sayfası yalnız “Ödeme” işaretlenirse dahil edilir. Ödeme sayfasına yalnız güvendiğiniz kodu ekleyin; kart bilgileri bu sayfada girilir.</div>
      <div class="al"><button type="button" class="btn pri" data-sc="kaydet">Kaydet</button><button type="button" class="btn" data-sc="vaz">Vazgeç</button><span class="kMsj" data-sm></span></div></div>`; };
  const scListe = () => { const L = D.scriptler || []; $e('ekScL').innerHTML = L.length ? L.map((x) => `<div class="ekR" data-id="${esc(x.id)}"><span class="ekI">${IK.kod}</span><div><b>${esc(x.ad)}</b><small>${x.yer === 'body' ? 'Sayfa sonu' : '&lt;head&gt;'} · ${(x.sayfalar || ['tum']).map((k) => (SAY.find((y) => y[0] === k) || [0, k])[1]).join(', ')} · ${(x.boyut || 0).toLocaleString('tr-TR')} karakter</small></div>
    <div class="ekS"><label class="kSw" title="Aç / kapat"><input type="checkbox" data-sc="ac"${x.aktif ? ' checked' : ''}><span class="kT"></span></label><button type="button" class="btn" data-sc="duz">Düzenle</button><button type="button" class="btn" data-sc="sil" style="color:var(--red)">Sil</button></div></div>`).join('') : '<p class="ekBos">Henüz script yok.</p>'; };
  $e('ekScE').onclick = () => { $e('ekScF').hidden = false; $e('ekScF').innerHTML = scForm(); $e('ekScF').querySelector('input').focus(); };
  $e('v-eklentiler').addEventListener('click', async (e) => { const b = e.target.closest('[data-sc]'); if (!b || b.dataset.sc === 'ac') return; const r = b.closest('[data-id]'), id = r && r.dataset.id;
    if (b.dataset.sc === 'vaz') { const f = b.closest('.ekF'); if (f.parentElement.id === 'ekScF') { $e('ekScF').hidden = true; $e('ekScF').innerHTML = ''; } else f.remove(); return; }
    if (b.dataset.sc === 'duz') { const x = D.scriptler.find((y) => y.id === id); if (r.nextElementSibling && r.nextElementSibling.classList.contains('ekF')) { r.nextElementSibling.remove(); return; } r.insertAdjacentHTML('afterend', scForm(x)); return; }
    if (b.dataset.sc === 'sil') return iki(b, async () => { try { D.scriptler = await sipApi('/extensions/scripts/' + id, 'DELETE'); scListe(); msj('Script silindi.'); } catch (z) { msj(z.message, 1); } });
    if (b.dataset.sc === 'kaydet') { const f = b.closest('.ekF'), g = (k) => f.querySelector(`[data-s="${k}"]`).value, S = [...f.querySelectorAll('[data-sy]:checked')].map((i) => i.dataset.sy), fid = f.dataset.id;
      try { D.scriptler = await sipApi('/extensions/scripts' + (fid ? '/' + fid : ''), fid ? 'PUT' : 'POST', { ad: g('ad'), kod: g('kod'), yer: g('yer'), sayfalar: S }); $e('ekScF').hidden = true; $e('ekScF').innerHTML = ''; scListe(); msj('✓ Script kaydedildi; sitede bir dakika içinde etkin olur.'); } catch (z) { f.querySelector('[data-sm]').innerHTML = `<span style="color:var(--red)">${esc(z.message)}</span>`; } } });
  $e('v-eklentiler').addEventListener('change', async (e) => { const c = e.target.closest('[data-sc="ac"]'); if (c) { const id = c.closest('[data-id]').dataset.id; try { D.scriptler = await sipApi('/extensions/scripts/' + id, 'PUT', { aktif: c.checked }); scListe(); } catch (z) { c.checked = !c.checked; msj(z.message, 1); } }
    const d = e.target.closest('[data-ds="ac"]'); if (d) { const ad = d.closest('[data-ad]').dataset.ad; try { D.dosyalar = await sipApi('/extensions/files/' + encodeURIComponent(ad), 'PUT', { aktif: d.checked }); dsListe(); } catch (z) { d.checked = !d.checked; msj(z.message, 1); } }
    const fi = e.target.closest('#ekDsF input[type=file]'); if (fi && fi.files[0]) { const f = fi.files[0]; if (f.size > 512 * 1024) { msj('Dosya en çok 512 KB olabilir.', 1); fi.value = ''; return; } const ad = $e('ekDsF').querySelector('[data-d="ad"]'); if (!ad.value) ad.value = f.name; $e('ekDsF').querySelector('[data-d="ic"]').value = await dosyaOku(f); } });
  // ---- Dosyalar ----
  const kb = (n) => n < 1024 ? n + ' B' : (Math.round(n / 102.4) / 10).toLocaleString('tr-TR') + ' KB';
  const dsListe = () => { const L = D.dosyalar || []; $e('ekDsL').innerHTML = L.length ? L.map((x) => `<div class="ekR" data-ad="${esc(x.ad)}"><span class="ekI">${IK.dosya}</span><div><b>${esc(x.ad)}</b><small>${kb(x.boyut || 0)} · ${esc(new Date(x.t).toLocaleDateString('tr-TR'))}</small></div>
    <div class="ekS"><label class="kSw" title="Yayında / kapalı"><input type="checkbox" data-ds="ac"${x.aktif !== false ? ' checked' : ''}><span class="kT"></span></label><a class="btn" href="/${encodeURIComponent(x.ad)}" target="_blank" rel="noopener">Aç</a><button type="button" class="btn" data-ds="sil" style="color:var(--red)">Sil</button></div></div>`).join('') : '<p class="ekBos">Henüz dosya yok.</p>'; };
  $e('ekDsE').onclick = () => { const f = $e('ekDsF'); f.hidden = false; f.innerHTML = `<div class="ekF" style="margin:12px 16px 0"><label>Dosya seç <span class="h">ya da adını yazıp içeriğini aşağıya yapıştırın</span><input type="file" accept=".html,.htm,.txt,.xml,.js,.json,.webmanifest"></label><label>Dosya adı<input data-d="ad" placeholder="ör. yandex_8a0794485494bf.html" maxlength="100"></label><label>İçerik<textarea data-d="ic" spellcheck="false"></textarea></label><div class="al"><button type="button" class="btn pri" data-ds="yukle">Yükle</button><button type="button" class="btn" data-ds="vaz">Vazgeç</button><span class="kMsj" data-dm></span></div></div>`; };
  $e('v-eklentiler').addEventListener('click', async (e) => { const b = e.target.closest('[data-ds]'); if (!b || b.dataset.ds === 'ac') return;
    if (b.dataset.ds === 'vaz') { $e('ekDsF').hidden = true; $e('ekDsF').innerHTML = ''; return; }
    if (b.dataset.ds === 'sil') { const ad = b.closest('[data-ad]').dataset.ad; return iki(b, async () => { try { D.dosyalar = await sipApi('/extensions/files/' + encodeURIComponent(ad), 'DELETE'); dsListe(); msj('Dosya silindi.'); } catch (z) { msj(z.message, 1); } }); }
    if (b.dataset.ds === 'yukle') { const f = $e('ekDsF'); try { D.dosyalar = await sipApi('/extensions/files', 'POST', { ad: f.querySelector('[data-d="ad"]').value.trim(), icerik: f.querySelector('[data-d="ic"]').value }); f.hidden = true; f.innerHTML = ''; dsListe(); msj('✓ Dosya yüklendi ve yayında.'); } catch (z) { f.querySelector('[data-dm]').innerHTML = `<span style="color:var(--red)">${esc(z.message)}</span>`; } } });
  // ---- Çizim ve yükleme ----
  const ciz = () => {
    $e('ekIzL').innerHTML = ['meta_pixel', 'meta_token', 'ga4', 'ga4_secret', 'gtm', 'tiktok', 'rapor'].map(kartCiz).join('');
    { const o = D.olcum || {}, u = document.getElementById('ekCapiU'); if (u) u.remove(); // Conversions API anahtarı yoksa açık uyarı ve nereden alınacağı
      if (!o.meta_token_var) $e('ekIzL').insertAdjacentHTML('beforebegin', `<div id="ekCapiU" role="status" style="margin:0 0 12px;background:#fff8e6;border:1px solid #f3dfb0;color:#5c4400;border-radius:12px;padding:12px 14px;font-size:14px;line-height:1.5"><b style="display:block;margin-bottom:4px">Meta Conversions API bağlı değil</b>Satışlar Meta’ya yalnız tarayıcıdan gidiyor: reklam engelleyici ve iOS kısıtları yüzünden bir kısmı kaybolur, kartlı ödemede satış banka onayından önce sayılır (kart reddedilse bile). Anahtar kaydedilince kartlı satış banka onayından sonra sunucudan gönderilir.${o.meta_pixel ? '' : ' Önce Meta Pixel’i bağlayın.'}<br><b>Anahtarı nereden alırım?</b> Meta Olay Yöneticisi › Pikseliniz › Ayarlar › Conversions API › “Erişim anahtarı oluştur”. Oluşan anahtarı “Meta Conversions API” kartında “Bağla”ya basıp yapıştırın, sonra “Test satışı gönder” ile deneyin.${o.meta_pixel ? '<div style="margin-top:8px"><button type="button" class="btn" data-capi>Anahtarı ekle</button></div>' : ''}</div>`); }
    $e('ekArL').innerHTML = ['dg_google', 'dg_bing', 'dg_yandex'].map(kartCiz).join('') + ixKart();
    $e('ekKtL').innerHTML = ktKart('merchant', 'Google Merchant Center', 'Ürünleriniz Google Alışveriş sekmesinde, ücretsiz listelemelerde ve Performance Max reklamlarında görünür.', ['merchants.google.com › Ürünler › Akışlar’ı açın.', '“Birincil akış ekle” › ülke Türkiye, dil Türkçe seçin.', '“Planlanmış getirme”yi seçip bu adresi yapıştırın; getirme sıklığını “Günlük” yapın.']) +
      ktKart('katalog', 'Meta Ticaret Yöneticisi', 'Facebook ve Instagram mağazası ile dinamik ürün reklamları için katalog.', ['business.facebook.com/commerce › Kataloğunuzu açın (yoksa “E-ticaret” türünde oluşturun).', 'Katalog › Veri kaynakları › “Ürün ekle” › “Veri akışı”nı seçin.', '“Planlanmış akış” ile bu adresi yapıştırın, güncellemeyi “Günlük” yapın.']);
    scListe(); dsListe(); };
  document.addEventListener('click', (e) => { if (!e.target.closest('#ekCapiU [data-capi]')) return; const k = document.querySelector('#ekIzL .ekK[data-k="meta_token"]'); if (!k) return; k.scrollIntoView({ behavior: 'smooth', block: 'center' }); if (!k.classList.contains('ac')) formAc(k, 'meta_token'); });
  const yukle = async () => { try { D = await sipApi('/extensions', 'GET'); ciz(); } catch (z) { $e('ekIzL').innerHTML = `<p style="color:var(--red)">${esc(z.message)}</p>`; } };
  $e('v-eklentiler').addEventListener('click', async (e) => { const k = e.target.closest('[data-kop]'); if (k) { try { await navigator.clipboard.writeText(k.dataset.kop); k.textContent = '✓ Kopyalandı'; setTimeout(() => (k.textContent = 'Kopyala'), 1500); } catch (z) {} return; }
    if (e.target.id === 'ekIxT') { const b = e.target; b.disabled = true; try { const r = await sipApi('/seo/indexnow/tumu', 'POST'); msj('✓ ' + (r.gonderilen || 0) + ' adres IndexNow’a bildirildi.'); } catch (z) { msj(z.message, 1); } b.disabled = false; }
    const n = e.target.closest('#ekNav a'); if (n) { e.preventDefault(); const h = $e(n.dataset.b); if (h) h.scrollIntoView({ behavior: 'smooth', block: 'start' }); } });
  // ---- Ayarlar ana sayfası: üç eski kart yerine tek "Eklentiler" kartı; adres #eklentiler ----
  const anaKart = () => { const A = document.getElementById('ayAna'); if (!A || A.querySelector('[data-ay="eklentiler"]')) return; const o = A.querySelector('[data-ay="olcum"]'); if (!o) return;
    const y = o.cloneNode(true); y.dataset.ay = 'eklentiler'; y.querySelector('i').innerHTML = SV('<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><path d="M17.5 14v7M14 17.5h7"/>');
    const b = y.querySelector('b'); b.textContent = 'Eklentiler'; const sp = y.querySelector('span > span'); if (sp) sp.textContent = 'Meta, Google, TikTok izleme kodları; arama motoru doğrulama; ürün katalogları; script ve dosya ekleme.';
    o.before(y); ['izleme', 'olcum', 'katalog'].forEach((k) => { const c = A.querySelector(`[data-ay="${k}"]`); if (c) c.style.display = 'none'; }); };
  document.addEventListener('click', (e) => { const b = e.target.closest('#ayAna [data-ay="eklentiler"], #ayAna [data-ay="izleme"], #ayAna [data-ay="olcum"], #ayAna [data-ay="katalog"]'); if (!b) return; e.preventDefault(); e.stopImmediatePropagation(); location.hash = '#eklentiler'; }, true);
  const ac = () => { anaKart(); if ((location.hash || '').slice(1).split('/')[0] !== 'eklentiler') return; const a = document.querySelector('#nav a[data-v="ayarlar"]'); if (a) { document.querySelectorAll('#nav a.on').forEach((x) => x.classList.remove('on')); a.classList.add('on'); } yukle(); };
  addEventListener('hashchange', () => setTimeout(ac, 0)); const ilk = () => setTimeout(ac, 200); if (document.readyState === 'loading') addEventListener('DOMContentLoaded', ilk); else ilk();
})();
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w', encoding='utf-8').write(s); print('eklenti ok')
