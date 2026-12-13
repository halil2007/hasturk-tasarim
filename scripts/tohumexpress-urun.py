import json, re, openpyxl
S='/tmp/claude-0/-home-user-hasturk-tasarim/9bcdfcf6-a401-5bad-947a-f41bd64ca3e4/scratchpad'
home=open('taslak/tohumexpress-ana-sayfa.html').read()
U=json.load(open(S+'/te/U.json'))
T=json.load(open('bilgi/tohumlar.json'))
SLUG='altinvadi-koy-tipi-domates-tohumu-5-gr'
wb=openpyxl.load_workbook('/root/.claude/uploads/9bcdfcf6-a401-5bad-947a-f41bd64ca3e4/7601aeb7-ikas-urunler_45.xlsx',read_only=True)
rows=list(wb.active.iter_rows(values_only=True)); h=rows[0]; ix={n:i for i,n in enumerate(h)}
r=next(r for r in rows[1:] if r[ix['Slug']]==SLUG)
imgs=str(r[ix['Resim URL']]).split(';')
desc="""<p><strong>Köy tipi domates</strong>, iri, yuvarlak ve ince kabuklu meyveleriyle bilinen geleneksel bir sofralık çeşittir. Sulu ve aromalı eti sayesinde kahvaltı ve salatada taze tüketilir; salça, sos ve konserve gibi kışlık hazırlıklarda da sık kullanılır.</p>
<p>Paket 5 gram tohum içerir. Balkondaki geniş bir saksıdan küçük bir bahçeye, tarladaki sıralara kadar farklı ölçekte yetiştirmeye uygundur.</p>
<h3>Kimler için uygun?</h3>
<ul><li>Bahçesinde ya da tarlasında geleneksel lezzette domates yetiştirmek isteyenler</li><li>Kışlık salça ve konservesini kendi domatesinden yapmak isteyenler</li><li>Güneş alan balkonunda geniş ve derin saksıyla domates yetiştirmek isteyenler</li></ul>
<h3>Yetiştirirken dikkat edilecekler</h3>
<ul><li><strong>Güneş:</strong> Domates günde en az 6–8 saat doğrudan güneş almalıdır.</li><li><strong>Toprak:</strong> Organik maddece zengin, suyu iyi süzen bir toprak seçin; büyüme döneminde solucan gübresi gibi organik gübrelerle besleyin.</li><li><strong>Sulama:</strong> Toprağı düzenli olarak nemli tutun ama çamurlaştırmayın. Düzensiz sulama meyvede çatlamaya yol açabilir.</li><li><strong>Destek:</strong> Bitki boylandıkça sırık ya da askıyla destekleyin; iyi hava alan bitkide hastalık riski azalır.</li></ul>"""
faq=[("Köy tipi domates tohumu ne zaman ekilir?","Tohum Mart–Nisan aylarında kapalı alanda viyole ya da fide yastığına ekilir. Fideler 4–6 hafta sonra, gece sıcaklığı 10 °C'nin üstüne çıkınca toprağa dikilir; bu çoğu bölgede Nisan sonu ile Mayıs ortası arasıdır."),
("Tohumu doğrudan bahçeye ekebilir miyim?","Domates fideyle yetiştirilen bir sebzedir. Doğrudan toprağa ekildiğinde çimlenme ve gelişme yavaşlar, hasat gecikir. Önce viyolde fide yetiştirip sonra dikmeniz önerilir."),
("Saksıda yetişir mi?","Evet. Günde en az 6–8 saat güneş alan bir balkonda, geniş ve derin bir saksıda yetişir. Bitki boylandıkça bir destek çubuğuna bağlayın."),
("Artan tohumları nasıl saklarım?","Paketin ağzını kapatıp serin, kuru ve karanlık bir yerde saklayın. Domates tohumu bu koşullarda yaklaşık 4 yıl çimlenme gücünü korur.")]
tur=T['turler']['domates']
YR=json.load(open('/home/user/hasturk-tasarim/veri/tohumexpress/yorumlar-site.json')).get(SLUG,[])
YALL=json.load(open('/home/user/hasturk-tasarim/veri/tohumexpress/yorumlar-site.json'))
import csv as _csv
DESC={}; META={}; METAB={}
for _f in ['/home/user/hasturk-tasarim/veri/tohumexpress/toprak-gubre-ikas.csv','/home/user/hasturk-tasarim/veri/tohumexpress/fide-ikas.csv','/home/user/hasturk-tasarim/veri/tohumexpress/yatak-saksi-ikas.csv']:
    _raw=open(_f,encoding='utf-8-sig').read(); _d=_csv.Sniffer().sniff(_raw[:5000]).delimiter
    for _r in _csv.DictReader(_raw.splitlines(),delimiter=_d):
        DESC.setdefault(_r['Slug'].strip(),_r['Açıklama']); META.setdefault(_r['Slug'].strip(),_r['Metadata Açıklama']); METAB.setdefault(_r['Slug'].strip(),_r['Metadata Başlık'])
import os as _os
if _os.path.exists('/home/user/hasturk-tasarim/veri/tohumexpress/tohum-aciklama.json'):
    for _k,_v in json.load(open('/home/user/hasturk-tasarim/veri/tohumexpress/tohum-aciklama.json')).items():
        DESC.setdefault(_k,_v['aciklama']); META.setdefault(_k,_v['meta'])
        if _v.get('meta_baslik'): METAB.setdefault(_k,_v['meta_baslik'])
import os as _os
if _os.path.exists('/home/user/hasturk-tasarim/veri/tohumexpress/meta-duzeltme.json'):  # denetlenmiş meta başlık ve açıklamalar (öncelikli)
    for _k,_v in json.load(open('/home/user/hasturk-tasarim/veri/tohumexpress/meta-duzeltme.json')).items():
        if _v.get('metab'): METAB[_k]=_v['metab']
        if _v.get('meta'): META[_k]=_v['meta']
TURALL={k:{x:v.get(x) for x in ('ad','yontem','zaman','derinlik','cimlenme','mesafe','sicaklik','hasat','saklama','aylar','grup')} for k,v in T['turler'].items()}
TURU={k:v['tur'] for k,v in T['urunler'].items() if v.get('tur')}
_TG=json.load(open('/home/user/hasturk-tasarim/veri/tohumexpress/toprak-gubre-site.json')); _FD=json.load(open('/home/user/hasturk-tasarim/veri/tohumexpress/fide-site.json'))
ALTK={**{k:v[6] for k,v in _TG.items()},**{k:v[6] for k,v in _FD.items()},**{k:v[6] for k,v in json.load(open('/home/user/hasturk-tasarim/veri/tohumexpress/yatak-saksi-site.json')).items()}}
FDLIST=list(_FD)
diger=[s for s,v in T['urunler'].items() if v['tur']=='domates' and s in U and s!=SLUG]
name=r[ix['İsim']]; price=float(r[ix['İndirimli Fiyatı']] or r[ix['Satış Fiyatı']])

head=home.split('</style>')[0]
head=re.sub(r'<title>.*?</title>', f'<title>{name} | Tohum Express — Ürün Sayfası Taslağı</title>', head)
head=re.sub(r'<meta name="description"[^>]*>', '<meta name="description" content="Altınvadi Köy Tipi Domates Tohumu 5 gr: ne zaman ekilir, ekim derinliği, çimlenme ve hasat süresi.">', head)
top=home[home.index('<body>'):home.index('<main>')]
foot=home[home.index('<footer>'):home.index('<script>')]
css="""
  /* ================= ÜRÜN SAYFASI ================= */
  .crumb { font-size: 13px; color: var(--muted); padding: 18px 0 14px; }
  .crumb a:hover { color: var(--g); }
  .crumb span { margin: 0 6px; color: #b3bbb1; }
  .pd { display: grid; grid-template-columns: 1.05fr 1fr; gap: 48px; align-items: start; }
  .gal { display: grid; grid-template-columns: 84px minmax(0, 1fr); gap: 14px; position: sticky; top: 140px; }
  .thumbs { display: grid; gap: 10px; align-content: start; }
  .thumbs button { border: 1.5px solid var(--line); background: #fff; border-radius: 12px; padding: 0; aspect-ratio: 1; position: relative; overflow: hidden; min-width: 0; }
  .thumbs button.on { border-color: var(--g); }
  .thumbs img { position: absolute; inset: 6%; width: 88%; height: 88%; object-fit: contain; }
  .main-im { position: relative; background: #fff; border: 1px solid var(--line); border-radius: 22px; aspect-ratio: 1; overflow: hidden; min-width: 0; }
  .main-im img { position: absolute; inset: 7%; width: 86%; height: 86%; object-fit: contain; max-width: none; }
  .main-im .nav { position: absolute; top: 50%; transform: translateY(-50%); width: 40px; height: 40px; border-radius: 50%; border: 0; background: #fff; box-shadow: 0 4px 12px rgba(0,0,0,.1); font-size: 18px; }
  .main-im .nav.l { left: 14px; } .main-im .nav.r { right: 14px; }
  .main-im .cnt2 { position: absolute; right: 14px; bottom: 14px; background: rgba(23,32,26,.75); color: #fff; font-size: 12px; font-weight: 600; border-radius: 8px; padding: 3px 8px; }
  .info .brand { font-size: 13px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--g-l); }
  .info h1 { font-size: 32px; line-height: 1.15; margin: 6px 0 10px; color: var(--g-dd); }
  .info .sub { color: var(--muted); margin: 0 0 18px; font-size: 15.5px; }
  .buy { background: var(--cream); border-radius: 20px; padding: 22px; }
  .buy .price { font-size: 34px; font-weight: 700; color: var(--g-dd); line-height: 1; }
  .buy .price small { font-size: 14px; font-weight: 500; color: var(--muted); margin-left: 8px; }
  .buy .row { display: flex; gap: 10px; margin: 18px 0 10px; }
  .qty { display: flex; align-items: center; border: 1.5px solid var(--line); background: #fff; border-radius: 14px; }
  .qty button { width: 42px; height: 50px; border: 0; background: none; font-size: 18px; color: var(--g-dd); }
  .qty input { width: 36px; text-align: center; border: 0; font: inherit; font-weight: 600; background: none; }
  .buy .add2 { flex: 1; height: 54px; border: 0; border-radius: 14px; background: var(--g); color: #fff; font-weight: 700; font-size: 16px; }
  .buy .add2:hover { background: var(--g-d); }
  .row2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 12px; }
  .now2 { height: 48px; border-radius: 14px; border: 1.5px solid var(--g); background: #fff; color: var(--g); font-weight: 700; font-size: 15px; }
  .now2:hover { background: var(--g-s); }
  .wa2 { height: 48px; border-radius: 14px; background: #25d366; color: #fff; font-weight: 700; font-size: 14.5px; display: flex; align-items: center; justify-content: center; gap: 8px; }
  .wa2:hover { background: #1ebe5a; }
  .wa2 svg { width: 20px; height: 20px; }
  .ship { background: #fff; border: 1px solid var(--line); border-radius: 14px; padding: 11px 14px 12px; margin-bottom: 12px; }
  .ship .st { font-size: 13.5px; margin-bottom: 8px; display: flex; align-items: center; gap: 8px; }
  .ship .st::before { content: ""; width: 22px; height: 16px; flex: none; background: no-repeat center/contain url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 18' fill='none' stroke='%231d6b34' stroke-width='1.8'%3E%3Cpath d='M1 2h13v10H1zM14 6h5l3 3v3h-8z'/%3E%3Ccircle cx='5' cy='14' r='2'/%3E%3Ccircle cx='17' cy='14' r='2'/%3E%3C/svg%3E"); }
  .ship b { color: var(--o-d); }
  .ship.ok b { color: var(--g); }
  .ship .bar { height: 7px; border-radius: 4px; background: #eceff0; overflow: hidden; }
  .ship .bar i { display: block; height: 100%; width: 0; border-radius: 4px; background: linear-gradient(90deg, var(--o), #f6b040); transition: width .4s; }
  .ship.ok .bar i { background: var(--g-l); }
  .stock { font-size: 13.5px; color: var(--g); font-weight: 600; }
  .stock::before { content: "●"; margin-right: 6px; font-size: 10px; vertical-align: 1px; }
  .upsell { margin-top: 16px; border: 1.5px dashed #cfd9c6; background: #fff; border-radius: 16px; padding: 12px 14px; display: flex; gap: 12px; align-items: center; }
  .upsell img { width: 52px; height: 52px; object-fit: contain; background: var(--cream); border-radius: 10px; padding: 4px; }
  .upsell b { display: block; font-size: 14px; }
  .upsell small { color: var(--muted); font-size: 12.5px; }
  .upsell a { margin-left: auto; flex: none; font-weight: 700; color: var(--g); font-size: 14px; border: 1.5px solid var(--g); border-radius: 10px; padding: 7px 12px; }
  .minis { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 12px; }
  .minis div { background: #fff; border: 1px solid var(--line); border-radius: 12px; padding: 10px 12px; font-size: 13px; color: var(--muted); }
  .minis b { color: var(--ink); }
  .facts { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin: 18px 0 0; }
  .facts div { border: 1px solid var(--line); border-radius: 14px; padding: 12px 14px; text-align: center; }
  .facts small { display: block; color: var(--muted); font-size: 12.5px; }
  .facts b { font-size: 15.5px; color: var(--g-dd); }
  .yearbar { margin-top: 14px; border: 1px solid var(--line); border-radius: 14px; padding: 12px 14px; }
  .yearbar .lb { display: flex; justify-content: space-between; font-size: 12.5px; color: var(--muted); margin-bottom: 8px; }
  .yearbar .lb i { display: inline-block; width: 14px; height: 8px; border-radius: 4px; margin: 0 4px 0 10px; }
  .yb { display: grid; grid-template-columns: repeat(12, 1fr); gap: 3px; }
  .yb span { text-align: center; font-size: 11px; color: var(--muted); }
  .yb em { height: 10px; border-radius: 4px; background: #eceff0; display: block; margin-bottom: 4px; position: relative; overflow: hidden; }
  .yb em.t { background: var(--g-l); } .yb em.d { background: var(--o); }
  .yb em.td { background: linear-gradient(90deg, var(--g-l) 50%, var(--o) 50%); }
  .yb span.cur { color: var(--o-d); font-weight: 700; }
  .info .more2 { display: inline-block; margin-top: 14px; font-weight: 600; color: var(--g); font-size: 14.5px; }
  /* ekim rehberi */
  .grow { background: var(--g-dd); color: #d7e6d2; border-radius: 28px; padding: 40px; }
  .grow h2 { color: #fff; font-size: 32px; margin: 0 0 6px; }
  .grow > p { margin: 0 0 26px; color: #b9cdb9; }
  .tl { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; counter-reset: a; }
  .tl div { background: rgba(255,255,255,.06); border: 1px solid rgba(255,255,255,.12); border-radius: 18px; padding: 18px; position: relative; }
  .tl div::before { counter-increment: a; content: counter(a); width: 30px; height: 30px; border-radius: 50%; background: var(--o); color: #fff; font-weight: 700; display: grid; place-items: center; margin-bottom: 12px; }
  .tl b { display: block; color: #fff; font-size: 16px; margin-bottom: 2px; }
  .tl em { display: block; font-style: normal; color: #ffc46b; font-weight: 600; font-size: 13.5px; margin-bottom: 8px; }
  .tl p { margin: 0; font-size: 13.5px; }
  .spec { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0; margin-top: 18px; background: #fff; color: var(--ink); border-radius: 18px; overflow: hidden; }
  .spec div { padding: 14px 18px; border-right: 1px solid var(--line); border-bottom: 1px solid var(--line); }
  .spec div:nth-child(3n) { border-right: 0; }
  .spec small { display: block; color: var(--muted); font-size: 12.5px; }
  .spec b { font-size: 14.5px; }
  .grow .src { color: #93ad93; font-size: 12.5px; margin: 16px 0 0; }
  /* ürün hakkında */
  .about { display: grid; grid-template-columns: 1fr 340px; gap: 48px; align-items: start; }
  .about h2.t { font-size: 32px; margin: 0 0 18px; color: var(--g-dd); }
  .rich { font-size: 15.5px; color: #384239; }
  .rich.clamp { max-height: 260px; overflow: hidden; position: relative; }
  .rich.clamp::after { content: ""; position: absolute; left: 0; right: 0; bottom: 0; height: 110px; background: linear-gradient(to bottom, rgba(255,255,255,0), #fff); }
  .moreb { margin-top: 6px; border: 1.5px solid var(--line); background: #fff; border-radius: 999px; height: 42px; padding: 0 20px; font-weight: 600; color: var(--g); font-size: 14.5px; }
  .moreb:hover { border-color: var(--g); }
  .moreb span { display: inline-block; transition: transform .2s; }
  .moreb.on span { transform: rotate(180deg); }
  .rich h3 { font-size: 20px; color: var(--g-dd); margin: 28px 0 10px; }
  .rich ul { padding-left: 20px; } .rich li { margin: 8px 0; }
  .side-box { position: sticky; top: 140px; background: var(--cream); border-radius: 20px; padding: 20px 22px; }
  .side-box h3 { margin: 0 0 10px; font-size: 16px; }
  .side-box dl { margin: 0; display: grid; grid-template-columns: auto 1fr; font-size: 14px; }
  .side-box dt, .side-box dd { padding: 10px 0; border-top: 1px solid var(--line); margin: 0; }
  .side-box dt { color: var(--muted); } .side-box dd { text-align: right; font-weight: 600; }
  .side-box dd a { color: var(--g); text-decoration: underline; }
  .side-box .btn { width: 100%; justify-content: center; margin-top: 14px; height: 46px; }
  .rail3 { grid-template-columns: repeat(3, 1fr) !important; }
  .rail3 .card { flex-direction: row; }
  .rail3 .card .im { width: 130px; flex: none; aspect-ratio: auto; }
  @media (max-width: 1180px) {
    .pd { grid-template-columns: 1fr; gap: 26px; }
    .gal { position: static; }
    .about { grid-template-columns: 1fr; }
    .side-box { position: static; }
    .tl { grid-template-columns: 1fr 1fr; }
  }
  @media (max-width: 860px) {
    .crumb { font-size: 12px; padding: 12px 0 10px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .gal { grid-template-columns: 1fr; }
    .thumbs { order: 2; grid-auto-flow: column; grid-auto-columns: 64px; }
    .main-im { border-radius: 18px; padding: 18px; }
    .info h1 { font-size: 25px; }
    .buy { padding: 16px; }
    .buy .price { font-size: 28px; }
    .facts b { font-size: 14px; }
    .grow { padding: 24px 18px; border-radius: 22px; }
    .grow h2, .about h2.t { font-size: 25px; }
    .tl { grid-template-columns: 1fr; }
    .spec { grid-template-columns: 1fr 1fr; }
    .spec div:nth-child(3n) { border-right: 1px solid var(--line); }
    .spec div:nth-child(2n) { border-right: 0; }
    .rail3 { display: grid !important; grid-template-columns: 1fr !important; margin: 0 !important; padding: 0 !important; }
    .rail3 .card { flex: auto !important; }
    .stickybuy { display: flex !important; }
    footer { padding-bottom: 140px; }
  }
  .qlinks { display: flex; gap: 22px; flex-wrap: wrap; }
  .qa { display: grid; grid-template-columns: 420px minmax(0, 1fr); gap: 40px; align-items: start; }
  .qa-side h2 { font-size: 32px; margin: 0 0 10px; color: var(--g-dd); line-height: 1.15; }
  .qa-side > p { color: var(--muted); margin: 0 0 18px; font-size: 15px; }
  .qform { border: 1px solid var(--line); border-radius: 18px; padding: 18px; display: grid; gap: 12px; }
  .qform .f textarea { height: 96px; }
  .qform .cnt3 { justify-self: end; font-weight: 400; font-size: 12px; color: var(--muted); }
  .qrow { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .qform input, .qform textarea { height: 46px; border: 1.5px solid var(--line); border-radius: 12px; padding: 0 12px; font: inherit; font-size: 14.5px; width: 100%; }
  .qform textarea { padding: 10px 12px; resize: vertical; }
  .qform input:focus, .qform textarea:focus { outline: none; border-color: var(--g); }
  .qform label.f { display: grid; gap: 6px; font-size: 13px; font-weight: 600; }
  .qform label.f em { font-style: normal; font-weight: 400; color: var(--muted); }
  .qform .chk { display: flex; gap: 8px; font-size: 13.5px; align-items: center; }
  .qform .chk input { width: 17px; height: 17px; accent-color: var(--g); }
  .qsend { height: 48px; border: 0; border-radius: 12px; background: var(--g); color: #fff; font-weight: 700; font-size: 15px; }
  .qsend:hover { background: var(--g-d); }
  .qok { display: none; background: var(--g-s); color: var(--g-d); border-radius: 12px; padding: 10px 12px; font-size: 14px; font-weight: 600; }
  .qwa { display: inline-block; margin-top: 12px; color: #128c4a; font-weight: 700; font-size: 14.5px; }
  .qa-top { display: flex; justify-content: space-between; align-items: center; padding-bottom: 12px; border-bottom: 1px solid var(--line); }
  .qa-top b { font-size: 17px; }
  .demo { font-size: 11.5px; font-weight: 700; color: var(--o-d); background: var(--o-s); border-radius: 999px; padding: 3px 10px; }
  .q { padding: 18px 0; border-bottom: 1px solid var(--line); }
  .q p { margin: 0 0 8px; font-size: 15px; }
  .q .qq b { color: var(--g-dd); }
  .q .qa2 { background: var(--cream); border-radius: 12px; padding: 12px 14px; color: #3a453c; }
  .q .qa2 b { color: var(--o-d); }
  .qm { font-size: 12.5px; color: var(--muted); }
  .qmore { margin-top: 16px; height: 44px; padding: 0 20px; border: 1.5px solid var(--line); background: #fff; border-radius: 999px; font-weight: 600; color: var(--g); }
  @media (max-width: 1000px) { .qa { grid-template-columns: 1fr; gap: 26px; } }
  @media (max-width: 860px) { .qa-side h2 { font-size: 25px; } .qrow { grid-template-columns: 1fr; } }
  .rv { display: grid; grid-template-columns: 360px minmax(0, 1fr); gap: 44px; align-items: start; }
  .rv-side h2 { font-size: 30px; margin: 0 0 14px; color: var(--g-dd); line-height: 1.15; }
  .rv-avg { display: flex; align-items: center; gap: 14px; margin-bottom: 14px; } .rv-avg b { font-size: 44px; color: var(--g-dd); line-height: 1; }
  .rv-avg small { display: block; color: var(--muted); font-size: 13px; }
  .stars { color: #f5a300; letter-spacing: 2px; font-size: 18px; } .stars i { color: #d9ddd6; font-style: normal; }
  .rv-d { display: grid; grid-template-columns: 34px minmax(0, 1fr) 34px; gap: 8px; align-items: center; font-size: 13px; color: var(--muted); padding: 3px 0; }
  .rv-d .tr { height: 8px; background: #eceff0; border-radius: 4px; overflow: hidden; } .rv-d .tr i { display: block; height: 100%; background: #f5a300; border-radius: 4px; }
  .rv-src { font-size: 12.5px; color: var(--muted); background: var(--cream); border-radius: 12px; padding: 10px 12px; margin: 16px 0 0; }
  .rv-i { padding: 16px 0; border-bottom: 1px solid var(--line); } .rv-i:first-child { padding-top: 0; }
  .rv-i .h { display: flex; justify-content: space-between; align-items: center; gap: 10px; } .rv-i .h .stars { font-size: 14px; }
  .rv-i b { font-size: 15px; } .rv-i p { margin: 6px 0 4px; color: #384239; font-size: 15px; } .rv-i small { color: var(--muted); font-size: 12.5px; }
  .rv-i .ok { color: var(--g); font-weight: 600; }
  .rv-more { margin-top: 14px; height: 42px; padding: 0 18px; border: 1.5px solid var(--line); background: #fff; border-radius: 999px; font-weight: 600; color: var(--g); }
  @media (max-width: 1000px) { .rv { grid-template-columns: 1fr; gap: 20px; } .rv-side h2 { font-size: 25px; } }
  .stickybuy { display: none; position: fixed; left: 0; right: 0; bottom: 58px; z-index: 29; background: #fff; border-top: 1px solid var(--line); padding: 10px 16px; gap: 12px; align-items: center; box-shadow: 0 -6px 18px rgba(0,0,0,.06); }
  .stickybuy .wa3 { width: 46px; height: 46px; flex: none; border-radius: 12px; background: #25d366; color: #fff; display: grid; place-items: center; }
  .stickybuy .wa3 svg { width: 24px; height: 24px; }
  .stickybuy b { font-size: 20px; color: var(--g-dd); }
  .stickybuy button { flex: 1; height: 46px; border: 0; border-radius: 12px; background: var(--g); color: #fff; font-weight: 700; font-size: 15px; }
"""
AY=['Oca','Şub','Mar','Nis','May','Haz','Tem','Ağu','Eyl','Eki','Kas','Ara']
def cls(m):
  t=any(m in a.get('t',[]) for a in tur['aylar']); d=any(m in a.get('d',[]) for a in tur['aylar'])
  return 'td' if t and d else 't' if t else 'd' if d else ''
yb=''.join(f'<span data-m="{i+1}"><em class="{cls(i+1)}"></em>{a}</span>' for i,a in enumerate(AY))
fide=U['hg-premium-fide-topragi']
tl=lambda n: '₺'+(f'{n:,.2f}' if n%1 else f'{n:,.0f}').replace(',','X').replace('.',',').replace('X','.')
thumbs=''.join(f'<button class="{"on" if i==0 else ""}" data-i="{i}"><img src="{u}" alt=""></button>' for i,u in enumerate(imgs))
faqh=''.join(f'<details{" open" if i==0 else ""}><summary>{q}</summary><p>{a}</p></details>' for i,(q,a) in enumerate(faq))
main=f"""<main class="wrap">
  <nav class="crumb" aria-label="Sayfa yolu"><a href="tohumexpress-ana-sayfa.html">Ana sayfa</a><span>/</span><a href="#">Sebze Tohumları</a><span>/</span><a href="#">Domates Tohumları</a><span>/</span>{name}</nav>

  <div class="pd">
    <div class="gal">
      <div class="thumbs">{thumbs}</div>
      <div class="main-im"><img id="mainImg" src="{imgs[0]}" alt="{name}"><button class="nav l" aria-label="Önceki">‹</button><button class="nav r" aria-label="Sonraki">›</button><span class="cnt2" id="imgCnt">1 / {len(imgs)}</span></div>
    </div>

    <div class="info">
      <a class="brand" href="#">Altınvadi</a>
      <h1 class="serif">{name}</h1>
      <p class="sub">İnce kabuklu, sulu, parlak kırmızı köy tipi domates. Taze tüketim, salça ve kışlık hazırlık için.</p>

      <div class="buy">
        <div class="price">{tl(price)}<small>KDV dahil</small></div>
        <div class="row">
          <div class="qty"><button aria-label="Azalt">−</button><input value="1" aria-label="Adet"><button aria-label="Arttır">+</button></div>
          <button class="add2">Sepete ekle</button>
        </div>
        <div class="row2"><button class="now2">Hemen al</button><a class="wa2" id="waBtn" href="#" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.6-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.9s.7-2.1 1-2.4c.3-.3.6-.3.8-.3h.6c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .6l-.4.6-.4.4c-.1.2-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.3 2.4 1.5.3.1.5.1.7-.1l.9-1.1c.2-.3.4-.2.7-.1l2 1c.3.1.5.2.5.3.1.2.1.8-.1 1.4z"/></svg>WhatsApp ile sipariş</a></div>
        <div class="ship" id="ship"><div class="st"><span id="shipTx"></span></div><div class="bar"><i id="shipBar"></i></div></div>
        <span class="stock">Stokta</span>
        <div class="upsell"><img src="https://cdn.myikas.com/images/{fide[5]}" alt=""><div><b>Tohumu fide toprağında başlatın</b><small>{fide[0]} · {tl(fide[2])}</small></div><a href="#">+ Ekle</a></div>
        <div class="minis"><div><b>Güvenli ödeme</b> 256 bit SSL</div><div><b>Uzmanımıza sorun</b> ekim ve bakım</div></div>
      </div>

      <div class="facts">
        <div><small>Tohum ekimi</small><b>Mart–Nisan</b></div>
        <div><small>Çimlenme</small><b>{tur['cimlenme']}</b></div>
        <div><small>Hasat</small><b>dikimden ~80 gün</b></div>
      </div>
      <div class="yearbar">
        <div class="lb"><span>Ekim takvimi</span><span><i style="background:var(--g-l)"></i>Tohum ekimi<i style="background:var(--o)"></i>Fide dikimi</span></div>
        <div class="yb" id="yb">{yb}</div>
      </div>
      <div class="qlinks"><a class="more2" href="#ekim">Ekim rehberi ve ürün detayları ↓</a></div>
    </div>
  </div>

  <section class="blk" id="ekim">
    <div class="grow">
      <span class="eyb" style="color:#ffc46b">Ekim rehberi</span>
      <h2 class="serif">Köy tipi domates nasıl yetiştirilir?</h2>
      <p>Domates fideyle yetiştirilir: tohum kapalı alanda viyole ekilir, fideler havalar ısınınca toprağa dikilir.</p>
      <div class="tl">
        <div><b>Tohum ekimi</b><em>Mart–Nisan · kapalı alanda</em><p>Tohum viyole ya da fide yastığına {tur['derinlik']} derinliğe ekilir. Ortam 20–25 °C, toprak nemli ama ıslak değil.</p></div>
        <div><b>Çimlenme</b><em>{tur['cimlenme']}</em><p>Fideler 4–6 haftada dikime hazır olur. Bol ışık alan bir yerde, toprak kurumadan sulanarak büyütülür.</p></div>
        <div><b>Fide dikimi</b><em>Nisan sonu – Mayıs ortası</em><p>Son dondan bir hafta sonra, gece sıcaklığı 10 °C'nin üstüne çıkınca dikilir. Soğuk bölgelerde biraz daha geç.</p></div>
        <div><b>Hasat</b><em>dikimden ~80 gün sonra</em><p>Sırık ya da askıyla desteklenen bitkiden meyveler kızardıkça toplanır.</p></div>
      </div>
      <div class="spec">
        <div><small>Ekim derinliği</small><b>{tur['derinlik']}</b></div>
        <div><small>Yetiştirme</small><b>Fideyle</b></div>
        <div><small>Sıra arası</small><b>70–100 cm</b></div>
        <div><small>Sıra üzeri</small><b>40–60 cm</b></div>
        <div><small>Fide ortamı</small><b>20–25 °C</b></div>
        <div><small>Tohum saklama</small><b>serin ve kuruda ~{tur['saklama']} yıl</b></div>
      </div>
    </div>
  </section>

  <section class="blk about">
    <div>
      <span class="eyb">Ürün hakkında</span>
      <h2 class="serif t">{name}</h2>
      <div class="rich clamp" id="rich">{desc}</div>
      <button class="moreb" id="moreb" hidden>Devamını gör <span>↓</span></button>
    </div>
    <aside class="side-box">
      <h3>Ürün özeti</h3>
      <dl>
        <dt>Marka</dt><dd>Altınvadi</dd>
        <dt>Kategori</dt><dd><a href="#">Sebze Tohumları</a></dd>
        <dt>Paket</dt><dd>5 gram</dd>
        <dt>Yetiştirme</dt><dd>Fideyle</dd>
        <dt>Tohum ekimi</dt><dd>Mart–Nisan</dd>
        <dt>Fide dikimi</dt><dd>Nisan–Mayıs</dd>
        <dt>Fiyat</dt><dd>{tl(price)}</dd>
      </dl>
      <a class="btn sec" href="#">Tüm domates tohumları →</a>
    </aside>
  </section>

  <section class="blk">
    <div class="head"><div><span class="eyb">Birlikte iyi gider</span><h2 class="serif">Tohumdan hasada ihtiyacınız olanlar</h2></div></div>
    <div class="rail rail3" id="birlikte"></div>
  </section>

  <section class="blk">
    <div class="head"><div><h2 class="serif">Diğer domates tohumları</h2><p>Sırık, cherry, pembe ve yerel çeşitler.</p></div><a class="more" href="#">Tümünü gör</a></div>
    <div class="rail" id="benzer"></div>
  </section>

  <section class="blk" id="yorumlar">
    <div class="rv">
      <div class="rv-side">
        <span class="eyb">Müşteri yorumları</span>
        <h2 class="serif">Bu ürünü kullananlar ne diyor?</h2>
        <div class="rv-avg"><b id="rvAvg"></b><span><span class="stars" id="rvStars"></span><small id="rvCnt"></small></span></div>
        <div id="rvDist"></div>
        <p class="rv-src">Ürünü satın aldıysanız, teslimattan birkaç gün sonra size gelen e-postadaki bağlantıdan yorum yazabilirsiniz.</p>
      </div>
      <div class="rv-list" id="rvList"></div>
    </div>
  </section>

  <section class="blk faq">
    <div class="side"><h2 class="serif">Sık sorulanlar</h2><p>Bu ürünle ilgili en çok sorulanlar. Sorunuz burada yoksa bize yazın.</p></div>
    <div>{faqh}</div>
  </section>
</main>

<div class="stickybuy"><b>{tl(price)}</b><a class="wa3" href="#" aria-label="WhatsApp ile sipariş"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.6-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.9s.7-2.1 1-2.4c.3-.3.6-.3.8-.3h.6c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .6l-.4.6-.4.4c-.1.2-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.3 2.4 1.5.3.1.5.1.7-.1l.9-1.1c.2-.3.4-.2.7-.1l2 1c.3.1.5.2.5.3.1.2.1.8-.1 1.4z"/></svg></a><button>Sepete ekle</button></div>
"""
script=home[home.index('<script>'):home.index('// Kategoriler')]
script=re.sub(r"const TUR=\{.*?\};\n","",script,flags=re.S)
script+=f"""// DINAMIK_URUN: ?u=<ürün> ile her ürün bu şablonda açılır
const YALL = {json.dumps(YALL, ensure_ascii=False)};
const DESC = {json.dumps(DESC, ensure_ascii=False)}, META = {json.dumps(META, ensure_ascii=False)}, METAB = {json.dumps(METAB, ensure_ascii=False)};
const TURALL = {json.dumps(TURALL, ensure_ascii=False)}, TURU = {json.dumps(TURU)}, ALTK = {json.dumps(ALTK, ensure_ascii=False)}, FDLIST = {json.dumps(FDLIST)};
const _uq = (new URLSearchParams(location.search).get('u') || (location.pathname.length > 1 && !/\\.html$/.test(location.pathname) ? decodeURIComponent(location.pathname.slice(1)) : '')), UU = URUN[_uq.split('|')[0]] ? _uq.split('|')[0] : '{SLUG}', UV = _uq.split('|')[1] || new URLSearchParams(location.search).get('s') || '';
let IM = {json.dumps(imgs)};
let FIYAT_U = {price};
const KATN = {{ fide: 'Fideler', sebze: 'Sebze Tohumları', ata: 'Ata Tohumları', aroma: 'Aromatik & Yeşillik', cicek: 'Çiçek Tohumları', cim: 'Çim & Yonca', meyve: 'Meyve Tohumu', set: 'Sebze Tohumları', toprak: 'Topraklar', gubre: 'Gübreler', yatak: 'Bahçe Yatakları ve Kuleleri', saksi: 'Saksılar' }};
const GUBRE_S = new Set({json.dumps([k for k,v in _TG.items() if len(v)>7 and v[7]=='gubre'])});
const KATAD = (s) => GUBRE_S.has(s) ? 'Gübreler' : KAT_C[s] === 'toprak' ? 'Topraklar' : KAT_C[s] ? KATN[KAT_C[s]] : KATAD_(s);
const KATAD_ = (s) => ALTK[s] ? (FDLIST.includes(s) ? 'Fideler' : 'Topraklar') : /ata-tohumu/.test(s) ? 'Ata Tohumları' : /cim|yonca|ucgul/.test(s) ? 'Çim & Yonca' : /cicek|lavanta|kadife|karagoz|menekse|nergis|papatya|petunya|karanfil|zinya|gazanya|sebboy|gelincik/.test(s) ? 'Çiçek Tohumları' : /cilek/.test(s) ? 'Meyve Tohumu' : /biberiye|nane|reyhan|feslegen|kekik|tarhun|maydanoz|dereotu|dere-otu|tere|roka/.test(s) ? 'Aromatik & Yeşillik' : 'Sebze Tohumları';
const KATK = {{ 'Fideler': 'fide', 'Toprak & Gübre': 'toprak', 'Topraklar': 'toprak', 'Gübreler': 'gubre', 'Ata Tohumları': 'ata', 'Çim & Yonca': 'cim', 'Çiçek Tohumları': 'cicek', 'Meyve Tohumu': 'meyve', 'Aromatik & Yeşillik': 'aroma', 'Sebze Tohumları': 'sebze', 'Bahçe Yatakları ve Kuleleri': 'yatak', 'Saksılar': 'saksi' }};
if (UU !== '{SLUG}') {{
  const p = URUN[UU], ad = p[0], tur = TURALL[TURU[UU]], kat = KATAD(UU);
  const big = CDN + p[5].replace('/image_540.webp', '/image_1080.webp').replace(/\/540\//, '/1080/');
  IM = [big]; FIYAT_U = p[2];
  {{ let b = String(METAB[UU] || ad).replace(/\s*\|\s*(Tohum Express|tohumexpress\.com)\s*$/i, '').trim(), e = ' | Tohum Express'; document.title = (b + e).length <= 60 ? b + e : b; }} {{ let md = document.querySelector('meta[name=description]'); if (md && META[UU]) md.setAttribute('content', META[UU]); }}
  document.querySelector('.info h1').textContent = ad;
  document.querySelector('.info .brand').textContent = p[1] || 'Tohum Express';
  document.querySelector('.crumb').innerHTML = `<a href="tohumexpress-ana-sayfa.html">Ana sayfa</a><span>/</span><a href="tohumexpress-kategori.html?k=${{KATK[kat]}}">${{kat}}</a><span>/</span>${{esc(ad)}}`;
  document.querySelector('.info .sub').textContent = META[UU] || (tur ? `${{tur.ad}} tohumu. Ekim zamanı, derinliği ve çimlenme süresi aşağıda.` : '');
  const fy = (n) => '₺' + n.toLocaleString('tr-TR', {{ minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }});
  document.querySelector('.buy .price').innerHTML = fy(p[2]) + (p[3] ? ` <s style="font-size:18px;color:#999;font-weight:500">${{fy(p[3])}}</s>` : '') + '<small>KDV dahil</small>';
  document.querySelector('.stickybuy b').textContent = fy(p[2]);
  if (!p[4]) {{ const b = document.querySelector('.add2'); b.textContent = 'Gelince haber ver'; b.style.background = '#6b7a6e'; document.querySelector('.stock').textContent = 'Şu an stokta yok'; document.querySelector('.stock').style.color = '#b42318'; }}
  document.getElementById('mainImg').src = big; document.getElementById('mainImg').alt = ad;
  document.querySelector('.thumbs').innerHTML = `<button class="on" data-i="0"><img src="${{big}}" alt=""></button>`;
  document.getElementById('imgCnt').textContent = '1 / 1';
  const AYL = ['Ocak','Şubat','Mart','Nisan','Mayıs','Haziran','Temmuz','Ağustos','Eylül','Ekim','Kasım','Aralık'];
  if (tur && ((tur.aylar && tur.aylar.length) || tur.zaman || tur.derinlik)) {{
    const ta = [...new Set((tur.aylar || []).flatMap((a) => a.t || []))].sort((a, b) => a - b), da = [...new Set((tur.aylar || []).flatMap((a) => a.d || []))].sort((a, b) => a - b);
    const ar = (L) => {{ if (!L.length) return '—'; const g = []; L.forEach((m) => {{ const s = g[g.length - 1]; if (s && m === s[1] + 1) s[1] = m; else g.push([m, m]); }}); if (g.length > 1 && g[0][0] === 1 && g[g.length - 1][1] === 12) {{ g[g.length - 1][1] = g[0][1]; g.shift(); }} return g.map(([x, y]) => x === y ? AYL[x - 1] : AYL[x - 1] + '–' + AYL[y - 1]).join(', '); }};
    const fb = document.querySelectorAll('.facts div b'); fb[0].textContent = ta.length || da.length ? ar(ta.length ? ta : da) : (tur.derinlik || '—').slice(0, 40); fb[1].textContent = tur.cimlenme || '—'; fb[2].textContent = (tur.hasat || '—').replace(/^Fide dikiminden sonra /, 'dikimden ').slice(0, 40);
    document.querySelectorAll('.facts div small')[0].textContent = !ta.length && !da.length ? 'Ekim derinliği' : da.length && !ta.length ? 'Fide dikimi' : 'Tohum ekimi';
    if (!ta.length && !da.length) document.querySelector('.yearbar').style.display = 'none';
    document.querySelectorAll('#yb span').forEach((sp) => {{ const m = +sp.dataset.m, t = ta.includes(m), d = da.includes(m); sp.querySelector('em').className = t && d ? 'td' : t ? 't' : d ? 'd' : ''; }});
    const g = document.querySelector('.grow'); g.querySelector('h2').textContent = tur.ad + ' nasıl yetiştirilir?';
    g.querySelector(':scope > p').textContent = tur.zaman || '';
    g.querySelector('.tl').style.display = 'none';
    g.querySelector('.spec').innerHTML = [['Ekim derinliği', tur.derinlik], ['Yetiştirme', tur.yontem], ['Çimlenme', tur.cimlenme], ['Aralık', tur.mesafe], ['Sıcaklık', tur.sicaklik], ['Hasat', tur.hasat], ['Tohum saklama', tur.saklama ? 'serin ve kuruda ~' + tur.saklama + ' yıl' : null]].filter((x) => x[1]).map(([a, b]) => `<div><small>${{a}}</small><b>${{esc(String(b))}}</b></div>`).join('');
  }} else {{
    document.querySelector('.facts').style.display = 'none'; document.querySelector('.yearbar').style.display = 'none'; document.getElementById('ekim').style.display = 'none';
  }}
  document.querySelector('.about h2.t').textContent = ad;
  document.getElementById('rich').innerHTML = ACK_C[UU] || DESC[UU] || (tur ? `<p><strong>${{esc(ad)}}</strong>; ${{tur.grup || ''}} sebzesidir ve ${{tur.yontem || ''}} yetiştirilir. ${{esc(tur.zaman || '')}}</p><p>Ekim derinliği ${{esc(tur.derinlik || '—')}}, çimlenme süresi ${{esc(tur.cimlenme || '—')}}. Ayrıntılı ekim bilgisi yukarıdaki rehberde.</p>` : `<p>${{esc(ad)}}. Ürünün ayrıntılı açıklaması yayına alınırken eklenecektir.</p>`);
  const dd = document.querySelectorAll('.side-box dd');
  const kv = [p[1] || '—', `<a href="tohumexpress-kategori.html?k=${{KATK[kat]}}">${{kat}}</a>`, ALTK[UU] || (tur ? tur.ad : '—'), tur ? tur.yontem : '—', tur ? '' : '', '', fy(p[2])];
  document.querySelectorAll('.side-box dt').forEach((dt, i) => {{ if (i === 2) dt.textContent = ALTK[UU] ? 'Alt kategori' : 'Tür'; if (i === 4 || i === 5) {{ dt.style.display = 'none'; dd[i].style.display = 'none'; }} }});
  dd.forEach((d, i) => {{ if (kv[i] !== '') d.innerHTML = kv[i]; }});
  document.querySelector('.side-box .btn').textContent = 'Tüm ' + kat.toLocaleLowerCase('tr') + ' →'; document.querySelector('.side-box .btn').href = 'tohumexpress-kategori.html?k=' + KATK[kat];
  const dg = document.querySelector('#benzer').closest('section'); dg.querySelector('h2').textContent = 'Benzer ürünler'; dg.querySelector('.head p') && (dg.querySelector('.head p').textContent = kat);
  document.querySelector('.faq').style.display = 'none';
}}
let cur = 0;
const show = (i) => {{ cur = (i + IM.length) % IM.length; document.getElementById('mainImg').src = IM[cur]; document.getElementById('imgCnt').textContent = (cur + 1) + ' / ' + IM.length; document.querySelectorAll('.thumbs button').forEach((b, j) => b.classList.toggle('on', j === cur)); }};
document.querySelector('.thumbs').addEventListener('click', (e) => {{ const b = e.target.closest('button'); if (b) show(+b.dataset.i); }});
document.querySelector('.nav.l').onclick = () => show(cur - 1);
document.querySelector('.nav.r').onclick = () => show(cur + 1);
const q = document.querySelector('.qty input');
document.querySelectorAll('.qty button').forEach((b, i) => b.onclick = () => {{ q.value = Math.max(1, (+q.value || 1) + (i ? 1 : -1)); }});
document.querySelector('#yb [data-m="' + (new Date().getMonth() + 1) + '"]').classList.add('cur');
// Müşteri yorumları. a:1 = önceki mağazadan aktarılan yorum: sayfada görünür, Google'a (JSON-LD) bildirilmez.
const YORUM = (YALL[UU] || []);
const yild = (n) => '★'.repeat(n) + '<i>' + '★'.repeat(5 - n) + '</i>';
const AYK2 = ['Ocak','Şubat','Mart','Nisan','Mayıs','Haziran','Temmuz','Ağustos','Eylül','Ekim','Kasım','Aralık'];
(function () {{
  const L = YORUM; if (!L.length) {{ document.getElementById('yorumlar').remove(); return; }}
  const ort = L.reduce((t, x) => t + x.y, 0) / L.length;
  document.getElementById('rvAvg').textContent = ort.toLocaleString('tr-TR', {{ maximumFractionDigits: 1 }});
  document.getElementById('rvStars').innerHTML = yild(Math.round(ort));
  document.getElementById('rvCnt').textContent = L.length + ' değerlendirme';
  document.getElementById('rvDist').innerHTML = [5, 4, 3, 2, 1].map((n) => {{ const c = L.filter((x) => x.y === n).length; return `<div class="rv-d"><span>${{n}} ★</span><span class="tr"><i style="width:${{c / L.length * 100}}%"></i></span><span>${{c}}</span></div>`; }}).join('');
  /* yazılı yorumlar üstte, yalnız yıldız verenler altta */
  const yaz = [...L.filter((x) => x.m), ...L.filter((x) => !x.m)];
  let goster = 6;
  const ciz = () => {{ document.getElementById('rvList').innerHTML = (yaz.length ? yaz.slice(0, goster).map((x) => {{ const [yy, aa, gg] = x.t.split('-'); return `<div class="rv-i"><div class="h"><span class="stars">${{yild(x.y)}}</span><small>${{+gg}} ${{AYK2[+aa - 1]}} ${{yy}}</small></div>${{x.b ? `<b>${{esc(x.b)}}</b>` : ''}}${{x.m ? `<p>${{esc(x.m)}}</p>` : '<p style="color:var(--muted);font-size:14px;margin:4px 0">Yalnızca puan verdi.</p>'}}<small>${{esc(x.k)}} · <span class="ok">✓ Doğrulanmış alışveriş</span></small></div>`; }}).join('') : `<p style="color:var(--muted)">Bu ürün ${{L.length}} müşteri tarafından puanlandı; henüz yazılı yorum yok. İlk yorumu siz yazın.</p>`) + (yaz.length > goster ? `<button class="rv-more" id="rvMore">Daha fazla göster (${{yaz.length - goster}} değerlendirme daha)</button>` : ''); const b = document.getElementById('rvMore'); if (b) b.onclick = () => {{ goster += 10; ciz(); }}; }};
  ciz();
  // Google'a yalnız bu sitede yazılan (a≠1) yorumlar bildirilir
  const yerel = L.filter((x) => !x.a);
  const ld = {{ '@context': 'https://schema.org', '@type': 'Product', name: document.querySelector('.info h1').textContent, brand: {{ '@type': 'Brand', name: (URUN[UU][1] || 'Tohum Express') }}, offers: {{ '@type': 'Offer', priceCurrency: 'TRY', price: FIYAT_U, availability: 'https://schema.org/InStock' }} }};
  if (yerel.length) {{ ld.aggregateRating = {{ '@type': 'AggregateRating', ratingValue: (yerel.reduce((t, x) => t + x.y, 0) / yerel.length).toFixed(1), reviewCount: yerel.length }}; ld.review = yerel.filter((x) => x.m).slice(0, 5).map((x) => ({{ '@type': 'Review', reviewRating: {{ '@type': 'Rating', ratingValue: x.y }}, author: {{ '@type': 'Person', name: x.k }}, reviewBody: x.m, datePublished: x.t }})); }}
  const ev = [...document.querySelectorAll('script[type="application/ld+json"]')].find((x) => /"Product"/.test(x.textContent)); /* sunucudaki ürün verisi varsa ikinci Product eklenmez, puan ona işlenir */ if (ev) {{ try {{ const d = JSON.parse(ev.textContent); if (ld.aggregateRating) {{ d.aggregateRating = ld.aggregateRating; d.review = ld.review; }} ev.textContent = JSON.stringify(d); }} catch (e) {{}} }} else {{ const sc = document.createElement('script'); sc.type = 'application/ld+json'; sc.textContent = JSON.stringify(ld); document.head.appendChild(sc); }}
}})();
// Açıklama: uzunsa "Devamını gör"
const rich = document.getElementById('rich'), moreb = document.getElementById('moreb');
if (rich.scrollHeight > rich.clientHeight + 40) moreb.hidden = false; else rich.classList.remove('clamp');
moreb.onclick = () => {{
  const acik = rich.classList.toggle('clamp') === false;
  moreb.classList.toggle('on', acik);
  moreb.firstChild.textContent = acik ? 'Daha az göster ' : 'Devamını gör ';
  if (!acik) rich.scrollIntoView({{ block: 'start', behavior: 'smooth' }});
}};
// Ücretsiz kargo çubuğu (taslakta sepette 100 TL'lik ürün varmış gibi başlar)
const ESIK = 975, FIYAT0 = 0; let FIYAT = FIYAT_U;
let sepet = 100;
const WA_NO = '905051182929'; // WhatsApp düğmeleri bu numaraya yönlenir (panel › Ayarlar)
const para = (n) => '₺' + n.toLocaleString('tr-TR', {{ minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }});
function kargo() {{
  const adet = Math.max(1, +q.value || 1), top = sepet + adet * FIYAT, kalan = ESIK - top, el = document.getElementById('ship');
  el.classList.toggle('ok', kalan <= 0);
  document.getElementById('shipTx').innerHTML = kalan > 0
    ? `Sepetiniz bu ürünle <b>${{para(top)}}</b>. Ücretsiz kargo için <b>${{para(kalan)}}</b>'lik daha ürün ekleyin.`
    : `<b>Kargonuz ücretsiz!</b> Sepet tutarınız ${{para(top)}}.`;
  document.getElementById('shipBar').style.width = Math.min(100, top / ESIK * 100) + '%';
  const msg = encodeURIComponent(`Merhaba, ${{adet}} adet "${{document.querySelector('.info h1').textContent}}" sipariş vermek istiyorum.`);
  document.querySelectorAll('#waBtn, .wa3').forEach((a) => a.href = `https://wa.me/${{WA_NO}}?text=${{msg}}`);
}}
q.addEventListener('input', kargo);
document.querySelectorAll('.qty button').forEach((b) => b.addEventListener('click', kargo));
document.querySelectorAll('.add2, .stickybuy button').forEach((b) => b.addEventListener('click', () => {{ sepet += Math.max(1, +q.value || 1) * FIYAT; document.querySelector('.acts .cnt').textContent = +document.querySelector('.acts .cnt').textContent + 1; kargo(); }}));
kargo();
{{ const TM = TAMAMLA(UU); document.getElementById('birlikte').innerHTML = TM.liste.slice(0, 8).map((x) => card(x)).join(''); const hd = document.getElementById('birlikte').closest('section').querySelector('.head'); hd.querySelector('h2').textContent = TM.baslik; hd.querySelector('.eyb').textContent = 'Birlikte iyi gider'; if (!TM.liste.length) document.getElementById('birlikte').closest('section').remove(); const up = document.querySelector('.upsell'); const k0 = TM.liste.find((x) => URUN[x][4] && (TPS.has(x) || TPS.has(UU))); if (up && k0) {{ const ek = ekleAnahtar(k0); up.querySelector('img').src = CDN + URUN[k0][5]; up.querySelector('b').textContent = TM.baslik; up.querySelector('small').textContent = URUN[ek][0] + ' · ' + tl(URUN[ek][2]); const a = up.querySelector('a'); a.setAttribute('data-add', ek); a.href = 'tohumexpress-urun.html?u=' + encodeURIComponent(k0); }} else if (up) up.remove(); }}
sira('benzer', UU === '{SLUG}' ? {json.dumps(diger)} : Object.keys(URUN).filter((x) => x !== UU && KATAD(x) === KATAD(UU) && (!TURU[UU] || TURU[x] === TURU[UU] || true)).sort((a, b) => (TURU[b] === TURU[UU]) - (TURU[a] === TURU[UU])).slice(0, 12));
</script>
</body>
</html>
"""
out=head+css+'</style>\n</head>\n'+top+main+foot.replace('<footer>','<footer>',1)+home[home.index('<nav class="tabbar"'):home.index('<script>')]+script
open('taslak/tohumexpress-urun.html','w').write(out)
print(len(out), diger)
