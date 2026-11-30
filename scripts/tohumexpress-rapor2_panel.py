# Panel › Raporlar (RAPOR2_PANEL): Satış raporları, Dönüşüm raporları, Birlikte satın alınanlar, Favori ürünler, Crawler raporları;
# Canlı takip'e "Bugün çok satanlar". Tarih aralığı, gruplama, önceki dönemle karşılaştırma ve CSV dışa aktarma her raporda.
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'RAPOR2_PANEL' in s:
    print('zaten'); raise SystemExit
ARAC = lambda k, grup=True: f'''<div class="rpA" data-r="{k}"><div class="rpH"><button type="button" data-p="0">Bugün</button><button type="button" data-p="7">7 gün</button><button type="button" data-p="30" class="on">30 gün</button><button type="button" data-p="90">90 gün</button><button type="button" data-p="ay">Bu ay</button><button type="button" data-p="gay">Geçen ay</button><button type="button" data-p="yil">Bu yıl</button></div>
   <label>Başlangıç<input type="date" class="rpB"></label><label>Bitiş<input type="date" class="rpS"></label>{'<select class="rpG"><option value="gun">Günlük</option><option value="hafta" selected>Haftalık</option><option value="ay">Aylık</option></select>' if grup else ''}<button type="button" class="btn rpCsv">⤓ Dışa aktar</button></div>'''
HTML = f"""
  <!-- ================= RAPORLAR (RAPOR2_PANEL) ================= -->
  <section id="v-satis-raporlari"><div class="top"><h1>Satış raporları</h1></div>{ARAC('satis')}
   <div class="rpK" id="srK"></div>
   <div class="card"><div class="hd"><h3>Net ciro <small id="srGA"></small></h3></div><div class="rpGraf" id="srGraf"></div></div>
   <div class="card" style="padding:0;margin-top:14px"><div style="overflow-x:auto"><table class="t rpT" id="srT"></table></div></div>
   <div class="card" style="margin-top:14px"><div class="hd"><h3>Kırılımlar</h3></div><div class="tabs rpSek" id="srSek"><button type="button" data-k="urun" class="on">Ürünler</button><button type="button" data-k="kategori">Kategoriler</button><button type="button" data-k="il">İller</button><button type="button" data-k="odeme">Ödeme yöntemi</button><button type="button" data-k="musteri">Yeni / tekrar eden müşteri</button><button type="button" data-k="kupon">Kupon ve kampanyalar</button></div><div style="overflow-x:auto;max-height:520px"><table class="t rpT" id="srKir"></table></div></div>
  </section>
  <section id="v-donusum-raporlari"><div class="top"><h1>Dönüşüm raporları</h1></div>{ARAC('donusum')}
   <div class="rpK" id="rpdK"></div>
   <div class="card"><div class="hd"><h3>Dönüşüm hunisi</h3></div><div class="rpHuni" id="drHuni"></div><p class="kN" style="margin:8px 0 0">Oturum, sepet ve ödeme adımı sayıları sitenin kendi canlı takibinden (çerezsiz, kişisel veri tutmadan) gelir; sipariş ve satış tutarı gerçek siparişlerdir. Oranlar yalnız oturum verisi olan günlerden hesaplanır (canlı takibin açıldığı günden itibaren).</p></div>
   <div class="card" style="padding:0;margin-top:14px"><div style="overflow-x:auto"><table class="t rpT" id="rpdT"></table></div></div>
  </section>
  <section id="v-birlikte-alinanlar"><div class="top"><h1>Birlikte satın alınanlar</h1></div>{ARAC('birlikte', False)}
   <p class="pzNot">Aynı siparişte birlikte alınan ürün çiftleri. Sık birlikte alınanlar için <a href="#teklifler">Kampanya teklifi</a> ya da “Belirli ürünler” koşullu kampanya oluşturabilirsiniz.</p>
   <div class="card" style="padding:0"><div style="overflow-x:auto"><table class="t rpT" id="baT"></table></div><div class="kpAlt" id="baAlt"></div></div>
  </section>
  <section id="v-favori-urunler"><div class="top"><h1>Favori ürünler</h1></div>{ARAC('favori', False)}
   <p class="pzNot">Ziyaretçilerin favorilerine eklediği ürünler (sitede kalp simgesi). “Satılan” sütunu seçilen dönemdeki siparişlerdir; çok favorilenip az satılan ürünler indirim ya da popup için iyi adaydır.</p>
   <div class="card" style="padding:0"><div style="overflow-x:auto"><table class="t rpT" id="fvT"></table></div></div>
  </section>
  <section id="v-crawler"><div class="top"><h1>Crawler raporları</h1></div><p class="pzNot">Arama motoru ve yapay zekâ botlarının sitedeki taramaları (kullanıcı aracısına göre; doğrulanmış bot listesi değildir).</p><div id="crYer"></div></section>
"""
a = '  <section id="v-siparis">'
assert s.count(a) == 1
s = s.replace(a, HTML + a, 1)
# Bot kartı canlı takipten Crawler sayfasına taşınır (canlı takip betiği aynı kimliklerle doldurmaya devam eder)
i = s.index('<div class="card" style="margin-top:16px"><div class="hd"><h3>Bot taraması'); j = s.index('<table id="cnBugun" hidden></table>', i)
kart = s[i:j]; s = s[:i] + s[j:]
s = s.replace('<div id="crYer"></div>', '<div id="crYer">' + kart.replace('style="margin-top:16px"', '', 1) + '</div>', 1)
# Canlı takip: bugün çok satanlar
s = s.replace('<div class="card"><div class="hd"><h3>Canlı akış</h3></div><div class="cv-akis" id="cvAkis"></div></div>', '<div class="card"><div class="hd"><h3>Bugün çok satanlar</h3></div><div id="cvCok"></div></div><div class="card"><div class="hd"><h3>Canlı akış</h3></div><div class="cv-akis" id="cvAkis"></div></div>', 1)
for a_, b_ in [("    if (location.hash.replace('#', '') !== 'canli') return;\n    let d; try { d = await sipApi('/bots', 'GET');", "    if (!['canli', 'crawler'].includes(location.hash.replace('#', ''))) return;\n    let d; try { d = await sipApi('/bots', 'GET');"),
               ("  const bas = () => { if (location.hash.replace('#', '') === 'canli') { ciz(); botlar(); } };", "  const bas = () => { const h = location.hash.replace('#', ''); if (h === 'canli') { ciz(); botlar(); } if (h === 'crawler') botlar(); };")]:
    assert s.count(a_) == 1, a_[:60]; s = s.replace(a_, b_, 1)
s = s.replace("const BASLIK = { pazarlama:", "const BASLIK = { 'satis-raporlari': 'Satış raporları', 'donusum-raporlari': 'Dönüşüm raporları', 'birlikte-alinanlar': 'Birlikte satın alınanlar', 'favori-urunler': 'Favori ürünler', crawler: 'Crawler raporları', pazarlama:", 1)
CSS = """<style>/* RAPOR2_PANEL */
.rpA{display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;background:#fff;border:1px solid var(--line);border-radius:14px;padding:12px 14px;margin-bottom:14px}.rpH{display:flex;gap:4px;flex-wrap:wrap;margin-right:auto}.rpH button{height:34px;border:1px solid var(--line);background:#fff;border-radius:9px;padding:0 10px;font-size:13px;cursor:pointer}.rpH button.on{background:#0f172a;color:#fff;border-color:#0f172a}
.rpA label{display:grid;gap:2px;font-size:11.5px;color:var(--muted)}.rpA input,.rpA select{height:36px;border:1px solid var(--line);border-radius:9px;padding:0 8px;background:#fff;font:inherit;font-size:13.5px}
.rpK{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-bottom:14px}.rpK>div{background:#fff;border:1px solid var(--line);border-radius:14px;padding:14px 16px}.rpK small{display:block;color:var(--muted);font-size:12.5px}.rpK b{display:block;font-size:22px;margin:5px 0 2px}.rpK em{font-style:normal;font-size:12px;font-weight:700}.rpK em.a{color:#15803d}.rpK em.d{color:#b42318}.rpK em.n{color:var(--muted);font-weight:500}
.rpGraf{display:flex;align-items:flex-end;gap:4px;height:200px;padding-top:8px}.rpGraf div{flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;min-width:0;height:100%;justify-content:flex-end}.rpGraf i{width:100%;max-width:46px;background:linear-gradient(180deg,#22c55e,#15803d);border-radius:6px 6px 0 0;min-height:2px}.rpGraf span{font-size:10.5px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
.rpT th{white-space:nowrap;cursor:pointer}.rpT td{white-space:nowrap}.rpT td.u{white-space:normal;min-width:220px}.rpT .ur{display:flex;gap:10px;align-items:center}.rpT .ur img{width:38px;height:38px;border-radius:8px;object-fit:cover;border:1px solid var(--line);flex:none}.rpT tfoot td{font-weight:700;background:#f8fafc}
.rpSek{display:flex;gap:4px;flex-wrap:wrap;margin-bottom:10px}.rpSek button{height:34px;border:1px solid var(--line);background:#fff;border-radius:999px;padding:0 12px;font-size:13px;cursor:pointer}.rpSek button.on{background:#ecfdf3;border-color:#86efac;color:#166534;font-weight:600}
.rpHuni{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;align-items:end;height:220px}.rpHuni div{display:flex;flex-direction:column;justify-content:flex-end;height:100%;text-align:center}.rpHuni i{display:block;background:linear-gradient(180deg,#60a5fa,#2563eb);border-radius:10px 10px 0 0;min-height:4px}.rpHuni b{font-size:20px}.rpHuni small{color:var(--muted);font-size:12.5px;display:block;margin-bottom:6px}.rpHuni em{font-style:normal;font-size:12px;color:#b42318;display:block}
.cvCok{display:flex;gap:10px;align-items:center;padding:8px 0;border-top:1px solid var(--line)}.cvCok:first-child{border-top:0}.cvCok img{width:40px;height:40px;border-radius:8px;object-fit:cover}.cvCok div{flex:1;min-width:0;font-size:13.5px}.cvCok b{white-space:nowrap}
@media(max-width:900px){.rpK{grid-template-columns:1fr 1fr}.rpHuni{height:170px}}
</style>"""
s = s.replace('</head>', CSS + '</head>', 1)
JS = r"""
// ---------- RAPOR2_PANEL ----------
(function () {
  const $e = (x) => document.getElementById(x); if (!$e('srK')) return;
  const tlx = (n) => (+n || 0).toLocaleString('tr-TR', { style: 'currency', currency: 'TRY' }), sy = (n) => (+n || 0).toLocaleString('tr-TR');
  const gT = (d) => { const x = new Date(d); return new Date(x - x.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
  const yer = (o) => o.created_at ? gT(o.created_at) : '';
  const ODE = { card: 'Kredi / banka kartı', bank_transfer: 'Havale / EFT', cash_on_delivery: 'Kapıda ödeme', cash: 'Nakit / POS' };
  const hepsi = () => ((window.GERCEK && GERCEK.siparisler) || []).filter((o) => !(o.payment_method === 'card' && !['odendi', 'iade', 'iptal'].includes(o.payment_status)));
  const gecerli = (o) => !['iptal', 'iade'].includes(o.status);
  let U = {}; const urunY = (async () => { for (let pg = 1; pg <= 10; pg++) { const r = await fetch('/api/v1/products?per_page=200&page=' + pg, { credentials: 'same-origin' }).then((x) => x.json()).catch(() => null); if (!r || !r.data || !r.data.length) break; r.data.forEach((x) => { U[x.slug] = x; }); if (r.data.length < 200) break; } })();
  const csv = (ad, R) => { const t = '﻿' + R.map((r) => r.map((x) => '"' + String(x ?? '').replace(/"/g, '""') + '"').join(';')).join('\n'), a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'text/csv;charset=utf-8' })); a.download = ad; a.click(); };
  const ARAL = {}; // rapor → { bas, bit, grup }
  const preset = (p) => { const n = new Date(), t = gT(n); if (p === '0') return [t, t]; if (p === 'ay') return [t.slice(0, 8) + '01', t]; if (p === 'yil') return [t.slice(0, 5) + '01-01', t];
    if (p === 'gay') { const a = new Date(n.getFullYear(), n.getMonth() - 1, 1), b = new Date(n.getFullYear(), n.getMonth(), 0); return [gT(a), gT(b)]; } return [gT(Date.now() - (+p - 1) * 864e5), t]; };
  const CIZ = {};
  document.querySelectorAll('.rpA').forEach((A) => { const k = A.dataset.r, [b, s2] = preset('30'); A.querySelector('.rpB').value = b; A.querySelector('.rpS').value = s2; ARAL[k] = { bas: b, bit: s2, grup: (A.querySelector('.rpG') || {}).value || 'hafta' };
    const yenile = () => { ARAL[k] = { bas: A.querySelector('.rpB').value, bit: A.querySelector('.rpS').value, grup: (A.querySelector('.rpG') || {}).value || 'hafta' }; CIZ[k] && CIZ[k](); };
    A.querySelector('.rpH').onclick = (e) => { const x = e.target.closest('[data-p]'); if (!x) return; A.querySelectorAll('.rpH button').forEach((y) => y.classList.toggle('on', y === x)); const [p1, p2] = preset(x.dataset.p); A.querySelector('.rpB').value = p1; A.querySelector('.rpS').value = p2; yenile(); };
    A.querySelectorAll('input,select').forEach((x) => x.addEventListener('change', () => { A.querySelectorAll('.rpH button').forEach((y) => y.classList.remove('on')); yenile(); }));
    A.querySelector('.rpCsv').onclick = () => CIZ[k + 'Csv'] && CIZ[k + 'Csv'](); });
  const icinde = (o, a) => { const d = yer(o); return d >= a.bas && d <= a.bit; };
  const onceki = (a) => { const g = (Date.parse(a.bit) - Date.parse(a.bas)) / 864e5 + 1; return { bas: gT(Date.parse(a.bas) - g * 864e5), bit: gT(Date.parse(a.bas) - 864e5) }; };
  const donem = (d, g) => { if (g === 'gun') return d; if (g === 'ay') return d.slice(0, 7); const t = new Date(d + 'T12:00:00'), gun = (t.getDay() + 6) % 7; t.setDate(t.getDate() - gun); return gT(t); };
  const donemAd = (k, g) => g === 'gun' ? new Date(k + 'T12:00:00').toLocaleDateString('tr-TR', { day: '2-digit', month: 'short' }) : g === 'ay' ? new Date(k + '-15').toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' }) : 'Hafta ' + new Date(k + 'T12:00:00').toLocaleDateString('tr-TR', { day: '2-digit', month: 'short' });
  const fark = (a, b) => b ? (() => { const y = Math.round((a - b) / b * 1000) / 10; return `<em class="${y >= 0 ? 'a' : 'd'}">${y >= 0 ? '▲' : '▼'} %${Math.abs(y).toLocaleString('tr-TR')}</em> <em class="n">önceki döneme göre</em>`; })() : '<em class="n">önceki dönemde veri yok</em>';
  const top = (L) => { const V = L.filter(gecerli); return { n: V.length, net: V.reduce((t, o) => t + (+o.total || 0), 0), brut: V.reduce((t, o) => t + (+o.subtotal || 0), 0), ind: V.reduce((t, o) => t + (+o.discount || 0), 0), kargo: V.reduce((t, o) => t + (+o.shipping_fee || 0), 0), adet: V.reduce((t, o) => t + (o.items || []).reduce((a, x) => a + (+x.quantity || 0) - (+x.cancelled_quantity || 0), 0), 0), ipt: L.filter((o) => !gecerli(o)).reduce((t, o) => t + (+o.total || 0), 0) }; };

  // ===== Satış =====
  let srKir = 'urun';
  CIZ.satis = async () => { await urunY; const a = ARAL.satis, L = hepsi().filter((o) => icinde(o, a)), O = hepsi().filter((o) => icinde(o, onceki(a))), T = top(L), T0 = top(O);
    $e('srK').innerHTML = `<div><small>Net ciro</small><b>${tlx(T.net)}</b>${fark(T.net, T0.net)}</div><div><small>Sipariş sayısı</small><b>${sy(T.n)}</b>${fark(T.n, T0.n)}</div><div><small>Ortalama sepet</small><b>${tlx(T.n ? T.net / T.n : 0)}</b>${fark(T.n ? T.net / T.n : 0, T0.n ? T0.net / T0.n : 0)}</div><div><small>Satılan ürün adedi</small><b>${sy(T.adet)}</b>${fark(T.adet, T0.adet)}</div>
      <div><small>Brüt satış (ürünler)</small><b>${tlx(T.brut)}</b></div><div><small>Verilen indirim</small><b>${tlx(T.ind)}</b></div><div><small>Kargo geliri</small><b>${tlx(T.kargo)}</b></div><div><small>İptal / iade tutarı</small><b>${tlx(T.ipt)}</b></div>`;
    const G = {}; for (let t = Date.parse(a.bas); t <= Date.parse(a.bit); t += 864e5) G[donem(gT(t), a.grup)] = G[donem(gT(t), a.grup)] || [];
    L.forEach((o) => { const k = donem(yer(o), a.grup); (G[k] = G[k] || []).push(o); });
    const S = Object.entries(G).sort((x, y) => x[0].localeCompare(y[0])).map(([k, l]) => ({ k, ad: donemAd(k, a.grup), ...top(l) })), mx = Math.max(1, ...S.map((x) => x.net));
    $e('srGA').textContent = { gun: 'günlük', hafta: 'haftalık', ay: 'aylık' }[a.grup];
    $e('srGraf').innerHTML = S.slice(-60).map((x) => `<div title="${esc(x.ad)} · ${tlx(x.net)} · ${x.n} sipariş"><i style="height:${x.net / mx * 100}%"></i><span>${esc(x.ad.replace('Hafta ', ''))}</span></div>`).join('');
    const sut = ['Dönem', 'Sipariş', 'Ürün adedi', 'Brüt satış', 'İndirim', 'Kargo', 'Net ciro', 'Ortalama sepet', 'İptal / iade'];
    $e('srT').innerHTML = `<thead><tr>${sut.map((x) => `<th>${x}</th>`).join('')}</tr></thead><tbody>${S.slice().reverse().map((x) => `<tr><td>${esc(x.ad)}</td><td>${x.n}</td><td>${x.adet}</td><td>${tlx(x.brut)}</td><td>${tlx(x.ind)}</td><td>${tlx(x.kargo)}</td><td><b>${tlx(x.net)}</b></td><td>${tlx(x.n ? x.net / x.n : 0)}</td><td>${tlx(x.ipt)}</td></tr>`).join('')}</tbody><tfoot><tr><td>Toplam</td><td>${T.n}</td><td>${T.adet}</td><td>${tlx(T.brut)}</td><td>${tlx(T.ind)}</td><td>${tlx(T.kargo)}</td><td>${tlx(T.net)}</td><td>${tlx(T.n ? T.net / T.n : 0)}</td><td>${tlx(T.ipt)}</td></tr></tfoot>`;
    CIZ.satisCsv = () => csv('satis-raporu-' + a.bas + '_' + a.bit + '.csv', [sut, ...S.map((x) => [x.ad, x.n, x.adet, x.brut, x.ind, x.kargo, x.net, x.n ? Math.round(x.net / x.n * 100) / 100 : 0, x.ipt])]);
    kirilim(L); };
  const kirilim = (L) => { const V = L.filter(gecerli), M = {}, ekle = (k, ad, adet, tut, img) => { const x = M[k] || (M[k] = { ad, adet: 0, tut: 0, sip: new Set(), img }); x.adet += adet; x.tut += tut; };
    const ilk = {}; hepsi().slice().sort((a, b) => String(a.created_at).localeCompare(String(b.created_at))).forEach((o) => { const e = (o.customer || {}).email || (o.customer || {}).phone; if (e && !ilk[e]) ilk[e] = o.order_no; });
    V.forEach((o) => { const sip = (k) => M[k] && M[k].sip.add(o.order_no);
      if (srKir === 'urun') (o.items || []).forEach((x) => { const q = (+x.quantity || 0) - (+x.cancelled_quantity || 0); ekle(x.slug + '|' + (x.variant_name || ''), x.product_name + (x.variant_name ? ' – ' + x.variant_name : ''), q, q * (+x.unit_price || 0), (U[x.slug] || {}).image); sip(x.slug + '|' + (x.variant_name || '')); });
      if (srKir === 'kategori') (o.items || []).forEach((x) => { const c = (U[x.slug] || {}).category || 'Diğer', q = (+x.quantity || 0) - (+x.cancelled_quantity || 0); ekle(c, c, q, q * (+x.unit_price || 0)); sip(c); });
      if (srKir === 'il') { const c = (o.shipping_address || {}).city || 'Belirtilmemiş'; ekle(c, c, 1, +o.total || 0); sip(c); }
      if (srKir === 'odeme') { const c = ODE[o.payment_method] || o.payment_method; ekle(c, c, 1, +o.total || 0); sip(c); }
      if (srKir === 'musteri') { const e = (o.customer || {}).email || (o.customer || {}).phone, c = ilk[e] === o.order_no ? 'Yeni müşteri (ilk siparişi)' : 'Tekrar eden müşteri'; ekle(c, c, 1, +o.total || 0); sip(c); }
      if (srKir === 'kupon') { const K = [...(o.campaigns || []).map((x) => x.title + (x.code ? ' (' + x.code + ')' : '')), ...(o.coupon_code && !(o.campaigns || []).some((x) => x.code) ? ['Kupon ' + o.coupon_code] : []), ...(o.offer ? ['Kampanya teklifi'] : [])]; (K.length ? K : ['Kampanyasız']).forEach((c) => { ekle(c, c, 1, +o.total || 0); sip(c); }); } });
    const R = Object.values(M).sort((a, b) => b.tut - a.tut), T = R.reduce((t, x) => t + x.tut, 0), adetAd = srKir === 'urun' || srKir === 'kategori' ? 'Satılan adet' : 'Sipariş';
    $e('srKir').innerHTML = `<thead><tr><th>#</th><th>${{ urun: 'Ürün', kategori: 'Kategori', il: 'İl', odeme: 'Ödeme yöntemi', musteri: 'Müşteri türü', kupon: 'Kupon / kampanya' }[srKir]}</th><th>${adetAd}</th><th>Sipariş</th><th>Tutar</th><th>Pay</th></tr></thead><tbody>${R.map((x, i) => `<tr><td>${i + 1}</td><td class="u">${x.img ? `<div class="ur"><img src="${esc(x.img)}" alt="" loading="lazy"><span>${esc(x.ad)}</span></div>` : esc(x.ad)}</td><td>${sy(x.adet)}</td><td>${x.sip.size}</td><td><b>${tlx(x.tut)}</b></td><td>%${T ? (Math.round(x.tut / T * 1000) / 10).toLocaleString('tr-TR') : 0}</td></tr>`).join('') || '<tr><td colspan="6" style="padding:18px;color:var(--muted)">Bu dönemde satış yok.</td></tr>'}</tbody>`;
    CIZ.kirCsv = () => csv('kirilim-' + srKir + '.csv', [['Ad', adetAd, 'Sipariş', 'Tutar'], ...R.map((x) => [x.ad, x.adet, x.sip.size, Math.round(x.tut * 100) / 100])]); };
  $e('srSek').onclick = (e) => { const b = e.target.closest('[data-k]'); if (!b) return; srKir = b.dataset.k; $e('srSek').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); CIZ.satis(); };

  // ===== Dönüşüm =====
  CIZ.donusum = async () => { const a = ARAL.donusum; let D = []; try { D = await sipApi('/reports/conversion?bas=' + a.bas + '&bit=' + a.bit, 'GET'); } catch (e) {}
    const L = hepsi().filter((o) => icinde(o, a) && gecerli(o)), G = {};
    for (let t = Date.parse(a.bas); t <= Date.parse(a.bit); t += 864e5) { const k = donem(gT(t), a.grup); G[k] = G[k] || { z: 0, s: 0, o: 0, sip: 0, tut: 0, sure: 0 }; }
    D.forEach((x) => { const g = G[donem(x.gun, a.grup)]; if (g) { g.z += +x.ziyaretci || 0; g.s += +x.sepet || 0; g.o += +x.odeme || 0; g.sure += +x.sure || 0; } });
    const VG = new Set(D.filter((x) => +x.ziyaretci > 0).map((x) => x.gun)); let sipV = 0;
    L.forEach((o) => { const g = G[donem(yer(o), a.grup)]; if (g) { g.sip++; g.tut += +o.total || 0; if (VG.has(yer(o))) { g.sipV = (g.sipV || 0) + 1; sipV++; } } });
    const S = Object.entries(G).sort((x, y) => y[0].localeCompare(x[0])), T = S.reduce((t, [, x]) => ({ z: t.z + x.z, s: t.s + x.s, o: t.o + x.o, sip: t.sip + x.sip, tut: t.tut + x.tut, sure: t.sure + x.sure }), { z: 0, s: 0, o: 0, sip: 0, tut: 0, sure: 0 });
    const oran = (a2, b) => b ? '%' + (Math.round(Math.min(a2, b) / b * 1000) / 10).toLocaleString('tr-TR') : '—', dk = (sn) => { sn = Math.round(sn); return String(Math.floor(sn / 60)).padStart(2, '0') + ':' + String(sn % 60).padStart(2, '0') + ' dk'; };
    $e('rpdK').innerHTML = `<div><small>Oturum</small><b>${sy(T.z)}</b></div><div><small>Dönüşüm oranı</small><b>${oran(sipV, T.z)}</b><em class="n">sipariş / oturum</em></div><div><small>Ortalama oturum süresi</small><b>${T.z && T.sure ? dk(T.sure / T.z) : '—'}</b></div><div><small>Sepet terk oranı</small><b>${T.s ? oran(Math.max(0, T.s - sipV), T.s) : '—'}</b><em class="n">sepet oluşturup sipariş vermeyen</em></div>`;
    const H = [['Oturum', T.z], ['Sepet oluşturan', T.s], ['Ödeme adımına gelen', T.o], ['Sipariş', sipV]], mx = Math.max(1, T.z);
    $e('drHuni').innerHTML = H.map(([ad, n], i) => `<div><small>${ad}</small><b>${sy(n)}</b>${i ? `<em>${H[i - 1][1] ? '%' + (Math.round(Math.min(n, H[i - 1][1]) / H[i - 1][1] * 1000) / 10).toLocaleString('tr-TR') + ' devam etti' : ''}</em>` : '<em style="color:var(--muted)">başlangıç</em>'}<i style="height:${Math.max(3, n / mx * 150)}px;margin-top:6px"></i></div>`).join('');
    const sut = ['Dönem', 'Oturum', 'Sepet oluşturan', 'Ödeme adımı', 'Sipariş', 'Satış tutarı', 'Ortalama oturum süresi', 'Dönüşüm oranı'];
    $e('rpdT').innerHTML = `<thead><tr>${sut.map((x) => `<th>${x}</th>`).join('')}</tr></thead><tbody>${S.map(([k, x]) => `<tr><td>${esc(donemAd(k, a.grup))}</td><td>${sy(x.z)}</td><td>${sy(x.s)}</td><td>${sy(x.o)}</td><td>${x.sip}</td><td>${tlx(x.tut)}</td><td>${x.z && x.sure ? dk(x.sure / x.z) : '—'}</td><td><b>${oran(x.sipV || 0, x.z)}</b></td></tr>`).join('')}</tbody><tfoot><tr><td>Toplam</td><td>${sy(T.z)}</td><td>${sy(T.s)}</td><td>${sy(T.o)}</td><td>${T.sip}</td><td>${tlx(T.tut)}</td><td>${T.z && T.sure ? dk(T.sure / T.z) : '—'}</td><td>${oran(sipV, T.z)}</td></tr></tfoot>`;
    CIZ.donusumCsv = () => csv('donusum-' + a.bas + '_' + a.bit + '.csv', [sut, ...S.map(([k, x]) => [donemAd(k, a.grup), x.z, x.s, x.o, x.sip, Math.round(x.tut * 100) / 100, x.z ? Math.round(x.sure / x.z) : '', x.z ? Math.round(x.sip / x.z * 10000) / 100 : ''])]); };

  // ===== Birlikte satın alınanlar =====
  let baS = 0; CIZ.birlikte = async () => { await urunY; const a = ARAL.birlikte, L = hepsi().filter((o) => icinde(o, a) && gecerli(o)), M = {};
    L.forEach((o) => { const I = {}; (o.items || []).forEach((x) => { I[x.slug] = I[x.slug] || { ad: x.product_name, q: 0 }; I[x.slug].q += +x.quantity || 0; }); const K = Object.keys(I).sort();
      for (let i = 0; i < K.length; i++) for (let j = i + 1; j < K.length; j++) { const k = K[i] + '§' + K[j], x = M[k] || (M[k] = { a: K[i], b: K[j], aad: I[K[i]].ad, bad: I[K[j]].ad, aq: 0, bq: 0, n: 0 }); x.n++; x.aq += I[K[i]].q; x.bq += I[K[j]].q; } });
    const R = Object.values(M).sort((x, y) => y.n - x.n || (y.aq + y.bq) - (x.aq + x.bq)), N = 20, sayfa = Math.max(1, Math.ceil(R.length / N)); baS = Math.min(baS, sayfa - 1);
    const hc = (sl, ad, q) => `<div class="ur">${(U[sl] || {}).image ? `<img src="${esc(U[sl].image)}" alt="" loading="lazy">` : ''}<span>${esc(ad)}<br><small class="kN">${q} adet</small></span></div>`;
    $e('baT').innerHTML = `<thead><tr><th>Ürün</th><th>Ürün</th><th>Birlikte alındığı sipariş</th></tr></thead><tbody>${R.slice(baS * N, baS * N + N).map((x) => `<tr><td class="u">${hc(x.a, x.aad, x.aq)}</td><td class="u">${hc(x.b, x.bad, x.bq)}</td><td><b>${x.n}</b></td></tr>`).join('') || '<tr><td colspan="3" style="padding:18px;color:var(--muted)">Bu dönemde birden çok ürün içeren sipariş yok.</td></tr>'}</tbody>`;
    $e('baAlt').innerHTML = R.length ? `<span>${baS * N + 1} - ${Math.min(R.length, baS * N + N)} / ${R.length} adet</span>${sayfa > 1 ? `<span><button class="btn" type="button" data-s="-1"${baS ? '' : ' disabled'}>‹ Önceki</button> ${baS + 1} / ${sayfa} <button class="btn" type="button" data-s="1"${baS < sayfa - 1 ? '' : ' disabled'}>Sonraki ›</button></span>` : ''}` : '';
    CIZ.birlikteCsv = () => csv('birlikte-satin-alinanlar.csv', [['Ürün 1', 'Adet', 'Ürün 2', 'Adet', 'Birlikte sipariş'], ...R.map((x) => [x.aad, x.aq, x.bad, x.bq, x.n])]); };
  $e('baAlt').onclick = (e) => { const b = e.target.closest('[data-s]'); if (b) { baS += +b.dataset.s; CIZ.birlikte(); } };

  // ===== Favori ürünler =====
  CIZ.favori = async () => { const a = ARAL.favori; let F = []; try { F = await sipApi('/reports/favorites', 'GET'); } catch (e) {}
    const sat = {}; hepsi().filter((o) => icinde(o, a) && gecerli(o)).forEach((o) => (o.items || []).forEach((x) => { sat[x.slug] = (sat[x.slug] || 0) + (+x.quantity || 0); }));
    $e('fvT').innerHTML = `<thead><tr><th>#</th><th>Ürün</th><th>Favoride</th><th>Eklenme</th><th>Çıkarılma</th><th>Satılan (dönem)</th><th>Stok</th><th>Son ekleme</th></tr></thead><tbody>${F.map((x, i) => `<tr><td>${i + 1}</td><td class="u"><div class="ur">${x.image ? `<img src="${esc(x.image)}" alt="" loading="lazy">` : ''}<span>${esc(x.name)}${x.price != null ? `<br><small class="kN">${tlx(x.price)}</small>` : ''}</span></div></td><td><b>${x.favorites}</b></td><td>${x.added}</td><td>${x.removed}</td><td>${sat[x.slug] || 0}</td><td>${x.in_stock ? '<span class="k2D a">Stokta</span>' : '<span class="k2D b">Tükendi</span>'}</td><td>${x.last ? new Date(x.last).toLocaleDateString('tr-TR') : '—'}</td></tr>`).join('') || '<tr><td colspan="8" style="padding:18px;color:var(--muted)">Henüz favori verisi yok; ziyaretçiler ürünleri favoriye ekledikçe burada görünür.</td></tr>'}</tbody>`;
    CIZ.favoriCsv = () => csv('favori-urunler.csv', [['Ürün', 'Favoride', 'Eklenme', 'Çıkarılma', 'Satılan', 'Stokta'], ...F.map((x) => [x.name, x.favorites, x.added, x.removed, sat[x.slug] || 0, x.in_stock ? 'evet' : 'hayır'])]); };

  // ===== Canlı takip: bugün çok satanlar =====
  const cok = async () => { await urunY; const t = gT(new Date()), M = {}; hepsi().filter((o) => yer(o) === t && gecerli(o)).forEach((o) => (o.items || []).forEach((x) => { const m = M[x.slug] || (M[x.slug] = { ad: x.product_name, q: 0, t: 0 }); m.q += +x.quantity || 0; m.t += (+x.quantity || 0) * (+x.unit_price || 0); }));
    const R = Object.entries(M).sort((a, b) => b[1].t - a[1].t).slice(0, 6); $e('cvCok').innerHTML = R.map(([s2, x]) => `<div class="cvCok">${(U[s2] || {}).image ? `<img src="${esc(U[s2].image)}" alt="">` : ''}<div>${esc(x.ad)}</div><span style="text-align:right"><b>${tlx(x.t)}</b><br><small class="kN">${x.q} adet</small></span></div>`).join('') || '<p class="kN" style="margin:0">Bugün henüz satış yok.</p>'; };
  CIZ.crawler = () => { if (typeof btYukle === 'function') btYukle(); };
  const bak = () => { const v = (location.hash || '').slice(1); if (v === 'satis-raporlari') CIZ.satis(); else if (v === 'donusum-raporlari') CIZ.donusum(); else if (v === 'birlikte-alinanlar') CIZ.birlikte(); else if (v === 'favori-urunler') CIZ.favori(); else if (v === 'canli') cok(); };
  addEventListener('hashchange', bak); setTimeout(bak, 300);
  // CSV düğmesi kırılım sekmesindeyken: satış raporunun dışa aktarması dönem tablosunu indirir; kırılım için alt tablo
  $e('srKir').insertAdjacentHTML('beforebegin', '<div style="text-align:right;margin:-4px 0 8px"><button class="btn" type="button" id="srKirCsv">⤓ Bu kırılımı indir</button></div>'); $e('srKirCsv').onclick = () => CIZ.kirCsv && CIZ.kirCsv();
})();
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w', encoding='utf-8').write(s); print('rapor2 ok')
