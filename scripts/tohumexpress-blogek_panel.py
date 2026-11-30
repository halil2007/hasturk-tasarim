# Panel › Blog editörü (BLOGEK_PANEL), ikas blog rehberine göre:
#  • Araç çubuğunda "Ürün kartı": ürün seçilir, yazının içine [urun:adres] satırı eklenir (sitede ürün kartı olur)
#  • Yazar (sayfada ve Google yapılandırılmış verisinde), etiketler, yazıda geçen ürünler (yan kutu)
#  • Gelişmiş SEO: arama motorlarının taramasını engelle (noindex), canonical adres
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'BLOGEK_PANEL' in s:
    print('zaten'); raise SystemExit
a = '''<button data-k="html" title="HTML görünümü" style="margin-left:auto">HTML</button></div>'''
assert s.count(a) == 1
s = s.replace(a, '''<button data-k="urunk" title="Yazıya ürün kartı ekle">+ Ürün kartı</button><button data-k="html" title="HTML görünümü" style="margin-left:auto">HTML</button></div>
    <div class="beUk" id="beUk" hidden><input id="beUkA" list="beUrL" placeholder="Ürün adı yazın ve listeden seçin"><button class="btn pri" type="button" id="beUkE">Ekle</button><button class="btn" type="button" id="beUkV">Vazgeç</button></div><datalist id="beUrL"></datalist>''', 1)
a = '''placeholder="Arama sonucunda başlığın altında görünür (120–155 karakter)">${esc(y.meta || '')}</textarea></label></fieldset>'''
assert s.count(a) == 1
s = s.replace(a, '''placeholder="Arama sonucunda başlığın altında görünür (120–155 karakter)">${esc(y.meta || '')}</textarea></label>
    <details${y.noindex || y.kanonik ? ' open' : ''}><summary style="cursor:pointer;font-weight:600;font-size:13px;margin:4px 0">Gelişmiş SEO</summary><label style="display:flex;gap:8px;align-items:flex-start;flex-direction:row"><input type="checkbox" id="beNi"${y.noindex ? ' checked' : ''} style="width:18px;height:18px;flex:none"><span>Arama motorlarının taramasını engelle <span class="sy">(noindex; site haritasından çıkar)</span></span></label><label>Canonical adres <span class="sy">boşsa yazının kendi adresi</span><input id="beKn" value="${esc(y.kanonik || '')}" placeholder="https://…"></label></details></fieldset>
   <fieldset><legend>Yazar ve etiketler</legend><!-- BLOGEK_PANEL --><label>Yazar ad soyad <span class="sy">yazının altında ve Google verisinde görünür</span><input id="beYz" value="${esc(y.yazar || '')}" maxlength="80" placeholder="Ör. Ziraat Mühendisi Ad Soyad"></label><label>Etiketler <span class="sy">virgülle ayırın</span><input id="beEt" value="${esc((y.etiketler || []).join(', '))}" placeholder="domates, fide, sera"></label></fieldset>
   <fieldset><legend>Yazıda geçen ürünler</legend><span class="sy">Yazının yanında “Yazıda geçen ürünler” kutusunda görünür (en çok 6).</span><div class="beCp" id="beUrC"></div><div style="display:flex;gap:6px;margin-top:6px"><input id="beUrA" list="beUrL" placeholder="Ürün ekle"><button class="btn" type="button" id="beUrE">Ekle</button></div></fieldset>''', 1)
a = "metab: $e('#beMb').value.trim() || $e('#beBas').value.trim(), meta: $e('#beMa').value.trim(), durum, yeni: YENI };"
assert s.count(a) == 1
s = s.replace(a, "metab: $e('#beMb').value.trim() || $e('#beBas').value.trim(), meta: $e('#beMa').value.trim(), durum, yeni: YENI, yazar: $e('#beYz').value.trim(), etiketler: $e('#beEt').value.split(',').map((t) => t.trim()).filter(Boolean), urunler: BUR.slice(), noindex: $e('#beNi').checked, kanonik: $e('#beKn').value.trim() };\n      if (b.kanonik && !/^https:\\/\\//.test(b.kanonik)) { msj('Canonical adres https:// ile başlamalı'); return; }", 1)
a = "    $e('#beArac').onclick = (e) => { const b = e.target.closest('[data-k]'); if (!b) return; e.preventDefault(); const k = b.dataset.k;"
assert s.count(a) == 1
s = s.replace(a, '''    /* BLOGEK_PANEL: ürün listesi, ürün kartı ve yan kutu ürünleri */
    let BUR = Array.isArray(y.urunler) ? y.urunler.slice() : [], URL_ = window.BLOG_URUNLER || null, sec = null;
    const urYukle = async () => { if (URL_) return URL_; URL_ = []; for (let pg = 1; pg <= 10; pg++) { const r = await fetch('/api/v1/products?per_page=200&page=' + pg, { credentials: 'same-origin' }).then((x) => x.json()).catch(() => null); if (!r || !r.data || !r.data.length) break; r.data.forEach((p) => URL_.push([p.name, p.slug])); if (r.data.length < 200) break; } window.BLOG_URUNLER = URL_; return URL_; };
    const urBul = (ad) => (URL_ || []).find((x) => x[0] === ad.trim() || x[1] === ad.trim());
    const cpCiz = () => { $e('#beUrC').innerHTML = BUR.map((sl, i) => { const u = (URL_ || []).find((x) => x[1] === sl); return `<span class="tag" style="display:inline-flex;gap:6px;align-items:center;margin:4px 4px 0 0">${esc(u ? u[0] : sl)}<button type="button" data-ur="${i}" style="border:0;background:none;cursor:pointer;color:var(--red)">×</button></span>`; }).join('') || '<span class="sy">Ürün eklenmedi</span>'; };
    urYukle().then((L) => { $e('#beUrL').innerHTML = L.map((x) => `<option value="${esc(x[0])}">`).join(''); cpCiz(); }); cpCiz();
    $e('#beUrC').onclick = (e) => { const b = e.target.closest('[data-ur]'); if (b) { BUR.splice(+b.dataset.ur, 1); cpCiz(); } };
    $e('#beUrE').onclick = () => { const u = urBul($e('#beUrA').value); if (!u) { msj('Listeden bir ürün seçin'); return; } if (BUR.length >= 6) { msj('En çok 6 ürün'); return; } if (!BUR.includes(u[1])) BUR.push(u[1]); $e('#beUrA').value = ''; cpCiz(); };
    $e('#beEd').addEventListener('keyup', () => { const se = getSelection(); if (se.rangeCount && $e('#beEd').contains(se.anchorNode)) sec = se.getRangeAt(0).cloneRange(); }); $e('#beEd').addEventListener('mouseup', () => { const se = getSelection(); if (se.rangeCount) sec = se.getRangeAt(0).cloneRange(); });
    $e('#beUkV').onclick = () => { $e('#beUk').hidden = true; };
    $e('#beUkE').onclick = () => { const u = urBul($e('#beUkA').value); if (!u) { msj('Listeden bir ürün seçin'); return; } $e('#beUk').hidden = true; $e('#beUkA').value = '';
      if (htmlGor) { $e('#beHtml').value += '\\n<p>[urun:' + u[1] + ']</p>'; } else { $e('#beEd').focus(); const se = getSelection(); if (sec) { se.removeAllRanges(); se.addRange(sec); } document.execCommand('insertHTML', false, '<p class="urk">[urun:' + u[1] + ']</p><p><br></p>'); }
      if (!BUR.includes(u[1]) && BUR.length < 6) { BUR.push(u[1]); cpCiz(); } msj('✓ Ürün kartı eklendi: ' + esc(u[0]) + ' (sitede kart olarak görünür)', true); say(); };
''' + a + '''
      if (k === 'urunk') { $e('#beUk').hidden = !$e('#beUk').hidden; if (!$e('#beUk').hidden) $e('#beUkA').focus(); return; }''', 1)
s = s.replace('</head>', '<style>/* BLOGEK_PANEL */.beUk{display:flex;gap:6px;align-items:center;margin:6px 0;padding:8px;border:1px dashed var(--line);border-radius:10px;background:#fafcf9}.beUk[hidden]{display:none}.beUk input{flex:1}#beEd p.urk,#beEd p:has(> br:only-child)+p.urk{background:#eef6ec;border:1px dashed #9cc59a;border-radius:8px;padding:8px 10px;font-weight:600;color:#2d5a36}</style></head>', 1)
open(P, 'w', encoding='utf-8').write(s); print('blogek ok')
