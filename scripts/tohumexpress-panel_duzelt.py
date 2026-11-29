# Panel düzeltmeleri (PANEL_DUZELT): Genel Bakış tarih düğmeleri (Bugün / 7 gün / Bu ay / 30 gün) gerçek siparişlerle çalışır;
# Kategoriler sayfası sabit örnek yerine canlı ürün verisinden (ana + alt kategori, ürün sayısı, "Ürünleri gör" / "Sitede aç").
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'PANEL_DUZELT' in s:
    print('zaten'); raise SystemExit
# Kategoriler: örnek "kategori ekle" formu ve sürükleme notu kalkar (kategoriler site yapısında tanımlı)
a = """<div class="r"><button class="btn pri" onclick="document.getElementById('newCat').style.display='flex'">+ Kategori ekle</button></div>"""
assert s.count(a) == 1; s = s.replace(a, '', 1)
import re
s, n = re.subn(r'<div class="card" id="newCat".*?Oluştur</button>\s*</div>\s*(?=<div class="card" style="padding:0"><div class="tree" id="tree">)', '', s, count=1, flags=re.S); assert n == 1
a = '<p style="color:var(--muted);font-size:13px">Sıralamak için satırları sürükleyin. Otomatik kurallı kategoriler (ör. “Bu ay ekilen tohumlar”) her ay kendiliğinden güncellenir.</p>'
assert s.count(a) == 1
s = s.replace(a, '<p style="color:var(--muted);font-size:13px">Kategoriler ve alt kategoriler sitenin yapısında tanımlıdır; ürün sayıları canlı katalogdan gelir. Bir ürünün kategorisini ürün düzenleme ekranından değiştirebilirsiniz.</p>', 1)
JS = r"""
// ---------- PANEL_DUZELT ----------
// Genel Bakış: dönem düğmeleri
(function () {
  const kutu = document.querySelector('#v-genel .rngs'); if (!kutu) return;
  const B = [...kutu.querySelectorAll('button')]; const kod = ['bugun', '7', 'ay', '30']; B.forEach((b, i) => b.dataset.r = kod[i]);
  const tl0 = (n) => '₺' + Math.round(n).toLocaleString('tr-TR');
  function ciz(r) {
    const G0 = (window.GERCEK && window.GERCEK.siparisler) || [], gec = (o) => !['iptal', 'iade'].includes(o.status), simdi = new Date();
    let bas, onceBas, ad, oncAd;
    if (r === 'bugun') { bas = new Date(simdi.getFullYear(), simdi.getMonth(), simdi.getDate()); onceBas = new Date(bas - 864e5); ad = 'bugün'; oncAd = 'dün'; }
    else if (r === 'ay') { bas = new Date(simdi.getFullYear(), simdi.getMonth(), 1); onceBas = new Date(simdi.getFullYear(), simdi.getMonth() - 1, 1); ad = 'bu ay'; oncAd = 'geçen ay aynı süre'; }
    else { const g = +r; bas = new Date(simdi - g * 864e5); onceBas = new Date(simdi - 2 * g * 864e5); ad = 'son ' + g + ' gün'; oncAd = 'önceki ' + g + ' gün'; }
    const sure = simdi - bas, onceBit = r === 'ay' ? new Date(+onceBas + sure) : bas;
    const ara = (a, b) => G0.filter((o) => { const t = Date.parse(o.created_at); return t >= a && t < b && gec(o); });
    const Bx = ara(+bas, +simdi + 1), Ox = ara(+onceBas, +onceBit), ct = (L) => L.reduce((t, o) => t + (+o.total || 0), 0);
    const fark = (a, b, para) => b ? `<span class="delta ${a >= b ? 'up' : 'down'}">%${Math.abs((a - b) / b * 100).toLocaleString('tr-TR', { maximumFractionDigits: 1 })}</span> <small>${oncAd}: ${para ? tl0(b) : b}</small>` : `<small>${ad}</small>`;
    const kb = G0.filter((o) => o.status === 'hazirlaniyor' && !o.shipment).length;
    const el = document.getElementById('gKpi'); if (el) el.innerHTML = `<div class="kp"><span class="l">Toplam ciro</span><div class="v">${tl0(ct(Bx))}</div>${fark(ct(Bx), ct(Ox), 1)}</div><div class="kp"><span class="l">Sipariş adedi</span><div class="v">${Bx.length}</div>${fark(Bx.length, Ox.length)}</div><div class="kp"><span class="l">Ortalama sepet</span><div class="v">${tl0(Bx.length ? ct(Bx) / Bx.length : 0)}</div><small>${ad}</small></div><div class="kp"><span class="l">Kargo bilgisi bekleyen</span><div class="v">${kb}</div><small>Hazırlanıyor durumunda, takip numarası girilmemiş</small></div>`;
    B.forEach((b) => b.classList.toggle('on', b.dataset.r === r));
  }
  kutu.onclick = (e) => { const b = e.target.closest('button[data-r]'); if (b) ciz(b.dataset.r); };
  window.gDonem = ciz;
})();

// Kategoriler: canlı katalogdan
const KAT_AD = { fide: 'Fideler', sebze: 'Sebze Tohumları', ata: 'Ata Tohumları', aroma: 'Aromatik & Yeşillik', cicek: 'Çiçek Tohumları', cim: 'Çim & Yonca', meyve: 'Meyve Tohumu', set: 'Aylık Tohum Setleri', toprak: 'Topraklar', gubre: 'Gübreler', yatak: 'Bahçe Yatakları ve Kuleleri', saksi: 'Saksılar', ekipman: 'Bahçe Ekipmanları', hasere: 'Halk Sağlığı Ürünleri', pompa: 'İlaçlama Pompaları' };
const KAT_KOD = Object.fromEntries(Object.entries(KAT_AD).map(([k, v]) => [v, k]));
const urunKat = (p) => p.category ? (KAT_AD[p.category] || p.category) : (typeof URUN !== 'undefined' && URUN[p.slug] && typeof katOf === 'function' ? katOf(p.slug) : 'Kategorisiz');
async function katCiz() {
  const t = document.getElementById('tree'); if (!t) return;
  if (!PL) { t.innerHTML = '<div style="padding:20px;color:var(--muted)">Kategoriler yükleniyor…</div>'; if (PL === null) { PL = false; await pYukle(); } else { setTimeout(katCiz, 400); return; } }
  if (!PL || !PL.length) { t.innerHTML = '<div style="padding:20px;color:var(--muted)">Ürün bulunamadı.</div>'; return; }
  const A = {}; PL.forEach((p) => { if (p.active === false) return; const k = urunKat(p); const a = A[k] || (A[k] = { n: 0, alt: {} }); a.n++; (p.subcategories || []).forEach((x) => { a.alt[x] = (a.alt[x] || 0) + 1; }); });
  const site = (k, alt) => '/kategori?k=' + encodeURIComponent(KAT_KOD[k] || '') + (alt ? '&alt=' + encodeURIComponent(alt) : '');
  const btn = (k, alt) => `<span style="display:flex;gap:6px;justify-content:flex-end;flex-wrap:wrap"><button class="btn" style="height:30px" onclick="katUrun(${JSON.stringify(k).replace(/"/g, '&quot;')})">Ürünleri gör</button>${KAT_KOD[k] ? `<a class="btn" style="height:30px" href="${site(k, alt)}" target="_blank" rel="noopener">Sitede aç ↗</a>` : ''}</span>`;
  t.innerHTML = '<div class="row" style="font-size:12px;color:var(--muted);font-weight:600"><span></span><span>Kategori</span><span>Ürün</span><span>Tür</span><span></span></div>' + Object.entries(A).sort((a, b) => b[1].n - a[1].n).map(([k, a]) => `<div class="row"><span class="h"></span><b>${esc(k)}</b><span>${a.n}</span><span><span class="tag g">Ana kategori</span></span>${btn(k)}</div>` + Object.entries(a.alt).sort((x, y) => y[1] - x[1]).map(([x, n]) => `<div class="row child"><span class="h"></span><span>${esc(x)}</span><span>${n}</span><span><span class="tag">Alt kategori</span></span>${btn(k, x)}</div>`).join('')).join('');
}
function katUrun(k) { location.hash = '#urunler'; setTimeout(() => { const f = document.getElementById('catF'); if (f) { if (![...f.options].some((o) => o.value === k)) f.insertAdjacentHTML('beforeend', `<option>${esc(k)}</option>`); f.value = k; f.dispatchEvent(new Event('change')); } }, 50); }
addEventListener('hashchange', () => { if (location.hash === '#kategoriler') katCiz(); }); if (location.hash === '#kategoriler') setTimeout(katCiz, 300);
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
# Ürün listesinde kategori: önce ürünün kayıtlı kategorisi (pompa sitesinde ve yeni ürünlerde doğru ad)
a = "k: URUN[p.slug] ? katOf(p.slug) : '—',"
assert s.count(a) == 1; s = s.replace(a, "k: urunKat(p),", 1)
a = "$('#catF').innerHTML += KATLER.map((k) => `<option>${k}</option>`).join('');"
assert s.count(a) == 1; s = s.replace(a, "/* kategori seçenekleri ürünler yüklenince canlı veriden doldurulur (PANEL_DUZELT) */", 1)
a = "PL = L; }"
assert s.count(a) == 1; s = s.replace(a, "PL = L; try { const f = $('#catF'), v = f.value; f.innerHTML = '<option value=\"\">Kategori: tümü</option>' + [...new Set(L.map(urunKat))].sort((x, y) => x.localeCompare(y, 'tr')).map((k) => `<option>${esc(k)}</option>`).join(''); f.value = v; } catch (e) {} }", 1)
open(P, 'w', encoding='utf-8').write(s); print('panel düzelt ok')
