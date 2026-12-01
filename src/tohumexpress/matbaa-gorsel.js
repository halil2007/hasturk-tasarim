// Matbaa ve Promosyon teması — özgün görsel varlıklar (elle çizilmiş inline SVG; telifsiz, harici dosya yok).
// Renkler CSS değişkenlerinden gelir (tema:genel.renkler ile değişir), yoksa varsayılan palet kullanılır:
//   --mb-ana #1F6FEB · --mb-ana-koyu #1557C0 · --mb-ana-acik #E8F0FE · --mb-vurgu #FF6B4A · --mb-vurgu-acik #FFF0EC
//   --mb-basari #12A15A · --mb-kraft #C9A46B · --mb-metin #16202E · --mb-metin-2 #5B6678 · --mb-cizgi #E3E8EF · --mb-yuzey-2 #F2F5F9
// IKON / SUREC: 24px çizgi ikonlar (stroke currentColor, 1.75). SAHNE: 4:3 ürün illüstrasyonları (400×300).
// DESEN: hero arka planları. logoYerTutucu(): metin logo. bosGorsel(tip): ürün görseli yoksa sahne.

const ik = (d) => `<svg class="mbI" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${d}</svg>`;

// ---------- 1. Kategori ikonları ----------
export const IKON = {
  kartvizit: ik('<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7 10h5M7 13.5h8"/><circle cx="17" cy="10" r="1.2"/>'),
  brosur: ik('<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>'),
  'el-ilani': ik('<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4"/><path d="M9 11h7M9 14.5h7M9 18h4"/>'),
  sticker: ik('<path d="M20 12a8 8 0 1 1-8-8h3l5 5z"/><path d="M15 4v3a2 2 0 0 0 2 2h3"/><path d="M9 13.5c.8 1 1.8 1.5 3 1.5s2.2-.5 3-1.5"/>'),
  bayrak: ik('<path d="M5 21V3"/><path d="M5 4c3-1.5 5 1.5 8 0s4-1 6 0v9c-2-1-3-1.5-6 0s-5-1.5-8 0"/>'),
  kupa: ik('<path d="M5 7h11v9a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z"/><path d="M16 9h1.5a2.5 2.5 0 0 1 0 5H16"/><path d="M8 3.5c0 1 1 1 1 2M11.5 3.5c0 1 1 1 1 2"/>'),
  tekstil: ik('<path d="M8 3l-5 3 2 4 2-1v12h10V9l2 1 2-4-5-3c-.5 1.5-2 2.5-4 2.5S8.5 4.5 8 3z"/>'),
  kalem: ik('<path d="M15.5 4.5l4 4L9 19l-5 1 1-5z"/><path d="M13.5 6.5l4 4"/>'),
  katalog: ik('<path d="M4 5.5C6.5 4 9.5 4 12 5.5v14C9.5 18 6.5 18 4 19.5z"/><path d="M20 5.5C17.5 4 14.5 4 12 5.5v14c2.5-1.5 5.5-1.5 8 0z"/>'),
  ambalaj: ik('<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/><path d="M8 5.3l8 4.4"/>'),
  takvim: ik('<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="M8 14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01"/>'),
  promosyon: ik('<rect x="3.5" y="9" width="17" height="11" rx="1.5"/><path d="M12 9v11M3.5 13h17"/><path d="M12 9c-1.5-4-6-4-6-1.5S10 9 12 9c2 0 6 0 6-1.5S13.5 5 12 9z"/>'),
  'buyuk-format': ik('<rect x="2.5" y="4" width="19" height="12" rx="1.5"/><path d="M8 20h8M12 16v4"/><path d="M6 12.5l3.5-4 3 3 2-2 3.5 3"/>'),
  'kurumsal-kirtasiye': ik('<rect x="4" y="3" width="12" height="16" rx="1.5"/><path d="M7 7h6M7 10h6M7 13h4"/><path d="M19 8v12a1 1 0 0 1-1 1H8"/>'),
  'foto-baski': ik('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-8 9"/>'),
  etiket: ik('<path d="M3 12V4.5A1.5 1.5 0 0 1 4.5 3H12l9 9-9 9z"/><circle cx="8" cy="8" r="1.6"/>'),
  zarf: ik('<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="M3.5 7l8.5 6 8.5-6"/>'),
  antetli: ik('<path d="M6 3h12v18H6z"/><path d="M9 6.5h3.5"/><circle cx="15" cy="6.5" r="1"/><path d="M9 11h6M9 14h6M9 17h4"/>'),
  magnet: ik('<path d="M6 4v8a6 6 0 0 0 12 0V4h-4v8a2 2 0 0 1-4 0V4z"/><path d="M6 8h4M14 8h4"/>'),
  rollup: ik('<rect x="7" y="2.5" width="10" height="16" rx="1"/><path d="M5 21h14M12 18.5V21"/><path d="M9.5 6h5M9.5 9h5M9.5 12h3"/>'),
  branda: ik('<path d="M3 6h18v10H3z"/><circle cx="4.8" cy="7.8" r=".6"/><circle cx="19.2" cy="7.8" r=".6"/><circle cx="4.8" cy="14.2" r=".6"/><circle cx="19.2" cy="14.2" r=".6"/><path d="M7.5 11h9"/><path d="M3 16l-1 4M21 16l1 4"/>'),
  canta: ik('<path d="M5 8h14l-1 13H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/><path d="M9.5 13h5"/>'),
  defter: ik('<rect x="5" y="3" width="14" height="18" rx="1.5"/><path d="M5 7H3.5M5 11H3.5M5 15H3.5M5 19H3.5"/><path d="M9 3v18"/><path d="M12 8h4"/>'),
  menu: ik('<path d="M5 3h11a3 3 0 0 1 3 3v15H8a3 3 0 0 1-3-3z"/><path d="M5 18a3 3 0 0 1 3-3h11"/><path d="M9 7v3.5M8 7v2a1 1 0 0 0 2 0V7M13.5 7v4.5M13.5 7c1.2 0 1.5 1 1.5 2s-.5 1.5-1.5 1.5"/>'),
};

// ---------- 3. Özellik / süreç ikonları ----------
export const SUREC = {
  'hizli-uretim': ik('<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>'),
  'kargo-tarihi': ik('<path d="M2.5 7h11v9h-11z"/><path d="M13.5 10h4l3 3v3h-7"/><circle cx="6.5" cy="17.5" r="1.7"/><circle cx="17" cy="17.5" r="1.7"/><path d="M5.5 10.5h3M5.5 13h5"/>'),
  'dosya-yukle': ik('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M12 17v-6M9.5 13.5L12 11l2.5 2.5"/>'),
  'grafiker-onayi': ik('<circle cx="10" cy="8" r="3.5"/><path d="M3.5 20a6.5 6.5 0 0 1 11-4.7"/><path d="M15 18l2 2 4-4.5"/>'),
  'guvenli-odeme': ik('<path d="M12 3l7 3v5.5c0 4.5-3 8-7 9.5-4-1.5-7-5-7-9.5V6z"/><path d="M9 12l2 2 4-4"/>'),
  taksit: ik('<rect x="2.5" y="5" width="19" height="14" rx="2"/><path d="M2.5 9.5h19"/><path d="M6 15h2M10.5 15h2M15 15h2"/>'),
  'kurumsal-fatura': ik('<path d="M6 3h12v18l-2.5-1.5L13 21l-2-1.5L9 21l-2.5-1.5L6 21z"/><path d="M9 8h6M9 11.5h6M9 15h3"/>'),
  teklif: ik('<path d="M4 5h16v11H9l-5 4z"/><path d="M8.5 9.5h7M8.5 12.5h4"/>'),
  ekspres: ik('<circle cx="13" cy="13" r="7.5"/><path d="M13 9v4l2.5 2"/><path d="M2 9h4M3 13h2.5M2 17h4"/><path d="M11 3h4"/>'),
  'cevre-dostu': ik('<path d="M6 21c0-9 5-14 14-15-1 9-6 14-14 15z"/><path d="M6 21c3-4 6-7 10-10"/>'),
  'kesim-cizgisi': ik('<circle cx="6" cy="7" r="2.5"/><circle cx="6" cy="17" r="2.5"/><path d="M8 8.5L20 16M8 15.5L20 8"/>'),
  'renk-profili': ik('<circle cx="9" cy="9" r="5"/><circle cx="15" cy="9" r="5"/><circle cx="12" cy="15" r="5"/>'),
};

// ---------- 2. Sahneler (4:3) ----------
// Sınıflar "mbs-" önekli; her SVG kendi <style>'ını taşır (değişkenler + varsayılanlar).
const ST = '<style>.mbs-a{fill:var(--mb-ana,#1F6FEB)}.mbs-ak{fill:var(--mb-ana-koyu,#1557C0)}.mbs-aa{fill:var(--mb-ana-acik,#E8F0FE)}.mbs-v{fill:var(--mb-vurgu,#FF6B4A)}.mbs-va{fill:var(--mb-vurgu-acik,#FFF0EC)}.mbs-b{fill:var(--mb-basari,#12A15A)}.mbs-k{fill:var(--mb-kraft,#C9A46B)}.mbs-m{fill:var(--mb-metin,#16202E)}.mbs-m2{fill:var(--mb-metin-2,#5B6678)}.mbs-w{fill:#fff}.mbs-z{fill:var(--mb-yuzey-2,#F2F5F9)}.mbs-c{fill:var(--mb-cizgi,#E3E8EF)}.mbs-g{fill:#16202E;opacity:.08}.mbs-l{fill:none;stroke:var(--mb-cizgi,#E3E8EF);stroke-width:2}.mbs-lm{fill:none;stroke:var(--mb-metin,#16202E);stroke-width:2.5;stroke-linecap:round;stroke-linejoin:round}</style>';
const sh = (ad, govde) => `<svg class="mbS" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${ad}" xmlns="http://www.w3.org/2000/svg">${ST}<rect class="mbs-z" width="400" height="300" rx="18"/>${govde}</svg>`;
const golge = (cx, cy, rx, ry = 10) => `<ellipse class="mbs-g" cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"/>`;
const satir = (x, y, w, s = 'mbs-c', h = 7) => `<rect class="${s}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}"/>`;

export const SAHNE = {
  kartvizit: sh('Kartvizit', golge(200, 238, 120)
    + '<g transform="rotate(-12 200 160)"><rect class="mbs-k" x="95" y="95" width="210" height="122" rx="8"/></g>'
    + '<g transform="rotate(-5 200 160)"><rect class="mbs-m" x="95" y="95" width="210" height="122" rx="8"/><rect class="mbs-v" x="115" y="117" width="26" height="26" rx="6"/>' + satir(115, 180, 90, 'mbs-m2', 6) + '</g>'
    + '<g transform="rotate(4 200 160)"><rect class="mbs-w" x="95" y="95" width="210" height="122" rx="8"/><rect class="mbs-a" x="95" y="95" width="10" height="122" rx="3"/><rect class="mbs-a" x="122" y="118" width="30" height="30" rx="15"/>' + satir(122, 166, 110, 'mbs-m', 8) + satir(122, 182, 80) + satir(122, 194, 96) + '</g>'),
  brosur: sh('Broşür', golge(200, 246, 135)
    + '<path class="mbs-w" d="M70 80l85 18v150l-85-18z"/><path class="mbs-aa" d="M155 98l90-18v150l-90 18z"/><path class="mbs-w" d="M245 80l85 18v150l-85-18z"/>'
    + '<path class="mbs-a" d="M155 98l90-18v62l-90 18z"/><circle class="mbs-v" cx="214" cy="112" r="14"/>'
    + '<path class="mbs-c" d="M85 110l55 11v8l-55-11zM85 128l55 11v6l-55-11zM85 142l40 8v6l-40-8z"/><path class="mbs-k" d="M85 168l55 11v40l-55-11z"/>'
    + '<path class="mbs-c" d="M262 108l52 11v8l-52-11zM262 126l52 11v6l-52-11zM262 140l38 8v6l-38-8zM262 168l52 11v6l-52-11zM262 182l30 6v6l-30-6z"/>'
    + '<path class="mbs-c" d="M170 178l60-12v6l-60 12zM170 192l45-9v6l-45 9z"/>'),
  sticker: sh('Sticker', golge(200, 250, 140)
    + '<path class="mbs-w" d="M150 175h200v55H150z"/><path class="mbs-c" d="M150 175h200v4H150z"/>'
    + '<circle class="mbs-k" cx="120" cy="190" r="58"/><circle class="mbs-w" cx="120" cy="190" r="46"/><circle class="mbs-z" cx="120" cy="190" r="20"/><circle class="mbs-c" cx="120" cy="190" r="12"/>'
    + '<circle class="mbs-a" cx="190" cy="202" r="18"/><circle class="mbs-v" cx="240" cy="202" r="18"/><rect class="mbs-b" x="270" y="186" width="34" height="32" rx="8"/><path class="mbs-m" d="M318 186l18 32h-36z" transform="translate(4 0)"/>'
    + '<g transform="rotate(-14 270 105)"><circle class="mbs-v" cx="270" cy="105" r="46"/><circle class="mbs-w" cx="270" cy="105" r="32"/><path class="mbs-v" d="M258 100a5 5 0 1 1 0 .1zM282 100a5 5 0 1 1 0 .1z"/><path class="mbs-lm" d="M256 115q14 12 28 0"/></g>'
    + '<path class="mbs-va" d="M296 70l18-8 6 16z"/>'),
  bayrak: sh('Bayrak', golge(200, 262, 70, 8)
    + '<rect class="mbs-m2" x="118" y="40" width="7" height="222" rx="3.5"/><circle class="mbs-k" cx="121.5" cy="38" r="8"/>'
    + '<path class="mbs-a" d="M125 55c40-14 75 14 120 0s60-10 75 0v105c-15-10-35-14-75 0s-80-14-120 0z"/>'
    + '<path class="mbs-ak" d="M245 55c45-14 60-10 75 0v105c-15-10-35-14-75 0z" opacity=".45"/>'
    + '<circle class="mbs-w" cx="200" cy="105" r="26"/><path d="M188 105l9 9 16-18" fill="none" stroke="var(--mb-vurgu,#FF6B4A)" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>'),
  kupa: sh('Kupa', golge(195, 250, 95)
    + '<path class="mbs-w" d="M120 80h150v130a36 36 0 0 1-36 36h-78a36 36 0 0 1-36-36z"/>'
    + '<path d="M270 105h18a34 34 0 0 1 0 68h-18" fill="none" stroke="#fff" stroke-width="18"/><path d="M270 105h18a34 34 0 0 1 0 68h-18" class="mbs-l"/>'
    + '<ellipse class="mbs-c" cx="195" cy="80" rx="75" ry="10"/><ellipse class="mbs-m" cx="195" cy="80" rx="66" ry="6" opacity=".85"/>'
    + '<rect class="mbs-a" x="148" y="120" width="94" height="70" rx="10"/><circle class="mbs-v" cx="176" cy="148" r="14"/>' + satir(196, 142, 34, 'mbs-w', 7) + satir(160, 172, 70, 'mbs-aa', 6)
    + '<path class="mbs-lm" d="M170 50c-6 8 6 12 0 20M196 46c-6 8 6 12 0 20M222 50c-6 8 6 12 0 20" opacity=".35"/>'),
  tisort: sh('Tişört', golge(200, 262, 115)
    + '<path class="mbs-w" d="M150 52l-70 36 22 48 26-12v128h144V124l26 12 22-48-70-36c-6 20-24 32-50 32s-44-12-50-32z"/>'
    + '<path class="mbs-c" d="M150 52c6 20 24 32 50 32s44-12 50-32l-8-4c-6 16-20 26-42 26s-36-10-42-26z"/>'
    + '<rect class="mbs-a" x="160" y="118" width="80" height="80" rx="12"/><circle class="mbs-v" cx="200" cy="148" r="18"/>' + satir(176, 176, 48, 'mbs-w', 7)),
  kalem: sh('Kalem', golge(200, 246, 120)
    + '<g transform="rotate(-28 200 150)"><rect class="mbs-a" x="80" y="112" width="200" height="22" rx="11"/><path class="mbs-m" d="M280 112l30 11-30 11z"/><rect class="mbs-ak" x="96" y="108" width="40" height="6" rx="3"/>' + satir(150, 119, 70, 'mbs-w', 6) + '</g>'
    + '<g transform="rotate(-28 200 175)"><rect class="mbs-v" x="80" y="150" width="200" height="22" rx="11"/><path class="mbs-m" d="M280 150l30 11-30 11z"/></g>'
    + '<g transform="rotate(-28 200 200)"><rect class="mbs-w" x="80" y="188" width="200" height="22" rx="11"/><path class="mbs-m" d="M280 188l30 11-30 11z"/><rect class="mbs-k" x="96" y="184" width="40" height="6" rx="3"/></g>'),
  ambalaj: sh('Ambalaj kutusu', golge(200, 252, 120)
    + '<path class="mbs-k" d="M200 70l110 45-110 45-110-45z"/><path class="mbs-w" d="M90 115l110 45v95l-110-45z"/><path class="mbs-c" d="M310 115l-110 45v95l110-45z"/>'
    + '<path class="mbs-a" d="M90 115l110 45v28l-110-45z"/><path class="mbs-ak" d="M310 115l-110 45v28l110-45z"/>'
    + '<path d="M145 92l110 45" stroke="#fff" stroke-width="10" opacity=".7"/>'
    + '<path class="mbs-v" d="M128 168l36 15v26l-36-15z" opacity=".9"/><path class="mbs-w" d="M235 200l50-20v8l-50 20zM235 216l34-14v7l-34 14z" opacity=".85"/>'),
  takvim: sh('Takvim', golge(200, 262, 100)
    + '<rect class="mbs-w" x="110" y="58" width="180" height="196" rx="10"/><rect class="mbs-a" x="110" y="58" width="180" height="80" rx="10"/><rect class="mbs-a" x="110" y="120" width="180" height="18"/>'
    + '<circle class="mbs-v" cx="160" cy="98" r="18"/>' + satir(190, 88, 70, 'mbs-w', 8) + satir(190, 104, 50, 'mbs-aa', 6)
    + '<rect class="mbs-m2" x="150" y="48" width="8" height="22" rx="4"/><rect class="mbs-m2" x="242" y="48" width="8" height="22" rx="4"/>'
    + [0, 1, 2, 3, 4].map((r) => [0, 1, 2, 3, 4, 5, 6].map((c) => `<rect class="${r === 2 && c === 4 ? 'mbs-v' : 'mbs-c'}" x="${126 + c * 22}" y="${152 + r * 18}" width="14" height="10" rx="3"/>`).join('')).join('')),
  rollup: sh('Roll-up', golge(200, 262, 80)
    + '<rect class="mbs-w" x="140" y="34" width="120" height="216" rx="4"/><rect class="mbs-a" x="140" y="34" width="120" height="96" rx="4"/>'
    + '<circle class="mbs-v" cx="200" cy="82" r="26"/>' + satir(158, 146, 84, 'mbs-m', 10) + satir(158, 164, 64) + satir(158, 178, 76) + '<rect class="mbs-k" x="158" y="198" width="84" height="30" rx="8"/>'
    + '<rect class="mbs-m2" x="126" y="250" width="148" height="12" rx="6"/><rect class="mbs-m2" x="132" y="262" width="10" height="8" rx="2"/><rect class="mbs-m2" x="258" y="262" width="10" height="8" rx="2"/>'),
  'el-ilani': sh('El ilanı', golge(200, 252, 115)
    + '<g transform="rotate(8 230 150)"><rect class="mbs-k" x="160" y="56" width="140" height="190" rx="6"/></g>'
    + '<g transform="rotate(-6 180 150)"><rect class="mbs-w" x="110" y="52" width="140" height="196" rx="6"/><rect class="mbs-v" x="110" y="52" width="140" height="74" rx="6"/><circle class="mbs-w" cx="150" cy="89" r="20" opacity=".9"/>' + satir(126, 140, 100, 'mbs-m', 9) + satir(126, 158, 76) + satir(126, 172, 92) + satir(126, 186, 60) + '<rect class="mbs-a" x="126" y="206" width="64" height="24" rx="8"/></g>'),
  canta: sh('Bez çanta', golge(200, 262, 95)
    + '<path d="M165 110c0-50 70-50 70 0" fill="none" stroke="var(--mb-kraft,#C9A46B)" stroke-width="9" stroke-linecap="round"/>'
    + '<path class="mbs-w" d="M120 105h160l12 150H108z"/><path class="mbs-c" d="M120 105h160l1 10H119z"/>'
    + '<rect class="mbs-a" x="160" y="140" width="80" height="80" rx="40"/><path d="M182 182l12 12 24-28" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>'),
  katalog: sh('Katalog', golge(200, 250, 135)
    + '<path class="mbs-w" d="M70 80c45-12 90-12 130 6v158c-40-18-85-18-130-6z"/><path class="mbs-w" d="M330 80c-45-12-90-12-130 6v158c40-18 85-18 130-6z"/>'
    + '<path class="mbs-c" d="M198 86h4v158h-4z"/><rect class="mbs-a" x="88" y="100" width="94" height="64" rx="6"/><circle class="mbs-v" cx="114" cy="124" r="11"/>' + satir(88, 178, 90) + satir(88, 192, 70) + satir(88, 206, 84)
    + '<rect class="mbs-k" x="218" y="100" width="94" height="40" rx="6"/>' + satir(218, 154, 90, 'mbs-m', 8) + satir(218, 170, 70) + satir(218, 184, 84) + '<rect class="mbs-b" x="218" y="202" width="40" height="20" rx="6"/>'),
};

// ---------- 4. Hero desenleri ----------
// Tam genişlik arka plan için: CSS'te background-image: url("data:image/svg+xml,...") ya da konteyner içinde mutlak konumlu inline SVG.
export const DESEN = {
  // Kesim işaretleri + kâğıt katmanları (açık zemin)
  kesim: '<svg class="mbD" viewBox="0 0 1440 560" preserveAspectRatio="xMidYMid slice" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><defs><pattern id="mbdN" width="28" height="28" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.2" fill="var(--mb-cizgi,#E3E8EF)"/></pattern></defs><rect width="1440" height="560" fill="var(--mb-zemin,#FBFAF7)"/><rect width="1440" height="560" fill="url(#mbdN)"/><g transform="rotate(-8 1100 280)"><rect x="880" y="70" width="420" height="300" rx="18" fill="var(--mb-ana-acik,#E8F0FE)"/><rect x="960" y="140" width="420" height="300" rx="18" fill="#fff" stroke="var(--mb-cizgi,#E3E8EF)" stroke-width="2"/><rect x="1040" y="210" width="300" height="200" rx="14" fill="var(--mb-vurgu-acik,#FFF0EC)"/></g><g stroke="var(--mb-metin-2,#5B6678)" stroke-width="1.5" opacity=".35"><path d="M60 40v34M43 57h34M1380 500v34M1363 517h34M60 500v34M43 517h34"/></g><circle cx="1210" cy="96" r="34" fill="var(--mb-vurgu,#FF6B4A)" opacity=".9"/><circle cx="860" cy="470" r="14" fill="var(--mb-basari,#12A15A)" opacity=".8"/></svg>',
  // Renk blokları (koyu zemin için, ana renkte)
  bloklar: '<svg class="mbD" viewBox="0 0 1440 560" preserveAspectRatio="xMidYMid slice" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><rect width="1440" height="560" fill="var(--mb-ana,#1F6FEB)"/><path d="M820 0h620v560H700z" fill="var(--mb-ana-koyu,#1557C0)"/><path d="M1060 0h380v300z" fill="#fff" opacity=".07"/><rect x="1120" y="330" width="210" height="150" rx="16" fill="var(--mb-vurgu,#FF6B4A)" transform="rotate(10 1225 405)"/><rect x="960" y="120" width="160" height="110" rx="12" fill="#fff" opacity=".14" transform="rotate(-9 1040 175)"/><circle cx="120" cy="480" r="160" fill="#fff" opacity=".05"/><g stroke="#fff" stroke-width="1.5" opacity=".35"><path d="M40 40v30M25 55h30M1400 40v30M1385 55h30"/></g></svg>',
  // Kraft kâğıt dokusu (sıcak, sakin)
  kraft: '<svg class="mbD" viewBox="0 0 1440 560" preserveAspectRatio="xMidYMid slice" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><defs><pattern id="mbdK" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M0 20h40M20 0v40" stroke="#fff" stroke-width=".6" opacity=".25"/><circle cx="8" cy="31" r="1" fill="#16202E" opacity=".06"/><circle cx="29" cy="9" r=".8" fill="#16202E" opacity=".06"/></pattern></defs><rect width="1440" height="560" fill="var(--mb-kraft,#C9A46B)" opacity=".28"/><rect width="1440" height="560" fill="url(#mbdK)"/><path d="M0 470c240-50 480 40 720 0s480-40 720 0v90H0z" fill="var(--mb-zemin,#FBFAF7)"/></svg>',
};
export const desenUrl = (ad) => "url('data:image/svg+xml," + encodeURIComponent((DESEN[ad] || DESEN.kesim).replace(/var\(--[\w-]+,(#[0-9A-Fa-f]{3,8})\)/g, '$1')).replace(/'/g, '%27').replace(/\(/g, '%28').replace(/\)/g, '%29') + "')"; // CSS arka planı (değişkenler varsayılana çözülür)

// ---------- 5. Metin logo yer tutucu ----------
// Mağaza adı/logo yokken kullanılır. ad boşsa "Firma Adı" yazar; HTML kaçışlıdır.
const kac = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export function logoYerTutucu(ad, opt = {}) {
  const yazi = kac(String(ad || '').trim() || 'Firma Adı'), koyu = !!opt.koyu;
  return `<span class="mbLogo${koyu ? ' koyu' : ''}" aria-label="${yazi}"><span class="mbLogoR" aria-hidden="true">LOGO</span><span class="mbLogoA">${yazi}</span></span>`;
}
export const LOGO_CSS = '.mbLogo{display:inline-flex;align-items:center;gap:10px;font:800 21px/1 system-ui,-apple-system,"Segoe UI",sans-serif;color:var(--mb-metin,#16202E);letter-spacing:-.02em;white-space:nowrap}.mbLogo.koyu{color:#fff}.mbLogoR{display:inline-grid;place-items:center;height:30px;padding:0 9px;border:2px dashed currentColor;border-radius:8px;font-size:11px;letter-spacing:.12em;font-weight:800;opacity:.55}.mbLogoA{overflow:hidden;text-overflow:ellipsis;max-width:220px}@media(max-width:600px){.mbLogo{font-size:18px;gap:8px}.mbLogoR{height:26px;padding:0 7px;font-size:10px}.mbLogoA{max-width:150px}}';
// SVG sürümü (e-posta, favicon dışı yerler için)
export const LOGO_SVG = (ad) => `<svg viewBox="0 0 260 44" width="260" height="44" role="img" aria-label="${kac(ad || 'Firma Adı')}" xmlns="http://www.w3.org/2000/svg"><rect x="1.5" y="7.5" width="62" height="29" rx="7" fill="none" stroke="#16202E" stroke-width="2" stroke-dasharray="5 4" opacity=".5"/><text x="32.5" y="26" text-anchor="middle" font-family="system-ui,Segoe UI,sans-serif" font-size="11" font-weight="800" letter-spacing="1.5" fill="#16202E" opacity=".55">LOGO</text><text x="76" y="29" font-family="system-ui,Segoe UI,sans-serif" font-size="21" font-weight="800" fill="#16202E">${kac(ad || 'Firma Adı')}</text></svg>`;

// ---------- 6. Boş ürün görseli ----------
// Ürünün görseli yoksa tipine en yakın sahne; bilinmeyen tipte nötr kâğıt çizimi.
const ESLE = { brosur: 'brosur', katalog: 'katalog', 'el-ilani': 'el-ilani', sticker: 'sticker', etiket: 'sticker', magnet: 'sticker', bayrak: 'bayrak', branda: 'rollup', 'buyuk-format': 'rollup', rollup: 'rollup', kupa: 'kupa', promosyon: 'kalem', kalem: 'kalem', tekstil: 'tisort', canta: 'canta', ambalaj: 'ambalaj', takvim: 'takvim', kartvizit: 'kartvizit', 'kurumsal-kirtasiye': 'kartvizit', antetli: 'el-ilani', zarf: 'kartvizit', defter: 'katalog', menu: 'katalog', 'foto-baski': 'el-ilani' };
const NOTR = sh('Ürün görseli hazırlanıyor', golge(200, 240, 110) + '<g transform="rotate(-6 200 150)"><rect class="mbs-w" x="120" y="70" width="160" height="160" rx="10"/><rect class="mbs-aa" x="140" y="90" width="120" height="70" rx="8"/><path class="mbs-a" d="M150 150l28-30 22 22 14-12 36 20z" opacity=".55"/><circle class="mbs-v" cx="236" cy="108" r="9"/>' + satir(140, 178, 100, 'mbs-c', 8) + satir(140, 194, 70) + '</g>');
export function bosGorsel(tip) { const k = ESLE[String(tip || '').toLowerCase()]; return (k && SAHNE[k]) || NOTR; }
export const BOS_GORSEL_CSS = '.mbS{display:block;width:100%;height:auto;aspect-ratio:4/3}.mbI{display:inline-block;vertical-align:middle;flex:none}.mbD{position:absolute;inset:0;width:100%;height:100%;z-index:0}';
