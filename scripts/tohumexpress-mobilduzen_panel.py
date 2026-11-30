# Mobil düzen ve gezinme (MOBILDUZEN_PANEL):
#  • Telefonda uygulama/düzenleme sayfalarının üst kartı (k2Ust) yapışkan değil, sade tek blok: içeriğin üstüne binmez, üstte boşluk kalmaz
#  • Ürün düzenleyicideki bölüm başlıkları (fieldset legend) Safari'de çerçeve üstüne taşmasın: başlık normal öğe gibi kutunun içinde
#  • Uygulamalar artık kendi adresinde (#uygulamalar): uygulama sayfasından geri (ok ya da tarayıcı geri) Uygulamalar'a döner
#  • Seçim kartları (kSec4.iki) telefonda yan yana; bayi seviye satırları telefonda düzenli
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'MOBILDUZEN_PANEL' in s:
    print('zaten'); raise SystemExit
CSS = """<style>/* MOBILDUZEN_PANEL */
#ue fieldset>legend{float:left;width:100%;box-sizing:border-box;padding:0;margin:0 0 4px}
#ue fieldset>legend+*{clear:both}
#ue fieldset.ukK>legend{padding:16px;margin:0}
#ue fieldset.ukK.ac>legend{margin:0 -16px 6px;width:calc(100% + 32px)}
#ue fieldset.ukK:not(.ac){padding:0}
@media (min-width:701px){#ue fieldset.ukK>legend{padding:18px 24px}#ue fieldset.ukK.ac>legend{margin:0 -24px 6px;width:calc(100% + 48px)}}
@media (max-width:700px){
 .k2Ust{position:static!important;flex-wrap:wrap;gap:8px 10px;padding:10px 12px;margin-bottom:12px}
 .k2Ust .y{flex:1 1 0;min-width:0;font-size:14.5px}
 .k2Ust .sg{flex:1 1 100%;display:flex;justify-content:flex-end;align-items:center;gap:10px}
 .k2Ust .sg .btn{height:40px;padding:0 18px}
 .kSec4.iki{grid-template-columns:1fr 1fr!important}
 .kSec4.iki button{padding:10px 8px;min-height:0}
 .bySvR{grid-template-columns:1fr 1fr!important}.bySvR>label:first-child{grid-column:1/-1}.bySvR .sS{grid-column:1/-1;height:40px}
 .u2Tab{flex-wrap:nowrap;overflow-x:auto;padding-bottom:4px}.u2Tab button{flex:none}
 .sqAl .kSec4 button{font-size:12.5px;padding:9px 4px}
}
</style></head>"""
s = s.replace('</head>', CSS, 1)
JS = r"""
// ---------- MOBILDUZEN_PANEL: Uygulamalar adresi ve geri dönüş ----------
(function () {
  const UYG = ['oyun', 'dropshipping', 'stok-tahmini', 'on-siparis', 'soru-cevap', 'davet', 'bayi', 'baski', 'moda', 'urunbul'];
  const ac = () => { if (location.hash !== '#uygulamalar') return; const s = document.getElementById('v-ayarlar'); if (!s) return;
    document.querySelectorAll('.views > section').forEach((x) => x.classList.toggle('on', x === s)); document.querySelectorAll('#nav a').forEach((a) => a.classList.toggle('on', a.dataset.v === 'ayarlar'));
    const t = document.getElementById('pTitle'); if (t) t.textContent = 'Uygulamalar'; const b = document.querySelector('#ayAna [data-ay="uygulamalar"]'); if (b) { b.dataset.uyg = '1'; b.click(); } };
  // Ayarlar ana sayfasındaki "Uygulamalar" kartı adres değiştirsin (geri tuşu çalışsın)
  document.addEventListener('click', (e) => { if (location.hash === '#uygulamalar' && e.target.closest('#v-ayarlar > .ayGeri')) { location.hash = '#ayarlar'; return; } const b = e.target.closest('#ayAna [data-ay="uygulamalar"]'); if (!b) return; if (b.dataset.uyg) { delete b.dataset.uyg; return; } if (location.hash !== '#uygulamalar') { e.preventDefault(); e.stopImmediatePropagation(); location.hash = '#uygulamalar'; } }, true);
  const eskiAc = window.ayAc; window.ayAc = (k) => { if (k === 'uygulamalar') { if (location.hash === '#uygulamalar') ac(); else location.hash = '#uygulamalar'; return; } eskiAc && eskiAc(k); };
  // Uygulama sayfalarındaki geri oku Uygulamalar'a döner
  const geri = () => UYG.forEach((v) => { const a = document.querySelector('#v-' + v + ' .k2Ust .g'); if (a) a.setAttribute('href', '#uygulamalar'); });
  addEventListener('hashchange', () => setTimeout(() => { ac(); geri(); }, 0));
  const ilk = () => setTimeout(() => { ac(); geri(); }, 300); if (document.readyState === 'loading') addEventListener('DOMContentLoaded', ilk); else ilk();
})();
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w', encoding='utf-8').write(s); print('mobilduzen ok')
