# Tasarım yenileme (TASARIM68_PANEL): Uygulamalar kartları, Kategoriler satırları, Analizler (boş kart, tutar kırılması),
# Oyun ödül satırları, Excel ile aktar kartları, Müşteri grupları, Ödeme ayarları (yanlış/işlevsiz örnek alanlar kaldırıldı).
import re
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'TASARIM68_PANEL' in s:
    print('zaten'); raise SystemExit

# Ödeme › Ödeme yöntemleri: işlevsiz Sanal POS (iyzico…) / Taksit seçimleri yerine gerçek durum
a = '<div class="two"><label class="f">Sanal POS<select><option>iyzico</option><option>PayTR</option><option>Param</option><option>Banka sanal POS</option></select></label><label class="f">Taksit<select><option>Tek çekim + 3 + 6</option><option>Yalnız tek çekim</option><option>Tek çekim + 3 + 6 + 9</option></select></label></div>'
assert s.count(a) == 1
s = s.replace(a, '<p class="odNot">Kartla ödemeler Ziraat Katılım sanal POS ile <b>tek çekim</b> alınır; taksit uygulanmaz. Kart iadeleri bankanın sanal POS ekranından yapılır.</p>', 1)
# Havale hesapları: işlevsiz Düzenle / Hesap ekle / iptal ve indirim seçimleri
i = s.index('<h3>Havale / EFT hesapları</h3>'); j = s.index('</div></div><div class="ay-p" id="ay-vergi"', i)
blok = s[i:j]
b2 = blok.replace('<a class="act gh">Düzenle</a>', '')
b2 = re.sub(r'<button class="btn" style="margin-top:10px">\+ Hesap ekle</button>', '', b2)
b2 = re.sub(r'<div class="two" style="margin-top:12px"><label class="f">Ödenmeyen havale siparişi.*$', '<p class="odNot">Bu hesap ödeme sayfasında, sipariş e-postasında ve SMS’te müşteriye gösterilir. Ödenmeyen havale siparişlerinin hatırlatma ve otomatik iptali <a href="#" onclick="ayAc(\'oto\');return false">Otomasyonlar</a> bölümündedir.</p>', b2, flags=re.S)
b2 = re.sub(r'<td>—</td>(\s*<td style="font-family)', r'<td>Ziraat Katılım</td>\1', b2)
assert b2 != blok
s = s[:i] + b2 + s[j:]

CSS = """<style>/* TASARIM68_PANEL */
.odNot{margin:12px 0 0;padding:10px 12px;border-radius:10px;background:#f8fafc;color:#334155;font-size:13.5px;line-height:1.5}
.odNot a{color:var(--g);font-weight:600}
/* Uygulamalar: eşit yükseklik, alt satır dipte, rozet başlıkla aynı satırda */
.uyK{grid-template-rows:auto 1fr auto;align-content:start}
.uyK h4{display:flex;align-items:center;gap:8px;flex-wrap:wrap;line-height:1.3}
.uyK h4 .k2D{margin:0;vertical-align:0;font-size:11.5px;line-height:18px;padding:0 8px;border-radius:999px;white-space:nowrap}
.uyK ul{align-self:start}
.uyK>.a{align-self:end;min-height:48px}
/* Kategoriler: işlem düğmeleri tek satırda */
#v-kategoriler .row span[style*="flex-wrap"]{flex-wrap:nowrap!important}
#v-kategoriler .row .btn{white-space:nowrap}
/* Analizler: tutarlar bölünmesin, boş kart gizlensin */
#v-analiz td.num,#v-analiz th.num{white-space:nowrap}
#v-analiz>.card:not(:has(>:not(.hd))){display:none}
/* Oyun ödülleri: olasılık yüzdesi giriş kutusunun yanında */
.oyS>span{display:flex;align-items:center;gap:6px;min-width:0}
.oyS>span input{flex:1 1 auto}
.oyS .yz{display:inline-block;flex:none;min-width:34px;text-align:left;font-weight:600}
/* Excel ile aktar: adım kartları */
#v-urun-excel>.grid>.card{display:flex;flex-direction:column;gap:10px;padding:18px}
#v-urun-excel>.grid>.card h3{display:flex;align-items:center;gap:10px;font-size:15px}
#v-urun-excel>.grid>.card h3 .xlN{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;background:#eef4ff;color:#1d4ed8;font-size:13px;font-weight:700;flex:none}
#v-urun-excel>.grid>.card .xlA{margin:0;color:var(--muted);font-size:13px;line-height:1.5;flex:1}
#v-urun-excel>.grid>.card>.btn,#v-urun-excel>.grid>.card>label.btn{align-self:flex-start}
/* Müşteri grupları */
#mgL{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px}
.mgK{display:grid;gap:2px;transition:border-color .15s,box-shadow .15s}
.mgK:hover{box-shadow:0 2px 10px rgba(15,23,42,.06)}
.mgK .n{margin:8px 0 0;line-height:1}
.mgK::after{content:'Düzenle ›';font-size:12.5px;color:var(--g);font-weight:600;margin-top:10px}
@media (max-width:1000px){.oyS:not([data-i]){display:none!important}.oyS[data-i]{grid-template-columns:minmax(0,1fr) minmax(0,1fr) 52px 28px!important}.oyS[data-i]>[data-k=etiket]{grid-column:1/-1}.oyS[data-i]>[data-k=tur]{grid-column:1/3}.oyS[data-i]>[data-k=deger]{grid-column:3/5}.oyS[data-i]>span{grid-column:1/3}.oyS[data-i]>[data-k=renk]{grid-column:3/4}.oyS[data-i]>.x{grid-column:4/5}}
@media (max-width:700px){#v-kategoriler .row span[style*="flex-wrap"]{flex-wrap:wrap!important}}
</style></head>"""
s = s.replace('</head>', CSS, 1)

JS = r"""
// ---------- TASARIM68_PANEL ----------
(function () {
  const ACK = { xlSab: 'Boş şablonu indirin. Her satır bir ürün ya da bir seçenektir; sütun açıklamaları dosyanın içindedir.', xlDis: 'Tüm ürünleri seçenekleri, fiyat ve stoklarıyla indirin; düzenleyip geri yükleyebilirsiniz.', xlDos: 'Doldurduğunuz dosyayı seçin. Önce değişikliklerin önizlemesi gösterilir, onaylayınca uygulanır.' };
  const xl = () => { const v = document.getElementById('v-urun-excel'); if (!v || v.dataset.t68) return; v.dataset.t68 = 1;
    v.querySelectorAll(':scope>.grid>.card').forEach((k, n) => { const h = k.querySelector('h3'), y = h && h.querySelector('.yrd'); if (!h) return;
      const t = (h.firstChild && h.firstChild.textContent || '').replace(/^\d+\.\s*/, ''); h.firstChild.textContent = t; h.insertAdjacentHTML('afterbegin', '<span class="xlN">' + (n + 1) + '</span>'); if (y) y.remove();
      const id = (k.querySelector('#xlSab,#xlDis,#xlDos') || {}).id; if (ACK[id]) h.insertAdjacentHTML('afterend', '<p class="xlA">' + ACK[id] + '</p>'); }); };
  const dene = () => { xl(); }; if (document.readyState === 'loading') addEventListener('DOMContentLoaded', () => setTimeout(dene, 400)); else setTimeout(dene, 400);
  addEventListener('hashchange', () => setTimeout(dene, 300));
})();
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w', encoding='utf-8').write(s); print('tasarim68 ok')
