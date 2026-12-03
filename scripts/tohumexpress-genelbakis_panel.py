# Genel Bakış satış panosu (GENELBAKIS_PANEL)
#  • Tarih aralığı: Bugün, Dün, Son 7 / 30 / 90 gün, Bu ay, Geçen ay, Bu yıl, Özel aralık; gruplama: saatlik (tek gün) / günlük / haftalık / aylık
#  • KPI kartları (ciro, sipariş, ortalama sepet, satılan ürün, yeni müşteri, iptal/iade): önceki eşdeğer döneme göre değişim + küçük çizgi grafik
#  • Ana grafik (satır içi SVG, kütüphane yok): ölçü sekmeleri (ciro / sipariş / ortalama sepet / ürün adedi), önceki dönem çizgisi aç/kapa,
#    üzerine gelince/dokununca değer kutusu, klavyeyle gezinme, tablo görünümü
#  • Bekleyen işler (tıklayınca ilgili sipariş sekmesi), en çok satanlar (adet/ciro), ödeme yöntemleri, satış kaynakları, gün × saat yoğunluğu
#  • Hesap Raporlar › Satış raporları ile aynı: iptal ve iade ciroya girmez; ödenmemiş kart siparişleri sayılmaz; havale bekleyenler ayrıca gösterilir
#  • Veri: sayfaya gömülü son 500 sipariş (window.GERCEK); seçilen aralık daha eskiye uzanıyorsa /api/v1/orders sayfalı olarak yüklenir
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
import sys
if len(sys.argv) > 1: P = sys.argv[1]
s = open(P, encoding='utf-8').read()
if 'GENELBAKIS_PANEL' in s:
    print('zaten'); raise SystemExit

# Eski özet kutuları gizli kalır (başka kodlar bu kimliklere yazıyor), yerine pano gelir
a = '<div class="stat5">'
assert s.count(a) == 1
s = s.replace(a, '<div id="gbEski" hidden aria-hidden="true"><div class="stat5">', 1)
a = '<div class="kpi4" id="gKpi"></div>'
assert s.count(a) == 1
PANO = '''<div class="kpi4" id="gKpi"></div></div><!-- GENELBAKIS_PANEL -->
   <div class="gbF" id="gbF" role="group" aria-label="Tarih aralığı">
    <div class="gbP" id="gbP"></div>
    <div class="gbO" id="gbO" hidden><label>Başlangıç<input type="date" id="gbOB"></label><label>Bitiş<input type="date" id="gbOS"></label><button type="button" class="btn pri" id="gbOU">Uygula</button></div>
    <div class="gbR"><span class="gbA" id="gbA"></span><label class="gbSel">Gruplama<select id="gbGr"><option value="saat">Saatlik</option><option value="gun">Günlük</option><option value="hafta">Haftalık</option><option value="ay">Aylık</option></select></label>
     <label class="gbChk"><input type="checkbox" id="gbKar" checked> Önceki dönemle karşılaştır</label></div>
    <div class="gbY" id="gbY" role="status"></div>
   </div>
   <div class="gbIs" id="gbIs"></div>
   <div class="gbK" id="gbK"></div>
   <div class="card gbC"><div class="gbCh"><div><h3 id="gbCt">Ciro</h3><small id="gbCs"></small></div>
     <div class="gbM" id="gbM" role="tablist" aria-label="Grafik ölçüsü"></div><button type="button" class="btn gbTb" id="gbTb" aria-pressed="false">Tablo</button></div>
     <div class="gbL" id="gbL"></div><div class="gbW" id="gbW"><div class="gbTip" id="gbTip" hidden></div></div><div class="gbT" id="gbT" hidden></div></div>
   <div class="gbG2"><div class="card gbB"><div class="gbBh"><h3>En çok satan ürünler</h3><div class="gbM gbMs" id="gbUs"><button type="button" data-v="adet" class="on">Adet</button><button type="button" data-v="ciro">Ciro</button></div></div><div id="gbU"></div></div>
    <div class="card gbB"><div class="gbBh"><h3>Ödeme yöntemleri</h3></div><div id="gbOd"></div></div></div>
   <div class="gbG2"><div class="card gbB"><div class="gbBh"><h3>Satış kaynakları</h3><a class="gbLk" href="#satis-kaynaklari">Ayrıntı ›</a></div><div id="gbKy"></div></div>
    <div class="card gbB"><div class="gbBh"><h3>Sipariş yoğunluğu</h3><small class="kN">gün × saat</small></div><div id="gbHm"></div></div></div>
   <h3 class="gbSon">Son siparişler</h3>'''
s = s.replace(a, PANO, 1)

CSS = """<style>/* GENELBAKIS_PANEL */
#v-genel .hello .rngs{display:none}
.gbF{display:grid;gap:10px;background:#fff;border:1px solid var(--line);border-radius:14px;padding:12px 14px;margin-bottom:14px}
.gbP{display:flex;gap:6px;flex-wrap:wrap}.gbP button{border:1px solid var(--line);background:#fff;border-radius:999px;padding:7px 12px;font:inherit;font-size:13px;font-weight:600;color:#334155;cursor:pointer;white-space:nowrap}
.gbP button:hover{border-color:#94a3b8}.gbP button.on{background:#0f172a;border-color:#0f172a;color:#fff}
.gbO{display:flex;gap:10px;flex-wrap:wrap;align-items:end}.gbO label{display:grid;gap:4px;font-size:12px;font-weight:600;color:var(--muted)}.gbO input{height:38px;border:1px solid var(--line);border-radius:10px;padding:0 10px;font:inherit;font-size:14px}.gbO .btn{height:38px}
.gbR{display:flex;gap:10px 16px;flex-wrap:wrap;align-items:center;font-size:13px}.gbA{font-weight:600;color:#0f172a;margin-right:auto}
.gbSel{display:flex;gap:6px;align-items:center;color:var(--muted)}.gbSel select{height:32px;border:1px solid var(--line);border-radius:8px;padding:0 8px;font:inherit;font-size:13px;background:#fff}
.gbChk{display:flex;gap:6px;align-items:center;color:#334155;cursor:pointer}.gbChk input{width:16px;height:16px;accent-color:#2563eb}
.gbY{font-size:12.5px;color:var(--muted)}.gbY:empty{display:none}
.gbIs{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin-bottom:14px}
.gbI{display:flex;gap:10px;align-items:center;background:#fff;border:1px solid var(--line);border-radius:12px;padding:10px 12px;text-decoration:none;color:inherit;cursor:pointer;text-align:left;font:inherit}
.gbI:hover{border-color:#94a3b8}.gbI i{width:34px;height:34px;border-radius:10px;display:grid;place-items:center;flex:none;font-style:normal}.gbI i svg{width:18px;height:18px}
.gbI b{display:block;font-size:18px;line-height:1.1;color:#0f172a}.gbI span{font-size:12.5px;color:var(--muted);line-height:1.3}.gbI.z b{color:#94a3b8}
.gbK{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:10px;margin-bottom:14px}
.gbKp{background:#fff;border:1px solid var(--line);border-radius:14px;padding:12px 14px;display:grid;gap:4px;min-width:0}
.gbKp .l{font-size:12.5px;color:var(--muted);font-weight:600}.gbKp .v{font-size:22px;font-weight:700;color:#0f172a;letter-spacing:-.01em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gbKp .d{font-size:12px;display:flex;gap:6px;align-items:center;flex-wrap:wrap;color:var(--muted)}.gbKp .d b{font-weight:700}.gbKp .d .up{color:#15803d}.gbKp .d .dn{color:#b42318}
.gbKp svg{width:100%;height:30px;display:block;margin-top:2px}
.gbC{padding:16px 16px 10px;margin-bottom:14px}.gbCh{display:flex;gap:10px 14px;align-items:center;flex-wrap:wrap}.gbCh h3{margin:0;font-size:16px}.gbCh small{color:var(--muted);font-size:12.5px}
.gbM{display:inline-flex;background:#f1f5f9;border-radius:10px;padding:3px;margin-left:auto;gap:2px}.gbM button{border:0;background:none;border-radius:8px;padding:6px 10px;font:inherit;font-size:12.5px;font-weight:600;color:#475569;cursor:pointer;white-space:nowrap}
.gbM button.on{background:#fff;color:#0f172a;box-shadow:0 1px 2px rgba(15,23,42,.1)}.gbMs{margin-left:0}
.gbTb{height:32px;font-size:12.5px}.gbTb[aria-pressed=true]{background:#0f172a;color:#fff;border-color:#0f172a}
.gbL{display:flex;gap:14px;flex-wrap:wrap;font-size:12.5px;color:#334155;margin:10px 0 2px}.gbL span{display:inline-flex;align-items:center;gap:6px}.gbL i{display:inline-block;width:18px;height:0;border-top:2px solid #2563eb}.gbL i.o{border-top:2px dashed #64748b}
.gbW{position:relative;width:100%}.gbW svg{display:block;width:100%;overflow:visible}.gbW svg text{font:11px system-ui,-apple-system,"Segoe UI",sans-serif;fill:#64748b}
.gbW .hit{fill:transparent;cursor:crosshair;outline:none}.gbW .hit:focus-visible{stroke:#2563eb;stroke-width:1}
.gbTip{position:absolute;top:0;pointer-events:none;background:#fff;border:1px solid var(--line);border-radius:10px;box-shadow:0 8px 24px -10px rgba(15,23,42,.35);padding:8px 10px;font-size:12.5px;min-width:150px;z-index:5}
.gbTip .h{color:var(--muted);margin-bottom:4px}.gbTip .r{display:flex;align-items:center;gap:8px;justify-content:space-between}.gbTip .r span{display:inline-flex;align-items:center;gap:6px;color:#475569}.gbTip .r b{color:#0f172a;font-size:13.5px}
.gbTip i{display:inline-block;width:12px;height:0;border-top:2px solid #2563eb}.gbTip i.o{border-top:2px dashed #64748b}.gbTip .f{margin-top:4px;font-weight:600}
.gbT{overflow-x:auto;margin-top:6px}.gbT table{width:100%;border-collapse:collapse;font-size:13px}.gbT th{text-align:left;color:var(--muted);font-weight:600;font-size:12px;padding:7px 8px;border-bottom:1px solid var(--line);white-space:nowrap}.gbT td{padding:7px 8px;border-bottom:1px solid #f0f2ef;white-space:nowrap}.gbT .n{text-align:right;font-variant-numeric:tabular-nums}
.gbG2{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:14px;margin-bottom:14px}
.gbB{padding:16px;min-width:0}.gbBh{display:flex;align-items:center;gap:10px;margin-bottom:12px}.gbBh h3{margin:0;font-size:15px;margin-right:auto}.gbLk{font-size:13px;font-weight:600;color:#1d4ed8;text-decoration:none}
.gbBr{display:grid;gap:4px;margin-bottom:10px}.gbBr .t{display:flex;justify-content:space-between;gap:10px;font-size:13px}.gbBr .t span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#0f172a}.gbBr .t b{white-space:nowrap;font-variant-numeric:tabular-nums}.gbBr .t small{color:var(--muted);font-weight:400;margin-left:4px}
.gbBr .b{height:8px;background:#f1f5f9;border-radius:4px;overflow:hidden}.gbBr .b i{display:block;height:100%;background:#2563eb;border-radius:0 4px 4px 0}
.gbE{font-size:13px;color:var(--muted);margin:6px 0}
.gbHm{display:grid;grid-template-columns:34px repeat(24,minmax(0,1fr));gap:2px;font-size:10.5px;color:#64748b;align-items:center}
.gbHm .c{aspect-ratio:1;border-radius:3px;background:#f1f5f9;cursor:default;outline:none}.gbHm .c:hover,.gbHm .c:focus-visible{box-shadow:0 0 0 2px #0f172a}
.gbHm .x{text-align:center;font-size:10px}.gbHmL{display:flex;align-items:center;gap:6px;justify-content:flex-end;margin-top:8px;font-size:11.5px;color:var(--muted)}.gbHmL i{display:inline-block;width:14px;height:10px;border-radius:2px}
.gbSon{margin:6px 0 10px;font-size:16px}
@media (max-width:1200px){.gbK{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media (max-width:860px){.gbG2{grid-template-columns:minmax(0,1fr)}}
@media (max-width:600px){.gbK{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.gbKp{padding:10px 12px}.gbKp .v{font-size:18px}
 .gbP{flex-wrap:nowrap;overflow-x:auto;padding-bottom:2px;scrollbar-width:none}.gbP::-webkit-scrollbar{display:none}
 .gbM{margin-left:0;max-width:100%;overflow-x:auto}.gbCh{gap:8px}.gbIs{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.gbI{padding:9px 10px}.gbI i{width:30px;height:30px}
 .gbHm{grid-template-columns:28px repeat(24,minmax(0,1fr));gap:1px}.gbHm .x:nth-child(odd){visibility:hidden}}
</style></head>"""
s = s.replace('</head>', CSS, 1)

JS = r"""
// ---------- GENELBAKIS_PANEL: satış panosu ----------
(function () {
  const $e = (x) => document.getElementById(x); if (!$e('gbK')) return;
  const RENK = '#2563eb', ONCE = '#64748b', SEQ = ['#eff6ff', '#bfdbfe', '#60a5fa', '#2563eb', '#1e3a8a'];
  const AY = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'], AYU = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'], GUN = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
  const tl = (n) => '₺' + (+n || 0).toLocaleString('tr-TR', { maximumFractionDigits: 0 }), tl2 = (n) => '₺' + (+n || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const kisa = (n) => { n = +n || 0; const a = Math.abs(n); return a >= 1e6 ? (n / 1e6).toLocaleString('tr-TR', { maximumFractionDigits: 1 }) + ' Mn' : a >= 1e4 ? (n / 1e3).toLocaleString('tr-TR', { maximumFractionDigits: 1 }) + ' B' : Math.round(n).toLocaleString('tr-TR'); };
  const sayi = (n) => (+n || 0).toLocaleString('tr-TR', { maximumFractionDigits: 1 });
  const gun0 = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const ekle = (d, g) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + g);
  const iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const tarihY = (d) => d.getDate() + ' ' + AYU[d.getMonth()] + ' ' + d.getFullYear();
  // ---- veri ----
  const gecerliKart = (o) => !(o.payment_method === 'card' && !['odendi', 'iade', 'iptal'].includes(o.payment_status)); // ödenmemiş kart siparişi sipariş değildir
  let EK = [], yukleniyor = null, tumYuklendi = false;
  const tum = () => { const M = new Map(); [...((window.GERCEK && GERCEK.siparisler) || []), ...EK].forEach((o) => { if (o && o.order_no != null && !M.has(o.order_no)) M.set(o.order_no, o); }); return [...M.values()].filter(gecerliKart); };
  const enEski = () => { const L = tum(); return L.length ? Math.min(...L.map((o) => Date.parse(o.created_at))) : Infinity; };
  async function yeterli(bas) { // seçilen aralık gömülü 500 siparişten eskiye uzanıyorsa sayfalı yükle
    const G = (window.GERCEK && GERCEK.siparisler) || []; if (tumYuklendi || G.length < 500 || enEski() <= +bas) return;
    if (yukleniyor) return yukleniyor;
    yukleniyor = (async () => { $e('gbY').textContent = 'Eski siparişler yükleniyor…';
      try { for (let pg = 1; pg <= 30; pg++) { const d = await sipApi('/orders?per_page=100&page=' + pg, 'GET'); if (!Array.isArray(d) || !d.length) { tumYuklendi = true; break; } EK.push(...d); if (d.length < 100) { tumYuklendi = true; break; } if (Math.min(...d.map((o) => Date.parse(o.created_at))) < +bas) break; } }
      catch (x) { $e('gbY').textContent = 'Eski siparişler yüklenemedi; grafik yalnız son 500 siparişi içeriyor.'; yukleniyor = null; return; }
      $e('gbY').textContent = ''; yukleniyor = null; })();
    return yukleniyor;
  }
  // ---- aralık ----
  const PRE = [['bugun', 'Bugün'], ['dun', 'Dün'], ['7', 'Son 7 gün'], ['30', 'Son 30 gün'], ['ay', 'Bu ay'], ['gay', 'Geçen ay'], ['90', 'Son 90 gün'], ['yil', 'Bu yıl'], ['ozel', 'Özel aralık']];
  let D = { p: '30', gr: null, kar: true, olcu: 'ciro', ustab: 'adet', ob: null, os: null, tablo: false };
  try { D = { ...D, ...JSON.parse(localStorage.getItem('te_gb') || '{}') }; } catch (x) {}
  const kaydet = () => { try { localStorage.setItem('te_gb', JSON.stringify(D)); } catch (x) {} };
  function aralik() { const n = new Date(), b0 = gun0(n); let bas, bit, obas, obit;
    const ayBas = (y, m) => new Date(y, m, 1);
    if (D.p === 'bugun') { bas = b0; bit = ekle(b0, 1); obas = ekle(b0, -1); obit = b0; }
    else if (D.p === 'dun') { bas = ekle(b0, -1); bit = b0; obas = ekle(b0, -2); obit = ekle(b0, -1); }
    else if (D.p === 'ay') { bas = ayBas(n.getFullYear(), n.getMonth()); bit = ekle(b0, 1); obas = ayBas(n.getFullYear(), n.getMonth() - 1); obit = new Date(Math.min(+ekle(obas, Math.round((bit - bas) / 864e5)), +bas)); }
    else if (D.p === 'gay') { bas = ayBas(n.getFullYear(), n.getMonth() - 1); bit = ayBas(n.getFullYear(), n.getMonth()); obas = ayBas(n.getFullYear(), n.getMonth() - 2); obit = bas; }
    else if (D.p === 'yil') { bas = new Date(n.getFullYear(), 0, 1); bit = ekle(b0, 1); obas = new Date(n.getFullYear() - 1, 0, 1); obit = new Date(n.getFullYear() - 1, n.getMonth(), n.getDate() + 1); }
    else if (D.p === 'ozel' && D.ob && D.os) { bas = new Date(D.ob + 'T00:00:00'); bit = ekle(new Date(D.os + 'T00:00:00'), 1); if (bit <= bas) bit = ekle(bas, 1); const g = Math.round((bit - bas) / 864e5); obas = ekle(bas, -g); obit = bas; }
    else { const g = +D.p || 30; bas = ekle(b0, -(g - 1)); bit = ekle(b0, 1); obas = ekle(bas, -g); obit = bas; }
    return { bas, bit, obas, obit, gunSay: Math.max(1, Math.round((bit - bas) / 864e5)) }; }
  const varsayilanGrup = (g) => g <= 1 ? 'saat' : g <= 45 ? 'gun' : g <= 180 ? 'hafta' : 'ay';
  // dönemi kovalara böl: [{ a, b, ad, uzun }]
  function kovalar(bas, bit, gr) { const K = []; let t = new Date(bas);
    if (gr === 'saat') { for (let h = 0; h < 24 * Math.max(1, Math.round((bit - bas) / 864e5)); h++) { const a = new Date(+bas + h * 36e5); if (a >= bit) break; K.push({ a, b: new Date(+a + 36e5), ad: String(a.getHours()).padStart(2, '0') + ':00', uzun: a.getDate() + ' ' + AY[a.getMonth()] + ' ' + String(a.getHours()).padStart(2, '0') + ':00–' + String((a.getHours() + 1) % 24).padStart(2, '0') + ':00' }); } return K; }
    if (gr === 'hafta') { const dg = (t.getDay() + 6) % 7; t = ekle(t, -dg); while (t < bit) { const b = ekle(t, 7), a = t < bas ? bas : t, bb = b > bit ? bit : b; K.push({ a, b: bb, ad: a.getDate() + ' ' + AY[a.getMonth()], uzun: a.getDate() + ' ' + AY[a.getMonth()] + ' – ' + ekle(bb, -1).getDate() + ' ' + AY[ekle(bb, -1).getMonth()] }); t = b; } return K; }
    if (gr === 'ay') { t = new Date(t.getFullYear(), t.getMonth(), 1); while (t < bit) { const b = new Date(t.getFullYear(), t.getMonth() + 1, 1), a = t < bas ? bas : t; K.push({ a, b: b > bit ? bit : b, ad: AY[t.getMonth()] + (t.getMonth() === 0 || K.length === 0 ? ' ' + String(t.getFullYear()).slice(2) : ''), uzun: AYU[t.getMonth()] + ' ' + t.getFullYear() }); t = b; } return K; }
    while (t < bit) { const b = ekle(t, 1); K.push({ a: t, b, ad: t.getDate() + ' ' + AY[t.getMonth()], uzun: t.getDate() + ' ' + AYU[t.getMonth()] + ' ' + t.getFullYear() + ', ' + ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'][t.getDay()] }); t = b; } return K; }
  // ---- ölçüler ----
  const gecer = (o) => !['iptal', 'iade'].includes(o.status);
  const adet = (o) => (o.items || []).reduce((t, x) => t + Math.max(0, (+x.quantity || 0) - (+x.cancelled_quantity || 0) - (+x.returned_quantity || 0)), 0);
  const kimlik = (o) => { const c = o.customer || {}; return String(c.email || '').trim().toLowerCase() || String(c.phone || '').replace(/\D/g, '').slice(-10) || 'sip' + o.order_no; };
  function ozet(L, ilkler, a, b) { const G = L.filter(gecer), ciro = G.reduce((t, o) => t + (+o.total || 0), 0), n = G.length, ip = L.filter((o) => !gecer(o));
    const yeni = new Set(G.filter((o) => { const f = ilkler.get(kimlik(o)); return f != null && f >= +a && f < +b; }).map(kimlik)).size;
    return { ciro, n, ort: n ? ciro / n : 0, urun: G.reduce((t, o) => t + adet(o), 0), yeni, iptal: ip.length, iptalT: ip.reduce((t, o) => t + (+o.total || 0), 0), havale: G.filter((o) => o.status === 'odeme_bekleniyor') }; }
  const OLCU = { ciro: ['Ciro', (z) => z.ciro, tl, tl2], siparis: ['Sipariş', (z) => z.n, sayi, sayi], ort: ['Ortalama sepet', (z) => z.ort, tl, tl2], urun: ['Ürün adedi', (z) => z.urun, sayi, sayi] };
  // ---- çizim yardımcıları ----
  const NS = 'http://www.w3.org/2000/svg', el = (t, a) => { const x = document.createElementNS(NS, t); for (const k in a) x.setAttribute(k, a[k]); return x; };
  const tik = (mx) => { if (!(mx > 0)) return [0, 1, 2, 3, 4]; const ham = mx / 4, us = Math.pow(10, Math.floor(Math.log10(ham))), adim = [1, 2, 2.5, 5, 10].map((m) => m * us).find((m) => m >= ham) || us * 10; return [0, 1, 2, 3, 4].map((i) => i * adim); };
  function spark(v, ters) { const w = 120, h = 30, mx = Math.max(...v, 0), mn = 0, n = v.length; if (n < 2) return ''; const X = (i) => (i / (n - 1)) * (w - 4) + 2, Y = (x) => h - 3 - (mx > mn ? ((x - mn) / (mx - mn)) * (h - 8) : 0);
    const d = v.map((x, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(x).toFixed(1)).join(' ');
    return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><path d="${d} L${X(n - 1).toFixed(1)} ${h} L${X(0).toFixed(1)} ${h}Z" fill="${RENK}" fill-opacity=".08"/><path d="${d}" fill="none" stroke="${RENK}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>`; }
  const degisim = (a, b, ters) => { if (!(b > 0)) return a > 0 ? '<span>önceki dönemde yok</span>' : '<span>—</span>'; const p = (a - b) / b * 100, iyi = ters ? p <= 0 : p >= 0;
    return `<b class="${Math.abs(p) < 0.05 ? '' : iyi ? 'up' : 'dn'}">${p > 0.05 ? '▲' : p < -0.05 ? '▼' : '●'} %${Math.abs(p).toLocaleString('tr-TR', { maximumFractionDigits: 1 })}</b><span>önceki döneme göre</span>`; };
  // ---- ana çizim ----
  let SON = null;
  async function ciz() {
    if ((location.hash || '#genel') !== '#genel' && location.hash !== '') return;
    const R = aralik(); await yeterli(R.obas);
    const gr = D.gr && (D.gr !== 'saat' || R.gunSay <= 2) ? D.gr : varsayilanGrup(R.gunSay); $e('gbGr').value = gr;
    $e('gbGr').querySelector('[value="saat"]').disabled = R.gunSay > 2;
    const L = tum(), ilk = new Map(); L.filter(gecer).sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at)).forEach((o) => { const k = kimlik(o); if (!ilk.has(k)) ilk.set(k, Date.parse(o.created_at)); });
    const ara = (a, b) => L.filter((o) => { const t = Date.parse(o.created_at); return t >= +a && t < +b; });
    const B = ara(R.bas, R.bit), O = ara(R.obas, R.obit), zB = ozet(B, ilk, R.bas, R.bit), zO = ozet(O, ilk, R.obas, R.obit);
    const K = kovalar(R.bas, R.bit, gr), sure = R.bas - R.obas, KO = K.map((k) => ({ a: new Date(+k.a - sure), b: new Date(+k.b - sure) }));
    const kz = K.map((k) => ozet(ara(k.a, k.b), ilk, k.a, k.b)), koz = KO.map((k) => ozet(ara(k.a, k.b), ilk, k.a, k.b));
    SON = { R, gr, K, kz, koz, zB, zO };
    $e('gbP').innerHTML = PRE.map(([k, ad]) => `<button type="button" data-p="${k}" class="${D.p === k ? 'on' : ''}" aria-pressed="${D.p === k}">${ad}</button>`).join('');
    $e('gbO').hidden = D.p !== 'ozel'; if (D.p === 'ozel') { $e('gbOB').value = D.ob || iso(R.bas); $e('gbOS').value = D.os || iso(ekle(R.bit, -1)); }
    $e('gbA').textContent = (R.gunSay === 1 ? tarihY(R.bas) : tarihY(R.bas) + ' – ' + tarihY(ekle(R.bit, -1))) + (D.kar ? ' · önceki: ' + (Math.round((R.obit - R.obas) / 864e5) <= 1 ? tarihY(R.obas) : tarihY(R.obas) + ' – ' + tarihY(ekle(R.obit, -1))) : '');
    $e('gbKar').checked = !!D.kar;
    // Bekleyen işler (tarihten bağımsız, şu anki durum)
    const H = L.filter((o) => o.status === 'odeme_bekleniyor'), Y = L.filter((o) => o.status === 'yeni'), Hz = L.filter((o) => o.status === 'hazirlaniyor'), Kg = Hz.filter((o) => !o.shipment), gec = L.filter((o) => ['yeni', 'odeme_bekleniyor', 'hazirlaniyor'].includes(o.status) && Date.now() - Date.parse(o.created_at) > 2 * 864e5);
    const stok = (($e('sStok') || {}).textContent || '').trim();
    const IK = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
    const is = [['yeni', Y.length + H.length, 'Yeni sipariş', H.length ? H.length + ' tanesi havale bekliyor · ' + tl(H.reduce((t, o) => t + (+o.total || 0), 0)) : 'İşleme alınmayı bekliyor', '#eff6ff', '#1d4ed8', IK('<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/>')],
      ['haz', Hz.length, 'Hazırlanacak', Kg.length + ' tanesi kargo bilgisi bekliyor', '#fff7ed', '#c2410c', IK('<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5"/>')],
      ['gec', gec.length, '2 günü geçen', 'Tamamlanmamış, 48 saatten eski', '#fef2f2', '#b42318', IK('<path d="M12 3 2 21h20z"/><path d="M12 10v5M12 18h.01"/>')],
      ['stok', stok === '' ? '–' : stok, 'Stokta olmayan ürün', 'Ürünler listesinde görün', '#f5f3ff', '#6d28d9', IK('<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/>')]];
    $e('gbIs').innerHTML = is.map(([k, n, ad, alt, bg, fg, ik]) => `<button type="button" class="gbI${+n === 0 ? ' z' : ''}" data-is="${k}"><i style="background:${bg};color:${fg}">${ik}</i><div><b>${esc(String(n))}</b><span>${esc(ad)}<br>${esc(alt)}</span></div></button>`).join('');
    // KPI kartları
    const KP = [['Ciro', tl(zB.ciro), zB.ciro, zO.ciro, kz.map((z) => z.ciro), 0, zB.havale.length ? 'Havale bekleyen: ' + tl(zB.havale.reduce((t, o) => t + (+o.total || 0), 0)) : ''], ['Sipariş', sayi(zB.n), zB.n, zO.n, kz.map((z) => z.n)], ['Ortalama sepet', tl(zB.ort), zB.ort, zO.ort, kz.map((z) => z.ort)],
      ['Satılan ürün', sayi(zB.urun) + ' adet', zB.urun, zO.urun, kz.map((z) => z.urun)], ['Yeni müşteri', sayi(zB.yeni), zB.yeni, zO.yeni, kz.map((z) => z.yeni)], ['İptal / iade', sayi(zB.iptal), zB.iptal, zO.iptal, kz.map((z) => z.iptal), 1, zB.iptal ? tl(zB.iptalT) + ' tutarında' : '']];
    $e('gbK').innerHTML = KP.map(([ad, v, a, b, sp, ters, not]) => `<div class="gbKp"><span class="l">${ad}</span><div class="v" title="${esc(v)}">${v}</div><div class="d">${D.kar ? degisim(a, b, ters) : ''}${not ? `<span>${esc(not)}</span>` : ''}</div>${spark(sp)}</div>`).join('');
    // Grafik
    $e('gbM').innerHTML = Object.entries(OLCU).map(([k, [ad]]) => `<button type="button" role="tab" data-o="${k}" aria-selected="${D.olcu === k}" class="${D.olcu === k ? 'on' : ''}">${ad}</button>`).join('');
    grafik(); listeler(B.filter(gecer));
  }
  function grafik() {
    if (!SON) return; const { K, kz, koz, gr, R } = SON, [ad, f, fmt, fmtT] = OLCU[D.olcu] || OLCU.ciro, v = kz.map(f), vo = koz.map(f), kar = !!D.kar;
    $e('gbCt').textContent = ad; $e('gbCs').textContent = { saat: 'saatlik', gun: 'günlük', hafta: 'haftalık', ay: 'aylık' }[gr] + ' · toplam ' + fmtT(f(SON.zB)) + (kar ? ' · önceki dönem ' + fmtT(f(SON.zO)) : '');
    $e('gbL').innerHTML = `<span><i></i>Bu dönem</span>${kar ? '<span><i class="o"></i>Önceki dönem</span>' : ''}`;
    const W = $e('gbW'), w = Math.max(280, W.clientWidth || 600), mob = w < 560, h = mob ? 220 : 280, pl = mob ? 40 : 52, pr = 12, pt = 12, pb = 28;
    const mx = Math.max(...v, ...(kar ? vo : []), 0), T = tik(mx), tep = T[T.length - 1] || 1, n = v.length;
    const X = (i) => pl + (n <= 1 ? (w - pl - pr) / 2 : (i / (n - 1)) * (w - pl - pr)), Yy = (x) => pt + (1 - x / tep) * (h - pt - pb);
    const svg = el('svg', { viewBox: `0 0 ${w} ${h}`, height: h, role: 'img', 'aria-label': ad + ' grafiği; ayrıntı için tablo görünümünü kullanın' });
    T.forEach((t) => { svg.appendChild(el('line', { x1: pl, x2: w - pr, y1: Yy(t), y2: Yy(t), stroke: t ? '#eef1f5' : '#cbd5e1', 'stroke-width': 1 })); const tx = el('text', { x: pl - 8, y: Yy(t) + 4, 'text-anchor': 'end' }); tx.textContent = D.olcu === 'ciro' || D.olcu === 'ort' ? '₺' + kisa(t) : kisa(t); svg.appendChild(tx); });
    { const adim = Math.max(1, Math.ceil(n / (mob ? 5 : 8))), ara = mob ? 52 : 64, sec = []; for (let i = 0; i < n; i += adim) sec.push(i);
      if (n > 1 && sec[sec.length - 1] !== n - 1) { if (X(n - 1) - X(sec[sec.length - 1]) < ara) sec.pop(); sec.push(n - 1); } // son etiket her zaman görünür, çakışan önceki düşer
      sec.forEach((i) => { const tx = el('text', { x: X(i), y: h - 8, 'text-anchor': n === 1 ? 'middle' : i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle' }); tx.textContent = K[i].ad; svg.appendChild(tx); }); }
    const yol = (A) => A.map((x, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Yy(x).toFixed(1)).join(' ');
    if (kar) svg.appendChild(el('path', { d: yol(vo), fill: 'none', stroke: ONCE, 'stroke-width': 2, 'stroke-dasharray': '5 4', 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
    if (n > 1) svg.appendChild(el('path', { d: yol(v) + ` L${X(n - 1).toFixed(1)} ${Yy(0)} L${X(0).toFixed(1)} ${Yy(0)}Z`, fill: RENK, 'fill-opacity': '.07' }));
    svg.appendChild(el('path', { d: yol(v), fill: 'none', stroke: RENK, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
    if (n <= 40) v.forEach((x, i) => svg.appendChild(el('circle', { cx: X(i), cy: Yy(x), r: n <= 14 ? 3.5 : 2.5, fill: '#fff', stroke: RENK, 'stroke-width': 2 })));
    const kr = el('line', { y1: pt, y2: h - pb, stroke: '#94a3b8', 'stroke-width': 1, visibility: 'hidden' }), d1 = el('circle', { r: 5, fill: RENK, stroke: '#fff', 'stroke-width': 2, visibility: 'hidden' }), d2 = el('circle', { r: 4, fill: ONCE, stroke: '#fff', 'stroke-width': 2, visibility: 'hidden' });
    svg.append(kr, d2, d1);
    const hit = el('rect', { x: pl, y: 0, width: w - pl - pr, height: h, class: 'hit', tabindex: 0, 'aria-label': 'Grafikte değerleri gezmek için sol ve sağ ok tuşlarını kullanın' }); svg.appendChild(hit);
    const tip = $e('gbTip'); let aktif = -1;
    const goster = (i) => { if (i < 0 || i >= n) return; aktif = i; const x = X(i); [kr].forEach((z) => { z.setAttribute('x1', x); z.setAttribute('x2', x); z.setAttribute('visibility', 'visible'); });
      d1.setAttribute('cx', x); d1.setAttribute('cy', Yy(v[i])); d1.setAttribute('visibility', 'visible'); if (kar) { d2.setAttribute('cx', x); d2.setAttribute('cy', Yy(vo[i])); d2.setAttribute('visibility', 'visible'); }
      tip.replaceChildren(); const hd = document.createElement('div'); hd.className = 'h'; hd.textContent = K[i].uzun; tip.appendChild(hd);
      const satir = (cls, ad2, deger) => { const r = document.createElement('div'); r.className = 'r'; const sp = document.createElement('span'), ii = document.createElement('i'); if (cls) ii.className = cls; sp.append(ii, document.createTextNode(ad2)); const b = document.createElement('b'); b.textContent = deger; r.append(sp, b); tip.appendChild(r); };
      satir('', 'Bu dönem', fmtT(v[i])); if (kar) { satir('o', 'Önceki', fmtT(vo[i])); if (vo[i] > 0) { const p = (v[i] - vo[i]) / vo[i] * 100, f2 = document.createElement('div'); f2.className = 'f'; f2.style.color = p >= 0 ? '#15803d' : '#b42318'; f2.textContent = (p >= 0 ? '▲ %' : '▼ %') + Math.abs(p).toLocaleString('tr-TR', { maximumFractionDigits: 1 }); tip.appendChild(f2); } }
      tip.hidden = false; const tw = tip.offsetWidth || 160; tip.style.left = Math.max(0, Math.min(w - tw, x + 12 + tw > w ? x - tw - 12 : x + 12)) + 'px'; tip.style.top = '8px'; };
    const gizle = () => { aktif = -1; tip.hidden = true; [kr, d1, d2].forEach((z) => z.setAttribute('visibility', 'hidden')); };
    const enYakin = (cx) => { const r = svg.getBoundingClientRect(), x = (cx - r.left) * (w / r.width); return n <= 1 ? 0 : Math.max(0, Math.min(n - 1, Math.round((x - pl) / ((w - pl - pr) / (n - 1))))); };
    hit.addEventListener('pointermove', (e) => goster(enYakin(e.clientX))); hit.addEventListener('pointerdown', (e) => goster(enYakin(e.clientX))); hit.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') gizle(); });
    hit.addEventListener('focus', () => goster(aktif < 0 ? n - 1 : aktif)); hit.addEventListener('blur', gizle);
    hit.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') { e.preventDefault(); goster(Math.min(n - 1, aktif + 1)); } else if (e.key === 'ArrowLeft') { e.preventDefault(); goster(Math.max(0, aktif - 1)); } else if (e.key === 'Escape') gizle(); });
    W.querySelectorAll('svg').forEach((x) => x.remove()); W.insertBefore(svg, tip); gizle();
    // tablo görünümü
    $e('gbTb').setAttribute('aria-pressed', String(!!D.tablo)); $e('gbT').hidden = !D.tablo;
    if (D.tablo) $e('gbT').innerHTML = `<table><thead><tr><th>Dönem</th><th class="n">Bu dönem</th>${kar ? '<th class="n">Önceki dönem</th><th class="n">Değişim</th>' : ''}</tr></thead><tbody>${K.map((k, i) => `<tr><td>${esc(k.uzun)}</td><td class="n">${fmtT(v[i])}</td>${kar ? `<td class="n">${fmtT(vo[i])}</td><td class="n">${vo[i] > 0 ? ((v[i] - vo[i]) / vo[i] * 100 >= 0 ? '+' : '−') + '%' + Math.abs((v[i] - vo[i]) / vo[i] * 100).toLocaleString('tr-TR', { maximumFractionDigits: 1 }) : '—'}</td>` : ''}</tr>`).join('')}</tbody></table>`;
  }
  function cubuk(R, ad, deger, alt, oran) { return `<div class="gbBr"><div class="t"><span title="${esc(ad)}">${esc(ad)}</span><b>${deger}${alt ? `<small>${alt}</small>` : ''}</b></div><div class="b" role="img" aria-label="${esc(ad)}: ${esc(String(deger).replace(/<[^>]+>/g, ''))}"><i style="width:${Math.max(2, Math.round(oran * 100))}%"></i></div></div>`; }
  function listeler(G) {
    // En çok satanlar
    const U = {}; G.forEach((o) => (o.items || []).forEach((x) => { const q = Math.max(0, (+x.quantity || 0) - (+x.cancelled_quantity || 0) - (+x.returned_quantity || 0)); if (!q) return; const k = x.product_name || x.slug; U[k] = U[k] || { a: 0, c: 0 }; U[k].a += q; U[k].c += q * (+x.unit_price || 0); }));
    const us = D.ustab === 'ciro' ? 'c' : 'a', UL = Object.entries(U).sort((a, b) => b[1][us] - a[1][us]).slice(0, 8), umx = UL.length ? UL[0][1][us] : 0;
    $e('gbUs').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.v === D.ustab));
    $e('gbU').innerHTML = UL.length ? UL.map(([ad, x]) => cubuk(null, ad, us === 'c' ? tl(x.c) : sayi(x.a) + ' adet', us === 'c' ? sayi(x.a) + ' adet' : tl(x.c), umx ? x[us] / umx : 0)).join('') : '<p class="gbE">Bu dönemde satış yok.</p>';
    // Ödeme yöntemleri
    const OD = { card: 'Kredi / banka kartı', bank_transfer: 'Havale / EFT', cash_on_delivery: 'Kapıda ödeme', cash: 'Nakit / POS', gift_card: 'Hediye kartı', free: 'Ücretsiz' }, O = {}; G.forEach((o) => { const k = OD[o.payment_method] || 'Diğer'; O[k] = O[k] || { n: 0, t: 0 }; O[k].n++; O[k].t += +o.total || 0; });
    const top = G.reduce((t, o) => t + (+o.total || 0), 0), OL = Object.entries(O).sort((a, b) => b[1].t - a[1].t);
    $e('gbOd').innerHTML = OL.length ? OL.map(([ad, x]) => cubuk(null, ad, tl(x.t), x.n + ' sipariş · %' + (top ? Math.round(x.t / top * 100) : 0), top ? x.t / top : 0)).join('') : '<p class="gbE">Bu dönemde satış yok.</p>';
    // Satış kaynakları (Raporlar › Satış kaynakları ile aynı sınıflandırma)
    const KAN = { reklam: 'Reklam', sosyal: 'Sosyal medya', arama: 'Arama motoru (organik)', yz: 'Yapay zekâ', ileti: 'E-posta / SMS / bağlantı', dogrudan: 'Doğrudan', diger: 'Diğer siteler', yok: 'Kaynak kaydı yok' }, C = {};
    G.forEach((o) => { let kn = 'yok'; try { if (window.siparisKaynagi) kn = siparisKaynagi(o)[1]; } catch (x) {} C[kn] = C[kn] || { n: 0, t: 0 }; C[kn].n++; C[kn].t += +o.total || 0; });
    const CL = Object.entries(C).sort((a, b) => b[1].t - a[1].t);
    $e('gbKy').innerHTML = CL.length ? CL.map(([k, x]) => cubuk(null, KAN[k] || k, tl(x.t), x.n + ' sipariş', top ? x.t / top : 0)).join('') : '<p class="gbE">Bu dönemde satış yok.</p>';
    // Gün × saat yoğunluğu
    if (G.length < 5) { $e('gbHm').innerHTML = '<p class="gbE">Yoğunluk haritası için bu dönemde en az 5 sipariş gerekir.</p>'; return; }
    const M = Array.from({ length: 7 }, () => Array(24).fill(0)); G.forEach((o) => { const t = new Date(o.created_at); M[(t.getDay() + 6) % 7][t.getHours()]++; });
    const hmx = Math.max(...M.flat()), sv = (x) => x ? SEQ[Math.min(4, Math.ceil(x / hmx * 4))] : '#f1f5f9';
    let h = '<div class="gbHm"><span></span>' + Array.from({ length: 24 }, (_, i) => `<span class="x">${i}</span>`).join('');
    M.forEach((r, g) => { h += `<span>${GUN[g]}</span>` + r.map((x, s) => `<span class="c" tabindex="0" role="img" style="background:${sv(x)}" title="${GUN[g]} ${String(s).padStart(2, '0')}:00–${String((s + 1) % 24).padStart(2, '0')}:00 · ${x} sipariş" aria-label="${GUN[g]} saat ${s}: ${x} sipariş"></span>`).join(''); });
    $e('gbHm').innerHTML = h + `</div><div class="gbHmL">Az <i style="background:${SEQ[1]}"></i><i style="background:${SEQ[2]}"></i><i style="background:${SEQ[3]}"></i><i style="background:${SEQ[4]}"></i> Çok</div>`;
  }
  // ---- olaylar ----
  $e('gbP').addEventListener('click', (e) => { const b = e.target.closest('[data-p]'); if (!b) return; D.p = b.dataset.p; D.gr = null; if (D.p === 'ozel' && !(D.ob && D.os)) { const n = gun0(new Date()); D.ob = iso(ekle(n, -13)); D.os = iso(n); } kaydet(); ciz(); });
  $e('gbOU').onclick = () => { const a = $e('gbOB').value, b = $e('gbOS').value; if (!a || !b) return; D.ob = a <= b ? a : b; D.os = a <= b ? b : a; D.gr = null; kaydet(); ciz(); };
  $e('gbGr').onchange = () => { D.gr = $e('gbGr').value; kaydet(); ciz(); };
  $e('gbKar').onchange = () => { D.kar = $e('gbKar').checked; kaydet(); ciz(); };
  $e('gbM').addEventListener('click', (e) => { const b = e.target.closest('[data-o]'); if (!b) return; D.olcu = b.dataset.o; kaydet(); $e('gbM').querySelectorAll('button').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', String(x === b)); }); grafik(); });
  $e('gbTb').onclick = () => { D.tablo = !D.tablo; kaydet(); grafik(); };
  $e('gbUs').addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (!b || !SON) return; D.ustab = b.dataset.v; kaydet(); const R = SON.R; listeler(tum().filter((o) => { const t = Date.parse(o.created_at); return t >= +R.bas && t < +R.bit && gecer(o); })); });
  $e('gbIs').addEventListener('click', (e) => { const b = e.target.closest('[data-is]'); if (!b) return; const k = b.dataset.is;
    if (k === 'stok') { location.hash = '#urunler'; return; }
    try { if (typeof oTab !== 'undefined') oTab = k === 'haz' ? 'haz' : 'yeni'; } catch (x) {} location.hash = '#siparisler'; setTimeout(() => { try { oDraw(); } catch (x) {} }, 30); });
  let rz = 0; const yeniden = () => { clearTimeout(rz); rz = setTimeout(grafik, 120); };
  if (window.ResizeObserver) new ResizeObserver(yeniden).observe($e('gbW')); else addEventListener('resize', yeniden);
  addEventListener('hashchange', () => { if ((location.hash || '#genel') === '#genel') ciz(); });
  const basla = () => setTimeout(ciz, 50); if (document.readyState === 'loading') addEventListener('DOMContentLoaded', basla); else basla();
  window.gbCiz = ciz;
})();
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w', encoding='utf-8').write(s); print('genelbakis ok')
