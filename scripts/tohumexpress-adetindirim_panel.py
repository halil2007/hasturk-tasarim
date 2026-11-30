# Kampanyalar › Adede göre indirim (ADETIND_PANEL): yeni indirim türü "Adede göre" — aynı üründen ya da kapsamdaki ürünlerden
# toplam adet kademesine göre % ya da adet başı TL indirim (ör. 10+ adet %5, 25+ adet %8). Hesap kampanya.js (tur:'adet').
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'ADETIND_PANEL' in s:
    print('zaten'); raise SystemExit
R = [
 ('<button type="button" data-v="hediye"><i>🛍</i>Hediye ürün</button></div></div>',
  '<button type="button" data-v="hediye"><i>🛍</i>Hediye ürün</button><button type="button" data-v="adet"><i>×n</i>Adede göre</button></div></div>'),
 ('<small class="kN">Uygun ürünler pahalıdan ucuza sıralanır; her X+Y adetlik grupta en ucuz Y adede indirim uygulanır.</small></div>',
  '<small class="kN">Uygun ürünler pahalıdan ucuza sıralanır; her X+Y adetlik grupta en ucuz Y adede indirim uygulanır.</small></div>\n'
  '     <div id="kdAdet" hidden><p class="kN" style="margin:0 0 10px">Müşteri belirlediğiniz adede ulaşınca o kademenin indirimi uygulanır. Örnek: 10 adet ve üzeri %5, 25 adet ve üzeri %8.</p>'
  '<div class="adSat"><span>Adet nasıl sayılsın?</span><div class="kSec4 iki" id="kdAdHes"><button type="button" data-v="urun"><i>1</i>Aynı üründen</button><button type="button" data-v="toplam"><i>Σ</i>Kapsamdaki toplam</button></div></div>'
  '<div class="adSat"><span>İndirim nasıl uygulansın?</span><div class="kSec4 iki" id="kdAdDeg"><button type="button" data-v="yuzde"><i>%</i>Yüzde</button><button type="button" data-v="tutar"><i>₺</i>Adet başına TL</button></div></div>'
  '<div id="kdAdKad"></div><button type="button" class="btn" id="kdAdEkle">+ Kademe ekle</button><small class="kN" id="kdAdOrnek" style="display:block;margin-top:8px"></small></div>'),
 ("$e('kdKatliSec').hidden = t === 'xaly';", "$e('kdKatliSec').hidden = t === 'xaly' || t === 'adet'; $e('kdAdet').hidden = t !== 'adet';"),
 ("$e('kdTek').hidden = t === 'xaly' || kt === 'katli'; $e('kdKatli').hidden = t === 'xaly' || kt !== 'katli';",
  "$e('kdTek').hidden = t === 'xaly' || t === 'adet' || kt === 'katli'; $e('kdKatli').hidden = t === 'xaly' || t === 'adet' || kt !== 'katli';"),
 ("val('kdXOr', x.oran); sw('kdEkKargo', c.ekKargo);", "val('kdXOr', x.oran); window.adetSet && adetSet(c.adet); sw('kdEkKargo', c.ekKargo);"),
 ("xaly: { al: n('kdAl') || 1, kazan: n('kdKz') || 1, oran: n('kdXOr') || 100 },", "xaly: { al: n('kdAl') || 1, kazan: n('kdKz') || 1, oran: n('kdXOr') || 100 }, adet: t === 'adet' && window.adetGet ? adetGet() : undefined,"),
 ("c.tur === 'xaly' ? `${(c.xaly || {}).al || 1} al ${(c.xaly || {}).kazan || 1} kazan` :",
  "c.tur === 'xaly' ? `${(c.xaly || {}).al || 1} al ${(c.xaly || {}).kazan || 1} kazan` : c.tur === 'adet' ? 'Adede göre indirim' :"),
]
for a, b in R:
    assert s.count(a) == 1, a[:60]
    s = s.replace(a, b, 1)
CSS = """<style>/* ADETIND_PANEL */
#kdAdet .adSat{display:grid;gap:6px;margin-bottom:12px}
#kdAdet .adSat>span{font-size:13px;font-weight:600;color:var(--muted)}
#kdAdKad .kBas{grid-template-columns:minmax(0,1fr) minmax(0,1fr) auto}
</style></head>"""
s = s.replace('</head>', CSS, 1)
JS = r"""
// ---------- ADETIND_PANEL ----------
(function () {
  const $e = (x) => document.getElementById(x); if (!$e('kdAdet')) return;
  const secA = (g, v) => { $e(g).dataset.v = v; $e(g).querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.v === v)); ornek(); };
  ['kdAdHes', 'kdAdDeg'].forEach((g) => $e(g).addEventListener('click', (e) => { const b = e.target.closest('button[data-v]'); if (b) secA(g, b.dataset.v); }));
  const satir = (k) => `<div class="kBas"><label class="f" style="margin:0">En az adet<input class="aA" inputmode="numeric" value="${k.adet ?? ''}" placeholder="10"></label><label class="f" style="margin:0"><span class="aL">İndirim</span><input class="aD" inputmode="decimal" value="${k.deger ?? ''}" placeholder="5"></label><button type="button" class="btn bS">Sil</button></div>`;
  const kad = () => [...$e('kdAdKad').querySelectorAll('.kBas')].map((r) => ({ adet: r.querySelector('.aA').value.trim(), deger: r.querySelector('.aD').value.trim().replace(',', '.') })).filter((k) => k.adet !== '' || k.deger !== '');
  const ciz = (L) => { $e('kdAdKad').innerHTML = (L && L.length ? L : [{}]).map(satir).join(''); ornek(); };
  const ornek = () => { const d = $e('kdAdDeg').dataset.v === 'tutar', h = $e('kdAdHes').dataset.v === 'toplam';
    $e('kdAdKad').querySelectorAll('.aL').forEach((l) => { l.textContent = d ? 'Adet başına indirim (TL)' : 'İndirim (%)'; });
    const L = kad().filter((k) => +k.adet > 0 && +k.deger > 0).sort((a, b) => a.adet - b.adet);
    $e('kdAdOrnek').textContent = L.length ? (h ? 'Kapsamdaki ürünlerden toplam ' : 'Aynı üründen ') + L.map((k) => k.adet + '+ adette ' + (d ? k.deger + ' TL/adet' : '%' + k.deger)).join(', ') + ' indirim.' : ''; };
  $e('kdAdKad').addEventListener('input', ornek);
  $e('kdAdKad').addEventListener('click', (e) => { if (e.target.closest('.bS')) { e.target.closest('.kBas').remove(); if (!$e('kdAdKad').children.length) ciz([]); ornek(); } });
  $e('kdAdEkle').onclick = () => { $e('kdAdKad').insertAdjacentHTML('beforeend', satir({})); ornek(); };
  window.adetSet = (a) => { a = a || {}; secA('kdAdHes', a.hesap || 'urun'); secA('kdAdDeg', a.deger || 'yuzde'); ciz(a.kademeler || []); };
  window.adetGet = () => ({ hesap: $e('kdAdHes').dataset.v || 'urun', deger: $e('kdAdDeg').dataset.v || 'yuzde', kademeler: kad() });
  adetSet(null);
})();
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w', encoding='utf-8').write(s); print('adetindirim ok')
