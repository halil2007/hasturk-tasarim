// TALEP_PANEL: Siparişler › Teklif talepleri (Uygulamalar › Kiralama ve teklif): liste, durum süzgeci, arama, detay (durum, personel notu, geçmiş), ayarlar.
// API: GET /rental-requests, GET|PATCH|DELETE /rental-requests/<id>, GET|PUT /apps/rental. Ekrana yazılan her değer esc() ile kaçışlanır.
(function () {
  const S = document.getElementById('v-kiralama-talepleri'); if (!S) return;
  if (typeof BASLIK === 'object') BASLIK['kiralama-talepleri'] = 'Teklif talepleri';
  const e = (x) => (typeof esc === 'function' ? esc(x) : String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
  const tar = (t) => { try { return new Date(t).toLocaleString('tr-TR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch (x) { return ''; } };
  const gun = (t) => { try { return new Date(t + 'T12:00:00').toLocaleDateString('tr-TR', { day: '2-digit', month: 'short', year: 'numeric' }); } catch (x) { return t || ''; } };
  const RZ = { yeni: 'y', arandi: 'h', teklif: 'g', kazanildi: 'k', kaybedildi: 'r', kapandi: 'r' };
  const roz = (x) => `<span class="fqR ${RZ[x.durum] || ''}">${e(x.durum_ad || x.durum)}</span>`;
  const yer = () => S.querySelector('#klYer');
  let L = [], SAY = {}, DUR = {}, AKTIF = true, FIL = '', ARA = '', SEK = 'talepler', AY = null;
  const nb = () => { const b = document.getElementById('klNb'); if (b) { const n = SAY.yeni || 0; b.textContent = n; b.hidden = !n; } };
  const hataK = (m) => `<div class="card fqHata" role="alert"><b>Bilgiler yüklenemedi</b><p>${e(m || 'Bağlantı sorunu oluştu.')}</p><div class="fqAyD"><button type="button" class="btn pri" data-yeniden>Tekrar dene</button></div></div>`;
  const listeAl = async () => { const d = await sipApi('/rental-requests'); L = d.talepler || []; SAY = d.sayilar || {}; DUR = d.durumlar || {}; AKTIF = !!d.aktif; nb(); };

  // ---------- liste ----------
  const listeCiz = () => {
    const q = ARA.toLocaleLowerCase('tr'), G = L.filter((x) => (!FIL || x.durum === FIL || (FIL === 'kaybedildi' && x.durum === 'kapandi')) && (!q || [x.no, x.ad, x.firma, x.tel, x.eposta, x.makine_ad, x.il].join(' ').toLocaleLowerCase('tr').includes(q)));
    const sek = `<div class="fqSek" role="tablist"><button type="button" data-f=""${FIL ? '' : ' class="on"'}>Tümü <b>${L.length}</b></button>${Object.entries(DUR).map(([k, a]) => `<button type="button" data-f="${e(k)}"${FIL === k ? ' class="on"' : ''}>${e(a)} <b>${SAY[k] || 0}</b></button>`).join('')}</div>`;
    const uyari = AKTIF ? '' : '<div class="card klUy"><b>Kiralama ve teklif uygulaması kapalı.</b> Sitedeki teklif formu yeni talep almıyor; eski talepler aşağıda saklanır. <a href="#uygulamalar">Uygulamalar</a></div>';
    const satir = (x) => `<tr data-id="${e(x.id)}" tabindex="0"><td><b>${e(x.no)}</b><small>${e(tar(x.t))}</small></td><td>${e(x.ad)}${x.firma ? `<small>${e(x.firma)}</small>` : ''}</td><td>${e(x.makine_ad)}<small>${e([x.sure_ad, x.baslangic ? gun(x.baslangic) : ''].filter(Boolean).join(' · '))}</small></td><td>${e([x.il, x.ilce].filter(Boolean).join(' / '))}</td><td><a href="tel:${e(String(x.tel || '').replace(/[^\d+]/g, ''))}" data-dur>${e(x.tel)}</a></td><td>${roz(x)}</td></tr>`;
    yer().innerHTML = uyari + sek + `<div class="card fqLk"><div class="fqAra"><input class="kIn" id="klAra" type="search" placeholder="Ara: talep no, ad, firma, telefon, ürün, il" value="${e(ARA)}" aria-label="Taleplerde ara"></div>`
      + (G.length ? `<div class="fqTw"><table class="fqT"><thead><tr><th>Talep</th><th>Müşteri</th><th>Ürün / süre</th><th>Teslim yeri</th><th>Telefon</th><th>Durum</th></tr></thead><tbody>${G.map(satir).join('')}</tbody></table></div>`
        : `<div class="fqBosK"><b>${L.length ? 'Bu süzgece uyan talep yok' : 'Henüz teklif talebi yok'}</b><p>${L.length ? 'Süzgeci ya da aramayı değiştirin.' : 'Sitedeki teklif formundan gelen talepler burada listelenir.'}</p></div>`) + '</div>';
    yer().querySelectorAll('[data-f]').forEach((b) => { b.onclick = () => { FIL = b.dataset.f; listeCiz(); }; });
    const a = yer().querySelector('#klAra'); a.oninput = () => { ARA = a.value; const p = a.selectionStart; listeCiz(); const y = yer().querySelector('#klAra'); y.focus(); try { y.setSelectionRange(p, p); } catch (x) {} };
    yer().querySelectorAll('tr[data-id]').forEach((r) => { const ac = () => { location.hash = '#kiralama-talepleri/' + r.dataset.id; }; r.onclick = (ev) => { if (!ev.target.closest('[data-dur]')) ac(); }; r.onkeydown = (ev) => { if (ev.key === 'Enter') ac(); }; });
  };

  // ---------- ödeme al (Özel tahsilat altyapısı: kartla ödeme linki; tutar serbest) ----------
  const tl = (n) => (+n || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' TL';
  const OR = { bekliyor: 'h', odendi: 'k', kontrol: 'y', iptal: 'r', basarisiz: 'r' };
  const odemeKart = (x) => {
    const O = x.odemeler || [], top = O.filter((o) => o.durum === 'odendi').reduce((s, o) => s + (+o.tutar || 0), 0);
    const satir = (o) => `<li class="klOd" data-od="${e(o.id)}"><div class="klOdU"><b>${e(tl(o.tutar))}</b><span class="fqR ${OR[o.durum] || ''}">${e(o.durum_ad || o.durum)}</span></div>
      <small>${e(o.aciklama || '')} · #${e(o.id)} · ${e(tar(o.t))}</small>
      ${o.durum === 'bekliyor' ? `<div class="klOdB"><button type="button" class="btn" data-oa="kopya">Linki kopyala</button>${x.eposta ? '<button type="button" class="btn" data-oa="eposta">E-postayla gönder</button>' : ''}<button type="button" class="btn" data-oa="sms">SMS ile gönder</button><a class="btn" data-oa="wa" target="_blank" rel="noopener" href="https://wa.me/${e(String(x.tel || '').replace(/\D/g, '').replace(/^0/, '90'))}?text=${encodeURIComponent('Kiralama ödemeniz (' + tl(o.tutar) + ') için güvenli ödeme bağlantısı: ' + o.url)}">WhatsApp</a><a class="btn" target="_blank" rel="noopener" href="${e(o.url)}">Kartla şimdi öde</a><button type="button" class="btn klOdK" data-oa="kapat">Linki kapat</button></div>` : ''}</li>`;
    return `<div class="card klOdC"><h3>Ödeme al</h3>${x.kart === false ? '<p class="klUy" style="margin:0 0 12px">Kartla ödeme kapalı. Link oluşturmak için önce <a href="#ayarlar">Ayarlar › Ödeme</a>’den sanal POS’u açın.</p>' : ''}
  <p class="kN" style="margin:-4px 0 12px">İstediğiniz tutarda kartla ödeme linki oluşturun; müşteriye e-posta, SMS ya da WhatsApp ile gönderin veya telefonda kart bilgisini alıp <b>Kartla şimdi öde</b> ile bankanın güvenli sayfasında girin. Kapora ve kalan tutar için ayrı linkler oluşturabilirsiniz.</p>
  <div class="klOdF"><label class="f">Tutar (TL)<input class="kIn" id="klOt" inputmode="decimal" placeholder="ör. 12.500" autocomplete="off"></label><label class="f">Açıklama <small>(müşteri görür)</small><input class="kIn" id="klOa" maxlength="200" placeholder="${e('Kiralama ' + x.no + (x.makine_ad ? ' · ' + x.makine_ad : ''))}"></label></div>
  <div class="fqAyD"><button type="button" class="btn pri" id="klOy">Ödeme linki oluştur</button><span class="fqM" id="klOm" role="status"></span></div>
  ${O.length ? `<ul class="klOdL">${O.slice().reverse().map(satir).join('')}</ul>${top ? `<p class="klOdT">Alınan ödeme: <b>${e(tl(top))}</b></p>` : ''}` : ''}</div>`;
  };
  const odemeBagla = (x) => {
    const m = (t, h) => { const k = yer().querySelector('#klOm'); if (k) { k.textContent = t; k.className = 'fqM' + (h ? ' h' : ' o'); } };
    const yenile = (y, msj) => { const i = L.findIndex((z) => z.id === y.id); if (i >= 0) L[i] = y; detayCiz(y); if (msj) m(msj); };
    const b = yer().querySelector('#klOy');
    if (b) b.onclick = async () => { const t = yer().querySelector('#klOt').value.trim(); if (!t) { m('Tutarı yazın.', 1); yer().querySelector('#klOt').focus(); return; } b.disabled = true; m('');
      try { const y = await sipApi('/rental-requests/' + encodeURIComponent(x.id) + '/payments', 'POST', { tutar: t, aciklama: yer().querySelector('#klOa').value }); yenile(y, 'Ödeme linki oluşturuldu'); } catch (z) { b.disabled = false; m(z.message, 1); } };
    yer().querySelectorAll('.klOd [data-oa]').forEach((d) => { d.onclick = async (ev) => {
      const li = d.closest('[data-od]'), id = li.dataset.od, o = (x.odemeler || []).find((z) => String(z.id) === id), a = d.dataset.oa; if (!o || a === 'wa') return;
      ev.preventDefault();
      if (a === 'kopya') { try { await navigator.clipboard.writeText(o.url); d.textContent = 'Kopyalandı'; } catch (z) { d.textContent = 'Kopyalanamadı'; } setTimeout(() => { d.textContent = 'Linki kopyala'; }, 2000); return; }
      if (a === 'kapat' && d.dataset.o !== '1') { d.dataset.o = '1'; d.textContent = 'Kapatmak için tekrar dokunun'; return; }
      d.disabled = true;
      try {
        if (a === 'kapat') { const y = await sipApi('/rental-requests/' + encodeURIComponent(x.id) + '/payments/' + encodeURIComponent(id) + '/cancel', 'POST', {}); yenile(y, 'Link kapatıldı'); return; }
        await sipApi('/collections/' + encodeURIComponent(id) + '/send', 'POST', { gonder: a }); d.textContent = a === 'sms' ? 'SMS gönderildi' : 'E-posta gönderildi';
      } catch (z) { d.disabled = false; m(z.message, 1); }
    }; });
  };

  // ---------- detay ----------
  const detayCiz = (x) => {
    const sat = (a, b) => (b ? `<tr><th>${e(a)}</th><td>${e(b)}</td></tr>` : '');
    const telH = String(x.tel || '').replace(/[^\d+]/g, ''), wa = telH.replace(/\D/g, '').replace(/^0/, '90');
    yer().innerHTML = `<div class="fqDB"><a class="fqGeri" href="#kiralama-talepleri">← Teklif talepleri</a><div class="fqDT"><h2>${e(x.no)}</h2>${roz(x)}<small>${e(tar(x.t))}${x.sayfa ? ' · ' + e(x.sayfa) : ''}</small></div></div>
<div class="fqIz"><div><div class="card"><h3>Talep</h3><table class="klTb">${sat('Ürün', x.makine_ad)}${sat('Süre', x.sure_ad)}${sat('Başlangıç', x.baslangic ? gun(x.baslangic) : '')}${sat('Teslim yeri', [x.il, x.ilce].filter(Boolean).join(' / '))}${sat('Operatör', x.operator_ad)}</table>${x.not ? `<p class="klNot">${e(x.not)}</p>` : ''}</div>
 <div class="card"><h3>Müşteri</h3><table class="klTb">${sat('Ad soyad', x.ad)}${sat('Firma', x.firma)}${sat('Telefon', x.tel)}${sat('E-posta', x.eposta)}</table>
  <div class="fqDA"><a class="btn pri" href="tel:${e(telH)}">Ara</a><a class="btn" href="https://wa.me/${e(wa)}" target="_blank" rel="noopener">WhatsApp</a>${x.eposta ? `<a class="btn" href="mailto:${e(x.eposta)}?subject=${encodeURIComponent('Teklif talebiniz ' + x.no)}">E-posta</a>` : ''}</div>
  <p class="kN" style="margin:12px 0 0">KVKK onayı: ${e(tar((x.kvkk || {}).t))}</p></div>${odemeKart(x)}</div>
 <div><div class="card"><h3>Durum</h3><label class="f">Durum<select class="kIn" id="klDu">${Object.entries(DUR).map(([k, a]) => `<option value="${e(k)}"${(x.durum === k || (x.durum === 'kapandi' && k === 'kaybedildi')) ? ' selected' : ''}>${e(a)}</option>`).join('')}</select></label>
  <label class="f">Personel notu <small>(yalnız panelde görünür)</small><textarea class="kIn" id="klNo" rows="4" maxlength="2000">${e(x.panel_not || '')}</textarea></label>
  <div class="fqAyD"><button type="button" class="btn pri" id="klKy">Kaydet</button><span class="fqM" id="klKm" role="status"></span></div></div>
  <div class="card"><h3>Geçmiş</h3>${(x.gecmis || []).length ? `<ul class="klGc">${x.gecmis.map((g) => `<li><b>${e(g.m)}</b><small>${e(tar(g.t))} · ${e(g.kim)}</small></li>`).join('')}</ul>` : '<p class="kN" style="margin:0">Henüz değişiklik yok.</p>'}</div>
  <button type="button" class="btn klSilB" id="klSil">Talebi sil</button></div></div>`;
    const m = (t, h) => { const k = yer().querySelector('#klKm'); k.textContent = t; k.className = 'fqM' + (h ? ' h' : ' o'); };
    yer().querySelector('#klKy').onclick = async (ev) => { const b = ev.target; b.disabled = true; try { const y = await sipApi('/rental-requests/' + encodeURIComponent(x.id), 'PATCH', { durum: yer().querySelector('#klDu').value, panel_not: yer().querySelector('#klNo').value }); const i = L.findIndex((z) => z.id === y.id); if (i >= 0) L[i] = y; SAY = {}; L.forEach((z) => { SAY[z.durum] = (SAY[z.durum] || 0) + 1; }); nb(); detayCiz(y); const k = yer().querySelector('#klKm'); if (k) { k.textContent = 'Kaydedildi'; k.className = 'fqM o'; } } catch (z) { b.disabled = false; m(z.message, 1); } };
    odemeBagla(x);
    const sil = yer().querySelector('#klSil'); sil.onclick = async () => { if (sil.dataset.o !== '1') { sil.dataset.o = '1'; sil.textContent = 'Silmek için tekrar dokunun'; return; } try { await sipApi('/rental-requests/' + encodeURIComponent(x.id), 'DELETE'); L = L.filter((z) => z.id !== x.id); location.hash = '#kiralama-talepleri'; } catch (z) { sil.textContent = z.message; } };
  };

  // ---------- ayarlar ----------
  const ayarCiz = (d) => {
    const A = d.ayar, KR = [['zorunlu', 'Zorunlu'], ['istege', 'İsteğe bağlı'], ['gizli', 'Gösterme']];
    yer().innerHTML = `<div class="card kK"><h3>Kiralama süreleri</h3><p class="kN" style="margin:-6px 0 12px">Formda seçilebilecek süreler. Hepsini kapatırsanız süre sorulmaz.</p><div class="klSu">${Object.entries(d.sureler).map(([k, a]) => `<label class="kCb"><input type="checkbox" data-su="${e(k)}"${A.sureler[k] ? ' checked' : ''}> ${e(a)}</label>`).join('')}</div></div>
<div class="card kK"><h3>Form alanları</h3><p class="kN" style="margin:-6px 0 12px">Ad soyad, telefon ve aydınlatma metni onayı her zaman istenir.</p><div class="klAl">${Object.entries(d.alanlar).map(([k, a]) => `<label class="f">${e(a)}<select class="kIn" data-al="${e(k)}">${KR.map(([v, t]) => `<option value="${v}"${A.alanlar[k] === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label>`).join('')}</div></div>
<div class="card kK"><h3>Bildirim ve iletişim</h3><div class="klAl"><label class="f">Bildirim e-postası <small>(boşsa Ayarlar › E-posta’daki bildirim adresi)</small><input class="kIn" id="klBe" type="email" maxlength="160" value="${e(A.bildirim_eposta)}"></label>
 <label class="f">SMS bildirim numarası <small>(isteğe bağlı; SMS ayarı gerekir)</small><input class="kIn" id="klBt" inputmode="tel" maxlength="20" value="${e(A.bildirim_tel)}"></label>
 <label class="f">WhatsApp numarası <small>(formun yanındaki bağlantı için)</small><input class="kIn" id="klWa" inputmode="tel" maxlength="20" value="${e(A.whatsapp)}" placeholder="05XX XXX XX XX"></label>
 <label class="f">Düğme metni<input class="kIn" id="klDg" maxlength="30" value="${e(A.dugme)}"></label></div>
 <p class="kN" style="margin:10px 0 0">Ürün sayfalarında fiyat yerine “Teklif Al” gösterme, bildirim ve WhatsApp bağlantısı: <a href="#uygulamalar">Uygulamalar › Kiralama ve teklif › Özellikler</a>${A.ozellik && A.ozellik.teklif_modu ? ' (Teklif Al modu açık)' : ''}.</p></div>
<div class="fqAyD"><button type="button" class="btn pri" id="klAk">Ayarları kaydet</button><span class="fqM" id="klAm" role="status"></span></div>`;
    yer().querySelector('#klAk').onclick = async (ev) => { const b = ev.target, m = yer().querySelector('#klAm'); b.disabled = true; m.textContent = ''; const su = {}, al = {};
      yer().querySelectorAll('[data-su]').forEach((i) => { su[i.dataset.su] = i.checked; }); yer().querySelectorAll('[data-al]').forEach((i) => { al[i.dataset.al] = i.value; });
      try { AY = await sipApi('/apps/rental', 'PUT', { sureler: su, alanlar: al, bildirim_eposta: yer().querySelector('#klBe').value, bildirim_tel: yer().querySelector('#klBt').value, whatsapp: yer().querySelector('#klWa').value, dugme: yer().querySelector('#klDg').value }); m.textContent = 'Kaydedildi'; m.className = 'fqM o'; }
      catch (z) { m.textContent = z.message; m.className = 'fqM h'; } b.disabled = false; };
  };

  // ---------- yönlendirme ----------
  const sekme = () => S.querySelectorAll('#klSek [data-t]').forEach((b) => b.classList.toggle('on', b.dataset.t === SEK));
  S.querySelectorAll('#klSek [data-t]').forEach((b) => { b.onclick = () => { location.hash = b.dataset.t === 'ayarlar' ? '#kiralama-talepleri/ayarlar' : '#kiralama-talepleri'; }; });
  const bak = async () => {
    const h = (location.hash || '').slice(1); if (h !== 'kiralama-talepleri' && !h.startsWith('kiralama-talepleri/')) return;
    const alt = h.split('/')[1] || ''; SEK = alt === 'ayarlar' ? 'ayarlar' : 'talepler'; sekme();
    yer().innerHTML = '<p class="kN">Yükleniyor…</p>';
    try {
      if (alt === 'ayarlar') { AY = await sipApi('/apps/rental'); ayarCiz(AY); return; }
      await listeAl();
      if (alt) { const x = await sipApi('/rental-requests/' + encodeURIComponent(alt)); detayCiz(x); } else listeCiz();
    } catch (z) { yer().innerHTML = hataK(z.message); const b = yer().querySelector('[data-yeniden]'); if (b) b.onclick = bak; }
  };
  addEventListener('hashchange', bak); bak();
  if (!(location.hash || '').startsWith('#kiralama-talepleri')) setTimeout(() => { const a = document.querySelector('#nav a[data-v="kiralama-talepleri"]'); if (a && a.style.display !== 'none') listeAl().catch(() => {}); }, 2500); // menü rozeti (uygulama açıkken)
})();
