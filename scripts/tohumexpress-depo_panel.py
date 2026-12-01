# Depolar ve transferler (DEPO_PANEL): #depolar (depo kartları, ekle/düzenle, depo detayı: ürün stokları + hareketler, stok matrisi),
# #transferler (liste + filtre, yeni transfer: kaynak/hedef, ürün ara-ekle, kaynaktaki mevcut adet; detay: zaman çizelgesi, gönder / teslim al / iptal),
# ürün düzenleyicide depo dağılımı (depo başına adet; toplam = satışa açık depolar). API: src/tohumexpress/depo.js
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'DEPO_PANEL' in s:
    print('zaten'); raise SystemExit
def r(a, b):
    global s
    assert s.count(a) == 1, a[:80]
    s = s.replace(a, b)
r('<a href="#satin-alma" data-v="satin-alma">Satın alma</a>', '<a href="#satin-alma" data-v="satin-alma">Satın alma</a><a href="#depolar" data-v="depolar">Depolar</a><a href="#transferler" data-v="transferler">Transferler</a>')
r('const BASLIK = { ', "const BASLIK = { depolar: 'Depolar', transferler: 'Transferler', ")
# Satın alma teslimi ve stok sayımında depo seçimi (birden fazla depo varken görünür)
r('id="sdTesT"></table></div><button class="btn pri" type="button" id="sdTesB"', 'id="sdTesT"></table></div><label class="f dpSec" hidden style="margin-top:10px">Teslim alınacak depo<select id="sdDepo"></select></label><button class="btn pri" type="button" id="sdTesB"')
r("{ kalemler: K }); KAL = null;", "{ kalemler: K, depo: ($e('sdDepo') || {}).value || undefined }); KAL = null;")
r('<label class="f">Sayım adı<input id="ssAd" maxlength="120"></label>', '<label class="f">Sayım adı<input id="ssAd" maxlength="120"></label><label class="f dpSec" hidden>Sayılan depo<select id="ssDepo"></select></label>')
r("sifirla: fil && $e('ssSif').checked });", "sifirla: fil && $e('ssSif').checked, depo: ($e('ssDepo') || {}).value || undefined });")
SEC = r"""<section id="v-depolar"><!-- DEPO_PANEL -->
 <div id="dpLis"><div class="top"><h1>Depolar</h1><div class="r"><button class="btn pri" type="button" id="dpYeni">+ Depo ekle</button></div></div>
  <p class="pzNot">Ürünlerinizi farklı adreslerdeki depolarda tutabilirsiniz. Sitede görünen stok, <b>satışa açık</b> depoların toplamıdır. Siparişte stok, sevk önceliği en yüksek depodan düşülür; yetmezse sıradaki depodan. Satın alma teslimi ve stok sayımında depo seçebilirsiniz.</p>
  <div class="dpK" id="dpK"><p class="kN">Yükleniyor…</p></div>
  <div class="card kK" style="margin-top:14px"><div class="u3Bas"><h3>Depo stokları</h3><input id="dpAra" class="u3Ara" placeholder="Ürün ara"></div><div style="overflow-x:auto"><table class="t dpT" id="dpMat"></table></div></div></div>
 <div id="dpDet" hidden></div>
 <div class="dpPz" id="dpPz" hidden><div role="dialog" aria-modal="true"><div class="u3Bas"><h3 id="dpPzB">Depo</h3><button type="button" class="btn" id="dpPzX">Kapat</button></div><div id="dpPzM" class="kMsj"></div>
  <div class="u2F"><label class="f">Depo adı *<input id="dpAd" maxlength="80"></label><label class="f">Kod<input id="dpKod" maxlength="20" placeholder="ör. IST"></label><label class="f">Tür<select id="dpTur"><option value="ana">Ana depo</option><option value="magaza">Mağaza</option><option value="sube">Şube</option><option value="sanal">Sanal depo</option></select></label><label class="f">Sevk önceliği<input id="dpOn" inputmode="numeric" placeholder="1 = ilk"></label></div>
  <div class="u2F"><label class="f">İl<input id="dpIl" maxlength="40"></label><label class="f">İlçe<input id="dpIlce" maxlength="60"></label><label class="f">Telefon<input id="dpTel" inputmode="tel" maxlength="20"></label><label class="f">Yetkili<input id="dpYet" maxlength="60"></label></div>
  <label class="f">Açık adres<textarea id="dpAdr" rows="2" maxlength="300"></textarea></label><label class="f">Not (yalnız panelde)<textarea id="dpNot" rows="2" maxlength="500"></textarea></label>
  <label class="f">Kargonomi depo kimliği <small>(isteğe bağlı; gönderiler bu depodan çıkıyorsa)</small><input id="dpKg" maxlength="40"></label>
  <label class="kSw"><input type="checkbox" id="dpSat"><span class="kT"></span><span><b>Satışa açık</b><small>Bu depodaki stok sitede satılabilir stoka eklenir ve siparişler buradan düşülebilir.</small></span></label>
  <label class="kSw"><input type="checkbox" id="dpAkt"><span class="kT"></span><span><b>Aktif</b><small>Pasif depo stok toplamına girmez; kaydı ve stoğu saklanır.</small></span></label>
  <div class="dpAlt"><button type="button" class="btn" id="dpSil" style="color:var(--red)" hidden>Depoyu sil</button><button type="button" class="btn pri" id="dpKay">Kaydet</button></div></div></div></section>
<section id="v-transferler">
 <div id="trLis"><div class="top"><h1>Transferler</h1><div class="r"><button class="btn pri" type="button" id="trYeni">+ Yeni transfer</button></div></div>
  <p class="pzNot">Depolar arasında ürün taşıyın. “Gönder” ile adetler kaynak depodan düşülür (yolda); “Teslim al” ile hedef depoya eklenir. Eksik ya da hasarlı gelen adetleri teslimde not edebilirsiniz. Tek adımda taşımak için “Anlık transfer” seçin.</p>
  <div class="trF"><select id="trFD"><option value="">Tüm durumlar</option><option value="taslak">Taslak</option><option value="yolda">Yolda</option><option value="teslim">Teslim alındı</option><option value="kismi">Kısmi teslim</option><option value="iptal">İptal</option></select><select id="trFW"><option value="">Tüm depolar</option></select></div>
  <div class="card" style="padding:0"><div style="overflow-x:auto"><table class="t k2T" id="trL"></table></div></div></div>
 <div id="trDet" hidden></div></section>
"""
r('<section id="v-satin-alma">', SEC + '<section id="v-satin-alma">')
CSS = """<style>/* DEPO_PANEL */
.dpK{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:12px}
.dpC{background:#fff;border:1px solid var(--line);border-radius:14px;padding:14px;display:grid;gap:8px;cursor:pointer;text-align:left;font:inherit;color:inherit}.dpC:hover{border-color:#94a3b8}
.dpC .u{display:flex;justify-content:space-between;gap:8px;align-items:flex-start}.dpC h4{margin:0;font-size:15.5px}.dpC small{color:var(--muted);font-size:12.5px;line-height:1.4}
.dpC .s{display:grid;grid-template-columns:1fr 1fr 1.4fr;gap:6px}.dpC .s div{background:#f8fafc;border-radius:10px;padding:6px 8px}.dpC .s b{display:block;font-size:15px}.dpC .s small{font-size:11.5px}
.dpC .r{display:flex;gap:6px;flex-wrap:wrap}.dpC .r span{font-size:11.5px;font-weight:600;border-radius:999px;padding:2px 8px;background:#f1f5f9;color:#475569}.dpC .r span.ok{background:#dcfce7;color:#166534}.dpC .r span.no{background:#fee2e2;color:#991b1b}
.dpT th,.dpT td{white-space:nowrap}.dpT td.n{text-align:right;font-variant-numeric:tabular-nums}.dpT td.z{color:#cbd5e1}
.dpPz{position:fixed;inset:0;background:rgba(15,23,42,.45);z-index:85;display:grid;place-items:center;padding:16px}.dpPz[hidden]{display:none}.dpPz>div{background:#fff;border-radius:18px;max-width:720px;width:100%;max-height:92vh;overflow:auto;padding:20px}
.dpAlt{display:flex;justify-content:space-between;gap:8px;margin-top:12px;flex-wrap:wrap}
.trF{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 12px}.trF select{height:40px;border:1px solid var(--line);border-radius:10px;padding:0 10px;font:inherit;background:#fff}
.trK{display:grid;grid-template-columns:minmax(0,1fr) 110px 120px auto;gap:8px;align-items:center;padding:8px 0;border-bottom:1px solid var(--line)}.trK input{height:38px;border:1px solid var(--line);border-radius:8px;padding:0 8px;font:inherit;width:100%;box-sizing:border-box}
.trK small{color:var(--muted)}.trK .ml{font-size:12.5px;color:var(--muted)}.trK .ml.az{color:var(--red);font-weight:600}
.trZ{display:grid;gap:8px}.trZ div{display:grid;grid-template-columns:130px minmax(0,1fr);gap:10px;font-size:13.5px}.trZ time{color:var(--muted);font-size:12.5px}
.dpUe{margin-top:10px;border:1px solid var(--line);border-radius:12px;padding:10px 12px;background:#f8fafc}.dpUe b{font-size:13.5px}.dpUe table{width:100%;font-size:13px;margin-top:6px;border-collapse:collapse}.dpUe td{padding:4px 0;border-top:1px solid var(--line)}.dpUe td.n{text-align:right}.dpUe input{width:80px;height:32px;border:1px solid var(--line);border-radius:7px;padding:0 6px;text-align:right}
@media (max-width:700px){#trDet .k2Ust .sg,#dpDet .k2Ust .sg{flex-wrap:wrap;justify-content:flex-start}#trDet .k2Ust .sg .btn,#dpDet .k2Ust .sg .btn{padding:0 12px}.trK{grid-template-columns:1fr 1fr}.trK>:first-child{grid-column:1/-1}.trZ div{grid-template-columns:1fr}}
</style></head>"""
s = s.replace('</head>', CSS, 1)
JS = r"""
// ---------- DEPO_PANEL ----------
(function () {
  const $e = (x) => document.getElementById(x); if (!$e('v-depolar')) return;
  const tlx = (n) => (+n || 0).toLocaleString('tr-TR', { style: 'currency', currency: 'TRY' }), sayi = (n) => (+n || 0).toLocaleString('tr-TR');
  const trh = (t) => t ? new Date(t).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' }) : '';
  const iki = (b, f) => { if (!b.dataset.on) { b.dataset.on = 1; b.dataset.e = b.textContent; b.textContent = 'Emin misiniz? Tekrar basın'; setTimeout(() => { if (b.isConnected) { delete b.dataset.on; b.textContent = b.dataset.e; } }, 4000); return; } f(); };
  const HT = { kurulum: 'İlk kurulum', uzlastirma: 'Depo dışı değişiklik', siparis: 'Sipariş', iptal: 'Sipariş iptali', satin_alma: 'Satın alma', sayim: 'Stok sayımı', duzeltme: 'Elle düzeltme', transfer_cikis: 'Transfer çıkışı', transfer_giris: 'Transfer girişi', transfer_iptal: 'Transfer iptali', transfer_iade: 'Transfer eksik iadesi' };
  const DR = { taslak: ['p', 'Taslak'], yolda: ['b', 'Yolda'], teslim: ['a', 'Teslim alındı'], kismi: ['y', 'Kısmi teslim'], iptal: ['r', 'İptal'] };
  let DP = [], ST = [];
  const depoAd = (id) => (DP.find((d) => d.id === id) || {}).ad || id;
  const yukleDP = async () => { DP = await sipApi('/warehouses', 'GET'); return DP; };
  const hareketTab = (L) => L.length ? `<div style="overflow-x:auto"><table class="t"><tr><th>Tarih</th><th>Ürün</th><th>Depo</th><th>İşlem</th><th class="num">Fark</th><th class="num">Sonra</th></tr>${L.map((h) => `<tr><td>${trh(h.t)}</td><td>${esc(h.ad || h.anahtar)}</td><td>${esc(h.depo_ad || depoAd(h.depo))}</td><td>${esc(HT[h.tur] || h.tur)}${h.ref ? ' <small class="kN">' + (h.tur === 'siparis' || h.tur === 'iptal' ? `<a href="javascript:sipDet('#${esc(h.ref)}')">#${esc(h.ref)}</a>` : esc(h.ref)) + '</small>' : ''}${h.not ? '<br><small class="kN">' + esc(h.not) + '</small>' : ''}</td><td class="num" style="color:${h.fark < 0 ? 'var(--red)' : 'var(--g)'}">${h.fark > 0 ? '+' : ''}${sayi(h.fark)}</td><td class="num">${sayi(h.sonra)}</td></tr>`).join('')}</table></div>` : '<p class="kN" style="margin:0">Hareket yok.</p>';
  // ===== Depolar =====
  const kartlar = () => { $e('dpK').innerHTML = DP.map((d) => `<button type="button" class="dpC" data-d="${esc(d.id)}"><div class="u"><div><h4>${esc(d.ad)}${d.kod ? ' <small>· ' + esc(d.kod) + '</small>' : ''}</h4><small>${esc(d.tur_ad)}${d.il ? ' · ' + esc([d.ilce, d.il].filter(Boolean).join(' / ')) : ''}</small></div><small>Öncelik ${d.oncelik || '–'}</small></div>
    <div class="s"><div><small>Stok</small><b>${sayi(d.adet)}</b></div><div><small>Çeşit</small><b>${sayi(d.cesit)}</b></div><div><small>Satış değeri</small><b>${tlx(d.deger).replace(',00', '')}</b></div></div>
    <div class="r">${d.aktif === false ? '<span class="no">Pasif</span>' : '<span class="ok">Aktif</span>'}${d.satis === false ? '<span>Satışa kapalı</span>' : '<span class="ok">Satışa açık</span>'}${d.kargonomi_id ? '<span>Kargonomi</span>' : ''}</div></button>`).join(''); };
  const matris = async () => { try { ST = await sipApi('/warehouses/stock?q=' + encodeURIComponent($e('dpAra').value || ''), 'GET'); } catch (e) { ST = []; }
    const D = DP.filter((d) => d.aktif !== false);
    $e('dpMat').innerHTML = `<tr><th>Ürün</th>${D.map((d) => `<th class="num">${esc(d.ad)}</th>`).join('')}<th class="num">Sitede satılabilir</th></tr>` + (ST.length ? ST.slice(0, 400).map((x) => `<tr><td style="white-space:normal;min-width:200px">${esc(x.ad)}</td>${D.map((d) => { const n = +x.depolar[d.id] || 0; return `<td class="n${n ? '' : ' z'}">${sayi(n)}</td>`; }).join('')}<td class="n"><b>${sayi(x.satis)}</b></td></tr>`).join('') : `<tr><td colspan="${D.length + 2}" class="kN" style="padding:16px">Stok sayısı girilmiş ürün yok.</td></tr>`); };
  const liste = async () => { $e('dpLis').hidden = false; $e('dpDet').hidden = true; try { await yukleDP(); kartlar(); matris(); } catch (e) { $e('dpK').innerHTML = `<p style="color:var(--red)">${esc(e.message)}</p>`; } };
  let aT = null; $e('dpAra').addEventListener('input', () => { clearTimeout(aT); aT = setTimeout(matris, 300); });
  let duz = null;
  const pencere = (d) => { duz = d || null; $e('dpPz').hidden = false; $e('dpPzM').innerHTML = ''; $e('dpPzB').textContent = d ? d.ad : 'Yeni depo'; const v = d || { tur: 'sube', aktif: true, satis: true, oncelik: DP.length + 1 };
    [['dpAd', 'ad'], ['dpKod', 'kod'], ['dpOn', 'oncelik'], ['dpIl', 'il'], ['dpIlce', 'ilce'], ['dpTel', 'tel'], ['dpYet', 'yetkili'], ['dpAdr', 'adres'], ['dpNot', 'not'], ['dpKg', 'kargonomi_id']].forEach(([i, k]) => { $e(i).value = v[k] ?? ''; });
    $e('dpTur').value = v.tur || 'sube'; $e('dpSat').checked = v.satis !== false; $e('dpAkt').checked = v.aktif !== false; $e('dpSil').hidden = !d; $e('dpAd').focus(); };
  $e('dpYeni').onclick = () => pencere(null); $e('dpPzX').onclick = () => { $e('dpPz').hidden = true; }; $e('dpPz').onclick = (e) => { if (e.target === $e('dpPz')) $e('dpPz').hidden = true; };
  $e('dpKay').onclick = async () => { const v = { ad: $e('dpAd').value, kod: $e('dpKod').value, tur: $e('dpTur').value, oncelik: $e('dpOn').value, il: $e('dpIl').value, ilce: $e('dpIlce').value, tel: $e('dpTel').value, yetkili: $e('dpYet').value, adres: $e('dpAdr').value, not: $e('dpNot').value, kargonomi_id: $e('dpKg').value, satis: $e('dpSat').checked, aktif: $e('dpAkt').checked };
    try { await sipApi(duz ? '/warehouses/' + duz.id : '/warehouses', duz ? 'PUT' : 'POST', v); $e('dpPz').hidden = true; const h = location.hash; if (h.startsWith('#depolar/')) detay(h.split('/')[1]); else liste(); } catch (e) { $e('dpPzM').innerHTML = `<span style="color:var(--red)">${esc(e.message)}</span>`; } };
  $e('dpSil').onclick = (e) => iki(e.target, async () => { try { await sipApi('/warehouses/' + duz.id, 'DELETE'); $e('dpPz').hidden = true; location.hash = '#depolar'; } catch (z) { $e('dpPzM').innerHTML = `<span style="color:var(--red)">${esc(z.message)}</span>`; delete e.target.dataset.on; e.target.textContent = 'Depoyu sil'; } });
  $e('dpK').addEventListener('click', (e) => { const b = e.target.closest('[data-d]'); if (b) location.hash = '#depolar/' + b.dataset.d; });
  const detay = async (id) => { $e('dpLis').hidden = true; const w = $e('dpDet'); w.hidden = false; w.innerHTML = '<p class="kN">Yükleniyor…</p>'; let d; try { if (!DP.length) await yukleDP(); d = await sipApi('/warehouses/' + id, 'GET'); } catch (e) { w.innerHTML = `<p style="color:var(--red)">${esc(e.message)}</p>`; return; }
    w.innerHTML = `<div class="k2Ust"><a href="#depolar" class="g" aria-label="Geri">←</a><span class="y"><a href="#depolar">Depolar</a> › <b>${esc(d.ad)}</b></span><span class="sg"><a class="btn" href="#transferler/yeni?kaynak=${esc(d.id)}">Transfer başlat</a><button type="button" class="btn pri" id="dpDz">Düzenle</button></span></div><div id="dpDM" class="kMsj"></div>
      <div class="u3Sy"><div><small>Stok</small><b>${sayi(d.adet)}</b></div><div><small>Çeşit</small><b>${sayi(d.cesit)}</b></div><div><small>Satış değeri</small><b>${tlx(d.deger)}</b></div><div><small>Durum</small><b style="font-size:14px">${d.aktif === false ? 'Pasif' : 'Aktif'} · ${d.satis === false ? 'Satışa kapalı' : 'Satışa açık'}</b></div></div>
      <div class="card kK"><h3>Bilgiler</h3><div class="kN" style="line-height:1.7">${esc(d.tur_ad)} · Sevk önceliği ${d.oncelik || '–'}${d.kod ? ' · Kod ' + esc(d.kod) : ''}<br>${esc([d.adres, d.ilce, d.il].filter(Boolean).join(', ')) || 'Adres girilmemiş'}${d.tel ? '<br>☎ ' + esc(d.tel) : ''}${d.yetkili ? ' · ' + esc(d.yetkili) : ''}${d.not ? '<br>' + esc(d.not) : ''}</div></div>
      <div class="card kK"><h3>Ürünler <span class="u2S">${d.urunler.length}</span></h3>${d.urunler.length ? `<div style="overflow-x:auto"><table class="t"><tr><th>Ürün</th><th class="num">Adet</th><th class="num">Satış değeri</th><th></th></tr>${d.urunler.map((u) => `<tr data-a="${esc(u.anahtar)}"><td>${esc(u.ad)}</td><td class="num"><b>${sayi(u.adet)}</b></td><td class="num">${tlx(u.adet * u.fiyat)}</td><td class="num"><button type="button" class="btn" data-x="duz">Düzelt</button></td></tr>`).join('')}</table></div>` : '<p class="kN" style="margin:0">Bu depoda ürün yok. Satın alma teslimi, transfer ya da stok sayımıyla ürün ekleyin.</p>'}</div>
      <div class="card kK"><h3>Son hareketler</h3>${hareketTab(d.hareketler.map((h) => ({ ...h, depo_ad: d.ad })))}</div>`;
    $e('dpDz').onclick = () => pencere(DP.find((x) => x.id === d.id) || d);
    w.querySelectorAll('[data-x="duz"]').forEach((b) => b.onclick = () => { const tr = b.closest('tr'), td = tr.children[1], n0 = td.textContent.replace(/\./g, ''); td.innerHTML = `<input inputmode="numeric" value="${esc(n0)}" style="width:80px;height:34px;border:1px solid var(--line);border-radius:8px;text-align:right;padding:0 6px">`; b.textContent = 'Kaydet'; b.onclick = async () => { try { await sipApi('/warehouses/stock', 'PUT', { anahtar: tr.dataset.a, depo: d.id, adet: td.querySelector('input').value, not: 'Depo sayfasından düzeltme' }); detay(d.id); } catch (e) { $e('dpDM').innerHTML = `<span style="color:var(--red)">${esc(e.message)}</span>`; } }; });
  };
  // ===== Transferler =====
  let TL = [], yeniK = [];
  const trListe = async () => { $e('trLis').hidden = false; $e('trDet').hidden = true; try { if (!DP.length) await yukleDP(); } catch (e) {}
    $e('trFW').innerHTML = '<option value="">Tüm depolar</option>' + DP.map((d) => `<option value="${esc(d.id)}">${esc(d.ad)}</option>`).join('');
    try { TL = await sipApi('/transfers?durum=' + $e('trFD').value + '&depo=' + $e('trFW').value, 'GET'); } catch (e) { TL = []; }
    $e('trL').innerHTML = '<tr><th>No</th><th>Kaynak → Hedef</th><th class="num">Adet</th><th>Durum</th><th>Tarih</th></tr>' + (TL.length ? TL.map((t) => `<tr data-t="${esc(t.id)}" style="cursor:pointer"><td><b>${esc(t.no)}</b>${t.belge ? '<br><small class="kN">' + esc(t.belge) + '</small>' : ''}</td><td>${esc(t.kaynak_ad)} → ${esc(t.hedef_ad)}</td><td class="num">${sayi(t.adet)}</td><td><span class="k2D ${(DR[t.durum] || ['p'])[0]}">${esc(t.durum_ad)}</span></td><td>${trh(t.guncelleme || t.olustur)}</td></tr>`).join('') : '<tr><td colspan="5" class="kN" style="padding:20px;text-align:center">Transfer yok.</td></tr>'); };
  ['trFD', 'trFW'].forEach((x) => $e(x).addEventListener('change', trListe));
  $e('trL').addEventListener('click', (e) => { const r = e.target.closest('tr[data-t]'); if (r) location.hash = '#transferler/' + r.dataset.t; });
  $e('trYeni').onclick = () => { location.hash = '#transferler/yeni'; };
  const trYeni = async (kaynak0) => { $e('trLis').hidden = true; const w = $e('trDet'); w.hidden = false; if (!DP.length) await yukleDP(); try { ST = await sipApi('/warehouses/stock', 'GET'); } catch (e) { ST = []; } yeniK = [];
    const sec = (id, v) => `<select id="${id}">${DP.filter((d) => d.aktif !== false).map((d) => `<option value="${esc(d.id)}"${d.id === v ? ' selected' : ''}>${esc(d.ad)}</option>`).join('')}</select>`;
    const ilk = kaynak0 || (DP[0] || {}).id, hed = (DP.find((d) => d.id !== ilk && d.aktif !== false) || {}).id;
    w.innerHTML = `<div class="k2Ust"><a href="#transferler" class="g" aria-label="Geri">←</a><span class="y"><a href="#transferler">Transferler</a> › <b>Yeni transfer</b></span><span class="sg"><button type="button" class="btn" id="trTs">Taslak kaydet</button><button type="button" class="btn" id="trAn">Anlık transfer</button><button type="button" class="btn pri" id="trGo">Gönder</button></span></div><div id="trM" class="kMsj"></div>
      <div class="card kK"><h3>Depolar</h3><div class="u2F"><label class="f">Kaynak depo${sec('trKa', ilk)}</label><label class="f">Hedef depo${sec('trHe', hed)}</label><label class="f">Belge / irsaliye no<input id="trBe" maxlength="60"></label></div><label class="f">Not<textarea id="trNo" rows="2" maxlength="500"></textarea></label></div>
      <div class="card kK"><h3>Ürünler</h3><div class="u2F"><label class="f">Ürün ara<input id="trUA" list="trUL" placeholder="Ürün adını yazıp seçin" autocomplete="off"></label></div><datalist id="trUL"></datalist><div id="trKL"></div>
       <p class="kN" style="margin:8px 0 0">Listede yalnız stok sayısı tutulan ürünler çıkar. “Gönder” kaynak depodan düşer; hedef depoda “Teslim al” ile eklenir. “Anlık transfer” iki adımı birlikte yapar.</p></div>`;
    const dl = () => { const k = $e('trKa').value; $e('trUL').innerHTML = ST.filter((x) => (+x.depolar[k] || 0) > 0).map((x) => `<option value="${esc(x.ad)}">`).join(''); };
    const ciz = () => { const k = $e('trKa').value; $e('trKL').innerHTML = yeniK.map((x, i) => { const m = +((ST.find((y) => y.anahtar === x.anahtar) || { depolar: {} }).depolar[k]) || 0; return `<div class="trK" data-i="${i}"><b>${esc(x.ad)}</b><input inputmode="numeric" value="${x.adet}" aria-label="Adet"><span class="ml${m < x.adet ? ' az' : ''}">Kaynakta ${sayi(m)}</span><button type="button" class="btn" data-x="sil">Çıkar</button></div>`; }).join('') || '<p class="kN" style="margin:6px 0 0">Henüz ürün eklenmedi.</p>'; };
    dl(); ciz(); $e('trKa').onchange = () => { dl(); ciz(); };
    $e('trUA').addEventListener('change', () => { const x = ST.find((y) => y.ad === $e('trUA').value.trim()); if (!x) return; const e0 = yeniK.find((y) => y.anahtar === x.anahtar); if (e0) e0.adet++; else yeniK.push({ anahtar: x.anahtar, ad: x.ad, adet: 1 }); $e('trUA').value = ''; ciz(); });
    $e('trKL').addEventListener('input', (e) => { const r = e.target.closest('.trK'); if (r) { yeniK[+r.dataset.i].adet = Math.max(0, parseInt(e.target.value, 10) || 0); const k = $e('trKa').value, x = yeniK[+r.dataset.i], m = +((ST.find((y) => y.anahtar === x.anahtar) || { depolar: {} }).depolar[k]) || 0; r.querySelector('.ml').classList.toggle('az', m < x.adet); } });
    $e('trKL').addEventListener('click', (e) => { const b = e.target.closest('[data-x="sil"]'); if (b) { yeniK.splice(+b.closest('.trK').dataset.i, 1); ciz(); } });
    const kaydet = async (ek) => { try { const t = await sipApi('/transfers', 'POST', { kaynak: $e('trKa').value, hedef: $e('trHe').value, belge: $e('trBe').value, not: $e('trNo').value, kalemler: yeniK, ...ek }); location.hash = '#transferler/' + t.id; } catch (e) { $e('trM').innerHTML = `<span style="color:var(--red)">${esc(e.message)}</span>`; } };
    $e('trTs').onclick = () => kaydet({}); $e('trGo').onclick = () => kaydet({ gonder: true }); $e('trAn').onclick = (e) => iki(e.target, () => kaydet({ anlik: true }));
  };
  const trDetay = async (id) => { $e('trLis').hidden = true; const w = $e('trDet'); w.hidden = false; w.innerHTML = '<p class="kN">Yükleniyor…</p>'; let t; try { t = await sipApi('/transfers/' + id, 'GET'); } catch (e) { w.innerHTML = `<p style="color:var(--red)">${esc(e.message)}</p>`; return; }
    const d = DR[t.durum] || ['p', t.durum], tes = t.durum === 'yolda';
    w.innerHTML = `<div class="k2Ust"><a href="#transferler" class="g" aria-label="Geri">←</a><span class="y"><a href="#transferler">Transferler</a> › <b>${esc(t.no)}</b> <span class="k2D ${d[0]}">${esc(t.durum_ad)}</span></span><span class="sg">${t.durum === 'taslak' ? '<button type="button" class="btn" id="trSl" style="color:var(--red)">Sil</button><button type="button" class="btn pri" id="trGn">Gönder</button>' : ''}${['taslak', 'yolda'].includes(t.durum) ? '<button type="button" class="btn" id="trIp">İptal et</button>' : ''}${tes ? '<button type="button" class="btn pri" id="trTa">Teslim al</button>' : ''}</span></div><div id="trM" class="kMsj"></div>
      <div class="u3Sy"><div><small>Kaynak</small><b style="font-size:15px">${esc(t.kaynak_ad)}</b></div><div><small>Hedef</small><b style="font-size:15px">${esc(t.hedef_ad)}</b></div><div><small>Adet</small><b>${sayi(t.adet)}</b></div>${t.belge ? `<div><small>Belge no</small><b style="font-size:15px">${esc(t.belge)}</b></div>` : ''}</div>
      <div class="card kK"><h3>Ürünler</h3>${t.kalemler.map((x) => `<div class="trK" data-a="${esc(x.anahtar)}"><b>${esc(x.ad)}</b><span>${sayi(x.adet)} adet</span>${tes ? `<input inputmode="numeric" value="${x.adet}" aria-label="Teslim alınan"><input class="nt" placeholder="Eksik/hasar notu" maxlength="200">` : `<span class="ml">${['teslim', 'kismi'].includes(t.durum) ? 'Teslim: ' + sayi(x.teslim) + (x.eksik ? ' · eksik ' + sayi(x.eksik) : '') : ''}</span><span class="ml">${esc(x.not || '')}</span>`}</div>`).join('')}
       ${tes ? '<label class="kSw" style="margin-top:10px"><input type="checkbox" id="trEg"><span class="kT"></span><span><b>Eksik adetleri kaynak depoya geri ekle</b><small>Kapalıysa eksik ya da hasarlı adetler stoktan düşülmüş kalır (kayıp).</small></span></label>' : ''}${t.not ? `<p class="kN" style="margin:10px 0 0">Not: ${esc(t.not)}</p>` : ''}</div>
      <div class="card kK"><h3>Zaman çizelgesi</h3><div class="trZ">${t.gecmis.slice().reverse().map((g) => `<div><time>${trh(g.t)}</time><span>${esc(g.m)}${g.k ? ' <small class="kN">· ' + esc(g.k) + '</small>' : ''}</span></div>`).join('')}</div></div>`;
    const is = async (b) => { try { await sipApi('/transfers/' + t.id, 'PUT', b); trDetay(t.id); } catch (e) { $e('trM').innerHTML = `<span style="color:var(--red)">${esc(e.message)}</span>`; } };
    if ($e('trGn')) $e('trGn').onclick = () => is({ islem: 'gonder' });
    if ($e('trSl')) $e('trSl').onclick = (e) => iki(e.target, async () => { try { await sipApi('/transfers/' + t.id, 'DELETE'); location.hash = '#transferler'; } catch (z) { $e('trM').innerHTML = `<span style="color:var(--red)">${esc(z.message)}</span>`; } });
    if ($e('trIp')) $e('trIp').onclick = (e) => iki(e.target, () => is({ islem: 'iptal' }));
    if ($e('trTa')) $e('trTa').onclick = () => is({ islem: 'teslim', eksik_geri: $e('trEg').checked, kalemler: [...w.querySelectorAll('.trK[data-a]')].map((r) => ({ anahtar: r.dataset.a, teslim: r.querySelector('input').value, not: (r.querySelector('.nt') || {}).value || '' })) });
  };
  // ===== Ürün düzenleyicide depo dağılımı =====
  const ueKutu = async (slug) => { if (!slug) return; let L; try { L = await sipApi('/warehouses/stock?anahtar=' + encodeURIComponent(slug), 'GET'); if (!DP.length) await yukleDP(); } catch (e) { return; } if (!L.length || DP.length < 2) return;
    const yer = ($e('ueS') && $e('ueS').closest('label')) || document.querySelector('#ue fieldset'); if (!yer || document.getElementById('dpUe')) return;
    const D = DP.filter((d) => d.aktif !== false), k = document.createElement('div'); k.className = 'dpUe'; k.id = 'dpUe';
    k.innerHTML = `<b>Depo dağılımı</b> <small class="kN">· sitede satılabilir stok satışa açık depoların toplamıdır</small><table>${L.map((x) => `<tr><td colspan="2"><b>${esc(x.ad)}</b> · satılabilir ${sayi(x.satis)}</td></tr>${D.map((d) => `<tr data-a="${esc(x.anahtar)}" data-d="${esc(d.id)}"><td>${esc(d.ad)}${d.satis === false ? ' <small class="kN">(satışa kapalı)</small>' : ''}</td><td class="n"><input inputmode="numeric" value="${+x.depolar[d.id] || 0}"></td></tr>`).join('')}`).join('')}</table>
      <div style="display:flex;gap:8px;align-items:center;margin-top:8px"><button type="button" class="btn" id="dpUeK">Depo adetlerini kaydet</button><span class="kMsj" id="dpUeM"></span></div>`;
    yer.insertAdjacentElement('afterend', k);
    $e('dpUeK').onclick = async () => { const G = {}; k.querySelectorAll('tr[data-a]').forEach((r) => { (G[r.dataset.a] = G[r.dataset.a] || {})[r.dataset.d] = r.querySelector('input').value; });
      try { let son = null; for (const [a, dag] of Object.entries(G)) son = await sipApi('/warehouses/stock', 'PUT', { anahtar: a, dagilim: dag, not: 'Ürün düzenleme ekranından' }); if (son && $e('ueS') && Object.keys(G).length === 1) $e('ueS').value = son.satis;
        $e('dpUeM').innerHTML = '<span style="color:var(--g)">✓ Kaydedildi; sitedeki stok güncellendi.</span>'; } catch (e) { $e('dpUeM').innerHTML = `<span style="color:var(--red)">${esc(e.message)}</span>`; } }; };
  if (typeof window.urunDuzenle === 'function') { const eski = window.urunDuzenle; window.urunDuzenle = async function (slug) { const r = await eski.apply(this, arguments); setTimeout(() => ueKutu(slug), 400); return r; }; }
  // ===== Satın alma / stok sayımı: depo seçimi =====
  const secDoldur = async () => { try { if (!DP.length) await yukleDP(); } catch (e) { return; } const D = DP.filter((d) => d.aktif !== false); if (D.length < 2) return;
    ['sdDepo', 'ssDepo'].forEach((i) => { const x = $e(i); if (!x || x.options.length) return; x.innerHTML = D.map((d) => `<option value="${esc(d.id)}">${esc(d.ad)}</option>`).join(''); x.closest('.dpSec').hidden = false; }); };
  // ===== Yönlendirme =====
  const ac = () => { const h = (location.hash || '').slice(1), [v, id] = h.split('/');
    if (v === 'depolar') { if (id) detay(id); else liste(); }
    if (/^(satin-alma|stok-sayim)/.test(v)) secDoldur();
    else if (v === 'transferler') { if (id && id.startsWith('yeni')) trYeni((id.split('kaynak=')[1] || '').split('&')[0]); else if (id) trDetay(id); else trListe(); } };
  addEventListener('hashchange', ac); ac();
})();
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w', encoding='utf-8').write(s); print('depo panel ok')
