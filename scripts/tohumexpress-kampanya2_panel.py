# Panel › İndirimler › Kampanyalar v2 (KAMPANYA2_PANEL): açık başlık çubuğu (Kopyala / Sil / Kaydet, durum),
# kampanya raporu (kullanım, verilen indirim, ciro, ortalama sepet — gerçek siparişlerden), "Hediye ürün" türü ve
# "Sepete indirimli ürün ekle" ek indirimi, müşteri segmenti hedefleme, iç not; listede durum ve tür filtresi;
# Kuponlar: toplu seçim, toplu silme, CSV dışa aktarma, sayfalama.
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'KAMPANYA2_PANEL' in s:
    print('zaten'); raise SystemExit
r = [
 # başlık çubuğu
 ("""   <div class="top"><h1><a href="#kampanyalar" style="color:var(--muted)">Kampanyalar</a> › <span id="kdBas">Yeni kampanya</span></h1><div class="r"><button class="btn" type="button" id="kdSil" hidden>Sil</button><button class="btn pri" type="button" id="kdKaydet">Kaydet</button></div></div>""",
  """   <div class="k2Ust"><!-- KAMPANYA2_PANEL --><a href="#kampanyalar" class="g" aria-label="Geri">←</a><span class="y"><a href="#kampanyalar">Kampanyalar</a> › <b id="kdBas">Yeni kampanya</b></span><span class="sg"><span id="kdDur"></span><button class="btn" type="button" id="kdKopya" hidden>Kopyala</button><button class="btn" type="button" id="kdSil" hidden>Sil</button><button class="btn pri" type="button" id="kdKaydet">Kaydet</button></span></div>
   <div class="card kK" id="ks-rapor" hidden><h3>Kampanya raporu <span class="et">Tüm zamanlar</span></h3><div class="k2OzI k4" id="kdRapor"></div></div>"""),
 # tür: hediye ürün
 ("""<button type="button" data-v="xaly"><i>🎁</i>X al Y kazan</button></div></div>""",
  """<button type="button" data-v="xaly"><i>🎁</i>X al Y kazan</button><button type="button" data-v="hediye"><i>🛍</i>Hediye ürün</button></div></div>"""),
 # ek indirim: sepete indirimli ürün ekle
 ("""<span><b>Kargo ücretsiz olsun</b><small>Kampanya uygulandığında kargo ücretsiz olur.</small></span></label></div>""",
  """<span><b>Kargo ücretsiz olsun</b><small>Kampanya uygulandığında kargo ücretsiz olur.</small></span></label>
     <label class="kSw" id="kdEkHdSw"><input type="checkbox" id="kdEkHd"><span class="kT"></span><span><b>Sepete indirimli ürün ekle</b><small>Kampanya uygulanınca ödeme sayfasında bu ürün indirimli (ya da ücretsiz) olarak önerilir; müşteri tek dokunuşla ekler.</small></span></label></div>
   <div class="card kK" id="ks-hediye" hidden><h3>Sepete eklenecek ürün</h3><div class="two"><label class="f">Ürün *<input id="kdHdUrun" list="kdUrunL" autocomplete="off" placeholder="Ürün adını yazıp seçin"></label><label class="f">Bu üründe indirim (%) — 100 = ücretsiz<input id="kdHdOran" inputmode="decimal" placeholder="100"></label></div><small class="kN">İndirim ürünün 1 adedine uygulanır. Ürün stokta değilse öneri gösterilmez.</small></div>"""),
 # müşteri segmenti
 ("""<button type="button" data-v="belirli"><i>✦</i>Belirli müşteriler</button></div>
     <div id="kdMusB" hidden>""",
  """<button type="button" data-v="belirli"><i>✦</i>Belirli müşteriler</button><button type="button" data-v="segment"><i>◎</i>Müşteri segmenti</button></div>
     <div id="kdMusS" hidden><div class="kSegL" id="kdSegL"><small class="kN">Yükleniyor…</small></div><small class="kN">Segmentler <a href="#segmentler">Pazarlama › Müşteri segmentleri</a> bölümünde oluşturulur; kampanya, ödeme sırasında müşterinin e-postasına göre kontrol edilir.</small></div>
     <div id="kdMusB" hidden>"""),
 ("""<label class="kCb"><input type="checkbox" id="kdUye"> Kampanyadan yalnız müşteri hesabı olanlar yararlanabilsin</label></div>""",
  """<label class="kCb"><input type="checkbox" id="kdUye"> Kampanyadan yalnız müşteri hesabı olanlar yararlanabilsin</label></div>
   <div class="card kK" id="ks-not"><h3>İç not</h3><label class="f">Yalnız panelde görünür<textarea id="kdNot" rows="2" maxlength="500" placeholder="ör. Kasım bülteniyle duyurulacak"></textarea></label></div>"""),
 # liste filtresi
 ("""<input id="kmpAra" placeholder="Kampanyalarda ara" style="width:100%;max-width:360px;height:40px;border:1px solid var(--line);border-radius:10px;padding:0 12px">""",
  """<input id="kmpAra" placeholder="Kampanyalarda ara" style="width:100%;max-width:360px;height:40px;border:1px solid var(--line);border-radius:10px;padding:0 12px"><select id="kmpFil" class="kFil"><option value="">Tüm durumlar</option><option value="g">Aktif</option><option value="y">Planlandı</option><option value="o">Kapalı / süresi doldu</option></select><select id="kmpTip" class="kFil"><option value="">Tüm türler</option><option value="otomatik">Otomatik indirim</option><option value="kod">İndirim kodu</option></select>"""),
 # JS: değişkenler
 ("  let K = [], U = {}, KAT = [], duz = null, tip = 'otomatik', secU = [], secK = [];",
  """  let K = [], U = {}, KAT = [], duz = null, tip = 'otomatik', secU = [], secK = [], segSec = [], SEG = null;
  const segCiz = async () => { if (!SEG) { try { SEG = await sipApi('/segments', 'GET'); } catch (e) { SEG = []; } }
    $e('kdSegL').innerHTML = SEG.length ? SEG.map((x) => `<label class="kCb"><input type="checkbox" data-seg="${esc(x.id)}"${segSec.includes(x.id) ? ' checked' : ''}> <b>${esc(x.name)}</b>${x.description ? ` <small class="kN">— ${esc(x.description)}</small>` : ''}</label>`).join('') : '<small class="kN">Henüz segment yok.</small>'; };
  $e('kdSegL').addEventListener('change', (e) => { const i = e.target.dataset.seg; if (!i) return; segSec = e.target.checked ? [...new Set([...segSec, i])] : segSec.filter((x) => x !== i); });
  const kRapor = (id) => { const G = ((window.GERCEK && GERCEK.siparisler) || []).filter((o) => (o.campaigns || []).some((x) => x.id === id) && !['iptal', 'iade'].includes(o.status));
    const ind = G.reduce((t, o) => t + (o.campaigns || []).filter((x) => x.id === id).reduce((a, x) => a + (+x.amount || 0), 0), 0), ciro = G.reduce((t, o) => t + (+o.total || 0), 0);
    return `<div><small>Kullanılan sipariş</small><b>${G.length}</b></div><div><small>Verilen indirim</small><b>${tl(ind)}</b></div><div><small>Ortalama sepet</small><b>${tl(G.length ? ciro / G.length : 0)}</b></div><div class="vu"><small>Kampanyalı ciro</small><b>${tl(ciro)}</b></div>`; };"""),
 ("const ozet = (c) => { const ad = c.tur === 'kargo' ? 'Ücretsiz kargo' :", "const ozet = (c) => { const ad = c.tur === 'hediye' ? 'Hediye ürün' : c.tur === 'kargo' ? 'Ücretsiz kargo' :"),
 ("L = K.filter((c) => !q || (c.baslik + ' ' + ozet(c)).toLocaleLowerCase('tr').includes(q));",
  "L = K.filter((c) => (!q || (c.baslik + ' ' + ozet(c)).toLocaleLowerCase('tr').includes(q)) && (!$e('kmpFil').value || durum(c)[0] === $e('kmpFil').value) && (!$e('kmpTip').value || (c.tip === 'kod' ? 'kod' : 'otomatik') === $e('kmpTip').value));"),
 ("[...document.querySelectorAll('#v-kampanya-duz .kK')].filter((k) => !k.hidden)", "[...document.querySelectorAll('#v-kampanya-duz .kK')].filter((k) => !k.hidden && k.id !== 'ks-rapor')"),
 ("  window.kmpYeniAc = () =>", "  window.kmpDuzId = () => duz; window.kmpYeniAc = () =>"),
 ("  $e('kmpAra').oninput = listeCiz;", "  $e('kmpAra').oninput = listeCiz; $e('kmpFil').onchange = listeCiz; $e('kmpTip').onchange = listeCiz;"),
 # görünürlük
 ("    $e('ks-oran').hidden = t === 'kargo';", "    $e('ks-oran').hidden = t === 'kargo' || t === 'hediye'; $e('ks-hediye').hidden = !(t === 'hediye' || $e('kdEkHd').checked); $e('kdEkHdSw').hidden = t === 'hediye'; $e('kdMusS').hidden = $e('kdMus').dataset.v !== 'segment';"),
 # aç
 ("    sw('kdBirles', c.birlesir);",
  """    $e('kdHdUrun').value = c.hediye ? ((U[c.hediye.urun] || {}).name || c.hediye.urun) : ''; val('kdHdOran', c.hediye ? c.hediye.oran : ''); sw('kdEkHd', !!c.hediye && c.tur !== 'hediye'); segSec = [...((c.musteri || {}).segmentler || [])]; segCiz(); $e('kdNot').value = c.not || '';
    $e('ks-rapor').hidden = !duz; if (duz) $e('kdRapor').innerHTML = kRapor(duz); $e('kdKopya').hidden = !duz; const dd = duz ? durum(c) : null; $e('kdDur').innerHTML = dd ? `<span class="k2D ${{ g: 'a', y: 'pl', o: 'p' }[dd[0]]}">${dd[1]}</span>` : '';
    sw('kdBirles', c.birlesir);"""),
 # topla
 ("      musteri: { tur: $e('kdMus').dataset.v,",
  "      hediye: (t === 'hediye' || on('kdEkHd')) && $e('kdHdUrun').value.trim() ? { urun: (Object.values(U).find((y) => y.name === $e('kdHdUrun').value.trim()) || {}).slug || $e('kdHdUrun').value.trim(), oran: n('kdHdOran') || 100 } : null, not: $e('kdNot').value.trim(),\n      musteri: { segmentler: segSec, tur: $e('kdMus').dataset.v,"),
]
for a, b in r:
    assert s.count(a) == 1, (a[:90], s.count(a))
    s = s.replace(a, b, 1)
JS = r"""
// ---------- KAMPANYA2_PANEL: kopyala, kupon toplu işlemleri ----------
(function () {
  const $e = (x) => document.getElementById(x); if (!$e('kdKopya')) return;
  $e('kdKopya').onclick = async () => { const b = $e('kdKopya'); b.disabled = true;
    try { const L = await sipApi('/campaigns', 'GET'), c = L.find((x) => x.id === window.kmpDuzId()); if (!c) throw new Error('Önce kampanyayı kaydedin.');
      const { id: _i, kuponlar, kullanim, olusturma, kupon_sayisi, ...v } = c; v.baslik = c.baslik + ' (kopya)'; v.aktif = false; await sipApi('/campaigns', 'POST', v);
      $e('kdMsj').innerHTML = '<span style="color:var(--g)">✓ Kopya pasif olarak oluşturuldu: “' + esc(v.baslik) + '”. Listeden açıp düzenleyebilirsiniz.</span>'; }
    catch (e) { $e('kdMsj').innerHTML = '<span style="color:var(--red)">' + esc(e.message) + '</span>'; } finally { b.disabled = false; } };
})();
"""
CSS = """<style>/* KAMPANYA2_PANEL */
#v-kampanya-duz .kSek{top:calc(var(--hbH,74px) + 70px)}#v-kampanya-duz .kK{scroll-margin-top:190px}
.kSec4{grid-template-columns:repeat(auto-fit,minmax(150px,1fr))}.kSec4.iki{grid-template-columns:repeat(auto-fit,minmax(170px,220px))}
.k2OzI.k4{grid-template-columns:repeat(4,minmax(0,1fr))}.kFil{height:40px;border:1px solid var(--line);border-radius:10px;padding:0 10px;background:#fff;margin-left:8px;font:inherit;font-size:14px}
.kSegL{display:grid;gap:4px;margin:12px 0 6px;padding:10px 12px;border:1px solid var(--line);border-radius:12px;background:#f8fafc}
@media(max-width:860px){.k2OzI.k4{grid-template-columns:1fr 1fr}.kFil{margin:8px 8px 0 0}}
</style>"""
s = s.replace('</head>', CSS + '</head>', 1)
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w', encoding='utf-8').write(s); print('kampanya2 ok')

# Kuponlar: toplu seçim, toplu silme, CSV, sayfalama (20)
s = open(P, encoding='utf-8').read()
i = s.index("  let KP = []; const kpnCiz = () => {"); j = s.index("\n  const kpnYukle", i)
s = s[:i] + r"""  let KP = [], kpS = 0, kpSec = new Set(); const kpnCiz = () => { const q = ($e('kpnAra').value || '').toUpperCase(), L = KP.filter((k) => !q || k.kod.includes(q) || k.kampanya_baslik.toUpperCase().includes(q)), N = 20, top = Math.max(1, Math.ceil(L.length / N)); kpS = Math.min(kpS, top - 1);
    const P2 = L.slice(kpS * N, kpS * N + N);
    $e('kpnList').innerHTML = L.length ? `<div class="kpBar"><span>${kpSec.size ? kpSec.size + ' kupon seçildi' : L.length + ' kupon'}</span><button type="button" class="btn" data-a="csv">CSV indir</button>${kpSec.size ? '<button type="button" class="btn" data-a="topsil" style="color:var(--red)">Seçilenleri sil</button>' : ''}</div><div style="overflow-x:auto"><table class="kT2"><thead><tr><th style="width:34px"><input type="checkbox" data-a="hepsi"${P2.every((k) => kpSec.has(k.kod)) ? ' checked' : ''}></th><th>Kod</th><th>Kampanya</th><th>Kullanılan</th><th>Toplam limit</th><th>Müşteri limiti</th><th></th></tr></thead><tbody>` + P2.map((k) => `<tr><td><input type="checkbox" data-k="${esc(k.kod)}"${kpSec.has(k.kod) ? ' checked' : ''}></td><td><b>${esc(k.kod)}</b> <button type="button" class="kpKp" data-kopya="${esc(k.kod)}" title="Kopyala">⧉</button></td><td><a href="javascript:void 0" data-kmp="${esc(k.kampanya)}">${esc(k.kampanya_baslik)}</a></td><td>${k.kullanim}${k.limit ? ' / ' + k.limit : ''}</td><td>${k.limit || 'Sınırsız'}</td><td>${k.kisi || 'Sınırsız'}</td><td style="text-align:right"><button type="button" class="btn" data-sil="${esc(k.kod)}">Sil</button></td></tr>`).join('') + `</tbody></table></div><div class="kpAlt"><span>${kpS * N + 1} - ${Math.min(L.length, kpS * N + N)} / ${L.length} adet</span>${top > 1 ? `<span><button type="button" class="btn" data-s="-1"${kpS ? '' : ' disabled'}>‹ Önceki</button> ${kpS + 1} / ${top} <button type="button" class="btn" data-s="1"${kpS < top - 1 ? '' : ' disabled'}>Sonraki ›</button></span>` : ''}</div>` : '<div style="padding:20px;color:var(--muted)">Henüz kampanya kuponu yok. “+ Kupon oluştur” ile ekleyin.</div>'; };
  $e('kpnList').addEventListener('change', (e) => { const t = e.target; if (t.dataset.k) { t.checked ? kpSec.add(t.dataset.k) : kpSec.delete(t.dataset.k); kpnCiz(); } if (t.dataset.a === 'hepsi') { [...$e('kpnList').querySelectorAll('[data-k]')].forEach((x) => t.checked ? kpSec.add(x.dataset.k) : kpSec.delete(x.dataset.k)); kpnCiz(); } });
  $e('kpnList').addEventListener('click', async (e) => { const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.s) { kpS += +b.dataset.s; kpnCiz(); return; }
    if (b.dataset.kopya) { try { navigator.clipboard.writeText(b.dataset.kopya); b.textContent = '✓'; setTimeout(() => (b.textContent = '⧉'), 1200); } catch (x) {} return; }
    if (b.dataset.a === 'csv') { const L = KP.filter((k) => !kpSec.size || kpSec.has(k.kod)), csv = '﻿Kod;Kampanya;Kullanılan;Toplam limit;Müşteri limiti\n' + L.map((k) => [k.kod, k.kampanya_baslik, k.kullanim, k.limit || '', k.kisi || ''].map((x) => '"' + String(x).replace(/"/g, '""') + '"').join(';')).join('\n');
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = 'kuponlar.csv'; a.click(); return; }
    if (b.dataset.a === 'topsil') { if (!b.dataset.on) { b.dataset.on = 1; b.textContent = kpSec.size + ' kupon silinsin mi? Tekrar basın'; return; } b.disabled = true; for (const k of [...kpSec]) { try { await sipApi('/campaign-coupons/' + k, 'DELETE'); kpSec.delete(k); } catch (x) {} } kpnYukle(); } });""" + s[j:]
s = s.replace("  $e('kpnList').addEventListener('click', async (e) => { const a = e.target.closest('[data-kmp]');", "  $e('kpnList').addEventListener('click', async (e) => { if (e.target.closest('[data-a],[data-s],[data-kopya]')) return; const a = e.target.closest('[data-kmp]');", 1)
s = s.replace('</head>', '<style>.kpBar{display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:10px 14px;border-bottom:1px solid var(--line);font-size:13.5px;color:var(--muted)}.kpBar span{margin-right:auto}.kpAlt{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 14px;border-top:1px solid var(--line);font-size:13px;color:var(--muted)}.kpKp{border:0;background:none;cursor:pointer;color:#64748b}</style></head>', 1)
open(P, 'w', encoding='utf-8').write(s); print('kuponlar ok')
