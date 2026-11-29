# Panel › Ayarlar › Analiz ve izleme kodları: örnek "Kodlar" kartı yerine gerçek "Arama motorları" kartı (SEO_PANEL)
# Doğrulama etiketleri (Google, Bing, Yandex) ve IndexNow bildirimleri.
import re
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P).read()
if 'SEO_PANEL' in s:
    print('zaten'); raise SystemExit
i = s.find('<h3>Kodlar</h3>'); a = s.rfind('<div class="card"', 0, i); e = s.find('</div><div class="ay-p" id="ay-bildirim"', i)
assert i > 0 and a > 0 and e > 0
KART = """<div class="card" style="margin-bottom:14px" id="seoKart"><!-- SEO_PANEL --><div class="hd"><div><h3>Arama motorları <small>site doğrulama ve anında dizine ekleme</small></h3></div></div>
 <p style="margin:0 0 10px;font-size:13.5px;color:var(--muted)">Google Search Console, Bing Webmaster Tools ve Yandex Webmaster'da siteyi eklerken "HTML etiketi" doğrulamasını seçin; verilen etiketi ya da yalnız <code>content</code> değerini buraya yapıştırın. Etiket ana sayfaya kendiliğinden eklenir, sonra ilgili panelde "Doğrula"ya basın.</p>
 <div class="two"><label class="f">Google Search Console<input id="dgGoogle" placeholder='&lt;meta name="google-site-verification" …&gt;'></label><label class="f">Bing Webmaster Tools<input id="dgBing" placeholder='&lt;meta name="msvalidate.01" …&gt;'></label><label class="f">Yandex Webmaster<input id="dgYandex" placeholder='&lt;meta name="yandex-verification" …&gt;'></label></div>
 <div style="display:flex;gap:8px;align-items:center;margin-top:6px"><button class="btn pri" id="dgKaydet">Etiketleri kaydet</button><span id="dgMsj" style="font-size:13.5px"></span></div>
 <div style="border-top:1px solid var(--line);margin-top:16px;padding-top:14px"><b style="font-size:14px">IndexNow (Bing, Yandex ve diğerleri)</b>
  <p style="margin:6px 0 10px;font-size:13.5px;color:var(--muted)">Bir ürün güncellendiğinde ya da blog yazısı yayınlandığında o sayfa arama motorlarına kendiliğinden bildirilir. Google bu sistemi kullanmaz; Google site haritasını (<code>/sitemap.xml</code>) okur.</p>
  <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><button class="btn" id="ixTumu">Tüm siteyi şimdi bildir</button><span id="ixMsj" style="font-size:13.5px"></span></div>
  <div id="ixGunluk" style="margin-top:10px;font-size:13px;color:var(--muted)"></div></div>
</div>"""
s = s[:a] + KART + s[e:]
JS = r"""
// ---------- SEO_PANEL ----------
(function () {
  const $s = (x) => document.getElementById(x); if (!$s('seoKart')) return;
  sipApi('/seo/dogrulama', 'GET').then((d) => { $s('dgGoogle').value = d.google || ''; $s('dgBing').value = d.bing || ''; $s('dgYandex').value = d.yandex || ''; }).catch(() => {});
  $s('dgKaydet').onclick = async () => { try { const d = await sipApi('/seo/dogrulama', 'PUT', { google: $s('dgGoogle').value, bing: $s('dgBing').value, yandex: $s('dgYandex').value }); $s('dgGoogle').value = d.google || ''; $s('dgBing').value = d.bing || ''; $s('dgYandex').value = d.yandex || ''; $s('dgMsj').innerHTML = '<span style="color:var(--g)">✓ Kaydedildi; ana sayfada yayında</span>'; } catch (e) { $s('dgMsj').innerHTML = '<span style="color:var(--red)">' + esc(e.message) + '</span>'; } };
  const gun = () => sipApi('/seo/indexnow', 'GET').then((d) => { $s('ixGunluk').innerHTML = (d.gunluk || []).slice(0, 8).map((g) => `${esc(new Date(g.t).toLocaleString('tr-TR'))} · ${esc(g.neden)} · ${g.adet} sayfa · ${g.durum < 300 ? '<span style="color:var(--g)">iletildi</span>' : '<span style="color:var(--red)">yanıt ' + g.durum + '</span>'}`).join('<br>') || 'Henüz bildirim yok.'; }).catch(() => {});
  gun();
  $s('ixTumu').onclick = async () => { $s('ixTumu').disabled = true; $s('ixMsj').textContent = 'Gönderiliyor…'; try { const d = await sipApi('/seo/indexnow/tumu', 'POST'); $s('ixMsj').innerHTML = `<span style="color:var(--g)">✓ ${d.gonderilen} sayfa bildirildi</span>`; } catch (e) { $s('ixMsj').innerHTML = '<span style="color:var(--red)">' + esc(e.message) + '</span>'; } $s('ixTumu').disabled = false; gun(); };
})();
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w').write(s); print('seo panel ok')
