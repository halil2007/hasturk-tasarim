# Panel › Ayarlar › Mağaza puanı ve kuponlar (SADAKAT_PANEL). Sunucu: src/tohumexpress/cuzdan.js (/loyalty/settings, /loyalty/wallet)
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'SADAKAT_PANEL' in s:
    print('zaten'); raise SystemExit
A = '<div class="ay-p" id="ay-guvenlik"'
assert s.count(A) == 1
SAY = """<div class="ay-p" id="ay-sadakat" hidden><h2 class="ay-h">Mağaza puanı ve kuponlar</h2><!-- SADAKAT_PANEL -->
 <div class="card" style="margin-bottom:14px"><div class="hd"><div><h3>Kurallar <small>Puan, müşterinin e-postasına bağlı cüzdanda tutulur; yalnız giriş yapmış üye kendi puanını harcar</small></h3></div></div>
  <label class="f" style="display:flex;gap:10px;align-items:center"><input type="checkbox" id="sdAktif" style="width:18px;height:18px;accent-color:var(--g)"> Mağaza puanı ve kuponlar açık</label>
  <div class="two">
   <label class="f">Yorum ödülü (TL, sipariş başına bir kez)<input id="sdYorum" type="number" min="0" max="1000" step="1"></label>
   <label class="f">Sadakat puanı (% , ilk sipariş hariç her teslim edilen sipariş)<input id="sdOran" type="number" min="0" max="20" step="0.5"></label>
   <label class="f">Teslimat sonrası kupon (% indirim)<input id="sdKOran" type="number" min="0" max="50" step="1"></label>
   <label class="f">Kupon teslimattan kaç gün sonra tanımlansın<input id="sdKGun" type="number" min="0" max="60" step="1"></label>
   <label class="f">Kupon geçerlilik süresi (gün)<input id="sdKSure" type="number" min="1" max="365" step="1"></label>
  </div>
  <div style="display:flex;gap:8px;align-items:center;margin-top:12px;flex-wrap:wrap"><button class="btn pri" id="sdKaydet">Kaydet</button><span id="sdMsj" style="font-size:13.5px"></span></div>
  <ul style="margin:14px 0 0;padding-left:18px;font-size:13.5px;color:var(--muted);line-height:1.6">
   <li>Yorum ödülü, yorumu Yorumlar sayfasından <b>onayladığınız</b> anda verilir; müşteriye e-posta gider.</li>
   <li>Kupon müşteriye özel ve tek kullanımlıktır; başka e-postayla verilen siparişte geçmez. Kupon e-postası ticari ileti sayıldığı için yalnız iletişim izni veren müşteriye gönderilir; izni olmayanın kuponu Hesabım sayfasında görünür.</li>
   <li>Sipariş iptal edilirse kullanılan puan ve kupon müşteriye geri verilir.</li></ul>
 </div>
 <div class="card"><div class="hd"><div><h3>Müşteri cüzdanı sorgula</h3></div></div>
  <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end"><label class="f" style="flex:1;min-width:220px;margin:0">Müşterinin e-posta adresi<input id="sdEp" type="email"></label><button class="btn" id="sdSor" type="button">Sorgula</button></div>
  <div id="sdSonuc" style="margin-top:10px;font-size:13.5px"></div>
 </div>
</div>"""
s = s.replace(A, SAY + A, 1)
B = '<button data-k="guvenlik" class="">Güvenlik</button>'
assert s.count(B) == 1
s = s.replace(B, '<button data-k="sadakat" class="">Mağaza puanı ve kuponlar</button>' + B, 1)
a = "      ['vitrin', 'Mevsim ve vitrin',"
if "['sadakat'," not in s: s = s.replace(a, "      ['sadakat', 'Mağaza puanı ve kuponlar', 'Yorum ödülü, %2 sadakat puanı ve teslimat sonrası müşteriye özel kupon.', I('<path d=\"M20 12v8H4v-8\"/><path d=\"M2 7h20v5H2z\"/><path d=\"M12 20V7\"/><path d=\"M12 7c-2-4-6-4-6-1.5S9 7 12 7zM12 7c2-4 6-4 6-1.5S15 7 12 7z\"/>')],\n" + a, 1)
JS = r"""
// ---------- SADAKAT_PANEL ----------
(function () {
  const $e = (x) => document.getElementById(x); if (!$e('sdKaydet')) return;
  const ciz = (d) => { $e('sdAktif').checked = d.aktif; $e('sdYorum').value = d.yorum; $e('sdOran').value = d.oran; $e('sdKOran').value = d.kupon_oran; $e('sdKGun').value = d.kupon_gun; $e('sdKSure').value = d.kupon_sure; };
  sipApi('/loyalty/settings', 'GET').then(ciz).catch(() => {});
  $e('sdKaydet').onclick = async () => { $e('sdMsj').textContent = 'Kaydediliyor…';
    try { ciz(await sipApi('/loyalty/settings', 'PUT', { aktif: $e('sdAktif').checked, yorum: +$e('sdYorum').value, oran: +$e('sdOran').value, kupon_oran: +$e('sdKOran').value, kupon_gun: +$e('sdKGun').value, kupon_sure: +$e('sdKSure').value })); $e('sdMsj').innerHTML = '<span style="color:var(--g)">✓ Kaydedildi.</span>'; }
    catch (e) { $e('sdMsj').innerHTML = '<span style="color:var(--red)">' + esc(e.message) + '</span>'; } };
  $e('sdSor').onclick = async () => { const ep = $e('sdEp').value.trim(); if (!ep) return; $e('sdSonuc').textContent = 'Sorgulanıyor…';
    try { const d = await sipApi('/loyalty/wallet?email=' + encodeURIComponent(ep), 'GET'); const t = (n) => (+n || 0).toLocaleString('tr-TR', { style: 'currency', currency: 'TRY' });
      $e('sdSonuc').innerHTML = `<b style="font-size:16px">${t(d.bakiye)}</b> puan` + (d.kuponlar.length ? '<div style="margin-top:6px">' + d.kuponlar.map((k) => `${esc(k.kod)} · %${k.oran} · ${k.kullanildi ? 'kullanıldı' : k.gecerli ? 'geçerli (' + new Date(k.son).toLocaleDateString('tr-TR') + ')' : 'süresi doldu'}`).join('<br>') + '</div>' : '') + (d.hareket.length ? '<div style="margin-top:8px;display:grid;gap:3px">' + d.hareket.map((x) => `<span>${esc(new Date(x.t).toLocaleDateString('tr-TR'))} · ${esc(x.neden)} · <b>${x.tutar > 0 ? '+' : ''}${t(x.tutar)}</b></span>`).join('') + '</div>' : '<div style="color:var(--muted)">Hareket yok.</div>'); }
    catch (e) { $e('sdSonuc').textContent = e.message; } };
})();
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w', encoding='utf-8').write(s); print('sadakat panel ok')
