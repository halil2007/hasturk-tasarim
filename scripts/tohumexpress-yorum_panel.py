# Panel › Yorumlar: sitede üyelerin yazdığı gerçek yorumlar (onay / yayınlama / sil) + aktarılan yorumlar (YORUM_PANEL)
import re
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P).read()
if 'YORUM_PANEL' in s:
    print('zaten'); raise SystemExit
# Örnek "Yorum otomasyonu" ve "Google bildirimi" kartları yerine gerçek bilgi kartı
i = s.index('<section id="v-yorumlar">'); a = s.index('<div class="ord2"', i); b = s.index('<div class="tabsbox">', a)
s = s[:a] + """<div class="card" style="margin-bottom:14px"><!-- YORUM_PANEL --><div class="hd"><div><h3>Müşteri yorumları</h3><small style="color:var(--muted)">Üye müşteriler, teslim edilen siparişlerindeki ürünlere Hesabım › Yorumlarım bölümünden yorum yazar. Yorum siz yayınlayana kadar sitede görünmez.</small></div></div>
 <p style="margin:0;font-size:13.5px;color:var(--muted)">Önceki mağazadan aktarılan yorumlar ürün sayfalarında görünmeye devam eder; burada "Aktarılan" sekmesinde listelenir.</p></div>
   """ + s[b:]
JS = r"""
// ---------- YORUM_PANEL ----------
(function () {
  const $y = (x) => document.querySelector(x); if (!$y('#yList')) return;
  let GERCEK = [], tab = 'bek';
  const AKT = Object.entries(typeof YORUMLAR !== 'undefined' ? YORUMLAR : {}).flatMap(([s, L]) => L.filter((x) => x.m).map((x) => ({ slug: s, puan: x.y, metin: x.m, k: x.k, tarih: x.t, durum: 'akt' })));
  const DUR = { bekliyor: ['Onay bekliyor', 'o'], onayli: ['Yayında', 'g'], red: ['Yayınlanmadı', ''], akt: ['Aktarılan', ''] };
  const ad = (s, x) => (typeof URUN !== 'undefined' && URUN[s] ? URUN[s][0] : (x && x.urun_ad) || s);
  function ciz() {
    const T = [['bek', 'Onay bekleyen', GERCEK.filter((x) => x.durum === 'bekliyor')], ['yay', 'Yayında', GERCEK.filter((x) => x.durum === 'onayli')], ['red', 'Yayınlanmayan', GERCEK.filter((x) => x.durum === 'red')], ['akt', 'Aktarılan', AKT]];
    $y('#yTabs').innerHTML = T.map(([k, l, L]) => `<button data-k="${k}" class="${k === tab ? 'on' : ''}">${l}<em>${L.length}</em></button>`).join('');
    const L = (T.find((x) => x[0] === tab) || T[0])[2];
    $y('#yList').innerHTML = '<tr><th>Ürün</th><th>Puan</th><th>Yorum</th><th>Müşteri</th><th>Tarih</th><th>Durum</th><th class="num"></th></tr>' + (L.slice(0, 200).map((x) => `<tr><td><div class="pn">${typeof URUN !== 'undefined' && URUN[x.slug] && typeof IMG === 'function' ? `<img class="pimg" src="${IMG(URUN[x.slug][5])}" alt="">` : ''}<span><a href="/${esc(x.slug)}" target="_blank" style="color:inherit">${esc(ad(x.slug, x))}</a></span></div></td><td style="color:#f5a623;white-space:nowrap">${'★'.repeat(x.puan)}<span style="color:#d6ddd5">${'★'.repeat(5 - x.puan)}</span></td><td style="max-width:380px">${esc(x.metin || '—')}</td><td>${esc(x.k || '')}${x.eposta ? `<br><small style="color:var(--muted)">${esc(x.eposta)}</small>` : ''}${x.siparis_no ? `<br><small style="color:var(--muted)">Sipariş #${esc(x.siparis_no)}</small>` : ''}</td><td>${esc(String(x.tarih || '').slice(0, 10))}</td><td><span class="tag ${(DUR[x.durum] || [])[1] || ''}">${(DUR[x.durum] || [x.durum])[0]}</span></td>
      <td class="num" style="white-space:nowrap">${x.id ? `${x.durum !== 'onayli' ? `<button class="btn blue" data-yo="${esc(x.id)}" data-d="onayli" style="height:32px">Yayınla</button>` : ''}${x.durum !== 'red' ? `<button class="btn" data-yo="${esc(x.id)}" data-d="red" style="height:32px">Yayınlama</button>` : ''}<button class="btn" data-ys="${esc(x.id)}" style="height:32px;color:var(--red)">Sil</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="7" style="padding:20px;color:var(--muted)">Bu sekmede yorum yok.</td></tr>');
    const top = [...GERCEK.filter((x) => x.durum === 'onayli'), ...AKT];
    $y('#yK').innerHTML = [['Sitede yazılan', GERCEK.length], ['Onay bekleyen', GERCEK.filter((x) => x.durum === 'bekliyor').length], ['Yayında (toplam)', top.length], ['Ortalama puan', top.length ? (top.reduce((t, x) => t + x.puan, 0) / top.length).toLocaleString('tr-TR', { maximumFractionDigits: 1 }) + ' ★' : '—']].map(([l, v]) => `<div class="seg"><small>${l}</small><b>${v}</b></div>`).join('');
    const bd = document.getElementById('bdYorum'); if (bd) bd.textContent = GERCEK.filter((x) => x.durum === 'bekliyor').length;
  }
  async function yukle() { try { GERCEK = await sipApi('/reviews', 'GET'); } catch (e) { GERCEK = []; } ciz(); }
  $y('#yTabs').onclick = (e) => { const b = e.target.closest('button'); if (b) { tab = b.dataset.k; ciz(); } };
  $y('#yList').onclick = async (e) => { const o = e.target.closest('[data-yo]'), d = e.target.closest('[data-ys]');
    try { if (o) { o.disabled = true; await sipApi('/reviews/' + o.dataset.yo, 'PATCH', { durum: o.dataset.d }); await yukle(); }
      if (d && confirm('Bu yorum kalıcı olarak silinsin mi?')) { await sipApi('/reviews/' + d.dataset.ys, 'DELETE'); await yukle(); } } catch (er) { alert(er.message); } };
  yukle();
})();
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w').write(s); print('yorum panel ok')
