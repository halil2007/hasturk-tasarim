# Panel › Sipariş detayı › Kart ödemesi: iptal/iade tarayıcı pencereleri (alert/confirm/prompt) olmadan, kartın içinde.
# Banka M025 (IPv6) derse: banka panelinden yapılan iade siparişe "elle" işlenebilir (/pos/elle).
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'POS_IADE2' in s:
    print('zaten'); raise SystemExit
i = s.index('function posKart(no, g) {')
j = s.index('\n}\n', s.index('async function posIslem(no, tip, kalan, btn) {')) + 3
YENI = r"""/* POS_IADE2 */
const posTl = (n) => (+n || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' TL';
function posKart(no, g) {
  const c = g.card_payment, ps = g.payment_status, id = 'posK' + String(no).replace(/\D/g, '');
  if (!c) return `<div class="od-c" id="${id}"><h4>💳 Kart ödemesi</h4><p style="margin:0;font-size:13.5px;color:${ps === 'kontrol' ? '#b54708' : 'var(--muted)'}">${ps === 'kontrol' ? 'Banka ödemeyi bildirdi ama doğrulanamadı. Banka panelinden kontrol edin.' : 'Kart ödemesi henüz alınmadı.'}</p></div>`;
  const iadeli = (c.refunds || []).reduce((s, x) => s + (+x.amount || 0), 0), kalan = Math.round(((+g.total || 0) - iadeli) * 100) / 100;
  const durum = ps === 'iptal' ? '<b style="color:var(--red)">İptal edildi</b>' : ps === 'iade' ? '<b style="color:var(--red)">Tamamı iade edildi</b>' : iadeli > 0 ? `<b style="color:#b54708">Kısmi iade: ${posTl(iadeli)}</b>` : '<b style="color:var(--g)">Ödendi</b>';
  const hareket = (c.refunds || []).length ? `<div style="margin:0 0 10px;font-size:13px;color:var(--muted)">${c.refunds.map((x) => `${x.type === 'void' ? 'İptal' : 'İade'} ${posTl(x.amount)} · ${new Date(x.at).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' })}`).join('<br>')}</div>` : '';
  return `<div class="od-c" id="${id}" data-no="${esc(no)}" data-kalan="${kalan}" data-iadeli="${iadeli}"><h4>💳 Kart ödemesi</h4><dl class="kv" style="grid-template-columns:110px 1fr;margin:0 0 10px"><dt>Durum</dt><dd>${durum}</dd><dt>Banka</dt><dd>${esc(c.provider || '')}</dd><dt>İşlem no</dt><dd>${esc(c.transaction_id || '')}</dd><dt>Onay kodu</dt><dd>${esc(c.auth_code || '-')}</dd><dt>Kart</dt><dd>${esc(c.card || '-')}</dd></dl>${hareket}
   ${kalan > 0 && !['iptal', 'iade'].includes(ps) ? `<div class="posAlan"><div class="acts2">${iadeli === 0 ? `<button type="button" class="full" style="color:var(--red)" onclick="posAc('${id}','iptal')">Ödemeyi iptal et (aynı gün)</button>` : ''}<button type="button" class="full" style="color:var(--red)" onclick="posAc('${id}','iade')">Kart iadesi yap</button></div>
   <p style="margin:8px 0 0;font-size:12.5px;color:var(--muted)">İptal yalnız ödemenin alındığı gün yapılır ve tamamını geri verir. Sonraki günlerde iade kullanın; iade kısmi de olabilir.</p></div>` : ''}</div>`;
}
function posAc(id, tip) {
  const k = document.getElementById(id); if (!k) return; const alan = k.querySelector('.posAlan'), kalan = +k.dataset.kalan;
  alan.innerHTML = `<div class="posForm" style="border:1.5px solid #f3c9c4;background:#fff7f6;border-radius:12px;padding:14px;display:grid;gap:10px">
    <b style="font-size:15px">${tip === 'iptal' ? 'Ödemeyi iptal et' : 'Kart iadesi'}</b>
    ${tip === 'iptal' ? `<div style="font-size:14px">Tutarın tamamı (<b>${posTl(kalan)}</b>) müşterinin kartına geri yüklenecek.</div>` : `<label style="display:grid;gap:4px;font-size:13.5px">İade tutarı (en çok ${posTl(kalan)})<input class="posTutar" inputmode="decimal" value="${String(kalan).replace('.', ',')}" style="height:46px;border:1.5px solid var(--line);border-radius:10px;padding:0 12px;font:inherit;font-size:16px"></label>`}
    <div style="font-size:13px;color:#b42318">Bu işlem geri alınamaz.</div>
    <div class="posMsj" style="display:none;font-size:13.5px;border-radius:10px;padding:10px 12px;line-height:1.5"></div>
    <div class="acts2" style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="posGo full" style="background:var(--red);color:#fff;border-color:var(--red)">${tip === 'iptal' ? 'İptal et' : 'İade et'}</button><button type="button" class="posVaz full">Vazgeç</button></div></div>`;
  alan.querySelector('.posVaz').onclick = () => posCiz(id);
  alan.querySelector('.posGo').onclick = () => posGonder(id, tip, '/pos/' + tip);
}
function posMsj(k, tur, html) { const m = k.querySelector('.posMsj'); if (!m) return; m.style.display = 'block'; m.style.background = tur === 'ok' ? '#e8f5ec' : '#fef3f2'; m.style.color = tur === 'ok' ? '#15803d' : '#b42318'; m.innerHTML = html; }
async function posGonder(id, tip, yol) {
  const k = document.getElementById(id), no = k.dataset.no, kalan = +k.dataset.kalan, ti = k.querySelector('.posTutar');
  let tutar = kalan; if (ti) { tutar = +String(ti.value).replace(/\s/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'); if (!(tutar > 0 && tutar <= kalan)) return posMsj(k, 'hata', 'Tutar 0 ile ' + posTl(kalan) + ' arasında olmalı.'); }
  const b = k.querySelector('.posGo'); b.disabled = true; const eski = b.textContent; b.textContent = yol.endsWith('/elle') ? 'Kaydediliyor…' : 'Bankaya gönderiliyor…';
  try {
    await sipApi(yol, 'POST', { no, tip, tutar });
    posMsj(k, 'ok', yol.endsWith('/elle') ? '✓ Siparişe işlendi.' : (tip === 'iptal' ? '✓ Ödeme iptal edildi; tutar müşterinin kartına geri yüklendi.' : '✓ ' + posTl(tutar) + ' müşterinin kartına iade edildi.'));
    k.querySelectorAll('.posGo,.posVaz').forEach((x) => x.remove()); setTimeout(() => posYenile(id), 1800);
  } catch (e) {
    b.disabled = false; b.textContent = eski; const m = String(e.message || e);
    if (/M025|IPv6/.test(m)) {
      posMsj(k, 'hata', 'Banka bu işlemi sunucumuzdan kabul etmedi (IPv6 adres sorunu, bankanın düzeltmesi gerekiyor). İşlemi <a href="https://vpos.ziraatkatilim.com.tr" target="_blank" rel="noopener" style="color:inherit;font-weight:700">Ziraat Katılım sanal POS panelinden</a> yapın, sonra aşağıdaki düğmeyle siparişe işleyin.<div style="margin-top:10px"><button type="button" class="posElle" style="height:42px;border:1.5px solid #b42318;background:#fff;color:#b42318;border-radius:10px;padding:0 14px;font-weight:700;cursor:pointer">Banka panelinden yaptım, siparişe işle</button></div>');
      k.querySelector('.posElle').onclick = () => posGonder(id, tip, '/pos/elle');
    } else posMsj(k, 'hata', esc(m));
  }
}
async function posYenile(id) {
  const k = document.getElementById(id); if (!k) return; const no = String(k.dataset.no).replace(/\D/g, '');
  try { const d = await sipApi('/orders/' + no, 'GET'); const g = d.data || d; k.outerHTML = posKart(k.dataset.no, g); try { const o = (typeof SIPARIS !== 'undefined' ? SIPARIS : []).find((x) => String(x.no).replace(/\D/g, '') === no); if (o && typeof sipYenile === 'function') sipYenile(o, g); } catch (e) {} } catch (e) {}
}
function posCiz(id) { posYenile(id); }
"""
s = s[:i] + YENI + s[j:]
open(P, 'w', encoding='utf-8').write(s); print('ok')
