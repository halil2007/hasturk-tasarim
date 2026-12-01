# Ayarlar › Ödeme sayfası ve müşteri (ODEMEAYAR_PANEL): ödeme sayfasında hangi alanların görüneceği / zorunlu olacağı ve müşteri ayarları.
# Satır satır: solda simge + başlık + açıklama, sağda seçim; gerekirse altında küçük önizleme kartları. Veri: GET/PUT /settings/checkout.
# Sipariş detayında (ayar açıkken) "Mağaza puanı olarak iade et" kartı: POST /settings/checkout/refund-credit.
import sys
P = sys.argv[1] if len(sys.argv) > 1 else '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'ODEMEAYAR_PANEL' in s:
    print('zaten'); raise SystemExit
CSS = """<style>/* ODEMEAYAR_PANEL */
.oaB{display:grid;gap:18px;max-width:1100px}.oaB>.card{padding:0;overflow:hidden}.oaB h3.oaH{margin:0;padding:16px 20px;border-bottom:1px solid var(--line);font-size:16px}
.oaR{display:grid;grid-template-columns:minmax(0,1fr) minmax(220px,320px);gap:10px 20px;padding:16px 20px;border-bottom:1px solid var(--line);align-items:start}.oaR:last-child{border-bottom:0}
.oaR .l{display:flex;gap:12px;align-items:flex-start;min-width:0}.oaR .ik{width:36px;height:36px;border-radius:10px;background:#eef2ff;color:#3730a3;display:grid;place-items:center;flex:none}.oaR .ik svg{width:18px;height:18px}
.oaR b{display:block;font-size:14.5px}.oaR small{display:block;color:var(--muted);font-size:13px;line-height:1.45;margin-top:2px}
.oaR select,.oaR input[type=text],.oaR input[type=number]{width:100%;height:40px;border:1px solid var(--line);border-radius:10px;padding:0 10px;font:inherit;background:#fff;box-sizing:border-box}
.oaR .r{display:grid;gap:8px}.oaR .bilgi{font-size:13.5px;color:#166534;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:10px;padding:9px 12px}
.oaAlt{grid-column:1/-1;display:grid;gap:8px;padding-left:48px}.oaAlt .ik2{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:8px}.oaAlt label{display:grid;gap:4px;font-size:12.5px;font-weight:600}
.oaK{display:flex;gap:10px;flex-wrap:wrap}.oaK button{border:1.5px solid var(--line);background:#fff;border-radius:12px;padding:10px;width:170px;cursor:pointer;font:inherit;text-align:left;display:grid;gap:8px;position:relative}
.oaK button.on{border-color:#1d4ed8;box-shadow:0 0 0 3px rgba(29,78,216,.12)}.oaK button.on::after{content:'✓';position:absolute;top:8px;right:8px;width:18px;height:18px;border-radius:50%;background:#1d4ed8;color:#fff;font-size:11px;display:grid;place-items:center}
.oaK b{font-size:13px}.oaK .oaMk{height:34px;border:1px solid var(--line);border-radius:8px;background:#f8fafc;display:flex;align-items:center;gap:6px;padding:0 8px;font-size:11.5px;color:#64748b}.oaK .oaMk i{flex:1;height:6px;background:#dbe2ea;border-radius:3px}.oaK .oaMk .cb{width:12px;height:12px;border:1.5px solid #94a3b8;border-radius:3px;flex:none}.oaK .oaMk .cb.v{background:#1d4ed8;border-color:#1d4ed8}
.oaUy{font-size:12.5px;color:#92400e;background:#fffbeb;border:1px solid #fde68a;border-radius:8px;padding:7px 10px}
.oaS{position:sticky;bottom:0;display:flex;justify-content:flex-end;gap:10px;align-items:center;padding:12px 0;background:linear-gradient(transparent,var(--bg,#f6f7fb) 30%)}
@media (max-width:760px){.oaR{grid-template-columns:1fr}.oaAlt{padding-left:0}.oaK button{width:calc(50% - 5px)}}
.oaPI{border:1px solid var(--line);border-radius:12px;padding:12px;display:grid;gap:8px}.oaPI .s{display:flex;gap:8px;flex-wrap:wrap}.oaPI input{height:38px;border:1px solid var(--line);border-radius:8px;padding:0 10px;font:inherit;min-width:0;flex:1}
</style></head>"""
s = s.replace('</head>', CSS, 1)
JS = r"""
// ---------- ODEMEAYAR_PANEL: Ayarlar › Ödeme sayfası ve müşteri ----------
(function () {
  const views = document.querySelector('.views'); if (!views || document.getElementById('v-odeme-ayar')) return;
  const SV = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const IK = { kimlik: SV('<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="12" r="2.5"/><path d="M14 10h4M14 14h3"/>'), tel: SV('<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>'), posta: SV('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>'), adres: SV('<path d="M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>'),
    kupon: SV('<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/>'), hediye: SV('<path d="M20 12v9H4v-9M2 7h20v5H2zM12 21V7M12 7c-2-4-6-4-6-1.5S9 7 12 7zM12 7c2-4 6-4 6-1.5S15 7 12 7z"/>'), not: SV('<path d="M4 5h16v11H8l-4 4z"/>'), sozlesme: SV('<path d="M7 3h7l5 5v13H7z"/><path d="m10 14 2 2 4-4"/>'),
    kurumsal: SV('<path d="M3 21V7l9-4 9 4v14"/><path d="M9 21v-5h6v5M8 10h2M14 10h2"/>'), fatura: SV('<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h3"/>'), uye: SV('<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>'), hizli: SV('<circle cx="10" cy="8" r="4"/><path d="M3 21c0-4 3-6 7-6M17 14v6M14 17h6"/>'),
    dogrula: SV('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/><path d="m15 17 2 2 4-4"/>'), iade: SV('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>'), sms: SV('<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>'), bot: SV('<path d="M12 3 4 6v6c0 5 3.4 8.3 8 9 4.6-.7 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/>') };
  const sct = document.createElement('section'); sct.id = 'v-odeme-ayar';
  sct.innerHTML = `<button class="ayGeri" type="button" onclick="location.hash='#ayarlar'">← Tüm ayarlar</button><div class="top"><h1>Ödeme sayfası ve müşteri</h1></div><p class="pzNot">Ödeme sayfasında hangi bilgilerin isteneceğini ve müşteri hesabıyla ilgili kuralları buradan yönetin. Değişiklikler kaydedince bir dakika içinde sitede geçerli olur.</p><div id="oaM" class="kMsj"></div><div class="oaB" id="oaB"><p class="kN">Yükleniyor…</p></div><div class="oaS"><span id="oaM2" class="kMsj"></span><button class="btn pri" type="button" id="oaK">Kaydet</button></div>`;
  views.appendChild(sct); if (typeof BASLIK === 'object') BASLIK['odeme-ayar'] = 'Ödeme sayfası ve müşteri';
  // Ayarlar ana sayfasına kart (Satış, ödeme ve kargo grubu, Ödeme'nin yanına)
  const kart = () => { const od = document.querySelector('#ayAna [data-ay="odeme"]'); if (!od || document.querySelector('#ayAna [data-ay="@odeme-ayar"]')) return !!od; const b = document.createElement('button'); b.type = 'button'; b.className = 'ak'; b.dataset.ay = '@odeme-ayar'; b.innerHTML = `<i>${IK.uye}</i><span><b>Ödeme sayfası ve müşteri</b><span>Ödeme formundaki alanlar, kupon ve hediye paketi, üyelik ve iade kuralları.</span></span>`; od.insertAdjacentElement('afterend', b); return true; };
  if (!kart()) { let n = 0; const iv = setInterval(() => { if (kart() || ++n > 40) clearInterval(iv); }, 250); }
  let A = null;
  const sel = (k, L, v) => `<select data-k="${k}">${L.map(([a, b]) => `<option value="${a}"${String(v) === String(a) ? ' selected' : ''}>${b}</option>`).join('')}</select>`;
  const satir = (ik, bas, ac, sag, alt) => `<div class="oaR"><div class="l"><span class="ik">${IK[ik]}</span><span><b>${bas}</b><small>${ac}</small></span></div><div class="r">${sag}</div>${alt ? `<div class="oaAlt">${alt}</div>` : ''}</div>`;
  const GG = [['1', 'Göster'], ['0', 'Gösterme']], AP = [['1', 'Aktif'], ['0', 'Pasif']];
  const kartlar = (k, v, L) => `<div class="oaK" data-kk="${k}">${L.map(([a, b, mk]) => `<button type="button" data-v="${a}" class="${v === a ? 'on' : ''}"><b>${b}</b><span class="oaMk">${mk}</span></button>`).join('')}</div>`;
  const ciz = () => { const a = A, R = a.adres, H = a.hediye;
    document.getElementById('oaB').innerHTML = `<div class="card"><h3 class="oaH">Adres ve iletişim formu</h3>
      ${satir('kimlik', 'T.C. kimlik numarası', 'Bireysel faturada kimlik numarası alanı. İsteğe bağlıyken boş bırakılırsa faturaya 11111111111 yazılır.', sel('tckn', [['istege', 'İsteğe bağlı göster'], ['zorunlu', 'Zorunlu'], ['gizle', 'Gösterme']], a.tckn))}
      ${satir('tel', 'Cep telefonu (iletişim)', 'İletişim adımındaki telefon. Teslimat adresindeki alıcı telefonu kargo için her zaman istenir; iletişim telefonu boşsa o kullanılır.', sel('tel', [['zorunlu', 'Zorunlu'], ['istege', 'İsteğe bağlı']], a.tel))}
      ${satir('posta', 'Posta kodu', 'Teslimat ve fatura adresinde posta kodu alanı.', sel('posta', [['istege', 'İsteğe bağlı göster'], ['zorunlu', 'Zorunlu'], ['gizle', 'Gösterme']], a.posta))}
      ${satir('adres', 'Açık adres kuralları', 'Açık adres alanında karakter sınırları ve kullanılamayacak karakterler.', sel('adres.aktif', [['0', 'Kural yok'], ['1', 'Kurallar açık']], R.aktif ? '1' : '0'),
        `<div class="ik2" id="oaAdr"${R.aktif ? '' : ' hidden'}><label>En az karakter<input type="number" min="0" max="200" data-k="adres.min" value="${R.min}"></label><label>En çok karakter<input type="number" min="20" max="500" data-k="adres.max" value="${R.max}"></label><label>Emoji<select data-k="adres.emoji"><option value="1"${R.emoji ? ' selected' : ''}>Kullanılamaz</option><option value="0"${R.emoji ? '' : ' selected'}>Serbest</option></select></label><label>Yasak karakterler<input type="text" maxlength="40" data-k="adres.yasak" value="${esc(R.yasak)}" placeholder="ör. #$%"></label></div>`)}</div>
    <div class="card"><h3 class="oaH">Sepet ve ödeme</h3>
      ${satir('kupon', 'İndirim kuponu kutusu', 'Ödeme özetindeki kupon kodu alanı. Mağaza puanı kullanımı bu ayardan etkilenmez.', sel('kupon.goster', GG, a.kupon.goster ? '1' : '0'),
        `<div id="oaKup"${a.kupon.goster ? '' : ' hidden'}>${kartlar('kupon.gorunum', a.kupon.gorunum, [['acik', 'Açık görünüm', '<i style="max-width:70%"></i>🏷'], ['standart', 'Standart görünüm', '<span style="margin:auto;font-weight:700">İndirim kodun var mı? +</span>']])}</div>`)}
      ${satir('hediye', 'Hediye paketi', 'Müşteri kargo adımında “Hediye paketi olsun” seçebilir; isterse pakete not ekler. Siparişte ve e-postada görünür.', sel('hediye.goster', GG, H.goster ? '1' : '0'),
        `<div class="ik2" id="oaHed"${H.goster ? '' : ' hidden'}><label>Ücret (TL, 0 = ücretsiz)<input type="number" min="0" step="0.01" data-k="hediye.ucret" value="${H.ucret}"></label><label>Hediye notu alanı<select data-k="hediye.not"><option value="1"${H.not ? ' selected' : ''}>Göster</option><option value="0"${H.not ? '' : ' selected'}>Gösterme</option></select></label></div>`)}
      ${satir('not', 'Sipariş notu', 'Müşterinin siparişe not ekleyebileceği alan (ör. “kapıcıya bırakılabilir”).', sel('not_alani', GG, a.not_alani ? '1' : '0'))}
      ${satir('sozlesme', 'Mesafeli satış sözleşmesi onay kutusu', 'Ödeme düğmesinin üstündeki sözleşme onay kutusunun nasıl geleceği.', `<span class="kN" style="font-size:13px">Aşağıdan seçin</span>`,
        kartlar('sozlesme', a.sozlesme, [['onaysiz', 'Onaysız gelsin', '<span class="cb"></span><i></i>'], ['onayli', 'Onaylı gelsin', '<span class="cb v"></span><i></i>']]) + `<div class="oaUy" id="oaSzN"${a.sozlesme === 'onayli' ? '' : ' hidden'}>Önceden işaretli onay, tüketici mevzuatı açısından itiraz konusu olabilir.</div>`)}
      ${satir('kurumsal', 'Kurumsal fatura', 'Müşteri şirket adına (unvan, vergi dairesi ve numarası) fatura isteyebilir.', sel('kurumsal', GG, a.kurumsal ? '1' : '0'))}
      ${satir('fatura', 'Farklı fatura adresi', 'Fatura adresi varsayılan olarak teslimat adresidir; açıkken müşteri farklı bir fatura adresi girebilir.', sel('fatura_adresi', GG, a.fatura_adresi ? '1' : '0'))}</div>
    <div class="card"><h3 class="oaH">Üyelik ve müşteri</h3>
      ${satir('uye', 'Üyeliksiz alışveriş', 'Müşteriler üye olmadan sipariş verebilir.', sel('uyeliksiz', AP, a.uyeliksiz ? '1' : '0'), `<div class="oaUy">Kapalıyken müşteriler sipariş vermek için üye olmak zorunda kalır.</div>`)}
      ${satir('hizli', 'Sipariş sonrası hızlı üyelik', 'Sipariş tamamlanınca üye olmayan müşteriye “şifre belirle, hesabını oluştur” önerilir; bilgiler siparişten gelir.', sel('hizli_uyelik', AP, a.hizli_uyelik ? '1' : '0'))}
      ${satir('dogrula', 'E-posta doğrulama', 'Açıkken yeni üyeler e-postalarına gelen bağlantıyı açmadan giriş yapamaz. Doğrulama e-postası her durumda gönderilir.', sel('eposta_dogrulama', [['0', 'Hayır'], ['1', 'Evet']], a.eposta_dogrulama ? '1' : '0'))}
      ${satir('iade', 'İadeyi mağaza puanına yap', 'Açıkken sipariş detayında “Mağaza puanı olarak iade et” seçeneği çıkar; tutar müşterinin puan bakiyesine eklenir. Kartla ödemelerin para iadesi banka sanal POS panelinden yapılır.', sel('iade_puan', AP, a.iade_puan ? '1' : '0'))}
      ${satir('sms', 'SMS ile giriş', 'Müşteriler telefonlarına gelen tek kullanımlık kodla üye olup giriş yapabilir. SMS sağlayıcı: NetGSM.', sel('sms_giris', AP, a.sms_giris ? '1' : '0'), `<small>Kodlar NetGSM hesabınızdan gönderilir. <a href="#ayarlar" onclick="setTimeout(()=>window.ayAc&&ayAc('sms'),50)">SMS ayarları ›</a></small>`)}
      ${satir('bot', 'Kötüye kullanım koruması', 'Sipariş, üyelik, giriş ve form gönderimlerinde IP başına deneme sınırı ve görünmez bot tuzağı.', '<span class="bilgi">Her zaman açık</span>')}</div>`; };
  const oku = () => { const Y = JSON.parse(JSON.stringify(A)); document.querySelectorAll('#oaB [data-k]').forEach((x) => { const [k, k2] = x.dataset.k.split('.'), sayi = x.type === 'number', ikili = x.tagName === 'SELECT' && /^[01]$/.test(x.value) && !['tckn', 'tel', 'posta'].includes(k);
      const v = sayi ? +x.value : ikili ? x.value === '1' : x.value; if (k2) Y[k][k2] = v; else Y[k] = v; });
    document.querySelectorAll('#oaB .oaK').forEach((g) => { const b = g.querySelector('button.on'); if (!b) return; const [k, k2] = g.dataset.kk.split('.'); if (k2) Y[k][k2] = b.dataset.v; else Y[k] = b.dataset.v; }); return Y; };
  document.addEventListener('change', (e) => { const x = e.target.closest('#oaB [data-k]'); if (!x) return; const k = x.dataset.k; const ac = (id, on) => { const el = document.getElementById(id); if (el) el.hidden = !on; };
    if (k === 'adres.aktif') ac('oaAdr', x.value === '1'); if (k === 'kupon.goster') ac('oaKup', x.value === '1'); if (k === 'hediye.goster') ac('oaHed', x.value === '1'); });
  document.addEventListener('click', (e) => { const b = e.target.closest('#oaB .oaK button'); if (!b) return; b.parentElement.querySelectorAll('button').forEach((y) => y.classList.toggle('on', y === b)); if (b.parentElement.dataset.kk === 'sozlesme') { const n = document.getElementById('oaSzN'); if (n) n.hidden = b.dataset.v !== 'onayli'; } });
  const msj = (t, h) => ['oaM', 'oaM2'].forEach((id) => { const m = document.getElementById(id); if (m) m.innerHTML = t ? `<span style="color:${h ? 'var(--red)' : 'var(--g)'}">${esc(t)}</span>` : ''; });
  document.getElementById('oaK').onclick = async () => { if (!A) return; try { A = await sipApi('/settings/checkout', 'PUT', oku()); ciz(); msj('✓ Kaydedildi. Ödeme sayfasında bir dakika içinde geçerli olur.'); } catch (z) { msj(z.message, true); } };
  const yukle = async () => { try { A = await sipApi('/settings/checkout', 'GET'); ciz(); msj(''); } catch (z) { msj(z.message, true); } };
  const ac = () => { if ((location.hash || '').slice(1).split('/')[0] === 'odeme-ayar') yukle(); };
  addEventListener('hashchange', ac); if ((location.hash || '').startsWith('#odeme-ayar')) { try { go(); } catch (e) {} ac(); }
  // Sipariş detayı: mağaza puanı olarak iade (ayar açıkken)
  let IA = null, IAT = 0;
  if (typeof sipDetEk === 'function') { const eski = sipDetEk; sipDetEk = async function (o) { const r = await eski(o); try {
      if (!IA || Date.now() - IAT > 60e3) { IA = await sipApi('/settings/checkout', 'GET'); IAT = Date.now(); } if (!IA.iade_puan) return r;
      const g = o.ham || {}, no = String(g.order_no || o.no || '').replace(/\D/g, ''), ep = (g.customer || {}).email; if (!no || document.getElementById('oaPI')) return r;
      const yer = [...document.querySelectorAll('.od-c h4')].find((h) => /Zaman çizelgesi/.test(h.textContent)); if (!yer) return r;
      yer.parentElement.insertAdjacentHTML('beforebegin', `<div class="od-c" id="oaPI" style="grid-column:1/-1"><h4>Mağaza puanı olarak iade</h4><div class="oaPI">${ep ? `<small class="kN">Tutar ${esc(ep)} adresine bağlı mağaza puanı bakiyesine eklenir; müşteri sonraki siparişinde kullanır. Para iadesi yapılmaz.</small><div class="s"><input id="oaPT" inputmode="decimal" placeholder="Tutar (TL)"><input id="oaPA" maxlength="120" placeholder="Açıklama (isteğe bağlı)"><button class="btn" type="button" id="oaPB">Puan olarak iade et</button></div><span class="kMsj" id="oaPM"></span>` : '<small class="kN">Siparişte e-posta olmadığı için puan iadesi yapılamaz.</small>'}</div></div>`);
      const b = document.getElementById('oaPB'); if (b) b.onclick = async () => { const m = document.getElementById('oaPM'); if (!b.dataset.on) { b.dataset.on = 1; b.textContent = 'Emin misiniz? Tekrar basın'; setTimeout(() => { if (b.isConnected) { delete b.dataset.on; b.textContent = 'Puan olarak iade et'; } }, 4000); return; }
        b.disabled = true; try { const d = await sipApi('/settings/checkout/refund-credit', 'POST', { no, tutar: document.getElementById('oaPT').value, aciklama: document.getElementById('oaPA').value }); m.innerHTML = `<span style="color:var(--g)">✓ ${esc(String(d.tutar))} TL puan olarak iade edildi.</span>`; b.textContent = 'İade edildi'; } catch (z) { b.disabled = false; delete b.dataset.on; b.textContent = 'Puan olarak iade et'; m.innerHTML = `<span style="color:var(--red)">${esc(z.message)}</span>`; } }; } catch (e) {} return r; }; }
})();
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w', encoding='utf-8').write(s); print('odemeayar panel ok')
