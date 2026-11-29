# Panel › Blog: yazı listesi, yeni yazı ve düzenleme (görsel düzenleyici), yayınla/taslak, sil (BLOG_PANEL)
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P).read()
if 'BLOG_PANEL' in s:
    print('zaten'); raise SystemExit
def r(a, b, n=1):
    global s
    c = s.count(a); assert c == n, (a[:90], c); s = s.replace(a, b)
YORUM_A = '<a href="#yorumlar" data-v="yorumlar">'
i = s.index(YORUM_A); j = s.index('</a>', i) + 4
s = s[:j] + '\n   <a href="#blog" data-v="blog"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16v16H4z"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>Blog</a>' + s[j:]
r("canli: 'Canlı görünüm',", "canli: 'Canlı görünüm', blog: 'Blog', 'blog-yaz': 'Blog yazısı',")
r('<section id="v-yorumlar">', """<section id="v-blog"><!-- BLOG_PANEL -->
  <div class="top" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap"><span style="color:var(--muted)" id="blSay">Yükleniyor…</span><div class="r" style="margin-left:auto;display:flex;gap:8px"><a class="btn" href="/blog" target="_blank">Blogu gör ↗</a><button class="btn blue" id="blYeni">+ Yeni yazı</button></div></div>
  <div class="card" style="padding:0"><table class="t" id="blList"></table></div>
 </section>
 <section id="v-blog-yaz"><div id="beSayfa"></div></section>
 <section id="v-yorumlar">""")
JS = r"""
// ---------- BLOG_PANEL ----------
(function () {
  const $b = (x) => document.getElementById(x); if (!$b('blList')) return;
  const tarihTR = (t) => t ? new Date(t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
  const slugYap = (t) => String(t).toLocaleLowerCase('tr').replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 90);
  let BL = [];
  async function liste() {
    try { BL = await sipApi('/blog', 'GET'); } catch (e) { $b('blList').innerHTML = `<tr><td style="padding:20px;color:var(--red)">${esc(e.message)}</td></tr>`; return; }
    const yay = BL.filter((x) => x.durum === 'yayinda' && !x.gizli).length; $b('blSay').textContent = `${BL.length} yazı · ${yay} yayında`;
    $b('blList').innerHTML = '<tr><th>Yazı</th><th>Kategori</th><th>Durum</th><th>Güncelleme</th><th></th></tr>' + (BL.map((x) => `<tr data-bl="${esc(x.slug)}" style="cursor:pointer"><td><div class="pn">${x.kapak ? `<img class="pimg" src="${esc(x.kapak)}" alt="" style="object-fit:cover">` : ''}<span><b>${esc(x.baslik)}</b><br><small style="color:var(--muted)">/blog/${esc(x.slug)}</small></span></div></td><td>${esc(x.kategori || '')}</td><td>${x.gizli ? '<span class="tag">Kaldırıldı</span>' : x.durum === 'yayinda' && x.tarih && new Date(x.tarih) > new Date() ? `<span class="tag o" title="Bu tarihte kendiliğinden yayına girer">Zamanlı · ${esc(new Date(x.tarih).toLocaleString('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))}</span>` : x.durum === 'yayinda' ? '<span class="tag g">Yayında</span>' : '<span class="tag o">Taslak</span>'}</td><td>${tarihTR(x.guncelleme)}</td><td class="num"><button class="btn" style="height:32px">Düzenle</button></td></tr>`).join('') || '<tr><td style="padding:20px;color:var(--muted)">Henüz yazı yok.</td></tr>');
  }
  let yuklendi = false; const bak = () => { if (location.hash === '#blog' && !yuklendi) { yuklendi = true; liste(); } };
  addEventListener('hashchange', bak); setTimeout(bak, 300);
  const yaz = () => { if (location.hash === '#blog-yaz' && !$b('beSayfa').innerHTML) duzenle(null); }; addEventListener('hashchange', yaz); setTimeout(yaz, 300);
  addEventListener('hashchange', () => { if (location.hash === '#blog-yaz') document.querySelectorAll('#nav a').forEach((a) => a.classList.toggle('on', a.dataset.v === 'blog')); else if (location.hash === '#blog') $b('beSayfa').innerHTML = ''; });
  $b('blList').onclick = (e) => { const tr = e.target.closest('tr[data-bl]'); if (tr) duzenle(tr.dataset.bl); };
  $b('blYeni').onclick = () => duzenle(null);

  const KAT = ['Ekim takvimi', 'Sebze yetiştirme', 'Fide', 'Toprak ve gübre', 'Bahçe yatağı', 'Balkon ve saksı', 'Çim', 'Meyve', 'Çiçek', 'Bitki bakımı'];
  async function duzenle(slug) {
    let w = $b('beSayfa');
    if (!document.getElementById('beStil')) { const st = document.createElement('style'); st.id = 'beStil'; st.textContent = UE_CSS.replace(/#ue/g, '#beSayfa') + `#beSayfa{display:block;position:static;inset:auto;background:none;z-index:auto}#beSayfa .k{width:100%;height:auto;box-shadow:none;background:transparent;display:block}#beSayfa .ust{padding:0 0 16px;border:0;gap:10px}#beSayfa .ust h3{font-size:19px}#beSayfa .ic{overflow:visible;padding:0;display:grid;grid-template-columns:minmax(0,1fr) 360px;gap:18px;align-items:start}#beSayfa .sol,#beSayfa .sag{display:grid;gap:16px;min-width:0}#beSayfa .sag{position:sticky;top:90px}#beSayfa fieldset{background:#fff}#beSayfa .yb{display:grid;gap:8px}#beSayfa .yb .btn{justify-content:center;height:44px}#beSayfa .bb input{font-size:22px;font-weight:700;padding:12px 14px}#beSayfa .ed{min-height:520px;border:1px solid var(--line);border-radius:10px;padding:16px 18px;font-size:16.5px;line-height:1.75;color:var(--ink);font-weight:400;outline:none;background:#fff}#beSayfa .ed h2{font-size:23px;margin:20px 0 8px}#beSayfa .ed h3{font-size:18.5px;margin:16px 0 6px}#beSayfa .ed table{border-collapse:collapse}#beSayfa .ed td,#beSayfa .ed th{border:1px solid var(--line);padding:6px 8px}#beSayfa .arac{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px;position:sticky;top:70px;background:#fff;z-index:2;padding:6px 0}#beSayfa .arac button{height:34px;min-width:36px;border:1px solid var(--line);border-radius:8px;background:#fff;cursor:pointer;font-weight:700;padding:0 10px}#beSayfa .arac button:hover{background:var(--g-s)}#beSayfa .kp{display:grid;gap:10px}#beSayfa .kp img{width:100%;aspect-ratio:3/2;object-fit:cover;border-radius:10px;border:1px solid var(--line)}#beSayfa .kp div{display:flex;gap:8px}#beSayfa textarea#beHtml{min-height:520px}@media(max-width:1100px){#beSayfa .ic{grid-template-columns:minmax(0,1fr)}#beSayfa .sag{position:static}}`; document.head.appendChild(st); }
    if (location.hash !== '#blog-yaz') location.hash = '#blog-yaz';
    w.innerHTML = '<div class="k"><div class="ust"><h3>Yükleniyor…</h3></div></div>';
    let y = { slug: '', baslik: '', ozet: '', kategori: '', kapak: '', html: '<p></p>', metab: '', meta: '', durum: 'taslak' };
    if (slug) { try { y = await sipApi('/blog/' + slug, 'GET'); } catch (e) { w.innerHTML = `<div class="k"><div class="ust"><button class="btn" data-be-kapat>← Blog yazıları</button><h3>Yazı açılamadı: ${esc(e.message)}</h3></div></div>`; w.querySelector('[data-be-kapat]').onclick = () => { location.hash = '#blog'; }; return; } }
    const YENI = !slug;
    w.innerHTML = `<div class="k"><div class="ust"><button class="btn" data-be-kapat>← Blog yazıları</button><h3>${YENI ? 'Yeni blog yazısı' : esc(y.baslik)}</h3>${YENI ? '' : `<a class="btn" href="/blog/${esc(y.slug)}" target="_blank">Sitede gör ↗</a>`}</div>
  <div class="ic"><div class="sol">
   <fieldset class="bb"><legend>Başlık</legend><label>Başlık <span class="sy" id="beBasS"></span><input id="beBas" value="${esc(y.baslik)}" placeholder="Örn. Aralık ayında ne ekilir?"></label></fieldset>
   <fieldset><legend>Yazı</legend><div class="arac" id="beArac"><button data-k="h2" title="Ara başlık">H2</button><button data-k="h3" title="Alt başlık">H3</button><button data-k="p" title="Paragraf">¶</button><button data-k="bold" title="Kalın"><b>K</b></button><button data-k="italic" title="Eğik"><i>E</i></button><button data-k="ul" title="Madde listesi">• Liste</button><button data-k="ol" title="Numaralı liste">1. Liste</button><button data-k="link" title="Bağlantı">Bağlantı</button><button data-k="unlink" title="Bağlantıyı kaldır">Bağlantıyı kaldır</button><button data-k="html" title="HTML görünümü" style="margin-left:auto">HTML</button></div>
    <div class="ed" id="beEd" contenteditable="true">${gHtml(y.html || '<p></p>')}</div><textarea id="beHtml" hidden style="min-height:380px"></textarea>
    <span class="sy" id="beSay"></span></fieldset>
  </div><div class="sag">
   <fieldset><legend>Yayın</legend><div style="font-size:14px">Durum: ${y.gizli ? '<span class="tag">Kaldırıldı</span>' : y.durum === 'yayinda' ? '<span class="tag g">Yayında</span>' : '<span class="tag o">Taslak</span>'}</div><div class="yb"><button class="btn pri" id="beYayin">${y.durum === 'yayinda' && !y.gizli ? 'Güncelle (yayında)' : 'Yayınla'}</button><button class="btn" id="beTaslak">Taslak kaydet</button>${YENI ? '' : `<button class="btn" id="beSil" style="color:var(--red)">${y.statik ? 'Yayından kaldır' : 'Sil'}</button>`}</div><span class="msj" id="beMsj" style="font-size:13.5px"></span></fieldset>
   <fieldset><legend>Adres ve kategori</legend><div style="display:grid;gap:10px"><label>Adres <span class="sy">${YENI ? 'başlıktan önerilir; yayından sonra değiştirmeyin' : 'yayındaki adres değiştirilemez'}</span><input id="beSlug" value="${esc(y.slug)}" ${YENI ? '' : 'disabled'} placeholder="aralik-ayinda-ne-ekilir"></label><label>Kategori<input id="beKat" list="beKatL" value="${esc(y.kategori || '')}" placeholder="Örn. Ekim takvimi"><datalist id="beKatL">${KAT.map((k) => `<option value="${k}">`).join('')}</datalist></label></div>
    <label>Kısa özet <span class="sy">blog listesinde kartta görünür (1–2 cümle)</span><textarea id="beOzet" style="min-height:64px;font-family:inherit;font-size:14px">${esc(y.ozet || '')}</textarea></label></fieldset>
   <fieldset><legend>Kapak fotoğrafı</legend><div class="kp"><img id="beKpImg" src="${esc(y.kapak || '')}" alt="" ${y.kapak ? '' : 'hidden'}><label class="btn" style="display:inline-flex;align-items:center;cursor:pointer;color:var(--ink)">Bilgisayardan yükle<input type="file" id="beKpDos" accept="image/webp,image/jpeg,image/png" hidden></label><button class="btn" id="beKpSil" style="${y.kapak ? '' : 'display:none'}">Kaldır</button></div><span class="sy">Yatay fotoğraf (3:2) önerilir; en çok 4 MB. Telifli görsel kullanmayın.</span></fieldset>
   <fieldset><legend>Google'da görünüş (SEO)</legend><label>Sayfa başlığı <span class="sy" id="beMbS"></span><input id="beMb" value="${esc(y.metab && y.metab !== y.baslik ? y.metab : '')}" placeholder="Boş bırakılırsa yazı başlığı kullanılır"></label><label>Açıklama <span class="sy" id="beMaS"></span><textarea id="beMa" style="min-height:64px;font-family:inherit;font-size:14px" placeholder="Arama sonucunda başlığın altında görünür (120–155 karakter)">${esc(y.meta || '')}</textarea></label></fieldset>
  </div></div></div>`;
    const $e = (x) => w.querySelector(x), msj = (t, iyi) => { $e('#beMsj').innerHTML = `<span style="color:${iyi ? 'var(--g)' : 'var(--red)'}">${t}</span>`; };
    let kapak = y.kapak || '', htmlGor = false;
    const icerik = () => htmlGor ? $e('#beHtml').value : $e('#beEd').innerHTML;
    const say = () => { const m = icerik().replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').trim(), k = m.split(/\s+/).filter(Boolean).length; $e('#beSay').textContent = `${k} kelime · yaklaşık ${Math.max(1, Math.round(k / 200))} dk okuma`; $e('#beBasS').textContent = `(${$e('#beBas').value.length} karakter)`; $e('#beMbS').textContent = `(${($e('#beMb').value || $e('#beBas').value).length}/60 önerilir)`; $e('#beMaS').textContent = `(${$e('#beMa').value.length}/155 önerilir)`; };
    say(); ['#beBas', '#beMb', '#beMa'].forEach((x) => $e(x).addEventListener('input', say)); $e('#beEd').addEventListener('input', say); $e('#beHtml').addEventListener('input', say);
    if (YENI) $e('#beBas').addEventListener('input', () => { if (!$e('#beSlug').dataset.el) $e('#beSlug').value = slugYap($e('#beBas').value); });
    if (YENI) $e('#beSlug').addEventListener('input', () => { $e('#beSlug').dataset.el = '1'; });
    w.querySelectorAll('[data-be-kapat]').forEach((b) => b.onclick = () => { location.hash = '#blog'; });
    $e('#beArac').onclick = (e) => { const b = e.target.closest('[data-k]'); if (!b) return; e.preventDefault(); const k = b.dataset.k;
      if (k === 'html') { htmlGor = !htmlGor; if (htmlGor) { $e('#beHtml').value = $e('#beEd').innerHTML; } else { $e('#beEd').innerHTML = gHtml($e('#beHtml').value); } $e('#beHtml').hidden = !htmlGor; $e('#beEd').hidden = htmlGor; b.style.background = htmlGor ? 'var(--g-s)' : ''; return; }
      if (htmlGor) return; $e('#beEd').focus();
      if (['h2', 'h3', 'p'].includes(k)) document.execCommand('formatBlock', false, k);
      else if (k === 'ul') document.execCommand('insertUnorderedList'); else if (k === 'ol') document.execCommand('insertOrderedList');
      else if (k === 'link') { const u = prompt('Bağlantı adresi (https://… ya da /urun-adresi):'); if (u && (/^https?:\/\//.test(u) || /^\/(?!\/)/.test(u))) document.execCommand('createLink', false, u); }
      else document.execCommand(k); say(); };
    $e('#beEd').addEventListener('paste', (e) => { e.preventDefault(); const h = e.clipboardData.getData('text/html'), t = e.clipboardData.getData('text/plain'); document.execCommand('insertHTML', false, h ? gHtml(h) : esc(t).replace(/\n{2,}/g, '</p><p>').replace(/\n/g, '<br>')); });
    $e('#beKpDos').onchange = async (e) => { const f = e.target.files[0]; if (!f) return; if (f.size > 4e6) { msj('Görsel 4 MB’tan büyük'); return; } msj('Yükleniyor…', true);
      try { const r = await fetch('/api/v1/images', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': f.type }, body: f }); const d = await r.json(); if (!r.ok) throw new Error(d.hata || r.status); kapak = d.data.url.replace(/^https:\/\/tohumexpress\.com/, ''); $e('#beKpImg').src = kapak; $e('#beKpImg').hidden = false; $e('#beKpSil').style.display = ''; msj('✓ Fotoğraf yüklendi', true); } catch (er) { msj('Yüklenemedi: ' + esc(er.message)); } };
    $e('#beKpSil').onclick = () => { kapak = ''; $e('#beKpImg').hidden = true; $e('#beKpSil').style.display = 'none'; };
    const kaydet = async (durum) => {
      const b = { baslik: $e('#beBas').value.trim(), kategori: $e('#beKat').value.trim(), ozet: $e('#beOzet').value.trim(), kapak: kapak || null, html: icerik(), metab: $e('#beMb').value.trim() || $e('#beBas').value.trim(), meta: $e('#beMa').value.trim(), durum, yeni: YENI };
      const sl = YENI ? slugYap($e('#beSlug').value || b.baslik) : y.slug;
      if (b.baslik.length < 10) { msj('Başlık en az 10 karakter olmalı'); return; } if (sl.length < 3) { msj('Adres geçersiz'); return; }
      if (durum === 'yayinda') { if (!b.ozet) { msj('Yayınlamadan önce kısa özet yazın'); return; } if (b.meta.length < 70) { msj('Yayınlamadan önce Google açıklamasını yazın (en az 70 karakter)'); return; } }
      msj(durum === 'yayinda' ? 'Yayınlanıyor…' : 'Kaydediliyor…', true);
      try { const d = await sipApi('/blog/' + sl, 'PUT', b); await liste(); await duzenle(sl); const m = $b('beMsj'); if (m) m.innerHTML = `<span style="color:var(--g)">✓ ${durum === 'yayinda' ? 'Yayında: <a href="/blog/' + esc(sl) + '" target="_blank" style="color:var(--g)">/blog/' + esc(sl) + '</a>' : 'Taslak kaydedildi (sitede görünmez)'}</span>`; }
      catch (er) { msj(esc(er.message)); }
    };
    $e('#beTaslak').onclick = () => kaydet('taslak'); $e('#beYayin').onclick = () => kaydet('yayinda');
    if ($e('#beSil')) $e('#beSil').onclick = async () => { if (!confirm(y.statik ? 'Bu yazı yayından kaldırılsın mı? (Sitede görünmez olur)' : 'Bu yazı kalıcı olarak silinsin mi?')) return; try { await sipApi('/blog/' + y.slug, 'DELETE'); await liste(); location.hash = '#blog'; } catch (er) { msj(esc(er.message)); } };
  }
})();
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w').write(s); print('blog panel ok')
