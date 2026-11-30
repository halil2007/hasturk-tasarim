# Panel › Ürün ekle / düzenle sadeleştirme (URUNKOLAY_PANEL, kullanıcı isteği 30 Kasım 2026: "aşırı kolay, ferah, yorucu olmasın"):
#  • Temel bölümler açık (Ürün tipi, Genel, Görseller, Fiyat/Seçenekler, Paket, Açıklama); gelişmiş bölümler
#    (Özellikler ve tanımlar, SEO, Google kategorisi, Satış ayarları) "Gelişmiş ayarlar" başlığı altında katlanmış gelir, tıklayınca açılır
#  • Ferah görünüm: geniş boşluk, büyük alanlar, sade yardım metinleri, görseller için büyük sürükle-bırak alanı, ₺ önekli fiyat
#  • Seçenek (varyant) başına görsel: satırdaki küçük görsele tıklanır, ürünün görsellerinden biri seçilir
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'URUNKOLAY_PANEL' in s:
    print('zaten'); raise SystemExit
CSS = '''<style>/* URUNKOLAY_PANEL */
#ue .utF{gap:20px!important}
#ue .utF>fieldset{border:1px solid #e6e9ef;border-radius:18px;padding:22px 24px 24px;gap:16px;background:#fff;box-shadow:0 1px 2px rgba(16,24,40,.04)}
#ue .utF>fieldset>legend{float:left;width:100%;padding:0;margin:0 0 4px;font-size:17px;font-weight:700;color:#0f172a;letter-spacing:-.01em}
#ue .utF>fieldset>legend+*{clear:both}
#ue label{gap:7px;font-size:13.5px;color:#334155}
#ue input,#ue select{height:46px;border-radius:12px;border-color:#dfe3ea;font-size:15px;padding:10px 14px;transition:border-color .15s,box-shadow .15s}
#ue textarea{border-radius:12px;border-color:#dfe3ea;padding:12px 14px}
#ue input:focus,#ue select:focus,#ue textarea:focus{outline:none;border-color:#2563eb;box-shadow:0 0 0 3px rgba(37,99,235,.14)}
#ue .sy{font-size:12.5px;color:#64748b}
#ue .iki,#ue .uc{gap:16px}
#ue .ukOn{position:relative}#ue .ukOn input{padding-left:34px}#ue .ukOn::before{content:'₺';position:absolute;left:14px;bottom:13px;color:#64748b;font-weight:600;font-size:15px;pointer-events:none}
#ue #ueF{font-size:19px;font-weight:700}
#ue .ukDrop{border:2px dashed #cfd6e2;border-radius:16px;padding:22px;text-align:center;color:#475569;background:#fafbfd;cursor:pointer;transition:border-color .15s,background .15s}
#ue .ukDrop:hover,#ue .ukDrop.ust{border-color:#2563eb;background:#eff6ff}#ue .ukDrop b{display:block;color:#0f172a;font-size:15px;margin-bottom:2px}
#ue .gl div{width:112px;height:112px;border-radius:14px}
#ue .ukGel{display:flex;align-items:center;gap:10px;margin:8px 2px -4px;color:#64748b;font-size:13px;font-weight:600;text-transform:none}
#ue .ukGel::after{content:'';flex:1;height:1px;background:#e6e9ef}
#ue .utF>fieldset.ukK{padding:0;gap:0}
#ue .utF>fieldset.ukK>legend{margin:0;padding:18px 24px;cursor:pointer;display:flex;align-items:center;gap:10px;font-size:15.5px}
#ue .utF>fieldset.ukK>legend::after{content:'';margin-left:auto;width:9px;height:9px;border-right:2px solid #64748b;border-bottom:2px solid #64748b;transform:rotate(45deg) translateY(-3px);transition:transform .2s}
#ue .utF>fieldset.ukK.ac>legend::after{transform:rotate(-135deg) translateY(-2px)}
#ue .utF>fieldset.ukK>legend small{font-weight:400;color:#64748b;font-size:12.5px}
#ue .utF>fieldset.ukK:not(.ac)>:not(legend){display:none!important}#ue .utF>fieldset.ukK.ac{padding:0 24px 22px}#ue .utF>fieldset.ukK.ac>legend{margin:0 -24px;width:calc(100% + 48px)}#ueGl>.sy{display:none}#ue .ukAr{display:flex;gap:6px;flex-wrap:wrap}#ue .ukAr button{height:34px;padding:0 12px;border:1px solid #dfe3ea;border-radius:9px;background:#fff;font:600 13px/1 inherit;color:#334155;cursor:pointer}#ue .ukAr button:hover{border-color:#94a3b8}#ue .ukAr .sag{margin-left:auto;color:#64748b}#ue .ukAr .on{background:#eef2ff;border-color:#2563eb;color:#1d4ed8}#ue .ukEd{min-height:220px;border:1px solid #dfe3ea;border-radius:12px;padding:14px 16px;font-size:15px;line-height:1.65;color:#0f172a;outline:none}#ue .ukEd:focus{border-color:#2563eb;box-shadow:0 0 0 3px rgba(37,99,235,.14)}#ue .ukEd:empty::before{content:attr(data-ph);color:#94a3b8}#ue .ukEd h3{font-size:17px;margin:14px 0 6px}#ue .ukEd p{margin:0 0 10px}#ue .ukEd ul,#ue .ukEd ol{margin:0 0 10px;padding-left:22px}#ue .ukEd[hidden]{display:none}
#ue .ukVg{width:44px;height:44px;border-radius:10px;border:1.5px dashed #cfd6e2;background:#fafbfd center/cover no-repeat;cursor:pointer;flex:none;display:grid;place-items:center;color:#94a3b8;font-size:18px}
#ue .ukVg.var{border-style:solid;border-color:#dfe3ea}#ue tr[data-vi] td:first-child,#ue #utVb td:first-child{min-width:170px;white-space:nowrap}
.ukVp{position:fixed;z-index:1300;background:#fff;border:1px solid #e2e8f0;border-radius:14px;box-shadow:0 18px 50px -12px rgba(15,23,42,.3);padding:12px;display:grid;grid-template-columns:repeat(4,64px);gap:8px}
.ukVp button{width:64px;height:64px;border-radius:10px;border:2px solid transparent;background:#f6f7fb center/contain no-repeat;cursor:pointer}.ukVp button:hover,.ukVp button.on{border-color:#2563eb}
.ukVp p{grid-column:1/-1;margin:0;font-size:12.5px;color:#64748b}
#ue .alt{box-shadow:0 -8px 24px -18px rgba(15,23,42,.25)}#ue .alt .pri{min-width:140px;justify-content:center}
@media(max-width:700px){#ue fieldset.ukK>legend small{display:none}#ue .utF>fieldset{padding:18px 16px 20px;border-radius:16px}#ue .utF>fieldset.ukK>legend{padding:16px}#ue .utF>fieldset.ukK.ac{padding:0 16px 20px}#ue .utF>fieldset.ukK.ac>legend{margin:0 -16px;width:calc(100% + 32px)}}
</style>'''
s = s.replace('</head>', CSS + '</head>', 1)
JS = r"""
// ---------- URUNKOLAY_PANEL ----------
(function () {
  if (typeof urunDuzenle !== 'function') return;
  const KATLI = [/Özellikler ve tanımlar/, /Arama motoru/, /Google ürün kategorisi/, /Satış ayarları/];
  const OZ = { 'Özellikler ve tanımlar': 'Marka, tedarikçi, özel alanlar, kişiselleştirme', 'Arama motoru (SEO)': 'Google başlığı ve açıklaması', 'Google ürün kategorisi': 'Alışveriş reklamları için', 'Satış ayarları': 'Adet sınırı, listelerde gizle' };
  const eski = urunDuzenle;
  window.urunDuzenle = urunDuzenle = async function (slug) {
    await eski(slug);
    const w = document.getElementById('ue'), F = w && w.querySelector('.utF'); if (!F || F.dataset.uk) return; F.dataset.uk = 1;
    const $u = (x) => w.querySelector(x);
    // Sade yardım metinleri
    const ad = $u('#ueAd'); if (ad) { const sp = ad.closest('label').querySelector('.sy'); if (sp) sp.remove(); ad.placeholder = 'Ör. Solucan Gübresi 5 Kg'; }
    // ₺ önekli fiyat alanları
    ['#ueF', '#ueE'].forEach((i) => { const el = $u(i); if (el) { const l = el.closest('label'); const sar = document.createElement('div'); sar.className = 'ukOn'; el.before(sar); sar.appendChild(el); } });
    // Görseller: büyük sürükle-bırak alanı
    const dos = $u('#ueDos'); if (dos) { const gfs = dos.closest('fieldset'), satir = dos.closest('label').parentElement; const dz = document.createElement('div'); dz.className = 'ukDrop'; dz.innerHTML = '<b>Görselleri buraya sürükleyin ya da tıklayıp seçin</b><span>JPG, PNG ya da WebP · en çok 4 MB · ilk görsel kapak olur</span>'; satir.before(dz);
      dz.onclick = () => dos.click(); dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('ust'); }); dz.addEventListener('dragleave', () => dz.classList.remove('ust'));
      dz.addEventListener('drop', (e) => { e.preventDefault(); dz.classList.remove('ust'); if (!e.dataTransfer.files.length) return; const dt = new DataTransfer(); [...e.dataTransfer.files].filter((f) => /^image\//.test(f.type)).forEach((f) => dt.items.add(f)); dos.files = dt.files; dos.dispatchEvent(new Event('change', { bubbles: true })); });
      const lb = dos.closest('label'); if (lb) lb.style.display = 'none'; const ipucu = gfs.querySelector(':scope > .sy'); if (ipucu) ipucu.remove(); const url = $u('#ueUrl'); if (url) url.placeholder = 'ya da görsel bağlantısı yapıştırın'; }
    // Gelişmiş bölümler katlanır
    const kat = [...F.querySelectorAll(':scope > fieldset')].filter((f) => KATLI.some((re) => re.test((f.querySelector('legend') || {}).textContent || '')));
    const ackF = [...F.querySelectorAll(':scope > fieldset')].find((f) => /^Açıklama/.test(((f.querySelector('legend') || {}).textContent || '').trim()));
    if (ackF && kat.length) kat[0].before(ackF);
    // Açıklama: HTML yazmadan biçimlendirme (kalın, ara başlık, madde); istenirse HTML görünümü
    const ta = $u('#ueAck'); if (ta && ackF && !ackF.querySelector('.ukEd')) { const yard = [...ackF.querySelectorAll('.sy')].find((x) => /HTML biçiminde/.test(x.textContent)), onz = $u('#ueOnz');
      ta.insertAdjacentHTML('beforebegin', '<div class="ukAr"><button type="button" data-k="bold" title="Kalın"><b>K</b></button><button type="button" data-k="h3" title="Ara başlık">Başlık</button><button type="button" data-k="p" title="Paragraf">Paragraf</button><button type="button" data-k="ul" title="Madde listesi">• Madde</button><button type="button" data-k="ol" title="Numaralı liste">1. Liste</button><button type="button" data-k="html" class="sag">HTML</button></div><div class="ukEd" contenteditable="true" data-ph="Ürünü anlatın: ne işe yarar, kimin için, nasıl kullanılır…"></div>');
      const ed = ackF.querySelector('.ukEd'), ar = ackF.querySelector('.ukAr'); ed.innerHTML = ta.value || ''; ta.hidden = true; if (yard) yard.hidden = true; if (onz) onz.hidden = true;
      const es = () => { ta.value = ed.innerHTML.replace(/<div><br><\/div>/g, '').trim() === '<br>' ? '' : ed.innerHTML; ta.dispatchEvent(new Event('input', { bubbles: true })); };
      ed.addEventListener('input', es); ed.addEventListener('paste', (e) => { e.preventDefault(); const t = e.clipboardData.getData('text/plain'); document.execCommand('insertText', false, t); });
      ar.onclick = (e) => { const b = e.target.closest('[data-k]'); if (!b) return; e.preventDefault(); const k = b.dataset.k;
        if (k === 'html') { const g = ta.hidden; ta.hidden = !g; ed.hidden = g; if (!g) ed.innerHTML = ta.value; b.classList.toggle('on', g); if (g) ta.value = ed.innerHTML; return; }
        ed.focus(); if (k === 'bold') document.execCommand('bold'); else if (k === 'ul') document.execCommand('insertUnorderedList'); else if (k === 'ol') document.execCommand('insertOrderedList'); else document.execCommand('formatBlock', false, k); es(); };
      ta.addEventListener('change', () => { if (ed.hidden) ed.innerHTML = ta.value; }); }
    if (kat.length) { const ay = document.createElement('div'); ay.className = 'ukGel'; ay.textContent = 'Gelişmiş ayarlar · isteğe bağlı'; kat[0].before(ay);
      kat.forEach((f) => { f.classList.add('ukK'); const lg = f.querySelector('legend'), t = lg.textContent.trim(); if (OZ[t]) lg.insertAdjacentHTML('beforeend', ' <small>' + OZ[t] + '</small>'); lg.tabIndex = 0; lg.setAttribute('role', 'button');
        const ac = () => { f.classList.toggle('ac'); }; lg.addEventListener('click', ac); lg.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ac(); } }); }); }
    // Sol menüden katlı bölüme gidilince aç
    const nav = w.querySelector('.utN'); if (nav) nav.addEventListener('click', (e) => { const a = e.target.closest('[data-b]'); if (!a) return; const f = document.getElementById(a.dataset.b); if (f && f.classList.contains('ukK')) f.classList.add('ac'); }, true);
    // Seçenek görselleri
    const gal = () => [...w.querySelectorAll('#ueGl img')].map((i) => i.currentSrc || i.getAttribute('src')).filter(Boolean);
    let pop = null; const kapat = () => { if (pop) { pop.remove(); pop = null; } };
    const sec = (btn, tr) => { kapat(); const G = gal(); pop = document.createElement('div'); pop.className = 'ukVp';
      pop.innerHTML = G.length ? G.map((g) => `<button type="button" data-g="${esc(g)}" style="background-image:url('${esc(g)}')" class="${tr.dataset.img === g ? 'on' : ''}"></button>`).join('') + '<p>Bu seçenek için görsel seçin. Yeni görsel için önce “Görseller” bölümüne ekleyin.</p>' : '<p>Önce “Görseller” bölümüne görsel ekleyin; sonra seçeneğe atayın.</p>';
      document.body.appendChild(pop); const r = btn.getBoundingClientRect(); pop.style.left = Math.min(innerWidth - 320, r.left) + 'px'; pop.style.top = Math.min(innerHeight - pop.offsetHeight - 10, r.bottom + 6) + 'px';
      pop.onclick = (e) => { const b = e.target.closest('[data-g]'); if (!b) return; tr.dataset.img = b.dataset.g; btn.style.backgroundImage = `url('${b.dataset.g}')`; btn.classList.add('var'); btn.textContent = ''; kapat(); }; };
    document.addEventListener('click', (e) => { if (pop && !pop.contains(e.target) && !e.target.closest('.ukVg')) kapat(); });
    const vgEkle = async (rows, mevcut) => { rows.forEach((tr, i) => { const td = tr.querySelector('td'); if (!td || td.querySelector('.ukVg')) return; const b = document.createElement('button'); b.type = 'button'; b.className = 'ukVg'; b.title = 'Seçenek görseli'; b.textContent = '+';
      const im = mevcut && mevcut[i]; if (im) { b.style.backgroundImage = `url('${im}')`; b.classList.add('var'); b.textContent = ''; }
      td.style.display = 'flex'; td.style.alignItems = 'center'; td.style.gap = '10px'; td.prepend(b); b.onclick = (e) => { e.stopPropagation(); sec(b, tr); }; }); };
    const vr = [...w.querySelectorAll('tr[data-vi]')]; if (vr.length && slug) { try { const u = (await pApi('/products/' + slug)).data; vgEkle(vr, vr.map((tr) => (u.variants[+tr.dataset.vi] || {}).image)); } catch (e) { vgEkle(vr, []); } }
    const vb = $u('#utVb'); if (vb) { vgEkle([...vb.children]); new MutationObserver(() => vgEkle([...vb.children])).observe(vb, { childList: true });
      $u('#ueKaydet').addEventListener('click', () => { [...vb.children].forEach((tr) => { const i = tr.dataset.img; if (i) tr.querySelector('[data-v="ad"]').dataset.img = i; }); }, true); }
  };
})();
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
# Varyantlı yeni üründe seçenek görseli gönderilir
a = "const V = [...$u('#utVb').children].map((tr) => { const g = (k) => tr.querySelector(`[data-v=\"${k}\"]`).value.trim(); return { variant_name: g('ad'), price: +g('f').replace(',', '.'), list_price: g('e') ? +g('e').replace(',', '.') : null, quantity: parseInt(g('s'), 10) || 0, sku: g('sku') }; }).filter((x) => x.variant_name);"
assert s.count(a) == 1
s = s.replace(a, "const V = [...$u('#utVb').children].map((tr) => { const g = (k) => tr.querySelector(`[data-v=\"${k}\"]`).value.trim(); return { variant_name: g('ad'), price: +g('f').replace(',', '.'), list_price: g('e') ? +g('e').replace(',', '.') : null, quantity: parseInt(g('s'), 10) || 0, sku: g('sku'), image: tr.dataset.img || undefined }; }).filter((x) => x.variant_name);", 1)
open(P, 'w', encoding='utf-8').write(s); print('urunkolay ok')
