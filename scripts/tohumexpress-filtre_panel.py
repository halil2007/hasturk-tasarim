# Panel › Ürünler (FILTRE_PANEL): arama + gelişmiş "Filtre" menüsü.
# Gruplar: Ürün (kategori, marka, etiket, tedarikçi) · Satış ve stok (durum, stok durumu, toplam stok, fiyat) ·
# Seçenek ve özel alan (seçenek, her özel alan, paket, kişiselleştirme) · Tarih (son güncelleme) · Ürün sağlığı (görsel/SKU/barkod eksik).
# Alt pencerede aranabilir, sayılı onay kutulu liste ya da aralık. Etkin filtreler kaldırılabilir etiketler. Klavye: F, /, oklar, Enter, →, Esc.
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'FILTRE_PANEL' in s:
    print('zaten'); raise SystemExit
i = s.index('<section id="v-urunler">'); a = s.index('   <div class="filters">', i); b = s.index('   <div class="card" style="padding:0"><table class="t" id="pList">', i)
eski = s[a:b]
YENI = """   <div class="pfBar"><!-- FILTRE_PANEL --><label class="pfAra"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="pQ" placeholder="Ürün adı, marka, SKU ya da barkod ara" autocomplete="off"><kbd>/</kbd></label>
    <div class="pfW"><button type="button" class="pfB" id="pfB"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M7 12h10M10 18h4"/></svg>Filtre<span class="pfN" id="pfN" hidden></span><kbd>F</kbd></button><div class="pfM" id="pfM" hidden></div></div>
    <div class="pfSeg" id="pfSeg"><button class="chip on" data-f="">Tümü</button><button class="chip" data-f="aktif">Yayında</button><button class="chip" data-f="taslak">Gizli</button><button class="chip" data-f="az">Tükenen</button></div>
    <select class="chip" id="pPer"><option value="20">Sayfada 20</option><option value="50" selected>Sayfada 50</option><option value="100">Sayfada 100</option></select><select id="catF" hidden><option value="">Kategori: tümü</option></select></div>
   <div class="pfE" id="pfE" hidden></div>
"""
s = s[:a] + YENI + s[b:]
# eski seçiciler: durum düğmeleri artık #pfSeg içinde (sınıf ve data-f aynı) — pDraw'a gelişmiş filtre
a = "&& (!c || x.k === c) && (!pf || (pf === 'az' ? !x.var : pf === 'taslak' ? !x.p.active : x.p.active)));"
assert s.count(a) == 1
s = s.replace(a, "&& (!c || x.k === c) && (!pf || (pf === 'az' ? !x.var : pf === 'taslak' ? !x.p.active : x.p.active)) && (!window.pFiltre || pFiltre(x.p, x)));", 1)
CSS = """<style>/* FILTRE_PANEL */.pfBar{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:10px}.pfAra{flex:1;min-width:240px;max-width:420px;display:flex;align-items:center;gap:8px;height:42px;border:1px solid var(--line);border-radius:11px;padding:0 10px 0 12px;background:#fff;color:#64748b}.pfAra:focus-within{border-color:#94a3b8;box-shadow:0 0 0 3px rgba(148,163,184,.18)}.pfAra input{flex:1;border:0;outline:0;font:inherit;font-size:14px;min-width:0;background:none}
.pfBar kbd,.pfM kbd{font:600 11px/1 ui-monospace,monospace;color:#64748b;background:#f1f5f9;border:1px solid #e2e8f0;border-radius:5px;padding:3px 5px}.pfW{position:relative}.pfB{display:inline-flex;gap:7px;align-items:center;height:42px;border:1px solid var(--line);border-radius:11px;background:#fff;padding:0 10px 0 12px;font:inherit;font-weight:600;font-size:14px;cursor:pointer;color:#0f172a}.pfB:hover,.pfB.on{border-color:#94a3b8}.pfN{background:#2563eb;color:#fff;border-radius:999px;font-size:11.5px;padding:1px 7px}
.pfSeg{display:flex;gap:6px}.pfSeg .chip{height:38px}#pPer{height:38px;margin-left:auto}
.pfM{position:absolute;left:0;top:calc(100% + 6px);z-index:70;width:300px;background:#fff;border:1px solid var(--line);border-radius:14px;box-shadow:0 24px 50px -20px rgba(15,23,42,.35);display:flex;flex-direction:column;max-height:460px}.pfM .q{display:flex;align-items:center;gap:6px;border-bottom:1px solid var(--line);padding:8px 10px}.pfM .q input{flex:1;border:0;outline:0;font:inherit;font-size:13.5px;height:30px}
.pfM .l{overflow:auto;padding:6px}.pfM .g{font-size:11.5px;font-weight:700;color:#94a3b8;letter-spacing:.03em;padding:8px 8px 4px}.pfM .i{display:flex;align-items:center;gap:9px;width:100%;border:0;background:none;border-radius:8px;padding:8px 9px;font:inherit;font-size:13.5px;color:#0f172a;cursor:pointer;text-align:left}.pfM .i svg{width:16px;height:16px;flex:none;color:#64748b}.pfM .i .ok{margin-left:auto;color:#94a3b8}.pfM .i .say{margin-left:auto;font-size:11.5px;background:#eef2ff;color:#3730a3;border-radius:999px;padding:0 7px}.pfM .i.on,.pfM .i:hover{background:#f1f5f9}
.pfM .f{display:flex;gap:10px;flex-wrap:wrap;border-top:1px solid var(--line);padding:7px 10px;font-size:11.5px;color:#64748b}.pfS{position:absolute;left:calc(100% + 8px);top:0;width:290px;background:#fff;border:1px solid var(--line);border-radius:14px;box-shadow:0 24px 50px -20px rgba(15,23,42,.35);display:flex;flex-direction:column;max-height:460px}.pfS .q{border-bottom:1px solid var(--line);padding:8px 10px}.pfS .q input{width:100%;border:0;outline:0;font:inherit;font-size:13.5px;height:30px}.pfS .l{overflow:auto;padding:6px}
.pfS label{display:flex;align-items:center;gap:9px;padding:7px 9px;border-radius:8px;font-size:13.5px;cursor:pointer}.pfS label:hover,.pfS label.on{background:#f1f5f9}.pfS label input{width:16px;height:16px;accent-color:#2563eb}.pfS label small{margin-left:auto;color:#94a3b8;font-size:12px}.pfS .ar{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:12px}.pfS .ar input{height:38px;border:1px solid var(--line);border-radius:9px;padding:0 10px;font:inherit;width:100%;box-sizing:border-box}.pfS .alt{display:flex;justify-content:space-between;gap:8px;border-top:1px solid var(--line);padding:8px 10px}
.pfE{display:flex;flex-wrap:wrap;gap:6px;margin:-2px 0 10px}.pfE span{display:inline-flex;align-items:center;gap:6px;background:#eef2ff;color:#1e3a8a;border:1px solid #c7d2fe;border-radius:999px;padding:4px 6px 4px 11px;font-size:12.5px}.pfE span b{font-weight:700}.pfE button{border:0;background:#c7d2fe;color:#1e3a8a;width:18px;height:18px;border-radius:50%;cursor:pointer;line-height:1;font-size:12px;padding:0}.pfE .tm{background:none;border:0;color:#64748b;font:inherit;font-size:12.5px;cursor:pointer;text-decoration:underline;width:auto;height:auto;border-radius:0}
@media(max-width:760px){.pfM{width:min(300px,calc(100vw - 32px))}.pfS{left:0;top:calc(100% + 6px);width:min(300px,calc(100vw - 32px))}#pPer{margin-left:0}}</style>"""
s = s.replace('</head>', CSS + '</head>', 1)
JS = r"""
// ---------- FILTRE_PANEL: Ürünler arama + gelişmiş filtre ----------
(function () {
  const $e = (x) => document.getElementById(x); if (!$e('pfM')) return;
  const SV = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const IK = { kat: SV('<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>'), marka: SV('<circle cx="12" cy="9" r="5"/><path d="m8.5 13-1.5 8 5-3 5 3-1.5-8"/>'), etiket: SV('<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/>'), ted: SV('<path d="M3 7h11v10H3z"/><path d="M14 10h4l3 3v4h-7"/>'),
    durum: SV('<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>'), stok: SV('<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>'), fiyat: SV('<path d="M12 2v20M17 6H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>'), varyant: SV('<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>'), ozel: SV('<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8"/>'),
    paket: SV('<path d="M21 8l-9-5-9 5 9 5z"/><path d="M3 8v8l9 5 9-5V8"/>'), tarih: SV('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/>'), saglik: SV('<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21.2l8.8-8.8a5.5 5.5 0 0 0 0-7.8z"/>'), kdv: SV('<path d="M19 5 5 19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>') };
  let TD = [], AL = [], F = {}; try { F = JSON.parse(sessionStorage.getItem('pfF') || '{}'); } catch (e) {}
  const sakla = () => { try { sessionStorage.setItem('pfF', JSON.stringify(F)); } catch (e) {} };
  const PLl = () => (typeof PL !== 'undefined' && Array.isArray(PL) ? PL : []);
  const kat = (p) => (typeof urunKat === 'function' ? urunKat(p) : p.category) || '—';
  const stokT = (p) => p.variants.reduce((t, v) => t + (+v.stock || 0), 0);
  // filtre tanımları: [anahtar, ad, grup, ikon, tür, değerler(p) → [değer…] | aralık(p) → sayı]
  const TANIM = () => [
    ['kat', 'Kategori', 'Ürün', IK.kat, 'liste', (p) => [kat(p)]], ['marka', 'Marka', 'Ürün', IK.marka, 'liste', (p) => [p.brand || '(markasız)']], ['etiket', 'Etiket', 'Ürün', IK.etiket, 'liste', (p) => (p.tags && p.tags.length ? p.tags : ['(etiketsiz)'])],
    ['ted', 'Tedarikçi', 'Ürün', IK.ted, 'liste', (p) => [(TD.find((t) => t.id === p.supplier) || {}).ad || '(atanmamış)']],
    ['durum', 'Satış durumu', 'Satış ve stok', IK.durum, 'liste', (p) => [p.active ? 'Yayında' : 'Gizli']], ['stokd', 'Stok durumu', 'Satış ve stok', IK.stok, 'liste', (p) => { const v = p.variants.some((y) => y.in_stock), t = stokT(p), bil = p.variants.some((y) => y.stock != null); return [!v ? 'Tükendi' : bil && t < 5 ? 'Az stok (5’ten az)' : 'Stokta']; }],
    ['stok', 'Toplam stok', 'Satış ve stok', IK.stok, 'aralik', stokT], ['fiyat', 'Fiyat', 'Satış ve stok', IK.fiyat, 'aralik', (p) => Math.min(...p.variants.map((v) => +v.price || 0))], ['kdv', 'KDV oranı', 'Satış ve stok', IK.kdv, 'liste', (p) => ['%' + (p.tax_rate ?? '—')]],
    ['varyant', 'Seçenek', 'Seçenek ve özel alan', IK.varyant, 'liste', (p) => [p.variant_type ? 'Seçenekli · ' + p.variant_type : 'Seçeneksiz']],
    ...AL.map((a) => ['oz:' + a.id, a.ad, 'Seçenek ve özel alan', IK.ozel, 'liste', (p) => { const d = p.custom_fields && p.custom_fields[a.id]; return d == null || d === '' ? ['(boş)'] : Array.isArray(d) ? d.map(String) : [String(d)]; }]),
    ['paket', 'Ürün türü', 'Seçenek ve özel alan', IK.paket, 'liste', (p) => [p.bundle ? 'Paket ürün' : 'Tekil ürün', ...(p.personalization ? ['Kişiselleştirmeli'] : [])]],
    ['guncel', 'Son güncelleme', 'Tarih', IK.tarih, 'tarih', (p) => p.updated_at ? Date.parse(p.updated_at) : 0],
    ['saglik', 'Eksik bilgi', 'Ürün sağlığı', IK.saglik, 'liste', (p) => { const L = []; if (!p.image) L.push('Görseli yok'); if (p.variants.some((v) => !v.sku)) L.push('SKU eksik'); if (p.variants.some((v) => !v.barcode)) L.push('Barkod eksik'); if (!p.brand) L.push('Markası yok'); return L.length ? L : ['Eksiksiz']; }]];
  const TD_ = () => Object.fromEntries(TANIM().map((t) => [t[0], t]));
  const etkin = () => Object.entries(F).filter(([k, v]) => v && (Array.isArray(v) ? v.length : (v.min != null || v.max != null || v.gun)));
  window.pFiltre = (p) => { const T = TD_(); for (const [k, v] of etkin()) { const t = T[k]; if (!t) continue;
      if (t[4] === 'liste') { const d = t[5](p); if (!v.some((x) => d.includes(x))) return false; }
      else if (t[4] === 'aralik') { const n = t[5](p); if (v.min != null && n < v.min) return false; if (v.max != null && n > v.max) return false; }
      else if (t[4] === 'tarih') { const n = t[5](p); if (!n || Date.now() - n > v.gun * 864e5) return false; } } return true; };
  const tl = (n) => (+n || 0).toLocaleString('tr-TR');
  const yenile = () => { sakla(); const E = etkin(), T = TD_(); $e('pfN').hidden = !E.length; $e('pfN').textContent = E.length; $e('pfB').classList.toggle('on', !!E.length);
    $e('pfE').hidden = !E.length; $e('pfE').innerHTML = E.map(([k, v]) => { const t = T[k]; if (!t) return ''; const deg = Array.isArray(v) ? (v.length > 2 ? v.slice(0, 2).join(', ') + ' +' + (v.length - 2) : v.join(', ')) : t[4] === 'tarih' ? 'son ' + v.gun + ' gün' : (v.min != null ? tl(v.min) : '…') + ' – ' + (v.max != null ? tl(v.max) : '…'); return `<span>${esc(t[1])}: <b>${esc(deg)}</b><button type="button" data-sil="${esc(k)}" aria-label="Kaldır">×</button></span>`; }).join('') + (E.length > 1 ? '<button type="button" class="tm" data-sil="*">Tümünü temizle</button>' : '');
    if (typeof pSayfa !== 'undefined') pSayfa = 1; if (typeof pDraw === 'function') pDraw(); };
  $e('pfE').onclick = (e) => { const b = e.target.closest('[data-sil]'); if (!b) return; if (b.dataset.sil === '*') F = {}; else delete F[b.dataset.sil]; yenile(); };
  // menü
  let sec = 0, acikAlt = null;
  const menuCiz = () => { const q = ($e('pfQ') ? $e('pfQ').value : '').trim().toLocaleLowerCase('tr'), T = TANIM().filter((t) => !q || t[1].toLocaleLowerCase('tr').includes(q) || t[2].toLocaleLowerCase('tr').includes(q)); let g = '', h = '';
    T.forEach((t, i) => { if (t[2] !== g) { g = t[2]; h += `<div class="g">${esc(g)}</div>`; } const v = F[t[0]], n = v ? (Array.isArray(v) ? v.length : 1) : 0; h += `<button type="button" class="i${i === sec ? ' on' : ''}" data-t="${esc(t[0])}">${t[3]}<span>${esc(t[1])}</span>${n ? `<span class="say">${n}</span>` : '<span class="ok">›</span>'}</button>`; });
    $e('pfL').innerHTML = h || '<p class="kN" style="padding:10px">Eşleşen filtre yok.</p>'; };
  const ac = () => { $e('pfM').hidden = false; $e('pfM').innerHTML = `<div class="q"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="#94a3b8" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="pfQ" placeholder="Filtre ara…" autocomplete="off"><kbd>F</kbd></div><div class="l" id="pfL"></div><div class="f"><span><kbd>↑</kbd><kbd>↓</kbd> gez</span><span><kbd>↵</kbd> seç</span><span><kbd>→</kbd> değerler</span><span><kbd>esc</kbd> kapat</span></div>`; sec = 0; menuCiz(); $e('pfQ').focus(); $e('pfQ').oninput = () => { sec = 0; menuCiz(); }; };
  const kapat = () => { $e('pfM').hidden = true; acikAlt = null; };
  const alt = (k) => { const t = TD_()[k]; if (!t) return; acikAlt = k; const eski = document.querySelector('.pfS'); if (eski) eski.remove(); const w = document.createElement('div'); w.className = 'pfS';
    if (t[4] === 'liste') { const say = {}; PLl().forEach((p) => [...new Set(t[5](p))].forEach((d) => (say[d] = (say[d] || 0) + 1))); const L = Object.entries(say).sort((a, b) => a[0].startsWith('(') - b[0].startsWith('(') || b[1] - a[1] || a[0].localeCompare(b[0], 'tr')), S = new Set(F[k] || []);
      w.innerHTML = `<div class="q"><input placeholder="${esc(t[1])} içinde ara…" autocomplete="off"></div><div class="l">${L.map(([d, n], i) => `<label class="${i === 0 ? 'on' : ''}"><input type="checkbox" value="${esc(d)}"${S.has(d) ? ' checked' : ''}><span>${esc(d)}</span><small>${n}</small></label>`).join('') || '<p class="kN" style="padding:10px">Değer yok.</p>'}</div><div class="alt"><button class="btn" type="button" data-tm>Temizle</button><button class="btn pri" type="button" data-ok>Uygula</button></div>`;
      const qi = w.querySelector('.q input'); qi.oninput = () => { const q = qi.value.trim().toLocaleLowerCase('tr'); w.querySelectorAll('.l label').forEach((l) => { l.hidden = q && !l.textContent.toLocaleLowerCase('tr').includes(q); }); };
      w.querySelector('.l').addEventListener('change', () => { F[k] = [...w.querySelectorAll('.l input:checked')].map((i) => i.value); yenile(); menuCiz(); });
      setTimeout(() => qi.focus(), 0); }
    else if (t[4] === 'aralik') { const v = F[k] || {}, n = PLl().map(t[5]), mn = n.length ? Math.min(...n) : 0, mx = n.length ? Math.max(...n) : 0;
      w.innerHTML = `<div class="ar"><label class="f" style="margin:0">En az<input type="number" data-mn value="${v.min ?? ''}" placeholder="${tl(mn)}"></label><label class="f" style="margin:0">En çok<input type="number" data-mx value="${v.max ?? ''}" placeholder="${tl(mx)}"></label></div><div class="alt"><button class="btn" type="button" data-tm>Temizle</button><button class="btn pri" type="button" data-ok>Uygula</button></div>`; setTimeout(() => w.querySelector('[data-mn]').focus(), 0); }
    else { const v = F[k] || {}; w.innerHTML = `<div class="l">${[[1, 'Son 24 saat'], [7, 'Son 7 gün'], [30, 'Son 30 gün'], [90, 'Son 90 gün']].map(([g, a]) => `<label><input type="radio" name="pfTr" value="${g}"${v.gun === g ? ' checked' : ''}><span>${a}</span></label>`).join('')}</div><div class="alt"><button class="btn" type="button" data-tm>Temizle</button><button class="btn pri" type="button" data-ok>Uygula</button></div>`; }
    w.onclick = (e) => { if (e.target.closest('[data-tm]')) { delete F[k]; yenile(); alt(k); menuCiz(); return; } if (!e.target.closest('[data-ok]')) return;
      if (t[4] === 'aralik') { const a = w.querySelector('[data-mn]').value, b = w.querySelector('[data-mx]').value; F[k] = { min: a === '' ? null : +a, max: b === '' ? null : +b }; }
      else if (t[4] === 'tarih') { const r = w.querySelector('input[name=pfTr]:checked'); if (r) F[k] = { gun: +r.value }; else delete F[k]; }
      yenile(); kapat(); };
    w.addEventListener('keydown', (e) => { if (e.key === 'Escape' || e.key === 'ArrowLeft' && e.target.tagName !== 'INPUT') { e.preventDefault(); w.remove(); acikAlt = null; $e('pfQ').focus(); } if (e.key === 'Enter' && t[4] !== 'liste') { e.preventDefault(); w.querySelector('[data-ok]').click(); } });
    $e('pfM').appendChild(w); };
  $e('pfB').onclick = (e) => { e.stopPropagation(); if ($e('pfM').hidden) ac(); else kapat(); };
  $e('pfM').addEventListener('click', (e) => { e.stopPropagation(); const b = e.target.closest('.i[data-t]'); if (!b) return; const L = [...$e('pfL').querySelectorAll('.i')]; sec = L.indexOf(b); menuCiz(); alt(b.dataset.t); });
  document.addEventListener('click', (e) => { if (!$e('pfM').hidden && !e.target.closest('.pfW')) kapat(); });
  $e('pfM').addEventListener('keydown', (e) => { if (e.target.id !== 'pfQ') return; const L = [...$e('pfL').querySelectorAll('.i')]; if (!L.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sec = (sec + (e.key === 'ArrowDown' ? 1 : -1) + L.length) % L.length; menuCiz(); const x = $e('pfL').querySelectorAll('.i')[sec]; x && x.scrollIntoView({ block: 'nearest' }); }
    else if (e.key === 'Enter' || e.key === 'ArrowRight') { e.preventDefault(); alt(L[sec].dataset.t); } else if (e.key === 'Escape') { e.preventDefault(); kapat(); $e('pfB').focus(); } });
  document.addEventListener('keydown', (e) => { if (location.hash !== '#urunler' || e.ctrlKey || e.metaKey || e.altKey) return; const yaz = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || document.activeElement.isContentEditable;
    if (!yaz && (e.key === 'f' || e.key === 'F')) { e.preventDefault(); if ($e('pfM').hidden) ac(); } else if (!yaz && e.key === '/') { e.preventDefault(); $e('pQ').focus(); } else if (e.key === 'Escape' && !$e('pfM').hidden) kapat(); });
  // tanımlar: tedarikçiler ve özel alanlar
  (async () => { try { TD = await sipApi('/suppliers', 'GET'); } catch (e) {} try { AL = ((await sipApi('/product-definitions', 'GET')) || {}).alanlar || []; } catch (e) {} if (etkin().length) yenile(); })();
  setTimeout(yenile, 400);
})();
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w', encoding='utf-8').write(s); print('filtre ok')
