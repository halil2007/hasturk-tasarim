# Panel: Google Analytics 4 ve Search Console bağlantısı (Ayarlar) ve verileri (Analizler) (GOOGLE_PANEL)
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P).read()
if 'GOOGLE_PANEL' in s:
    print('zaten'); raise SystemExit
AYAR = """<div class="card" style="margin-bottom:14px" id="gglAyar"><!-- GOOGLE_PANEL --><div class="hd"><div><h3>Google verilerini panele bağla <small>Analytics ve Search Console raporları Analizler sayfasında görünür</small></h3></div></div>
 <div id="gglDurum" style="margin-bottom:10px;font-size:14px;color:var(--muted)">Yükleniyor…</div>
 <div class="two"><label class="f">GA4 mülk kimliği (sayısal)<input id="gglGa4" inputmode="numeric" placeholder="ör. 412345678"></label><label class="f">Search Console mülkü<input id="gglGsc" placeholder="sc-domain:tohumexpress.com"></label></div>
 <label class="f">Hizmet hesabı anahtarı (JSON dosyası)<input type="file" id="gglDosya" accept="application/json,.json"></label>
 <div style="display:flex;gap:8px;align-items:center;margin-top:8px"><button class="btn pri" id="gglKaydet">Kaydet ve bağlantıyı dene</button><span id="gglMsj" style="font-size:13.5px"></span></div>
 <details style="margin-top:12px;font-size:13.5px;color:var(--muted)"><summary style="cursor:pointer;font-weight:600;color:var(--ink)">Nasıl bağlanır? (bir kez, 5 dakika)</summary><ol style="padding-left:18px;line-height:1.7">
  <li>console.cloud.google.com'da bir proje açın; "Google Analytics Data API" ve "Google Search Console API"yi etkinleştirin.</li>
  <li>IAM › Hizmet hesapları › Hizmet hesabı oluşturun; Anahtarlar › Anahtar ekle › JSON indirin.</li>
  <li>Google Analytics › Yönetici › Mülk erişim yönetimi: hizmet hesabının e-posta adresini "Görüntüleyen" olarak ekleyin. GA4 mülk kimliği aynı sayfada "Mülk ayrıntıları"ndadır.</li>
  <li>Search Console › Ayarlar › Kullanıcılar ve izinler: aynı e-postayı "Kısıtlı" kullanıcı olarak ekleyin.</li>
  <li>Bu alana mülk kimliğini, Search Console mülkünü ve indirdiğiniz JSON dosyasını girip kaydedin. Anahtar sunucuda saklanır, bir daha gösterilmez.</li></ol></details></div>"""
a = '<div class="ay-p" id="ay-izleme" hidden><h2 class="ay-h">Analiz ve izleme kodları</h2>'
assert a in s; s = s.replace(a, a + AYAR, 1)
KART = """<div class="card" style="margin-top:14px" id="gaAnlikKart"><div class="hd"><h3>Google Analytics · şu an <small id="gaAnlikAlt">son 30 dakika, dakikada bir yenilenir</small></h3></div><div id="gaAnlik" style="color:var(--muted)">Yükleniyor…</div></div>
   <div class="card" style="margin-top:14px" id="gaKart"><div class="hd"><h3>Google Analytics <small id="gaAlt">son 28 gün</small></h3></div><div id="gaIc" style="color:var(--muted)">Yükleniyor…</div></div>
   <div class="card" style="margin-top:14px" id="gscKart"><div class="hd"><h3>Google Search Console <small id="gscAlt">son 28 gün</small></h3></div><div id="gscIc" style="color:var(--muted)">Yükleniyor…</div></div>
  </section>"""
i = s.index('<section id="v-analiz"><!-- ANALIZ_GERCEK -->'); j = s.index('</section>', i)
s = s[:j] + KART[:-len('  </section>')] + s[j:]
JS = r"""
// ---------- GOOGLE_PANEL ----------
(function () {
  const $g = (x) => document.getElementById(x), sayi = (n) => Math.round(n || 0).toLocaleString('tr-TR');
  const yuzde = (n) => '%' + (n * 100).toLocaleString('tr-TR', { maximumFractionDigits: 1 });
  const ayarCiz = (d) => { $g('gglGa4').value = d.ga4 || ''; $g('gglGsc').value = d.gsc || ''; $g('gglDurum').innerHTML = d.hesap ? `<span style="color:var(--g);font-weight:700">● Bağlı</span> · hizmet hesabı: ${esc(d.hesap)}` : 'Henüz bağlı değil.'; };
  if ($g('gglAyar')) {
    sipApi('/google/ayar', 'GET').then(ayarCiz).catch((e) => { $g('gglDurum').textContent = e.message; });
    $g('gglKaydet').onclick = async () => { const b = { ga4: $g('gglGa4').value.trim(), gsc: $g('gglGsc').value.trim() }; const f = $g('gglDosya').files[0];
      if (f) b.hesap = await f.text(); $g('gglMsj').textContent = 'Deneniyor…';
      try { ayarCiz(await sipApi('/google/ayar', 'PUT', b)); $g('gglDosya').value = ''; $g('gglMsj').innerHTML = '<span style="color:var(--g)">✓ Kaydedildi</span>'; } catch (e) { $g('gglMsj').innerHTML = '<span style="color:var(--red)">' + esc(e.message) + '</span>'; } };
  }
  const tablo = (bas, L) => `<table class="t"><tr>${bas.map((h, i) => `<th class="${i ? 'num' : ''}">${h}</th>`).join('')}</tr>${L.map((r) => `<tr>${r.map((c, i) => `<td class="${i ? 'num' : ''}" style="${i ? '' : 'max-width:360px;word-break:break-word'}">${c}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${bas.length}" style="color:var(--muted)">Veri yok</td></tr>`}</table>`;
  const kpi = (L) => `<div class="grid kpis" style="margin-bottom:12px">${L.map(([a, b]) => `<div class="card kpi"><small style="color:var(--muted)">${a}</small><b style="display:block;font-size:22px;margin-top:4px">${b}</b></div>`).join('')}</div>`;
  const cubuk = (L) => { const mx = Math.max(1, ...L.map((x) => x[1])); return `<div style="display:flex;gap:2px;align-items:flex-end;height:90px;margin:6px 0 14px">${L.map(([t, v]) => `<div title="${t}: ${sayi(v)}" style="flex:1;background:var(--g);opacity:.85;height:${Math.max(2, v / mx * 100)}%;border-radius:2px 2px 0 0"></div>`).join('')}</div>`; };
  let yuklendi = false;
  async function yukle() {
    if (yuklendi || location.hash.replace('#', '') !== 'analiz' || !$g('gaIc')) return; yuklendi = true;
    try { const r = await sipApi('/google/analytics', 'GET'), d = r; const [ku, ot, gor, sure, sat, gel] = d.ozet;
      $g('gaIc').innerHTML = kpi([['Kullanıcı', sayi(ku)], ['Oturum', sayi(ot)], ['Sayfa görüntüleme', sayi(gor)], ['Ort. oturum süresi', Math.round((sure || 0) / 60) + ' dk'], ['Satın alma', sayi(sat)], ['Gelir', '₺' + sayi(gel)]])
        + cubuk(d.gunluk.map((x) => [x[0].replace(/(\d{4})(\d\d)(\d\d)/, '$3.$2'), x[1]]))
        + `<div class="grid g22"><div>${tablo(['En çok görüntülenen sayfalar', 'Görüntüleme', 'Kullanıcı'], d.sayfalar.map((x) => [esc(x[0]), sayi(x[1]), sayi(x[2])]))}</div><div>${tablo(['Trafik kaynağı', 'Oturum'], d.kaynaklar.map((x) => [esc(x[0]), sayi(x[1])]))}${tablo(['Cihaz', 'Kullanıcı'], d.cihazlar.map((x) => [esc(x[0]), sayi(x[1])]))}</div></div>`; }
    catch (e) { $g('gaIc').innerHTML = `<p style="margin:0">${esc(e.message)}. <a href="#ayarlar" style="color:var(--g);font-weight:700">Ayarlar › Analiz ve izleme kodları</a> bölümünden bağlayın.</p>`; }
    try { const d = await sipApi('/google/search-console', 'GET'); const [tk, gs, ctr, sira] = d.ozet;
      $g('gscIc').innerHTML = kpi([['Tıklama', sayi(tk)], ['Gösterim', sayi(gs)], ['Tıklama oranı', yuzde(ctr)], ['Ortalama sıra', (sira || 0).toLocaleString('tr-TR', { maximumFractionDigits: 1 })]])
        + cubuk(d.gunluk.map((x) => [x[0], x[1]]))
        + `<div class="grid g22"><div>${tablo(['Arama sorgusu', 'Tıklama', 'Gösterim', 'Sıra'], d.sorgular.map((x) => [esc(x[0]), sayi(x[1]), sayi(x[2]), x[4].toFixed(1)]))}</div><div>${tablo(['Sayfa', 'Tıklama', 'Gösterim', 'Sıra'], d.sayfalar.map((x) => [esc(x[0].replace('https://tohumexpress.com', '')), sayi(x[1]), sayi(x[2]), x[4].toFixed(1)]))}</div></div>`; }
    catch (e) { $g('gscIc').innerHTML = `<p style="margin:0">${esc(e.message)}. <a href="#ayarlar" style="color:var(--g);font-weight:700">Ayarlar › Analiz ve izleme kodları</a> bölümünden bağlayın.</p>`; }
  }
  async function anlik() {
    if (location.hash.replace('#', '') !== 'analiz' || !$g('gaAnlik')) return;
    try { const d = await sipApi('/google/anlik', 'GET');
      $g('gaAnlik').innerHTML = kpi([['Aktif kullanıcı (30 dk)', sayi(d.aktif)], ...d.cihazlar.map(([c, n]) => [({ mobile: 'Mobil', desktop: 'Masaüstü', tablet: 'Tablet' })[c] || c, sayi(n)])])
        + cubuk(d.dakika.map((v, i) => [(29 - i) + ' dk önce', v]))
        + `<div class="grid g22"><div>${tablo(['Sayfa (başlık)', 'Aktif kullanıcı'], d.sayfalar.map((x) => [esc(x[0]), sayi(x[1])]))}</div><div>${tablo(['Şehir', 'Aktif kullanıcı'], d.sehirler.map((x) => [esc(x[0]), sayi(x[1])]))}</div></div>`;
      $g('gaAnlikAlt').textContent = 'son 30 dakika · ' + new Date().toLocaleTimeString('tr-TR'); }
    catch (e) { $g('gaAnlik').innerHTML = `<p style="margin:0">${esc(e.message)}</p>`; }
  }
  addEventListener('hashchange', () => { yukle(); anlik(); }); setTimeout(() => { yukle(); anlik(); }, 400); setInterval(anlik, 60000);
})();
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w').write(s); print('google panel ok')
