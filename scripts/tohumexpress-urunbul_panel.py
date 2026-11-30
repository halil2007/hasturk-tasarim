# Uygulamalar › Ürün Bul menüsü (URUNBUL_PANEL): sitenin Ürün Bul menüsünü panelden özelleştirme sayfası (#urunbul).
# Sol: sekmeli ayarlar (Görünüm, Kategoriler, Öne çıkanlar, Sekmeler ve sayfalar, Özel alanlar, Çapraz satış, Arama, Yazılar, Kargo ve iletişim);
# sağ: canlı önizleme (/urunbul/onizleme, kaydedilmemiş taslakla). Kaydet, varsayılana dön (iki adım), kaydedilmeden çıkarken sayfa içi uyarı.
# API: urunbul.js (/apps/urunbul, /apps/urunbul/draft, /apps/urunbul/refresh). Çalıştırma: python3 scripts/tohumexpress-urunbul_panel.py
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'URUNBUL_PANEL' in s:
    print('zaten'); raise SystemExit

R = [
 ('<a href="#blog" data-v="blog">Blog yazıları</a>', '<a href="#blog" data-v="blog">Blog yazıları</a><a href="#urunbul" data-v="urunbul">Ürün Bul menüsü</a>'),
 ('const BASLIK = { ', "const BASLIK = { urunbul: 'Ürün Bul menüsü', "),
]
for a, b in R:
    assert s.count(a) == 1, a[:60]
    s = s.replace(a, b, 1)

SEC = """<section id="v-urunbul"><div class="k2Ust"><a href="#ayarlar" class="g" aria-label="Geri" onclick="if(window.ayAc){ayAc('uygulamalar');return false}">←</a><span class="y"><b>Ürün Bul menüsü</b> <span class="ubKir" id="ubKir" hidden>Kaydedilmedi</span></span><span class="sg"><label class="kSw" style="margin:0;padding:0;border:0"><input type="checkbox" id="ubA"><span class="kT"></span><span><b id="ubAd">Açık</b></span></label><button class="btn" type="button" id="ubSif">Varsayılana dön</button><button class="btn pri" type="button" id="ubK">Kaydet</button></span></div>
 <div id="ubUy" class="ubUy" hidden><span>Kaydedilmemiş değişiklikleriniz var.</span><button class="btn pri" type="button" data-u="kaydet">Kaydet ve çık</button><button class="btn" type="button" data-u="at">Kaydetmeden çık</button><button class="btn" type="button" data-u="kal">Sayfada kal</button></div>
 <div id="ubM" class="kMsj"></div>
 <div id="ubYok" class="card kK" hidden><h3>Bu sitede Ürün Bul menüsü yok</h3><p class="kN" style="margin:0">Ürün Bul menüsü yalnız Tohum Express sitesinde kullanılıyor.</p></div>
 <div class="ubG" id="ubG" hidden><div class="ubSol"><nav class="ubSek" id="ubSek"></nav><div id="ubP"></div></div>
  <aside class="ubSag"><div class="card ubOn"><div class="ubOnU"><b>Canlı önizleme</b><span class="ubCi"><button type="button" class="on" data-c="tel">Telefon</button><button type="button" data-c="pc">Bilgisayar</button></span><button type="button" class="btn" id="ubYen">Yenile</button></div>
   <div class="ubCer" id="ubCer"><iframe id="ubIf" title="Ürün Bul önizleme" loading="lazy"></iframe></div><p class="kN" style="margin:8px 0 0">Önizleme kaydetmediğiniz ayarları gösterir; sitede değişiklik “Kaydet”ten sonra (en geç 10 dakika içinde) görünür.</p></div></aside></div>
</section>
"""
a = '<section id="v-on-siparis">'
assert s.count(a) == 1
s = s.replace(a, SEC + a, 1)

CSS = """<style>/* URUNBUL_PANEL */
#v-urunbul .ubKir{display:inline-block;margin-left:8px;font-size:11.5px;font-weight:600;line-height:18px;padding:0 8px;border-radius:999px;background:#fff7ed;color:#b45309;border:1px solid #fed7aa;vertical-align:1px}
.ubUy{display:flex;flex-wrap:wrap;gap:8px;align-items:center;background:#fff7ed;border:1px solid #fed7aa;border-radius:12px;padding:10px 14px;margin:0 0 12px;font-size:14px}.ubUy span{margin-right:auto;font-weight:600;color:#9a3412}
.ubG{display:grid;grid-template-columns:minmax(0,1fr) 420px;gap:16px;align-items:start}
.ubSek{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 12px}.ubSek button{border:1px solid var(--line);background:#fff;border-radius:999px;padding:7px 13px;font:inherit;font-size:13px;cursor:pointer;color:#334155}.ubSek button.on{background:#0f172a;color:#fff;border-color:#0f172a}
.ubSag{position:sticky;top:calc(var(--hbH,74px) + 70px)}.ubOn{padding:14px}.ubOnU{display:flex;align-items:center;gap:8px;margin-bottom:10px}.ubOnU b{margin-right:auto}
.ubCi{display:inline-flex;background:#f1f5f9;border-radius:9px;padding:3px}.ubCi button{border:0;background:none;border-radius:7px;padding:5px 9px;font:inherit;font-size:12.5px;cursor:pointer;color:var(--muted)}.ubCi button.on{background:#fff;color:var(--ink);box-shadow:0 1px 2px rgba(15,23,42,.08)}
.ubCer{display:flex;justify-content:center;background:#f4f6f3;border:1px solid var(--line);border-radius:14px;padding:10px;overflow:hidden}.ubCer iframe{width:360px;height:680px;border:0;border-radius:22px;background:#fff;box-shadow:0 0 0 8px #111827}
.ubCer.pc iframe{width:100%;height:600px;border-radius:8px;box-shadow:none;border:1px solid var(--line)}
.ubTema{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}.ubTema button{border:1.5px solid var(--line);background:#fff;border-radius:12px;padding:10px;text-align:left;font:inherit;cursor:pointer;display:grid;gap:8px}.ubTema button.on{border-color:#2563eb;box-shadow:0 0 0 3px #dbeafe}
.ubTema i{display:flex;gap:3px}.ubTema i span{flex:1;height:22px;border-radius:5px}.ubTema b{font-size:13.5px}
.ubRk{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-top:10px}.ubRk label{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:600}.ubRk input[type=color]{width:44px;height:34px;border:1px solid var(--line);border-radius:8px;padding:2px;background:#fff}
.ubAlt{font-size:13px;font-weight:600;color:var(--muted);margin:14px 0 6px}
.ubKat{display:grid;gap:6px}.ubKs{border:1px solid var(--line);border-radius:12px;background:#fff}.ubKs.gz{background:#f8fafc}.ubKs.gz .ubKr input[type=text]{opacity:.55}
.ubKr{display:grid;grid-template-columns:22px 34px minmax(0,1fr) minmax(0,1fr) auto;gap:8px;align-items:center;padding:8px 10px}.ubKr .tut{cursor:grab;color:#94a3b8;font-size:16px;text-align:center;user-select:none}
.ubKr img,.ubKr .yer{width:34px;height:34px;border-radius:8px;object-fit:cover;background:#f1f5f9;display:block}.ubKr input[type=text]{width:100%;min-width:0;height:34px;border:1px solid var(--line);border-radius:8px;padding:0 9px;font:inherit;font-size:13.5px;box-sizing:border-box}
.ubKr .ar{display:flex;gap:4px;align-items:center}.ubKr .ar button{width:30px;height:30px;border:1px solid var(--line);background:#fff;border-radius:8px;cursor:pointer;font-size:13px;color:#334155}.ubKr .ar button.gz{color:#b42318}.ubKr .say{font-size:12px;color:var(--muted);min-width:28px;text-align:right}
.ubAltK{padding:0 10px 8px 46px;display:grid;gap:6px}.ubAltK .ubKs{border-style:dashed}.ubAc{border:0;background:none;color:#1d4ed8;font:inherit;font-size:12.5px;cursor:pointer;padding:0 10px 8px 46px;text-align:left}
.ubKs.surukle{opacity:.45}.ubKs.hedef{box-shadow:0 -3px 0 #2563eb}
.ubUg{padding:0 10px 8px 46px;font-size:12.5px;color:#475569;display:flex;gap:6px;align-items:center}
.ubLi{display:grid;gap:8px}.ubLs{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.3fr) auto;gap:8px;align-items:center;border:1px solid var(--line);border-radius:12px;padding:8px 10px;background:#fff}.ubLs.uc{grid-template-columns:minmax(0,1fr) minmax(0,1fr) minmax(0,1fr) auto}
.ubLs input,.ubLs select{width:100%;min-width:0;height:34px;border:1px solid var(--line);border-radius:8px;padding:0 9px;font:inherit;font-size:13.5px;box-sizing:border-box;background:#fff}.ubLs .ar{display:flex;gap:4px}.ubLs .ar button{width:30px;height:30px;border:1px solid var(--line);background:#fff;border-radius:8px;cursor:pointer;font-size:13px}.ubLs .ar button.sil{color:#b42318}.ubLs.gz{background:#f8fafc}.ubLs.gz input{opacity:.55}
.ubEk{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}.ubEk select,.ubEk input{height:36px;border:1px solid var(--line);border-radius:8px;padding:0 9px;font:inherit;font-size:13.5px;background:#fff;min-width:0}
.ubCip{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.ubCip span{display:inline-flex;align-items:center;gap:4px;background:#f1f5f9;border:1px solid var(--line);border-radius:999px;padding:3px 4px 3px 10px;font-size:13px}.ubCip span button{border:0;background:none;cursor:pointer;color:#64748b;font-size:14px;width:20px;height:20px;border-radius:50%}
.ubCip input,.ubCip select{height:30px;border:1px dashed var(--line);border-radius:999px;padding:0 10px;font:inherit;font-size:13px;min-width:150px;background:#fff}
.ubKural{border:1px solid var(--line);border-radius:12px;padding:12px;background:#fff;display:grid;gap:8px}.ubKural .bas{display:flex;justify-content:space-between;align-items:center;font-size:12.5px;font-weight:600;color:var(--muted)}.ubKural .bas button{border:0;background:none;color:#b42318;cursor:pointer;font:inherit;font-size:12.5px}
.ubMt{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px 12px;align-items:center}.ubMt span{font-size:13px;color:#475569}.ubMt input{height:34px;border:1px solid var(--line);border-radius:8px;padding:0 9px;font:inherit;font-size:13.5px;min-width:0}
.ubKapali{opacity:.5;pointer-events:none;filter:grayscale(.3)}
#v-urunbul .kSec4.ub3{grid-template-columns:repeat(3,minmax(0,1fr))!important}#v-urunbul .k2Ust{flex-wrap:wrap}#v-urunbul .k2Ust .sg{flex-wrap:wrap}
.ubLi,.ubKural,.ubCip{min-width:0}.ubCip input,.ubCip select{max-width:100%}.ubKural .uy{font-size:12.5px;color:#b45309;background:#fff7ed;border-radius:8px;padding:6px 10px}
@media (max-width:1100px){.ubG{grid-template-columns:minmax(0,1fr)}.ubSag{position:static}.ubCer iframe{width:100%;max-width:360px}}
@media (max-width:640px){.ubKr{grid-template-columns:20px 30px minmax(0,1fr) auto}.ubKr .gor{grid-column:3/5}.ubLs,.ubLs.uc{grid-template-columns:minmax(0,1fr) auto}.ubLs>input,.ubLs>select{grid-column:1/2}.ubMt{grid-template-columns:minmax(0,1fr)}.ubSek{flex-wrap:nowrap;overflow-x:auto}.ubSek button{flex:none}}
</style></head>"""
s = s.replace('</head>', CSS, 1)

JS = r"""
// ---------- URUNBUL_PANEL ----------
(function () {
  const $e = (x) => document.getElementById(x); if (!$e('v-urunbul')) return;
  let D = null, S = null, KAYITLI = '', izin = false, zz = null, cihaz = 'tel', sekme = 'gorunum';
  const msj = (t, h) => { $e('ubM').innerHTML = t ? `<span style="color:${h ? 'var(--red)' : 'var(--g)'}">${esc(t)}</span>` : ''; };
  const kopya = (x) => JSON.parse(JSON.stringify(x));
  const kirli = () => !!S && JSON.stringify(S) !== KAYITLI;
  const isaret = () => { $e('ubKir').hidden = !kirli(); };
  const oz = (k) => !S.ozellik || S.ozellik[k] !== false;
  const SEK = [['gorunum', 'Görünüm'], ['kategoriler', 'Kategoriler'], ['onecikan', 'Öne çıkanlar'], ['sayfalar', 'Sekmeler ve sayfalar'], ['ozel', 'Özel alanlar'], ['capraz', 'Çapraz satış'], ['arama', 'Arama'], ['metin', 'Yazılar'], ['kargo', 'Kargo ve iletişim']];
  const sw = (k, b, a) => `<label class="kSw"><input type="checkbox" data-oz="${k}"${oz(k) ? ' checked' : ''}><span class="kT"></span><span><b>${b}</b>${a ? `<small>${a}</small>` : ''}</span></label>`;
  const seg = (id, v, L) => `<div class="kSec4 iki${L.length === 3 ? ' ub3' : ''}" data-seg="${id}">${L.map(([x, t, i]) => `<button type="button" data-v="${x}" class="${v === x ? 'on' : ''}"><i>${i || ''}</i>${t}</button>`).join('')}</div>`;
  const katAd = (n) => { const c = D.varsayilan.cats.find((x) => x.n === n); const o = c && S.kategoriler.ozel[c.id]; return (o && o.ad) || n; };
  const katSec = (bos) => `<option value="">${bos || 'Kategori seçin'}</option>` + D.varsayilan.cats.map((c) => `<option value="${esc(c.n)}">${c.p ? '— ' : ''}${esc(katAd(c.n))}</option>`).join('');
  const urunAd = (sl) => { if (String(sl).charAt(0) === '#') return '🗂 ' + katAd(String(sl).slice(1)) + ' (en iyisi)'; const u = D.urunler.find((x) => x.s === sl); return u ? u.n : sl; };
  // ---- Varsayılan (bugünkü menü) değerleri ----
  const varsayilanS = () => { const c = D.varsayilan.config; return { aktif: true, ozellik: Object.fromEntries(D.ozellikler.map((o) => [o.k, true])), tema: { paket: 'dogal', kose: 'varsayilan', yogunluk: 'normal' },
    buton: { metin: (c.fab && c.fab.text) || 'Ürün Bul', taraf: (c.fab && c.fab.side) || 'right', alt: (c.fab && c.fab.bottom) || 20 },
    arama: { placeholder: c.placeholder || '', populer: [...(c.popular || [])], esAnlam: kopya(c.synonyms || {}), bos: '', bosAlt: '' },
    kategoriler: { sira: D.varsayilan.cats.map((x) => x.id), ozel: {} }, oneCikan: kopya(c.featured || []), sekmeler: { sira: ['home', 'pages'], adlar: { home: '', pages: '' } }, sayfalar: kopya(c.pages || []),
    ozelAlanlar: { duyuru: { aktif: false, metin: '', link: '', renk: '', yazi: '' }, baslik: '', konum: 'ust', kartlar: [] },
    capraz: { mod: 'kural', kurallar: kopya(c.crossSell || []), cokSatan: 'yok', cokSatanListe: [] },
    kargo: { metin: (c.promo && c.promo.shipping) || '', esik: (c.promo && c.promo.freeShipping) ?? '', tamamlaMax: (c.kargoTamamla && c.kargoTamamla.max) || '' },
    iletisim: { telefon: c.phone || '', whatsapp: c.whatsapp || '' }, metinler: {} }; };
  const doldur = (A) => { const V = varsayilanS(); if (!A) return V; const z = { ...V, ...kopya(A) };
    for (const k of ['tema', 'buton', 'arama', 'sekmeler', 'ozelAlanlar', 'capraz', 'kargo', 'iletisim']) z[k] = { ...V[k], ...(A[k] || {}) };
    z.ozellik = { ...V.ozellik, ...(A.ozellik || {}) }; z.kategoriler = { sira: (A.kategoriler && A.kategoriler.sira) || V.kategoriler.sira, ozel: (A.kategoriler && A.kategoriler.ozel) || {} };
    for (const k of ['oneCikan', 'sayfalar']) if (!A[k]) z[k] = V[k]; if (!A.arama || !A.arama.populer) z.arama.populer = V.arama.populer; if (!A.arama || !A.arama.esAnlam) z.arama.esAnlam = V.arama.esAnlam;
    if (!A.capraz || !A.capraz.kurallar) z.capraz.kurallar = V.capraz.kurallar; z.ozelAlanlar.duyuru = { ...V.ozelAlanlar.duyuru, ...((A.ozelAlanlar || {}).duyuru || {}) }; z.metinler = A.metinler || {};
    if (z.kargo.esik == null) z.kargo.esik = V.kargo.esik; if (!z.kargo.tamamlaMax) z.kargo.tamamlaMax = V.kargo.tamamlaMax; return z; };
  // ---- Önizleme ----
  const onizle = (hemen) => { clearTimeout(zz); zz = setTimeout(async () => { try { await sipApi('/apps/urunbul/draft', 'POST', S); $e('ubIf').src = '/urunbul/onizleme?v=' + Date.now(); } catch (x) {} }, hemen ? 0 : 900); };
  const degisti = () => { isaret(); onizle(); };
  // ---- Bölümler ----
  const P = {};
  P.gorunum = () => { const t = S.tema, TM = D.temalar;
    return `<div class="card kK"><h3>Renk paketi</h3><div class="ubTema">${Object.entries(TM).map(([k, x]) => `<button type="button" data-tema="${k}" class="${t.paket === k ? 'on' : ''}"><i>${['primary', 'accent', 'soft', 'bg'].map((c) => `<span style="background:${x[c]}"></span>`).join('')}</i><b>${esc(x.ad)}</b></button>`).join('')}
      <button type="button" data-tema="ozel" class="${t.paket === 'ozel' ? 'on' : ''}"><i><span style="background:conic-gradient(red,yellow,lime,cyan,blue,magenta,red)"></span></i><b>Kendi renklerim</b></button></div>
      ${t.paket === 'ozel' ? `<div class="ubRk"><label><input type="color" data-rk="primary" value="${(t.renk && t.renk.primary) || '#1d6b34'}"> Ana renk</label><label><input type="color" data-rk="accent" value="${(t.renk && t.renk.accent) || '#f08a00'}"> Vurgu</label><label><input type="color" data-rk="bg" value="${(t.renk && t.renk.bg) || '#f5f7f4'}"> Arka plan</label></div><p class="kN" style="margin:8px 0 0">Açık tonlar ana renkten kendiliğinden üretilir.</p>` : ''}
      <div class="ubAlt">Yazı renkleri <span class="kN">(boş = paketin rengi)</span></div><div class="ubRk"><label><input type="color" data-yz="yazi" value="${t.yazi || '#14212b'}"> Ana yazı</label><label><input type="color" data-yz="yaziAcik" value="${t.yaziAcik || '#66737c'}"> Açık yazı</label><button type="button" class="btn" data-yzs="1">Yazı renklerini sıfırla</button></div></div>
     <div class="card kK"><h3>Biçim</h3><div class="ubAlt" style="margin-top:0">Köşeler</div>${seg('kose', t.kose, [['varsayilan', 'Yuvarlak', '◯'], ['orta', 'Orta', '▢'], ['keskin', 'Keskin', '□']])}
      <div class="ubAlt">Yoğunluk</div>${seg('yogunluk', t.yogunluk, [['ferah', 'Ferah', '☰'], ['normal', 'Normal', '≡'], ['siki', 'Sıkı', '⋮']])}</div>
     <div class="card kK"><h3>Sitedeki Ürün Bul düğmesi</h3>${sw('buton', 'Düğmeyi göster', 'Kapalıyken menü yalnız sitedeki arama ve kategori bağlantılarıyla açılır.')}
      <div class="two"><label class="f">Düğme yazısı<input data-y="buton.metin" maxlength="24" value="${esc(S.buton.metin)}"></label><label class="f">Alttan mesafe (px)<input data-y="buton.alt" inputmode="numeric" value="${esc(S.buton.alt)}"></label></div>
      <div class="ubAlt">Konum</div>${seg('taraf', S.buton.taraf, [['right', 'Sağ alt', '↘'], ['left', 'Sol alt', '↙']])}</div>`; };
  const kSatir = (c, alt) => { const o = S.kategoriler.ozel[c.id] || {}, gz = !!o.gizli, img = o.img || c.img;
    return `<div class="ubKs${gz ? ' gz' : ''}" data-id="${esc(c.id)}" draggable="true"><div class="ubKr"><span class="tut" title="Sürükleyip bırakın">⋮⋮</span>${img ? `<img src="${esc(img)}" alt="" loading="lazy">` : '<span class="yer"></span>'}
      <input type="text" data-kad="${esc(c.id)}" placeholder="${esc(c.n)}" value="${esc(o.ad || '')}" aria-label="Kategori adı"><input type="text" class="gor" data-kimg="${esc(c.id)}" placeholder="Görsel adresi (boş = varsayılan)" value="${esc(o.img || '')}" aria-label="Görsel">
      <span class="ar"><span class="say">${c.k}</span><button type="button" data-kyon="-1" title="Yukarı">↑</button><button type="button" data-kyon="1" title="Aşağı">↓</button><button type="button" data-kgz="1" class="${gz ? 'gz' : ''}" title="${gz ? 'Göster' : 'Gizle'}">${gz ? '🚫' : '👁'}</button></span></div>
      ${gz ? `<label class="ubUg"><input type="checkbox" data-kug="${esc(c.id)}"${o.urunGizli ? ' checked' : ''}> Ürünlerini aramada da gizle</label>` : ''}${alt || ''}</div>`; };
  const sirali = (L) => { const ix = Object.fromEntries(S.kategoriler.sira.map((id, i) => [id, i])); return [...L].sort((a, b) => (ix[a.id] ?? 1e6) - (ix[b.id] ?? 1e6)); };
  const acik = new Set();
  P.kategoriler = () => { const C = D.varsayilan.cats, kok = sirali(C.filter((c) => !c.p)), cocuk = (id) => sirali(C.filter((c) => c.p === id));
    const agac = (c) => { const ch = cocuk(c.id); return kSatir(c, ch.length ? (acik.has(c.id) ? `<button type="button" class="ubAc" data-kac="${esc(c.id)}">▾ ${ch.length} alt kategoriyi gizle</button><div class="ubAltK">${ch.map(agac).join('')}</div>` : `<button type="button" class="ubAc" data-kac="${esc(c.id)}">▸ ${ch.length} alt kategori</button>`) : ''); };
    return `<div class="card kK"><h3>Kategori düzeni</h3>${sw('kategoriler', 'Kendi kategori düzenimi kullan', 'Kapalıyken menü sitenin varsayılan kategori sırasıyla gösterilir.')}
      <p class="kN" style="margin:4px 0 12px">Sürükleyip bırakın ya da oklarla sıralayın. Ad ve görsel boşsa sitedeki ad ve görsel kullanılır. Gizlenen kategori menüde görünmez; ürünleri aramada çıkmaya devam eder (isterseniz onları da gizleyin).</p>
      <div class="ubKat${oz('kategoriler') ? '' : ' ubKapali'}" id="ubKat">${kok.map(agac).join('')}</div></div>`; };
  P.onecikan = () => `<div class="card kK"><h3>Öne çıkan kategoriler</h3>${sw('oneCikan', 'Menü açılınca öne çıkan kategori kartlarını göster')}
    <div class="ubLi${oz('oneCikan') ? '' : ' ubKapali'}" id="ubOc">${S.oneCikan.map((f, i) => `<div class="ubLs" data-i="${i}"><select data-oc="category">${katSec().replace(`value="${esc(f.category)}"`, `value="${esc(f.category)}" selected`)}</select><input data-oc="img" placeholder="Görsel adresi (boş = kategori görseli)" value="${esc(f.img || '')}"><span class="ar"><button type="button" data-yon="-1">↑</button><button type="button" data-yon="1">↓</button><button type="button" class="sil" data-sil="1">✕</button></span></div>`).join('')}</div>
    <div class="ubEk"><button type="button" class="btn" id="ubOcE">+ Kart ekle</button></div><p class="kN">Kartlar menünün ana ekranında, verdiğiniz sırayla görünür.</p></div>`;
  const HAZIR = [['Bu ay ne ekilir?', '/#planla'], ['Ekim ve yetiştirme rehberi (Blog)', '/blog'], ['İletişim', '/iletisim'], ['Hakkımızda', '/hakkimizda'], ['Teslimat ve iade koşulları', '/teslimat-ve-iade'], ['Mesafeli satış sözleşmesi', '/mesafeli-satis-sozlesmesi'], ['Gizlilik politikası', '/gizlilik-politikasi'], ['Sepetim', '/sepet'], ['Hesabım', '/giris']];
  P.sayfalar = () => `<div class="card kK"><h3>Sekmeler</h3><div class="ubAlt" style="margin-top:0">Sıra</div>${seg('sekSira', S.sekmeler.sira[0], [['home', 'Önce kategoriler', '▦'], ['pages', 'Önce sayfalar', '☰']])}
     <div class="two" style="margin-top:12px"><label class="f">“Kategoriler” sekmesinin adı<input data-y="sekmeler.adlar.home" maxlength="24" placeholder="Kategoriler" value="${esc(S.sekmeler.adlar.home)}"></label><label class="f">“Sayfalar” sekmesinin adı<input data-y="sekmeler.adlar.pages" maxlength="24" placeholder="Sayfalar" value="${esc(S.sekmeler.adlar.pages)}"></label></div></div>
    <div class="card kK"><h3>Sayfalar sekmesi</h3>${sw('sayfalar', 'Sayfalar sekmesini göster')}
     <div class="ubLi${oz('sayfalar') ? '' : ' ubKapali'}" id="ubSy">${S.sayfalar.map((x, i) => `<div class="ubLs${x.gizli ? ' gz' : ''}" data-i="${i}"><input data-sy="title" maxlength="60" value="${esc(x.title)}" aria-label="Başlık"><input data-sy="url" value="${esc(x.url)}" aria-label="Bağlantı" placeholder="/sayfa ya da https://…"><span class="ar"><button type="button" data-yon="-1">↑</button><button type="button" data-yon="1">↓</button><button type="button" data-gz="1" title="${x.gizli ? 'Göster' : 'Gizle'}">${x.gizli ? '🚫' : '👁'}</button><button type="button" class="sil" data-sil="1">✕</button></span></div>`).join('')}</div>
     <div class="ubEk"><select id="ubSyH"><option value="">Hazır sayfa ekle…</option>${HAZIR.map(([t, u]) => `<option value="${esc(u)}">${esc(t)}</option>`).join('')}${D.varsayilan.cats.filter((c) => !c.p).map((c) => `<option value="/${esc(c.s)}" data-t="${esc(katAd(c.n))}">Kategori: ${esc(katAd(c.n))}</option>`).join('')}</select><button type="button" class="btn" id="ubSyE">+ Özel bağlantı ekle</button></div>
     <p class="kN">Bağlantı site içi (/blog) ya da https:// ile başlamalı; telefon için tel:, e-posta için mailto: kullanılabilir.</p></div>`;
  P.ozel = () => { const o = S.ozelAlanlar, d = o.duyuru;
    return `<div class="card kK"><h3>Özel alanlar</h3>${sw('ozelAlan', 'Duyuru şeridi ve kartları göster')}</div>
     <div class="card kK${oz('ozelAlan') ? '' : ' ubKapali'}"><h3>Duyuru şeridi</h3><label class="kSw"><input type="checkbox" data-y="ozelAlanlar.duyuru.aktif"${d.aktif ? ' checked' : ''}><span class="kT"></span><span><b>Arama kutusunun altında duyuru göster</b><small>Kampanya, kargo ya da önemli bilgi için tek satır.</small></span></label>
      <div class="two"><label class="f">Duyuru metni<input data-y="ozelAlanlar.duyuru.metin" maxlength="160" value="${esc(d.metin)}" placeholder="ör. 975 TL üzeri kargo ücretsiz"></label><label class="f">Bağlantı (isteğe bağlı)<input data-y="ozelAlanlar.duyuru.link" value="${esc(d.link)}" placeholder="/kategori?k=set"></label></div>
      <div class="ubRk"><label><input type="color" data-y="ozelAlanlar.duyuru.renk" value="${d.renk || '#1d6b34'}"> Arka plan</label><label><input type="color" data-y="ozelAlanlar.duyuru.yazi" value="${d.yazi || '#ffffff'}"> Yazı</label></div></div>
     <div class="card kK${oz('ozelAlan') ? '' : ' ubKapali'}"><h3>Kartlar</h3><div class="two"><label class="f">Bölüm başlığı (isteğe bağlı)<input data-y="ozelAlanlar.baslik" maxlength="60" value="${esc(o.baslik)}" placeholder="ör. Kısayollar"></label><div><div class="ubAlt" style="margin-top:0">Konum</div>${seg('konum', o.konum, [['ust', 'Üstte', '⤒'], ['alt', 'Altta', '⤓']])}</div></div>
      <div class="ubLi" id="ubKt">${o.kartlar.map((k, i) => `<div class="ubLs uc" data-i="${i}"><input data-kt="baslik" maxlength="60" value="${esc(k.baslik)}" placeholder="Başlık"><input data-kt="metin" maxlength="140" value="${esc(k.metin || '')}" placeholder="Kısa açıklama"><input data-kt="link" value="${esc(k.link || '')}" placeholder="Bağlantı"><span class="ar"><button type="button" data-yon="-1">↑</button><button type="button" data-yon="1">↓</button><button type="button" class="sil" data-sil="1">✕</button></span>
        <input data-kt="gorsel" value="${esc(k.gorsel || '')}" placeholder="Görsel adresi (isteğe bağlı)" style="grid-column:1/-2"></div>`).join('')}</div>
      <div class="ubEk"><button type="button" class="btn" id="ubKtE"${o.kartlar.length >= 8 ? ' disabled' : ''}>+ Kart ekle</button></div><p class="kN">En çok 8 kart. Kartlar menünün ana ekranında görünür.</p></div>`; };
  const cip = (L, ad, ek) => `<div class="ubCip">${L.map((x, i) => `<span>${esc(ad(x))}<button type="button" data-cs="${i}" aria-label="Kaldır">×</button></span>`).join('')}${ek}</div>`;
  P.capraz = () => { const c = S.capraz;
    return `<div class="card kK"><h3>Çapraz satış</h3>${sw('capraz', '“Yanına iyi gider” önerilerini göster', 'Müşteri menüden ürün sepete ekleyince tamamlayıcı ürünler önerilir (menü bir seferde en çok 2 öneri gösterir).')}
      <div class="${oz('capraz') ? '' : 'ubKapali'}"><div class="ubAlt">Öneriler nereden gelsin?</div>${seg('crMod', c.mod, [['kural', 'Benim kurallarım', '✎'], ['otomatik', 'Otomatik (siparişlerden)', '⚙'], ['ikisi', 'İkisi birden', '⊕']])}
      <p class="kN" style="margin:8px 0 0">${c.mod === 'kural' ? 'Aşağıdaki kurallara göre önerilir.' : c.mod === 'otomatik' ? 'Siparişlerde birlikte alınan ürünler önerilir; veri yetersizse öneri çıkmaz.' : 'Önce siparişlerde birlikte alınanlar, yer kalırsa kurallarınız.'}</p></div></div>
     <div class="card kK${oz('capraz') && c.mod !== 'otomatik' ? '' : ' ubKapali'}"><h3>Öneri kuralları</h3><div class="ubLi" id="ubKr">${c.kurallar.map((r, i) => `<div class="ubKural" data-i="${i}"><div class="bas"><span>Kural ${i + 1}</span><button type="button" data-sil="1">Kuralı sil</button></div>
        <div class="kN">Bu kategorilerden ürün sepete eklenince:</div>${cip(r.when, katAd, `<select data-ke="when">${katSec('+ kategori ekle')}</select>`).replace(/data-cs=/g, 'data-cw=')}
        <div class="kN">Şunları öner (sırayla):</div>${cip(r.offer, urunAd, `<input data-ke="offer" list="ubUrL" placeholder="+ ürün yazıp seçin"><select data-ke="offerk">${katSec('+ kategorinin en iyisi')}</select>`).replace(/data-cs=/g, 'data-co=')}${!r.when.length || !r.offer.length ? '<div class="uy">Bu kural tamamlanmadı: en az bir kategori ve bir öneri ekleyin; eksik kural kaydedilmez.</div>' : ''}</div>`).join('')}</div>
      <div class="ubEk"><button type="button" class="btn" id="ubKrE">+ Kural ekle</button></div></div>
     <div class="card kK"><h3>Çok satan rozeti</h3>${sw('cokSatan', 'Çok satan ürünlerde rozet göster ve aramada öne çıkar')}
      <div class="${oz('cokSatan') ? '' : 'ubKapali'}">${seg('csMod', c.cokSatan, [['yok', 'Kullanma', '○'], ['otomatik', 'Otomatik (son 90 gün)', '⚙'], ['elle', 'Ben seçeyim', '✎']])}
      ${c.cokSatan === 'elle' ? `<div style="margin-top:10px">${cip(c.cokSatanListe, urunAd, '<input data-cse="1" list="ubUrL" placeholder="+ ürün yazıp seçin">')}</div>` : ''}</div></div>
     <div class="card kK"><h3>Sipariş verisi</h3><p class="kN" style="margin:0 0 10px">${D.veri ? `Son hesaplama: ${new Date(D.veri.t).toLocaleString('tr-TR')} · ${D.veri.siparis} sipariş · ${D.veri.cift} üründe birlikte alım verisi` : 'Henüz hesaplanmadı. Otomatik öneri ve otomatik çok satan için veriyi hesaplayın (her gün kendiliğinden yenilenir).'}</p><button type="button" class="btn" id="ubVeri">Verileri şimdi hesapla</button></div>
     <datalist id="ubUrL">${D.urunler.map((u) => `<option value="${esc(u.n)}">`).join('')}</datalist>`; };
  P.arama = () => { const a = S.arama;
    return `<div class="card kK"><h3>Arama kutusu</h3><label class="f">Arama kutusundaki yazı<input data-y="arama.placeholder" maxlength="80" value="${esc(a.placeholder)}"></label></div>
     <div class="card kK"><h3>Sık arananlar</h3>${sw('sikAranan', 'Arama kutusunun altında öneri aramaları göster')}<div class="${oz('sikAranan') ? '' : 'ubKapali'}" id="ubPop">${cip(a.populer, (x) => x, '<input data-pe="1" maxlength="40" placeholder="+ yazıp Enter">')}</div></div>
     <div class="card kK"><h3>Eş anlamlılar</h3>${sw('esAnlam', 'Eş anlamlı kelimelerle de ara', 'Örn. “hıyar” yazan müşteriye “salatalık” ürünleri de çıkar.')}
      <div class="ubLi${oz('esAnlam') ? '' : ' ubKapali'}" id="ubEs">${Object.entries(a.esAnlam).map(([k, L]) => `<div class="ubLs" data-k="${esc(k)}"><input data-es="k" value="${esc(k)}" aria-label="Kelime"><input data-es="v" value="${esc(L.join(', '))}" aria-label="Karşılıkları" placeholder="virgülle ayırın"><span class="ar"><button type="button" class="sil" data-sil="1">✕</button></span></div>`).join('')}</div>
      <div class="ubEk"><button type="button" class="btn" id="ubEsE">+ Eş anlam ekle</button></div><p class="kN">Kelimeleri Türkçe karakter olmadan da yazabilirsiniz; arama ikisini de bulur.</p></div>
     <div class="card kK"><h3>Sonuç bulunamayınca</h3><div class="two"><label class="f">Başlık <small class="kN">({q} = aranan kelime)</small><input data-y="arama.bos" maxlength="120" value="${esc(a.bos)}" placeholder="“{q}” için sonuç yok"></label><label class="f">Açıklama<input data-y="arama.bosAlt" maxlength="240" value="${esc(a.bosAlt)}" placeholder="Yazımı kontrol edin ya da daha genel bir kelime deneyin."></label></div></div>`; };
  P.metin = () => `<div class="card kK"><h3>Menüdeki yazılar</h3><p class="kN" style="margin:-6px 0 12px">Değiştirmek istediğiniz yazının karşısına yenisini yazın; boş bırakılanlar olduğu gibi kalır.</p>
    <div class="ubMt">${D.metinler.map((k) => `<span>${esc(k)}</span><input data-mt="${esc(k)}" maxlength="60" placeholder="${esc(k)}" value="${esc(S.metinler[k] || '')}">`).join('')}</div></div>`;
  P.kargo = () => `<div class="card kK"><h3>Sepet</h3>${sw('sepet', 'Menüden doğrudan sepete ekleme', 'Kapalıyken ürün kartı ürün sayfasını açar.')}</div>
    <div class="card kK"><h3>Ücretsiz kargo</h3>${sw('kargoCubugu', 'Ücretsiz kargo bilgisi ve çubuğu')}<div class="two ${oz('kargoCubugu') ? '' : 'ubKapali'}"><label class="f">Bilgi metni<input data-y="kargo.metin" maxlength="140" value="${esc(S.kargo.metin)}"></label><label class="f">Ücretsiz kargo eşiği (TL)<input data-y="kargo.esik" inputmode="decimal" value="${esc(S.kargo.esik)}"></label></div>
     ${sw('kargoTamamla', '“Kargoyu tamamla” önerisi', 'Eşiğe az kalınca farkı kapatan ürünleri önerir.')}<div class="two ${oz('kargoTamamla') ? '' : 'ubKapali'}"><label class="f">En çok fark (TL)<input data-y="kargo.tamamlaMax" inputmode="decimal" value="${esc(S.kargo.tamamlaMax)}"></label></div></div>
    <div class="card kK"><h3>İletişim çubuğu</h3>${sw('iletisim', 'Menünün altında telefon ve WhatsApp')}<div class="two ${oz('iletisim') ? '' : 'ubKapali'}"><label class="f">Telefon<input data-y="iletisim.telefon" maxlength="30" value="${esc(S.iletisim.telefon)}"></label><label class="f">WhatsApp numarası<input data-y="iletisim.whatsapp" inputmode="tel" maxlength="15" value="${esc(S.iletisim.whatsapp)}" placeholder="905xxxxxxxxx"></label></div></div>`;
  const ciz = () => { $e('ubSek').innerHTML = SEK.map(([k, t]) => `<button type="button" data-s="${k}" class="${sekme === k ? 'on' : ''}">${t}</button>`).join(''); $e('ubP').innerHTML = P[sekme](); };
  // ---- Olaylar ----
  const yol = (p) => p.split('.');
  const yaz = (p, v) => { const k = yol(p); let o = S; k.slice(0, -1).forEach((x) => { o = o[x]; }); o[k[k.length - 1]] = v; };
  const tasi = (L, i, y) => { const j = i + y; if (j < 0 || j >= L.length) return; [L[i], L[j]] = [L[j], L[i]]; };
  const esTopla = () => { const E = {}; [...$e('ubEs').querySelectorAll('[data-k]')].forEach((x) => { const k = x.querySelector('[data-es="k"]').value.trim().toLocaleLowerCase('tr'); if (k) E[k] = x.querySelector('[data-es="v"]').value.split(',').map((y) => y.trim().toLocaleLowerCase('tr')).filter(Boolean); }); S.arama.esAnlam = E; };
  const urunBul = (ad) => { const u = D.urunler.find((x) => x.n === ad); return u ? u.s : null; };
  $e('ubSek').addEventListener('click', (e) => { const b = e.target.closest('[data-s]'); if (b) { sekme = b.dataset.s; ciz(); } });
  $e('ubP').addEventListener('input', (e) => { const t = e.target;
    if (t.dataset.y && t.type !== 'checkbox' && t.type !== 'color') { yaz(t.dataset.y, t.value); return degisti(); }
    if (t.dataset.kad != null) { const o = S.kategoriler.ozel[t.dataset.kad] = S.kategoriler.ozel[t.dataset.kad] || {}; o.ad = t.value.trim(); if (!o.ad) delete o.ad; return degisti(); }
    if (t.dataset.kimg != null) { const o = S.kategoriler.ozel[t.dataset.kimg] = S.kategoriler.ozel[t.dataset.kimg] || {}; o.img = t.value.trim(); if (!o.img) delete o.img; return degisti(); }
    if (t.dataset.oc) { S.oneCikan[+t.closest('[data-i]').dataset.i][t.dataset.oc] = t.value; return degisti(); }
    if (t.dataset.sy) { S.sayfalar[+t.closest('[data-i]').dataset.i][t.dataset.sy] = t.value; return degisti(); }
    if (t.dataset.kt) { S.ozelAlanlar.kartlar[+t.closest('[data-i]').dataset.i][t.dataset.kt] = t.value; return degisti(); }
    if (t.dataset.mt) { const v = t.value.trim(); if (v) S.metinler[t.dataset.mt] = v; else delete S.metinler[t.dataset.mt]; return degisti(); }
    if (t.dataset.es) { esTopla(); return degisti(); }
  });
  $e('ubP').addEventListener('change', (e) => { const t = e.target;
    if (t.dataset.oz) { S.ozellik[t.dataset.oz] = t.checked; ciz(); return degisti(); }
    if (t.dataset.y && t.type === 'checkbox') { yaz(t.dataset.y, t.checked); return degisti(); }
    if (t.dataset.y && t.type === 'color') { yaz(t.dataset.y, t.value); return degisti(); }
    if (t.dataset.rk) { S.tema.renk = S.tema.renk || {}; S.tema.renk[t.dataset.rk] = t.value; return degisti(); }
    if (t.dataset.yz) { S.tema[t.dataset.yz] = t.value; return degisti(); }
    if (t.dataset.kug) { S.kategoriler.ozel[t.dataset.kug].urunGizli = t.checked; return degisti(); }
    if (t.dataset.oc === 'category') { S.oneCikan[+t.closest('[data-i]').dataset.i].category = t.value; return degisti(); }
    if (t.id === 'ubSyH' && t.value) { const o = t.selectedOptions[0]; S.sayfalar.push({ title: o.dataset.t || o.textContent, url: t.value }); ciz(); return degisti(); }
    const kr = t.closest('.ubKural'); if (kr && t.dataset.ke) { const r = S.capraz.kurallar[+kr.dataset.i];
      if (t.dataset.ke === 'when' && t.value && !r.when.includes(t.value)) r.when.push(t.value);
      if (t.dataset.ke === 'offerk' && t.value && !r.offer.includes('#' + t.value)) r.offer.push('#' + t.value);
      if (t.dataset.ke === 'offer') { const s2 = urunBul(t.value.trim()); if (!s2) { msj('Listeden bir ürün seçin.', 1); return; } if (!r.offer.includes(s2)) r.offer.push(s2); }
      ciz(); return degisti(); }
    if (t.dataset.cse) { const s2 = urunBul(t.value.trim()); if (s2 && !S.capraz.cokSatanListe.includes(s2)) S.capraz.cokSatanListe.push(s2); ciz(); return degisti(); }
  });
  $e('ubP').addEventListener('keydown', (e) => { const t = e.target; if (t.dataset.pe && e.key === 'Enter') { e.preventDefault(); const v = t.value.trim(); if (v && !S.arama.populer.includes(v)) S.arama.populer.push(v); ciz(); const i = $e('ubP').querySelector('[data-pe]'); if (i) i.focus(); degisti(); } });
  $e('ubP').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.tema) { S.tema.paket = d.tema; if (d.tema === 'ozel' && !S.tema.renk) S.tema.renk = { primary: '#1d6b34', accent: '#f08a00', bg: '#f5f7f4' }; ciz(); return degisti(); }
    if (d.yzs) { delete S.tema.yazi; delete S.tema.yaziAcik; ciz(); return degisti(); }
    const sg = b.closest('[data-seg]'); if (sg && d.v) { const k = sg.dataset.seg, v = d.v;
      if (k === 'kose' || k === 'yogunluk') S.tema[k] = v; else if (k === 'taraf') S.buton.taraf = v; else if (k === 'sekSira') S.sekmeler.sira = v === 'pages' ? ['pages', 'home'] : ['home', 'pages'];
      else if (k === 'konum') S.ozelAlanlar.konum = v; else if (k === 'crMod') S.capraz.mod = v; else if (k === 'csMod') S.capraz.cokSatan = v; ciz(); return degisti(); }
    if (d.kac) { acik.has(d.kac) ? acik.delete(d.kac) : acik.add(d.kac); ciz(); return; }
    const ks = b.closest('.ubKs'); if (ks && (d.kyon || d.kgz)) { const id = ks.dataset.id;
      if (d.kgz) { const o = S.kategoriler.ozel[id] = S.kategoriler.ozel[id] || {}; o.gizli = !o.gizli; if (!o.gizli) delete o.urunGizli; if (!o.gizli) delete o.gizli; }
      else { const c = D.varsayilan.cats.find((x) => x.id === id), kar = sirali(D.varsayilan.cats.filter((x) => (x.p || null) === (c.p || null))), i = kar.indexOf(c), j = i + +d.kyon; if (j >= 0 && j < kar.length) { const a = S.kategoriler.sira.indexOf(id), z = S.kategoriler.sira.indexOf(kar[j].id); [S.kategoriler.sira[a], S.kategoriler.sira[z]] = [S.kategoriler.sira[z], S.kategoriler.sira[a]]; } }
      ciz(); return degisti(); }
    const sat = b.closest('[data-i]'), lst = b.closest('#ubOc,#ubSy,#ubKt,#ubKr'); if (sat && lst && (d.yon || d.sil || d.gz)) { const L = { ubOc: S.oneCikan, ubSy: S.sayfalar, ubKt: S.ozelAlanlar.kartlar, ubKr: S.capraz.kurallar }[lst.id], i = +sat.dataset.i;
      if (d.yon) tasi(L, i, +d.yon); else if (d.sil) L.splice(i, 1); else if (d.gz) L[i].gizli = !L[i].gizli; ciz(); return degisti(); }
    if (d.cw != null || d.co != null) { const r = S.capraz.kurallar[+b.closest('.ubKural').dataset.i]; if (d.cw != null) r.when.splice(+d.cw, 1); else r.offer.splice(+d.co, 1); ciz(); return degisti(); }
    if (d.cs != null) { const pop = b.closest('#ubPop'); if (pop) S.arama.populer.splice(+d.cs, 1); else S.capraz.cokSatanListe.splice(+d.cs, 1); ciz(); return degisti(); }
    if (b.closest('#ubEs') && d.sil) { b.closest('[data-k]').remove(); esTopla(); ciz(); return degisti(); }
    if (b.id === 'ubOcE') { S.oneCikan.push({ category: (D.varsayilan.cats[0] || {}).n || '', img: '' }); ciz(); return degisti(); }
    if (b.id === 'ubSyE') { S.sayfalar.push({ title: 'Yeni bağlantı', url: '/' }); ciz(); return degisti(); }
    if (b.id === 'ubKtE') { S.ozelAlanlar.kartlar.push({ baslik: 'Yeni kart', metin: '', link: '/', gorsel: '' }); ciz(); return degisti(); }
    if (b.id === 'ubKrE') { S.capraz.kurallar.push({ when: [], offer: [] }); ciz(); return degisti(); }
    if (b.id === 'ubEsE') { $e('ubEs').insertAdjacentHTML('beforeend', '<div class="ubLs" data-k=""><input data-es="k" aria-label="Kelime" placeholder="kelime"><input data-es="v" aria-label="Karşılıkları" placeholder="virgülle ayırın"><span class="ar"><button type="button" class="sil" data-sil="1">✕</button></span></div>'); $e('ubEs').lastElementChild.querySelector('input').focus(); return; }
    if (b.id === 'ubVeri') { b.disabled = true; b.textContent = 'Hesaplanıyor…'; sipApi('/apps/urunbul/refresh', 'POST', {}).then((v) => { D.veri = v; ciz(); msj('✓ Sipariş verisi güncellendi.'); onizle(true); }).catch((x) => { b.disabled = false; msj(x.message, 1); }); }
  });
  // Sürükle-bırak (aynı üst kategori içinde)
  let sur = null;
  $e('ubP').addEventListener('dragstart', (e) => { const k = e.target.closest && e.target.closest('.ubKs'); if (!k || e.target.tagName === 'INPUT') return; sur = k.dataset.id; k.classList.add('surukle'); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', sur); } catch (x) {} e.stopPropagation(); });
  $e('ubP').addEventListener('dragend', () => { sur = null; document.querySelectorAll('.ubKs.surukle,.ubKs.hedef').forEach((x) => x.classList.remove('surukle', 'hedef')); });
  $e('ubP').addEventListener('dragover', (e) => { const k = e.target.closest && e.target.closest('.ubKs'); if (!sur || !k) return; const a = D.varsayilan.cats.find((x) => x.id === sur), b2 = D.varsayilan.cats.find((x) => x.id === k.dataset.id); if (!a || !b2 || (a.p || null) !== (b2.p || null)) return; e.preventDefault(); document.querySelectorAll('.ubKs.hedef').forEach((x) => x.classList.remove('hedef')); k.classList.add('hedef'); });
  $e('ubP').addEventListener('drop', (e) => { const k = e.target.closest && e.target.closest('.ubKs'); if (!sur || !k || k.dataset.id === sur) return; e.preventDefault(); const L = S.kategoriler.sira, a = L.indexOf(sur); L.splice(a, 1); L.splice(L.indexOf(k.dataset.id), 0, sur); sur = null; ciz(); degisti(); });
  // Üst çubuk
  $e('ubA').addEventListener('change', () => { S.aktif = $e('ubA').checked; $e('ubAd').textContent = S.aktif ? 'Açık' : 'Kapalı'; isaret(); });
  const kaydet = async () => { $e('ubK').disabled = true; try { const A = await sipApi('/apps/urunbul', 'PUT', S); S = doldur(A); KAYITLI = JSON.stringify(S); isaret(); msj(S.aktif ? '✓ Kaydedildi. Sitede en geç 10 dakika içinde görünür.' : '✓ Kaydedildi. Ürün Bul menüsü sitede gizlendi.'); $e('ubK').disabled = false; return true; } catch (x) { $e('ubK').disabled = false; msj(x.message, 1); return false; } };
  $e('ubK').onclick = kaydet;
  $e('ubSif').onclick = async () => { const b = $e('ubSif'); if (!b.dataset.on) { b.dataset.on = 1; b.textContent = 'Tüm ayarlar silinsin mi? Tekrar basın'; setTimeout(() => { delete b.dataset.on; b.textContent = 'Varsayılana dön'; }, 4000); return; }
    delete b.dataset.on; b.textContent = 'Varsayılana dön'; try { const A = await sipApi('/apps/urunbul', 'DELETE'); S = doldur(A); KAYITLI = JSON.stringify(S); acik.clear(); ciz(); isaret(); onizle(true); msj('✓ Varsayılan menüye dönüldü.'); } catch (x) { msj(x.message, 1); } };
  document.querySelector('.ubCi').addEventListener('click', (e) => { const b = e.target.closest('[data-c]'); if (!b) return; cihaz = b.dataset.c; document.querySelectorAll('.ubCi button').forEach((x) => x.classList.toggle('on', x === b)); $e('ubCer').classList.toggle('pc', cihaz === 'pc'); $e('ubIf').src = '/urunbul/onizleme?v=' + Date.now(); });
  $e('ubYen').onclick = () => onizle(true);
  // Kaydedilmeden çıkış uyarısı (sayfa içi)
  let hedef = null;
  addEventListener('hashchange', (e) => { const eski = (e.oldURL.split('#')[1] || '').split('/')[0], yeni = (location.hash || '').slice(1).split('/')[0];
    if (eski === 'urunbul' && yeni !== 'urunbul' && kirli() && !izin) { hedef = location.hash; history.replaceState(null, '', '#urunbul'); dispatchEvent(new HashChangeEvent('hashchange')); $e('ubUy').hidden = false; $e('ubUy').scrollIntoView({ block: 'center' }); return; }
    if (yeni === 'urunbul') ac(); izin = false; });
  $e('ubUy').addEventListener('click', async (e) => { const b = e.target.closest('[data-u]'); if (!b) return; const u = b.dataset.u; $e('ubUy').hidden = true;
    if (u === 'kal') return; if (u === 'kaydet' && !(await kaydet())) return; if (u === 'at') { S = JSON.parse(KAYITLI); ciz(); isaret(); } izin = true; if (hedef) location.hash = hedef; });
  // Açılış
  let yuk = false;
  const ac = async () => { if (yuk) return; yuk = true; msj('');
    try { D = await sipApi('/apps/urunbul', 'GET'); } catch (x) { yuk = false; msj(x.message, 1); return; }
    if (D.yok) { $e('ubYok').hidden = false; $e('ubG').hidden = true; document.querySelector('#v-urunbul .k2Ust .sg').hidden = true; return; }
    S = doldur(D.ayar); KAYITLI = JSON.stringify(S); $e('ubA').checked = S.aktif !== false; $e('ubAd').textContent = S.aktif !== false ? 'Açık' : 'Kapalı'; $e('ubG').hidden = false; ciz(); isaret(); onizle(true); };
  if ((location.hash || '').slice(1).split('/')[0] === 'urunbul') ac();
})();
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w', encoding='utf-8').write(s); print('urunbul panel ok')
