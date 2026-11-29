# Panel: Siparişler › Terk edilen sepetler (gerçek veri, /api/v1/abandoned-carts) ve "Bildirimler ve otomasyonlar"
# sayfasının gerçek ayar özetine çevrilip Ayarlar altına alınması (TERK_PANEL).
import re
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'TERK_PANEL' in s:
    print('zaten'); raise SystemExit
a = '<a href="#manuel" data-v="manuel" class="sub">Manuel sipariş</a>'
assert s.count(a) == 1
s = s.replace(a, a + '<a href="#terk" data-v="terk" class="sub">Terk edilen sepetler</a>', 1)
a = "manuel: 'Manuel sipariş',"
assert s.count(a) == 1
s = s.replace(a, a + " terk: 'Terk edilen sepetler',", 1)

TERK = """<section id="v-terk"><!-- TERK_PANEL -->
   <div class="top"><h1>Terk edilen sepetler</h1><div class="r"><button class="btn" onclick="terkYukle()">Yenile</button></div></div>
   <p style="margin:-4px 0 14px;color:var(--muted);font-size:13.5px">Ödeme sayfasında e-posta adresini yazıp 30 dakika içinde siparişi tamamlamayan müşterilerin sepetleri. Sonradan sipariş verirse sepet "Kurtarıldı" olur.</p>
   <div class="kpi4" id="tkOzet"></div>
   <div class="tabs" id="tkSek" style="margin:14px 0 10px"></div>
   <div class="card" style="padding:0"><table class="t tkT" id="tkList"><tr><td style="padding:20px;color:var(--muted)">Yükleniyor…</td></tr></table></div>
  </section>
"""
a = '<section id="v-kategoriler">'
assert s.count(a) == 1
s = s.replace(a, TERK + '  ' + a, 1)

# Bildirimler ve otomasyonlar: örnek içerik yerine gerçek ayarların özeti
OTO = """<section id="v-otomasyon"><button class="ayGeri" type="button" onclick="location.hash='#ayarlar'">← Ayarlar</button>
   <div class="top"><h1>Bildirimler ve otomasyonlar</h1></div><div hidden aria-hidden="true"><div id="otTabs"></div><div id="otTerkN"></div><div id="ot-bil"></div><div id="ntList"></div><div id="ntStat"></div><div id="ot-terk"></div><div id="abK"></div><div id="abList"></div><div id="ot-yor"></div></div>
   <div class="ot2">
    <div class="card"><div class="hd"><div><h3>Müşteriye giden e-postalar</h3></div></div><div id="otEp" style="font-size:14px;color:var(--muted)">Yükleniyor…</div><button class="btn" style="margin-top:12px" onclick="ayAc('eposta')">E-posta ayarlarını düzenle</button></div>
    <div class="card"><div class="hd"><div><h3>Müşteriye giden SMS'ler</h3></div></div><div id="otSms" style="font-size:14px;color:var(--muted)">Yükleniyor…</div><button class="btn" style="margin-top:12px" onclick="ayAc('sms')">SMS ayarlarını düzenle</button></div>
    <div class="card"><div class="hd"><div><h3>Terk edilen sepetler</h3></div></div><p style="margin:0;font-size:14px;color:var(--muted);line-height:1.55">Ödeme sayfasında e-postasını yazıp siparişi tamamlamayanlar listelenir. Ticari ileti izni gerektirdiği için müşteriye otomatik hatırlatma e-postası gönderilmez; listeden telefonla ya da e-postayla kendiniz ulaşabilirsiniz.</p><a class="btn" style="margin-top:12px" href="#terk">Terk edilen sepetleri aç</a></div>
    <div class="card"><div class="hd"><div><h3>Yorum isteği</h3></div></div><p style="margin:0;font-size:14px;color:var(--muted);line-height:1.55">Teslim edilen siparişlerde müşteriden yorum istenir; gelen yorumlar onayınızdan sonra yayınlanır.</p><a class="btn" style="margin-top:12px" href="#yorumlar">Yorumlara git</a></div>
   </div>
  </section>"""
s, n = re.subn(r'<section id="v-otomasyon">.*?</section>', lambda m: OTO, s, count=1, flags=re.S)
assert n == 1
# Yan menüden kalkar (Ayarlar › Bildirimler ve otomasyonlar)
CSS = """<style>/* TERK_PANEL */
a[data-v="otomasyon"]{display:none!important}
.ot2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}.ot2 .card{margin:0}
.ot2 ul{margin:0;padding:0;list-style:none;display:grid;gap:7px}.ot2 li{display:flex;justify-content:space-between;gap:10px;color:#334155}
.ot2 li b{font-weight:600;font-size:12.5px;padding:2px 8px;border-radius:6px}.ot2 li b.on{background:#e8f5ec;color:#15803d}.ot2 li b.off{background:#f1f5f9;color:#64748b}
.tkT td{vertical-align:top}.tkT .tku{display:grid;gap:3px;font-size:13px}.tkT .tku span{color:#334155}.tkT small{color:var(--muted)}
.tk-d{display:inline-block;font-size:12px;font-weight:700;padding:3px 8px;border-radius:7px}.tk-d.terk{background:#fff4e5;color:#b54708}.tk-d.kurtarildi{background:#e8f5ec;color:#15803d}.tk-d.odemede{background:#eaf1ff;color:#1d4ed8}
@media (max-width:860px){.ot2{grid-template-columns:1fr}
 .tkT tr:first-child{display:none}.tkT tr{display:grid;grid-template-columns:1fr auto;gap:6px 10px;padding:12px 14px;border-bottom:1px solid var(--line)}
 .tkT td{display:block;padding:0!important;border:0!important}.tkT td.tkS{grid-column:1/-1}.tkT td.num{text-align:right}}
</style>"""
s = s.replace('</head>', CSS + '</head>', 1)

JS = r"""
// ---------- TERK_PANEL ----------
let TK = null, tkSek = 'terk';
async function terkYukle() {
  try { const r = await fetch('/api/v1/abandoned-carts', { credentials: 'same-origin' }); const d = await r.json(); if (!r.ok) throw new Error(d.hata || 'HTTP ' + r.status); TK = d; }
  catch (e) { const t = document.getElementById('tkList'); if (t) t.innerHTML = `<tr><td style="padding:20px;color:var(--red)">Yüklenemedi: ${esc(e.message)}</td></tr>`; return; }
  terkCiz();
}
function terkCiz() {
  if (!TK) return; const o = TK.ozet.ay, tl2 = (n) => '₺' + (+n || 0).toLocaleString('tr-TR', { maximumFractionDigits: 0 });
  const ayAd = new Date().toLocaleDateString('tr-TR', { month: 'long' });
  document.getElementById('tkOzet').innerHTML = `<div class="kp"><span class="l">${ayAd} ayında terk edilen</span><div class="v">${o.terk}</div><small>bekleyen tutar ${tl2(o.bekleyen_tutar)}</small></div><div class="kp"><span class="l">Kurtarılan sepet</span><div class="v">${o.kurtarilan} <span style="font-size:15px;color:var(--muted)">· %${o.oran.toLocaleString('tr-TR')}</span></div><small>sonradan sipariş veren</small></div><div class="kp"><span class="l">Geri gelen ciro</span><div class="v">${tl2(o.ciro)}</div><small>kurtarılan siparişlerden</small></div><div class="kp"><span class="l">Satılan ürün</span><div class="v">${o.urun}</div><small>kurtarılan siparişlerde, adet</small></div>`;
  const say = (d) => TK.data.filter((t) => !d || t.durum === d).length;
  document.getElementById('tkSek').innerHTML = [['terk', 'Terk edildi'], ['kurtarildi', 'Kurtarıldı'], ['odemede', 'Şu an ödeme sayfasında'], ['', 'Tümü']].map(([k, l]) => `<button data-k="${k}" class="${k === tkSek ? 'on' : ''}">${l} <span class="n">${say(k)}</span></button>`).join('');
  const L = TK.data.filter((t) => !tkSek || t.durum === tkSek), DA = { terk: 'Terk edildi', kurtarildi: 'Kurtarıldı', odemede: 'Ödeme sayfasında' };
  document.getElementById('tkList').innerHTML = '<tr><th>Müşteri</th><th>Sepet</th><th class="num">Tutar</th><th>Son işlem</th><th>Durum</th></tr>' + (L.length ? L.map((t) => `<tr>
   <td><b>${esc(t.ad || 'İsimsiz')}</b><br><a href="mailto:${esc(t.eposta)}" style="font-size:13px">${esc(t.eposta)}</a>${t.tel ? `<br><a href="tel:${esc(t.tel)}" style="font-size:13px">${esc(t.tel)}</a>` : ''}</td>
   <td class="tkS"><div class="tku">${t.kalemler.map((k) => `<span>${k.adet} × ${esc(k.ad)}</span>`).join('')}</div></td>
   <td class="num"><b>${tl(t.toplam, 2)}</b></td>
   <td><small>${esc(new Date(t.son).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' }))}</small></td>
   <td><span class="tk-d ${t.durum}">${DA[t.durum] || t.durum}</span>${t.siparis ? `<br><a href="#siparisler" onclick="setTimeout(()=>sipDet && sipDet('${t.siparis}'),300)" style="font-size:12.5px">Sipariş ${t.siparis} · ${tl(t.ciro || 0, 2)}</a>` : ''}</td></tr>`).join('') : '<tr><td colspan="5" style="padding:22px;color:var(--muted)">Bu listede sepet yok.</td></tr>');
}
document.addEventListener('click', (e) => { const b = e.target.closest('#tkSek button'); if (b) { tkSek = b.dataset.k; terkCiz(); } });
addEventListener('hashchange', () => { if (location.hash === '#terk') terkYukle(); if (location.hash === '#otomasyon') otoCiz(); });
if (location.hash === '#terk') setTimeout(terkYukle, 200);
// Bildirimler ve otomasyonlar: gerçek ayarların özeti
async function otoCiz() {
  const li = (ad, acik) => `<li>${esc(ad)}<b class="${acik ? 'on' : 'off'}">${acik ? 'Açık' : 'Kapalı'}</b></li>`;
  try { const d = await sipApi('/eposta/ayar', 'GET'); document.getElementById('otEp').innerHTML = (d.hazir ? '' : '<p style="margin:0 0 8px;color:#b54708">E-posta hesabı ayarlı değil; e-postalar gitmez.</p>') + '<ul>' + Object.entries(d.olaylar).map(([k, ad]) => li(ad, d.hazir && d.olay[k])).join('') + '</ul>'; } catch (e) { document.getElementById('otEp').textContent = e.message; }
  try { const d = await sipApi('/sms/ayar', 'GET'); document.getElementById('otSms').innerHTML = (d.hazir ? '' : '<p style="margin:0 0 8px;color:#b54708">SMS hesabı ayarlı değil; SMS gitmez.</p>') + '<ul>' + Object.entries(d.olaylar).map(([k, ad]) => li(ad, d.hazir && d.olay[k])).join('') + '</ul>'; } catch (e) { document.getElementById('otSms').textContent = e.message; }
}
if (location.hash === '#otomasyon') setTimeout(otoCiz, 200);
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
# Ayarlar kartı: "Bildirimler" yerine "Bildirimler ve otomasyonlar" (sayfaya gider); @ ile başlayan kart panel sayfasına gider
a = "['bildirim', 'Bildirimler', 'Hangi durumda kime otomatik e-posta gideceği.',"
assert s.count(a) == 1
s = s.replace(a, "['@otomasyon', 'Bildirimler ve otomasyonlar', 'Müşteriye otomatik giden e-posta ve SMS\\'lerin özeti, yorum isteği, terk edilen sepetler.',", 1)
a = "if (k === '@api') { location.hash = '#api'; return; }"
assert s.count(a) == 1
s = s.replace(a, "if (k[0] === '@') { location.hash = '#' + k.slice(1); return; }", 1)
open(P, 'w', encoding='utf-8').write(s); print('terk panel ok')
