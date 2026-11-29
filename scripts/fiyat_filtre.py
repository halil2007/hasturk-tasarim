# Kategori sayfası fiyat filtresi: kategorinin fiyatlarına göre otomatik aralıklar (onay kutusu + ürün sayısı), en az/en çok + git (FIYAT_ARALIK)
p = '/tmp/claude-0/-home-user-hasturk-tasarim/9bcdfcf6-a401-5bad-947a-f41bd64ca3e4/scratchpad/kategori.py'
t = open(p).read()
if 'FIYAT_ARALIK' in t:
    print('zaten'); raise SystemExit
def r(a, b):
    global t
    assert a in t, a[:80]
    t = t.replace(a, b, 1)
# durum
r("const F = { alt: new Set(), kul: new Set(), ic: new Set(), amb: new Set(), marka: new Set(), puan: 0, stok: false, min: '', max: '' };",
  "const F = { alt: new Set(), kul: new Set(), ic: new Set(), amb: new Set(), marka: new Set(), pr: new Set(), puan: 0, stok: false, min: '', max: '' };")
r("const G = { alt: new Set(), ay: new Set(), marka: new Set(), pk: new Set(), zaman: new Set(), puan: 0, stok: false, min: '', max: '' };",
  "const G = { alt: new Set(), ay: new Set(), marka: new Set(), pk: new Set(), zaman: new Set(), pr: new Set(), puan: 0, stok: false, min: '', max: '' };")
# süzgeç
r("  if (F.min !== '' && f < +F.min) return false; if (F.max !== '' && f > +F.max) return false;",
  "  if (F.min !== '' && f < +F.min) return false; if (F.max !== '' && f > +F.max) return false;\n  if (haric !== 'pr' && F.pr.size && !aralikta(f, F.pr)) return false;")
r("  if (G.min !== '' && f < +G.min) return false; if (G.max !== '' && f > +G.max) return false;",
  "  if (G.min !== '' && f < +G.min) return false; if (G.max !== '' && f > +G.max) return false;\n  if (haric !== 'pr' && G.pr.size && !aralikta(f, G.pr)) return false;")
# görünüm (toprak modu)
eski = """    + `<details class="fg3" open><summary>Fiyat</summary><div class="prc"><input id="pMin" inputmode="numeric" placeholder="En az ₺" value="${F.min}"><span>–</span><input id="pMax" inputmode="numeric" placeholder="En çok ₺" value="${F.max}"></div><div class="chipsz">${[[0, 250], [250, 500], [500, 1000], [1000, '']].map(([a, b]) => `<button data-pr="${a}-${b}">${b === '' ? a + ' ₺ ve üzeri' : a + '–' + b + ' ₺'}</button>`).join('')}</div></details>`"""
r(eski, """    + fiyatGrup(SL.map((s) => URUN[s][2]), F.pr, (rg) => say((s) => gecer(s, 'pr') && aralikta(URUN[s][2], new Set([rg]))), 'k', 'pMin', 'pMax', 'pGo', F.min, F.max)""")
eski2 = """    + `<details class="fg3" open><summary>Fiyat</summary><div class="prc"><input id="gMin" inputmode="numeric" placeholder="En az ₺" value="${G.min}"><span>–</span><input id="gMax" inputmode="numeric" placeholder="En çok ₺" value="${G.max}"></div><div class="chipsz">${[[0, 75], [75, 150], [150, 500], [500, '']].map(([a, b]) => `<button data-gpr="${a}-${b}">${b === '' ? a + ' ₺ ve üzeri' : a + '–' + b + ' ₺'}</button>`).join('')}</div></details>`"""
r(eski2, """    + fiyatGrup(GSL.map((s) => URUN[s][2]), G.pr, (rg) => gSay((s) => gGecer(s, 'pr') && aralikta(URUN[s][2], new Set([rg]))), 'gk', 'gMin', 'gMax', 'gGo', G.min, G.max)""")
# yardımcılar: ilk modun başına
YARD = r"""
// FIYAT_ARALIK: kategorideki fiyatlardan "yuvarlak" sınırlarla 4–6 aralık
const YUV = [10, 20, 25, 50, 75, 100, 150, 200, 250, 300, 400, 500, 750, 1000, 1500, 2000, 2500, 3000, 4000, 5000, 7500, 10000, 15000, 20000, 30000, 50000];
function araliklar(P) {
  P = P.filter((x) => x > 0).sort((a, b) => a - b); if (P.length < 4) return [];
  const s = []; [1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6].forEach((q) => { const v = P[Math.floor(q * (P.length - 1))], y = YUV.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a); if (y > P[0] && y < P[P.length - 1] && !s.includes(y)) s.push(y); });
  s.sort((a, b) => a - b); const L = []; let a = 0; s.forEach((b) => { L.push(a + '-' + b); a = b; }); L.push(a + '-'); return L;
}
const aralikta = (f, S) => [...S].some((r) => { const [a, b] = r.split('-'); return f >= +a && (b === '' || f < +b); });
const tlx = (n) => (+n).toLocaleString('tr-TR');
const aralikAd = (r) => { const [a, b] = r.split('-'); return b === '' ? tlx(a) + ' TL ve üzeri' : tlx(a) + ' – ' + tlx(b) + ' TL'; };
function fiyatGrup(P, SEC, say_, k, idMin, idMax, idGo, mn, mx) {
  const L = araliklar(P);
  return `<details class="fg3" open><summary>Fiyat</summary><div class="op">${L.map((r) => { const n = say_(r); return `<label class="${n || SEC.has(r) ? '' : 'dis'}"><input type="checkbox" data-${k}="pr" value="${r}" ${SEC.has(r) ? 'checked' : ''} ${n || SEC.has(r) ? '' : 'disabled'}>${aralikAd(r)}<em>${n}</em></label>`; }).join('')}</div>
   <div class="prc2"><input id="${idMin}" inputmode="numeric" placeholder="En az" value="${mn}" aria-label="En az fiyat"><span>–</span><input id="${idMax}" inputmode="numeric" placeholder="En çok" value="${mx}" aria-label="En çok fiyat"><button type="button" id="${idGo}" aria-label="Fiyatı uygula">›</button></div></details>`;
}
"""
r("// --- Akıllı sıralama (müşteri görmez)", YARD + "// --- Akıllı sıralama (müşteri görmez)")
# git düğmesi (en az / en çok)
r("document.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return;\n  if (b.dataset.amb)",
  "document.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return;\n  if (b.id === 'pGo') { F.min = $('#pMin').value.replace(/\\D/g, ''); F.max = $('#pMax').value.replace(/\\D/g, ''); ciz(); return; }\n  if (b.id === 'gGo' && typeof gCiz === 'function') { G.min = $('#gMin').value.replace(/\\D/g, ''); G.max = $('#gMax').value.replace(/\\D/g, ''); gCiz(); return; }\n  if (b.dataset.amb)")
# etkin filtre çipleri ve temizle
t = t.replace("const akt = [...['alt', 'kul', 'ic', 'amb', 'marka'].flatMap((k) => [...F[k]].map((v) => [k, v, v]))", "const akt = [...['alt', 'kul', 'ic', 'amb', 'marka'].flatMap((k) => [...F[k]].map((v) => [k, v, v])), ...[...F.pr].map((v) => ['pr', v, aralikAd(v)])", 1)
t = t.replace("if (k === 'hepsi') { ['alt', 'kul', 'ic', 'amb', 'marka'].forEach((x) => F[x].clear());", "if (k === 'hepsi') { ['alt', 'kul', 'ic', 'amb', 'marka', 'pr'].forEach((x) => F[x].clear());", 1)
t = t.replace("const akt = [...['alt', 'marka', 'pk'].flatMap((k) => [...G[k]].map((v) => [k, v, v]))", "const akt = [...['alt', 'marka', 'pk'].flatMap((k) => [...G[k]].map((v) => [k, v, v])), ...[...G.pr].map((v) => ['pr', v, aralikAd(v)])", 1)
t = t.replace("if (k === 'hepsi') { ['alt', 'marka', 'pk', 'zaman', 'ay'].forEach((x) => G[x].clear());", "if (k === 'hepsi') { ['alt', 'marka', 'pk', 'zaman', 'ay', 'pr'].forEach((x) => G[x].clear());", 1)
# biçim
r("CSS='''", "CSS='''\n  .prc2 { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr) 44px; gap: 6px; align-items: center; margin-top: 10px; } .prc2 input { height: 42px; min-width: 0; border: 1.5px solid var(--line); border-radius: 10px; padding: 0 10px; font-size: 14.5px; } .prc2 input:focus { outline: none; border-color: var(--g); } .prc2 span { color: var(--muted); }\n  .prc2 button { height: 42px; border: 0; border-radius: 10px; background: var(--g-dd); color: #fff; font-size: 22px; line-height: 1; cursor: pointer; }")
open(p, 'w').write(t)
print('ok')
