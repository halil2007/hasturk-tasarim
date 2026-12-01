# Ayarlar › Tema (TEMA_PANEL): ana sayfa için kodsuz düzenleyici.
#  Solda bölüm/blok listesi (sürükle-bırak, göz, ⋯ menü: yukarı/aşağı, kopyala, sil), "+ Blok ekle" kütüphanesi (çizimli),
#  "Genel görünüm" sekmesi (renkler, köşe, yazı tipi, üst duyuru); sağda canlı önizleme (masaüstü/tablet/telefon).
#  Önizlemede bir bölüme tıklayınca ayar formu açılır. Değişiklikler taslağa kendiliğinden kaydedilir; "Yayınla" iki adımlı.
#  Veri: /theme (src/tohumexpress/tema.js). Görsel yükleme: POST /api/v1/images (mevcut uç).
# Kullanım: python3 scripts/tohumexpress-tema_panel.py [panel.html yolu]
import sys
P = sys.argv[1] if len(sys.argv) > 1 else '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'TEMA_PANEL' in s:
    print('tema zaten'); raise SystemExit

SEC = """<section id="v-tema"><!-- TEMA_PANEL --><div class="tmE">
 <div class="tmUst"><div class="tmUs"><a href="#ayarlar" class="tmGeri" aria-label="Geri">←</a><div><b>Tema</b><small id="tmDurum">Yükleniyor…</small></div></div>
  <div class="tmUa"><div class="tmCh" role="group" aria-label="Önizleme genişliği"><button type="button" data-cihaz="d" class="on" title="Masaüstü"><svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg></button><button type="button" data-cihaz="t" title="Tablet"><svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M11 18h2"/></svg></button><button type="button" data-cihaz="m" title="Telefon"><svg viewBox="0 0 24 24"><rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/></svg></button></div>
  <div class="tmMw"><button type="button" class="btn" id="tmDaha" aria-haspopup="true">Sürümler ▾</button><div class="tmMn" id="tmDahaM" hidden></div></div>
  <a class="btn" href="/" target="_blank" rel="noopener">Siteyi aç ↗</a><button type="button" class="btn pri" id="tmYay">Yayınla</button></div></div>
 <div class="tmGv">
  <aside class="tmSol"><div class="tmSek" role="tablist"><button type="button" class="on" data-sek="bolum">Bölümler</button><button type="button" data-sek="genel">Genel görünüm</button></div><div class="tmIc" id="tmIc"><p class="kN">Yükleniyor…</p></div></aside>
  <div class="tmSag"><div class="tmCer" id="tmCer"><iframe id="tmFr" title="Ana sayfa önizleme" loading="lazy"></iframe></div></div>
 </div>
 <div class="tmKt" id="tmKt" hidden><div class="tmKtK" role="dialog" aria-modal="true" aria-label="Blok ekle"><div class="tmKtU"><b>Blok ekle</b><button type="button" class="tmX" data-kapat aria-label="Kapat">×</button></div><div class="tmKtL" id="tmKtL"></div></div></div>
</div></section>
"""
a = '<section id="v-on-siparis">'
assert s.count(a) == 1
s = s.replace(a, SEC + a, 1)
a = 'const BASLIK = { '
assert a in s
s = s.replace(a, "const BASLIK = { tema: 'Tema', ", 1)

CSS = """<style>/* TEMA_PANEL */
#v-tema .tmE{display:flex;flex-direction:column;gap:12px;min-height:calc(100vh - 140px)}
.tmUst{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;background:#fff;border:1px solid var(--line);border-radius:14px;padding:10px 12px}
.tmUs{display:flex;align-items:center;gap:10px;min-width:0}.tmUs b{display:block;font-size:16px}.tmUs small{display:block;color:var(--muted);font-size:12.5px}.tmUs small.d{color:#b45309}.tmUs small.k{color:#047857}
.tmGeri{width:34px;height:34px;border-radius:9px;border:1px solid var(--line);display:grid;place-items:center;text-decoration:none;color:#334155;flex:none}
.tmUa{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.tmUa .btn{height:36px}
.tmCh{display:flex;border:1px solid var(--line);border-radius:10px;overflow:hidden}.tmCh button{border:0;background:#fff;width:38px;height:34px;display:grid;place-items:center;cursor:pointer;color:#64748b}.tmCh button+button{border-left:1px solid var(--line)}.tmCh button.on{background:#eff6ff;color:#1d4ed8}
.tmCh svg,.tmR svg,.tmB svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.tmMw{position:relative}.tmMn{position:absolute;right:0;top:42px;z-index:30;background:#fff;border:1px solid var(--line);border-radius:12px;box-shadow:0 14px 34px -14px rgba(15,23,42,.35);min-width:280px;max-width:min(360px,90vw);padding:6px;display:grid;gap:2px}
.tmMn button{border:0;background:none;text-align:left;padding:9px 10px;border-radius:8px;font:inherit;font-size:13.5px;cursor:pointer;color:#1e293b}.tmMn button:hover{background:#f1f5f9}.tmMn button.r{color:var(--red,#b42318)}.tmMn .ay{height:1px;background:var(--line);margin:4px 2px}.tmMn small{display:block;color:var(--muted);font-size:12px}.tmMn p{margin:6px 10px;color:var(--muted);font-size:12.5px}
.tmGv{display:grid;grid-template-columns:360px minmax(0,1fr);gap:12px;flex:1;min-height:0}
.tmSol{background:#fff;border:1px solid var(--line);border-radius:14px;display:flex;flex-direction:column;min-height:0;max-height:calc(100vh - 150px);position:sticky;top:76px}
.tmSek{display:flex;border-bottom:1px solid var(--line)}.tmSek button{flex:1;border:0;background:none;padding:12px 8px;font:inherit;font-size:13.5px;font-weight:600;color:#64748b;cursor:pointer;border-bottom:2px solid transparent}.tmSek button.on{color:#1d4ed8;border-bottom-color:#2563eb}
.tmIc{overflow:auto;padding:12px;flex:1;min-height:0}
.tmL{display:grid;gap:6px}.tmR{display:grid;grid-template-columns:18px minmax(0,1fr) auto auto;gap:8px;align-items:center;border:1px solid var(--line);border-radius:11px;padding:8px 8px 8px 6px;background:#fff;cursor:pointer;user-select:none}
.tmR:hover{border-color:#94a3b8}.tmR.sec{border-color:#2563eb;box-shadow:0 0 0 3px rgba(37,99,235,.1)}.tmR.gz .tmRa{opacity:.45;text-decoration:line-through}.tmR.drag{opacity:.4}.tmR.ust{box-shadow:0 -3px 0 #2563eb}.tmR.alt{box-shadow:0 3px 0 #2563eb}
.tmTut{color:#94a3b8;cursor:grab;font-size:14px;line-height:1;text-align:center}.tmRa{min-width:0}.tmRa b{display:block;font-size:13.5px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.tmRa small{display:block;font-size:11.5px;color:var(--muted)}
.tmR button{border:0;background:none;width:30px;height:30px;border-radius:8px;cursor:pointer;color:#475569;display:grid;place-items:center;font-size:17px;line-height:1}.tmR button:hover{background:#f1f5f9}
.tmEk{width:100%;margin-top:10px;border:1.5px dashed #93c5fd;background:#f8fbff;color:#1d4ed8;border-radius:11px;padding:11px;font:inherit;font-weight:600;cursor:pointer}.tmEk:hover{background:#eff6ff}
.tmFb{display:flex;align-items:center;gap:8px;margin:0 0 12px}.tmFb button{border:1px solid var(--line);background:#fff;border-radius:8px;height:32px;padding:0 10px;font:inherit;font-size:13px;cursor:pointer}.tmFb b{font-size:14.5px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tmF{display:grid;gap:12px}.tmF h4{margin:6px 0 0;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:#64748b}
.tmF label.a{display:grid;gap:5px;font-size:12.5px;font-weight:600;color:#334155}.tmF label.a small{font-weight:400;color:var(--muted)}
.tmF input[type=text],.tmF input[type=url],.tmF input[type=number],.tmF textarea,.tmF select{width:100%;box-sizing:border-box;border:1px solid var(--line);border-radius:9px;padding:8px 10px;font:inherit;font-size:13.5px;background:#fff;min-width:0}
.tmF textarea{min-height:76px;resize:vertical}.tmF .on2{border-color:#93c5fd;background:#f8fbff}
.tmF .ck{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:500;cursor:pointer}.tmF .ck input{width:16px;height:16px}
.tmF .iki{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.tmRk{display:flex;gap:6px;align-items:center}.tmRk input[type=color]{width:38px;height:34px;border:1px solid var(--line);border-radius:8px;padding:2px;background:#fff;flex:none}.tmRk input[type=text]{font-family:ui-monospace,Menlo,monospace}.tmRk button{border:1px solid var(--line);background:#fff;border-radius:8px;width:32px;height:34px;cursor:pointer;flex:none;color:#64748b}
.tmGs{display:grid;grid-template-columns:64px minmax(0,1fr);gap:8px;align-items:start}.tmGs .on{width:64px;height:64px;border-radius:9px;border:1px solid var(--line);background:#f8fafc center/cover no-repeat;display:grid;place-items:center;color:#94a3b8;font-size:11px;text-align:center}
.tmGs .al{display:grid;gap:6px}.tmGs .bt{display:flex;gap:6px}.tmGs .bt label,.tmGs .bt button{border:1px solid var(--line);background:#fff;border-radius:8px;height:30px;padding:0 10px;font-size:12.5px;font-weight:600;display:inline-flex;align-items:center;cursor:pointer;color:#334155}.tmGs .bt input{display:none}
.tmOg{border:1px solid var(--line);border-radius:11px;padding:10px;display:grid;gap:10px;background:#fcfdfe}.tmOgU{display:flex;align-items:center;gap:6px}.tmOgU b{flex:1;font-size:12.5px;color:#334155}.tmOgU button{border:1px solid var(--line);background:#fff;border-radius:7px;width:28px;height:28px;cursor:pointer;color:#475569;font-size:13px}
.tmOgE{border:1px dashed #cbd5e1;background:#fff;border-radius:9px;padding:8px;font:inherit;font-size:13px;font-weight:600;color:#1d4ed8;cursor:pointer}
.tmAl{border-top:1px solid var(--line);padding-top:10px;display:grid;gap:8px}.tmAl .or{font-size:11.5px;color:var(--muted);font-weight:400}.tmSf{font-size:11.5px;color:#1d4ed8;background:none;border:0;padding:0;cursor:pointer;justify-self:start}
.tmUr{display:grid;gap:6px}.tmUrS{display:grid;grid-template-columns:36px minmax(0,1fr) auto;gap:8px;align-items:center;border:1px solid var(--line);border-radius:9px;padding:5px 6px;background:#fff;font-size:12.5px}.tmUrS img,.tmUrS i{width:36px;height:36px;border-radius:6px;object-fit:cover;background:#f1f5f9;display:block}.tmUrS b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600}.tmUrS small{display:block;color:var(--muted)}.tmUrS button{border:0;background:none;cursor:pointer;color:#475569;font-size:15px;width:26px;height:26px;border-radius:6px}.tmUrS button:hover{background:#f1f5f9}
.tmUrB{max-height:240px;overflow:auto;display:grid;gap:4px;border:1px solid var(--line);border-radius:9px;padding:6px;background:#f8fafc}
.tmBil{font-size:12.5px;color:#475569;background:#f8fafc;border:1px solid var(--line);border-radius:9px;padding:8px 10px;line-height:1.5}
.tmSag{min-width:0}.tmCer{background:#e9edf2;border:1px solid var(--line);border-radius:14px;height:calc(100vh - 150px);position:sticky;top:76px;overflow:hidden;display:flex;justify-content:center}
.tmCer iframe{border:0;background:#fff;transform-origin:0 0;display:block;flex:none}.tmCer.t iframe,.tmCer.m iframe{box-shadow:0 10px 40px -10px rgba(15,23,42,.35);border-radius:14px;margin:12px 0}
.tmKt{position:fixed;inset:0;z-index:2000;background:rgba(15,23,42,.45);display:flex;align-items:center;justify-content:center;padding:16px}.tmKt[hidden]{display:none}
.tmKtK{background:#fff;border-radius:16px;width:min(880px,100%);max-height:88vh;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 30px 60px -20px rgba(0,0,0,.45)}.tmKtU{display:flex;justify-content:space-between;align-items:center;padding:14px 18px;border-bottom:1px solid var(--line)}.tmKtU b{font-size:16px}
.tmX{border:0;background:#f1f5f9;border-radius:9px;width:34px;height:34px;font-size:20px;cursor:pointer}
.tmKtL{padding:16px;overflow:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:12px}
.tmB{border:1px solid var(--line);border-radius:12px;background:#fff;padding:10px;text-align:left;cursor:pointer;font:inherit;display:grid;gap:6px}.tmB:hover{border-color:#2563eb;box-shadow:0 0 0 3px rgba(37,99,235,.08)}.tmB svg.c{width:100%;height:auto;stroke:none;background:#f8fafc;border-radius:8px}.tmB b{font-size:13.5px}.tmB small{color:var(--muted);font-size:12px;line-height:1.4}
@media (max-width:1100px){.tmGv{grid-template-columns:300px minmax(0,1fr)}}
@media (max-width:860px){.tmGv{grid-template-columns:1fr}.tmSol{position:static;max-height:none}.tmCer{position:static;height:72vh}.tmUa{width:100%}.tmUa .btn.pri{margin-left:auto}#v-tema .tmE{min-height:0}}
</style></head>"""
s = s.replace('</head>', CSS, 1)

JS = r"""
// TEMA_PANEL: Ayarlar › Tema (ana sayfa düzenleyici)
(function () {
  const $e = (i) => document.getElementById(i), E = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const TUR = {
    banner: { ad: 'Banner', ac: 'Tek görsel, 2-3-4’lü ızgara ya da kaydırmalı slider; başlık, alt metin ve düğme.' },
    urun: { ad: 'Ürün rafı', ac: 'Seçtiğiniz ürünler ya da kategori, indirimli, yeni ürünler.' },
    kategori: { ad: 'Kategori kartları', ac: 'Görselli kategori ya da sayfa bağlantıları.' },
    gorselmetin: { ad: 'Görsel + metin', ac: 'Yan yana görsel ve açıklama; düğmeli.' },
    metin: { ad: 'Metin', ac: 'Başlık, paragraflar ve isteğe bağlı düğme.' },
    duyuru: { ad: 'Duyuru şeridi', ac: 'Tek satırlık bilgi şeridi ve bağlantı.' },
    video: { ad: 'Video', ac: 'YouTube videosu (gizlilik modunda).' },
    sss: { ad: 'Sık sorulanlar', ac: 'Açılır soru-cevap listesi.' },
    rozet: { ad: 'Güven rozetleri', ac: 'Simgeli kısa bilgiler: kargo, ödeme, destek…' },
    bosluk: { ad: 'Boşluk / ayraç', ac: 'Bölümler arasına boşluk ya da çizgi.' },
  };
  const KUT = [ // kütüphane: [tür, başlangıç ayarı, ad, çizim]
    ['banner', { duzen: '1', oran: '21/9', ogeler: [{ konum: 'sol', koyu: true }] }, 'Tek banner', 'b1'], ['banner', { duzen: '2', oran: '16/9', ogeler: [{ konum: 'alt', koyu: true }, { konum: 'alt', koyu: true }] }, '2’li banner', 'b2'],
    ['banner', { duzen: '3', oran: '4/3', ogeler: [{ konum: 'alt', koyu: true }, { konum: 'alt', koyu: true }, { konum: 'alt', koyu: true }] }, '3’lü banner', 'b3'], ['banner', { duzen: '4', oran: '1/1', ogeler: [{ konum: 'alt', koyu: true }, { konum: 'alt', koyu: true }, { konum: 'alt', koyu: true }, { konum: 'alt', koyu: true }] }, '4’lü banner', 'b4'],
    ['banner', { duzen: 'slider', oran: '21/9', otomatik: true, ogeler: [{ konum: 'sol', koyu: true }, { konum: 'sol', koyu: true }] }, 'Slider (kaydırmalı)', 'sl'],
    ['urun', { kaynak: 'elle', adet: 8, sutun: 4, stoktaki: true }, 'Ürün rafı', 'ur'], ['kategori', { sutun: 4, stil: 'kart', ogeler: [{}, {}, {}, {}] }, 'Kategori kartları', 'kt'],
    ['gorselmetin', { yon: 'sol' }, 'Görsel + metin', 'gm'], ['metin', { hiza: 'sol' }, 'Metin', 'mt'], ['duyuru', {}, 'Duyuru şeridi', 'dy'], ['video', { oran: '16/9' }, 'Video', 'vd'],
    ['sss', { ogeler: [{}, {}] }, 'Sık sorulanlar', 'ss'], ['rozet', { ogeler: [{ ikon: 'kargo' }, { ikon: 'guvenli' }, { ikon: 'destek' }, { ikon: 'iade' }] }, 'Güven rozetleri', 'rz'], ['bosluk', { yukseklik: 40 }, 'Boşluk / ayraç', 'bs'],
  ];
  const CIZ = { // kütüphane çizimleri (160×90)
    b1: '<rect x="8" y="10" width="144" height="70" rx="6" fill="#cbd5e1"/><rect x="18" y="32" width="60" height="8" rx="3" fill="#fff"/><rect x="18" y="46" width="40" height="6" rx="3" fill="#fff" opacity=".8"/><rect x="18" y="58" width="30" height="10" rx="5" fill="#2563eb"/>',
    b2: '<rect x="8" y="16" width="70" height="58" rx="6" fill="#cbd5e1"/><rect x="82" y="16" width="70" height="58" rx="6" fill="#94a3b8"/><rect x="14" y="60" width="40" height="6" rx="3" fill="#fff"/><rect x="88" y="60" width="40" height="6" rx="3" fill="#fff"/>',
    b3: '<rect x="8" y="20" width="45" height="50" rx="6" fill="#cbd5e1"/><rect x="57" y="20" width="46" height="50" rx="6" fill="#94a3b8"/><rect x="107" y="20" width="45" height="50" rx="6" fill="#cbd5e1"/>',
    b4: '<rect x="8" y="24" width="33" height="42" rx="5" fill="#cbd5e1"/><rect x="45" y="24" width="33" height="42" rx="5" fill="#94a3b8"/><rect x="82" y="24" width="33" height="42" rx="5" fill="#cbd5e1"/><rect x="119" y="24" width="33" height="42" rx="5" fill="#94a3b8"/>',
    sl: '<rect x="8" y="10" width="144" height="64" rx="6" fill="#cbd5e1"/><circle cx="20" cy="42" r="7" fill="#fff"/><circle cx="140" cy="42" r="7" fill="#fff"/><rect x="66" y="80" width="10" height="4" rx="2" fill="#2563eb"/><rect x="80" y="80" width="5" height="4" rx="2" fill="#94a3b8"/><rect x="89" y="80" width="5" height="4" rx="2" fill="#94a3b8"/>',
    ur: '<rect x="8" y="10" width="60" height="7" rx="3" fill="#94a3b8"/><g fill="#e2e8f0" stroke="#cbd5e1"><rect x="8" y="24" width="32" height="56" rx="5"/><rect x="45" y="24" width="32" height="56" rx="5"/><rect x="82" y="24" width="32" height="56" rx="5"/><rect x="119" y="24" width="32" height="56" rx="5"/></g><g fill="#94a3b8"><rect x="12" y="62" width="22" height="4" rx="2"/><rect x="49" y="62" width="22" height="4" rx="2"/><rect x="86" y="62" width="22" height="4" rx="2"/><rect x="123" y="62" width="22" height="4" rx="2"/></g>',
    kt: '<g fill="#cbd5e1"><rect x="8" y="14" width="33" height="33" rx="6"/><rect x="45" y="14" width="33" height="33" rx="6"/><rect x="82" y="14" width="33" height="33" rx="6"/><rect x="119" y="14" width="33" height="33" rx="6"/></g><g fill="#94a3b8"><rect x="12" y="54" width="24" height="5" rx="2"/><rect x="49" y="54" width="24" height="5" rx="2"/><rect x="86" y="54" width="24" height="5" rx="2"/><rect x="123" y="54" width="24" height="5" rx="2"/></g>',
    gm: '<rect x="8" y="12" width="68" height="66" rx="6" fill="#cbd5e1"/><rect x="86" y="24" width="56" height="8" rx="3" fill="#64748b"/><g fill="#cbd5e1"><rect x="86" y="38" width="64" height="4" rx="2"/><rect x="86" y="46" width="58" height="4" rx="2"/><rect x="86" y="54" width="50" height="4" rx="2"/></g><rect x="86" y="64" width="30" height="9" rx="4.5" fill="#2563eb"/>',
    mt: '<rect x="20" y="16" width="80" height="9" rx="3" fill="#64748b"/><g fill="#cbd5e1"><rect x="20" y="32" width="120" height="4" rx="2"/><rect x="20" y="40" width="112" height="4" rx="2"/><rect x="20" y="48" width="118" height="4" rx="2"/><rect x="20" y="56" width="90" height="4" rx="2"/></g><rect x="20" y="66" width="30" height="9" rx="4.5" fill="#2563eb"/>',
    dy: '<rect x="8" y="34" width="144" height="22" rx="6" fill="#dcfce7"/><rect x="34" y="42" width="70" height="6" rx="3" fill="#15803d"/><rect x="110" y="42" width="18" height="6" rx="3" fill="#15803d" opacity=".6"/>',
    vd: '<rect x="24" y="10" width="112" height="70" rx="6" fill="#1f2937"/><path d="M73 33l18 12-18 12z" fill="#fff"/>',
    ss: '<g fill="#fff" stroke="#cbd5e1"><rect x="16" y="12" width="128" height="16" rx="5"/><rect x="16" y="33" width="128" height="16" rx="5"/><rect x="16" y="54" width="128" height="16" rx="5"/></g><g fill="#94a3b8"><rect x="24" y="18" width="70" height="4" rx="2"/><rect x="24" y="39" width="60" height="4" rx="2"/><rect x="24" y="60" width="76" height="4" rx="2"/></g>',
    rz: '<g fill="#eef2f7"><rect x="8" y="26" width="33" height="38" rx="6"/><rect x="45" y="26" width="33" height="38" rx="6"/><rect x="82" y="26" width="33" height="38" rx="6"/><rect x="119" y="26" width="33" height="38" rx="6"/></g><g fill="#16a34a"><circle cx="24.5" cy="40" r="6"/><circle cx="61.5" cy="40" r="6"/><circle cx="98.5" cy="40" r="6"/><circle cx="135.5" cy="40" r="6"/></g>',
    bs: '<rect x="8" y="12" width="144" height="18" rx="4" fill="#e2e8f0"/><path d="M16 45h128" stroke="#94a3b8" stroke-dasharray="4 4"/><rect x="8" y="60" width="144" height="18" rx="4" fill="#e2e8f0"/>',
  };
  const IKONLAR = [['kargo', 'Kargo'], ['guvenli', 'Güvenli ödeme'], ['destek', 'Destek'], ['takvim', 'Takvim'], ['iade', 'İade'], ['yaprak', 'Yaprak'], ['yildiz', 'Yıldız'], ['kutu', 'Paket']];
  // alan şeması: [anahtar, tür, etiket, seçenekler]
  const BASLIK2 = [['baslik', 'metin', 'Başlık'], ['alt', 'metin', 'Alt başlık']];
  const SEMA = {
    banner: [['duzen', 'secim', 'Düzen', [['1', 'Tek banner'], ['2', '2’li ızgara'], ['3', '3’lü ızgara'], ['4', '4’lü ızgara'], ['slider', 'Slider (kaydırmalı)']]], ['oran', 'secim', 'Görsel oranı', [['21/9', 'Geniş (21:9)'], ['3/1', 'Şerit (3:1)'], ['16/9', 'Yatay (16:9)'], ['4/3', 'Klasik (4:3)'], ['1/1', 'Kare'], ['3/4', 'Dikey (3:4)']]], ['otomatik', 'onay', 'Slider kendiliğinden geçsin', null, (a) => a.duzen === 'slider'], ...BASLIK2,
      ['ogeler', 'liste', 'Bannerlar', { en: 12, ad: 'Banner', yeni: { konum: 'sol', koyu: true }, alan: [['gorsel', 'gorsel', 'Görsel'], ['mgorsel', 'gorsel', 'Telefon görseli (isteğe bağlı)'], ['baslik', 'metin', 'Başlık'], ['alt', 'metin', 'Alt metin'], ['dugme', 'metin', 'Düğme yazısı'], ['link', 'url', 'Bağlantı'], ['konum', 'secim', 'Yazı konumu', [['sol', 'Solda'], ['orta', 'Ortada'], ['sag', 'Sağda'], ['alt', 'Altta'], ['yok', 'Yazı gösterme']]], ['koyu', 'onay', 'Yazının arkasını koyulaştır (okunurluk)']] }]],
    urun: [['ust', 'metin', 'Üst etiket'], ...BASLIK2, ['kaynak', 'secim', 'Ürünler', [['elle', 'Elle seçtiklerim'], ['kategori', 'Bir kategoriden'], ['indirimli', 'İndirimli ürünler'], ['yeni', 'Yeni eklenenler']]], ['kategori', 'kategori', 'Kategori', null, (a) => a.kaynak === 'kategori'], ['urunler', 'urunler', 'Seçili ürünler', null, (a) => a.kaynak === 'elle'],
      ['adet', 'sayi', 'En çok kaç ürün', [2, 24], (a) => a.kaynak !== 'elle'], ['sutun', 'secim', 'Masaüstünde sütun', [['3', '3'], ['4', '4'], ['5', '5'], ['6', '6']]], ['stoktaki', 'onay', 'Yalnız stoktaki ürünler', null, (a) => a.kaynak !== 'elle'], ['tumu', 'metin', '“Tümünü gör” yazısı'], ['tumu_link', 'url', '“Tümünü gör” bağlantısı']],
    kategori: [...BASLIK2, ['stil', 'secim', 'Görünüm', [['kart', 'Kare kart'], ['yuvarlak', 'Yuvarlak'], ['kapak', 'Yazı görselin üstünde']]], ['sutun', 'secim', 'Masaüstünde sütun', [['2', '2'], ['3', '3'], ['4', '4'], ['5', '5'], ['6', '6']]],
      ['ogeler', 'liste', 'Kartlar', { en: 18, ad: 'Kart', yeni: {}, alan: [['gorsel', 'gorsel', 'Görsel'], ['ad', 'metin', 'Ad'], ['alt', 'metin', 'Kısa açıklama'], ['link', 'url', 'Bağlantı']] }]],
    gorselmetin: [['gorsel', 'gorsel', 'Görsel'], ['alt_metin', 'metin', 'Görsel açıklaması (alt metin)'], ['yon', 'secim', 'Görsel', [['sol', 'Solda'], ['sag', 'Sağda']]], ['ust', 'metin', 'Üst etiket'], ['baslik', 'metin', 'Başlık'], ['metin', 'uzun', 'Metin'], ['dugme', 'metin', 'Düğme yazısı'], ['link', 'url', 'Düğme bağlantısı']],
    metin: [['ust', 'metin', 'Üst etiket'], ['baslik', 'metin', 'Başlık'], ['metin', 'uzun', 'Metin'], ['hiza', 'secim', 'Hizalama', [['sol', 'Sola'], ['orta', 'Ortaya']]], ['dugme', 'metin', 'Düğme yazısı'], ['link', 'url', 'Düğme bağlantısı']],
    duyuru: [['metin', 'metin', 'Duyuru metni'], ['dugme', 'metin', 'Bağlantı yazısı'], ['link', 'url', 'Bağlantı'], ['renk', 'renk', 'Şerit rengi'], ['yazi', 'renk', 'Yazı rengi']],
    video: [...BASLIK2, ['url', 'url', 'YouTube bağlantısı'], ['oran', 'secim', 'Oran', [['16/9', 'Yatay (16:9)'], ['4/3', 'Klasik (4:3)'], ['9/16', 'Dikey (Shorts)']]]],
    sss: [...BASLIK2, ['ogeler', 'liste', 'Sorular', { en: 30, ad: 'Soru', yeni: {}, alan: [['s', 'metin', 'Soru'], ['c', 'uzun', 'Cevap']] }]],
    rozet: [['baslik', 'metin', 'Başlık (isteğe bağlı)'], ['ogeler', 'liste', 'Rozetler', { en: 6, ad: 'Rozet', yeni: { ikon: 'kargo' }, alan: [['ikon', 'secim', 'Simge', IKONLAR], ['baslik', 'metin', 'Başlık'], ['alt', 'metin', 'Açıklama']] }]],
    bosluk: [['yukseklik', 'sayi', 'Yükseklik (px)', [0, 200]], ['cizgi', 'onay', 'Ortada ince çizgi']],
  };
  const STIL = (yeni) => [['bg', 'renk', 'Arka plan rengi'], ...(yeni ? [['yazi', 'renk', 'Yazı rengi'], ['pad', 'secim', 'Üst-alt boşluk', [['yok', 'Yok'], ['az', 'Az'], ['orta', 'Orta'], ['cok', 'Çok']]], ['gen', 'secim', 'Genişlik', [['dar', 'Dar'], ['normal', 'Normal'], ['tam', 'Tam ekran']]]] : []), ['gm', 'onay', 'Telefonda gizle'], ['gd', 'onay', 'Masaüstünde gizle']];
  const KATS = [['fide', 'Fideler'], ['sebze', 'Sebze tohumları'], ['ata', 'Ata tohumları'], ['aroma', 'Aromatik'], ['cicek', 'Çiçek'], ['cim', 'Çim'], ['meyve', 'Meyve'], ['set', 'Setler'], ['toprak', 'Topraklar'], ['gubre', 'Gübreler'], ['yatak', 'Bahçe yatakları'], ['saksi', 'Saksılar'], ['ekipman', 'Ekipman'], ['hasere', 'Haşere']];

  let bekleK = false, D = null, T = null, sek = 'bolum', sel = null, form = null, cihaz = 'd', kayitZ = null, kayitV = 0, son = '', UR = {};
  const yapi = (id) => (D.yapi || []).find((x) => x.id === id);
  const blok = (id) => T.bloklar.find((x) => x.id === id);
  const adi = (b) => b.id[0] === 'b' ? ((yapi(b.id) || {}).ad || b.id) : ((b.ayar && (b.ayar.baslik || b.ayar.metin)) ? String(b.ayar.baslik || b.ayar.metin).slice(0, 48) : (TUR[b.tur] || {}).ad || b.tur);
  const durum = (t, c) => { const d = $e('tmDurum'); if (d) { d.textContent = t; d.className = c || ''; } };
  const yeniId = () => 'n' + Math.random().toString(36).slice(2, 10);
  // Tüm özgün bölümler listede olsun (sunucudaki sıralama kuralıyla aynı)
  const tamamla = () => { const S = new Set(T.bloklar.map((b) => b.id)); (D.yapi || []).forEach((p, i) => { if (S.has(p.id)) return; const on = i ? D.yapi[i - 1].id : null, j = on ? T.bloklar.findIndex((x) => x.id === on) : -1; T.bloklar.splice(j + 1, 0, { id: p.id, tur: 'mevcut' }); S.add(p.id); }); const Y = new Set((D.yapi || []).map((p) => p.id)); T.bloklar = T.bloklar.filter((b) => b.id[0] !== 'b' || Y.has(b.id)); };
  const durumYaz = () => { if (!D) return; durum(D.degisti ? 'Yayınlanmamış değişiklikler var · taslak kaydedildi' : (D.yayinda ? 'Yayındaki tema ile aynı' : 'Özgün ana sayfa (henüz tema yayınlanmadı)'), D.degisti ? 'd' : 'k'); };
  // ---- kaydetme (taslak) ve önizleme ----
  const kaydet = (hemen) => { clearTimeout(kayitZ); durum('Kaydediliyor…'); kayitZ = setTimeout(async () => { const v = ++kayitV; try { await sipApi('/theme', 'PUT', { data: T }); if (v !== kayitV) return; D.degisti = true; durumYaz(); yenile(); } catch (z) { durum('Kaydedilemedi: ' + z.message, 'd'); } }, hemen ? 0 : 700); };
  const fr = () => $e('tmFr');
  const yenile = () => { const f = fr(); if (!f) return; if (!f.src || !/tema-onizle/.test(f.src)) f.src = '/?tema-onizle=1'; else try { f.contentWindow.location.reload(); } catch (z) { f.src = '/?tema-onizle=1&r=' + Date.now(); } };
  const olcu = () => { const c = $e('tmCer'), f = fr(); if (!c || !f) return; c.className = 'tmCer ' + cihaz; const W = c.clientWidth, H = c.clientHeight; const gen = cihaz === 'd' ? 1280 : cihaz === 't' ? 820 : 390;
    const k = cihaz === 'd' ? Math.min(1, W / gen) : Math.min(1, (W - 24) / gen); f.style.width = gen + 'px'; f.style.height = ((cihaz === 'd' ? H : H - 24) / k) + 'px'; f.style.transform = k < 1 ? `scale(${k})` : ''; f.style.marginLeft = cihaz === 'd' ? '0' : ''; c.style.justifyContent = cihaz === 'd' ? 'flex-start' : 'center'; if (k < 1 && cihaz !== 'd') { f.style.marginLeft = ((W - gen * k) / 2) + 'px'; c.style.justifyContent = 'flex-start'; } };
  const vurgula = (kaydir) => { try { fr().contentWindow.postMessage({ tema: 'vurgula', id: sel, kaydir }, location.origin); } catch (z) {} };
  addEventListener('message', (e) => { if (e.origin !== location.origin || !e.data || !e.data.tema || !T) return; if (e.data.tema === 'sec' && e.data.id && blok(e.data.id)) { sek = 'bolum'; sekCiz(); ac(e.data.id, false); } if (e.data.tema === 'hazir') { vurgula(bekleK); bekleK = false; } });
  addEventListener('resize', () => { if (location.hash === '#tema') olcu(); });
  // ---- sol: liste ----
  const sekCiz = () => document.querySelectorAll('#v-tema .tmSek button').forEach((b) => b.classList.toggle('on', b.dataset.sek === sek));
  const listeCiz = () => { form = null;
    $e('tmIc').innerHTML = `<div class="tmL" id="tmL">${T.bloklar.map((b, i) => `<div class="tmR${b.gizli ? ' gz' : ''}${b.id === sel ? ' sec' : ''}" draggable="true" data-id="${b.id}" data-i="${i}"><span class="tmTut" aria-hidden="true">⋮⋮</span><span class="tmRa"><b>${E(adi(b))}</b><small>${b.id[0] === 'b' ? 'Sayfadaki bölüm' + (b.alanlar && Object.keys(b.alanlar).length ? ' · düzenlendi' : '') : E((TUR[b.tur] || {}).ad || b.tur)}${b.gm ? ' · telefonda gizli' : ''}${b.gd ? ' · masaüstünde gizli' : ''}</small></span><button type="button" data-goz title="${b.gizli ? 'Göster' : 'Gizle'}" aria-label="${b.gizli ? 'Göster' : 'Gizle'}">${b.gizli ? '<svg viewBox="0 0 24 24"><path d="M3 3l18 18M10.6 6.1A9.6 9.6 0 0 1 12 6c5 0 9 6 9 6a16 16 0 0 1-2.9 3.4M6.6 6.6C4.3 8.1 3 12 3 12s4 6 9 6a8.6 8.6 0 0 0 4-.9"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>'}</button><button type="button" data-men aria-label="Diğer işlemler">⋯</button></div>`).join('')}</div><button type="button" class="tmEk" id="tmEkle">+ Blok ekle</button><p class="kN" style="margin:10px 2px 0;font-size:12px">Sürükleyerek sıralayın; önizlemede bir bölüme tıklayınca ayarları açılır. Değişiklikler taslağa kaydedilir, “Yayınla” deyince sitede görünür.</p>`;
  };
  const tasi = (i, j) => { if (j < 0 || j >= T.bloklar.length || i === j) return; const [x] = T.bloklar.splice(i, 1); T.bloklar.splice(j, 0, x); };
  const menu = (btn, b) => { kapatMn(); const i = T.bloklar.indexOf(b), m = document.createElement('div'); m.className = 'tmMn'; m.id = 'tmRm'; m.style.cssText = 'right:6px;top:auto;min-width:190px';
    m.innerHTML = `<button type="button" data-a="ac">Düzenle</button><button type="button" data-a="yuk"${i ? '' : ' disabled'}>↑ Yukarı taşı</button><button type="button" data-a="asa"${i < T.bloklar.length - 1 ? '' : ' disabled'}>↓ Aşağı taşı</button>${b.id[0] === 'n' ? '<button type="button" data-a="kop">Kopyala</button><div class="ay"></div><button type="button" class="r" data-a="sil">Sil</button>' : (b.alanlar && Object.keys(b.alanlar).length ? '<div class="ay"></div><button type="button" class="r" data-a="ozg">Metin ve görselleri özgüne döndür</button>' : '')}`;
    const r = btn.closest('.tmR'); r.style.position = 'relative'; r.appendChild(m);
    m.onclick = (e) => { e.stopPropagation(); const a = e.target.closest('button'); if (!a || a.disabled) return; const k = a.dataset.a;
      if (k === 'sil' || k === 'ozg') { if (a.dataset.onay !== '1') { a.dataset.onay = '1'; a.textContent = k === 'sil' ? 'Silmeyi onayla' : 'Onayla: özgüne döndür'; return; } }
      if (k === 'ac') { kapatMn(); ac(b.id, true); return; }
      if (k === 'yuk') tasi(i, i - 1); if (k === 'asa') tasi(i, i + 1);
      if (k === 'kop') { const y = JSON.parse(JSON.stringify(b)); y.id = yeniId(); T.bloklar.splice(i + 1, 0, y); sel = y.id; }
      if (k === 'sil') { T.bloklar.splice(i, 1); if (sel === b.id) sel = null; }
      if (k === 'ozg') b.alanlar = {};
      kapatMn(); listeCiz(); kaydet(true); };
  };
  const kapatMn = () => { const m = $e('tmRm'); if (m) m.remove(); };
  // ---- form ----
  const yolAl = (o, y) => y.split('.').reduce((a, k) => (a == null ? undefined : a[k]), o);
  const yolKoy = (o, y, v) => { const P = y.split('.'); let a = o; for (let i = 0; i < P.length - 1; i++) { if (a[P[i]] == null || typeof a[P[i]] !== 'object') a[P[i]] = /^\d+$/.test(P[i + 1]) ? [] : {}; a = a[P[i]]; } if (v === undefined) delete a[P[P.length - 1]]; else a[P[P.length - 1]] = v; };
  const alanHtml = (k, tur, et, sec, kok, deger, yer) => { const y = kok + k, v = deger === undefined ? yolAl(T_OBJ(), y) : deger, id = 'tmA_' + y.replace(/\W/g, '_');
    if (tur === 'onay') return `<label class="ck"><input type="checkbox" data-y="${y}" data-t="onay" ${v ? 'checked' : ''}> ${E(et)}</label>`;
    if (tur === 'secim') return `<label class="a" for="${id}">${E(et)}<select id="${id}" data-y="${y}" data-t="secim">${sec.map(([a, b]) => `<option value="${E(a)}"${String(v ?? sec[0][0]) === String(a) ? ' selected' : ''}>${E(b)}</option>`).join('')}</select></label>`;
    if (tur === 'kategori') return `<label class="a" for="${id}">${E(et)}<select id="${id}" data-y="${y}" data-t="secim"><option value="">Seçin</option>${KATS.map(([a, b]) => `<option value="${a}"${v === a ? ' selected' : ''}>${E(b)}</option>`).join('')}</select></label>`;
    if (tur === 'sayi') return `<label class="a" for="${id}">${E(et)}<input type="number" id="${id}" data-y="${y}" data-t="sayi" min="${sec[0]}" max="${sec[1]}" value="${E(v ?? '')}"></label>`;
    if (tur === 'uzun') return `<label class="a" for="${id}">${E(et)}<textarea id="${id}" data-y="${y}" data-t="metin" placeholder="${E(yer || '')}">${E(v ?? '')}</textarea><small>**kalın**, *vurgu*; boş satır yeni paragraf</small></label>`;
    if (tur === 'url') return `<label class="a" for="${id}">${E(et)}<input type="text" id="${id}" data-y="${y}" data-t="url" value="${E(v ?? '')}" placeholder="${E(yer || '/kategori?k=sebze ya da https://…')}" inputmode="url" spellcheck="false"></label>`;
    if (tur === 'renk') return `<label class="a">${E(et)}<span class="tmRk"><input type="color" data-y="${y}" data-t="renkc" value="${E(v || '#ffffff')}" aria-label="${E(et)}"><input type="text" data-y="${y}" data-t="renk" value="${E(v || '')}" placeholder="Varsayılan" maxlength="7" spellcheck="false"><button type="button" data-temiz="${y}" title="Varsayılana dön" aria-label="Rengi temizle">×</button></span></label>`;
    if (tur === 'gorsel') return `<div class="a"><label class="a" for="${id}" style="margin-bottom:5px">${E(et)}</label><div class="tmGs"><span class="on" style="${v ? `background-image:url('${E(v)}')` : ''}">${v ? '' : 'Görsel yok'}</span><span class="al"><input type="text" id="${id}" data-y="${y}" data-t="url" value="${E(v ?? '')}" placeholder="${E(yer || 'Görsel adresi')}" spellcheck="false"><span class="bt"><label>Yükle<input type="file" accept="image/webp,image/jpeg,image/png,image/avif" data-yukle="${y}"></label>${v ? `<button type="button" data-temiz="${y}">Kaldır</button>` : ''}</span></span></div></div>`;
    if (tur === 'urunler') return `<div class="a"><b style="font-size:12.5px">${E(et)}</b><div class="tmUr" data-urunler="${y}">${(v || []).map((s, i) => `<div class="tmUrS" data-s="${E(s)}">${UR[s] && UR[s].gorsel ? `<img src="${E(UR[s].gorsel)}" alt="">` : '<i></i>'}<span style="min-width:0"><b>${E(UR[s] ? UR[s].ad : s)}</b>${UR[s] && !UR[s].stok ? '<small>Stokta yok</small>' : ''}</span><span><button type="button" data-ur="yuk" data-i="${i}" aria-label="Yukarı">↑</button><button type="button" data-ur="sil" data-i="${i}" aria-label="Çıkar">×</button></span></div>`).join('') || '<p class="kN" style="margin:0;font-size:12.5px">Henüz ürün seçilmedi.</p>'}</div><input type="text" data-urara="${y}" placeholder="Ürün ara ve ekle…" style="margin-top:6px"><div class="tmUrB" data-urb hidden></div></div>`;
    return `<label class="a" for="${id}">${E(et)}<input type="text" id="${id}" data-y="${y}" data-t="metin" value="${E(v ?? '')}" placeholder="${E(yer || '')}"></label>`;
  };
  let T_SEC = null; const T_OBJ = () => T_SEC;
  const semaHtml = (S, kok, nesne) => S.map(([k, tur, et, sec, kosul]) => { if (kosul && !kosul(nesne || {})) return '';
    if (tur === 'liste') { const L = (nesne && nesne[k]) || []; return `<h4>${E(et)}</h4>${L.map((o, i) => `<div class="tmOg"><div class="tmOgU"><b>${E(sec.ad)} ${i + 1}</b><button type="button" data-og="yuk" data-y="${kok}${k}" data-i="${i}" aria-label="Yukarı"${i ? '' : ' disabled'}>↑</button><button type="button" data-og="asa" data-y="${kok}${k}" data-i="${i}" aria-label="Aşağı"${i < L.length - 1 ? '' : ' disabled'}>↓</button><button type="button" data-og="sil" data-y="${kok}${k}" data-i="${i}" aria-label="Sil">×</button></div>${semaHtml(sec.alan, kok + k + '.' + i + '.', o)}</div>`).join('')}${L.length < sec.en ? `<button type="button" class="tmOgE" data-og="ekle" data-y="${kok}${k}">+ ${E(sec.ad)} ekle</button>` : ''}`; }
    return alanHtml(k, tur, et, sec, kok); }).join('');
  const ac = (id, kaydir) => { const b = blok(id); if (!b) return; sel = id; T_SEC = b; form = id; if (kaydir !== false) bekleK = true;
    let h = `<div class="tmFb"><button type="button" id="tmGeri2">← Bölümler</button><b>${E(adi(b))}</b></div><div class="tmF" id="tmF">`;
    if (b.id[0] === 'b') { const Y = yapi(b.id), A = (Y && Y.alanlar) || [];
      h += A.length ? '<h4>Metinler ve görseller</h4>' : '<p class="tmBil">Bu bölümün içeriği sayfadaki ürün ve takvim verisinden oluşur; sırasını değiştirebilir, gizleyebilir ya da arka planını değiştirebilirsiniz.</p>';
      h += A.map((x) => { const o = (b.alanlar || {})[x.k] || {}, et = x.tur === 'gorsel' ? 'Görsel' : x.tur === 'baglanti' ? 'Bağlantı' : ({ h1: 'Ana başlık', h2: 'Başlık', h3: 'Ara başlık', h4: 'Ara başlık', p: 'Paragraf', span: 'Üst yazı', b: 'Kalın yazı', small: 'Küçük yazı', figcaption: 'Görsel yazısı' })[x.etiket] || 'Metin';
        if (x.tur === 'metin') return alanHtml('alanlar.' + x.k + '.t', x.uzun || (x.deger || '').length > 70 ? 'uzun' : 'metin', et, null, '', o.t ?? x.deger, x.deger);
        if (x.tur === 'baglanti') return `<div class="tmAl">${x.deger != null ? alanHtml('alanlar.' + x.k + '.t', 'metin', 'Düğme / bağlantı yazısı', null, '', o.t ?? x.deger, x.deger) : ''}${alanHtml('alanlar.' + x.k + '.h', 'url', 'Bağlantı adresi', null, '', o.h ?? x.href, x.href)}</div>`;
        return `<div class="tmAl">${alanHtml('alanlar.' + x.k + '.s', 'gorsel', 'Görsel', null, '', o.s ?? x.src, x.src)}${alanHtml('alanlar.' + x.k + '.a', 'metin', 'Görsel açıklaması (alt metin)', null, '', o.a ?? x.alt, x.alt)}</div>`; }).join('');
      h += '<h4>Görünüm</h4>' + semaHtml(STIL(false), '', b);
    } else { h += semaHtml(SEMA[b.tur] || [], 'ayar.', b.ayar || {}) + '<h4>Görünüm</h4>' + semaHtml(STIL(true), '', b); }
    h += '</div>'; $e('tmIc').innerHTML = h; $e('tmIc').scrollTop = 0; vurgula(kaydir !== false);
    // seçili ürünlerin adları
    const ur = (b.ayar && b.ayar.urunler) || [], eks = ur.filter((s) => !UR[s]); if (eks.length) sipApi('/theme/products?s=' + encodeURIComponent(eks.join(',')), 'GET').then((L) => { (L || []).forEach((u) => (UR[u.slug] = u)); if (form === id) ac(id, false); }).catch(() => {});
  };
  // alan değişince: özgün bölümde özgün değerle aynıysa geçersiz kılma silinir
  const degis = (el) => { const y = el.dataset.y, t = el.dataset.t; let v = t === 'onay' ? el.checked : t === 'sayi' ? (el.value === '' ? undefined : +el.value) : el.value;
    if (t === 'renkc') { const tx = el.parentNode.querySelector('[data-t="renk"]'); if (tx) tx.value = v; }
    if (t === 'renk' && v && !/^#[0-9a-f]{6}$/i.test(v)) return;
    if (t === 'secim' && /^(sutun)$/.test(y.split('.').pop())) v = +v;
    if (y.startsWith('alanlar.')) { const [, k, a] = y.split('.'), x = ((yapi(T_SEC.id) || {}).alanlar || []).find((z) => z.k === k), oz = x ? (a === 't' ? x.deger : a === 'h' ? x.href : a === 's' ? x.src : x.alt) : null;
      T_SEC.alanlar = T_SEC.alanlar || {}; const o = T_SEC.alanlar[k] = T_SEC.alanlar[k] || {}; if (v === oz || (v === '' && a !== 't' && a !== 'a')) delete o[a]; else o[a] = v; if (!Object.keys(o).length) delete T_SEC.alanlar[k];
      if (a === 's') { const on = el.closest('.tmGs') && el.closest('.tmGs').querySelector('.on'); if (on) { on.style.backgroundImage = v ? `url('${v.replace(/'/g, '')}')` : ''; on.textContent = v ? '' : 'Görsel yok'; } }
    } else { yolKoy(T_SEC, y, (t === 'renk' || t === 'renkc') && !v ? undefined : v); if (t === 'url' && el.closest('.tmGs')) { const on = el.closest('.tmGs').querySelector('.on'); on.style.backgroundImage = v ? `url('${v.replace(/'/g, '')}')` : ''; on.textContent = v ? '' : 'Görsel yok'; } }
    if (t === 'secim' || t === 'onay') { const yer = $e('tmIc').scrollTop; ac(T_SEC.id, false); $e('tmIc').scrollTop = yer; }
    const r = document.querySelector(`#tmL [data-id="${T_SEC.id}"] .tmRa b`); if (r) r.textContent = adi(T_SEC);
    kaydet(); };
  // ---- genel görünüm ----
  const genelCiz = () => { form = null; T_SEC = { genel: T.genel }; const g = T.genel || (T.genel = {});
    $e('tmIc').innerHTML = `<div class="tmF">${'<h4>Renkler</h4>' + alanHtml('genel.ana', 'renk', 'Ana renk (düğmeler, bağlantılar)', null, '') + alanHtml('genel.vurgu', 'renk', 'Vurgu rengi (indirim, etiket)', null, '') + alanHtml('genel.koyu', 'renk', 'Başlık rengi', null, '')
      + '<h4>Biçim</h4>' + `<label class="a">Köşe yuvarlaklığı <small>${g.kose ?? 'varsayılan (18 px)'}</small><input type="range" min="0" max="32" step="2" value="${g.kose ?? 18}" data-y="genel.kose" data-t="sayi"></label>`
      + alanHtml('genel.font', 'secim', 'Yazı tipi', [['inter', 'Inter (varsayılan)'], ['sistem', 'Cihazın yazı tipi'], ['georgia', 'Georgia (tırnaklı)']], '') + alanHtml('genel.bfont', 'secim', 'Başlık yazı tipi', [['fraunces', 'Fraunces (varsayılan)'], ['inter', 'Inter'], ['sistem', 'Cihazın yazı tipi'], ['georgia', 'Georgia']], '')
      + '<h4>Üst duyuru şeridi</h4><p class="tmBil">Boş bırakılırsa sitedeki mevcut duyurular görünür. En çok 3 duyuru.</p>' + semaHtml([['duyuru', 'liste', 'Duyurular', { en: 3, ad: 'Duyuru', yeni: {}, alan: [['metin', 'metin', 'Metin'], ['link', 'url', 'Bağlantı (isteğe bağlı)']] }]], 'genel.', g)
      + `<button type="button" class="tmSf" data-genelsifir>Genel görünümü varsayılana döndür</button>`}</div>`; };
  // ---- kütüphane ----
  const kutAc = () => { $e('tmKtL').innerHTML = KUT.map(([t, , ad, c], i) => `<button type="button" class="tmB" data-kut="${i}"><svg class="c" viewBox="0 0 160 90" aria-hidden="true">${CIZ[c]}</svg><b>${E(ad)}</b><small>${E(TUR[t].ac)}</small></button>`).join(''); $e('tmKt').hidden = false; const b = $e('tmKtL').querySelector('button'); if (b) b.focus(); };
  const kutKapat = () => { $e('tmKt').hidden = true; };
  // ---- sürümler menüsü ----
  const dahaCiz = () => { const m = $e('tmDahaM'); const G = D.gecmis || [];
    m.innerHTML = `<button type="button" data-d="at"${D.degisti ? '' : ' disabled'}>Taslağı at<small>Yayındaki temaya geri dön</small></button><button type="button" data-d="ozgun">Özgün ana sayfayı taslağa yükle<small>Tüm tema değişikliklerini kaldırır; yayınlayınca geçerli olur</small></button><div class="ay"></div>${G.length ? '<p>Önceki yayınlar</p>' + G.map((x) => `<button type="button" data-d="geri" data-i="${x.i}">${new Date(x.t).toLocaleString('tr-TR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}<small>${x.blok} bölüm · taslağa yükle</small></button>`).join('') : '<p>Henüz önceki yayın yok.</p>'}`; };
  // ---- olaylar ----
  const kur = () => { const V = $e('v-tema'); if (!V || V.dataset.kur) return; V.dataset.kur = '1';
    V.addEventListener('click', async (e) => {
      const sk = e.target.closest('.tmSek button'); if (sk) { sek = sk.dataset.sek; sekCiz(); if (sek === 'genel') genelCiz(); else listeCiz(); return; }
      const ch = e.target.closest('[data-cihaz]'); if (ch) { cihaz = ch.dataset.cihaz; V.querySelectorAll('[data-cihaz]').forEach((x) => x.classList.toggle('on', x === ch)); olcu(); return; }
      if (e.target.id === 'tmGeri2') { listeCiz(); return; }
      if (e.target.id === 'tmEkle') { kutAc(); return; }
      if (e.target.closest('[data-kapat]') || e.target.id === 'tmKt') { kutKapat(); return; }
      const ku = e.target.closest('[data-kut]'); if (ku) { const [t, a] = KUT[+ku.dataset.kut], b = { id: yeniId(), tur: t, pad: t === 'duyuru' || t === 'bosluk' ? 'az' : 'orta', ayar: JSON.parse(JSON.stringify(a)) }; const i = sel ? T.bloklar.findIndex((x) => x.id === sel) : -1; T.bloklar.splice(i >= 0 ? i + 1 : T.bloklar.length, 0, b); kutKapat(); kaydet(true); ac(b.id, true); return; }
      const gz = e.target.closest('[data-goz]'); if (gz) { e.stopPropagation(); const b = blok(gz.closest('.tmR').dataset.id); b.gizli = !b.gizli; listeCiz(); kaydet(true); return; }
      const mn = e.target.closest('[data-men]'); if (mn) { e.stopPropagation(); const b = blok(mn.closest('.tmR').dataset.id); if ($e('tmRm') && $e('tmRm').parentNode === mn.closest('.tmR')) { kapatMn(); return; } menu(mn, b); return; }
      if (!e.target.closest('#tmRm')) kapatMn();
      const r = e.target.closest('.tmR'); if (r && !e.target.closest('button')) { ac(r.dataset.id, true); return; }
      const og = e.target.closest('[data-og]'); if (og) { const y = og.dataset.y, L = yolAl(T_SEC, y) || [], i = +og.dataset.i, k = og.dataset.og; const S = (y.startsWith('genel.') ? [['duyuru', 'liste', '', { yeni: {} }]] : SEMA[T_SEC.tur] || []).find((x) => x[0] === y.split('.').pop());
        if (k === 'ekle') L.push(JSON.parse(JSON.stringify((S && S[3] && S[3].yeni) || {}))); if (k === 'sil') L.splice(i, 1); if (k === 'yuk' && i) L.splice(i - 1, 0, L.splice(i, 1)[0]); if (k === 'asa') L.splice(i + 1, 0, L.splice(i, 1)[0]);
        yolKoy(T_SEC, y, L); const yer = $e('tmIc').scrollTop; if (y.startsWith('genel.')) genelCiz(); else ac(T_SEC.id, false); $e('tmIc').scrollTop = yer; kaydet(); return; }
      const tz = e.target.closest('[data-temiz]'); if (tz) { const y = tz.dataset.temiz; if (y.startsWith('alanlar.')) { const [, k, a] = y.split('.'); if (T_SEC.alanlar && T_SEC.alanlar[k]) { delete T_SEC.alanlar[k][a]; if (!Object.keys(T_SEC.alanlar[k]).length) delete T_SEC.alanlar[k]; } } else yolKoy(T_SEC, y, undefined); const yer = $e('tmIc').scrollTop; if (form) ac(form, false); else genelCiz(); $e('tmIc').scrollTop = yer; kaydet(); return; }
      if (e.target.closest('[data-genelsifir]')) { const b = e.target.closest('[data-genelsifir]'); if (b.dataset.onay !== '1') { b.dataset.onay = '1'; b.textContent = 'Onaylıyor musunuz? Tekrar tıklayın'; return; } T.genel = {}; genelCiz(); kaydet(true); return; }
      const ub = e.target.closest('[data-ur]'); if (ub) { const L = T_SEC.ayar.urunler, i = +ub.dataset.i; if (ub.dataset.ur === 'sil') L.splice(i, 1); if (ub.dataset.ur === 'yuk' && i) L.splice(i - 1, 0, L.splice(i, 1)[0]); ac(T_SEC.id, false); kaydet(); return; }
      const ue = e.target.closest('[data-ure]'); if (ue) { const L = (T_SEC.ayar.urunler = T_SEC.ayar.urunler || []); if (!L.includes(ue.dataset.ure) && L.length < 24) { L.push(ue.dataset.ure); UR[ue.dataset.ure] = JSON.parse(ue.dataset.u); } ac(T_SEC.id, false); const q = $e('tmIc').querySelector('[data-urara]'); if (q) q.focus(); kaydet(); return; }
      // üst düğmeler
      if (e.target.id === 'tmDaha') { const m = $e('tmDahaM'); if (m.hidden) { dahaCiz(); m.hidden = false; } else m.hidden = true; return; }
      if (!e.target.closest('#tmDahaM')) $e('tmDahaM').hidden = true;
      const dd = e.target.closest('[data-d]'); if (dd && !dd.disabled) { const k = dd.dataset.d; if (dd.dataset.onay !== '1') { dd.dataset.onay = '1'; dd.firstChild.textContent = k === 'at' ? 'Onayla: taslağı at' : k === 'ozgun' ? 'Onayla: özgün sayfayı yükle' : 'Onayla: bu sürümü taslağa yükle'; return; }
        try { if (k === 'at') await sipApi('/theme/discard', 'POST'); if (k === 'ozgun') await sipApi('/theme/reset', 'POST'); if (k === 'geri') await sipApi('/theme/restore', 'POST', { i: +dd.dataset.i }); $e('tmDahaM').hidden = true; await yukle(); yenile(); } catch (z) { durum(z.message, 'd'); } return; }
      if (e.target.id === 'tmYay') { const b = e.target; if (b.dataset.onay !== '1') { b.dataset.onay = '1'; b.textContent = 'Yayınlamayı onayla'; setTimeout(() => { if (b.dataset.onay === '1') { b.dataset.onay = ''; b.textContent = 'Yayınla'; } }, 5000); return; }
        b.dataset.onay = ''; b.disabled = true; b.textContent = 'Yayınlanıyor…'; try { clearTimeout(kayitZ); await sipApi('/theme', 'PUT', { data: T }); await sipApi('/theme/publish', 'POST'); await yukle(); durum('✓ Yayınlandı; ana sayfa en geç 30 sn içinde güncellenir', 'k'); } catch (z) { durum('Yayınlanamadı: ' + z.message, 'd'); } b.disabled = false; b.textContent = 'Yayınla'; return; }
    });
    V.addEventListener('input', (e) => { const el = e.target; if (el.dataset.urara !== undefined) { urAra(el); return; } if (el.dataset.y && el.dataset.t !== 'secim' && el.dataset.t !== 'onay') degis(el); });
    V.addEventListener('change', async (e) => { const el = e.target; if (el.dataset.yukle) { await yukleGorsel(el); return; } if (el.dataset.y && (el.dataset.t === 'secim' || el.dataset.t === 'onay')) degis(el); });
    V.addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (!$e('tmKt').hidden) kutKapat(); kapatMn(); $e('tmDahaM').hidden = true; } });
    // sürükle-bırak
    let sur = null; V.addEventListener('dragstart', (e) => { const r = e.target.closest && e.target.closest('.tmR'); if (!r) return; sur = +r.dataset.i; r.classList.add('drag'); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', r.dataset.id); } catch (z) {} });
    V.addEventListener('dragover', (e) => { const r = e.target.closest && e.target.closest('.tmR'); if (sur == null || !r) return; e.preventDefault(); V.querySelectorAll('.tmR.ust,.tmR.alt').forEach((x) => x.classList.remove('ust', 'alt')); const bx = r.getBoundingClientRect(); r.classList.add(e.clientY < bx.top + bx.height / 2 ? 'ust' : 'alt'); });
    V.addEventListener('drop', (e) => { const r = e.target.closest && e.target.closest('.tmR'); if (sur == null || !r) return; e.preventDefault(); let j = +r.dataset.i; if (r.classList.contains('alt')) j++; if (j > sur) j--; tasi(sur, j); sur = null; listeCiz(); kaydet(true); });
    V.addEventListener('dragend', () => { sur = null; V.querySelectorAll('.tmR').forEach((x) => x.classList.remove('drag', 'ust', 'alt')); });
    fr().addEventListener('load', () => vurgula(false));
  };
  let araZ = null; const urAra = (el) => { clearTimeout(araZ); const kutu = el.parentNode.querySelector('[data-urb]'), q = el.value.trim(); if (!q) { kutu.hidden = true; return; }
    araZ = setTimeout(async () => { try { const L = await sipApi('/theme/products?q=' + encodeURIComponent(q), 'GET'); const S = (T_SEC.ayar && T_SEC.ayar.urunler) || []; kutu.hidden = false;
      kutu.innerHTML = (L || []).length ? L.map((u) => `<button type="button" class="tmUrS" style="text-align:left;cursor:pointer" data-ure="${E(u.slug)}" data-u="${E(JSON.stringify(u))}"${S.includes(u.slug) ? ' disabled' : ''}>${u.gorsel ? `<img src="${E(u.gorsel)}" alt="">` : '<i></i>'}<span style="min-width:0"><b>${E(u.ad)}</b><small>${u.fiyat != null ? '₺' + Number(u.fiyat).toLocaleString('tr-TR') : ''}${u.stok ? '' : ' · stokta yok'}${u.aktif ? '' : ' · yayında değil'}</small></span><span>${S.includes(u.slug) ? '✓' : '+'}</span></button>`).join('') : '<p class="kN" style="margin:4px;font-size:12.5px">Sonuç yok.</p>'; } catch (z) { kutu.hidden = false; kutu.textContent = z.message; } }, 250); };
  const yukleGorsel = async (inp) => { const f = inp.files && inp.files[0]; if (!f) return; const y = inp.dataset.yukle, lb = inp.parentNode; const eski = lb.firstChild.textContent; lb.firstChild.textContent = 'Yükleniyor…';
    try { if (f.size > 4 * 1024 * 1024) throw new Error('Görsel en çok 4 MB olmalı'); const r = await fetch('/api/v1/images', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': f.type }, body: f }); const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.hata || 'Yüklenemedi');
      let u = d.data && d.data.url; try { const U = new URL(u); if (U.origin === location.origin) u = U.pathname; } catch (z) {}
      const tx = $e('tmIc').querySelector(`[data-y="${y}"][data-t="url"]`); if (tx) { tx.value = u; degis(tx); } } catch (z) { durum(z.message, 'd'); } lb.firstChild.textContent = eski; inp.value = ''; };
  const yukle = async () => { D = await sipApi('/theme', 'GET'); T = D.taslak || { genel: {}, bloklar: [] }; T.genel = T.genel || {}; T.bloklar = T.bloklar || []; tamamla(); durumYaz(); if (sek === 'genel') genelCiz(); else if (form && blok(form)) ac(form, false); else listeCiz(); };
  // ---- Ayarlar ana sayfasında "Tema" kartı ----
  const anaKart = () => { const A = document.getElementById('ayAna'); if (!A || A.querySelector('[data-ay="tema"]')) return; const o = A.querySelector('[data-ay="magaza"]') || A.querySelector('[data-ay]'); if (!o) return;
    const y = o.cloneNode(true); y.dataset.ay = 'tema'; y.style.display = ''; const i = y.querySelector('i'); if (i) i.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/></svg>';
    const b = y.querySelector('b'); if (b) b.textContent = 'Tema'; const sp = y.querySelector('span > span') || y.querySelector('small'); if (sp) sp.textContent = 'Ana sayfayı kodsuz düzenleyin: bannerlar, ürün rafları, bölüm sırası, metinler, görseller ve renkler.';
    o.before(y); };
  document.addEventListener('click', (e) => { const b = e.target.closest('#ayAna [data-ay="tema"]'); if (!b) return; e.preventDefault(); e.stopImmediatePropagation(); location.hash = '#tema'; }, true);
  const goster = async () => { anaKart(); if ((location.hash || '').slice(1).split('/')[0] !== 'tema') return; const a = document.querySelector('#nav a[data-v="ayarlar"]'); if (a) { document.querySelectorAll('#nav a.on').forEach((x) => x.classList.remove('on')); a.classList.add('on'); }
    kur(); setTimeout(olcu, 0); try { await yukle(); if (!fr().src) yenile(); } catch (z) { $e('tmIc').innerHTML = `<p style="color:var(--red)">${E(z.message)}</p>`; durum('Tema okunamadı', 'd'); } };
  addEventListener('hashchange', () => setTimeout(goster, 0)); const ilk = () => setTimeout(goster, 200); if (document.readyState === 'loading') addEventListener('DOMContentLoaded', ilk); else ilk();
})();
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w', encoding='utf-8').write(s); print('tema ok')
