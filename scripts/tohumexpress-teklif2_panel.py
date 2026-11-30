# Panel › İndirimler › Kampanya Teklifleri (TEKLIF2_PANEL): son 1 ay özeti, liste (durum, tür, sayfa),
# Cross Sell / Up Sell seçimi ve tam sayfa düzenleyici: rapor, ad, teklif sayfası (ödeme / ödeme sonrası / ürün sayfası),
# birden çok teklif (ürün, başlık, açıklama, yüzde / sabit tutar, satış / indirimli fiyat üzerinden, geri sayım,
# sepette varsa gösterme) ve canlı önizleme, uygulanacak ürünler (kategori / ürün), en az / en çok sepet, tarihler.
# Ayrıca: sayfa → menü eşlemesi (NAV_ES) — alt sayfalar (#siparis/…, #teklif/…) menüde doğru öğeyi işaretler.
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'TEKLIF2_PANEL' in s:
    print('zaten'); raise SystemExit
r = [
 ("""  <section id="v-teklifler">
   <div class="top"><h1>Kampanya teklifleri</h1></div>
   <div class="kOz" id="tkOzet3"></div>
   <div id="tkYer"></div>
  </section>""",
  """  <section id="v-teklifler"><!-- TEKLIF2_PANEL -->
   <div class="top"><h1>Kampanya teklifleri</h1><div class="r"><button class="btn pri" type="button" onclick="document.getElementById('tk2Modal').classList.add('on')">+ Kampanya teklifi ekle</button></div></div>
   <div class="k2Oz"><span class="et">Son 1 ay</span><div id="tkOzet3" class="k2OzI"></div></div>
   <div class="card" style="padding:0"><div class="k2Ara"><input id="tk2Ara" placeholder="Tabloda arama yapın"><select id="tk2Fil"><option value="">Tüm durumlar</option><option value="aktif">Aktif</option><option value="pasif">Pasif</option><option value="plan">Planlandı</option><option value="bitti">Sona erdi</option></select></div>
    <div style="overflow-x:auto"><table class="t k2T" id="tk2List"><tr><td style="padding:20px;color:var(--muted)">Yükleniyor…</td></tr></table></div><div class="k2Alt" id="tk2Say"></div></div>
   <div id="tkYer" hidden></div>
  </section>
  <section id="v-teklif">
   <div class="k2Ust"><a href="#teklifler" class="g" aria-label="Geri">←</a><span class="y"><a href="#teklifler">Kampanya teklifleri</a> › <b id="tdAd">Yeni teklif</b></span><span class="sg"><span id="tdDur"></span><button type="button" class="btn" id="tdAkt" hidden></button><button type="button" class="btn" id="tdSil" hidden>Sil</button><button type="button" class="btn pri" id="tdKaydet">Kaydet</button></span></div>
   <div class="k2Govde">
    <div id="tdMsj" class="kMsj"></div>
    <div class="card kK" id="tdRapor" hidden><h3>Kampanya teklifi raporu <span class="et">Son 1 ay</span></h3><div class="k2OzI" id="tdRaporI"></div><div class="tdIst" id="tdIst"></div></div>
    <div class="card kK"><h3>Başlık</h3><label class="f">Kampanya teklifi adı *<input id="tdBaslik" maxlength="90" placeholder="ör. Bahçenize can katacak özel indirim"></label><small class="kN">Müşteriler bu adı görmez; listede ve raporlarda kullanılır.</small>
     <div class="tdTur" id="tdTurB"></div></div>
    <div class="card kK"><h3>Teklif sayfası</h3><p class="kN" style="margin:-6px 0 10px">Kampanya teklifinin hangi sayfada görüneceğini belirleyin.</p>
     <div class="kSec4 uc" id="tdSayfa"><button type="button" data-v="odeme"><i>▭</i>Ödeme sayfası</button><button type="button" data-v="sonra"><i>✓</i>Ödeme sonrası</button><button type="button" data-v="urun"><i>◫</i>Ürün sayfası</button></div>
     <p class="kN" id="tdSayfaN" style="margin:10px 0 0"></p></div>
    <div class="card kK"><h3>Teklifler</h3><p class="kN" style="margin:-6px 0 10px">Sırayla denenir: müşteriye koşulları sağlayan ilk teklif gösterilir.</p><div id="tdTeklifler"></div>
     <div style="text-align:center;margin-top:12px"><button type="button" class="btn" id="tdEkle">⊕ Teklif ekle</button></div></div>
    <div class="card kK"><h3>Uygula</h3><p class="kN" style="margin:-6px 0 10px" id="tdUygN">Teklif, sepetinde (ürün sayfasında: incelediği üründe) aşağıdaki ürünler bulunan müşterilere gösterilir.</p>
     <div class="kSec4 iki" id="tdKapsam"><button type="button" data-v="tum"><i>▦</i>Tüm ürünler</button><button type="button" data-v="belirli"><i>⛉</i>Belirli ürünler</button></div>
     <div id="tdBelirli" class="tdKos" hidden><div class="u"><select id="tdKosTip"><option value="kategori">Kategoriler</option><option value="urun">Ürünler</option></select><input id="tdKosAra" list="tdKosL" autocomplete="off" placeholder="Yazıp listeden seçin"><datalist id="tdKosL"></datalist><button type="button" class="btn" id="tdKosTemiz">Temizle</button></div><div class="tdCip" id="tdKosC"></div></div></div>
    <div class="card kK"><h3>Gereksinimler</h3><p class="kN" style="margin:-6px 0 6px">Kampanya teklifi, müşteri sepeti aşağıdaki şartları sağlarsa uygulanır.</p>
     <label class="kSw"><input type="checkbox" id="tdMinS"><span class="kT"></span><span><b>En az sepet tutarını belirle</b></span></label><div class="kAlt" data-sw="tdMinS"><label class="f" style="max-width:220px">En az (TL)<input id="tdMin" inputmode="decimal"></label></div>
     <label class="kSw"><input type="checkbox" id="tdMaxS"><span class="kT"></span><span><b>En çok sepet tutarını belirle</b></span></label><div class="kAlt" data-sw="tdMaxS"><label class="f" style="max-width:220px">En çok (TL)<input id="tdMax" inputmode="decimal"></label></div></div>
    <div class="card kK"><h3>Aktif tarihler</h3>
     <label class="kSw"><input type="checkbox" id="tdBasS"><span class="kT"></span><span><b>Başlangıç tarihi ekle</b></span></label><div class="kAlt" data-sw="tdBasS"><input type="datetime-local" id="tdBas" class="kIn"></div>
     <label class="kSw"><input type="checkbox" id="tdBitS"><span class="kT"></span><span><b>Bitiş tarihi ekle</b></span></label><div class="kAlt" data-sw="tdBitS"><input type="datetime-local" id="tdBit" class="kIn"></div></div>
   </div>
  </section>
  <div class="modal" id="tk2Modal"><div class="box" style="max-width:540px"><div style="display:flex;justify-content:space-between;align-items:center"><h3 style="margin:0;font-size:18px">Kampanya teklifi ekle</h3><button class="btn" type="button" onclick="document.getElementById('tk2Modal').classList.remove('on')">✕</button></div>
   <button type="button" class="kSecB" onclick="document.getElementById('tk2Modal').classList.remove('on');location.hash='#teklif/yeni-cross'"><b>Cross Sell (Çapraz satış)</b><small>Kampanyalı ürünü sepete ekleme.</small></button>
   <button type="button" class="kSecB" onclick="document.getElementById('tk2Modal').classList.remove('on');location.hash='#teklif/yeni-up'"><b>Up Sell (Yukarı satış)</b><small>Sepetteki ürünün daha üst versiyonunu sunma.</small></button></div></div>"""),
 ("const BASLIK = { siparis: 'Sipariş',", "const NAV_ES = window.NAV_ES = { siparis: 'siparisler', teklif: 'teklifler', 'kampanya-duz': 'kampanyalar' };\nconst BASLIK = { teklif: 'Kampanya teklifi', siparis: 'Sipariş',"),
 ("a.dataset.v === (v === 'siparis' ? 'siparisler' : v)", "a.dataset.v === (NAV_ES[v] || v)"),
 ("if (v === 'siparis') v = 'siparisler';", "v = (window.NAV_ES || {})[v] || v;"),
 ("if (h === '#teklifler') tkRapor(); };", "};"),
 ("const $e = (x) => document.getElementById(x); if (!$e('cpKaydet')) return;", "const $e = (x) => document.getElementById(x); if (!$e('cpKaydet') || $e('tk2List')) return; // TEKLIF2_PANEL yerine geçti"),
]
for a, b in r:
    assert s.count(a) == 1, (a[:90], s.count(a))
    s = s.replace(a, b, 1)

CSS = """<style>/* TEKLIF2_PANEL */
.k2Oz{position:relative;border:1px solid var(--line);border-radius:16px;background:#fff;padding:22px 16px 14px;margin:6px 0 14px}.k2Oz>.et,.kK h3 .et{font-size:11.5px;font-weight:600;border:1px solid var(--line);border-radius:6px;padding:2px 7px;background:#fff;color:#475569}.k2Oz>.et{position:absolute;top:-10px;left:18px}
.k2OzI{display:grid;grid-template-columns:1fr 1fr 1.1fr;gap:0}.k2OzI>div{padding:6px 18px}.k2OzI>div+div{border-left:1px solid var(--line)}.k2OzI small{display:block;color:var(--muted);font-size:13px}.k2OzI b{display:block;font-size:26px;margin-top:6px;font-weight:700}.k2OzI .vu{background:#eef2ff;border:1px solid #c7d2fe!important;border-radius:12px;text-align:center}.k2OzI .vu b{color:#1e1b4b}
.k2Ara{display:flex;gap:10px;flex-wrap:wrap;padding:12px 14px;border-bottom:1px solid var(--line)}.k2Ara input,.k2Ara select{height:40px;border:1px solid var(--line);border-radius:10px;padding:0 12px;background:#fff;font:inherit;font-size:14px}.k2Ara input{flex:1;max-width:360px;min-width:180px}
.k2T td,.k2T th{vertical-align:middle}.k2T tr[data-id]{cursor:pointer}.k2T tr[data-id]:hover td{background:#f8fafc}.k2T .ad b{display:block;font-weight:600}.k2T .ad small{color:#2563eb;font-size:12.5px}.k2Alt{padding:10px 14px;color:var(--muted);font-size:13px;border-top:1px solid var(--line)}
.k2D{display:inline-block;font-size:12px;font-weight:700;border-radius:6px;padding:2px 8px;border:1px solid}.k2D.a{color:#067647;background:#ecfdf3;border-color:#abefc6}.k2D.p{color:#475569;background:#f1f5f9;border-color:#e2e8f0}.k2D.pl{color:#1d4ed8;background:#eff6ff;border-color:#bfdbfe}.k2D.b{color:#b42318;background:#fef3f2;border-color:#fecdca}
.k2Ust{position:sticky;top:calc(var(--hbH,74px) + 6px);z-index:15;display:flex;align-items:center;gap:12px;background:#fff;border:1px solid var(--line);border-radius:14px;padding:10px 14px;margin:0 0 14px;box-shadow:0 6px 18px -12px rgba(15,23,42,.25)}.k2Ust a{color:var(--muted);text-decoration:none}.k2Ust a:hover{color:#0f172a}
.k2Ust .g{display:grid;place-items:center;width:36px;height:36px;border-radius:10px;border:1px solid var(--line);color:#0f172a!important;font-size:17px;flex:none}
.k2Ust .y{font-size:15px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--muted)}.k2Ust .y b{color:#0f172a;font-weight:700;font-size:16px}.k2Ust .sg{margin-left:auto;display:flex;gap:8px;align-items:center;flex:none}.k2Ust .btn{height:38px}
.k2Govde{max-width:1140px;margin:0 auto;padding:0 0 40px}.kSec4.uc{grid-template-columns:repeat(3,minmax(0,1fr))}
.k2Ust [hidden]{display:none!important}
.tdTur{margin-top:12px;font-size:13px;color:#334155}.tdTur b{background:#f1f5f9;border-radius:7px;padding:3px 9px}
.tdK{border:1px solid var(--line);border-radius:14px;background:#f8fafc;padding:12px;margin-bottom:12px}.tdK .bs{display:flex;justify-content:space-between;align-items:center;font-weight:700;padding:2px 4px 10px}.tdK .bs button{border:0;background:none;color:var(--red);cursor:pointer;font-weight:600}
.tdK .ic{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:14px;background:#fff;border:1px solid var(--line);border-radius:12px;padding:14px}.tdK .ic>div{min-width:0}.tdK .f{margin-bottom:10px}
.tdK .oy{display:flex;gap:0}.tdK .oy input{border-radius:10px 0 0 10px}.tdK .oy select{border-radius:0 10px 10px 0;border-left:0;height:42px;border:1px solid var(--line);padding:0 10px;background:#fff;font:inherit}
.tdK .rd{display:flex;gap:16px;flex-wrap:wrap;font-size:14px;margin:4px 0 10px}.tdK .rd label{display:flex;gap:6px;align-items:center;cursor:pointer}
.tdK .sw2{display:flex;gap:10px;align-items:center;margin:8px 0;font-size:14px;font-weight:600;cursor:pointer}.tdK .sw2 input{width:18px;height:18px}.tdK .dk{display:flex;gap:8px;align-items:center;margin:0 0 6px 28px}.tdK .dk input{width:90px;height:38px;border:1px solid var(--line);border-radius:9px;padding:0 10px}
.tdOn{font-size:13px;font-weight:700;color:#475569;margin-bottom:8px}.tdPv{border:1px solid #f0d9a8;background:#fffdf7;border-radius:14px;overflow:hidden}.tdPv .ts{background:#fdeaea;text-align:center;padding:8px;font-size:13.5px;font-weight:600}.tdPv .ts b{color:#d92d20}.tdPv .ti{padding:14px}.tdPv h4{margin:0 0 6px;font-size:16px}.tdPv p{margin:0 0 10px;color:#4b5a50;font-size:13.5px}
.tdPv .tu{display:flex;gap:12px;align-items:center}.tdPv img{width:72px;height:72px;border-radius:10px;object-fit:cover;border:1px solid #ece7dc;background:#fff}.tdPv .te{display:inline-block;background:#fdf0c2;color:#7a5200;font-weight:700;font-size:12px;padding:2px 7px;border-radius:6px;margin:4px 0}.tdPv s{color:#98a29c;margin-right:6px}.tdPv .tb{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px}.tdPv .tb span{height:40px;border-radius:10px;display:grid;place-items:center;font-weight:700;font-size:13.5px;border:1.5px solid #d8ddd9;background:#fff}.tdPv .tb span+span{background:#1f2a24;color:#fff;border-color:#1f2a24}
.tdKos{margin-top:12px;border:1px solid var(--line);border-radius:12px;padding:12px;background:#f8fafc}.tdKos .u{display:flex;gap:8px;flex-wrap:wrap}.tdKos select,.tdKos input{height:40px;border:1px solid var(--line);border-radius:10px;padding:0 10px;background:#fff;font:inherit;font-size:14px}.tdKos input{flex:1;min-width:200px}
.tdCip{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px;max-height:240px;overflow:auto}.tdCip span{display:inline-flex;gap:6px;align-items:center;background:#fff;border:1px solid var(--line);border-radius:8px;padding:5px 9px;font-size:13px}.tdCip button{border:0;background:none;cursor:pointer;color:#64748b;font-size:15px;line-height:1}
.tdIst{display:flex;gap:18px;flex-wrap:wrap;margin-top:12px;font-size:13px;color:var(--muted)}.tdIst b{color:#0f172a}
@media(max-width:860px){.k2Ust{flex-wrap:wrap}.k2Ust .sg{width:100%}.k2Ust .sg .btn{flex:1}.k2OzI{grid-template-columns:1fr}.k2OzI>div+div{border-left:0;border-top:1px solid var(--line)}.tdK .ic{grid-template-columns:1fr}.kSec4.uc{grid-template-columns:1fr}}
</style>"""
s = s.replace('</head>', CSS + '</head>', 1)

JS = r"""
// ---------- TEKLIF2_PANEL: kampanya teklifleri ----------
(function () { const hb = document.querySelector('.hbar'); if (!hb) return; const f = () => document.documentElement.style.setProperty('--hbH', hb.offsetHeight + 'px'); f(); addEventListener('resize', f); if (window.ResizeObserver) new ResizeObserver(f).observe(hb); })();
(function () {
  const $e = (x) => document.getElementById(x); if (!$e('tk2List')) return;
  const tlx = (n) => (+n || 0).toLocaleString('tr-TR', { style: 'currency', currency: 'TRY' });
  let L = [], U = {}, KAT = [], d = null, uYuk = null;
  const SAYFA = { odeme: 'Ödeme sayfası', sonra: 'Ödeme sonrası', urun: 'Ürün sayfası' }, TUR = { cross: 'Cross Sell (Çapraz satış)', up: 'Up Sell (Yukarı satış)' };
  const SAYFA_N = { odeme: 'Teklif ödeme sayfasında, sipariş özetinin üstünde gösterilir; kabul edilirse ürün indirimli olarak siparişe eklenir.', sonra: 'Teklif sipariş tamamlandıktan sonra teşekkür ekranında gösterilir; kabul eden müşteri ürünü indirimli fiyatla yeni bir siparişte alır.', urun: 'Teklif, Uygula bölümündeki koşula uyan ürünün sayfasında (sepete ekle alanının altında) gösterilir.' };
  const urunler = () => uYuk || (uYuk = (async () => { for (let pg = 1; pg <= 10; pg++) { const r = await fetch('/api/v1/products?per_page=200&page=' + pg, { credentials: 'same-origin' }).then((x) => x.json()).catch(() => null); if (!r || !r.data || !r.data.length) break; r.data.forEach((x) => { U[x.slug] = x; }); if (r.data.length < 200) break; }
    const k = new Set(); Object.values(U).forEach((x) => { if (x.category) { k.add(x.category); (x.subcategories || []).forEach((a) => k.add(x.category + ' › ' + a)); } }); KAT = [...k].sort((a, b) => a.localeCompare(b, 'tr')); })());
  const uAd = (sl) => (U[sl] && U[sl].name) || sl || '';
  const uSl = (ad) => { ad = String(ad || '').trim(); const x = Object.values(U).find((y) => y.name === ad) || U[ad]; return x ? x.slug : ''; };
  const uFiyat = (sl) => { const u = U[sl]; const v = u && (u.variants || []).find((y) => y.in_stock !== false) || (u && u.variants || [])[0]; return v ? { f: +v.price || 0, e: +v.list_price || 0 } : { f: 0, e: 0 }; };
  const durum = (t) => { const n = Date.now(); if (!t.active) return ['p', 'Pasif']; if (t.starts_at && Date.parse(t.starts_at) > n) return ['pl', 'Planlandı']; if (t.ends_at && Date.parse(t.ends_at) < n) return ['b', 'Sona erdi']; return ['a', 'Aktif']; };
  const indEt = (x) => x.discount_type === 'tutar' ? tlx(x.amount) + ' indirim' : '%' + (+x.amount || 0).toLocaleString('tr-TR') + ' indirim';
  // Son 1 ay: gerçek siparişlerden (iptal / iade hariç)
  const rapor = (id) => { const G = ((window.GERCEK && GERCEK.siparisler) || []).filter((o) => o.offer && (!id || o.offer.id === id) && !['iptal', 'iade'].includes(o.status) && Date.now() - Date.parse(o.created_at) < 30 * 864e5);
    let ek = 0; G.forEach((o) => { const it = (o.items || []).find((x) => x.slug + (x.variant_name ? '|' + x.variant_name : '') === o.offer.line || x.slug === String(o.offer.line).split('|')[0]); if (it) ek += (+it.unit_price || 0) - (+o.offer.amount || 0); });
    return `<div><small>Teklif kullanılan sipariş sayısı</small><b>${G.length}</b></div><div><small>Sepete eklenen ürün sayısı</small><b>${G.length}</b></div><div class="vu"><small>Yaratılan ek ciro</small><b>${tlx(ek)}</b></div>`; };
  const listeCiz = () => { const q = $e('tk2Ara').value.trim().toLocaleLowerCase('tr'), f = $e('tk2Fil').value;
    const M = L.filter((t) => (!q || (t.name + ' ' + t.offers.map((x) => uAd(x.product) + ' ' + x.title).join(' ')).toLocaleLowerCase('tr').includes(q)) && (!f || { aktif: 'a', pasif: 'p', plan: 'pl', bitti: 'b' }[f] === durum(t)[0]));
    $e('tk2List').innerHTML = `<tr><th>Kampanya teklifi</th><th>Durum</th><th>Teklif türü</th><th>Teklif sayfası</th><th>Gösterim / kabul</th><th></th></tr>` + (M.length ? M.map((t) => { const dd = durum(t), x = t.offers[0] || {};
      return `<tr data-id="${esc(t.id)}"><td class="ad"><b>${esc(t.name)}</b><small>${esc(indEt(x))}${t.offers.length > 1 ? ' · ' + t.offers.length + ' teklif' : ''}</small></td><td><span class="k2D ${dd[0]}">${dd[1]}</span></td><td>${TUR[t.type] || ''}</td><td>${SAYFA[t.page] || ''}</td><td>${t.stats.shown} / ${t.stats.accepted}</td><td style="text-align:right;color:var(--muted)">›</td></tr>`; }).join('')
      : `<tr><td colspan="6" style="padding:28px;text-align:center;color:var(--muted)">${L.length ? 'Aramaya uyan teklif yok.' : 'Henüz kampanya teklifi yok. “+ Kampanya teklifi ekle” ile başlayın.'}</td></tr>`);
    $e('tk2Say').textContent = M.length ? `1 - ${M.length} / ${M.length} adet` : ''; };
  const yukle = async () => { try { L = await sipApi('/cross-sell', 'GET'); await urunler(); $e('tkOzet3').innerHTML = rapor(); listeCiz(); } catch (e) { $e('tk2List').innerHTML = `<tr><td style="padding:20px;color:var(--red)">${esc(e.message)}</td></tr>`; } };
  $e('tk2Ara').oninput = listeCiz; $e('tk2Fil').onchange = listeCiz;
  $e('tk2List').onclick = (e) => { const r = e.target.closest('tr[data-id]'); if (r) location.hash = '#teklif/' + r.dataset.id; };

  // ---- düzenleyici ----
  const sec = (id, v) => { $e(id).querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.v === v)); };
  const secAl = (id) => ((($e(id).querySelector('button.on')) || {}).dataset || {}).v;
  ['tdSayfa', 'tdKapsam'].forEach((id) => $e(id).addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; sec(id, b.dataset.v); if (id === 'tdSayfa') $e('tdSayfaN').textContent = SAYFA_N[b.dataset.v]; if (id === 'tdKapsam') $e('tdBelirli').hidden = b.dataset.v !== 'belirli'; teklifCiz(); }));
  document.querySelectorAll('#v-teklif .kAlt').forEach((a) => { const c = $e(a.dataset.sw), g = () => { a.style.display = c.checked ? '' : 'none'; }; c.addEventListener('change', g); g(); });
  const swSet = (id, val) => { $e(id).checked = !!val; $e(id).dispatchEvent(new Event('change')); };
  const msj = (t, h) => { $e('tdMsj').innerHTML = t ? `<span style="color:${h ? 'var(--red)' : 'var(--g)'}">${esc(t)}</span>` : ''; if (t) $e('tdMsj').scrollIntoView({ block: 'center', behavior: 'smooth' }); };
  const kosCiz = () => { const tip = $e('tdKosTip').value; $e('tdKosL').innerHTML = (tip === 'kategori' ? KAT : Object.values(U).map((x) => x.name)).map((x) => `<option value="${esc(x)}"></option>`).join('');
    $e('tdKosC').innerHTML = d.condition.values.length ? d.condition.values.map((x, i) => `<span>${esc(tip === 'urun' ? uAd(x) : x)}<button type="button" data-i="${i}" aria-label="Kaldır">×</button></span>`).join('') : '<small class="kN">Henüz seçim yok.</small>'; };
  $e('tdKosTip').onchange = () => { d.condition.type = $e('tdKosTip').value; d.condition.values = []; kosCiz(); };
  $e('tdKosAra').onchange = () => { const v = $e('tdKosAra').value.trim(), tip = $e('tdKosTip').value, x = tip === 'urun' ? uSl(v) : (KAT.includes(v) ? v : ''); if (x && !d.condition.values.includes(x)) d.condition.values.push(x); $e('tdKosAra').value = ''; kosCiz(); };
  $e('tdKosC').onclick = (e) => { const b = e.target.closest('[data-i]'); if (b) { d.condition.values.splice(+b.dataset.i, 1); kosCiz(); } };
  $e('tdKosTemiz').onclick = () => { d.condition.values = []; kosCiz(); };
  const onizle = (x) => { const u = U[x.product], fz = uFiyat(x.product), taban = x.price_base === 'satis' && fz.e > fz.f ? fz.e : fz.f, y = Math.max(0, Math.min(fz.f, x.discount_type === 'tutar' ? taban - (+x.amount || 0) : taban * (100 - (+x.amount || 0)) / 100));
    if (!u) return '<div class="tdPv"><div class="ti" style="color:var(--muted);font-size:13.5px">Önizleme için ürün seçin.</div></div>';
    return `<div class="tdPv">${x.countdown ? `<div class="ts">Teklif süresi: <b>${String(+x.minutes || 10).padStart(2, '0')}:00</b></div>` : ''}<div class="ti">${x.title ? `<h4>${esc(x.title)}</h4>` : ''}${x.text ? `<p>${esc(x.text)}</p>` : ''}${d.type === 'up' && x.source ? `<p style="font-size:12.5px">Sepetindeki <b>${esc(uAd(x.source))}</b> yerine:</p>` : ''}
      <div class="tu"><img src="${esc(u.image || '')}" alt=""><div><b>${esc(u.name)}</b><br><span class="te">${esc(indEt(x)).replace(' indirim', ' İndirim')}</span><div>${y < fz.f ? `<s>${tlx(fz.f)}</s>` : ''}<b>${tlx(y)}</b></div></div></div>
      <div class="tb"><span>Teklifi reddet</span><span>${d.page === 'odeme' ? 'Siparişime ekle' : 'Sepete ekle'}</span></div></div></div>`; };
  const teklifCiz = () => { if (!d) return; d.page = secAl('tdSayfa') || d.page; const ul = `<datalist id="tdUL">${Object.values(U).map((x) => `<option value="${esc(x.name)}"></option>`).join('')}</datalist>`;
    $e('tdTurB').innerHTML = `Teklif türü: <b>${TUR[d.type]}</b>`;
    $e('tdTeklifler').innerHTML = ul + d.offers.map((x, i) => `<div class="tdK" data-i="${i}"><div class="bs"><span>${i + 1}. teklif</span>${d.offers.length > 1 ? '<button type="button" data-a="sil">Teklifi kaldır</button>' : ''}</div><div class="ic"><div>
      ${d.type === 'up' ? `<label class="f">Sepetteki ürün (yükseltilecek) *<input data-k="source" list="tdUL" value="${esc(uAd(x.source))}" placeholder="Ürün adını yazıp seçin" autocomplete="off"></label>` : ''}
      <label class="f">${d.type === 'up' ? 'Yerine önerilecek ürün' : 'Önerilecek ürün'} *<input data-k="product" list="tdUL" value="${esc(uAd(x.product))}" placeholder="Ürün adını yazıp seçin" autocomplete="off"></label>
      <label class="f">Kampanya teklif başlığı *<input data-k="title" maxlength="90" value="${esc(x.title)}" placeholder="ör. Toprağınızın temelini sağlamlaştırın"></label>
      <label class="f">Teklif açıklaması<input data-k="text" maxlength="300" value="${esc(x.text)}" placeholder="Müşteriye kısa açıklama"></label>
      <label class="f">İndirim *<div class="oy"><input data-k="amount" inputmode="decimal" value="${x.amount || ''}" placeholder="10"><select data-k="discount_type"><option value="yuzde"${x.discount_type !== 'tutar' ? ' selected' : ''}>Yüzdelik (%)</option><option value="tutar"${x.discount_type === 'tutar' ? ' selected' : ''}>Sabit tutar (TL)</option></select></div></label>
      <div class="f" style="margin-bottom:4px">Uygulanacak fiyat</div><div class="rd"><label><input type="radio" name="tdPb${i}" data-k="price_base" value="satis"${x.price_base === 'satis' ? ' checked' : ''}> Satış fiyatı üstünden</label><label><input type="radio" name="tdPb${i}" data-k="price_base" value="indirimli"${x.price_base !== 'satis' ? ' checked' : ''}> İndirimli fiyat üstünden</label></div>
      <label class="sw2"><input type="checkbox" data-k="countdown"${x.countdown ? ' checked' : ''}> Geri sayım ekle</label>${x.countdown ? `<div class="dk"><input data-k="minutes" inputmode="numeric" value="${x.minutes || 10}"> dk</div>` : ''}
      <label class="sw2"><input type="checkbox" data-k="hide_if_in_cart"${x.hide_if_in_cart ? ' checked' : ''}> Ürün sepette varsa teklifi gösterme</label>
     </div><div><div class="tdOn">Önizleme</div>${onizle(x)}</div></div></div>`).join(''); };
  $e('tdTeklifler').addEventListener('change', (e) => { const k = e.target.dataset.k, kart = e.target.closest('.tdK'); if (!k || !kart) return; const x = d.offers[+kart.dataset.i];
    if (k === 'product' || k === 'source') { const sl = uSl(e.target.value); x[k] = sl || ''; if (!sl) e.target.value = ''; }
    else if (k === 'countdown' || k === 'hide_if_in_cart') x[k] = e.target.checked; else x[k] = e.target.value; if (!['title', 'text', 'amount', 'minutes'].includes(k)) teklifCiz(); });
  $e('tdTeklifler').addEventListener('input', (e) => { const k = e.target.dataset.k, kart = e.target.closest('.tdK'); if (!kart || !['title', 'text', 'amount', 'minutes'].includes(k)) return; d.offers[+kart.dataset.i][k] = e.target.value; const pv = kart.querySelector('.tdOn').parentNode; pv.innerHTML = '<div class="tdOn">Önizleme</div>' + onizle(d.offers[+kart.dataset.i]); });
  $e('tdTeklifler').addEventListener('click', (e) => { const b = e.target.closest('[data-a="sil"]'); if (!b) return; d.offers.splice(+b.closest('.tdK').dataset.i, 1); teklifCiz(); });
  const bos = () => ({ product: '', source: null, title: '', text: '', discount_type: 'yuzde', amount: 10, price_base: 'indirimli', countdown: true, minutes: 10, hide_if_in_cart: true });
  $e('tdEkle').onclick = () => { if (d.offers.length >= 10) return msj('En çok 10 teklif eklenebilir.', true); d.offers.push(bos()); teklifCiz(); };
  const yerel = (iso) => { if (!iso) return ''; const t = new Date(iso); return new Date(t - t.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };
  const ac = async (id) => { msj(''); await urunler(); if (!L.length) { try { L = await sipApi('/cross-sell', 'GET'); } catch (e) {} }
    const t = /^yeni-/.test(id) ? null : L.find((x) => x.id === id);
    if (!t && !/^yeni-/.test(id)) { msj('Teklif bulunamadı.', true); return; }
    d = t ? JSON.parse(JSON.stringify(t)) : { id: null, name: '', type: id === 'yeni-up' ? 'up' : 'cross', page: 'odeme', active: true, offers: [bos()], scope: 'tum', condition: { type: 'kategori', values: [] }, min_total: 0, max_total: 0, starts_at: null, ends_at: null };
    $e('tdAd').textContent = t ? t.name : (d.type === 'up' ? 'Up Sell teklifi ekle' : 'Cross Sell teklifi ekle'); $e('tdBaslik').value = d.name;
    sec('tdSayfa', d.page); $e('tdSayfaN').textContent = SAYFA_N[d.page]; sec('tdKapsam', d.scope); $e('tdBelirli').hidden = d.scope !== 'belirli'; $e('tdKosTip').value = d.condition.type || 'kategori'; kosCiz();
    swSet('tdMinS', d.min_total > 0); $e('tdMin').value = d.min_total || ''; swSet('tdMaxS', d.max_total > 0); $e('tdMax').value = d.max_total || '';
    swSet('tdBasS', !!d.starts_at); $e('tdBas').value = yerel(d.starts_at); swSet('tdBitS', !!d.ends_at); $e('tdBit').value = yerel(d.ends_at);
    $e('tdRapor').hidden = !t; if (t) { $e('tdRaporI').innerHTML = rapor(t.id); const st = t.stats; $e('tdIst').innerHTML = `<span>Toplam gösterim <b>${st.shown}</b></span><span>Kabul <b>${st.accepted}</b></span><span>Ret <b>${st.rejected}</b></span><span>Kabul oranı <b>%${st.shown ? (Math.round(st.accepted / st.shown * 1000) / 10).toLocaleString('tr-TR') : 0}</b></span><span>Siparişe dönen <b>${st.ordered}</b></span>`; }
    const dd = t ? durum(t) : null; $e('tdDur').innerHTML = dd ? `<span class="k2D ${dd[0]}">${dd[1]}</span>` : '';
    $e('tdSil').hidden = !t; $e('tdSil').textContent = 'Sil'; delete $e('tdSil').dataset.on; $e('tdAkt').hidden = !t; $e('tdAkt').textContent = t && t.active ? 'Pasife al' : 'Aktif et';
    teklifCiz(); scrollTo(0, 0); };
  const topla = () => ({ name: $e('tdBaslik').value.trim(), type: d.type, page: secAl('tdSayfa'), active: d.active, offers: d.offers.map((x) => ({ ...x, source: d.type === 'up' ? x.source : null })), scope: secAl('tdKapsam'), condition: d.condition,
    min_total: $e('tdMinS').checked ? $e('tdMin').value.trim() : 0, max_total: $e('tdMaxS').checked ? $e('tdMax').value.trim() : 0,
    starts_at: $e('tdBasS').checked && $e('tdBas').value ? new Date($e('tdBas').value).toISOString() : null, ends_at: $e('tdBitS').checked && $e('tdBit').value ? new Date($e('tdBit').value).toISOString() : null });
  $e('tdKaydet').onclick = async () => { const v = topla(); if (!v.name) return msj('Kampanya teklifi adını yazın.', true); if (v.scope === 'belirli' && !v.condition.values.length) return msj('Uygula bölümünde en az bir kategori ya da ürün seçin veya “Tüm ürünler”i işaretleyin.', true);
    $e('tdKaydet').disabled = true; msj('');
    try { const r = await sipApi(d.id ? '/cross-sell/' + d.id : '/cross-sell', d.id ? 'PATCH' : 'POST', v); L = await sipApi('/cross-sell', 'GET'); if (!d.id) { location.hash = '#teklif/' + r.id; } else { await ac(r.id); } msj('✓ Kaydedildi.'); }
    catch (e) { msj(e.message, true); } finally { $e('tdKaydet').disabled = false; } };
  $e('tdAkt').onclick = async () => { try { await sipApi('/cross-sell/' + d.id, 'PATCH', { active: !d.active }); L = await sipApi('/cross-sell', 'GET'); await ac(d.id); msj(d.active ? '✓ Teklif aktif.' : '✓ Teklif pasife alındı.'); } catch (e) { msj(e.message, true); } };
  $e('tdSil').onclick = async () => { const b = $e('tdSil'); if (!b.dataset.on) { b.dataset.on = 1; b.textContent = 'Silinsin mi? Tekrar basın'; return; } try { await sipApi('/cross-sell/' + d.id, 'DELETE'); location.hash = '#teklifler'; } catch (e) { msj(e.message, true); } };
  const bak = () => { const h = location.hash, m = h.match(/^#teklif\/([A-Za-z0-9-]+)$/); if (h === '#teklifler') yukle(); else if (m) ac(m[1]); };
  addEventListener('hashchange', bak); setTimeout(bak, 250);
})();
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w', encoding='utf-8').write(s); print('teklif2 ok')
