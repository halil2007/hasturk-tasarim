# Siparişler › Fiyat teklifleri (FTEKLIF_PANEL): menü bağlantısı, bölüm, stil ve betik (scripts/tohumexpress-fteklif_panel.js). İdempotent.
# Kullanım: python3 scripts/tohumexpress-fteklif_panel.py [panel.html]
import os, sys
P = sys.argv[1] if len(sys.argv) > 1 else 'taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'FTEKLIF_PANEL' in s:
    print('fteklif zaten'); raise SystemExit
JS = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tohumexpress-fteklif_panel.js'), encoding='utf-8').read()

def degistir(a, b):
    global s
    assert s.count(a) == 1, a[:90]
    s = s.replace(a, b)

degistir('<a href="#ozel-tahsilat" data-v="ozel-tahsilat">Özel tahsilat</a>',
         '<a href="#ozel-tahsilat" data-v="ozel-tahsilat">Özel tahsilat</a><a href="#fiyat-teklifleri" data-v="fiyat-teklifleri">Fiyat teklifleri <span class="fqNb" id="fqNb" hidden></span></a>')
degistir('<section id="v-ozel-tahsilat">', """<section id="v-fiyat-teklifleri"><!-- FTEKLIF_PANEL -->
  <div id="fqUst"><div class="fqBas"><p class="fqAcik">Müşterilerin teklif formundan gönderdiği çok kalemli istekler. Kalem kalem fiyat girin, KDV ve geçerlilik tarihiyle gönderin; müşteri onaylayınca ödeme linki kendiliğinden açılır.</p><div class="fqUB"><button class="btn" type="button" id="fqFA">Teklif formu ↗</button><a class="btn" href="#fiyat-teklifleri/ayarlar">Ayarlar</a><button class="btn pri" type="button" id="fqYB">+ Yeni teklif</button></div></div>
  <div class="card fqYeni" id="fqYeni" hidden><h3>Yeni teklif (telefonla ya da yüz yüze gelen iş)</h3><div class="fqUc"><label class="f">Ad soyad<input class="kIn" id="fqYa" maxlength="120"></label><label class="f">Firma<input class="kIn" id="fqYf" maxlength="120"></label><label class="f">E-posta<input class="kIn" id="fqYe" maxlength="160" type="email"></label></div>
   <div class="fqUc"><label class="f">Telefon<input class="kIn" id="fqYt" maxlength="20" inputmode="tel"></label><label class="f" style="grid-column:span 2">İlk kalem<input class="kIn" id="fqYk" maxlength="160" placeholder="Ör. 5.000 adet kartvizit"></label></div>
   <div class="fqAyD"><button class="btn pri" type="button" id="fqYO">Oluştur ve fiyatlandır</button><button class="btn" type="button" id="fqYV">Vazgeç</button><span class="fqM" id="fqYM" role="status"></span></div></div></div>
  <div id="fqYer"></div>
 </section>
 <section id="v-ozel-tahsilat">""")

CSS = """<style>/* FTEKLIF_PANEL */
.fqBas{display:flex;justify-content:space-between;align-items:center;gap:12px 24px;flex-wrap:wrap;margin:0 0 16px}.fqAcik{margin:0;color:#475569;font-size:14px;line-height:1.55;max-width:660px;flex:1 1 360px}.fqYeni h3{margin:0 0 14px;font-size:16px}
.fqHata{padding:22px;display:grid;gap:8px;max-width:640px}.fqHata b{font-size:16px;color:#0f172a}.fqHata p{margin:0;color:#475569;font-size:14px}
.fqIs .btn{justify-content:center;text-align:center;display:inline-flex;align-items:center}.fqIs .fqM:empty{display:none}.fqIs .fqM{margin:4px 0 0}.fqMu label:has([data-m="eposta"]),.fqMu label:has([data-m="tel"]){grid-column:1/-1}
.fqNb{display:inline-grid;place-items:center;min-width:18px;height:18px;padding:0 5px;border-radius:999px;background:#2563eb;color:#fff;font-size:11px;font-weight:700;margin-left:6px}
.fqUB{display:flex;gap:8px;flex-wrap:wrap}.fqYeni{margin-bottom:14px}.fqUc{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
.fqSek{display:flex;gap:6px;overflow-x:auto;padding-bottom:4px;margin-bottom:10px;scrollbar-width:thin}.fqSek button{flex:none;border:1px solid var(--line,#e5e7eb);background:#fff;border-radius:999px;padding:7px 12px;font:inherit;font-size:13.5px;cursor:pointer;color:#334155}.fqSek button b{color:#64748b;font-weight:600;margin-left:2px}.fqSek button.on{background:#0f172a;color:#fff;border-color:#0f172a}.fqSek button.on b{color:#cbd5e1}
.fqLk{padding:0;overflow:hidden}.fqAra{padding:12px;border-bottom:1px solid var(--line,#e5e7eb)}.fqAra input{width:100%;max-width:420px}
.fqTw{overflow-x:auto}.fqT{width:100%;border-collapse:collapse;font-size:14px}.fqT th{text-align:left;font-size:12px;color:#64748b;font-weight:600;padding:10px 12px;border-bottom:1px solid var(--line,#e5e7eb);white-space:nowrap;background:#fafbfc}.fqT td{padding:12px;border-bottom:1px solid #f1f5f9;vertical-align:top}.fqT td small{display:block;color:#64748b;font-size:12px}.fqT tr[data-no]{cursor:pointer}.fqT tr[data-no]:hover td{background:#f8fafc}.fqT .s{text-align:right;white-space:nowrap}.fqT .no{font-weight:700;white-space:nowrap}
.fqEs{display:inline!important;font-size:11px;background:#f1f5f9;border-radius:4px;padding:1px 5px}.fqSil{color:#b45309;font-size:13px}
.fqR{display:inline-block;font-size:12px;font-weight:700;border-radius:999px;padding:3px 10px;white-space:nowrap;background:#f1f5f9;color:#334155}.fqR.y{background:#fff7e6;color:#9a5b00}.fqR.h{background:#eef2ff;color:#4338ca}.fqR.g{background:#e8f0fe;color:#1d4ed8}.fqR.k{background:#ecfdf3;color:#067647}.fqR.r{background:#fef3f2;color:#b42318}
.fqBos{color:#64748b;font-size:14px;margin:0}.fqBosK{padding:40px 20px;text-align:center;color:#475569}.fqBosK b{display:block;font-size:16px;margin-bottom:6px;color:#0f172a}.fqBosK p{margin:0 auto;max-width:520px;font-size:14px}
.fqDB{display:flex;align-items:flex-start;gap:12px 18px;flex-wrap:wrap;margin-bottom:14px}.fqGeri{color:#2563eb;text-decoration:none;font-weight:600;font-size:14px;padding-top:6px}.fqDT{display:flex;align-items:center;gap:10px;flex-wrap:wrap;flex:1;min-width:0}.fqDT h2{margin:0;font-size:22px}.fqDT small{color:#64748b;width:100%}.fqDA{display:flex;gap:8px;flex-wrap:wrap}
.fqIz{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:14px;align-items:start}.fqIz .card{margin-bottom:14px}.fqIz h3{margin:0 0 12px;font-size:16px}.fqKH{display:flex;justify-content:space-between;align-items:baseline;gap:10px;flex-wrap:wrap}.fqKH small{color:#64748b;font-size:12.5px}
.fqKr{border:1px solid var(--line,#e5e7eb);border-radius:12px;padding:12px;margin-bottom:10px;display:grid;gap:8px;background:#fcfcfd}.fqKa{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1fr);gap:10px}
.fqKb{display:grid;grid-template-columns:minmax(0,.8fr) minmax(0,.8fr) minmax(0,1.2fr) minmax(0,.6fr) minmax(0,1fr) auto;gap:10px;align-items:end}.fqKr .f{margin:0}.fqKr input{width:100%;min-width:0}
.fqTuK{display:grid;gap:2px;justify-items:end;padding-bottom:9px}.fqTuK small{color:#64748b;font-size:11.5px}.fqTuK b{font-size:15px;white-space:nowrap}.fqX{border:0;background:#fef3f2;color:#b42318;width:34px;height:34px;border-radius:9px;font-size:20px;cursor:pointer;margin-bottom:4px}.fqKn{margin:0;font-size:12.5px;color:#475569;background:#f8fafc;border-radius:8px;padding:6px 10px}
.fqEk{width:100%;border:1.5px dashed #cbd5e1;background:#fff;color:#2563eb;border-radius:10px;padding:10px;font:inherit;font-weight:600;cursor:pointer}
.fqAlt{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px;margin-top:14px;padding-top:14px;border-top:1px solid #eef1f4;align-items:start}.fqAy{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px;align-content:start}.fqAy .f{margin:0;min-width:0}.fqAy input{width:100%;min-width:0;box-sizing:border-box}
.fqTop{font-size:14px}.fqTop div{display:flex;justify-content:space-between;padding:4px 0}.fqTop .g{border-top:1.5px solid #0f172a;margin-top:6px;padding-top:8px;font-size:16px}
.fqTa{height:auto!important;padding:10px!important;min-height:70px;resize:vertical;width:100%}.fqNotK{background:#f8fafc;border-radius:10px;padding:10px 12px;white-space:pre-wrap;font-size:14px}.fqP{margin:0 0 8px;font-size:14px}
.fqIs{display:grid;gap:8px}.fqIs .btn{width:100%}.fqCb{display:flex;gap:8px;align-items:center;font-size:13.5px;color:#334155}.fqIk{display:flex;gap:6px;flex-wrap:wrap;margin-top:4px}.fqIk .btn{width:auto;flex:1}.fqSilD{color:#b42318}.fqOnay{background:#b45309!important;border-color:#b45309!important;color:#fff!important}
.fqOd small{color:#64748b;font-size:12.5px}.fqOdS{display:flex;gap:6px}.fqOdS input{flex:1;min-width:0;font-size:12.5px}.fqOdS .btn{width:auto}
.fqMu{display:grid;grid-template-columns:1fr 1fr;gap:8px}.fqMu .f{margin:0}.fqMu input{width:100%;min-width:0}.fqMB{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px}.fqMB .btn{flex:1;text-decoration:none;display:inline-flex;align-items:center;justify-content:center}
.fqDL{list-style:none;margin:0;padding:0;display:grid;gap:6px}.fqDL li{display:flex;justify-content:space-between;gap:8px;background:#f8fafc;border-radius:8px;padding:8px 10px;font-size:13.5px}.fqDL a{color:#2563eb;word-break:break-all}.fqDL small{color:#64748b;white-space:nowrap}
.fqNE{display:flex;gap:6px;margin-bottom:12px}.fqNE input{flex:1;min-width:0}.fqZ{list-style:none;margin:0;padding:0 0 0 14px;border-left:2px solid #e2e8f0;display:grid;gap:12px}.fqZ li{position:relative;font-size:13.5px;display:grid;gap:1px}.fqZ li::before{content:"";position:absolute;left:-20px;top:5px;width:10px;height:10px;border-radius:50%;background:#cbd5e1;border:2px solid #fff}.fqZ li.kabul::before,.fqZ li.odeme::before{background:#12a15a}.fqZ li.gonder::before{background:#2563eb}.fqZ li.ret::before{background:#d92d20}.fqZ li.not::before{background:#f59e0b}.fqZ time{color:#64748b;font-size:12px}.fqZ small{color:#94a3b8;font-size:11.5px}
.fqM{font-size:13.5px;min-height:18px}.fqM.h{color:#b42318}.fqM.o{color:#067647}.fqAyK{max-width:760px;display:grid;gap:12px}.fqAyK .f{margin:0}.fqAyK input,.fqAyK select{width:100%}.fqAyD{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
@media(max-width:1100px){.fqIz{grid-template-columns:minmax(0,1fr)}.fqKb{grid-template-columns:repeat(3,minmax(0,1fr))}.fqTuK{justify-items:start;padding:0}}
@media(max-width:720px){.fqUc,.fqKa,.fqAlt,.fqMu{grid-template-columns:minmax(0,1fr)}.fqKb{grid-template-columns:repeat(2,minmax(0,1fr))}.fqUc .f{grid-column:auto!important}.fqT thead{display:none}.fqT,.fqT tbody,.fqT tr,.fqT td{display:block}.fqT tr[data-no]{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 10px;padding:12px;border-bottom:1px solid #eef1f4}.fqT td{padding:0;border:0}.fqT td:nth-child(2),.fqT td:nth-child(7){color:#64748b;font-size:12.5px}.fqT td:nth-child(4){grid-column:1/-1;font-size:13px;color:#475569}.fqDT h2{font-size:19px}}
</style></head>"""
s = s.replace('</head>', CSS, 1)
k = s.rindex('</script>'); s = s[:k] + '\n' + JS + '\n' + s[k:]
open(P, 'w', encoding='utf-8').write(s); print('fteklif ok')
