# Pet Shop kategori sayfası filtreleri: TE/İP filtre motorunu (G, gGecer, gGrup, gF, gCiz) yerinde genişletir.
# Arayüz aynı kalır (onay kutulu listeler, sayılar, telefonda alt pencere); gruplar pet shop'a özgüdür.
import re

GF = r"""function gF() {
  const O = (s) => psOz(s), grpV = (k) => { const m = {}; GSL.forEach((s) => O(s)[k].forEach((v) => { m[v] = 1; })); const L = Object.keys(m); const sr = (window.PS_SIRA || {})[k]; return (sr ? sr.filter((v) => m[v]) : L.sort((a, b) => a.localeCompare(b, 'tr'))).map((v) => [v, v]); };
  const grp = (b, k, ac) => { const v = grpV(k); return v.length ? gGrup(b, k, v, (s, x) => O(s)[k].includes(x), ac) : ''; };
  const sira = window.PS_KAT && PS_KAT[KK] ? PS_KAT[KK][2] : [];
  const altlar = [...new Set(GSL.flatMap((s) => ALTM[s] || []).filter(Boolean))].sort((a, b) => ((sira.indexOf(a) + 1) || 99) - ((sira.indexOf(b) + 1) || 99) || a.localeCompare(b, 'tr'));
  const turler = [...new Set(GSL.map((s) => katOf2(s)))].filter((k) => window.PS_KAT && PS_KAT[k]);
  const markalar = [...new Set(GSL.map((s) => URUN[s][1]).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'tr'));
  const acik = (k) => G[k].size > 0;
  $('#fBox').innerHTML = (KK !== 'ara' && KK !== 'marka' || turler.length < 2 ? '' : gGrup('Tür', 'tur', turler.map((k) => [k, PS_KAT[k][0]]), (s, v) => katOf2(s) === v))
    + ((KK === 'ara' || KK === 'marka') && altlar.length > 1 ? gGrup('Kategori', 'alt', altlar.map((a) => [a, a]), (s, v) => (ALTM[s] || []).includes(v)) : '')
    + grp('Mama tipi', 'tip', true)
    + grp('Yaş dönemi', 'yas', true)
    + grp('Özel ihtiyaç', 'ozel', acik('ozel'))
    + grp('Ana protein / tat', 'tat', acik('tat'))
    + grp('Ambalaj / ağırlık', 'agr', acik('agr'))
    + (KK === 'marka' || markalar.length < 2 ? '' : gGrup('Marka', 'marka', markalar.map((m) => [m, m]), (s, v) => URUN[s][1] === v))
    + fiyatGrup(GSL.map((s) => URUN[s][2]), G.pr, (rg) => gSay((s) => gGecer(s, 'pr') && aralikta(URUN[s][2], new Set([rg]))), 'gk', 'gMin', 'gMax', 'gGo', G.min, G.max)
    + (GSL.some((s) => YC[s]) ? `<details class="fg3"><summary>Puan</summary><div class="op"><label><input type="radio" name="gpu" data-gpu="0" ${!G.puan ? 'checked' : ''}>Tümü</label><label><input type="radio" name="gpu" data-gpu="4.5" ${G.puan === 4.5 ? 'checked' : ''}><span style="color:#f5a300">★★★★½</span> ve üzeri<em>${gSay((s) => YC[s] && YC[s][1] >= 4.5)}</em></label></div></details>` : '')
    + `<div class="fg3 psTek"><label><input type="checkbox" id="gStok" ${G.stok ? 'checked' : ''}>Stokta olanlar<em>${gSay((s) => URUN[s][4] && gGecer(s))}</em></label>`
    + (GSL.some((s) => psInd(s) > 0) ? `<label><input type="checkbox" id="gInd" ${G.ind ? 'checked' : ''}>İndirimli ürünler<em>${gSay((s) => psInd(s) > 0 && gGecer(s))}</em></label>` : '') + '</div>';
  if (window.psFbSonra) psFbSonra();
}
function psCip() { const a0 = new URLSearchParams(location.search).get('alt'); if (a0 && !G.alt.has(a0) && window.PS_KAT && PS_KAT[KK] && $('#kH').textContent === a0) { $('#kH').textContent = PS_KAT[KK][0]; $('#kC').textContent = PS_KAT[KK][0]; }
  const el = $('#psHiz'); if (!el) return; const n0 = GSL.filter((s) => gGecer(s)).length; const A = [];
  [['tip', 3], ['yas', 3], ['ozel', 3]].forEach(([k, m]) => { const say = {}; GSL.forEach((s) => { if (gGecer(s, k)) psOz(s)[k].forEach((v) => { say[v] = (say[v] || 0) + 1; }); }); [...G[k]].forEach((v) => { if (!say[v]) say[v] = 0.5; }); Object.keys(say).sort((a, b) => say[b] - say[a]).slice(0, m).forEach((v) => { if (G[k].has(v) || say[v] >= 1 && say[v] < n0) A.push([k, v]); }); });
  const nSt = GSL.filter((s) => URUN[s][4] && gGecer(s)).length; // stokta olanlar: kataloğun büyük kısmı stoksuz olabilir, tek dokunuşla süzülür
  el.innerHTML = (G.stok || (nSt && nSt < n0) ? `<button type="button" data-psh="stok|" aria-pressed="${G.stok}" class="psSt${G.stok ? ' on' : ''}">Stokta olanlar <small>${nSt}</small></button>` : '')
    + A.map(([k, v]) => `<button type="button" data-psh="${k}|${esc(v)}" aria-pressed="${G[k].has(v)}" class="${G[k].has(v) ? 'on' : ''}">${esc(v)}</button>`).join('');
  el.hidden = !el.innerHTML || !n0 && !A.some(([k, v]) => G[k].has(v)) && !G.stok; }
"""

def uygula(h):
    def R(a, b, n=1):
        nonlocal h
        assert a in h, 'filtre: bulunamadı: ' + a[:70]
        h = h.replace(a, b, n)
    R("const G = { alt: new Set(), ay: new Set(), marka: new Set(), pk: new Set(), zaman: new Set(), pr: new Set(), puan: 0, stok: false, min: '', max: '' };",
      "const G = { alt: new Set(), ay: new Set(), marka: new Set(), pk: new Set(), zaman: new Set(), pr: new Set(), tur: new Set(), yas: new Set(), ozel: new Set(), tat: new Set(), agr: new Set(), tip: new Set(), ind: false, puan: 0, stok: false, min: '', max: '' };")
    R("function gGecer(s, haric) {", "{ const a0 = new URLSearchParams(location.search).get('alt'); if (a0) G.alt.add(a0); }\nfunction gGecer(s, haric) {")
    R("  if (haric !== 'marka' && G.marka.size",
      "  if (haric !== 'tur' && G.tur.size && !G.tur.has(katOf2(s))) return false;\n"
      "  { const O = psOz(s); for (const k of ['yas', 'ozel', 'tat', 'agr', 'tip']) if (haric !== k && G[k].size && !O[k].some((v) => G[k].has(v))) return false; }\n"
      "  if (G.ind && !(psInd(s) > 0)) return false;\n  if (haric !== 'marka' && G.marka.size")
    i = h.index('function gF() {'); j = h.index('function gCiz() {')
    h = h[:i] + GF + h[j:]
    # sıralama: önerilen · fiyat artan/azalan · indirim oranı · yeni
    R('<option value="oner">Önerilen</option><option value="cok">Çok satanlar</option><option value="puan">En yüksek puan</option><option value="ucuz">Fiyat: artan</option><option value="pahali">Fiyat: azalan</option>',
      '<option value="oner">Önerilen</option><option value="ucuz">Fiyat: artan</option><option value="pahali">Fiyat: azalan</option><option value="indirim">İndirim oranı</option><option value="yeni">En yeniler</option>')
    R(".sort(so === 'cok' ?", ".sort(so === 'indirim' ? (a, b) => psInd(b) - psInd(a) : so === 'yeni' ? (a, b) => psYeni(b) - psYeni(a) : so === 'cok' ?")
    R("const sk = (s) => sezon(s) * 10 +", "const sk = (s) => (URUN[s][5] && !/ps-yer/.test(URUN[s][5]) ? 3 : 0) + psInd(s) * 2 +")
    # sıralama kutusunun görünür etiketi ("Önerilen" tek başına sıralama olduğu anlaşılmıyordu)
    h = re.sub(r'(<select id="sort" aria-label="Sırala">.*?</select>)', r'<label class="psSira"><span>Sırala:</span>\1</label>', h, count=1, flags=re.S)
    # etkin filtre çipleri
    R("const akt = [...['alt', 'marka', 'pk'].flatMap((k) => [...G[k]].map((v) => [k, v, v])),",
      "const akt = [...[...G.tur].map((v) => ['tur', v, (window.PS_KAT && PS_KAT[v] ? PS_KAT[v][0] : v)]), ...['alt', 'tip', 'yas', 'ozel', 'tat', 'agr', 'marka', 'pk'].flatMap((k) => [...G[k]].map((v) => [k, v, v])), ...(G.ind ? [['ind', '', 'İndirimli']] : []),")
    R("'<button class=\"clr\" data-grk=\"hepsi\">Tümünü temizle</button>'", "'<button class=\"clr\" data-grk=\"hepsi\">Temizle</button>'")
    R("  gF();\n}", "  gF(); psCip();\n}")
    R("['alt', 'marka', 'pk', 'zaman', 'ay', 'pr'].forEach((x) => G[x].clear()); G.puan = 0;",
      "['alt', 'marka', 'pk', 'zaman', 'ay', 'pr', 'tur', 'yas', 'ozel', 'tat', 'agr', 'tip'].forEach((x) => G[x].clear()); G.ind = false; G.puan = 0;")
    R("else if (k === 'stok') G.stok = false;", "else if (k === 'stok') G.stok = false; else if (k === 'ind') G.ind = false;")
    R("else if (t.id === 'gMin' || t.id === 'gMax')", "else if (t.id === 'gInd') { G.ind = t.checked; gCiz(); }\n    else if (t.id === 'gMin' || t.id === 'gMax')")
    R("else if (b.dataset.grk) {", "else if (b.dataset.psh) { const i = b.dataset.psh.indexOf('|'), k = b.dataset.psh.slice(0, i), v = b.dataset.psh.slice(i + 1); if (k === 'stok') G.stok = !G.stok; else G[k].has(v) ? G[k].delete(v) : G[k].add(v); gCiz(); }\n    else if (b.dataset.grk) {")
    # hızlı etiket çipleri: ızgaranın üstünde, gerçek filtreye bağlı
    R('<div class="grid3" id="grid"></div>', '<div class="psHiz" id="psHiz" hidden></div><div class="grid3" id="grid"></div>')
    # ilk boyamadaki TE metni (JS hemen değiştirir; yine de pet metni)
    h = re.sub(r'<span id="kC">[^<]*</span>', '<span id="kC">Ürünler</span>', h, count=1)
    h = re.sub(r'<h1 id="kH">[^<]*</h1><p id="kP">[^<]*</p>', '<h1 id="kH">Ürünler</h1><p id="kP"></p>', h, count=1)
    return h
