# Panel › Siparişler: özgün sipariş ayrıntısı tasarımı korunur; örnek veri yerine gerçek sipariş, düğmeler gerçek işlem (SIPARIS_ISLEM)
#   Hazırlanıyor'a al / ödeme alındı, Kargonomi ile gönder (gönderi → firma fiyatları → onay → etiket PDF), kargo bilgisi elle, not, iptal
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P).read()
if 'SIPARIS_ISLEM' in s: print('zaten'); raise SystemExit
i = s.index('function sipDet(no) {'); j = s.index('\n}\n', i) + 3
YENI = r"""// SIPARIS_ISLEM: gerçek sipariş ayrıntısı (özgün tasarım)
const DAD = { yeni: 'Yeni', odeme_bekleniyor: 'Ödeme bekleniyor', hazirlaniyor: 'Hazırlanıyor', kargoda: 'Kargoda', teslim_edildi: 'Teslim edildi', iptal: 'İptal', iade: 'İade' };
const DMAP = { yeni: 'yeni', odeme_bekleniyor: 'yeni', hazirlaniyor: 'haz', kargoda: 'kar', teslim_edildi: 'tes', iptal: 'ipt', iade: 'ipt' };
const sipBul = (no) => SIPARIS.find((x) => x.no === no || x.no === '#' + String(no).replace('#', ''));
async function sipApi(yol, yontem, b) { const r = await fetch('/api/v1' + yol, { method: yontem, credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: b ? JSON.stringify(b) : undefined }); const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.hata || ('HTTP ' + r.status)); return d.data; }
function sipYenile(o, g) { o.ham = g; o.dur = DMAP[g.status] || 'yeni'; o.kar = (g.shipment && g.shipment.carrier) || ''; const L = window.GERCEK.siparisler, k = L.findIndex((x) => x.order_no === g.order_no); if (k >= 0) L[k] = g; try { oDraw(); } catch (e) {} try { gDraw(); } catch (e) {} try { $('#bdYeni').textContent = $('#sYeni').textContent = SIPARIS.filter((x) => x.dur === 'yeni').length; } catch (e) {} }
async function sipIsle(no, b, dugme) { const o = sipBul(no); if (!o) return; if (dugme) { dugme.disabled = true; dugme.dataset.e = dugme.textContent; dugme.textContent = 'Kaydediliyor…'; } try { sipYenile(o, await sipApi('/orders/' + o.ham.order_no, 'PATCH', b)); if ($('#drw').classList.contains('on')) sipDet(o.no); } catch (e) { alert('Kaydedilemedi: ' + e.message); if (dugme) { dugme.disabled = false; dugme.textContent = dugme.dataset.e; } } }
function sipDet(no) {
  const o = sipBul(no); if (!o || !o.ham) return; const g = o.ham, m = MUSTERI[o.m], i = ['yeni', 'haz', 'kar', 'tes'].indexOf(o.dur);
  const a = g.shipping_address || {}, f = g.invoice || {}, fa = f.address || {}, kg = g.kargonomi || null;
  const adr = (x) => [x.neighbourhood, x.address].filter(Boolean).map(esc).join(' ') + '<br>' + [x.district, x.city].filter(Boolean).map(esc).join(' / ') + (x.postal_code ? ' · ' + esc(x.postal_code) : '');
  const kopya = [a.name || g.customer.name, [a.neighbourhood, a.address].filter(Boolean).join(' '), [a.district, a.city].filter(Boolean).join(' / '), a.phone || g.customer.phone].join('\n');
  const log = (g.history || []).map((x) => [tr(new Date(x.at)), esc(x.message)]);
  const durL = DAD[g.status] || g.status, ode = g.payment_method === 'card' ? 'Kart' : 'Havale/EFT';
  const ilk = g.status === 'yeni' || g.status === 'odeme_bekleniyor';
  const takipBtn = g.shipment && g.shipment.tracking_url ? `<a class="act gh full" style="justify-content:center" href="${esc(g.shipment.tracking_url)}" target="_blank" rel="noopener">Kargo takibini aç ↗</a>` : '';
  const kgSatir = kg ? `${esc(kg.firma || 'Kargonomi')} · ${esc(kg.durum_ad || kg.durum || '')}${kg.takip ? ' · ' + esc(kg.takip) : ''}` : '';
  $('#drw').classList.add('wide');
  ac(`${esc(o.no)} · Tohum Express`, `<div class="od-top"><span class="src">TE</span><span class="st-b ${o.dur}">${durL}</span>${tr(o.tarih)} · ${f.type === 'corporate' ? 'Kurumsal' : 'Bireysel'} · ${ode}</div>
   <div class="od-g">
    <div class="od-c"><h4>Sipariş işlemleri</h4>${adim(o)}
     ${g.status === 'odeme_bekleniyor' ? '<p style="margin:0 0 8px;font-size:13px;color:#b54708">Havale/EFT bekleniyor. Ödeme hesaba geçince hazırlamaya alın.</p>' : ''}
     <div class="acts2">${ilk ? `<button class="pri" onclick="sipIsle('${o.no}',{status:'hazirlaniyor'},this)">▶ ${g.status === 'odeme_bekleniyor' ? 'Ödeme alındı, Hazırlanıyor’a al' : 'Hazırlanıyor’a al'}</button>`
       : g.status === 'hazirlaniyor' ? `<button class="pri full" onclick="kgAc()">🚚 ${kg ? 'Kargonomi gönderisi' : 'Kargonomi ile gönder'}</button><button class="full" onclick="document.getElementById('trk').style.display='grid'">Kargo bilgisi gir (elle)</button>`
       : g.status === 'kargoda' ? `${takipBtn}<button class="full" onclick="sipIsle('${o.no}',{status:'teslim_edildi'},this)">✓ Teslim edildi</button>` : takipBtn}
      <button class="full" onclick="const t=prompt('Not (müşteri görmez):');if(t&&t.trim())sipIsle('${o.no}',{note:t.trim()},this)">+ Not ekle</button>
      ${['yeni', 'odeme_bekleniyor', 'hazirlaniyor'].includes(g.status) ? `<button class="full" style="color:var(--red)" onclick="if(confirm('Sipariş iptal edilsin mi? Ürünler stoğa geri eklenir.'))sipIsle('${o.no}',{status:'iptal'},this)">Siparişi iptal et</button>` : ''}</div></div>
    <div class="od-c"><h4>📦 Paket 1 <span style="color:var(--muted);font-weight:400;font-size:13px">• ${g.items.length} ürün</span><span class="r"><span class="pkg-st${i >= 2 ? ' ok' : ''}">${i >= 2 ? 'Kargoda' : kg ? 'Kargonomi: ' + esc(kg.durum_ad || kg.durum || 'taslak') : 'Paketlenmedi'}</span></span></h4>
     ${g.items.map((x, j) => `<div class="od-it" style="grid-template-columns:44px minmax(0,1fr) auto"><img src="${URUN[o.urun[j]] ? IMG(URUN[o.urun[j]][5]) : ''}" alt="" style="width:44px;height:44px"><div><b style="font-size:13.5px">${esc(x.product_name)}</b></div><b>×${x.quantity}</b></div>`).join('')}
     <dl class="kv" style="grid-template-columns:110px 1fr;margin-top:10px"><dt>Kargo</dt><dd>${g.shipment ? esc(g.shipment.carrier) + ' · ' + esc(g.shipment.tracking_number) : kg ? kgSatir : 'Henüz kargo bilgisi yok'}</dd><dt>Desi</dt><dd>${kg && kg.desi ? kg.desi : kgDesi(o)} desi <small style="color:var(--muted)">(paket boyutlarından)</small></dd></dl>
     <div class="kg" id="kgBox" data-no="${esc(o.no)}" data-sn="${g.order_no}" data-desi="${kgDesi(o)}"></div>
     <div class="trk" id="trk" style="display:none"><select id="trkF"><option>Sürat Kargo</option><option>Yurtiçi Kargo</option><option>Aras Kargo</option><option>MNG Kargo</option><option>PTT Kargo</option><option>Hepsijet</option><option>Kolay Gelsin</option><option>UPS Kargo</option></select><input id="trkN" placeholder="Takip numarası"><button class="act" style="grid-column:1/-1;justify-content:center" onclick="const n=document.getElementById('trkN').value.trim();if(!n){alert('Takip numarası girin');return;}sipIsle('${o.no}',{shipment:{carrier:document.getElementById('trkF').value,tracking_number:n}},this)">Kaydet → Kargoda</button></div></div>
    <div class="od-c"><h4>Ürünler <span class="r">${g.items.reduce((t, x) => t + x.quantity, 0)} adet</span></h4>
     ${g.items.map((x, j) => `<div class="od-it"><img src="${URUN[o.urun[j]] ? IMG(URUN[o.urun[j]][5]) : ''}" alt=""><div><b>${esc(x.product_name)}</b><small>${esc(x.sku || '')}${x.barcode ? ' · ' + esc(x.barcode) : ''}${x.cancelled_quantity ? ' · <span style="color:var(--red)">' + x.cancelled_quantity + ' iptal</span>' : ''}</small></div><div class="pr">${x.quantity} × ${tl(x.unit_price, 2)}<small>${tl(x.line_total, 2)}</small></div></div>`).join('')}
     <dl class="kv" style="grid-template-columns:1fr auto;border-top:1px solid var(--line);padding-top:10px"><dt>Ara toplam</dt><dd>${tl(g.subtotal, 2)}</dd><dt>Kargo</dt><dd>${g.shipping_fee ? tl(g.shipping_fee, 2) : 'Ücretsiz'}</dd><dt><b>Toplam</b></dt><dd><b>${tl(g.total, 2)}</b></dd></dl></div>
    <div class="od-c"><h4>Fatura <span class="r"><span class="tag">${f.type === 'corporate' ? 'Kurumsal' : 'Bireysel'}</span></span></h4>
     <div class="addr"><b>${esc(f.type === 'corporate' ? f.company || '' : f.name || g.customer.name)}</b>${f.type === 'corporate' ? `<span class="mut">Vergi dairesi:</span> ${esc(f.tax_office || '')} · <span class="mut">VKN:</span> ${esc(f.tax_number || '')}` : f.national_id ? `<span class="mut">T.C. kimlik no:</span> ${esc(f.national_id)}` : ''}<br>${fa.address ? adr(fa) : '<span class="mut">Fatura adresi teslimat adresiyle aynı</span>'}<br><span class="mut">Fatura bağlantısı:</span> ${f.url ? `<a href="${esc(f.url)}" target="_blank" rel="noopener">aç ↗</a>` : `<a href="#" onclick="event.preventDefault();const u=prompt('Fatura bağlantısı (https://…)');if(u)sipIsle('${o.no}',{invoice_url:u.trim()})">ekle</a>`}</div></div>
    <div class="od-c"><h4>Alıcı <button class="cp" onclick="navigator.clipboard && navigator.clipboard.writeText(${JSON.stringify(kopya).replace(/"/g, '&quot;')})">⧉ Kopyala</button></h4>
     <div class="addr"><b>${esc(a.name || g.customer.name)}</b>${adr(a)}<br><span class="mut">${esc(a.phone || g.customer.phone || '')}${g.customer.email ? ' · ' + esc(g.customer.email) : ''}</span></div></div>
    <div class="od-c"><h4>Müşteri <span class="r">${siraEt(o.sira)}</span></h4>
     <div class="cu"><span class="ava">${bas(m.ad)}</span><div><b>${esc(m.ad)}</b><br><small>${m.n} sipariş · toplam ${tl(m.top)}</small></div><button class="act gh" style="margin-left:auto" onclick="musDet(${m.id})">Sipariş geçmişi</button></div></div>
    ${g.note ? `<div class="od-c" style="grid-column:1/-1"><h4>Müşteri notu</h4><div class="addr">${esc(g.note)}</div></div>` : ''}
    <div class="od-c" style="grid-column:1/-1"><h4>İşlem geçmişi</h4><div class="log">${log.slice().reverse().map(([t, x]) => `<div><span>${t}</span><div>${x}</div></div>`).join('')}</div></div>
   </div>`);
  if (kg && g.status === 'hazirlaniyor') kgDurumCiz();
}
// Kargonomi: gerçek gönderi, fiyat, onay, etiket
const kgB = () => document.getElementById('kgBox');
const kgO = () => sipBul(kgB().dataset.no);
function kgHata(e) { const b = kgB(); b.classList.add('on'); b.insertAdjacentHTML('beforeend', `<p class="nt" style="color:var(--red)">${esc(e.message)}</p>`); }
function kgDurumCiz() {
  const o = kgO(), k = o.ham.kargonomi, b = kgB(); b.classList.add('on');
  if (!k) return kgAc();
  b.innerHTML = `<div class="ok2">${k.durum && k.durum !== 'draft' ? '✓ ' : ''}Kargonomi gönderisi #${k.id} · ${esc(k.firma || 'firma seçilmedi')} · ${esc(k.durum_ad || k.durum || 'taslak')}</div>
   <div class="bt">${k.durum && k.durum !== 'draft' ? `<a class="pri" style="display:inline-flex;align-items:center;height:36px;border-radius:8px;padding:0 14px;font-weight:600;background:var(--blue,#2563eb);color:#fff" href="/api/v1/kargonomi/etiket/${k.id}" target="_blank" rel="noopener">🖨 Etiketi yazdır (PDF)</a>` : `<button class="pri" onclick="kgFiyat(true)">Firma seç ve onayla</button>`}<button onclick="kgYenile(this)">Durumu yenile</button></div>
   <p class="nt">Kargo firması paketi teslim alınca takip numarası Kargonomi'den gelir ve sipariş “Kargoda” olur.</p>`;
}
function kgAc() {
  const o = kgO(); if (o && o.ham.kargonomi) return kgDurumCiz();
  const b = kgB(); if (!b) return; b.classList.add('on');
  b.innerHTML = `<h5>🚚 Kargonomi gönderisi <small>Sipariş ${esc(b.dataset.no)}</small></h5>
   <div class="ro"><label>Toplam desi<input type="number" min="1" step="0.5" value="${b.dataset.desi}" id="kgDs"></label></div>
   <div class="bt"><button class="pri" onclick="kgFiyat(false,this)">Gönderiyi oluştur ve fiyatları getir</button></div>
   <p class="nt">Alıcı adı, telefonu, adresi ve il/ilçe siparişten alınır; gönderici Kargonomi'deki ana depodur.</p>`;
  b.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
async function kgFiyat(var_, btn) {
  const b = kgB(), o = kgO(); if (btn) { btn.disabled = true; btn.textContent = 'Kargonomi\'ye gönderiliyor…'; }
  try {
    const d = var_ ? { shipment_id: o.ham.kargonomi.id, desi: o.ham.kargonomi.desi, ...(await sipApi('/kargonomi/fiyat/' + o.ham.kargonomi.id, 'GET')) } : await sipApi('/kargonomi/gonderi', 'POST', { order_no: o.ham.order_no, desi: +document.getElementById('kgDs').value || undefined });
    if (!var_) o.ham.kargonomi = { id: d.shipment_id, desi: d.desi, durum: 'draft' };
    const F = d.firmalar.filter((x) => x.id !== -1), en = F.find((x) => x.fiyat != null && !x.hizmetDisi);
    b.innerHTML = `<h5>🚚 Firma seçin <small>Gönderi taslak olarak oluşturuldu · ${d.desi} desi</small></h5><div class="fl">${F.map((x) => { const dis = x.fiyat == null || x.hizmetDisi; return `<label class="${dis ? 'dis' : ''}"><input type="radio" name="kgF" value="${x.id}" ${en && x.id === en.id ? 'checked' : ''} ${dis ? 'disabled' : ''}>${esc(x.ad)}<b>${dis ? esc(x.metin || 'Hizmet dışı') : tl(x.fiyat, 2) + ' + KDV'}</b></label>`; }).join('')}</div>
     <div class="bt"><button class="pri" onclick="kgOnay(this)">Onayla → kargo kaydı oluştur</button></div><p class="nt">Onaylayınca seçilen firmada gerçek kargo kaydı açılır ve etiket hazırlanır.</p>`;
  } catch (e) { if (btn) { btn.disabled = false; btn.textContent = 'Tekrar dene'; } kgHata(e); }
}
async function kgOnay(btn) {
  const o = kgO(), sec = document.querySelector('input[name=kgF]:checked'); if (!sec) { alert('Firma seçin'); return; }
  btn.disabled = true; btn.textContent = 'Onaylanıyor…';
  try { await sipApi('/kargonomi/onay', 'POST', { order_no: o.ham.order_no, shipment_id: o.ham.kargonomi.id, firma_id: +sec.value }); sipYenile(o, await sipApi('/orders/' + o.ham.order_no, 'GET')); sipDet(o.no); }
  catch (e) { btn.disabled = false; btn.textContent = 'Tekrar dene'; kgHata(e); }
}
async function kgYenile(btn) { const o = kgO(); btn.disabled = true; try { await sipApi('/kargonomi/yenile', 'POST', { order_no: o.ham.order_no }); sipYenile(o, await sipApi('/orders/' + o.ham.order_no, 'GET')); sipDet(o.no); } catch (e) { btn.disabled = false; kgHata(e); } }
"""
s = s[:i] + YENI + s[j:]
# Eski örnek Kargonomi işlevleri (kgAc/kgFiyat/kgOnay/kgIptal) yeni tanımlarla çakışmasın: adlarını değiştir
for ad in ['kgAc', 'kgFiyat', 'kgOnay', 'kgIptal']:
    k = s.rfind('function ' + ad + '(')
    if k > s.index('SIPARIS_ISLEM') + len(YENI): s = s[:k] + 'function eski_' + ad + '(' + s[k + len('function ' + ad + '('):]
# Liste ve özet karttaki hızlı düğmeler
JS = r"""
document.addEventListener('click', (e) => {
  const b = e.target.closest('button.act'); if (!b || b.closest('#drw')) return;
  const tr = b.closest('tr[data-o]'), kart = b.closest('#gDet'); const no = tr ? tr.dataset.o : kart ? ((kart.textContent.match(/#\d+/) || [])[0]) : null; if (!no) return;
  const t = b.textContent.trim();
  if (t === 'İşleme al') { e.stopImmediatePropagation(); e.preventDefault(); sipIsle(no, { status: 'hazirlaniyor' }, b); }
  else if (t === 'Kargo bilgisi' || t === 'Ayrıntı') { e.stopImmediatePropagation(); sipDet(no); }
}, true);
"""
JS += r"""
// Ayarlar › Kargonomi: anahtar sunucuda saklanır (bir daha gösterilmez)
(function () {
  const d = document.getElementById('kgnDurum'); if (!d) return;
  const yaz = (iyi, b, m) => { d.classList.toggle('ok', iyi); d.querySelector('b').textContent = b; d.querySelector('small').textContent = m; };
  const bak = () => sipApi('/kargonomi/ayar', 'GET').then((x) => yaz(true, 'Bağlı', 'Gönderici depo: ' + ((x.depolar.find((y) => y.id === x.depo_id) || x.depolar.find((y) => y.ana) || x.depolar[0] || {}).ad || '—') + ' · ' + x.depolar.length + ' depo · durum bildirimi (webhook) ' + (x.webhook ? 'kayıtlı' : 'kayıtlı değil'))).catch((e) => yaz(false, 'Bağlı değil', e.message));
  bak();
  document.addEventListener('click', async (e) => {
    if (e.target.id !== 'kgnTest') return; e.stopImmediatePropagation();
    const k = document.getElementById('kgnKey').value.trim(); if (!k) { yaz(false, 'Önce API anahtarını girin', 'Kargonomi panelinde Ayarlar › API bölümünden alınır.'); return; }
    yaz(false, 'Deneniyor…', ''); try { await sipApi('/kargonomi/ayar', 'PUT', { token: k }); document.getElementById('kgnKey').value = ''; bak(); } catch (er) { yaz(false, 'Bağlanamadı', er.message); }
  }, true);
  document.querySelectorAll('#kgnDurum ~ * span').forEach((x) => { if (/Taslak: bu alan/.test(x.textContent)) x.textContent = 'Anahtar sunucuda saklanır, bir daha gösterilmez. Değiştirmek için yenisini girip tekrar deneyin.'; });
})();
"""
JS += r"""
// Ürünler › Stok bildirimi bekleyenler ("Gelince haber ver" talepleri)
(function () {
  const v = document.getElementById('v-urunler'); if (!v) return;
  const kutu = document.createElement('div'); kutu.className = 'card'; kutu.style.cssText = 'margin:0 0 14px'; kutu.hidden = true; v.querySelector('.top').after(kutu);
  sipApi('/stock-alerts', 'GET').then((L) => {
    const S = L.flatMap((x) => x.talepler.map((t) => [x.slug, t])); if (!S.length) return;
    kutu.hidden = false;
    kutu.innerHTML = `<div class="hd"><h3>Gelince haber ver talepleri <small>${S.length} talep · stok girince bu adreslere bilgi verilir</small></h3></div><table class="t"><tr><th>Ürün</th><th>Seçenek</th><th>E-posta</th><th>Tarih</th></tr>${S.sort((a, b) => b[1].t.localeCompare(a[1].t)).slice(0, 100).map(([s, t]) => `<tr><td>${esc(URUN[s] ? URUN[s][0] : s)}</td><td>${esc(t.v || '—')}</td><td>${esc(t.e)}</td><td>${new Date(t.t).toLocaleDateString('tr-TR')}</td></tr>`).join('')}</table>`;
  }).catch(() => {});
})();
"""
JS += r"""
// Ayarlar › Yasal metinler: sayfaları düzenle (KV'ye kaydedilir, sitede hemen görünür)
(function () {
  const y = document.getElementById('ay-yasal'); if (!y) return;
  const HARITA = { 'Mesafeli Satış Sözleşmesi': 'mesafeli-satis-sozlesmesi', 'Ön Bilgilendirme Formu': 'on-bilgilendirme-formu', 'Teslimat ve İade Koşulları': 'teslimat-ve-iade', 'Gizlilik ve Çerez Politikası': 'gizlilik-politikasi', 'KVKK Aydınlatma Metni': 'gizlilik-politikasi' };
  const kart = y.querySelector('.card');
  kart.querySelectorAll('.sw').forEach((sw) => { const l = sw.querySelector('span').textContent.replace(/\s*\(.*\)$/, '').trim(); if (/Üyelik/.test(l)) { sw.remove(); return; } const ad = HARITA[l]; if (ad) { const a = sw.querySelector('a'); a.dataset.sayfa = ad; a.href = '#'; sw.querySelector('span').insertAdjacentHTML('beforeend', ` <a href="/${ad}" target="_blank" style="font-size:12px;color:var(--muted)">sitede gör ↗</a>`); } });
  kart.insertAdjacentHTML('beforeend', '<div class="sw"><span>Hakkımızda <a href="/hakkimizda" target="_blank" style="font-size:12px;color:var(--muted)">sitede gör ↗</a></span><a class="act gh" href="#" data-sayfa="hakkimizda">Düzenle</a></div><div class="sw"><span>İletişim <a href="/iletisim" target="_blank" style="font-size:12px;color:var(--muted)">sitede gör ↗</a></span><a class="act gh" href="#" data-sayfa="iletisim">Düzenle</a></div>');
  document.addEventListener('click', async (e) => {
    const a = e.target.closest('[data-sayfa]'); if (!a) return; e.preventDefault();
    let w = document.getElementById('ue'); if (!w) { urunDuzenle && 0; w = document.createElement('div'); w.id = 'ue'; document.body.appendChild(w); const st = document.createElement('style'); st.textContent = UE_CSS; document.head.appendChild(st); w.addEventListener('click', (ev) => { if (ev.target === w) w.classList.remove('on'); }); }
    w.className = 'on'; w.innerHTML = '<div class="k"><div class="ust"><h3>Yükleniyor…</h3></div></div>';
    let d; try { d = await sipApi('/pages/' + a.dataset.sayfa, 'GET'); } catch (er) { w.innerHTML = `<div class="k"><div class="ust"><h3>Açılamadı: ${esc(er.message)}</h3><button class="btn" onclick="this.closest('#ue').classList.remove('on')">Kapat</button></div></div>`; return; }
    w.innerHTML = `<div class="k"><div class="ust"><h3>${esc(a.closest('.sw').querySelector('span').firstChild.textContent.trim())}</h3><a class="btn" href="/${d.ad}" target="_blank">Sitede gör ↗</a><button class="btn" data-k>×</button></div>
     <div class="ic"><fieldset><legend>Metin (HTML)</legend><textarea id="sgH" style="min-height:340px">${esc(d.html)}</textarea><span class="sy">&lt;h1&gt; başlık, &lt;h2&gt; ara başlık, &lt;p&gt; paragraf, &lt;ul&gt;&lt;li&gt; madde. Önizleme:</span><div class="onz metin" id="sgO" style="max-height:none"></div></fieldset></div>
     <div class="alt"><span class="msj" id="sgM">${d.duzenlendi ? 'Bu metin panelden düzenlenmiş.' : ''}</span>${d.duzenlendi ? '<button class="btn" id="sgS">Varsayılana dön</button>' : ''}<button class="btn" data-k>Vazgeç</button><button class="btn pri" id="sgK">Kaydet</button></div></div>`;
    const $w = (q) => w.querySelector(q), onz = () => { $w('#sgO').innerHTML = $w('#sgH').value.replace(/<\s*(script|iframe|style)[\s\S]*?<\s*\/\s*\1\s*>/gi, ''); }; onz(); $w('#sgH').oninput = onz;
    w.querySelectorAll('[data-k]').forEach((x) => x.onclick = () => w.classList.remove('on'));
    $w('#sgK').onclick = async () => { $w('#sgK').disabled = true; try { await sipApi('/pages/' + d.ad, 'PUT', { html: $w('#sgH').value }); $w('#sgM').innerHTML = '<span style="color:var(--g)">✓ Kaydedildi; sitede hemen görünür.</span>'; } catch (er) { $w('#sgM').innerHTML = '<span style="color:var(--red)">' + esc(er.message) + '</span>'; } $w('#sgK').disabled = false; };
    if ($w('#sgS')) $w('#sgS').onclick = async () => { if (!confirm('Panelde yapılan değişiklikler silinip varsayılan metne dönülsün mü?')) return; await sipApi('/pages/' + d.ad, 'PUT', { sifirla: true }); w.classList.remove('on'); };
  });
})();
"""
JS += r"""
// Müşteriler › İletişim formu mesajları
(function () {
  const v = document.getElementById('v-musteriler'); if (!v) return;
  const kutu = document.createElement('div'); kutu.className = 'card'; kutu.style.cssText = 'margin:0 0 14px;padding:0'; v.prepend(kutu);
  const ciz = (L) => {
    const ok = L.filter((x) => !x.okundu).length;
    const nav = document.querySelector('a[data-v="musteriler"]'); if (nav) { let b = nav.querySelector('.bd'); if (!b) { b = document.createElement('span'); b.className = 'bd'; nav.appendChild(b); } b.textContent = ok; b.style.display = ok ? '' : 'none'; }
    kutu.innerHTML = `<div class="hd" style="padding:14px 16px 0"><h3>İletişim formu mesajları <small>${L.length} mesaj${ok ? ' · ' + ok + ' okunmamış' : ''}</small></h3></div>` + (L.length ? `<table class="t"><tr><th>Tarih</th><th>Gönderen</th><th>Konu</th><th>Mesaj</th><th></th></tr>${L.map((m, i) => `<tr data-mi="${i}" style="cursor:pointer;${m.okundu ? '' : 'font-weight:700'}"><td>${new Date(m.t).toLocaleString('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</td><td>${esc(m.ad + ' ' + m.soyad)}<br><small style="color:var(--muted);font-weight:400">${esc(m.eposta)} · ${esc(m.tel)}</small></td><td>${esc(m.konu)}${m.siparis ? '<br><small>#' + esc(m.siparis) + '</small>' : ''}</td><td style="max-width:420px;font-weight:400">${esc(m.mesaj.slice(0, 120))}${m.mesaj.length > 120 ? '…' : ''}</td><td class="num">${m.okundu ? '<span class="tag">Okundu</span>' : '<span class="tag g">Yeni</span>'}</td></tr>`).join('')}</table>` : '<p style="padding:0 16px 16px;color:var(--muted)">Henüz mesaj yok. Sitedeki iletişim formundan gelen mesajlar burada görünür.</p>');
    kutu.querySelectorAll('tr[data-mi]').forEach((tr) => tr.onclick = async () => { const m = L[+tr.dataset.mi];
      ac('Mesaj · ' + esc(m.ad + ' ' + m.soyad), `<div style="display:grid;gap:12px;font-size:14.5px"><div><b>${esc(m.konu)}</b>${m.siparis ? ' · Sipariş #' + esc(m.siparis) : ''}<br><small style="color:var(--muted)">${new Date(m.t).toLocaleString('tr-TR')}</small></div><div style="white-space:pre-wrap;background:#f6f8f5;border-radius:12px;padding:14px">${esc(m.mesaj)}</div><div><a class="btn pri" href="mailto:${esc(m.eposta)}?subject=${encodeURIComponent('Tohum Express: ' + m.konu)}">E-postayla yanıtla</a> <a class="btn" href="https://wa.me/90${esc(m.tel.replace(/\D/g, '').slice(-10))}" target="_blank" rel="noopener">WhatsApp</a> <a class="btn" href="tel:${esc(m.tel)}">Ara</a></div><small style="color:var(--muted)">${esc(m.eposta)} · ${esc(m.tel)} · ${esc(m.onay || '')}</small></div>`);
      if (!m.okundu) { try { await sipApi('/messages/' + m.id, 'PATCH', { okundu: true }); m.okundu = true; ciz(L); } catch (e) {} } });
  };
  sipApi('/messages', 'GET').then(ciz).catch(() => kutu.remove());
})();
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
s = s.replace('''<button class="act gh" onclick="sipDet('${o.no}')">İşleme al</button>''', '''<button class="act gh">İşleme al</button>''')
open(P, 'w').write(s); print('siparis ayrıntı ok')
