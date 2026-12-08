#!/usr/bin/env python3
# ilaclamapompasi.com.tr — Tohum Express altyapısının ilaçlama pompalarına özel sürümü.
# Ortak çekirdek: src/tohumexpress/*.js (panel, sipariş, üyelik, e-posta, Kargonomi, entegrasyon API'si, blog, görsel deposu…)
# ve taslak/tohumexpress-*.html sayfaları. Bu betik onları marka, renk, menü, ana sayfa ve veri bakımından pompa sitesine
# çevirir; ayrı Worker, ayrı KV deposu ve ayrı Durable Object'lerle yayınlar (siparişler, üyeler, stok Tohum Express'ten ayrıdır).
# Ürünler canlı katalogda (KV "katalog", "yeni" ürünler): scripts/ilaclamapompasi-urun-ekle.py
#
#   CLOUDFLARE_API_TOKEN=... python3 scripts/ilaclamapompasi-yayinla.py            # yayınla
#   python3 scripts/ilaclamapompasi-yayinla.py --yerel <klasör>                      # yerel deneme (worker.mjs)
import base64, glob, html as H, importlib.util, io, json, os, re, shutil, subprocess, sys, tempfile
from urllib.parse import quote

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('te', os.path.join(KOK, 'scripts', 'tohumexpress-taslak-yayinla.py'))
TE = importlib.util.module_from_spec(spec); spec.loader.exec_module(TE)
V = os.path.join(KOK, 'veri', 'ilaclamapompasi')
AD, ALAN = 'İlaçlama Pompası', 'ilaclamapompasi.com.tr'
IP_ALAN = ALAN  # gerçek pompa sitesi; türev şablonlar (matbaa, petshop, çapraz tema) ALAN'ı değiştirir
KV_ID = '499a639b3f1b4d54a09ccd87c6407b5a'

# Kategoriler (ikas'taki yapı): tek ana kategori "pompa", dört alt kategori; bir ürün birden çok alt kategoride olabilir
KAT = [('Manuel İlaçlama Pompaları', 'manuel', 'Kollu ve basınçlı, elektrik gerektirmeyen pompalar: 0,5–20 litre el, omuz ve sırt tipleri.'),
       ('Akülü İlaçlama Pompaları', 'akulu', 'Şarj edilebilir aküyle sabit basınç: geniş bahçe, sera ve bağda yorulmadan ilaçlama.'),
       ('El Tipi İlaçlama Pompaları', 'eltipi', '0,5–2 litre basınçlı püskürtücüler: saksı, balkon, ev bitkileri ve küçük alanlar.'),
       ('Pompa Yedek Parçaları', 'yedek', 'Hortum, çubuk, tetik: pompanızı yenilemeden çalışır hale getiren parçalar.')]
ADRES = {'Manuel İlaçlama Pompaları': '/manuel-ilaclama-pompalari', 'Akülü İlaçlama Pompaları': '/akulu-ilaclama-pompalari',
         'El Tipi İlaçlama Pompaları': '/el-tipi-ilaclama-pompalari', 'Pompa Yedek Parçaları': '/ilaclama-pompasi-yedek-parcalari'}
KATK = lambda alt: ADRES.get(alt) or '/kategori?k=pompa&alt=' + quote(alt)

# Yapay zekâ araçları için site özeti (llms.txt): Tohum Express metni yerine bu sitenin kategorileri ve ürünleri
LLMS_JS = ("async function llmsMetni(env) {\n"
    "  const K = await katalogOku(env), A = 'https://" + ALAN + "';\n"
    "  const kat = " + json.dumps([[a, ADRES[a]] for a, _, _ in KAT], ensure_ascii=False) + ";\n"
    "  const urunler = Object.entries(K).filter(([, c]) => c.yeni && c.aktif !== false && !c.noindex).map(([s, c]) => `- [${c.ad}](${A}/${s})`);\n"
    "  const bh = await blogSiteHaritasi(env);\n"
    "  return ['# " + AD + "', '', '> Türkiye merkezli çevrim içi ilaçlama pompası mağazası: manuel, akülü ve el tipi ilaçlama pompaları ile Uzman, Pomsan ve Delta uyumlu yedek parçalar. Her ürün sayfasında kapasite, güç kaynağı ve kullanım bilgisi bulunur.', '',\n"
    "    'Kargo: 975 TL ve üzeri siparişlerde ücretsiz, altında 110 TL. Ödeme: kredi/banka kartı (tek çekim, 3D Secure) veya havale/EFT. İletişim: 0505 118 29 29, info@hasturkgubre.com.tr. Adres: Kızılcaali Mah., Karakoçan Çıkmazı Sk. No:7/1, 34540 Çatalca / İstanbul.', '',\n"
    "    '## Kategoriler', `- [Tüm ilaçlama pompaları](${A}/kategori?k=pompa)`, ...kat.map(([a, y]) => `- [${a}](${A}${y})`), '',\n"
    "    '## Bilgi', `- [Hangi pompa size uygun? Seçim rehberi](${A}/#hangi)`, `- [Sık sorulan sorular](${A}/#sss)`, `- [Hakkımızda](${A}/hakkimizda)`, `- [İletişim](${A}/iletisim)`, `- [Teslimat ve iade koşulları](${A}/teslimat-ve-iade)`, `- [Mesafeli satış sözleşmesi](${A}/mesafeli-satis-sozlesmesi)`, `- [Gizlilik politikası ve KVKK](${A}/gizlilik-politikasi)`, ...(bh.ek.length ? [`- [Blog](${A}/blog)`] : []), '',\n"
    "    '## Ürünler', ...urunler, ''].join('\\n');\n"
    "}\n")
# Blog: yayında yazı yokken liste yerine gösterilen kısa metin (yazı vaadi yok; var olan sayfalara yönlendirir)
BLOG_BOS = ('<h1 class="serif">Blog</h1><p style="color:var(--muted);max-width:720px;font-size:17px;margin:0 0 18px">Bu bölümde şu an yayında yazı bulunmuyor. '
            'Pompa seçimi için <a href="/#hangi" style="color:var(--g);font-weight:700">seçim rehberine</a>, kullanım ve bakım bilgisi için '
            '<a href="/kategori?k=pompa" style="color:var(--g);font-weight:700">kategori sayfalarına</a> göz atabilirsiniz.</p>')
# Ana sayfa tanıtımında (üst görseller ve kategori kartları) kullanılan ürünler: "Çok tercih edilen" listesinde tekrar edilmez
TANITIM_HERO = (('ip-hero-1', 'uzman-20-lt-manuel-ilaclama-pompasi-k-105', .32), ('ip-hero-2', 'uzman-16-lt-sarjli-ilaclama-pompasi-usr-403', (.72, .36)), ('ip-hero-3', 'delta-2-lt-ilaclama-pompasi', 0))
TANITIM_KAT = (('ip-k-manuel', 'delta-20-lt-manuel-ilaclama-pompasi-k-205', .3), ('ip-k-akulu', 'ilposan-power-16-litre-akulu-ilaclama-pompasi', 0), ('ip-k-eltipi', 'uzman-2-lt-ilaclama-pompasi', 0), ('ip-k-yedek', 'uzman-pomsan-delta-uyumlu-ilaclama-hortumu-yedek-parca', 0))
# Ana görselinde "FREE HEDİYE" rozeti olan (görseller tek tek bakılarak belirlendi, Aralık 2026) ya da koyu ambalaj fotoğraflı ürünler: tanıtım listelerinde kullanılmaz
ROZETLI = {'uzman-5-lt-basincli-ilaclama-pompasi-k-71', 'uzman-10-lt-basincli-ilaclama-pompasi-k-73', 'uzman-16-lt-manuel-ilaclama-pompasi-k-103', 'uzman-20-lt-manuel-ilaclama-pompasi-k-105',
           'uzman-16-lt-sarjli-ilaclama-pompasi-usr-403', 'delta-20-lt-manuel-ilaclama-pompasi-k-205', 'delta-10-lt-basincli-ilaclama-pompasi-k-83', 'delta-5-lt-basincli-ilaclama-pompasi-k-81',
           'pomsan-20-lt-manuel-ilaclama-pompasi-k-305', 'delta-16-lt-manuel-ilaclama-pompasi-k-203', 'ilposan-16-lt-akulu-sarjli-sirt-pulverizatoru-ilaclama-pompasi',
           'pomsan-10-litre-basincli-ilaclama-pompasi-k-93', 'pomsan-5-litre-basincli-ilaclama-pompasi-k-91', 'uzman-2-lt-sarjli-puskurtucu-usr-41'}

# ---------------------------------------------------------------- Worker modülleri (marka ve alan adı)
def moduller(hedef):
    os.makedirs(hedef, exist_ok=True)
    for f in glob.glob(os.path.join(TE.SRC, '**', '*.js'), recursive=True):  # alt klasörler de (ör. odeme/: ödeme katmanı ve sağlayıcı adaptörleri)
        s = open(f, encoding='utf-8').read()
        s = s.replace('https://tohumexpress.com/g/theme-images/eebd094d-0ef6-4a42-9105-720bb3f2f004/image_720.webp', 'https://' + ALAN + '/tohumexpress-foto/ip-logo.webp')
        s = s.replace('/tohumexpress-foto/te-logo-menu.webp', '/tohumexpress-foto/ip-logo.webp')
        if f.endswith('sms.js'): s = s.replace("MAGAZA = 'Tohum Express'", "MAGAZA = '" + ALAN + "'").replace("'Tohum Express: ", "'" + ALAN + ": ")  # SMS imzası alan adıyla (kullanıcı isteği)
        s = s.replace('tohumexpress.com', ALAN).replace(' | Tohum Express', ' | ' + ALAN).replace('Tohum Express', AD).replace('TohumExpress', 'IlaclamaPompasi')
        if f.endswith('gorsel.js'):  # ürün görselleri Tohum Express deposunda; burada yoksa oradan alınıp bu alan adından verilir (kenar önbelleğine yazılır)
            s = s.replace("const eski = p.startsWith('/g/videos/') ? 'https://cdn.myikas.com/videos/' + p.slice(10) : 'https://cdn.myikas.com/images/' + p.slice(3);",
                          "const eski = 'https://tohumexpress.com' + p;\n"
                          "  if (req.method === 'GET' && !req.headers.get('range') && !p.startsWith('/g/videos/')) { try { const r = await fetch(eski, { cf: { cacheTtl: 86400, cacheEverything: true } }), tr = r.headers.get('content-type') || '';\n"
                          "    if (r.ok && /^image\\//.test(tr)) { const t = new Response(r.body, { headers: { ...BASLIK, 'Content-Type': tr } }); ctx.waitUntil(onb.put(anahtar, t.clone())); return t; } } catch (e) {} }")
        if f.endswith('kat-yol.js'):  # Tohum Express'in temiz kategori adresleri (/sebze-tohumlari …) bu sitede kapalı; kendi adresleri (ADRES) aynen
            s = s.replace('export const KAT_YOL_ACIK = true;', 'export const KAT_YOL_ACIK = false;'); assert 'KAT_YOL_ACIK = false;' in s
        if f.endswith('alt3.js'):  # Tohum Express'in toprak alt kategorileri bu sitede yok (site haritası, llms.txt, kategori sayfası)
            s = re.sub(r'export const ALT3 = \{.*?\};\n', 'export const ALT3 = {};\n', s, count=1, flags=re.S)
        if f.endswith('seo-sunucu.js'):  # dört ana başlığın kendi adresi (sayfa yolu ve yapılandırılmış veri)
            s = s.replace('export const ALT_ADRES = {};', 'export const ALT_ADRES = ' + json.dumps(ADRES, ensure_ascii=False) + ';')
        if f.endswith('katalog-api.js'):  # bu sitede tek ana kategori var
            s = s.replace("export const KATEGORILER = ['fide', 'sebze', 'ata', 'aroma', 'cicek', 'cim', 'meyve', 'set', 'toprak', 'gubre', 'yatak', 'saksi', 'ekipman', 'hasere'];", "export const KATEGORILER = ['pompa'];")
        if f.endswith('worker.js'):
            s = s.replace("url.searchParams.get('k') || 'toprak'", "url.searchParams.get('k') || 'pompa'")
            # llms.txt: bu sitenin kategorileri, bilgi sayfaları ve ürünleri (blog yazısı varsa blog bağlantısı)
            s, n = re.subn(r'async function llmsMetni\(env\) \{.*?\n\}\n', lambda m: LLMS_JS, s, count=1, flags=re.S)
            assert n == 1, 'llmsMetni bulunamadı'
            # Site haritası: blog yazısı yokken /blog (noindex) eklenmez
            s = s.replace("...KURUM.map((k) => A + '/' + k), A + '/blog', ", "...KURUM.map((k) => A + '/' + k), ...(bh.ek.length ? [A + '/blog'] : []), ", 1)
            # Blog sayfası: yayında yazı yoksa arama motorlarına kapalı ve boş liste yerine kısa yönlendirme
            s = s.replace("if (p === '/tohumexpress-blog.html') govde = await blogListe(env, govde);",
                          "if (p === '/tohumexpress-blog.html') { govde = await blogListe(env, govde); if (!/<a class=\"y\" /.test(govde)) govde = govde.replace('</head>', '<meta name=\"robots\" content=\"noindex, follow\">\\n</head>').replace(/<!--BLOG_GIRIS-->[\\s\\S]*?<!--\\/BLOG_GIRIS-->/, " + json.dumps(BLOG_BOS, ensure_ascii=False) + "); }", 1)
            # Ana sayfa da tüm pompalar listesidir: altına kategori bilgi metni ve SSS gelir (başlık ve kanonik adres ana sayfanınki kalır)
            s = s.replace("if (p === '/tohumexpress-kategori.html' && typeof KAT_METIN !== 'undefined') {", "if ((p === '/tohumexpress-kategori.html' || p === '/tohumexpress-ana-sayfa.html') && typeof KAT_METIN !== 'undefined') { const anaS = p === '/tohumexpress-ana-sayfa.html';", 1)
            s = s.replace("      if (kk && KAT_METIN[kk]) { // kanonik adres", "      if (!anaS && kk && KAT_METIN[kk]) { // kanonik adres", 1)
            s = s.replace("      if (!am && kk && typeof KAT_SEO !== 'undefined' && KAT_SEO[kk]) {", "      if (!anaS && !am && kk && typeof KAT_SEO !== 'undefined' && KAT_SEO[kk]) {", 1)
            # Dört ana başlığın kendi adresi: kategori sayfası o alt kategoriyle açılır; kanonik adres de bu adrestir
            harita = json.dumps({v: k for k, v in ADRES.items()}, ensure_ascii=False)
            s = s.replace("    let p = decodeURIComponent(url.pathname).replace(/\\/+$/, '') || '/';",
                          "    let p = decodeURIComponent(url.pathname).replace(/\\/+$/, '') || '/';\n    const IPK = " + harita + ";\n    if (Object.hasOwn(IPK, p)) { url.searchParams.set('k', 'pompa'); url.searchParams.set('alt', IPK[p]); p = '/kategori'; }\n    if ((p === '/kategori' || p === '/tohumexpress-kategori.html') && url.searchParams.get('k') && url.searchParams.get('k') !== 'pompa') return Response.redirect(url.origin + '/kategori', 301); // bu sitede tek ana kategori var", 1)
            s = s.replace("      if (kk) { try { K = K || (await katalogOku(env)); govde = kategoriSayfasi", "      if (kk && !anaS) { try { K = K || (await katalogOku(env)); govde = kategoriSayfasi", 1)  # ana sayfada kategori sayfa yolu/listesi yazılmaz
            # Site haritası: yalnız pompa kategorisi ve kendi adresli alt kategoriler (Tohum kategorileri bu sitede yönlendirilir)
            s = s.replace("const kat = ['fide', 'sebze', 'ata', 'aroma', 'cicek', 'cim', 'meyve', 'set', 'toprak', 'gubre', 'yatak', 'saksi', 'ekipman', 'hasere'], A =", "const kat = ['pompa'], A =", 1)
            s = s.replace("Object.keys(ALT_METIN).filter((k) => k.split('|')[1]).map((k) => `${A}/kategori?k=${k.split('|')[0]}&alt=${encodeURIComponent(k.split('|')[1])}`)",
                          "Object.keys(ALT_METIN).filter((k) => k.split('|')[1]).map((k) => (" + json.dumps(ADRES, ensure_ascii=False) + ")[k.split('|')[1]] ? A + (" + json.dumps(ADRES, ensure_ascii=False) + ")[k.split('|')[1]] : `${A}/kategori?k=${k.split('|')[0]}&alt=${encodeURIComponent(k.split('|')[1])}`)", 1)
            s = s.replace("const kan = 'https://" + ALAN + "/kategori?k=' + encodeURIComponent(kk) + (am ? '&alt=' + encodeURIComponent(altAd) : '');",
                          "const IPA = " + json.dumps(ADRES, ensure_ascii=False) + "; const kan = am && IPA[altAd] ? 'https://" + ALAN + "' + IPA[altAd] : 'https://" + ALAN + "/kategori?k=' + encodeURIComponent(kk) + (am ? '&alt=' + encodeURIComponent(altAd) : '');", 1)
        cikti = os.path.join(hedef, os.path.relpath(f, TE.SRC)); os.makedirs(os.path.dirname(cikti), exist_ok=True)
        open(cikti, 'w', encoding='utf-8').write(s)

# ---------------------------------------------------------------- Sayfalar
RENK = {'--g: #1d6b34': '--g: #0b4a9a', '--g-d: #0f4220': '--g-d: #083a7a', '--g-dd: #0a2e16': '--g-dd: #062a58', '--g-l: #6fae3c': '--g-l: #2e9b3a',
        '--g-s: #eef5e8': '--g-s: #eaf1fb', '--o: #f08a00': '--o: #1f8a3a', '--o-d: #c86f00': '--o-d: #176b2c', '--o-s: #fff3e2': '--o-s: #e8f5ea',
        '--cream: #f5f7f4': '--cream: #f4f7fb', '--sand: #eef1ec': '--sand: #eef2f7', '--ink: #17201a': '--ink: #121a26'}
SAYFALAR = ['kategori', 'urun', 'sepet', 'odeme', 'giris', 'hesabim', 'iletisim', 'hakkimizda', 'bulunamadi', 'blog', 'blog-sablon', 'panel',
            'teslimat-ve-iade', 'mesafeli-satis-sozlesmesi', 'gizlilik-politikasi', 'on-bilgilendirme-formu', 'yorum-yap', 'eposta-sablonlari', 'eposta-yorum']

def veri_bosalt(h):
    """Tohum Express'in sayfalara gömülü ürün/tohum verileri (büyük JSON sabitleri) boşaltılır; ürünler canlı katalogdan gelir."""
    dec = json.JSONDecoder(); out, son = [], 0
    for m in re.finditer(r'((?:const|let|var)\s+[A-Za-z_][A-Za-z0-9_]*\s*=\s*|Object\.assign\(URUN,\s*)(?=[\[{])', h):
        i = m.end()
        if i < son: continue
        try: deger, j = dec.raw_decode(h, i)
        except ValueError: continue
        if j - i < 400: continue
        if re.search(r'\b(ILLER|ILCELER|MAHALLELER)\s*=\s*$', m.group(1)): continue  # il/ilçe/mahalle listesi ödeme ve manuel siparişte gerekir
        out.append(h[son:i] + ('[]' if isinstance(deger, list) else '{}')); son = j
    return ''.join(out) + h[son:]

def menu_html():
    ok = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>'
    ETK = {'Manuel İlaçlama Pompaları': 'Manuel İlaçlama Pompaları', 'Akülü İlaçlama Pompaları': 'Akülü İlaçlama Pompaları',
           'El Tipi İlaçlama Pompaları': 'El Tipi İlaçlama Pompaları', 'Pompa Yedek Parçaları': 'Pompa Yedek Parçaları'}
    li = ''.join(f'<li class="md"><a href="{KATK(a)}" class="mdl">{H.escape(ETK[a])}</a></li>' for a, _, _ in KAT)
    return ('<nav class="ust-nav" aria-label="Kategoriler"><ul>' + li
            + '</ul></nav>')

def mobil_menu():
    k = ''.join(f'<a href="{KATK(a)}"><img src="tohumexpress-foto/ip-{s}.webp" alt="" loading="lazy">{H.escape(a)}</a>' for a, s, _ in KAT)
    return f'<div class="kl">\n   <a href="/kategori?k=pompa"><img src="tohumexpress-foto/ip-tum.webp" alt="" loading="lazy">Tüm ilaçlama pompaları</a>\n   {k}\n  </div>'

def ana_sayfa(h):
    """Ana sayfa: Tohum Express ana sayfasının üst/alt bilgisi ve sepet betikleri korunur, <main> pompa sitesine özel içerikle değişir
    (tanıtım, güven şeridi, dört kategori, çok tercih edilen pompalar, seçim rehberi, gerçek yorumlar, SSS ve bilgi metni)."""
    t = open(os.path.join(V, 'ana-sayfa.html'), encoding='utf-8').read()
    KG = {'Manuel İlaçlama Pompaları': ('ip-k-manuel.webp', '0,5–20 litre: el tipi püskürtücüden sırt pompasına. Elektrik gerektirmez.'),
          'Akülü İlaçlama Pompaları': ('ip-k-akulu.webp', 'Şarjlı motorla sabit basınç; geniş bahçe, bağ ve sera için.'),
          'El Tipi İlaçlama Pompaları': ('ip-k-eltipi.webp', '0,5–2 litre basınçlı püskürtücüler; saksı, balkon ve ev bitkileri.'),
          'Pompa Yedek Parçaları': ('ip-k-yedek.webp', 'Hortum, çubuk ve tetik: pompanızı yeniden çalışır hale getirin.')}
    ETK = {'Akülü İlaçlama Pompaları': 'Akülü İlaçlama Pompaları', 'El Tipi İlaçlama Pompaları': 'El Tipi İlaçlama Pompaları', 'Pompa Yedek Parçaları': 'Pompa Yedek Parçaları'}
    kat = ''.join(f'<a href="{KATK(a)}"><span class="g"><img src="/tohumexpress-foto/{KG[a][0]}" alt="{H.escape(ETK.get(a, a))}" width="520" height="520" loading="lazy"></span><span class="m"><b>{H.escape(ETK.get(a, a))}</b><small>{H.escape(KG[a][1])}</small><i>İncele →</i></span></a>' for a, _, _ in KAT)
    U = json.load(open(os.path.join(V, 'urunler.json'), encoding='utf-8'))
    # Rozetsiz ana görselli, tanıtımda (üst görseller, kategori kartları) kullanılmamış ürünler; Litolan kullanılmaz. Sayfada yalnız stoktakiler gösterilir.
    cok = ['uzman-lityum-akulu-ilaclama-pompasi-5-lt', 'uzman-1-lt-basincli-sprey-puskurtucu-k-5', 'guno-16-lt-akulu-sirt-ilaclama-pompasi', 'uzman-2-lt-metal-uclu-ilaclama-pompasi-k-61',
           'guno-mac-2-lt-basincli-sprey-pompa-gnm-p01', 'uzman-2-litre-kopuk-atarli-manuel-basincli-pompa-k-41', 'uzman-lityum-akulu-ilaclama-pompasi-8-lt', 'uzman-2-lt-basincli-el-puskurtucu', 'uzman-05-lt-basincli-sprey-puskurtucu-k-4']
    tanitim = {x[1] for x in TANITIM_HERO + TANITIM_KAT}
    cok = [x for x in cok if x in U and 'litolan' not in x and x not in ROZETLI and x not in tanitim]
    Y = json.load(open(os.path.join(V, 'yorumlar.json'), encoding='utf-8'))
    sec = []
    for slug, L in sorted(Y.items(), key=lambda kv: -len(kv[1])):
        r = next((r for r in L if r.get('y', 0) >= 5 and 50 <= len(r.get('m') or '') <= 240 and 'litolan' not in slug), None)
        if r: sec.append((slug, r))
        if len(sec) == 3: break
    yor = ''.join(f'<figure><div class="st">★★★★★</div><blockquote>“{H.escape(r["m"])}”</blockquote><figcaption>{H.escape(r["k"])} · <a href="/{slug}">{H.escape(U[slug]["ad"])}</a></figcaption></figure>' for slug, r in sec)
    KM = json.load(open(os.path.join(V, 'kategori-metin.json'), encoding='utf-8')).get('pompa', {})
    sss = ''.join(f'<details><summary>{H.escape(q["soru"])}</summary><p>{H.escape(q["cevap"])}</p></details>' for q in KM.get('sss', []))
    t = t.replace('__KATEGORILER__', kat).replace('__COK__', json.dumps(cok)).replace('__YORUMLAR__', yor).replace('__SSS__', sss).replace('__BILGI__', KM.get('html', ''))
    i = h.find('<main'); j = h.find('</main>')
    return h[:h.find('>', i) + 1] + t + h[j:]

# Tohum Express'e özgü metinlerin pompa sitesindeki karşılıkları
METIN = [
    ('Her tohumda ekim zamanı, derinlik ve çimlenme bilgisi', 'Her pompada kapasite, basınç ve kullanım bilgisi'),
    ('Ekim zamanı geldiğinde haber verelim', 'Yeni ürünlerden ilk siz haberdar olun'),
    ('Ayda bir e-posta: o ay ne ekilir, yeni gelen tohumlar.', 'Ayda en fazla bir e-posta: yeni pompalar, yedek parçalar ve bakım ipuçları.'),
    ('Abone olarak ekim hatırlatmaları ve yeni ürünlerle', 'Abone olarak bakım ipuçları ve yeni ürünlerle'),
    ('Sebze, çiçek, çim, aromatik ve ata tohumları; fide toprağı ve doğal gübreler. Her tohumda ekim bilgisiyle.', 'Manuel, akülü ve el tipi ilaçlama pompaları ile yedek parçaları. Her üründe kapasite, basınç ve kullanım bilgisi.'),
    ('<b>Bize sorun</b> ekim ve bakım', '<b>Bize sorun</b> kullanım ve bakım'), ('Ekim rehberi ve ürün detayları ↓', 'Kullanım bilgisi ve ürün detayları ↓'),
    ('Bu ay ekebileceğiniz tohumlara göz atın.', 'İlaçlama pompalarımıza göz atın.'), ('Bu ay ne ekilir? →', 'Pompaları incele →'),
    ('Ekim zamanı hatırlatmaları ve yeni tohumlardan e-posta ile haberdar olmak istiyorum.', 'Bakım ipuçları ve yeni ürünlerden e-posta ile haberdar olmak istiyorum.'),
    ('Tohumlarınız, siparişleriniz ve ekim takviminiz tek yerde.', 'Siparişleriniz, adresleriniz ve favorileriniz tek yerde.'),
    ('Aldığınız tohumların ekim zamanı gelince hatırlatalım', 'Siparişinizin durumunu adım adım takip edin'),
    ('Sipariş, ürün ve ekim konusundaki', 'Sipariş, ürün ve kullanım konusundaki'), ('Ürün ve ekim sorusu', 'Ürün ve kullanım sorusu'),
    ('Ekim ve yetiştirme rehberi →', 'İlaçlama rehberi →'), ('Tüm tohumlar →', 'Tüm pompalar →'),
    ('Ekim ve yetiştirme rehberi', 'İlaçlama rehberi'),
    ('Ne zaman ne ekilir, fide nasıl yetiştirilir, sebze yatağı nasıl kurulur: tohumdan hasada uygulamalı bilgiler.', 'İlaçlama pompası seçimi, kullanımı, bakımı ve güvenli ilaçlama üzerine uygulamalı bilgiler.'),
    ('>Ekim rehberi<', '>İlaçlama rehberi<'), (' | Sebze, Çiçek ve Ata Tohumları', ' | Manuel, Akülü ve El Tipi Pompalar'),
]
def metin_cevir(h):
    for a, b in METIN: h = h.replace(a, b)
    kat = ''.join(f'<li><a href="{KATK(a)}">{H.escape(a)}</a></li>' for a, _, _ in KAT)
    h = re.sub(r'<div><h4>Kategoriler</h4><ul>.*?</ul></div>', '<div><h4>Kategoriler</h4><ul>' + kat + '</ul></div>', h, count=1, flags=re.S)
    h = re.sub(r'<li><a href="[^"]*#planla">Ekim Takvimi</a></li>', '<li><a href="/blog">İlaçlama Rehberi</a></li>', h)
    h = re.sub(r'(<a href=")[^"]*#planla("><svg[^>]*>(?:(?!</svg>).)*</svg>)Ekim takvimi</a>', r'\1/blog\2Rehber</a>', h, flags=re.S)
    h = re.sub(r'<div class="vurgu"><span class="ust-et">Ekim takvimi</span>.*?</div>', '<div class="vurgu"><span class="ust-et">Rehber</span><h3>Hangi pompa size uygun?</h3><p>Manuel, akülü ve el tipi pompaları kapasite ve kullanım alanına göre karşılaştırın.</p><a href="/">Pompaları incele →</a></div>', h, count=1, flags=re.S)
    h = re.sub(r'<a class="y" data-slug="[^"]*" href="[^"]*">.*?</a>', '', h, flags=re.S)  # Tohum Express blog yazı kartları
    h = re.sub(r'<div class="kats">.*?</div>', '<div class="kats">' + ''.join(f'<a href="{KATK(a)}">{H.escape(a)}</a>' for a, _, _ in KAT) + '</div>', h, count=1, flags=re.S)
    return h.replace('href="/#planla"', 'href="/"').replace('#planla', '/')

def sayfa_cevir(h, f):
    h = TE.ekipman_sayfa(h, 'tohumexpress-' + ('kategori' if f == 'ana-sayfa' else f) + '.html')  # çoklu alt kategori desteği (ALTM) burada eklenir
    h = TE.hizli_sayfa(TE.kalici_sepet(h))
    if f == 'kategori':  # kendi adresli alt kategori sayfaları (/akulu-ilaclama-pompalari…): sayfa betiği k ve alt değerlerini adresten okur
        ipq = 'function __ipq(){var A=' + json.dumps({v: k for k, v in ADRES.items()}, ensure_ascii=False) + ',p=location.pathname.replace(/\\/+$/,""),q=new URLSearchParams(location.search);if(A[p]&&!q.get("alt")){q.set("k","pompa");q.set("alt",A[p])}return q.toString()}'
        h = h.replace('new URLSearchParams(location.search)', 'new URLSearchParams(__ipq())').replace('<head>', '<head><script>' + ipq + '</script>', 1)
    for a, b in RENK.items(): h = h.replace(a, b)
    h = h.replace('</head>', '<style>.mmenu .pan{overflow-x:hidden;overscroll-behavior:contain}.mmenu .pan .bas{display:flex;align-items:center;gap:10px}.mmenu .pan .bas img{flex:1 1 auto;min-width:0;width:auto!important;max-width:calc(100% - 52px)!important;height:64px!important;object-fit:contain!important;object-position:left center;transform:none!important}.mmenu .pan .bas .kap{flex:none}@media (min-width:861px){header.top .bar .logo{width:240px!important}}@media (max-width:860px){header.top .bar .logo{width:150px!important;height:46px!important;flex:0 1 auto;min-width:0}}header.top .bar .logo img,footer .logo img,footer .flogo img{width:100%!important;height:100%!important;max-width:none!important;object-fit:contain!important;object-position:left center;transform:none!important}</style></head>', 1)
    h = h.replace('https://tohumexpress.com/g/theme-images/eebd094d-0ef6-4a42-9105-720bb3f2f004/image_720.webp', '/tohumexpress-foto/ip-logo.webp')
    # Menüler
    h = re.sub(r'<nav class="ust-nav".*?</nav>', menu_html(), h, count=1, flags=re.S)
    # Tohum Express şablonundan kalan gizli kategori çubuğu ve örnek bağlantılar: pompa kategorileriyle değişir
    h = re.sub(r'<nav class="cats wrap" aria-label="Kategoriler"><ul>.*?</ul>', lambda m: '<nav class="cats wrap" aria-label="Kategoriler"><ul>' + ''.join(f'<li><a href="{KATK(a)}">{H.escape(a)}</a></li>' for a, _, _ in KAT) + '</ul>', h, count=1, flags=re.S)
    h = h.replace('placeholder="Tohum ya da bitki arayın…"', 'placeholder="Pompa ara…"')
    for k in ('sebze', 'fide', 'ata', 'aroma', 'cicek', 'cim', 'meyve', 'set', 'toprak', 'gubre', 'yatak', 'saksi', 'ekipman', 'hasere'):
        h = h.replace('href="/kategori?k=' + k + '"', 'href="/kategori?k=pompa"').replace('href="tohumexpress-kategori.html?k=' + k + '"', 'href="/kategori?k=pompa"')
    h = re.sub(r'<div class="kl">.*?(?=<div class="vurgu">)', mobil_menu() + '\n  ', h, count=1, flags=re.S)
    h = re.sub(r'<div class="vurgu">.*?</div>', '<div class="vurgu"><a class="hl2" href="/blog">📖 İlaçlama rehberi</a></div>', h, count=1, flags=re.S)
    # Kategori sayfası: tek ana kategori "pompa"
    if f in ('kategori', 'ana-sayfa'):
        h = re.sub(r"const KATL = \{.*?\};", "const KATL = { pompa: ['İlaçlama Pompaları', 'Manuel, akülü ve el tipi ilaçlama pompaları ile yedek parçaları.', 'ip-manuel'], ara: ['Arama sonuçları', '', 'ip-manuel'] };", h, count=1, flags=re.S)
        h = h.replace("|| 'toprak'", "|| 'pompa'").replace("? 'ara' : 'toprak')", "? 'ara' : 'pompa')")
        sira = json.dumps([a for a, _, _ in KAT], ensure_ascii=False)
        h = h.replace('GSL.flatMap((s) => ALTM[s] || [FDALT[s]]).filter(Boolean))]', 'GSL.flatMap((s) => ALTM[s] || [FDALT[s]]).filter(Boolean))].sort((a, b) => ((' + sira + ').indexOf(a) + 1 || 99) - ((' + sira + ').indexOf(b) + 1 || 99))', 1)
    if f == 'urun':
        h = h.replace("hasere: 'Halk Sağlığı Ürünleri' }", "hasere: 'Halk Sağlığı Ürünleri', pompa: 'İlaçlama Pompaları' }").replace("'Halk Sağlığı Ürünleri': 'hasere' }", "'Halk Sağlığı Ürünleri': 'hasere', 'İlaçlama Pompaları': 'pompa' }")
    h = metin_cevir(h)
    h = h.replace(' · Hastürk Gübre San. ve Tic. Ltd. Şti. Tüm hakları saklıdır.', ' Tüm hakları saklıdır.')  # alt bilgide firma adı istenmedi (yasal sayfalarda var)
    h = h.replace('</head>', '<style>footer .flogo{display:inline-block;background:#fff;border-radius:14px;padding:10px 14px;width:240px;height:84px;box-sizing:border-box}footer .flogo img{display:block}</style></head>', 1)
    h = h.replace('tohumexpress.com', ALAN).replace(' | Tohum Express', ' | ' + ALAN).replace('Tohum Express', AD).replace('tohumExpress', 'ilaclamapompasi')
    h = re.sub(r'(<meta name="description" content=")[^"]*(">)', r'\1Manuel, akülü ve el tipi ilaçlama pompaları ile yedek parçaları: kapasite, basınç ve kullanım alanına göre doğru pompayı seçin.\2', h, count=1) if f == 'ana-sayfa' else h
    if f == 'ana-sayfa': h = re.sub(r'<title>[^<]*</title>', '<title>İlaçlama Pompası: Manuel, Akülü ve El Tipi Pompalar | ilaclamapompasi.com.tr</title>', h, count=1)
    return veri_bosalt(ip_son(h, f))


# IP_SON: pompa sitesine (ve ondan türeyen temalara) özgü son düzeltmeler; Tohum Express çıktısı değişmez
IP_SON_CSS = ('<style>/* IP_SON */'
    '.sr-only{position:absolute!important;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}'
    '.near:has(.ng:empty){display:none}'  # boş öneri bölümü gizli
    '@media (max-width:900px){.toD{bottom:calc(74px + env(safe-area-inset-bottom))!important}}'  # "Sürpriz indirim" alt menünün üstünde
    '#teCerez button,#teCerez a.b{min-height:44px}'
    'main.wrap.hk:has(>.ftS){padding-left:24px;padding-right:24px}@media (max-width:860px){main.wrap.hk:has(>.ftS){padding-left:16px;padding-right:16px}}'  # teklif formu logo hizasında
    'main.wrap>.ckg{max-width:none}'  # ödeme: üst bilgiyle aynı kapsayıcı genişliği
    '.ckg a[href$="sepet"],.ckg a[href*="sepet."]{display:inline-flex;align-items:center;min-height:44px;margin-bottom:8px}'
    '</style>')
IP_SON_JS = r"""<script>/* IP_SON */(function(){
if(!window.__uyeD&&window.fetch){window.__uyeD=1;var of=window.fetch;window.fetch=function(u,o){var s=String(u&&u.url||u||''),m=((o&&o.method)||'GET').toUpperCase();if(m==='GET'&&/\/api\/uye\/ben(\?|$)/.test(s)){return of('/api/uye/durum',{credentials:'same-origin'}).then(function(r){return r.ok?r.json():{giris:true}}).then(function(d){return d&&d.giris?of(u,o):new Response('{"hata":"Giriş yapılmadı."}',{status:401,headers:{'Content-Type':'application/json'}})})['catch'](function(){return of(u,o)})}return of.apply(this,arguments)}}
var on=function(){var t=document.querySelector('.tabbar');if(!t)return;var p=location.pathname.replace(/^\/matbaa-demo/,'').replace(/\/+$/,'')||'/';
 t.querySelectorAll('a').forEach(function(a){var h=(a.getAttribute('href')||'').replace(/^\/matbaa-demo/,'').split(/[?#]/)[0].replace(/\.html$/,'').replace(/\/+$/,'')||'/';var e=/#/.test(a.getAttribute('href')||'')?false:h==='/'?p==='/':(p===h||p.indexOf(h+'/')===0||(h==='/hesabim'&&p==='/giris'));a.classList.toggle('on',e);if(e)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')})};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',on);else on();
if(/\/odeme$/.test(location.pathname.replace(/\/+$/,''))&&!location.search){try{var S=JSON.parse(localStorage.getItem('teSepet')||'[]');if(!S||!S.length)location.replace(location.href.split(/[?#]/)[0].replace(/odeme\/?$/,'sepet'))}catch(e){}}
})();</script>"""
def ip_son(h, f):
    # şablonda iki kez basılan alt menü: yalnız ilki kalır
    i = h.find('<nav class="tabbar"')
    if i >= 0:
        j = h.find('</nav>', i) + 6
        h = h[:j] + re.sub(r'<nav class="tabbar".*?</nav>', '', h[j:], flags=re.S)
    if f == 'sepet':
        h = h.replace("'Tohumla birlikte en çok alınanlar.'", "'Pompanızla birlikte sık tercih edilenler.'")
        h = re.sub(r'<title>[^<]*</title>', '<title>Sepetim | İlaçlama Pompası</title>', h, count=1)
    if f == 'odeme':
        h = re.sub(r'<title>[^<]*</title>', '<title>Ödeme | İlaçlama Pompası</title>', h, count=1)
        h = re.sub(r'(<main[^>]*>)', r'\1<h1 class="sr-only">Ödeme</h1>', h, count=1)
    h = h.replace('url(tohumexpress-foto/hero-fide.webp) center/cover', 'linear-gradient(150deg,#0b2545 0%,#13406f 55%,#1d5c96 100%)')  # giriş: Tohum fide görseli yerine pompa laciverti
    return h.replace('</head>', IP_SON_CSS + IP_SON_JS + '</head>', 1)

# Sayfa açıklamaları (meta, Open Graph, Twitter): Tohum Express'in genel açıklaması yerine bu siteninki
ACIKLAMA = {
    'sepet': 'İlaçlama Pompası alışveriş sepeti: seçtiğiniz pompa ve yedek parçaların adedi, kargo ücreti ve toplam tutar.',
    'odeme': 'İlaçlama Pompası ödeme sayfası: teslimat adresi ve ödeme yöntemi (kartla tek çekim ya da havale/EFT).',
    'giris': 'İlaçlama Pompası hesabınıza giriş yapın ya da üye olun; siparişlerinizi ve adreslerinizi tek yerden takip edin. Üye olmadan da sipariş verebilirsiniz.',
    'bulunamadi': 'Aradığınız sayfa bulunamadı. Manuel, akülü ve el tipi ilaçlama pompaları ile yedek parçalara kategorilerden ulaşabilirsiniz.',
    'kategori': 'Manuel, akülü ve el tipi ilaçlama pompaları ile yedek parçaları: kapasite, basınç ve kullanım alanına göre karşılaştırın.',
    'hakkimizda': 'ilaclamapompasi.com.tr hakkında: manuel, akülü ve el tipi ilaçlama pompaları ile yedek parçalarına ayrılmış alışveriş sitesi; seçimde telefon ve WhatsApp desteği.',
    'blog': 'İlaçlama pompası seçimi, kullanımı ve bakımı hakkında yazılar.',
}
def aciklama_yaz(h, d):
    d = H.escape(d, quote=True)
    for ad in ('name="description"', 'property="og:description"', 'name="twitter:description"'):
        h = re.sub(r'(<meta ' + ad + r' content=")[^"]*(">)', lambda m: m.group(1) + d + m.group(2), h)
    return h

# IP_TEMIZLE: Tohum Express şablonundan kalan gizli içerik (ekim takvimi, tohum/toprak önerileri, blog bağlantıları) pompa çıktısından sökülür
def ip_temizle(h, f):
    if ALAN != IP_ALAN: return h  # yalnız gerçek pompa sitesinde; türev şablonların (IP.ALAN değiştiren) çıktısı değişmez
    # Tohum Express ana sayfa betiği: kategoriler, tohum rafları, "bu ay ne ekilir" ve ekim takvimi (gizli kutulara yazıyordu)
    h = re.sub(r'// Kategoriler: gerçek ürün fotoğraflarıyla.*?(?=</script>)', '', h, count=1, flags=re.S)
    h = re.sub(r'<div id="(?:cats|cal|months|plist|steps|chipAy|chipList|ataRail|aromaRail|cicekRail|sebzeRail|firsatRail)"></div>', '', h)
    h = h.replace('<div hidden></div>', '')
    # Tohum/toprak önerileri (birlikte alınanlar, sepet önerisi): bu sitede karşılığı yok
    h = re.sub(r'function TAMAMLA\(s\) \{.*?\n\}\n', 'function TAMAMLA(s) { return { baslik: \'\', alt: \'\', liste: [] }; }\n', h, count=1, flags=re.S)
    h = h.replace("(R.length ? R : TK('PF', 'SSG', 'BV').filter((x) => !ic.has(x)))", 'R')
    # Arama kutusu
    h = h.replace('placeholder="Tohum, bitki ya da marka arayın: domates, lavanta, Arzuman…"', 'placeholder="Pompa, marka ya da litre arayın: akülü, Uzman, 16 litre…"').replace("'?k=sebze'", "'?k=pompa'")
    # Blog bağlantıları: yazı yok, pompa seçim rehberine (ana sayfa) gider
    h = h.replace('<li><a href="/blog">İlaçlama Rehberi</a></li><li><a href="/blog">Blog</a></li>', '<li><a href="/#hangi">Pompa Seçim Rehberi</a></li>')
    h = re.sub(r'(<a href=")/blog("><svg[^>]*>(?:(?!</svg>).)*</svg>Rehber</a>)', r'\1/#hangi\2', h, flags=re.S)
    h = h.replace('<a class="hl2" href="/blog">📖 İlaçlama rehberi</a>', '<a class="hl2" href="/#hangi">Hangi pompa size uygun?</a>')
    h = h.replace('href="/blog">İlaçlama rehberi →', 'href="/#hangi">Pompa seçim rehberi →').replace('href="/blog">İlaçlama rehberi</a>', 'href="/#hangi">Pompa seçim rehberi</a>')
    h = h.replace("'#6b7a6e'", "'#5d6b7e'")  # "Gelince haber ver" düğmesi: pompa paletinde gri-mavi
    if f in ACIKLAMA: h = aciklama_yaz(h, ACIKLAMA[f])
    h = h.replace('Ekim zamanı hatırlatmaları ve yeni ürünlerden e-postayla haberdar olmak istiyorum.', 'Bakım ipuçları ve yeni ürünlerden e-postayla haberdar olmak istiyorum.')
    h = h.replace('Kampanya, yeni ürün ve ekim hatırlatması gibi ticari', 'Kampanya ve yeni ürün gibi ticari')
    if f == 'kategori':  # şablonun varsayılan başlığı (arama ve filtre sayfalarında ilk HTML'de görünür)
        h = re.sub(r'<title>[^<]*</title>', '<title>İlaçlama Pompaları: Manuel, Akülü ve El Tipi Modeller | ' + ALAN + '</title>', h, count=1)
        h = h.replace('<span id="kC">Topraklar</span>', '<span id="kC">İlaçlama Pompaları</span>')
        h = re.sub(r'<h1 id="kH">Topraklar</h1><p id="kP">[^<]*</p>', '<h1 id="kH">İlaçlama Pompaları</h1><p id="kP">Manuel, akülü ve el tipi ilaçlama pompaları ile yedek parçaları.</p>', h, count=1)
    if f == 'blog':
        h = re.sub(r'<script type="application/ld\+json">(?:(?!</script>).)*"@type": ?"Blog".*?</script>', '', h, count=1, flags=re.S)  # Tohum Express yazılarının listesi
        h = re.sub(r'(<h1 class="serif">İlaçlama rehberi</h1><p [^>]*>[^<]*</p>)', r'<!--BLOG_GIRIS-->\1<!--/BLOG_GIRIS-->', h, count=1)
    if f == 'urun':
        h = re.sub(r'\s*<div class="upsell"(?: hidden)?></div>', '', h, count=1)
        h = re.sub(r'\s*<div class="facts">(?:\s*<div>.*?</div>)*\s*</div>', '', h, count=1, flags=re.S)
        h = re.sub(r'\s*<div class="yearbar">\s*<div class="lb">.*?</div>\s*<div class="yb" id="yb">.*?</div>\s*</div>', '', h, count=1, flags=re.S)
        h = re.sub(r'\s*<section class="blk" id="ekim">.*?</section>', '', h, count=1, flags=re.S)
        h = h.replace('<a class="more2" href="#ekim">', '<a class="more2" href="#rich">')
        h = h.replace("document.querySelector('.facts').style.display = 'none'; document.querySelector('.yearbar').style.display = 'none'; document.getElementById('ekim').style.display = 'none';", '')
        h = h.replace("document.querySelector('#yb [data-m=\"' + (new Date().getMonth() + 1) + '\"]').classList.add('cur');", '')
        h = re.sub(r'\s*<section class="blk">\s*<div class="head"><div><span class="eyb">Birlikte iyi gider</span>.*?</section>', '', h, count=1, flags=re.S)
        h = re.sub(r'\{ const TM = TAMAMLA\(UU\);.*?else if \(up\) up\.remove\(\); \}', '', h, count=1, flags=re.S)
        h = re.sub(r'<h2 class="serif">Diğer domates tohumları</h2><p>[^<]*</p>', '<h2 class="serif">Benzer ürünler</h2><p></p>', h, count=1)
        # Benzer ürünler: aynı alt kategoridekiler (akülüde akülü), önce son alt kategorisi aynı olanlar, stoktakiler önde
        h = h.replace("Object.keys(URUN).filter((x) => x !== UU && KATAD(x) === KATAD(UU) && (!TURU[UU] || TURU[x] === TURU[UU] || true)).sort((a, b) => (TURU[b] === TURU[UU]) - (TURU[a] === TURU[UU])).slice(0, 12)",
                      "((A) => { const au = A(UU), son = au[au.length - 1]; return Object.keys(URUN).filter((x) => x !== UU && x.indexOf('|') < 0 && A(x).some((a) => au.includes(a))).sort((a, b) => ((A(b)[A(b).length - 1] === son) - (A(a)[A(a).length - 1] === son)) || (!!URUN[b][4] - !!URUN[a][4])).slice(0, 12); })((x) => (((window.CANLI || {})[x] || {}).alt || []))")
    if f in ('teslimat-ve-iade', 'mesafeli-satis-sozlesmesi', 'on-bilgilendirme-formu'):
        # Cayma hakkı istisnalarındaki tohum/fide/toprak/gübre örnekleri bu sitenin ürünlerinde yok: yalnız örnekler çıkarılır, madde metni ve sırası korunur
        if f == 'teslimat-ve-iade':  # yalnız tohum paketine özgü 22. madde çıkar, sonraki maddeler bir kayar
            i = h.find('<p>22. Tohum paketlerinin iade edilebilmesi')
            if i >= 0:
                j = h.find('</p>', i) + 4; k = h.find('<!--/SAYFA-->', j)
                h = h[:i] + re.sub(r'<p>(\d+)\. ', lambda m: '<p>' + str(int(m.group(1)) - 1) + '. ', h[j:k].lstrip('\n')) + h[k:]
        h = h.replace(' (canlı bitki ve fideler bu kapsamdadır)', '').replace(' (ambalajı açılmış toprak, torf, gübre ve benzeri dökme ürünler)', '')
        h = h.replace(' Tohum paketlerinin iade edilebilmesi için ambalajlarının açılmamış, bozulmamış ve kullanılmamış olması gerekir.', '')
        h = h.replace('Çabuk bozulma tehlikesi olan canlı bitki ve fideler, ambalajı açılmış toprak, torf, gübre ve benzeri dökme ürünler ile ambalajı açılmış tohum paketleri gibi Yönetmelik\'te sayılan ürünlerde cayma hakkı kullanılamaz.',
                      'Yönetmelik\'te sayılan ürünlerde cayma hakkı kullanılamaz.')
    return h

def gorseller(out):
    """Logo, simge ve kategori görselleri (ürün fotoğraflarından)."""
    from PIL import Image, ImageDraw
    def koy(ad, im, q=82):
        b = io.BytesIO(); im.save(b, 'WEBP', quality=q); out['/tohumexpress-foto/' + ad] = ['image/webp', 1, base64.b64encode(b.getvalue()).decode()]
    logo = Image.open(os.path.join(V, 'logo.png')).convert('RGB'); koy('ip-logo.webp', logo, 90)
    ik = logo.crop((0, 0, 210, 210)).resize((180, 180)); b = io.BytesIO(); ik.save(b, 'PNG')
    for n in ('favicon-32.png', 'favicon-180.png', 'favicon-192.png'): out['/tohumexpress-foto/' + n] = ['image/png', 1, base64.b64encode(b.getvalue()).decode()]
    U = json.load(open(os.path.join(V, 'urunler.json'), encoding='utf-8'))
    def urun_gorsel(slug, sag=0.0):  # sag: sağ üstteki "hediye" rozetini kırpmak için sağdan kesilecek oran; demet ise (x0, y0) oranından sağ üst köşe beyazlatılır
        im = Image.open(os.path.join(KOK, 'veri', 'tohumexpress', 'gorsel', U[slug]['img'].replace('/image_540.webp', '.webp'))).convert('RGB')
        if isinstance(sag, tuple): ImageDraw.Draw(im).rectangle((int(im.width * sag[0]), 0, im.width, int(im.height * sag[1])), fill=(255, 255, 255)); sag = 0
        if sag: im = im.crop((0, 0, int(im.width * (1 - sag)), im.height))
        bbox = Image.eval(im, lambda x: 255 - x).convert('L').point(lambda x: 255 if x > 12 else 0).getbbox()  # beyaz kenarları kırp
        return im.crop(bbox) if bbox else im
    def kutu(im, W, Hh, pay=0.06):
        c = Image.new('RGB', (W, Hh), (255, 255, 255)); im = im.copy(); im.thumbnail((int(W * (1 - 2 * pay)), int(Hh * (1 - 2 * pay))), Image.LANCZOS)
        c.paste(im, ((W - im.width) // 2, Hh - im.height - int(Hh * pay))); return c
    # Ana sayfa tanıtımı ve kategori kartları: elle seçilmiş, arka planı beyaz, rozetsiz (kırpılmış) ürün görselleri; Litolan kullanılmaz
    for ad, slug, sag in TANITIM_HERO:
        koy(ad + '.webp', kutu(urun_gorsel(slug, sag), 420, 520, .02), 84)
    for ad, slug, sag in TANITIM_KAT + (('ip-tum', 'uzman-20-lt-manuel-ilaclama-pompasi-k-105', .32),):
        koy(ad + '.webp', kutu(urun_gorsel(slug, sag), 520, 520), 84)
    for a, s, _ in KAT:
        L = []  # mobil menü simgesi: kategori kartıyla aynı görsel
        c = Image.new('RGB', (480, 320), (255, 255, 255))
        for i, u in enumerate(L):
            p = os.path.join(KOK, 'veri', 'tohumexpress', 'gorsel', u['img'].replace('/image_540.webp', '.webp'))
            if not os.path.exists(p): continue
            im = Image.open(p).convert('RGB'); im.thumbnail((240 if len(L) > 1 else 470, 300)); w = 480 // len(L)
            c.paste(im, (i * w + (w - im.width) // 2, (320 - im.height) // 2))
        out['/tohumexpress-foto/ip-' + s + '.webp'] = out['/tohumexpress-foto/ip-k-' + s + '.webp']

# Arama: üstteki arama düğmesi sade bir arama penceresi açar (Ürün Bul bu sitede yok; ürün az, tek tür).
# Ürün adı, marka ve alt kategoride Türkçe harf duyarsız arar; Enter tüm sonuçlar için kategori aramasına gider.
def arama_ekle(h):
    U = json.load(open(os.path.join(V, 'urunler.json'), encoding='utf-8'))
    L = [{'l': s, 'a': u['ad'], 'm': u.get('marka') or '', 'k': ' '.join(u.get('alt') or []), 'f': u['fiyat'], 'o': u.get('eski'),
          's': int(u.get('stok') != 0), 'g': ('/g/' + u['img']) if u.get('img') else ''}
         for s, u in U.items() if u.get('aktif', True)]
    K = [[a, ADRES[a]] for a, _, _ in KAT]
    blok = open(os.path.join(V, 'arama.html'), encoding='utf-8').read().replace('__ARA_URUN__', json.dumps(L, ensure_ascii=False)).replace('__ARA_KAT__', json.dumps(K, ensure_ascii=False))
    h = re.sub(r'<!-- URUNBUL --><script src="/urunbul/kopru\.js"></script><script src="/urunbul/pm-search\.js"[^>]*></script>', '', h)
    # Kategori sayfasındaki arama sonuçları (/kategori?q=…) da aynı esneklikte: kelimeler ayrı ayrı, Türkçe harf ve "20 litre / 20 Lt" duyarsız
    es = ("<script>window.ipEsles=function(m,q){var n=function(s){return String(s||'').toLocaleLowerCase('tr').replace(/ı/g,'i').replace(/ş/g,'s').replace(/ğ/g,'g').replace(/ü/g,'u').replace(/ö/g,'o').replace(/ç/g,'c').replace(/(\\d)\\s*(lt|litre|l)\\b/g,'$1 lt').replace(/[^a-z0-9 ]+/g,' ')};"
          "var E={sarjli:'akulu',akulu:'sarjli',pulverizator:'pompa',ilac:'ilaclama',sprey:'puskurtucu',puskurtucu:'sprey',litre:'lt',l:'lt',hortumu:'hortum',omuz:'manuel',kollu:'manuel'};"
          "var x=n(m),t=n(q).split(' ').filter(Boolean);return t.length>0&&t.every(function(w){return x.indexOf(w)>=0||(E[w]&&x.indexOf(E[w])>=0)||(w.length>3&&x.indexOf(w.slice(0,-1))>=0)})};</script>")
    h = h.replace("KK === 'ara' ? nrm(URUN[s][0] + ' ' + URUN[s][1]).includes(nrm(QQ))", "KK === 'ara' ? ipEsles(URUN[s][0] + ' ' + URUN[s][1] + ' ' + ((typeof ALTM !== 'undefined' && ALTM[s]) || []).join(' '), QQ)")
    h = h.replace('</head>', es + '</head>', 1)
    return h.replace('</body>', blok + '</body>', 1) if 'class="ara-ac"' in h else h

def dosyalar():
    out = {}
    for f in SAYFALAR + ['ana-sayfa']:
        kaynak = f
        h = open(os.path.join(TE.TASLAK, 'tohumexpress-' + kaynak + '.html'), encoding='utf-8').read()
        if kaynak == 'urun': h = TE.urun_sayfasi_ayir(h); h = re.sub(r'<div class="thumbs">.*?</div>', '<div class="thumbs"></div>', h, count=1, flags=re.S)
        h = TE.ikas_cevir(TE.temiz(h))
        if f not in ('panel', 'eposta-sablonlari', 'eposta-yorum'):
            h = TE.marka_yorum(sayfa_cevir(h, f))
            h = arama_ekle(TE.tukeniyor(TE.kategoriler_dugme(TE.alt_bilgi_duzelt(h))))
            h = TE.yc_ekle(h, json.load(open(os.path.join(V, 'yorumlar.json'), encoding='utf-8')))  # kartlarda yıldız ve değerlendirme sayısı
            F = 'tohumexpress-' + f + '.html'; h = TE.teklif_sayfa(TE.oturum_izle(TE.hesap_cuzdan(TE.capraz_odeme(TE.indirim_odeme(TE.kart_odeme(TE.stok_sinir(TE.saat_kaldir(h)), F), F), F), F)), F)
            # Pompa logosu yatay ve ince: Tohum Express'in kırpan logo kutusu (cover + büyütme) logoyu kesiyordu; oranı korunur
            h = (h.replace('.logo img { width: 100%; height: 100%; object-fit: cover; transform: scale(1.18); }', '.logo img { width: auto; height: 100%; max-width: 100%; object-fit: contain; transform: none; }')
                  .replace('width: 190px; height: 64px; overflow: hidden;', 'width: auto; height: 60px; overflow: hidden;').replace('.logo { width: 132px; height: 46px; }', '.logo { width: auto; height: 42px; }'))
            h = ip_temizle(h, f)
        else:
            for a, b in RENK.items(): h = h.replace(a, b)
            h = h.replace('tohumexpress.com', ALAN).replace('Tohum Express', AD).replace('https://' + ALAN + '/g/theme-images/eebd094d-0ef6-4a42-9105-720bb3f2f004/image_720.webp', '/tohumexpress-foto/ip-logo.webp')
            h = TE.saat_kaldir(veri_bosalt(h))
            # Pompa logosu yatay ve ince: Tohum Express kutusundaki kırpma (cover + büyütme) logoyu kesiyordu
            if f == 'panel': h = h.replace('</head>', '<style>.brand img{width:190px!important;height:58px!important;object-fit:contain!important;object-position:left center;transform:none!important;background:#fff;border-radius:10px;padding:6px 8px;box-sizing:border-box}</style></head>', 1)
        for x, y in (('Akülü / Şarjlı İlaçlama Pompaları', 'Akülü İlaçlama Pompaları'), ('İlaçlama Pompası Yedek Parçası', 'Pompa Yedek Parçaları'), ('"El Tipi İlaçlama Pompası"', '"El Tipi İlaçlama Pompaları"')):
            h = h.replace(x, y)  # alt kategori sıralama listeleri bu sitenin tam adlarıyla
        if f == 'ana-sayfa': h = ana_sayfa(h)
        if f == 'hakkimizda': h = hakkimizda(h)
        out['/tohumexpress-' + f + '.html'] = [TE.TUR['.html'], 0, h]
    gorseller(out)
    TE.ortak_veri(out)
    return out

def hakkimizda(h):
    m = re.search(r'<!--SAYFA-->.*?<!--/SAYFA-->', h, re.S)
    metin = open(os.path.join(V, 'hakkimizda.html'), encoding='utf-8').read() if os.path.exists(os.path.join(V, 'hakkimizda.html')) else ''
    return h.replace(m.group(0), '<!--SAYFA-->' + metin + '<!--/SAYFA-->') if m and metin else h

# ---------------------------------------------------------------- Worker
def _matbaa():  # Tema havuzu: Matbaa ve Promosyon şablon seti (/~matbaa/…)
    import importlib.util as _iu
    sp = _iu.spec_from_file_location('matbaa_sablon', os.path.join(KOK, 'scripts', 'matbaa-sablon.py')); m = _iu.module_from_spec(sp); sp.loader.exec_module(m)
    return m.dosyalar()

def _petshop():  # Tema havuzu: Pet Shop şablon seti (/~petshop/…)
    import importlib.util as _iu
    sp = _iu.spec_from_file_location('petshop_sablon', os.path.join(KOK, 'scripts', 'petshop-sablon.py')); m = _iu.module_from_spec(sp); sp.loader.exec_module(m)
    return m.dosyalar()

def _giyim():  # Tema havuzu: Giyim şablon seti (/~giyim/…)
    import importlib.util as _iu
    sp = _iu.spec_from_file_location('giyim_sablon', os.path.join(KOK, 'scripts', 'giyim-sablon.py')); m = _iu.module_from_spec(sp); sp.loader.exec_module(m)
    return m.dosyalar()

def _platform():  # Tema havuzu: İş Makinesi Kiralama şablon seti (/~platform/…; talep toplama, sepet/ödeme yok)
    import importlib.util as _iu
    sp = _iu.spec_from_file_location('platform_sablon', os.path.join(KOK, 'scripts', 'platform-sablon.py')); m = _iu.module_from_spec(sp); sp.loader.exec_module(m)
    return m.dosyalar()

def _market():  # Tema havuzu: Market şablon seti (/~market/…)
    import importlib.util as _iu
    sp = _iu.spec_from_file_location('market_sablon', os.path.join(KOK, 'scripts', 'market-sablon.py')); m = _iu.module_from_spec(sp); sp.loader.exec_module(m)
    return m.dosyalar()

def worker_kodu(src, kv=None):
    F = dosyalar(); taban = set(F)
    T = {}
    for fn in (_matbaa, _petshop, _giyim, _market, _platform): T.update(fn())
    F.update(T)
    TE.tema_gorsel_ayir(F, T, taban, kv)  # tema demolarının görselleri sitenin KV'sine (bkz. tohumexpress-taslak-yayinla.py)
    KM = json.load(open(os.path.join(V, 'kategori-metin.json'), encoding='utf-8')) if os.path.exists(os.path.join(V, 'kategori-metin.json')) else {}
    AM = json.load(open(os.path.join(V, 'alt-kategori-metin.json'), encoding='utf-8')) if os.path.exists(os.path.join(V, 'alt-kategori-metin.json')) else {}
    yor = json.load(open(os.path.join(V, 'yorumlar.json'), encoding='utf-8')) if os.path.exists(os.path.join(V, 'yorumlar.json')) else {}
    yon = json.load(open(os.path.join(V, 'yonlendir.json'), encoding='utf-8')) if os.path.exists(os.path.join(V, 'yonlendir.json')) else {}
    bas = '\n'.join([
        '// --- ilaclamapompasi yayın betiğinin eklediği veriler ---',
        'const F = ' + json.dumps(F, ensure_ascii=False) + ';',
        'const URUNLER = new Set([]);',
        'const YONLENDIR = ' + json.dumps(yon, ensure_ascii=False) + ';',
        'const GIZLI = new Set([]);',
        'const BASE = ' + json.dumps({'urun': {}, 'vary': {}, 'paket': {}, 'kdv': {}, 'ekim': {'turu': {}, 'tur2': {}}, 'kimlik': {}}) + ';',
        'const URUN_PARCA = ' + json.dumps({'YALL': yor, 'DESC': {}, 'META': {}, 'METAB': {}}, ensure_ascii=False, separators=(',', ':')) + ';',
        'const KAT_METIN = ' + json.dumps(KM, ensure_ascii=False, separators=(',', ':')) + ';',
        'const KAT_SEO = ' + json.dumps({'pompa': ['İlaçlama Pompaları: Manuel, Akülü ve El Tipi Modeller', 'Manuel, akülü ve el tipi ilaçlama pompaları ile yedek parçaları: kapasite, basınç ve kullanım alanına göre karşılaştırın.']}, ensure_ascii=False) + ';',
        'const BLOG_STATIK = [];',
        'const ALT_METIN = ' + json.dumps(AM, ensure_ascii=False, separators=(',', ':')) + ';',
        ''])
    w = open(os.path.join(src, 'worker.js'), encoding='utf-8').read()
    w = re.sub(r"from '\./([a-z0-9/-]+\.js)'", lambda m: "from '" + os.path.join(src, m.group(1)) + "'", w)
    i = w.index('const KAPALI')
    return w[:i] + bas + w[i:]

def main():
    src = tempfile.mkdtemp(prefix='ip-src-'); moduller(src)
    if len(sys.argv) > 1 and sys.argv[1].startswith('-') and not (len(sys.argv) > 2 and sys.argv[1] == '--yerel'):
        sys.exit('Hata: bilinmeyen ya da eksik seçenek (--yerel <klasör>). Yayın yapılmadı.')
    if len(sys.argv) > 2 and sys.argv[1] == '--yerel':
        kv = {}; open(os.path.join(sys.argv[2], 'worker.mjs'), 'w', encoding='utf-8').write(worker_kodu(src, kv))
        json.dump([{'key': k, 'value': v, 'base64': True} for k, v in kv.items()], open(os.path.join(sys.argv[2], 'tema-kv.json'), 'w')); print('worker.mjs ve tema-kv.json yazıldı'); return
    d = tempfile.mkdtemp(prefix='ip-')
    kv = {}; open(os.path.join(d, 'worker.js'), 'w', encoding='utf-8').write(worker_kodu(src, kv))
    TE.kv_yukle(KV_ID, kv)  # önce görseller: yeni worker yayına çıktığında KV'de hazır olsun
    json.dump({'name': 'ilaclamapompasi', 'main': 'worker.js', 'compatibility_date': '2025-09-01', 'workers_dev': True, 'preview_urls': False,
               'kv_namespaces': [{'binding': 'SIPARIS', 'id': KV_ID}],
               'services': [{'binding': 'BILGE', 'service': 'hasturk-arama'}],  # Bilge Bey: soru bu bağla iletilir (bkz. src/tohumexpress/bilge.js)
               'durable_objects': {'bindings': [{'name': 'CANLI', 'class_name': 'Canli'}, {'name': 'GORSEL', 'class_name': 'Gorsel'}]},
               'triggers': {'crons': ['5 6 * * *', '12 * * * *']},
               'migrations': [{'tag': 'v1', 'new_sqlite_classes': ['Canli', 'Gorsel']}]},
              open(os.path.join(d, 'wrangler.json'), 'w'))
    env = {**os.environ, 'CLOUDFLARE_ACCOUNT_ID': TE.HESAP}; env.setdefault('CLOUDFLARE_API_TOKEN', 'proxy-injected')
    r = subprocess.run(['npx', '-y', 'wrangler@4', 'deploy'], cwd=d, env=env)
    shutil.rmtree(d, ignore_errors=True); shutil.rmtree(src, ignore_errors=True)
    sys.exit(r.returncode)

if __name__ == '__main__':
    main()
