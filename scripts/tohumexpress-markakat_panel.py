# Ürün ekle/düzenle (MARKAKAT_PANEL, kullanıcı isteği 30 Kasım 2026):
#  • Marka: kayıtlı markalar (ürünlerdeki markalar + Tanımlamalar › Markalar) yazarken önerilir; listede olmayan yazılıp Enter'a basılınca yeni marka eklenir
#  • Kategori: ana kategori (sitenin kategorileri) + alt kategoriler; mevcut alt kategoriler önerilir, yeni ad yazıp Enter'a basılınca eklenir
#    Mevcut üründe kategori değişikliği hemen kaydedilir; yeni üründe ürün oluşturulunca alt kategoriler eklenir
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'MARKAKAT_PANEL' in s:
    print('zaten'); raise SystemExit
CSS = '''<style>/* MARKAKAT_PANEL */
#ue .mkK{display:grid;gap:8px}#ue .mkC{display:flex;flex-wrap:wrap;gap:6px;align-items:center;min-height:46px;border:1px solid #dfe3ea;border-radius:12px;padding:6px 8px;background:#fff;cursor:text}
#ue .mkC:focus-within{border-color:#2563eb;box-shadow:0 0 0 3px rgba(37,99,235,.14)}
#ue .mkC span{display:inline-flex;align-items:center;gap:6px;background:#eef2ff;color:#1e3a8a;border-radius:8px;padding:5px 6px 5px 10px;font-size:13.5px;font-weight:600}
#ue .mkC span button{border:0;background:none;color:#475569;cursor:pointer;font-size:15px;line-height:1;padding:0 2px}
#ue .mkC input{border:0!important;box-shadow:none!important;height:32px!important;padding:0 4px!important;flex:1;min-width:160px}
#ue .mkO{display:flex;flex-wrap:wrap;gap:6px}#ue .mkO button{border:1px dashed #cbd5e1;background:#fff;border-radius:8px;padding:4px 10px;font-size:12.5px;color:#334155;cursor:pointer}#ue .mkO button:hover{border-color:#2563eb;color:#1d4ed8}
#ue .mkI{font-size:12.5px;color:#64748b}#ue .mkI.ok{color:#067647}
</style>'''
s = s.replace('</head>', CSS + '</head>', 1)
JS = r"""
// ---------- MARKAKAT_PANEL ----------
(function () {
  if (typeof urunDuzenle !== 'function') return;
  const AD = Object.assign({ fide: 'Fideler', sebze: 'Sebze tohumları', ata: 'Ata tohumları', aroma: 'Aromatik ve yeşillik', cicek: 'Çiçek tohumları', cim: 'Çim ve yonca', meyve: 'Meyve tohumları', set: 'Setler', toprak: 'Topraklar', gubre: 'Gübreler', yatak: 'Bahçe yatakları', saksi: 'Saksılar', ekipman: 'Ekipman', hasere: 'Haşere', pompa: 'İlaçlama pompaları' }, typeof KAT_AD !== 'undefined' ? KAT_AD : {});
  let UL = null; const urunler = async () => { if (UL) return UL; const L = []; for (let pg = 1; pg <= 10; pg++) { const r = await fetch('/api/v1/products?per_page=200&page=' + pg, { credentials: 'same-origin' }).then((x) => x.json()).catch(() => null); if (!r || !r.data || !r.data.length) break; L.push(...r.data); if (r.data.length < 200) break; } UL = L; setTimeout(() => { UL = null; }, 60000); return L; };
  const tr = (a, b) => a.localeCompare(b, 'tr');
  const eski = urunDuzenle;
  window.urunDuzenle = urunDuzenle = async function (slug) {
    await eski(slug);
    const w = document.getElementById('ue'); if (!w || w.querySelector('#mkAna') || !w.querySelector('#ueMarka')) return;
    const $u = (x) => w.querySelector(x), YENI = !slug, ma = $u('#ueMarka'); if (!ma) return;
    const [L, T, KL] = await Promise.all([urunler(), sipApi('/product-definitions', 'GET').catch(() => ({ markalar: {} })), sipApi('/products/categories', 'GET').catch(() => Object.keys(AD))]);
    const u = slug ? (L.find((x) => x.slug === slug) || (await pApi('/products/' + slug).then((d) => d.data).catch(() => ({})))) : {};
    // ---- Marka
    const MAR = [...new Set([...L.map((x) => (x.brand || '').trim()), ...Object.keys((T && T.markalar) || {})].filter(Boolean))].sort(tr);
    ma.setAttribute('list', 'mkML'); ma.insertAdjacentHTML('afterend', `<datalist id="mkML">${MAR.map((m) => `<option value="${esc(m)}">`).join('')}</datalist><small class="mkI" id="mkMI">Kayıtlı ${MAR.length} marka; listeden seçin ya da yeni marka yazıp Enter’a basın.</small>`); ma.placeholder = 'Marka yazın ya da seçin';
    ma.addEventListener('keydown', async (e) => { if (e.key !== 'Enter') return; e.preventDefault(); const v = ma.value.trim(); if (!v) return; const var_ = MAR.find((m) => m.toLocaleLowerCase('tr') === v.toLocaleLowerCase('tr'));
      if (var_) { ma.value = var_; $u('#mkMI').textContent = '✓ Kayıtlı marka seçildi: ' + var_; $u('#mkMI').className = 'mkI ok'; return; }
      try { const t = await sipApi('/product-definitions', 'GET'); await sipApi('/product-definitions', 'PUT', { markalar: { ...(t.markalar || {}), [v]: {} } }); MAR.push(v); MAR.sort(tr); $u('#mkML').insertAdjacentHTML('beforeend', `<option value="${esc(v)}">`); $u('#mkMI').textContent = '✓ Yeni marka eklendi: ' + v + (YENI ? '' : ' (kaydedince ürüne işlenir)'); $u('#mkMI').className = 'mkI ok'; }
      catch (x) { $u('#mkMI').textContent = 'Marka eklenemedi: ' + x.message; } });
    // ---- Kategori
    const genel = ma.closest('fieldset'); let katSel = $u('#ueKat'); const kod0 = u.category || '';
    const altlar = (k) => [...new Set(L.filter((x) => x.category === k).flatMap((x) => x.subcategories || []))].sort(tr);
    const blok = document.createElement('div'); blok.className = 'mkK';
    blok.innerHTML = `<div class="iki"><label>Ana kategori<select id="mkAna">${(KL.length > 1 ? '<option value="">Seçin</option>' : '') + KL.map((k) => `<option value="${k}"${k === kod0 ? ' selected' : ''}>${esc(AD[k] || k)}</option>`).join('')}</select></label><div></div></div>
      <label>Alt kategoriler <small class="sy">Ürün bu kategorilerde listelenir</small><div class="mkC" id="mkC"><input id="mkAI" list="mkAL" placeholder="Alt kategori yazın ya da seçin, Enter"></div><datalist id="mkAL"></datalist></label><div class="mkO" id="mkO"></div><small class="mkI" id="mkKI"></small>`;
    genel.appendChild(blok);
    if (katSel) { const l = katSel.closest('label'); if (l) l.remove(); }
    const ana = $u('#mkAna'); ana.id = 'mkAna'; let SEC = [...(u.subcategories || [])];
    // eski kod #ueKat'ı okur: aynı değeri taşıyan gizli seçim
    const gizli = document.createElement('select'); gizli.id = 'ueKat'; gizli.hidden = true; gizli.innerHTML = KL.map((k) => `<option value="${k}">${k}</option>`).join('') + '<option value=""></option>'; genel.appendChild(gizli); const esitle = () => { gizli.value = ana.value; }; esitle(); setTimeout(esitle, 1500); $u('#ueKaydet').addEventListener('click', esitle, true);
    const ciz = () => { const C = $u('#mkC'), inp = $u('#mkAI'); C.querySelectorAll('span').forEach((x) => x.remove()); SEC.forEach((a, i) => inp.insertAdjacentHTML('beforebegin', `<span>${esc(a)}<button type="button" data-ks="${i}" aria-label="Kaldır">×</button></span>`));
      const M = altlar(ana.value).filter((a) => !SEC.includes(a)); $u('#mkAL').innerHTML = M.map((a) => `<option value="${esc(a)}">`).join('');
      $u('#mkO').innerHTML = M.slice(0, 12).map((a) => `<button type="button" data-ke="${esc(a)}">+ ${esc(a)}</button>`).join(''); };
    const kaydet = async (bilgi) => { if (YENI) { window.__mkYeni = { subcategories: SEC.slice() }; return; } try { await pApi('/products/' + slug, { method: 'PATCH', body: JSON.stringify({ category: ana.value || undefined, subcategories: SEC }) }); $u('#mkKI').textContent = '✓ ' + bilgi + ' kaydedildi'; $u('#mkKI').className = 'mkI ok'; UL = null; } catch (x) { $u('#mkKI').textContent = 'Kaydedilemedi: ' + x.message; $u('#mkKI').className = 'mkI'; } };
    const ekle = (a) => { a = String(a || '').trim().slice(0, 80); if (!a) return; const var_ = SEC.find((x) => x.toLocaleLowerCase('tr') === a.toLocaleLowerCase('tr')); if (var_) return; const kayitli = altlar(ana.value).find((x) => x.toLocaleLowerCase('tr') === a.toLocaleLowerCase('tr')); SEC.push(kayitli || a); $u('#mkAI').value = ''; ciz(); kaydet(kayitli ? 'Kategori' : 'Yeni alt kategori “' + a + '”'); };
    $u('#mkAI').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); ekle($u('#mkAI').value); } else if (e.key === 'Backspace' && !$u('#mkAI').value && SEC.length) { SEC.pop(); ciz(); kaydet('Kategori'); } });
    $u('#mkAI').addEventListener('change', () => { const v = $u('#mkAI').value; if (altlar(ana.value).includes(v)) ekle(v); });
    $u('#mkC').addEventListener('click', (e) => { const b = e.target.closest('[data-ks]'); if (b) { SEC.splice(+b.dataset.ks, 1); ciz(); kaydet('Kategori'); } else $u('#mkAI').focus(); });
    $u('#mkO').addEventListener('click', (e) => { const b = e.target.closest('[data-ke]'); if (b) ekle(b.dataset.ke); });
    ana.addEventListener('change', () => { esitle(); ciz(); if (ana.value) kaydet('Ana kategori'); });
    ciz();
    // yeni ürün: oluşturulunca alt kategoriler eklenir
    if (!YENI && window.__mkYeni) { const ek = window.__mkYeni; window.__mkYeni = null; if (ek.subcategories && ek.subcategories.length) { SEC = ek.subcategories; ciz(); kaydet('Alt kategoriler'); } }
    if (YENI) window.__mkYeni = null;
  };
})();
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w', encoding='utf-8').write(s); print('markakat ok')
