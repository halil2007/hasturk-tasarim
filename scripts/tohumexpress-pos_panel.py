# Panel: Kartla ödeme (Ziraat Katılım sanal POS, 3D Host) ayar kartı (POS_PANEL). Sunucu: src/tohumexpress/pos.js
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'POS_PANEL' in s:
    print('zaten'); raise SystemExit
KART = """<div class="card" style="margin-bottom:14px" id="posKart"><!-- POS_PANEL --><div class="hd"><div><h3>Kartla ödeme (Ziraat Katılım sanal POS) <small>3D Secure zorunlu · kart bilgisi bankanın sayfasında girilir</small></h3></div></div>
 <div id="posDurum" style="margin-bottom:10px;font-size:14px;color:var(--muted)">Yükleniyor…</div>
 <div class="two">
  <label class="f">MbrId (kurum kodu)<input id="posMbr" placeholder="12" autocomplete="off"></label>
  <label class="f">Üye işyeri numarası (MerchantID)<input id="posIsy" autocomplete="off"></label>
  <label class="f">API kullanıcı adı (Api User Code)<input id="posKul" placeholder="api…" autocomplete="off"></label>
  <label class="f">API kullanıcı şifresi (Api User Password)<input id="posSif" type="password" autocomplete="new-password"></label>
  <label class="f">Merchant Pass (3D anahtarı)<input id="posAnh" type="password" autocomplete="new-password"></label>
  <label class="f" style="display:flex;gap:10px;align-items:center;margin-top:24px"><input type="checkbox" id="posAktif" style="width:18px;height:18px;accent-color:var(--g)"> Ödeme sayfasında kartla ödeme açık</label>
  <label class="f" style="display:flex;gap:10px;align-items:center;font-size:13px;color:var(--muted)"><input type="checkbox" id="posFormSifre" style="width:16px;height:16px"> API şifresini ödeme formunda da gönder (yalnız banka "kullanıcı şifresi eksik" hatası verirse işaretleyin)</label>
 </div>
 <div style="display:flex;gap:8px;align-items:center;margin-top:14px;flex-wrap:wrap"><button class="btn pri" id="posKaydet">Kaydet</button><span id="posMsj" style="font-size:13.5px"></span></div>
 <div style="display:flex;gap:8px;align-items:flex-end;margin-top:16px;flex-wrap:wrap;border-top:1px solid var(--line);padding-top:14px"><label class="f" style="flex:1;min-width:220px;margin:0">Bankadan ödeme sorgula (işlem no, ör. 10512T…)<input id="posIslem"></label><button class="btn" id="posSorgu" type="button">Sorgula</button></div>
 <div id="posSorguMsj" style="font-size:13.5px;margin-top:8px"></div>
 <details style="margin-top:14px;font-size:13.5px;color:var(--muted)"><summary style="cursor:pointer;font-weight:600;color:var(--ink)">Nasıl çalışır?</summary><ol style="padding-left:18px;line-height:1.6">
  <li>Müşteri ödeme sayfasında kartı seçip siparişi onaylar; sipariş "Ödeme bekleniyor" olarak açılır ve müşteri bankanın 3D Secure ödeme sayfasına gider.</li>
  <li>Müşteri kartını orada girip telefonuna gelen şifreyle onaylar. Kart bilgisi sitemize hiç gelmez.</li>
  <li>Banka sonucu bildirince site bankaya ayrıca sorgu yapar; tutar ve onay doğrulanınca sipariş "Yeni" olur, müşteriye e-posta ve SMS gider.</li>
  <li>Doğrulanamayan ödemeler siparişte "kontrol edin" notuyla kalır; yukarıdan işlem numarasıyla sorgulayabilir ya da banka raporlarına bakabilirsiniz.</li></ol></details>
</div>"""
A = '</div><div class="ay-p" id="ay-guvenlik"'
assert s.count(A) == 1
s = s.replace(A, KART + A, 1)
JS = r"""
// ---------- POS_PANEL ----------
(function () {
  const $e = (x) => document.getElementById(x); if (!$e('posKart')) return;
  const ok = (m) => '<span style="color:var(--g)">✓ ' + esc(m) + '</span>', hata = (m) => '<span style="color:var(--red)">✗ ' + esc(m) + '</span>';
  const ciz = (d) => {
    $e('posMbr').value = d.mbr; $e('posIsy').value = d.isyeri; $e('posKul').value = d.kullanici; $e('posSif').value = ''; $e('posAnh').value = ''; $e('posAktif').checked = d.aktif; $e('posFormSifre').checked = d.formSifre;
    $e('posSif').placeholder = d.sifre_var ? 'Kayıtlı (değiştirmek için yazın)' : 'Bankanın e-postayla gönderdiği şifre';
    $e('posAnh').placeholder = d.anahtar_var ? 'Kayıtlı (değiştirmek için yazın)' : 'Merchant Pass';
    $e('posDurum').innerHTML = d.acik ? '<span style="color:var(--g);font-weight:700">● Açık</span> · müşteriler kartla ödeyebiliyor' : d.hazir ? 'Bilgiler tam; ödeme sayfasında açmak için kutuyu işaretleyip kaydedin.' : 'Eksik bilgi var (API şifresi dahil). Kartla ödeme kapalı.';
  };
  sipApi('/pos/ayar', 'GET').then(ciz).catch((e) => { $e('posDurum').textContent = e.message; });
  $e('posKaydet').onclick = async () => {
    const b = { mbr: $e('posMbr').value.trim(), isyeri: $e('posIsy').value.trim(), kullanici: $e('posKul').value.trim(), aktif: $e('posAktif').checked, formSifre: $e('posFormSifre').checked };
    if ($e('posSif').value) b.sifre = $e('posSif').value; if ($e('posAnh').value) b.anahtar = $e('posAnh').value;
    $e('posMsj').textContent = 'Kaydediliyor…';
    try { ciz(await sipApi('/pos/ayar', 'PUT', b)); $e('posMsj').innerHTML = ok('Kaydedildi.'); } catch (e) { $e('posMsj').innerHTML = hata(e.message); }
  };
  $e('posSorgu').onclick = async () => {
    $e('posSorguMsj').textContent = 'Sorgulanıyor…';
    try { const d = await sipApi('/pos/sorgu', 'POST', { islem: $e('posIslem').value.trim() }); $e('posSorguMsj').innerHTML = d.ok ? ok('Ödeme onaylı · ' + d.tutar + ' TL · onay ' + (d.onay || '-') + (d.kart ? ' · ' + d.kart : '')) : hata((d.mesaj || 'Onaylı ödeme bulunamadı') + (d.kod ? ' (kod ' + d.kod + ')' : '')); } catch (e) { $e('posSorguMsj').innerHTML = hata(e.message); }
  };
})();
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w', encoding='utf-8').write(s); print('pos panel ok')
