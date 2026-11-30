# Panel › Ayarlar v2 (AYAR2_PANEL), ikas Ayarlar rehberine göre:
#  • Yeni: Otomasyonlar (havale hatırlatma/iptal, düşük stok), Ölçüm ve reklam (Meta Pixel + CAPI, TikTok, GTM, GA4),
#    Ürün katalogları (Google / Meta akışı), Etkinlik geçmişi, gerçek 301 yönlendirmeleri
#  • Göstermelik düğmeler: sistemde her zaman açık olanlar "Açık" etiketiyle, karşılığı olmayanlar kaldırıldı;
#    koda bağlı değerler (kargo eşiği, mağaza bilgileri) salt okunur
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'AYAR2_PANEL' in s:
    print('zaten'); raise SystemExit
I = lambda d: "I('" + d + "')"
def ekle(sonra, satir):
    global s
    assert s.count(sonra) == 1, sonra[:60]
    s = s.replace(sonra, sonra + '\n      ' + satir, 1)
a = "      ['@otomasyon', 'Bildirimler ve otomasyonlar',"
i = s.index(a); j = s.index('\n', i)
s = s[:j] + "\n      ['oto', 'Otomasyonlar', 'Havale hatırlatma ve iptal, düşük stok uyarısı.', " + I('<path d="M12 8v4l3 2"/><circle cx="12" cy="12" r="9"/>') + "]," + s[j:]
a = "      ['izleme', 'Analiz ve izleme kodları',"
i = s.index(a); j = s.index('\n', i)
s = s[:j] + "\n      ['olcum', 'Ölçüm ve reklam', 'Meta Pixel ve Conversions API, TikTok Pixel, Google Tag Manager, GA4.', " + I('<path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 5-6"/>') + "],\n      ['katalog', 'Ürün katalogları', 'Google Merchant Center ve Meta (Facebook/Instagram) ürün akışı.', " + I('<path d="M4 6h16M4 12h16M4 18h10"/>') + "]," + s[j:]
a = "      ['yedek', 'Yedekleme ve dışa aktarma',"
i = s.index(a); j = s.index('\n', i)
s = s[:j] + "\n      ['etkinlik', 'Etkinlik geçmişi', 'Panelde ve API’de kim, ne zaman, neyi değiştirdi.', " + I('<path d="M12 8v4l3 2"/><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>') + "]," + s[j:]
s = s.replace("['seo', 'SEO ve yönlendirmeler', 'Varsayılan başlık ve açıklamalar, 301 yönlendirmeleri.',", "['seo', 'SEO ve yönlendirmeler', '301 yönlendirmeleri, site haritası ve yapılandırılmış veri.',", 1)

SAYFA = """<div class="ay-p" id="ay-oto" hidden><!-- AYAR2_PANEL --><h2 class="ay-h">Otomasyonlar</h2>
<p class="pzNot">Havale hatırlatma: ödemesi gelmeyen havale/EFT siparişine belirlenen saatte bir kez IBAN ve tutarla hatırlatma e-postası gider. Havale ödeme kontrolü: belirlenen sürede ödemesi gelmeyen sipariş iptal edilir; ürünler stoğa döner, müşteriye iptal e-postası gider. Düşük stok uyarısı: stoğu eşik ve altındaki yayındaki ürünler her sabah bildirim adresine (Ayarlar › E-posta) gönderilir; liste değişmedikçe tekrar gönderilmez. Otomasyonlar saatte bir çalışır.</p>
<div class="card" style="margin-bottom:14px"><div class="hd"><div><h3>Havale / EFT</h3></div></div>
 <label class="kSw"><input type="checkbox" id="otHh"><span class="kT"></span><span><b>Havale hatırlatma e-postası</b><small>Ödeme gelmeyen siparişe bir kez</small></span></label><div class="otN">Sipariş verildikten<input id="otHhS" type="number" min="1" max="168" style="width:80px;height:36px;border:1px solid var(--line);border-radius:8px;padding:0 8px;margin:0 6px">saat sonra gönder</div>
 <label class="kSw"><input type="checkbox" id="otHi"><span class="kT"></span><span><b>Süresi geçen havaleyi iptal et</b><small>Ürünler stoğa döner, müşteriye iptal e-postası gider</small></span></label><div class="otN">Sipariş verildikten<input id="otHiS" type="number" min="6" max="336" style="width:80px;height:36px;border:1px solid var(--line);border-radius:8px;padding:0 8px;margin:0 6px">saat sonra ödeme yoksa iptal et</div></div>
<div class="card" style="margin-bottom:14px"><div class="hd"><div><h3>Düşük stok uyarısı</h3></div><button class="btn" type="button" id="otDsG">Şimdi gönder</button></div>
 <label class="kSw"><input type="checkbox" id="otDs"><span class="kT"></span><span><b>Günlük düşük stok e-postası</b><small>Her sabah, liste değiştiyse bildirim adresine</small></span></label><div class="otN">Stok<input id="otDsE" type="number" min="0" max="1000" style="width:80px;height:36px;border:1px solid var(--line);border-radius:8px;padding:0 8px;margin:0 6px">adet ve altına inince uyar</div>
 <div id="otDsL" style="margin-top:8px"></div></div>
<div style="display:flex;gap:10px;align-items:center"><button class="btn pri" type="button" id="otKy">Kaydet</button><span id="otM" class="kMsj"></span></div></div>
<div class="ay-p" id="ay-olcum" hidden><h2 class="ay-h">Ölçüm ve reklam</h2>
<p class="pzNot">Bu kodlar sitedeki her sayfaya eklenir ve yalnız çerezleri reddetmemiş ziyaretçide çalışır. Ürün görüntüleme, sepete ekleme, ödemeye geçme ve satın alma olayları Meta, TikTok, Tag Manager ve GA4'e aynı anda gider. Conversions API anahtarı girilirse satış sunucudan da gönderilir; tarayıcıdaki olayla aynı kimliği taşıdığı için çift sayılmaz ve reklam engelleyicilere takılmaz. E-posta ve telefon Meta'ya yalnız SHA-256 ile şifrelenmiş olarak gider. Gizli anahtarlar kaydedildikten sonra bir daha gösterilmez.</p>
<div class="card" style="margin-bottom:14px"><div class="hd"><div><h3>Meta (Facebook / Instagram)</h3></div><span id="olMd"></span></div>
 <div class="two"><label class="f">Pixel kimliği<input id="olMp" inputmode="numeric" placeholder="ör. 1234567890123456"></label><label class="f">Conversions API erişim anahtarı<input id="olMt" type="password" autocomplete="off" placeholder="Olay Yöneticisi › Ayarlar › Erişim anahtarı oluştur"></label></div>
 <div class="two"><label class="f">Test olay kodu (isteğe bağlı)<input id="olMx" placeholder="TEST12345"></label><div style="display:flex;align-items:flex-end;gap:8px"><button class="btn" type="button" id="olMtest">Test satışı gönder</button></div></div><div id="olMs" class="kMsj"></div></div>
<div class="card" style="margin-bottom:14px"><div class="hd"><div><h3>Google</h3></div><span id="olGd"></span></div>
 <div class="two"><label class="f">Google Tag Manager kimliği<input id="olGt" placeholder="GTM-XXXXXXX"></label><label class="f">GA4 ölçüm kimliği<input id="olGa" placeholder="G-XXXXXXXXXX"></label></div>
 <label class="f">GA4 Measurement Protocol API gizli anahtarı (isteğe bağlı)<input id="olGs" type="password" autocomplete="off" placeholder="GA4 › Yönetici › Veri akışları › Measurement Protocol API gizli anahtarları"></label><small class="kN" id="olGn"></small></div>
<div class="card" style="margin-bottom:14px"><div class="hd"><div><h3>TikTok</h3></div></div><label class="f">TikTok Pixel kimliği<input id="olTt" placeholder="ör. C4ABCDEF12GHIJKL3456"></label></div>
<div style="display:flex;gap:10px;align-items:center"><button class="btn pri" type="button" id="olKy">Kaydet</button><span id="olM" class="kMsj"></span></div></div>
<div class="ay-p" id="ay-katalog" hidden><h2 class="ay-h">Ürün katalogları</h2>
<p class="pzNot">Ürün akışı her istekte güncel katalogdan üretilir: yayındaki ürünler, her seçenek ayrı satır, fiyat, indirimli fiyat, stok durumu, görseller ve barkod (GTIN). Google Merchant Center'da Ürünler › Akışlar › “Planlanmış getirme” ile, Meta Ticaret Yöneticisi'nde Katalog › Veri kaynakları › “Veri akışı” ile bu adresi ekleyin ve günlük güncelleme seçin. Biyosidal ürünler (haşere) reklam politikası nedeniyle akışa girmez.</p>
<div class="card" style="margin-bottom:14px"><div id="kaL"></div></div></div>
<div class="ay-p" id="ay-etkinlik" hidden><h2 class="ay-h">Etkinlik geçmişi</h2>
<p class="pzNot">Panelde ve API ile yapılan her değişiklik (ürün, sipariş, kampanya, kupon, tanımlama, ayar) zaman, kişi ve işlemle kaydedilir. Son 3000 işlem saklanır. Müşteriye giden e-postalar siparişin kendi sayfasında görünür.</p>
<div class="t2Bar"><input id="etQ" placeholder="Ara: ürün adresi, sipariş no, işlem"><select id="etT"><option value="">Tüm türler</option></select><select id="etKs"><option value="">Herkes</option></select><input type="date" id="etB"><input type="date" id="etS"></div>
<div class="card" style="padding:0"><div style="overflow-x:auto"><table class="t k2T" id="etL"></table></div></div><div style="margin-top:10px"><button class="btn" type="button" id="etD" hidden>Daha fazla göster</button></div></div>
"""
a = '<div class="ay-p" id="ay-yedek" hidden>'
assert s.count(a) == 1
s = s.replace(a, SAYFA + a, 1)
s = s.replace('</head>', '<style>.otN{display:flex;align-items:center;flex-wrap:wrap;gap:2px;margin:2px 0 12px 58px;font-size:13.5px;color:var(--muted)}</style></head>', 1)
a = '<nav class="ay-n" id="ayNav"><button data-k="magaza" class="on">Mağaza bilgileri</button>'
assert s.count(a) == 1
s = s.replace(a, a + '<button data-k="oto">Otomasyonlar</button><button data-k="olcum">Ölçüm ve reklam</button><button data-k="katalog">Ürün katalogları</button><button data-k="etkinlik">Etkinlik geçmişi</button>', 1)

JS = r"""
// ---------- AYAR2_PANEL ----------
(function () {
  const $e = (x) => document.getElementById(x); if (!$e('ay-oto')) return;
  const yaz = (id, t, h) => { const m = $e(id); if (m) m.innerHTML = t ? `<span style="color:${h ? 'var(--red)' : 'var(--g)'}">${esc(t)}</span>` : ''; };
  const tarih = (d) => d ? new Date(d).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
  const yuklendi = {};
  const goster = (k, f) => { const el = $e('ay-' + k); if (!el) return; new MutationObserver(() => { if (!el.hidden && !yuklendi[k]) { yuklendi[k] = 1; f().catch((e) => console.warn(e)); } }).observe(el, { attributes: true, attributeFilter: ['hidden'] }); };
  // Otomasyonlar
  goster('oto', async () => { const a = await sipApi('/automations', 'GET'); $e('otHh').checked = a.havale_hatirlat; $e('otHhS').value = a.havale_hatirlat_saat; $e('otHi').checked = a.havale_iptal; $e('otHiS').value = a.havale_iptal_saat; $e('otDs').checked = a.dusuk_stok; $e('otDsE').value = a.dusuk_stok_esik; liste(); });
  const liste = async () => { const r = await sipApi('/automations/low-stock', 'GET').catch(() => null); const L = (r && r.data) || (Array.isArray(r) ? r : []); $e('otDsL').innerHTML = L.length ? `<small class="kN">Şu an eşiğin altında ${L.length} ürün:</small><div style="max-height:220px;overflow:auto;margin-top:6px">${L.map((x) => `<div style="display:flex;justify-content:space-between;padding:6px 0;border-top:1px solid var(--line);font-size:13.5px"><span>${esc(x.ad)}</span><b style="color:${x.stok <= 0 ? 'var(--red)' : '#92400e'}">${x.stok <= 0 ? 'Tükendi' : x.stok + ' adet'}</b></div>`).join('')}</div>` : '<small class="kN">Şu an eşiğin altında ürün yok.</small>'; };
  $e('otKy').onclick = async () => { try { await sipApi('/automations', 'PUT', { havale_hatirlat: $e('otHh').checked, havale_hatirlat_saat: $e('otHhS').value, havale_iptal: $e('otHi').checked, havale_iptal_saat: $e('otHiS').value, dusuk_stok: $e('otDs').checked, dusuk_stok_esik: $e('otDsE').value }); yaz('otM', '✓ Kaydedildi.'); liste(); } catch (e) { yaz('otM', e.message, true); } };
  $e('otDsG').onclick = async () => { const b = $e('otDsG'); b.disabled = true; try { const r = await sipApi('/automations/run', 'POST', { tur: 'dusuk_stok' }); yaz('otM', r && r.liste && r.liste.length ? `✓ ${r.liste.length} ürünlük liste bildirim adresine gönderildi.` : 'Eşiğin altında ürün yok; e-posta gönderilmedi.'); } catch (e) { yaz('otM', e.message, true); } b.disabled = false; };
  // Ölçüm ve reklam
  const durum = (x) => x ? `<span class="k2D ${x.ok ? 'a' : 'p'}" title="${esc(x.msj || '')}">${x.ok ? 'Son gönderim başarılı' : 'Son gönderim hatalı'} · ${tarih(x.t)}</span>` : '';
  const olYukle = async () => { const a = await sipApi('/measurement', 'GET'); $e('olMp').value = a.meta_pixel; $e('olMt').value = ''; $e('olMt').placeholder = a.meta_token_var ? '•••••••• kayıtlı (değiştirmek için yazın)' : 'Olay Yöneticisi › Ayarlar › Erişim anahtarı oluştur'; $e('olMx').value = a.meta_test; $e('olGt').value = a.gtm; $e('olGa').value = a.ga4; $e('olGs').value = ''; $e('olGs').placeholder = a.ga4_secret_var ? '•••••••• kayıtlı (değiştirmek için yazın)' : 'GA4 › Yönetici › Veri akışları › Measurement Protocol API gizli anahtarları'; $e('olTt').value = a.tiktok_pixel;
    $e('olMd').innerHTML = durum(a.son.meta); $e('olGd').innerHTML = durum(a.son.ga4); $e('olGn').textContent = document.querySelector('script[data-ga4]') ? '' : ''; };
  goster('olcum', olYukle);
  $e('olKy').onclick = async () => { try { const v = { meta_pixel: $e('olMp').value, meta_test: $e('olMx').value, gtm: $e('olGt').value, ga4: $e('olGa').value, tiktok_pixel: $e('olTt').value }; if ($e('olMt').value.trim()) v.meta_token = $e('olMt').value.trim(); if ($e('olGs').value.trim()) v.ga4_secret = $e('olGs').value.trim(); await sipApi('/measurement', 'PUT', v); await olYukle(); yaz('olM', '✓ Kaydedildi. Kodlar bir dakika içinde sitede çalışır.'); } catch (e) { yaz('olM', e.message, true); } };
  $e('olMtest').onclick = async () => { try { const r = await sipApi('/measurement/test', 'POST', { test_kodu: $e('olMx').value }); const m = r && r.meta; yaz('olMs', m ? (m.ok ? '✓ Test satışı Meta’ya ulaştı; Olay Yöneticisi › Olayları test et ekranında görünür.' : 'Meta hata döndürdü: ' + m.msj) : 'Yanıt alınamadı.', !(m && m.ok)); } catch (e) { yaz('olMs', e.message, true); } };
  // Ürün katalogları
  goster('katalog', async () => { const u = location.origin + '/google-urunler.xml'; let n = '…'; $e('kaL').innerHTML = '<p class="kN">Akış kontrol ediliyor…</p>';
    try { const t = await fetch(u).then((r) => r.text()); n = (t.match(/<item>/g) || []).length; } catch (e) { n = '?'; }
    $e('kaL').innerHTML = [['Google Merchant Center', 'Google Alışveriş sekmesi, ücretsiz listelemeler ve Performance Max reklamları'], ['Meta Ticaret Yöneticisi', 'Facebook ve Instagram mağazası, dinamik ürün reklamları']].map(([a, b]) => `<div class="sw" style="align-items:flex-start;padding:12px 0;border-top:1px solid var(--line)"><span><b>${a}</b><small style="display:block;color:var(--muted)">${b}</small><code style="display:block;margin-top:6px;font-size:12.5px;word-break:break-all">${esc(u)}</code></span><span style="display:flex;gap:6px;align-items:center;flex:none"><span class="k2D a">${n} satır</span><button class="btn" type="button" data-kop="${esc(u)}">Kopyala</button><a class="btn" href="${esc(u)}" target="_blank" rel="noopener">Aç</a></span></div>`).join('');
    $e('kaL').onclick = async (e) => { const b = e.target.closest('[data-kop]'); if (!b) return; try { await navigator.clipboard.writeText(b.dataset.kop); b.textContent = '✓ Kopyalandı'; setTimeout(() => (b.textContent = 'Kopyala'), 1500); } catch (x) {} }; });
  // Etkinlik geçmişi
  let ET = [], etN = 100; const YON = { POST: 'Ekledi / çalıştırdı', PUT: 'Kaydetti', PATCH: 'Güncelledi', DELETE: 'Sildi' };
  const etCiz = () => { const q = $e('etQ').value.trim().toLocaleLowerCase('tr'), t = $e('etT').value, k = $e('etKs').value, b = $e('etB').value, s2 = $e('etS').value;
    const L = ET.filter((x) => (!t || x.tur === t) && (!k || x.kim === k) && (!b || x.t.slice(0, 10) >= b) && (!s2 || x.t.slice(0, 10) <= s2) && (!q || (x.p + ' ' + (x.nesne || '') + ' ' + x.tur).toLocaleLowerCase('tr').includes(q)));
    $e('etL').innerHTML = '<tr><th>Zaman</th><th>Kim</th><th>Tür</th><th>İşlem</th><th>Ayrıntı</th></tr>' + (L.slice(0, etN).map((x) => `<tr><td style="white-space:nowrap">${tarih(x.t)}</td><td>${esc(x.kim)}</td><td><span class="k2D p">${esc(x.tur)}</span></td><td>${YON[x.y] || x.y}${x.nesne ? ' · <b>' + esc(x.nesne) + '</b>' : ''}</td><td style="font-size:12.5px;color:var(--muted)"><code>${esc(x.p)}</code></td></tr>`).join('') || '<tr><td colspan="5" style="padding:20px;color:var(--muted)">Kayıt yok. Bundan sonra yapılan değişiklikler burada görünür.</td></tr>');
    $e('etD').hidden = L.length <= etN; };
  goster('etkinlik', async () => { const r = await sipApi('/activity', 'GET'); ET = (Array.isArray(r) ? r : []).slice().reverse();
    $e('etT').innerHTML = '<option value="">Tüm türler</option>' + [...new Set(ET.map((x) => x.tur))].sort().map((x) => `<option>${esc(x)}</option>`).join(''); $e('etKs').innerHTML = '<option value="">Herkes</option>' + [...new Set(ET.map((x) => x.kim))].map((x) => `<option>${esc(x)}</option>`).join(''); etCiz(); });
  ['etQ', 'etT', 'etKs', 'etB', 'etS'].forEach((x) => $e(x).addEventListener(x === 'etQ' ? 'input' : 'change', () => { etN = 100; etCiz(); })); $e('etD').onclick = () => { etN += 200; etCiz(); };

  // SEO: gerçek 301 yönlendirmeleri (örnek satırlar yerine)
  const seo = $e('ay-seo');
  if (seo) {
    const kart = [...seo.querySelectorAll('.card')].find((c) => /301 yönlendirmeleri/.test(c.textContent));
    if (kart) kart.innerHTML = `<div class="hd"><div><h3>301 yönlendirmeleri <small>eski adresten gelen ziyaretçi ve Google, yeni adrese kalıcı olarak gider</small></h3></div></div><div id="ynL"></div><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px"><button class="btn" type="button" id="ynE">+ Yönlendirme ekle</button><button class="btn pri" type="button" id="ynK">Kaydet</button><span id="ynM" class="kMsj"></span></div>`;
    const vk = [...seo.querySelectorAll('.card')].find((c) => /Varsayılanlar/.test(c.textContent));
    if (vk) { vk.querySelectorAll('label.f').forEach((l) => l.remove()); const h = vk.querySelector('h3'); if (h) h.textContent = 'Arama motorları'; }
    let YN = []; const ynCiz = () => { $e('ynL').innerHTML = YN.length ? YN.map((x, i) => `<div class="t2Sat" style="grid-template-columns:minmax(0,1fr) 20px minmax(0,1fr) auto" data-i="${i}"><input data-e value="${esc(x.eski)}" placeholder="/eski-adres"><span style="text-align:center;color:var(--muted)">→</span><input data-y value="${esc(x.yeni)}" placeholder="/yeni-adres"><button type="button" class="x" data-x>×</button></div>`).join('') : '<p class="kN" style="margin:0 0 6px">Henüz yönlendirme yok.</p>'; };
    const ynAl = () => { YN = [...$e('ynL').querySelectorAll('[data-i]')].map((r) => ({ eski: r.querySelector('[data-e]').value.trim(), yeni: r.querySelector('[data-y]').value.trim() })); };
    goster('seo', async () => { YN = await sipApi('/redirects', 'GET'); ynCiz(); });
    $e('ynE').onclick = () => { ynAl(); YN.push({ eski: '', yeni: '' }); ynCiz(); const L = $e('ynL').querySelectorAll('[data-e]'); L[L.length - 1].focus(); };
    $e('ynL').onclick = (e) => { if (e.target.dataset.x != null) { ynAl(); YN.splice(+e.target.closest('[data-i]').dataset.i, 1); ynCiz(); } };
    $e('ynK').onclick = async () => { ynAl(); try { YN = await sipApi('/redirects', 'PUT', { data: YN }); ynCiz(); yaz('ynM', '✓ Kaydedildi; bir dakika içinde etkin.'); } catch (e) { yaz('ynM', e.message, true); } };
  }

  // Göstermelik düğmeler: gerçek duruma göre
  const ACIK = ['Üst duyuru şeridinde eşiği göster', 'Ürün sayfası, açılır sepet ve sepette', 'Kredi / banka kartı (3D Secure)', 'Havale / EFT', 'Ödeme sayfasında bireysel / kurumsal fatura seçimi', 'Bireysel faturada T.C. kimlik no zorunlu', 'Kurumsal faturada vergi dairesi ve vergi no zorunlu', 'Stok tükenen ürünü listelerin sonuna al', 'Paket ürünlerde (setlerde) stok içerikten', 'Ekim bilgisi kutularını göster', 'Uzun açıklamalarda', 'WhatsApp ile sipariş düğmesi', '“Hemen al” düğmesi', 'Birlikte iyi gider önerileri', 'Ürün listelerinde o ay ekilen tohumları öne al', 'Bir sonraki ayın tohumlarını da öne al', 'Ana sayfada “Bu ay ne ekilir?”', 'Site haritası (sitemap.xml) otomatik', 'Ürün yapılandırılmış verisi', 'Çerez bandı göster', 'Kargo durumu değişince siparişi'];
  const SIL = ['Tüm personel için iki adımlı doğrulama', 'Personel işlemleri kayıt altına alınsın', 'Mesai dışı girişte', 'Etikette paket içeriğini göster', 'Etikette uyarıları göster', 'Etikette sipariş numarasını göster', 'Ağır ürünlerde', 'Kapıda ödeme', 'Mağazadan teslim alma', 'Canlı fide ve fidelerde', 'Ödeme linki ile ödeme', 'Stoğa giren ürün için', 'Alış fiyatı ve kâr oranını', 'Aylık tohum seti varsa', 'İki adımlı doğrulama zorunlu', 'Yorum yıldızları: yalnız bu sitede'];
  const DEG = { '5 hatalı girişte hesabı 15 dakika kilitle': 'Hatalı girişte geçici kilit (aynı ağdan 8 hatalı denemede 15 dakika)', 'Panel oturumu 8 saat sonra kapansın': 'Panel oturumu 12 saat sonra kendiliğinden kapanır' };
  document.querySelectorAll('.ay-p .sw').forEach((sw) => { const sp = sw.querySelector('span'), tg = sw.querySelector('button.tg'); if (!sp || !tg) return; const t = sp.textContent.trim();
    if (SIL.some((x) => t.startsWith(x))) { sw.remove(); return; }
    const d = Object.keys(DEG).find((x) => t.startsWith(x)); if (d) { sp.firstChild.textContent = DEG[d]; tg.outerHTML = '<span class="k2D a" title="Sistemde her zaman açık">Açık</span>'; return; }
    if (ACIK.some((x) => t.startsWith(x))) tg.outerHTML = '<span class="k2D a" title="Sistemde her zaman açık">Açık</span>'; });
  { const au = $e('ay-urun'); if (au) { [...au.querySelectorAll('label.f')].forEach((l) => { if (/Az stok uyarısı/.test(l.textContent)) l.outerHTML = '<div class="f">Az stok uyarısı<small class="kN" style="display:block;margin-top:6px">Ayarlar › <a href="#" onclick="ayAc(\'oto\');return false">Otomasyonlar</a> sayfasında</small></div>'; if (/Stok bitince/.test(l.textContent)) l.querySelectorAll('select').forEach((x) => { x.disabled = true; x.style.background = '#f8fafc'; }); }); } }
  document.querySelectorAll('.ay-p .card').forEach((c) => { if (!c.querySelector('.sw,label,input,table,select,button,[id]') && c.textContent.trim().length < 60) c.remove(); });
  // Koda bağlı değerler salt okunur: kargo eşiği, mağaza bilgileri
  const kargoK = [...document.querySelectorAll('#ay-kargo .card')].find((c) => /Kargo ücreti/.test(c.textContent)); if (kargoK) kargoK.querySelectorAll('.two input').forEach((i) => { i.readOnly = true; i.style.background = '#f8fafc'; });
  const mg = $e('ay-magaza'); if (mg) { mg.querySelectorAll('input,select').forEach((i) => { i.disabled = true; i.style.background = '#f8fafc'; }); [...mg.querySelectorAll('.card')].forEach((c) => { if (/Logo ve görünüm|Sosyal medya/.test(c.querySelector('h3') ? c.querySelector('h3').textContent : '')) c.remove(); });
    mg.insertAdjacentHTML('beforeend', '<p class="pzNot">Mağaza adı, iletişim bilgileri, adres ve kargo ücretleri sitenin sayfalarına, e-postalara ve yasal metinlere işlenmiştir; değiştirilmesi gerektiğinde site dosyalarında birlikte güncellenir.</p>'); if (window.yardimDonustur) yardimDonustur(mg.parentNode); }
  if (kargoK && window.yardimDonustur) { const ay = $e('ay-kargo'); ay.insertAdjacentHTML('beforeend', '<p class="pzNot">Ücretsiz kargo eşiği ve kargo ücreti sepet, ödeme ve sipariş hesabında sabit tanımlıdır (975 TL ve üzeri ücretsiz, altında 110 TL); değişiklik sitenin tüm sayfalarında birlikte yapılır.</p>'); yardimDonustur(ay.parentNode); }
  // Göstermelik "Değişiklikler kaydedilmedi" çubukları
  document.querySelectorAll('.ay-p .savebar, #v-ayarlar .savebar').forEach((x) => x.remove());
})();
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w', encoding='utf-8').write(s); print('ayar2 ok')
