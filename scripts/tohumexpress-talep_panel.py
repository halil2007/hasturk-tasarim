# Siparişler › Teklif talepleri (TALEP_PANEL; Uygulamalar › Kiralama ve teklif): menü bağlantısı, bölüm, stil ve betik (scripts/tohumexpress-talep_panel.js). İdempotent.
# Menü bağlantısı uygulama pazarının menuGuncelle'si ile yalnız uygulama kurulu ve açıkken görünür (menu.v = 'kiralama-talepleri').
# Kullanım: python3 scripts/tohumexpress-talep_panel.py [panel.html]
import os, sys
P = sys.argv[1] if len(sys.argv) > 1 else 'taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'TALEP_PANEL' in s:
    print('talep zaten'); raise SystemExit
JS = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tohumexpress-talep_panel.js'), encoding='utf-8').read()

def degistir(a, b):
    global s
    assert s.count(a) == 1, a[:90]
    s = s.replace(a, b)

degistir('<span class="fqNb" id="fqNb" hidden></span></a>',
         '<span class="fqNb" id="fqNb" hidden></span></a><a href="#kiralama-talepleri" data-v="kiralama-talepleri" style="display:none">Teklif talepleri <span class="fqNb" id="klNb" hidden></span></a>')
degistir('<section id="v-fiyat-teklifleri"><!-- FTEKLIF_PANEL -->', """<section id="v-kiralama-talepleri"><!-- TALEP_PANEL -->
  <div class="fqBas"><p class="fqAcik">Sitedeki teklif formundan gelen kiralama ve teklif talepleri. Müşteriyi arayın, durumu güncelleyin, notunuzu yazın. Uygulama kapatılsa da talepler saklanır.</p></div>
  <div class="u3Tab" id="klSek"><button type="button" data-t="talepler" class="on">Talepler</button><button type="button" data-t="ayarlar">Ayarlar</button></div>
  <div id="klYer"></div>
 </section>
 <section id="v-fiyat-teklifleri"><!-- FTEKLIF_PANEL -->""")

CSS = """<style>/* TALEP_PANEL */
#v-kiralama-talepleri .u3Tab{margin-bottom:14px}.klUy{padding:14px 16px;margin-bottom:12px;background:#fff7e6;border-color:#f5d48a;font-size:14px}
.klTb{width:100%;border-collapse:collapse;font-size:14px}.klTb th{text-align:left;color:#64748b;font-weight:600;padding:7px 12px 7px 0;width:38%;vertical-align:top}.klTb td{padding:7px 0;vertical-align:top;overflow-wrap:anywhere}
.klNot{white-space:pre-wrap;background:#f8fafc;border-radius:10px;padding:12px 14px;margin:12px 0 0;font-size:14px}.klGc{list-style:none;margin:0;padding:0;display:grid;gap:10px}.klGc li{display:grid;gap:2px;font-size:14px}.klGc small{color:#64748b}
.klOdF{display:grid;grid-template-columns:minmax(0,.8fr) minmax(0,1.2fr);gap:10px}.klOdL{list-style:none;margin:14px 0 0;padding:0;display:grid;gap:10px}.klOd{border:1px solid var(--line);border-radius:10px;padding:10px 12px}.klOdU{display:flex;align-items:center;justify-content:space-between;gap:8px}.klOdU b{font-size:16px}.klOd small{display:block;color:var(--muted);font-size:12.5px;margin-top:2px;overflow-wrap:anywhere}.klOdB{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.klOdB .btn{min-height:34px;padding:0 10px;font-size:13px}.klOdK{color:#b42318}.klOdT{margin:12px 0 0;font-size:14px}@media(max-width:600px){.klOdF{grid-template-columns:1fr}}
.klSu{display:flex;gap:6px 18px;flex-wrap:wrap}.klSu .kCb{margin:0}.klAl{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}#v-kiralama-talepleri .fqT td:nth-child(5) a{white-space:nowrap}
.klSilB{color:#b42318}
@media(max-width:720px){.klAl{grid-template-columns:minmax(0,1fr)}}
</style></head>"""
s = s.replace('</head>', CSS, 1)
k = s.rindex('</script>'); s = s[:k] + '\n' + JS + '\n' + s[k:]
open(P, 'w', encoding='utf-8').write(s); print('talep ok')
