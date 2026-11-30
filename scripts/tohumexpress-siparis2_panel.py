# Panel › Siparişler alt bölümleri (SIPARIS2_PANEL): Terk edilen sepetler v2 (özet, sekmeler, e-posta durumu, tıklanınca
# tam sayfa ayrıntı: kurtarma bağlantısı + kopyala, kurtarma e-postası/SMS'i, ürünler, özet, müşteri ve adres), Taslaklar
# (manuel siparişi taslak olarak kaydet / aç / siparişe çevir), Sipariş etiketleri, Hediye kartları; Müşteriler › Müşteri grupları.
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'SIPARIS2_PANEL' in s:
    print('zaten'); raise SystemExit
i = s.index('  <section id="v-terk"><!-- TERK_PANEL -->'); j = s.index('</section>', i) + len('</section>')
s = s[:i] + """  <section id="v-terk"><!-- TERK_PANEL --><!-- SIPARIS2_PANEL -->
   <div class="top"><h1>Terk edilen sepetler</h1><div class="r"><button class="btn" onclick="terkYukle()">Yenile</button></div></div>
   <p class="pzNot">Ödeme sayfasında e-postasını yazıp 30 dakika içinde siparişi tamamlamayan müşterilerin sepetleri. Sonradan sipariş verirse sepet “Kurtarıldı” olur. Bir satıra tıklayınca ayrıntı, kurtarma bağlantısı ve gönderim seçenekleri açılır.</p>
   <div class="k2Oz"><span class="et">Son 30 gün</span><div class="k2OzI k4" id="tkOzet"></div></div>
   <div class="tabs rpSek" id="tkSek"></div>
   <div class="card" style="padding:0"><div class="k2Ara"><input id="tkAra" placeholder="Müşteri, e-posta, telefon ya da ürün ara"></div><div style="overflow-x:auto"><table class="t k2T" id="tkList"><tr><td style="padding:20px;color:var(--muted)">Yükleniyor…</td></tr></table></div><div class="kpAlt" id="tkAlt"></div></div>
  </section>
  <section id="v-terk-detay">
   <div class="k2Ust"><a href="#terk" class="g" aria-label="Geri">←</a><span class="y"><a href="#terk">Terk edilen sepetler</a> › <b id="tdtAd">Sepet</b></span><span class="sg"><span id="tdtDur"></span></span></div>
   <div id="tdtMsj" class="kMsj"></div><div id="tdtIc"></div>
  </section>
  <section id="v-taslaklar"><div class="top"><h1>Sipariş taslakları</h1><div class="r"><a class="btn pri" href="#manuel">+ Yeni sipariş</a></div></div>
   <p class="pzNot">Manuel sipariş formunda “Taslak olarak kaydet” ile saklanan siparişler. Taslak stok düşmez ve müşteriye bildirim gitmez; açıp tamamlayınca gerçek siparişe dönüşür.</p>
   <div class="card" style="padding:0"><div style="overflow-x:auto"><table class="t k2T" id="tsList"></table></div></div></section>
  <section id="v-siparis-etiketleri"><div class="top"><h1>Sipariş etiketleri</h1></div>
   <p class="pzNot">Siparişlere verdiğiniz etiketler (ör. “Acil”, “Hediye paketi”, “Kargo etiketi yazdırıldı”). Etiketleri sipariş sayfasından eklersiniz; burada kullanım sayılarını görür, renk verir, yeniden adlandırır ya da tüm siparişlerden kaldırırsınız.</p>
   <div class="pzG2"><div class="card" style="padding:0"><div style="overflow-x:auto"><table class="t k2T" id="etList"></table></div></div>
    <div class="card"><div class="hd"><h3 id="etSecB">Etiketli siparişler</h3></div><div id="etSip" class="kN">Soldan bir etiket seçin.</div></div></div>
   <div class="card kK"><h3>Yeni etiket</h3><div class="two"><label class="f">Etiket adı<input id="etYeni" maxlength="40" placeholder="ör. Hediye paketi"></label><label class="f">Renk<input type="color" id="etRenk" value="#2563eb"></label></div><button class="btn pri" type="button" id="etEkle">Etiketi ekle</button> <span id="etMsj" style="font-size:13.5px"></span></div></section>
  <section id="v-hediye-kartlari"><div class="top"><h1>Hediye kartları</h1><div class="r"><button class="btn pri" type="button" id="hkYeniB">+ Hediye kartı oluştur</button></div></div>
   <p class="pzNot">Hediye kartı kodu ödeme sayfasındaki “İndirim kuponu” alanına yazılır; bakiye birden çok alışverişte kullanılabilir. Sipariş iptal edilirse kullanılan tutar karta geri yüklenir.</p>
   <div class="rpK" id="hkOz"></div>
   <div class="card" style="padding:0"><div class="k2Ara"><input id="hkAra" placeholder="Kod ya da alıcı ara"><select id="hkFil"><option value="">Tümü</option><option value="aktif">Kullanılabilir</option><option value="bitti">Bakiyesi bitmiş</option><option value="kapali">Kapalı / süresi dolmuş</option></select><button class="btn" type="button" id="hkCsv">CSV indir</button></div><div style="overflow-x:auto"><table class="t k2T" id="hkList"></table></div></div>
   <div class="modal" id="hkModal"><div class="box" style="max-width:560px"><div style="display:flex;justify-content:space-between;align-items:center"><h3 style="margin:0;font-size:18px" id="hkMB">Hediye kartı oluştur</h3><button class="btn" type="button" onclick="document.getElementById('hkModal').classList.remove('on')">✕</button></div><div id="hkMI"></div></div></div></section>
  <section id="v-musteri-gruplari"><div class="top"><h1>Müşteri grupları</h1><div class="r"><a class="btn pri" href="#segment/yeni">+ Grup oluştur</a></div></div>
   <p class="pzNot">Gruplar kurallarla otomatik güncellenir (ör. “3+ sipariş verenler”, “İstanbul'daki müşteriler”). Kampanyalarda “Müşteri segmenti” hedeflemesinde ve e-posta/SMS gönderimlerinde kullanılır.</p>
   <div class="ppL" id="mgL"><p class="kN">Yükleniyor…</p></div></section>""" + s[j:]
# Manuel sipariş: taslak düğmesi
a = 'id="mnOlustur"'
assert s.count(a) == 1
k = s.index(a); b0 = s.rindex('<button', 0, k)
s = s[:b0] + '<button class="btn" type="button" id="mnTaslak" style="margin-right:8px">Taslak olarak kaydet</button>' + s[b0:]
s = s.replace("const BASLIK = { 'satis-raporlari':", "const BASLIK = { 'terk-detay': 'Terk edilen sepet', taslaklar: 'Sipariş taslakları', 'siparis-etiketleri': 'Sipariş etiketleri', 'hediye-kartlari': 'Hediye kartları', 'musteri-gruplari': 'Müşteri grupları', 'satis-raporlari':", 1)
s = s.replace("const NAV_ES = window.NAV_ES = {", "const NAV_ES = window.NAV_ES = { 'terk-detay': 'terk',", 1)
# eski terk listesi çizimi devre dışı (yeni çizim SIPARIS2 betiğinde)
a = "function terkCiz() {\n  if (!TK) return;"
assert s.count(a) == 1
s = s.replace(a, "function terkCiz() {\n  if (window.terkCiz2) return window.terkCiz2(TK);\n  if (!TK) return;", 1)
# manuel sipariş: taslak topla / doldur
a = "  mnCiz();\n})();\n\n// ---------- BLOG_PANEL"
assert s.count(a) == 1
s = s.replace(a, r"""  // SIPARIS2_PANEL: taslak
  const mnTopla = () => { const il = $m('mnIl').value.split('|')[1] || '', kurum = $m('mnFat').value === 'k';
    return { musteri: { ad: $m('mnAd').value.trim(), tel: $m('mnTel').value, eposta: $m('mnEp').value.trim() }, teslimat: { il, ilce: $m('mnIlce').value, mahalle: $m('mnMah').value, adres: $m('mnAdr').value.trim() }, teslim: $m('mnTes').value,
      fatura: kurum ? { tip: 'kurumsal', unvan: $m('mnUnv').value.trim(), vd: $m('mnVd').value.trim(), vkn: $m('mnVkn').value } : { tip: 'bireysel', ad: $m('mnAd').value.trim(), tckn: $m('mnTckn').value },
      kalemler: mnK.map(([k, n, f]) => [k, n, f]), indirim: $m('mnInd').value, kargo: $m('mnKar').value, odeme: $m('mnOde').value, not: $m('mnNot').value, _il: $m('mnIl').value, _fat: $m('mnFat').value }; };
  window.mnTaslakId = null;
  $m('mnTaslak').onclick = async () => { const v = mnTopla(), msj = (h, ok) => { $m('mnMsj').innerHTML = `<span style="color:var(${ok ? '--g' : '--red'})">${h}</span>`; };
    if (!mnK.length && !v.musteri.ad) return msj('Taslak için müşteri ya da ürün ekleyin.');
    const toplam = mnK.reduce((t, [, n, f]) => t + n * f, 0), ad = (v.musteri.ad || 'İsimsiz müşteri') + ' · ' + mnK.length + ' ürün';
    try { const d = await sipApi(window.mnTaslakId ? '/order-drafts/' + window.mnTaslakId : '/order-drafts', window.mnTaslakId ? 'PATCH' : 'POST', { ad, veri: v, toplam }); window.mnTaslakId = d.id; msj('✓ Taslak kaydedildi. <a href="#taslaklar">Taslaklar</a>', true); } catch (e) { msj(esc(e.message)); } };
  window.mnTaslakAc = async (x) => { const v = x.veri || {}; window.mnTaslakId = x.id; location.hash = '#manuel'; await new Promise((r) => setTimeout(r, 200));
    $m('mnAd').value = (v.musteri || {}).ad || ''; $m('mnTel').value = (v.musteri || {}).tel || ''; $m('mnEp').value = (v.musteri || {}).eposta || ''; $m('mnAdr').value = (v.teslimat || {}).adres || ''; $m('mnNot').value = v.not || ''; $m('mnInd').value = v.indirim || '';
    if (v._fat) { $m('mnFat').value = v._fat; $m('mnFat').onchange && $m('mnFat').onchange(); } const f = v.fatura || {}; $m('mnUnv').value = f.unvan || ''; $m('mnVd').value = f.vd || ''; $m('mnVkn').value = f.vkn || ''; $m('mnTckn').value = f.tckn || '';
    if (v.teslim) { $m('mnTes').value = v.teslim; } if (v.odeme) { $m('mnOde').value = v.odeme; $m('mnOde').onchange(); } if (v.kargo != null) $m('mnKar').value = v.kargo;
    mnK.length = 0; (v.kalemler || []).forEach((x) => mnK.push(x)); mnCiz();
    if (v._il) { $m('mnIl').value = v._il; await $m('mnIl').onchange(); const t = v.teslimat || {}; if (t.ilce) { $m('mnIlce').value = t.ilce; await $m('mnIlce').onchange(); if (t.mahalle) $m('mnMah').value = t.mahalle; } }
    $m('mnMsj').innerHTML = `<span style="color:var(--muted)">Taslak açıldı: ${esc(x.ad)}. “Siparişi oluştur” ile gerçek siparişe dönüşür.</span>`; };
  { const eski = $m('mnOlustur').onclick; $m('mnOlustur').onclick = async (e) => { const id = window.mnTaslakId; await eski(e); if (id && /oluşturuldu/.test($m('mnMsj').textContent)) { try { await sipApi('/order-drafts/' + id, 'DELETE'); } catch (x) {} window.mnTaslakId = null; } }; }
  mnCiz();
})();

// ---------- BLOG_PANEL""", 1)

CSS = """<style>/* SIPARIS2_PANEL */
.tkE{display:inline-flex;gap:5px;align-items:center;font-size:12px;font-weight:700;border-radius:6px;padding:3px 8px;border:1px solid}.tkE.ok{color:#067647;background:#ecfdf3;border-color:#abefc6}.tkE.yok{color:#b42318;background:#fef3f2;border-color:#fecdca}.tkE.izinsiz{color:#475569;background:#f1f5f9;border-color:#e2e8f0}
.tdtB{display:grid;gap:10px;background:#fff;border:1px solid var(--line);border-radius:16px;padding:18px 20px;margin-bottom:14px}.tdtB h2{margin:0;font-size:19px;display:flex;gap:10px;align-items:center}.tdtL{display:flex;gap:0;border:1px solid var(--line);border-radius:12px;overflow:hidden}.tdtL input{flex:1;min-width:0;border:0;padding:0 12px;height:44px;font:inherit;font-size:13.5px;color:#2563eb;background:#f8fafc}.tdtL button{border:0;border-left:1px solid var(--line);background:#fff;padding:0 16px;font-weight:600;cursor:pointer}
.tdtG{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:14px;align-items:start}.tdtG>div{display:grid;gap:14px;min-width:0}.tdtM{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px;font-size:14px;line-height:1.55}.tdtM b{display:block;margin-bottom:4px}
.tdtZ{display:grid;gap:8px;font-size:13.5px}.tdtZ div{display:flex;gap:10px}.tdtZ span{color:var(--muted);min-width:110px}
.hkKod{font-family:ui-monospace,monospace;font-weight:700;letter-spacing:.04em}.mgK{background:#fff;border:1px solid var(--line);border-radius:16px;padding:16px;cursor:pointer}.mgK:hover{border-color:#94a3b8}.mgK b{font-size:16px}.mgK .n{font-size:28px;font-weight:700;margin:6px 0}
.etR{display:inline-block;width:12px;height:12px;border-radius:4px;margin-right:8px;vertical-align:-1px}
@media(max-width:1000px){.tdtG{grid-template-columns:minmax(0,1fr)}}
</style>"""
s = s.replace('</head>', CSS + '</head>', 1)

JS = r"""
// ---------- SIPARIS2_PANEL ----------
(function () {
  const $e = (x) => document.getElementById(x); if (!$e('tdtIc')) return;
  const tlx = (n) => (+n || 0).toLocaleString('tr-TR', { style: 'currency', currency: 'TRY' }), trh = (x) => x ? new Date(x).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' }) : '—';
  const gunAd = (x) => { const d = new Date(x), b = new Date(); b.setHours(0, 0, 0, 0); const f = Math.floor((b - new Date(d).setHours(0, 0, 0, 0)) / 864e5); return (f === 0 ? 'Bugün' : f === 1 ? 'Dün' : d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' })) + '<br><small class="kN">' + d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }) + '</small>'; };
  const csv = (ad, R) => { const t = '﻿' + R.map((r) => r.map((x) => '"' + String(x ?? '').replace(/"/g, '""') + '"').join(';')).join('\n'), a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'text/csv;charset=utf-8' })); a.download = ad; a.click(); };
  const DA = { terk: ['b', 'Terk edildi'], kurtarildi: ['a', 'Kurtarıldı'], odemede: ['pl', 'Ödeme sayfasında'] };
  // ===== Terk edilen sepetler =====
  let tkS = 'terk', tkP = 0;
  const epD = (t) => t.eposta_durum ? (t.eposta_durum.ok ? '<span class="tkE ok">✓ Gönderildi</span>' : '<span class="tkE yok">✕ Gönderilemedi</span>') : '<span class="tkE izinsiz">Gönderilmedi</span>';
  window.terkCiz2 = (TK) => { if (!TK) return; const n = Date.now(), A = TK.data.filter((t) => n - Date.parse(t.ilk) < 30 * 864e5 && t.durum !== 'odemede'), K = A.filter((t) => t.durum === 'kurtarildi');
    $e('tkOzet').innerHTML = `<div><small>Terk edilen sepet</small><b>${A.length}</b></div><div><small>Kurtarılan sepet</small><b>${K.length} <span style="font-size:14px;color:var(--muted)">%${A.length ? (Math.round(K.length / A.length * 1000) / 10).toLocaleString('tr-TR') : 0}</span></b></div><div><small>Kurtarılan ürün</small><b>${K.reduce((t, x) => t + (+x.adet || 0), 0)}</b></div><div class="vu"><small>Kurtarılan ciro</small><b>${tlx(K.reduce((t, x) => t + (+x.ciro || 0), 0))}</b></div>`;
    const say = (d) => TK.data.filter((t) => !d || t.durum === d).length;
    $e('tkSek').innerHTML = [['terk', 'Terk edildi'], ['kurtarildi', 'Kurtarılanlar'], ['odemede', 'Şu an ödeme sayfasında'], ['', 'Tümü']].map(([k, l]) => `<button type="button" data-k="${k}" class="${k === tkS ? 'on' : ''}">${l} · ${say(k)}</button>`).join('');
    const q = ($e('tkAra').value || '').toLocaleLowerCase('tr'), L = TK.data.filter((t) => (!tkS || t.durum === tkS) && (!q || [t.ad, t.eposta, t.tel, ...(t.kalemler || []).map((x) => x.ad)].join(' ').toLocaleLowerCase('tr').includes(q))), N = 20, top = Math.max(1, Math.ceil(L.length / N)); tkP = Math.min(tkP, top - 1);
    $e('tkList').innerHTML = '<tr><th>Tarih</th><th>Müşteri</th><th>E-posta durumu</th><th>Ürünler</th><th>Toplam</th><th>Durum</th></tr>' + (L.length ? L.slice(tkP * N, tkP * N + N).map((t) => `<tr data-sid="${esc(t.sid)}"><td>${gunAd(t.son)}</td><td class="ad"><b>${esc(t.ad || 'İsimsiz')}</b><small style="color:var(--muted)">${esc(t.eposta || '')}${t.tel ? ' · ' + esc(t.tel) : ''}</small></td><td>${epD(t)}</td><td style="max-width:260px;white-space:normal;font-size:13px">${(t.kalemler || []).slice(0, 2).map((x) => esc(x.adet + ' × ' + x.ad)).join('<br>')}${(t.kalemler || []).length > 2 ? `<br><small class="kN">+${t.kalemler.length - 2} ürün</small>` : ''}</td><td><b>${tlx(t.toplam)}</b><br><small class="kN">${(t.kalemler || []).reduce((a, x) => a + x.adet, 0)} ürün</small></td><td><span class="k2D ${DA[t.durum] ? DA[t.durum][0] : 'p'}">${DA[t.durum] ? DA[t.durum][1] : esc(t.durum)}</span>${t.siparis ? `<br><small class="kN">#${esc(t.siparis)} · ${tlx(t.ciro)}</small>` : ''}</td></tr>`).join('') : '<tr><td colspan="6" style="padding:24px;text-align:center;color:var(--muted)">Bu sekmede sepet yok.</td></tr>');
    $e('tkAlt').innerHTML = L.length ? `<span>${tkP * N + 1} - ${Math.min(L.length, tkP * N + N)} / ${L.length} adet</span>${top > 1 ? `<span><button class="btn" type="button" data-s="-1"${tkP ? '' : ' disabled'}>‹ Önceki</button> ${tkP + 1} / ${top} <button class="btn" type="button" data-s="1"${tkP < top - 1 ? '' : ' disabled'}>Sonraki ›</button></span>` : ''}` : ''; };
  $e('tkSek').addEventListener('click', (e) => { const b = e.target.closest('[data-k]'); if (b) { e.stopPropagation(); tkS = b.dataset.k; tkP = 0; terkCiz2(TK); } }, true);
  $e('tkAra').oninput = () => { tkP = 0; terkCiz2(TK); };
  $e('tkAlt').onclick = (e) => { const b = e.target.closest('[data-s]'); if (b) { tkP += +b.dataset.s; terkCiz2(TK); } };
  $e('tkList').onclick = (e) => { if (e.target.closest('a')) return; const r = e.target.closest('tr[data-sid]'); if (r) location.hash = '#terk-detay/' + r.dataset.sid; };
  const tdtMsj = (t, h) => { $e('tdtMsj').innerHTML = t ? `<span style="color:${h ? 'var(--red)' : 'var(--g)'}">${esc(t)}</span>` : ''; };
  const terkAc = async (sid) => { tdtMsj(''); $e('tdtIc').innerHTML = '<p class="kN">Yükleniyor…</p>'; let t; try { t = await sipApi('/abandoned-carts/' + sid, 'GET'); } catch (e) { $e('tdtIc').innerHTML = ''; return tdtMsj(e.message, true); }
    const d = DA[t.durum] || ['p', t.durum], a = t.adres || {}, ad = (t.kalemler || []).reduce((x, y) => x + y.adet, 0);
    $e('tdtAd').textContent = (t.ad || 'İsimsiz') + ' · ' + tlx(t.toplam); $e('tdtDur').innerHTML = `<span class="k2D ${d[0]}">${d[1]}</span>`;
    const epB = t.eposta_durum ? (t.eposta_durum.ok ? `✓ Kurtarma e-postası gönderildi · ${trh(t.eposta_durum.t)}` : `✕ Kurtarma e-postası gönderilemedi: ${esc(t.eposta_durum.hata || '')}`) : 'Kurtarma e-postası gönderilmedi';
    $e('tdtIc').innerHTML = `<div class="tdtB"><h2>${t.eposta_durum && t.eposta_durum.ok ? '<span style="color:#15803d">✓</span>' : '<span style="color:#b42318">✕</span>'} ${epB}</h2>
      <p class="kN" style="margin:0">Bu bağlantı müşterinin sepetini (ürünler ve iletişim bilgileri dolu) açar ve doğrudan ödeme sayfasına götürür. Müşteri bağlantıyla sipariş verirse sepet “Kurtarıldı” olur.</p>
      <div class="tdtL"><input readonly value="${esc(t.link)}" aria-label="Kurtarma bağlantısı"><button type="button" id="tdtKop">Kopyala</button><button type="button" onclick="window.open(document.querySelector('.tdtL input').value,'_blank','noopener')">Aç ↗</button></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn pri" type="button" id="tdtEp"${t.izin.eposta && t.durum !== 'kurtarildi' ? '' : ' disabled'}>✉ Kurtarma e-postası gönder</button><button class="btn" type="button" id="tdtSms"${t.izin.sms && t.tel && t.durum !== 'kurtarildi' ? '' : ' disabled'}>💬 Kurtarma SMS'i gönder</button>
       <small class="kN" style="align-self:center">${t.izin.eposta ? 'E-posta izni var.' : 'E-posta izni yok (ticari ileti gönderilemez).'} ${t.izin.sms ? 'SMS izni var.' : 'SMS izni yok.'}</small></div>${t.sms_durum ? `<small class="kN">SMS: ${t.sms_durum.ok ? '✓ gönderildi' : '✕ ' + esc(t.sms_durum.hata || '')} · ${trh(t.sms_durum.t)}</small>` : ''}</div>
      <div class="tdtG"><div><div class="card od-c sdUr"><h4>Sepetteki ürünler <span class="r">${t.kalemler.length} kalem · ${ad} adet</span></h4><div class="sdTb"><table><thead><tr><th>Ürün</th><th>Adet</th><th>Fiyat</th><th>Toplam</th></tr></thead><tbody>${t.kalemler.map((x) => { const u = (typeof URUN !== 'undefined' && URUN[x.anahtar]) || (typeof URUN !== 'undefined' && URUN[x.slug]);
          return `<tr><td><div class="u"><img src="${u ? IMG(u[5]) : ''}" alt="" loading="lazy"><div><b>${esc(x.ad)}</b><small>${esc(x.slug || '')}</small></div></div></td><td>${x.adet}</td><td>${tlx(x.birim)}</td><td><b>${tlx(x.birim * x.adet)}</b></td></tr>`; }).join('')}</tbody></table></div></div>
        <div class="card"><div class="hd"><h3>Müşteri</h3></div><div class="tdtM"><div><b>${esc(t.ad || 'İsimsiz')}</b>${t.uye ? '✓ Üyeliği var' : '✕ Üyeliği yok'}<br>${t.eposta ? `<a href="mailto:${esc(t.eposta)}">${esc(t.eposta)}</a>` : ''}<br>${t.tel ? `<a href="tel:${esc(t.tel)}">${esc(t.tel)}</a>` : ''}</div>
          <div><b>Teslimat adresi</b>${a.adres || a.il ? `${esc(t.ad || '')}<br>${t.tckn ? 'T.C. kimlik no: ' + esc(t.tckn) + '<br>' : ''}${esc([a.mahalle, a.adres].filter(Boolean).join(' '))}<br>${esc([a.ilce, a.il].filter(Boolean).join(' / '))}` : '<span class="kN">Müşteri adres alanına geçmeden ayrıldı.</span>'}</div></div></div></div>
       <div><div class="card od-c sdOz"><h4>Sepet özeti</h4><div class="z">${trh(t.son)}<br><span>🌐 ${esc(location.hostname.replace(/^www\./, ''))}</span></div><dl><dt>Ara toplam</dt><dd>${tlx(t.toplam)}</dd><dt class="t">Toplam</dt><dd class="t">${tlx(t.toplam)}</dd></dl></div>
        <div class="card"><div class="hd"><h3>Zaman çizelgesi</h3></div><div class="tdtZ"><div><span>Sepet oluştu</span>${trh(t.ilk)}</div><div><span>Son işlem</span>${trh(t.son)}</div>${t.not ? `<div><span>Not</span>${esc(t.not)}</div>` : ''}${t.eposta_durum ? `<div><span>E-posta</span>${trh(t.eposta_durum.t)}</div>` : ''}${t.acildi ? `<div><span>Bağlantı açıldı</span>${trh(t.acildi)}</div>` : ''}${t.siparis ? `<div><span>Sipariş</span><a href="#siparis/${esc(t.siparis)}">#${esc(t.siparis)}</a> · ${tlx(t.ciro)}</div>` : ''}</div></div></div></div>`;
    $e('tdtKop').onclick = () => { try { navigator.clipboard.writeText(t.link); $e('tdtKop').textContent = '✓ Kopyalandı'; setTimeout(() => ($e('tdtKop').textContent = 'Kopyala'), 1500); } catch (e) {} };
    const gon = (k) => async () => { try { await sipApi('/abandoned-carts/' + t.sid + '/' + k, 'POST'); tdtMsj(k === 'sms' ? '✓ SMS gönderildi.' : '✓ Kurtarma e-postası gönderildi.'); terkAc(t.sid); } catch (e) { tdtMsj(e.message, true); } };
    $e('tdtEp').onclick = gon('email'); $e('tdtSms').onclick = gon('sms'); scrollTo(0, 0); };

  // ===== Taslaklar =====
  let TS = []; const tsListe = async () => { try { TS = await sipApi('/order-drafts', 'GET'); } catch (e) { $e('tsList').innerHTML = `<tr><td style="color:var(--red);padding:16px">${esc(e.message)}</td></tr>`; return; }
    $e('tsList').innerHTML = '<tr><th>Taslak</th><th>Ürün</th><th>Tutar</th><th>Son değişiklik</th><th></th></tr>' + (TS.length ? TS.map((x) => `<tr data-id="${esc(x.id)}"><td class="ad"><b>${esc(x.ad)}</b><small class="kN">${esc(x.yapan || '')}</small></td><td>${(x.veri.kalemler || []).length}</td><td>${tlx(x.toplam)}</td><td>${trh(x.guncelleme)}</td><td style="text-align:right"><button class="btn" type="button" data-a="ac">Aç</button> <button class="btn" type="button" data-a="sil">Sil</button></td></tr>`).join('') : '<tr><td colspan="5" style="padding:24px;text-align:center;color:var(--muted)">Taslak yok. Manuel sipariş formunda “Taslak olarak kaydet” ile oluşturabilirsiniz.</td></tr>'); };
  $e('tsList').onclick = async (e) => { const r = e.target.closest('tr[data-id]'); if (!r) return; const x = TS.find((y) => y.id === r.dataset.id), b = e.target.closest('[data-a]');
    if (b && b.dataset.a === 'sil') { if (!b.dataset.on) { b.dataset.on = 1; b.textContent = 'Emin misiniz?'; return; } await sipApi('/order-drafts/' + x.id, 'DELETE'); return tsListe(); } window.mnTaslakAc && mnTaslakAc(x); };

  // ===== Sipariş etiketleri =====
  let ET = [], etSec = null; const etListe = async () => { try { ET = await sipApi('/order-tags', 'GET'); } catch (e) { ET = []; }
    const S = (typeof SIPARIS !== 'undefined' ? SIPARIS : []), say = {}; S.forEach((o) => ((o.ham && o.ham.tags) || []).forEach((t) => { say[t] = (say[t] || 0) + 1; }));
    const adlar = [...new Set([...ET.map((x) => x.ad), ...Object.keys(say)])];
    $e('etList').innerHTML = '<tr><th>Etiket</th><th>Sipariş</th><th></th></tr>' + (adlar.length ? adlar.map((a) => { const x = ET.find((y) => y.ad === a) || {}; return `<tr data-ad="${esc(a)}"${a === etSec ? ' style="background:#f8fafc"' : ''}><td><span class="etR" style="background:${esc(x.renk || '#94a3b8')}"></span><b>${esc(a)}</b></td><td>${say[a] || 0}</td><td style="text-align:right;white-space:nowrap"><input type="color" value="${esc(x.renk || '#94a3b8')}" data-renk="${esc(a)}" title="Renk"> <button class="btn" type="button" data-a="ad">Yeniden adlandır</button> <button class="btn" type="button" data-a="sil">Kaldır</button></td></tr>`; }).join('') : '<tr><td colspan="3" style="padding:20px;color:var(--muted)">Henüz etiket yok.</td></tr>'); };
  const etKaydet = async () => { ET = await sipApi('/order-tags', 'PUT', { tags: ET }); };
  $e('etEkle').onclick = async () => { const a = $e('etYeni').value.trim(); if (!a) return; if (!ET.some((x) => x.ad === a)) ET.push({ ad: a, renk: $e('etRenk').value }); try { await etKaydet(); $e('etYeni').value = ''; $e('etMsj').textContent = '✓ Eklendi. Sipariş sayfasındaki etiket alanından kullanabilirsiniz.'; etListe(); } catch (e) { $e('etMsj').textContent = e.message; } };
  $e('etList').addEventListener('change', async (e) => { const a = e.target.dataset.renk; if (!a) return; const x = ET.find((y) => y.ad === a); if (x) x.renk = e.target.value; else ET.push({ ad: a, renk: e.target.value }); await etKaydet(); });
  $e('etList').onclick = async (e) => { const r = e.target.closest('tr[data-ad]'); if (!r || e.target.type === 'color') return; const a = r.dataset.ad, b = e.target.closest('[data-a]');
    if (b && b.dataset.a === 'ad') { const td = r.children[0]; td.innerHTML = `<input value="${esc(a)}" maxlength="40" style="height:34px;border:1px solid var(--line);border-radius:8px;padding:0 8px"> <button class="btn pri" type="button" data-a="adk">Kaydet</button>`; return; }
    if (b && b.dataset.a === 'adk') { const y = r.querySelector('input').value.trim(); if (!y || y === a) return etListe(); b.disabled = true; const d = await sipApi('/order-tags/rename', 'POST', { from: a, to: y }); const x = ET.find((z) => z.ad === a); if (x) x.ad = y; await etKaydet(); $e('etMsj').textContent = `✓ ${d.degisen} siparişte güncellendi (yenileyince listelere yansır).`; return etListe(); }
    if (b && b.dataset.a === 'sil') { if (!b.dataset.on) { b.dataset.on = 1; b.textContent = 'Tüm siparişlerden kaldırılsın mı?'; return; } const d = await sipApi('/order-tags/rename', 'POST', { from: a, to: '' }); ET = ET.filter((z) => z.ad !== a); await etKaydet(); $e('etMsj').textContent = `✓ ${d.degisen} siparişten kaldırıldı.`; return etListe(); }
    etSec = a; const S = (typeof SIPARIS !== 'undefined' ? SIPARIS : []).filter((o) => ((o.ham && o.ham.tags) || []).includes(a)); $e('etSecB').textContent = '“' + a + '” etiketli siparişler (' + S.length + ')';
    $e('etSip').innerHTML = S.length ? S.slice(0, 100).map((o) => `<div class="pzSat"><div><b>#${esc(String(o.ham.order_no))}</b><small>${esc(o.ham.customer.name || '')} · ${new Date(o.ham.created_at).toLocaleDateString('tr-TR')}</small></div><a class="btn" href="#siparis/${esc(String(o.ham.order_no))}">Aç</a></div>`).join('') : '<p class="kN">Bu etikette sipariş yok.</p>'; etListe(); };

  // ===== Hediye kartları =====
  let HK = []; const hkDur = (h) => !h.active ? ['p', 'Kapalı'] : h.expires_at && Date.parse(h.expires_at) < Date.now() ? ['b', 'Süresi doldu'] : h.balance <= 0 ? ['p', 'Bakiye bitti'] : ['a', 'Kullanılabilir'];
  const hkCiz = () => { const q = $e('hkAra').value.trim().toLowerCase(), f = $e('hkFil').value, L = HK.filter((h) => (!q || (h.code + ' ' + h.recipient).toLowerCase().includes(q)) && (!f || (f === 'aktif' ? hkDur(h)[0] === 'a' : f === 'bitti' ? h.balance <= 0 : hkDur(h)[0] === 'b' || !h.active)));
    $e('hkOz').innerHTML = `<div><small>Kart sayısı</small><b>${HK.length}</b></div><div><small>Kullanılabilir kart</small><b>${HK.filter((h) => hkDur(h)[0] === 'a').length}</b></div><div><small>Toplam yüklenen</small><b>${tlx(HK.reduce((t, h) => t + h.initial, 0))}</b></div><div><small>Kalan bakiye</small><b>${tlx(HK.reduce((t, h) => t + (hkDur(h)[0] === 'a' ? h.balance : 0), 0))}</b></div>`;
    $e('hkList').innerHTML = '<tr><th>Kod</th><th>Bakiye</th><th>Alıcı</th><th>Son kullanım</th><th>Durum</th><th>Oluşturma</th></tr>' + (L.length ? L.map((h) => { const d = hkDur(h); return `<tr data-k="${esc(h.code)}"><td><span class="hkKod">${esc(h.code)}</span></td><td><b>${tlx(h.balance)}</b> <small class="kN">/ ${tlx(h.initial)}</small></td><td>${esc(h.recipient || '—')}${h.sent_at ? '<br><small class="kN">✉ gönderildi</small>' : ''}</td><td>${h.expires_at ? new Date(h.expires_at).toLocaleDateString('tr-TR') : 'Süresiz'}</td><td><span class="k2D ${d[0]}">${d[1]}</span></td><td>${new Date(h.created_at).toLocaleDateString('tr-TR')}</td></tr>`; }).join('') : '<tr><td colspan="6" style="padding:24px;text-align:center;color:var(--muted)">Henüz hediye kartı yok.</td></tr>'); };
  const hkListe = async () => { try { HK = await sipApi('/gift-cards', 'GET'); } catch (e) { HK = []; } hkCiz(); };
  $e('hkAra').oninput = hkCiz; $e('hkFil').onchange = hkCiz; $e('hkCsv').onclick = () => csv('hediye-kartlari.csv', [['Kod', 'İlk tutar', 'Bakiye', 'Alıcı', 'Son kullanım', 'Durum'], ...HK.map((h) => [h.code, h.initial, h.balance, h.recipient, h.expires_at || '', hkDur(h)[1]])]);
  const hkM = (b, ic) => { $e('hkMB').textContent = b; $e('hkMI').innerHTML = ic; $e('hkModal').classList.add('on'); };
  $e('hkYeniB').onclick = () => { hkM('Hediye kartı oluştur', `<div class="two"><label class="f">Tutar (TL) *<input id="hkT" inputmode="decimal" placeholder="500"></label><label class="f">Adet<input id="hkA" inputmode="numeric" value="1"></label></div>
      <div class="two"><label class="f">Son kullanım (isteğe bağlı)<input type="date" id="hkS" class="kIn"></label><label class="f">Kod ön eki<input id="hkO" maxlength="6" value="HK" style="text-transform:uppercase"></label></div>
      <label class="f">Alıcı e-postası (tek kart için)<input id="hkE" type="email" placeholder="alici@ornek.com"></label><label class="f">Mesaj / not<input id="hkN" maxlength="300" placeholder="ör. Doğum gününüz kutlu olsun!"></label>
      <label class="kCb"><input type="checkbox" id="hkG" checked> Kartı alıcıya e-postayla gönder</label><div style="display:flex;gap:8px;align-items:center;margin-top:10px"><button class="btn pri" type="button" id="hkOl">Oluştur</button><span id="hkMs" style="font-size:13.5px"></span></div>`);
    $e('hkOl').onclick = async () => { try { const d = await sipApi('/gift-cards', 'POST', { amount: $e('hkT').value, count: $e('hkA').value, expires_at: $e('hkS').value ? new Date($e('hkS').value + 'T23:59:00').toISOString() : null, prefix: $e('hkO').value, recipient: $e('hkE').value.trim(), note: $e('hkN').value, send: $e('hkG').checked });
        $e('hkMs').innerHTML = `<span style="color:var(--g)">✓ ${d.length} kart oluşturuldu: ${d.slice(0, 5).map((x) => esc(x.code)).join(', ')}${d.length > 5 ? '…' : ''}</span>`; hkListe(); } catch (e) { $e('hkMs').innerHTML = `<span style="color:var(--red)">${esc(e.message)}</span>`; } }; };
  $e('hkList').onclick = (e) => { const r = e.target.closest('tr[data-k]'); if (!r) return; const h = HK.find((x) => x.code === r.dataset.k);
    hkM('Hediye kartı ' + h.code, `<div class="rpK" style="grid-template-columns:1fr 1fr"><div><small>Bakiye</small><b>${tlx(h.balance)}</b></div><div><small>İlk tutar</small><b>${tlx(h.initial)}</b></div></div>
      <div class="two"><label class="f">Bakiye düzelt (+/− TL)<input id="hkD" inputmode="decimal" placeholder="ör. 100 ya da -50"></label><label class="f">Açıklama<input id="hkDA" maxlength="120"></label></div>
      <div class="two"><label class="f">Alıcı e-postası<input id="hkE2" type="email" value="${esc(h.recipient)}"></label><label class="f">Son kullanım<input type="date" id="hkS2" class="kIn" value="${h.expires_at ? h.expires_at.slice(0, 10) : ''}"></label></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin:6px 0 12px"><button class="btn pri" type="button" id="hkKy">Kaydet</button><button class="btn" type="button" id="hkGo">✉ E-postayla gönder</button><button class="btn" type="button" id="hkAk">${h.active ? 'Kullanıma kapat' : 'Kullanıma aç'}</button><span id="hkMs2" style="font-size:13.5px;align-self:center"></span></div>
      <b>Hareketler</b><div class="tdtZ" style="margin-top:8px;max-height:220px;overflow:auto">${h.history.slice().reverse().map((x) => `<div><span>${new Date(x.t).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' })}</span><b style="min-width:90px;color:${x.tutar < 0 ? '#b42318' : '#15803d'}">${x.tutar ? (x.tutar > 0 ? '+' : '') + tlx(x.tutar) : ''}</b>${x.no ? `<a href="#siparis/${esc(String(x.no))}">${esc(x.m)}</a>` : esc(x.m)}</div>`).join('')}</div>`);
    const ms = (t, hh) => { $e('hkMs2').innerHTML = `<span style="color:${hh ? 'var(--red)' : 'var(--g)'}">${esc(t)}</span>`; };
    $e('hkKy').onclick = async () => { try { await sipApi('/gift-cards/' + h.code, 'PATCH', { adjust: $e('hkD').value || null, reason: $e('hkDA').value, recipient: $e('hkE2').value.trim(), expires_at: $e('hkS2').value ? new Date($e('hkS2').value + 'T23:59:00').toISOString() : null }); ms('✓ Kaydedildi.'); hkListe(); } catch (x) { ms(x.message, true); } };
    $e('hkGo').onclick = async () => { try { await sipApi('/gift-cards/' + h.code + '/send', 'POST', { recipient: $e('hkE2').value.trim() }); ms('✓ E-posta gönderildi.'); hkListe(); } catch (x) { ms(x.message, true); } };
    $e('hkAk').onclick = async () => { try { await sipApi('/gift-cards/' + h.code, 'PATCH', { active: !h.active }); $e('hkModal').classList.remove('on'); hkListe(); } catch (x) { ms(x.message, true); } }; };

  // ===== Müşteri grupları =====
  const mgListe = async () => { try { const d = await fetch('/api/v1/segments?counts=1', { credentials: 'same-origin' }).then((r) => r.json());
      $e('mgL').innerHTML = (d.data || []).map((x) => `<div class="mgK" data-id="${esc(x.id)}"><b>${esc(x.name)}</b><div class="n">${x.count}</div><small class="kN">${esc(x.description || 'müşteri')}</small></div>`).join('') || '<div class="card" style="grid-column:1/-1;text-align:center;padding:30px"><b>Henüz müşteri grubu yok</b><p class="kN">Örneğin “3 ve üzeri sipariş verenler” ya da “60 gündür sipariş vermeyenler” grubunu oluşturun.</p><a class="btn pri" href="#segment/yeni">+ Grup oluştur</a></div>'; } catch (e) {} };
  $e('mgL').onclick = (e) => { const k = e.target.closest('[data-id]'); if (k) location.hash = '#segment/' + k.dataset.id; };

  const bak = () => { const h = location.hash; let m; if ((m = h.match(/^#terk-detay\/([a-z0-9]+)$/))) terkAc(m[1]); else if (h === '#taslaklar') tsListe(); else if (h === '#siparis-etiketleri') etListe(); else if (h === '#hediye-kartlari') hkListe(); else if (h === '#musteri-gruplari') mgListe(); };
  addEventListener('hashchange', bak); setTimeout(bak, 300);
})();
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w', encoding='utf-8').write(s); print('siparis2 ok')
