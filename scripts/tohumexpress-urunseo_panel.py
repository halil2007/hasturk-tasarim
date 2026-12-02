# Panel › Ürün düzenleyici (URUNSEO_PANEL), ikas Ürün ve Blog rehberine göre:
#  • Google ürün kategorisi (Merchant Center akışında google_product_category; boşsa site kategorisinden otomatik)
#  • Gelişmiş SEO: arama motorlarının taramasını engelle (noindex), canonical adres; Google sonuç önizlemesi
#  • Satış ayarları: sepet başına en az / en çok adet, arama ve kategori sayfalarında gizle (yalnız linkle ulaşılır)
import re, json
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'URUNSEO_PANEL' in s:
    print('zaten'); raise SystemExit
js = open('/home/user/hasturk-tasarim/src/tohumexpress/google-kategori.js', encoding='utf-8').read()
GKAT = re.search(r'export const GKAT = (\[.*?\]);\n', js, re.S).group(1)
a = '''<textarea id="ueMa" style="min-height:70px;font-family:inherit">${esc(u.meta_description || '')}</textarea></label></fieldset>'''
assert s.count(a) == 1
s = s.replace(a, '''<textarea id="ueMa" style="min-height:70px;font-family:inherit">${esc(u.meta_description || '')}</textarea></label>
    <div class="usOn" id="usOn"></div><!-- URUNSEO_PANEL -->
    <details class="usDt"${(u.seo && (u.seo.noindex || u.seo.canonical)) ? ' open' : ''}><summary>Gelişmiş SEO</summary>
     <label class="usCk"><input type="checkbox" id="usNi"${u.seo && u.seo.noindex ? ' checked' : ''}><span><b>Arama motorlarının taramasını engelle</b><small>Sayfa sitede açılır ama Google'da listelenmez (noindex); site haritasından çıkar.</small></span></label>
     <label>Canonical adres <small class="sy">(boşsa ürünün kendi adresi)</small><input id="usCn" value="${esc((u.seo && u.seo.canonical) || '')}" placeholder="https://tohumexpress.com/${esc(u.slug || '')}"></label></details></fieldset>
   <fieldset><legend>Google ürün kategorisi</legend><label>Kategori <small class="sy">Google Alışveriş (Merchant Center) için</small><select id="usGk"></select></label><small class="sy" id="usGkY" style="display:block;margin-top:4px"></small></fieldset>
   <fieldset><legend>Satış ayarları</legend><div class="iki"><label>Sepet başına en az adet<input id="usMn" inputmode="numeric" value="${u.min_qty || ''}" placeholder="1"></label><label>Sepet başına en çok adet<input id="usMx" inputmode="numeric" value="${u.max_qty || ''}" placeholder="Sınırsız"></label></div>
    <label class="usCk"><input type="checkbox" id="usGz"${u.hide_in_listing ? ' checked' : ''}><span><b>Arama ve kategori sayfalarında gizle</b><small>Ürün kategori listelerinde görünmez; yalnız bağlantısıyla açılır ve satın alınır.</small></span></label></fieldset>''', 1)
a = "    if ($u('#ueMa').value.trim() !== (u.meta_description || '')) b.meta_description = $u('#ueMa').value.trim();"
assert s.count(a) == 1
s = s.replace(a, a + '''
    { const sx = u.seo || {}, ni = $u('#usNi').checked, cn = $u('#usCn').value.trim(); if (ni !== !!sx.noindex || cn !== (sx.canonical || '')) { if (cn && !/^https:\\/\\//.test(cn)) { msj('Canonical adres https:// ile başlamalı'); return; } b.seo = { noindex: ni, canonical: cn }; }
      const gk = $u('#usGk').value, gk0 = u.google_category && !u.google_category.auto ? u.google_category.id : ''; if (gk !== gk0) b.google_category = gk || null;
      const mn = $u('#usMn').value.trim(), mx = $u('#usMx').value.trim(); if (mn && !/^\\d+$/.test(mn) || mx && !/^\\d+$/.test(mx)) { msj('Adet sınırları tam sayı olmalı'); return; } if (mn && mx && +mx < +mn) { msj('En çok adet, en az adetten küçük olamaz'); return; }
      if ((+mn || null) !== (u.min_qty || null)) b.min_qty = +mn || null; if ((+mx || null) !== (u.max_qty || null)) b.max_qty = +mx || null;
      if ($u('#usGz').checked !== !!u.hide_in_listing) b.hide_in_listing = $u('#usGz').checked; }''', 1)
a = "  const sayac = () => { $u('#ueMbS').textContent"
assert s.count(a) == 1
s = s.replace(a, '''  { const GK = window.GKAT || [], g = u.google_category, oto = g && g.auto ? g : null; /* URUNSEO_PANEL: Google kategorisi ve sonuç önizlemesi */
    $u('#usGk').innerHTML = `<option value="">${oto ? 'Otomatik: ' + esc(oto.name || oto.id) : 'Seçilmedi'}</option>` + GK.map((x) => `<option value="${x[0]}"${g && !g.auto && g.id === x[0] ? ' selected' : ''} title="${esc(x[2])}">${esc(x[1])}</option>`).join('');
    const gy = () => { const x = GK.find((y) => y[0] === ($u('#usGk').value || (oto && oto.id))); $u('#usGkY').textContent = x ? x[0] + ' · ' + x[2] : 'Merchant Center ürünü kategorisiz gönderir.'; }; $u('#usGk').onchange = gy; gy();
    const on = () => { const t = $u('#ueMb').value.trim() || (($u('#ueAd').value.trim() + ' | Tohum Express').length <= 60 ? $u('#ueAd').value.trim() + ' | Tohum Express' : $u('#ueAd').value.trim()), d = $u('#ueMa').value.trim() || 'Açıklama boşsa Google sayfadan bir bölüm seçer.';
      $u('#usOn').innerHTML = `<small class="sy">Google önizlemesi</small><div class="usG"><span class="u">tohumexpress.com › ${esc(u.slug || 'urun-adresi')}</span><b>${esc(t.length > 62 ? t.slice(0, 60) + '…' : t)}</b><p>${esc(d.length > 160 ? d.slice(0, 157) + '…' : d)}</p>${$u('#usNi').checked ? '<em>Google\\'da listelenmez (noindex)</em>' : ''}</div>`; };
    ['#ueMb', '#ueMa', '#ueAd'].forEach((x) => $u(x).addEventListener('input', on)); $u('#usNi').addEventListener('change', on); on(); }
''' + a, 1)
s = s.replace('</head>', '<style>/* URUNSEO_PANEL */.usG{border:1px solid var(--line);border-radius:10px;padding:10px 12px;background:#fff;margin:4px 0 10px;font-family:arial,sans-serif}.usG .u{display:block;font-size:12px;color:#202124}.usG b{display:block;color:#1a0dab;font-size:17px;font-weight:400;margin:2px 0}.usG p{margin:0;font-size:13px;color:#4d5156;line-height:1.45}.usG em{display:block;color:var(--red);font-size:12px;margin-top:4px;font-style:normal}.usDt summary{cursor:pointer;font-weight:600;font-size:13px;margin:6px 0}.usCk{display:flex!important;gap:10px;align-items:flex-start;flex-direction:row!important;margin:8px 0}.usCk input{width:18px!important;height:18px;flex:none;margin-top:2px}.usCk small{display:block;color:var(--muted);font-weight:400}</style></head>', 1)
k = s.rindex('</script>'); s = s[:k] + '\n// URUNSEO_PANEL: Google ürün kategorileri [kimlik, ad, yol]\nwindow.GKAT = ' + GKAT + ';\n' + s[k:]
open(P, 'w', encoding='utf-8').write(s); print('urunseo ok')
