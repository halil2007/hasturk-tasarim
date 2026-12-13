# Kategori sayfası: Toprak & Gübre — gelişmiş filtreler + müşterinin fark etmediği akıllı sıralama
import json, re, csv
R='/home/user/hasturk-tasarim/'; U='/root/.claude/uploads/9bcdfcf6-a401-5bad-947a-f41bd64ca3e4/'
home=open(R+'taslak/tohumexpress-ana-sayfa.html').read()
head=home.split('</style>')[0]; top=home[home.index('<body>'):home.index('<main>')]
foot=home[home.index('<footer>'):home.index('<script>')]; tab=home[home.index('<nav class="tabbar"'):home.index('<script>')]
base_js=home[home.index('<script>')+8:home.index('// Kategoriler')]
base_js=re.sub(r"const TUR=\{.*?\};\n","",base_js,flags=re.S)
TG=json.load(open(R+'veri/tohumexpress/toprak-gubre-site.json')); FD=json.load(open(R+'veri/tohumexpress/fide-site.json'))
YR=json.load(open(R+'veri/tohumexpress/yorumlar-site.json'))
T=json.load(open(R+'bilgi/tohumlar.json')); TURU={s:v['tur'] for s,v in T['urunler'].items() if v.get('tur')}
FIDE_YONTEM={k for k,v in T['turler'].items() if 'fide' in (v.get('yontem') or '')}
# Ambalaj seçenekleri ürün dosyasından
raw=open(U+'a4c7d03d-ikas-urunler_3.csv',encoding='utf-8-sig').read(); d=csv.Sniffer().sniff(raw[:5000]).delimiter
AMB={}
for r in csv.DictReader(raw.splitlines(),delimiter=d):
    if r['Slug'] in TG and r['Varyant Değer 1']: AMB.setdefault(r['Slug'],[]).append(r['Varyant Değer 1'].strip())
A={ # kullanım alanı, içerik
 'hg-premium-fide-topragi':(['Tohum çimlendirme','Fide yetiştirme'],['Vermikülit','Solucan gübresi','Leonardit']),
 'hg-fide-topragi':(['Tohum çimlendirme','Fide yetiştirme'],['Solucan gübresi','Leonardit','Orman toprağı']),
 'fide-sasirtma-topragi':(['Fide yetiştirme','Saksıda sebze'],['Torf','Cocopeat','Perlit','Vermikülit']),
 'klasmann-potgrond-h-70-litre-ithal-fide-torfu':(['Tohum çimlendirme','Fide yetiştirme','Sera'],['Torf']),
 'solucan-gubreli-sebze-topragi':(['Sebze bahçesi','Saksıda sebze','Bahçe yatağı'],['Solucan gübresi','Leonardit','Cocopeat']),
 'hg-bol-verimli-sebze-topragi':(['Sebze bahçesi','Saksıda sebze','Bahçe yatağı'],['Solucan gübresi','Leonardit','Torf','Cocopeat']),
 'hg-cilek-topragi':(['Çilek'],['Torf','Cocopeat']),
 'hg-aromatik-bitkiler-icin-saksi-topragi':(['Aromatik bitkiler','Saksıda sebze'],['Torf','Cocopeat','Perlit','Solucan gübresi','Leonardit']),
 'cim-kapama-topragi-leonarditli-formul':(['Çim'],['Orman toprağı','Perlit','Leonardit','Solucan gübresi']),
 'hindistan-cevizi-torfu-tablet-cocopeat-12-adet':(['Tohum çimlendirme'],['Cocopeat']),
 'kullanima-hazir-cocopeat-torfu':(['Tohum çimlendirme','Fide yetiştirme','Toprak karışımı'],['Cocopeat']),
 'cocopeat-hindistan-cevizi-torfu-5-kg':(['Sera','Toprak karışımı','Bahçe yatağı'],['Cocopeat']),
 'tarim-perliti':(['Toprak karışımı','Fide yetiştirme'],['Perlit']),
 'hg-vermikulit':(['Tohum çimlendirme','Toprak karışımı'],['Vermikülit']),
 'leonardit-organik-toprak-duzenleyici':(['Sebze bahçesi','Bahçe yatağı','Çim'],['Leonardit']),
 'hasturk-kati-solucan-gubresi':(['Sebze bahçesi','Bahçe yatağı','Çilek','Aromatik bitkiler'],['Solucan gübresi']),
 'hasturk-sivi-solucan-gubresi':(['Sebze bahçesi','Fide yetiştirme','Çilek','Aromatik bitkiler','Saksıda sebze'],['Solucan gübresi']),
}
for _s,_v in json.load(open(R+'veri/tohumexpress/toprak-ek-aciklama.json')).items(): A.setdefault(_s,(_v['kul'],_v['ic']))
YCALL={k:[len(v),round(sum(x['y'] for x in v)/len(v),1)] for k,v in YR.items() if v}
FDALT={**{k:v[6] for k,v in FD.items()}, **{k:v[6] for k,v in json.load(open('/home/user/hasturk-tasarim/veri/tohumexpress/yatak-saksi-site.json')).items()}}
P={}
for s,v in TG.items():
    kul,ic=A.get(s,([],[])); L=YR.get(s,[])
    P[s]={'ana':v[7] if len(v)>7 else 'toprak','alt':v[6],'kul':kul,'ic':ic,'amb':AMB.get(s,[]),'yc':len(L),'yo':round(sum(x['y'] for x in L)/len(L),1) if L else 0,'marka':v[1]}
CSS='''
  /* SUBS_YOK: üstteki alt kategori şeridi kaldırıldı (sol filtrede var) */ .subs { display: none !important; }
  .prc2 { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr) 44px; gap: 6px; align-items: center; margin-top: 10px; } .prc2 input { height: 42px; min-width: 0; border: 1.5px solid var(--line); border-radius: 10px; padding: 0 10px; font-size: 14.5px; } .prc2 input:focus { outline: none; border-color: var(--g); } .prc2 span { color: var(--muted); }
  .prc2 button { height: 42px; border: 0; border-radius: 10px; background: var(--g-dd); color: #fff; font-size: 22px; line-height: 1; cursor: pointer; }
  .katbilgi { margin: 56px 0 10px; border-top: 1px solid var(--line); padding-top: 34px; display: grid; grid-template-columns: minmax(0, 1fr) 360px; gap: 44px; align-items: start; }
  .katbilgi:empty { display: none; } .katbilgi .km { max-width: 760px; color: #2c3a30; font-size: 16px; line-height: 1.75; }
  .katbilgi .km > h2:first-child { margin-top: 0; } .katbilgi h2 { font-family: Fraunces, Georgia, serif; font-size: 25px; color: var(--g-dd); margin: 28px 0 8px; line-height: 1.25; }
  .katbilgi h3 { font-size: 17px; margin: 18px 0 4px; } .katbilgi ul, .katbilgi ol { padding-left: 22px; } .katbilgi li { margin: 4px 0; }
  .katbilgi table { width: 100%; border-collapse: collapse; margin: 14px 0; font-size: 14.5px; display: block; overflow-x: auto; } .katbilgi th, .katbilgi td { border: 1px solid var(--line); padding: 8px 11px; text-align: left; vertical-align: top; } .katbilgi th { background: #f5f7f4; }
  .katbilgi .sss { position: sticky; top: 140px; background: #f7f9f6; border: 1px solid var(--line); border-radius: 18px; padding: 18px 20px; }
  .katbilgi .sss h2 { font-size: 21px; margin: 0 0 8px; } .katbilgi details { border-bottom: 1px solid var(--line); padding: 12px 0; } .katbilgi details:last-child { border-bottom: 0; }
  .katbilgi summary { cursor: pointer; font-weight: 700; font-size: 15px; list-style: none; display: flex; justify-content: space-between; gap: 10px; } .katbilgi summary::-webkit-details-marker { display: none; } .katbilgi summary::after { content: '+'; color: var(--g); font-weight: 800; } .katbilgi details[open] summary::after { content: '–'; }
  .katbilgi details p { margin: 8px 0 0; font-size: 14.5px; color: #384239; line-height: 1.6; }
  @media (max-width: 960px) { .katbilgi { grid-template-columns: minmax(0, 1fr); gap: 22px; margin-top: 36px; } .katbilgi .sss { position: static; } .katbilgi .km { font-size: 15.5px; } .katbilgi h2 { font-size: 21px; } }
  .kt-h { padding: 26px 0 8px; } .crumb2 { font-size: 13px; color: var(--muted); margin-bottom: 10px; } .crumb2 a:hover { color: var(--g); }
  .kt-h h1 { font-family: Fraunces, Georgia, serif; font-size: 38px; color: var(--g-dd); margin: 0 0 8px; } .kt-h p { color: var(--muted); max-width: 760px; margin: 0; font-size: 15.5px; }
  .subs { display: flex; gap: 10px; overflow-x: auto; padding: 18px 0 6px; scrollbar-width: none; }
  .subs { flex-wrap: wrap; overflow: visible !important; gap: 8px !important; }
  @media (max-width: 860px) { .subs { flex-wrap: nowrap !important; overflow-x: auto !important; scrollbar-width: none; padding-bottom: 4px; } }
  .subs button, .subs a { flex: none; display: inline-flex; align-items: center; gap: 6px; border: 1.5px solid var(--line); background: #fff; border-radius: 999px; padding: 9px 16px; cursor: pointer; font-weight: 600; font-size: 14.5px; color: var(--ink); line-height: 1.2; }
  .subs button:hover, .subs a:hover { border-color: var(--g); }
  .subs button img, .subs a img { display: none; } .subs span { display: contents; }
  .subs button small, .subs a small { display: inline; font-weight: 500; color: var(--muted); font-size: 13px; } .subs button small::before, .subs a small::before { content: '· '; }
  .subs button.on, .subs a.on { border-color: var(--g); background: var(--g); color: #fff; } .subs .on small { color: #d7ecd9; }
  .kt { display: grid; grid-template-columns: 270px minmax(0, 1fr); gap: 28px; align-items: start; padding-top: 14px; }
  .flt { position: sticky; top: 150px; max-height: calc(100vh - 170px); overflow-y: auto; padding-right: 6px; scrollbar-width: thin; }
  .fg3 { border-bottom: 1px solid var(--line); padding: 14px 0; } .fg3:first-child { padding-top: 0; }
  .fg3 summary { list-style: none; cursor: pointer; font-weight: 700; font-size: 15px; display: flex; justify-content: space-between; } .fg3 summary::-webkit-details-marker { display: none; }
  .fg3 summary::after { content: "–"; color: var(--muted); } .fg3:not([open]) summary::after { content: "+"; }
  .fg3 .op { display: grid; gap: 4px; margin-top: 10px; }
  .fg3 label { display: flex; align-items: center; gap: 10px; font-size: 14.5px; padding: 4px 0; cursor: pointer; }
  .fg3 label input { width: 18px; height: 18px; accent-color: var(--g); flex: none; } .fg3 label em { margin-left: auto; font-style: normal; color: var(--muted); font-size: 12.5px; }
  .fg3 label.dis { opacity: .45; }
  .prc { display: grid; grid-template-columns: 1fr auto 1fr; gap: 8px; align-items: center; margin-top: 10px; } .prc input { height: 40px; border: 1.5px solid var(--line); border-radius: 10px; padding: 0 10px; width: 100%; font: inherit; }
  .chipsz { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; } .chipsz button { border: 1.5px solid var(--line); background: #fff; border-radius: 10px; padding: 6px 10px; font-weight: 600; font-size: 13px; cursor: pointer; } .chipsz button.on { border-color: var(--g); background: var(--g-s); color: var(--g-d); }
  .bar2 { display: flex; align-items: center; gap: 12px; margin-bottom: 14px; flex-wrap: wrap; } .bar2 .n { color: var(--muted); font-size: 14px; }
  .bar2 select { margin-left: auto; height: 42px; border: 1.5px solid var(--line); border-radius: 12px; padding: 0 12px; font: inherit; font-weight: 600; background: #fff; }
  .act-f { display: flex; flex-wrap: wrap; gap: 6px; } .act-f button { border: 0; background: var(--g-s); color: var(--g-d); border-radius: 999px; padding: 6px 12px; font-weight: 600; font-size: 13px; cursor: pointer; } .act-f button::after { content: " ×"; }
  .act-f .clr { background: none; color: var(--muted); text-decoration: underline; } .act-f .clr::after { content: ""; }
  .grid3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
  .card .rt { font-size: 12.5px; color: var(--muted); margin: -4px 0 8px; } .card .rt b { color: #f5a300; font-weight: 400; letter-spacing: 1px; }
  .card .amb { font-size: 12px; color: var(--muted); margin: -4px 0 8px; }
  .nores { grid-column: 1 / -1; text-align: center; padding: 50px 20px; color: var(--muted); border: 1px dashed var(--line); border-radius: 18px; }
  .fbtn { display: none; } .fhead { display: none; }
  .seo2 { margin-top: 50px; border-top: 1px solid var(--line); padding-top: 30px; display: grid; grid-template-columns: 1fr 1fr; gap: 30px; }
  .seo2 h2 { font-family: Fraunces, Georgia, serif; font-size: 24px; color: var(--g-dd); margin: 0 0 10px; } .seo2 p, .seo2 li { color: #384239; font-size: 15px; line-height: 1.6; }
  .seo2 table { width: 100%; border-collapse: collapse; font-size: 14px; } .seo2 td, .seo2 th { padding: 9px 10px; border-bottom: 1px solid var(--line); text-align: left; } .seo2 th { color: var(--muted); font-weight: 600; }
  @media (max-width: 1100px) { .grid3 { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  @media (max-width: 860px) {
    .kt-h h1 { font-size: 28px; } .kt { grid-template-columns: 1fr; } .seo2 { grid-template-columns: 1fr; }
    .flt { position: fixed; inset: auto 0 0 0; top: 12vh; max-height: none; background: #fff; z-index: 70; border-radius: 22px 22px 0 0; padding: 0 18px 90px; transform: translateY(105%); transition: transform .25s; box-shadow: 0 -20px 40px rgba(0,0,0,.15); }
    body.fopen .flt { transform: none; } body.fopen::after { content: ""; position: fixed; inset: 0; background: rgba(10,30,16,.4); z-index: 69; }
    .fhead { display: flex; justify-content: space-between; align-items: center; position: sticky; top: 0; background: #fff; padding: 16px 0 10px; z-index: 1; } .fhead b { font-size: 18px; }
    .fhead button { border: 0; background: var(--cream); width: 36px; height: 36px; border-radius: 10px; font-size: 18px; }
    .fapply { position: fixed; left: 18px; right: 18px; bottom: 18px; height: 52px; border: 0; border-radius: 14px; background: var(--g); color: #fff; font-weight: 700; font-size: 16px; }
    .fbtn { display: inline-flex; align-items: center; gap: 8px; height: 42px; padding: 0 16px; border: 1.5px solid var(--g); color: var(--g); border-radius: 12px; background: #fff; font-weight: 700; }
    .bar2 .n { width: 100%; order: 3; } .grid3 { gap: 10px; } .card .bd { padding: 10px 12px 12px; } .card h3 { font-size: 13.5px; }
  }
  @media (min-width: 861px) { .fapply { display: none; } }
'''
MAIN='''<main class="wrap">
 <div class="kt-h"><div class="crumb2"><a href="tohumexpress-ana-sayfa.html">Ana sayfa</a> / <span id="kC">Topraklar</span></div>
  <h1 id="kH">Topraklar</h1><p id="kP">Tohum çimlendirmeden sebze bahçesine, çilekten çime kadar her iş için hazır topraklar, toprak düzenleyiciler (cocopeat, perlit, vermikülit, leonardit) ve organik solucan gübresi.</p>
  <div class="subs" id="subs"></div></div>
 <div class="kt">
  <aside class="flt" id="flt"><div class="fhead"><b>Filtrele</b><button onclick="document.body.classList.remove('fopen')">×</button></div><div id="fBox"></div><button class="fapply" onclick="document.body.classList.remove('fopen')" id="fApply">Sonuçları göster</button></aside>
  <section>
   <div class="bar2"><button class="fbtn" onclick="document.body.classList.add('fopen')">⚙ Filtrele <span id="fCnt"></span></button><span class="n" id="nRes"></span><div class="act-f" id="actF"></div>
    <select id="sort" aria-label="Sırala"><option value="oner">Önerilen</option><option value="cok">Çok satanlar</option><option value="puan">En yüksek puan</option><option value="ucuz">Fiyat: artan</option><option value="pahali">Fiyat: azalan</option></select></div>
   <div class="grid3" id="grid"></div>
  </section>
 </div>
 <section class="katbilgi" id="katBilgi"><!--KAT_METIN--></section>
</main>
'''
JS=r"""
// ---------- Kategori: Toprak & Gübre ----------
const PA = __PA__, TURU = __TURU__, FIDE_Y = new Set(__FY__), FDS = new Set(__FDS__);
/* Katalogda yeni eklenen toprak/gübre ürünleri (window.CANLI): filtre ve listelerde derlenmiş ürünler gibi görünür */ (function () { const C = window.CANLI || {}; for (const [s, c] of Object.entries(C)) if (c && c.yeni && c.aktif !== false && (c.kategori === 'toprak' || c.kategori === 'gubre') && !PA[s] && URUN[s]) PA[s] = { ana: c.kategori, alt: (c.alt || [])[0] || '', kul: [], ic: [], amb: [], yc: 0, yo: 0, marka: c.marka || '' }; })();
const SL = Object.keys(PA).filter((s) => window.ALT2_U ? !!window.ALT2_U[s] : true).filter((s) => window.ALT2_U || (PA[s].ana || 'toprak') === (new URLSearchParams(location.search).get('k') === 'gubre' ? 'gubre' : 'toprak'));
const KK0 = new URLSearchParams(location.search).get('k') === 'gubre' ? 'gubre' : 'toprak';
const IMG_ALT0 = { 'Sebze ve Meyve Yetiştirme Toprakları': 'hg-bol-verimli-sebze-topragi', 'Özel Bitki Toprakları': 'hg-narenciye-topragi', 'Genel Kullanım ve Saksı Toprakları': 'genel-saksi-topragi-ozel-karisim', 'Toprak Düzenleyiciler ve Katkı Maddeleri': 'kullanima-hazir-cocopeat-torfu', 'Özel Amaçlı Ürünler ve Setler': 'cim-kapama-topragi-leonarditli-formul', 'Solucan Gübresi': 'hasturk-sivi-solucan-gubresi', 'Hümik Asit': 'hasturk-humix-sivi-humik-asit', 'Leonardit': 'leonardit-organik-toprak-duzenleyici', 'Biochar': 'biochar-mese-odunu-bazli-karbon-toprak-duzenleyici', 'Bitki Besinleri': 'florist-tum-bitkiler-genel-kullanim-bitki-besini' };
const IMG_ALT = Object.fromEntries(Object.entries(IMG_ALT0).filter(([a, s]) => PA[s] && PA[s].ana === KK0));

// FIYAT_ARALIK: kategorideki fiyatlardan "yuvarlak" sınırlarla 4–6 aralık
const YUV = [10, 15, 20, 25, 30, 40, 50, 60, 75, 90, 100, 125, 150, 200, 250, 300, 400, 500, 750, 1000, 1500, 2000, 2500, 3000, 4000, 5000, 7500, 10000, 15000, 20000, 30000, 50000];
function araliklar(P) {
  P = P.filter((x) => x > 0).sort((a, b) => a - b); if (P.length < 4) return [];
  const s = []; [1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6].forEach((q) => { const v = P[Math.floor(q * (P.length - 1))], y = YUV.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a); if (y > P[0] && y < P[P.length - 1] && !s.includes(y)) s.push(y); });
  s.sort((a, b) => a - b); if (!s.length) return []; const L = []; let a = 0; s.forEach((b) => { L.push(a + '-' + b); a = b; }); L.push(a + '-'); return L;
}
const aralikta = (f, S) => [...S].some((r) => { const [a, b] = r.split('-'); return f >= +a && (b === '' || f < +b); });
const tlx = (n) => (+n).toLocaleString('tr-TR');
const aralikAd = (r) => { const [a, b] = r.split('-'); return b === '' ? tlx(a) + ' TL ve üzeri' : tlx(a) + ' – ' + tlx(b) + ' TL'; };
function fiyatGrup(P, SEC, say_, k, idMin, idMax, idGo, mn, mx) {
  const L = araliklar(P);
  return `<details class="fg3" open><summary>Fiyat</summary><div class="op">${L.map((r) => { const n = say_(r); return `<label class="${n || SEC.has(r) ? '' : 'dis'}"><input type="checkbox" data-${k}="pr" value="${r}" ${SEC.has(r) ? 'checked' : ''} ${n || SEC.has(r) ? '' : 'disabled'}>${aralikAd(r)}<em>${n}</em></label>`; }).join('')}</div>
   <div class="prc2"><input id="${idMin}" inputmode="numeric" placeholder="En az" value="${mn}" aria-label="En az fiyat"><span>–</span><input id="${idMax}" inputmode="numeric" placeholder="En çok" value="${mx}" aria-label="En çok fiyat"><button type="button" id="${idGo}" aria-label="Fiyatı uygula">›</button></div></details>`;
}
// --- Akıllı sıralama (müşteri görmez): sepet ihtiyacı > mevsim > çok satan ---
let SEPET2 = []; try { SEPET2 = JSON.parse(sessionStorage.getItem('teSepet') || '[]') || []; } catch (e) {}
function ihtiyac() {
  const w = {};
  const ek = (k, v) => w[k] = (w[k] || 0) + v;
  SEPET2.forEach(([s]) => {
    if (PA[s]) return; // sepetteki toprak/gübre ihtiyacı yeniden doğurmaz
    const tur = TURU[s];
    if (FDS.has(s)) { /cilek/.test(s) ? ek('Çilek', 4) : /nane|maydanoz|dereotu|adacayi|itir/.test(s) ? ek('Aromatik bitkiler', 4) : (ek('Sebze bahçesi', 3), ek('Saksıda sebze', 2), ek('Bahçe yatağı', 2)); return; }
    if (/cim|yonca|ucgul/.test(s)) { ek('Çim', 5); return; }
    if (/cilek/.test(s)) { ek('Çilek', 4); ek('Tohum çimlendirme', 2); return; }
    if (/biberiye|nane|reyhan|feslegen|kekik|tarhun|maydanoz|dereotu|dere-otu|tere|roka/.test(s)) { ek('Aromatik bitkiler', 3); ek('Tohum çimlendirme', 1); ek('Saksıda sebze', 1); return; }
    if (tur && FIDE_Y.has(tur)) { ek('Tohum çimlendirme', 4); ek('Fide yetiştirme', 3); ek('Sebze bahçesi', 1); return; }
    if (tur) { ek('Sebze bahçesi', 3); ek('Bahçe yatağı', 2); return; }
    if (/tohumu/.test(s)) { ek('Tohum çimlendirme', 2); }
  });
  return w;
}
const AYK = new Date().getMonth() + 1;
const MEVSIM = AYK <= 3 ? { 'Tohum çimlendirme': 3, 'Fide yetiştirme': 2, 'Toprak karışımı': 1 } : AYK <= 6 ? { 'Sebze bahçesi': 3, 'Saksıda sebze': 2, 'Fide yetiştirme': 1, 'Bahçe yatağı': 1 } : AYK <= 8 ? { 'Sebze bahçesi': 1, 'Aromatik bitkiler': 1, 'Saksıda sebze': 1 } : AYK <= 11 ? { 'Çim': 3, 'Sebze bahçesi': 2, 'Bahçe yatağı': 2, 'Çilek': 1 } : { 'Toprak karışımı': 1, 'Tohum çimlendirme': 1 };
const IHT = ihtiyac(), yMax = Math.max(...SL.map((s) => PA[s].yc), 1);
const skor = (s) => { const p = PA[s]; const ih = p.kul.reduce((t, k) => t + (IHT[k] || 0), 0) / (1 + 0.25 * (p.kul.length - 1)); /* özel ürün, çok amaçlıdan önce */ const me = p.kul.reduce((t, k) => t + (MEVSIM[k] || 0), 0); return ih * 10 + me * 3 + p.yc / yMax * 6 + (URUN[s][4] || (window.UAYAR || {}).stok_sona === false ? 0 : -100) - (SEPET2.some((x) => x[0] === s) ? 30 : 0); };
// --- Filtre durumu ---
const F = { alt: new Set(), kul: new Set(), ic: new Set(), amb: new Set(), marka: new Set(), pr: new Set(), puan: 0, stok: false, min: '', max: '' };
const say = (fn) => SL.filter(fn).length;
const hepsi = (k) => [...new Set(SL.flatMap((s) => [].concat(PA[s][k])))];
const AMB_GRUP = (a) => /lt/i.test(a) ? a.replace(/\s+/g, ' ') : /kg/i.test(a) ? a : a;
function gecer(s, haric) {
  const p = PA[s], f = URUN[s][2];
  if (haric !== 'alt' && F.alt.size && !F.alt.has(p.alt)) return false;
  if (haric !== 'kul' && F.kul.size && !p.kul.some((k) => F.kul.has(k))) return false;
  if (haric !== 'ic' && F.ic.size && ![...F.ic].every((k) => p.ic.includes(k))) return false;
  if (haric !== 'amb' && F.amb.size && !p.amb.some((a) => F.amb.has(a))) return false;
  if (haric !== 'marka' && F.marka.size && !F.marka.has(p.marka)) return false;
  if (F.puan && p.yo < F.puan) return false;
  if (F.stok && !URUN[s][4]) return false;
  if (F.min !== '' && f < +F.min) return false; if (F.max !== '' && f > +F.max) return false;
  if (haric !== 'pr' && F.pr.size && !aralikta(f, F.pr)) return false;
  return true;
}
function grup(baslik, k, degerler, acik = true) {
  return `<details class="fg3" ${acik ? 'open' : ''}><summary>${baslik}</summary><div class="op">${degerler.map((v) => { const n = say((s) => gecer(s, k) && [].concat(PA[s][k]).includes(v)); return `<label class="${n ? '' : 'dis'}"><input type="checkbox" data-k="${k}" value="${esc(v)}" ${F[k].has(v) ? 'checked' : ''} ${n || F[k].has(v) ? '' : 'disabled'}>${esc(v)}<em>${n}</em></label>`; }).join('')}</div></details>`;
}
const AMB_SIRA = (a) => (parseFloat(a) || 0) * (/kg/i.test(a) ? 1 : /ml/i.test(a) ? .001 : 1) + (/lt/i.test(a) ? 100 : 0);
function fCiz() {
  $('#fBox').innerHTML = grup('Alt kategori', 'alt', Object.keys(IMG_ALT)) + grup('Kullanım alanı', 'kul', ['Tohum çimlendirme', 'Fide yetiştirme', 'Saksıda sebze', 'Sebze bahçesi', 'Bahçe yatağı', 'Meyve ağacı', 'Asidik bitkiler', 'Çiçek ve süs bitkisi', 'Kaktüs ve sukulent', 'Salon bitkisi', 'Orkide', 'Su bitkisi', 'Çilek', 'Aromatik bitkiler', 'Çim', 'Sera', 'Toprak karışımı'].filter((v) => SL.some((s) => [].concat(PA[s].kul).includes(v))))
    + grup('İçerik', 'ic', ['Solucan gübresi', 'Leonardit', 'Hümik asit', 'Biyoçar', 'Cocopeat', 'Perlit', 'Vermikülit', 'Torf', 'Kil bilyesi', 'Pomza', 'Çam kabuğu', 'Orman toprağı'].filter((v) => SL.some((s) => [].concat(PA[s].ic).includes(v))), false)
    + fiyatGrup(SL.map((s) => URUN[s][2]), F.pr, (rg) => say((s) => gecer(s, 'pr') && aralikta(URUN[s][2], new Set([rg]))), 'k', 'pMin', 'pMax', 'pGo', F.min, F.max)
    + `<details class="fg3" open><summary>Puan</summary><div class="op"><label><input type="radio" name="pu" data-pu="0" ${!F.puan ? 'checked' : ''}>Tümü</label><label><input type="radio" name="pu" data-pu="4.5" ${F.puan === 4.5 ? 'checked' : ''}><span style="color:#f5a300">★★★★½</span> ve üzeri<em>${say((s) => PA[s].yo >= 4.5)}</em></label></div></details>`
    + grup('Marka', 'marka', hepsi('marka'), false)
    + `<div class="fg3"><label><input type="checkbox" id="fStok" ${F.stok ? 'checked' : ''}>Yalnız stoktakiler<em>${say((s) => URUN[s][4])}</em></label></div>`;
}
function ciz() {
  const so = $('#sort').value;
  let L = SL.filter((s) => gecer(s));
  const sk = Object.fromEntries(SL.map((s) => [s, skor(s)]));
  L.sort(so === 'cok' ? (a, b) => PA[b].yc - PA[a].yc : so === 'puan' ? (a, b) => PA[b].yo - PA[a].yo || PA[b].yc - PA[a].yc : so === 'ucuz' ? (a, b) => URUN[a][2] - URUN[b][2] : so === 'pahali' ? (a, b) => URUN[b][2] - URUN[a][2] : (a, b) => sk[b] - sk[a]); /* STOK_SON */ if ((window.UAYAR || {}).stok_sona !== false) L.sort((a, b) => !URUN[a][4] - !URUN[b][4]); if ((window.UAYAR || {}).stok_bitince === 'gizle') L = L.filter((s) => URUN[s][4]);
  $('#grid').innerHTML = L.map((s) => card(s).replace('<div class="pr">', `${PA[s].yc ? `<div class="rt"><b>${'★'.repeat(Math.round(PA[s].yo))}</b> ${PA[s].yo.toLocaleString('tr-TR')} · ${PA[s].yc} değerlendirme</div>` : ''}${PA[s].amb.length ? `<div class="amb">${PA[s].amb.length} ambalaj: ${PA[s].amb.slice(0, 3).join(', ')}${PA[s].amb.length > 3 ? '…' : ''}</div>` : ''}<div class="pr">`).replace('<b>' , PA[s].amb.length > 1 ? '<b>' : '<b>')).join('') || '<div class="nores"><b>Bu filtrelere uyan ürün yok.</b><br>Bir filtreyi kaldırmayı deneyin.</div>';
  const akt = [...['alt', 'kul', 'ic', 'amb', 'marka'].flatMap((k) => [...F[k]].map((v) => [k, v, v])), ...[...F.pr].map((v) => ['pr', v, aralikAd(v)]), ...(F.puan ? [['puan', '', '4,5 ★ ve üzeri']] : []), ...(F.stok ? [['stok', '', 'Stoktakiler']] : []), ...(F.min !== '' || F.max !== '' ? [['fiyat', '', `${F.min || 0}–${F.max || '∞'} ₺`]] : [])];
  $('#actF').innerHTML = akt.map(([k, v, l]) => `<button data-rk="${k}" data-rv="${esc(v)}">${esc(l)}</button>`).join('') + (akt.length ? '<button class="clr" data-rk="hepsi">Tümünü temizle</button>' : '');
  $('#nRes').textContent = L.length + ' ürün'; $('#fCnt').textContent = akt.length ? '(' + akt.length + ')' : ''; $('#fApply').textContent = L.length + ' ürünü göster';
  $('#subs').innerHTML = `<button class="${F.alt.size ? '' : 'on'}" data-sub=""><img src="tohumexpress-foto/kat-toprak2.webp" alt="" style="object-fit:cover;padding:0"><span>Tümü<small>${SL.length} ürün</small></span></button>` + Object.entries(IMG_ALT).map(([a, s]) => `<button class="${F.alt.has(a) ? 'on' : ''}" data-sub="${esc(a)}"><img src="${CDN + URUN[s][5]}" alt=""><span>${a}<small>${say((x) => PA[x].alt === a)} ürün</small></span></button>`).join('');
  fCiz();
}
document.addEventListener('change', (e) => { const t = e.target;
  if (t.dataset.k) { t.checked ? F[t.dataset.k].add(t.value) : F[t.dataset.k].delete(t.value); ciz(); }
  else if (t.dataset.pu) { F.puan = +t.dataset.pu; ciz(); } else if (t.id === 'fStok') { F.stok = t.checked; ciz(); }
  else if (t.id === 'pMin' || t.id === 'pMax') { F.min = $('#pMin').value.replace(/\D/g, ''); F.max = $('#pMax').value.replace(/\D/g, ''); ciz(); }
  else if (t.id === 'sort') ciz(); });
document.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return;
  if (b.id === 'pGo') { F.min = $('#pMin').value.replace(/\D/g, ''); F.max = $('#pMax').value.replace(/\D/g, ''); ciz(); return; }
  if (b.id === 'gGo' && typeof gCiz === 'function') { G.min = $('#gMin').value.replace(/\D/g, ''); G.max = $('#gMax').value.replace(/\D/g, ''); gCiz(); return; }
  if (b.dataset.amb) { F.amb.has(b.dataset.amb) ? F.amb.delete(b.dataset.amb) : F.amb.add(b.dataset.amb); ciz(); }
  else if (b.dataset.pr) { const [a, c] = b.dataset.pr.split('-'); F.min = a; F.max = c; ciz(); }
  else if (b.dataset.sub !== undefined) { F.alt.clear(); if (b.dataset.sub) F.alt.add(b.dataset.sub); ciz(); }
  else if (b.dataset.rk) { const k = b.dataset.rk, v = b.dataset.rv; if (k === 'hepsi') { ['alt', 'kul', 'ic', 'amb', 'marka', 'pr'].forEach((x) => F[x].clear()); F.puan = 0; F.stok = false; F.min = F.max = ''; } else if (k === 'puan') F.puan = 0; else if (k === 'stok') F.stok = false; else if (k === 'fiyat') F.min = F.max = ''; else F[k].delete(v); ciz(); } });
const $ = (s) => document.querySelector(s);
ciz();
""".replace('__PA__',json.dumps(P,ensure_ascii=False)).replace('__TURU__',json.dumps(TURU)).replace('__FY__',json.dumps(sorted(FIDE_YONTEM))).replace('__FDS__',json.dumps(list(FD)))
# $ tanımı yukarıda kullanılmadan önce olmalı
JS=JS.replace("const $ = (s) => document.querySelector(s);\nciz();","if (!new URLSearchParams(location.search).get('m') && ((new URLSearchParams(location.search).get('k') || (new URLSearchParams(location.search).get('q') ? 'ara' : 'toprak')) === 'toprak' || new URLSearchParams(location.search).get('k') === 'gubre')) { if (KK0 === 'gubre') { $('#kH').textContent = 'Gübreler'; $('#kC').textContent = 'Gübreler'; $('#kP').textContent = 'Solucan gübresi, hümik asit, leonardit, biochar ve bitki besinleri: toprağı ve bitkiyi beslemeye yönelik gübreler, toprak iyileştiriciler ve bakım ürünleri.'; document.title = 'Gübreler: Solucan Gübresi, Hümik Asit, Leonardit, Biochar | Tohum Express'; const md = document.querySelector('meta[name=description]'); if (md) md.setAttribute('content', 'Katı ve sıvı solucan gübresi, sıvı hümik asit, leonardit ve meşe odunu biochar. Kullanım alanına göre filtreleyin.'); } ciz(); }").replace("// ---------- Kategori: Toprak & Gübre ----------","// ---------- Kategori: Toprak & Gübre ----------\nconst $ = (s) => document.querySelector(s);")
h=re.sub(r'<title>.*?</title>','<title>Toprak ve Gübre: Fide, Sebze ve Çilek Toprağı, Solucan Gübresi | Tohum Express</title>',head)
h=re.sub(r'<meta name="description"[^>]*>','<meta name="description" content="Fide toprağı, sebze yetiştirme toprağı, çilek ve aromatik toprağı, cocopeat, perlit, vermikülit, leonardit ve solucan gübresi. Kullanım alanına göre filtreleyin.">',h)
JS=JS+"""
// SAYFALAMA: ürünler 20'şer sayfalanır (filtre/sıralama değişince 1. sayfaya döner)
(function () {
  const g = document.getElementById('grid'); if (!g) return; const ADET = 20; let s = 1;
  const pg = document.createElement('nav'); pg.className = 'sayfa-n'; pg.setAttribute('aria-label', 'Sayfalar'); g.after(pg);
  const st = document.createElement('style'); st.textContent = '.sayfa-n{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;align-items:center;margin:28px 0 8px}.sayfa-n button{min-width:44px;height:44px;padding:0 12px;border:1.5px solid var(--line);background:#fff;border-radius:12px;font-weight:700;font-size:15px;color:var(--ink);cursor:pointer}.sayfa-n button:hover{border-color:var(--g)}.sayfa-n button.on{background:var(--g);border-color:var(--g);color:#fff}.sayfa-n button:disabled{opacity:.4;cursor:default}.sayfa-n span{color:var(--muted);padding:0 4px}.sayfa-n small{width:100%;text-align:center;color:var(--muted);margin-top:4px}'; document.head.appendChild(st);
  const uygula = () => { const K = [...g.children], n = Math.max(1, Math.ceil(K.length / ADET)); s = Math.min(s, n);
    K.forEach((k, i) => { k.style.display = i >= (s - 1) * ADET && i < s * ADET ? '' : 'none'; });
    if (n < 2) { pg.innerHTML = ''; return; }
    const b = (x, l, dis, on) => `<button type="button" data-s="${x}" ${dis ? 'disabled' : ''} class="${on ? 'on' : ''}" ${on ? 'aria-current="page"' : ''}>${l}</button>`, L = [];
    for (let i = 1; i <= n; i++) { if (i === 1 || i === n || Math.abs(i - s) <= 1) L.push(b(i, i, false, i === s)); else if (L[L.length - 1] !== '<span>…</span>') L.push('<span>…</span>'); }
    pg.innerHTML = b(s - 1, '‹ Önceki', s === 1) + L.join('') + b(s + 1, 'Sonraki ›', s === n) + `<small>${K.length} üründen ${(s - 1) * ADET + 1}–${Math.min(s * ADET, K.length)}</small>`; };
  pg.onclick = (e) => { const x = e.target.closest('button[data-s]'); if (!x || x.disabled) return; s = +x.dataset.s; uygula(); const y = g.getBoundingClientRect().top + scrollY - 150; scrollTo({ top: Math.max(0, y), behavior: 'smooth' }); };
  new MutationObserver(() => { s = 1; uygula(); }).observe(g, { childList: true }); uygula();
})();
"""
JS=JS+"""
// ALT_PARAM: üst menüden gelen alt kategori (?alt=) seçili açılır
addEventListener('load', () => setTimeout(() => { const al = new URLSearchParams(location.search).get('alt'); if (!al) return; const c = [...document.querySelectorAll('input[data-k=alt], input[data-gk=alt]')].find((x) => x.value === al); if (c && !c.checked) { c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); } }, 60));
"""
JS=JS+"""
// ---------- GENEL_MOD: diğer kategoriler ve arama ----------
const QS = new URLSearchParams(location.search), QM = (QS.get('m') || '').trim(), KK = QM ? 'marka' : QS.get('k') || (QS.get('q') ? 'ara' : 'toprak'), QQ = (QS.get('q') || '').trim();
const MARKA_BILGI = """+json.dumps(json.load(open('/home/user/hasturk-tasarim/veri/tohumexpress/marka-bilgi.json')),ensure_ascii=False)+""";
const YC = """+json.dumps(YCALL)+""", FDALT = """+json.dumps(FDALT,ensure_ascii=False)+""";
const KATL = { fide: ['Fideler', 'Kök topaklı, tüplü sebze, yeşillik, aromatik, çiçek ve çilek fideleri. Tohumla uğraşmadan bahçenizi hemen kurun.', 'kat-fide'], sebze: ['Sebze Tohumları', 'Domates, biber, hıyar, fasulye, lahana ve daha fazlası. Her tohumda ekim zamanı, derinlik ve çimlenme bilgisi.', 'kat-sebze'], ata: ['Ata Tohumları', 'Yöresinin adını taşıyan, hibrit olmayan yerel sebze çeşitleri; tohumunu saklayıp yeniden ekebilirsiniz.', 'kat-ata'], aroma: ['Aromatik & Yeşillik', 'Fesleğen, nane, maydanoz, dereotu, roka ve tere: balkonda ve pencere önünde yetişen mutfak bitkileri.', 'kat-aroma'], cicek: ['Çiçek Tohumları', 'Lavanta, kadife, hercai menekşe, papatya ve daha fazlası; tarh, saksı ve balkon için.', 'kat-cicek'], cim: ['Çim & Yonca', 'Çim tohumu karışımları ve süs yoncası; ekim sonrası için çim kapama toprağı.', 'kat-cim'], meyve: ['Meyve Tohumu', 'Saksıda ve bahçede çilek yetiştirmek için tohum ve setler.', 'kat-meyve'], set: ['Aylık Tohum Setleri', 'O ay ekilmeye uygun sebze tohumları tek pakette.', 'kat-set'], yatak: ['Bahçe Yatakları ve Kuleleri', 'Modüler yükseltilmiş sebze yatakları, çiçeklikler, balkon ve teras yatakları, dikey bahçe kuleleri ve bitki destek üniteleri.', 'kat-yatak'], saksi: ['Saksılar', 'İç ve dış mekân dekoratif saksılar, balkon saksıları ve fide viyolleri.', 'kat-saksi'], ara: ['Arama sonuçları', '', 'kat-sebze'] };
const katOf2 = (s) => KAT_C[s] || katOf2_(s);
const katOf2_ = (s) => FDALT[s] ? 'fide' : PA[s] ? 'toprak' : /ayi-sebze/.test(s) ? 'set' : /ata-tohumu/.test(s) ? 'ata' : /cim|yonca|ucgul/.test(s) ? 'cim' : /cicek|lavanta|kadife|karagoz|menekse|nergis|papatya|petunya|karanfil|zinya|gazanya|sebboy|gelincik/.test(s) ? 'cicek' : /cilek/.test(s) ? 'meyve' : /biberiye|nane|reyhan|feslegen|kekik|tarhun|maydanoz|dereotu|dere-otu|tere|roka/.test(s) ? 'aroma' : 'sebze';
const nrm = (t) => t.toLocaleLowerCase('tr').replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c');
const GSL = Object.keys(URUN).filter((s) => KK === 'marka' ? (URUN[s][1] || '') === QM : KK === 'ara' ? nrm(URUN[s][0] + ' ' + URUN[s][1]).includes(nrm(QQ)) : katOf2(s) === KK);
const AYN2 = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
const AYS = new Date().getMonth() + 1, AYS2 = AYS % 12 + 1;
const paket = (s) => /\\d+\\s*gr/i.test(URUN[s][0]) ? 'Gram paket' : /adet/i.test(URUN[s][0]) ? 'Adetli paket' : /kg/i.test(URUN[s][0]) ? 'Kilogram' : 'Diğer';
const G = { alt: new Set(), ay: new Set(), marka: new Set(), pk: new Set(), zaman: new Set(), pr: new Set(), puan: 0, stok: false, min: '', max: '' };
function gGecer(s, haric) {
  const f = URUN[s][2], e = EKIM[s] || [];
  if (haric !== 'alt' && G.alt.size && !G.alt.has(FDALT[s])) return false;
  if (haric !== 'marka' && G.marka.size && !G.marka.has(URUN[s][1] || '—')) return false;
  if (haric !== 'pk' && G.pk.size && !G.pk.has(paket(s))) return false;
  if (haric !== 'zaman' && G.zaman.size && !((G.zaman.has('bu') && e.includes(AYS)) || (G.zaman.has('gel') && e.includes(AYS2)))) return false;
  if (G.ay.size && ![...G.ay].some((m) => e.includes(+m))) return false;
  if (G.puan && !(YC[s] && YC[s][1] >= G.puan)) return false;
  if (G.stok && !URUN[s][4]) return false;
  if (G.min !== '' && f < +G.min) return false; if (G.max !== '' && f > +G.max) return false;
  if (haric !== 'pr' && G.pr.size && !aralikta(f, G.pr)) return false;
  return true;
}
const gSay = (fn) => GSL.filter(fn).length;
function gGrup(b, k, vals, fn, acik = true) { return `<details class="fg3" ${acik ? 'open' : ''}><summary>${b}</summary><div class="op">${vals.map(([v, l]) => { const n = gSay((s) => gGecer(s, k) && fn(s, v)); return `<label class="${n ? '' : 'dis'}"><input type="checkbox" data-gk="${k}" value="${esc(v)}" ${G[k].has(v) ? 'checked' : ''} ${n || G[k].has(v) ? '' : 'disabled'}>${esc(l)}<em>${n}</em></label>`; }).join('')}</div></details>`; }
function gF() {
  const ekimli = GSL.some((s) => EKIM[s]);
  const altlar = [...new Set(GSL.map((s) => FDALT[s]).filter(Boolean))];
  $('#fBox').innerHTML = (altlar.length ? gGrup('Alt kategori', 'alt', altlar.map((a) => [a, a]), (s, v) => FDALT[s] === v) : '')
    + ''
    + (KK === 'marka' ? '' : gGrup('Marka', 'marka', [...new Set(GSL.map((s) => URUN[s][1] || '—'))].sort().map((m) => [m, m]), (s, v) => (URUN[s][1] || '—') === v))
    + fiyatGrup(GSL.map((s) => URUN[s][2]), G.pr, (rg) => gSay((s) => gGecer(s, 'pr') && aralikta(URUN[s][2], new Set([rg]))), 'gk', 'gMin', 'gMax', 'gGo', G.min, G.max)
    + `<details class="fg3"><summary>Puan</summary><div class="op"><label><input type="radio" name="gpu" data-gpu="0" ${!G.puan ? 'checked' : ''}>Tümü</label><label><input type="radio" name="gpu" data-gpu="4.5" ${G.puan === 4.5 ? 'checked' : ''}><span style="color:#f5a300">★★★★½</span> ve üzeri<em>${gSay((s) => YC[s] && YC[s][1] >= 4.5)}</em></label></div></details>`
    + `<div class="fg3"><label><input type="checkbox" id="gStok" ${G.stok ? 'checked' : ''}>Yalnız stoktakiler<em>${gSay((s) => URUN[s][4])}</em></label></div>`;
}
function gCiz() {
  const so = $('#sort').value;
  const sk = (s) => sezon(s) * 10 + (YC[s] ? Math.min(YC[s][0], 20) / 4 : 0) + (URUN[s][4] || (window.UAYAR || {}).stok_sona === false ? 0 : -100);
  const L = GSL.filter((s) => gGecer(s)).sort(so === 'cok' ? (a, b) => (YC[b] || [0])[0] - (YC[a] || [0])[0] : so === 'puan' ? (a, b) => (YC[b] || [0, 0])[1] - (YC[a] || [0, 0])[1] : so === 'ucuz' ? (a, b) => URUN[a][2] - URUN[b][2] : so === 'pahali' ? (a, b) => URUN[b][2] - URUN[a][2] : (a, b) => sk(b) - sk(a)).sort((a, b) => /* STOK_SON2 */ (window.UAYAR || {}).stok_sona === false ? 0 : !URUN[a][4] - !URUN[b][4]).filter((s) => (window.UAYAR || {}).stok_bitince !== 'gizle' || URUN[s][4]);
  $('#grid').innerHTML = L.map((s) => card(s).replace('<div class="pr">', `${YC[s] ? `<div class="rt"><b>${'★'.repeat(Math.round(YC[s][1]))}</b> ${YC[s][1].toLocaleString('tr-TR')} · ${YC[s][0]} değerlendirme</div>` : ''}<div class="pr">`)).join('') || `<div class="nores"><b>${KK === 'ara' ? '“' + esc(QQ) + '” için sonuç bulunamadı.' : 'Bu filtrelere uyan ürün yok.'}</b><br>${KK === 'ara' ? 'Farklı bir kelime deneyin ya da kategorilere göz atın.' : 'Bir filtreyi kaldırmayı deneyin.'}</div>`;
  const akt = [...['alt', 'marka', 'pk'].flatMap((k) => [...G[k]].map((v) => [k, v, v])), ...[...G.pr].map((v) => ['pr', v, aralikAd(v)]), ...[...G.zaman].map((v) => ['zaman', v, v === 'bu' ? 'Bu ay ekilebilir' : 'Gelecek ay']), ...[...G.ay].map((v) => ['ay', v, AYN2[v - 1]]), ...(G.puan ? [['puan', '', '4,5 ★ ve üzeri']] : []), ...(G.stok ? [['stok', '', 'Stoktakiler']] : []), ...(G.min !== '' || G.max !== '' ? [['fiyat', '', `${G.min || 0}–${G.max || '∞'} ₺`]] : [])];
  $('#actF').innerHTML = akt.map(([k, v, l]) => `<button data-grk="${k}" data-grv="${esc(v)}">${esc(l)}</button>`).join('') + (akt.length ? '<button class="clr" data-grk="hepsi">Tümünü temizle</button>' : '');
  $('#nRes').textContent = L.length + ' ürün'; $('#fCnt').textContent = akt.length ? '(' + akt.length + ')' : ''; $('#fApply').textContent = L.length + ' ürünü göster';
  gF();
}
if (KK !== 'toprak' && KK !== 'gubre') {
  const [bas, acik, img] = KK === 'marka' ? [QM, MARKA_BILGI[QM] || `${QM} markasının Tohum Express'teki ürünleri.`, ''] : KATL[KK] || KATL.sebze;
  { const b0 = (KK === 'ara' ? '“' + QQ + '” araması' : bas), e0 = ' | Tohum Express'; document.title = (b0 + e0).length <= 60 ? b0 + e0 : b0; }
  $('#kH').textContent = KK === 'ara' ? '“' + QQ + '” için sonuçlar' : bas; $('#kC').textContent = KK === 'ara' ? 'Arama' : KK === 'marka' ? 'Marka: ' + bas : bas; $('#kP').textContent = acik;
  const KSAY = (k) => k === 'toprak' ? SL.length : Object.keys(URUN).filter((s) => katOf2(s) === k).length;
  if (KK === 'marka') { const MK = [...new Set(Object.values(URUN).map((u) => u[1]).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'tr')); $('#subs').innerHTML = MK.map((m) => `<a class="${m === QM ? 'on' : ''}" href="tohumexpress-kategori.html?m=${encodeURIComponent(m)}">${esc(m)}<small>${Object.values(URUN).filter((u) => u[1] === m).length}</small></a>`).join(''); } else { $('#subs').innerHTML = ''; $('#subs').style.display = 'none'; /* SERIT_YOK */ } if (0) $('#subs').innerHTML = [...Object.entries(KATL).filter(([k]) => k !== 'ara').map(([k, [b]]) => [k, b]), ['toprak', 'Toprak &amp; Gübre']].map(([k, b]) => `<a class="${k === KK ? 'on' : ''}" href="tohumexpress-kategori.html?k=${k}">${b}<small>${KSAY(k)}</small></a>`).join('');
  /* kategori bilgi metni sunucuda eklenir */
  if (KK === 'ara') { const si = document.querySelector('.search input'); if (si) si.value = QQ; }
  document.addEventListener('change', (e) => { const t = e.target;
    if (t.dataset.gk) { t.checked ? G[t.dataset.gk].add(t.value) : G[t.dataset.gk].delete(t.value); gCiz(); }
    else if (t.dataset.gpu) { G.puan = +t.dataset.gpu; gCiz(); } else if (t.id === 'gStok') { G.stok = t.checked; gCiz(); }
    else if (t.id === 'gMin' || t.id === 'gMax') { G.min = $('#gMin').value.replace(/\\D/g, ''); G.max = $('#gMax').value.replace(/\\D/g, ''); gCiz(); }
    else if (t.id === 'sort') gCiz(); });
  document.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.gay) { G.ay.has(b.dataset.gay) ? G.ay.delete(b.dataset.gay) : G.ay.add(b.dataset.gay); gCiz(); }
    else if (b.dataset.gpr) { const [a, c] = b.dataset.gpr.split('-'); G.min = a; G.max = c; gCiz(); }
    else if (b.dataset.grk) { const k = b.dataset.grk, v = b.dataset.grv; if (k === 'hepsi') { ['alt', 'marka', 'pk', 'zaman', 'ay', 'pr'].forEach((x) => G[x].clear()); G.puan = 0; G.stok = false; G.min = G.max = ''; } else if (k === 'puan') G.puan = 0; else if (k === 'stok') G.stok = false; else if (k === 'fiyat') G.min = G.max = ''; else G[k].delete(v); gCiz(); } });
  gCiz();
}
"""
page=h+CSS+'</style>\n</head>\n'+top+MAIN+foot+tab+'<script>\n'+base_js+JS+'\n</script>\n</body>\n</html>\n'
open(R+'taslak/tohumexpress-kategori.html','w').write(page)
print('ok', len(P))
