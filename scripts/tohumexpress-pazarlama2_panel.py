# Pazarlama › Otomasyonlar ek (PAZARLAMA2_PANEL): terk edilen sepet kurtarma e-postası ayarı (otomatik, izinli kişilere).
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'PAZARLAMA2_PANEL' in s:
    print('zaten'); raise SystemExit
r = [
 ('   <div class="card kK" id="pzWb"><h3>Geri kazanım e-postası</h3>',
  '''   <div class="card kK" id="pzTk"><!-- PAZARLAMA2_PANEL --><h3>Terk edilen sepet e-postası</h3><p class="kN" style="margin:-6px 0 10px">Sepetini ödeme sayfasında bırakan ve e-posta izni olan müşteriye, belirlenen süre sonra bir kez “Sepetiniz sizi bekliyor” e-postası gider; e-postadaki bağlantı sepeti doldurarak ödeme sayfasını açar. İzni olmayan müşterilere gönderilmez; onların bağlantısını Siparişler › Terk edilen sepetler'den kopyalayabilirsiniz.</p>
    <label class="kSw"><input type="checkbox" id="tkoAkt"><span class="kT"></span><span><b>Otomatik kurtarma e-postası açık</b><small>Saatlik kontrol edilir; terk edildikten en geç 7 gün sonrasına kadar.</small></span></label>
    <div class="two"><label class="f">Terk edildikten kaç saat sonra<input id="tkoSa" inputmode="numeric" placeholder="2"></label></div>
    <div style="display:flex;gap:8px;align-items:center"><button class="btn pri" type="button" id="tkoKy">Kaydet</button><span id="tkoMs" style="font-size:13.5px"></span></div></div>
   <div class="card kK" id="pzWb"><h3>Geri kazanım e-postası</h3>'''),
 ("kart('Terk edilen sepet hatırlatması', true, 'Ödeme sayfasında e-postasını yazıp siparişi tamamlamayan izinli müşteriye sepetini hatırlatır.', 'Pazarlama · izinli kişiler', '#terk')",
  "kart('Terk edilen sepet e-postası', !!(A.terk_oto && A.terk_oto.aktif), 'Ödeme sayfasında sepetini bırakan izinli müşteriye kurtarma bağlantılı e-posta (otomatik); panelden elle e-posta/SMS de gönderilebilir.', 'Pazarlama · izinli kişiler', '#terk')"),
 ("    const w = A.winback || {}; $e('wbAkt').checked = !!w.aktif;",
  "    const to = A.terk_oto || {}; $e('tkoAkt').checked = !!to.aktif; $e('tkoSa').value = to.saat || 2;\n    const w = A.winback || {}; $e('wbAkt').checked = !!w.aktif;"),
 ("  $e('wbKaydet').onclick = async () => {",
  "  $e('tkoKy').onclick = async () => { try { await sipApi('/marketing/settings', 'PATCH', { terk_oto: { aktif: $e('tkoAkt').checked, saat: $e('tkoSa').value } }); msjF('tkoMs')('✓ Kaydedildi.'); oto(); } catch (e) { msjF('tkoMs')(e.message, true); } };\n  $e('wbKaydet').onclick = async () => {"),
]
for a, b in r:
    assert s.count(a) == 1, (a[:80], s.count(a))
    s = s.replace(a, b, 1)
open(P, 'w', encoding='utf-8').write(s); print('pazarlama2 ok')
