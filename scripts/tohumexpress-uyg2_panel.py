# Uygulamalar (UYG2_PANEL): Adede göre indirim, Ürün soru-cevap, Arkadaşını getir, Bayi / toptan fiyat — Uygulamalar'da ayrı kartlar,
# menü bağlantıları ve yönetim sayfaları (#soru-cevap, #davet, #bayi). API: uygulama2.js (/apps/qty-discount, /apps/qa, /apps/referral, /apps/dealer).
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'UYG2_PANEL' in s:
    print('zaten'); raise SystemExit
R = [
 # Uygulama kartları
 ("""'#7c3aed', SVG('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'), 'Ürünler']];""",
  """'#7c3aed', SVG('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'), 'Ürünler'],
    ['adet', 'kampanyalar', 'Adede göre indirim', 'Çok adet alana kademeli indirim: ör. 10 adet ve üzeri %5, 25 adet ve üzeri %8.', ['Kampanyalar › yeni kampanya › “Adede göre” türü', 'Aynı üründen ya da kapsamdaki toplam adede göre', 'Yüzde ya da adet başına TL indirim', 'Ürün sayfasında kademe bilgisi'], '#0e7490', SVG('<path d="M4 18h4V10H4zM10 18h4V6h-4zM16 18h4V3h-4z"/>'), 'Kampanyalar'],
    ['soru', 'soru-cevap', 'Ürün soru-cevap', 'Müşteriler ürün sayfasından soru sorar; siz panelden yanıtlarsınız, yanıt sayfada yayınlanır.', ['Ad, e-posta, telefon: zorunlu / isteğe bağlı / alınmasın', 'Yanıtlanınca müşteriye e-posta', 'Yayınla, gizle, sil', 'Yeni soruda size bildirim'], '#be185d', SVG('<path d="M4 5h16v11H8l-4 4z"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5M12 15h.01"/>'), 'Ürünler'],
    ['davet', 'davet', 'Arkadaşını getir', 'Üyeye özel davet kodu: arkadaş ilk siparişinde indirim alır, getirene mağaza puanı tanımlanır.', ['Hesabım’da kod, bağlantı ve WhatsApp paylaşımı', 'Arkadaşa % ya da TL indirim, en az sepet tutarı', 'Getirene sabit TL ya da sipariş % puan (teslimde)', 'İptal/iadede ödül geri alınır'], '#b45309', SVG('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M19 8v6M16 11h6"/>'), 'İndirimler'],
    ['bayi', 'bayi', 'Bayi / toptan fiyat', 'Bayi ve toptan müşterilere ayrı fiyat seviyesi; giriş yapınca bayi fiyatını görürler.', ['Seviye başına indirim oranı ve en az sipariş tutarı', 'Ürüne özel bayi fiyatı', 'Bayi başvuru formu ve onay e-postası', 'Kampanya/kuponla birleşsin ya da birleşmesin'], '#334155', SVG('<path d="M3 21V9l9-6 9 6v12"/><path d="M9 21v-6h6v6"/>'), 'Müşteriler']];"""),
 ("const menu = () => { const es = { oyun: D.oyun, 'stok-tahmini': D.stok, dropshipping: D.drop, 'on-siparis': D.onsiparis };",
  "const menu = () => { const es = { oyun: D.oyun, 'stok-tahmini': D.stok, dropshipping: D.drop, 'on-siparis': D.onsiparis, 'soru-cevap': D.soru, davet: D.davet, bayi: D.bayi };"),
 ("else if (k === 'onsiparis') await sipApi('/apps/preorder', 'PUT', { aktif: on }); }",
  "else if (k === 'onsiparis') await sipApi('/apps/preorder', 'PUT', { aktif: on }); else if (k === 'adet') await sipApi('/apps/qty-discount', 'PUT', { aktif: on }); else if (k === 'soru') await sipApi('/apps/qa', 'PUT', { aktif: on }); else if (k === 'davet') await sipApi('/apps/referral', 'PUT', { aktif: on }); else if (k === 'bayi') await sipApi('/apps/dealer', 'PUT', { aktif: on }); }"),
 # Menü bağlantıları
 ('<a href="#on-siparis" data-v="on-siparis">Ön sipariş</a>', '<a href="#on-siparis" data-v="on-siparis">Ön sipariş</a><a href="#soru-cevap" data-v="soru-cevap" style="display:none">Soru-cevap</a>'),
 ('<a href="#kampanyalar" data-v="kampanyalar">Kampanyalar</a>', '<a href="#kampanyalar" data-v="kampanyalar">Kampanyalar</a><a href="#davet" data-v="davet" style="display:none">Arkadaşını getir</a>'),
 ('<a href="#musteri-gruplari" data-v="musteri-gruplari">Müşteri grupları</a>', '<a href="#musteri-gruplari" data-v="musteri-gruplari">Müşteri grupları</a><a href="#bayi" data-v="bayi" style="display:none">Bayiler</a>'),
 ("const BASLIK = { 'ozel-tahsilat': 'Özel tahsilat',", "const BASLIK = { 'soru-cevap': 'Ürün soru-cevap', davet: 'Arkadaşını getir', bayi: 'Bayi / toptan fiyat', 'ozel-tahsilat': 'Özel tahsilat',"),
]
for a, b in R:
    assert s.count(a) == 1, a[:70]
    s = s.replace(a, b, 1)

SEC = """<section id="v-soru-cevap"><div class="k2Ust"><a href="#urunler" class="g" aria-label="Geri">←</a><span class="y"><a href="#urunler">Ürünler</a> › <b>Soru-cevap</b></span><span class="sg"><label class="kSw" style="margin:0;padding:0;border:0"><input type="checkbox" id="sqA"><span class="kT"></span><span><b id="sqAd">Kapalı</b></span></label><button class="btn pri" type="button" id="sqK">Kaydet</button></span></div><div id="sqM" class="kMsj"></div>
 <div class="u2G"><div><div class="card kK"><h3>Sorular</h3><div class="u2Tab" id="sqTab"></div><div id="sqL"><p class="kN">Yükleniyor…</p></div></div></div>
 <div><div class="card kK"><h3>Müşteriden istenecek bilgiler</h3><p class="kN" style="margin:-6px 0 12px">Soru formunda hangi bilgilerin isteneceğini seçin. Yanıtı iletebilmek için e-posta ya da telefondan en az biri alınmalı.</p><div id="sqAl"></div>
   <label class="kSw"><input type="checkbox" id="sqB"><span class="kT"></span><span><b>Yeni soruda bana e-posta gönder</b><small>Ayarlar › E-posta'daki bildirim adresine gider.</small></span></label></div>
  <div class="card kK u2Bil"><h3>Nasıl çalışır?</h3><ol><li>Müşteri ürün sayfasındaki “Soru sor” düğmesiyle sorusunu gönderir.</li><li>Soru burada “Bekleyen” olarak görünür.</li><li>Yanıtı yazıp kaydettiğinizde soru ürün sayfasında yayınlanır, müşteriye e-posta gider.</li><li>İstemediğiniz soruyu gizleyebilir ya da silebilirsiniz.</li></ol></div></div></div></section>
<section id="v-davet"><div class="k2Ust"><a href="#kampanyalar" class="g" aria-label="Geri">←</a><span class="y"><b>Arkadaşını getir</b></span><span class="sg"><label class="kSw" style="margin:0;padding:0;border:0"><input type="checkbox" id="dvA"><span class="kT"></span><span><b id="dvAd">Kapalı</b></span></label><button class="btn pri" type="button" id="dvK">Kaydet</button></span></div><div id="dvM" class="kMsj"></div>
 <div class="u2G"><div>
  <div class="card kK"><h3>Davet edilen arkadaşa indirim</h3><p class="kN" style="margin:-6px 0 12px">Arkadaş, davet kodunu ilk siparişinde ödeme sayfasındaki kupon alanına yazar (davet bağlantısıyla gelirse kod kendiliğinden eklenir).</p>
   <div class="kSec4 iki" id="dvGT"><button type="button" data-v="yuzde"><i>%</i>Yüzde</button><button type="button" data-v="tutar"><i>₺</i>Tutar</button></div>
   <div class="two" style="margin-top:12px"><label class="f"><span id="dvGL">İndirim (%)</span><input id="dvGD" inputmode="decimal" placeholder="10"></label><label class="f">En az sepet tutarı (TL)<input id="dvGM" inputmode="decimal" placeholder="0 = sınır yok"></label></div></div>
  <div class="card kK"><h3>Davet edene ödül</h3><p class="kN" style="margin:-6px 0 12px">Arkadaşın ilk siparişi teslim edilince davet edenin hesabına mağaza puanı tanımlanır ve e-postayla bildirilir. Sipariş tamamen iptal ya da iade edilirse ödül geri alınır.</p>
   <div class="kSec4 iki" id="dvOT"><button type="button" data-v="tutar"><i>₺</i>Sabit puan (TL)</button><button type="button" data-v="yuzde"><i>%</i>Sipariş tutarının %’si</button></div>
   <div class="two" style="margin-top:12px"><label class="f"><span id="dvOL">Ödül (TL)</span><input id="dvOD" inputmode="decimal" placeholder="50"></label></div></div>
  <div class="card kK"><h3>Davetle gelen siparişler</h3><div id="dvL"><p class="kN">Yükleniyor…</p></div></div></div>
 <div><div class="card kK u2Bil"><h3>Müşteri ne görür?</h3><ol><li>Üye, Hesabım’da kendine özel davet kodunu ve bağlantısını görür; kopyalar ya da WhatsApp’tan paylaşır.</li><li>Arkadaş bağlantıyla gelir, ilk siparişinde indirimi alır. Kod yalnız ilk siparişte ve kendi kodunuz dışında geçerlidir.</li><li>Sipariş teslim edilince davet edene puan tanımlanır.</li></ol><p class="kN">Kural Mesafeli Satış Sözleşmesi 9.17’deki mağaza puanı hükmüne tabidir.</p></div></div></div></section>
<section id="v-bayi"><div class="k2Ust"><a href="#musteriler" class="g" aria-label="Geri">←</a><span class="y"><a href="#musteriler">Müşteriler</a> › <b>Bayiler</b></span><span class="sg"><label class="kSw" style="margin:0;padding:0;border:0"><input type="checkbox" id="byA"><span class="kT"></span><span><b id="byAd">Kapalı</b></span></label><button class="btn pri" type="button" id="byK">Kaydet</button></span></div><div id="byM" class="kMsj"></div>
 <div class="card kK"><h3>Fiyat seviyeleri</h3><p class="kN" style="margin:-6px 0 12px">Her bayi bir seviyeye bağlıdır. Seviyenin indirim oranı tüm ürünlere uygulanır; aşağıda ürüne özel bayi fiyatı tanımlarsanız o ürün için o fiyat geçer.</p><div id="bySv"></div><button type="button" class="btn" id="bySvE">+ Seviye ekle</button>
  <label class="kSw" style="margin-top:10px"><input type="checkbox" id="byBr"><span class="kT"></span><span><b>Kampanya ve kuponlarla birleşsin</b><small>Kapalıyken bayi siparişinde yalnız bayi fiyatı uygulanır; kampanya ve kupon kullanılamaz.</small></span></label>
  <label class="kSw"><input type="checkbox" id="byBs"><span class="kT"></span><span><b>Bayi başvuru formu açık</b><small>Başvuru sayfası: <a href="/bayi-basvuru" target="_blank">/bayi-basvuru</a> · Hesabım’da da bağlantı görünür.</small></span></label></div>
 <div class="card kK"><h3>Başvurular <span class="u2S" id="byBsS"></span></h3><div id="byBL"></div></div>
 <div class="card kK"><h3>Bayiler <span class="u2S" id="byLS"></span></h3><div id="byL"></div>
  <details class="u2Ek"><summary>+ Bayi ekle</summary><div class="u2F"><label class="f">E-posta *<input id="byYE" type="email"></label><label class="f">Firma<input id="byYF"></label><label class="f">Yetkili<input id="byYA"></label><label class="f">Telefon<input id="byYT" inputmode="tel"></label><label class="f">İl<input id="byYI"></label><label class="f">Seviye<select id="byYS"></select></label></div>
   <label class="kSw"><input type="checkbox" id="byYB" checked><span class="kT"></span><span><b>Bayiye e-postayla bildir</b></span></label><button type="button" class="btn pri" id="byYK">Bayiyi ekle</button></details></div>
 <div class="card kK"><h3>Ürüne özel bayi fiyatları</h3><div class="u2F u2F4"><label class="f">Seviye<select id="byFS"></select></label><label class="f">Ürün<input id="byFU" list="byFUL" autocomplete="off" placeholder="Ürün adını yazıp seçin"><datalist id="byFUL"></datalist></label><label class="f">Bayi fiyatı (TL, KDV dahil)<input id="byFF" inputmode="decimal"></label><button type="button" class="btn pri" id="byFK" style="align-self:end">Ekle</button></div><div id="byFL"></div></div></section>
"""
a = '<section id="v-on-siparis">'
assert s.count(a) == 1
s = s.replace(a, SEC + a, 1)

CSS = """<style>/* UYG2_PANEL */
.u2G{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:16px;align-items:start}
.u2Bil ol{margin:0;padding-left:18px;font-size:13.5px;line-height:1.6;color:#334155}.u2Bil p{margin:10px 0 0}
.u2Tab{display:flex;gap:6px;flex-wrap:wrap;margin:-4px 0 12px}.u2Tab button{border:1px solid var(--line);background:#fff;border-radius:999px;padding:6px 12px;font:inherit;font-size:13px;cursor:pointer;color:#334155}.u2Tab button.on{background:#0f172a;color:#fff;border-color:#0f172a}
.sqI{border:1px solid var(--line);border-radius:12px;padding:14px;margin-bottom:10px;background:#fff}.sqI .u{font-size:12.5px;color:var(--muted);display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap}.sqI .u a{color:#1d4ed8;text-decoration:none;font-weight:600}
.sqI .s{font-weight:600;margin:6px 0;font-size:14.5px;white-space:pre-wrap}.sqI .k{font-size:12.5px;color:#475569;display:flex;gap:10px;flex-wrap:wrap;margin-bottom:10px}.sqI textarea{width:100%;min-height:70px;border:1px solid var(--line);border-radius:10px;padding:9px 10px;font:inherit;font-size:14px;resize:vertical}
.sqI .a{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:8px}.sqI .a .kMsj{margin-left:auto;font-size:12.5px}
.sqAl{display:grid;grid-template-columns:minmax(0,1fr);gap:6px;margin-bottom:12px;font-size:13.5px;font-weight:600}.sqAl .kSec4{grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:6px}.sqAl .kSec4 button{padding:8px 6px;font-size:13px;min-height:0;justify-content:center;text-align:center}.sqAl .kSec4 button i{display:none}
.u2S{font-size:12px;font-weight:600;color:var(--muted);margin-left:6px}
.u2F{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px;margin:10px 0}.u2F4{grid-template-columns:160px minmax(0,1fr) 170px auto}
.u2Ek{margin-top:12px;border-top:1px solid var(--line);padding-top:10px}.u2Ek summary{cursor:pointer;font-weight:600;color:#1d4ed8;font-size:14px}
.bySvR{display:grid;grid-template-columns:minmax(0,1fr) 130px 170px auto;gap:10px;align-items:end;margin-bottom:10px}.bySvR>label,.u2F>label{min-width:0}.bySvR input,.u2F input,.u2F select{width:100%;min-width:0;box-sizing:border-box}.bySvR .sS{height:44px}
.u2F4{align-items:end}.u2F4>.btn{height:44px}
#v-bayi table select{height:34px;border:1px solid var(--line);border-radius:8px;padding:0 8px;background:#fff;font:inherit;font-size:13px;color:inherit}
@media (max-width:1000px){.u2G{grid-template-columns:minmax(0,1fr)}.u2F4{grid-template-columns:minmax(0,1fr)}.bySvR{grid-template-columns:1fr 1fr}}
</style></head>"""
s = s.replace('</head>', CSS, 1)

JS = r"""
// ---------- UYG2_PANEL ----------
(function () {
  const $e = (x) => document.getElementById(x); if (!$e('v-soru-cevap')) return;
  const tlx = (n) => (+n || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' TL';
  const msj = (id, t, h) => { const m = $e(id); if (m) m.innerHTML = t ? `<span style="color:${h ? 'var(--red)' : 'var(--g)'}">${esc(t)}</span>` : ''; };
  const iki = (b, f) => { if (!b.dataset.on) { b.dataset.on = 1; b.dataset.e = b.textContent; b.textContent = 'Emin misiniz? Tekrar basın'; setTimeout(() => { if (b.isConnected) { delete b.dataset.on; b.textContent = b.dataset.e; } }, 4000); return; } f(); };
  const seg = (id, v) => { const g = $e(id); g.dataset.v = v; g.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.v === v)); };
  const segBag = (id, cb) => $e(id).addEventListener('click', (e) => { const b = e.target.closest('button[data-v]'); if (b) { seg(id, b.dataset.v); cb && cb(); } });
  const tarih = (t) => t ? new Date(t).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' }) : '';
  const durumYaz = (id, adId, on) => { $e(id).checked = !!on; $e(adId).textContent = on ? 'Açık' : 'Kapalı'; };
  // ===== Soru-cevap =====
  let SQ = null, sqF = 'bekliyor';
  const ALAN = [['ad', 'Ad soyad'], ['eposta', 'E-posta'], ['tel', 'Telefon']], KUR = [['zorunlu', 'Zorunlu'], ['istege', 'İsteğe bağlı'], ['gizli', 'Alınmasın']];
  const sqCiz = () => { const A = SQ.ayar; durumYaz('sqA', 'sqAd', A.aktif); $e('sqB').checked = !!A.bildir;
    $e('sqAl').innerHTML = ALAN.map(([k, ad]) => `<div class="sqAl"><span>${ad}</span><div class="kSec4" id="sqAl_${k}">${KUR.map(([v, t]) => `<button type="button" data-v="${v}">${t}</button>`).join('')}</div></div>`).join('');
    ALAN.forEach(([k]) => { seg('sqAl_' + k, A.alanlar[k]); segBag('sqAl_' + k); }); sqListe(); };
  const sqListe = () => { const L = SQ.liste, say = (d) => L.filter((q) => q.durum === d).length;
    $e('sqTab').innerHTML = [['bekliyor', 'Bekleyen'], ['yayinda', 'Yayında'], ['gizli', 'Gizli'], ['hepsi', 'Tümü']].map(([v, t]) => `<button type="button" data-f="${v}" class="${sqF === v ? 'on' : ''}">${t} (${v === 'hepsi' ? L.length : say(v)})</button>`).join('');
    const G = L.filter((q) => sqF === 'hepsi' || q.durum === sqF);
    $e('sqL').innerHTML = G.length ? G.map((q) => `<div class="sqI" data-id="${q.id}"><div class="u"><a href="/${encodeURI(q.slug)}" target="_blank" rel="noopener">${esc(q.urun_ad || q.slug)} ↗</a><span>${tarih(q.t)} · ${{ bekliyor: 'Bekliyor', yayinda: 'Yayında', gizli: 'Gizli' }[q.durum] || q.durum}</span></div>
      <p class="s">${esc(q.soru)}</p><div class="k">${q.ad ? `<span>👤 ${esc(q.ad)}</span>` : ''}${q.eposta ? `<span>✉ ${esc(q.eposta)}</span>` : ''}${q.tel ? `<span>☎ ${esc(q.tel)}</span>` : ''}${!q.eposta && !q.tel ? '<span>İletişim bilgisi yok</span>' : ''}</div>
      <textarea placeholder="Yanıtınızı yazın…" maxlength="2000">${esc(q.cevap || '')}</textarea><div class="a"><button type="button" class="btn pri" data-x="yanit">${q.cevap ? 'Yanıtı güncelle' : 'Yanıtla ve yayınla'}</button>${q.durum === 'yayinda' ? '<button type="button" class="btn" data-x="gizle">Gizle</button>' : q.cevap ? '<button type="button" class="btn" data-x="yayinla">Yayınla</button>' : ''}<button type="button" class="btn" data-x="sil" style="color:var(--red)">Sil</button><span class="kMsj"></span></div></div>`).join('')
      : `<p class="kN" style="margin:0">${sqF === 'bekliyor' ? 'Bekleyen soru yok.' : 'Bu listede soru yok.'}</p>`; };
  $e('sqTab').addEventListener('click', (e) => { const b = e.target.closest('[data-f]'); if (b) { sqF = b.dataset.f; sqListe(); } });
  $e('sqL').addEventListener('click', async (e) => { const b = e.target.closest('[data-x]'); if (!b) return; const k = b.closest('.sqI'), id = k.dataset.id, m = k.querySelector('.kMsj'), x = b.dataset.x;
    const yap = async (v) => { b.disabled = true; try { const r = await sipApi('/apps/qa/' + id, x === 'sil' ? 'DELETE' : 'PATCH', v); if (x === 'sil') SQ.liste = SQ.liste.filter((q) => q.id !== id); else { const i = SQ.liste.findIndex((q) => q.id === id); SQ.liste[i] = r; }
        sqListe(); if (r && r.bildirim) msj('sqM', 'Yanıt kaydedildi ve müşteriye e-posta gönderildi.'); else if (x === 'yanit') msj('sqM', 'Yanıt kaydedildi ve ürün sayfasında yayınlandı.'); } catch (z) { b.disabled = false; m.innerHTML = `<span style="color:var(--red)">${esc(z.message)}</span>`; } };
    if (x === 'yanit') { const c = k.querySelector('textarea').value.trim(); if (!c) { m.innerHTML = '<span style="color:var(--red)">Yanıt yazın.</span>'; return; } yap({ cevap: c, durum: 'yayinda' }); }
    else if (x === 'gizle') yap({ durum: 'gizli' }); else if (x === 'yayinla') yap({ durum: 'yayinda' }); else if (x === 'sil') iki(b, () => yap()); });
  $e('sqK').onclick = async () => { const v = { aktif: $e('sqA').checked, bildir: $e('sqB').checked, alanlar: Object.fromEntries(ALAN.map(([k]) => [k, $e('sqAl_' + k).dataset.v])) };
    try { SQ.ayar = await sipApi('/apps/qa', 'PUT', v); sqCiz(); msj('sqM', '✓ Kaydedildi.'); } catch (z) { msj('sqM', z.message, 1); } };
  $e('sqA').addEventListener('change', () => { $e('sqAd').textContent = $e('sqA').checked ? 'Açık' : 'Kapalı'; });
  const sqYukle = async () => { try { SQ = await sipApi('/apps/qa', 'GET'); sqCiz(); } catch (z) { msj('sqM', z.message, 1); } };
  // ===== Arkadaşını getir =====
  let DV = null;
  const dvEt = () => { $e('dvGL').textContent = $e('dvGT').dataset.v === 'tutar' ? 'İndirim (TL)' : 'İndirim (%)'; $e('dvOL').textContent = $e('dvOT').dataset.v === 'yuzde' ? 'Ödül (sipariş tutarının %’si)' : 'Ödül (TL)'; };
  segBag('dvGT', dvEt); segBag('dvOT', dvEt);
  const dvCiz = () => { const A = DV.ayar; durumYaz('dvA', 'dvAd', A.aktif); seg('dvGT', A.gelen.tur); seg('dvOT', A.getiren.tur); $e('dvGD').value = A.gelen.deger || ''; $e('dvGM').value = +A.gelen.min || ''; $e('dvOD').value = A.getiren.deger || ''; dvEt();
    const L = DV.log || []; $e('dvL').innerHTML = L.length ? `<table class="t"><tr><th>Tarih</th><th>Sipariş</th><th>Davet eden</th><th>Kod</th><th class="num">Ödül</th></tr>${L.map((x) => `<tr><td>${tarih(x.t)}</td><td><a href="javascript:sipDet('#${esc(x.no)}')">#${esc(x.no)}</a></td><td>${esc(x.getiren)}</td><td>${esc(x.kod || '')}</td><td class="num" style="color:${x.odul < 0 ? 'var(--red)' : 'inherit'}">${x.odul < 0 ? '−' + tlx(-x.odul) + ' (geri alındı)' : tlx(x.odul)}</td></tr>`).join('')}</table>` : '<p class="kN" style="margin:0">Henüz davetle tamamlanan sipariş yok. Ödül, davetle gelen ilk sipariş teslim edilince burada görünür.</p>'; };
  $e('dvA').addEventListener('change', () => { $e('dvAd').textContent = $e('dvA').checked ? 'Açık' : 'Kapalı'; });
  $e('dvK').onclick = async () => { const v = { aktif: $e('dvA').checked, gelen: { tur: $e('dvGT').dataset.v, deger: $e('dvGD').value, min: $e('dvGM').value }, getiren: { tur: $e('dvOT').dataset.v, deger: $e('dvOD').value } };
    try { DV.ayar = await sipApi('/apps/referral', 'PUT', v); dvCiz(); msj('dvM', '✓ Kaydedildi.'); } catch (z) { msj('dvM', z.message, 1); } };
  const dvYukle = async () => { try { DV = await sipApi('/apps/referral', 'GET'); dvCiz(); } catch (z) { msj('dvM', z.message, 1); } };
  // ===== Bayi =====
  let BY = null, URL_ = null;
  const svSec = (sel, v) => (BY.ayar.seviyeler || []).map((s) => `<option value="${esc(s.id)}"${s.id === v ? ' selected' : ''}>${esc(s.ad)}</option>`).join('');
  const byCiz = () => { const A = BY.ayar; durumYaz('byA', 'byAd', A.aktif); $e('byBr').checked = !!A.birlesir; $e('byBs').checked = !!A.basvuru;
    $e('bySv').innerHTML = (A.seviyeler || []).map((s) => `<div class="bySvR" data-id="${esc(s.id)}"><label class="f" style="margin:0">Seviye adı<input class="sA" value="${esc(s.ad)}" maxlength="40"></label><label class="f" style="margin:0">İndirim (%)<input class="sO" inputmode="decimal" value="${s.oran}"></label><label class="f" style="margin:0">En az sipariş (TL)<input class="sM" inputmode="decimal" value="${+s.min || ''}" placeholder="0 = sınır yok"></label><button type="button" class="btn sS">Sil</button></div>`).join('');
    $e('byYS').innerHTML = svSec(); $e('byFS').innerHTML = svSec();
    const B = (BY.basvuru || []).filter((b) => b.durum === 'bekliyor'); $e('byBsS').textContent = B.length ? B.length + ' bekleyen' : '';
    $e('byBL').innerHTML = B.length ? `<table class="t"><tr><th>Firma</th><th>Yetkili</th><th>İletişim</th><th>İl</th><th>Not</th><th>Tarih</th><th></th></tr>${B.map((b) => `<tr data-b="${esc(b.id)}"><td><b>${esc(b.firma)}</b>${b.vkn ? `<br><small class="kN">VKN ${esc(b.vkn)}</small>` : ''}</td><td>${esc(b.ad)}</td><td>${esc(b.eposta)}<br><small class="kN">${esc(b.tel)}</small></td><td>${esc(b.il || '')}</td><td style="max-width:220px;white-space:pre-wrap">${esc(b.not || '')}</td><td>${tarih(b.t)}</td><td class="num" style="white-space:nowrap"><select class="bS">${svSec()}</select> <button type="button" class="btn pri" data-x="onay">Onayla</button> <button type="button" class="btn" data-x="red">Reddet</button></td></tr>`).join('')}</table>` : '<p class="kN" style="margin:0">Bekleyen başvuru yok.</p>';
    const L = BY.liste || []; $e('byLS').textContent = L.length ? L.length + ' bayi' : '';
    $e('byL').innerHTML = L.length ? `<table class="t"><tr><th>Firma</th><th>E-posta</th><th>Telefon</th><th>İl</th><th>Seviye</th><th></th></tr>${L.map((b) => `<tr data-e="${esc(b.eposta)}"><td><b>${esc(b.firma || '—')}</b><br><small class="kN">${esc(b.ad || '')}</small></td><td>${esc(b.eposta)}</td><td>${esc(b.tel || '')}</td><td>${esc(b.il || '')}</td><td><select class="lS">${svSec(null, b.seviye)}</select></td><td class="num"><button type="button" class="btn" data-x="sil" style="color:var(--red)">Kaldır</button></td></tr>`).join('')}</table>` : '<p class="kN" style="margin:0">Henüz bayi yok. Başvuruyu onaylayarak ya da aşağıdan e-postayla ekleyebilirsiniz. Bayi, bu e-postayla üye girişi yapınca bayi fiyatını görür.</p>';
    const F = BY.fiyat || {}, R = []; Object.entries(F).forEach(([sv, M]) => Object.entries(M || {}).forEach(([an, f]) => R.push([sv, an, f])));
    $e('byFL').innerHTML = R.length ? `<table class="t"><tr><th>Seviye</th><th>Ürün</th><th class="num">Bayi fiyatı</th><th></th></tr>${R.map(([sv, an, f]) => `<tr data-s="${esc(sv)}" data-a="${esc(an)}"><td>${esc(((A.seviyeler || []).find((x) => x.id === sv) || {}).ad || sv)}</td><td>${esc(urunAd(an))}</td><td class="num">${tlx(f)}</td><td class="num"><button type="button" class="btn" data-x="fsil">Kaldır</button></td></tr>`).join('')}</table>` : '<p class="kN" style="margin:0">Ürüne özel bayi fiyatı yok; tüm ürünlerde seviyenin indirim oranı geçerli.</p>'; };
  const urunAd = (an) => { const [sl, vn] = String(an).split('|'), u = (URL_ || []).find((x) => x.slug === sl); return (u ? u.name : sl) + (vn ? ' – ' + vn : ''); };
  const urunYukle = async () => { if (URL_) return; URL_ = []; for (let pg = 1; pg < 10; pg++) { let d = []; try { d = await sipApi('/products?per_page=200&page=' + pg, 'GET'); } catch (z) { break; } if (!d || !d.length) break; URL_.push(...d); if (d.length < 200) break; }
    $e('byFUL').innerHTML = URL_.flatMap((u) => (u.variants && u.variants.length > 1 ? u.variants.map((v) => `<option value="${esc(u.name + ' – ' + v.variant_name)}">`) : [`<option value="${esc(u.name)}">`])).join(''); };
  const urunAnahtar = (ad) => { for (const u of URL_ || []) { if (u.name === ad) return u.slug; for (const v of u.variants || []) if (u.name + ' – ' + v.variant_name === ad) return u.slug + '|' + v.variant_name; } return null; };
  const svTopla = () => [...$e('bySv').querySelectorAll('.bySvR')].map((r) => ({ id: r.dataset.id, ad: r.querySelector('.sA').value, oran: r.querySelector('.sO').value, min: r.querySelector('.sM').value }));
  $e('bySvE').onclick = () => { $e('bySv').insertAdjacentHTML('beforeend', `<div class="bySvR" data-id=""><label class="f" style="margin:0">Seviye adı<input class="sA" maxlength="40" placeholder="ör. Altın bayi"></label><label class="f" style="margin:0">İndirim (%)<input class="sO" inputmode="decimal"></label><label class="f" style="margin:0">En az sipariş (TL)<input class="sM" inputmode="decimal" placeholder="0 = sınır yok"></label><button type="button" class="btn sS">Sil</button></div>`); };
  $e('bySv').addEventListener('click', (e) => { const b = e.target.closest('.sS'); if (b) iki(b, () => b.closest('.bySvR').remove()); });
  $e('byA').addEventListener('change', () => { $e('byAd').textContent = $e('byA').checked ? 'Açık' : 'Kapalı'; });
  $e('byK').onclick = async () => { try { BY.ayar = await sipApi('/apps/dealer', 'PUT', { aktif: $e('byA').checked, birlesir: $e('byBr').checked, basvuru: $e('byBs').checked, seviyeler: svTopla() }); byCiz(); msj('byM', '✓ Kaydedildi.'); } catch (z) { msj('byM', z.message, 1); } };
  const bayiYaz = async (v, ok) => { try { BY.liste = await sipApi('/apps/dealer/dealers', 'PUT', v); if (v.basvuru) BY.basvuru = (await sipApi('/apps/dealer', 'GET')).basvuru; byCiz(); msj('byM', ok); } catch (z) { msj('byM', z.message, 1); } };
  $e('byYK').onclick = () => bayiYaz({ eposta: $e('byYE').value, firma: $e('byYF').value, ad: $e('byYA').value, tel: $e('byYT').value, il: $e('byYI').value, seviye: $e('byYS').value, bildir: $e('byYB').checked }, '✓ Bayi eklendi.');
  $e('byL').addEventListener('change', (e) => { const s2 = e.target.closest('.lS'); if (!s2) return; const e2 = s2.closest('tr').dataset.e, b = BY.liste.find((x) => x.eposta === e2); bayiYaz({ ...b, seviye: s2.value }, '✓ Seviye güncellendi.'); });
  $e('byL').addEventListener('click', (e) => { const b = e.target.closest('[data-x="sil"]'); if (b) iki(b, () => bayiYaz({ eposta: b.closest('tr').dataset.e, sil: true }, '✓ Bayi kaldırıldı.')); });
  $e('byBL').addEventListener('click', async (e) => { const b = e.target.closest('[data-x]'); if (!b) return; const tr = b.closest('tr'), x = BY.basvuru.find((y) => y.id === tr.dataset.b);
    if (b.dataset.x === 'onay') bayiYaz({ eposta: x.eposta, firma: x.firma, ad: x.ad, tel: x.tel, il: x.il, seviye: tr.querySelector('.bS').value, bildir: true, basvuru: x.id }, '✓ Başvuru onaylandı, bayiye e-posta gönderildi.');
    else iki(b, async () => { try { BY.basvuru = await sipApi('/apps/dealer/applications', 'PUT', { id: x.id, durum: 'reddedildi' }); byCiz(); msj('byM', 'Başvuru reddedildi.'); } catch (z) { msj('byM', z.message, 1); } }); });
  $e('byFK').onclick = async () => { const an = urunAnahtar($e('byFU').value.trim()); if (!an) { msj('byM', 'Listeden bir ürün seçin.', 1); return; }
    try { BY.fiyat = await sipApi('/apps/dealer/prices', 'PUT', { seviye: $e('byFS').value, anahtar: an, fiyat: $e('byFF').value }); $e('byFU').value = ''; $e('byFF').value = ''; byCiz(); msj('byM', '✓ Bayi fiyatı eklendi.'); } catch (z) { msj('byM', z.message, 1); } };
  $e('byFL').addEventListener('click', (e) => { const b = e.target.closest('[data-x="fsil"]'); if (!b) return; const tr = b.closest('tr'); iki(b, async () => { try { BY.fiyat = await sipApi('/apps/dealer/prices', 'PUT', { seviye: tr.dataset.s, anahtar: tr.dataset.a, fiyat: '' }); byCiz(); } catch (z) { msj('byM', z.message, 1); } }); });
  const byYukle = async () => { try { BY = await sipApi('/apps/dealer', 'GET'); await urunYukle(); byCiz(); } catch (z) { msj('byM', z.message, 1); } };
  const ac = () => { const v = (location.hash || '').slice(1).split('/')[0]; if (v === 'soru-cevap') sqYukle(); else if (v === 'davet') dvYukle(); else if (v === 'bayi') byYukle(); };
  addEventListener('hashchange', ac); ac();
})();
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w', encoding='utf-8').write(s); print('uyg2 ok')
