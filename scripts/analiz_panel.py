# Panel: Analizler, Raporlar ve Canlı görünüm örnek veri yerine gerçek siparişlerden (ANALIZ_GERCEK)
import re
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P).read()
if 'ANALIZ_GERCEK' in s: print('zaten'); raise SystemExit
def gizle(sec):
    global s
    s = s.replace(f'<section id="{sec}">', f'<div hidden aria-hidden="true" id="{sec}-eski"><section>', 1)
    i = s.index(f'id="{sec}-eski"'); j = s.index('</section>', i) + len('</section>')
    s = s[:j] + '</div>' + s[j:]
    return j
YENI = {
 'v-analiz': '''<section id="v-analiz"><!-- ANALIZ_GERCEK -->
   <div class="top"><h1>Analizler</h1><div class="r"><select class="chip" id="anG"><option value="7">Son 7 gün</option><option value="30" selected>Son 30 gün</option><option value="90">Son 90 gün</option><option value="3650">Tümü</option></select></div></div>
   <div class="grid kpis" id="anK"></div>
   <div class="card" style="margin-top:14px"><div class="hd"><h3>Günlük satış <small>iptal ve iadeler hariç, kargo dahil</small></h3></div><div id="anGrafik"></div></div>
   <div class="grid g22" style="margin-top:14px"><div class="card"><div class="hd"><h3>En çok satan ürünler</h3></div><table class="t" id="anUrun"></table></div><div class="card"><div class="hd"><h3>Şehirler</h3></div><table class="t" id="anIl"></table></div></div>
   <div class="grid g22" style="margin-top:14px"><div class="card"><div class="hd"><h3>Ödeme yöntemi</h3></div><table class="t" id="anOde"></table></div><div class="card"><div class="hd"><h3>Sipariş durumları</h3></div><table class="t" id="anDur"></table></div></div>
   <div class="card" style="margin-top:14px"><div class="hd"><h3>Ziyaretçi ve trafik</h3></div><p style="margin:0;color:var(--muted)">Ziyaretçi sayısı, trafik kaynakları, cihaz ve sayfa görüntülemeleri Google Analytics'te (ölçüm kimliği G-VXNYPX0TR6) toplanır. <a href="https://analytics.google.com/" target="_blank" rel="noopener" style="color:var(--g);font-weight:700">Google Analytics'i aç ↗</a></p></div>
  </section>''',
 'v-raporlar': '''<section id="v-raporlar">
   <div class="top"><h1>Raporlar</h1></div>
   <p style="color:var(--muted);margin:0 0 12px">Raporlar gerçek siparişlerden hazırlanır ve Excel'de açılabilen CSV olarak indirilir.</p>
   <div class="card" style="padding:0"><table class="t" id="rpL"></table></div>
  </section>''',
 'v-canli': '''<section id="v-canli">
   <div class="top"><h1>Canlı görünüm</h1></div>
   <div class="card"><p style="margin:0 0 10px">Sitede şu an kaç kişinin olduğunu ve hangi sayfalara baktıklarını Google Analytics'in <b>Gerçek zamanlı</b> raporunda görebilirsiniz.</p><a class="btn pri" href="https://analytics.google.com/" target="_blank" rel="noopener">Google Analytics › Gerçek zamanlı ↗</a></div>
   <div class="card" style="margin-top:14px"><div class="hd"><h3>Bugünkü siparişler</h3></div><table class="t" id="cnBugun"></table></div>
  </section>''',
}
for sec, html in YENI.items():
    j = gizle(sec)
    s = s[:j + 6] + '\n  ' + html + s[j + 6:]
import re as _re
s = s.replace('<b>11</b></div><span>Hazırlanacak</span>', '<b id="sHaz">0</b></div><span>Hazırlanacak</span>', 1)
s = s.replace('<b>2</b></div><span>Gecikme riski</span>', '<b id="sGec">0</b></div><span>2 günü geçen bekleyen</span>', 1)
s = s.replace('<b>2</b></div><span>İade talebi</span>', '<b id="sIade">0</b></div><span>İade</span>', 1)
s = s.replace('İadeler<span class="bd">2</span>', 'İadeler<span class="bd" id="bdIade">0</span>', 1)
s = _re.sub(r'<div class="kpi4">.*?</div>\n   </div>', '<div class="kpi4" id="gKpi"></div>', s, count=1, flags=_re.S)
s = _re.sub(r'<div class="alert">(?:(?!<div class="alert">).)*?Kasım ayında ekilen.*?Ürünlere git ›</a></div>', '', s, count=1, flags=_re.S)
JS = r"""
  // Genel bakış: son 30 gün ve önceki 30 gün (gerçek siparişler)
  (function () {
    const G0 = (window.GERCEK && window.GERCEK.siparisler) || [], gec = (o) => !['iptal', 'iade'].includes(o.status), simdi = Date.now();
    const ara = (a, b) => G0.filter((o) => { const t = Date.parse(o.created_at); return t >= simdi - a * 864e5 && t < simdi - b * 864e5 && gec(o); });
    const B = ara(30, 0), O = ara(60, 30), ct = (L) => L.reduce((t, o) => t + o.total, 0), tl0 = (n) => '₺' + Math.round(n).toLocaleString('tr-TR');
    const fark = (a, b) => b ? `<span class="delta ${a >= b ? 'up' : 'down'}">%${Math.abs((a - b) / b * 100).toLocaleString('tr-TR', { maximumFractionDigits: 1 })}</span> <small>önceki 30 gün ${typeof b === 'number' && b > 999 ? tl0(b) : b}</small>` : '<small>son 30 gün</small>';
    const kb = G0.filter((o) => o.status === 'hazirlaniyor' && !o.shipment).length;
    const el = document.getElementById('gKpi'); if (el) el.innerHTML = `<div class="kp"><span class="l">Toplam ciro</span><div class="v">${tl0(ct(B))}</div>${fark(ct(B), ct(O))}</div><div class="kp"><span class="l">Sipariş adedi</span><div class="v">${B.length}</div>${fark(B.length, O.length)}</div><div class="kp"><span class="l">Ortalama sepet</span><div class="v">${tl0(B.length ? ct(B) / B.length : 0)}</div><small>son 30 gün</small></div><div class="kp"><span class="l">Kargo bilgisi bekleyen</span><div class="v">${kb}</div><small>Hazırlanıyor durumunda, takip numarası girilmemiş</small></div>`;
    const yaz = (id, v) => { const x = document.getElementById(id); if (x) x.textContent = v; };
    yaz('sHaz', G0.filter((o) => o.status === 'hazirlaniyor').length);
    yaz('sGec', G0.filter((o) => ['yeni', 'odeme_bekleniyor', 'hazirlaniyor'].includes(o.status) && simdi - Date.parse(o.created_at) > 2 * 864e5).length);
    const ia = G0.filter((o) => o.status === 'iade' || o.items.some((x) => x.returned_quantity)).length; yaz('sIade', ia); yaz('bdIade', ia);
  })();
"""
JS = JS + r"""
// ---------- ANALIZ_GERCEK: gerçek siparişlerden analiz ve raporlar ----------
(function () {
  const G = (window.GERCEK && window.GERCEK.siparisler) || [], gecer = (o) => !['iptal', 'iade'].includes(o.status);
  const para = (n) => (n || 0).toLocaleString('tr-TR', { minimumFractionDigits: 0, maximumFractionDigits: 2 }) + ' TL';
  const bos = (n, t) => `<tr><td colspan="${n}" style="padding:20px;text-align:center;color:var(--muted)">${t || 'Henüz sipariş yok.'}</td></tr>`;
  function ciz() {
    const gun = +document.getElementById('anG').value, sinir = Date.now() - gun * 864e5;
    const L = G.filter((o) => new Date(o.created_at) >= sinir), S = L.filter(gecer);
    const ciro = S.reduce((t, o) => t + o.total, 0), mus = new Set(S.map((o) => o.customer.phone || o.customer.name)).size;
    document.getElementById('anK').innerHTML = [['Ciro', para(ciro)], ['Sipariş', S.length], ['Ortalama sepet', para(S.length ? ciro / S.length : 0)], ['Müşteri', mus]].map(([a, b]) => `<div class="card kpi"><small style="color:var(--muted)">${a}</small><b style="display:block;font-size:24px;margin-top:4px">${b}</b></div>`).join('');
    const gunler = Math.min(gun, 90), G2 = [];
    for (let i = gunler - 1; i >= 0; i--) { const d = new Date(Date.now() - i * 864e5), k = d.toISOString().slice(0, 10); G2.push([k, S.filter((o) => o.created_at.slice(0, 10) === k).reduce((t, o) => t + o.total, 0)]); }
    const mx = Math.max(1, ...G2.map((x) => x[1]));
    document.getElementById('anGrafik').innerHTML = S.length ? `<div style="display:flex;align-items:flex-end;gap:2px;height:160px;padding-top:10px">${G2.map(([k, v]) => `<div title="${k}: ${para(v)}" style="flex:1;background:${v ? 'var(--g)' : '#e9ede8'};height:${Math.max(2, v / mx * 100)}%;border-radius:3px 3px 0 0"></div>`).join('')}</div><div style="display:flex;justify-content:space-between;font-size:12px;color:var(--muted);margin-top:4px"><span>${G2[0][0]}</span><span>${G2[G2.length - 1][0]}</span></div>` : '<p style="color:var(--muted);margin:0">Bu dönemde sipariş yok.</p>';
    const U = {}; S.forEach((o) => o.items.forEach((x) => { const k = x.product_name; U[k] = U[k] || [0, 0]; U[k][0] += x.quantity - (x.cancelled_quantity || 0) - (x.returned_quantity || 0); U[k][1] += x.line_total; }));
    const UL = Object.entries(U).sort((a, b) => b[1][0] - a[1][0]).slice(0, 10);
    document.getElementById('anUrun').innerHTML = '<tr><th>Ürün</th><th class="num">Adet</th><th class="num">Tutar</th></tr>' + (UL.map(([a, [n, t]]) => `<tr><td>${esc(a)}</td><td class="num">${n}</td><td class="num">${para(t)}</td></tr>`).join('') || bos(3));
    const grup = (f) => { const M = {}; S.forEach((o) => { const k = f(o) || '—'; M[k] = M[k] || [0, 0]; M[k][0]++; M[k][1] += o.total; }); return Object.entries(M).sort((a, b) => b[1][0] - a[1][0]); };
    const tablo = (id, bas, L2) => document.getElementById(id).innerHTML = `<tr><th>${bas}</th><th class="num">Sipariş</th><th class="num">Tutar</th></tr>` + (L2.map(([a, [n, t]]) => `<tr><td>${esc(a)}</td><td class="num">${n}</td><td class="num">${para(t)}</td></tr>`).join('') || bos(3));
    tablo('anIl', 'Şehir', grup((o) => o.shipping_address && o.shipping_address.city).slice(0, 10));
    tablo('anOde', 'Ödeme', grup((o) => o.payment_method === 'card' ? 'Kart' : 'Havale / EFT'));
    const DA = { yeni: 'Yeni', odeme_bekleniyor: 'Ödeme bekleniyor', hazirlaniyor: 'Hazırlanıyor', kargoda: 'Kargoda', teslim_edildi: 'Teslim edildi', iptal: 'İptal', iade: 'İade' };
    const D = {}; L.forEach((o) => { D[o.status] = (D[o.status] || 0) + 1; });
    document.getElementById('anDur').innerHTML = '<tr><th>Durum</th><th class="num">Sipariş</th></tr>' + (Object.entries(D).map(([k, n]) => `<tr><td>${DA[k] || k}</td><td class="num">${n}</td></tr>`).join('') || bos(2));
  }
  document.getElementById('anG').onchange = ciz; ciz();
  // Raporlar: CSV indirme
  const csv = (ad, bas, satirlar) => { const k = (x) => '"' + String(x ?? '').replace(/"/g, '""') + '"'; const b = new Blob(['﻿' + [bas, ...satirlar].map((r) => r.map(k).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = ad + '.csv'; a.click(); };
  const RP = [
    ['Sipariş listesi', 'Her sipariş bir satır: tarih, müşteri, şehir, tutar, ödeme, durum', () => csv('siparisler', ['Sipariş no', 'Tarih', 'Müşteri', 'Telefon', 'E-posta', 'Şehir', 'İlçe', 'Ara toplam', 'Kargo', 'Toplam', 'Ödeme', 'Durum'], G.map((o) => [o.order_no, o.created_at.replace('T', ' ').slice(0, 16), o.customer.name, o.customer.phone, o.customer.email, o.shipping_address.city, o.shipping_address.district, o.subtotal, o.shipping_fee, o.total, o.payment_method === 'card' ? 'Kart' : 'Havale/EFT', o.status]))],
    ['Sipariş kalemleri', 'Her ürün satırı: sipariş no, ürün, seçenek, SKU, barkod, adet, tutar', () => csv('siparis-kalemleri', ['Sipariş no', 'Tarih', 'Ürün', 'Seçenek', 'SKU', 'Barkod', 'Adet', 'Birim fiyat', 'Tutar', 'İptal', 'İade'], G.flatMap((o) => o.items.map((x) => [o.order_no, o.created_at.slice(0, 10), x.product_name, x.variant_name, x.sku, x.barcode, x.quantity, x.unit_price, x.line_total, x.cancelled_quantity, x.returned_quantity])))],
    ['Ürün satış raporu', 'Ürün bazında satılan adet ve tutar (iptal/iade hariç)', () => { const U = {}; G.filter(gecer).forEach((o) => o.items.forEach((x) => { const k = x.product_name + (x.variant_name ? ' – ' + x.variant_name : ''); U[k] = U[k] || [x.sku, 0, 0]; U[k][1] += x.quantity - (x.cancelled_quantity || 0) - (x.returned_quantity || 0); U[k][2] += x.line_total; })); csv('urun-satis', ['Ürün', 'SKU', 'Adet', 'Tutar'], Object.entries(U).sort((a, b) => b[1][1] - a[1][1]).map(([a, [k, n, t]]) => [a, k, n, t])); }],
    ['Müşteri listesi', 'Sipariş veren müşteriler: sipariş sayısı ve toplam harcama', () => { const M = {}; G.forEach((o) => { const k = o.customer.phone || o.customer.name; M[k] = M[k] || [o.customer.name, o.customer.phone, o.customer.email, o.shipping_address.city, 0, 0, o.created_at]; M[k][4]++; if (gecer(o)) M[k][5] += o.total; if (o.created_at > M[k][6]) M[k][6] = o.created_at; }); csv('musteriler', ['Ad', 'Telefon', 'E-posta', 'Şehir', 'Sipariş', 'Toplam harcama', 'Son sipariş'], Object.values(M).map((m) => [...m.slice(0, 6), m[6].slice(0, 10)])); }],
  ];
  document.getElementById('rpL').innerHTML = '<tr><th>Rapor</th><th>İçerik</th><th></th></tr>' + RP.map(([a, b], i) => `<tr><td><b>${a}</b></td><td style="color:var(--muted)">${b}</td><td class="num"><button class="btn" data-rp="${i}" ${G.length ? '' : 'disabled title="Henüz sipariş yok"'}>CSV indir</button></td></tr>`).join('');
  document.getElementById('rpL').onclick = (e) => { const b = e.target.closest('[data-rp]'); if (b) RP[+b.dataset.rp][2](); };
  const bugun = new Date().toISOString().slice(0, 10), B = G.filter((o) => o.created_at.slice(0, 10) === bugun);
  document.getElementById('cnBugun').innerHTML = '<tr><th>Sipariş</th><th>Saat</th><th>Müşteri</th><th class="num">Tutar</th></tr>' + (B.map((o) => `<tr><td>#${o.order_no}</td><td>${new Date(o.created_at).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}</td><td>${esc(o.customer.name)}</td><td class="num">${para(o.total)}</td></tr>`).join('') || bos(4, 'Bugün henüz sipariş yok.'));
})();
"""
i = s.rindex('</script>')
s = s[:i] + JS + s[i:]
s = s.replace('<span class="demo">Örnek veri</span>', '')
open(P, 'w').write(s)
print('analiz ok', s.count('ANALIZ_GERCEK'))
