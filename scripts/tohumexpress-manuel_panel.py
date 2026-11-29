# Panel › Manuel sipariş: gerçek kayıt (POST /orders), il/ilçe/mahalle listeden, seçenekli ürünler, ödeme/teslim türleri (MANUEL_SIPARIS)
import re
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P).read()
if 'MANUEL_SIPARIS' in s:
    print('zaten'); raise SystemExit
def r(a, b, n=1):
    global s
    c = s.count(a); assert c == n, (a[:90], c); s = s.replace(a, b)

# Müşteri ve adres formu (her zaman görünür; kayıtlı müşteri seçilince dolar)
m = re.search(r'<div class="two" id="mnYeniF" style="display:none">.*?</textarea></label></div>', s, re.S); assert m
s = s[:m.start()] + """<div class="two" id="mnYeniF"><!-- MANUEL_SIPARIS -->
       <label class="f">Ad soyad<input id="mnAd" autocomplete="off"></label><label class="f">Cep telefonu<input id="mnTel" inputmode="tel" placeholder="5XX XXX XX XX" autocomplete="off"></label>
       <label class="f" style="grid-column:1/-1">E-posta <em>(isteğe bağlı; sipariş bilgisi e-postayla gider)</em><input id="mnEp" type="email" autocomplete="off"></label>
       <label class="f">İl<select id="mnIl"><option value="">İl seçin</option></select></label><label class="f">İlçe<select id="mnIlce" disabled><option value="">Önce il seçin</option></select></label>
       <label class="f" style="grid-column:1/-1">Mahalle<select id="mnMah" disabled><option value="">Önce ilçe seçin</option></select></label>
       <label class="f" style="grid-column:1/-1">Açık adres <em>(sokak, bina, daire)</em><textarea id="mnAdr" style="height:64px"></textarea></label></div>""" + s[m.end():]
r('<span class="ai" id="mnYeni">+ Yeni müşteri</span>', '<span class="ai" id="mnYeni">Formu temizle</span>')
# Teslimat, fatura alanlarına kimlik
r('<label class="f">Teslimat<select><option>Kargo ile gönderilecek</option><option>Mağazadan teslim</option><option>Elden teslim edildi</option></select></label>',
  '<label class="f">Teslimat<select id="mnTes"><option value="kargo">Kargo ile gönderilecek</option><option value="magaza">Mağazadan teslim</option><option value="elden">Elden teslim edildi</option></select></label>')
r('<div class="two" id="mnFatB"><label class="f">T.C. kimlik no<input maxlength="11"></label></div>', '<div class="two" id="mnFatB"><label class="f">T.C. kimlik no <em>(isteğe bağlı)</em><input id="mnTckn" maxlength="11" inputmode="numeric"></label></div>')
r('<div class="three" id="mnFatK" style="display:none"><label class="f">Firma unvanı<input></label><label class="f">Vergi dairesi<input></label><label class="f">Vergi numarası<input maxlength="10"></label></div>',
  '<div class="three" id="mnFatK" style="display:none"><label class="f">Firma unvanı<input id="mnUnv"></label><label class="f">Vergi dairesi<input id="mnVd"></label><label class="f">Vergi numarası<input id="mnVkn" maxlength="10" inputmode="numeric"></label></div>')
r('<label class="f">Sipariş notu <em>(müşteri görmez)</em><textarea style="height:64px"', '<label class="f">Sipariş notu <em>(müşteri görmez)</em><textarea id="mnNot" style="height:64px"')
r('<label><input type="radio" name="mk" checked>Telefon</label><label><input type="radio" name="mk">WhatsApp</label><label><input type="radio" name="mk">Mağaza</label><label><input type="radio" name="mk">E-posta</label><label><input type="radio" name="mk">Diğer</label>',
  '<label><input type="radio" name="mk" value="Telefon" checked>Telefon</label><label><input type="radio" name="mk" value="WhatsApp">WhatsApp</label><label><input type="radio" name="mk" value="Mağaza">Mağaza</label><label><input type="radio" name="mk" value="E-posta">E-posta</label><label><input type="radio" name="mk" value="Diğer">Diğer</label>')
# Ödeme: kart ödeme bağlantısı yok (ödeme sağlayıcısı bağlı değil)
r('<select class="chip" id="mnOde" style="width:100%"><option>Ödeme linki gönder (kart)</option><option>Havale / EFT bekleniyor</option><option>Kapıda ödeme</option><option>Ödendi (nakit / POS)</option></select>',
  '<select class="chip" id="mnOde" style="width:100%"><option value="eft">Havale / EFT bekleniyor</option><option value="kapida">Kapıda ödeme</option><option value="odendi">Ödendi (nakit / POS / havale alındı)</option></select>')
r('<p style="color:var(--muted);font-size:12.5px;margin:8px 0 0" id="mnOdeN">Müşteriye SMS ve e-postayla güvenli ödeme bağlantısı gider; ödeme yapılınca sipariş “Yeni” olarak düşer.</p>',
  '<p style="color:var(--muted);font-size:12.5px;margin:8px 0 0" id="mnOdeN">Sipariş “Ödeme bekleniyor” olarak açılır; ödeme gelince siparişten onaylayın.</p>')
r('<button class="btn blue" style="width:100%;justify-content:center;margin-top:14px;height:46px">Siparişi oluştur</button>',
  '<label style="display:flex;gap:8px;align-items:center;margin-top:12px;font-size:13.5px"><input type="checkbox" id="mnEpG" checked style="width:17px;height:17px;accent-color:var(--g)">Müşteriye sipariş e-postası gönder</label><button class="btn blue" id="mnOlustur" style="width:100%;justify-content:center;margin-top:10px;height:46px">Siparişi oluştur</button><div id="mnMsj" style="font-size:13.5px;margin-top:8px"></div>')
# Örnek ürünlerle açılmasın
r("mnK.push(['altinvadi-koy-tipi-domates-tohumu-5-gr', 2, URUN['altinvadi-koy-tipi-domates-tohumu-5-gr'][2]], ['hg-premium-fide-topragi', 1, URUN['hg-premium-fide-topragi'][2]]); mnCiz();", "mnCiz();")
# Sipariş listesinde ödeme türü
r("ode: g.payment_method === 'card' ? 'Kart' : 'Havale/EFT'", "ode: { card: 'Kart', cash_on_delivery: 'Kapıda ödeme', cash: 'Nakit / POS' }[g.payment_method] || 'Havale/EFT'")

JS = r"""
// ---------- MANUEL_SIPARIS ----------
(function () {
  const $m = (x) => document.getElementById(x); if (!$m('mnOlustur')) return;
  // Ürün ve seçenek listesi canlı katalogdan (güncel fiyat, seçenekler, KDV)
  const MU = {}; let muYuklendi = false;
  async function urunYukle() {
    if (muYuklendi) return; muYuklendi = true;
    for (let s = 1; s < 20; s++) { let L; try { L = await sipApi('/products?per_page=200&page=' + s, 'GET'); } catch (e) { break; } L.forEach((u) => { if (!u.active) return; u.variants.forEach((v) => { const ad = u.name + (v.variant_name ? ' – ' + v.variant_name : ''); MU[ad] = { k: u.slug + (v.variant_name ? '|' + v.variant_name : ''), ad, f: v.price, st: v.in_stock, img: v.image || u.image, sku: v.sku || '' }; }); }); if (L.length < 200) break; }
    $m('mnUrL').innerHTML = Object.keys(MU).map((a) => `<option value="${esc(a)}">${esc(MU[a].sku)}</option>`).join('');
  }
  $m('mnUr').onfocus = urunYukle; urunYukle();
  $m('mnUr').onchange = () => { const u = MU[$m('mnUr').value]; if (!u) return; const i = mnK.findIndex((k) => k[0] === u.k); if (i < 0) mnK.push([u.k, 1, u.f, u]); else mnK[i][1]++; $m('mnUr').value = ''; mnCiz(); };
  window.mnCiz = mnCiz = function () {
    $m('mnKal').innerHTML = mnK.length ? '<tr><th>Ürün</th><th class="num">Adet</th><th class="num">Birim fiyat</th><th class="num">Tutar</th><th></th></tr>' + mnK.map(([k, n, f, u], i) => `<tr><td><div class="pn">${u && u.img ? `<img class="pimg" src="${esc(u.img)}" alt="">` : ''}<span>${esc(u ? u.ad : k)}${u && !u.st ? ' <span class="tag r">Stokta yok</span>' : ''}</span></div></td><td class="num"><input type="number" min="1" value="${n}" data-i="${i}" data-k="1" style="width:64px;height:32px;border:1px solid var(--line);border-radius:8px;text-align:center"></td><td class="num"><input value="${f}" data-i="${i}" data-k="2" style="width:90px;height:32px;border:1px solid var(--line);border-radius:8px;text-align:right;padding:0 6px"></td><td class="num">${tl(n * f, 2)}</td><td class="num"><button class="act gh" data-x="${i}" style="height:30px">Sil</button></td></tr>`).join('') : '<tr><td style="color:var(--muted);padding:18px 0">Henüz ürün eklenmedi. Yukarıdaki kutuya ürün adı ya da SKU yazıp listeden seçin.</td></tr>';
    const ara = mnK.reduce((t, [, n, f]) => t + n * f, 0), ind = parseFloat(($m('mnInd').value || '0').replace(',', '.')) || 0, tes = $m('mnTes').value;
    const kar = tes !== 'kargo' || $m('mnKar').value === '0' || ara - ind >= 975 || !ara ? 0 : 110;
    $m('mnAra').textContent = tl(ara, 2); $m('mnTop').textContent = tl(Math.max(0, ara - ind) + kar, 2) + (kar ? ' (kargo dahil)' : '');
  };
  $m('mnTes').onchange = () => { const k = $m('mnTes').value === 'kargo'; ['mnIl', 'mnIlce', 'mnMah', 'mnAdr'].forEach((x) => $m(x).closest('label').style.opacity = k ? '' : '.45'); mnCiz(); };
  // İl / ilçe / mahalle (ödeme sayfasıyla aynı Türkiye listesi)
  const AD = {}; const al = (u) => AD[u] || (AD[u] = fetch(u).then((r) => r.json()));
  const sec = (el, L, bos) => { el.innerHTML = `<option value="">${bos}</option>` + L.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join(''); el.disabled = !L.length; };
  al('/adres/iller.json').then((L) => { sec($m('mnIl'), L.map(([p, a]) => [p + '|' + a, a]), 'İl seçin'); }).catch(() => {});
  $m('mnIl').onchange = async () => { sec($m('mnIlce'), [], 'Yükleniyor…'); sec($m('mnMah'), [], 'Önce ilçe seçin'); const v = $m('mnIl').value; if (!v) return sec($m('mnIlce'), [], 'Önce il seçin'); const d = await al('/adres/' + v.split('|')[0] + '.json'); $m('mnIl').dataset.v = JSON.stringify(Object.keys(d)); sec($m('mnIlce'), Object.keys(d).sort((a, b) => a.localeCompare(b, 'tr')).map((x) => [x, x]), 'İlçe seçin'); };
  $m('mnIlce').onchange = async () => { const v = $m('mnIl').value, i = $m('mnIlce').value; if (!v || !i) return sec($m('mnMah'), [], 'Önce ilçe seçin'); const d = await al('/adres/' + v.split('|')[0] + '.json'); sec($m('mnMah'), (d[i] || []).map(([mh]) => [mh, mh]), 'Mahalle seçin'); };
  const adreseGit = async (a) => { // kayıtlı müşterinin son adresini seç
    const il = [...$m('mnIl').options].find((o) => o.textContent.toLocaleLowerCase('tr') === String(a.city || '').toLocaleLowerCase('tr')); if (!il) return;
    $m('mnIl').value = il.value; await $m('mnIl').onchange();
    const ic = [...$m('mnIlce').options].find((o) => o.value.toLocaleLowerCase('tr') === String(a.district || '').toLocaleLowerCase('tr')); if (!ic) return;
    $m('mnIlce').value = ic.value; await $m('mnIlce').onchange();
    const mh = [...$m('mnMah').options].find((o) => o.value === a.neighbourhood); if (mh) $m('mnMah').value = mh.value;
  };
  $m('mnMus').oninput = () => {
    const m = MUSTERI.find((x) => $m('mnMus').value === x.ad + ' · ' + x.tel); if (!m) { $m('mnMusBilgi').textContent = ''; return; }
    const son = SIPARIS.filter((o) => o.m === m.id).sort((a, b) => b.tarih - a.tarih)[0], g = son && son.ham, a = (g && g.shipping_address) || {}, f = (g && g.invoice) || {};
    $m('mnAd').value = m.ad; $m('mnTel').value = m.tel; $m('mnEp').value = m.mail; $m('mnAdr').value = a.address || '';
    $m('mnFat').value = f.type === 'corporate' ? 'k' : 'b'; $m('mnFat').onchange(); $m('mnUnv').value = f.company || ''; $m('mnVd').value = f.tax_office || ''; $m('mnVkn').value = f.tax_number || ''; $m('mnTckn').value = f.national_id || '';
    adreseGit(a); $m('mnMusBilgi').textContent = `${m.n || 1} önceki sipariş · son siparişteki adres ve fatura bilgileri dolduruldu`;
  };
  $m('mnYeni').onclick = () => { ['mnMus', 'mnAd', 'mnTel', 'mnEp', 'mnAdr', 'mnTckn', 'mnUnv', 'mnVd', 'mnVkn', 'mnNot'].forEach((x) => $m(x).value = ''); $m('mnIl').value = ''; $m('mnIl').onchange(); $m('mnMusBilgi').textContent = ''; };
  const ODN = { eft: 'Sipariş “Ödeme bekleniyor” olarak açılır; ödeme gelince siparişten onaylayın.', kapida: 'Sipariş “Yeni” olarak açılır; tahsilat teslimatta yapılır (kargo firmasının kapıda ödeme anlaşması gerekir).', odendi: 'Sipariş “Yeni” olarak açılır. Elden teslim seçiliyse doğrudan “Teslim edildi” olur.' };
  $m('mnOde').onchange = () => { $m('mnOdeN').textContent = ODN[$m('mnOde').value]; };
  $m('mnOlustur').onclick = async () => {
    const msj = (h, ok) => { $m('mnMsj').innerHTML = `<span style="color:var(${ok ? '--g' : '--red'})">${h}</span>`; };
    const il = $m('mnIl').value.split('|')[1] || '', tes = $m('mnTes').value, kurum = $m('mnFat').value === 'k';
    const b = { musteri: { ad: $m('mnAd').value.trim(), tel: $m('mnTel').value, eposta: $m('mnEp').value.trim() },
      teslimat: { il, ilce: $m('mnIlce').value, mahalle: $m('mnMah').value, adres: $m('mnAdr').value.trim() }, teslim: tes,
      fatura: kurum ? { tip: 'kurumsal', unvan: $m('mnUnv').value.trim(), vd: $m('mnVd').value.trim(), vkn: $m('mnVkn').value } : { tip: 'bireysel', ad: $m('mnAd').value.trim(), tckn: $m('mnTckn').value },
      kalemler: mnK.map(([k, n, f]) => [k, n, f]), indirim: parseFloat(($m('mnInd').value || '0').replace(',', '.')) || 0, kargo: $m('mnKar').value === '0' ? 0 : 'auto',
      odeme: $m('mnOde').value, kaynak: (document.querySelector('input[name=mk]:checked') || {}).value || 'Diğer', not: $m('mnNot').value, eposta_gonder: $m('mnEpG').checked };
    if (!mnK.length) return msj('En az bir ürün ekleyin.');
    if (tes === 'kargo' && (!il || !b.teslimat.ilce || !b.teslimat.mahalle)) return msj('İl, ilçe ve mahalleyi seçin.');
    $m('mnOlustur').disabled = true; msj('Oluşturuluyor…', true);
    try { const d = await sipApi('/orders', 'POST', b); msj('✓ Sipariş #' + d.order_no + ' oluşturuldu. Siparişler sayfası açılıyor…', true); setTimeout(() => { location.hash = '#siparisler'; location.reload(); }, 900); }
    catch (e) { msj(esc(e.message)); $m('mnOlustur').disabled = false; }
  };
  mnCiz();
})();
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w').write(s); print('manuel sipariş ok')
