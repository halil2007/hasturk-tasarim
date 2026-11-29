# Panel › Sipariş detayı: kart ödemesi bilgisi ve banka iptali/iadesi (POS_IADE_PANEL). Sunucu: src/tohumexpress/pos.js (/pos/iptal, /pos/iade)
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'POS_IADE_PANEL' in s:
    print('zaten'); raise SystemExit
A = '<div class="od-c"><h4>📦 Paket 1 '
assert s.count(A) == 1, s.count(A)
BLOK = "${g.payment_method === 'card' ? posKart(o.no, g) : ''}"
s = s.replace(A, BLOK + A, 1)
JS = r"""
// ---------- POS_IADE_PANEL: kart ödemesi, banka iptali / iadesi (yalnız panel oturumu) ----------
function posKart(no, g) {
  const c = g.card_payment, ps = g.payment_status, tl2 = (n) => (+n || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2 }) + ' TL';
  if (!c) return `<div class="od-c"><h4>💳 Kart ödemesi</h4><p style="margin:0;font-size:13.5px;color:${ps === 'kontrol' ? '#b54708' : 'var(--muted)'}">${ps === 'kontrol' ? 'Banka ödemeyi bildirdi ama doğrulanamadı. Ayarlar › Kartla ödeme bölümünden işlem numarasıyla sorgulayın ya da banka raporuna bakın.' : 'Ödeme henüz alınmadı (müşteri bankanın ödeme sayfasında ödemedi ya da ödeme başarısız oldu).'}</p></div>`;
  const iadeli = (c.refunds || []).reduce((s, x) => s + (+x.amount || 0), 0), kalan = Math.round(((+g.total || +g.grand_total || 0) - iadeli) * 100) / 100;
  const durum = ps === 'iptal' ? '<b style="color:var(--red)">İptal edildi</b>' : ps === 'iade' ? '<b style="color:var(--red)">Tamamı iade edildi</b>' : iadeli > 0 ? `<b style="color:#b54708">Kısmi iade: ${tl2(iadeli)}</b>` : '<b style="color:var(--g)">Ödendi</b>';
  return `<div class="od-c"><h4>💳 Kart ödemesi</h4><dl class="kv" style="grid-template-columns:110px 1fr;margin:0 0 10px"><dt>Durum</dt><dd>${durum}</dd><dt>Banka</dt><dd>${esc(c.provider || '')}</dd><dt>İşlem no</dt><dd>${esc(c.transaction_id || '')}</dd><dt>Onay kodu</dt><dd>${esc(c.auth_code || '-')}</dd>${c.card ? `<dt>Kart</dt><dd>${esc(c.card)}</dd>` : ''}${(c.refunds || []).map((x) => `<dt>${x.type === 'void' ? 'İptal' : 'İade'}</dt><dd>${tl2(x.amount)} · ${esc(tr(x.at))}</dd>`).join('')}</dl>
   ${kalan > 0 && !['iptal', 'iade'].includes(ps) ? `<div class="acts2">${iadeli === 0 ? `<button class="full" style="color:var(--red)" onclick="posIslem('${no}','iptal',${kalan},this)">Ödemeyi iptal et (aynı gün)</button>` : ''}<button class="full" style="color:var(--red)" onclick="posIslem('${no}','iade',${kalan},this)">Kart iadesi yap</button></div>
   <p style="margin:8px 0 0;font-size:12.5px;color:var(--muted)">İptal yalnız ödemenin alındığı gün (gün sonundan önce) yapılır ve tamamını geri verir. Sonraki günlerde iade kullanın; iade kısmi de olabilir. Sipariş durumu ayrıca değiştirilmez.</p>` : ''}</div>`;
}
async function posIslem(no, tip, kalan, btn) {
  let tutar = kalan;
  if (tip === 'iade') { const t = prompt('İade edilecek tutar (TL). En çok ' + kalan.toLocaleString('tr-TR', { minimumFractionDigits: 2 }) + ' TL:', String(kalan).replace('.', ',')); if (t === null) return; tutar = +String(t).replace(/\./g, '').replace(',', '.'); if (!(tutar > 0 && tutar <= kalan)) { alert('Geçersiz tutar.'); return; } }
  if (!confirm((tip === 'iptal' ? 'Kart ödemesinin tamamı bankada İPTAL edilecek' : tutar.toLocaleString('tr-TR', { minimumFractionDigits: 2 }) + ' TL müşterinin kartına İADE edilecek') + '. Bu işlem geri alınamaz. Devam edilsin mi?')) return;
  btn.disabled = true; const eski = btn.textContent; btn.textContent = 'Bankaya gönderiliyor…';
  try { await sipApi('/pos/' + tip, 'POST', { no, tutar }); alert(tip === 'iptal' ? 'Ödeme iptal edildi.' : 'İade yapıldı.'); if (typeof sipYenile === 'function') sipYenile(no); else location.reload(); }
  catch (e) { alert(e.message); btn.disabled = false; btn.textContent = eski; }
}
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w', encoding='utf-8').write(s); print('pos iade panel ok')
