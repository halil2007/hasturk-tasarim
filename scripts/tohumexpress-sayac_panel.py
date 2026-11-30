# Panel › Kampanyalar › kampanya düzenleyici (SAYAC_PANEL): "Geri sayım sayacı" kartı.
# Sitede kampanya bitişine kadar canlı sayaç: ürün sayfası (kampanya kapsamındaki ürünler), kategori sayfası, sepet, üst şerit.
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'SAYAC_PANEL' in s:
    print('zaten'); raise SystemExit
a = '<input type="datetime-local" id="kdSonT" class="kIn"></div></div>'
assert s.count(a) == 1
KART = '''
   <div class="card kK" id="ks-sayac"><!-- SAYAC_PANEL --><h3>Geri sayım sayacı</h3><label class="kSw"><input type="checkbox" id="kdSy"><span class="kT"></span><span><b>Sitede geri sayım göster</b><small>Kampanya bitişine kadar canlı sayaç; bitiş tarihi gerekir</small></span></label>
    <div class="kAlt" data-sw="kdSy"><div class="f" style="margin-top:4px">Nerede görünsün?</div><div class="kSec4" id="kdSyY" style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:10px">
     <label class="kCb"><input type="checkbox" value="urun" checked> Ürün sayfası <small class="kN">(kampanyadaki ürünler)</small></label><label class="kCb"><input type="checkbox" value="kategori"> Kategori sayfası</label><label class="kCb"><input type="checkbox" value="sepet" checked> Sepet</label><label class="kCb"><input type="checkbox" value="serit"> Sitenin üstünde şerit</label></div>
     <div class="two"><label class="f">Metin<input id="kdSyM" class="kIn" maxlength="90" placeholder="Kampanyanın bitmesine"></label><label class="f">Görünüm<select id="kdSyG" class="kIn"><option value="kutu">Renkli kutu</option><option value="sade">Sade (yalnız yazı)</option></select></label></div>
     <div class="two"><label class="f">Zemin rengi<input type="color" id="kdSyA" value="#b42318"></label><label class="f">Yazı rengi<input type="color" id="kdSyR" value="#ffffff"></label></div>
     <div class="f">Önizleme</div><div id="kdSyO"></div></div></div>'''
s = s.replace(a, a + KART, 1)
a = "sw('kdTS', c.bitis); $e('kdSonT').value = yerel(c.bitis);"
assert s.count(a) == 1
s = s.replace(a, a + " if (window.saySet) saySet(c.sayac);", 1)
a = "bitis: on('kdTS') && $e('kdSonT').value ? new Date($e('kdSonT').value).toISOString() : null }; };"
assert s.count(a) == 1
s = s.replace(a, "bitis: on('kdTS') && $e('kdSonT').value ? new Date($e('kdSonT').value).toISOString() : null, sayac: window.sayGet ? sayGet() : undefined }; };", 1)
JS = r"""
// ---------- SAYAC_PANEL ----------
(function () {
  const $e = (x) => document.getElementById(x); if (!$e('kdSy')) return;
  const on = () => { const a = $e('kdSyA').value, r = $e('kdSyR').value, sade = $e('kdSyG').value === 'sade', b = $e('kdSonT').value ? new Date($e('kdSonT').value) : null;
    let t = '— gün —:—:—'; if (b) { const k = Math.max(0, b - Date.now()), g = Math.floor(k / 864e5), p = (n) => String(n).padStart(2, '0'); t = (g ? g + ' gün ' : '') + p(Math.floor(k / 36e5) % 24) + ':' + p(Math.floor(k / 6e4) % 60) + ':' + p(Math.floor(k / 1e3) % 60); }
    $e('kdSyO').innerHTML = `<div style="display:flex;gap:10px;align-items:center;justify-content:${sade ? 'flex-start' : 'center'};border-radius:12px;padding:10px 14px;font-weight:700;font-size:14px;background:${sade ? 'transparent' : a};color:${sade ? a : r}"><span>${esc($e('kdSyM').value || 'Kampanyanın bitmesine')}</span><span style="font-variant-numeric:tabular-nums;font-size:16px;background:${sade ? 'rgba(0,0,0,.06)' : 'rgba(255,255,255,.18)'};padding:3px 10px;border-radius:8px">${t}</span></div>${!b ? '<small class="kN" style="color:var(--red)">Bitiş tarihi ekleyin; sayaç bitişe göre işler.</small>' : ''}`; };
  window.saySet = (y) => { y = y || {}; $e('kdSy').checked = !!y.aktif; $e('kdSy').dispatchEvent(new Event('change', { bubbles: true })); $e('kdSyM').value = y.metin || ''; $e('kdSyG').value = y.gorunum || 'kutu'; $e('kdSyA').value = y.arka || '#b42318'; $e('kdSyR').value = y.renk || '#ffffff';
    const Y = y.yerler || ['urun', 'sepet']; $e('kdSyY').querySelectorAll('input').forEach((i) => { i.checked = Y.includes(i.value); }); on(); };
  window.sayGet = () => ({ aktif: $e('kdSy').checked, yerler: [...$e('kdSyY').querySelectorAll('input:checked')].map((i) => i.value), metin: $e('kdSyM').value.trim(), gorunum: $e('kdSyG').value, arka: $e('kdSyA').value, renk: $e('kdSyR').value });
  ['kdSyM', 'kdSyG', 'kdSyA', 'kdSyR', 'kdSonT', 'kdSy'].forEach((x) => $e(x).addEventListener('input', on)); ['kdSyG', 'kdSonT'].forEach((x) => $e(x).addEventListener('change', on)); setInterval(() => { if ($e('kdSy').checked && document.querySelector('#ks-sayac').offsetParent) on(); }, 1000); on();
})();
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w', encoding='utf-8').write(s); print('sayac ok')
