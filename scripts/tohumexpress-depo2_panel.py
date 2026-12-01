# Depolar sayfası sadeleştirme (DEPO2_PANEL): açıklama başlıktaki "?" düğmesinde; depo kartları düzenli (simge, ad, kod, konum, öncelik,
# stok/çeşit/değer şeridi, durum rozetleri); ilk kullanımda kısa yol gösterici (kapatılabilir).
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'DEPO2_PANEL' in s:
    print('zaten'); raise SystemExit
def r(a, b):
    global s
    assert s.count(a) == 1, a[:80]
    s = s.replace(a, b)
i = s.index('<section id="v-depolar">'); a = s.index('<p class="pzNot">Ürünlerinizi farklı adreslerdeki', i); b = s.index('</p>', a) + 4
yard = s[a + len('<p class="pzNot">'):b - 4]
s = s[:a] + '<div id="dpRehber"></div>' + s[b:]
r('<section id="v-depolar"><!-- DEPO_PANEL -->', '<section id="v-depolar" data-yardim="' + ('<p>' + yard + '</p>').replace('"', '&quot;') + '"><!-- DEPO_PANEL --><!-- DEPO2_PANEL -->')
# kart şablonu
i = s.index("  const kartlar = () => { $e('dpK').innerHTML = DP.map((d) =>"); j = s.index("\n  const matris = async () =>", i)
s = s[:i] + r"""  const DPIK = { ana: '<path d="M3 21V9l9-6 9 6v12"/><path d="M9 21v-6h6v6"/>', magaza: '<path d="M4 7h16l-1 4H5zM5 11v10h14V11M9 21v-5h6v5"/>', sube: '<path d="M4 21V8l8-5 8 5v13"/><path d="M9 12h6M9 16h6"/>', sanal: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8M12 17v4"/>' };
  const kartlar = () => { $e('dpK').innerHTML = DP.map((d) => `<button type="button" class="dpC2${d.aktif === false ? ' pas' : ''}" data-d="${esc(d.id)}">
    <div class="ust"><span class="ik"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${DPIK[d.tur] || DPIK.ana}</svg></span>
      <span class="ad"><b>${esc(d.ad)}</b><small>${esc(d.tur_ad)}${d.il ? ' · ' + esc([d.ilce, d.il].filter(Boolean).join(', ')) : ''}</small></span>${d.kod ? `<span class="kod">${esc(d.kod)}</span>` : ''}</div>
    <div class="say"><div><b>${sayi(d.adet)}</b><small>adet stok</small></div><div><b>${sayi(d.cesit)}</b><small>çeşit</small></div><div><b>${tlx(d.deger).replace(',00', '')}</b><small>satış değeri</small></div></div>
    <div class="alt"><span class="r ${d.aktif === false ? 'no' : 'ok'}">${d.aktif === false ? 'Pasif' : 'Aktif'}</span><span class="r ${d.satis === false ? '' : 'ok'}">${d.satis === false ? 'Satışa kapalı' : 'Satışa açık'}</span><span class="on">${d.oncelik ? d.oncelik + '. sevk önceliği' : ''}</span></div></button>`).join('') + `<button type="button" class="dpC2 yeni" id="dpYeni2"><span>+</span><b>Depo ekle</b><small>Mağaza, şube ya da ikinci bir depo</small></button>`;
    rehber(); };
  const rehber = () => { const el = $e('dpRehber'); if (!el) return; let kapali = false; try { kapali = localStorage.getItem('teDpRehber') === '1'; } catch (e) {}
    if (kapali || DP.length > 1) { el.innerHTML = ''; return; }
    el.innerHTML = `<div class="dpRh"><div><b>Depo sistemi hazır</b><p>Tüm stoğunuz şu an <b>Ana depo</b>da. Başka bir adreste de ürün tutuyorsanız:</p><ol><li><b>Depo ekleyin</b> (adres, telefon, sevk önceliği)</li><li>Ürünleri <b>transferle</b> yeni depoya taşıyın</li><li>Siparişler öncelik sırasına göre depolardan otomatik düşer</li></ol></div><div class="b"><button type="button" class="btn pri" id="dpRhE">+ Depo ekle</button><button type="button" class="btn" id="dpRhK">Anladım</button></div></div>`;
    $e('dpRhE').onclick = () => $e('dpYeni').click(); $e('dpRhK').onclick = () => { try { localStorage.setItem('teDpRehber', '1'); } catch (e) {} el.innerHTML = ''; }; };
  document.addEventListener('click', (e) => { if (e.target.closest('#dpYeni2')) { e.stopPropagation(); $e('dpYeni').click(); } }, true);""" + s[j:]
CSS = """<style>/* DEPO2_PANEL */
.dpK{display:grid!important;grid-template-columns:repeat(auto-fill,minmax(290px,1fr))!important;gap:14px!important}
.dpC2{background:#fff;border:1px solid var(--line);border-radius:16px;padding:16px;display:grid;gap:14px;cursor:pointer;text-align:left;font:inherit;color:inherit;transition:border-color .15s,box-shadow .15s}
.dpC2:hover{border-color:#94a3b8;box-shadow:0 6px 18px -12px rgba(15,23,42,.35)}.dpC2.pas{opacity:.65}
.dpC2 .ust{display:flex;gap:12px;align-items:center}.dpC2 .ik{width:42px;height:42px;border-radius:12px;background:#eef2ff;color:#3730a3;display:grid;place-items:center;flex:none}.dpC2 .ik svg{width:22px;height:22px}
.dpC2 .ad{display:grid;gap:2px;min-width:0;flex:1}.dpC2 .ad b{font-size:16px;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.dpC2 .ad small{color:var(--muted);font-size:12.5px}
.dpC2 .kod{font-size:11.5px;font-weight:700;letter-spacing:.04em;color:#475569;background:#f1f5f9;border-radius:6px;padding:3px 7px;flex:none}
.dpC2 .say{display:grid;grid-template-columns:1fr 1fr 1.3fr;border:1px solid var(--line);border-radius:12px;overflow:hidden}.dpC2 .say div{padding:10px 12px;display:grid;gap:2px}.dpC2 .say div+div{border-left:1px solid var(--line)}
.dpC2 .say b{font-size:17px;font-variant-numeric:tabular-nums;white-space:nowrap}.dpC2 .say small{color:var(--muted);font-size:11.5px}
.dpC2 .alt{display:flex;gap:6px;align-items:center;flex-wrap:wrap}.dpC2 .r{font-size:11.5px;font-weight:700;border-radius:999px;padding:3px 9px;background:#f1f5f9;color:#475569}.dpC2 .r.ok{background:#dcfce7;color:#166534}.dpC2 .r.no{background:#fee2e2;color:#991b1b}.dpC2 .on{margin-left:auto;font-size:12px;color:var(--muted)}
.dpC2.yeni{border-style:dashed;place-items:center;align-content:center;text-align:center;gap:4px;min-height:170px;color:#1d4ed8}.dpC2.yeni span{font-size:28px;line-height:1}.dpC2.yeni small{color:var(--muted);font-size:12.5px}
.dpRh{display:flex;gap:16px;justify-content:space-between;align-items:center;flex-wrap:wrap;background:#f8fafc;border:1px solid var(--line);border-radius:16px;padding:16px 18px;margin:0 0 14px}
.dpRh p{margin:4px 0 6px;color:#475569;font-size:14px}.dpRh ol{margin:0;padding-left:20px;color:#334155;font-size:14px;line-height:1.7}.dpRh .b{display:flex;gap:8px}
#dpLis>.top .r{display:none}@media (max-width:700px){.dpC2.yeni{min-height:96px}.dpC2 .say b{font-size:15px}.dpRh .b{width:100%}.dpRh .b .btn{flex:1;justify-content:center}}
</style></head>"""
s = s.replace('</head>', CSS, 1)
open(P, 'w', encoding='utf-8').write(s); print('depo2 ok')
