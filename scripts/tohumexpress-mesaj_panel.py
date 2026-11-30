# Ayarlar › Mesaj şablonları (MESAJ_PANEL): müşteriye giden e-postaların konu/başlık/giriş metni ve sipariş SMS metinleri
# panelden düzenlenir; değişken çipleri, canlı önizleme, test gönderimi, "Varsayılana dön". API: /settings/messages (mesaj-api.js)
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'MESAJ_PANEL' in s:
    print('zaten'); raise SystemExit
# Ayarlar ana sayfasına kart
a = "      ['@otomasyon', 'Bildirimler ve otomasyonlar',"
assert s.count(a) == 1
s = s.replace(a, "      ['mesaj', 'Mesaj şablonları', 'Müşteriye giden e-posta ve SMS metinleri: konu, başlık, metin; önizleme ve test.', I('<path d=\"M4 4h16v12H7l-3 3z\"/><path d=\"M8 8h8M8 11h6\"/><path d=\"m16 17 2.5-2.5 2 2L18 19h-2z\"/>')],\n" + a, 1)
# Gizli gezinme düğmesi + sayfa
a = '<button data-k="magaza" class="on">Mağaza bilgileri</button>'
assert s.count(a) == 1
s = s.replace(a, a + '<button data-k="mesaj">Mesaj şablonları</button>', 1)
a = '<div class="ay-p" id="ay-eposta" hidden>'
assert s.count(a) == 1
s = s.replace(a, '<div class="ay-p" id="ay-mesaj" hidden><h2 class="ay-h">Mesaj şablonları</h2><div id="msKok"><p class="kMsj">Yükleniyor…</p></div></div>' + a, 1)

CSS = """<style>/* MESAJ_PANEL */
#msKok .msW{display:grid;grid-template-columns:280px minmax(0,1fr);gap:18px;align-items:start}
#msKok .msL{background:#fff;border:1px solid var(--line);border-radius:14px;padding:12px;position:sticky;top:76px}
#msKok .msSeg{display:grid;grid-template-columns:1fr 1fr;background:#f1f5f9;border-radius:10px;padding:3px;margin-bottom:10px}
#msKok .msSeg button{border:0;background:none;padding:8px 0;border-radius:8px;font:inherit;font-weight:600;font-size:13.5px;color:var(--muted);cursor:pointer}
#msKok .msSeg button.on{background:#fff;color:var(--ink);box-shadow:0 1px 2px rgba(15,23,42,.08)}
#msKok .msLi{display:grid;gap:2px}
#msKok .msLi button{display:flex;justify-content:space-between;align-items:center;gap:8px;width:100%;text-align:left;border:0;background:none;padding:9px 10px;border-radius:9px;font:inherit;font-size:13.5px;color:var(--ink);cursor:pointer}
#msKok .msLi button:hover{background:#f8fafc}
#msKok .msLi button.on{background:#eef4ff;color:#1e40af;font-weight:600}
#msKok .msLi i{font-style:normal;font-size:11px;font-weight:600;color:#1d6b34;background:#ecf7ef;border-radius:999px;padding:2px 8px;flex:none}
#msKok .msE{background:#fff;border:1px solid var(--line);border-radius:14px;padding:20px 22px;min-width:0}
#msKok .msE h3{margin:0;font-size:17px}
#msKok .msE .msAc{margin:4px 0 16px;color:var(--muted);font-size:13.5px}
#msKok .msE label.f{display:grid;gap:6px;margin-bottom:14px;font-size:13px;font-weight:600}
#msKok .msE label.f small{font-weight:400;color:var(--muted)}
#msKok .msE textarea{min-height:120px;resize:vertical;line-height:1.5}
#msKok .msDg{display:flex;flex-wrap:wrap;gap:6px;margin:-4px 0 16px;align-items:center}
#msKok .msDg span{font-size:12.5px;color:var(--muted);margin-right:2px}
#msKok .msDg button{border:1px solid var(--line);background:#f8fafc;border-radius:999px;padding:4px 10px;font:inherit;font-size:12.5px;color:#334155;cursor:pointer}
#msKok .msDg button:hover{border-color:#94a3b8;background:#fff}
#msKok .msBt{display:flex;flex-wrap:wrap;gap:10px;align-items:center;padding-top:14px;border-top:1px solid var(--line)}
#msKok .msBt .kMsj{margin-right:auto;font-size:13px}
#msKok .msOn{margin-top:20px}
#msKok .msOn h4{margin:0 0 8px;font-size:13px;color:var(--muted);font-weight:600;text-transform:none}
#msKok .msKonu{font-size:13.5px;padding:10px 12px;border:1px solid var(--line);border-bottom:0;border-radius:10px 10px 0 0;background:#f8fafc}
#msKok iframe{display:block;width:100%;height:560px;border:1px solid var(--line);border-radius:0 0 10px 10px;background:#f4f6f3}
#msKok .msTel{max-width:360px;background:#f1f5f9;border-radius:16px;padding:16px}
#msKok .msBal{background:#fff;border-radius:14px 14px 14px 4px;padding:10px 12px;font-size:14px;line-height:1.45;white-space:pre-wrap;word-break:break-word;box-shadow:0 1px 2px rgba(15,23,42,.06)}
#msKok .msSay{font-size:12px;color:var(--muted);margin-top:8px}
#msKok .msTest{display:flex;gap:8px;flex-wrap:wrap;margin-top:16px;padding:12px;border-radius:10px;background:#f8fafc}
#msKok .msTest input{flex:1 1 200px;min-width:0}
#msKok .msNot{font-size:12.5px;color:var(--muted);margin:10px 0 0}
.msLink{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;background:#fff;border:1px solid var(--line);border-radius:14px;padding:14px 16px;margin-bottom:14px;font-size:13.5px}
@media (max-width:900px){#msKok .msW{grid-template-columns:minmax(0,1fr)}#msKok .msL{position:static}#msKok .msLi{grid-auto-flow:column;grid-auto-columns:max-content;overflow-x:auto;gap:4px;padding-bottom:4px}#msKok .msE{padding:16px}#msKok iframe{height:480px}}
</style></head>"""
s = s.replace('</head>', CSS, 1)

JS = r"""
// ---------- MESAJ_PANEL ----------
(function () {
  const $e = (x) => document.getElementById(x), kok = $e('msKok'); if (!kok) return;
  let V = null, kanal = 'eposta', sec = null, zz = null, yuklu = false;
  const DAD = { ad: 'Ad', ad_soyad: 'Ad soyad', siparis_no: 'Sipariş no', tutar: 'Tutar', magaza: 'Mağaza', site: 'Site', telefon: 'Telefon', kargo_firma: 'Kargo firması', takip_no: 'Takip no', takip_link: 'Takip bağlantısı' };
  const liste = () => (kanal === 'eposta' ? V.eposta : V.sms);
  const anahtar = (x) => (kanal === 'eposta' ? x.tur : x.olay);
  const ciz = () => {
    const L = liste(); if (!sec || !L.some((x) => anahtar(x) === sec)) sec = anahtar(L[0]);
    kok.innerHTML = `<div class="msW"><aside class="msL"><div class="msSeg"><button type="button" data-k="eposta" class="${kanal === 'eposta' ? 'on' : ''}">E-posta</button><button type="button" data-k="sms" class="${kanal === 'sms' ? 'on' : ''}">SMS</button></div>
      <div class="msLi">${L.map((x) => `<button type="button" data-s="${anahtar(x)}" class="${anahtar(x) === sec ? 'on' : ''}"><span>${esc(x.ad)}</span>${x.ozel ? '<i>Özel</i>' : ''}</button>`).join('')}</div></aside><section class="msE" id="msE"></section></div>`;
    kok.querySelector('.msSeg').onclick = (e) => { const b = e.target.closest('button'); if (!b || b.dataset.k === kanal) return; kanal = b.dataset.k; sec = null; ciz(); };
    kok.querySelector('.msLi').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; sec = b.dataset.s; ciz(); };
    duzenleyici();
  };
  const duzenleyici = () => {
    const x = liste().find((y) => anahtar(y) === sec), E = $e('msE'), oz = x.ozel, d = x.varsayilan;
    const cip = `<div class="msDg"><span>Eklemek için tıklayın:</span>${V.degiskenler.map((k) => `<button type="button" data-d="${k}" title="{${k}}">${DAD[k] || k}</button>`).join('')}</div>`;
    if (kanal === 'eposta') {
      E.innerHTML = `<h3>${esc(x.ad)}</h3><p class="msAc">${esc((x.aciklama || 'Müşteriye otomatik giden e-posta').replace(/\.$/, ''))}. Ürün listesi, adres, ödeme bilgisi ve düğmeler e-postada aynen kalır; burada konu, başlık ve giriş metni değişir.</p>
        <label class="f">Konu<input id="msKonu" maxlength="160"></label><label class="f">Başlık<input id="msBas" maxlength="120"></label>
        <label class="f">Giriş metni <small>Paragrafları boş satırla ayırın.</small><textarea id="msMet" rows="6" maxlength="3000"></textarea></label>${cip}
        <div class="msBt"><span class="kMsj" id="msM"></span><button class="btn" type="button" id="msVar"${oz ? '' : ' disabled'}>Varsayılana dön</button><button class="btn pri" type="button" id="msKyd">Kaydet</button></div>
        <div class="msOn"><h4>Önizleme (örnek siparişle)</h4><div class="msKonu" id="msOK"></div><iframe id="msIf" title="E-posta önizlemesi" sandbox=""></iframe></div>
        <div class="msTest"><input id="msKime" type="email" placeholder="Test e-postası gidecek adres (boşsa bildirim adresi)"><button class="btn" type="button" id="msTst">Test gönder</button></div><p class="msNot" id="msTM">Test, ekrandaki metinle örnek siparişe göre gönderilir.</p>`;
      $e('msKonu').value = (oz && oz.konu) || d.konu; $e('msBas').value = (oz && oz.baslik) || d.baslik; $e('msMet').value = (oz && oz.metin) || d.metin;
    } else {
      E.innerHTML = `<h3>${esc(x.ad)}</h3><p class="msAc">Bu durumda müşteriye giden SMS. İzinli (İYS) müşterilere ve SMS ayarı açıkken gönderilir.</p>
        <label class="f">SMS metni<textarea id="msMet" rows="5" maxlength="900"></textarea></label>${cip}
        <div class="msBt"><span class="kMsj" id="msM"></span><button class="btn" type="button" id="msVar"${oz ? '' : ' disabled'}>Varsayılana dön</button><button class="btn pri" type="button" id="msKyd">Kaydet</button></div>
        <div class="msOn"><h4>Önizleme (örnek siparişle)</h4><div class="msTel"><div class="msBal" id="msBal"></div><div class="msSay" id="msSay"></div></div></div>
        <div class="msTest"><input id="msKime" type="tel" inputmode="tel" placeholder="Test SMS gidecek telefon (05xx…)"><button class="btn" type="button" id="msTst">Test gönder</button></div><p class="msNot" id="msTM">Test, ekrandaki metinle gönderilir; başına [TEST] eklenir.</p>`;
      $e('msMet').value = oz || d;
    }
    let son = $e('msMet');
    E.querySelectorAll('input,textarea').forEach((i) => { i.addEventListener('focus', () => { if (i.id !== 'msKime') son = i; }); i.addEventListener('input', () => { if (i.id !== 'msKime') onizle(); }); });
    E.querySelector('.msDg').onclick = (e) => { const b = e.target.closest('[data-d]'); if (!b) return; const t = '{' + b.dataset.d + '}', a = son.selectionStart ?? son.value.length, z = son.selectionEnd ?? a; son.value = son.value.slice(0, a) + t + son.value.slice(z); son.focus(); son.selectionStart = son.selectionEnd = a + t.length; onizle(); };
    const form = () => { if (kanal === 'sms') { const m = $e('msMet').value.trim(); return { metin: m === d.trim() ? '' : m }; }
      const k = $e('msKonu').value.trim(), b = $e('msBas').value.trim(), m = $e('msMet').value.trim(); return { konu: k === d.konu ? '' : k, baslik: b === d.baslik ? '' : b, metin: m === d.metin.trim() ? '' : m }; };
    const mesaj = (id, t, ok) => { $e(id).innerHTML = `<span style="color:${ok ? 'var(--g)' : 'var(--red)'}">${esc(t)}</span>`; };
    $e('msKyd').onclick = async () => { $e('msM').textContent = 'Kaydediliyor…'; try { await sipApi('/settings/messages', 'PUT', { kanal, tur: sec, ...form() }); await yukle(); mesaj('msM', '✓ Kaydedildi. Bundan sonraki gönderimlerde bu metin kullanılır.', 1); } catch (e) { mesaj('msM', e.message); } };
    const vb = $e('msVar'); let iki = 0;
    vb.onclick = async () => { if (!iki) { iki = 1; vb.textContent = 'Emin misiniz? Tekrar tıklayın'; vb.classList.add('red'); setTimeout(() => { iki = 0; if (vb.isConnected) { vb.textContent = 'Varsayılana dön'; vb.classList.remove('red'); } }, 4000); return; }
      try { await sipApi('/settings/messages', 'PUT', { kanal, tur: sec }); await yukle(); mesaj('msM', '✓ Varsayılan metne dönüldü.', 1); } catch (e) { mesaj('msM', e.message); } };
    $e('msTst').onclick = async () => { const b = $e('msTst'); b.disabled = true; $e('msTM').textContent = 'Gönderiliyor…';
      try { await sipApi('/settings/messages/test', 'POST', { kanal, tur: sec, kime: $e('msKime').value.trim(), ...(kanal === 'sms' ? { metin: $e('msMet').value } : { konu: $e('msKonu').value, baslik: $e('msBas').value, metin: $e('msMet').value }) }); mesaj('msTM', '✓ Test gönderildi.', 1); } catch (e) { mesaj('msTM', e.message); } b.disabled = false; };
    onizle(0);
  };
  const onizle = (bekle = 350) => { clearTimeout(zz); zz = setTimeout(async () => { const t = sec, k = kanal;
    try { if (k === 'sms') { const r = await sipApi('/settings/messages/preview', 'POST', { kanal: k, tur: t, metin: $e('msMet').value }); if (t !== sec || !$e('msBal')) return; $e('msBal').textContent = r.metin; $e('msSay').textContent = r.uzunluk + ' karakter · yaklaşık ' + r.sms_adet + ' SMS'; }
      else { const r = await sipApi('/settings/messages/preview', 'POST', { kanal: k, tur: t, konu: $e('msKonu').value, baslik: $e('msBas').value, metin: $e('msMet').value }); if (t !== sec || !$e('msIf')) return; $e('msOK').innerHTML = '<b>Konu:</b> ' + esc(r.konu); $e('msIf').srcdoc = r.html; } } catch (e) {} }, bekle); };
  const yukle = async () => { V = await sipApi('/settings/messages', 'GET'); ciz(); };
  const ac = () => { if (yuklu) return; yuklu = true; yukle().catch((e) => { yuklu = false; kok.innerHTML = '<p class="kMsj" style="color:var(--red)">' + esc(e.message) + '</p>'; }); };
  const nb = document.querySelector('#ayNav button[data-k="mesaj"]'); if (nb) nb.addEventListener('click', ac);
  new MutationObserver(() => { if (!$e('ay-mesaj').hidden) ac(); }).observe($e('ay-mesaj'), { attributes: true, attributeFilter: ['hidden'] });
  // E-posta ve SMS ayar sayfalarından bağlantı
  const bag = (id, yazi) => { const p = $e(id); if (!p || p.querySelector('.msLink')) return; const h = p.querySelector('.ay-h'); if (h) h.insertAdjacentHTML('afterend', `<div class="msLink"><span>${yazi}</span><button class="btn" type="button" onclick="ayAc('mesaj')">Mesaj şablonları ›</button></div>`); };
  bag('ay-eposta', 'Müşteriye giden e-postaların konu ve metinlerini değiştirmek için'); bag('ay-sms', 'Sipariş SMS’lerinin metnini değiştirmek için');
})();
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w', encoding='utf-8').write(s); print('mesaj ok')
