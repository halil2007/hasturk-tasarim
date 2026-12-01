# Uygulamalar › Kur endeksli fiyat (KUR_PANEL): panel sayfası #kur — sekmeler: Kurlar, Ürün fiyatları, Kurallar, Güncelleme, Görünüm, Geçmiş.
# API: kur.js (/apps/currency, /rates, /fetch, /apply, /reject, /undo, /history, /prices). Ürün listesi: /products.
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'KUR_PANEL' in s:
    print('zaten'); raise SystemExit
R = [
 ('<a href="#on-siparis" data-v="on-siparis">Ön sipariş</a>', '<a href="#on-siparis" data-v="on-siparis">Ön sipariş</a><a href="#kur" data-v="kur" style="display:none">Kur endeksli fiyat</a>'),
 ('const BASLIK = { ', "const BASLIK = { kur: 'Kur endeksli fiyat', "),
 ('<section id="v-on-siparis">', """<section id="v-kur"><!-- KUR_PANEL --><div class="k2Ust"><a href="#uygulamalar" class="g" aria-label="Geri">←</a><span class="y"><a href="#uygulamalar">Uygulamalar</a> › <b>Kur endeksli fiyat</b></span><span class="sg"><label class="kSw" style="margin:0;padding:0;border:0"><input type="checkbox" id="krA"><span class="kT"></span><span><b id="krAd">Kapalı</b></span></label><button class="btn pri" type="button" id="krK">Kaydet</button></span></div><div id="krM" class="kMsj"></div>
 <div class="u3Tab" id="krSek"><button type="button" data-t="kurlar" class="on">Kurlar</button><button type="button" data-t="fiyat">Ürün fiyatları</button><button type="button" data-t="kural">Kurallar</button><button type="button" data-t="guncel">Güncelleme</button><button type="button" data-t="gorunum">Görünüm</button><button type="button" data-t="gecmis">Geçmiş</button></div>
 <div data-p="kurlar"><div id="krOn"></div>
  <div class="card kK"><div class="u3Bas"><h3>Güncel kurlar</h3><span style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn" id="krCek">Şimdi çek</button><button type="button" class="btn" id="krOz">Önizle</button><button type="button" class="btn pri" id="krUy">Şimdi uygula</button></span></div><div id="krDu"></div><div class="krKr" id="krKr"></div><div id="krOzL"></div></div>
  <div class="card kK"><h3>Kaynak ve para birimleri</h3><p class="kN" style="margin:-6px 0 12px">Kurlar T.C. Merkez Bankası’nın günlük gösterge kurlarından (iş günleri 15:30) alınır. İsterseniz bir para birimi için sabit kur yazın; o para biriminde TCMB kuru yerine sabit kur kullanılır.</p>
   <div class="u2F"><label class="f">Kullanılacak kur<select id="krTur"><option value="fs">Döviz satış</option><option value="fb">Döviz alış</option><option value="bs">Efektif satış</option></select></label></div>
   <b style="display:block;margin:10px 0 6px">Para birimleri</b><div class="krPb" id="krPb"></div><b style="display:block;margin:14px 0 6px">Sabit kur <small class="kN" style="font-weight:400">(boş = TCMB kuru)</small></b><div class="u2F" id="krSb"></div></div></div>
 <div data-p="fiyat" hidden>
  <div class="card kK"><h3>Toplu döviz ataması</h3><p class="kN" style="margin:-6px 0 12px">Seçtiğiniz kategori ya da markadaki ürünlerin bugünkü TL fiyatı, seçilen para biriminin güncel kuruyla dövize çevrilir. Fiyat bugün değişmez; bundan sonra kurla birlikte güncellenir. Döviz fiyatı girilmiş ürünlere dokunulmaz.</p>
   <div class="u2F"><label class="f">Kapsam<select id="krTk"><option value="kategori">Kategori</option><option value="marka">Marka</option></select></label><label class="f">Seçim<select id="krTd"></select></label><label class="f">Para birimi<select id="krTp"></select></label></div>
   <div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn pri" id="krTa">Dövize çevir</button><button type="button" class="btn" id="krTs" style="color:var(--red)">Kapsamdakilerin döviz fiyatını kaldır</button></div></div>
  <div class="card kK"><div class="u3Bas"><h3>Ürün döviz fiyatları <span class="u2S" id="krFS"></span></h3><span style="display:flex;gap:8px;flex-wrap:wrap"><input id="krFA" class="u3Ara" placeholder="Ürün ara"><select id="krFF" class="krSel"><option value="">Tümü</option><option value="d">Dövizli</option><option value="t">Yalnız TL</option></select></span></div>
   <p class="kN" style="margin:0 0 10px">Para birimi “TL” olan ürün kur uygulamasının dışındadır. Seçenekli üründe her seçeneğe ayrı fiyat yazın. Kaydettikten sonra fiyatlar bir sonraki güncellemede ya da “Şimdi uygula” ile değişir.</p>
   <div style="overflow-x:auto"><table class="t krT" id="krFL"></table></div><div class="krAlt"><button type="button" class="btn" id="krFD" hidden>Daha fazla göster</button><span class="kMsj" id="krFM"></span><button type="button" class="btn pri" id="krFK">Değişiklikleri kaydet</button></div></div></div>
 <div data-p="kural" hidden>
  <div class="card kK"><h3>Genel fiyat kuralı</h3><p class="kN" style="margin:-6px 0 12px">Hesap: döviz fiyatı × (kur × (1 + marj) + ek kur) + ek tutar; en düşük fiyatın altına inmez; en sonda yuvarlanır.</p><div id="krGk"></div>
   <div class="u3Kutu" style="margin-top:12px"><b>Örnek</b><div class="u2F"><label class="f">Döviz fiyatı<input id="krOrF" inputmode="decimal" value="25"></label><label class="f">Para birimi<select id="krOrP"></select></label></div><div id="krOrS" class="kN"></div></div></div>
  <div class="card kK"><h3>Para birimine özel kural</h3><p class="kN" style="margin:-6px 0 12px">Boş bıraktığınız alan genel kuraldan gelir.</p><div id="krPk"></div></div>
  <div class="card kK"><h3>Kategoriye özel kural</h3><p class="kN" style="margin:-6px 0 12px">Öncelik: seçenek → ürün → kategori → para birimi → genel.</p><div id="krKk"></div><button type="button" class="btn" id="krKkE">+ Kategori kuralı</button></div></div>
 <div data-p="guncel" hidden>
  <div class="card kK"><h3>Ne zaman güncellensin?</h3><div class="krMd" id="krMd"></div>
   <div class="u2F" style="margin-top:12px"><label class="f" id="krSaW">Saat (Türkiye)<select id="krSa"></select></label><label class="f" id="krGuW">Gün<select id="krGu"><option value="1">Pazartesi</option><option value="2">Salı</option><option value="3">Çarşamba</option><option value="4">Perşembe</option><option value="5">Cuma</option><option value="6">Cumartesi</option><option value="0">Pazar</option></select></label></div></div>
  <div class="card kK"><h3>Koruma</h3>
   <div class="u2F"><label class="f">Bu orandan küçük değişimi fiyata yansıtma (%)<input id="krEm" inputmode="decimal"></label><label class="f">Bir günde bu orandan fazla kur değişimi onaya düşsün (%)<input id="krEs" inputmode="decimal"></label><label class="f">Kur bu süreden eskiyse uyar (saat)<input id="krEe" inputmode="numeric"></label></div>
   <label class="kSw"><input type="checkbox" id="krOnay"><span class="kT"></span><span><b>Sıçramada onay iste</b><small>Kapalıysa eşik aşılsa da fiyatlar kendiliğinden güncellenir.</small></span></label>
   <label class="kSw"><input type="checkbox" id="krGec"><span class="kT"></span><span><b>Fiyat geçmişi ve geri alma</b><small>Her güncellemede eski ve yeni fiyatlar kaydedilir.</small></span></label>
   <p class="kN" style="margin:8px 0 0">TCMB’ye ulaşılamazsa son geçerli kur kullanılmaya devam eder, fiyatlar değişmez; panelde uyarı görünür.</p></div></div>
 <div data-p="gorunum" hidden>
  <div class="card kK"><h3>Ürün sayfasında döviz karşılığı</h3>
   <label class="kSw"><input type="checkbox" id="krGo"><span class="kT"></span><span><b>TL fiyatla birlikte döviz karşılığını göster</b><small>Kapalıyken ürün sayfasında yalnız TL fiyat görünür. Sepette ve ödemede fiyat her zaman TL’dir.</small></span></label>
   <div class="sqAl"><span>Biçim</span><div class="kSec4" id="krGb"><button type="button" data-v="kod">25,00 USD</button><button type="button" data-v="sembol">$25,00</button></div></div>
   <div class="sqAl"><span>Konum</span><div class="kSec4" id="krGk2"><button type="button" data-v="alt">Fiyatın altında</button><button type="button" data-v="yan">Fiyatın yanında</button></div></div>
   <div class="u2F"><label class="f">Önündeki işaret<input id="krGe" maxlength="12" placeholder="≈"></label></div>
   <div class="u3Kutu"><b>Önizleme</b><div class="krOn" id="krGon"></div></div></div></div>
 <div data-p="gecmis" hidden><div class="card kK"><div class="u3Bas"><h3>Güncelleme geçmişi</h3><button type="button" class="btn" id="krGa">Son güncellemeyi geri al</button></div><p class="kN" style="margin:-4px 0 12px">Geri alma, o güncellemeden sonra elle değiştirdiğiniz fiyatlara dokunmaz.</p><div id="krGL"></div></div></div>
</section>
<section id="v-on-siparis">"""),
]
for a, b in R:
    assert s.count(a) == 1, a[:70]
    s = s.replace(a, b, 1)

CSS = """<style>/* KUR_PANEL */
.krKr{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:10px;margin:10px 0}
.krK{border:1px solid var(--line);border-radius:12px;padding:12px;background:#fff;display:grid;gap:4px}.krK .h{display:flex;justify-content:space-between;align-items:center}.krK .h b{font-size:16px}.krK .v{font-size:22px;font-weight:800}.krK small{color:var(--muted);font-size:12px}.krK .s{font-size:11px;font-weight:700;border-radius:999px;padding:1px 7px;background:#e0f2fe;color:#075985}
.krK .d{font-size:12.5px;font-weight:700}.krK .d.a{color:#b42318}.krK .d.e{color:#15803d}
.krDu{display:flex;gap:6px 18px;flex-wrap:wrap;font-size:13.5px;color:#334155}.krDu b{color:var(--ink)}.krUy{border:1px solid #fecaca;background:#fef2f2;color:#991b1b;border-radius:12px;padding:10px 12px;margin:8px 0;font-size:13.5px}
.krOnK{border:1.5px solid #f59e0b;background:#fffbeb;border-radius:14px;padding:14px;margin:0 0 14px;display:grid;gap:8px}.krOnK h3{margin:0;font-size:16px}
.krPb{display:flex;flex-wrap:wrap;gap:6px}.krPb label{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--line);border-radius:999px;padding:6px 12px;font-size:13px;cursor:pointer;background:#fff}.krPb label.on{border-color:#0369a1;background:#e0f2fe}.krPb input{margin:0}
.krT{font-size:13px;min-width:860px}.krT td{vertical-align:middle}.krT input,.krT select,.krSel{height:36px;border:1px solid var(--line);border-radius:8px;padding:0 8px;font:inherit;font-size:13px;background:#fff;min-width:0;box-sizing:border-box}.krT input{width:96px}.krT select{width:84px}
.krT .ad{max-width:280px;white-space:normal}.krT .ad small{display:block;color:var(--muted)}.krT tr.deg td{background:#fffbeb}.krT .h{font-weight:700}.krT .n{font-size:11.5px;color:var(--muted)}
.krAlt{display:flex;align-items:center;gap:10px;justify-content:flex-end;margin-top:12px;flex-wrap:wrap}.krAlt .kMsj{margin-right:auto}
.krMd{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px}.krMd button{border:1.5px solid var(--line);border-radius:12px;background:#fff;padding:12px;text-align:left;font:inherit;cursor:pointer;display:grid;gap:4px}.krMd button b{font-size:14px}.krMd button small{color:var(--muted);font-size:12.5px;line-height:1.4}.krMd button.on{border-color:#0369a1;box-shadow:0 0 0 3px rgba(3,105,161,.12)}
.krKr2{border:1px solid var(--line);border-radius:12px;padding:12px;margin-bottom:10px;background:#fff}.krKr2>b{display:block;margin-bottom:8px}
.krKu{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px}.krKu label{display:grid;gap:4px;font-size:12.5px;font-weight:600}.krKu input,.krKu select{height:38px;border:1px solid var(--line);border-radius:8px;padding:0 8px;font:inherit;background:#fff;min-width:0;width:100%;box-sizing:border-box}
.krOn{margin-top:8px;border:1px solid var(--line);border-radius:12px;background:#fff;padding:14px}.krOn .p{font-size:26px;font-weight:800;color:#1d6b34}.krOn .k{font-size:14px;font-weight:600;color:#5f6b62}.krOn .k.yan{display:inline-block;margin-left:10px}
.krGi{border:1px solid var(--line);border-radius:12px;margin-bottom:8px;background:#fff}.krGi summary{list-style:none;cursor:pointer;padding:10px 12px;display:flex;gap:10px;flex-wrap:wrap;align-items:center;font-size:13.5px}.krGi summary::-webkit-details-marker{display:none}.krGi summary small{color:var(--muted)}.krGi .t{font-size:12.5px}
@media (max-width:700px){.krKr{grid-template-columns:1fr 1fr}.krK .v{font-size:18px}}
</style></head>"""
s = s.replace('</head>', CSS, 1)

JS = r"""
// ---------- KUR_PANEL ----------
(function () {
  const $e = (x) => document.getElementById(x); if (!$e('v-kur')) return;
  const tl = (n) => (+n || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' TL';
  const sy = (n, d = 4) => (+n || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: d });
  const trh = (t) => t ? new Date(t).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' }) : '–';
  const msj = (id, t, h) => { const m = $e(id); if (!m) return; m.innerHTML = t ? `<span style="color:${h ? 'var(--red)' : 'var(--g)'}">${esc(t)}</span>` : ''; };
  const iki = (b, f) => { if (!b.dataset.on) { b.dataset.on = 1; b.dataset.e = b.textContent; b.textContent = 'Emin misiniz? Tekrar basın'; setTimeout(() => { if (b.isConnected) { delete b.dataset.on; b.textContent = b.dataset.e; } }, 4000); return; } delete b.dataset.on; b.textContent = b.dataset.e; f(); };
  const seg = (id, v) => { const g = $e(id); g.dataset.v = v; g.querySelectorAll('button[data-v]').forEach((b) => b.classList.toggle('on', b.dataset.v === v)); };
  const segBag = (id, cb) => $e(id).addEventListener('click', (e) => { const b = e.target.closest('button[data-v]'); if (b) { seg(id, b.dataset.v); cb && cb(); } });
  const n = (x) => { const v = +String(x ?? '').replace(',', '.'); return Number.isFinite(v) ? v : 0; };
  // sekmeler
  $e('krSek').addEventListener('click', (e) => { const b = e.target.closest('button[data-t]'); if (!b) return; $e('krSek').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); $e('v-kur').querySelectorAll(':scope > [data-p]').forEach((p) => { p.hidden = p.dataset.p !== b.dataset.t; }); if (b.dataset.t === 'fiyat') fiyatYukle(); if (b.dataset.t === 'gecmis') gecmisYukle(); });
  // istemci tarafı hesap (sunucuyla aynı)
  const YP = { 2: [0.01, 0], tam: [1, 0], 90: [1, 0.9], 99: [1, 0.99], 990: [10, 9.9], 5: [5, 0], 10: [10, 0] };
  const yuv = (v, t, y) => { if (!(v > 0)) return 0; const P = YP[t]; if (!P || t === 'yok') return Math.round(v * 100) / 100; const [s, o] = P, k0 = (v - o) / s; let k = y === 'yakin' ? Math.round(k0) : Math.ceil(k0 - Math.min(0.3, 0.003 / s)); let x = k * s + o; if (x <= 0) x = s + o; return Math.round(x * 100) / 100; };
  const hes = (d, kur, k) => { if (!(d > 0) || !(kur > 0)) return null; let v = d * (kur * (1 + n(k.marj) / 100) + n(k.ek_kur)) + n(k.ek_tutar); if (n(k.min) > 0) v = Math.max(v, n(k.min)); return yuv(v, String(k.yuvarla || '2'), k.yuvarla_yon); };
  const kural = (para, kats, uK, sK) => { let k = { ...D.ayar.kural, ...((D.ayar.para_kural || {})[para] || {}) }; for (const x of kats || []) if ((D.ayar.kategori_kural || {})[x]) { k = { ...k, ...D.ayar.kategori_kural[x] }; break; } return { ...k, ...(uK || {}), ...(sK || {}) }; };
  let D = null, PR = null, FY = null, sayfa = 1, DEG = {};
  const YUV = [['2', 'Kuruşa (2 hane)'], ['tam', 'Tam sayı (124)'], ['90', ',90 ile biten (123,90)'], ['99', ',99 ile biten (123,99)'], ['990', '9,90 ile biten (129,90)'], ['5', '5’in katı (125)'], ['10', '10’un katı (130)'], ['yok', 'Yuvarlama yok']];
  const YON = [['iki', 'İki yönlü', 'Kur artınca artar, düşünce düşer.'], ['artis', 'Yalnız artış', 'Kur düşünce fiyat düşmez.'], ['dusus', 'Yalnız düşüş', 'Kur artınca fiyat artmaz.'], ['sabit', 'Sabit', 'Fiyat yalnız ilk girişte hesaplanır; kurla değişmez.']];
  const MOD = [['bulten', 'Her yeni TCMB bülteninde', 'İş günleri 15:30’da yayımlanan kur geldiğinde (saatte bir kontrol edilir).'], ['saatlik', 'Saatlik', 'Her saat kontrol edilir. TCMB günde bir kez kur yayımladığı için fiyat yeni bülten gelince değişir; arada değiştirdiğiniz döviz fiyatları ve kurallar da saatlik uygulanır.'], ['gunluk', 'Günlük', 'Her gün seçtiğiniz saatte, o anki son kurla.'], ['haftalik', 'Haftalık', 'Haftada bir, seçtiğiniz gün ve saatte.'], ['elle', 'Yalnız elle', 'Kurlar izlenir; fiyatlar yalnız “Şimdi uygula” ile değişir.']];
  const kuralForm = (id, k, kismi) => { const v = (a) => (k && k[a] !== undefined ? k[a] : '');
    $e(id).innerHTML = `<div class="krKu"><label>Kur marjı (%)<input data-k="marj" inputmode="decimal" value="${esc(v('marj'))}" placeholder="${kismi ? 'genelden' : '0'}"></label><label>Ek kur (TL, 1 birim için)<input data-k="ek_kur" inputmode="decimal" value="${esc(v('ek_kur'))}" placeholder="${kismi ? 'genelden' : '0'}"></label><label>Ek tutar (TL, ürün başına)<input data-k="ek_tutar" inputmode="decimal" value="${esc(v('ek_tutar'))}" placeholder="${kismi ? 'genelden' : '0'}"></label><label>En düşük fiyat (TL)<input data-k="min" inputmode="decimal" value="${esc(v('min'))}" placeholder="${kismi ? 'genelden' : '0'}"></label>
      <label>Yuvarlama<select data-k="yuvarla">${kismi ? '<option value="">Genelden</option>' : ''}${YUV.map(([a, b]) => `<option value="${a}"${String(v('yuvarla')) === a ? ' selected' : ''}>${b}</option>`).join('')}</select></label><label>Yuvarlama yönü<select data-k="yuvarla_yon">${kismi ? '<option value="">Genelden</option>' : ''}<option value="yukari"${v('yuvarla_yon') === 'yukari' ? ' selected' : ''}>Yukarı</option><option value="yakin"${v('yuvarla_yon') === 'yakin' ? ' selected' : ''}>En yakın</option></select></label>
      <label>Kur değişince<select data-k="yon">${kismi ? '<option value="">Genelden</option>' : ''}${YON.map(([a, b]) => `<option value="${a}"${v('yon') === a ? ' selected' : ''}>${b}</option>`).join('')}</select></label></div>`; };
  const kuralAl = (el, kismi) => { const o = {}; el.querySelectorAll('[data-k]').forEach((x) => { if (x.value !== '' || !kismi) o[x.dataset.k] = x.value; }); return o; };
  const ciz = () => { const A = D.ayar; $e('krA').checked = !!A.aktif; $e('krAd').textContent = A.aktif ? 'Açık' : 'Kapalı';
    document.querySelectorAll('a[data-v="kur"]').forEach((x) => { x.style.display = A.aktif ? '' : 'none'; });
    // durum
    const S = D.son || {}; $e('krDu').innerHTML = `<div class="krDu"><span>Bülten: <b>${esc(S.bulten || '–')}</b></span><span>Kur tarihi: <b>${S.tarih ? new Date(S.tarih + 'T12:00:00').toLocaleDateString('tr-TR') : '–'}</b></span><span>Son kontrol: <b>${trh(S.alinma)}</b></span><span>Son uygulama: <b>${trh(D.uygulanan && D.uygulanan.t)}</b></span></div>`
      + (S.hata ? `<div class="krUy">TCMB’ye ulaşılamadı (${esc(S.hata)} · ${trh(S.hata_t)}). Son geçerli kur kullanılıyor.</div>` : '') + (D.eski && S.tarih ? '<div class="krUy">Kur verisi eskimiş görünüyor; “Şimdi çek” ile yenileyin.</div>' : '') + (!S.tarih ? '<div class="krUy">Henüz kur çekilmedi. “Şimdi çek” düğmesine basın.</div>' : '');
    const UK = (D.uygulanan && D.uygulanan.kurlar) || {};
    $e('krKr').innerHTML = (A.kaynak.paralar || []).map((p) => { const k = (S.kurlar || {})[p] || {}, e = D.etkin[p], u = UK[p], d = u && e ? (e - u) / u * 100 : null, sab = n((A.kaynak.sabit || {})[p]) > 0;
      return `<div class="krK"><div class="h"><b>${p}</b>${sab ? '<span class="s">Sabit kur</span>' : ''}</div><small>${esc(k.ad || '')}${k.unit > 1 ? ' · ' + k.unit + ' birim' : ''}</small><div class="v">${e ? sy(e) : '–'}</div><small>Alış ${k.fb ? sy(k.fb) : '–'} · Satış ${k.fs ? sy(k.fs) : '–'} · Efektif ${k.bs ? sy(k.bs) : '–'}</small>${d !== null && Math.abs(d) >= 0.005 ? `<span class="d ${d > 0 ? 'a' : 'e'}">Son uygulamaya göre ${d > 0 ? '+' : ''}${sy(d, 2)}%</span>` : ''}</div>`; }).join('');
    // onay bekleyen
    const O = D.onay; $e('krOn').innerHTML = O ? `<div class="krOnK"><h3>Onay bekleyen kur değişimi</h3><div>${O.neden.map((x) => `<b>${x.para}</b> ${sy(x.onceki)} → ${sy(x.yeni)} (${x.yuzde > 0 ? '+' : ''}${sy(x.yuzde, 2)}%)`).join(' · ')}</div><small class="kN">${O.ozet ? O.ozet.urun + ' ürünün fiyatı değişecek, ortalama ' + sy(O.ozet.ort, 2) + '%' : ''} · ${trh(O.t)}</small><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn" id="krOnO">Önizle</button><button type="button" class="btn pri" id="krOnU">Uygula</button><button type="button" class="btn" id="krOnR">Reddet</button></div><div id="krOnL"></div></div>` : '';
    if (O) { $e('krOnO').onclick = () => onizle(true, 'krOnL'); $e('krOnU').onclick = (e) => iki(e.target, () => uygula(true)); $e('krOnR').onclick = (e) => iki(e.target, async () => { try { await sipApi('/apps/currency/reject', 'POST', {}); await yukle(); msj('krM', 'Değişim reddedildi; fiyatlar aynı kaldı.'); } catch (z) { msj('krM', z.message, 1); } }); }
    // kaynak
    $e('krTur').value = A.kaynak.tur; $e('krPb').innerHTML = D.kodlar.map((k) => `<label class="${A.kaynak.paralar.includes(k) ? 'on' : ''}"><input type="checkbox" value="${k}"${A.kaynak.paralar.includes(k) ? ' checked' : ''}>${k}</label>`).join('');
    sabitCiz(A.kaynak.paralar);
    // kurallar
    kuralForm('krGk', A.kural, false); $e('krOrP').innerHTML = A.kaynak.paralar.map((p) => `<option>${p}</option>`).join(''); ornek();
    $e('krPk').innerHTML = A.kaynak.paralar.map((p) => `<details class="krKr2"${(A.para_kural || {})[p] ? ' open' : ''}><summary style="cursor:pointer"><b>${p}</b>${(A.para_kural || {})[p] ? ' <small class="kN">· özel kural var</small>' : ''}</summary><div id="krPk_${p}" data-p="${p}" style="margin-top:8px"></div></details>`).join('');
    A.kaynak.paralar.forEach((p) => kuralForm('krPk_' + p, (A.para_kural || {})[p] || {}, true));
    $e('krKk').innerHTML = ''; Object.entries(A.kategori_kural || {}).forEach(([k, v]) => katEkle(k, v));
    // güncelleme
    $e('krMd').innerHTML = MOD.map(([a, b, c]) => `<button type="button" data-v="${a}"><b>${b}</b><small>${c}</small></button>`).join(''); seg('krMd', A.guncelle.mod); modEt();
    $e('krSa').innerHTML = Array.from({ length: 24 }, (_, i) => `<option value="${i}">${String(i).padStart(2, '0')}:12</option>`).join(''); $e('krSa').value = A.guncelle.saat; $e('krGu').value = A.guncelle.gun;
    $e('krEm').value = A.esik.min_degisim; $e('krEs').value = A.esik.sicrama; $e('krEe').value = A.esik.eskime_saat; $e('krOnay').checked = A.ozellik.onay !== false; $e('krGec').checked = A.ozellik.gecmis !== false;
    // görünüm
    $e('krGo').checked = !!A.ozellik.goster; seg('krGb', A.gorunum.bicim); seg('krGk2', A.gorunum.konum); $e('krGe').value = A.gorunum.on_ek || ''; gonizle();
    // toplu
    $e('krTp').innerHTML = A.kaynak.paralar.map((p) => `<option>${p}</option>`).join(''); topluSec(); };
  const sabitCiz = (L) => { const A = D.ayar; $e('krSb').innerHTML = L.map((p) => `<label class="f">${p} sabit kur (TL)<input data-sb="${p}" inputmode="decimal" value="${n((A.kaynak.sabit || {})[p]) > 0 ? A.kaynak.sabit[p] : ''}" placeholder="TCMB"></label>`).join(''); };
  $e('krPb').addEventListener('change', () => { $e('krPb').querySelectorAll('label').forEach((l) => l.classList.toggle('on', l.querySelector('input').checked)); sabitCiz([...$e('krPb').querySelectorAll('input:checked')].map((x) => x.value)); });
  const modEt = () => { const m = $e('krMd').dataset.v; $e('krSaW').hidden = !['gunluk', 'haftalik'].includes(m); $e('krGuW').hidden = m !== 'haftalik'; };
  segBag('krMd', modEt);
  const ornek = () => { const p = $e('krOrP').value, e = D.etkin[p], k = { ...D.ayar.kural, ...kuralAl($e('krGk'), false), ...((D.ayar.para_kural || {})[p] || {}) }, f = n($e('krOrF').value), r = hes(f, e, k);
    $e('krOrS').innerHTML = e ? `${sy(f, 2)} ${p} × ${sy(e)} → <b style="color:var(--ink)">${r ? tl(r) : '–'}</b>` : 'Bu para biriminin kuru yok; önce kurları çekin ya da sabit kur girin.'; };
  ['krOrF', 'krOrP'].forEach((x) => $e(x).addEventListener('input', ornek)); $e('krGk').addEventListener('input', ornek); $e('krGk').addEventListener('change', ornek);
  const KATL = () => Object.entries(typeof KAT_AD !== 'undefined' ? KAT_AD : {});
  const katEkle = (k, v) => { const d = document.createElement('div'); d.className = 'krKr2'; d.innerHTML = `<div class="u3Bas" style="margin:0 0 8px"><select class="krSel kk">${KATL().map(([a, b]) => `<option value="${esc(a)}"${a === k ? ' selected' : ''}>${esc(b)}</option>`).join('')}</select><button type="button" class="btn kx" style="color:var(--red)">Sil</button></div><div class="kf"></div>`; $e('krKk').appendChild(d);
    const id = 'krKf' + Math.random().toString(36).slice(2, 8); d.querySelector('.kf').id = id; kuralForm(id, v || {}, true); d.querySelector('.kx').onclick = (e) => iki(e.target, () => d.remove()); };
  $e('krKkE').onclick = () => katEkle(KATL()[0] ? KATL()[0][0] : '', {});
  const gonizle = () => { const b = $e('krGb').dataset.v, k = $e('krGk2').dataset.v, o = $e('krGe').value, dv = b === 'sembol' ? '$25,00' : '25,00 USD', on = $e('krGo').checked;
    $e('krGon').innerHTML = `<span class="p">₺1.271,00</span>${on ? `<span class="k${k === 'yan' ? ' yan' : ''}" style="display:${k === 'yan' ? 'inline-block' : 'block'}">${esc(o ? o + ' ' : '')}${dv}</span>` : ''}${on ? '' : '<div class="kN" style="margin-top:6px">Kapalı: yalnız TL fiyat görünür.</div>'}`; };
  segBag('krGb', gonizle); segBag('krGk2', gonizle); $e('krGe').addEventListener('input', gonizle); $e('krGo').addEventListener('change', gonizle);
  // kaydet
  const ayarTopla = () => { const kk = {}; $e('krKk').querySelectorAll('.krKr2').forEach((d) => { const k = d.querySelector('.kk').value, v = kuralAl(d.querySelector('.kf'), true); if (k && Object.keys(v).length) kk[k] = v; });
    const pk = {}; $e('krPk').querySelectorAll('[data-p]').forEach((d) => { const v = kuralAl(d, true); if (Object.keys(v).length) pk[d.dataset.p] = v; });
    const sab = {}; $e('krSb').querySelectorAll('[data-sb]').forEach((x) => { if (n(x.value) > 0) sab[x.dataset.sb] = x.value; });
    return { aktif: $e('krA').checked, kaynak: { tur: $e('krTur').value, paralar: [...$e('krPb').querySelectorAll('input:checked')].map((x) => x.value), sabit: sab }, kural: kuralAl($e('krGk'), false), para_kural: pk, kategori_kural: kk,
      guncelle: { mod: $e('krMd').dataset.v, saat: $e('krSa').value, gun: $e('krGu').value }, esik: { min_degisim: $e('krEm').value, sicrama: $e('krEs').value, eskime_saat: $e('krEe').value },
      ozellik: { goster: $e('krGo').checked, onay: $e('krOnay').checked, gecmis: $e('krGec').checked }, gorunum: { bicim: $e('krGb').dataset.v, konum: $e('krGk2').dataset.v, on_ek: $e('krGe').value } }; };
  $e('krK').onclick = async () => { try { await sipApi('/apps/currency', 'PUT', ayarTopla()); await yukle(); msj('krM', '✓ Kaydedildi.' + ($e('krMd').dataset.v === 'elle' ? '' : ' Fiyatlar seçtiğiniz zamanda güncellenir; hemen görmek için Kurlar › Şimdi uygula.')); } catch (z) { msj('krM', z.message, 1); } };
  $e('krA').addEventListener('change', async () => { $e('krAd').textContent = $e('krA').checked ? 'Açık' : 'Kapalı'; try { await sipApi('/apps/currency', 'PUT', { aktif: $e('krA').checked }); await yukle(); } catch (z) { msj('krM', z.message, 1); } });
  // kurlar
  $e('krCek').onclick = async () => { $e('krCek').disabled = true; try { await sipApi('/apps/currency/fetch', 'POST', {}); await yukle(); msj('krM', '✓ Kurlar güncellendi.'); } catch (z) { msj('krM', z.message, 1); await yukle(); } $e('krCek').disabled = false; };
  const NEDEN = { ilk: 'İlk hesap', kur: 'Kur değişti', ayni: 'Aynı', sabit: 'Sabit kural', yalniz_artis: 'Yalnız artış', yalniz_dusus: 'Yalnız düşüş', esik_alti: 'Eşik altı' };
  const onizle = async (bekleyen, hedef = 'krOzL') => { try { const r = await sipApi('/apps/currency/apply', 'POST', { onizle: true, bekleyen }); const L = r.satir.filter((x) => x.gecer);
      $e(hedef).innerHTML = `<div class="u3Kutu" style="margin-top:10px"><b>${r.ozet.urun} ürün/seçenek değişecek${r.ozet.urun ? ', ortalama ' + sy(r.ozet.ort, 2) + '%' : ''}</b>${r.ozet.eksik.length ? `<span class="kN">Kuru olmayan para birimi: ${r.ozet.eksik.join(', ')}</span>` : ''}
        ${L.length ? `<div style="overflow-x:auto"><table class="t"><tr><th>Ürün</th><th>Döviz</th><th class="num">Şu an</th><th class="num">Yeni</th><th class="num">Fark</th></tr>${L.slice(0, 200).map((x) => `<tr><td>${esc(x.ad)}</td><td>${sy(x.dov, 4)} ${x.para}</td><td class="num">${tl(x.eskiF)}</td><td class="num"><b>${tl(x.yeniF)}</b></td><td class="num">${x.eskiF ? sy((x.yeniF - x.eskiF) / x.eskiF * 100, 2) + '%' : '–'}</td></tr>`).join('')}</table></div>` : '<span class="kN">Şu anki kurla fiyatı değişecek ürün yok.</span>'}</div>`; } catch (z) { msj('krM', z.message, 1); } };
  $e('krOz').onclick = () => onizle(false);
  const uygula = async (bekleyen) => { try { const r = await sipApi('/apps/currency/apply', 'POST', { bekleyen }); await yukle(); $e('krOzL').innerHTML = ''; msj('krM', `✓ ${r.degisen || 0} fiyat güncellendi.`); } catch (z) { msj('krM', z.message, 1); } };
  $e('krUy').onclick = (e) => iki(e.target, () => uygula(false));
  // ürün fiyatları
  const PS = 50;
  const urunYukle = async () => { if (PR) return PR; PR = []; for (let pg = 1; pg < 15; pg++) { let d = []; try { d = await sipApi('/products?per_page=200&page=' + pg, 'GET'); } catch (z) { break; } if (!d || !d.length) break; PR.push(...d); if (d.length < 200) break; } return PR; };
  const satirlar = () => { const S = []; for (const u of PR || []) { const coklu = (u.variants || []).length > 1 || !!u.variant_type; for (const v of u.variants || []) S.push({ an: coklu ? u.slug + '|' + v.variant_name : u.slug, ad: u.name, sec: coklu ? v.variant_name : '', tl: v.price, u }); } return S; };
  const fiyatCiz = () => { const q = ($e('krFA').value || '').toLocaleLowerCase('tr'), f = $e('krFF').value, F = FY.fiyat, H = Object.fromEntries(FY.hesap.map((x) => [x.anahtar, x]));
    let L = satirlar().filter((x) => (!q || (x.ad + ' ' + x.sec).toLocaleLowerCase('tr').includes(q)));
    const ent = (x) => DEG[x.an] !== undefined ? DEG[x.an] : F[x.an] || (x.sec ? F[x.u.slug] : null);
    if (f === 'd') L = L.filter((x) => ent(x)); if (f === 't') L = L.filter((x) => !ent(x));
    $e('krFS').textContent = Object.keys(F).length ? Object.keys(F).length + ' dövizli kayıt' : '';
    const G = L.slice(0, sayfa * PS); $e('krFD').hidden = L.length <= G.length;
    const pOpt = (v) => `<option value="">TL</option>${D.ayar.kaynak.paralar.concat(v && !D.ayar.kaynak.paralar.includes(v) ? [v] : []).map((p) => `<option${p === v ? ' selected' : ''}>${p}</option>`).join('')}`;
    $e('krFL').innerHTML = '<tr><th>Ürün</th><th class="num">Şu an (TL)</th><th>Para</th><th>Döviz fiyatı</th><th>Liste fiyatı</th><th>Alış</th><th class="num">Hesaplanan</th><th class="num">10 gün en düşük</th></tr>' + (G.length ? G.map((x) => { const e = ent(x) || {}, h = H[x.an];
      return `<tr data-an="${esc(x.an)}"${DEG[x.an] !== undefined ? ' class="deg"' : ''}><td class="ad"><b>${esc(x.ad)}</b>${x.sec ? `<small>${esc(x.sec)}</small>` : ''}${!F[x.an] && x.sec && F[x.u.slug] ? '<small>ürün fiyatından</small>' : ''}</td><td class="num">${tl(x.tl)}</td><td><select data-f="para">${pOpt(e.para)}</select></td><td><input data-f="fiyat" inputmode="decimal" value="${e.fiyat ?? ''}"></td><td><input data-f="liste" inputmode="decimal" value="${e.liste ?? ''}" placeholder="isteğe bağlı"></td><td><input data-f="alis" inputmode="decimal" value="${e.alis ?? ''}" placeholder="isteğe bağlı"></td><td class="num h" data-h>${hcell(x, e, h)}</td><td class="num">${h && h.min10 ? tl(h.min10) : '–'}</td></tr>`; }).join('') : '<tr><td colspan="8" class="kN" style="padding:18px">Ürün bulunamadı.</td></tr>'); };
  const hcell = (x, e, h) => { if (!e || !e.para || !(n(e.fiyat) > 0)) return '<span class="n">–</span>'; const kats = [x.u.category, ...(x.u.subcategories || [])].filter(Boolean).map((y) => String(y).toLowerCase()), r = hes(n(e.fiyat), FY.etkin[e.para], kural(e.para, kats, (FY.fiyat[x.u.slug] || {}).kural, e.kural));
    return r ? tl(r) + (h && !h.gecer && DEG[x.an] === undefined ? `<div class="n">${NEDEN[h.neden] || ''}</div>` : '') : '<span class="n">Kur yok</span>'; };
  $e('krFL').addEventListener('input', (e) => { const tr = e.target.closest('tr[data-an]'); if (!tr) return; const an = tr.dataset.an, o = {}; tr.querySelectorAll('[data-f]').forEach((x) => { o[x.dataset.f] = x.value; });
    DEG[an] = o.para ? { para: o.para, fiyat: o.fiyat, liste: o.liste, alis: o.alis } : null; tr.classList.add('deg'); const x = satirlar().find((y) => y.an === an); tr.querySelector('[data-h]').innerHTML = hcell(x, DEG[an], null); });
  $e('krFL').addEventListener('change', (e) => { if (e.target.dataset.f === 'para') e.target.dispatchEvent(new Event('input', { bubbles: true })); });
  $e('krFA').addEventListener('input', () => { sayfa = 1; fiyatCiz(); }); $e('krFF').addEventListener('change', () => { sayfa = 1; fiyatCiz(); }); $e('krFD').onclick = () => { sayfa++; fiyatCiz(); };
  $e('krFK').onclick = async () => { const set = {}; for (const [an, v] of Object.entries(DEG)) set[an] = v && n(v.fiyat) > 0 ? v : (v ? undefined : null); Object.keys(set).forEach((k) => set[k] === undefined && delete set[k]);
    if (!Object.keys(set).length) { msj('krFM', 'Değişiklik yok.'); return; } try { const r = await sipApi('/apps/currency/prices', 'PUT', { set }); DEG = {}; await fiyatYukle(true); msj('krFM', `✓ ${r.degisen} kayıt güncellendi. Fiyatlar bir sonraki güncellemede ya da “Şimdi uygula” ile değişir.`); } catch (z) { msj('krFM', z.message, 1); } };
  const fiyatYukle = async (taze) => { if (!D) return; if (!PR) $e('krFL').innerHTML = '<tr><td class="kN" style="padding:18px">Yükleniyor…</td></tr>'; await urunYukle(); if (taze || !FY) FY = await sipApi('/apps/currency/prices', 'GET'); fiyatCiz(); topluSec(); };
  const topluSec = () => { if (!PR) { $e('krTd').innerHTML = ''; urunYukle().then(topluSec); return; } const k = $e('krTk').value, S = k === 'kategori' ? KATL() : [...new Set(PR.map((u) => u.brand).filter(Boolean))].sort().map((b) => [b, b]); $e('krTd').innerHTML = S.map(([a, b]) => `<option value="${esc(a)}">${esc(b)}</option>`).join(''); };
  $e('krTk').addEventListener('change', topluSec);
  const toplu = async (sil) => { const k = $e('krTk').value, v = { para: $e('krTp').value, sil: !!sil }; v[k] = $e('krTd').value; try { const r = await sipApi('/apps/currency/prices', 'PUT', { toplu: v }); FY = null; await fiyatYukle(true); msj('krM', sil ? `✓ ${r.degisen} kaydın döviz fiyatı kaldırıldı; bu ürünler TL fiyatla devam eder.` : `✓ ${r.degisen} ürün/seçenek ${v.para} fiyatına çevrildi.`); } catch (z) { msj('krM', z.message, 1); } };
  $e('krTa').onclick = () => toplu(false); $e('krTs').onclick = (e) => iki(e.target, () => toplu(true));
  // geçmiş
  const gecmisYukle = async () => { let G = []; try { G = await sipApi('/apps/currency/history', 'GET'); } catch (z) { msj('krM', z.message, 1); return; } await urunYukle(); const ad = (an) => { const [sl, d] = an.split('|'), u = (PR || []).find((x) => x.slug === sl); return (u ? u.name : sl) + (d ? ' – ' + d : ''); };
    $e('krGa').disabled = !G.some((x) => !x.geri_alindi);
    $e('krGL').innerHTML = G.length ? G.map((g) => `<details class="krGi"><summary><b>${trh(g.t)}</b><span class="k2D ${g.kaynak === 'elle' ? 'p' : 'a'}">${g.kaynak === 'elle' ? 'Elle' : 'Otomatik'}</span><span>${g.sayi} fiyat</span><small>${esc(g.bulten || '')} · ${Object.entries(g.kurlar || {}).filter(([, v]) => v).slice(0, 4).map(([k, v]) => k + ' ' + sy(v)).join(' · ')}</small>${g.geri_alindi ? `<span class="k2D p">Geri alındı · ${trh(g.geri_alindi)}</span>` : ''}</summary>
      <div style="overflow-x:auto;padding:0 12px 12px"><table class="t"><tr><th>Ürün</th><th class="num">Eski</th><th class="num">Yeni</th></tr>${g.degisen.slice(0, 300).map(([an, a, b]) => `<tr><td>${esc(ad(an))}</td><td class="num">${tl(a)}</td><td class="num"><b>${tl(b)}</b></td></tr>`).join('')}</table></div></details>`).join('') : '<p class="kN" style="margin:0">Henüz fiyat güncellemesi yapılmadı.</p>'; };
  $e('krGa').onclick = (e) => iki(e.target, async () => { try { const r = await sipApi('/apps/currency/undo', 'POST', {}); await gecmisYukle(); FY = null; msj('krM', `✓ ${r.geri} fiyat eski haline döndü.` + (r.atlanan ? ` ${r.atlanan} fiyat sonradan değiştirildiği için korundu.` : '')); } catch (z) { msj('krM', z.message, 1); } });
  const yukle = async () => { try { D = await sipApi('/apps/currency', 'GET'); ciz(); } catch (z) { msj('krM', z.message, 1); } };
  const ac = () => { if ((location.hash || '').slice(1).split('/')[0] === 'kur') { yukle(); FY = null; } };
  addEventListener('hashchange', ac); ac();
  sipApi('/apps/currency', 'GET').then((d) => document.querySelectorAll('a[data-v="kur"]').forEach((x) => { x.style.display = d.ayar.aktif ? '' : 'none'; })).catch(() => {});
})();
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
s = s.replace("const UYG = ['oyun', 'dropshipping', 'stok-tahmini', 'on-siparis', 'soru-cevap', 'davet', 'bayi', 'baski', 'moda', 'urunbul']", "const UYG = ['oyun', 'dropshipping', 'stok-tahmini', 'on-siparis', 'soru-cevap', 'davet', 'bayi', 'baski', 'moda', 'urunbul', 'kur']")
open(P, 'w', encoding='utf-8').write(s); print('kur panel ok')
