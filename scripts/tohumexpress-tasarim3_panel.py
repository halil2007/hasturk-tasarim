# Tasarım denetimi 3 (panel 22–30): istek tekrarları, teklif listesi, logo önizleme, tema kartları,
# baskı şablon kartları, nötr yer tutucular, Ürün ve stok kayıt bildirimi, ikincil "+ Yeni teklif". İdempotent.
# Kullanım: python3 scripts/tohumexpress-tasarim3_panel.py [panel.html]
# Kaynak betiklere (fteklif/temalar/magazamarka/baski/urunayar) de aynı değişiklikler uygulanır; panel yeniden üretilirse kaybolmaz.
import os, sys
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
P = sys.argv[1] if len(sys.argv) > 1 else os.path.join(KOK, 'taslak/tohumexpress-panel.html')
KAYNAK = ['scripts/tohumexpress-fteklif_panel.js', 'scripts/tohumexpress-fteklif_panel.py', 'scripts/tohumexpress-temalar_panel.py',
          'scripts/tohumexpress-magazamarka_panel.py', 'scripts/tohumexpress-baski_panel.py', 'scripts/tohumexpress-urunayar_panel.py']

# 22: aynı ürün listesi sayfasını (per_page=200) birden çok modül aynı anda istiyor; 8 sn içinde tek istek, yanıtın kopyası paylaşılır.
# Ürünlerde yazma işlemi (POST/PATCH/PUT/DELETE) önbelleği hemen boşaltır.
HEAD_JS = """<script>/* TASARIM3_PANEL */(function(){if(window.__urO)return;window.__urO=1;var of=window.fetch.bind(window),M=new Map();
window.fetch=function(u,o){try{var s=typeof u==='string'?u:(u&&u.url)||'',m=String((o&&o.method)||(u&&u.method)||'GET').toUpperCase();
if(/\\/api\\/v1\\//.test(s)){if(m!=='GET'){M.clear();}else{var ttl=/\\/products\\?[^#]*per_page=200(&|$)/.test(s)?8000:1500,e=M.get(s);if(e&&Date.now()-e.t<ttl)return e.p.then(function(r){return r.clone();});
var p=of(u,o);M.set(s,{t:Date.now(),p:p});p.then(function(r){if(!r.ok)M.delete(s);},function(){M.delete(s);});return p.then(function(r){return r.clone();});}}}catch(x){}return of(u,o);};})();</script>"""

CSS = """<style>/* TASARIM3_PANEL */
.hbar .ib i.hbS{z-index:2;right:-4px;min-width:18px;height:18px;line-height:18px;box-sizing:border-box;white-space:nowrap;box-shadow:0 0 0 2px #fff}
.fqGl{display:none}@media(max-width:720px){.fqGl{display:inline;color:#64748b}.fqGy{display:none}}
.fqEs{color:#475569;cursor:help}
.mmOn{position:relative}.mmOn:has(.mmVs){padding:6px 8px 18px;box-sizing:border-box}.mmOn:has(.mmVs) img{max-height:42px}.mmVs{position:absolute;left:0;right:0;bottom:3px;text-align:center;font-size:10.5px;line-height:1.3;color:#64748b}
.tlPvY{display:flex;flex-direction:column}.tlPvY>span{padding:8px 14px 10px;font-size:12.5px;align-self:stretch}
.tlWf{flex:1;margin:16px 18px 0;background:#fff;border:1px solid #e2e8f0;border-bottom:0;border-radius:8px 8px 0 0;overflow:hidden;display:grid;grid-template-rows:8px 20px 1fr 32%;box-shadow:0 6px 18px rgba(15,23,42,.06)}
.tlWf i{display:block;font-style:normal}.tlWf .u{background:var(--w1)}
.tlWf .n{display:flex;align-items:center;gap:7px;padding:0 10px;border-bottom:1px solid #eef2f6}.tlWf .n b{width:38px;height:7px;border-radius:2px;background:var(--w0);margin-right:auto}.tlWf .n s{width:24px;height:4px;border-radius:2px;background:#cbd5e1}
.tlWf .h{background:var(--w0);padding:12px 14px;display:grid;align-content:center;gap:7px}.tlWf .h b{width:52%;height:9px;border-radius:3px;background:rgba(255,255,255,.92)}.tlWf .h s{width:38%;height:5px;border-radius:3px;background:rgba(255,255,255,.55)}.tlWf .h em{width:46px;height:13px;border-radius:4px;background:var(--w2)}
.tlWf .g{display:grid;grid-template-columns:repeat(4,1fr);gap:7px;padding:8px 10px}.tlWf .g s{border-radius:4px;background:#f1f5f9;border:1px solid #e2e8f0}
.bsHk{grid-template-rows:auto auto 1fr auto;align-content:stretch}
.bsHk small.bsSc{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;min-height:2.7em}
.bsHk small.bsHm{align-self:start;margin-top:4px}
.sw .uaOk{margin-left:auto;color:#067647;font-size:12.5px;font-weight:600;white-space:nowrap}.sw .uaOk:empty{display:none}
label.f .uaOk{display:block;margin-top:6px;color:#067647;font-size:12.5px;font-weight:600}label.f .uaOk:empty{display:none}
#ay-urun .kN a{color:#2563eb;text-decoration:underline;text-underline-offset:2px;font-weight:600}
</style>"""

DEG = [
    # 23: "eski" rozeti → anlamlı etiket; telefonda "Geçerlilik" etiketi; boşsa çizgi yalnız masaüstünde
    ("""#${x.no}${x.eski ? ' <small class="fqEs">eski</small>' : ''}</td>""",
     """#${x.no}${x.eski ? ' <small class="fqEs" title="Eski Baskı teklif kutusundan aktarıldı">Aktarılan</small>' : ''}</td>"""),
    ("""<td>${x.gecerlilik ? tar(x.gecerlilik) : '—'}</td></tr>""",
     """<td>${x.gecerlilik ? '<span class="fqGl">Geçerlilik: </span>' + tar(x.gecerlilik) : '<span class="fqGy">—</span>'}</td></tr>"""),
    # 30: "+ Yeni teklif" ikincil düğme (üstteki "+ Ürün Ekle" birincil)
    ('<button class="btn pri" type="button" id="fqYB">+ Yeni teklif</button>', '<button class="btn" type="button" id="fqYB">+ Yeni teklif</button>'),
    # 28: sektörden bağımsız yer tutucular (pompa panelinde kâğıt/kartvizit örneği çıkmasın)
    ('placeholder="Ör. 5.000 adet kartvizit"', 'placeholder="Ör. ürün ya da hizmet adı"'),
    ('placeholder="Ör. 350 gr mat kuşe, çift yön"', 'placeholder="Ör. ölçü, malzeme, renk"'),
    # 25 + 22: kullanılan temanın kartında ikinci canlı önizleme yok (yukarıda zaten var); canlı olmayan kartlar tema renkleriyle sayfa iskeleti
    ("""const pvSrc = t.aktif ? '/?tl=1' : t.durum === 'secilebilir' ? '/?tema-onizle=' + encodeURIComponent(t.id) : '';""",
     """const pvSrc = !t.aktif && t.durum === 'secilebilir' ? '/?tema-onizle=' + encodeURIComponent(t.id) : '';"""),
    ("""`<div class="tlPv tlPvY"><div class="tlRk">${t.renkler.map((r) => `<i style="background:${esc(r)}"></i>`).join('')}</div><span>Bu tema bu sitede seçilebilir olduğunda canlı önizlemesi burada görünür.</span></div>`""",
     """`<div class="tlPv tlPvY" style="--w0:${esc(t.renkler[0] || '#334155')};--w1:${esc(t.renkler[1] || t.renkler[0] || '#1e293b')};--w2:${esc(t.renkler[2] || '#f59e0b')}"><div class="tlWf" aria-hidden="true"><i class="u"></i><i class="n"><b></b><s></s><s></s><s></s></i><i class="h"><b></b><s></s><em></em></i><i class="g"><s></s><s></s><s></s><s></s></i></div><span>${t.aktif ? 'Kullandığınız tema; canlı önizlemesi yukarıda.' : 'Bu sitede seçilebilir olduğunda canlı önizlemesi burada görünür.'}</span></div>`"""),
    # 24: özel logo yoksa sitenin şu an kullandığı (varsayılan) logo gösterilir
    ("""const on = () => { const v = $e('mmLogo').value.trim(); $e('mmOn').innerHTML = /^(https:\\/\\/|\\/)/.test(v) ? '<img alt="Logo önizleme" src="' + esc(v) + '">' : esc($e('mmAd').value.trim() || 'Logo yok'); };""",
     """const on = () => { const v = $e('mmLogo').value.trim(), vs = document.querySelector('.side .brand img'); $e('mmOn').innerHTML = /^(https:\\/\\/|\\/)/.test(v) ? '<img alt="Logo önizleme" src="' + esc(v) + '">' : vs ? '<img alt="Şu an kullanılan logo" src="' + esc(vs.getAttribute('src')) + '"><small class="mmVs">Varsayılan logo</small>' : esc($e('mmAd').value.trim() || 'Logo yok'); };"""),
    # 27: baskı şablon kartları: seçenekler en çok 2 satır (tamamı ipucunda), adet satırları aynı hizada
    ("""<small>${esc(x.secenek.slice(0, 6).join(' · '))}${x.secenek.length > 6 ? ' …' : ''}</small>""",
     """<small class="bsSc" title="${esc(x.secenek.join(' · '))}">${esc(x.secenek.join(' · '))}</small>"""),
    # 29: kayıt bildirimi değişen satırın yanında
    ("""const kaydet = async (deg) => { try { const r = await sipApi('/settings/product', 'PUT', { data: deg }); A = r && r.data ? r.data : r; ciz(); yaz('✓ Kaydedildi; sitede bir dakika içinde geçerli.'); }""",
     """const okY = (bt) => { const y = bt && (bt.closest('.sw') || bt.closest('label')); if (!y) return; let k = y.querySelector('.uaOk'); if (!k) { k = document.createElement('small'); k.className = 'uaOk'; k.setAttribute('role', 'status'); if (y.classList.contains('sw')) bt.before(k); else y.appendChild(k); } k.textContent = '✓ Kaydedildi'; clearTimeout(k._t); k._t = setTimeout(() => { k.textContent = ''; }, 2600); };
  const kaydet = async (deg, bt) => { try { const r = await sipApi('/settings/product', 'PUT', { data: deg }); A = r && r.data ? r.data : r; ciz(); okY(bt); yaz('✓ Kaydedildi; sitede bir dakika içinde geçerli.'); }"""),
    ("""b.disabled = true; kaydet({ [b.dataset.ua]: !b.classList.contains('on') }); }, true);""",
     """b.disabled = true; kaydet({ [b.dataset.ua]: !b.classList.contains('on') }, b); }, true);"""),
    ("""if (sel) sel.addEventListener('change', () => kaydet({ stok_bitince: sel.value }));""",
     """if (sel) sel.addEventListener('change', () => kaydet({ stok_bitince: sel.value }, sel));"""),
]


def uygula(yol, zorunlu):
    s = open(yol, encoding='utf-8').read(); n = 0
    for a, b in DEG:
        if b in s:
            continue
        c = s.count(a)
        if c == 0:
            assert not zorunlu, (yol, a[:90])
            continue
        assert c == 1, (yol, c, a[:90])
        s = s.replace(a, b); n += 1
    return s, n


s, n = uygula(P, True)
if 'TASARIM3_PANEL' not in s:
    assert s.count('</title>') == 1 and s.count('</head>') == 1
    s = s.replace('</title>', '</title>' + HEAD_JS, 1).replace('</head>', CSS + '</head>', 1); n += 1
open(P, 'w', encoding='utf-8').write(s)
print('panel:', n, 'değişiklik')
if len(sys.argv) <= 1:
    for k in KAYNAK:
        y = os.path.join(KOK, k)
        if os.path.exists(y):
            t, m = uygula(y, False)
            if m:
                open(y, 'w', encoding='utf-8').write(t)
            print(k, m)
