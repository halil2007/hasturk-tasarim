# Panel › Ayarlar › İndirim kuponları (KUPON_PANEL). Sunucu: src/tohumexpress/cuzdan.js kuponApi (/coupons)
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'KUPON_PANEL' in s:
    print('zaten'); raise SystemExit
A = '<div class="ay-p" id="ay-guvenlik"'
assert s.count(A) == 1
SAY = """<div class="ay-p" id="ay-kupon" hidden><h2 class="ay-h">İndirim kuponları</h2><!-- KUPON_PANEL -->
 <div class="card" style="margin-bottom:14px"><div class="hd"><div><h3 id="kpBas">Yeni kupon</h3></div></div>
  <div class="two">
   <label class="f">Kupon kodu<div style="display:flex;gap:6px"><input id="kpKod" maxlength="24" autocomplete="off" style="text-transform:uppercase;flex:1;min-width:0" placeholder="ÖRN. KIS10"><button type="button" class="btn" id="kpRast">Rastgele</button></div></label>
   <label class="f">İndirim türü<select id="kpTip"><option value="percent">Yüzde (%)</option><option value="amount">Tutar (TL)</option></select></label>
   <label class="f"><span id="kpDegL">İndirim (%)</span><input id="kpDeg" inputmode="decimal" placeholder="10"></label>
   <label class="f">En az sepet tutarı (TL, boş = sınır yok)<input id="kpMin" inputmode="decimal" placeholder="0"></label>
   <label class="f">Başlangıç (boş = hemen)<input id="kpBasT" type="datetime-local"></label>
   <label class="f">Bitiş (boş = süresiz)<input id="kpSon" type="datetime-local"></label>
   <label class="f">Toplam kullanım sınırı (boş = sınırsız)<input id="kpLim" inputmode="numeric" placeholder="Sınırsız"></label>
   <label class="f">Not (yalnız panelde görünür)<input id="kpAc" maxlength="120" placeholder="Örn. Instagram kampanyası"></label>
  </div>
  <label class="f" style="display:flex;gap:10px;align-items:center;margin-top:4px"><input type="checkbox" id="kpKisi" checked style="width:18px;height:18px;accent-color:var(--g)"> Her müşteri bir kez kullanabilsin (e-posta adresine göre)</label>
  <label class="f" style="display:flex;gap:10px;align-items:center"><input type="checkbox" id="kpAkt" checked style="width:18px;height:18px;accent-color:var(--g)"> Kupon etkin</label>
  <div style="display:flex;gap:8px;align-items:center;margin-top:10px;flex-wrap:wrap"><button class="btn pri" id="kpKaydet" type="button">Kuponu oluştur</button><button class="btn" id="kpVaz" type="button" hidden>Vazgeç</button><span id="kpMsj" style="font-size:13.5px"></span></div>
  <p style="margin:12px 0 0;font-size:13px;color:var(--muted);line-height:1.55">Müşteri kodu ödeme sayfasındaki "İndirim kuponu" alanına yazar. İndirim ürün toplamına uygulanır (kargo hariç). Sipariş iptal edilirse kullanım hakkı geri verilir.</p>
 </div>
 <div class="card"><div class="hd"><div><h3>Kuponlar</h3></div></div><div id="kpList" style="display:grid;gap:10px"><div style="color:var(--muted)">Yükleniyor…</div></div></div>
</div>"""
s = s.replace(A, SAY + A, 1)
B = '<button data-k="guvenlik" class="">Güvenlik</button>'
assert s.count(B) == 1
s = s.replace(B, '<button data-k="kupon" class="">İndirim kuponları</button>' + B, 1)
a = "      ['vitrin', 'Mevsim ve vitrin',"
assert s.count(a) == 1
s = s.replace(a, "      ['kupon', 'İndirim kuponları', 'Herkesin kullanabileceği kupon kodları: yüzde ya da TL indirim, en az sepet tutarı, tarih ve kullanım sınırı.', I('<path d=\"M3 9V6a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v3a3 3 0 0 0 0 6v3a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-3a3 3 0 0 0 0-6z\"/><path d=\"M9 15l6-6\"/><circle cx=\"9.5\" cy=\"9.5\" r=\".8\"/><circle cx=\"14.5\" cy=\"14.5\" r=\".8\"/>')],\n" + a, 1)
CSS = """<style>/* KUPON_PANEL */.kpK{border:1px solid var(--line);border-radius:12px;padding:12px 14px;display:grid;gap:6px}.kpK .u{display:flex;justify-content:space-between;gap:10px;align-items:center;flex-wrap:wrap}.kpK b.kod{font-size:16px;letter-spacing:.5px}.kpK .d{font-size:13.5px;color:#475569;line-height:1.5}.kpK .s{font-size:12px;font-weight:700;padding:3px 8px;border-radius:7px}.kpK .s.on{background:#e8f5ec;color:#15803d}.kpK .s.off{background:#f1f5f9;color:#64748b}.kpK .b{display:flex;gap:6px;flex-wrap:wrap}.kpK .b button{height:36px;padding:0 12px;border:1px solid var(--line);border-radius:9px;background:#fff;font-weight:600;cursor:pointer}.kpK .b button.sil{color:var(--red)}</style>"""
s = s.replace('</head>', CSS + '</head>', 1)
JS = r"""
// ---------- KUPON_PANEL ----------
(function () {
  const $e = (x) => document.getElementById(x); if (!$e('kpKaydet')) return;
  let L = [], duz = null; const tl = (n) => (+n || 0).toLocaleString('tr-TR', { maximumFractionDigits: 2 }) + ' TL';
  const yerel = (iso) => { if (!iso) return ''; const d = new Date(iso); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16); };
  const tarih = (iso) => new Date(iso).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' });
  const msj = (t, hata) => { $e('kpMsj').innerHTML = t ? `<span style="color:${hata ? 'var(--red)' : 'var(--g)'}">${esc(t)}</span>` : ''; };
  $e('kpTip').onchange = () => { $e('kpDegL').textContent = $e('kpTip').value === 'amount' ? 'İndirim (TL)' : 'İndirim (%)'; };
  $e('kpRast').onclick = () => { const H = 'ABCDEFGHJKLMNPRSTUVYZ23456789'; $e('kpKod').value = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => H[b % H.length]).join(''); };
  const bosalt = () => { duz = null; ['kpKod', 'kpDeg', 'kpMin', 'kpBasT', 'kpSon', 'kpLim', 'kpAc'].forEach((x) => ($e(x).value = '')); $e('kpTip').value = 'percent'; $e('kpTip').onchange(); $e('kpKisi').checked = true; $e('kpAkt').checked = true; $e('kpKod').disabled = false; $e('kpBas').textContent = 'Yeni kupon'; $e('kpKaydet').textContent = 'Kuponu oluştur'; $e('kpVaz').hidden = true; };
  $e('kpVaz').onclick = () => { bosalt(); msj(''); };
  const ozet = (k) => [(k.type === 'amount' ? tl(k.value) : '%' + k.value) + ' indirim', k.min_total ? 'en az ' + tl(k.min_total) : '', k.once_per_customer ? 'kişi başı 1 kez' : 'kişi sınırı yok', (k.usage_limit ? k.used + ' / ' + k.usage_limit : k.used + ' kez') + ' kullanıldı', k.starts_at ? tarih(k.starts_at) + "'den" : '', k.ends_at ? tarih(k.ends_at) + "'e kadar" : 'süresiz'].filter(Boolean).join(' · ');
  const durum = (k) => { const t = Date.now(); if (!k.active) return ['off', 'Kapalı']; if (k.ends_at && Date.parse(k.ends_at) < t) return ['off', 'Süresi doldu']; if (k.starts_at && Date.parse(k.starts_at) > t) return ['off', 'Başlamadı']; if (k.usage_limit && k.used >= k.usage_limit) return ['off', 'Hakkı doldu']; return ['on', 'Geçerli']; };
  const ciz = () => { $e('kpList').innerHTML = L.length ? L.map((k) => { const [c, d] = durum(k); return `<div class="kpK" data-k="${esc(k.code)}"><div class="u"><b class="kod">${esc(k.code)}</b><span class="s ${c}">${d}</span></div><div class="d">${esc(ozet(k))}${k.description ? '<br><i>' + esc(k.description) + '</i>' : ''}</div><div class="b"><button type="button" data-a="duz">Düzenle</button><button type="button" data-a="ac">${k.active ? 'Kapat' : 'Aç'}</button><button type="button" class="sil" data-a="sil">Sil</button></div></div>`; }).join('') : '<div style="color:var(--muted)">Henüz kupon yok.</div>'; };
  const yukle = async () => { try { L = await sipApi('/coupons', 'GET'); ciz(); } catch (e) { $e('kpList').innerHTML = '<div style="color:var(--red)">' + esc(e.message) + '</div>'; } };
  $e('kpKaydet').onclick = async () => {
    const v = { type: $e('kpTip').value, value: $e('kpDeg').value.trim(), min_total: $e('kpMin').value.trim() || 0, starts_at: $e('kpBasT').value ? new Date($e('kpBasT').value).toISOString() : '', ends_at: $e('kpSon').value ? new Date($e('kpSon').value).toISOString() : '', usage_limit: $e('kpLim').value.trim() || 0, once_per_customer: $e('kpKisi').checked, active: $e('kpAkt').checked, description: $e('kpAc').value.trim() };
    if (!duz) v.code = $e('kpKod').value.trim().toUpperCase();
    msj('Kaydediliyor…'); $e('kpKaydet').disabled = true;
    try { await sipApi(duz ? '/coupons/' + encodeURIComponent(duz) : '/coupons', duz ? 'PATCH' : 'POST', v); msj(duz ? '✓ Kupon güncellendi.' : '✓ Kupon oluşturuldu: ' + v.code); bosalt(); await yukle(); }
    catch (e) { msj(e.message, true); } finally { $e('kpKaydet').disabled = false; }
  };
  $e('kpList').addEventListener('click', async (ev) => {
    const b = ev.target.closest('button[data-a]'); if (!b) return; const kart = b.closest('.kpK'), kod = kart.dataset.k, k = L.find((x) => x.code === kod); if (!k) return;
    if (b.dataset.a === 'duz') { duz = kod; $e('kpKod').value = kod; $e('kpKod').disabled = true; $e('kpTip').value = k.type; $e('kpTip').onchange(); $e('kpDeg').value = String(k.value).replace('.', ','); $e('kpMin').value = k.min_total || ''; $e('kpBasT').value = yerel(k.starts_at); $e('kpSon').value = yerel(k.ends_at); $e('kpLim').value = k.usage_limit || ''; $e('kpAc').value = k.description || ''; $e('kpKisi').checked = k.once_per_customer; $e('kpAkt').checked = k.active; $e('kpBas').textContent = 'Kuponu düzenle: ' + kod; $e('kpKaydet').textContent = 'Değişiklikleri kaydet'; $e('kpVaz').hidden = false; msj(''); $e('kpBas').scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    if (b.dataset.a === 'ac') { b.disabled = true; try { await sipApi('/coupons/' + encodeURIComponent(kod), 'PATCH', { active: !k.active }); await yukle(); } catch (e) { b.disabled = false; } return; }
    if (b.dataset.a === 'sil') { const bx = kart.querySelector('.b'); bx.innerHTML = `<span style="font-size:13.5px;color:var(--red);align-self:center">${esc(kod)} silinsin mi?</span><button type="button" class="sil" data-a="evet">Evet, sil</button><button type="button" data-a="hayir">Vazgeç</button>`; return; }
    if (b.dataset.a === 'hayir') { ciz(); return; }
    if (b.dataset.a === 'evet') { b.disabled = true; try { await sipApi('/coupons/' + encodeURIComponent(kod), 'DELETE'); if (duz === kod) bosalt(); await yukle(); } catch (e) { b.disabled = false; } }
  });
  yukle();
})();
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w', encoding='utf-8').write(s); print('kupon panel ok')
