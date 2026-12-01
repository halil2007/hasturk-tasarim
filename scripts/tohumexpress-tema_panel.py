# Ayarlar › Tema (TEMA_PANEL3): ana sayfa, kategori sayfası, ürün sayfası ve site geneli için kodsuz düzenleyici.
#  Üstte sayfa seçici (Ana sayfa · Kategori sayfası · Ürün sayfası · Site geneli); her biri ayrı taslak/yayın (/theme?sayfa=…).
#  Panelde eski sürüm (TEMA_PANEL) kuruluysa önce kaldırılır, sonra bu sürüm kurulur. JS: scripts/tohumexpress-tema_panel.js
#  Solda bölüm/blok listesi (sürükle-bırak, göz, ⋯ menü: yukarı/aşağı, kopyala, sil), "+ Blok ekle" kütüphanesi (çizimli),
#  "Genel görünüm" sekmesi (renkler, köşe, yazı tipi, üst duyuru); sağda canlı önizleme (masaüstü/tablet/telefon).
#  Önizlemede bir bölüme tıklayınca ayar formu açılır. Değişiklikler taslağa kendiliğinden kaydedilir; "Yayınla" iki adımlı.
#  Veri: /theme (src/tohumexpress/tema.js). Görsel yükleme: POST /api/v1/images (mevcut uç).
# Kullanım: python3 scripts/tohumexpress-tema_panel.py [panel.html yolu]
import sys
P = sys.argv[1] if len(sys.argv) > 1 else '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
import os, re
if 'TEMA_PANEL3' in s:
    print('tema zaten'); raise SystemExit
if 'TEMA_PANEL2' in s:  # v2'yi kaldır (bölüm, stil, betik); BASLIK.tema ve diğer betiklerin eklediği bölümler kalır
    a = s.index('<section id="v-tema"><!-- TEMA_PANEL' + '2 -->'); b = s.index('</section>', a) + len('</section>'); s = s[:a] + s[b:].lstrip('\n')
    a = s.index('<style>/* TEMA_PANEL2' + ' */'); b = s.index('</style>', a) + len('</style>'); s = s[:a] + s[b:]
    a = s.index('\n// TEMA_PANEL2: Ayarlar › Tema'); son = "if (document.readyState === 'loading') addEventListener('DOMContentLoaded', ilk); else ilk();\n})();\n"; b = s.index(son, a) + len(son); s = s[:a] + s[b:]
if '<!-- TEMA_PANEL -->' in s:  # v1'i kaldır (bölüm, stil, betik); BASLIK.tema kalır
    a = s.index('<section id="v-tema"><!-- TEMA_PANEL -->'); b = s.index('</div></section>', a) + len('</div></section>'); s = s[:a] + s[b:].lstrip('\n')
    a = s.index('<style>/* TEMA_PANEL' + ' */'); b = s.index('</style>', a) + len('</style>'); s = s[:a] + s[b:]
    a = s.index('\n// TEMA_PANEL: Ayarlar › Tema'); son = "if (document.readyState === 'loading') addEventListener('DOMContentLoaded', ilk); else ilk();\n})();\n"; b = s.index(son, a) + len(son); s = s[:a] + s[b:]
    s = s.replace("const BASLIK = { tema: 'Tema', ", 'const BASLIK = { ', 1)

SEC = """<section id="v-tema"><!-- TEMA_PANEL3 --><div class="tmE">
 <div class="tmUst"><div class="tmUs"><a href="#ayarlar" class="tmGeri" aria-label="Geri">←</a><div><b>Tema</b><small id="tmDurum">Yükleniyor…</small></div></div>
  <div class="tmSy" id="tmSy" role="tablist" aria-label="Düzenlenen sayfa"><button type="button" data-tmsy="ana" class="on">Ana sayfa</button><button type="button" data-tmsy="kategori">Kategori sayfası</button><button type="button" data-tmsy="urun">Ürün sayfası</button><button type="button" data-tmsy="genel">Site geneli</button></div>
  <div class="tmUa"><div class="tmCh" role="group" aria-label="Önizleme genişliği"><button type="button" data-cihaz="d" class="on" title="Masaüstü"><svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg></button><button type="button" data-cihaz="t" title="Tablet"><svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M11 18h2"/></svg></button><button type="button" data-cihaz="m" title="Telefon"><svg viewBox="0 0 24 24"><rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/></svg></button></div>
  <div class="tmMw"><button type="button" class="btn" id="tmDaha" aria-haspopup="true">Sürümler ▾</button><div class="tmMn" id="tmDahaM" hidden></div></div>
  <a class="btn" href="/" target="_blank" rel="noopener">Siteyi aç ↗</a><button type="button" class="btn pri" id="tmYay">Yayınla</button></div></div>
 <div class="tmGv">
  <aside class="tmSol"><div class="tmOnz" id="tmOnz" hidden></div><div class="tmSek" role="tablist"><button type="button" class="on" data-sek="bolum">Bölümler</button><button type="button" data-sek="genel">Genel görünüm</button></div><div class="tmIc" id="tmIc"><p class="kN">Yükleniyor…</p></div></aside>
  <div class="tmSag"><div class="tmCer" id="tmCer"><iframe id="tmFr" title="Sayfa önizleme" loading="lazy"></iframe></div></div>
 </div>
 <div class="tmKt" id="tmKt" hidden><div class="tmKtK" role="dialog" aria-modal="true" aria-label="Blok ekle"><div class="tmKtU"><b>Blok ekle</b><button type="button" class="tmX" data-kapat aria-label="Kapat">×</button></div><div class="tmKtL" id="tmKtL"></div></div></div>
</div></section>
"""
a = '<section id="v-on-siparis">'
assert s.count(a) == 1
s = s.replace(a, SEC + a, 1)
a = 'const BASLIK = { '
assert a in s
if "const BASLIK = { tema: 'Tema', " not in s: s = s.replace(a, "const BASLIK = { tema: 'Tema', ", 1)

CSS = """<style>/* TEMA_PANEL3 */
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
.tmSy{display:flex;gap:2px;background:#f1f5f9;border-radius:11px;padding:3px;flex-wrap:wrap}.tmSy button{border:0;background:none;border-radius:8px;padding:7px 12px;font:inherit;font-size:13px;font-weight:600;color:#475569;cursor:pointer;position:relative;white-space:nowrap}.tmSy button.on{background:#fff;color:#1d4ed8;box-shadow:0 1px 3px rgba(15,23,42,.12)}.tmSy button.dg::after{content:"";position:absolute;top:5px;right:4px;width:6px;height:6px;border-radius:50%;background:#f59e0b}
.tmOnz{padding:10px 12px;border-bottom:1px solid var(--line);display:grid;gap:6px;background:#f8fafc;border-radius:14px 14px 0 0}.tmOnz label.a,.tmOnz .a{display:grid;gap:5px;font-size:12px;font-weight:600;color:#334155}.tmOnz select,.tmOnz input{width:100%;box-sizing:border-box;border:1px solid var(--line);border-radius:9px;padding:7px 10px;font:inherit;font-size:13px;background:#fff}.tmOu{font-weight:500;color:#475569;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.tmOu b{color:#0f172a}
.tmSek[hidden]{display:none}.tmKl{display:grid;gap:4px;max-height:230px;overflow:auto;border:1px solid var(--line);border-radius:9px;padding:8px;background:#fcfdfe}.tmKl input[type=text]{margin-bottom:4px}.tmKl label[hidden]{display:none}.tmUy{color:#b45309;font-size:12px}
.tmGr{border:1px solid var(--line);border-radius:12px;background:#fff;margin-bottom:8px}.tmGr>summary{cursor:pointer;list-style:none;padding:12px 14px;font-weight:700;font-size:13.5px;color:#1e293b;display:flex;justify-content:space-between;align-items:center}.tmGr>summary::-webkit-details-marker{display:none}.tmGr>summary::after{content:"▾";color:#94a3b8;transition:transform .15s}.tmGr[open]>summary::after{transform:rotate(180deg)}.tmGr>.tmF{padding:0 14px 14px}
.tmML{display:grid;gap:6px}.tmMR{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:6px;align-items:center;border:1px solid var(--line);border-radius:10px;padding:6px;background:#fff}.tmMR.gz .tmMI{opacity:.45}.tmMB{display:flex;gap:2px}.tmMB button{border:0;background:none;width:28px;height:28px;border-radius:7px;cursor:pointer;color:#475569;display:grid;place-items:center;font-size:14px}.tmMB button:hover{background:#f1f5f9}.tmMB button:disabled{opacity:.3;cursor:default}.tmMB svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.tmMI{display:grid;gap:4px;min-width:0}.tmMI input{width:100%;box-sizing:border-box;border:1px solid var(--line);border-radius:8px;padding:6px 9px;font:inherit;font-size:13px;min-width:0}.tmMI small{font-size:11px;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
@media (max-width:1300px){.tmUst{align-items:flex-start}.tmSy{order:3;width:100%}}
@media (max-width:860px){.tmSy button{flex:1 1 40%;padding:8px 6px}}
@media (max-width:1100px){.tmGv{grid-template-columns:300px minmax(0,1fr)}}
@media (max-width:860px){.tmGv{grid-template-columns:1fr}.tmSol{position:static;max-height:none}.tmCer{position:static;height:72vh}.tmUa{width:100%}.tmUa .btn.pri{margin-left:auto}#v-tema .tmE{min-height:0}}

.tmRs{display:grid;grid-template-columns:30px minmax(0,1fr) 14px;gap:9px;align-items:center;width:100%;text-align:left;border:1px dashed #a5b4fc;background:#f5f7ff;border-radius:11px;padding:9px 10px;font:inherit;cursor:pointer;color:inherit;margin:0 0 8px}
.tmRs:last-of-type{margin:10px 0 0}.tmRs:hover{border-style:solid;border-color:#6366f1;background:#eef2ff}.tmRs .tmRa small{color:#4f46e5}
.tmRsI{width:30px;height:30px;border-radius:8px;background:#fff;border:1px solid #c7d2fe;display:grid;place-items:center;color:#4f46e5}.tmRsI svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.tmRsO{color:#6366f1;font-size:18px;line-height:1}
.tmOrt{background:#eef2ff;border:1px solid #c7d2fe;color:#3730a3!important;border-radius:9px;padding:8px 10px;margin:0 0 10px!important}
.tmUM{display:grid;gap:8px}
.tmMT{border:1px solid var(--line);border-radius:11px;background:#fff;padding:8px;display:grid;gap:7px}.tmMT.gz>.tmMTr .tmMAd,.tmMT.gz>.tmMTb{opacity:.45}.tmMT.drag{opacity:.4}.tmMT.ust{box-shadow:0 -3px 0 #2563eb}.tmMT.alt{box-shadow:0 3px 0 #2563eb}
.tmMTr{display:flex;align-items:center;gap:6px;min-width:0}.tmMTr .tmTut{cursor:grab;padding:4px 2px}
.tmMTr input,.tmLk input{flex:1 1 auto;min-width:0;width:100%;box-sizing:border-box;border:1px solid var(--line);border-radius:8px;padding:7px 9px;font:inherit;font-size:13px;background:#fff}
.tmMTr input:focus,.tmLk input:focus{outline:none;border-color:#2563eb;box-shadow:0 0 0 3px rgba(37,99,235,.12)}
.tmMAd{font-weight:600}
.tmUM .tmMTr{flex-wrap:wrap;row-gap:4px}.tmUM .tmMTr>input{flex:1 1 calc(100% - 34px)}.tmUM .tmMS>.tmMTr>input{flex-basis:100%}.tmUM .tmMTr>.tmMB{margin-left:auto}
.tmMT>.tmMTr .tmTut{align-self:center}
.tmMB button.on{color:#d97706;background:#fff7ed}
.tmMTb{display:grid;gap:6px}
.tmMk{display:grid;gap:4px;font-size:11.5px;color:var(--muted);font-weight:600}
.tmLk{display:flex;gap:5px;min-width:0}.tmLk button{flex:none;border:1px solid var(--line);background:#f8fafc;border-radius:8px;padding:0 10px;font:inherit;font-size:12.5px;font-weight:600;cursor:pointer;color:#1d4ed8}.tmLk button:hover{background:#eff6ff}
.tmAcK{justify-self:start;border:0;background:none;padding:3px 2px;font:inherit;font-size:12.5px;font-weight:600;color:#1d4ed8;cursor:pointer}
.tmMAlt{display:grid;gap:6px;border-left:2px solid #e2e8f0;margin-left:4px;padding-left:9px}
.tmMS{display:grid;gap:5px;border:1px solid #eef1f4;border-radius:9px;padding:6px;background:#fafbfc}.tmMS.gz>.tmMTr input,.tmMS.gz>.tmLk{opacity:.45}
.tmMEk{justify-self:start;border:1px dashed #93c5fd;background:#f8fbff;color:#1d4ed8;border-radius:8px;padding:6px 10px;font:inherit;font-size:12.5px;font-weight:600;cursor:pointer}
.tmLP{border:1px solid #c7d2fe;border-radius:10px;background:#fff;box-shadow:0 12px 30px -14px rgba(15,23,42,.35);padding:8px;display:grid;gap:6px}
.tmLP>input{border:1px solid var(--line);border-radius:8px;padding:7px 9px;font:inherit;font-size:13px}
.tmLPL{max-height:240px;overflow:auto;display:grid;gap:1px}.tmLPL h5{margin:6px 6px 2px;font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:#64748b}
.tmLPL button{border:0;background:none;text-align:left;padding:6px 8px;border-radius:7px;cursor:pointer;font:inherit;display:grid;gap:1px}.tmLPL button:hover{background:#eff6ff}.tmLPL b{font-size:13px;font-weight:600}.tmLPL small{font-size:11px;color:#64748b;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tmLPA{display:flex;justify-content:flex-end}.tmLPA button{border:0;background:none;color:#475569;font:inherit;font-size:12.5px;cursor:pointer;padding:4px 6px}
</style></head>"""
s = s.replace('</head>', CSS, 1)

JS = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tohumexpress-tema_panel.js'), encoding='utf-8').read()
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w', encoding='utf-8').write(s); print('tema ok (v3)')
