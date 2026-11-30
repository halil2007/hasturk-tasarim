# Uygulamalar › Moda ve beden (MODA_PANEL): panel sayfası #moda — sekmeler: Ürünler (renk × beden tablosu + ürün bilgileri),
# Beden tabloları, Seri satış, Değişim talepleri, Ayarlar (özellik aç/kapa, metinler, isim/numara baskısı hazır seti).
# API: moda.js (/apps/fashion, /apps/fashion/tables, /apps/fashion/product/<slug>, /apps/fashion/exchanges[/<id>]); ürün seçenekleri /products/<slug> PATCH.
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'MODA_PANEL' in s:
    print('zaten'); raise SystemExit
R = [
 ('<a href="#on-siparis" data-v="on-siparis">Ön sipariş</a>', '<a href="#on-siparis" data-v="on-siparis">Ön sipariş</a><a href="#moda" data-v="moda" style="display:none">Moda ve beden</a>'),
 ('const BASLIK = { ', "const BASLIK = { moda: 'Moda ve beden', "),
 ('<section id="v-on-siparis">', """<section id="v-moda"><!-- MODA_PANEL --><div class="k2Ust"><a href="#urunler" class="g" aria-label="Geri">←</a><span class="y"><a href="#urunler">Ürünler</a> › <b>Moda ve beden</b></span><span class="sg"><label class="kSw" style="margin:0;padding:0;border:0"><input type="checkbox" id="mdA"><span class="kT"></span><span><b id="mdAd">Kapalı</b></span></label></span></div><div id="mdM" class="kMsj"></div>
 <nav class="mdTab" id="mdTab"></nav>
 <div class="mdP" data-t="urun"><div class="card kK"><h3>Ürün seçin</h3><div class="mdS"><input id="mdU" list="mdUL" autocomplete="off" placeholder="Ürün adını yazıp seçin"><datalist id="mdUL"></datalist><button type="button" class="btn pri" id="mdUA">Aç</button></div><p class="kN" style="margin:8px 0 0">Renk ve bedenleri tek tabloda düzenleyin; ürün bilgileri (model, kumaş, kalıp, bakım) aynı ürün için altta.</p></div><div id="mdUI"></div></div>
 <div class="mdP" data-t="tablo" hidden><div class="card kK"><h3>Beden tabloları</h3><p class="kN" style="margin:-6px 0 12px">Tabloyu kategoriye ya da ürünlere atayın; ürün sayfasında “Beden tablosu” bağlantısıyla açılır. Boy ve kilo aralıkları girilirse “Bedenimi bul” bu aralıklardan öneri yapar.</p><div id="mdTL"></div><button type="button" class="btn" id="mdTY">+ Yeni beden tablosu</button></div><div id="mdTE"></div></div>
 <div class="mdP" data-t="seri" hidden><div class="card kK"><h3>Seri (asorti) satış</h3><p class="kN" style="margin:-6px 0 12px">Bir seride hangi bedenden kaç adet olduğunu yazın (ör. S:1, M:2, L:2, XL:1). Ürün sayfasında müşteri renk ve seri adedi seçer, bedenler bu oranla sepete eklenir. Ürün ya da kategori seçmezseniz seri tüm renk-beden ürünlerinde geçerli olur.</p><div id="mdSL"></div><button type="button" class="btn" id="mdSY">+ Seri tanımı ekle</button><div class="mdAlt"><span class="kMsj" id="mdSM"></span><button type="button" class="btn pri" id="mdSK">Serileri kaydet</button></div></div></div>
 <div class="mdP" data-t="degisim" hidden><div class="card kK"><h3>Beden değişimi talepleri</h3><div class="u2Tab" id="mdDF"></div><div id="mdDL"><p class="kN">Yükleniyor…</p></div></div></div>
 <div class="mdP" data-t="ayar" hidden><div class="card kK"><h3>Özellikler</h3><p class="kN" style="margin:-6px 0 6px">Kullanmadığınız özelliği kapatın; kapalı özellik sitede ve panelde görünmez.</p><div id="mdOz"></div></div>
  <div class="card kK" id="mdAyDg"><h3>Beden değişimi</h3><div class="two"><label class="f">Teslimattan sonra kaç gün içinde istenebilir<input id="mdDG" inputmode="numeric"></label></div><label class="f">Onay e-postasındaki talimat<textarea id="mdDT" rows="4" maxlength="1500"></textarea></label></div>
  <div class="card kK"><h3>Kalıp açıklamaları</h3><p class="kN" style="margin:-6px 0 10px">Ürüne kalıp seçtiğinizde ürün sayfasında bu öneri yazısı görünür (ürün bazında değiştirilebilir).</p><div class="u2F"><label class="f">Dar kalıp<input id="mdKD" maxlength="200"></label><label class="f">Normal kalıp<input id="mdKN" maxlength="200"></label><label class="f">Bol kalıp<input id="mdKB" maxlength="200"></label></div></div>
  <div class="mdAlt"><span class="kMsj" id="mdAyM"></span><button type="button" class="btn pri" id="mdAyK">Ayarları kaydet</button></div>
  <div class="card kK" id="mdIs"><h3>İsim / numara baskısı</h3><p class="kN" style="margin:-6px 0 12px">Forma ve kişiye özel ürünlerde müşteri sırta yazılacak isim, numara ve baskı rengini seçer. Hazır seti ekledikten sonra Ürünler › Tanımlamalar › Kişiselleştirmeler’den ücretini ayarlayıp ürünlere atayın.</p><button type="button" class="btn pri" id="mdIsE">Hazır seti ekle</button> <a class="btn" href="#urun-tanim">Kişiselleştirmelere git</a><span class="kMsj" id="mdIsM" style="margin-left:10px"></span></div></div>
</section>
<section id="v-on-siparis">"""),
]
for a, b in R:
    assert s.count(a) == 1, a[:70]
    s = s.replace(a, b, 1)

CSS = """<style>/* MODA_PANEL */
.mdTab{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 14px}.mdTab button{border:1px solid var(--line);background:#fff;border-radius:999px;padding:8px 14px;font:inherit;font-size:13.5px;font-weight:600;color:#334155;cursor:pointer}.mdTab button.on{background:#0f172a;color:#fff;border-color:#0f172a}.mdTab button i{font-style:normal;background:#dc2626;color:#fff;border-radius:999px;padding:0 6px;font-size:11px;margin-left:6px}
.mdS{display:flex;gap:8px}.mdS input{flex:1;min-width:0;height:42px;border:1px solid var(--line);border-radius:10px;padding:0 12px;font:inherit}
.mdAlt{display:flex;justify-content:flex-end;align-items:center;gap:12px;margin-top:12px}.mdAlt .kMsj{margin-right:auto}
.mdRB{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;margin-bottom:12px}.mdRB label{display:grid;gap:4px;font-size:13px;font-weight:600}.mdRB input{height:40px;border:1px solid var(--line);border-radius:10px;padding:0 10px;font:inherit}
.mdGW{overflow-x:auto;border:1px solid var(--line);border-radius:12px}.mdG{border-collapse:collapse;min-width:100%;font-size:13px}.mdG th,.mdG td{border-bottom:1px solid #eef0ec;border-right:1px solid #eef0ec;padding:6px;vertical-align:top}.mdG th{background:#f8fafc;font-size:12.5px;white-space:nowrap}.mdG td.r{font-weight:700;white-space:nowrap;background:#fbfcfa}
.mdC{display:grid;gap:4px;min-width:118px}.mdC .ck{display:flex;align-items:center;gap:6px;font-size:11.5px;color:var(--muted)}.mdC input[type=text],.mdC input:not([type]){height:30px;border:1px solid var(--line);border-radius:7px;padding:0 6px;font:inherit;font-size:12.5px;width:100%;box-sizing:border-box}.mdC.off input:not([type=checkbox]){opacity:.35}.mdC .yn{font-size:10.5px;color:#2563eb;font-weight:700}
.mdBk{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:6px 12px;margin-top:6px}.mdBk label{display:flex;gap:8px;align-items:center;font-size:13px}
.mdTR{display:grid;gap:8px}.mdTRr{display:grid;grid-template-columns:80px repeat(var(--n,3),minmax(70px,1fr)) 70px 70px 70px 70px auto;gap:6px;align-items:center}.mdTRr input{height:34px;border:1px solid var(--line);border-radius:8px;padding:0 6px;font:inherit;font-size:13px;min-width:0;width:100%;box-sizing:border-box}.mdTRh{font-size:11.5px;color:var(--muted);font-weight:600}
.mdCh{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}.mdCh span{display:inline-flex;align-items:center;gap:4px;background:#f1f5f9;border-radius:999px;padding:3px 4px 3px 10px;font-size:12.5px}.mdCh button{border:0;background:none;cursor:pointer;color:#64748b;font-size:14px}
.mdSr{border:1px solid var(--line);border-radius:12px;padding:12px;margin-bottom:10px;display:grid;gap:10px}.mdSr .u2F{margin:0}
.mdDg td .x{display:flex;gap:6px;flex-wrap:wrap}.mdDg .nt{width:100%;min-height:54px;border:1px solid var(--line);border-radius:8px;padding:6px 8px;font:inherit;font-size:13px;margin-top:6px}
@media (max-width:700px){.mdTRr{grid-template-columns:repeat(4,minmax(0,1fr))}.mdTRh{display:none}.mdS{flex-wrap:wrap}}
</style></head>"""
s = s.replace('</head>', CSS, 1)

JS = r"""
// ---------- MODA_PANEL ----------
(function () {
  const $e = (x) => document.getElementById(x); if (!$e('v-moda')) return;
  const msj = (id, t, h) => { const m = $e(id); if (m) m.innerHTML = t ? `<span style="color:${h ? 'var(--red)' : 'var(--g)'}">${esc(t)}</span>` : ''; };
  const iki = (b, f) => { if (!b.dataset.on) { b.dataset.on = 1; b.dataset.e = b.textContent; b.textContent = 'Emin misiniz? Tekrar basın'; setTimeout(() => { if (b.isConnected) { delete b.dataset.on; b.textContent = b.dataset.e; } }, 4000); return; } f(); };
  const tarih = (t) => t ? new Date(t).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' }) : '';
  const virgul = (x) => String(x || '').split(/[,;\n]+/).map((y) => y.trim()).filter(Boolean);
  let MD = null, UL = null, KAT = [], tab = 'urun';
  const OZ = () => (MD && MD.ayar.ozellik) || {};
  const menu = () => { const a = !!(MD && MD.ayar.aktif); document.querySelectorAll('a[data-v="moda"]').forEach((x) => (x.style.display = a ? '' : 'none')); };
  const sekmeler = () => { const o = OZ(), T = [['urun', 'Ürünler', o.renk_beden || o.urun_bilgi], ['tablo', 'Beden tabloları', o.beden_tablosu], ['seri', 'Seri satış', o.asorti], ['degisim', 'Değişim talepleri', o.degisim], ['ayar', 'Ayarlar', true]].filter((x) => x[2]);
    if (!T.some((x) => x[0] === tab)) tab = T[0][0];
    $e('mdTab').innerHTML = T.map(([k, ad]) => `<button type="button" data-t="${k}" class="${k === tab ? 'on' : ''}">${ad}${k === 'degisim' && MD.bekleyen_degisim ? `<i>${MD.bekleyen_degisim}</i>` : ''}</button>`).join('');
    document.querySelectorAll('#v-moda .mdP').forEach((p) => (p.hidden = p.dataset.t !== tab));
    if (tab === 'degisim') dgYukle(); if (tab === 'tablo') tbCiz(); if (tab === 'seri') srCiz(); if (tab === 'ayar') ayCiz(); };
  $e('mdTab').addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (b) { tab = b.dataset.t; sekmeler(); } });
  const yukle = async () => { try { MD = await sipApi('/apps/fashion', 'GET'); $e('mdA').checked = !!MD.ayar.aktif; $e('mdAd').textContent = MD.ayar.aktif ? 'Açık' : 'Kapalı'; menu(); sekmeler(); } catch (z) { msj('mdM', z.message, 1); } };
  $e('mdA').addEventListener('change', async () => { try { MD.ayar = await sipApi('/apps/fashion', 'PUT', { aktif: $e('mdA').checked }); $e('mdAd').textContent = MD.ayar.aktif ? 'Açık' : 'Kapalı'; menu(); msj('mdM', MD.ayar.aktif ? '✓ Uygulama açıldı.' : 'Uygulama kapatıldı; sitede görünmez.'); } catch (z) { $e('mdA').checked = !$e('mdA').checked; msj('mdM', z.message, 1); } });
  const urunler = async () => { if (UL) return UL; UL = []; for (let pg = 1; pg < 12; pg++) { let d = []; try { d = await sipApi('/products?per_page=200&page=' + pg, 'GET'); } catch (z) { break; } if (!d || !d.length) break; UL.push(...d); if (d.length < 200) break; }
    $e('mdUL').innerHTML = UL.map((u) => `<option value="${esc(u.name)}">`).join(''); try { KAT = (await sipApi('/products/categories', 'GET')) || []; } catch (z) { KAT = []; } return UL; };
  const katAd = (k) => (typeof KAT_AD !== 'undefined' && KAT_AD[k]) || k;
  const urunAd = (sl) => { const u = (UL || []).find((x) => x.slug === sl); return u ? u.name : sl; };
  const slugBul = (ad) => { const u = (UL || []).find((x) => x.name === ad); return u ? u.slug : null; };

  // ===== Ürünler: renk × beden + ürün bilgileri =====
  let U = null, G = null;
  const rbAyir = (n) => { const p = String(n || '').split(' / '); return p.length === 2 && p[0].trim() && p[1].trim() ? [p[0].trim(), p[1].trim()] : null; };
  $e('mdUA').onclick = async () => { await urunler(); const sl = slugBul($e('mdU').value.trim()); if (!sl) { msj('mdM', 'Listeden bir ürün seçin.', 1); return; } urunAc(sl); };
  $e('mdU').addEventListener('change', () => $e('mdUA').click());
  const urunAc = async (sl) => { msj('mdM', ''); try { U = await sipApi('/products/' + sl, 'GET'); } catch (z) { msj('mdM', z.message, 1); return; }
    const V = U.variants || [], tum = V.length > 1 && V.every((v) => rbAyir(v.variant_name)), R = [], B = [];
    if (tum) V.forEach((v) => { const p = rbAyir(v.variant_name); if (!R.includes(p[0])) R.push(p[0]); if (!B.includes(p[1])) B.push(p[1]); });
    G = { R, B, H: {} }; if (tum) V.forEach((v) => { const p = rbAyir(v.variant_name); G.H[v.variant_name] = { var: true, eski: true, stok: v.stock == null ? '' : v.stock, fiyat: v.price, sku: v.sku || '', bar: v.barcode || '' }; });
    const tekli = V.length > 1 && !tum;
    $e('mdUI').innerHTML = (OZ().renk_beden ? `<div class="card kK"><h3>Renk × beden — ${esc(U.name)}</h3>${tekli ? `<p class="kN" style="color:#b45309;margin:-6px 0 10px">Bu ürünün mevcut ${V.length} seçeneği “Renk / Beden” biçiminde değil (${esc(V.slice(0, 3).map((v) => v.variant_name).join(', '))}…). Tabloyu kaydederseniz mevcut seçenekler yerine tablodaki renk-bedenler yazılır.</p>` : ''}
      <div class="mdRB"><label>Renkler (virgülle)<input id="mdRR" value="${esc(R.join(', '))}" placeholder="Siyah, Beyaz, Lacivert"></label><label>Bedenler (virgülle, küçükten büyüğe)<input id="mdBB" value="${esc(B.join(', '))}" placeholder="S, M, L, XL"></label></div>
      <div class="mdS" style="flex-wrap:wrap;margin-bottom:10px"><button type="button" class="btn" id="mdGO">Tabloyu oluştur / güncelle</button><input id="mdTF" inputmode="decimal" placeholder="Tüm hücrelere fiyat" style="max-width:180px"><button type="button" class="btn" id="mdTFU">Fiyatı uygula</button><input id="mdTS" inputmode="numeric" placeholder="Tüm hücrelere stok" style="max-width:180px"><button type="button" class="btn" id="mdTSU">Stoğu uygula</button><label class="kN" style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="mdKod"> SKU / barkod</label></div>
      <div class="mdGW" id="mdGW"></div><p class="kN" style="margin:8px 0 0">Kutusunu kaldırdığınız kombinasyon satılmaz (seçenek oluşturulmaz). Stok boş bırakılırsa mevcut seçenekte stok korunur, yeni seçenekte 0 yazılır. Tabloda olmayan eski seçenekler kaydedince kaldırılır.</p>
      <div class="mdAlt"><span class="kMsj" id="mdGM"></span><button type="button" class="btn pri" id="mdGK">Seçenekleri kaydet</button></div></div>` : '')
      + (OZ().urun_bilgi ? `<div class="card kK"><h3>Ürün bilgileri</h3><div class="u2F"><label class="f">Model bilgisi<input id="mdBM" maxlength="160" placeholder="ör. Model 180 cm, M beden giyiyor"></label><label class="f">Kumaş içeriği<input id="mdBK" maxlength="200" placeholder="ör. %95 pamuk, %5 elastan"></label><label class="f">Kalıp<select id="mdBL"><option value="">Belirtilmedi</option><option value="dar">Dar</option><option value="normal">Normal</option><option value="bol">Bol</option></select></label><label class="f">Kalıp notu (boşsa genel metin)<input id="mdBN" maxlength="200"></label></div>
      <b style="font-size:13px">Bakım talimatı</b><div class="mdBk" id="mdBC">${Object.entries(MD.bakim || {}).map(([k, t]) => `<label><input type="checkbox" value="${k}"> ${esc(t)}</label>`).join('')}</div>
      <div class="mdAlt"><span class="kMsj" id="mdBMs"></span><button type="button" class="btn pri" id="mdBKy">Bilgileri kaydet</button></div></div>` : '');
    if (OZ().renk_beden) { gridCiz(); $e('mdGO').onclick = () => { G.R = virgul($e('mdRR').value); G.B = virgul($e('mdBB').value); gridCiz(); };
      $e('mdTFU').onclick = () => { const f = $e('mdTF').value.trim(); if (!f) return; $e('mdGW').querySelectorAll('.mdC:not(.off) .f').forEach((i) => (i.value = f)); };
      $e('mdTSU').onclick = () => { const f = $e('mdTS').value.trim(); if (f === '') return; $e('mdGW').querySelectorAll('.mdC:not(.off) .s').forEach((i) => (i.value = f)); };
      $e('mdKod').onchange = () => $e('mdGW').querySelectorAll('.kd').forEach((x) => (x.hidden = !$e('mdKod').checked));
      $e('mdGW').addEventListener('change', (e) => { if (e.target.classList.contains('v')) e.target.closest('.mdC').classList.toggle('off', !e.target.checked); });
      $e('mdGK').onclick = gridKaydet; }
    if (OZ().urun_bilgi) { try { const b = await sipApi('/apps/fashion/product/' + U.slug, 'GET'); $e('mdBM').value = b.model || ''; $e('mdBK').value = b.kumas || ''; $e('mdBL').value = b.kalip || ''; $e('mdBN').value = b.kalip_not || ''; (b.bakim || []).forEach((k) => { const c = $e('mdBC').querySelector(`input[value="${k}"]`); if (c) c.checked = true; }); } catch (z) {}
      $e('mdBKy').onclick = async () => { try { await sipApi('/apps/fashion/product/' + U.slug, 'PUT', { model: $e('mdBM').value, kumas: $e('mdBK').value, kalip: $e('mdBL').value, kalip_not: $e('mdBN').value, bakim: [...$e('mdBC').querySelectorAll('input:checked')].map((c) => c.value) }); msj('mdBMs', '✓ Kaydedildi.'); } catch (z) { msj('mdBMs', z.message, 1); } }; }
  };
  const gridOku = () => { $e('mdGW').querySelectorAll('.mdC').forEach((c) => { const n = c.dataset.n; G.H[n] = { ...(G.H[n] || {}), var: c.querySelector('.v').checked, stok: c.querySelector('.s').value.trim(), fiyat: c.querySelector('.f').value.trim(), sku: c.querySelector('.k1').value.trim(), bar: c.querySelector('.k2').value.trim() }; }); };
  const gridCiz = () => { if ($e('mdGW').children.length) gridOku(); const { R, B } = G;
    if (!R.length || !B.length) { $e('mdGW').innerHTML = '<p class="kN" style="padding:12px;margin:0">Renk ve beden listesini yazıp “Tabloyu oluştur” düğmesine basın.</p>'; return; }
    const kod = $e('mdKod') && $e('mdKod').checked, vf = U.variants && U.variants[0] ? U.variants[0].price : '';
    $e('mdGW').innerHTML = `<table class="mdG"><tr><th>Renk \\ Beden</th>${B.map((b) => `<th>${esc(b)}</th>`).join('')}</tr>${R.map((r) => `<tr><td class="r">${esc(r)}</td>${B.map((b) => { const n = r + ' / ' + b, h = G.H[n] || { var: true, stok: '', fiyat: vf, sku: '', bar: '' }, uz = n.length > 40;
      return `<td><div class="mdC${h.var === false ? ' off' : ''}" data-n="${esc(n)}"><label class="ck"><input type="checkbox" class="v"${h.var === false ? '' : ' checked'}> satışta${h.eski ? '' : ' <span class="yn">yeni</span>'}</label><input class="s" inputmode="numeric" placeholder="stok" value="${esc(h.stok)}" title="Stok"><input class="f" inputmode="decimal" placeholder="fiyat" value="${esc(h.fiyat)}" title="Fiyat (TL)"><input class="k1 kd" placeholder="SKU" value="${esc(h.sku)}"${kod ? '' : ' hidden'}><input class="k2 kd" placeholder="Barkod" value="${esc(h.bar)}"${kod ? '' : ' hidden'}>${uz ? '<span style="color:var(--red);font-size:11px">Ad 40 karakteri aşıyor</span>' : ''}</div></td>`; }).join('')}</tr>`).join('')}</table>`; };
  const gridKaydet = async () => { gridOku(); const V = [], hata = [];
    for (const r of G.R) for (const b of G.B) { const n = r + ' / ' + b, h = G.H[n]; if (!h || h.var === false) continue; if (n.length > 40) { hata.push(n + ': ad en çok 40 karakter'); continue; }
      const f = String(h.fiyat || '').replace(',', '.'); if (!(+f > 0)) { hata.push(n + ': fiyat girin'); continue; }
      const x = { variant_name: n, price: +f }; if (h.stok !== '') { const q = parseInt(h.stok, 10); if (!(q >= 0)) { hata.push(n + ': stok 0 ya da pozitif tam sayı'); continue; } x.quantity = q; } else if (!h.eski) x.quantity = 0;
      if (h.sku) x.sku = h.sku; if (h.bar) x.barcode = h.bar; V.push(x); }
    if (hata.length) { msj('mdGM', hata.slice(0, 3).join(' · '), 1); return; }
    if (V.length < 2) { msj('mdGM', 'En az iki renk-beden kombinasyonu seçin.', 1); return; }
    if (V.length > 100) { msj('mdGM', 'En çok 100 kombinasyon olabilir (şu an ' + V.length + ').', 1); return; }
    $e('mdGK').disabled = true; try { await sipApi('/products/' + U.slug, 'PATCH', { variant_type: 'Renk / Beden', variants: V }); msj('mdGM', '✓ ' + V.length + ' seçenek kaydedildi.'); await urunAc(U.slug); } catch (z) { msj('mdGM', z.message, 1); } $e('mdGK').disabled = false; };

  // ===== Beden tabloları =====
  let TB = null, tbI = -1;
  const tbCiz = async () => { await urunler(); TB = MD.tablolar || []; $e('mdTL').innerHTML = TB.length ? `<table class="t"><tr><th>Tablo</th><th>Atama</th><th>Bedenler</th><th></th></tr>${TB.map((t, i) => `<tr><td><b>${esc(t.ad)}</b></td><td>${[...(t.kategoriler || []).map(katAd), ...(t.urunler || []).map(urunAd)].map(esc).join(', ') || '<span class="kN">Atanmadı</span>'}</td><td>${(t.satirlar || []).map((r) => esc(r.beden)).join(', ')}</td><td class="num" style="white-space:nowrap"><button type="button" class="btn" data-d="${i}">Düzenle</button> <button type="button" class="btn" data-s="${i}" style="color:var(--red)">Sil</button></td></tr>`).join('')}</table>` : '<p class="kN" style="margin:0 0 10px">Henüz beden tablosu yok.</p>'; };
  $e('mdTL').addEventListener('click', (e) => { const d = e.target.closest('[data-d]'), s2 = e.target.closest('[data-s]'); if (d) tbAc(+d.dataset.d); if (s2) iki(s2, async () => { TB.splice(+s2.dataset.s, 1); await tbYaz('Tablo silindi.'); }); });
  $e('mdTY').onclick = () => tbAc(-1);
  const tbYaz = async (ok) => { try { MD.tablolar = await sipApi('/apps/fashion/tables', 'PUT', { tablolar: TB }); $e('mdTE').innerHTML = ''; tbCiz(); msj('mdM', '✓ ' + ok); } catch (z) { msj('mdM', z.message, 1); } };
  const tbAc = (i) => { tbI = i; const t = i >= 0 ? JSON.parse(JSON.stringify(TB[i])) : { ad: '', urunler: [], kategoriler: [], sutunlar: ['Göğüs', 'Bel', 'Basen'], satirlar: ['S', 'M', 'L', 'XL'].map((b) => ({ beden: b, degerler: [], boy: null, kilo: null })), not: 'Ölçüler santimetredir; vücut ölçüsüdür.' };
    const rowsCiz = () => { const n = t.sutunlar.length; $e('mdTRw').style.setProperty('--n', n);
      $e('mdTRw').innerHTML = `<div class="mdTRr mdTRh" style="--n:${n}"><span>Beden</span>${t.sutunlar.map((c) => `<span>${esc(c)}</span>`).join('')}<span>Boy min</span><span>Boy max</span><span>Kilo min</span><span>Kilo max</span><span></span></div>` + t.satirlar.map((r, k) => `<div class="mdTRr" style="--n:${n}" data-k="${k}"><input class="b" value="${esc(r.beden)}" placeholder="Beden">${t.sutunlar.map((c, j) => `<input class="v" data-j="${j}" value="${esc((r.degerler || [])[j] || '')}" placeholder="${esc(c)}">`).join('')}<input class="b1" inputmode="numeric" value="${r.boy ? r.boy[0] : ''}" placeholder="boy min"><input class="b2" inputmode="numeric" value="${r.boy ? r.boy[1] : ''}" placeholder="boy max"><input class="k1" inputmode="numeric" value="${r.kilo ? r.kilo[0] : ''}" placeholder="kilo min"><input class="k2" inputmode="numeric" value="${r.kilo ? r.kilo[1] : ''}" placeholder="kilo max"><button type="button" class="btn sl">Sil</button></div>`).join(''); };
    const oku = () => { t.ad = $e('mdTA').value.trim(); t.not = $e('mdTN').value; t.satirlar = [...$e('mdTRw').querySelectorAll('.mdTRr[data-k]')].map((r) => { const v = (c) => r.querySelector(c).value.trim(), ar = (a, b) => (v(a) && v(b) ? [+v(a), +v(b)] : null);
      return { beden: v('.b'), degerler: [...r.querySelectorAll('.v')].map((x) => x.value.trim()), boy: ar('.b1', '.b2'), kilo: ar('.k1', '.k2') }; }); };
    const chip = () => { $e('mdTCh').innerHTML = [...t.kategoriler.map((k) => `<span>🗂 ${esc(katAd(k))}<button type="button" data-k="${esc(k)}">×</button></span>`), ...t.urunler.map((u) => `<span>📦 ${esc(urunAd(u))}<button type="button" data-u="${esc(u)}">×</button></span>`)].join('') || '<span class="kN" style="background:none;padding:0">Atama yok — tablo hiçbir üründe görünmez.</span>'; };
    $e('mdTE').innerHTML = `<div class="card kK"><h3>${i >= 0 ? 'Tabloyu düzenle' : 'Yeni beden tablosu'}</h3><div class="u2F"><label class="f">Tablo adı<input id="mdTA" value="${esc(t.ad)}" maxlength="80" placeholder="ör. Kadın üst giyim"></label><label class="f">Sütunlar (virgülle)<input id="mdTC" value="${esc(t.sutunlar.join(', '))}" placeholder="Göğüs, Bel, Basen"></label></div>
      <div class="u2F"><label class="f">Kategoriye ata<select id="mdTK"><option value="">Kategori seçin</option>${KAT.map((k) => `<option value="${esc(k)}">${esc(katAd(k))}</option>`).join('')}</select></label><label class="f">Ürüne ata<input id="mdTU" list="mdUL" autocomplete="off" placeholder="Ürün adını yazıp seçin"></label></div><div class="mdCh" id="mdTCh"></div>
      <h4 style="margin:14px 0 6px;font-size:14px">Bedenler <span class="kN">(boy/kilo aralıkları “Bedenimi bul” içindir; boş bırakılabilir)</span></h4><div class="mdTR" id="mdTRw"></div><button type="button" class="btn" id="mdTRE" style="margin-top:8px">+ Beden ekle</button>
      <label class="f" style="margin-top:12px">Not (tablonun altında görünür)<input id="mdTN" value="${esc(t.not || '')}" maxlength="500"></label>
      <div class="mdAlt"><button type="button" class="btn" id="mdTV">Vazgeç</button><button type="button" class="btn pri" id="mdTKy">Tabloyu kaydet</button></div></div>`;
    rowsCiz(); chip();
    $e('mdTC').onchange = () => { oku(); t.sutunlar = virgul($e('mdTC').value).slice(0, 10); rowsCiz(); };
    $e('mdTK').onchange = () => { const k = $e('mdTK').value; if (k && !t.kategoriler.includes(k)) t.kategoriler.push(k); $e('mdTK').value = ''; chip(); };
    $e('mdTU').onchange = () => { const sl = slugBul($e('mdTU').value.trim()); if (sl && !t.urunler.includes(sl)) t.urunler.push(sl); $e('mdTU').value = ''; chip(); };
    $e('mdTCh').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.k) t.kategoriler = t.kategoriler.filter((x) => x !== b.dataset.k); if (b.dataset.u) t.urunler = t.urunler.filter((x) => x !== b.dataset.u); chip(); };
    $e('mdTRE').onclick = () => { oku(); t.satirlar.push({ beden: '', degerler: [], boy: null, kilo: null }); rowsCiz(); };
    $e('mdTRw').onclick = (e) => { const b = e.target.closest('.sl'); if (b) { oku(); t.satirlar.splice(+b.closest('.mdTRr').dataset.k, 1); rowsCiz(); } };
    $e('mdTV').onclick = () => { $e('mdTE').innerHTML = ''; };
    $e('mdTKy').onclick = async () => { oku(); if (!t.ad) { msj('mdM', 'Tablo adını yazın.', 1); return; } if (tbI >= 0) TB[tbI] = t; else TB.push(t); await tbYaz('Tablo kaydedildi.'); };
    $e('mdTE').scrollIntoView({ behavior: 'smooth', block: 'start' }); };

  // ===== Seri satış =====
  let SR = null;
  const srCiz = async () => { await urunler(); SR = JSON.parse(JSON.stringify(MD.ayar.seriler || []));
    $e('mdSL').innerHTML = SR.length ? SR.map((x, i) => `<div class="mdSr" data-i="${i}"><div class="u2F"><label class="f">Seri adı<input class="a" value="${esc(x.ad)}" maxlength="60"></label><label class="f">Oranlar<input class="o" value="${esc(Object.entries(x.oranlar || {}).map(([b, n]) => b + ':' + n).join(', '))}" placeholder="S:1, M:2, L:2, XL:1"></label><label class="f">En az seri (0 = serbest)<input class="m" inputmode="numeric" value="${+x.min_seri || ''}"></label><label class="f">Tam seri indirimi (%)<input class="d" inputmode="decimal" value="${+x.indirim || ''}" placeholder="0"></label></div>
      <div class="u2F"><label class="f">Kategori ekle<select class="ks"><option value="">Kategori seçin</option>${KAT.map((k) => `<option value="${esc(k)}">${esc(katAd(k))}</option>`).join('')}</select></label><label class="f">Ürün ekle<input class="us" list="mdUL" autocomplete="off" placeholder="Ürün adını yazıp seçin"></label></div>
      <div class="mdCh">${[...(x.kategoriler || []).map((k) => `<span>🗂 ${esc(katAd(k))}<button type="button" data-k="${esc(k)}">×</button></span>`), ...(x.urunler || []).map((u) => `<span>📦 ${esc(urunAd(u))}<button type="button" data-u="${esc(u)}">×</button></span>`)].join('') || '<span class="kN" style="background:none;padding:0">Tüm renk-beden ürünlerinde geçerli</span>'}</div>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><label class="kSw" style="padding:0;border:0"><input type="checkbox" class="ak"${x.aktif === false ? '' : ' checked'}><span class="kT"></span><span><b>Açık</b></span></label><button type="button" class="btn sl" style="color:var(--red)">Seriyi sil</button></div></div>`).join('') : '<p class="kN" style="margin:0 0 10px">Henüz seri tanımı yok.</p>'; };
  const srOku = () => { $e('mdSL').querySelectorAll('.mdSr').forEach((r) => { const x = SR[+r.dataset.i]; x.ad = r.querySelector('.a').value; x.oranlar = r.querySelector('.o').value; x.min_seri = r.querySelector('.m').value; x.indirim = r.querySelector('.d').value; x.aktif = r.querySelector('.ak').checked; }); };
  $e('mdSY').onclick = () => { srOku(); SR.push({ ad: 'Seri', oranlar: 'S:1, M:2, L:2, XL:1', urunler: [], kategoriler: [], min_seri: 0, indirim: 0, aktif: true }); const k = MD.ayar.seriler; MD.ayar.seriler = SR; srCiz(); MD.ayar.seriler = k; };
  $e('mdSL').addEventListener('change', (e) => { const r = e.target.closest('.mdSr'); if (!r) return; const x = SR[+r.dataset.i];
    if (e.target.classList.contains('ks') && e.target.value) { srOku(); x.kategoriler = [...new Set([...(x.kategoriler || []), e.target.value])]; const k = MD.ayar.seriler; MD.ayar.seriler = SR; srCiz(); MD.ayar.seriler = k; }
    if (e.target.classList.contains('us')) { const sl = slugBul(e.target.value.trim()); if (sl) { srOku(); x.urunler = [...new Set([...(x.urunler || []), sl])]; const k = MD.ayar.seriler; MD.ayar.seriler = SR; srCiz(); MD.ayar.seriler = k; } } });
  $e('mdSL').addEventListener('click', (e) => { const r = e.target.closest('.mdSr'); if (!r) return; const x = SR[+r.dataset.i], b = e.target.closest('button'); if (!b) return; srOku();
    const yen = () => { const k = MD.ayar.seriler; MD.ayar.seriler = SR; srCiz(); MD.ayar.seriler = k; };
    if (b.classList.contains('sl')) iki(b, () => { SR.splice(+r.dataset.i, 1); yen(); }); else if (b.dataset.k) { x.kategoriler = x.kategoriler.filter((y) => y !== b.dataset.k); yen(); } else if (b.dataset.u) { x.urunler = x.urunler.filter((y) => y !== b.dataset.u); yen(); } });
  $e('mdSK').onclick = async () => { srOku(); try { MD.ayar = await sipApi('/apps/fashion', 'PUT', { seriler: SR }); srCiz(); msj('mdSM', '✓ Seriler kaydedildi.'); } catch (z) { msj('mdSM', z.message, 1); } };

  // ===== Değişim talepleri =====
  let DG = [], dgF = 'acik';
  const DAD = { talep: ['b', 'Yeni talep'], onaylandi: ['y', 'Onaylandı — ürün bekleniyor'], urun_geldi: ['y', 'Ürün ulaştı'], gonderildi: ['g', 'Gönderildi'], reddedildi: ['r', 'Reddedildi'] };
  const dgYukle = async () => { try { DG = await sipApi('/apps/fashion/exchanges', 'GET'); dgCiz(); } catch (z) { $e('mdDL').innerHTML = `<p class="kN" style="color:var(--red)">${esc(z.message)}</p>`; } };
  const dgCiz = () => { const acik = (t) => ['talep', 'onaylandi', 'urun_geldi'].includes(t.durum);
    $e('mdDF').innerHTML = [['acik', 'Açık', DG.filter(acik).length], ['kapali', 'Kapanan', DG.filter((t) => !acik(t)).length]].map(([k, ad, n]) => `<button type="button" data-f="${k}" class="${dgF === k ? 'on' : ''}">${ad} (${n})</button>`).join('');
    const L = DG.filter((t) => (dgF === 'acik') === acik(t));
    $e('mdDL').innerHTML = L.length ? `<table class="t mdDg"><tr><th>Tarih</th><th>Sipariş</th><th>Müşteri</th><th>Ürün</th><th>Değişim</th><th>Durum</th><th></th></tr>${L.map((t) => { const [c, ad] = DAD[t.durum] || ['', t.durum];
      return `<tr data-id="${esc(t.id)}"><td>${tarih(t.t)}</td><td><a href="javascript:sipDet('#${esc(t.no)}')">#${esc(t.no)}</a></td><td>${esc(t.ad || '')}<br><small class="kN">${esc(t.eposta)}</small></td><td>${esc(t.urun_ad)}${t.neden ? `<br><small class="kN">“${esc(t.neden)}”</small>` : ''}</td><td style="white-space:nowrap">${esc((t.eski || '').split('|')[1] || '')} → <b>${esc((t.yeni || '').split('|')[1] || '')}</b> × ${t.adet}</td><td><span class="st-b ${c === 'g' ? 'teslim_edildi' : c === 'r' ? 'iptal' : c === 'y' ? 'hazirlaniyor' : 'yeni'}">${ad}</span>${t.kargo && t.kargo.no ? `<br><small class="kN">${esc(t.kargo.firma || '')} ${esc(t.kargo.no)}</small>` : ''}</td>
        <td>${acik(t) ? `<div class="x">${t.durum === 'talep' ? '<button type="button" class="btn pri" data-x="onay">Onayla</button>' : ''}${t.durum === 'onaylandi' ? '<button type="button" class="btn" data-x="geldi">Ürün ulaştı</button>' : ''}${['onaylandi', 'urun_geldi'].includes(t.durum) ? '<button type="button" class="btn pri" data-x="gonder">Gönderildi</button>' : ''}<button type="button" class="btn" data-x="red" style="color:var(--red)">Reddet</button></div><textarea class="nt" placeholder="${t.durum === 'talep' ? 'Müşteriye talimat (boşsa Ayarlar’daki metin)' : 'Not (isteğe bağlı)'}"></textarea><div class="x kg" hidden><input class="kf" placeholder="Kargo firması" style="flex:1;min-width:0;height:32px;border:1px solid var(--line);border-radius:8px;padding:0 8px"><input class="kt" placeholder="Takip no" style="flex:1;min-width:0;height:32px;border:1px solid var(--line);border-radius:8px;padding:0 8px"></div><span class="kMsj"></span>` : ''}</td></tr>`; }).join('')}</table>` : '<p class="kN" style="margin:0">Bu listede talep yok.</p>'; };
  $e('mdDF').addEventListener('click', (e) => { const b = e.target.closest('[data-f]'); if (b) { dgF = b.dataset.f; dgCiz(); } });
  $e('mdDL').addEventListener('click', async (e) => { const b = e.target.closest('[data-x]'); if (!b) return; const tr = b.closest('tr'), id = tr.dataset.id, x = b.dataset.x, m = tr.querySelector('.kMsj'), kg = tr.querySelector('.kg');
    if (x === 'gonder' && kg.hidden) { kg.hidden = false; b.textContent = 'Gönderildi olarak kaydet'; tr.querySelector('.kf').focus(); return; }
    const yap = async () => { b.disabled = true; try { const r = await sipApi('/apps/fashion/exchanges/' + id, 'PATCH', { islem: x, not: tr.querySelector('.nt').value, firma: tr.querySelector('.kf').value, takip: tr.querySelector('.kt').value }); const i = DG.findIndex((t) => t.id === id); DG[i] = r; dgCiz(); MD.bekleyen_degisim = DG.filter((t) => ['talep', 'onaylandi', 'urun_geldi'].includes(t.durum)).length; msj('mdM', '✓ Güncellendi; müşteriye e-posta gönderildi.'); } catch (z) { b.disabled = false; m.innerHTML = `<span style="color:var(--red)">${esc(z.message)}</span>`; } };
    if (x === 'red') iki(b, yap); else yap(); });

  // ===== Ayarlar =====
  const ayCiz = () => { const A = MD.ayar; $e('mdOz').innerHTML = (MD.ozellikler || []).map((o) => `<label class="kSw"><input type="checkbox" data-oz="${o.k}"${A.ozellik[o.k] ? ' checked' : ''}><span class="kT"></span><span><b>${esc(o.ad)}</b><small>${esc(o.aciklama)}</small></span></label>`).join('');
    $e('mdDG').value = A.degisim_gun || 14; $e('mdDT').value = A.degisim_metni || ''; $e('mdKD').value = A.kalip_metin.dar || ''; $e('mdKN').value = A.kalip_metin.normal || ''; $e('mdKB').value = A.kalip_metin.bol || '';
    $e('mdAyDg').hidden = !A.ozellik.degisim; $e('mdIs').hidden = !A.ozellik.isim_baski; };
  $e('mdAyK').onclick = async () => { try { MD.ayar = await sipApi('/apps/fashion', 'PUT', { ozellik: Object.fromEntries([...$e('mdOz').querySelectorAll('[data-oz]')].map((c) => [c.dataset.oz, c.checked])), degisim_gun: $e('mdDG').value, degisim_metni: $e('mdDT').value, kalip_metin: { dar: $e('mdKD').value, normal: $e('mdKN').value, bol: $e('mdKB').value } }); ayCiz(); sekmeler(); msj('mdAyM', '✓ Kaydedildi.'); } catch (z) { msj('mdAyM', z.message, 1); } };
  $e('mdIsE').onclick = async () => { $e('mdIsE').disabled = true;
    try { await sipApi('/personalizations', 'POST', { ad: 'İsim / numara baskısı', aciklama: 'Sırta isim ve numara baskısı', secenekler: [{ id: 'isim', tur: 'yazi', baslik: 'Sırttaki isim', aciklama: 'En çok 12 karakter', uzunluk: 12, fiyat: 0 }, { id: 'numara', tur: 'yazi', baslik: 'Numara', aciklama: '0–99', uzunluk: 2, fiyat: 0 }, { id: 'renk', tur: 'renk', baslik: 'Baskı rengi', degerler: [{ ad: 'Beyaz', renk: '#ffffff', fiyat: 0 }, { ad: 'Siyah', renk: '#111111', fiyat: 0 }, { ad: 'Sarı', renk: '#facc15', fiyat: 0 }, { ad: 'Kırmızı', renk: '#dc2626', fiyat: 0 }] }] });
      msj('mdIsM', '✓ Set eklendi. Ücretini ve ürünlerini Kişiselleştirmeler’den ayarlayın.'); } catch (z) { msj('mdIsM', z.message, 1); } $e('mdIsE').disabled = false; };

  const ac = () => { if ((location.hash || '').slice(1).split('/')[0] === 'moda') { urunler(); yukle(); } };
  addEventListener('hashchange', ac); ac();
  sipApi('/apps/fashion', 'GET').then((d) => { MD = MD || d; menu(); }).catch(() => {});
})();
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w', encoding='utf-8').write(s); print('moda panel ok')
