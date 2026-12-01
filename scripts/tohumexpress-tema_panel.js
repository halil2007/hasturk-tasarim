
// TEMA_PANEL3: Ayarlar › Tema — ana sayfa, kategori sayfası, ürün sayfası ve site geneli (menü, alt bilgi) için kodsuz düzenleyici
(function () {
  const $e = (i) => document.getElementById(i), E = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const TUR = {
    banner: { ad: 'Banner', ac: 'Tek görsel, 2-3-4’lü ızgara ya da kaydırmalı slider; başlık, alt metin ve düğme.' },
    urun: { ad: 'Ürün rafı', ac: 'Seçtiğiniz ürünler ya da kategori, indirimli, yeni ürünler.' },
    kategori: { ad: 'Kategori kartları', ac: 'Görselli kategori ya da sayfa bağlantıları.' },
    gorselmetin: { ad: 'Görsel + metin', ac: 'Yan yana görsel ve açıklama; düğmeli.' },
    metin: { ad: 'Metin', ac: 'Başlık, paragraflar ve isteğe bağlı düğme.' },
    duyuru: { ad: 'Duyuru şeridi', ac: 'Tek satırlık bilgi şeridi ve bağlantı.' },
    video: { ad: 'Video', ac: 'YouTube videosu (gizlilik modunda).' },
    sss: { ad: 'Sık sorulanlar', ac: 'Açılır soru-cevap listesi.' },
    rozet: { ad: 'Güven rozetleri', ac: 'Simgeli kısa bilgiler: kargo, ödeme, destek…' },
    bosluk: { ad: 'Boşluk / ayraç', ac: 'Bölümler arasına boşluk ya da çizgi.' },
  };
  const KUT = [ // kütüphane: [tür, başlangıç ayarı, ad, çizim]
    ['banner', { duzen: '1', oran: '21/9', ogeler: [{ konum: 'sol', koyu: true }] }, 'Tek banner', 'b1'], ['banner', { duzen: '2', oran: '16/9', ogeler: [{ konum: 'alt', koyu: true }, { konum: 'alt', koyu: true }] }, '2’li banner', 'b2'],
    ['banner', { duzen: '3', oran: '4/3', ogeler: [{ konum: 'alt', koyu: true }, { konum: 'alt', koyu: true }, { konum: 'alt', koyu: true }] }, '3’lü banner', 'b3'], ['banner', { duzen: '4', oran: '1/1', ogeler: [{ konum: 'alt', koyu: true }, { konum: 'alt', koyu: true }, { konum: 'alt', koyu: true }, { konum: 'alt', koyu: true }] }, '4’lü banner', 'b4'],
    ['banner', { duzen: 'slider', oran: '21/9', otomatik: true, ogeler: [{ konum: 'sol', koyu: true }, { konum: 'sol', koyu: true }] }, 'Slider (kaydırmalı)', 'sl'],
    ['urun', { kaynak: 'elle', adet: 8, sutun: 4, stoktaki: true }, 'Ürün rafı', 'ur'], ['kategori', { sutun: 4, stil: 'kart', ogeler: [{}, {}, {}, {}] }, 'Kategori kartları', 'kt'],
    ['gorselmetin', { yon: 'sol' }, 'Görsel + metin', 'gm'], ['metin', { hiza: 'sol' }, 'Metin', 'mt'], ['duyuru', {}, 'Duyuru şeridi', 'dy'], ['video', { oran: '16/9' }, 'Video', 'vd'],
    ['sss', { ogeler: [{}, {}] }, 'Sık sorulanlar', 'ss'], ['rozet', { ogeler: [{ ikon: 'kargo' }, { ikon: 'guvenli' }, { ikon: 'destek' }, { ikon: 'iade' }] }, 'Güven rozetleri', 'rz'], ['bosluk', { yukseklik: 40 }, 'Boşluk / ayraç', 'bs'],
  ];
  const CIZ = { // kütüphane çizimleri (160×90)
    b1: '<rect x="8" y="10" width="144" height="70" rx="6" fill="#cbd5e1"/><rect x="18" y="32" width="60" height="8" rx="3" fill="#fff"/><rect x="18" y="46" width="40" height="6" rx="3" fill="#fff" opacity=".8"/><rect x="18" y="58" width="30" height="10" rx="5" fill="#2563eb"/>',
    b2: '<rect x="8" y="16" width="70" height="58" rx="6" fill="#cbd5e1"/><rect x="82" y="16" width="70" height="58" rx="6" fill="#94a3b8"/><rect x="14" y="60" width="40" height="6" rx="3" fill="#fff"/><rect x="88" y="60" width="40" height="6" rx="3" fill="#fff"/>',
    b3: '<rect x="8" y="20" width="45" height="50" rx="6" fill="#cbd5e1"/><rect x="57" y="20" width="46" height="50" rx="6" fill="#94a3b8"/><rect x="107" y="20" width="45" height="50" rx="6" fill="#cbd5e1"/>',
    b4: '<rect x="8" y="24" width="33" height="42" rx="5" fill="#cbd5e1"/><rect x="45" y="24" width="33" height="42" rx="5" fill="#94a3b8"/><rect x="82" y="24" width="33" height="42" rx="5" fill="#cbd5e1"/><rect x="119" y="24" width="33" height="42" rx="5" fill="#94a3b8"/>',
    sl: '<rect x="8" y="10" width="144" height="64" rx="6" fill="#cbd5e1"/><circle cx="20" cy="42" r="7" fill="#fff"/><circle cx="140" cy="42" r="7" fill="#fff"/><rect x="66" y="80" width="10" height="4" rx="2" fill="#2563eb"/><rect x="80" y="80" width="5" height="4" rx="2" fill="#94a3b8"/><rect x="89" y="80" width="5" height="4" rx="2" fill="#94a3b8"/>',
    ur: '<rect x="8" y="10" width="60" height="7" rx="3" fill="#94a3b8"/><g fill="#e2e8f0" stroke="#cbd5e1"><rect x="8" y="24" width="32" height="56" rx="5"/><rect x="45" y="24" width="32" height="56" rx="5"/><rect x="82" y="24" width="32" height="56" rx="5"/><rect x="119" y="24" width="32" height="56" rx="5"/></g><g fill="#94a3b8"><rect x="12" y="62" width="22" height="4" rx="2"/><rect x="49" y="62" width="22" height="4" rx="2"/><rect x="86" y="62" width="22" height="4" rx="2"/><rect x="123" y="62" width="22" height="4" rx="2"/></g>',
    kt: '<g fill="#cbd5e1"><rect x="8" y="14" width="33" height="33" rx="6"/><rect x="45" y="14" width="33" height="33" rx="6"/><rect x="82" y="14" width="33" height="33" rx="6"/><rect x="119" y="14" width="33" height="33" rx="6"/></g><g fill="#94a3b8"><rect x="12" y="54" width="24" height="5" rx="2"/><rect x="49" y="54" width="24" height="5" rx="2"/><rect x="86" y="54" width="24" height="5" rx="2"/><rect x="123" y="54" width="24" height="5" rx="2"/></g>',
    gm: '<rect x="8" y="12" width="68" height="66" rx="6" fill="#cbd5e1"/><rect x="86" y="24" width="56" height="8" rx="3" fill="#64748b"/><g fill="#cbd5e1"><rect x="86" y="38" width="64" height="4" rx="2"/><rect x="86" y="46" width="58" height="4" rx="2"/><rect x="86" y="54" width="50" height="4" rx="2"/></g><rect x="86" y="64" width="30" height="9" rx="4.5" fill="#2563eb"/>',
    mt: '<rect x="20" y="16" width="80" height="9" rx="3" fill="#64748b"/><g fill="#cbd5e1"><rect x="20" y="32" width="120" height="4" rx="2"/><rect x="20" y="40" width="112" height="4" rx="2"/><rect x="20" y="48" width="118" height="4" rx="2"/><rect x="20" y="56" width="90" height="4" rx="2"/></g><rect x="20" y="66" width="30" height="9" rx="4.5" fill="#2563eb"/>',
    dy: '<rect x="8" y="34" width="144" height="22" rx="6" fill="#dcfce7"/><rect x="34" y="42" width="70" height="6" rx="3" fill="#15803d"/><rect x="110" y="42" width="18" height="6" rx="3" fill="#15803d" opacity=".6"/>',
    vd: '<rect x="24" y="10" width="112" height="70" rx="6" fill="#1f2937"/><path d="M73 33l18 12-18 12z" fill="#fff"/>',
    ss: '<g fill="#fff" stroke="#cbd5e1"><rect x="16" y="12" width="128" height="16" rx="5"/><rect x="16" y="33" width="128" height="16" rx="5"/><rect x="16" y="54" width="128" height="16" rx="5"/></g><g fill="#94a3b8"><rect x="24" y="18" width="70" height="4" rx="2"/><rect x="24" y="39" width="60" height="4" rx="2"/><rect x="24" y="60" width="76" height="4" rx="2"/></g>',
    rz: '<g fill="#eef2f7"><rect x="8" y="26" width="33" height="38" rx="6"/><rect x="45" y="26" width="33" height="38" rx="6"/><rect x="82" y="26" width="33" height="38" rx="6"/><rect x="119" y="26" width="33" height="38" rx="6"/></g><g fill="#16a34a"><circle cx="24.5" cy="40" r="6"/><circle cx="61.5" cy="40" r="6"/><circle cx="98.5" cy="40" r="6"/><circle cx="135.5" cy="40" r="6"/></g>',
    bs: '<rect x="8" y="12" width="144" height="18" rx="4" fill="#e2e8f0"/><path d="M16 45h128" stroke="#94a3b8" stroke-dasharray="4 4"/><rect x="8" y="60" width="144" height="18" rx="4" fill="#e2e8f0"/>',
  };
  const IKONLAR = [['kargo', 'Kargo'], ['guvenli', 'Güvenli ödeme'], ['destek', 'Destek'], ['takvim', 'Takvim'], ['iade', 'İade'], ['yaprak', 'Yaprak'], ['yildiz', 'Yıldız'], ['kutu', 'Paket']];
  // alan şeması: [anahtar, tür, etiket, seçenekler]
  const BASLIK2 = [['baslik', 'metin', 'Başlık'], ['alt', 'metin', 'Alt başlık']];
  const SEMA = {
    banner: [['duzen', 'secim', 'Düzen', [['1', 'Tek banner'], ['2', '2’li ızgara'], ['3', '3’lü ızgara'], ['4', '4’lü ızgara'], ['slider', 'Slider (kaydırmalı)']]], ['oran', 'secim', 'Görsel oranı', [['21/9', 'Geniş (21:9)'], ['3/1', 'Şerit (3:1)'], ['16/9', 'Yatay (16:9)'], ['4/3', 'Klasik (4:3)'], ['1/1', 'Kare'], ['3/4', 'Dikey (3:4)']]], ['otomatik', 'onay', 'Slider kendiliğinden geçsin', null, (a) => a.duzen === 'slider'], ...BASLIK2,
      ['ogeler', 'liste', 'Bannerlar', { en: 12, ad: 'Banner', yeni: { konum: 'sol', koyu: true }, alan: [['gorsel', 'gorsel', 'Görsel'], ['mgorsel', 'gorsel', 'Telefon görseli (isteğe bağlı)'], ['baslik', 'metin', 'Başlık'], ['alt', 'metin', 'Alt metin'], ['dugme', 'metin', 'Düğme yazısı'], ['link', 'url', 'Bağlantı'], ['konum', 'secim', 'Yazı konumu', [['sol', 'Solda'], ['orta', 'Ortada'], ['sag', 'Sağda'], ['alt', 'Altta'], ['yok', 'Yazı gösterme']]], ['koyu', 'onay', 'Yazının arkasını koyulaştır (okunurluk)']] }]],
    urun: [['ust', 'metin', 'Üst etiket'], ...BASLIK2, ['kaynak', 'secim', 'Ürünler', [['elle', 'Elle seçtiklerim'], ['kategori', 'Bir kategoriden'], ['indirimli', 'İndirimli ürünler'], ['yeni', 'Yeni eklenenler']]], ['kategori', 'kategori', 'Kategori', null, (a) => a.kaynak === 'kategori'], ['urunler', 'urunler', 'Seçili ürünler', null, (a) => a.kaynak === 'elle'],
      ['adet', 'sayi', 'En çok kaç ürün', [2, 24], (a) => a.kaynak !== 'elle'], ['sutun', 'secim', 'Masaüstünde sütun', [['3', '3'], ['4', '4'], ['5', '5'], ['6', '6']]], ['stoktaki', 'onay', 'Yalnız stoktaki ürünler', null, (a) => a.kaynak !== 'elle'], ['tumu', 'metin', '“Tümünü gör” yazısı'], ['tumu_link', 'url', '“Tümünü gör” bağlantısı']],
    kategori: [...BASLIK2, ['stil', 'secim', 'Görünüm', [['kart', 'Kare kart'], ['yuvarlak', 'Yuvarlak'], ['kapak', 'Yazı görselin üstünde']]], ['sutun', 'secim', 'Masaüstünde sütun', [['2', '2'], ['3', '3'], ['4', '4'], ['5', '5'], ['6', '6']]],
      ['ogeler', 'liste', 'Kartlar', { en: 18, ad: 'Kart', yeni: {}, alan: [['gorsel', 'gorsel', 'Görsel'], ['ad', 'metin', 'Ad'], ['alt', 'metin', 'Kısa açıklama'], ['link', 'url', 'Bağlantı']] }]],
    gorselmetin: [['gorsel', 'gorsel', 'Görsel'], ['alt_metin', 'metin', 'Görsel açıklaması (alt metin)'], ['yon', 'secim', 'Görsel', [['sol', 'Solda'], ['sag', 'Sağda']]], ['ust', 'metin', 'Üst etiket'], ['baslik', 'metin', 'Başlık'], ['metin', 'uzun', 'Metin'], ['dugme', 'metin', 'Düğme yazısı'], ['link', 'url', 'Düğme bağlantısı']],
    metin: [['ust', 'metin', 'Üst etiket'], ['baslik', 'metin', 'Başlık'], ['metin', 'uzun', 'Metin'], ['hiza', 'secim', 'Hizalama', [['sol', 'Sola'], ['orta', 'Ortaya']]], ['dugme', 'metin', 'Düğme yazısı'], ['link', 'url', 'Düğme bağlantısı']],
    duyuru: [['metin', 'metin', 'Duyuru metni'], ['dugme', 'metin', 'Bağlantı yazısı'], ['link', 'url', 'Bağlantı'], ['renk', 'renk', 'Şerit rengi'], ['yazi', 'renk', 'Yazı rengi']],
    video: [...BASLIK2, ['url', 'url', 'YouTube bağlantısı'], ['oran', 'secim', 'Oran', [['16/9', 'Yatay (16:9)'], ['4/3', 'Klasik (4:3)'], ['9/16', 'Dikey (Shorts)']]]],
    sss: [...BASLIK2, ['ogeler', 'liste', 'Sorular', { en: 30, ad: 'Soru', yeni: {}, alan: [['s', 'metin', 'Soru'], ['c', 'uzun', 'Cevap']] }]],
    rozet: [['baslik', 'metin', 'Başlık (isteğe bağlı)'], ['ogeler', 'liste', 'Rozetler', { en: 6, ad: 'Rozet', yeni: { ikon: 'kargo' }, alan: [['ikon', 'secim', 'Simge', IKONLAR], ['baslik', 'metin', 'Başlık'], ['alt', 'metin', 'Açıklama']] }]],
    bosluk: [['yukseklik', 'sayi', 'Yükseklik (px)', [0, 200]], ['cizgi', 'onay', 'Ortada ince çizgi']],
  };
  const STIL = (yeni) => [['bg', 'renk', 'Arka plan rengi'], ...(yeni ? [['yazi', 'renk', 'Yazı rengi'], ['pad', 'secim', 'Üst-alt boşluk', [['yok', 'Yok'], ['az', 'Az'], ['orta', 'Orta'], ['cok', 'Çok']]], ['gen', 'secim', 'Genişlik', [['dar', 'Dar'], ['normal', 'Normal'], ['tam', 'Tam ekran']]]] : []), ['gm', 'onay', 'Telefonda gizle'], ['gd', 'onay', 'Masaüstünde gizle']];
  const KATS = [['fide', 'Fideler'], ['sebze', 'Sebze tohumları'], ['ata', 'Ata tohumları'], ['aroma', 'Aromatik'], ['cicek', 'Çiçek'], ['cim', 'Çim'], ['meyve', 'Meyve'], ['set', 'Setler'], ['toprak', 'Topraklar'], ['gubre', 'Gübreler'], ['yatak', 'Bahçe yatakları'], ['saksi', 'Saksılar'], ['ekipman', 'Ekipman'], ['hasere', 'Haşere']];

  let bekleK = false, D = null, T = null, sek = 'bolum', sel = null, form = null, cihaz = 'd', kayitZ = null, kayitV = 0, son = '', UR = {};
  let sayfa = 'ana', onzK = '', onzU = '', DEG = {};
  let gm = null, GS = null, bekle = false; // gm: başka bir sayfanın editöründen açılan site geneli bölgesi ('ust' | 'alt'); GS: o sayfanın durumu
  const SAYFA_AD = { ana: 'Ana sayfa', kategori: 'Kategori sayfası', urun: 'Ürün sayfası', genel: 'Site geneli' };
  const sk = () => gm ? 'genel' : sayfa;
  const api = (y, m, b) => sipApi(y + (y.includes('?') ? '&' : '?') + 'sayfa=' + sk(), m, b);
  const bloklu = () => sayfa !== 'genel' && !gm;
  const yapi = (id) => (D.yapi || []).find((x) => x.id === id);
  const blok = (id) => (T.bloklar || []).find((x) => x.id === id);
  const adi = (b) => b.id[0] === 'b' ? ((yapi(b.id) || {}).ad || b.id) : ((b.ayar && (b.ayar.baslik || b.ayar.metin)) ? String(b.ayar.baslik || b.ayar.metin).slice(0, 48) : (TUR[b.tur] || {}).ad || b.tur);
  const durum = (t, c) => { const d = $e('tmDurum'); if (d) { d.textContent = t; d.className = c || ''; } };
  const yeniId = () => 'n' + Math.random().toString(36).slice(2, 10);
  // Tüm özgün bölümler listede olsun (sunucudaki sıralama kuralıyla aynı)
  const tamamla = () => { if (!bloklu()) return; const S = new Set(T.bloklar.map((b) => b.id)); (D.yapi || []).forEach((p, i) => { if (S.has(p.id)) return; const on = i ? D.yapi[i - 1].id : null, j = on ? T.bloklar.findIndex((x) => x.id === on) : -1; T.bloklar.splice(j + 1, 0, { id: p.id, tur: 'mevcut' }); S.add(p.id); }); const Y = new Set((D.yapi || []).map((p) => p.id)); T.bloklar = T.bloklar.filter((b) => b.id[0] !== 'b' || Y.has(b.id)); };
  const durumYaz = () => { if (!D) return; DEG[sk()] = !!D.degisti; sayfaSecCiz(); durum((gm ? 'Site geneli (tüm sayfalarda ortak)' : SAYFA_AD[sayfa]) + ' · ' + (D.degisti ? 'Yayınlanmamış değişiklikler var · taslak kaydedildi' : (D.yayinda ? 'Yayındaki tema ile aynı' : 'özgün hâli (henüz tema yayınlanmadı)')), D.degisti ? 'd' : 'k'); };
  const sayfaSecCiz = () => document.querySelectorAll('#tmSy [data-tmsy]').forEach((b) => { b.classList.toggle('on', b.dataset.tmsy === sayfa); b.classList.toggle('dg', !!DEG[b.dataset.tmsy]); });
  // ---- kaydetme (taslak) ve önizleme ----
  const kaydet = (hemen) => { clearTimeout(kayitZ); bekle = true; durum('Kaydediliyor…'); kayitZ = setTimeout(async () => { bekle = false; const v = ++kayitV; try { await api('/theme', 'PUT', { data: T }); if (v !== kayitV) return; D.degisti = true; durumYaz(); yenile(); } catch (z) { durum('Kaydedilemedi: ' + z.message, 'd'); } }, hemen ? 0 : 700); };
  const kaydetHemen = async () => { if (!bekle) return; clearTimeout(kayitZ); bekle = false; ++kayitV; try { await api('/theme', 'PUT', { data: T }); D.degisti = true; DEG[sk()] = true; } catch (z) { durum('Kaydedilemedi: ' + z.message, 'd'); } };
  // editörden çıkarken (Geri, başka panel sayfası, sekme kapanışı) bekleyen kayıt kaybolmasın
  const cikisKaydi = () => { if (!bekle || !T) return; clearTimeout(kayitZ); bekle = false; try { fetch('/api/v1/theme?sayfa=' + sk(), { method: 'PUT', keepalive: true, credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ data: T }) }).catch(() => {}); } catch (z) {} };
  addEventListener('hashchange', () => { if ((location.hash || '').split('/')[0] !== '#tema') cikisKaydi(); }); addEventListener('pagehide', cikisKaydi);
  // ---- site geneli: başka bir sayfanın editöründen üst bilgi / alt bilgi ----
  const BOLGE = { ust: ['g-duyuru', 'g-arama', 'g-ust', 'g-serit'], alt: ['g-alt', 'g-sutun', 'g-fbot', 'g-tab'] };
  const genelAc = async (bolge, grup) => { await kaydetHemen(); if (!gm) GS = { D, T, sel, form }; gm = bolge; BOLGE[bolge].forEach((g) => acikG.add(g)); if (grup) acikG.add(grup); sekCiz(); $e('tmIc').innerHTML = '<p class="kN">Yükleniyor…</p>';
    try { const d = await api('/theme', 'GET'); D = d; T = d.taslak || { surum: 1, tur: 'genel' }; siteCiz(); durumYaz(); if (grup) { const g = $e('tmGr-' + grup); if (g) g.scrollIntoView({ block: 'start' }); } } catch (z) { await genelKapat(); listeCiz(); durum(z.message, 'd'); } };
  const genelKapat = async () => { if (!gm) return; await kaydetHemen(); const dg = DEG.genel; D = GS.D; T = GS.T; sel = GS.sel; gm = null; GS = null; DEG.genel = dg; sekCiz(); durumYaz(); };
  const fr = () => $e('tmFr');
  const onzYol = () => { if (sayfa === 'kategori') { const v = onzK || ((D && D.kategoriler && D.kategoriler[0]) || {}).v || ''; if (v[0] === '/') return v + '?tema-onizle=1'; const [k, a] = v.split('|'); return '/kategori?k=' + encodeURIComponent(k || '') + (a ? '&alt=' + encodeURIComponent(a) : '') + '&tema-onizle=1'; } if (sayfa === 'urun' && onzU) return '/' + onzU + '?tema-onizle=1'; return '/?tema-onizle=1'; };
  const yenile = () => { const f = fr(); if (!f) return; const y = onzYol(); let su = ''; try { const u = new URL(f.src, location.href); su = u.pathname + u.search; } catch (z) {} let ic = ''; try { ic = f.contentWindow.location.href; } catch (z) {} if (!f.src || su.replace(/&r=\d+$/, '') !== y) f.src = y; else if (/tema-onizle/.test(ic)) try { f.contentWindow.location.reload(); } catch (z) { f.src = y + '&r=' + Date.now(); } else f.src = y + '&r=' + Date.now(); }; // sayfa betiği adresi değiştirmiş olabilir (ör. ürün seçeneği ?s=): önizleme işareti kaybolmasın
  const olcu = () => { const c = $e('tmCer'), f = fr(); if (!c || !f) return; c.className = 'tmCer ' + cihaz; const W = c.clientWidth, H = c.clientHeight; const gen = cihaz === 'd' ? 1280 : cihaz === 't' ? 820 : 390;
    const k = cihaz === 'd' ? Math.min(1, W / gen) : Math.min(1, (W - 24) / gen); f.style.width = gen + 'px'; f.style.height = ((cihaz === 'd' ? H : H - 24) / k) + 'px'; f.style.transform = k < 1 ? `scale(${k})` : ''; f.style.marginLeft = cihaz === 'd' ? '0' : ''; c.style.justifyContent = cihaz === 'd' ? 'flex-start' : 'center'; if (k < 1 && cihaz !== 'd') { f.style.marginLeft = ((W - gen * k) / 2) + 'px'; c.style.justifyContent = 'flex-start'; } };
  const vurgula = (kaydir) => { try { fr().contentWindow.postMessage({ tema: 'vurgula', id: sel, kaydir }, location.origin); } catch (z) {} };
  addEventListener('message', (e) => { if (e.origin !== location.origin || !e.data || !e.data.tema || !T) return; if (e.data.tema === 'sec' && e.data.id && /^g-/.test(e.data.id)) { const gi = e.data.id === 'g-alt' ? 'g-sutun' : e.data.id, bo = /^g-(alt|tab)$/.test(e.data.id) ? 'alt' : 'ust'; if (sayfa === 'genel' || gm === bo) { const g = $e('tmGr-' + gi); if (g) { g.open = true; acikG.add(gi); g.scrollIntoView({ block: 'start', behavior: 'smooth' }); } } else genelAc(bo, gi); return; } if (e.data.tema === 'sec' && e.data.id && !gm && bloklu() && blok(e.data.id)) { sek = 'bolum'; sekCiz(); ac(e.data.id, false); } if (e.data.tema === 'hazir') { vurgula(bekleK); bekleK = false; } });
  addEventListener('resize', () => { if (location.hash === '#tema') olcu(); });
  // ---- sol: liste ----
  const sekCiz = () => { const K = document.querySelector('#v-tema .tmSek'); if (K) { K.hidden = !bloklu(); const g = K.querySelector('[data-sek="genel"]'); if (g) g.textContent = sayfa === 'ana' ? 'Sayfa görünümü' : 'Sayfa ayarları'; } document.querySelectorAll('#v-tema .tmSek button').forEach((b) => b.classList.toggle('on', b.dataset.sek === sek)); };
  const listeCiz = () => { form = null;
    $e('tmIc').innerHTML = `<button type="button" class="tmRs" data-gbolge="ust"><span class="tmRsI" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M7 6.5h.01M10 6.5h.01"/></svg></span><span class="tmRa"><b>Üst bilgi ve menü</b><small>Tüm sayfalarda ortak · duyuru, arama, menüler</small></span><span class="tmRsO" aria-hidden="true">›</span></button><div class="tmL" id="tmL">${T.bloklar.map((b, i) => `<div class="tmR${b.gizli ? ' gz' : ''}${b.id === sel ? ' sec' : ''}" draggable="true" data-id="${b.id}" data-i="${i}"><span class="tmTut" aria-hidden="true">⋮⋮</span><span class="tmRa"><b>${E(adi(b))}</b><small>${b.id[0] === 'b' ? ((n) => { const t = String(n || '').toLocaleLowerCase('tr'); return /hero|giriş/.test(t) ? 'Giriş görseli' : /sık sorulan|sss/.test(t) ? 'Sık sorulanlar' : /yorum|diyor/.test(t) ? 'Müşteri yorumları' : /kargo|ücretsiz|güven/.test(t) ? 'Güven şeridi' : /blog|yazı/.test(t) ? 'Blog yazıları' : /takvim|ne ekilir|ekim/.test(t) ? 'Takvim' : /bülten|abone/.test(t) ? 'Bülten' : /çeşit|kategori|grup|ne yetiştir/.test(t) ? 'Kategori kartları' : /hangi|nasıl|rehber|uygun/.test(t) ? 'Rehber' : /tercih|çok satan|öne çıkan|ürün|set|tohum|fide|çiçek|aromatik|ata /.test(t) ? 'Ürün rafı' : 'İçerik bölümü'; })(adi(b)) + (b.alanlar && Object.keys(b.alanlar).length ? ' · düzenlendi' : '') : E((TUR[b.tur] || {}).ad || b.tur)}${b.kosul ? (b.kosul.tur === 'urun' ? ' · seçili ürünlerde' : ' · seçili kategorilerde') : ''}${b.yer === 'buy' ? ' · satın alma kutusunda' : ''}${b.gm ? ' · telefonda gizli' : ''}${b.gd ? ' · masaüstünde gizli' : ''}</small></span><button type="button" data-goz title="${b.gizli ? 'Göster' : 'Gizle'}" aria-label="${b.gizli ? 'Göster' : 'Gizle'}">${b.gizli ? '<svg viewBox="0 0 24 24"><path d="M3 3l18 18M10.6 6.1A9.6 9.6 0 0 1 12 6c5 0 9 6 9 6a16 16 0 0 1-2.9 3.4M6.6 6.6C4.3 8.1 3 12 3 12s4 6 9 6a8.6 8.6 0 0 0 4-.9"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>'}</button><button type="button" data-men aria-label="Diğer işlemler">⋯</button></div>`).join('')}</div><button type="button" class="tmEk" id="tmEkle">+ Blok ekle</button><button type="button" class="tmRs" data-gbolge="alt"><span class="tmRsI" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 15h18M7 17.5h4M14 17.5h3"/></svg></span><span class="tmRa"><b>Alt bilgi (footer)</b><small>Tüm sayfalarda ortak · sütunlar, sosyal medya, telefon menüsü</small></span><span class="tmRsO" aria-hidden="true">›</span></button><p class="kN" style="margin:10px 2px 0;font-size:12px">Sürükleyerek sıralayın; önizlemede bir bölüme tıklayınca ayarları açılır. Değişiklikler taslağa kaydedilir, “Yayınla” deyince sitede görünür.${sayfa !== 'ana' ? ' Bu sayfadaki bölümler her ' + (sayfa === 'urun' ? 'ürün' : 'kategori') + ' için ortaktır; gizlenen bölüm bu sayfa türünün tümünde gizlenir.' : ''}</p>`;
  };
  const tasi = (i, j) => { if (j < 0 || j >= T.bloklar.length || i === j) return; const [x] = T.bloklar.splice(i, 1); T.bloklar.splice(j, 0, x); };
  const menu = (btn, b) => { kapatMn(); const i = T.bloklar.indexOf(b), m = document.createElement('div'); m.className = 'tmMn'; m.id = 'tmRm'; m.style.cssText = 'right:6px;top:auto;min-width:190px';
    m.innerHTML = `<button type="button" data-a="ac">Düzenle</button><button type="button" data-a="yuk"${i ? '' : ' disabled'}>↑ Yukarı taşı</button><button type="button" data-a="asa"${i < T.bloklar.length - 1 ? '' : ' disabled'}>↓ Aşağı taşı</button>${b.id[0] === 'n' ? '<button type="button" data-a="kop">Kopyala</button><div class="ay"></div><button type="button" class="r" data-a="sil">Sil</button>' : (b.alanlar && Object.keys(b.alanlar).length ? '<div class="ay"></div><button type="button" class="r" data-a="ozg">Metin ve görselleri özgüne döndür</button>' : '')}`;
    const r = btn.closest('.tmR'); r.style.position = 'relative'; r.appendChild(m);
    m.onclick = (e) => { e.stopPropagation(); const a = e.target.closest('button'); if (!a || a.disabled) return; const k = a.dataset.a;
      if (k === 'sil' || k === 'ozg') { if (a.dataset.onay !== '1') { a.dataset.onay = '1'; a.textContent = k === 'sil' ? 'Silmeyi onayla' : 'Onayla: özgüne döndür'; return; } }
      if (k === 'ac') { kapatMn(); ac(b.id, true); return; }
      if (k === 'yuk') tasi(i, i - 1); if (k === 'asa') tasi(i, i + 1);
      if (k === 'kop') { const y = JSON.parse(JSON.stringify(b)); y.id = yeniId(); T.bloklar.splice(i + 1, 0, y); sel = y.id; }
      if (k === 'sil') { T.bloklar.splice(i, 1); if (sel === b.id) sel = null; }
      if (k === 'ozg') b.alanlar = {};
      kapatMn(); listeCiz(); kaydet(true); };
  };
  const kapatMn = () => { const m = $e('tmRm'); if (m) m.remove(); };
  // ---- form ----
  const yolAl = (o, y) => y.split('.').reduce((a, k) => (a == null ? undefined : a[k]), o);
  const yolKoy = (o, y, v) => { const P = y.split('.'); let a = o; for (let i = 0; i < P.length - 1; i++) { if (a[P[i]] == null || typeof a[P[i]] !== 'object') a[P[i]] = /^\d+$/.test(P[i + 1]) ? [] : {}; a = a[P[i]]; } if (v === undefined) delete a[P[P.length - 1]]; else a[P[P.length - 1]] = v; };
  const alanHtml = (k, tur, et, sec, kok, deger, yer) => { const y = kok + k, v = deger === undefined ? yolAl(T_OBJ(), y) : deger, id = 'tmA_' + y.replace(/\W/g, '_');
    if (tur === 'onay') return `<label class="ck"><input type="checkbox" data-y="${y}" data-t="onay" ${v ? 'checked' : ''}> ${E(et)}</label>`;
    if (tur === 'secim') return `<label class="a" for="${id}">${E(et)}<select id="${id}" data-y="${y}" data-t="secim">${sec.map(([a, b]) => `<option value="${E(a)}"${String(v ?? sec[0][0]) === String(a) ? ' selected' : ''}>${E(b)}</option>`).join('')}</select></label>`;
    if (tur === 'kategori') return `<label class="a" for="${id}">${E(et)}<select id="${id}" data-y="${y}" data-t="secim"><option value="">Seçin</option>${KATS.map(([a, b]) => `<option value="${a}"${v === a ? ' selected' : ''}>${E(b)}</option>`).join('')}</select></label>`;
    if (tur === 'sayi') return `<label class="a" for="${id}">${E(et)}<input type="number" id="${id}" data-y="${y}" data-t="sayi" min="${sec[0]}" max="${sec[1]}" value="${E(v ?? '')}"></label>`;
    if (tur === 'uzun') return `<label class="a" for="${id}">${E(et)}<textarea id="${id}" data-y="${y}" data-t="metin" placeholder="${E(yer || '')}">${E(v ?? '')}</textarea><small>**kalın**, *vurgu*; boş satır yeni paragraf</small></label>`;
    if (tur === 'url') return `<label class="a" for="${id}">${E(et)}<input type="text" id="${id}" data-y="${y}" data-t="url" value="${E(v ?? '')}" placeholder="${E(yer || '/kategori?k=sebze ya da https://…')}" inputmode="url" spellcheck="false"></label>`;
    if (tur === 'renk') return `<label class="a">${E(et)}<span class="tmRk"><input type="color" data-y="${y}" data-t="renkc" value="${E(v || '#ffffff')}" aria-label="${E(et)}"><input type="text" data-y="${y}" data-t="renk" value="${E(v || '')}" placeholder="Varsayılan" maxlength="7" spellcheck="false"><button type="button" data-temiz="${y}" title="Varsayılana dön" aria-label="Rengi temizle">×</button></span></label>`;
    if (tur === 'gorsel') return `<div class="a"><label class="a" for="${id}" style="margin-bottom:5px">${E(et)}</label><div class="tmGs"><span class="on" style="${v ? `background-image:url('${E(v)}')` : ''}">${v ? '' : 'Görsel yok'}</span><span class="al"><input type="text" id="${id}" data-y="${y}" data-t="url" value="${E(v ?? '')}" placeholder="${E(yer || 'Görsel adresi')}" spellcheck="false"><span class="bt"><label>Yükle<input type="file" accept="image/webp,image/jpeg,image/png,image/avif" data-yukle="${y}"></label>${v ? `<button type="button" data-temiz="${y}">Kaldır</button>` : ''}</span></span></div></div>`;
    if (tur === 'urunler') return `<div class="a"><b style="font-size:12.5px">${E(et)}</b><div class="tmUr" data-urunler="${y}">${(v || []).map((s, i) => `<div class="tmUrS" data-s="${E(s)}">${UR[s] && UR[s].gorsel ? `<img src="${E(UR[s].gorsel)}" alt="">` : '<i></i>'}<span style="min-width:0"><b>${E(UR[s] ? UR[s].ad : s)}</b>${UR[s] && !UR[s].stok ? '<small>Stokta yok</small>' : ''}</span><span><button type="button" data-ur="yuk" data-yy="${y}" data-i="${i}" aria-label="Yukarı">↑</button><button type="button" data-ur="sil" data-yy="${y}" data-i="${i}" aria-label="Çıkar">×</button></span></div>`).join('') || '<p class="kN" style="margin:0;font-size:12.5px">Henüz ürün seçilmedi.</p>'}</div><input type="text" data-urara="${y}" placeholder="Ürün ara ve ekle…" style="margin-top:6px"><div class="tmUrB" data-urb="${y}" hidden></div></div>`;
    return `<label class="a" for="${id}">${E(et)}<input type="text" id="${id}" data-y="${y}" data-t="metin" value="${E(v ?? '')}" placeholder="${E(yer || '')}"></label>`;
  };
  let T_SEC = null; const T_OBJ = () => T_SEC;
  const semaHtml = (S, kok, nesne) => S.map(([k, tur, et, sec, kosul]) => { if (kosul && !kosul(nesne || {})) return '';
    if (tur === 'liste') { const L = (nesne && nesne[k]) || []; return `<h4>${E(et)}</h4>${L.map((o, i) => `<div class="tmOg"><div class="tmOgU"><b>${E(sec.ad)} ${i + 1}</b><button type="button" data-og="yuk" data-y="${kok}${k}" data-i="${i}" aria-label="Yukarı"${i ? '' : ' disabled'}>↑</button><button type="button" data-og="asa" data-y="${kok}${k}" data-i="${i}" aria-label="Aşağı"${i < L.length - 1 ? '' : ' disabled'}>↓</button><button type="button" data-og="sil" data-y="${kok}${k}" data-i="${i}" aria-label="Sil">×</button></div>${semaHtml(sec.alan, kok + k + '.' + i + '.', o)}</div>`).join('')}${L.length < sec.en ? `<button type="button" class="tmOgE" data-og="ekle" data-y="${kok}${k}">+ ${E(sec.ad)} ekle</button>` : ''}`; }
    return alanHtml(k, tur, et, sec, kok); }).join('');
  const ac = (id, kaydir) => { const b = blok(id); if (!b) return; sel = id; T_SEC = b; form = id; if (kaydir !== false) bekleK = true;
    let h = `<div class="tmFb"><button type="button" id="tmGeri2">← Bölümler</button><b>${E(adi(b))}</b></div><div class="tmF" id="tmF">`;
    if (b.id[0] === 'b') { const Y = yapi(b.id), A = (Y && Y.alanlar) || [];
      h += A.length ? '<h4>Metinler ve görseller</h4>' : sayfa !== 'ana' ? `<p class="tmBil">Bu bölümün içeriği her ${sayfa === 'urun' ? 'ürün' : 'kategori'} için sayfa tarafından doldurulur. Sırasını değiştirebilir, gizleyebilir ya da arka planını değiştirebilirsiniz. Sabit yazılar (düğme, başlık, güven satırları) “Sayfa ayarları” sekmesinde.</p>` : '<p class="tmBil">Bu bölümün içeriği sayfadaki ürün ve takvim verisinden oluşur; sırasını değiştirebilir, gizleyebilir ya da arka planını değiştirebilirsiniz.</p>';
      h += A.map((x) => { const o = (b.alanlar || {})[x.k] || {}, et = x.tur === 'gorsel' ? 'Görsel' : x.tur === 'baglanti' ? 'Bağlantı' : ({ h1: 'Ana başlık', h2: 'Başlık', h3: 'Ara başlık', h4: 'Ara başlık', p: 'Paragraf', span: 'Üst yazı', b: 'Kalın yazı', small: 'Küçük yazı', figcaption: 'Görsel yazısı' })[x.etiket] || 'Metin';
        if (x.tur === 'metin') return alanHtml('alanlar.' + x.k + '.t', x.uzun || (x.deger || '').length > 70 ? 'uzun' : 'metin', et, null, '', o.t ?? x.deger, x.deger);
        if (x.tur === 'baglanti') return `<div class="tmAl">${x.deger != null ? alanHtml('alanlar.' + x.k + '.t', 'metin', 'Düğme / bağlantı yazısı', null, '', o.t ?? x.deger, x.deger) : ''}${alanHtml('alanlar.' + x.k + '.h', 'url', 'Bağlantı adresi', null, '', o.h ?? x.href, x.href)}</div>`;
        return `<div class="tmAl">${alanHtml('alanlar.' + x.k + '.s', 'gorsel', 'Görsel', null, '', o.s ?? x.src, x.src)}${alanHtml('alanlar.' + x.k + '.a', 'metin', 'Görsel açıklaması (alt metin)', null, '', o.a ?? x.alt, x.alt)}</div>`; }).join('');
      h += '<h4>Görünüm</h4>' + semaHtml(STIL(false), '', b);
    } else { h += (sayfa === 'kategori' || sayfa === 'urun' ? kosulHtml(b) : '') + semaHtml(SEMA[b.tur] || [], 'ayar.', b.ayar || {}) + '<h4>Görünüm</h4>' + semaHtml(STIL(true), '', b); }
    h += '</div>'; $e('tmIc').innerHTML = h; $e('tmIc').scrollTop = 0; vurgula(kaydir !== false);
    // seçili ürünlerin adları
    const ur = [...((b.ayar && b.ayar.urunler) || []), ...((b.kosul && b.kosul.urun) || [])], eks = ur.filter((s) => !UR[s]); if (eks.length) sipApi('/theme/products?s=' + encodeURIComponent(eks.join(',')), 'GET').then((L) => { (L || []).forEach((u) => (UR[u.slug] = u)); if (form === id) ac(id, false); }).catch(() => {});
  };
  // alan değişince: özgün bölümde özgün değerle aynıysa geçersiz kılma silinir
  const degis = (el) => { const y = el.dataset.y, t = el.dataset.t; let v = t === 'onay' ? el.checked : t === 'sayi' ? (el.value === '' ? undefined : +el.value) : el.value;
    if (t === 'renkc') { const tx = el.parentNode.querySelector('[data-t="renk"]'); if (tx) tx.value = v; }
    if (t === 'renk' && v && !/^#[0-9a-f]{6}$/i.test(v)) return;
    if (t === 'secim' && /^(sutun)$/.test(y.split('.').pop())) v = +v;
    if (t === 'secim' && /^sayfa\.(masa|tel|adet)$/.test(y)) v = v === '' ? undefined : +v;
    if (t === 'secim' && y === 'sayfa.sira' && v === '') v = undefined;
    if (/^(sayfa\.sabit\.|abone\.|aciklama$|arama)/.test(y) && t === 'metin' && (v === '' || v === el.dataset.oz)) v = undefined;
    if (y.startsWith('kosul.') || y === 'yer') { if (y === 'kosul.tur') { if (v === 'tum') delete T_SEC.kosul; else T_SEC.kosul = { tur: v, kat: (T_SEC.kosul && T_SEC.kosul.kat) || [], urun: (T_SEC.kosul && T_SEC.kosul.urun) || [] }; ac(T_SEC.id, false); kaydet(); return; } if (y === 'yer') { if (v === 'buy') T_SEC.yer = 'buy'; else delete T_SEC.yer; listeAdi(); kaydet(); return; } }
    if (y.startsWith('alanlar.')) { const [, k, a] = y.split('.'), x = ((yapi(T_SEC.id) || {}).alanlar || []).find((z) => z.k === k), oz = x ? (a === 't' ? x.deger : a === 'h' ? x.href : a === 's' ? x.src : x.alt) : null;
      T_SEC.alanlar = T_SEC.alanlar || {}; const o = T_SEC.alanlar[k] = T_SEC.alanlar[k] || {}; if (v === oz || (v === '' && a !== 't' && a !== 'a')) delete o[a]; else o[a] = v; if (!Object.keys(o).length) delete T_SEC.alanlar[k];
      if (a === 's') { const on = el.closest('.tmGs') && el.closest('.tmGs').querySelector('.on'); if (on) { on.style.backgroundImage = v ? `url('${v.replace(/'/g, '')}')` : ''; on.textContent = v ? '' : 'Görsel yok'; } }
    } else { yolKoy(T_SEC, y, (t === 'renk' || t === 'renkc') && !v ? undefined : v); if (t === 'url' && el.closest('.tmGs')) { const on = el.closest('.tmGs').querySelector('.on'); on.style.backgroundImage = v ? `url('${v.replace(/'/g, '')}')` : ''; on.textContent = v ? '' : 'Görsel yok'; } }
    if ((t === 'secim' || t === 'onay') && T_SEC.id) { const yer = $e('tmIc').scrollTop; ac(T_SEC.id, false); $e('tmIc').scrollTop = yer; }
    else if (t === 'onay' && !T_SEC.id) { const yer = $e('tmIc').scrollTop; formYenile(); $e('tmIc').scrollTop = yer; }
    listeAdi();
    kaydet(); };
  const listeAdi = () => { if (!T_SEC || !T_SEC.id) return; const r = document.querySelector(`#tmL [data-id="${T_SEC.id}"] .tmRa b`); if (r) r.textContent = adi(T_SEC); };
  // ---- genel görünüm ----
  const genelCiz = () => { form = null; T_SEC = { genel: T.genel }; const g = T.genel || (T.genel = {});
    $e('tmIc').innerHTML = `<div class="tmF"><p class="tmBil">Bu ayarlar yalnız ana sayfaya uygulanır. Tüm sayfalarda geçerli renkler, menü ve alt bilgi için üstten “Site geneli”ni seçin.</p>${'<h4>Renkler</h4>' + alanHtml('genel.ana', 'renk', 'Ana renk (düğmeler, bağlantılar)', null, '') + alanHtml('genel.vurgu', 'renk', 'Vurgu rengi (indirim, etiket)', null, '') + alanHtml('genel.koyu', 'renk', 'Başlık rengi', null, '')
      + '<h4>Biçim</h4>' + `<label class="a">Köşe yuvarlaklığı <small>${g.kose ?? 'varsayılan (18 px)'}</small><input type="range" min="0" max="32" step="2" value="${g.kose ?? 18}" data-y="genel.kose" data-t="sayi"></label>`
      + alanHtml('genel.font', 'secim', 'Yazı tipi', [['inter', 'Inter (varsayılan)'], ['sistem', 'Cihazın yazı tipi'], ['georgia', 'Georgia (tırnaklı)']], '') + alanHtml('genel.bfont', 'secim', 'Başlık yazı tipi', [['fraunces', 'Fraunces (varsayılan)'], ['inter', 'Inter'], ['sistem', 'Cihazın yazı tipi'], ['georgia', 'Georgia']], '')
      + '<h4>Üst duyuru şeridi</h4><p class="tmBil">Yalnız ana sayfada geçerli. Boş bırakılırsa “Site geneli”ndeki (o da boşsa sitedeki mevcut) duyurular görünür. En çok 3 duyuru.</p>' + semaHtml([['duyuru', 'liste', 'Duyurular', { en: 3, ad: 'Duyuru', yeni: {}, alan: [['metin', 'metin', 'Metin'], ['link', 'url', 'Bağlantı (isteğe bağlı)']] }]], 'genel.', g)
      + `<button type="button" class="tmSf" data-genelsifir>Genel görünümü varsayılana döndür</button>`}</div>`; };
  // ---- kategori/ürün: blok nerede görünsün ----
  const kosulHtml = (b) => { const k = b.kosul || { tur: 'tum' }, KL = (D && D.kategoriler) || [];
    let h = '<h4>Nerede görünsün</h4>';
    if (sayfa === 'urun') h += alanHtml('yer', 'secim', 'Konum', [['liste', 'Bölümler arasında (listedeki sırasıyla)'], ['buy', 'Satın alma kutusunun içinde (düğmelerin altında)']], '');
    h += alanHtml('kosul.tur', 'secim', 'Hangi sayfalarda', sayfa === 'urun' ? [['tum', 'Tüm ürün sayfalarında'], ['kategori', 'Seçtiğim kategorilerdeki ürünlerde'], ['urun', 'Yalnız seçtiğim ürünlerde']] : [['tum', 'Tüm kategori sayfalarında'], ['kategori', 'Yalnız seçtiğim kategorilerde']], '');
    if (k.tur === 'kategori') h += `<div class="tmKl">${KL.length > 8 ? '<input type="text" data-katara placeholder="Kategori ara…">' : ''}${KL.map((x) => `<label class="ck" data-kl><input type="checkbox" data-kv="${E(x.v)}"${(k.kat || []).includes(x.v) ? ' checked' : ''}> ${E(x.ad)}</label>`).join('') || '<p class="kN" style="margin:0">Kategori bulunamadı.</p>'}</div>${(k.kat || []).length ? '' : '<small class="tmUy">En az bir kategori seçin; seçilmezse blok tüm sayfalarda görünür.</small>'}`;
    if (k.tur === 'urun') h += alanHtml('kosul.urun', 'urunler', 'Seçili ürünler', null, '') + ((k.urun || []).length ? '' : '<small class="tmUy">En az bir ürün seçin; seçilmezse blok tüm ürün sayfalarında görünür.</small>');
    return h; };
  // ---- kategori/ürün: sayfa ayarları ----
  const sabitHtml = (A) => { const SB = (D && D.sabit) || []; if (!SB.length) return ''; return '<h4>Sabit yazılar</h4><p class="tmBil">Boş bırakılan alan sitedeki özgün yazıyı kullanır.</p>' + SB.map((x) => { const v = (A.sabit || {})[x.k]; const at = `data-y="sayfa.sabit.${x.k}" data-t="metin" data-oz="${E(x.deger)}" placeholder="${E(x.deger)}" maxlength="${x.n || 120}"`;
    return `<label class="a">${E(x.ad)}${x.n > 120 ? `<textarea ${at}>${E(v ?? x.deger)}</textarea>` : `<input type="text" ${at} value="${E(v ?? x.deger)}">`}</label>`; }).join(''); };
  const sayfaCiz = () => { form = null; T_SEC = T; T.sayfa = T.sayfa || {}; const A = T.sayfa; let h = '<div class="tmF">';
    if (sayfa === 'kategori') h += '<h4>Ürün ızgarası</h4>' + alanHtml('sayfa.masa', 'secim', 'Masaüstünde sütun', [['', 'Varsayılan (3–4)'], ['3', '3'], ['4', '4'], ['5', '5']], '') + alanHtml('sayfa.tel', 'secim', 'Telefonda sütun', [['', 'Varsayılan (2)'], ['1', '1 (büyük kart)'], ['2', '2']], '')
      + alanHtml('sayfa.adet', 'secim', 'Sayfa başına ürün', [['', '20 (varsayılan)'], ['24', '24'], ['36', '36'], ['48', '48']], '') + alanHtml('sayfa.sira', 'secim', 'Varsayılan sıralama', [['', 'Önerilen'], ['cok', 'Çok satanlar'], ['puan', 'En yüksek puan'], ['ucuz', 'Fiyat: artan'], ['pahali', 'Fiyat: azalan']], '')
      + '<p class="tmBil">Stok tükenen ürünlerin sırası ve listelerde gizlenmesi <a href="#" data-urunayar>Ayarlar › Ürün ve stok</a> sayfasından yönetilir.</p>';
    if (sayfa === 'urun') { const M = (D && D.minis) || [];
      h += '<h4>Güven satırları</h4><p class="tmBil">Satın alma kutusunun altındaki kısa bilgiler.' + (M.length ? ' Şu an: ' + M.map((x) => E(x.b + ' ' + x.t)).join(' · ') + '.' : '') + '</p>' + alanHtml('sayfa.minis_gizli', 'onay', 'Güven satırlarını gösterme', null, '');
      if (!A.minis_gizli) h += A.minis ? semaHtml([['minis', 'liste', 'Satırlar', { en: 4, ad: 'Satır', yeni: {}, alan: [['b', 'metin', 'Kalın yazı'], ['t', 'metin', 'Açıklama']] }]], 'sayfa.', A) + '<button type="button" class="tmSf" data-minisifir>Özgün satırlara dön</button>' : '<button type="button" class="tmOgE" data-minikopya>Satırları düzenle</button>';
      h += '<p class="tmBil">WhatsApp ve “Hemen al” düğmeleri, ekim bilgisi kutuları, “Devamını gör” ve “Birlikte iyi gider” önerilerinin açılıp kapanması <a href="#" data-urunayar>Ayarlar › Ürün ve stok</a> sayfasındadır.</p>'; }
    h += sabitHtml(A) + '</div>'; $e('tmIc').innerHTML = h; };
  // ---- site geneli ----
  const GOZ_A = '<svg viewBox="0 0 24 24"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>', GOZ_K = '<svg viewBox="0 0 24 24"><path d="M3 3l18 18M10.6 6.1A9.6 9.6 0 0 1 12 6c5 0 9 6 9 6a16 16 0 0 1-2.9 3.4M6.6 6.6C4.3 8.1 3 12 3 12s4 6 9 6a8.6 8.6 0 0 0 4-.9"/></svg>';
  const mlEtkin = (base, kayit) => { if (!Array.isArray(kayit) || !kayit.length) return base.map((x) => ({ h: x.h })); const B = new Set(base.map((x) => x.h)), L = kayit.filter((x) => x.yeni || B.has(x.h)), S = new Set(L.map((x) => x.h)); base.forEach((x) => { if (!S.has(x.h)) L.push({ h: x.h }); }); return L; };
  const sutRef = (i) => { const yc = D.yapi.sutunlar[i]; T.sutunlar = T.sutunlar || []; let c = T.sutunlar.find((x) => x.baslik === yc.baslik); if (!c) { c = { baslik: yc.baslik, linkler: [] }; T.sutunlar.push(c); } return c; };
  const mlGor = (key) => { if (key[0] !== 's' || key === 'serit') { const base = (D.yapi || {})[key] || []; return { L: mlEtkin(base, T[key]), base }; } const i = +key.slice(4), yc = D.yapi.sutunlar[i], c = (T.sutunlar || []).find((x) => x.baslik === yc.baslik); return { L: mlEtkin(yc.linkler, c && c.linkler), base: yc.linkler }; };
  const mlRef = (key) => { if (key[0] !== 's' || key === 'serit') { const base = (D.yapi || {})[key] || []; T[key] = mlEtkin(base, T[key]); return { L: T[key], base }; } const i = +key.slice(4), c = sutRef(i); c.linkler = mlEtkin(D.yapi.sutunlar[i].linkler, c.linkler); return { L: c.linkler, base: D.yapi.sutunlar[i].linkler }; };
  const menuEd = (key) => { const { L, base } = mlGor(key), B = Object.fromEntries(base.map((x) => [x.h, x.ad])), at = (i) => `data-ml="${key}" data-i="${i}"`;
    return `<div class="tmML">${L.map((x, i) => `<div class="tmMR${x.gizli ? ' gz' : ''}"><span class="tmMB"><button type="button" data-ma="yuk" ${at(i)}${i ? '' : ' disabled'} aria-label="Yukarı taşı">↑</button><button type="button" data-ma="asa" ${at(i)}${i < L.length - 1 ? '' : ' disabled'} aria-label="Aşağı taşı">↓</button></span>`
      + (x.yeni ? `<span class="tmMI"><input type="text" data-mad ${at(i)} value="${E(x.ad || '')}" placeholder="Bağlantı adı" maxlength="60"><input type="text" data-mlink ${at(i)} value="${E(x.link || '')}" placeholder="/kategori?k=… ya da https://…" spellcheck="false" inputmode="url"></span>` : `<span class="tmMI"><input type="text" data-mad ${at(i)} value="${E(x.ad || B[x.h] || '')}" placeholder="${E(B[x.h] || '')}" maxlength="60" aria-label="${E(B[x.h] || '')}"><small>${E(x.h)}</small></span>`)
      + `<span class="tmMB"><button type="button" data-ma="goz" ${at(i)} title="${x.gizli ? 'Göster' : 'Gizle'}" aria-label="${x.gizli ? 'Göster' : 'Gizle'}">${x.gizli ? GOZ_K : GOZ_A}</button>${x.yeni ? `<button type="button" data-ma="sil" ${at(i)} aria-label="Sil">×</button>` : ''}</span></div>`).join('')}<button type="button" class="tmOgE" data-ma="ekle" data-ml="${key}">+ Bağlantı ekle</button></div>`; };

  // ---- bağlantı alanı + seçici (kategori, sayfa, ürün, özel adres) ----
  const linkAlan = (at, deger, oz) => `<span class="tmLk"><input type="text" ${at} value="${E(deger || '')}" placeholder="${E(oz || '/kategori?k=… ya da https://…')}" spellcheck="false" aria-label="Bağlantı"><button type="button" data-lsec title="Bağlantı seç">Seç</button></span>`;
  const katLink = (v) => v[0] === '/' ? v : (() => { const [k, a] = v.split('|'); return '/kategori?k=' + encodeURIComponent(k) + (a ? '&alt=' + encodeURIComponent(a) : ''); })();
  const sayfaLinkleri = () => { const Y = (gm || sayfa === 'genel') ? (D.yapi || {}) : {}, M = new Map([['/', 'Ana sayfa'], ['/blog', 'Blog']]);
    (Y.sutunlar || []).forEach((c) => (c.linkler || []).forEach((x) => { const h = x.h.replace(/~\d+$/, ''); if (!/[?&]k=/.test(h) && !M.has(h)) M.set(h, x.ad); }));
    (Y.tab || []).forEach((x) => { if (!M.has(x.h)) M.set(x.h, x.ad); }); (Y.ust || []).forEach((x) => { const h = x.h.replace(/~\d+$/, ''); if (!/[?&]k=/.test(h) && !M.has(h)) M.set(h, x.ad); }); return [...M]; };
  let lpZ = null;
  const lpAc = (btn) => { lpKapat(); const sp = btn.closest('.tmLk'), inp = sp.querySelector('input'), d = document.createElement('div'); d.className = 'tmLP'; d.id = 'tmLP';
    d.innerHTML = `<input type="text" data-lpara placeholder="Ara: kategori, sayfa ya da ürün adı…" aria-label="Bağlantı ara"><div class="tmLPL" id="tmLPL"></div><div class="tmLPA"><button type="button" data-lpkapat>Kapat</button></div>`;
    sp.after(d); d._inp = inp; lpCiz(''); d.querySelector('[data-lpara]').focus(); };
  const lpKapat = () => { const d = $e('tmLP'); if (d) d.remove(); };
  const lpCiz = (q, urunler) => { const L = $e('tmLPL'); if (!L) return; q = (q || '').toLocaleLowerCase('tr'); const uy = (t) => !q || String(t).toLocaleLowerCase('tr').includes(q);
    const K = ((D && D.kategoriler) || []).filter((x) => uy(x.ad)), S = sayfaLinkleri().filter(([h, ad]) => uy(ad) || uy(h));
    const sat = (h, ad, alt) => `<button type="button" data-lpsec="${E(h)}"><b>${E(ad)}</b><small>${E(alt || h)}</small></button>`;
    L.innerHTML = (K.length ? '<h5>Kategoriler</h5>' + K.slice(0, 40).map((x) => sat(katLink(x.v), x.ad)).join('') : '') + (S.length ? '<h5>Sayfalar</h5>' + S.map(([h, ad]) => sat(h, ad)).join('') : '')
      + (urunler && urunler.length ? '<h5>Ürünler</h5>' + urunler.slice(0, 12).map((u) => sat('/' + u.slug, u.ad, '/' + u.slug)).join('') : q.length >= 2 ? '<h5>Ürünler</h5><p class="kN" style="margin:4px 8px">Aranıyor…</p>' : '<p class="kN" style="margin:8px">Ürün bağlantısı için ürün adını yazın. Başka bir adres için alana doğrudan yazabilirsiniz.</p>');
    if (q.length >= 2 && !urunler) { clearTimeout(lpZ); lpZ = setTimeout(async () => { try { const U = await sipApi('/theme/products?q=' + encodeURIComponent(q), 'GET'); const a = $e('tmLP') && $e('tmLP').querySelector('[data-lpara]'); if (a && a.value.toLocaleLowerCase('tr') === q) lpCiz(q, U || []); } catch (z) {} }, 300); } };
  // ---- üst menü (ağaç): üst öğeler + açılır menü alt bağlantıları; masaüstü, açılır menü ve telefon menüsü birlikte ----
  const acikM = new Set();
  const ustBase = () => (D.yapi && D.yapi.ust) || [];
  const ustRef = () => { T.ust = mlEtkin(ustBase(), T.ust); return T.ust; };
  const ustB = (x) => ustBase().find((b) => b.h === x.h) || null;
  const altRef = (x) => { const b = ustB(x); x.alt = mlEtkin((b && b.alt) || [], x.alt); return x.alt; };
  const GOZ = (g) => g ? GOZ_K : GOZ_A;
  const ustEd = () => { const L = mlEtkin(ustBase(), T.ust), Y = (D.yapi || {}); const ok = (a, i, d, et, ic) => `<button type="button" data-ua="${a}" data-ui="${i}"${d ? ' disabled' : ''} title="${et}" aria-label="${et}">${ic}</button>`;
    return `<div class="tmUM">${L.map((x, i) => { const b = ustB(x), ad = x.ad ?? (b ? b.ad : ''), vur = x.vurgu ?? (b ? b.vurgu : false), A = mlEtkin((b && b.alt) || [], x.alt), ac = acikM.has(x.h);
      return `<div class="tmMT${x.gizli ? ' gz' : ''}" data-ui="${i}"><div class="tmMTr"><span class="tmTut" draggable="true" data-udrag="${i}" title="Sürükleyerek taşıyın" aria-hidden="true">⋮⋮</span>`
        + `<input type="text" class="tmMAd" data-uad="${i}" value="${E(ad)}" placeholder="${E(b ? b.ad : 'Menü adı')}" maxlength="60" aria-label="Menü adı">`
        + `<span class="tmMB">${ok('yuk', i, !i, 'Yukarı taşı', '↑')}${ok('asa', i, i === L.length - 1, 'Aşağı taşı', '↓')}<button type="button" data-ua="vur" data-ui="${i}" class="${vur ? 'on' : ''}" title="${vur ? 'Vurguyu kaldır' : 'Vurgulu göster (renkli)'}" aria-pressed="${vur}">★</button>${ok('goz', i, false, x.gizli ? 'Göster' : 'Gizle', GOZ(x.gizli))}${x.yeni ? ok('sil', i, false, 'Sil', '×') : ''}</span></div>`
        + `<div class="tmMTb"><label class="tmMk">Bağlantı ${linkAlan(`data-ulink="${i}"`, x.yeni ? x.link : x.link || '', b ? b.h : '')}</label>`
        + `<button type="button" class="tmAcK" data-ua="ac" data-ui="${i}" aria-expanded="${ac}">${ac ? '▾' : '▸'} Açılır menü ${A.length ? `(${A.filter((y) => !y.gizli).length} bağlantı)` : '(yok)'}</button>`
        + (ac ? `<div class="tmMAlt">${A.length ? '' : '<p class="tmBil">Bu öğenin açılır menüsü yok. Bağlantı ekleyince masaüstünde açılır menü, telefonda açılır liste olur.</p>'}${A.map((y, j) => { const bb = ((b && b.alt) || []).find((z) => z.h === y.h), at = (a, d, et, ic) => `<button type="button" data-ua="${a}" data-ui="${i}" data-uj="${j}"${d ? ' disabled' : ''} title="${et}" aria-label="${et}">${ic}</button>`;
            return `<div class="tmMS${y.gizli ? ' gz' : ''}"><div class="tmMTr"><input type="text" data-uaad="${i}.${j}" value="${E(y.ad ?? (bb ? bb.ad : ''))}" placeholder="${E(bb ? bb.ad : 'Bağlantı adı')}" maxlength="60" aria-label="Alt bağlantı adı"><span class="tmMB">${at('ayuk', !j, 'Yukarı taşı', '↑')}${at('aasa', j === A.length - 1, 'Aşağı taşı', '↓')}${at('agoz', false, y.gizli ? 'Göster' : 'Gizle', GOZ(y.gizli))}${y.yeni ? at('asil', false, 'Sil', '×') : ''}</span></div>${linkAlan(`data-ualink="${i}.${j}"`, y.link || '', bb ? bb.h : '')}</div>`; }).join('')}<button type="button" class="tmMEk" data-ua="altekle" data-ui="${i}">+ Alt bağlantı ekle</button></div>` : '')
        + `</div></div>`; }).join('')}</div><button type="button" class="tmEk" data-ua="ekle">+ Menü öğesi ekle</button>${L.filter((x) => !x.gizli && (!x.yeni || (x.ad && x.link))).length > ustBase().length ? '<p class="tmBil tmUy" style="margin-top:8px">Menüde özgün hâlinden fazla öğe var: masaüstünde yazılar biraz küçülür, uzun adlar iki satıra inebilir. Önizlemede kontrol edin.</p>' : ''}${Y.pan ? '<p class="tmBil" style="margin-top:8px">Telefondaki yan menü bu listeyi izler: adlar, sıra, gizlenen öğeler ve alt bağlantılar orada da uygulanır.</p>' : ''}`; };
  const ustIslem = (b) => { const k = b.dataset.ua, L = ustRef(), i = +b.dataset.ui, j = +b.dataset.uj, x = L[i];
    if (k === 'ekle') { if (L.length >= 30) return; const n = { yeni: true, h: 'n' + Math.random().toString(36).slice(2, 9), ad: '', link: '' }; L.push(n); acikM.add(n.h); }
    if (k === 'ac') { if (acikM.has(x.h)) acikM.delete(x.h); else acikM.add(x.h); }
    if (k === 'yuk' && i) L.splice(i - 1, 0, L.splice(i, 1)[0]); if (k === 'asa' && i < L.length - 1) L.splice(i + 1, 0, L.splice(i, 1)[0]);
    if (k === 'goz') x.gizli = !x.gizli; if (k === 'sil') L.splice(i, 1);
    if (k === 'vur') { const bb = ustB(x), simdi = x.vurgu ?? (bb ? bb.vurgu : false); x.vurgu = !simdi; if (bb && x.vurgu === bb.vurgu) delete x.vurgu; }
    if (/^a/.test(k) && k !== 'ac') { const A = altRef(x);
      if (k === 'altekle') { if (A.length >= 40) return; A.push({ yeni: true, h: 'n' + Math.random().toString(36).slice(2, 9), ad: '', link: '' }); }
      if (k === 'ayuk' && j) A.splice(j - 1, 0, A.splice(j, 1)[0]); if (k === 'aasa' && j < A.length - 1) A.splice(j + 1, 0, A.splice(j, 1)[0]);
      if (k === 'agoz') A[j].gizli = !A[j].gizli; if (k === 'asil') A.splice(j, 1); }
    const yer = $e('tmIc').scrollTop; siteCiz(); $e('tmIc').scrollTop = yer;
    if (k === 'ekle') { const q = $e('tmIc').querySelectorAll('[data-uad]'); if (q.length) q[q.length - 1].focus(); } if (k === 'altekle') { const q = $e('tmIc').querySelectorAll(`[data-uaad^="${i}."]`); if (q.length) q[q.length - 1].focus(); }
    if (k !== 'ac') kaydet(); };
  const ustYaz = (el) => { const L = ustRef();
    if (el.dataset.uad !== undefined) { const x = L[+el.dataset.uad], b = ustB(x), v = el.value.trim(); if (x.yeni) x.ad = el.value; else if (!v || (b && v === b.ad)) delete x.ad; else x.ad = el.value; }
    else if (el.dataset.ulink !== undefined) { const x = L[+el.dataset.ulink], b = ustB(x), v = el.value.trim(); if (x.yeni) x.link = v; else if (!v || (b && v === b.h)) delete x.link; else x.link = v; }
    else { const [i, j] = (el.dataset.uaad ?? el.dataset.ualink).split('.').map(Number), x = L[i], A = altRef(x), y = A[j], bb = ((ustB(x) || {}).alt || []).find((z) => z.h === y.h), v = el.value.trim();
      if (el.dataset.uaad !== undefined) { if (y.yeni) y.ad = el.value; else if (!v || (bb && v === bb.ad)) delete y.ad; else y.ad = el.value; } else { if (y.yeni) y.link = v; else if (!v || (bb && v === bb.h)) delete y.link; else y.link = v; } }
    kaydet(); };
  // ---- alt bilgi sütunları ----
  const sutBase = () => (D.yapi && D.yapi.sutunlar) || [];
  const sutEtkin = (kayit) => { const B = sutBase(); if (!Array.isArray(kayit) || !kayit.length) return B.map((c) => ({ baslik: c.baslik })); const S = new Set(B.map((c) => c.baslik)), L = kayit.filter((c) => c.yeni || S.has(c.baslik)), V = new Set(L.map((c) => c.baslik)); B.forEach((c) => { if (!V.has(c.baslik)) L.push({ baslik: c.baslik }); }); return L; };
  const sutRef2 = () => { T.sutunlar = sutEtkin(T.sutunlar); return T.sutunlar; };
  const sutB = (c) => sutBase().find((b) => b.baslik === c.baslik) || null;
  const acikS = new Set();
  const sutEd = () => { const L = sutEtkin(T.sutunlar); const ok = (a, i, d, et, ic, j) => `<button type="button" data-sa="${a}" data-si="${i}"${j != null ? ` data-sj="${j}"` : ''}${d ? ' disabled' : ''} title="${et}" aria-label="${et}">${ic}</button>`;
    return `<div class="tmUM">${L.map((c, i) => { const b = sutB(c), ac = acikS.has(c.baslik), ilet = b && b.iletisim, LK = ilet ? [] : mlEtkin((b && b.linkler) || [], c.linkler);
      return `<div class="tmMT${c.gizli ? ' gz' : ''}"><div class="tmMTr"><input type="text" class="tmMAd" data-sad="${i}" value="${E(c.ad ?? (b ? b.baslik : ''))}" placeholder="${E(b ? b.baslik : 'Sütun başlığı')}" maxlength="60" aria-label="Sütun başlığı">`
        + `<span class="tmMB">${ok('yuk', i, !i, 'Sola taşı', '↑')}${ok('asa', i, i === L.length - 1, 'Sağa taşı', '↓')}${ok('goz', i, false, c.gizli ? 'Göster' : 'Gizle', GOZ(c.gizli))}${c.yeni ? ok('sil', i, false, 'Sütunu sil', '×') : ''}</span></div>`
        + (ilet ? '<p class="tmBil" style="margin:6px 0 0">Adres, telefon ve e-posta <a href="#" data-magaza>Ayarlar › Mağaza</a> sayfasından gelir.</p>' : `<div class="tmMTb"><button type="button" class="tmAcK" data-sa="ac" data-si="${i}" aria-expanded="${ac}">${ac ? '▾' : '▸'} Bağlantılar (${LK.filter((y) => !y.gizli).length})</button>`
          + (ac ? `<div class="tmMAlt">${LK.map((y, j) => { const bb = ((b && b.linkler) || []).find((z) => z.h === y.h); return `<div class="tmMS${y.gizli ? ' gz' : ''}"><div class="tmMTr"><input type="text" data-slad="${i}.${j}" value="${E(y.ad ?? (bb ? bb.ad : ''))}" placeholder="${E(bb ? bb.ad : 'Bağlantı adı')}" maxlength="60" aria-label="Bağlantı adı"><span class="tmMB">${ok('lyuk', i, !j, 'Yukarı taşı', '↑', j)}${ok('lasa', i, j === LK.length - 1, 'Aşağı taşı', '↓', j)}${ok('lgoz', i, false, y.gizli ? 'Göster' : 'Gizle', GOZ(y.gizli), j)}${y.yeni ? ok('lsil', i, false, 'Sil', '×', j) : ''}</span></div>${linkAlan(`data-sllink="${i}.${j}"`, y.link || '', bb ? bb.h : '')}</div>`; }).join('')}<button type="button" class="tmMEk" data-sa="lekle" data-si="${i}">+ Bağlantı ekle</button></div>` : '') + '</div>')
        + '</div>'; }).join('')}</div><button type="button" class="tmEk" data-sa="ekle"${L.length >= 8 ? ' disabled' : ''}>+ Sütun ekle</button>`; };
  const sutIslem = (b) => { const k = b.dataset.sa, L = sutRef2(), i = +b.dataset.si, j = +b.dataset.sj, c = L[i];
    if (k === 'ekle') { if (L.length >= 8) return; const n = { yeni: true, baslik: 'n' + Math.random().toString(36).slice(2, 9), ad: 'Yeni sütun', linkler: [] }; L.push(n); acikS.add(n.baslik); }
    if (k === 'ac') { if (acikS.has(c.baslik)) acikS.delete(c.baslik); else acikS.add(c.baslik); }
    if (k === 'yuk' && i) L.splice(i - 1, 0, L.splice(i, 1)[0]); if (k === 'asa' && i < L.length - 1) L.splice(i + 1, 0, L.splice(i, 1)[0]);
    if (k === 'goz') c.gizli = !c.gizli; if (k === 'sil') L.splice(i, 1);
    if (/^l/.test(k)) { const bb = sutB(c); c.linkler = mlEtkin((bb && bb.linkler) || [], c.linkler); const A = c.linkler;
      if (k === 'lekle') { if (A.length >= 30) return; A.push({ yeni: true, h: 'n' + Math.random().toString(36).slice(2, 9), ad: '', link: '' }); }
      if (k === 'lyuk' && j) A.splice(j - 1, 0, A.splice(j, 1)[0]); if (k === 'lasa' && j < A.length - 1) A.splice(j + 1, 0, A.splice(j, 1)[0]);
      if (k === 'lgoz') A[j].gizli = !A[j].gizli; if (k === 'lsil') A.splice(j, 1); }
    const yer = $e('tmIc').scrollTop; siteCiz(); $e('tmIc').scrollTop = yer; if (k === 'lekle') { const q = $e('tmIc').querySelectorAll(`[data-slad^="${i}."]`); if (q.length) q[q.length - 1].focus(); }
    if (k !== 'ac') kaydet(); };
  const sutYaz = (el) => { const L = sutRef2();
    if (el.dataset.sad !== undefined) { const c = L[+el.dataset.sad], b = sutB(c), v = el.value.trim(); if (c.yeni) c.ad = el.value; else if (!v || (b && v === b.baslik)) delete c.ad; else c.ad = el.value; }
    else { const [i, j] = (el.dataset.slad ?? el.dataset.sllink).split('.').map(Number), c = L[i], bb0 = sutB(c); c.linkler = mlEtkin((bb0 && bb0.linkler) || [], c.linkler); const y = c.linkler[j], bb = ((bb0 && bb0.linkler) || []).find((z) => z.h === y.h), v = el.value.trim();
      if (el.dataset.slad !== undefined) { if (y.yeni) y.ad = el.value; else if (!v || (bb && v === bb.ad)) delete y.ad; else y.ad = el.value; } else { if (y.yeni) y.link = v; else if (!v || (bb && v === bb.h)) delete y.link; else y.link = v; } }
    kaydet(); };
  // ---- telefon alt menüsü ----
  const tabBase = () => (D.yapi && D.yapi.tab) || [];
  const tabEd = () => { const L = mlEtkin(tabBase(), T.tab); const ok = (a, i, d, et, ic) => `<button type="button" data-ta="${a}" data-ti="${i}"${d ? ' disabled' : ''} title="${et}" aria-label="${et}">${ic}</button>`;
    return `<p class="tmBil">Telefonda ekranın altında sabit duran menü. Simgeler değişmez; ad, sıra ve bağlantı değiştirilebilir.</p><div class="tmUM">${L.map((x, i) => { const b = tabBase().find((y) => y.h === x.h);
      return `<div class="tmMT${x.gizli ? ' gz' : ''}"><div class="tmMTr"><input type="text" class="tmMAd" data-tad="${i}" value="${E(x.ad ?? (b ? b.ad : ''))}" placeholder="${E(b ? b.ad : '')}" maxlength="20" aria-label="Menü adı"><span class="tmMB">${ok('yuk', i, !i, 'Sola taşı', '↑')}${ok('asa', i, i === L.length - 1, 'Sağa taşı', '↓')}${ok('goz', i, false, x.gizli ? 'Göster' : 'Gizle', GOZ(x.gizli))}</span></div><label class="tmMk">Bağlantı ${linkAlan(`data-tlink="${i}"`, x.link || '', b ? b.h : '')}</label></div>`; }).join('')}</div>`; };
  const tabIslem = (b) => { const k = b.dataset.ta, i = +b.dataset.ti, L = (T.tab = mlEtkin(tabBase(), T.tab));
    if (k === 'yuk' && i) L.splice(i - 1, 0, L.splice(i, 1)[0]); if (k === 'asa' && i < L.length - 1) L.splice(i + 1, 0, L.splice(i, 1)[0]); if (k === 'goz') L[i].gizli = !L[i].gizli;
    const yer = $e('tmIc').scrollTop; siteCiz(); $e('tmIc').scrollTop = yer; kaydet(); };
  const tabYaz = (el) => { const L = (T.tab = mlEtkin(tabBase(), T.tab)), x = L[+(el.dataset.tad ?? el.dataset.tlink)], b = tabBase().find((y) => y.h === x.h), v = el.value.trim();
    if (el.dataset.tad !== undefined) { if (!v || (b && v === b.ad)) delete x.ad; else x.ad = el.value; } else { if (!v || (b && v === b.h)) delete x.link; else x.link = v; } kaydet(); };
  // ---- sosyal medya, telif, ödeme logoları ----
  const sosEd = () => { const Y = D.yapi || {}, TR = Y.sosyal_turler || [], so = T.sosyal || Object.fromEntries((Y.sosyal || []).map((x) => [x.ag, x.h]));
    return '<p class="tmBil">Adresi boş bırakılan hesap gösterilmez.</p>' + TR.map((t) => `<label class="a">${E(t.ad)}<input type="text" data-sos="${t.k}" value="${E(so[t.k] || '')}" placeholder="https://…" spellcheck="false"></label>`).join(''); };
  const sosYaz = (el) => { const Y = D.yapi || {}; if (!T.sosyal) T.sosyal = Object.fromEntries((Y.sosyal || []).map((x) => [x.ag, x.h])); T.sosyal[el.dataset.sos] = el.value.trim(); kaydet(); };
  const acikG = new Set(['g-renk']);
  const siteCiz = () => { form = null; T_SEC = T; const Y = D.yapi || {}; T.renk = T.renk || {}; const r = T.renk;
    const grup = (id, bas, ic) => gm && !BOLGE[gm].includes(id) ? '' : `<details class="tmGr" id="tmGr-${id}" data-g="${id}"${acikG.has(id) ? ' open' : ''}><summary>${E(bas)}</summary><div class="tmF">${ic}</div></details>`;
    const inp = (y, et, oz, n = 120) => `<label class="a">${E(et)}<input type="text" data-y="${y}" data-t="metin" data-oz="${E(oz || '')}" value="${E(yolAl(T, y) ?? oz ?? '')}" placeholder="${E(oz || '')}" maxlength="${n}"></label>`;
    let h = gm ? `<div class="tmFb"><button type="button" id="tmGeri3">← Bölümler</button><b>${gm === 'ust' ? 'Üst bilgi ve menü' : 'Alt bilgi (footer)'}</b></div><p class="tmBil tmOrt">Tüm sayfalarda ortaktır: burada yaptığınız değişiklik ana sayfa, kategori ve ürün sayfalarının hepsinde görünür. “Yayınla” ile birlikte yayınlanır.</p>` : '<p class="tmBil" style="margin:0 0 10px">Bu ayarlar sitenin tüm sayfalarına uygulanır. Önizlemede üst bilgiye ya da alt bilgiye tıklayınca ilgili bölüm açılır.</p>';
    h += grup('g-renk', 'Renkler ve yazı tipi', alanHtml('renk.ana', 'renk', 'Ana renk (düğmeler, bağlantılar)', null, '') + alanHtml('renk.vurgu', 'renk', 'Vurgu rengi (indirim, etiket)', null, '') + alanHtml('renk.koyu', 'renk', 'Başlık rengi', null, '')
      + `<label class="a">Köşe yuvarlaklığı <small>${r.kose ?? 'varsayılan (18 px)'}</small><input type="range" min="0" max="32" step="2" value="${r.kose ?? 18}" data-y="renk.kose" data-t="sayi"></label>`
      + alanHtml('renk.font', 'secim', 'Yazı tipi', [['inter', 'Inter (varsayılan)'], ['sistem', 'Cihazın yazı tipi'], ['georgia', 'Georgia (tırnaklı)']], '') + alanHtml('renk.bfont', 'secim', 'Başlık yazı tipi', [['fraunces', 'Fraunces (varsayılan)'], ['inter', 'Inter'], ['sistem', 'Cihazın yazı tipi'], ['georgia', 'Georgia']], ''));
    h += grup('g-duyuru', 'Üst duyuru şeridi', alanHtml('duyuru_gizli', 'onay', 'Duyuru şeridini gösterme', null, '') + (T.duyuru_gizli ? '' : `<p class="tmBil">Şu an: ${(Y.duyuru || []).map((x) => E(x.metin)).join(' · ') || '—'}. Aşağıya duyuru eklerseniz bunların yerine geçer (en çok 4).</p>` + semaHtml([['duyuru', 'liste', 'Duyurular', { en: 4, ad: 'Duyuru', yeni: {}, alan: [['metin', 'metin', 'Metin (**kalın** yazılabilir)'], ['link', 'url', 'Bağlantı (isteğe bağlı)']] }]], '', T)));
    if (Y.arama != null) h += grup('g-arama', 'Arama kutusu', inp('arama', 'Arama kutusundaki yazı', Y.arama, 80) + (Y.arama_m != null ? inp('arama_m', 'Telefonda arama kutusundaki yazı', Y.arama_m, 80) : ''));
    if (Y.ust) h += grup('g-ust', 'Üst menü', '<p class="tmBil">Adı değiştirmek için yazın; ↑↓ ya da ⋮⋮ ile sıralayın; ★ öğeyi renkli gösterir. “Açılır menü” ile alt bağlantıları düzenleyin.</p>' + ustEd());
    if (Y.serit) h += grup('g-serit', 'Kategori şeridi', '<p class="tmBil">Üst bilginin altındaki kategori bağlantıları (telefonda kaydırılan şerit).</p>' + menuEd('serit'));
    let alt = '';
    if (Y.abone) { const A = T.abone || {}; alt += '<h4>Bülten (abone) alanı</h4>' + `<label class="ck"><input type="checkbox" data-y="abone.gizli" data-t="onay"${A.gizli ? ' checked' : ''}> Bülten alanını gösterme</label>` + (A.gizli ? '' : inp('abone.baslik', 'Başlık', Y.abone.baslik) + inp('abone.metin', 'Açıklama', Y.abone.metin, 240) + inp('abone.dugme', 'Düğme yazısı', Y.abone.dugme, 30) + inp('abone.onay', 'Onay metni (düğmenin altında)', Y.abone.onay, 300)); }
    if (Y.aciklama != null) alt += '<h4>Logo altındaki açıklama</h4>' + inp('aciklama', 'Açıklama', Y.aciklama, 300);
    if (alt) h += grup('g-alt', 'Alt bilgi: bülten ve açıklama', alt);
    if ((Y.sutunlar || []).length) h += grup('g-sutun', 'Alt bilgi: sütunlar ve bağlantılar', '<p class="tmBil">Sütun başlığını yazarak değiştirin; ↑↓ ile sıralayın. “Bağlantılar”a tıklayıp bağlantıları düzenleyin ya da yeni bağlantı ekleyin.</p>' + sutEd());
    if (Y.telif != null || (Y.sosyal_turler || []).length) h += grup('g-fbot', 'Alt bilgi: telif, sosyal medya, ödeme', (Y.telif != null ? inp('telif', 'Telif satırı', Y.telif, 160) : '') + ((Y.sosyal_turler || []).length ? '<h4>Sosyal medya</h4>' + sosEd() : '') + (Y.odeme ? `<h4>Ödeme logoları</h4><label class="ck"><input type="checkbox" data-y="odeme_gizli" data-t="onay"${T.odeme_gizli ? ' checked' : ''}> Ödeme logolarını (VISA, Mastercard, TROY) gösterme</label>` : ''));
    if (Y.tab && Y.tab.length) h += grup('g-tab', 'Telefon alt menüsü', tabEd());
    if (!gm) h += '<button type="button" class="tmSf" data-genelsifir style="margin-top:12px">Site genelini özgün hâline döndür</button>';
    $e('tmIc').innerHTML = h; };
  const menuIslem = (b) => { const k = b.dataset.ma, { L } = mlRef(b.dataset.ml), i = +b.dataset.i;
    if (k === 'ekle') { if (L.length >= 30) return; L.push({ yeni: true, h: 'n' + Math.random().toString(36).slice(2, 9), ad: '', link: '' }); }
    if (k === 'yuk' && i) L.splice(i - 1, 0, L.splice(i, 1)[0]); if (k === 'asa' && i < L.length - 1) L.splice(i + 1, 0, L.splice(i, 1)[0]);
    if (k === 'goz') L[i].gizli = !L[i].gizli; if (k === 'sil') L.splice(i, 1);
    const yer = $e('tmIc').scrollTop; siteCiz(); $e('tmIc').scrollTop = yer; if (k === 'ekle') { const x = $e('tmIc').querySelectorAll(`[data-ml="${b.dataset.ml}"][data-mad]`); if (x.length) x[x.length - 1].focus(); } kaydet(); };
  const menuYaz = (el) => { const { L, base } = mlRef(el.dataset.ml), x = L[+el.dataset.i]; if (!x) return;
    if (el.dataset.mad !== undefined) { const B = (base.find((b) => b.h === x.h) || {}).ad, v = el.value.trim(); if (x.yeni) x.ad = el.value; else if (!v || v === B) delete x.ad; else x.ad = el.value; } else x.link = el.value.trim(); kaydet(); };
  // ---- önizlenen kategori / ürün ----
  const onzCiz = () => { const o = $e('tmOnz'); if (!o) return; if (sayfa !== 'kategori' && sayfa !== 'urun') { o.hidden = true; o.innerHTML = ''; return; } o.hidden = false;
    if (sayfa === 'kategori') { const KL = (D && D.kategoriler) || []; if (!onzK && KL[0]) onzK = KL[0].v; o.innerHTML = `<label class="a">Önizlenen kategori<select id="tmOnzK">${KL.map((x) => `<option value="${E(x.v)}"${x.v === onzK ? ' selected' : ''}>${E(x.ad)}</option>`).join('')}</select></label>`; return; }
    o.innerHTML = `<div class="a"><span class="tmOu">Önizlenen ürün: <b>${E(onzU ? (UR[onzU] ? UR[onzU].ad : onzU) : 'seçilmedi')}</b></span><input type="text" data-urara="onz" placeholder="Başka bir ürünle önizle: ürün ara…"><div class="tmUrB" data-urb="onz" hidden></div></div>`; };
  // ---- kütüphane ----
  const kutAc = () => { $e('tmKtL').innerHTML = KUT.map(([t, , ad, c], i) => `<button type="button" class="tmB" data-kut="${i}"><svg class="c" viewBox="0 0 160 90" aria-hidden="true">${CIZ[c]}</svg><b>${E(ad)}</b><small>${E(TUR[t].ac)}</small></button>`).join(''); $e('tmKt').hidden = false; const b = $e('tmKtL').querySelector('button'); if (b) b.focus(); };
  const kutKapat = () => { $e('tmKt').hidden = true; };
  // ---- sürümler menüsü ----
  const dahaCiz = () => { const m = $e('tmDahaM'); const G = D.gecmis || [];
    m.innerHTML = `<button type="button" data-d="at"${D.degisti ? '' : ' disabled'}>Taslağı at<small>Yayındaki temaya geri dön</small></button><button type="button" data-d="ozgun">Özgün hâli taslağa yükle<small>Tüm tema değişikliklerini kaldırır; yayınlayınca geçerli olur</small></button><div class="ay"></div>${G.length ? '<p>Önceki yayınlar</p>' + G.map((x) => `<button type="button" data-d="geri" data-i="${x.i}">${new Date(x.t).toLocaleString('tr-TR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}<small>${sayfa === 'genel' ? 'taslağa yükle' : x.blok + ' bölüm · taslağa yükle'}</small></button>`).join('') : '<p>Henüz önceki yayın yok.</p>'}`; };
  // ---- olaylar ----
  const kur = () => { const V = $e('v-tema'); if (!V || V.dataset.kur) return; V.dataset.kur = '1';
    V.addEventListener('click', async (e) => {
      const skb = e.target.closest('.tmSek button'); if (skb) { await kaydetHemen(); sek = skb.dataset.sek; sekCiz(); if (sek === 'genel') (sayfa === 'ana' ? genelCiz : sayfaCiz)(); else listeCiz(); return; }
      const sy = e.target.closest('[data-tmsy]'); if (sy) { if (sy.dataset.tmsy === sayfa && !gm) return; await kaydetHemen(); if (gm) { await genelKapat(); } sayfa = sy.dataset.tmsy; sel = null; form = null; sek = 'bolum'; sayfaSecCiz(); $e('tmIc').innerHTML = '<p class="kN">Yükleniyor…</p>'; try { await yukle(); yenile(); } catch (z) { durum(z.message, 'd'); } return; }
      if (e.target.closest('[data-minikopya]')) { T.sayfa = T.sayfa || {}; T.sayfa.minis = JSON.parse(JSON.stringify((D && D.minis) || [])); if (!T.sayfa.minis.length) T.sayfa.minis.push({}); sayfaCiz(); kaydet(); return; }
      if (e.target.closest('[data-minisifir]')) { delete T.sayfa.minis; sayfaCiz(); kaydet(); return; }
      if (e.target.closest('[data-urunayar]')) { e.preventDefault(); if (window.ayAc) ayAc('urun'); return; }
      if (e.target.closest('[data-magaza]')) { e.preventDefault(); if (window.ayAc) ayAc('magaza'); return; }
      const ma = e.target.closest('[data-ma]'); if (ma) { menuIslem(ma); return; }
      const gb = e.target.closest('[data-gbolge]'); if (gb) { genelAc(gb.dataset.gbolge); return; }
      if (e.target.id === 'tmGeri3') { await genelKapat(); listeCiz(); return; }
      const ls = e.target.closest('[data-lsec]'); if (ls) { if ($e('tmLP') && $e('tmLP').previousElementSibling === ls.closest('.tmLk')) lpKapat(); else lpAc(ls); return; }
      const lp = e.target.closest('[data-lpsec]'); if (lp) { const d = $e('tmLP'), inp = d && d._inp; if (inp) { inp.value = lp.dataset.lpsec; inp.dispatchEvent(new Event('input', { bubbles: true })); } lpKapat(); return; }
      if (e.target.closest('[data-lpkapat]')) { lpKapat(); return; }
      const ua = e.target.closest('[data-ua]'); if (ua && !ua.disabled) { ustIslem(ua); return; }
      const sa = e.target.closest('[data-sa]'); if (sa && !sa.disabled) { sutIslem(sa); return; }
      const ta = e.target.closest('[data-ta]'); if (ta && !ta.disabled) { tabIslem(ta); return; }
      const ch = e.target.closest('[data-cihaz]'); if (ch) { cihaz = ch.dataset.cihaz; V.querySelectorAll('[data-cihaz]').forEach((x) => x.classList.toggle('on', x === ch)); olcu(); return; }
      if (e.target.id === 'tmGeri2') { listeCiz(); return; }
      if (e.target.id === 'tmEkle') { kutAc(); return; }
      if (e.target.closest('[data-kapat]') || e.target.id === 'tmKt') { kutKapat(); return; }
      const ku = e.target.closest('[data-kut]'); if (ku) { const [t, a] = KUT[+ku.dataset.kut], b = { id: yeniId(), tur: t, pad: t === 'duyuru' || t === 'bosluk' ? 'az' : 'orta', ayar: JSON.parse(JSON.stringify(a)) }; const i = sel ? T.bloklar.findIndex((x) => x.id === sel) : -1; T.bloklar.splice(i >= 0 ? i + 1 : T.bloklar.length, 0, b); kutKapat(); kaydet(true); ac(b.id, true); return; }
      const gz = e.target.closest('[data-goz]'); if (gz) { e.stopPropagation(); const b = blok(gz.closest('.tmR').dataset.id); b.gizli = !b.gizli; listeCiz(); kaydet(true); return; }
      const mn = e.target.closest('[data-men]'); if (mn) { e.stopPropagation(); const b = blok(mn.closest('.tmR').dataset.id); if ($e('tmRm') && $e('tmRm').parentNode === mn.closest('.tmR')) { kapatMn(); return; } menu(mn, b); return; }
      if (!e.target.closest('#tmRm')) kapatMn();
      const r = e.target.closest('.tmR'); if (r && !e.target.closest('button')) { ac(r.dataset.id, true); return; }
      const og = e.target.closest('[data-og]'); if (og) { const y = og.dataset.y, L = yolAl(T_SEC, y) || [], i = +og.dataset.i, k = og.dataset.og; const S = (y.startsWith('genel.') || y === 'duyuru' || y === 'sayfa.minis' ? [['duyuru', 'liste', '', { yeni: {} }], ['minis', 'liste', '', { yeni: {} }]] : SEMA[T_SEC.tur] || []).find((x) => x[0] === y.split('.').pop());
        if (k === 'ekle') L.push(JSON.parse(JSON.stringify((S && S[3] && S[3].yeni) || {}))); if (k === 'sil') L.splice(i, 1); if (k === 'yuk' && i) L.splice(i - 1, 0, L.splice(i, 1)[0]); if (k === 'asa') L.splice(i + 1, 0, L.splice(i, 1)[0]);
        yolKoy(T_SEC, y, L); const yer = $e('tmIc').scrollTop; formYenile(); $e('tmIc').scrollTop = yer; kaydet(); return; }
      const tz = e.target.closest('[data-temiz]'); if (tz) { const y = tz.dataset.temiz; if (y.startsWith('alanlar.')) { const [, k, a] = y.split('.'); if (T_SEC.alanlar && T_SEC.alanlar[k]) { delete T_SEC.alanlar[k][a]; if (!Object.keys(T_SEC.alanlar[k]).length) delete T_SEC.alanlar[k]; } } else yolKoy(T_SEC, y, undefined); const yer = $e('tmIc').scrollTop; formYenile(); $e('tmIc').scrollTop = yer; kaydet(); return; }
      if (e.target.closest('[data-genelsifir]')) { const b = e.target.closest('[data-genelsifir]'); if (b.dataset.onay !== '1') { b.dataset.onay = '1'; b.textContent = 'Onaylıyor musunuz? Tekrar tıklayın'; return; } if (sayfa === 'genel') { const y = { surum: 1, tur: 'genel' }; Object.keys(T).forEach((k) => delete T[k]); Object.assign(T, y); siteCiz(); } else { T.genel = {}; genelCiz(); } kaydet(true); return; }
      const ub = e.target.closest('[data-ur]'); if (ub) { const L = yolAl(T_SEC, ub.dataset.yy) || [], i = +ub.dataset.i; if (ub.dataset.ur === 'sil') L.splice(i, 1); if (ub.dataset.ur === 'yuk' && i) L.splice(i - 1, 0, L.splice(i, 1)[0]); ac(T_SEC.id, false); kaydet(); return; }
      const ue = e.target.closest('[data-ure]'); if (ue) { const yy = ue.closest('[data-urb]').dataset.urb; if (yy === 'onz') { onzU = ue.dataset.ure; UR[onzU] = JSON.parse(ue.dataset.u); onzCiz(); yenile(); return; } if (!yolAl(T_SEC, yy)) yolKoy(T_SEC, yy, []); const L = yolAl(T_SEC, yy); if (!L.includes(ue.dataset.ure) && L.length < (yy.startsWith('kosul') ? 40 : 24)) { L.push(ue.dataset.ure); UR[ue.dataset.ure] = JSON.parse(ue.dataset.u); } ac(T_SEC.id, false); const q = $e('tmIc').querySelector(`[data-urara="${yy}"]`); if (q) q.focus(); kaydet(); return; }
      // üst düğmeler
      if (e.target.id === 'tmDaha') { const m = $e('tmDahaM'); if (m.hidden) { dahaCiz(); m.hidden = false; } else m.hidden = true; return; }
      if (!e.target.closest('#tmDahaM')) $e('tmDahaM').hidden = true;
      const dd = e.target.closest('[data-d]'); if (dd && !dd.disabled) { const k = dd.dataset.d; if (dd.dataset.onay !== '1') { dd.dataset.onay = '1'; dd.firstChild.textContent = k === 'at' ? 'Onayla: taslağı at' : k === 'ozgun' ? 'Onayla: özgün hâli yükle' : 'Onayla: bu sürümü taslağa yükle'; return; }
        try { if (k === 'at') await api('/theme/discard', 'POST'); if (k === 'ozgun') await api('/theme/reset', 'POST'); if (k === 'geri') await api('/theme/restore', 'POST', { i: +dd.dataset.i }); $e('tmDahaM').hidden = true; await yukle(); yenile(); } catch (z) { durum(z.message, 'd'); } return; }
      if (e.target.id === 'tmYay') { const b = e.target; if (b.disabled) return;
        if (b.dataset.onay !== '1') { b.disabled = true; b.textContent = 'Kontrol ediliyor…'; await kaydetHemen(); const L = [];
          for (const sy of ['ana', 'kategori', 'urun', 'genel']) { if (sy === sk() ? D.degisti : true) { try { const d = sy === sk() ? D : await sipApi('/theme?sayfa=' + sy, 'GET'); if (d && d.degisti) L.push(sy); } catch (z) {} } }
          b.disabled = false; if (!L.length) { b.textContent = 'Yayınla'; durum('Yayınlanacak değişiklik yok; site güncel.', 'k'); return; }
          b.dataset.onay = '1'; b.dataset.liste = L.join(','); b.textContent = 'Onayla: ' + L.map((x) => SAYFA_AD[x]).join(' + '); b.title = 'Taslaktaki değişiklikler bu sayfalarda yayınlanacak';
          setTimeout(() => { if (b.dataset.onay === '1') { b.dataset.onay = ''; b.textContent = 'Yayınla'; b.title = ''; } }, 8000); return; }
        const L = (b.dataset.liste || '').split(',').filter(Boolean); b.dataset.onay = ''; b.title = ''; b.disabled = true; b.textContent = 'Yayınlanıyor…'; const eskiGm = gm;
        try { await kaydetHemen(); for (const sy of L) await sipApi('/theme/publish?sayfa=' + sy, 'POST'); L.forEach((x) => { DEG[x] = false; }); if (gm) await genelKapat(); await yukle(); if (eskiGm) await genelAc(eskiGm); durum('✓ Yayınlandı: ' + L.map((x) => SAYFA_AD[x]).join(', ') + '. Site en geç 30 sn içinde güncellenir.', 'k'); yenile(); } catch (z) { durum('Yayınlanamadı: ' + z.message, 'd'); }
        b.disabled = false; b.textContent = 'Yayınla'; return; }
    });
    V.addEventListener('input', (e) => { const el = e.target; if (el.dataset.urara !== undefined) { urAra(el); return; } if (el.dataset.mad !== undefined || el.dataset.mlink !== undefined) { menuYaz(el); return; }
      if (el.dataset.uad !== undefined || el.dataset.ulink !== undefined || el.dataset.uaad !== undefined || el.dataset.ualink !== undefined) { ustYaz(el); return; }
      if (el.dataset.sad !== undefined || el.dataset.slad !== undefined || el.dataset.sllink !== undefined) { sutYaz(el); return; }
      if (el.dataset.tad !== undefined || el.dataset.tlink !== undefined) { tabYaz(el); return; }
      if (el.dataset.sos !== undefined) { sosYaz(el); return; }
      if (el.dataset.lpara !== undefined) { lpCiz(el.value.trim()); return; } if (el.dataset.katara !== undefined) { const q = el.value.toLocaleLowerCase('tr'); el.parentNode.querySelectorAll('[data-kl]').forEach((x) => { x.hidden = q && !x.textContent.toLocaleLowerCase('tr').includes(q); }); return; }
      if (el.dataset.sb !== undefined) { const c = sutRef(+el.dataset.sb), v = el.value.trim(); if (!v || v === c.baslik) delete c.ad; else c.ad = el.value; kaydet(); return; }
      if (el.dataset.tab !== undefined) { const x = D.yapi.tab[+el.dataset.tab], L = (T.tab = (T.tab || []).filter((t) => t.h !== x.h)), v = el.value.trim(); if (v && v !== x.ad) L.push({ h: x.h, ad: v }); kaydet(); return; } if (el.dataset.y && el.dataset.t !== 'secim' && el.dataset.t !== 'onay') degis(el); });
    V.addEventListener('change', async (e) => { const el = e.target; if (el.dataset.yukle) { await yukleGorsel(el); return; } if (el.dataset.kv !== undefined && el.type === 'checkbox') { const L = (T_SEC.kosul.kat = T_SEC.kosul.kat || []), v = el.dataset.kv, i = L.indexOf(v); if (el.checked && i < 0) L.push(v); if (!el.checked && i >= 0) L.splice(i, 1); kaydet(); return; } if (el.id === 'tmOnzK') { onzK = el.value; yenile(); return; } if (el.dataset.sg !== undefined) { const c = sutRef(+el.dataset.sg); c.gizli = el.checked; const yer = $e('tmIc').scrollTop; siteCiz(); $e('tmIc').scrollTop = yer; kaydet(); return; } if (el.dataset.y && (el.dataset.t === 'secim' || el.dataset.t === 'onay')) degis(el); });
    V.addEventListener('toggle', (e) => { const d = e.target; if (d.classList && d.classList.contains('tmGr')) { if (d.open) acikG.add(d.dataset.g); else acikG.delete(d.dataset.g); } }, true);
    V.addEventListener('keydown', (e) => { if (e.key === 'Escape') { if ($e('tmLP')) { lpKapat(); return; } if (!$e('tmKt').hidden) kutKapat(); kapatMn(); $e('tmDahaM').hidden = true; } });
    // sürükle-bırak
    let sur = null; V.addEventListener('dragstart', (e) => { const r = e.target.closest && e.target.closest('.tmR'); if (!r) return; sur = +r.dataset.i; r.classList.add('drag'); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', r.dataset.id); } catch (z) {} });
    V.addEventListener('dragover', (e) => { const r = e.target.closest && e.target.closest('.tmR'); if (sur == null || !r) return; e.preventDefault(); V.querySelectorAll('.tmR.ust,.tmR.alt').forEach((x) => x.classList.remove('ust', 'alt')); const bx = r.getBoundingClientRect(); r.classList.add(e.clientY < bx.top + bx.height / 2 ? 'ust' : 'alt'); });
    V.addEventListener('drop', (e) => { const r = e.target.closest && e.target.closest('.tmR'); if (sur == null || !r) return; e.preventDefault(); let j = +r.dataset.i; if (r.classList.contains('alt')) j++; if (j > sur) j--; tasi(sur, j); sur = null; listeCiz(); kaydet(true); });
    V.addEventListener('dragend', () => { sur = null; V.querySelectorAll('.tmR').forEach((x) => x.classList.remove('drag', 'ust', 'alt')); });
    let usur = null; V.addEventListener('dragstart', (e) => { const t = e.target.closest && e.target.closest('[data-udrag]'); if (!t) return; usur = +t.dataset.udrag; t.closest('.tmMT').classList.add('drag'); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', 'm' + usur); e.dataTransfer.setDragImage(t.closest('.tmMT'), 12, 12); } catch (z) {} });
    V.addEventListener('dragover', (e) => { if (usur == null) return; const r = e.target.closest && e.target.closest('.tmUM > .tmMT'); if (!r) return; e.preventDefault(); V.querySelectorAll('.tmMT.ust,.tmMT.alt').forEach((x) => x.classList.remove('ust', 'alt')); const bx = r.getBoundingClientRect(); r.classList.add(e.clientY < bx.top + bx.height / 2 ? 'ust' : 'alt'); });
    V.addEventListener('drop', (e) => { if (usur == null) return; const r = e.target.closest && e.target.closest('.tmUM > .tmMT'); if (!r) return; e.preventDefault(); const L = ustRef(); let j = +r.dataset.ui; if (r.classList.contains('alt')) j++; if (j > usur) j--; if (j !== usur) L.splice(j, 0, L.splice(usur, 1)[0]); usur = null; const yer = $e('tmIc').scrollTop; siteCiz(); $e('tmIc').scrollTop = yer; kaydet(); });
    V.addEventListener('dragend', () => { usur = null; V.querySelectorAll('.tmMT').forEach((x) => x.classList.remove('drag', 'ust', 'alt')); });
    fr().addEventListener('load', () => vurgula(false));
  };
  let araZ = null; const urAra = (el) => { clearTimeout(araZ); const kutu = el.parentNode.querySelector('[data-urb]'), q = el.value.trim(); if (!q) { kutu.hidden = true; return; }
    araZ = setTimeout(async () => { try { const L = await sipApi('/theme/products?q=' + encodeURIComponent(q), 'GET'); const yy = el.dataset.urara, S = yy === 'onz' ? [onzU] : (yolAl(T_SEC, yy) || []); kutu.hidden = false;
      kutu.innerHTML = (L || []).length ? L.map((u) => `<button type="button" class="tmUrS" style="text-align:left;cursor:pointer" data-ure="${E(u.slug)}" data-u="${E(JSON.stringify(u))}"${S.includes(u.slug) ? ' disabled' : ''}>${u.gorsel ? `<img src="${E(u.gorsel)}" alt="">` : '<i></i>'}<span style="min-width:0"><b>${E(u.ad)}</b><small>${u.fiyat != null ? '₺' + Number(u.fiyat).toLocaleString('tr-TR') : ''}${u.stok ? '' : ' · stokta yok'}${u.aktif ? '' : ' · yayında değil'}</small></span><span>${S.includes(u.slug) ? '✓' : '+'}</span></button>`).join('') : '<p class="kN" style="margin:4px;font-size:12.5px">Sonuç yok.</p>'; } catch (z) { kutu.hidden = false; kutu.textContent = z.message; } }, 250); };
  const yukleGorsel = async (inp) => { const f = inp.files && inp.files[0]; if (!f) return; const y = inp.dataset.yukle, lb = inp.parentNode; const eski = lb.firstChild.textContent; lb.firstChild.textContent = 'Yükleniyor…';
    try { if (f.size > 4 * 1024 * 1024) throw new Error('Görsel en çok 4 MB olmalı'); const r = await fetch('/api/v1/images', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': f.type }, body: f }); const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.hata || 'Yüklenemedi');
      let u = d.data && d.data.url; try { const U = new URL(u); if (U.origin === location.origin) u = U.pathname; } catch (z) {}
      const tx = $e('tmIc').querySelector(`[data-y="${y}"][data-t="url"]`); if (tx) { tx.value = u; degis(tx); } } catch (z) { durum(z.message, 'd'); } lb.firstChild.textContent = eski; inp.value = ''; };
  const yukle = async () => { if (gm) { gm = null; GS = null; } D = await api('/theme', 'GET'); if (sayfa === 'urun' && !onzU) { try { const L = await sipApi('/theme/products', 'GET'); const u = (L || []).find((x) => x.aktif && x.stok) || (L || [])[0]; if (u) { onzU = u.slug; UR[u.slug] = u; } } catch (z) {} } if (bloklu()) { T = D.taslak || { genel: {}, bloklar: [] }; T.genel = T.genel || {}; T.bloklar = T.bloklar || []; } else T = D.taslak || { surum: 1, tur: 'genel' }; tamamla(); durumYaz(); sekCiz(); onzCiz();
    if (!bloklu()) siteCiz(); else if (sek === 'genel') (sayfa === 'ana' ? genelCiz : sayfaCiz)(); else if (form && blok(form)) ac(form, false); else listeCiz(); };
  const formYenile = () => { if (!bloklu()) siteCiz(); else if (form && blok(form)) ac(form, false); else if (sek === 'genel') (sayfa === 'ana' ? genelCiz : sayfaCiz)(); else listeCiz(); };
  // ---- Ayarlar ana sayfasında "Tema" kartı ----
  const anaKart = () => { const A = document.getElementById('ayAna'); if (!A || A.querySelector('[data-ay="tema"]')) return; const o = A.querySelector('[data-ay="magaza"]') || A.querySelector('[data-ay]'); if (!o) return;
    const y = o.cloneNode(true); y.dataset.ay = 'tema'; y.style.display = ''; const i = y.querySelector('i'); if (i) i.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/></svg>';
    const b = y.querySelector('b'); if (b) b.textContent = 'Tema'; const sp = y.querySelector('span > span') || y.querySelector('small'); if (sp) sp.textContent = 'Ana sayfa, kategori ve ürün sayfaları, menüler ve alt bilgi: bannerlar, ürün rafları, bölüm sırası, yazılar ve renkler.';
    o.before(y); };
  document.addEventListener('click', (e) => { const b = e.target.closest('#ayAna [data-ay="tema"]'); if (!b) return; e.preventDefault(); e.stopImmediatePropagation(); location.hash = '#tema'; }, true);
  const goster = async () => { anaKart(); if ((location.hash || '').slice(1).split('/')[0] !== 'tema') return; const a = document.querySelector('#nav a[data-v="ayarlar"]'); if (a) { document.querySelectorAll('#nav a.on').forEach((x) => x.classList.remove('on')); a.classList.add('on'); }
    kur(); setTimeout(olcu, 0); try { await yukle(); if (!fr().src) yenile(); } catch (z) { $e('tmIc').innerHTML = `<p style="color:var(--red)">${E(z.message)}</p>`; durum('Tema okunamadı', 'd'); } };
  addEventListener('hashchange', () => setTimeout(goster, 0)); const ilk = () => setTimeout(goster, 200); if (document.readyState === 'loading') addEventListener('DOMContentLoaded', ilk); else ilk();
})();
