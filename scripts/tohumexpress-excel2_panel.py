# Panel (EXCEL2_PANEL): Ürünler › Excel ile aktar v2 — ikas'taki gibi alan seçmeli dışa/içe aktarma.
# Dışa aktar: .XLSX ya da .CSV; gruplara ayrılmış alan seçimi (kimlik, temel, fiyat, stok, sınıflandırma, satış kuralları, görsel ve SEO).
# İçe aktar: .XLSX ya da .CSV; yalnız seçilen bilgiler uygulanır (dosyadaki diğer sütunlar yok sayılır); önce önizleme, onayla uygula.
# DISA2_PANEL'in Excel bölümünün yerine geçer (Ayarlar › Yedekleme ve dışa aktarma değişmez). Çalıştırma: python3 scripts/tohumexpress-excel2_panel.py
import re
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()

SEC = '''  <section id="v-urun-excel"><!-- EXCEL2_PANEL --><div class="k2Ust"><a href="#urunler" class="g" aria-label="Geri">←</a><span class="y"><a href="#urunler">Ürünler</a> › <b>Excel ile aktar</b></span></div>
   <div class="xl2Sek" role="tablist"><button type="button" data-s="dis" class="on">Dışa aktar</button><button type="button" data-s="ic">İçe aktar</button></div>
   <div class="card xl2P" id="xlPDis">
    <h3>Dosya tipi</h3>
    <div class="xl2Tip" id="xlTip"><button type="button" data-t="xlsx" class="on"><b>.XLSX ile aktar</b><small>Excel</small></button><button type="button" data-t="csv"><b>.CSV ile aktar</b><small>Excel, Google E-Tablolar, muhasebe programları</small></button></div>
    <h3 style="margin-top:18px">Hangi ürün bilgileri dışarı aktarılsın?</h3>
    <div class="xl2Al" id="xlAlD"></div>
    <div class="xl2Alt"><span><b id="xlSayD">0</b> bilgi seçildi · <a href="#" id="xlHepD">Hepsini seç</a></span><span class="sg"><button class="btn" type="button" id="xlSab">Boş şablon indir</button><button class="btn pri" type="button" id="xlDis">Dışa aktar</button></span></div>
   </div>
   <div class="card xl2P" id="xlPIc" hidden>
    <p class="pzNot" style="margin-top:0">Var olan ürünler <b>Ürün kodu</b> sütunuyla eşleşir; yeni ürün için Ürün kodunu boş bırakın. Seçenekli ürünlerde her seçenek ayrı satırdır. Boş hücre o bilgiyi değiştirmez. Yalnız aşağıda seçtiğiniz bilgiler uygulanır; dosyadaki diğer sütunlar yok sayılır. Önce önizleme gösterilir, onaylayınca kaydedilir.</p>
    <h3>Hangi ürün bilgileri içeri aktarılsın?</h3>
    <div class="xl2Al" id="xlAlI"></div>
    <div class="xl2Alt"><span><b id="xlSayI">0</b> bilgi seçildi · <a href="#" id="xlHepI">Hepsini seç</a></span><span class="sg"><label class="btn pri" style="cursor:pointer">Dosya seç (.xlsx / .csv)<input type="file" id="xlDos" accept=".xlsx,.csv,text/csv" hidden></label></span></div>
   </div>
   <div id="xlMsj" class="kMsj"></div><div id="xlOn"></div></section>
'''

CSS = '''
/* EXCEL2_PANEL */
.xl2Sek{display:inline-flex;gap:4px;background:#f1f3f1;border-radius:12px;padding:4px;margin:0 0 14px}.xl2Sek button{border:0;background:none;padding:9px 18px;border-radius:9px;font-weight:700;font-size:14px;color:var(--muted);cursor:pointer}.xl2Sek button.on{background:#fff;color:var(--ink);box-shadow:0 1px 3px rgba(0,0,0,.08)}
.xl2P h3{margin:0 0 10px;font-size:15px}
.xl2Tip{display:grid;grid-template-columns:1fr 1fr;gap:12px}.xl2Tip button{display:flex;flex-direction:column;gap:2px;align-items:flex-start;text-align:left;border:1.5px solid var(--line);border-radius:12px;padding:14px 16px;background:#fff;cursor:pointer;position:relative}.xl2Tip button small{color:var(--muted);font-size:12.5px}.xl2Tip button.on{border-color:var(--g);background:#f3f8f4}.xl2Tip button.on::after{content:"✓";position:absolute;right:14px;top:50%;transform:translateY(-50%);width:22px;height:22px;border-radius:50%;background:var(--g);color:#fff;display:grid;place-items:center;font-size:13px;font-weight:800}
.xl2Al .gr{display:grid;grid-template-columns:170px minmax(0,1fr);gap:12px;padding:14px 0;border-top:1px solid var(--line)}.xl2Al .gr:first-child{border-top:0}.xl2Al .gb b{display:block;font-size:14px}.xl2Al .gb a{font-size:12.5px;color:var(--g)}.xl2Al .gb small{display:block;color:var(--muted);font-size:12px}
.xl2Al .cb{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px 16px}.xl2Al label{display:flex;gap:8px;align-items:center;font-size:14px;cursor:pointer}.xl2Al input{width:17px;height:17px;accent-color:var(--g);flex:none}.xl2Al label.sb{color:var(--muted);cursor:default}
.xl2Alt{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;border-top:1px solid var(--line);margin-top:6px;padding-top:14px;font-size:14px;color:var(--muted)}.xl2Alt a{color:var(--g);font-weight:600}.xl2Alt .sg{display:flex;gap:8px;flex-wrap:wrap}
@media (max-width:720px){.xl2Al .gr{grid-template-columns:1fr}.xl2Al .cb{grid-template-columns:1fr 1fr}.xl2Tip{grid-template-columns:1fr}}
'''

JS = r'''// ---------- EXCEL2_PANEL: Ürünler › Excel ile aktar (alan seçmeli, .xlsx / .csv) ----------
(function () {
  const $e = (x) => document.getElementById(x); if (!$e('xlAlD')) return;
  const tlx = (n) => (+n || 0).toLocaleString('tr-TR', { style: 'currency', currency: 'TRY' });
  // Alanlar: k = sütun adı, g = grup, s = her zaman (seçilemez), v = ürün düzeyi (u) ya da seçenek düzeyi (v)
  const GR = [['kim', 'Ürün kimliği', 'Eşleştirme için'], ['tem', 'Temel bilgiler'], ['fiy', 'Fiyat'], ['stk', 'Stok'], ['sin', 'Sınıflandırma'], ['kur', 'Satış kuralları'], ['seo', 'Görsel ve SEO']];
  const F = [
    { k: 'Ürün kodu', g: 'kim', s: 1, d: 'u', gen: 34 }, { k: 'Seçenek türü', g: 'kim', s: 1, d: 'u', gen: 16 }, { k: 'Seçenek', g: 'kim', s: 1, d: 'v', gen: 16 },
    { k: 'Ürün adı', g: 'kim', d: 'u', gen: 46, on: 1 }, { k: 'SKU', g: 'kim', d: 'v', gen: 16, on: 1 }, { k: 'Barkod', g: 'kim', d: 'v', gen: 16, on: 1 },
    { k: 'Açıklama', g: 'tem', d: 'u', gen: 60 }, { k: 'Durum', g: 'tem', d: 'u', gen: 9 },
    { k: 'Satış fiyatı', g: 'fiy', d: 'v', gen: 12 }, { k: 'İndirimsiz fiyat', g: 'fiy', d: 'v', gen: 14 }, { k: 'KDV %', g: 'fiy', d: 'u', gen: 7 },
    { k: 'Stok', g: 'stk', d: 'v', gen: 8 },
    { k: 'Marka', g: 'sin', d: 'u', gen: 16 }, { k: 'Kategori', g: 'sin', d: 'u', gen: 12 }, { k: 'Alt kategoriler', g: 'sin', d: 'u', gen: 30 }, { k: 'Etiketler', g: 'sin', d: 'u', gen: 22 }, { k: 'Tedarikçi', g: 'sin', d: 'u', gen: 14 }, { k: 'Google ürün kategori ID', g: 'sin', d: 'u', gen: 12 },
    { k: 'Sepet en az adet', g: 'kur', d: 'u', gen: 10 }, { k: 'Sepet en çok adet', g: 'kur', d: 'u', gen: 10 },
    { k: 'Görsel adresleri', g: 'seo', d: 'u', gen: 60 }, { k: 'Meta başlık', g: 'seo', d: 'u', gen: 40 }, { k: 'Meta açıklama', g: 'seo', d: 'u', gen: 60 }];
  const ESKI = { 'görsel adresi': 'Görsel adresleri' }; // ilk sürüm şablonları da okunur
  const SEC = { D: new Set(F.filter((f) => f.on).map((f) => f.k)), I: new Set(F.filter((f) => f.on).map((f) => f.k)) };
  const ciz = (yer, set, sayac) => {
    $e(yer).innerHTML = GR.map(([g, ad, alt]) => { const L = F.filter((f) => f.g === g); return `<div class="gr"><div class="gb"><b>${ad}</b>${alt ? `<small>${alt}</small>` : ''}<a href="#" data-g="${g}">${L.every((f) => f.s || set.has(f.k)) ? 'Kaldır' : 'Tümünü seç'}</a></div><div class="cb">${L.map((f) => f.s ? `<label class="sb"><input type="checkbox" checked disabled>${esc(f.k)}</label>` : `<label><input type="checkbox" data-k="${esc(f.k)}" ${set.has(f.k) ? 'checked' : ''}>${esc(f.k)}</label>`).join('')}</div></div>`; }).join('');
    $e(sayac).textContent = F.filter((f) => f.s || set.has(f.k)).length;
  };
  const bagla = (yer, set, sayac, hep) => {
    $e(yer).addEventListener('change', (e) => { const k = e.target.dataset.k; if (!k) return; e.target.checked ? set.add(k) : set.delete(k); ciz(yer, set, sayac); });
    $e(yer).addEventListener('click', (e) => { const a = e.target.closest('a[data-g]'); if (!a) return; e.preventDefault(); const L = F.filter((f) => f.g === a.dataset.g && !f.s), hepsi = L.every((f) => set.has(f.k)); L.forEach((f) => hepsi ? set.delete(f.k) : set.add(f.k)); ciz(yer, set, sayac); });
    $e(hep).onclick = (e) => { e.preventDefault(); const hepsi = F.every((f) => f.s || set.has(f.k)); F.forEach((f) => { if (!f.s) hepsi ? set.delete(f.k) : set.add(f.k); }); ciz(yer, set, sayac); };
    ciz(yer, set, sayac);
  };
  bagla('xlAlD', SEC.D, 'xlSayD', 'xlHepD'); bagla('xlAlI', SEC.I, 'xlSayI', 'xlHepI');
  document.querySelectorAll('.xl2Sek button').forEach((b) => b.onclick = () => { document.querySelectorAll('.xl2Sek button').forEach((x) => x.classList.toggle('on', x === b)); $e('xlPDis').hidden = b.dataset.s !== 'dis'; $e('xlPIc').hidden = b.dataset.s !== 'ic'; $e('xlOn').innerHTML = ''; msj(''); });
  let TIP = 'xlsx'; $e('xlTip').onclick = (e) => { const b = e.target.closest('button[data-t]'); if (!b) return; TIP = b.dataset.t; $e('xlTip').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); };
  const msj = (t, h) => { $e('xlMsj').innerHTML = t ? `<span style="color:${h ? 'var(--red)' : 'var(--g)'}">${esc(t)}</span>` : ''; };
  const urunler = async (detay) => { const L = []; for (let pg = 1; pg <= 30; pg++) { const r = await fetch('/api/v1/products?per_page=200&page=' + pg + (detay ? '&detail=1' : ''), { credentials: 'same-origin' }).then((y) => y.json()).catch(() => null); if (!r || !r.data || !r.data.length) break; L.push(...r.data); if (r.data.length < 200) break; } return L; };
  const ACIK = [['Sütun', 'Açıklama'], ['Ürün kodu', 'Sistemdeki ürünün adresi. Var olan ürünü güncellerken değiştirmeyin. Yeni ürün için boş bırakın.'], ['Seçenek türü / Seçenek', 'Seçenekli ürünlerde her seçenek ayrı satırdır (ör. Paket boyutu / 5 Lt). Seçeneksiz üründe boş.'],
    ['Ürün adı', 'En az 3 karakter. Seçenekli üründe her satırda aynı ad.'], ['Açıklama', 'Ürün açıklaması (HTML olabilir).'], ['Durum', 'Aktif ya da Pasif.'], ['Satış fiyatı / İndirimsiz fiyat', 'TL, ör. 249 ya da 249,90. İndirimsiz fiyat üstü çizili gösterilir.'], ['KDV %', '0, 1, 10 ya da 20.'], ['Stok', 'Adet (tam sayı).'],
    ['Kategori', 'Kategori kodu: fide, sebze, ata, aroma, cicek, cim, meyve, set, toprak, gubre, yatak, saksi, ekipman, hasere.'], ['Alt kategoriler / Etiketler', 'Virgülle ayırın.'], ['Tedarikçi', 'Tanımlamalar › Tedarikçiler’deki kod.'], ['Google ürün kategori ID', 'Google taksonomisindeki sayı (ör. 2962).'],
    ['Sepet en az / en çok adet', 'Bir siparişte en az / en çok alınabilecek adet. Boş: sınır yok.'], ['Görsel adresleri', 'https:// ile başlayan adresler; birden çoksa “ | ” ile ayırın. İlk görsel ana görseldir.'], ['Meta başlık / Meta açıklama', 'Arama sonuçlarında görünen başlık (≈60 karakter) ve açıklama (≈155 karakter).']];
  const sutunlar = (set) => F.filter((f) => f.s || set.has(f.k));
  const deger = (p, v, k) => ({ 'Ürün kodu': p.slug, 'Seçenek türü': p.variant_type || '', 'Seçenek': v.variant_name || '', 'Ürün adı': p.name, 'SKU': v.sku || '', 'Barkod': v.barcode || '', 'Açıklama': p.description || '', 'Durum': p.active ? 'Aktif' : 'Pasif',
    'Satış fiyatı': v.price ?? '', 'İndirimsiz fiyat': v.list_price ?? '', 'KDV %': p.tax_rate ?? '', 'Stok': v.stock ?? '', 'Marka': p.brand || '', 'Kategori': p.category || '', 'Alt kategoriler': (p.subcategories || []).join(', '), 'Etiketler': (p.tags || []).join(', '),
    'Tedarikçi': p.supplier || '', 'Google ürün kategori ID': (p.google_category && p.google_category.id) || '', 'Sepet en az adet': p.min_qty || '', 'Sepet en çok adet': p.max_qty || '', 'Görsel adresleri': (p.images && p.images.length ? p.images : [p.image].filter(Boolean)).join(' | '),
    'Meta başlık': p.meta_title || '', 'Meta açıklama': p.meta_description || '' })[k];
  const csvYaz = (dosya, R) => { const q = (x) => { const t = String(x ?? ''); return /[;"\n\r]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
    const b = new Blob(['﻿' + R.map((r) => r.map(q).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }), a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = dosya; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
  const indir = (ad, R, gen) => { const gun = new Date().toISOString().slice(0, 10); if (TIP === 'csv') csvYaz(ad + '-' + gun + '.csv', R); else xlsxIndir(ad + '-' + gun + '.xlsx', [{ ad: 'Ürünler', satirlar: R, genislik: gen }, { ad: 'Nasıl doldurulur', satirlar: ACIK, genislik: [30, 100] }]); };
  $e('xlSab').onclick = () => { const S = sutunlar(SEC.D); indir('urun-sablonu', [S.map((f) => f.k)], S.map((f) => f.gen)); msj('✓ Boş şablon indirildi.'); };
  $e('xlDis').onclick = async () => { const b = $e('xlDis'); b.disabled = true; msj('Hazırlanıyor…'); try { const S = sutunlar(SEC.D), det = S.some((f) => ['Açıklama', 'Görsel adresleri', 'Meta başlık', 'Meta açıklama'].includes(f.k));
      const L = await urunler(det), R = [S.map((f) => f.k)];
      L.forEach((p) => { const V = p.variant_type ? p.variants : [p.variants[0] || {}]; V.forEach((v) => R.push(S.map((f) => deger(p, v, f.k)))); });
      indir('urunler', R, S.map((f) => f.gen)); msj(`✓ ${L.length} ürün, ${R.length - 1} satır, ${S.length} sütun indirildi.`); } catch (e) { msj(e.message || 'İndirilemedi.', true); } b.disabled = false; };
  // ---- İçe aktar ----
  const say = (v) => { if (v === '' || v == null) return undefined; const n = +String(v).replace(/\s|₺|TL/gi, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'); return isFinite(n) ? n : NaN; };
  const csvOku = async (f) => { let t = await f.text(); t = t.replace(/^﻿/, ''); const ilk = t.split(/\r?\n/)[0] || '', ay = (ilk.match(/;/g) || []).length >= (ilk.match(/,/g) || []).length ? ';' : ',';
    const R = []; let r = [], h = '', tir = false; for (let i = 0; i < t.length; i++) { const c = t[i]; if (tir) { if (c === '"') { if (t[i + 1] === '"') { h += '"'; i++; } else tir = false; } else h += c; } else if (c === '"') tir = true; else if (c === ay) { r.push(h); h = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; r.push(h); R.push(r); r = []; h = ''; } else h += c; }
    if (h !== '' || r.length) { r.push(h); R.push(r); } return R.filter((x) => x.some((y) => String(y).trim() !== '')); };
  const liste = (x) => String(x).split(',').map((y) => y.trim()).filter(Boolean);
  const gorseller = (x) => String(x).split(/\s*\|\s*|\n/).map((y) => y.trim()).filter(Boolean);
  let PLAN = null;
  $e('xlDos').onchange = async (ev) => { const f = ev.target.files[0]; ev.target.value = ''; if (!f) return; $e('xlOn').innerHTML = ''; msj('Dosya okunuyor…');
    try { const R = /\.csv$/i.test(f.name) || /csv/.test(f.type) ? await csvOku(f) : await xlsxOku(f); if (R.length < 2) return msj('Dosyada ürün satırı yok.', true);
      const H = R[0].map((y) => { const a = String(y).trim().toLocaleLowerCase('tr'); return (ESKI[a] || String(y).trim()).toLocaleLowerCase('tr'); }); const ix = (ad) => H.indexOf(ad.toLocaleLowerCase('tr'));
      const SEL = new Set([...F.filter((x) => x.s).map((x) => x.k), ...SEC.I]);
      if (ix('Ürün kodu') < 0) return msj('“Ürün kodu” sütunu bulunamadı. Lütfen dışa aktardığınız dosyayı ya da boş şablonu kullanın.', true);
      const yok = [...SEC.I].filter((k) => ix(k) < 0); if (yok.length) return msj('Seçtiğiniz şu bilgiler dosyada yok: ' + yok.join(', ') + '. Seçimden çıkarın ya da sütunu ekleyin.', true);
      const S = R.slice(1).map((r, i) => { const o = { satir: i + 2 }; F.forEach((x) => { const k = ix(x.k); o[x.k] = !SEL.has(x.k) || k < 0 ? '' : String(r[k] ?? '').trim(); }); return o; }).filter((o) => F.some((x) => o[x.k] !== ''));
      const P = await urunler(SEL.has('Açıklama') || SEL.has('Görsel adresleri') || SEL.has('Meta başlık') || SEL.has('Meta açıklama')), PM = Object.fromEntries(P.map((p) => [p.slug, p])); const grup = {}, hata = [];
      S.forEach((o) => { const k = o['Ürün kodu'] ? 'k:' + o['Ürün kodu'] : 'y:' + o['Ürün adı']; (grup[k] = grup[k] || []).push(o); });
      const is = [];
      // Ürün düzeyi alanlar: dosyadaki değer → API alanı; mevcut değerle aynıysa değişiklik sayılmaz
      const urunAlan = (L, p, g, d) => { const ortak = (k) => { const v = L.map((o) => o[k]).find((y) => y !== ''); return v === undefined ? '' : v; }; let bozuk = false;
        const yaz = (k, alan, yeni, eski, etiket) => { if (JSON.stringify(yeni) !== JSON.stringify(eski)) { g[alan] = yeni; d.push(etiket || k.toLocaleLowerCase('tr')); } };
        const ad = ortak('Ürün adı'); if (ad && p) yaz('Ürün adı', 'name', ad, p.name, 'ad');
        const ac = ortak('Açıklama'); if (ac) yaz('Açıklama', 'description', ac, p ? p.description || '' : '');
        const du = ortak('Durum'); if (du) { if (!/^(aktif|pasif)$/i.test(du)) { hata.push(`Satır ${L[0].satir}: Durum “Aktif” ya da “Pasif” olmalı.`); bozuk = true; } else yaz('Durum', 'active', /^aktif$/i.test(du), p ? p.active : true, /^aktif$/i.test(du) ? 'yayına alındı' : 'gizlendi'); }
        const kd = say(ortak('KDV %')); if (kd !== undefined) { if (isNaN(kd)) { hata.push(`Satır ${L[0].satir}: KDV sayı olmalı.`); bozuk = true; } else yaz('KDV %', 'tax_rate', kd, p ? p.tax_rate : null, 'KDV'); }
        const mk = ortak('Marka'); if (mk) yaz('Marka', 'brand', mk, p ? p.brand || '' : '');
        const kt = ortak('Kategori'); if (kt) yaz('Kategori', 'category', kt, p ? p.category : null);
        const ak = ortak('Alt kategoriler'); if (ak) yaz('Alt kategoriler', 'subcategories', liste(ak), p ? p.subcategories || [] : []);
        const et = ortak('Etiketler'); if (et) yaz('Etiketler', 'tags', liste(et), p ? p.tags || [] : []);
        const td = ortak('Tedarikçi'); if (td) yaz('Tedarikçi', 'supplier', td, p ? p.supplier || '' : '');
        const gk = ortak('Google ürün kategori ID'); if (gk) { if (!/^\d{1,7}$/.test(gk)) { hata.push(`Satır ${L[0].satir}: Google ürün kategori ID sayı olmalı.`); bozuk = true; } else yaz('Google ürün kategori ID', 'google_category', gk, p && p.google_category ? String(p.google_category.id) : '', 'Google kategorisi'); }
        for (const [k, alan] of [['Sepet en az adet', 'min_qty'], ['Sepet en çok adet', 'max_qty']]) { const n = say(ortak(k)); if (n !== undefined) { if (!(n >= 1 && n <= 9999 && Number.isInteger(n))) { hata.push(`Satır ${L[0].satir}: ${k} 1–9999 arası tam sayı olmalı.`); bozuk = true; } else yaz(k, alan, n, p ? p[alan] || null : null); } }
        const gr = ortak('Görsel adresleri'); if (gr) { const G = gorseller(gr); if (G.some((y) => !/^https:\/\//.test(y))) { hata.push(`Satır ${L[0].satir}: görsel adresleri https:// ile başlamalı.`); bozuk = true; } else yaz('Görsel adresleri', 'images', G.slice(0, 12), p ? p.images || [] : [], 'görseller'); }
        const mb = ortak('Meta başlık'); if (mb) yaz('Meta başlık', 'meta_title', mb, p ? p.meta_title || '' : '');
        const ma = ortak('Meta açıklama'); if (ma) yaz('Meta açıklama', 'meta_description', ma, p ? p.meta_description || '' : '');
        return bozuk; };
      for (const [k, L] of Object.entries(grup)) { const ilk = L[0];
        if (k.startsWith('k:')) { const p = PM[k.slice(2)]; if (!p) { hata.push(`Satır ${ilk.satir}: “${k.slice(2)}” kodlu ürün bulunamadı. Yeni ürün için kodu boş bırakın.`); continue; }
          const g = {}, d = []; if (urunAlan(L, p, g, d)) continue; let bozuk = false;
          if (p.variant_type) { const V = p.variants.map((v) => ({ variant_name: v.variant_name, price: v.price, list_price: v.list_price, ...(v.stock != null ? { quantity: v.stock } : {}), sku: v.sku || '', barcode: v.barcode || '' })); let vd = false;
            for (const o of L) { const sn = o['Seçenek']; if (!sn) { hata.push(`Satır ${o.satir}: seçenekli üründe “Seçenek” boş olamaz.`); bozuk = true; continue; } let v = V.find((y) => y.variant_name === sn); const yeni = !v; if (yeni) { v = { variant_name: sn }; V.push(v); }
              const fy = say(o['Satış fiyatı']), e = say(o['İndirimsiz fiyat']), st = say(o['Stok']); if ([fy, e, st].some((y) => Number.isNaN(y))) { hata.push(`Satır ${o.satir}: fiyat/stok sayı olmalı.`); bozuk = true; continue; }
              if (yeni && (fy === undefined || st === undefined)) { hata.push(`Satır ${o.satir}: yeni seçenek “${sn}” için fiyat ve stok gerekli (bu bilgileri seçin).`); bozuk = true; continue; }
              if (fy !== undefined && fy !== v.price) { v.price = fy; vd = true; d.push(sn + ' fiyat ' + tlx(fy)); } if (e !== undefined && e !== v.list_price) { v.list_price = e; vd = true; d.push(sn + ' indirimsiz fiyat'); } if (st !== undefined && st !== v.quantity) { v.quantity = Math.round(st); vd = true; d.push(sn + ' stok ' + Math.round(st)); }
              if (o['SKU'] && o['SKU'] !== v.sku) { v.sku = o['SKU']; vd = true; d.push(sn + ' SKU'); } if (o['Barkod'] && o['Barkod'] !== v.barcode) { v.barcode = o['Barkod']; vd = true; d.push(sn + ' barkod'); } if (yeni) d.push('yeni seçenek ' + sn); }
            if (bozuk) continue; if (vd) g.variants = V; }
          else { if (L.length > 1) { hata.push(`Satır ${L[1].satir}: “${p.name}” seçeneksiz bir ürün; aynı kodla tek satır olmalı.`); continue; } const v = p.variants[0] || {}, fy = say(ilk['Satış fiyatı']), e = say(ilk['İndirimsiz fiyat']), st = say(ilk['Stok']);
            if ([fy, e, st].some((y) => Number.isNaN(y))) { hata.push(`Satır ${ilk.satir}: fiyat/stok sayı olmalı.`); continue; }
            if (fy !== undefined && fy !== v.price) { g.price = fy; d.push('fiyat ' + tlx(fy)); } if (e !== undefined && e !== v.list_price) { g.list_price = e; d.push('indirimsiz fiyat'); } if (st !== undefined && st !== v.stock) { g.quantity = Math.round(st); d.push('stok ' + Math.round(st)); }
            if (ilk['SKU'] && ilk['SKU'] !== (v.sku || '')) { g.sku = ilk['SKU']; d.push('SKU'); } if (ilk['Barkod'] && ilk['Barkod'] !== (v.barcode || '')) { g.barcode = ilk['Barkod']; d.push('barkod'); } }
          if (d.length) is.push({ tur: 'guncelle', slug: p.slug, ad: p.name, govde: g, degisim: d }); }
        else { const ad = ilk['Ürün adı']; const g = { name: ad }, d = []; const eks = [];
          for (const k2 of ['Ürün adı', 'Kategori', 'Görsel adresleri', 'Satış fiyatı', 'Stok']) if (!SEL.has(k2)) eks.push(k2); if (eks.length) { hata.push(`Satır ${ilk.satir}: yeni ürün için şu bilgileri de seçin: ${eks.join(', ')}.`); continue; }
          if (!ad || ad.length < 3) { hata.push(`Satır ${ilk.satir}: yeni ürün için ürün adı gerekli.`); continue; }
          if (urunAlan(L, null, g, d)) continue; if (!g.category || !g.images) { hata.push(`Satır ${ilk.satir}: yeni üründe kategori ve görsel adresi zorunlu.`); continue; } if (g.active === undefined) g.active = true;
          const vt = ilk['Seçenek türü']; let bozuk = false;
          if (vt || L.some((o) => o['Seçenek'])) { g.variant_type = vt || 'Seçenek'; g.variants = L.map((o) => { const fy = say(o['Satış fiyatı']), st = say(o['Stok']), e = say(o['İndirimsiz fiyat']); if (!o['Seçenek'] || !(fy > 0) || !(st >= 0)) { hata.push(`Satır ${o.satir}: seçenek adı, fiyat ve stok gerekli.`); bozuk = true; } return { variant_name: o['Seçenek'], price: fy, quantity: Math.round(st || 0), ...(e ? { list_price: e } : {}), ...(o['SKU'] ? { sku: o['SKU'] } : {}), ...(o['Barkod'] ? { barcode: o['Barkod'] } : {}) }; }); }
          else { if (L.length > 1) { hata.push(`Satır ${L[1].satir}: aynı adlı ikinci satır; seçenekli ürünse “Seçenek” sütununu doldurun.`); continue; } const fy = say(ilk['Satış fiyatı']), st = say(ilk['Stok']), e = say(ilk['İndirimsiz fiyat']); if (!(fy > 0) || !(st >= 0)) { hata.push(`Satır ${ilk.satir}: yeni ürün için fiyat ve stok gerekli.`); continue; } Object.assign(g, { price: fy, quantity: Math.round(st), ...(e ? { list_price: e } : {}), ...(ilk['SKU'] ? { sku: ilk['SKU'] } : {}), ...(ilk['Barkod'] ? { barcode: ilk['Barkod'] } : {}) }); }
          if (!bozuk) is.push({ tur: 'yeni', ad, govde: g, degisim: [g.variants ? g.variants.length + ' seçenek' : tlx(g.price)] }); } }
      PLAN = is; msj('');
      $e('xlOn').innerHTML = `<div class="card" style="margin-top:14px"><div class="hd"><h3>Önizleme: ${S.length} satır okundu</h3></div><p style="margin:0 0 10px;font-size:14px"><b>${is.filter((y) => y.tur === 'guncelle').length}</b> ürün güncellenecek · <b>${is.filter((y) => y.tur === 'yeni').length}</b> yeni ürün · ${hata.length ? `<b style="color:var(--red)">${hata.length} sorun</b>` : 'sorun yok'} · Uygulanacak bilgiler: ${esc([...SEC.I].join(', ') || 'yalnız eşleştirme')}</p>
        ${hata.length ? `<div style="background:#fef2f2;border:1px solid #fecaca;border-radius:10px;padding:10px 12px;font-size:13px;margin-bottom:10px;max-height:180px;overflow:auto">${hata.map((y) => esc(y)).join('<br>')}</div>` : ''}
        ${is.length ? `<div style="max-height:420px;overflow:auto"><table class="t xlT"><tr><th>İşlem</th><th>Ürün</th><th>Değişenler</th></tr>${is.map((y) => `<tr><td>${y.tur === 'yeni' ? '<span class="k2D a">Yeni</span>' : '<span class="k2D p">Güncelle</span>'}</td><td>${esc(y.ad)}</td><td class="d">${esc(y.degisim.join(', '))}</td></tr>`).join('')}</table></div>
        <div style="display:flex;gap:8px;margin-top:12px"><button class="btn pri" type="button" id="xlUy">${is.length} ürünü kaydet</button><button class="btn" type="button" id="xlVz">Vazgeç</button></div><div id="xlSon"></div>` : '<p class="kN">Değişecek bir şey yok.</p>'}</div>`;
      if ($e('xlVz')) $e('xlVz').onclick = () => { PLAN = null; $e('xlOn').innerHTML = ''; };
      if ($e('xlUy')) $e('xlUy').onclick = async () => { const b = $e('xlUy'); b.disabled = true; $e('xlVz').disabled = true; let ok = 0; const H2 = [];
        for (const [n, y] of PLAN.entries()) { b.textContent = `Kaydediliyor… ${n + 1}/${PLAN.length}`; try { if (y.tur === 'yeni') await sipApi('/products', 'POST', y.govde); else await sipApi('/products/' + y.slug, 'PATCH', y.govde); ok++; } catch (e) { H2.push(y.ad + ': ' + e.message); } }
        b.textContent = '✓ Tamamlandı'; $e('xlSon').innerHTML = `<p style="margin:12px 0 0;font-size:14px"><b style="color:var(--g)">${ok} ürün kaydedildi.</b>${H2.length ? `<br><span style="color:var(--red)">${H2.map((y) => esc(y)).join('<br>')}</span>` : ''}</p>`; PLAN = null; };
    } catch (e) { msj(e.message || 'Dosya okunamadı.', true); } };
})();
'''

if 'EXCEL2_PANEL' in s:
    s = re.sub(r'  <section id="v-urun-excel"><!-- EXCEL2_PANEL -->.*?</section>\n', lambda m: SEC, s, count=1, flags=re.S)
    s = re.sub(r'\n/\* EXCEL2_PANEL \*/.*?(?=\n[^.@\n][^\n]*\{|\n</style>)', lambda m: CSS.rstrip('\n'), s, count=1, flags=re.S) if False else s
    i = s.index('// ---------- EXCEL2_PANEL'); j = s.index('\n})();\n', i) + len('\n})();\n')
    s = s[:i] + JS + s[j:]
else:
    i = s.index('  <section id="v-urun-excel"><!-- DISA2_PANEL -->'); j = s.index('</section>\n', i) + len('</section>\n')
    s = s[:i] + SEC + s[j:]
    i = s.index('// ---------- DISA2_PANEL: Ürünler › Excel ile aktar ----------'); j = s.index('\n})();\n', i) + len('\n})();\n')
    s = s[:i] + JS + s[j:]
    s = s.replace('</style>', CSS + '</style>', 1)
open(P, 'w', encoding='utf-8').write(s)
print('EXCEL2_PANEL', s.count('EXCEL2_PANEL'))
