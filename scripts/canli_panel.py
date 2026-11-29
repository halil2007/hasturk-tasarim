# Panel › Canlı görünüm (birinci taraf canlı takip) ve Bot taraması (CANLI_PANEL)
import re
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P).read()
if 'CANLI_PANEL' in s:
    print('zaten'); raise SystemExit
i = s.index('<section id="v-canli">'); j = s.index('</section>', i) + len('</section>')
HTML = """<section id="v-canli"><!-- CANLI_PANEL -->
 <style>
 .cv-g{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);gap:14px}.cv-k{display:grid;grid-template-columns:1fr 1fr;border:1px solid var(--line);border-radius:16px;background:#fff;overflow:hidden}
 .cv-k>div{padding:18px 20px;border-bottom:1px solid var(--line)}.cv-k>div:nth-child(odd){border-right:1px solid var(--line)}.cv-k small{display:flex;gap:6px;align-items:center;color:var(--muted);font-size:13.5px}.cv-k b{display:block;font-size:30px;margin-top:6px;font-weight:700}
 .cv-nokta{width:10px;height:10px;border-radius:50%;background:#12b76a;box-shadow:0 0 0 0 rgba(18,183,106,.6);animation:cvn 1.6s infinite}@keyframes cvn{70%{box-shadow:0 0 0 9px rgba(18,183,106,0)}100%{box-shadow:0 0 0 0 rgba(18,183,106,0)}}
 .cv-bar{display:flex;gap:4px;align-items:flex-end;height:120px;margin-top:10px}.cv-bar i{flex:1;background:#e3e8e4;border-radius:3px;min-height:4px;position:relative}.cv-bar i.d{background:var(--g)}.cv-bar i:hover::after{content:attr(data-t);position:absolute;bottom:100%;left:50%;transform:translateX(-50%);background:#111;color:#fff;font-size:11px;padding:3px 6px;border-radius:6px;white-space:nowrap}
 .cv-har{display:grid;grid-template-columns:repeat(3,1fr);border:1px solid var(--line);border-radius:14px;overflow:hidden}.cv-har div{padding:14px 16px}.cv-har div+div{border-left:1px solid var(--line)}.cv-har small{color:var(--muted);font-size:13px}.cv-har b{display:block;font-size:26px;margin-top:4px}.cv-har em{font-style:normal;font-size:12px;color:var(--muted)}
 #cvHarita{height:100%;min-height:520px;border-radius:16px;border:1px solid var(--line);z-index:0}.cv-akis{max-height:300px;overflow:auto;font-size:13.5px}.cv-akis div{display:grid;grid-template-columns:64px minmax(0,1fr);gap:8px;padding:7px 0;border-bottom:1px solid var(--line)}.cv-akis span{color:var(--muted)}
 .cv-et{display:inline-block;font-size:11.5px;font-weight:700;border-radius:999px;padding:2px 8px;background:#eef2ee;color:#344}.cv-et.sepet{background:#fff4e5;color:#b54708}.cv-et.odeme{background:#eaf1ff;color:#1d4ed8}.cv-et.siparis{background:#ecfdf3;color:#067647}
 @media(max-width:1100px){.cv-g{grid-template-columns:minmax(0,1fr)}#cvHarita{min-height:360px}}
 </style>
 <div class="top"><h1>Canlı görünüm</h1><span class="upd" id="cvUpd">● bağlanıyor…</span></div>
 <div class="cv-g">
  <div style="display:grid;gap:14px;align-content:start">
   <div class="cv-k"><div><small><span class="cv-nokta"></span>Anlık ziyaretçi</small><b id="cvAnlik">–</b><small id="cvCihaz"></small></div><div><small>Bugünkü satış</small><b id="cvSatis">–</b></div><div><small>Bugün toplam ziyaretçi</small><b id="cvBugun">–</b><small id="cvSayfa"></small></div><div><small>Bugünkü sipariş</small><b id="cvSip">–</b></div></div>
   <div class="card"><div class="hd"><h3>Ziyaretçi geçmişi <small>son 30 dakika, dakika başına</small></h3></div><div class="cv-bar" id="cvBar"></div></div>
   <div class="card"><div class="hd"><h3>Müşteri hareketleri <small>son 30 dakika (bugün)</small></h3></div><div class="cv-har"><div><small>Sepet oluşturan</small><b id="cvH1">0</b><em id="cvH1b"></em></div><div><small>Ödeme adımındakiler</small><b id="cvH2">0</b><em id="cvH2b"></em></div><div><small>Sipariş verenler</small><b id="cvH3">0</b><em id="cvH3b"></em></div></div></div>
   <div class="card"><div class="hd"><h3>Şu an bakılan sayfalar</h3></div><table class="t" id="cvSayfalar"></table></div>
   <div class="card"><div class="hd"><h3>Canlı akış</h3></div><div class="cv-akis" id="cvAkis"></div></div>
  </div>
  <div style="display:grid;gap:14px;align-content:start"><div id="cvHarita"></div><div class="card"><div class="hd"><h3>Şehirler <small>anlık</small></h3></div><table class="t" id="cvSehir"></table></div></div>
 </div>
 <div class="card" style="margin-top:16px"><div class="hd"><h3>Bot taraması <small>Google, Bing, yapay zekâ ve SEO botlarının sayfa taramaları (kullanıcı aracısına göre)</small></h3></div>
  <div id="btGun"></div>
  <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:14px 0 8px"><b>Sayfa tarama durumu</b><span id="btOzet" style="color:var(--muted);font-size:13.5px"></span><select class="chip" id="btF" style="margin-left:auto"><option value="hepsi">Tüm sayfalar</option><option value="yok">Googlebot'un taramadıkları</option><option value="var">Googlebot'un taradıkları</option></select></div>
  <div style="max-height:420px;overflow:auto"><table class="t" id="btSayfa"></table></div>
  <div style="margin-top:14px"><b>Son taramalar</b><div class="cv-akis" id="btSon" style="margin-top:6px"></div></div></div>
 <table id="cnBugun" hidden></table>
</section>"""
s = s[:i] + HTML + s[j:]
JS = r"""
// ---------- CANLI_PANEL ----------
(function () {
  const $c = (x) => document.getElementById(x), para = (n) => '₺' + Math.round(n || 0).toLocaleString('tr-TR');
  const sure = (sn) => sn < 60 ? sn + ' sn' : sn < 3600 ? Math.floor(sn / 60) + ' dk' : Math.floor(sn / 3600) + ' sa';
  const TUR = { gor: 'Sayfa', sepet: 'Sepet', odeme: 'Ödeme', siparis: 'Sipariş' };
  let harita = null, katman = null;
  const haritaKur = () => { if (harita || !window.L) return; harita = L.map('cvHarita', { zoomControl: true, attributionControl: true }).setView([39, 35], 6); L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', { attribution: '© OpenStreetMap © CARTO', maxZoom: 12 }).addTo(harita); katman = L.layerGroup().addTo(harita); };
  const yukleL = () => new Promise((ok) => { if (window.L) return ok(); const c = document.createElement('link'); c.rel = 'stylesheet'; c.href = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css'; document.head.appendChild(c); const sc = document.createElement('script'); sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js'; sc.onload = ok; sc.onerror = ok; document.head.appendChild(sc); });
  const bugunSip = () => { const g = new Date().toISOString().slice(0, 10), L = ((window.GERCEK && GERCEK.siparisler) || []).filter((o) => o.created_at.slice(0, 10) === g && !['iptal', 'iade'].includes(o.status)); return [L.length, L.reduce((t, o) => t + o.total, 0)]; };
  async function ciz() {
    if (!document.getElementById('v-canli') || location.hash.replace('#', '') !== 'canli') return;
    let d; try { d = await sipApi('/live', 'GET'); } catch (e) { $c('cvUpd').textContent = '● bağlantı yok: ' + e.message; return; }
    $c('cvUpd').textContent = '● ' + new Date().toLocaleTimeString('tr-TR'); const [sn, st] = bugunSip();
    $c('cvAnlik').textContent = d.anlik; $c('cvCihaz').textContent = d.anlik ? `${d.mobil} mobil · ${d.anlik - d.mobil} masaüstü` : '';
    $c('cvBugun').textContent = d.bugun.ziyaretci; $c('cvSayfa').textContent = d.bugun.sayfa + ' sayfa görüntüleme';
    $c('cvSip').textContent = Math.max(sn, d.bugun.siparis); $c('cvSatis').textContent = para(Math.max(st, d.bugun.satis));
    const mx = Math.max(1, ...d.dakika); $c('cvBar').innerHTML = d.dakika.map((v, i) => `<i class="${v ? 'd' : ''}" style="height:${Math.max(4, v / mx * 100)}%" data-t="${30 - i} dk önce: ${v} ziyaretçi"></i>`).join('');
    $c('cvH1').textContent = d.hareket30.sepet; $c('cvH2').textContent = d.asamaAnlik.odemede; $c('cvH3').textContent = d.hareket30.siparis;
    $c('cvH1b').textContent = 'bugün ' + d.bugun.sepet; $c('cvH2b').textContent = 'bugün ' + d.bugun.odeme; $c('cvH3b').textContent = 'bugün ' + d.bugun.siparis;
    $c('cvSayfalar').innerHTML = '<tr><th>Sayfa</th><th class="num">Ziyaretçi</th></tr>' + (d.sayfalar.map((x) => `<tr><td><a href="${esc(x.sayfa)}" target="_blank">${esc(x.baslik || x.sayfa)}</a><br><small style="color:var(--muted)">${esc(x.sayfa)}</small></td><td class="num">${x.n}</td></tr>`).join('') || '<tr><td colspan="2" style="color:var(--muted)">Şu an sitede kimse yok.</td></tr>');
    $c('cvSehir').innerHTML = '<tr><th>Şehir</th><th class="num">Ziyaretçi</th></tr>' + (d.sehirler.map(([a, n]) => `<tr><td>${esc(a)}</td><td class="num">${n}</td></tr>`).join('') || '<tr><td colspan="2" style="color:var(--muted)">—</td></tr>');
    $c('cvAkis').innerHTML = d.akis.map((h) => `<div><span>${sure(h.once)}</span><div><span class="cv-et ${h.tur}">${TUR[h.tur] || h.tur}</span> ${esc(h.baslik || h.sayfa || '')}${h.sehir ? ' · ' + esc(h.sehir) : ''}${h.tutar ? ' · ' + para(h.tutar) : ''}</div></div>`).join('') || '<p style="color:var(--muted)">Henüz hareket yok.</p>';
    await yukleL(); haritaKur(); if (katman) { katman.clearLayers(); d.noktalar.forEach((n) => L.circleMarker([n.lat, n.lon], { radius: 9, color: '#fff', weight: 2, fillColor: n.sepet ? '#f79009' : '#12b76a', fillOpacity: .9 }).bindTooltip(`${esc(n.sehir || '')} · ${n.cihaz}<br>${esc(n.sayfa)}`).addTo(katman)); setTimeout(() => harita.invalidateSize(), 50); }
  }
  async function botlar() {
    if (location.hash.replace('#', '') !== 'canli') return;
    let d; try { d = await sipApi('/bots', 'GET'); } catch (e) { return; }
    const gunler = Object.keys(d.gunluk).sort().reverse().slice(0, 14), botAd = [...new Set(gunler.flatMap((g) => Object.keys(d.gunluk[g])))].sort();
    $c('btGun').innerHTML = gunler.length ? `<div style="overflow:auto"><table class="t"><tr><th>Gün</th>${botAd.map((b) => `<th class="num">${esc(b)}</th>`).join('')}<th class="num">Toplam</th></tr>${gunler.map((g) => `<tr><td>${new Date(g).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', weekday: 'short' })}</td>${botAd.map((b) => `<td class="num">${d.gunluk[g][b] || ''}</td>`).join('')}<td class="num"><b>${Object.values(d.gunluk[g]).reduce((a, b) => a + b, 0)}</b></td></tr>`).join('')}</table></div>` : '<p style="color:var(--muted)">Henüz bot taraması kaydı yok; kayıt bugünden itibaren tutuluyor.</p>';
    $c('btOzet').textContent = `${d.toplam} sayfanın ${d.toplam - d.taranmayan} tanesini Googlebot taradı, ${d.taranmayan} sayfa henüz taranmadı`;
    const tar = (t) => t ? new Date(t).toLocaleString('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '<span style="color:var(--red)">taranmadı</span>';
    const ciz2 = () => { const f = $c('btF').value; $c('btSayfa').innerHTML = '<tr><th>Sayfa</th><th>Googlebot</th><th>Bingbot</th><th>Yapay zekâ</th><th>Son tarama (herhangi)</th></tr>' + d.sayfalar.filter((x) => f === 'hepsi' || (f === 'yok' ? !x.google : x.google)).map((x) => `<tr><td><a href="${esc(x.yol)}" target="_blank">${esc(x.yol)}</a></td><td>${tar(x.google)}</td><td>${x.bing ? tar(x.bing) : '—'}</td><td>${x.ai ? tar(x.ai) : '—'}</td><td>${x.son ? tar(x.son) : '—'}</td></tr>`).join(''); };
    $c('btF').onchange = ciz2; ciz2();
    $c('btSon').innerHTML = d.son.map((h) => `<div><span>${new Date(h.t).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}</span><div><b>${esc(h.bot)}</b> · ${esc(h.yol)}</div></div>`).join('') || '<p style="color:var(--muted)">—</p>';
  }
  const bas = () => { if (location.hash.replace('#', '') === 'canli') { ciz(); botlar(); } };
  addEventListener('hashchange', bas); setTimeout(bas, 300);
  setInterval(ciz, 10000); setInterval(botlar, 60000);
})();
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w').write(s); print('canlı panel ok')
