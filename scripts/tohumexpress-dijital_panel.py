# Dijital ürün — panel (DIJITAL_PANEL):
#  • Ürün ekle: dördüncü tip "Dijital ürün" (basit ürün olarak oluşturulur, kayıttan sonra teslim ayarı otomatik açılır)
#  • Ürün düzenleyici: "Dijital teslim" bölümü — teslim şekli (dosya / kod-lisans / bağlantı-metin), dosya yükleme, kod listesi, indirme sınırı ve süre
#  • Sipariş detayı: "Dijital teslim" kartı — durum, kodlar (gizli/göster), indirme sayıları, elle teslim, yeniden gönder, bağlantıları yenile (iki adımlı)
# Kullanım: python3 scripts/tohumexpress-dijital_panel.py [dosya]   (argümansız: taslak/tohumexpress-panel.html)
import sys
P = sys.argv[1] if len(sys.argv) > 1 else '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'DIJITAL_PANEL' in s:
    print('zaten'); raise SystemExit
CSS = """<style>/* DIJITAL_PANEL */
.djFs{display:grid;gap:12px}.djFs .djTur{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.djFs .djTur button{border:1.5px solid var(--line);background:#fff;border-radius:12px;padding:12px;text-align:left;font:inherit;cursor:pointer;display:grid;gap:3px}.djFs .djTur button b{font-size:14px}.djFs .djTur button span{font-size:12.5px;color:var(--muted);line-height:1.4}
.djFs .djTur button.on{border-color:#1d4ed8;box-shadow:0 0 0 3px rgba(29,78,216,.12)}
.djDs{display:grid;gap:8px}.djD{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:center;border:1px solid var(--line);border-radius:10px;padding:8px 10px;background:#fff}.djD small{color:var(--muted)}.djD input{height:34px;border:1px solid var(--line);border-radius:8px;padding:0 8px;font:inherit;width:100%;box-sizing:border-box}
.djUp{border:1.5px dashed #94a3b8;border-radius:12px;padding:16px;text-align:center;color:#475569;cursor:pointer;background:#f8fafc}.djUp:hover{border-color:#1d4ed8;color:#1d4ed8}
.djKs{display:flex;gap:8px;flex-wrap:wrap;margin:2px 0}.djKs span{font-family:ui-monospace,monospace;font-size:12.5px;background:#f1f5f9;border-radius:6px;padding:2px 7px}
.djS{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.djS label{display:grid;gap:4px;font-size:13px;font-weight:600}.djS input{height:38px;border:1px solid var(--line);border-radius:8px;padding:0 10px;font:inherit}
.djN{background:#f5f9ff;border:1px solid #dbe7f7;border-radius:10px;padding:10px 12px;font-size:13.5px;color:#1f2a44}
.utK.djK .ik{background:#e0ecff;color:#1d4ed8}
.djC .djI{border:1px solid var(--line);border-radius:12px;padding:12px;margin:8px 0;background:#fff}.djC .djI b{font-size:14.5px}.djC code{display:inline-block;margin:4px 6px 0 0;padding:4px 8px;background:#f7f9f5;border:1px dashed #b9c8b5;border-radius:8px;font-size:13px}
.djC .djA{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}.djC .djR{font-size:12.5px;color:var(--muted)}
@media (max-width:700px){.djFs .djTur,.djS{grid-template-columns:1fr}}
</style></head>"""
s = s.replace('</head>', CSS, 1)
JS = r"""
// ---------- DIJITAL_PANEL ----------
(function () {
  if (typeof urunDuzenle !== 'function') return;
  const TUR = { dosya: ['İndirilebilir dosya', 'PDF, ZIP, e-kitap, ses ya da video dosyası; müşteri süreli bağlantıyla indirir.'], kod: ['Kod / lisans', 'Her satışta listeden bir kod gönderilir; kod sayısı stok olur.'], baglanti: ['Bağlantı ya da metin', 'Teslimde bir bağlantı ve/veya açıklama metni gönderilir (ör. eğitim videosu).'] };
  const IKD = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 10l5 5 5-5M4 21h16"/></svg>';
  const iki = (b, f) => { if (!b.dataset.on) { b.dataset.on = 1; b.dataset.e = b.textContent; b.textContent = 'Emin misiniz? Tekrar basın'; setTimeout(() => { if (b.isConnected && b.dataset.on) { delete b.dataset.on; b.textContent = b.dataset.e; } }, 4000); return; } delete b.dataset.on; f(); };
  const mb = (n) => (n / 1048576).toFixed(1).replace('.', ',') + ' MB';
  const BEKLE = 'teDjBekle';
  const eski = urunDuzenle;
  window.urunDuzenle = urunDuzenle = async function (slug) {
    await eski(slug);
    const w = document.getElementById('ue'); if (!w) return; const $u = (x) => w.querySelector(x);
    // Yeni ürün: dördüncü tip kartı
    const tfs = $u('#utTipFs .utS');
    if (!slug && tfs && !tfs.querySelector('.djK')) {
      tfs.insertAdjacentHTML('beforeend', `<button type="button" class="utK djK" data-djtip="1"><span class="ik">${IKD}</span><b>Dijital ürün</b><span>Dosya, kod ya da bağlantı e-postayla teslim edilir; kargo yok.</span></button>`);
      const dk = tfs.querySelector('.djK');
      tfs.addEventListener('click', (e) => { const b = e.target.closest('.utK'); if (!b) return; const dj = !!b.dataset.djtip; if (dj) { const bs = tfs.querySelector('[data-tip="basit"]'); bs && bs.click(); }
        setTimeout(() => { dk.classList.toggle('on', dj); if (dj) tfs.querySelectorAll('.utK:not(.djK)').forEach((x) => x.classList.remove('on')); const st = $u('#ueS'); if (st) st.closest('label').hidden = dj;
          let n = $u('#djYeniN'); if (dj && !n) { const fs = [...w.querySelectorAll('fieldset')].find((f) => /Fiyat, stok/.test((f.querySelector('legend') || {}).textContent || '')); if (fs) fs.insertAdjacentHTML('beforeend', '<div class="djN" id="djYeniN">Dijital ürün: stok ve kargo gerekmez. Ürünü kaydettikten sonra bu sayfada “Dijital teslim” bölümünden dosya, kod ya da bağlantı ekleyin.</div>'); } else if (!dj && n) n.remove(); }, 0); });
      $u('#ueKaydet') && $u('#ueKaydet').addEventListener('click', () => { if (dk.classList.contains('on')) try { sessionStorage.setItem(BEKLE, JSON.stringify({ ad: ($u('#ueAd') || {}).value || '', t: Date.now() })); } catch (e) {} }, true);
      return; }
    if (!slug) return;
    // Mevcut ürün: Dijital teslim bölümü
    const ic = w.querySelector('.utF') || w.querySelector('.ic'); if (!ic || $u('#djFs')) return;
    let C = null; try { C = await sipApi('/digital/products/' + encodeURIComponent(slug), 'GET'); } catch (e) {}
    try { const B = JSON.parse(sessionStorage.getItem(BEKLE) || 'null'); if (!C && B && Date.now() - B.t < 600e3 && B.ad && B.ad.trim() === (($u('#ueAd') || {}).value || '').trim()) { C = await sipApi('/digital/products/' + encodeURIComponent(slug), 'PUT', { tur: 'dosya' }); sessionStorage.removeItem(BEKLE); } } catch (e) {}
    const vary = !!$u('tr[data-vi]');
    const fs = document.createElement('fieldset'); fs.id = 'djFs'; fs.className = 'djFs';
    const fiyatFs = [...ic.querySelectorAll('fieldset')].find((f) => /Fiyat, stok|Seçenekler: fiyat/.test((f.querySelector('legend') || {}).textContent || ''));
    (fiyatFs || ic.lastElementChild).insertAdjacentElement('afterend', fs);
    let tur = (C && C.tur) || 'dosya';
    const ciz = async () => {
      const ac = !!C; const st = $u('#ueS'); if (st) { const l = st.closest('label'); if (l) l.style.display = ac ? 'none' : ''; }
      if (vary) { fs.innerHTML = '<legend>Dijital teslim</legend><div class="djN">Dijital teslim yalnız basit (seçeneksiz) ürünlerde kullanılabilir.</div>'; return; }
      let ek = '';
      if (ac && tur === 'dosya') ek = `<div class="djDs">${(C.dosyalar || []).map((d) => `<div class="djD" data-id="${esc(d.id)}"><div><b>${esc(d.ad)}</b> <small>${mb(d.boyut)}</small><input data-ac placeholder="Açıklama (isteğe bağlı)" value="${esc(d.aciklama || '')}" maxlength="200"></div><button type="button" class="btn" data-dsil style="color:var(--red)">Sil</button></div>`).join('') || '<small class="kN">Henüz dosya yok.</small>'}</div>
        <label class="djUp"><input type="file" id="djDosya" hidden multiple><b>+ Dosya yükle</b><br><small>ZIP, RAR, PDF, PNG, JPG, HEIC, EPUB, MP3, MP4, Word, Excel vb. · tek dosya en çok 20 MB</small></label><div id="djYuk" class="kN"></div>
        <div class="djS"><label>İndirme sınırı (adet başına)<input id="djSin" inputmode="numeric" value="${C.sinir || 5}"></label><label>Bağlantı süresi (gün)<input id="djGun" inputmode="numeric" value="${C.gun || 30}"></label></div>`;
      if (ac && tur === 'kod') { let K = { sayi: 0, rez: 0, kodlar: [] }; try { K = await sipApi('/digital/products/' + encodeURIComponent(slug) + '/codes', 'GET'); } catch (e) {}
        ek = `<div class="djN"><b>${K.sayi}</b> kod kaldı${K.rez ? ` · ${K.rez} kod ödemesi beklenen siparişlere ayrıldı` : ''} · sitede satılabilir: <b>${Math.max(0, K.sayi - K.rez)}</b>${K.sayi - K.rez <= (C.uyari || 5) ? ' <b style="color:#b42318">· kod azaldı</b>' : ''}</div>${K.kodlar.length ? `<div class="djKs">${K.kodlar.slice(0, 12).map((x) => `<span>${esc(x)}</span>`).join('')}${K.kodlar.length > 12 ? `<span>+${K.kodlar.length - 12}</span>` : ''}</div>` : ''}
        <label class="f">Kod ekle <small>(her satıra bir kod; tekrar edenler eklenmez)</small><textarea id="djKod" rows="4" placeholder="ABCD-1234-EFGH&#10;IJKL-5678-MNOP"></textarea></label>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn pri" id="djKodE">Kodları ekle</button><button type="button" class="btn" id="djKodT" style="color:var(--red)">Tüm kodları sil</button></div>
        <div class="djS"><label>Az kod uyarısı (adet)<input id="djUy" inputmode="numeric" value="${C.uyari ?? 5}"></label></div>`; }
      if (ac && tur === 'baglanti') ek = `<label class="f">Bağlantı <small>(https://…; isteğe bağlı)</small><input id="djBag" value="${esc(C.baglanti || '')}" maxlength="500" placeholder="https://"></label><label class="f">Teslim metni <small>(müşteriye e-postada ve Hesabım’da gösterilir)</small><textarea id="djMet" rows="4" maxlength="4000">${esc(C.metin || '')}</textarea></label>`;
      fs.innerHTML = `<legend>Dijital teslim</legend><label class="kSw" style="margin:0"><input type="checkbox" id="djAc"${ac ? ' checked' : ''}><span class="kT"></span><span><b>Bu ürün dijital</b><small>Kargo ve teslimat adresi istenmez; ödeme onaylanınca e-postayla teslim edilir. Müşteri ödeme sayfasında cayma hakkı onayını ayrıca işaretler.</small></span></label>
        ${ac ? `<div class="djTur">${Object.entries(TUR).map(([k, [a, b]]) => `<button type="button" data-tur="${k}" class="${k === tur ? 'on' : ''}"><b>${a}</b><span>${b}</span></button>`).join('')}</div>${ek}<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><button type="button" class="btn pri" id="djK">Teslim ayarını kaydet</button><span id="djM" class="kMsj"></span></div>` : ''}`;
    };
    const msj = (t, h) => { const m = fs.querySelector('#djM') || fs.querySelector('#djYuk'); if (m) m.innerHTML = t ? `<span style="color:${h ? 'var(--red)' : 'var(--g)'}">${esc(t)}</span>` : ''; };
    const kaydet = async () => { const g = (x) => (fs.querySelector(x) || {}).value; const b = { tur, sinir: g('#djSin'), gun: g('#djGun'), uyari: g('#djUy'), baglanti: g('#djBag') ?? (C && C.baglanti) ?? '', metin: g('#djMet') ?? (C && C.metin) ?? '', dosya_aciklama: [...fs.querySelectorAll('.djD')].map((r) => ({ id: r.dataset.id, aciklama: r.querySelector('[data-ac]').value })) };
      C = await sipApi('/digital/products/' + encodeURIComponent(slug), 'PUT', b); await ciz(); msj('✓ Kaydedildi.'); };
    fs.addEventListener('change', async (e) => {
      if (e.target.id === 'djAc') { if (e.target.checked) { try { C = await sipApi('/digital/products/' + encodeURIComponent(slug), 'PUT', { tur: 'dosya' }); tur = 'dosya'; } catch (z) { e.target.checked = false; return; } await ciz(); }
        else { e.target.checked = true; const lb = e.target.closest('label').querySelector('b'); if (!lb.dataset.on) { lb.dataset.on = 1; lb.textContent = 'Dijital teslimi kaldırmak için tekrar tıklayın (dosyalar silinir)'; setTimeout(() => { if (lb.isConnected) { delete lb.dataset.on; lb.textContent = 'Bu ürün dijital'; } }, 4000); return; }
          await sipApi('/digital/products/' + encodeURIComponent(slug), 'DELETE'); C = null; await ciz(); } return; }
      if (e.target.id === 'djDosya') { const F = [...e.target.files]; for (const f of F) { if (f.size > 20 * 1048576) { msj(f.name + ': en çok 20 MB. Büyük içerik için “Bağlantı ya da metin” seçin.', 1); continue; }
          msj('Yükleniyor: ' + f.name + '…'); try { const r = await fetch('/api/v1/digital/products/' + encodeURIComponent(slug) + '/files', { method: 'POST', credentials: 'same-origin', headers: { 'x-dosya-ad': encodeURIComponent(f.name) }, body: f }); const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.hata || 'Yüklenemedi'); C = d.data; } catch (z) { msj(z.message, 1); return; } }
        await ciz(); msj('✓ Dosya yüklendi.'); } });
    fs.addEventListener('click', async (e) => {
      const tb = e.target.closest('[data-tur]'); if (tb) { tur = tb.dataset.tur; try { C = await sipApi('/digital/products/' + encodeURIComponent(slug), 'PUT', { ...C, tur, baglanti: C.baglanti || '', metin: C.metin || (tur === 'baglanti' ? ' ' : '') }); } catch (z) { if (tur === 'baglanti') { C = { ...C, tur }; } } await ciz(); return; }
      if (e.target.closest('#djK')) { try { await kaydet(); } catch (z) { msj(z.message, 1); } return; }
      const ds = e.target.closest('[data-dsil]'); if (ds) { iki(ds, async () => { try { C = await sipApi('/digital/products/' + encodeURIComponent(slug) + '/files/' + ds.closest('.djD').dataset.id, 'DELETE'); await ciz(); } catch (z) { msj(z.message, 1); } }); return; }
      if (e.target.closest('#djKodE')) { try { const r = await sipApi('/digital/products/' + encodeURIComponent(slug) + '/codes', 'PUT', { ekle: fs.querySelector('#djKod').value }); await ciz(); msj(`✓ ${r.eklenen} kod eklendi${r.tekrar ? ', ' + r.tekrar + ' tekrar eden atlandı' : ''}.`); } catch (z) { msj(z.message, 1); } return; }
      const kt = e.target.closest('#djKodT'); if (kt) iki(kt, async () => { try { await sipApi('/digital/products/' + encodeURIComponent(slug) + '/codes', 'PUT', { temizle: true }); await ciz(); msj('Tüm kodlar silindi.'); } catch (z) { msj(z.message, 1); } }); });
    await ciz();
  };
  // ----- Sipariş detayı: Dijital teslim kartı -----
  if (typeof sipDetEk === 'function') { const eskiS = sipDetEk; sipDetEk = async function (o) { const r = await eskiS(o); try { await kart(o); } catch (e) {} return r; }; }
  const kart = async (o) => {
    const no = String(o.ham.order_no); let D = null; try { D = await sipApi('/digital/orders/' + no, 'GET'); } catch (e) { return; } if (!D) return;
    const eskiK = document.getElementById('djC'); if (eskiK) eskiK.remove();
    const zc = [...document.querySelectorAll('.od-c h4, .card h3')].find((h) => /Zaman çizelgesi/.test(h.textContent)); const yer = zc ? (zc.closest('.od-c') || zc.closest('.card')) : document.querySelector('#sdS .sdSol');
    if (!yer) return; const DUR = { bekliyor: ['Ödeme onayı bekleniyor', '#b45309'], teslim: ['Teslim edildi', '#15803d'], iptal: ['İptal edildi', '#b42318'] }[D.durum] || [D.durum, '#475569'];
    const son = (D.gonderim || []).slice(-1)[0];
    const h = `<div class="od-c djC" id="djC"><h4>⬇ Dijital teslim <span style="color:${DUR[1]};font-size:13px;margin-left:6px">${DUR[0]}</span></h4>
      ${D.onay ? `<div class="djR">Cayma onayı: ${new Date(D.onay.t).toLocaleString('tr-TR')}</div>` : ''}
      ${D.kalemler.map((x) => `<div class="djI"><b>${esc(x.ad)}</b> <span class="djR">× ${x.teslim_adet ?? x.adet} · ${{ dosya: 'Dosya', kod: 'Kod / lisans', baglanti: 'Bağlantı / metin' }[x.tur]}</span>
        ${(x.kodlar || []).length ? `<div data-kod>${x.kodlar.map((k) => `<code data-k="${esc(k)}">${esc(k.slice(0, 3))}•••${esc(k.slice(-2))}</code>`).join('')} <button type="button" class="btn" data-goster style="height:28px;padding:0 10px;font-size:12.5px">Göster</button></div>` : ''}
        ${(x.baglantilar || []).map((b) => `<div class="djR">${esc(b.ad)} · ${b.iptal ? 'iptal' : `${b.indirme || 0} indirme · ${b.kalan} hak kaldı · son ${new Date(b.son).toLocaleDateString('tr-TR')}`}</div>`).join('')}
        ${x.baglanti ? `<div class="djR">Bağlantı: ${esc(x.baglanti)}</div>` : ''}</div>`).join('')}
      ${D.eksik ? `<div class="djN" style="background:#fef2f2;border-color:#fecaca;color:#991b1b">Eksik: ${esc(D.eksik.join('; '))}. Kod ekleyip “Yeniden gönder” deyin.</div>` : ''}
      ${son ? `<div class="djR">Son e-posta: ${new Date(son.t).toLocaleString('tr-TR')} · ${son.ok ? 'gönderildi' : 'gönderilemedi' + (son.hata ? ' (' + esc(son.hata) + ')' : '')}</div>` : ''}
      <div class="djA">${D.durum === 'bekliyor' ? `<button type="button" class="btn pri" data-dx="deliver">${D.odendi ? 'Şimdi teslim et' : 'Ödeme beklemeden teslim et'}</button>` : ''}${D.durum === 'teslim' ? '<button type="button" class="btn" data-dx="resend">E-postayı yeniden gönder</button><button type="button" class="btn" data-dx="renew">İndirme bağlantılarını yenile</button>' : ''}</div><span class="kMsj" id="djCm"></span></div>`;
    yer.insertAdjacentHTML('beforebegin', h); const c = document.getElementById('djC');
    c.addEventListener('click', (e) => { const g = e.target.closest('[data-goster]'); if (g) { g.parentElement.querySelectorAll('code[data-k]').forEach((x) => { x.textContent = x.dataset.k; }); g.remove(); return; }
      const b = e.target.closest('[data-dx]'); if (!b) return; iki(b, async () => { b.disabled = true; try { const r = await sipApi('/digital/orders/' + no + '/' + b.dataset.dx, 'POST'); document.getElementById('djCm').innerHTML = `<span style="color:var(--g)">✓ ${b.dataset.dx === 'deliver' ? 'Teslim edildi' : b.dataset.dx === 'renew' ? 'Bağlantılar yenilendi ve gönderildi' : 'Gönderildi'}${r && r.eposta && !r.eposta.ok ? ' (e-posta gönderilemedi: ' + esc(r.eposta.hata || '') + ')' : ''}</span>`; setTimeout(() => kart(o), 800); } catch (z) { b.disabled = false; document.getElementById('djCm').innerHTML = `<span style="color:var(--red)">${esc(z.message)}</span>`; } }); });
  };
})();
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w', encoding='utf-8').write(s); print('dijital panel ok')
