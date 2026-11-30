# Panel › Ürünler › Ön sipariş (ONS_PANEL): uygulama sayfası; Ayarlar › Uygulamalar kartı etkin.
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'ONS_PANEL' in s:
    print('zaten'); raise SystemExit
a = "'Ürünler', true]];"
assert s.count(a) == 1
s = s.replace(a, "'Ürünler']];", 1)
s = s.replace("const menu = () => { const es = { oyun: D.oyun, 'stok-tahmini': D.stok, dropshipping: D.drop };", "const menu = () => { const es = { oyun: D.oyun, 'stok-tahmini': D.stok, dropshipping: D.drop, 'on-siparis': D.onsiparis };", 1)
s = s.replace("else if (k === 'drop') await sipApi('/apps/dropship', 'PUT', { aktif: on }); }", "else if (k === 'drop') await sipApi('/apps/dropship', 'PUT', { aktif: on }); else if (k === 'onsiparis') await sipApi('/apps/preorder', 'PUT', { aktif: on }); }", 1)
SEC = """
  <section id="v-on-siparis"><!-- ONS_PANEL --><div class="k2Ust"><a href="#urunler" class="g" aria-label="Geri">←</a><span class="y"><b>Ön sipariş</b></span><span class="sg"><label class="kSw" style="margin:0"><input type="checkbox" id="onA"><span class="kT"></span><span><b id="onAd">Kapalı</b></span></label><button class="btn pri" type="button" id="onK">Kaydet</button></span></div><div id="onM" class="kMsj"></div>
   <p class="pzNot">Ön siparişe açtığınız ürün ya da seçenek stokta yokken sitede satılmaya devam eder: sepete ekle düğmesi “Ön Sipariş Ver” olur, altında tahmini gönderim tarihi görünür. İş günü aralığı hafta sonlarını saymaz (resmî tatiller sayılmaz, aralığı geniş tutun). Adet sınırı dolunca ya da bitiş tarihi gelince ön sipariş kapanır. Stok girince kendiliğinden kapanır ve bu üründen ön sipariş veren müşterilere “ürününüz stoğa girdi” e-postası gider. Sipariş “Ön sipariş” etiketiyle gelir; satırda ve geçmişte tahmini gönderim yazar. Stokta olan seçenekler normal satılır. Ödeme normal akıştadır; kapora yoktur.</p>
   <div class="card kK"><h3>Vitrin metinleri</h3><div class="stA" style="grid-template-columns:1fr 1fr 2fr"><label class="f">Düğme yazısı<input id="onD" maxlength="30"></label><label class="f">Sipariş etiketi<input id="onE" maxlength="30"></label><label class="f">Bilgi metni ({tarih} yerine gönderim yazar)<input id="onB" maxlength="200"></label></div>
    <label class="kSw"><input type="checkbox" id="onO"><span class="kT"></span><span><b>Stok girince kendiliğinden kapat</b><small>Kapalıysa ön sipariş siz kapatana kadar sürer; stok gelince bekleyenlere e-posta yine gider</small></span></label></div>
   <div class="card kK"><h3>Ön siparişe ürün ekle</h3><div class="stA" style="grid-template-columns:repeat(3,minmax(0,1fr))"><label class="f" style="grid-column:1/-1">Ürün / seçenek<input id="onU" list="onUL" placeholder="Ürün adı yazıp seçin"><datalist id="onUL"></datalist></label>
     <label class="f">Gönderim<select id="onT"><option value="gun">İş günü aralığı</option><option value="tarih">Kesin tarih</option></select></label><label class="f" id="onGw">En az – en çok iş günü<span style="display:flex;gap:6px"><input id="onG1" type="number" min="1" value="7"><input id="onG2" type="number" min="1" value="10"></span></label><label class="f" id="onTw" hidden>Tahmini gönderim<input id="onTr" type="date"></label>
     <label class="f">Adet sınırı (0 = sınırsız)<input id="onL" type="number" min="0" value="0"></label></div>
    <div class="two"><label class="f">Bitiş (isteğe bağlı)<input id="onBt" type="datetime-local"></label><div style="display:flex;align-items:flex-end"><button class="btn pri" type="button" id="onEk">Ön siparişe aç</button></div></div></div>
   <div class="card" style="padding:0"><div style="padding:12px 16px;border-bottom:1px solid var(--line);display:flex;justify-content:space-between;align-items:center"><b>Ön sipariş ürünleri</b><button class="btn" type="button" id="onTk">Tümünü kapat</button></div><div style="overflow-x:auto"><table class="t k2T" id="onL2"></table></div></div></section>"""
a = '  <section id="v-urun-tanim">'
assert s.count(a) == 1
s = s.replace(a, SEC + '\n' + a, 1)
s = s.replace("const NAV_ES = window.NAV_ES = {", "const NAV_ES = window.NAV_ES = { 'on-siparis': 'urunler',", 1)
s = s.replace("const BASLIK = {", "const BASLIK = { 'on-siparis': 'Ön sipariş',", 1)
JS = r"""
// ---------- ONS_PANEL ----------
(function () {
  const $e = (x) => document.getElementById(x); if (!$e('onL2')) return; let A = null, UR = [];
  const yaz = (t, h) => { $e('onM').innerHTML = t ? `<span style="color:${h ? 'var(--red)' : 'var(--g)'}">${esc(t)}</span>` : ''; };
  const NE = { stok: 'stok geldi', sure: 'süre bitti', limit: 'sınır doldu', elle: 'elle kapatıldı' };
  const ciz = () => { const L = Object.entries(A.u); $e('onA').checked = A.aktif; $e('onAd').textContent = A.aktif ? 'Açık' : 'Kapalı'; $e('onD').value = A.dugme; $e('onE').value = A.etiket; $e('onB').value = A.bilgi; $e('onO').checked = A.oto_kapat;
    $e('onL2').innerHTML = L.length ? '<tr><th>Ürün</th><th>Durum</th><th>Tahmini gönderim</th><th class="num">Stok</th><th class="num">Satılan</th><th>Sınır</th><th>Bitiş</th><th class="num">Sipariş</th><th></th></tr>' + L.map(([k, x]) => `<tr><td><b style="font-weight:600">${esc(x.ad)}</b></td><td>${x.acik ? (x.stok > 0 ? '<span class="durum yakinda">Stokta, satış normal</span>' : '<span class="durum iyi">Ön siparişte</span>') : x.kapandi ? `<span class="durum tukendi">Kapandı · ${NE[x.neden] || ''}</span>` : '<span class="durum tukendi">Kapalı</span>'}</td><td>${esc(x.gonderim)}${x.tur === 'gun' ? ` <small class="kN">(${x.min}–${x.max} iş günü)</small>` : ''}</td><td class="num">${x.stok ?? '–'}</td><td class="num">${x.satilan || 0}</td><td>${+x.limit > 0 ? x.limit : 'Sınırsız'}</td><td>${x.bitis ? new Date(x.bitis).toLocaleDateString('tr-TR') : '–'}</td><td class="num">${(x.siparisler || []).slice(-3).map((n) => `<a href="#siparis/${n}">#${n}</a>`).join(' ') || '–'}</td><td style="text-align:right;white-space:nowrap"><button class="btn" type="button" data-dz="${esc(k)}">Düzenle</button> ${x.acik ? `<button class="btn" type="button" data-kp="${esc(k)}">Kapat</button>` : `<button class="btn" type="button" data-ac="${esc(k)}">Yeniden aç</button>`} <button class="btn" type="button" data-sl="${esc(k)}">Sil</button></td></tr>`).join('') : '<tr><td style="padding:20px;color:var(--muted)">Henüz ön sipariş ürünü yok.</td></tr>'; };
  const yukle = async () => { A = await sipApi('/apps/preorder', 'GET'); if (!UR.length) { for (let pg = 1; pg <= 10; pg++) { const r = await fetch('/api/v1/products?per_page=200&page=' + pg, { credentials: 'same-origin' }).then((x) => x.json()).catch(() => null); if (!r || !r.data || !r.data.length) break; r.data.forEach((p) => { if (p.variant_type) p.variants.forEach((v) => UR.push([p.name + ' – ' + v.variant_name, p.slug + '|' + v.variant_name, v.stock])); else UR.push([p.name, p.slug + '|', (p.variants[0] || {}).stock]); }); if (r.data.length < 200) break; }
      $e('onUL').innerHTML = UR.map((u) => `<option value="${esc(u[0])}">${u[2] === 0 ? 'Tükendi' : u[2] != null ? 'Stok ' + u[2] : ''}</option>`).join(''); } ciz(); };
  $e('onT').onchange = () => { const t = $e('onT').value === 'tarih'; $e('onTw').hidden = !t; $e('onGw').hidden = t; };
  const kaydet = async (v, m) => { try { A = await sipApi('/apps/preorder', 'PUT', v); await yukle(); yaz(m); if (typeof window.uyYukle === 'function') uyYukle(); } catch (e) { yaz(e.message, true); } };
  $e('onK').onclick = () => kaydet({ aktif: $e('onA').checked, dugme: $e('onD').value, etiket: $e('onE').value, bilgi: $e('onB').value, oto_kapat: $e('onO').checked }, '✓ Kaydedildi.');
  $e('onA').onchange = () => { $e('onAd').textContent = $e('onA').checked ? 'Açık' : 'Kapalı'; };
  let DZ = null; const formSifirla = () => { DZ = null; $e('onEk').textContent = 'Ön siparişe aç'; $e('onU').disabled = false; $e('onU').value = ''; const v = $e('onVz'); if (v) v.remove(); };
  const duzenle = (k) => { const x = A.u[k], u = UR.find((y) => y[1] === k); DZ = k; $e('onU').value = u ? u[0] : x.ad; $e('onU').disabled = true; $e('onT').value = x.tur === 'tarih' ? 'tarih' : 'gun'; $e('onT').onchange(); $e('onG1').value = x.min || 7; $e('onG2').value = x.max || x.min || 10; $e('onTr').value = x.tarih || ''; $e('onL').value = x.limit || 0;
    $e('onBt').value = x.bitis ? new Date(new Date(x.bitis) - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 16) : ''; $e('onEk').textContent = 'Değişiklikleri kaydet'; if (!$e('onVz')) $e('onEk').insertAdjacentHTML('afterend', '<button class="btn" type="button" id="onVz" style="margin-left:8px">Vazgeç</button>'); $e('onVz').onclick = formSifirla; $e('onEk').closest('.card').scrollIntoView({ behavior: 'smooth', block: 'center' }); };
  $e('onEk').onclick = () => { const u = DZ ? (UR.find((x) => x[1] === DZ) || [A.u[DZ].ad, DZ]) : UR.find((x) => x[0] === $e('onU').value.trim()); if (!u) return yaz('Listeden bir ürün ya da seçenek seçin.', true);
    kaydet({ urun: { anahtar: u[1], tur: $e('onT').value, tarih: $e('onTr').value, min: $e('onG1').value, max: $e('onG2').value, limit: $e('onL').value, bitis: $e('onBt').value ? new Date($e('onBt').value).toISOString() : null, aktif: DZ ? !!A.u[DZ].aktif : true, yeniden: !DZ } }, DZ ? '✓ ' + u[0] + ' güncellendi.' : '✓ ' + u[0] + ' ön siparişe açıldı.' + (u[2] > 0 ? ' Stokta olduğu sürece normal satılır; stok bitince ön siparişe geçer.' : '')); formSifirla(); };
  $e('onTk').onclick = (e) => { if (!e.target.dataset.on) { e.target.dataset.on = 1; e.target.textContent = 'Hepsi kapatılsın mı?'; return; } kaydet({ tumunu_kapat: true }, '✓ Tüm ön siparişler kapatıldı.'); };
  $e('onL2').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.dz) return duzenle(b.dataset.dz); const k = b.dataset.kp || b.dataset.ac || b.dataset.sl, x = A.u[k];
    if (b.dataset.sl) { if (!b.dataset.on) { b.dataset.on = 1; b.textContent = 'Silinsin mi?'; return; } return kaydet({ sil: k }, 'Silindi.'); }
    kaydet({ urun: { anahtar: k, tur: x.tur, tarih: x.tarih, min: x.min, max: x.max, limit: x.limit, bitis: x.bitis, aktif: !!b.dataset.ac, yeniden: !!b.dataset.ac } }, b.dataset.ac ? '✓ Yeniden açıldı.' : 'Kapatıldı.'); };
  const bak = () => { if (location.hash === '#on-siparis') yukle().catch((e) => yaz(e.message, true)); }; addEventListener('hashchange', bak); setTimeout(bak, 300);
})();
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w', encoding='utf-8').write(s); print('ons ok')
