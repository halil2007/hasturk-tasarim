# Panel › Ürünler: gerçek ürün listesi (API), sayfalama, arama/filtre ve ürün düzenleme penceresi (URUN_PANEL)
import re
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P).read()
if 'URUN_PANEL' in s: print('zaten'); raise SystemExit
# Liste üstü: sayfa başına seçimi; alta sayfalama
s = s.replace('<div class="card" style="padding:0"><table class="t" id="pList"></table></div>',
 '<div class="card" style="padding:0"><table class="t" id="pList"></table></div>\n   <div id="pPg" style="display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap;margin-top:12px"></div>', 1)
s = s.replace('<button class="chip" data-f="taslak">Taslak</button><button class="chip" data-f="az">Stok azalan</button>',
 '<button class="chip" data-f="taslak">Gizli</button><button class="chip" data-f="az">Tükenen</button><select class="chip" id="pPer"><option value="20">Sayfada 20</option><option value="50" selected>Sayfada 50</option><option value="100">Sayfada 100</option></select>', 1)
i = s.index('function pDraw() {'); j = s.index('\n}\n', i) + 3
YENI = r"""// ---------- URUN_PANEL: gerçek ürünler ----------
let PL = null, pSayfa = 1;
const pApi = async (yol, o = {}) => { const r = await fetch('/api/v1' + yol, { credentials: 'same-origin', ...o, headers: { 'Content-Type': 'application/json', ...(o.headers || {}) } }); const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.hata || ('HTTP ' + r.status)); return d; };
async function pYukle() {
  const L = []; let n = 1, top = 1;
  try { while (L.length < top) { const d = await pApi('/products?per_page=200&page=' + n); L.push(...d.data); top = d.meta.total; n++; if (!d.data.length) break; } PL = L; }
  catch (e) { PL = []; $('#pList').innerHTML = `<tr><td style="padding:24px;color:var(--red)">Ürünler yüklenemedi: ${esc(e.message)}. Sayfayı yenileyin; oturum süresi dolduysa yeniden giriş yapın.</td></tr>`; return; }
  pDraw();
}
function pDraw() {
  if (!PL) { $('#pList').innerHTML = '<tr><td style="padding:24px;color:var(--muted)">Ürünler yükleniyor…</td></tr>'; if (PL === null) { PL = false; pYukle(); } return; }
  const q = $('#pQ').value.toLocaleLowerCase('tr'), c = $('#catF').value, per = +$('#pPer').value;
  const list = PL.map((p) => ({ p, s: p.slug, ad: p.name, m: p.brand || '', k: URUN[p.slug] ? katOf(p.slug) : '—', var: p.variants.some((v) => v.in_stock), min: Math.min(...p.variants.map((v) => v.price || 0)), st: p.variants.reduce((t, v) => t + (v.stock || 0), 0), stBil: p.variants.some((v) => v.stock != null) }))
    .filter((x) => (!q || (x.ad + ' ' + x.m + ' ' + x.s + ' ' + x.p.variants.map((v) => (v.sku || '') + ' ' + (v.barcode || '')).join(' ')).toLocaleLowerCase('tr').includes(q)) && (!c || x.k === c) && (!pf || (pf === 'az' ? !x.var : pf === 'taslak' ? !x.p.active : x.p.active)));
  const sayfaN = Math.max(1, Math.ceil(list.length / per)); pSayfa = Math.min(pSayfa, sayfaN);
  const G = list.slice((pSayfa - 1) * per, pSayfa * per);
  $('#pList').innerHTML = `<tr><th>Ürün (${list.length})</th><th>Durum</th><th class="num">Stok</th><th>Kategori</th><th>Marka</th><th class="num">Fiyat</th><th></th></tr>` + (G.map((x) => `<tr data-pe="${x.s}" style="cursor:pointer"><td><div class="pn"><img class="pimg" src="${x.p.image || ''}" alt="" loading="lazy"><span>${esc(x.ad)}${x.p.variants.length > 1 ? `<br><small style="color:var(--muted)">${x.p.variants.length} seçenek</small>` : ''}</span></div></td><td><span class="tag ${x.p.active ? 'g' : ''}">${x.p.active ? 'Yayında' : 'Gizli'}</span></td><td class="num" style="${x.var ? '' : 'color:var(--red);font-weight:700'}">${x.stBil ? x.st : x.var ? 'Var' : 'Tükendi'}</td><td>${x.k}</td><td>${esc(x.m)}</td><td class="num">${x.p.variants.length > 1 ? '<small>' + tl(x.min, 2) + "'den</small>" : tl(x.min, 2)}</td><td class="num"><button class="btn" style="height:32px">Düzenle</button></td></tr>`).join('') || '<tr><td colspan="7" style="padding:24px;text-align:center;color:var(--muted)">Bu filtreyle ürün yok.</td></tr>');
  const bt = (n, l, dis) => `<button class="btn" data-pp="${n}" ${dis ? 'disabled' : ''} style="height:34px;min-width:38px">${l}</button>`;
  const ara = []; for (let n = Math.max(1, pSayfa - 2); n <= Math.min(sayfaN, pSayfa + 2); n++) ara.push(n === pSayfa ? `<b style="padding:0 8px">${n}</b>` : bt(n, n));
  $('#pPg').innerHTML = `<small style="color:var(--muted)">${list.length} üründen ${list.length ? (pSayfa - 1) * per + 1 : 0}–${Math.min(pSayfa * per, list.length)} gösteriliyor</small><span style="display:flex;gap:4px;align-items:center">${bt(pSayfa - 1, '‹ Önceki', pSayfa === 1)}${ara.join('')}${bt(pSayfa + 1, 'Sonraki ›', pSayfa === sayfaN)}</span>`;
}
document.addEventListener('click', (e) => {
  const pp = e.target.closest('[data-pp]'); if (pp && !pp.disabled) { pSayfa = +pp.dataset.pp; pDraw(); $('#v-urunler').scrollIntoView({ block: 'start' }); return; }
  const tr = e.target.closest('tr[data-pe]'); if (tr) urunDuzenle(tr.dataset.pe);
});
// Düzenleme penceresi
const UE_CSS = `#ue{position:fixed;inset:0;z-index:90;background:rgba(15,25,18,.5);display:none;justify-content:flex-end}#ue.on{display:flex}
#ue .k{background:#fff;width:min(860px,100%);height:100%;display:flex;flex-direction:column;box-shadow:-20px 0 50px rgba(0,0,0,.2)}
#ue .ust{display:flex;align-items:center;gap:10px;padding:14px 20px;border-bottom:1px solid var(--line)}#ue .ust h3{margin:0;flex:1;font-size:17px;line-height:1.3}
#ue .ic{flex:1;overflow:auto;padding:18px 20px;display:grid;gap:16px}#ue .alt{display:flex;gap:10px;justify-content:flex-end;padding:12px 20px;border-top:1px solid var(--line);background:#fafbf9}
#ue fieldset{border:1px solid var(--line);border-radius:14px;padding:14px 16px;margin:0;display:grid;gap:10px}#ue legend{font-weight:700;font-size:14px;padding:0 6px}
#ue label{display:grid;gap:5px;font-size:13px;font-weight:600;color:var(--muted)}#ue input,#ue textarea,#ue select{border:1px solid var(--line);border-radius:9px;padding:9px 10px;font:inherit;font-size:14px;color:var(--ink);font-weight:400;width:100%;box-sizing:border-box}
#ue textarea{min-height:200px;font-family:ui-monospace,Menlo,monospace;font-size:12.5px;line-height:1.5}#ue .iki{display:grid;grid-template-columns:1fr 1fr;gap:10px}#ue .uc{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
#ue .gl{display:flex;gap:10px;flex-wrap:wrap}#ue .gl div{position:relative;width:96px;height:96px;border:1px solid var(--line);border-radius:10px;overflow:hidden;background:#f6f7f5}#ue .gl img{width:100%;height:100%;object-fit:contain}
#ue .gl button{position:absolute;top:4px;right:4px;width:24px;height:24px;border-radius:50%;border:0;background:rgba(0,0,0,.6);color:#fff;cursor:pointer;line-height:1}#ue .gl div:first-child::after{content:'Kapak';position:absolute;left:4px;bottom:4px;background:var(--g);color:#fff;font-size:10.5px;border-radius:5px;padding:1px 5px}
#ue table{width:100%;border-collapse:collapse;font-size:13px}#ue th{text-align:left;color:var(--muted);font-weight:600;padding:4px}#ue td{padding:3px}#ue td input{padding:7px 8px}
#ue .sy{font-size:11.5px;color:var(--muted);font-weight:400}#ue .onz{border:1px dashed var(--line);border-radius:10px;padding:10px 14px;max-height:220px;overflow:auto;font-size:14px;color:var(--ink);font-weight:400}
#ue .msj{font-size:13.5px;margin-right:auto;align-self:center}@media(max-width:700px){#ue .iki,#ue .uc{grid-template-columns:1fr}}`;
async function urunDuzenle(slug) {
  let w = document.getElementById('ue');
  if (!w) { const st = document.createElement('style'); st.textContent = UE_CSS; document.head.appendChild(st); w = document.createElement('div'); w.id = 'ue'; document.body.appendChild(w); w.addEventListener('click', (e) => { if (e.target === w) w.classList.remove('on'); }); }
  w.className = 'on'; w.innerHTML = '<div class="k"><div class="ust"><h3>Yükleniyor…</h3></div></div>';
  let u; try { u = (await pApi('/products/' + slug)).data; } catch (e) { w.innerHTML = `<div class="k"><div class="ust"><h3>Ürün açılamadı: ${esc(e.message)}</h3><button class="btn" onclick="this.closest('#ue').classList.remove('on')">Kapat</button></div></div>`; return; }
  const tek = u.variants.length === 1 && !u.variant_type, v0 = u.variants[0], G = [...(u.images || [])];
  const say = (id, n) => `<span class="sy" id="${id}"></span>`;
  w.innerHTML = `<div class="k"><div class="ust"><h3>${esc(u.name)}</h3><a class="btn" href="/${u.slug}" target="_blank">Sitede gör ↗</a><button class="btn" data-ue-kapat>×</button></div>
  <div class="ic">
   <fieldset><legend>Genel</legend><label>Ürün adı <span class="sy">Faturada görünen ad; değiştirirseniz muhasebedeki adla eşleşmeyebilir.</span><input id="ueAd" value="${esc(u.name)}"></label>
    <div class="iki"><label>Marka<input id="ueMarka" value="${esc(u.brand || '')}"></label><label>Durum<select id="ueAktif"><option value="1" ${u.active ? 'selected' : ''}>Yayında</option><option value="0" ${u.active ? '' : 'selected'}>Gizli (sitede görünmez)</option></select></label></div></fieldset>
   <fieldset><legend>Görseller</legend><div class="gl" id="ueGl"></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><label class="btn" style="display:inline-flex;align-items:center;cursor:pointer;color:var(--ink)">Bilgisayardan yükle<input type="file" id="ueDos" accept="image/webp,image/jpeg,image/png" multiple hidden></label><input id="ueUrl" placeholder="ya da görsel adresi (https://…)" style="flex:1;min-width:200px"><button class="btn" id="ueUrlEk">Ekle</button></div><span class="sy">İlk görsel kapak olur. En çok 4 MB; JPG, PNG ya da WebP.</span></fieldset>
   <fieldset><legend>${tek ? 'Fiyat, stok ve kodlar' : 'Seçenekler: fiyat, stok ve kodlar'}</legend>
    ${tek ? `<div class="uc"><label>Satış fiyatı (TL)<input id="ueF" inputmode="decimal" value="${v0.price ?? ''}"></label><label>Üstü çizili eski fiyat <span class="sy">boş = yok</span><input id="ueE" inputmode="decimal" value="${v0.list_price ?? ''}"></label><label>Stok adedi <span class="sy">boş = değişmesin</span><input id="ueS" inputmode="numeric" value="${v0.stock ?? ''}" placeholder="${v0.in_stock ? 'stokta' : 'tükendi'}"></label></div>
     <div class="iki"><label>Stok kodu (SKU)<input id="ueSku" value="${esc(v0.sku || '')}"></label><label>Barkod<input id="ueBar" value="${esc(v0.barcode || '')}" inputmode="numeric"></label></div>`
     : `<table><tr><th>Seçenek</th><th>Fiyat</th><th>Eski fiyat</th><th>Stok</th><th>SKU</th><th>Barkod</th></tr>${u.variants.map((v, i) => `<tr data-vi="${i}"><td><b>${esc(v.variant_name)}</b></td><td><input data-a="f" inputmode="decimal" value="${v.price ?? ''}"></td><td><input data-a="e" inputmode="decimal" value="${v.list_price ?? ''}"></td><td><input data-a="s" inputmode="numeric" value="${v.stock ?? ''}" placeholder="${v.in_stock ? 'stokta' : 'tükendi'}"></td><td><input data-a="sku" value="${esc(v.sku || '')}"></td><td><input data-a="bar" value="${esc(v.barcode || '')}"></td></tr>`).join('')}</table><span class="sy">Stok kutusu boş bırakılırsa mevcut stok durumu korunur. 0 yazarsanız seçenek tükenir.</span>`}
   </fieldset>
   <fieldset><legend>Açıklama</legend><textarea id="ueAck">${esc(u.description || '')}</textarea><span class="sy">HTML biçiminde: &lt;p&gt; paragraf, &lt;h3&gt; ara başlık, &lt;ul&gt;&lt;li&gt; madde. Önizleme:</span><div class="onz" id="ueOnz"></div></fieldset>
   <fieldset><legend>Arama motoru (SEO)</legend><label>Sayfa başlığı <span class="sy" id="ueMbS"></span><input id="ueMb" value="${esc(u.meta_title || '')}" placeholder="${esc(u.name)} | Tohum Express"></label><label>Açıklama <span class="sy" id="ueMaS"></span><textarea id="ueMa" style="min-height:70px;font-family:inherit">${esc(u.meta_description || '')}</textarea></label></fieldset>
  </div>
  <div class="alt"><span class="msj" id="ueMsj"></span><button class="btn" data-ue-kapat>Vazgeç</button><button class="btn pri" id="ueKaydet">Kaydet</button></div></div>`;
  const $u = (x) => w.querySelector(x), msj = (t, iyi) => { $u('#ueMsj').innerHTML = `<span style="color:${iyi ? 'var(--g)' : 'var(--red)'}">${t}</span>`; };
  const glCiz = () => { $u('#ueGl').innerHTML = G.map((g, i) => `<div><img src="${esc(g)}" alt=""><button data-gs="${i}" title="Kaldır">×</button></div>`).join('') || '<span class="sy">Görsel yok</span>'; };
  const onz = () => { const d = document.createElement('div'); d.innerHTML = $u('#ueAck').value.replace(/<\s*(script|iframe|style)[\s\S]*?<\s*\/\s*\1\s*>/gi, ''); d.querySelectorAll('*').forEach((x) => [...x.attributes].forEach((a) => /^on/i.test(a.name) && x.removeAttribute(a.name))); $u('#ueOnz').innerHTML = d.innerHTML; };
  const sayac = () => { $u('#ueMbS').textContent = `(${$u('#ueMb').value.length}/60 önerilir)`; $u('#ueMaS').textContent = `(${$u('#ueMa').value.length}/155 önerilir)`; };
  glCiz(); onz(); sayac(); $u('#ueAck').oninput = onz; $u('#ueMb').oninput = $u('#ueMa').oninput = sayac;
  w.querySelectorAll('[data-ue-kapat]').forEach((b) => b.onclick = () => w.classList.remove('on'));
  $u('#ueGl').onclick = (e) => { const b = e.target.closest('[data-gs]'); if (b) { G.splice(+b.dataset.gs, 1); glCiz(); } };
  $u('#ueUrlEk').onclick = () => { const x = $u('#ueUrl').value.trim(); if (!/^https:\/\//.test(x)) { msj('Görsel adresi https:// ile başlamalı'); return; } G.push(x); $u('#ueUrl').value = ''; glCiz(); };
  $u('#ueDos').onchange = async (e) => { for (const f of e.target.files) { msj('Yükleniyor: ' + esc(f.name), true); try { const r = await fetch('/api/v1/images', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': f.type }, body: f }); const d = await r.json(); if (!r.ok) throw new Error(d.hata); G.push(d.data.url); glCiz(); msj('Görsel yüklendi; kaydetmeyi unutmayın.', true); } catch (er) { msj('Yüklenemedi: ' + esc(er.message)); } } e.target.value = ''; };
  const sy = (x) => { x = String(x).trim().replace(/\s/g, '').replace(',', '.'); return x === '' ? null : +x; };
  $u('#ueKaydet').onclick = async () => {
    const b = {};
    if ($u('#ueAd').value.trim() !== u.name) b.name = $u('#ueAd').value.trim();
    if ($u('#ueMarka').value.trim() !== (u.brand || '')) b.brand = $u('#ueMarka').value.trim();
    if (($u('#ueAktif').value === '1') !== u.active) b.active = $u('#ueAktif').value === '1';
    if (JSON.stringify(G) !== JSON.stringify(u.images || [])) { if (!G.length) { msj('En az bir görsel olmalı'); return; } b.images = G; }
    if ($u('#ueAck').value !== (u.description || '')) b.description = $u('#ueAck').value;
    if ($u('#ueMb').value.trim() !== (u.meta_title || '')) b.meta_title = $u('#ueMb').value.trim();
    if ($u('#ueMa').value.trim() !== (u.meta_description || '')) b.meta_description = $u('#ueMa').value.trim();
    if (tek) {
      const f = sy($u('#ueF').value), e = sy($u('#ueE').value), st = sy($u('#ueS').value);
      if (f !== v0.price) { if (!(f > 0)) { msj('Satış fiyatı geçersiz'); return; } b.price = f; }
      if (e !== (v0.list_price ?? null)) b.list_price = e;
      if (st !== null && st !== v0.stock) { if (!Number.isInteger(st) || st < 0) { msj('Stok 0 ya da pozitif tam sayı olmalı'); return; } b.quantity = st; }
      if ($u('#ueSku').value.trim() !== (v0.sku || '')) b.sku = $u('#ueSku').value.trim();
      if ($u('#ueBar').value.trim() !== (v0.barcode || '')) b.barcode = $u('#ueBar').value.trim();
    } else {
      let degisti = false; const V = [];
      for (const tr of w.querySelectorAll('tr[data-vi]')) {
        const v = u.variants[+tr.dataset.vi], g = (a) => tr.querySelector(`[data-a="${a}"]`).value;
        const f = sy(g('f')), e = sy(g('e')), st = sy(g('s'));
        if (!(f > 0)) { msj(esc(v.variant_name) + ': fiyat geçersiz'); return; }
        if (st !== null && (!Number.isInteger(st) || st < 0)) { msj(esc(v.variant_name) + ': stok geçersiz'); return; }
        const x = { variant_name: v.variant_name, price: f, list_price: e, sku: g('sku').trim(), barcode: g('bar').trim() }; if (st !== null) x.quantity = st;
        if (f !== v.price || e !== (v.list_price ?? null) || (st !== null && st !== v.stock) || x.sku !== (v.sku || '') || x.barcode !== (v.barcode || '')) degisti = true;
        V.push(x);
      }
      if (degisti) b.variants = V;
    }
    if (!Object.keys(b).length) { msj('Değişiklik yok.', true); return; }
    $u('#ueKaydet').disabled = true; msj('Kaydediliyor…', true);
    try { const d = await pApi('/products/' + u.slug, { method: 'PATCH', body: JSON.stringify(b) }); const i = PL.findIndex((x) => x.slug === u.slug); if (i >= 0) PL[i] = d.data; pDraw(); setTimeout(async () => { await urunDuzenle(u.slug); const m = document.getElementById('ueMsj'); if (m) m.innerHTML = '<span style="color:var(--g)">✓ Kaydedildi. Sitede birkaç saniye içinde görünür.</span>'; }, 200); }
    catch (er) { msj('Kaydedilemedi: ' + esc(er.message)); $u('#ueKaydet').disabled = false; }
  };
}
"""
s = s[:i] + YENI + s[j:]
s = s.replace("$('#catF').onchange = pDraw; $('#pQ').oninput = pDraw;", "$('#catF').onchange = () => { pSayfa = 1; pDraw(); }; $('#pQ').oninput = () => { pSayfa = 1; pDraw(); }; $('#pPer').onchange = () => { pSayfa = 1; pDraw(); };", 1)
s = s.replace("pf = b.dataset.f; pDraw(); });", "pf = b.dataset.f; pSayfa = 1; pDraw(); });", 1)
open(P, 'w').write(s); print('urun panel ok')
