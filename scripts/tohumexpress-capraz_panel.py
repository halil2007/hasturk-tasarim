# Panel › Ayarlar › Çapraz satış teklifleri (CAPRAZ_PANEL). Sunucu: src/tohumexpress/capraz.js (/cross-sell)
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'CAPRAZ_PANEL' in s:
    print('zaten'); raise SystemExit
A = '<div class="ay-p" id="ay-guvenlik"'
assert s.count(A) == 1
SAY = """<div class="ay-p" id="ay-capraz" hidden><h2 class="ay-h">Çapraz satış teklifleri</h2><!-- CAPRAZ_PANEL -->
 <div class="card" style="margin-bottom:14px"><div class="hd"><div><h3 id="cpBas">Yeni teklif</h3></div></div>
  <p style="margin:-4px 0 12px;font-size:13.5px;color:var(--muted);line-height:1.55">Ödeme sayfasında müşteriye, sepetinde olmayan bir ürün süreli indirimle önerilir. Müşteri seçeneği seçip "Siparişime Ekle"ye basarsa ürün indirimli olarak siparişe eklenir. Birden çok teklif varsa listedeki sıraya göre ilk uygun olan gösterilir.</p>
  <div class="two">
   <label class="f" style="grid-column:1/-1">Önerilecek ürün<input id="cpUrun" list="cpUrunL" autocomplete="off" placeholder="Ürün adını yazıp listeden seçin"><datalist id="cpUrunL"></datalist></label>
   <label class="f">İndirim (%)<input id="cpOran" inputmode="decimal" placeholder="10"></label>
   <label class="f">Teklif süresi (dakika)<input id="cpSure" inputmode="numeric" placeholder="10"></label>
   <label class="f" style="grid-column:1/-1">Başlık<input id="cpBaslik" maxlength="90" placeholder="Örn. Toprağınızın temelini sağlamlaştırın!"></label>
   <label class="f" style="grid-column:1/-1">Açıklama<textarea id="cpMetin" maxlength="300" rows="3" placeholder="Örn. Kökleri yavaş yavaş besleyen solucan gübresini indirimli fiyatla siparişinize ekleyin."></textarea></label>
   <label class="f">En az sepet tutarı (TL, boş = sınır yok)<input id="cpMin" inputmode="decimal" placeholder="0"></label>
   <label class="f">Yalnız sepetinde şu ürünler varsa (boş = herkese)<input id="cpTetik" list="cpUrunL" autocomplete="off" placeholder="Ürün seçip Ekle'ye basın"><div id="cpTetikL" style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px"></div></label>
  </div>
  <label class="f" style="display:flex;gap:10px;align-items:center;margin-top:4px"><input type="checkbox" id="cpAkt" checked style="width:18px;height:18px;accent-color:var(--g)"> Teklif etkin</label>
  <div style="display:flex;gap:8px;align-items:center;margin-top:10px;flex-wrap:wrap"><button class="btn pri" id="cpKaydet" type="button">Teklifi oluştur</button><button class="btn" id="cpVaz" type="button" hidden>Vazgeç</button><span id="cpMsj" style="font-size:13.5px"></span></div>
 </div>
 <div class="card"><div class="hd"><div><h3>Teklifler</h3></div></div><div id="cpList" style="display:grid;gap:10px"><div style="color:var(--muted)">Yükleniyor…</div></div></div>
</div>"""
s = s.replace(A, SAY + A, 1)
B = '<button data-k="guvenlik" class="">Güvenlik</button>'
assert s.count(B) == 1
s = s.replace(B, '<button data-k="capraz" class="">Çapraz satış</button>' + B, 1)
a = "      ['vitrin', 'Mevsim ve vitrin',"
assert s.count(a) == 1
s = s.replace(a, "      ['capraz', 'Çapraz satış teklifleri', 'Ödeme sayfasında süreli, indirimli ürün önerisi; kabul ve ret istatistikleri.', I('<path d=\"M7 7h10l-3-3M17 17H7l3 3\"/><path d=\"M17 7v4M7 17v-4\"/>')],\n" + a, 1)
CSS = """<style>/* CAPRAZ_PANEL */.cpK{border:1px solid var(--line);border-radius:12px;padding:12px 14px;display:grid;gap:8px}.cpK .u{display:flex;gap:12px;align-items:center}.cpK .u img{width:46px;height:46px;border-radius:8px;object-fit:cover;border:1px solid var(--line);flex:none}.cpK .u div{flex:1;min-width:0}.cpK .u b{display:block;font-size:14.5px}.cpK .u small{color:var(--muted)}
.cpK .s{font-size:12px;font-weight:700;padding:3px 8px;border-radius:7px;flex:none}.cpK .s.on{background:#e8f5ec;color:#15803d}.cpK .s.off{background:#f1f5f9;color:#64748b}
.cpK .st{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px}.cpK .st div{background:#f8fafc;border-radius:8px;padding:6px 8px;font-size:12px;color:var(--muted)}.cpK .st b{display:block;font-size:15px;color:#0f172a}
.cpK .b{display:flex;gap:6px;flex-wrap:wrap}.cpK .b button{height:36px;padding:0 12px;border:1px solid var(--line);border-radius:9px;background:#fff;font-weight:600;cursor:pointer}.cpK .b button.sil{color:var(--red)}
.cpEt{display:inline-flex;gap:6px;align-items:center;background:#eef2ff;color:#3730a3;border-radius:8px;padding:3px 8px;font-size:12.5px}.cpEt button{border:0;background:none;cursor:pointer;color:inherit;font-size:14px;padding:0}
@media(max-width:600px){.cpK .st{grid-template-columns:repeat(3,minmax(0,1fr))}}</style>"""
s = s.replace('</head>', CSS + '</head>', 1)
JS = r"""
// ---------- CAPRAZ_PANEL ----------
(function () {
  const $e = (x) => document.getElementById(x); if (!$e('cpKaydet')) return;
  let L = [], U = {}, duz = null, tetik = []; const tl = (n) => (+n || 0).toLocaleString('tr-TR', { style: 'currency', currency: 'TRY', maximumFractionDigits: 0 });
  const msj = (t, h) => { $e('cpMsj').innerHTML = t ? `<span style="color:${h ? 'var(--red)' : 'var(--g)'}">${esc(t)}</span>` : ''; };
  const urunAd = (sl) => (U[sl] && U[sl].name) || sl;
  const urunlerYukle = async () => { for (let pg = 1; pg <= 10; pg++) { const d = await fetch('/api/v1/products?per_page=200&page=' + pg, { credentials: 'same-origin' }).then((r) => r.json()).catch(() => null); if (!d || !d.data) break; d.data.forEach((x) => { U[x.slug] = x; }); if (pg * 200 >= ((d.meta && d.meta.total) || 0)) break; }
    $e('cpUrunL').innerHTML = Object.values(U).map((x) => `<option value="${esc(x.name)}"></option>`).join(''); ciz(); };
  const sluga = (ad) => { ad = String(ad || '').trim(); const x = Object.values(U).find((y) => y.name === ad) || Object.values(U).find((y) => y.slug === ad); return x ? x.slug : ''; };
  const tetikCiz = () => { $e('cpTetikL').innerHTML = tetik.map((sl) => `<span class="cpEt">${esc(urunAd(sl))}<button type="button" data-x="${esc(sl)}" aria-label="Kaldır">×</button></span>`).join(''); };
  $e('cpTetik').addEventListener('change', () => { const sl = sluga($e('cpTetik').value); if (sl && !tetik.includes(sl)) { tetik.push(sl); tetikCiz(); } $e('cpTetik').value = ''; });
  $e('cpTetikL').addEventListener('click', (e) => { const b = e.target.closest('[data-x]'); if (b) { tetik = tetik.filter((x) => x !== b.dataset.x); tetikCiz(); } });
  const bosalt = () => { duz = null; tetik = []; tetikCiz(); ['cpUrun', 'cpOran', 'cpSure', 'cpBaslik', 'cpMetin', 'cpMin'].forEach((x) => ($e(x).value = '')); $e('cpAkt').checked = true; $e('cpBas').textContent = 'Yeni teklif'; $e('cpKaydet').textContent = 'Teklifi oluştur'; $e('cpVaz').hidden = true; };
  $e('cpVaz').onclick = () => { bosalt(); msj(''); };
  const ciz = () => { $e('cpList').innerHTML = L.length ? L.map((t, i) => { const u = U[t.product] || {}, st = t.stats, oran = st.shown ? Math.round(st.accepted / st.shown * 1000) / 10 : 0;
      return `<div class="cpK" data-id="${esc(t.id)}"><div class="u">${u.image ? `<img src="${esc(u.image)}" alt="">` : ''}<div><b>${esc(urunAd(t.product))}</b><small>%${t.percent} indirim · ${t.minutes} dk${t.min_total ? ' · en az ' + tl(t.min_total) : ''}${t.trigger_products.length ? ' · ' + t.trigger_products.length + ' ürünle tetiklenir' : ''}</small>${t.title ? `<br><small><i>${esc(t.title)}</i></small>` : ''}</div><span class="s ${t.active ? 'on' : 'off'}">${t.active ? 'Yayında' : 'Kapalı'}</span></div>
       <div class="st"><div>Gösterim<b>${st.shown}</b></div><div>Kabul<b>${st.accepted}</b></div><div>Ret<b>${st.rejected}</b></div><div>Kabul oranı<b>%${oran.toLocaleString('tr-TR')}</b></div><div>Siparişe dönen<b>${st.ordered}</b></div></div>
       <div class="b"><button type="button" data-a="duz">Düzenle</button><button type="button" data-a="ac">${t.active ? 'Kapat' : 'Aç'}</button>${i > 0 ? '<button type="button" data-a="yukari">↑ Öne al</button>' : ''}<button type="button" class="sil" data-a="sil">Sil</button></div></div>`; }).join('') : '<div style="color:var(--muted)">Henüz teklif yok.</div>'; };
  const yukle = async () => { try { L = await sipApi('/cross-sell', 'GET'); ciz(); } catch (e) { $e('cpList').innerHTML = '<div style="color:var(--red)">' + esc(e.message) + '</div>'; } };
  $e('cpKaydet').onclick = async () => {
    const sl = sluga($e('cpUrun').value); if (!sl) return msj('Önerilecek ürünü listeden seçin.', true);
    const v = { product: sl, percent: $e('cpOran').value.trim(), minutes: $e('cpSure').value.trim() || 10, title: $e('cpBaslik').value.trim(), text: $e('cpMetin').value.trim(), min_total: $e('cpMin').value.trim() || 0, trigger_products: tetik, active: $e('cpAkt').checked };
    msj('Kaydediliyor…'); $e('cpKaydet').disabled = true;
    try { await sipApi(duz ? '/cross-sell/' + duz : '/cross-sell', duz ? 'PATCH' : 'POST', v); msj(duz ? '✓ Teklif güncellendi.' : '✓ Teklif oluşturuldu.'); bosalt(); await yukle(); } catch (e) { msj(e.message, true); } finally { $e('cpKaydet').disabled = false; }
  };
  $e('cpList').addEventListener('click', async (ev) => {
    const b = ev.target.closest('button[data-a]'); if (!b) return; const k = b.closest('.cpK'), id = k.dataset.id, t = L.find((x) => x.id === id); if (!t) return;
    if (b.dataset.a === 'duz') { duz = id; $e('cpUrun').value = urunAd(t.product); $e('cpOran').value = String(t.percent).replace('.', ','); $e('cpSure').value = t.minutes; $e('cpBaslik').value = t.title; $e('cpMetin').value = t.text; $e('cpMin').value = t.min_total || ''; tetik = [...t.trigger_products]; tetikCiz(); $e('cpAkt').checked = t.active; $e('cpBas').textContent = 'Teklifi düzenle'; $e('cpKaydet').textContent = 'Değişiklikleri kaydet'; $e('cpVaz').hidden = false; msj(''); $e('cpBas').scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    if (b.dataset.a === 'ac') { b.disabled = true; try { await sipApi('/cross-sell/' + id, 'PATCH', { active: !t.active }); await yukle(); } catch (e) { b.disabled = false; } return; }
    if (b.dataset.a === 'yukari') { b.disabled = true; try { await sipApi('/cross-sell/' + id + '/move', 'POST', { dir: 'up' }); await yukle(); } catch (e) { b.disabled = false; } return; }
    if (b.dataset.a === 'sil') { k.querySelector('.b').innerHTML = '<span style="font-size:13.5px;color:var(--red);align-self:center">Teklif silinsin mi?</span><button type="button" class="sil" data-a="evet">Evet, sil</button><button type="button" data-a="hayir">Vazgeç</button>'; return; }
    if (b.dataset.a === 'hayir') { ciz(); return; }
    if (b.dataset.a === 'evet') { b.disabled = true; try { await sipApi('/cross-sell/' + id, 'DELETE'); if (duz === id) bosalt(); await yukle(); } catch (e) { b.disabled = false; } }
  });
  yukle(); urunlerYukle();
})();
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w', encoding='utf-8').write(s); print('capraz panel ok')
