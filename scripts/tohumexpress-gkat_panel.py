# Ürün düzenleyici › Google ürün kategorisi: tam Google taksonomisi (tr-TR, resmî kimlikler) için aranabilir, kademeli seçici.
# Veri /gkat.json ucundan tembel yüklenir (src/tohumexpress/google-kategori.js › gkatJson). İdempotent (marker GKAT_PANEL).
import sys
P = sys.argv[1] if len(sys.argv) > 1 else 'taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'GKAT_PANEL' in s: print('gkat zaten'); raise SystemExit

# 1) Kayıtlı kimlik kısa listede (window.GKAT) yoksa seçenek olarak eklensin: yoksa kaydederken kategori silinirdi
a = "</option>`).join('');\n    const gy = () => {"
assert s.count(a) == 1, 'GK.map satırı bulunamadı'
s = s.replace(a, "</option>`).join('') + (g && !g.auto && g.id && !GK.some((x) => x[0] === g.id) ? `<option value=\"${esc(g.id)}\" selected>${esc(g.name || g.id)}</option>` : ''); /* GKAT_PANEL */\n    const gy = () => {")
# 2) Alt satır: kısa listede olmayan kimlikte sunucunun verdiği tam yol
a = "$u('#usGkY').textContent = x ? x[0] + ' · ' + x[2] : 'Merchant Center ürünü kategorisiz gönderir.'; };"
assert s.count(a) == 1, 'gy satırı bulunamadı'
s = s.replace(a, "const id0 = $u('#usGk').value || (oto && oto.id); $u('#usGkY').textContent = g && g.id === id0 && g.path ? id0 + ' · ' + g.path : x ? x[0] + ' · ' + x[2] : 'Merchant Center ürünü kategorisiz gönderir.'; if (window.gkatYenile) gkatYenile($u('#usGk')); };")

CSS = r"""
/* GKAT_PANEL: Google ürün kategorisi seçici */
.gkS{position:relative;min-width:0}.gkS select.gkGiz{display:none!important}
.gkB{display:flex;align-items:center;gap:10px;width:100%;min-height:44px;box-sizing:border-box;padding:8px 12px;border:1px solid #d0d5dd;border-radius:10px;background:#fff;font:inherit;text-align:left;cursor:pointer;color:#101828}
.gkB:hover{border-color:#98a2b3}.gkB:focus-visible{outline:2px solid #2563eb;outline-offset:1px}
.gkB .gkY{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:14px}.gkB .gkY b{font-weight:600}.gkB .gkY em{font-style:normal;color:#667085}
.gkB .gkId{flex:none;font-size:12px;color:#667085;background:#f2f4f7;border-radius:6px;padding:2px 7px}.gkB::after{content:'';flex:none;width:8px;height:8px;border-right:2px solid #667085;border-bottom:2px solid #667085;transform:rotate(45deg) translateY(-2px)}
.gkP{margin-top:6px;border:1px solid #d0d5dd;border-radius:12px;background:#fff;box-shadow:0 12px 28px -12px rgba(16,24,40,.25);overflow:hidden}
.gkP .gkAra{display:block;width:100%;box-sizing:border-box;border:0;border-bottom:1px solid #eaecf0;padding:12px 14px;font:inherit;font-size:14px;outline:none;background:#fcfcfd}
.gkK{display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:8px 12px;border-bottom:1px solid #f2f4f7;font-size:12.5px;color:#475467;min-height:20px}
.gkK button{border:0;background:none;padding:2px 4px;border-radius:6px;font:inherit;color:#2563eb;cursor:pointer}.gkK button:hover{background:#eff4ff}.gkK span{color:#98a2b3}.gkK .gkGeri{margin-right:4px;border:1px solid #d0d5dd;color:#344054;padding:2px 8px}
.gkL{max-height:340px;overflow:auto;overscroll-behavior:contain}
.gkBas{padding:8px 14px 4px;font-size:11.5px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:#98a2b3}
.gkI{display:flex;align-items:stretch;border-bottom:1px solid #f2f4f7}.gkI:last-child{border-bottom:0}
.gkI .gkA{flex:1;min-width:0;border:0;background:none;text-align:left;padding:10px 14px;font:inherit;font-size:14px;color:#101828;cursor:pointer}
.gkI .gkA small{display:block;color:#667085;font-size:12px;margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gkI .gkA:hover,.gkI .gkA:focus-visible{background:#f5f8ff;outline:none}.gkI.on .gkA{background:#ecfdf3;color:#067647;font-weight:600}
.gkI .gkG{flex:none;border:0;border-left:1px solid #f2f4f7;background:none;padding:0 14px;min-width:56px;font:inherit;font-size:12.5px;color:#475467;cursor:pointer;white-space:nowrap}
.gkI .gkG:hover,.gkI .gkG:focus-visible{background:#f2f4f7;outline:none}
.gkI .gkA mark{background:#fef0c7;color:inherit;border-radius:3px;padding:0 1px}
.gkBos{padding:18px 14px;color:#667085;font-size:13.5px}.gkAlt{padding:8px 14px;font-size:12px;color:#98a2b3;border-top:1px solid #f2f4f7}
@media(max-width:700px){.gkL{max-height:55vh}.gkI .gkA{padding:12px}.gkI .gkG{min-width:52px;padding:0 10px}}
"""
JS = r"""
// GKAT_PANEL: Google ürün kategorisi seçici (tam taksonomi, tr-TR; /gkat.json tembel yüklenir)
(function () {
  let V = null, Y = null; const yukle = () => Y || (Y = fetch('/gkat.json', { credentials: 'same-origin' }).then((r) => { if (!r.ok) throw new Error('Kategori listesi alınamadı (' + r.status + ')'); return r.json(); }).then((j) => {
    const M = new Map(), C = new Map(); for (const [id, p, tr, en] of j.d) { M.set(id, { id, p, tr, en }); if (!C.has(p)) C.set(p, []); C.get(p).push(id); }
    const yol = (id, k) => { const a = []; let x = M.get(id), n = 0; while (x && n++ < 10) { a.unshift(x[k]); x = M.get(x.p); } return a; };
    const nz = (t) => String(t || '').toLocaleLowerCase('tr').replace(/[çğıöşüâîû]/g, (c) => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' })[c]).normalize('NFD').replace(/[̀-ͯ]/g, '');
    const A = j.d.map(([id]) => { const t = yol(id, 'tr'), e = yol(id, 'en'); return { id, yp: t, ara: nz(id + ' ' + t.join(' ') + ' ' + e.join(' ')), son: nz(t[t.length - 1] + ' ' + e[e.length - 1]) }; });
    V = { M, C, yol, nz, A, oneri: j.oneri || [], surum: j.surum }; return V; }).catch((e) => { Y = null; throw e; }));
  window.gkatYukle = yukle;
  const esc2 = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const vurgu = (t, Q) => { let h = esc2(t); if (!V || !Q.length) return h; const n = V.nz(t); const R = []; for (const q of Q) { let i = n.indexOf(q); if (i >= 0) R.push([i, i + q.length]); } if (!R.length) return h; R.sort((a, b) => a[0] - b[0]); let o = '', k = 0; for (const [a, b] of R) { if (a < k) continue; o += esc2(t.slice(k, a)) + '<mark>' + esc2(t.slice(a, b)) + '</mark>'; k = b; } return o + esc2(t.slice(k)); };
  // Seçici, ürün düzenleyicideki gizlenen <select id="usGk">'nin değerini yönetir (kaydetme mantığı aynı kalır)
  function kur(sel) {
    if (sel.dataset.gk) return; sel.dataset.gk = '1'; sel.classList.add('gkGiz');
    const kap = document.createElement('div'); kap.className = 'gkS'; sel.parentNode.insertBefore(kap, sel); kap.appendChild(sel);
    const pid = 'gkP' + Math.random().toString(36).slice(2, 8);
    kap.insertAdjacentHTML('beforeend', `<button type="button" class="gkB" aria-haspopup="listbox" aria-expanded="false" aria-controls="${pid}"><span class="gkY"></span><span class="gkId" hidden></span></button><div class="gkP" id="${pid}" hidden><input type="search" class="gkAra" placeholder="Kategori ara: tohum, gübre, saksı, pompa…" aria-label="Google kategorisi ara" autocomplete="off"><div class="gkK"></div><div class="gkL" role="listbox" aria-label="Google ürün kategorileri"></div><div class="gkAlt"></div></div>`);
    const B = kap.querySelector('.gkB'), P = kap.querySelector('.gkP'), I = kap.querySelector('.gkAra'), K = kap.querySelector('.gkK'), L = kap.querySelector('.gkL'), AL = kap.querySelector('.gkAlt');
    let yer = '0';
    const otoAd = () => { const o = sel.options[0]; return o && /^Otomatik/.test(o.textContent) ? o.textContent.replace(/^Otomatik:\s*/, '') : ''; };
    const etiket = () => { const id = sel.value, ys = B.querySelector('.gkY'), ik = B.querySelector('.gkId');
      if (!id) { const oa = otoAd(); ys.innerHTML = oa ? `<em>Otomatik (site kategorisinden):</em> ${esc2(oa)}` : '<em>Seçilmedi: Merchant Center kategorisiz gönderir</em>'; ik.hidden = true; return; }
      const op = [...sel.options].find((o) => o.value === id); let t = op ? op.textContent : id;
      if (V && V.M.has(id)) { const y = V.yol(id, 'tr'); t = y.length > 1 ? `<em>${esc2(y.slice(0, -1).join(' › '))} ›</em> <b>${esc2(y[y.length - 1])}</b>` : `<b>${esc2(y[0])}</b>`; ys.innerHTML = t; } else ys.innerHTML = `<b>${esc2(t)}</b>`;
      ik.textContent = '#' + id; ik.hidden = false; };
    const sec = (id) => { if (id && ![...sel.options].some((o) => o.value === id)) { const o = document.createElement('option'); o.value = id; o.textContent = V && V.M.has(id) ? V.M.get(id).tr : id; sel.appendChild(o); }
      sel.value = id; sel.dispatchEvent(new Event('change', { bubbles: true }));
      if (id && V && V.M.has(id)) { const y = sel.closest('fieldset') && sel.closest('fieldset').querySelector('#usGkY'); if (y) y.textContent = id + ' · ' + V.yol(id, 'tr').join(' > '); }
      etiket(); kapat(true); };
    const satir = (id, alt, Q) => { const x = V.M.get(id), c = (V.C.get(id) || []).length, on = sel.value === id;
      return `<div class="gkI${on ? ' on' : ''}" role="option" aria-selected="${on}"><button type="button" class="gkA" data-sec="${id}">${vurgu(x.tr, Q || [])}${alt ? `<small>${vurgu(alt, Q || [])}</small>` : ''}</button>${c && !Q ? `<button type="button" class="gkG" data-git="${id}" aria-label="${esc2(x.tr)}: alt kategoriler (${c})">${c} ›</button>` : ''}</div>`; };
    const kirinti = () => { if (yer === '0') { K.innerHTML = '<span>Ana kategoriler</span>'; return; } const y = [], ids = []; let x = V.M.get(yer); while (x) { y.unshift(x.tr); ids.unshift(x.id); x = V.M.get(x.p); }
      K.innerHTML = `<button type="button" class="gkGeri" data-git="${V.M.get(yer).p}" aria-label="Geri">‹ Geri</button><button type="button" data-git="0">Tümü</button>` + ids.map((id, i) => `<span>›</span>` + (i === ids.length - 1 ? `<b>${esc2(y[i])}</b>` : `<button type="button" data-git="${id}">${esc2(y[i])}</button>`)).join(''); };
    const gez = (id) => { yer = id || '0'; I.value = ''; kirinti(); let h = '';
      if (yer === '0') { h += `<div class="gkI${!sel.value ? ' on' : ''}" role="option" aria-selected="${!sel.value}"><button type="button" class="gkA" data-sec="">Otomatik (site kategorisinden)<small>${esc2(otoAd() || 'Ürünün site kategorisine göre atanır')}</small></button></div>`;
        const on = V.oneri.filter((i) => V.M.has(i)); if (on.length) h += '<div class="gkBas">Bu mağaza için önerilenler</div>' + on.map((i) => satir(i, V.yol(i, 'tr').slice(0, -1).join(' › '))).join('');
        h += '<div class="gkBas">Tüm ana kategoriler</div>'; }
      else h += `<div class="gkI"><button type="button" class="gkA" data-sec="${yer}"><b>Bu kategoriyi seç:</b> ${esc2(V.M.get(yer).tr)}</button></div>`;
      h += (V.C.get(yer) || []).map((i) => satir(i)).join('');
      L.innerHTML = h; L.scrollTop = 0; AL.textContent = `Google ürün taksonomisi (${V.surum}) · ${V.M.size.toLocaleString('tr-TR')} kategori`; };
    const ara = () => { const q = V.nz(I.value.trim()); if (!q) return gez(yer); const Q = q.split(/\s+/).filter(Boolean);
      const R = V.A.filter((a) => Q.every((t) => a.ara.includes(t))).map((a) => ({ a, p: (Q.every((t) => a.son.includes(t)) ? 0 : 1) * 100 + a.yp.length })).sort((x, y) => x.p - y.p);
      K.innerHTML = `<span>${R.length ? R.length.toLocaleString('tr-TR') + ' sonuç' : 'Sonuç yok'}</span>`;
      L.innerHTML = R.length ? R.slice(0, 80).map(({ a }) => satir(a.id, a.yp.slice(0, -1).join(' › '), Q)).join('') + (R.length > 80 ? `<div class="gkBos">İlk 80 sonuç gösteriliyor; aramayı daraltın.</div>` : '') : `<div class="gkBos">“${esc2(I.value.trim())}” için kategori bulunamadı. Daha genel bir kelime deneyin (ör. “bahçe”, “tohum”).</div>`; L.scrollTop = 0; };
    const ac = async () => { P.hidden = false; B.setAttribute('aria-expanded', 'true'); L.innerHTML = '<div class="gkBos">Kategoriler yükleniyor…</div>'; K.innerHTML = '';
      try { await yukle(); const id = sel.value; gez(id && V.M.has(id) ? V.M.get(id).p : '0'); etiket(); I.focus(); } catch (e) { L.innerHTML = `<div class="gkBos">${esc2(e.message)}</div>`; } };
    const kapat = (odak) => { if (P.hidden) return; P.hidden = true; B.setAttribute('aria-expanded', 'false'); if (odak) B.focus(); };
    B.addEventListener('click', () => (P.hidden ? ac() : kapat(false)));
    I.addEventListener('input', () => V && ara());
    P.addEventListener('click', (e) => { const s0 = e.target.closest('[data-sec]'), g0 = e.target.closest('[data-git]'); if (s0) sec(s0.dataset.sec); else if (g0) { gez(g0.dataset.git); const f = L.querySelector('.gkA'); if (f) f.focus(); } });
    const odaklar = () => [...L.querySelectorAll('.gkA')];
    P.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); kapat(true); return; }
      const F = odaklar(), i = F.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); (F[i + 1] || F[0] || I).focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); if (i <= 0) I.focus(); else F[i - 1].focus(); }
      else if (e.key === 'Enter' && document.activeElement === I) { e.preventDefault(); if (F[0]) (I.value.trim() ? F[0].click() : F[0].focus()); }
      else if (e.key === 'ArrowRight' && i >= 0 && !I.value.trim()) { const g = F[i].parentNode.querySelector('.gkG'); if (g) { e.preventDefault(); g.click(); } }
      else if (e.key === 'ArrowLeft' && i >= 0 && !I.value.trim() && yer !== '0') { e.preventDefault(); gez(V.M.get(yer).p); const f = L.querySelector('.gkA'); if (f) f.focus(); }
    });
    document.addEventListener('click', (e) => { if (!e.composedPath().includes(kap)) kapat(false); }); // yeniden çizilen liste öğeleri de içeride sayılır
    sel.addEventListener('change', etiket); kap._etiket = etiket; etiket();
    yukle().then(etiket).catch(() => 0);
  }
  window.gkatYenile = (sel) => { if (!sel) return; if (!sel.dataset.gk) kur(sel); const k = sel.closest('.gkS'); if (k && k._etiket) k._etiket(); };
  const tara = () => document.querySelectorAll('select#usGk:not([data-gk])').forEach(kur);
  new MutationObserver(tara).observe(document.documentElement, { childList: true, subtree: true }); tara();
})();
"""
k = s.rindex('</head>'); s = s[:k] + '<style>' + CSS + '</style>\n' + s[k:]
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w', encoding='utf-8').write(s); print('gkat ok')
