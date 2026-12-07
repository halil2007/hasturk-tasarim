# Panel: Ziraat POS kartı — kayıtlı API şifresi ve 3D anahtarını göster (yalnız yönetici, panel şifresi yeniden girilince). Sunucu: src/tohumexpress/pos.js (/pos/goster)
import os
P = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'taslak', 'tohumexpress-panel.html')
s = open(P, encoding='utf-8').read()
if 'POS_GOSTER' in s:
    print('zaten'); raise SystemExit
A = ' <div style="display:flex;gap:8px;align-items:flex-end;margin-top:16px;flex-wrap:wrap;border-top:1px solid var(--line);padding-top:14px"><label class="f" style="flex:1;min-width:220px;margin:0">Bankadan ödeme sorgula'
assert s.count(A) == 1
KUTU = """ <div id="posGosterKutu" style="margin-top:16px;border-top:1px solid var(--line);padding-top:14px"><!-- POS_GOSTER -->
  <button class="btn" id="posGosterAc" type="button">Kayıtlı bilgileri göster</button>
  <div id="posGosterForm" hidden style="display:none;gap:8px;align-items:flex-end;flex-wrap:wrap"><label class="f" style="flex:1;min-width:220px;margin:0">Yönetim paneli şifreniz<input id="posGosterSifre" type="password" autocomplete="current-password"></label><button class="btn pri" id="posGosterTamam" type="button">Göster</button><button class="btn" id="posGosterVazgec" type="button">Vazgeç</button></div>
  <span id="posGosterMsj" style="font-size:13.5px;display:block;margin-top:6px"></span>
  <div id="posGosterSonuc" hidden style="margin-top:10px;background:var(--bg2,#f6f8f5);border:1px solid var(--line);border-radius:12px;padding:12px 14px;font-size:14px"></div>
  <div style="font-size:12.5px;color:var(--muted);margin-top:6px">Yalnız yönetici, panel şifresini yeniden girerek görebilir. Bilgiler 60 saniye sonra kendiliğinden gizlenir.</div>
 </div>
"""
s = s.replace(A, KUTU + A, 1)
JS = r"""
// ---------- POS_GOSTER ----------
(function () {
  const $e = (x) => document.getElementById(x); if (!$e('posGosterKutu')) return;
  let zaman = null;
  const gizle = () => { clearTimeout(zaman); $e('posGosterSonuc').hidden = true; $e('posGosterSonuc').innerHTML = ''; $e('posGosterForm').hidden = true; $e('posGosterForm').style.display = 'none'; $e('posGosterAc').hidden = false; $e('posGosterSifre').value = ''; };
  $e('posGosterForm').hidden = true;
  $e('posGosterAc').onclick = () => { $e('posGosterAc').hidden = true; $e('posGosterForm').hidden = false; $e('posGosterForm').style.display = 'flex'; $e('posGosterMsj').textContent = ''; $e('posGosterSifre').focus(); };
  $e('posGosterVazgec').onclick = () => { gizle(); $e('posGosterMsj').textContent = ''; };
  const goster = async () => {
    const sf = $e('posGosterSifre').value; if (!sf) { $e('posGosterSifre').focus(); return; }
    $e('posGosterMsj').textContent = 'Kontrol ediliyor…';
    try {
      const d = await sipApi('/pos/goster', 'POST', { sifre: sf }); $e('posGosterSifre').value = ''; $e('posGosterForm').hidden = true; $e('posGosterForm').style.display = 'none'; $e('posGosterMsj').textContent = '';
      const satir = (ad, v) => '<div style="display:flex;gap:10px;align-items:center;padding:5px 0;border-bottom:1px solid var(--line);flex-wrap:wrap"><span style="min-width:190px;color:var(--muted)">' + esc(ad) + '</span><code style="font-size:14px;word-break:break-all;flex:1">' + (v ? esc(v) : '<i style="color:var(--muted)">kayıtlı değil</i>') + '</code>' + (v ? '<button class="btn" type="button" data-kopya="' + esc(v) + '" style="padding:4px 10px;font-size:12.5px">Kopyala</button>' : '') + '</div>';
      const k = $e('posGosterSonuc');
      k.innerHTML = satir('MbrId (kurum kodu)', d.mbr) + satir('Üye işyeri numarası', d.isyeri) + satir('API kullanıcı adı', d.kullanici) + satir('API kullanıcı şifresi', d.sifre) + satir('Merchant Pass (3D anahtarı)', d.anahtar) + '<button class="btn" type="button" id="posGosterKapat" style="margin-top:10px">Gizle</button>';
      k.hidden = false;
      k.querySelectorAll('[data-kopya]').forEach((b) => { b.onclick = () => { navigator.clipboard && navigator.clipboard.writeText(b.dataset.kopya).then(() => { b.textContent = 'Kopyalandı'; setTimeout(() => { b.textContent = 'Kopyala'; }, 1500); }); }; });
      $e('posGosterKapat').onclick = () => { gizle(); $e('posGosterAc').hidden = false; };
      clearTimeout(zaman); zaman = setTimeout(() => { gizle(); $e('posGosterAc').hidden = false; }, 60000);
    } catch (e) { $e('posGosterMsj').innerHTML = '<span style="color:var(--red)">✗ ' + esc(e.message) + '</span>'; $e('posGosterSifre').select(); }
  };
  $e('posGosterTamam').onclick = goster;
  $e('posGosterSifre').addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); goster(); } });
})();
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w', encoding='utf-8').write(s); print('pos göster panel ok')
