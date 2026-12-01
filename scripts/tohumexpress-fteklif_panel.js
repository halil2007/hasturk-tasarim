// FTEKLIF_PANEL: Siparişler › Fiyat teklifleri (liste, detay: kalem bazında fiyat, KDV, geçerlilik, gönder, yazdır/PDF, ödeme linki, zaman çizelgesi; ayarlar)
(function () {
  const S = document.getElementById('v-fiyat-teklifleri'); if (!S) return;
  if (typeof BASLIK === 'object') BASLIK['fiyat-teklifleri'] = 'Fiyat teklifleri';
  const DUR = { yeni: ['Yeni', 'y'], hazirlaniyor: ['Hazırlanıyor', 'h'], gonderildi: ['Gönderildi', 'g'], kabul: ['Kabul edildi', 'k'], ret: ['Reddedildi', 'r'], suresi_doldu: ['Süresi doldu', 'r'] };
  const e = (x) => (typeof esc === 'function' ? esc(x) : String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
  const tl = (n) => (+n || 0).toLocaleString('tr-TR', { style: 'currency', currency: 'TRY' });
  const tar = (t, saat) => { try { return new Date(t).toLocaleString('tr-TR', saat ? { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' } : { day: '2-digit', month: 'short', year: 'numeric' }); } catch (x) { return ''; } };
  const sayi = (x) => { const v = parseFloat(String(x ?? '').replace(/\s/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')); return Number.isFinite(v) ? v : 0; };
  const yuv = (n) => Math.round((+n || 0) * 100) / 100;
  const roz = (d, odendi) => `<span class="fqR ${(DUR[d] || ['', ''])[1]}">${e((DUR[d] || [d])[0])}</span>${odendi ? ' <span class="fqR k">Ödendi</span>' : ''}`;
  const api = (y, m, b) => sipApi(y, m, b);
  let L = [], SAY = {}, FIL = '', ARA = '', X = null, FORM = '/teklif-iste', POS = false;
  const yer = () => S.querySelector('#fqYer');
  const mesaj = (id, t, h) => { const m = S.querySelector('#' + id); if (m) { m.textContent = t || ''; m.className = 'fqM' + (h ? ' h' : t ? ' o' : ''); } };
  const nb = () => { const b = document.getElementById('fqNb'); if (b) { const n = SAY.yeni || 0; b.textContent = n; b.hidden = !n; } };
  let LT = 0; // liste önbelleği zamanı (gereksiz istekleri önler)
  const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
  const listeAl = async () => { let r = await fetch('/api/v1/quotes', { credentials: 'same-origin' }); if (r.status === 429) { await bekle(1500); r = await fetch('/api/v1/quotes', { credentials: 'same-origin' }); } const d = await r.json().catch(() => ({})); if (!r.ok || d.hata) throw new Error(r.status === 429 ? 'Kısa sürede çok fazla işlem yapıldı. Birkaç saniye sonra yeniden deneyin.' : (d.hata || 'Liste okunamadı')); L = d.data || []; SAY = d.say || {}; FORM = d.form || FORM; POS = !!d.pos; LT = Date.now(); nb(); return d; };
  const hataK = (m, geri) => `<div class="card fqHata" role="alert"><b>Bilgiler yüklenemedi</b><p>${e(m || 'Bağlantı sorunu oluştu.')}</p><div class="fqAyD"><button type="button" class="btn pri" data-yeniden>Tekrar dene</button>${geri ? '<a class="btn" href="#fiyat-teklifleri">← Fiyat teklifleri</a>' : ''}</div></div>`;
  const hataGoster = (m, geri) => { yer().innerHTML = hataK(m, geri); const b = yer().querySelector('[data-yeniden]'); if (b) b.onclick = () => { LT = 0; bak(); }; };

  // ---------- Liste ----------
  async function liste() {
    if (LT && Date.now() - LT < 15000) { listeCiz(); return; } // 15 sn içinde yeniden istek atma
    yer().innerHTML = '<p class="fqBos">Yükleniyor…</p>';
    try { await listeAl(); listeCiz(); }
    catch (x) { hataGoster(x.message); }
  }
  function listeCiz() {
    const top = L.length, sek = [['', 'Tümü', top], ...Object.keys(DUR).map((k) => [k, DUR[k][0], SAY[k] || 0])];
    const q = ARA.toLocaleLowerCase('tr'), G = L.filter((x) => (!FIL || x.durum === FIL) && (!q || (x.no + ' ' + (x.musteri.ad || '') + ' ' + (x.musteri.firma || '') + ' ' + (x.musteri.eposta || '') + ' ' + x.ozet).toLocaleLowerCase('tr').includes(q)));
    yer().innerHTML = `<div class="fqSek" role="tablist">${sek.map(([k, a, n]) => `<button type="button" role="tab" data-fil="${k}" class="${FIL === k ? 'on' : ''}" aria-selected="${FIL === k}">${e(a)} <b>${n}</b></button>`).join('')}</div>
    <div class="card fqLk"><div class="fqAra"><input id="fqAra" class="kIn" placeholder="Teklif no, müşteri, firma ya da ürün ara" value="${e(ARA)}" aria-label="Ara"></div>
    ${G.length ? `<div class="fqTw"><table class="fqT"><thead><tr><th>No</th><th>Tarih</th><th>Müşteri</th><th>Kalemler</th><th class="s">Tutar</th><th>Durum</th><th>Geçerlilik</th></tr></thead><tbody>${G.map((x) => `<tr data-no="${x.no}" tabindex="0"><td class="no">#${x.no}${x.eski ? ' <small class="fqEs" title="Eski Baskı teklif kutusundan aktarıldı">Aktarılan</small>' : ''}</td><td>${tar(x.t)}</td><td><b>${e(x.musteri.firma || x.musteri.ad || '—')}</b>${x.musteri.firma && x.musteri.ad ? `<small>${e(x.musteri.ad)}</small>` : ''}</td><td>${e(x.ozet || '—')}${x.kalem > 2 ? ` <small>+${x.kalem - 2} kalem</small>` : ''}${x.dosya ? ` <small>📎 ${x.dosya}</small>` : ''}</td><td class="s">${x.fiyatli ? tl(x.genel) : '<span class="fqSil">Fiyat bekliyor</span>'}</td><td>${roz(x.durum, x.odendi)}</td><td>${x.gecerlilik ? '<span class="fqGl">Geçerlilik: </span>' + tar(x.gecerlilik) : '<span class="fqGy">—</span>'}</td></tr>`).join('')}</tbody></table></div>`
      : `<div class="fqBosK"><b>${L.length ? 'Bu filtrede teklif yok' : 'Henüz teklif isteği yok'}</b><p>Müşteriler <a href="${e(FORM)}" target="_blank" rel="noopener">teklif formundan</a> çok kalemli istek gönderdiğinde burada listelenir. Telefonla gelen işler için “+ Yeni teklif” ile kendiniz oluşturabilirsiniz.</p></div>`}</div>`;
    yer().querySelectorAll('[data-fil]').forEach((b) => (b.onclick = () => { FIL = b.dataset.fil; listeCiz(); }));
    const a = yer().querySelector('#fqAra'); a.oninput = () => { ARA = a.value; const p = a.selectionStart; listeCiz(); const b = yer().querySelector('#fqAra'); b.focus(); b.setSelectionRange(p, p); };
    yer().querySelectorAll('tr[data-no]').forEach((r) => { const ac = () => { location.hash = '#fiyat-teklifleri/' + r.dataset.no; }; r.onclick = ac; r.onkeydown = (ev) => { if (ev.key === 'Enter') ac(); }; });
  }
  function yeniForm() {
    const k = S.querySelector('#fqYeni'); k.hidden = !k.hidden; if (!k.hidden) k.querySelector('input').focus();
  }

  // ---------- Detay ----------
  const kilitli = () => X && X.durum === 'kabul';
  function hesap(x) {
    const K = x.kalemler.map((k) => ({ ...k, tutar: yuv(sayi(k.fiyat) * Math.max(0, sayi(k.adet))) })), ara = yuv(K.reduce((t, k) => t + k.tutar, 0)), ind = Math.min(ara, Math.max(0, yuv(sayi(x.teklif.indirim)))), o = ara > 0 ? 1 - ind / ara : 1;
    const kdv = yuv(K.reduce((t, k) => t + k.tutar * o * (Math.max(0, Math.min(100, sayi(k.kdv))) / 100), 0)), kargo = Math.max(0, yuv(sayi(x.teklif.kargo)));
    return { K, ara, ind, kdv, kargo, genel: yuv(ara - ind + kdv + kargo) };
  }
  async function detay(no) {
    yer().innerHTML = '<p class="fqBos">Yükleniyor…</p>';
    try { X = await api('/quotes/' + no, 'GET'); detayCiz(); } catch (x) { hataGoster(x.message, 1); }
  }
  function topla() { // formdan X'e
    const R = [...yer().querySelectorAll('.fqKr')]; X.kalemler = R.map((r) => { const o = { id: r.dataset.id }; r.querySelectorAll('[data-k]').forEach((i) => { o[i.dataset.k] = i.value; }); return o; });
    const g = (id) => { const i = yer().querySelector('#' + id); return i ? i.value : ''; };
    X.teklif = { ...(X.teklif || {}), indirim: g('fqInd'), kargo: g('fqKar'), gecerlilik: g('fqGec') || null, not: g('fqNot'), sartlar: g('fqSar') };
  }
  function toplamCiz() { const H = hesap(X); yer().querySelectorAll('.fqKr').forEach((r, i) => { const t = r.querySelector('.fqTu'); if (t) t.textContent = tl(H.K[i] ? H.K[i].tutar : 0); });
    const z = yer().querySelector('#fqTop'); if (z) z.innerHTML = `<div><span>Ara toplam (KDV hariç)</span><b>${tl(H.ara)}</b></div>${H.ind ? `<div><span>İndirim</span><b>−${tl(H.ind)}</b></div>` : ''}<div><span>KDV</span><b>${tl(H.kdv)}</b></div>${H.kargo ? `<div><span>Kargo</span><b>${tl(H.kargo)}</b></div>` : ''}<div class="g"><span>Genel toplam</span><b>${tl(H.genel)}</b></div>`; }
  const kalemSatir = (k, kl) => `<div class="fqKr" data-id="${e(k.id || '')}"><div class="fqKa"><label class="f">Kalem<input class="kIn" data-k="ad" value="${e(k.ad)}" maxlength="160" ${kl}></label><label class="f">Ölçü<input class="kIn" data-k="olcu" value="${e(k.olcu || '')}" maxlength="80" placeholder="—" ${kl}></label></div>
    <label class="f fqSec">Seçimler / malzeme<input class="kIn" data-k="secim" value="${e(k.secim || '')}" maxlength="500" placeholder="Ör. ölçü, malzeme, renk" ${kl}></label>
    <div class="fqKb"><label class="f">Adet<input class="kIn" data-k="adet" value="${e(k.adet)}" inputmode="decimal" ${kl}></label><label class="f">Birim<input class="kIn" data-k="birim" value="${e(k.birim || 'adet')}" maxlength="20" ${kl}></label><label class="f">Birim fiyat (KDV hariç)<input class="kIn" data-k="fiyat" value="${k.fiyat == null ? '' : e(String(k.fiyat).replace('.', ','))}" inputmode="decimal" placeholder="0,00" ${kl}></label><label class="f">KDV %<input class="kIn" data-k="kdv" value="${e(k.kdv ?? 20)}" inputmode="decimal" ${kl}></label><div class="fqTuK"><small>Tutar</small><b class="fqTu">—</b></div>${kl ? '' : '<button type="button" class="fqX" title="Kalemi kaldır" aria-label="Kalemi kaldır">×</button>'}</div>
    <input type="hidden" data-k="aciklama" value="${e(k.aciklama || '')}"><input type="hidden" data-k="slug" value="${e(k.slug || '')}">${k.aciklama ? `<p class="fqKn">Müşteri notu: ${e(k.aciklama)}</p>` : ''}</div>`;
  function detayCiz() {
    const x = X, T = x.teklif || {}, m = x.musteri || {}, d = x.durum_gor, kl = kilitli() ? 'disabled' : '';
    yer().innerHTML = `<div class="fqDB"><a href="#fiyat-teklifleri" class="fqGeri">← Fiyat teklifleri</a><div class="fqDT"><h2>Teklif #${x.no}</h2>${roz(d, x.odendi)}<small>${tar(x.t, 1)} · ${x.kaynak && x.kaynak.tur === 'panel' ? 'Panelden' : x.eski ? 'Baskı formu (eski)' : 'Teklif formu'}</small></div>
      <div class="fqDA">${['gonderildi', 'kabul', 'ret', 'suresi_doldu'].includes(d) ? `<a class="btn" href="${e(x.url)}/yazdir" target="_blank" rel="noopener">Yazdır / PDF</a>` : ''}<button type="button" class="btn" id="fqKop">Müşteri bağlantısını kopyala</button></div></div>
    <div class="fqIz"><div>
     <div class="card"><div class="fqKH"><h3>Kalemler ve fiyat</h3>${kl ? '<small>Onaylanan teklif değiştirilemez</small>' : '<small>Birim fiyatlar KDV hariç girilir</small>'}</div><div id="fqKL">${x.kalemler.map((k) => kalemSatir(k, kl)).join('')}</div>${kl ? '' : '<button type="button" class="fqEk" id="fqKE">+ Kalem ekle</button>'}
      <div class="fqAlt"><div class="fqAy"><label class="f">İndirim (₺)<input class="kIn" id="fqInd" value="${e(String(T.indirim || '').replace('.', ','))}" inputmode="decimal" placeholder="0" ${kl}></label><label class="f">Kargo (₺, KDV dahil)<input class="kIn" id="fqKar" value="${e(String(T.kargo || '').replace('.', ','))}" inputmode="decimal" placeholder="0" ${kl}></label></div><div class="fqTop" id="fqTop"></div></div></div>
     <div class="card"><h3>Teklif bilgileri</h3><div class="two"><label class="f">Geçerlilik tarihi<input type="date" class="kIn" id="fqGec" value="${e(T.gecerlilik || '')}" ${kl}><small class="kN">Boşsa gönderirken ayarlardaki gün sayısıyla dolar</small></label><div></div></div>
      <label class="f">Müşteriye not <small class="kN">(teklifte ve e-postada görünür)</small><textarea class="kIn fqTa" id="fqNot" maxlength="2000" rows="3" ${kl}>${e(T.not || '')}</textarea></label>
      <label class="f">Teklif şartları<textarea class="kIn fqTa" id="fqSar" maxlength="1500" rows="3" ${kl}>${e(T.sartlar || '')}</textarea></label></div>
     ${x.aciklama || x.istenen ? `<div class="card"><h3>Müşterinin isteği</h3>${x.istenen ? `<p class="fqP"><b>İstenen teslim:</b> ${tar(x.istenen)}</p>` : ''}${x.aciklama ? `<div class="fqNotK">${e(x.aciklama)}</div>` : ''}</div>` : ''}
    </div><aside>
     <div class="card fqIs"><h3>İşlemler</h3>
      ${kl ? '' : `<button type="button" class="btn" id="fqKay">Kaydet</button><label class="fqCb"><input type="checkbox" id="fqEp" ${m.eposta ? 'checked' : 'disabled'}> Müşteriye e-postayla gönder</label><button type="button" class="btn pri" id="fqGon">${d === 'gonderildi' || d === 'suresi_doldu' ? 'Güncelle ve yeniden gönder' : 'Kaydet ve müşteriye gönder'}</button>`}
      ${d === 'kabul' ? (x.tahsilat && x.tahsilat.url ? `<div class="fqOd"><small>Ödeme linki${x.odendi ? ' · ödendi' : ''}</small><div class="fqOdS"><input class="kIn" readonly value="${e(x.tahsilat.url)}"><button type="button" class="btn" id="fqOdK">Kopyala</button></div></div>` : `<button type="button" class="btn pri" id="fqOdO" ${x.pos ? '' : 'disabled'}>Ödeme linki oluştur</button>${x.pos ? '' : '<small class="kN">Kartla ödeme kapalı (Ayarlar › Ödeme)</small>'}`) : ''}
      <div class="fqIk">${!kl && d !== 'hazirlaniyor' && d !== 'gonderildi' ? '<button type="button" class="btn" data-dur="hazirlaniyor">Hazırlanıyor</button>' : ''}${!kl && d !== 'ret' ? '<button type="button" class="btn" data-dur="ret">Reddet</button>' : ''}<button type="button" class="btn fqSilD" id="fqSil">Sil</button></div>
      <p class="fqM" id="fqDM" role="status"></p></div>
     <div class="card"><h3>Müşteri</h3><div class="fqMu">
      <label class="f">Ad soyad<input class="kIn" data-m="ad" value="${e(m.ad || '')}" maxlength="120"></label><label class="f">Firma<input class="kIn" data-m="firma" value="${e(m.firma || '')}" maxlength="120"></label>
      <label class="f">E-posta<input class="kIn" data-m="eposta" value="${e(m.eposta || '')}" maxlength="160"></label><label class="f">Telefon<input class="kIn" data-m="tel" value="${e(m.tel || '')}" maxlength="20"></label>
      <label class="f">Vergi dairesi<input class="kIn" data-m="vd" value="${e(m.vd || '')}" maxlength="80"></label><label class="f">Vergi / T.C. no<input class="kIn" data-m="vkn" value="${e(m.vkn || '')}" maxlength="11"></label></div>
      <div class="fqMB">${m.tel ? `<a class="btn" href="tel:${e(m.tel)}">Ara</a><a class="btn" href="https://wa.me/90${e(String(m.tel).replace(/\D/g, '').replace(/^90/, '').replace(/^0/, ''))}" target="_blank" rel="noopener">WhatsApp</a>` : ''}${m.eposta ? `<a class="btn" href="mailto:${e(m.eposta)}">E-posta</a>` : ''}</div></div>
     <div class="card"><h3>Dosyalar</h3>${(x.dosyalar || []).length ? `<ul class="fqDL">${x.dosyalar.map((f) => `<li><a href="/api/v1/quotes/${x.no}/files/${f.n}" download>${e(f.ad)}</a><small>${f.boyut ? (f.boyut / 1048576).toFixed(1) + ' MB' : ''}</small></li>`).join('')}</ul>` : '<p class="fqBos">Dosya eklenmemiş.</p>'}</div>
     <div class="card"><h3>Zaman çizelgesi</h3><div class="fqNE"><input class="kIn" id="fqNi" maxlength="1000" placeholder="İç not ekleyin (müşteri görmez)"><button type="button" class="btn" id="fqNk">Ekle</button></div>
      <ol class="fqZ">${(x.olaylar || []).map((o) => `<li class="${e(o.tur)}"><time>${tar(o.t, 1)}</time><span>${e(o.m)}</span>${o.kim ? `<small>${e(o.kim)}</small>` : ''}</li>`).join('')}</ol></div>
    </aside></div>`;
    toplamCiz();
    const Y = yer();
    Y.querySelector('#fqKL').addEventListener('input', () => { topla(); toplamCiz(); }); ['#fqInd', '#fqKar'].forEach((s) => { const i = Y.querySelector(s); if (i) i.oninput = () => { topla(); toplamCiz(); }; });
    Y.querySelector('#fqKL').addEventListener('click', (ev) => { const b = ev.target.closest('.fqX'); if (!b) return; topla(); if (X.kalemler.length < 2) { mesaj('fqDM', 'En az bir kalem kalmalı.', 1); return; } b.closest('.fqKr').remove(); topla(); toplamCiz(); });
    const ke = Y.querySelector('#fqKE'); if (ke) ke.onclick = () => { topla(); X.kalemler.push({ ad: '', adet: 1, birim: 'adet', fiyat: null, kdv: (X.kalemler[0] || {}).kdv ?? 20 }); const kb = Y.querySelector('#fqKL'); kb.insertAdjacentHTML('beforeend', kalemSatir(X.kalemler[X.kalemler.length - 1], '')); toplamCiz(); kb.lastElementChild.querySelector('input').focus(); };
    const govde = () => { topla(); const mu = {}; Y.querySelectorAll('[data-m]').forEach((i) => { mu[i.dataset.m] = i.value; }); return kilitli() ? { musteri: mu } : { kalemler: X.kalemler, teklif: X.teklif, musteri: mu, kaydet_olay: true }; };
    const kaydet = async () => { X = await api('/quotes/' + X.no, 'PUT', govde()); };
    const kb = Y.querySelector('#fqKay'); if (kb) kb.onclick = async () => { kb.disabled = true; try { await kaydet(); detayCiz(); mesaj('fqDM', '✓ Kaydedildi'); } catch (x) { mesaj('fqDM', x.message, 1); kb.disabled = false; } };
    const gb = Y.querySelector('#fqGon'); if (gb) { let iki = 0; gb.onclick = async () => { if (!iki) { iki = 1; const ep = Y.querySelector('#fqEp').checked; gb.textContent = ep ? 'Onayla: e-postayla gönder' : 'Onayla: bağlantıyı hazırla'; gb.classList.add('fqOnay'); setTimeout(() => { if (iki === 1) { iki = 0; gb.textContent = 'Kaydet ve müşteriye gönder'; gb.classList.remove('fqOnay'); } }, 6000); return; }
      iki = 2; gb.disabled = true; try { await kaydet(); const r = await api('/quotes/' + X.no + '/send', 'POST', { eposta: Y.querySelector('#fqEp').checked }); X = r; detayCiz(); mesaj('fqDM', r.uyari || '✓ Teklif gönderildi', !!r.uyari); liste0(); } catch (x) { mesaj('fqDM', x.message, 1); gb.disabled = false; iki = 0; gb.textContent = 'Kaydet ve müşteriye gönder'; gb.classList.remove('fqOnay'); } }; }
    Y.querySelectorAll('[data-dur]').forEach((b) => { let iki = 0; b.onclick = async () => { if (b.dataset.dur === 'ret' && !iki) { iki = 1; b.textContent = 'Onayla: reddet'; return; } b.disabled = true; try { X = await api('/quotes/' + X.no, 'PUT', { ...govde(), durum: b.dataset.dur, kaydet_olay: false }); detayCiz(); mesaj('fqDM', '✓ Durum güncellendi'); liste0(); } catch (x) { mesaj('fqDM', x.message, 1); b.disabled = false; } }; });
    { const s = Y.querySelector('#fqSil'); let iki = 0; s.onclick = async () => { if (!iki) { iki = 1; s.textContent = 'Onayla: kalıcı olarak sil'; return; } s.disabled = true; try { await api('/quotes/' + X.no, 'DELETE'); location.hash = '#fiyat-teklifleri'; } catch (x) { mesaj('fqDM', x.message, 1); s.disabled = false; } }; }
    const kop = (t, ok) => { (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => mesaj('fqDM', ok)).catch(() => mesaj('fqDM', t)); };
    Y.querySelector('#fqKop').onclick = () => kop(X.url, '✓ Müşteri bağlantısı kopyalandı');
    const ok2 = Y.querySelector('#fqOdK'); if (ok2) ok2.onclick = () => kop(X.tahsilat.url, '✓ Ödeme linki kopyalandı');
    const oo = Y.querySelector('#fqOdO'); if (oo) oo.onclick = async () => { oo.disabled = true; try { X = await api('/quotes/' + X.no + '/payment-link', 'POST', {}); detayCiz(); mesaj('fqDM', '✓ Ödeme linki oluşturuldu'); } catch (x) { mesaj('fqDM', x.message, 1); oo.disabled = false; } };
    const nk = Y.querySelector('#fqNk'), ni = Y.querySelector('#fqNi'); nk.onclick = async () => { if (!ni.value.trim()) return; nk.disabled = true; try { X = await api('/quotes/' + X.no + '/note', 'POST', { not: ni.value }); detayCiz(); } catch (x) { mesaj('fqDM', x.message, 1); nk.disabled = false; } }; ni.onkeydown = (ev) => { if (ev.key === 'Enter') nk.click(); };
  }
  const liste0 = () => { LT = 0; return listeAl().catch(() => {}); }; // değişiklikten sonra listeyi tazele (rozet sayısı)

  // ---------- Ayarlar ----------
  async function ayarlar() {
    yer().innerHTML = '<p class="fqBos">Yükleniyor…</p>'; let A;
    try { A = await api('/quotes/settings', 'GET'); } catch (x) { hataGoster(x.message, 1); return; }
    yer().innerHTML = `<div class="fqDB"><a href="#fiyat-teklifleri" class="fqGeri">← Fiyat teklifleri</a><div class="fqDT"><h2>Teklif ayarları</h2></div></div>
    <div class="card fqAyK"><label class="f">Teklif formu<select class="kIn" id="fqAk"><option value="1" ${A.aktif ? 'selected' : ''}>Açık: /teklif-iste sayfası müşterilere açık</option><option value="0" ${A.aktif ? '' : 'selected'}>Kapalı</option></select></label>
     <label class="f">Form başlığı<input class="kIn" id="fqAb" maxlength="80" value="${e(A.baslik)}"></label><label class="f">Form açıklaması<textarea class="kIn fqTa" id="fqAm" maxlength="400" rows="3">${e(A.metin)}</textarea></label>
     <div class="fqUc"><label class="f">Varsayılan geçerlilik (gün)<input class="kIn" id="fqAg" inputmode="numeric" value="${e(A.gecerlilik_gun)}"></label><label class="f">Varsayılan KDV (%)<input class="kIn" id="fqAv" inputmode="decimal" value="${e(A.kdv)}"></label><label class="f">Dosya başına en çok (MB)<input class="kIn" id="fqAd" inputmode="numeric" value="${e(A.dosya_mb)}"></label></div>
     <label class="f">Varsayılan teklif şartları<textarea class="kIn fqTa" id="fqAs" maxlength="1500" rows="4">${e(A.sartlar)}</textarea></label>
     <div class="fqAyD"><button type="button" class="btn pri" id="fqAK">Kaydet</button><a class="btn" href="${e(FORM)}" target="_blank" rel="noopener">Formu aç ↗</a><span class="fqM" id="fqAM" role="status"></span></div></div>`;
    yer().querySelector('#fqAK').onclick = async () => { const g = (i) => yer().querySelector('#' + i).value; try { await api('/quotes/settings', 'PUT', { aktif: g('fqAk') === '1', baslik: g('fqAb'), metin: g('fqAm'), gecerlilik_gun: g('fqAg'), kdv: g('fqAv'), dosya_mb: g('fqAd'), sartlar: g('fqAs') }); mesaj('fqAM', '✓ Kaydedildi'); } catch (x) { mesaj('fqAM', x.message, 1); } };
  }

  // ---------- Yönlendirme ----------
  function bak() {
    const h = (location.hash || '').slice(1); if (h.split('/')[0] !== 'fiyat-teklifleri') return; const alt = h.split('/')[1] || '';
    { const t = document.getElementById('pTitle'); if (t) t.textContent = 'Fiyat teklifleri'; }
    S.querySelector('#fqUst').hidden = !!alt;
    if (alt === 'ayarlar') ayarlar(); else if (/^\d+$/.test(alt)) detay(alt); else { X = null; liste(); }
  }
  S.querySelector('#fqYB').onclick = yeniForm; S.querySelector('#fqYV').onclick = () => { S.querySelector('#fqYeni').hidden = true; };
  S.querySelector('#fqYO').onclick = async () => { const g = (i) => S.querySelector('#' + i).value; try { const r = await api('/quotes', 'POST', { ad: g('fqYa'), firma: g('fqYf'), eposta: g('fqYe'), tel: g('fqYt'), kalem: g('fqYk'), aciklama: '' }); S.querySelector('#fqYeni').hidden = true; S.querySelectorAll('#fqYeni input').forEach((i) => { i.value = ''; }); location.hash = '#fiyat-teklifleri/' + r.no; } catch (x) { mesaj('fqYM', x.message, 1); } };
  S.querySelector('#fqFA').onclick = () => window.open(FORM, '_blank', 'noopener');
  addEventListener('hashchange', bak); bak(); if (!(location.hash || '').startsWith('#fiyat-teklifleri')) listeAl().catch(() => {}); // menü rozeti için tek istek
})();
