// Tema havuzu, çapraz şablon setleri (scripts/tema-capraz-sablon.py): Tohum sitesinde "pompa", Pompa sitesinde "tohum" teması.
// Tema yalnız görünümü getirir; menü, kategori kartları, alt bilgi kategorileri ve ana sayfa rafları sitenin KENDİ kategori ağacından dolar.
// Şablondaki işaretçiler: <!--TEMA_MENU--> <!--TEMA_MOBIL--> <!--TEMA_KAT_LI--> <!--TEMA_KATS--> <!--TEMA_HERO--> <!--TEMA_KATKART--> <!--TEMA_SAYFA-->
// A = { kat: [{ k, ad, kisa, img, link, alt: [{ ad, link, img?, kisa? }] }], hero: [img | { img, link, ad }], cok: [slug], sayfa: html }
//   (yayın betikleri tema-capraz-sablon.py agac_verisi() çıktısını pakete koyar)
// Tek ana kategorisi olan sitede (ör. Pompa sitesi) alt kategoriler menüde ve kartlarda ana kategori gibi gösterilir.
// Sayfaya window.TEMA_KAT = { k: [ad, kısa açıklama, [alt adları], bağlantı] }, TEMA_COK = [slug], TEMA_RAF = [[başlık, bağlantı, k, alt|null, kısa]] eklenir.
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const adres = (u) => { const s = String(u || '').trim(); return /^(https:\/\/|\/(?!\/))[^\s"'<>`]*$/.test(s) ? s : ''; };
const metin = (t, n) => String(t ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
const OK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
const jsonBetik = (o) => JSON.stringify(o).replace(/</g, '\\u003c').replace(/[\u2028\u2029]/g, (c) => '\\u' + c.charCodeAt(0).toString(16));

function agacOku(A) {
  const kat = [];
  for (const x of Array.isArray(A && A.kat) ? A.kat : []) {
    if (!x || !metin(x.ad, 80)) continue;
    const k = /^[a-z0-9-]{1,40}$/.test(String(x.k || '')) ? x.k : null; if (!k) continue;
    const link = adres(x.link) || '/kategori?k=' + k;
    const alt = (Array.isArray(x.alt) ? x.alt : []).filter((b) => b && metin(b.ad, 80)).slice(0, 40)
      .map((b) => ({ ad: metin(b.ad, 80), link: adres(b.link) || link + (link.includes('?') ? '&' : '?') + 'alt=' + encodeURIComponent(metin(b.ad, 80)), img: adres(b.img), kisa: metin(b.kisa, 200) }));
    kat.push({ k, ad: metin(x.ad, 80), kisa: metin(x.kisa, 300), img: adres(x.img), link, alt });
  }
  return kat;
}

export function agacDoldur(h, ns, A = {}) {
  if (!h || h.indexOf('<!--TEMA_') < 0) return h;
  const K = agacOku(A);
  // gösterim listesi: tek ana kategori ve birden çok alt kategori varsa alt kategoriler üst düzeyde
  const L = K.length === 1 && K[0].alt.length > 1 ? K[0].alt.map((b) => ({ k: K[0].k, a: b.ad, ad: b.ad, kisa: b.kisa, img: b.img, link: b.link, alt: [] }))
    : K.map((x) => ({ ...x, a: null }));
  const tohum = ns === 'tohum';
  const li = (x) => `<li><a href="${esc(x.link)}">${esc(x.ad)}</a></li>`;

  // masaüstü menü
  const sinir = tohum ? 8 : 6, ilk = L.length > sinir ? L.slice(0, sinir - 1) : L;
  const tumu = L.length > sinir ? `<li class="md"><a href="/kategori" class="mdl">Tüm kategoriler${OK}</a><div class="mega"><div class="wrap mg"><div class="ms"><div class="mh"><b>Tüm kategoriler</b><a href="/kategori">Tüm ürünler ›</a></div><ul style="columns:3;column-gap:28px">${L.map(li).join('')}</ul></div></div></div></li>` : '';
  const ogeler = ilk.map((x) => tohum && x.alt.length
    ? `<li class="md"><a href="${esc(x.link)}" class="mdl">${esc(x.ad)}${OK}</a><div class="mega"><div class="wrap mg"><div class="ms"><div class="mh"><b>${esc(x.ad)}</b><a href="${esc(x.link)}">Tümünü gör ›</a></div><ul${x.alt.length > 8 ? ' style="columns:2;column-gap:28px"' : ''}>${x.alt.map(li).join('')}</ul></div></div></div></li>`
    : `<li class="md"><a href="${esc(x.link)}" class="mdl">${esc(x.ad)}</a></li>`).join('');
  const menu = `<nav class="ust-nav" aria-label="Kategoriler"><ul>${ogeler}${tumu}</ul></nav>`;

  // telefon menüsü
  const ikon = (x) => (x.img ? `<img src="${esc(x.img)}" alt="" loading="lazy">` : '');
  const mobil = '\n   <a href="/kategori">Tüm ürünler</a>\n   ' + L.map((x) => tohum && x.alt.length
    ? `<details class="ac"><summary>${ikon(x)}${esc(x.ad)}</summary><div class="alt"><a href="${esc(x.link)}">Tüm ${esc(x.ad.toLocaleLowerCase('tr'))}</a>${x.alt.map((b) => `<a href="${esc(b.link)}">${esc(b.ad)}</a>`).join('')}</div></details>`
    : `<a href="${esc(x.link)}">${ikon(x)}${esc(x.ad)}</a>`).join('\n   ') + '\n  ';

  // ana sayfa tanıtım görselleri: A.hero, yoksa görselli kategoriler (en çok 3)
  let H = (Array.isArray(A.hero) ? A.hero : []).map((x, i) => (typeof x === 'string' ? { img: adres(x), link: (L[i] || {}).link || '/kategori', ad: (L[i] || {}).ad || '' } : { img: adres(x && x.img), link: adres(x && x.link) || (L[i] || {}).link || '/kategori', ad: metin(x && x.ad, 60) || (L[i] || {}).ad || '' })).filter((x) => x.img);
  if (!H.length) H = L.filter((x) => x.img).map((x) => ({ img: x.img, link: x.link, ad: x.ad }));
  H = H.slice(0, 3);
  const hero = tohum
    ? H.map((x, i) => `<figure><a href="${esc(x.link)}"><img src="${esc(x.img)}" alt="${esc(x.ad)}"${i ? ' loading="lazy"' : ' fetchpriority="high"'}></a>${x.ad ? `<figcaption><b>${esc(x.ad)}</b></figcaption>` : ''}</figure>`).join('')
    : H.map((x, i) => `<a href="${esc(x.link)}"><img src="${esc(x.img)}" alt="${esc(x.ad)}" width="420" height="520"${i ? ' loading="lazy"' : ' fetchpriority="high"'}>${x.ad ? `<span>${esc(x.ad)}</span>` : ''}</a>`).join('');

  // kategori kartları (görsel yoksa sade yer tutucu kutu)
  const say = (x) => esc(x.k + (x.a ? '|' + x.a : ''));
  const kart = tohum
    ? L.map((x) => `<a class="cat${x.img ? '' : ' yer'}" href="${esc(x.link)}">${x.img ? `<img loading="lazy" src="${esc(x.img)}" alt="${esc(x.ad)}">` : ''}<span class="tx"><span><b>${esc(x.ad)}</b><small data-say="${say(x)}"></small></span><span class="go">→</span></span></a>`).join('')
    : L.map((x) => `<a href="${esc(x.link)}"><span class="g${x.img ? '' : ' yer'}">${x.img ? `<img src="${esc(x.img)}" alt="${esc(x.ad)}" width="520" height="520" loading="lazy">` : ''}</span><span class="m"><b>${esc(x.ad)}</b>${x.kisa ? `<small>${esc(x.kisa)}</small>` : `<small data-say="${say(x)}"></small>`}<i>İncele →</i></span></a>`).join('');

  const TK = {}; for (const x of K) if (!TK[x.k]) TK[x.k] = [x.ad, x.kisa, x.alt.map((b) => b.ad), x.link];
  const cok = (Array.isArray(A.cok) ? A.cok : []).filter((s) => /^[a-z0-9-]{2,160}$/.test(String(s))).slice(0, 24);
  const raf = L.map((x) => [x.ad, x.link, x.k, x.a, x.kisa]);
  const betik = `<script>window.TEMA_KAT=${jsonBetik(TK)};window.TEMA_COK=${jsonBetik(cok)};window.TEMA_RAF=${jsonBetik(raf)};</script>`;

  const R = { '<!--TEMA_MENU-->': menu, '<!--TEMA_MOBIL-->': mobil, '<!--TEMA_KAT_LI-->': L.slice(0, 12).map(li).join(''), '<!--TEMA_KATS-->': L.map((x) => `<a href="${esc(x.link)}">${esc(x.ad)}</a>`).join(''),
    '<!--TEMA_HERO-->': hero, '<!--TEMA_KATKART-->': kart, '<!--TEMA_SAYFA-->': typeof A.sayfa === 'string' ? A.sayfa : '' };
  h = h.replace(/<!--TEMA_(MENU|MOBIL|KAT_LI|KATS|HERO|KATKART|SAYFA)-->/g, (m) => R[m]);
  const i = h.indexOf('<head>');
  return i >= 0 ? h.slice(0, i + 6) + betik + h.slice(i + 6) : betik + h;
}
