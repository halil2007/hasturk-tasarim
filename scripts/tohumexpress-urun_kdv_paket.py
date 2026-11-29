# Panel › Ürünler: KDV oranı (liste + düzenleyici), paket ürün içeriği, gerçek "Yeni ürün" kaydı (URUN_KDV_PAKET)
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P).read()
if 'URUN_KDV_PAKET' in s:
    print('zaten'); raise SystemExit
def r(a, b, n=1):
    global s
    c = s.count(a); assert c == n, (a[:100], c); s = s.replace(a, b)

# Liste: KDV sütunu ve paket etiketi
r("<th>Marka</th><th class=\"num\">Fiyat</th><th></th></tr>` + (G.map((x) =>", "<th>Marka</th><th class=\"num\">KDV</th><th class=\"num\">Fiyat</th><th></th></tr>` + (G.map((x) =>")
r("<span>${esc(x.ad)}${x.p.variants.length > 1 ? `<br><small style=\"color:var(--muted)\">${x.p.variants.length} seçenek</small>` : ''}</span>",
  "<span>${esc(x.ad)}${x.p.bundle ? ' <span class=\"tag\">Paket</span>' : ''}${x.p.variants.length > 1 ? `<br><small style=\"color:var(--muted)\">${x.p.variants.length} seçenek</small>` : ''}</span>")
r("<td>${esc(x.m)}</td><td class=\"num\">${x.p.variants.length > 1 ?", "<td>${esc(x.m)}</td><td class=\"num\">%${x.p.tax_rate ?? '—'}</td><td class=\"num\">${x.p.variants.length > 1 ?")
r("'<tr><td colspan=\"7\" style=\"padding:24px;text-align:center;color:var(--muted)\">Bu filtreyle ürün yok.</td></tr>'", "'<tr><td colspan=\"8\" style=\"padding:24px;text-align:center;color:var(--muted)\">Bu filtreyle ürün yok.</td></tr>'")

# Düzenleyici: yeni ürün modu
r("  let u; try { u = (await pApi('/products/' + slug)).data; } catch (e) {",
  "  /* URUN_KDV_PAKET */ let u; if (!slug) u = { slug: '', name: '', brand: '', active: true, images: [], variants: [{ price: null, list_price: null, stock: null, sku: '', barcode: '', in_stock: true }], variant_type: null, description: '', meta_title: '', meta_description: '', tax_rate: 20, tax_rate_set: true, bundle: null, category: '' }; else try { u = (await pApi('/products/' + slug)).data; } catch (e) {")
r("w.innerHTML = `<div class=\"k\"><div class=\"ust\"><h3>${esc(u.name)}</h3><a class=\"btn\" href=\"/${u.slug}\" target=\"_blank\">Sitede gör ↗</a>",
  "const YENI = !u.slug, KATAD = { fide: 'Fideler', sebze: 'Sebze tohumları', ata: 'Ata tohumları', aroma: 'Aromatik ve yeşillik', cicek: 'Çiçek tohumları', cim: 'Çim ve yonca', meyve: 'Meyve tohumları', set: 'Setler', toprak: 'Topraklar', gubre: 'Gübreler', yatak: 'Bahçe yatakları', saksi: 'Saksılar' };\n  const PK0 = (u.bundle || []).map((x) => [x.product, x.quantity]);\n  w.innerHTML = `<div class=\"k\"><div class=\"ust\"><h3>${YENI ? 'Yeni ürün' : esc(u.name)}</h3>${YENI ? '' : `<a class=\"btn\" href=\"/${u.slug}\" target=\"_blank\">Sitede gör ↗</a>`}")
r("<option value=\"0\" ${u.active ? '' : 'selected'}>Gizli (sitede görünmez)</option></select></label></div></fieldset>",
  """<option value="0" ${u.active ? '' : 'selected'}>Gizli (sitede görünmez)</option></select></label></div>
    <div class="iki"><label>KDV oranı <span class="sy">${u.tax_rate_set ? 'ürüne özel' : 'varsayılan (değiştirirseniz ürüne kaydedilir)'}</span><select id="ueKdv">${[0, 1, 10, 20].map((k) => `<option value="${k}" ${u.tax_rate === k ? 'selected' : ''}>%${k}</option>`).join('')}</select></label>${YENI ? `<label>Kategori<select id="ueKat"><option value="">Seçin</option>${Object.entries(KATAD).map(([k, a]) => `<option value="${k}">${a}</option>`).join('')}</select></label>` : ''}</div></fieldset>""")
# Paket içeriği (yalnız seçeneksiz ürünler)
r("   <fieldset><legend>Açıklama</legend>", """   ${tek ? `<fieldset><legend>Paket içeriği</legend><label style="display:flex;gap:8px;align-items:center;color:var(--ink)"><input type="checkbox" id="uePk" ${PK0.length ? 'checked' : ''} style="width:18px;height:18px">Bu ürün bir paket (set): içinde başka ürünler var</label>
    <div id="uePkK" ${PK0.length ? '' : 'hidden'}><table id="uePkT"></table><div style="display:flex;gap:8px;margin-top:6px"><input id="uePkU" list="uePkL" placeholder="Paketin içindeki ürünü yazıp listeden seçin" style="flex:1"><datalist id="uePkL"></datalist></div>
    <span class="sy">Paket ürünün stoğu içindeki ürünlerden hesaplanır: içindekilerden biri tükenince paket de tükenmiş görünür. Paket satılınca içindeki ürünlerin stoğu düşer.</span></div></fieldset>` : ''}
   <fieldset><legend>Açıklama</legend>""")
# Olaylar: paket tablosu
r("  glCiz(); onz(); sayac();", """  const PK = PK0.map((x) => [...x]), PAD = {};
  (PL || []).forEach((p) => { if (p.slug === u.slug || p.bundle) return; p.variants.forEach((v) => { PAD[p.slug + (p.variants.length > 1 ? '|' + v.variant_name : '')] = p.name + (p.variants.length > 1 ? ' – ' + v.variant_name : ''); }); });
  const pkCiz = () => { if (!$u('#uePkT')) return; $u('#uePkT').innerHTML = PK.length ? '<tr><th>Ürün</th><th style="width:90px">Adet</th><th style="width:60px"></th></tr>' + PK.map(([k, n], i) => `<tr><td>${esc(PAD[k] || k)}</td><td><input type="number" min="1" max="99" value="${n}" data-pkn="${i}"></td><td><button class="btn" data-pkx="${i}" style="height:32px">Sil</button></td></tr>`).join('') : '<tr><td class="sy">Henüz ürün eklenmedi.</td></tr>';
    const kil = PK.length > 0 && $u('#uePk').checked; if ($u('#ueS')) { $u('#ueS').disabled = kil; if (kil) $u('#ueS').placeholder = 'paket içeriğinden'; } };
  if ($u('#uePk')) {
    $u('#uePkL').innerHTML = Object.entries(PAD).map(([k, a]) => `<option value="${esc(a)}">`).join('');
    $u('#uePk').onchange = () => { $u('#uePkK').hidden = !$u('#uePk').checked; pkCiz(); };
    $u('#uePkU').onchange = () => { const k = Object.keys(PAD).find((x) => PAD[x] === $u('#uePkU').value); if (!k) return; const i = PK.findIndex((x) => x[0] === k); if (i < 0) PK.push([k, 1]); else PK[i][1]++; $u('#uePkU').value = ''; pkCiz(); };
    $u('#uePkT').oninput = (e) => { const t = e.target; if (t.dataset.pkn) PK[+t.dataset.pkn][1] = parseInt(t.value, 10) || 1; };
    $u('#uePkT').onclick = (e) => { const b = e.target.closest('[data-pkx]'); if (b) { PK.splice(+b.dataset.pkx, 1); pkCiz(); } };
    pkCiz();
  }
  glCiz(); onz(); sayac();""")
# Kaydet: KDV, paket, yeni ürün
r("    if (!Object.keys(b).length) { msj('Değişiklik yok.', true); return; }", """    const kdv = +$u('#ueKdv').value; if (YENI || kdv !== u.tax_rate) b.tax_rate = kdv;
    if ($u('#uePk')) { const yeniPk = $u('#uePk').checked ? PK.map(([k, n]) => [k, n]) : []; if (JSON.stringify(yeniPk) !== JSON.stringify(PK0)) { if ($u('#uePk').checked && !yeniPk.length) { msj('Paketin içine en az bir ürün ekleyin'); return; } b.bundle = yeniPk.map(([product, quantity]) => ({ product, quantity })); } }
    if (YENI) {
      b.name = $u('#ueAd').value.trim(); b.category = $u('#ueKat').value; b.images = G; b.active = $u('#ueAktif').value === '1';
      if (b.name.length < 3) { msj('Ürün adını yazın'); return; } if (!b.category) { msj('Kategori seçin'); return; } if (!G.length) { msj('En az bir görsel ekleyin'); return; }
      if (!(b.price > 0)) { msj('Satış fiyatını yazın'); return; } if (!(b.bundle && b.bundle.length) && b.quantity === undefined) b.quantity = 0;
      $u('#ueKaydet').disabled = true; msj('Oluşturuluyor…', true);
      try { const d = await pApi('/products', { method: 'POST', body: JSON.stringify(b) }); (PL || []).unshift(d.data); pDraw(); await urunDuzenle(d.data.slug); const m = document.getElementById('ueMsj'); if (m) m.innerHTML = '<span style="color:var(--g)">✓ Ürün oluşturuldu.</span>'; }
      catch (er) { msj('Oluşturulamadı: ' + esc(er.message)); $u('#ueKaydet').disabled = false; }
      return;
    }
    if (!Object.keys(b).length) { msj('Değişiklik yok.', true); return; }""")
# "Ürün ekle" menüsü ve düğmeleri yeni ürün penceresini açar (örnek form yerine)
JS = r"""
// ---------- URUN_KDV_PAKET: Ürün ekle → gerçek kayıt penceresi ----------
(function () {
  const ac = () => { location.hash = '#urunler'; setTimeout(() => urunDuzenle(null), 50); };
  document.addEventListener('click', (e) => { const a = e.target.closest('a[href="#urun-ekle"]'); if (a) { e.preventDefault(); ac(); } }, true);
  if (location.hash === '#urun-ekle') ac();
  addEventListener('hashchange', () => { if (location.hash === '#urun-ekle') ac(); });
  addEventListener('hashchange', () => { const u = document.getElementById('ue'); if (u && location.hash !== '#urunler' && location.hash !== '#urun-ekle') u.classList.remove('on'); }); // başka bölüme geçince ürün penceresi kapanır
})();
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w').write(s); print('ürün kdv/paket ok')
