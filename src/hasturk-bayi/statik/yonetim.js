// HasTürk Bayi — yönetim paneli (üretici tarafı: bayiler, sipariş onayı ve sevkiyat, cari ve tahsilat, ürün ve fiyat, ayarlar).
// Tüm dinamik metin textContent ile yazılır (h() yardımcısı); tarayıcı onay pencereleri kullanılmaz (ikinci tıklamayla onay).
(function () {
  'use strict';
  const $app = document.getElementById('app');
  let CSRF = '', BEN = null, URUNLER = null, ROZET = {}, AYAR = null;

  // ---------------------------------------------------------------- temel yardımcılar
  function h(t, a, ...c) {
    const e = document.createElement(t);
    if (a) for (const k in a) {
      const v = a[k]; if (v == null || v === false) continue;
      if (k === 'class') e.className = v; else if (k === 'style') e.style.cssText = v; else if (k === 'for') e.htmlFor = v;
      else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
      else if (k in e && k !== 'list' && !k.includes('-')) e[k] = v; else e.setAttribute(k, v === true ? '' : v);
    }
    for (const x of c.flat(9)) if (x != null && x !== false) e.append(x.nodeType ? x : document.createTextNode(String(x)));
    return e;
  }
  const rc = (el, ...c) => { el.replaceChildren(...c.flat(9).filter((x) => x != null && x !== false).map((x) => (x.nodeType ? x : document.createTextNode(String(x))))); return el; };
  const P = (d) => `<path d="${d}"/>`;
  const IK = {
    pano: P('M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z'),
    siparis: P('M7 3h7l5 5v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z') + P('M14 3v5h5M9.5 13h6M9.5 17h4'),
    kutu: P('M21 8 12 3 3 8v8l9 5 9-5z') + P('m3 8 9 5 9-5M12 13v8'),
    kul: '<circle cx="9" cy="8" r="3.5"/>' + P('M2.5 20c1-3.5 3.5-5.5 6.5-5.5s5.5 2 6.5 5.5M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.6c2 .8 3.2 2.6 3.7 5.4'),
    bina: P('M4 21V5a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v16M15 9h4a1 1 0 0 1 1 1v11M2 21h20M8 8h3M8 12h3M8 16h3'),
    cuzdan: P('M3 7a2 2 0 0 1 2-2h12v4M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2z') + '<circle cx="16" cy="14.5" r="1.3"/>',
    etiket: P('M3 12V4h8l10 10-8 8z') + '<circle cx="7.5" cy="8.5" r="1.3"/>',
    zil: P('M6 16v-5a6 6 0 0 1 12 0v5l2 2H4zM10 21h4'),
    ayar: '<circle cx="12" cy="12" r="3"/>' + P('M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z'),
    arti: P('M12 5v14M5 12h14'), cop: P('M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3'), menu: P('M4 7h16M4 12h16M4 17h16'),
    cikis: P('M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H4'), dis: P('M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5'),
    ok: P('m9 6 6 6-6 6'), sol: P('m15 6-6 6 6 6'), asagi: P('m6 9 6 6 6-6'), yukari: P('m18 15-6-6-6 6'), ara: '<circle cx="11" cy="11" r="7"/>' + P('m20 20-3.5-3.5'),
    yenile: P('M20 11a8 8 0 0 0-14.6-4.5L4 8M4 4v4h4M4 13a8 8 0 0 0 14.6 4.5L20 16M20 20v-4h-4'), yazdir: P('M7 9V3h10v6M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2M7 14h10v7H7z'),
    kamyon: P('M2 6h11v10H2zM13 10h4l4 4v2h-8') + '<circle cx="6" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>', tamam: P('m5 12.5 4.5 4.5L19 7'), carpi: P('M6 6l12 12M18 6 6 18'),
    uyari: P('M12 3 2 20h20zM12 10v4M12 17.5v.5'), saat: '<circle cx="12" cy="12" r="9"/>' + P('M12 7v5l3 2'), kalem: P('M4 20h4L19 9l-4-4L4 16zM14 6l4 4'),
    resim: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/>' + P('m21 16-5-5-9 9'), filtre: P('M4 5h16l-6 8v6l-4-2v-4z'),
    katman: P('m12 3 9 5-9 5-9-5zM3 13l9 5 9-5'), bilgi: '<circle cx="12" cy="12" r="9"/>' + P('M12 11v5M12 8v.5'), kart: '<rect x="2.5" y="5" width="19" height="14" rx="2"/>' + P('M2.5 10h19M6 15h4'),
    banka: P('M3 10 12 4l9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18'), mesaj: P('M4 5h16v11H8l-4 4z'), kalkan: P('M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6z'),
    kisi: '<circle cx="12" cy="8" r="4"/>' + P('M4 21c1.2-4 4.4-6 8-6s6.8 2 8 6'), tl: P('M8 4v14a3 3 0 0 0 3 3c4 0 7-3 7-8M5 10l8-3M5 14l8-3'), takvim: '<rect x="3" y="5" width="18" height="16" rx="2"/>' + P('M3 10h18M8 3v4M16 3v4'),
    indir: P('M12 4v11M7 10l5 5 5-5M5 20h14'), kopya: '<rect x="8" y="8" width="12" height="12" rx="2"/>' + P('M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3'),
    form: P('M7 3h10l4 4v14H3V3h4') + P('M8 12h8M8 16h5M8 8h4'),
    depo: P('M3 9.5 12 4l9 5.5V20H3zM7 20v-7h10v7M7 16.5h10'), liste: P('M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01'), izgara: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>',
    goz: P('M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z') + '<circle cx="12" cy="12" r="3"/>', gozk: P('M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.2M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7c1.9 0 3.5-.6 4.9-1.4M9.9 9.9a3 3 0 0 0 4.2 4.2'),
    paket: P('M4 7.5 12 3l8 4.5v9L12 21l-8-4.5zM4 7.5l8 4.5 8-4.5M12 12v9M8 5.3l8 4.5'),
    sepet: P('M3 4h2l2.4 11h10.2L20 7H6.2') + '<circle cx="9" cy="19" r="1.5"/><circle cx="17" cy="19" r="1.5"/>', grafik: P('M4 20V10M10 20V4M16 20v-7M22 20H2'),
  };
  const ik = (n, s) => { const e = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); e.setAttribute('viewBox', '0 0 24 24'); e.setAttribute('class', 'i'); e.setAttribute('aria-hidden', 'true'); if (s) e.style.cssText = s; e.innerHTML = IK[n] || ''; return e; };
  const tl = (n) => '₺' + (+n || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const tlK = (n) => { n = +n || 0; const a = Math.abs(n); return a >= 1e6 ? '₺' + (n / 1e6).toLocaleString('tr-TR', { maximumFractionDigits: 1 }) + ' mn' : a >= 1e4 ? '₺' + Math.round(n / 1e3).toLocaleString('tr-TR') + ' bin' : tl(n); };
  // Fiyat gösterimi: ana rakam KDV dahil, altında küçük KDV hariç
  const haric = (dahil, kdv) => Math.round(((+dahil || 0) / (1 + (+kdv || 0) / 100)) * 100) / 100;
  const kdvD = (dahil, har, kalin) => [h('span', { class: kalin ? 'kalin' : null }, tl(dahil)), h('span', { class: 'alt-s kdv-h' }, 'KDV hariç ' + tl(har))];
  const sayiF = (n) => (+n || 0).toLocaleString('tr-TR');
  const TZ = { timeZone: 'Europe/Istanbul' };
  const tarih = (t, saat) => (t ? new Date(t).toLocaleString('tr-TR', { ...TZ, day: '2-digit', month: '2-digit', year: 'numeric', ...(saat ? { hour: '2-digit', minute: '2-digit' } : {}) }) : '—');
  const kisaT = (t) => (t ? new Date(t).toLocaleDateString('tr-TR', { ...TZ, day: 'numeric', month: 'short' }) : '—');
  const gunStr = (t) => (t ? new Date(t + 3 * 3600e3).toISOString().slice(0, 10) : '');
  const gunMs = (g) => Date.parse(g + 'T00:00:00+03:00');
  const once = (t) => { if (!t) return 'Hiç'; const d = Math.floor((Date.now() - t) / 60000); if (d < 1) return 'Az önce'; if (d < 60) return d + ' dk önce'; if (d < 1440) return Math.floor(d / 60) + ' sa önce'; const g = Math.floor(d / 1440); return g < 31 ? g + ' gün önce' : tarih(t); };
  const trK = (s) => String(s || '').toLocaleLowerCase('tr');
  const IKAS = 'https://cdn.myikas.com/images/dcff75f6-d4ea-4a7a-8726-d44f86a1aac5/';
  const gorselUrl = (p, w = 180) => { if (!p) return ''; p = String(p); if (/^https:\/\//i.test(p)) return p; const [a, b] = p.split('/'); return IKAS + a + '/' + w + '/' + encodeURIComponent(b || 'image') + '.webp'; };
  const gorselListe = (u) => (Array.isArray(u.gorseller) && u.gorseller.length ? u.gorseller : [u.img]).filter(Boolean);
  function kucukGorsel(p, b) { if (!p) return h('span', { class: 'kucuk-g' + (b ? ' b' : '') }, ik('resim')); const i = h('img', { class: 'kucuk-g' + (b ? ' b' : ''), src: gorselUrl(p, 180), alt: '', loading: 'lazy', width: 44, height: 44 }); i.onerror = () => i.replaceWith(h('span', { class: 'kucuk-g' + (b ? ' b' : '') }, ik('resim'))); return i; }

  const $bk = h('div', { class: 'bildirim-k', 'aria-live': 'polite' }); document.body.append($bk);
  function bildir(m, kotu) { const e = h('div', { class: 'bildirim' + (kotu ? ' k' : ''), role: kotu ? 'alert' : 'status' }, ik(kotu ? 'uyari' : 'tamam'), h('span', null, m)); $bk.append(e); setTimeout(() => e.remove(), kotu ? 5200 : 3200); }
  async function api(yol, govde, yontem) {
    let r;
    try { r = await fetch('/api/y' + yol, { method: yontem || (govde ? 'POST' : 'GET'), headers: { 'Content-Type': 'application/json', 'X-CSRF': CSRF }, body: govde ? JSON.stringify(govde) : undefined, credentials: 'same-origin' }); }
    catch (e) { throw new Error('Sunucuya ulaşılamadı. Bağlantınızı kontrol edin.'); }
    const d = await r.json().catch(() => ({ hata: 'Sunucudan geçersiz yanıt geldi.' }));
    if (r.status === 401 && !/^\/(giris|kurulum|durum)/.test(yol)) { BEN = null; giris(); throw new Error('oturum'); }
    if (!r.ok) throw new Error(d.hata || 'İşlem yapılamadı.');
    return d;
  }
  async function bekle(btn, is) { if (btn.disabled) return; btn.disabled = true; btn.classList.add('bekle'); try { return await is(); } catch (e) { if (e.message !== 'oturum') bildir(e.message, true); } finally { btn.disabled = false; btn.classList.remove('bekle'); } }
  const btn = (et, sinif, onclick, ikon, ek) => h('button', { type: 'button', class: 'btn ' + (sinif || ''), onclick: onclick ? (e) => onclick(e.currentTarget, e) : null, ...(ek || {}) }, ikon ? ik(ikon) : null, et != null ? h('span', null, et) : null);
  const islemBtn = (et, sinif, is, ikon) => btn(et, sinif, (b) => bekle(b, is), ikon);
  const bagA = (et, href, sinif, ikon) => h('a', { class: 'btn ' + (sinif || ''), href }, ikon ? ik(ikon) : null, h('span', null, et));
  // İkinci tıklamada çalışan düğme: ilk tıklama "emin misiniz" hâline geçer, 4 sn içinde tekrar tıklanmazsa geri döner
  function onayBtn(et, onEt, sinif, is, ikon) {
    const b = btn(et, sinif, null, ikon); let z;
    const sifirla = () => { delete b.dataset.o; b.classList.remove('onay'); rc(b, ikon ? ik(ikon) : null, h('span', null, et)); };
    b.onclick = () => { if (b.disabled) return; if (b.dataset.o) { clearTimeout(z); sifirla(); return bekle(b, is); } b.dataset.o = 1; b.classList.add('onay'); rc(b, h('span', null, onEt)); z = setTimeout(sifirla, 4000); };
    return b;
  }
  let alanNo = 0;
  function alan(et, el, ip, ist) { const hedef = /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) ? el : el.querySelector && el.querySelector('input:not([type=checkbox]):not([type=radio]),select,textarea'); const id = (hedef && hedef.id) || 'a' + ++alanNo; if (hedef && !hedef.id) hedef.id = id; return h('div', { class: 'alan' }, h('label', { for: id }, et, ist ? h('span', { class: 'ist' }, ' (isteğe bağlı)') : null), el, ip ? h('span', { class: 'ip' }, ip) : null); }
  const inp = (v, ek) => h('input', { type: 'text', value: v == null ? '' : v, ...(ek || {}) });
  const sayiInp = (v, ek) => h('input', { type: 'number', inputMode: 'decimal', step: 'any', value: v == null ? '' : v, ...(ek || {}) });
  const ekli = (el, ek, on) => h('div', { class: 'ek-g' + (on ? ' on' : '') }, on ? h('span', null, ek) : null, el, on ? null : h('span', null, ek));
  const sec = (v, S, ek) => h('select', ek || null, (Array.isArray(S) ? S : Object.entries(S)).map(([k, et]) => h('option', { value: k, selected: String(k) === String(v ?? '') }, et)));
  const ta = (v, satir, ek) => h('textarea', { rows: satir || 3, value: v || '', ...(ek || {}) });
  function anahtar(v, et, alt) { const c = h('input', { type: 'checkbox', checked: !!v }); return { el: h('label', { class: 'anahtar' }, c, h('i'), h('span', null, et, alt ? h('small', null, alt) : null)), c }; }
  function kutuOnay(v, et, alt) { const c = h('input', { type: 'checkbox', checked: !!v }); return { el: h('label', { class: 'onay' }, c, h('span', null, et, alt ? h('small', null, alt) : null)), c }; }
  const kart = (bas, ...ic) => h('section', { class: 'kart' }, bas, ...ic);
  const kartBas = (t, alt, sag, ek) => h('div', { class: 'kart-bas' + (ek ? ' ' + ek : '') }, h('div', null, h('h2', null, t), alt ? h('p', null, alt) : null), sag ? h('div', { class: 'sag' }, sag) : null);
  const kartIc = (...c) => h('div', { class: 'kart-ic' }, ...c);
  const izgara = (n, ...c) => h('div', { class: 'izgara iz' + n }, ...c);
  const notK = (m, tur, ikon) => h('div', { class: 'not-k ' + (tur || '') }, ik(ikon || (tur === 'k' || tur === 's' ? 'uyari' : 'bilgi')), h('div', null, m));
  const bos = (bas, alt, eylem, ikon) => h('div', { class: 'bos' }, h('div', { class: 'ik' }, ik(ikon || 'kutu')), h('strong', null, bas), alt ? h('div', null, alt) : null, eylem || null);
  const rozet = (et, renk, duz) => h('span', { class: 'rozet ' + (renk || '') + (duz ? ' nokta-yok' : '') }, et);
  const bl = (S) => h('dl', { class: 'bl' }, S.filter(Boolean).map(([k, v]) => [h('dt', null, k), h('dd', null, v == null || v === '' ? '—' : v)]));
  function tablo(bas, satirlar, bosEl, ek) {
    const t = h('table', { class: 'tablo' + (ek && ek.yigin ? ' yigin' : '') }, h('thead', null, h('tr', null, bas.map((b) => (Array.isArray(b) ? h('th', { class: b[1] || '' }, b[0]) : h('th', null, b))))), h('tbody', null, satirlar), ek && ek.alt ? h('tfoot', null, ek.alt) : null);
    return satirlar.length ? h('div', { class: 'tablo-sar' + (ek && ek.uzun ? ' uzun' : '') }, t) : bosEl || bos('Kayıt yok');
  }
  const td = (v, sinif, et) => h('td', { class: sinif || null, 'data-et': et || null }, v);
  function iskelet(n = 6, sut = 5) {
    const satir = () => h('tr', { class: 'isk-satir' }, Array.from({ length: sut }, (_, i) => h('td', null, h('span', { class: 'isk', style: 'width:' + (i ? 50 + ((i * 37) % 40) : 80) + '%' }))));
    return h('div', { class: 'tablo-sar' }, h('table', { class: 'tablo' }, h('tbody', null, Array.from({ length: n }, satir))));
  }
  function cekmece(baslik, icerik, alt) {
    const kap = () => { k.remove(); document.removeEventListener('keydown', es); };
    const es = (e) => { if (e.key === 'Escape') kap(); };
    const k = h('div', { class: 'cekmece', onclick: (e) => { if (e.target === k) kap(); } }, h('div', { role: 'dialog', 'aria-modal': 'true', 'aria-label': baslik }, h('div', { class: 'c-bas' }, h('h2', null, baslik), btn(null, 'sade ikon', kap, 'carpi', { 'aria-label': 'Kapat' })), h('div', { class: 'c-ic' }, icerik), alt ? h('div', { class: 'kart-alt', style: 'margin-top:auto;position:sticky;bottom:0;background:#fff' }, alt) : null));
    document.body.append(k); document.addEventListener('keydown', es);
    const ilk = k.querySelector('input,select,textarea'); if (ilk) setTimeout(() => ilk.focus(), 30);
    return kap;
  }
  addEventListener('hashchange', () => document.querySelectorAll('.cekmece').forEach((x) => x.remove()));
  // Sayfalama
  function sayfala(L, durum, ciz) {
    const n = durum.n || 20, top = L.length, sayfaS = Math.max(1, Math.ceil(top / n)); durum.s = Math.min(Math.max(1, durum.s || 1), sayfaS);
    const bas = (durum.s - 1) * n, dilim = L.slice(bas, bas + n);
    const ps = sec(n, [[20, '20'], [50, '50'], [100, '100']], { 'aria-label': 'Sayfada' }); ps.onchange = () => { durum.n = +ps.value; durum.s = 1; ciz(); };
    const alt = h('div', { class: 'sayfalama' }, top ? sayiF(top) + ' kayıttan ' + sayiF(bas + 1) + '–' + sayiF(bas + dilim.length) + ' gösteriliyor' : '0 kayıt',
      h('div', { class: 'sag' }, h('span', null, 'Sayfada'), ps, btn(null, 'kucuk ikon', () => { durum.s--; ciz(); }, 'sol', { disabled: durum.s <= 1, 'aria-label': 'Önceki sayfa' }), h('b', null, durum.s + ' / ' + sayfaS), btn(null, 'kucuk ikon', () => { durum.s++; ciz(); }, 'ok', { disabled: durum.s >= sayfaS, 'aria-label': 'Sonraki sayfa' })));
    return { dilim, alt };
  }

  const HESAP = { pesin: 'Peşin (kapalı hesap)', limitli: 'Açık hesap (limitli)', sinirsiz: 'Açık hesap (limitsiz)' };
  const HESAP_K = { pesin: 'Peşin', limitli: 'Açık hesap · limitli', sinirsiz: 'Açık hesap · limitsiz' };
  const DURUM = { onay_bekliyor: 'Onay bekliyor', odeme_bekliyor: 'Ödeme bekleniyor', hazirlaniyor: 'Hazırlanıyor', kargoda: 'Kargoda', teslim: 'Teslim edildi', iptal: 'İptal edildi' };
  const DRENK = { onay_bekliyor: 'sari', odeme_bekliyor: 'mor', hazirlaniyor: 'mavi', kargoda: 'mavi', teslim: 'yesil', iptal: '' };
  const YONTEM = { cari: 'Açık hesap', havale: 'Havale / EFT', kart: 'Kredi kartı' };
  const TUR = { siparis: 'Sipariş', odeme: 'Tahsilat', iade: 'İade', duzeltme: 'Düzeltme', acilis: 'Açılış' };
  const YAS = [['vadesiz', 'Vadesi gelmemiş', 'y0'], ['g30', '0–30 gün', 'y1'], ['g60', '31–60 gün', 'y2'], ['g90', '61–90 gün', 'y3'], ['g90p', '90+ gün', 'y4']];
  const durumRozet = (d) => rozet(DURUM[d] || d, DRENK[d]);
  const GONDERIM = { bayi: 'Bayiye', etiket: 'Bayi etiketiyle', musteri: 'Müşteriye' }, GRENK = { bayi: '', etiket: 'mor', musteri: 'mavi' };
  const gonderimRozet = (g) => rozet(GONDERIM[g || 'bayi'] || g, GRENK[g || 'bayi'], 1);
  const TSDURUM = { yeni: 'Yeni', hazirlaniyor: 'Hazırlanıyor', kargoda: 'Kargoda', teslim: 'Teslim edildi', iptal: 'İptal', sorun: 'Sorun var' }, TSRENK = { yeni: 'sari', hazirlaniyor: 'mavi', kargoda: 'mavi', teslim: 'yesil', iptal: '', sorun: 'kirmizi' };
  const tsRozet = (d) => rozet(TSDURUM[d] || d, TSRENK[d]);
  const TDURUM = { bekliyor: 'Ödeme bekleniyor', '3d': '3D doğrulamada', odendi: 'Ödendi', basarisiz: 'Başarısız', iptal: 'İptal', suresi_doldu: 'Süresi doldu', iade: 'İade edildi', kismi_iade: 'Kısmi iade', kontrol: 'Kontrol gerekli' };
  const LOGO = '/s/logo-hasturk.webp';
  const logoEl = (ek) => h('img', { src: LOGO, alt: 'HasTürk', width: 150, height: 39, class: 'logo-r' + (ek ? ' ' + ek : ''), decoding: 'async' });
  const kopyala = (metin, et) => btn(et || 'Kopyala', 'kucuk', async (b) => { try { await navigator.clipboard.writeText(metin); bildir('Kopyalandı'); } catch (e) { const t = h('textarea', { value: metin, style: 'position:fixed;opacity:0' }); document.body.append(t); t.select(); document.execCommand('copy'); t.remove(); bildir('Kopyalandı'); } }, 'kopya');
  const adresMetni = (a) => [a.ad, a.tel, a.adres, [a.mahalle, a.ilce, a.il].filter(Boolean).join(', ') + (a.posta_kodu ? ' ' + a.posta_kodu : '')].filter(Boolean).join('\n');
  // Filtre durumu adres çubuğunda: sayfa yenilenince ya da bağlantı paylaşılınca aynı görünüm açılır
  function urlOku(q, D, alanlar) { const p = new URLSearchParams(q || ''); for (const k of alanlar) if (p.has(k)) D[k] = /^(s|n)$/.test(k) ? Math.max(1, +p.get(k) || 1) : p.get(k); }
  function urlYaz(yol, D, alanlar, sabit) { const p = new URLSearchParams(sabit || ''); for (const k of alanlar) { const v = D[k]; if (v !== '' && v != null && !(k === 's' && +v === 1) && !(k === 'n' && +v === (D.n0 || 20))) p.set(k, v); } const yeni = '#' + yol + (p.toString() ? '?' + p : ''); if (location.hash !== yeni) history.replaceState(null, '', yeni); }

  // İl / ilçe / mahalle seçimi (PTT verisi; /adres/iller.json ve /adres/NN.json). a nesnesini yerinde günceller.
  let ILLER = null; const ILCE = {};
  const illerAl = async () => { if (!ILLER) { const r = await fetch('/adres/iller.json'); ILLER = r.ok ? await r.json() : []; } return ILLER; };
  const ilceAl = async (plaka) => { if (!ILCE[plaka]) { const r = await fetch('/adres/' + plaka + '.json'); ILCE[plaka] = r.ok ? await r.json() : {}; } return ILCE[plaka]; };
  const trS = (a, b) => String(a).localeCompare(String(b), 'tr');
  function adresSec(a, o = {}) {
    // o: { acik: true (açık adres alanı), degisti() }
    const il = h('select', { 'aria-label': 'İl' }), ilce = h('select', { 'aria-label': 'İlçe', disabled: true }), mah = h('select', { 'aria-label': 'Mahalle', disabled: true }), pk = h('span', { class: 'ip' });
    const acik = o.acik !== false ? ta(a.adres || '', 2, { maxLength: 400, placeholder: 'Cadde, sokak, bina ve daire no', oninput: (e) => { a.adres = e.target.value; o.degisti && o.degisti(); } }) : null;
    const doldur = (el, L, v, bosEt) => { rc(el, h('option', { value: '' }, bosEt), L.map((x) => h('option', { value: x, selected: trK(x) === trK(v || '') }, x))); if (v && !L.some((x) => trK(x) === trK(v))) el.append(h('option', { value: v, selected: true }, v + ' (listede yok)')); };
    let veri = {};
    const pkYaz = () => { const m = (veri[a.ilce] || []).find((x) => trK(x[0]) === trK(a.mahalle || '')); a.posta_kodu = m ? m[1] : a.posta_kodu || ''; rc(pk, a.posta_kodu ? 'Posta kodu ' + a.posta_kodu : ''); };
    const mahDoldur = () => { const L = (veri[a.ilce] || []).map((x) => x[0]).sort(trS); doldur(mah, L, a.mahalle, L.length ? 'Mahalle seçin' : 'Önce ilçe seçin'); mah.disabled = !L.length; pkYaz(); };
    const ilceDoldur = async () => { const I = await illerAl(), k = I.find((x) => trK(x[1]) === trK(a.il || '')); veri = k ? await ilceAl(k[0]) : {}; const L = Object.keys(veri).sort(trS); doldur(ilce, L, a.ilce, L.length ? 'İlçe seçin' : 'Önce il seçin'); ilce.disabled = !L.length; mahDoldur(); };
    il.onchange = async () => { a.il = il.value; a.ilce = ''; a.mahalle = ''; a.posta_kodu = ''; await ilceDoldur(); o.degisti && o.degisti(); };
    ilce.onchange = () => { a.ilce = ilce.value; a.mahalle = ''; a.posta_kodu = ''; mahDoldur(); o.degisti && o.degisti(); };
    mah.onchange = () => { a.mahalle = mah.value; a.posta_kodu = ''; pkYaz(); o.degisti && o.degisti(); };
    illerAl().then((I) => { doldur(il, I.map((x) => x[1]), a.il, 'İl seçin'); return ilceDoldur(); }).catch(() => bildir('Adres listesi yüklenemedi.', true));
    return h('div', { class: 'adres-sec' }, izgara(3, alan('İl', il), alan('İlçe', ilce), h('div', { class: 'alan' }, h('label', { for: mah.id = 'mh' + ++alanNo }, 'Mahalle'), mah, pk)), acik ? h('div', { style: 'margin-top:12px' }, alan('Açık adres', acik)) : null);
  }

  // ---------------------------------------------------------------- düzen
  const MENU = [
    { k: 'ozet', ad: 'Genel Bakış', ik: 'pano', u: '#/' },
    { k: 'siparis', ad: 'Siparişler', ik: 'siparis', rz: () => ROZET.onay + ROZET.odeme, alt: [['onay', 'Onay kuyruğu', '#/siparisler?g=onay', () => ROZET.onay + ROZET.odeme], ['sevk', 'Sevkiyat', '#/siparisler?g=sevk', () => ROZET.hazirlaniyor], ['dropship', 'Dropshipping', '#/siparisler?g=dropship', () => ROZET.dropship], ['tum', 'Tüm siparişler', '#/siparisler?g=tum'], ['manuel', 'Manuel sipariş', '#/siparis/yeni']] },
    { k: 'bayi', ad: 'Bayiler', ik: 'bina', rz: () => ROZET.basvuru, rzs: 1, alt: [['liste', 'Bayi listesi', '#/bayiler'], ['grup', 'Gruplar ve fiyat listeleri', '#/gruplar'], ['basvuru', 'Başvurular', '#/basvurular', () => ROZET.basvuru, 1], ['yeni', 'Yeni bayi', '#/bayi/yeni']] },
    { k: 'finans', ad: 'Finans', ik: 'cuzdan', alt: [['alacak', 'Alacaklar ve yaşlandırma', '#/finans'], ['tahsilat', 'Tahsilatlar', '#/tahsilat'], ['hatirlatma', 'Ödeme hatırlatma', '#/hatirlatma']] },
    { k: 'urun', ad: 'Ürünler ve fiyat', ik: 'kutu', alt: [['liste', 'Ürün listesi', '#/urunler'], ['kategori', 'Kategoriler ve iskonto', '#/kategoriler'], ['toplu', 'Toplu fiyat ve kural', '#/toplu'], ['yeni', 'Yeni ürün', '#/urun/yeni']] },
    { k: 'ted', ad: 'Tedarikçiler', ik: 'depo', rz: () => ROZET.sorun, rzs: 1, alt: [['liste', 'Tedarikçi listesi', '#/tedarikciler'], ['siparis', 'Tedarikçi siparişleri', '#/tsiparisler', () => ROZET.tedarikci], ['odeme', 'Tedarikçi ödemeleri', '#/tedarikci-odemeleri'], ['yeni', 'Yeni tedarikçi', '#/tedarikci/yeni']] },
    { k: 'ayar', ad: 'Ayarlar', ik: 'ayar', alt: [['firma', 'Firma bilgileri', '#/ayarlar/firma'], ['siparis', 'Sipariş kuralları', '#/ayarlar/siparis'], ['odeme', 'Ödeme ve banka', '#/ayarlar/odeme'], ['sms', 'SMS ve hatırlatma', '#/ayarlar/sms'], ['yonetici', 'Yöneticiler', '#/ayarlar/yonetici'], ['hareket', 'Hareket kaydı', '#/hareketler'], ['ben', 'Bilgilerim', '#/ayarlar/ben']] },
  ];
  let ACIK = new Set();
  // Sayfa iskeleti: başlık + sağ araçlar; içerik kabı döner
  function duzen(o) {
    const [grup, altK] = (o.aktif || '').split('.');
    ACIK = new Set([grup]);
    const rz = (f, s) => { const n = f ? +f() || 0 : 0; return n ? h('span', { class: 'rz' + (s ? ' s' : '') }, n > 99 ? '99+' : String(n)) : null; };
    const app = h('div', { class: 'y-app' });
    const kapat = () => app.classList.remove('menu-acik');
    const menu = h('nav', { class: 'y-menu', 'aria-label': 'Yönetim menüsü' }, MENU.map((m) => {
      if (!m.alt) return h('a', { href: m.u, class: grup === m.k ? 'on' : '', onclick: kapat }, ik(m.ik), h('span', null, m.ad));
      const g = h('div', { class: 'mg' + (ACIK.has(m.k) ? ' acik' : '') + (grup === m.k ? ' on' : '') });
      const b = h('button', { type: 'button', class: 'mg-b', 'aria-expanded': String(ACIK.has(m.k)), onclick: () => { g.classList.toggle('acik'); const a = g.classList.contains('acik'); b.setAttribute('aria-expanded', String(a)); a ? ACIK.add(m.k) : ACIK.delete(m.k); } }, ik(m.ik), h('span', null, m.ad), !ACIK.has(m.k) ? rz(m.rz, m.rzs) : null, (() => { const o2 = ik('ok'); o2.classList.add('ok'); return o2; })());
      g.append(b, h('div', { class: 'alt' }, m.alt.map(([k, ad, u, f, s]) => h('a', { href: u, class: grup === m.k && altK === k ? 'on' : '', onclick: kapat }, h('span', null, ad), rz(f, s)))));
      return g;
    }));
    const harf = (BEN.ad || BEN.eposta || '?').trim().split(/\s+/).map((x) => x[0]).slice(0, 2).join('').toLocaleUpperCase('tr');
    const cikis = async () => { await api('/cikis', {}).catch(() => 0); BEN = null; location.hash = '#/'; giris(); };
    const yan = h('aside', { class: 'y-yan' }, h('a', { class: 'y-logo', href: '#/', 'aria-label': 'HasTürk Bayi · Genel bakış' }, logoEl(), h('small', null, 'Bayi yönetim paneli')), menu,
      h('div', { class: 'y-alt' }, h('a', { class: 'y-site', href: '/', target: '_blank', rel: 'noopener' }, ik('dis'), h('span', null, 'Bayi sitesini aç')), h('a', { class: 'y-site', href: '/tedarikci', target: '_blank', rel: 'noopener' }, ik('depo'), h('span', null, 'Tedarikçi girişi'))));
    const ic = h('div', { class: 'y-ic' });
    const ust = h('header', { class: 'y-ust' }, btn(null, 'sade ikon y-menu-ac', () => app.classList.add('menu-acik'), 'menu', { 'aria-label': 'Menüyü aç' }),
      genelArama(), h('div', { class: 'tepe-sag' }, bildirimMenu(), kullaniciMenu(harf, cikis)));
    const bas = h('div', { class: 'sayfa-bas' }, h('div', { class: 'bas-k' }, o.yol ? h('nav', { class: 'yolk', 'aria-label': 'Konum' }, h('a', { href: '#/' }, 'Panel'), o.yol.map(([et, u]) => [ik('ok'), u ? h('a', { href: u }, et) : h('span', { 'aria-current': 'page' }, et)])) : null, h('h1', null, o.baslik), o.alt ? h('p', null, o.alt) : null),
      h('div', { class: 'sag' }, btn(null, 'sade ikon', () => yol(), 'yenile', { 'aria-label': 'Yenile', title: 'Yenile' }), o.sag || null));
    app.append(yan, h('div', { class: 'y-ort', onclick: kapat }), h('main', { class: 'y-ana' }, ust, bas, ic));
    rc($app, app); document.title = o.baslik + ' · HasTürk Bayi';
    if (!o.kaydir) window.scrollTo(0, 0);
    return ic;
  }
  async function rozetAl() { try { ROZET = await api('/rozet'); } catch (e) { ROZET = {}; } document.querySelectorAll('.zil-n').forEach((e) => { const n = zilSay(); e.hidden = !n; rc(e, n > 99 ? '99+' : String(n)); }); }
  // Üst çubuk: genel arama, bildirimler, kullanıcı menüsü
  function acilir(tetik, icerik, sinif) {
    const k = h('div', { class: 'acilir ' + (sinif || '') }), pan = h('div', { class: 'acilir-p', hidden: true, role: 'menu' });
    const kapa = () => { pan.hidden = true; tetik.setAttribute('aria-expanded', 'false'); document.removeEventListener('click', dis, true); document.removeEventListener('keydown', es); };
    const dis = (e) => { if (!k.contains(e.target)) kapa(); }, es = (e) => { if (e.key === 'Escape') { kapa(); tetik.focus(); } };
    tetik.setAttribute('aria-haspopup', 'true'); tetik.setAttribute('aria-expanded', 'false');
    tetik.addEventListener('click', () => { if (!pan.hidden) return kapa(); rc(pan, icerik(kapa)); pan.hidden = false; tetik.setAttribute('aria-expanded', 'true'); setTimeout(() => { document.addEventListener('click', dis, true); document.addEventListener('keydown', es); }, 0); });
    k.append(tetik, pan); return k;
  }
  const ZIL = () => [['onay', 'Onay bekleyen sipariş', '#/siparisler?g=onay&durum=onay_bekliyor', 'siparis'], ['odeme', 'Ödeme bekleyen sipariş', '#/siparisler?g=onay&durum=odeme_bekliyor', 'tl'], ['kontrol', 'Kart ödemesi kontrol gerekli', '#/siparisler?g=onay&durum=odeme_bekliyor', 'uyari'],
    ['dropship', 'Sevk bekleyen dropship siparişi', '#/siparisler?g=dropship&durum=hazirlaniyor', 'paket'], ['tedarikci', 'Tedarikçide bekleyen alt sipariş', '#/tsiparisler', 'depo'], ['sorun', 'Tedarikçi sorun bildirdi', '#/tsiparisler?durum=sorun', 'uyari'], ['basvuru', 'Yeni bayilik başvurusu', '#/basvurular', 'form']].filter(([k]) => +ROZET[k] > 0);
  const zilSay = () => ZIL().reduce((a, [k]) => a + (k === 'kontrol' ? 0 : +ROZET[k] || 0), 0);
  function bildirimMenu() {
    const n = zilSay(), t = h('button', { type: 'button', class: 'btn sade ikon zil', 'aria-label': 'Bildirimler', title: 'Bildirimler' }, ik('zil'), h('span', { class: 'zil-n', hidden: !n }, n > 99 ? '99+' : String(n)));
    return acilir(t, (kapa) => { const L = ZIL(); return [h('div', { class: 'ap-bas' }, h('b', null, 'Bildirimler'), h('span', { class: 'solgun' }, L.length ? 'İşlem bekleyenler' : '')), L.length ? L.map(([k, et, u, i]) => h('a', { href: u, class: 'ap-s' + (k === 'sorun' || k === 'kontrol' ? ' k' : ''), role: 'menuitem', onclick: kapa }, ik(i), h('span', null, et), h('b', null, sayiF(ROZET[k])))) : h('div', { class: 'ap-bos' }, ik('tamam'), 'Bekleyen iş yok')]; }, 'sagda');
  }
  function kullaniciMenu(harf, cikis) {
    const t = h('button', { type: 'button', class: 'kul-b', 'aria-label': 'Hesap menüsü' }, h('span', { class: 'av' }, harf), h('span', { class: 'kul-ad' }, h('strong', null, BEN.ad || 'Yönetici'), h('small', null, BEN.rol === 'sahip' ? 'Sistem sahibi' : 'Yönetici')), ik('asagi'));
    return acilir(t, (kapa) => [h('div', { class: 'ap-bas' }, h('b', null, BEN.ad || 'Yönetici'), h('span', { class: 'solgun' }, BEN.eposta)), h('a', { href: '#/ayarlar/ben', class: 'ap-s', role: 'menuitem', onclick: kapa }, ik('kisi'), h('span', null, 'Bilgilerim ve şifre')), h('a', { href: '#/ayarlar/firma', class: 'ap-s', role: 'menuitem', onclick: kapa }, ik('ayar'), h('span', null, 'Ayarlar')), h('a', { href: '#/hareketler', class: 'ap-s', role: 'menuitem', onclick: kapa }, ik('liste'), h('span', null, 'Hareket kaydı')), h('a', { href: '/', target: '_blank', rel: 'noopener', class: 'ap-s', role: 'menuitem' }, ik('dis'), h('span', null, 'Bayi sitesini aç')), h('div', { class: 'ap-ay' }), h('button', { type: 'button', class: 'ap-s', role: 'menuitem', onclick: cikis }, ik('cikis'), h('span', null, 'Çıkış yap'))], 'sagda');
  }
  function genelArama() {
    const i = h('input', { type: 'search', placeholder: 'Sipariş no, bayi ya da ürün ara', autocomplete: 'off', 'aria-label': 'Genel arama' }), L = h('div', { class: 'ga-l', hidden: true, role: 'listbox' });
    const k = h('div', { class: 'genel-ara' }, h('div', { class: 'ara' }, ik('ara'), i, h('kbd', null, '/')), L);
    let z, son = '', S = [], on = -1;
    const kapat = () => { L.hidden = true; on = -1; };
    const git = (u) => { kapat(); i.value = ''; i.blur(); location.hash = u; };
    const ciz = (d) => { S = []; const grp = (et, X, f) => X.length ? [h('div', { class: 'ga-g' }, et), X.map((x) => { const [ad, alt, u, sag] = f(x), j = S.push(u) - 1; return h('button', { type: 'button', role: 'option', class: 'ga-s' + (j === on ? ' on' : ''), onmousedown: (e) => { e.preventDefault(); git(u); } }, h('span', null, h('b', null, ad), alt ? h('small', null, alt) : null), sag || null); })] : null;
      rc(L, grp('Siparişler', d.siparisler, (x) => [x.no, x.firma, '#/siparis/' + x.id, durumRozet(x.durum)]), grp('Bayiler', d.bayiler, (x) => [x.firma, [x.yetkili, x.il].filter(Boolean).join(' · '), '#/bayi/' + x.id]), grp('Ürünler', d.urunler, (x) => [x.ad, [x.marka, x.sku].filter(Boolean).join(' · '), '#/urun/' + x.id]),
        S.length ? null : h('div', { class: 'ga-bos' }, 'Sonuç yok')); L.hidden = false; };
    let D = null;
    i.addEventListener('input', () => { clearTimeout(z); const q = i.value.trim(); if (q.length < 2) { kapat(); return; } z = setTimeout(async () => { son = q; try { const d = await api('/ara?q=' + encodeURIComponent(q)); if (son === q) { D = d; on = -1; ciz(d); } } catch (e) { /* sessiz */ } }, 180); });
    i.addEventListener('keydown', (e) => { if (L.hidden || !D) return; if (e.key === 'ArrowDown') { on = Math.min(S.length - 1, on + 1); ciz(D); e.preventDefault(); } else if (e.key === 'ArrowUp') { on = Math.max(0, on - 1); ciz(D); e.preventDefault(); } else if (e.key === 'Enter' && S.length) { e.preventDefault(); git(S[on >= 0 ? on : 0]); } else if (e.key === 'Escape') kapat(); });
    i.addEventListener('blur', () => setTimeout(kapat, 150)); i.addEventListener('focus', () => { if (D && i.value.trim().length >= 2) ciz(D); });
    return k;
  }
  document.addEventListener('keydown', (e) => { if (e.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '')) { const i = document.querySelector('.genel-ara input'); if (i) { e.preventDefault(); i.focus(); } } });

  // ---------------------------------------------------------------- giriş / kurulum
  async function giris() {
    let d = { kurulu: true }; try { d = await api('/durum'); } catch (e) { /* sunucu kapalıysa giriş formu yine gösterilir */ }
    const kur = !d.kurulu, msj = h('div', { role: 'alert', 'aria-live': 'assertive' });
    const F = { ad: inp('', { autocomplete: 'name', required: kur }), e: h('input', { type: 'email', autocomplete: 'username', required: true, placeholder: 'ornek@hasturk.com.tr', inputMode: 'email' }), p: h('input', { type: 'password', autocomplete: kur ? 'new-password' : 'current-password', required: true, placeholder: kur ? 'En az 8 karakter' : 'Şifreniz' }) };
    const goster = h('button', { type: 'button', class: 'sifre-g', 'aria-label': 'Şifreyi göster', 'aria-pressed': 'false', onclick: () => { const a = F.p.type === 'password'; F.p.type = a ? 'text' : 'password'; goster.setAttribute('aria-pressed', String(a)); goster.setAttribute('aria-label', a ? 'Şifreyi gizle' : 'Şifreyi göster'); rc(goster, ik(a ? 'gozk' : 'goz')); F.p.focus(); } }, ik('goz'));
    const gb = h('button', { class: 'btn ana buyuk', type: 'submit' }, h('span', null, kur ? 'Yönetici hesabını oluştur' : 'Giriş yap'));
    const caps = h('span', { class: 'ip uyari-y', hidden: true }, 'Büyük harf kilidi açık.');
    F.p.addEventListener('keyup', (e) => { caps.hidden = !(e.getModifierState && e.getModifierState('CapsLock')); });
    const pAlan = h('div', { class: 'alan' }, h('label', { for: F.p.id = 'gs' + ++alanNo }, 'Şifre'), h('div', { class: 'sifre-k' }, F.p, goster), kur ? h('span', { class: 'ip' }, 'En az 8 karakter; harf ve rakam içermeli.') : null, caps);
    const form = h('form', { class: 'giris-f', novalidate: true, onsubmit: (ev) => { ev.preventDefault(); rc(msj); if (!F.e.value.trim() || !F.p.value) { rc(msj, notK('E-posta ve şifrenizi yazın.', 'k')); (F.e.value.trim() ? F.p : F.e).focus(); return; }
      bekle(gb, async () => { rc(gb, h('span', null, kur ? 'Oluşturuluyor…' : 'Giriş yapılıyor…')); try { const r = await api(kur ? '/kurulum' : '/giris', { ad: F.ad.value, eposta: F.e.value, sifre: F.p.value }); CSRF = r.csrf; await benAl(); yol(); } catch (e) { rc(msj, notK(e.message, 'k')); F.p.select(); } finally { rc(gb, h('span', null, kur ? 'Yönetici hesabını oluştur' : 'Giriş yap')); } }); } },
      h('div', { class: 'giris-mlogo' }, logoEl()),
      h('h1', null, kur ? 'İlk kurulum' : 'Yönetici girişi'), h('p', { class: 'giris-a' }, kur ? 'Sistemin sahibi olacak yönetici hesabını oluşturun.' : 'Bayileri, siparişleri, tedarikçileri ve cari hesapları tek yerden yönetin.'),
      kur ? alan('Ad soyad', F.ad) : null, alan('E-posta', F.e), pAlan, msj, gb,
      h('div', { class: 'giris-alt' }, h('a', { href: '/' }, 'Bayi girişi'), h('span', null, '·'), h('a', { href: '/tedarikci' }, 'Tedarikçi girişi')));
    rc($app, h('div', { class: 'giris' },
      h('aside', { class: 'giris-marka' }, h('div', { class: 'gm-logo' }, h('img', { src: LOGO, alt: 'HasTürk', width: 220, height: 57 })), h('div', { class: 'gm-ic' }, h('span', { class: 'gm-e' }, 'HasTürk Bayi'), h('h2', null, 'Bayi yönetim paneli'), h('p', null, 'Sipariş onayı, sevkiyat, dropshipping, cari ve tahsilat; bayiler ve tedarikçilerle tek panelde.'),
        h('ul', null, [['tamam', 'Risk kontrollü sipariş onayı'], ['kamyon', 'Kendi ve tedarikçi sevkiyatları'], ['cuzdan', 'Cari, yaşlandırma ve kartla tahsilat']].map(([i, t]) => h('li', null, ik(i), t)))), h('small', { class: 'gm-alt' }, '© HasTürk Gübre')),
      h('main', { class: 'giris-sag' }, form)));
    document.title = 'Yönetici girişi · HasTürk Bayi';
  }
  async function benAl() { const d = await api('/ben'); BEN = d.yonetici; CSRF = d.csrf; }

  // ---------------------------------------------------------------- genel bakış
  function grafik(seri, saatlik) {
    const dar = innerWidth < 720, W = dar ? 360 : 1000, H = 240, ust = 12, alt = 26, sol = dar ? 44 : 64, ic = H - ust - alt, max = Math.max(1, ...seri.map((x) => x.tutar));
    const adim = (() => { const k = Math.pow(10, Math.floor(Math.log10(max))), s = [1, 2, 2.5, 5, 10].map((x) => x * k).find((x) => max / x <= 4) || k * 10; return s; })();
    const tavan = Math.ceil(max / adim) * adim || 1, gw = (W - sol) / seri.length, ns = 'http://www.w3.org/2000/svg';
    const el = (t, a) => { const e = document.createElementNS(ns, t); for (const k in a) e.setAttribute(k, a[k]); return e; };
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none', role: 'img', 'aria-label': 'Sipariş tutarı grafiği' });
    const kap = h('div', { class: 'grafik' }), ip = h('div', { class: 'ipucu' });
    for (let v = 0; v <= tavan + 1e-9; v += adim) { const y = ust + ic - (v / tavan) * ic; svg.append(el('line', { x1: sol, x2: W, y1: y, y2: y, stroke: v ? '#eef0f4' : '#dfe3ea', 'stroke-width': 1, 'vector-effect': 'non-scaling-stroke' })); const t = el('text', { x: sol - 10, y: y + 4, 'text-anchor': 'end', 'font-size': 11, fill: '#94a3b8' }); t.textContent = tlK(v).replace(',00', ''); svg.append(t); }
    const her = Math.ceil(seri.length / (innerWidth < 720 ? 4 : 8));
    seri.forEach((x, i) => {
      const bh = (x.tutar / tavan) * ic, bw = Math.max(2, Math.min(36, gw * 0.62)), bx = sol + i * gw + (gw - bw) / 2;
      if (x.tutar > 0) svg.append(el('rect', { x: bx, y: ust + ic - bh, width: bw, height: Math.max(1, bh), rx: Math.min(4, bw / 3), fill: '#2563eb' }));
      if (i % her === 0 || i === seri.length - 1 && seri.length < 3) { const t = el('text', { x: sol + i * gw + gw / 2, y: H - 6, 'text-anchor': 'middle', 'font-size': 11, fill: '#94a3b8' }); t.textContent = saatlik ? x.et : kisaT(gunMs(x.et)); svg.append(t); }
      const hed = el('rect', { x: sol + i * gw, y: ust, width: gw, height: ic, fill: 'transparent' });
      hed.addEventListener('mouseenter', () => { rc(ip, h('b', null, saatlik ? x.et : tarih(gunMs(x.et) + 6 * 3600e3)), h('div', null, tl(x.tutar)), h('div', { class: 'solgun' }, x.adet + ' sipariş')); ip.style.display = 'block'; const r = kap.getBoundingClientRect(), px = ((sol + i * gw + gw / 2) / W) * r.width; ip.style.left = Math.min(r.width - 150, Math.max(0, px - 70)) + 'px'; ip.style.top = '0px'; });
      hed.addEventListener('mouseleave', () => (ip.style.display = 'none'));
      svg.append(hed);
    });
    kap.append(svg, ip); return kap;
  }
  const fark = (a, b) => { if (!b && !a) return h('span', { class: 'fark esit' }, '—'); if (!b) return h('span', { class: 'fark art' }, 'yeni'); const p = Math.round(((a - b) / b) * 100); return h('span', { class: 'fark ' + (p > 0 ? 'art' : p < 0 ? 'azl' : 'esit') }, (p > 0 ? '+' : '') + p + '%'); };
  function yasKart(Y, baslik, bagsiz) {
    const top = YAS.reduce((a, [k]) => a + (Y[k] || 0), 0);
    return kart(kartBas(baslik || 'Alacak yaşlandırma', 'Açık borçlar, vadesine göre', bagsiz ? null : h('a', { class: 'bag', href: '#/finans' }, 'Ayrıntı')),
      kartIc(h('div', { class: 'yas-cubuk', role: 'img', 'aria-label': 'Yaşlandırma dağılımı' }, top ? YAS.filter(([k]) => Y[k] > 0).map(([k, , c]) => h('i', { class: c, style: 'width:' + ((Y[k] / top) * 100).toFixed(2) + '%' })) : null),
        h('div', { class: 'yas-liste', style: 'grid-template-columns:repeat(auto-fit,minmax(110px,1fr))' }, YAS.map(([k, et, c]) => h('div', null, h('em', null, h('i', { class: c }), et), h('strong', null, tl(Y[k] || 0)))))));
  }
  async function ozet(q) {
    const ar = new URLSearchParams(q || '').get('aralik') || '30';
    const ic = duzen({ aktif: 'ozet', baslik: 'Genel Bakış', sag: bagA('Manuel sipariş', '#/siparis/yeni', 'ana', 'arti') });
    ic.append(kart(h('div', { class: 'kart-ic' }, h('span', { class: 'isk', style: 'width:40%' })), iskelet(4, 5)));
    const d = await api('/ozet?aralik=' + ar);
    const saat = new Date(Date.now() + 3 * 3600e3).getUTCHours(), selam = saat < 12 ? 'Günaydın' : saat < 18 ? 'İyi günler' : 'İyi akşamlar';
    const ARL = [['bugun', 'Bugün'], ['7', '7 gün'], ['30', '30 gün'], ['ay', 'Bu ay']];
    const aralikEl = h('div', { class: 'aralik', role: 'group', 'aria-label': 'Tarih aralığı' }, ARL.map(([k, et]) => h('button', { type: 'button', class: k === ar ? 'on' : '', 'aria-pressed': String(k === ar), onclick: () => (location.hash = '#/?aralik=' + k) }, et)));
    const kpi = (et, v, alt, ek) => h('div', { class: 'kpi ' + (ek || '') }, h('em', null, et), h('strong', null, v), alt ? h('small', null, alt) : null);
    rc(ic,
      h('div', { class: 'satir-b', style: 'margin-bottom:14px;justify-content:space-between' }, h('div', null, h('div', { style: 'font-size:18px;font-weight:700' }, selam + ', ' + (BEN.ad || 'Yönetici')), h('div', { class: 'solgun', style: 'font-size:13px;margin-top:2px' }, new Date().toLocaleDateString('tr-TR', { ...TZ, day: 'numeric', month: 'long', year: 'numeric', weekday: 'long' }) + ' · ' + d.aktif_bayi + ' aktif bayi')),
        h('div', { class: 'satir-b' }, aralikEl, h('span', { class: 'solgun', style: 'font-size:13px' }, kisaT(d.bas) + (d.bit - d.bas > 86400000 ? ' – ' + kisaT(d.bit - 1) : '')))),
      kart(h('div', { class: 'kpi-serit', style: '--n:5;border-bottom:1px solid var(--cizgi2)' },
        kpi('Sipariş tutarı', [tl(d.donem.tutar), fark(d.donem.tutar, d.onceki.tutar)], 'Önceki dönem ' + tl(d.onceki.tutar), 'sec'),
        kpi('Sipariş sayısı', [sayiF(d.donem.adet), fark(d.donem.adet, d.onceki.adet)], d.donem.bayi + ' bayiden'),
        kpi('Ortalama sipariş', tl(d.donem.ort), 'İptaller hariç'),
        kpi('Toplam alacak', tl(d.alacak), d.bayi + ' bayi'),
        kpi('Vadesi geçen alacak', tl(d.gecikmis), d.geciken_bayi ? d.geciken_bayi + ' bayide' : 'Gecikme yok', d.gecikmis > 0 ? 'kotu' : '')),
        h('div', { class: 'kart-bas cizgisiz' }, h('div', null, h('h2', null, 'Sipariş tutarı'), h('p', null, (ar === 'bugun' ? 'Saatlik' : 'Günlük') + ' · KDV dahil · iptaller hariç'))),
        d.donem.adet ? grafik(d.seri, ar === 'bugun') : h('div', { class: 'bos', style: 'padding:40px' }, h('strong', null, 'Bu aralıkta sipariş yok'), 'Başka bir aralık seçin.')),
      h('div', { class: 'kisayol' },
        h('a', { class: 'kisa', href: '#/siparisler?g=onay&durum=onay_bekliyor' }, h('span', { class: 'ik s' }, ik('saat')), h('div', null, h('strong', null, d.onay), h('span', null, 'Onay bekleyen'), h('small', null, 'Açık hesap siparişleri'))),
        h('a', { class: 'kisa', href: '#/siparisler?g=onay&durum=odeme_bekliyor' }, h('span', { class: 'ik m' }, ik('kart')), h('div', null, h('strong', null, d.odeme), h('span', null, 'Ödeme bekleyen'), h('small', null, 'Havale ve kart siparişleri'))),
        h('a', { class: 'kisa', href: '#/siparisler?g=sevk' }, h('span', { class: 'ik' }, ik('kamyon')), h('div', null, h('strong', null, d.hazirlaniyor), h('span', null, 'Sevk edilecek'), h('small', null, 'Hazırlanıyor durumunda'))),
        h('a', { class: 'kisa', href: '#/finans?gecikme=1' }, h('span', { class: 'ik k' }, ik('uyari')), h('div', null, h('strong', null, d.geciken_bayi), h('span', null, 'Vadesi geçen bayi'), h('small', null, tl(d.gecikmis)))),
        h('a', { class: 'kisa', href: '#/basvurular' }, h('span', { class: 'ik y' }, ik('form')), h('div', null, h('strong', null, d.basvuru), h('span', null, 'Yeni başvuru'), h('small', null, 'Bayilik başvuruları')))),
      h('div', { class: 'duzen bolum' },
        h('div', null, kart(kartBas('Son siparişler', null, h('a', { class: 'bag', href: '#/siparisler?g=tum' }, 'Tümü')), siparisTablo(d.son, true)),
          kart(kartBas('En çok sipariş veren bayiler', 'Seçili aralıkta'), tablo(['Bayi', ['Sipariş', 'sag'], ['Tutar', 'sag']], d.en_cok.map((x) => h('tr', { class: 'tik', onclick: () => (location.hash = '#/bayi/' + x.id) }, td(x.firma, 'kalin'), td(x.adet, 'sag'), td(tl(x.tutar), 'sag kalin'))), bos('Bu aralıkta sipariş yok', null, null, 'grafik')))),
        h('div', null, yasKart(d.yaslandirma),
          kart(kartBas('Vadesi geçen bayiler', null, h('a', { class: 'bag', href: '#/hatirlatma' }, 'Hatırlatma')), d.gecikenler.length ? h('div', null, d.gecikenler.map((x) => h('a', { href: '#/bayi/' + x.id + '/cari', class: 'satir-b', style: 'justify-content:space-between;padding:11px 20px;border-bottom:1px solid var(--cizgi2)' }, h('div', { style: 'min-width:0' }, h('div', { class: 'kalin' }, x.firma), h('small', { class: 'solgun' }, x.gun + ' gün gecikme')), h('strong', { class: 'borc sayi' }, tl(x.tutar))))) : bos('Vadesi geçen alacak yok', null, null, 'tamam')))));
  }
  function siparisTablo(L, kisa, bayisiz) {
    return tablo(['Sipariş', ...(bayisiz ? [] : ['Bayi']), ...(kisa ? [] : ['Ödeme']), 'Durum', ['Tutar', 'sag']], L.map((x) => h('tr', { class: 'tik', onclick: () => (location.hash = '#/siparis/' + x.id) },
      td([h('span', { class: 'kalin' }, x.no), h('span', { class: 'alt-s' }, tarih(x.t, 1))], 'bas-h'), bayisiz ? null : td(x.firma, null, 'Bayi'), kisa ? null : td(YONTEM[x.yontem] || x.yontem, null, 'Ödeme'), td(durumRozet(x.durum), null, 'Durum'), td(tl(x.genel), 'sag kalin', 'Tutar'))),
      bos('Henüz sipariş yok', null, null, 'siparis'), { yigin: true });
  }

  // ---------------------------------------------------------------- siparişler
  const SG = {
    onay: { ad: 'Onay kuyruğu', alt: 'Onay ve ödeme bekleyen siparişler; risk uyarıları ile', d: ['onay_bekliyor', 'odeme_bekliyor'] },
    sevk: { ad: 'Sevkiyat', alt: 'Hazırlanan ve kargodaki siparişler', d: ['hazirlaniyor', 'kargoda', 'teslim'] },
    dropship: { ad: 'Dropshipping', alt: 'Bayinin müşterisine giden siparişler: müşteri adresine bizim kargomuzla ya da bayinin etiketiyle', d: ['onay_bekliyor', 'odeme_bekliyor', 'hazirlaniyor', 'kargoda', 'teslim'], ds: true },
    tum: { ad: 'Tüm siparişler', alt: 'Bayilerden gelen ve yönetimden açılan bütün siparişler', d: Object.keys(DURUM) },
  };
  const SF = { q: '', bas: '', bit: '', yontem: '', gonderim: '', s: 1, n: 20 }, SF_A = ['q', 'bas', 'bit', 'yontem', 'gonderim', 's', 'n'];
  async function siparisler(q) {
    const p = new URLSearchParams(q || ''), g = SG[p.get('g')] ? p.get('g') : 'tum', G = SG[g], durum = G.d.includes(p.get('durum')) ? p.get('durum') : '', bayiF = p.get('bayi') || '';
    Object.assign(SF, { q: '', bas: '', bit: '', yontem: '', gonderim: '', s: 1, n: 20 }); urlOku(q, SF, SF_A);
    const sabit = { g, ...(durum ? { durum } : {}), ...(bayiF ? { bayi: bayiF } : {}) }, urlG = () => urlYaz('/siparisler', SF, SF_A, sabit);
    const ic = duzen({ aktif: 'siparis.' + g, baslik: G.ad, alt: G.alt, yol: [['Siparişler', '#/siparisler?g=tum'], [G.ad]], sag: [h('a', { class: 'btn', href: '#/siparisler?g=dropship' }, ik('paket'), h('span', null, 'Dropshipping')), bagA('Manuel sipariş', '#/siparis/yeni', 'ana', 'arti')] });
    const kap = h('section', { class: 'kart' }, iskelet(8, 6)); ic.append(kap);
    const T = (await api('/siparisler')).siparisler, secili = new Set();
    const ara = h('input', { type: 'search', placeholder: 'Sipariş no ya da bayi ara', value: SF.q, 'aria-label': 'Sipariş ara' }), bas = h('input', { type: 'date', value: SF.bas, 'aria-label': 'Başlangıç tarihi' }), bit = h('input', { type: 'date', value: SF.bit, 'aria-label': 'Bitiş tarihi' });
    const yon = sec(SF.yontem, [['', 'Ödeme: tümü'], ...Object.entries(YONTEM)], { 'aria-label': 'Ödeme yöntemi' });
    const gon = sec(SF.gonderim, [['', 'Gönderim: tümü'], ...Object.entries(GONDERIM).filter(([k]) => !G.ds || k !== 'bayi')], { 'aria-label': 'Gönderim' });
    const govde = h('div');
    const gOk = (x) => (!G.ds || (x.gonderim || 'bayi') !== 'bayi') && (!SF.gonderim || (x.gonderim || 'bayi') === SF.gonderim);
    const filtrele = () => T.filter((x) => G.d.includes(x.durum) && gOk(x) && (!durum || x.durum === durum) && (!bayiF || x.bid === bayiF) && (!SF.yontem || x.yontem === SF.yontem) && (!SF.q || trK(x.no + ' ' + x.firma).includes(trK(SF.q))) && (!SF.bas || x.t >= gunMs(SF.bas)) && (!SF.bit || x.t < gunMs(SF.bit) + 864e5));
    function ciz() {
      urlG();
      const L = filtrele(), { dilim, alt } = sayfala(L, SF, ciz), say = (d) => T.filter((x) => (d ? x.durum === d : G.d.includes(x.durum)) && (!G.ds || (x.gonderim || 'bayi') !== 'bayi') && (!bayiF || x.bid === bayiF)).length;
      const sekme = h('nav', { class: 'sekmeler', 'aria-label': 'Durum' }, [['', 'Tümü'], ...G.d.map((d) => [d, DURUM[d]])].map(([d, et]) => h('a', { href: '#/siparisler?g=' + g + (d ? '&durum=' + d : '') + (bayiF ? '&bayi=' + bayiF : ''), class: d === durum ? 'on' : '' }, et, h('span', { class: 'n' }, say(d)))));
      const onaylanabilir = dilim.filter((x) => x.durum === 'onay_bekliyor');
      const tumSec = h('input', { type: 'checkbox', 'aria-label': 'Tümünü seç', checked: onaylanabilir.length > 0 && onaylanabilir.every((x) => secili.has(x.id)), onchange: (e) => { for (const x of onaylanabilir) e.target.checked ? secili.add(x.id) : secili.delete(x.id); ciz(); } });
      const toplu = secili.size ? h('div', { class: 'toplu-cubuk' }, h('strong', null, secili.size + ' sipariş seçili'), onayBtn('Seçilenleri onayla', 'Onaylansın mı? Tekrar tıklayın', 'ana kucuk', async () => { let n = 0; for (const id of secili) { await api('/siparis/' + id + '/islem', { islem: 'onayla' }); n++; } bildir(n + ' sipariş onaylandı'); secili.clear(); await rozetAl(); yol(); }, 'tamam'), btn('Seçimi kaldır', 'sade kucuk', () => { secili.clear(); ciz(); })) : null;
      const kutuluk = g !== 'sevk';
      const satir = (x) => h('tr', { class: 'tik' + (secili.has(x.id) ? ' sec' : ''), onclick: (e) => { if (!e.target.closest('input,button,a')) location.hash = '#/siparis/' + x.id; } },
        kutuluk ? td(x.durum === 'onay_bekliyor' ? h('input', { type: 'checkbox', 'aria-label': x.no + ' seç', checked: secili.has(x.id), onchange: (e) => { e.target.checked ? secili.add(x.id) : secili.delete(x.id); ciz(); } }) : null, 'dar gz') : null,
        td([h('span', { class: 'kalin' }, x.no), h('span', { class: 'alt-s' }, tarih(x.t, 1))], 'bas-h'),
        td(h('a', { href: '#/bayi/' + x.bid, class: 'kalin' }, x.firma), null, 'Bayi'), td([YONTEM[x.yontem] || x.yontem, x.kontrol ? h('span', { class: 'alt-s borc' }, 'Tutar kontrolü') : null], null, 'Ödeme'), td([gonderimRozet(x.gonderim), x.ted ? h('span', { class: 'alt-s' }, 'Tedarikçi var') : null], null, 'Gönderim'), td(sayiF(x.adet) + ' adet', 'sag', 'Adet'), td(tl(x.genel), 'sag kalin', 'Tutar'),
        td(durumRozet(x.durum), null, 'Durum'),
        g === 'onay' ? td(x.uyari && x.uyari.length ? h('div', { class: 'uyari-s' }, x.uyari.map((u) => h('span', null, ik('uyari'), u))) : x.durum === 'onay_bekliyor' ? h('span', { class: 'alacak', style: 'font-size:12.5px;font-weight:600' }, 'Risk yok') : h('span', { class: 'solgun' }, '—'), null, 'Kontrol') : null,
        td(x.durum === 'onay_bekliyor' ? (x.uyari && x.uyari.length ? onayBtn('Onayla', 'Uyarıya rağmen onayla', 'kucuk', () => hizliIslem(x, 'onayla')) : islemBtn('Onayla', 'kucuk ana', () => hizliIslem(x, 'onayla')))
          : x.durum === 'odeme_bekliyor' ? onayBtn('Ödeme alındı', 'Hesaba geçti mi?', 'kucuk', () => hizliIslem(x, 'odeme')) : x.durum === 'hazirlaniyor' ? bagA('Sevk et', '#/siparis/' + x.id, 'kucuk', 'kamyon') : x.durum === 'kargoda' ? islemBtn('Teslim edildi', 'kucuk', () => hizliIslem(x, 'teslim')) : null, 'sag dar'));
      const filtreli = SF.q || SF.bas || SF.bit || SF.yontem || SF.gonderim;
      rc(govde, sekme, h('div', { class: 'filtre' }, h('div', { class: 'ara' }, ik('ara'), ara), bas, h('span', { class: 'solgun' }, '–'), bit, yon, gon,
        filtreli ? btn('Filtreyi temizle', 'sade kucuk', () => { SF.q = SF.bas = SF.bit = SF.yontem = SF.gonderim = ''; ara.value = bas.value = bit.value = ''; yon.value = ''; gon.value = ''; ciz(); }, 'carpi') : null), toplu,
        tablo([...(kutuluk ? [['', 'dar']] : []), 'Sipariş / tarih', 'Bayi', 'Ödeme', 'Gönderim', ['Adet', 'sag'], ['Tutar', 'sag'], 'Durum', ...(g === 'onay' ? ['Risk kontrolü'] : []), ['', 'sag']], dilim.map(satir),
          bos(filtreli ? 'Bu filtreyle sipariş yok' : g === 'onay' ? 'Onay bekleyen sipariş yok' : g === 'dropship' ? 'Dropship siparişi yok' : 'Sipariş yok', g === 'onay' ? 'Yeni açık hesap ve havale siparişleri burada görünür.' : g === 'dropship' ? 'Dropshipping yetkili bayilerin müşteriye ya da etiketle gönderim siparişleri burada toplanır.' : null, null, 'siparis'), { yigin: true, uzun: true }), alt);
      if (kutuluk) rc(govde.querySelector('thead th') || h('th'), tumSec);
    }
    async function hizliIslem(x, is) { await api('/siparis/' + x.id + '/islem', { islem: is }); bildir(x.no + ': ' + ({ onayla: 'onaylandı', odeme: 'ödeme alındı', teslim: 'teslim edildi' })[is]); await rozetAl(); yol(); }
    let z; ara.oninput = () => { clearTimeout(z); z = setTimeout(() => { SF.q = ara.value.trim(); SF.s = 1; ciz(); }, 150); };
    bas.onchange = () => { SF.bas = bas.value; SF.s = 1; ciz(); }; bit.onchange = () => { SF.bit = bit.value; SF.s = 1; ciz(); }; yon.onchange = () => { SF.yontem = yon.value; SF.s = 1; ciz(); }; gon.onchange = () => { SF.gonderim = gon.value; SF.s = 1; ciz(); };
    rc(kap, bayiF ? h('div', { class: 'kart-ic sik', style: 'border-bottom:1px solid var(--cizgi2)' }, h('span', { class: 'solgun' }, 'Bayi filtresi: '), h('b', null, (T.find((x) => x.bid === bayiF) || {}).firma || 'Bayi'), ' ', h('a', { class: 'bag', href: '#/siparisler?g=' + g }, 'Kaldır')) : null, govde);
    ciz();
  }

  // ---------- risk kartı (bayi) ----------
  function dolulukEl(b) {
    if (b.hesap.tip !== 'limitli') return null;
    const p = b.doluluk ?? 0, s = p >= 100 ? 'k' : p >= 80 ? 's' : '';
    return h('div', { class: 'dol ' + s }, h('div', { class: 'c', role: 'meter', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.min(100, p), 'aria-label': 'Limit doluluğu' }, h('i', { style: 'width:' + Math.min(100, p) + '%' })), h('small', null, '%' + sayiF(p) + ' dolu · limit ' + tl(b.hesap.limit)));
  }
  function bayiRiskKart(b, ek) {
    const c = b.cari;
    return kart(kartBas('Bayi', null, h('a', { class: 'bag', href: '#/bayi/' + b.id }, 'Bayi kartı')), kartIc(
      h('div', { class: 'kalin', style: 'font-size:15px' }, b.firma), h('div', { class: 'solgun', style: 'font-size:13px;margin:2px 0 12px' }, [b.yetkili, b.tel, b.eposta].filter(Boolean).join(' · ') || '—'),
      bl([['Hesap', HESAP_K[b.hesap.tip] + (b.hesap.vade_gun ? ' · ' + b.hesap.vade_gun + ' gün vade' : '')], b.grup_ad ? ['Grup', b.grup_ad] : null, ['Bakiye', h('span', { class: 'sayi' }, tl(c.bakiye))],
        ['Vadesi geçen', c.vadesi_gecen > 0 ? h('span', { class: 'borc kalin sayi' }, tl(c.vadesi_gecen) + ' · ' + c.gecikme_gun + ' gün') : 'Yok'],
        ['Kullanılabilir', b.hesap.tip === 'pesin' ? 'Peşin çalışır' : c.kullanilabilir == null ? 'Limit yok' : h('span', { class: 'sayi' }, tl(c.kullanilabilir))],
        ['Son ödeme', b.son_odeme ? tl(b.son_odeme.tutar) + ' · ' + tarih(b.son_odeme.t) : 'Kayıt yok'], ['Ort. ödeme süresi', b.ort_odeme_gun == null ? '—' : b.ort_odeme_gun + ' gün']]),
      dolulukEl(b) ? h('div', { style: 'margin-top:12px' }, dolulukEl(b)) : null, ek || null));
  }

  // ---------- sipariş ayrıntısı ----------
  async function siparisDetay(id) {
    const ic = duzen({ aktif: 'siparis.tum', baslik: 'Sipariş', yol: [['Siparişler', '#/siparisler?g=tum'], ['Ayrıntı']] });
    ic.append(kart(iskelet(5, 4)));
    const d = await api('/siparis/' + id), x = d.siparis, b = d.bayi;
    const islem = async (is, ek) => { const r = await api('/siparis/' + id + '/islem', { islem: is, ...(ek || {}) }); bildir('Sipariş güncellendi'); await rozetAl(); siparisDetay(id); return r; };
    const gonderilen = {}; for (const sv of x.sevkiyatlar || []) for (const k of sv.kalemler || []) gonderilen[k.sku] = (gonderilen[k.sku] || 0) + k.adet;
    const tsku0 = new Set((d.alt_siparisler || []).filter((t) => t.durum !== 'iptal').flatMap((t) => t.satirlar.map((k) => k.sku)));
    const kalan = (k) => (tsku0.has(k.sku) ? 0 : Math.max(0, k.adet - (gonderilen[k.sku] || 0))), kismi = (x.sevkiyatlar || []).length > 0;
    // ana eylem
    const eylem = [];
    if (x.durum === 'onay_bekliyor') eylem.push(d.uyari.length ? onayBtn('Siparişi onayla', 'Uyarıya rağmen onayla', 'ana', () => islem('onayla'), 'tamam') : islemBtn('Siparişi onayla', 'ana', () => islem('onayla'), 'tamam'));
    if (x.durum === 'odeme_bekliyor') eylem.push(onayBtn('Ödeme alındı', 'Ödeme hesaba geçti mi? Tekrar tıklayın', 'ana', () => islem('odeme'), 'tamam'));
    if (x.durum === 'kargoda') eylem.push(islemBtn('Teslim edildi', 'ana', () => islem('teslim'), 'tamam'));
    const ustSag = [h('a', { class: 'btn', href: '#/siparis/' + id + '/paket' }, ik('paket'), h('span', null, 'Paket fişi')), h('a', { class: 'btn', href: '#/siparis/' + id + '/yazdir' }, ik('yazdir'), h('span', null, 'Sipariş formu')), ...eylem];
    const ic2 = duzen({ aktif: 'siparis.tum', baslik: 'Sipariş ' + x.no, yol: [['Siparişler', '#/siparisler?g=tum'], [x.no]], sag: ustSag, kaydir: true });
    // ilerleyiş
    const AD = x.yontem === 'cari' ? ['Alındı', 'Onaylandı', 'Hazırlanıyor', 'Kargoda', 'Teslim'] : ['Alındı', 'Ödeme alındı', 'Hazırlanıyor', 'Kargoda', 'Teslim'];
    const sira = { onay_bekliyor: 1, odeme_bekliyor: 1, hazirlaniyor: 2, kargoda: 3, teslim: 5, iptal: 0 }[x.durum] ?? 0;
    const adim = h('div', { class: 'adimlar' + (x.durum === 'iptal' ? ' iptal' : ''), 'aria-label': 'Sipariş ilerleyişi' }, AD.map((a, i) => h('div', { class: i < sira || (i === 0) ? 'ok' : i === sira ? 'su' : '' }, a)));
    // ürünler
    const urunTablo = tablo(['Ürün', ['Adet', 'sag'], ...(kismi ? [['Gönderilen', 'sag']] : []), ['Birim net (KDV dahil)', 'sag'], ['İskonto', 'sag'], ['Tutar (KDV dahil)', 'sag']], x.kalemler.map((k) => h('tr', null,
      td(h('div', { class: 'urun-h' }, kucukGorsel(k.img), h('div', null, h('b', null, k.ad), h('small', null, (k.varyant || 'Standart') + ' · ' + k.sku), tsku0.has(k.sku) ? h('small', { class: 'mor-y' }, 'Tedarikçi gönderir') : null)), 'bas-h'),
      td(sayiF(k.adet), 'sag', 'Adet'), kismi ? td(h('span', { class: gonderilen[k.sku] >= k.adet ? 'alacak kalin' : '' }, sayiF(gonderilen[k.sku] || 0)), 'sag', 'Gönderilen') : null,
      td(kdvD(k.net, k.net_haric ?? haric(k.net, k.kdv)), 'sag', 'Birim net'), td(k.ozel ? rozet('Özel fiyat', 'mor', 1) : '%' + k.bayi_iskonto + (k.kademe_iskonto ? ' + %' + k.kademe_iskonto : ''), 'sag solgun', 'İskonto'), td(kdvD(k.tutar, k.tutar_haric ?? haric(k.tutar, k.kdv), 1), 'sag', 'Tutar'))), null, { yigin: true });
    const toplam = h('dl', { class: 'toplamlar' }, h('dt', null, 'Liste toplamı'), h('dd', null, tl(x.toplam.liste)), h('dt', null, 'Bayi iskontosu'), h('dd', { class: 'alacak' }, '− ' + tl(x.toplam.iskonto)), h('dt', null, 'KDV hariç'), h('dd', null, tl(x.toplam.ara)), h('dt', null, 'KDV'), h('dd', null, tl(x.toplam.kdv)), x.toplam.teslimat ? [h('dt', null, x.gonderim_ad || 'Gönderim'), h('dd', null, tl(x.toplam.teslimat))] : [h('dt', null, 'Kargo'), h('dd', null, x.toplam.kargo ? tl(x.toplam.kargo) : 'Ücretsiz')], h('dt', { class: 'g' }, 'Genel toplam'), h('dd', { class: 'g' }, tl(x.toplam.genel)));
    const TS = d.alt_siparisler || [], tsku = new Set(TS.filter((t) => t.durum !== 'iptal').flatMap((t) => t.satirlar.map((k) => k.sku)));
    // sevkiyat
    let sevkKart = null;
    const kendiVar = x.kalemler.some((k) => !tsku0.has(k.sku));
    if ((['hazirlaniyor', 'kargoda'].includes(x.durum) && kendiVar) || (x.sevkiyatlar || []).some((sv) => !sv.tedarikci_id)) {
      const firma = inp(x.kargo ? x.kargo.firma : '', { placeholder: 'Ör. Yurtiçi Kargo, kendi aracımız', list: 'kargo-firmalari' }), takip = inp(x.kargo ? x.kargo.takip : '', { placeholder: 'Takip ya da irsaliye no' }), snot = inp('', { placeholder: 'Sevkiyat notu (isteğe bağlı)' });
      const dl = h('datalist', { id: 'kargo-firmalari' }, ['Yurtiçi Kargo', 'Aras Kargo', 'MNG Kargo', 'Sürat Kargo', 'PTT Kargo', 'Kendi aracımız', 'Ambar / nakliye'].map((f) => h('option', { value: f })));
      const ad = {}; const satirlar = x.kalemler.filter((k) => kalan(k) > 0).map((k) => { ad[k.sku] = sayiInp(kalan(k), { min: 0, max: kalan(k), style: 'width:96px;text-align:right', 'aria-label': k.ad + ' gönderilecek adet' }); return h('tr', null, td(h('div', null, h('b', { class: 'kalin' }, k.ad), h('span', { class: 'alt-s' }, (k.varyant || 'Standart') + ' · ' + k.sku))), td(sayiF(kalan(k)), 'sag'), td(ad[k.sku], 'sag')); });
      const gonder = () => islem('kargo', { firma: firma.value, takip: takip.value, not: snot.value, kalemler: x.kalemler.filter((k) => ad[k.sku]).map((k) => ({ sku: k.sku, adet: ad[k.sku].value })) });
      sevkKart = kart(kartBas('Sevkiyat', x.durum === 'hazirlaniyor' ? (kismi ? 'Kalan ürünleri gönderin' : 'Tamamını ya da bir kısmını gönderin') : 'Sipariş kargoda'),
        x.durum === 'hazirlaniyor' ? kartIc(izgara(3, alan('Kargo / sevk firması', firma), alan('Takip no', takip), alan('Not', snot)), dl,
          h('div', { style: 'margin-top:14px' }, h('table', { class: 'ed-tablo' }, h('thead', null, h('tr', null, h('th', null, 'Ürün'), h('th', { class: 'sag' }, 'Kalan'), h('th', { class: 'sag' }, 'Gönderilecek'))), h('tbody', null, satirlar))),
          h('div', { class: 'satir-b', style: 'margin-top:14px' }, islemBtn('Sevkiyatı kaydet', 'ana', gonder, 'kamyon'), btn('Tamamını seç', 'sade', () => x.kalemler.forEach((k) => ad[k.sku] && (ad[k.sku].value = kalan(k)))), h('span', { class: 'solgun', style: 'font-size:12.5px' }, tsku0.size ? 'Kendi ürünlerimiz ve tedarikçi gönderimleri tamamlanınca sipariş “Kargoda” olur.' : 'Tamamı gönderilince sipariş “Kargoda” olur.')))
          : x.durum === 'kargoda' ? kartIc(izgara(2, alan('Kargo firması', firma), alan('Takip no', takip)), dl, h('div', { style: 'margin-top:12px' }, islemBtn('Kargo bilgisini güncelle', '', () => islem('kargo', { firma: firma.value, takip: takip.value })))) : null,
        (x.sevkiyatlar || []).length ? tablo(['Sevkiyat', 'Gönderen', 'Firma / takip', ['Adet', 'sag'], 'Not'], x.sevkiyatlar.map((sv, i) => h('tr', null, td([h('span', { class: 'kalin' }, (i + 1) + '. sevkiyat'), h('span', { class: 'alt-s' }, tarih(sv.t, 1))]), td(sv.tedarikci_id ? [rozet('Tedarikçi', 'mor', 1), h('span', { class: 'alt-s' }, sv.ts_id || '')] : 'HasTürk', null, 'Gönderen'), td([sv.firma || '—', sv.takip ? h('span', { class: 'alt-s' }, sv.takip) : null]), td(sayiF(sv.kalemler.reduce((a, k) => a + k.adet, 0)), 'sag'), td(sv.not || '—', 'solgun')))) : null);
    }
    // iç not
    const icNot = ta(x.ic_not, 3, { placeholder: 'Yalnız yöneticiler görür' });
    const iptalNeden = inp('', { placeholder: 'İptal nedeni' });
    const iptalEdilebilir = !['iptal', 'kargoda', 'teslim'].includes(x.durum);
    const sag = h('div', null,
      x.durum === 'iptal' ? notK('Bu sipariş iptal edildi.', 's') : null,
      b ? bayiRiskKart(b) : kart(kartBas('Bayi'), kartIc(x.firma)),
      odemeKart(x, id, islem),
      teslimatKart(x),
      iptalEdilebilir ? kart(kartBas('Siparişi iptal et', x.yontem === 'cari' ? 'Cariye yazılan borç ters kayıtla kapatılır.' : 'Ödeme alınmışsa cariye iade kaydı düşülür.'), kartIc(alan('Neden', iptalNeden), h('div', { style: 'margin-top:12px' }, onayBtn('Siparişi iptal et', 'Emin misiniz? Tekrar tıklayın', 'tehlike', () => islem('iptal', { neden: iptalNeden.value }), 'carpi')))) : null);
    rc(ic2,
      x.odeme && x.odeme.durum === 'kontrol' ? notK(h('div', null, h('b', null, 'Kart ödemesi kontrol gerekli: '), 'tahsilat sistemindeki tutar sipariş tutarıyla aynı değil (beklenen ' + tl(x.toplam.genel) + ', tahsilat ' + tl(x.odeme.tahsilat && x.odeme.tahsilat.tutar) + '). Tahsilat kaydını inceleyin; doğruysa “Ödeme alındı” ile kapatın.'), 'k') : null,
      d.uyari && d.uyari.length ? notK(h('div', null, h('b', null, 'Onaydan önce kontrol edin: '), d.uyari.join(' · ')), 'k') : x.durum === 'onay_bekliyor' ? notK('Risk kontrolü temiz: vadesi geçen borç ya da limit aşımı yok.', 'y', 'tamam') : null,
      h('div', { class: 'duzen', style: x.durum === 'onay_bekliyor' ? 'margin-top:12px' : '' },
        h('div', null,
          kart(h('div', { class: 'kart-bas' }, h('div', null, h('h2', null, x.firma), h('p', null, tarih(x.t, 1) + ' · ' + x.yontem_ad + ' · ' + sayiF(x.toplam.adet) + ' adet')), h('div', { class: 'sag' }, durumRozet(x.durum))), adim),
          kart(kartBas('Ürünler', x.kalemler.length + ' kalem'), urunTablo, h('div', { class: 'kart-ic', style: 'border-top:1px solid var(--cizgi2)' }, toplam)),
          x.not ? kart(kartBas('Bayi notu'), kartIc(h('div', { style: 'white-space:pre-wrap' }, x.not))) : null,
          sevkKart,
          TS.map((t) => altSiparisKart(t, () => siparisDetay(id))),
          kart(kartBas('İç not', 'Bayi görmez'), kartIc(icNot, h('div', { style: 'margin-top:10px' }, islemBtn('Notu kaydet', 'kucuk', () => islem('not', { not: icNot.value }))))),
          kart(kartBas('Sipariş geçmişi'), kartIc(h('ol', { class: 'zc' }, x.gecmis.slice().reverse().map((g) => h('li', null, g.olay, h('small', null, tarih(g.t, 1) + (g.kim ? ' · ' + g.kim : '')))))))),
        sag));
  }

  function odemeKart(x, id, islem) {
    const o = x.odeme || {}, t = o.tahsilat || null;
    const durumEt = x.yontem === 'cari' ? 'Cariye borç yazıldı' : o.durum === 'alindi' ? 'Ödeme alındı · ' + tarih(o.t) : o.durum === 'kontrol' ? h('span', { class: 'borc kalin' }, 'Kontrol gerekli') : x.durum === 'iptal' ? '—' : 'Ödeme bekleniyor';
    const kartMi = x.yontem === 'kart';
    return kart(kartBas('Ödeme', kartMi ? 'HasTürk Tahsilat üzerinden' : null), kartIc(bl([['Yöntem', x.yontem_ad], ['Durum', durumEt], x.vade ? ['Vade', tarih(x.vade)] : null,
      kartMi && o.tahsilat_id ? ['Tahsilat no', h('span', { class: 'sayi' }, o.tahsilat_id)] : null, kartMi && t ? ['Tahsilat durumu', TDURUM[t.durum] || t.durum] : kartMi ? ['Tahsilat durumu', o.link_hata ? h('span', { class: 'borc' }, 'Link oluşturulamadı: ' + o.link_hata) : o.url ? 'Ödeme bekleniyor' : '—'] : null,
      t && t.kart_son4 ? ['Kart', '•••• ' + t.kart_son4] : null, t ? ['Taksit', t.taksit > 1 ? t.taksit + ' taksit (vade farkıyla)' : 'Tek çekim'] : null,
      t && t.tutar != null ? ['Anapara (cariye)', tl(t.tutar)] : null, t && t.cekilen != null ? ['Karttan çekilen', tl(t.cekilen)] : null, t && t.vade_farki ? ['Vade farkı', h('span', null, tl(t.vade_farki), h('small', { class: 'solgun', style: 'display:block' }, 'Bayi borcu değildir'))] : null,
      t && t.odeme_tarihi ? ['Ödeme tarihi', tarih(t.odeme_tarihi, 1)] : null, o.son && !t ? ['Link son geçerlilik', tarih(o.son, 1)] : null]),
      kartMi && x.durum !== 'iptal' ? h('div', { class: 'satir-b', style: 'margin-top:12px' }, o.tahsilat_id ? islemBtn('Durumu sorgula', 'kucuk', async () => { const r = await api('/siparis/' + id + '/odeme-sorgula', {}); bildir('Tahsilat durumu: ' + (TDURUM[r.durum] || r.durum)); await rozetAl(); siparisDetay(id); }, 'yenile') : null,
        x.durum === 'odeme_bekliyor' ? islemBtn(o.url ? 'Linki yenile' : 'Ödeme linki oluştur', 'kucuk', async () => { const r = await api('/siparis/' + id + '/odeme-linki', {}); bildir('Ödeme linki hazır'); siparisDetay(id); return r; }, 'kart') : null,
        o.url && x.durum === 'odeme_bekliyor' ? kopyala(o.url, 'Linki kopyala') : null) : null));
  }
  function etiketBag(e, yonetim) {
    const u = (yonetim ? '/api/y/etiket/' : '/api/etiket/') + e.id;
    return h('div', { class: 'etiket-s' }, ik(e.tur === 'pdf' ? 'form' : 'resim'), h('div', null, h('b', null, e.ad || 'Etiket'), h('small', null, (e.tur || '').toUpperCase() + (e.boyut ? ' · ' + Math.max(1, Math.round(e.boyut / 1024)) + ' KB' : ''))),
      h('div', { class: 'sag' }, e.tur !== 'pdf' ? btn('Önizle', 'kucuk sade', () => { const im = h('img', { src: u + '?onizle=1', alt: 'Kargo etiketi önizleme', style: 'max-width:100%;border:1px solid var(--cizgi);border-radius:8px' }); cekmece('Etiket · ' + (e.ad || ''), [im], [h('a', { class: 'btn ana', href: u, download: e.ad || 'etiket' }, ik('indir'), h('span', null, 'İndir'))]); }, 'goz') : null, h('a', { class: 'btn kucuk', href: u, download: e.ad || 'etiket' }, ik('indir'), h('span', null, 'İndir'))));
  }
  function teslimatKart(x) {
    const te = x.teslimat || { tip: 'bayi' };
    if (te.tip === 'etiket') return kart(kartBas('Gönderim · bayi etiketiyle', 'Paketi bayinin yüklediği etiketle gönderin'), kartIc((te.etiketler || []).map((e) => etiketBag(e, true)),
      bl([te.kargo_firma ? ['Kargo firması', te.kargo_firma] : null, te.takip_no ? ['Takip no', te.takip_no] : null, te.not ? ['Bayi notu', te.not] : null].filter(Boolean)), h('p', { class: 'solgun', style: 'font-size:12.5px;margin:10px 0 0' }, 'Paket fişinde fiyat yer almaz; kutuya fatura konmaz, fatura bayiye kesilir.')));
    if (te.tip === 'musteri') { const m = te.musteri || {};
      return kart(kartBas('Gönderim · müşteriye', 'Bizim kargo anlaşmamızla, müşteri adresine', kopyala(adresMetni(m), 'Adresi kopyala')), kartIc(h('div', { class: 'adres-b' }, h('div', { class: 'kalin' }, m.ad), m.tel ? h('div', null, m.tel) : null, h('div', null, m.adres), h('div', null, [m.mahalle, m.ilce, m.il].filter(Boolean).join(', ') + (m.posta_kodu ? ' · ' + m.posta_kodu : ''))),
        m.not ? h('div', { style: 'margin-top:8px;font-size:13px' }, h('span', { class: 'solgun' }, 'Teslimat notu: '), m.not) : null, h('p', { class: 'solgun', style: 'font-size:12.5px;margin:10px 0 0' }, te.fatura_bayiye !== false ? 'Fatura bayiye kesilir; pakete fiyatlı belge konmaz.' : 'Fatura müşteriye kesilecek.'))); }
    return kart(kartBas('Teslimat adresi', 'Bayiye gönderim', x.adres ? kopyala(adresMetni(x.adres), 'Kopyala') : null), kartIc(x.adres ? h('div', { class: 'adres-b' }, h('div', { class: 'kalin' }, x.adres.baslik || x.adres.ad || ''), x.adres.ad && x.adres.baslik ? h('div', null, x.adres.ad) : null, h('div', null, x.adres.adres), h('div', null, [x.adres.mahalle, x.adres.ilce, x.adres.il].filter(Boolean).join(', ') + (x.adres.posta_kodu ? ' · ' + x.adres.posta_kodu : '')), x.adres.tel ? h('div', { class: 'solgun' }, x.adres.tel) : null) : h('span', { class: 'solgun' }, 'Adres seçilmemiş')));
  }
  let TED_LISTE = null; const tedarikcileriAl = async (yeni) => { if (!TED_LISTE || yeni) TED_LISTE = (await api('/tedarikciler')).tedarikciler; return TED_LISTE; };
  function altSiparisKart(t, sonra) {
    const is = async (v, msj) => { await api('/tsiparis/' + t.id + '/islem', v); bildir(msj || 'Alt sipariş güncellendi'); await rozetAl(); sonra(); };
    const acik = !['kargoda', 'teslim', 'iptal'].includes(t.durum);
    const durS = sec(t.durum, Object.entries(TSDURUM).filter(([k]) => !['kargoda', 'iptal'].includes(k) || k === t.durum), { 'aria-label': 'Alt sipariş durumu', style: 'width:auto;height:34px' });
    durS.onchange = () => { if (durS.value !== t.durum) is({ islem: 'durum', durum: durS.value }).catch((e) => bildir(e.message, true)); };
    const devK = h('div');
    const devret = btn('Başka tedarikçiye ver', 'kucuk sade', async () => { const T = (await tedarikcileriAl()).filter((x) => x.id !== t.tedarikci_id && x.aktif); if (!T.length) return bildir('Başka aktif tedarikçi yok.', true); const s2 = sec('', [['', 'Tedarikçi seçin'], ...T.map((x) => [x.id, x.ad])], { 'aria-label': 'Yeni tedarikçi', style: 'width:auto;height:34px' }); rc(devK, h('div', { class: 'satir-b', style: 'margin-top:10px' }, s2, islemBtn('Devret', 'kucuk ana', () => { if (!s2.value) throw new Error('Tedarikçi seçin.'); return is({ islem: 'devret', tedarikci_id: s2.value }, 'Alt sipariş devredildi'); }))); }, 'depo');
    const notI = inp('', { placeholder: 'Tedarikçiye not yazın', 'aria-label': 'Not' });
    return kart(h('div', { class: 'kart-bas' }, h('div', null, h('h2', null, t.tedarikci_ad || 'Tedarikçi'), h('p', null, t.id + ' · ' + tarih(t.t, 1) + ' · alış ' + tl(t.toplam_alis_kdvli) + ' KDV dahil (hariç ' + tl(t.toplam_alis) + ')')), h('div', { class: 'sag' }, tsRozet(t.durum))),
      tablo(['Ürün', ['Adet', 'sag'], ['Alış birim (KDV dahil)', 'sag'], ['Toplam (KDV dahil)', 'sag']], t.satirlar.map((k) => h('tr', null, td([h('span', { class: 'kalin' }, k.urun), h('span', { class: 'alt-s' }, (k.secenek || 'Standart') + ' · ' + k.sku)], 'bas-h'), td(sayiF(k.adet), 'sag', 'Adet'), td(kdvD(k.alis_birim * (1 + k.kdv / 100), k.alis_birim), 'sag', 'Alış'), td(kdvD(k.alis_toplam * (1 + k.kdv / 100), k.alis_toplam, 1), 'sag', 'Toplam'))), null, { yigin: true }),
      kartIc(t.kargo ? notK('Kargoya verildi: ' + t.kargo.firma + (t.kargo.takip_no ? ' · ' + t.kargo.takip_no : '') + ' · ' + tarih(t.kargo.t, 1), 'y', 'kamyon') : null, t.sorun && t.durum === 'sorun' ? notK('Tedarikçi sorun bildirdi: ' + t.sorun.metin, 'k') : null,
        h('details', { class: 'ac-k' }, h('summary', null, 'Geçmiş ve notlar (' + ((t.gecmis || []).length) + ')'), h('ol', { class: 'zc' }, (t.gecmis || []).slice().reverse().map((g) => h('li', null, g.olay, h('small', null, tarih(g.t, 1) + (g.kim ? ' · ' + g.kim : '')))))),
        t.durum !== 'iptal' ? h('div', { class: 'satir-b', style: 'margin-top:12px' }, notI, islemBtn('Not gönder', 'kucuk', () => is({ islem: 'not', metin: notI.value }, 'Not eklendi'), 'mesaj')) : null,
        h('div', { class: 'satir-b', style: 'margin-top:12px' }, acik ? h('label', { class: 'satir-b', style: 'font-size:13px;color:var(--soluk)' }, 'Durum', durS) : null, acik ? devret : null, t.durum !== 'iptal' && t.durum !== 'teslim' ? onayBtn('Alt siparişi iptal et', 'İptal edilsin mi?', 'kucuk tehlike', () => is({ islem: 'iptal' }, 'Alt sipariş iptal edildi'), 'carpi') : null, h('a', { class: 'bag', href: '#/tedarikci/' + t.tedarikci_id, style: 'margin-left:auto' }, 'Tedarikçi kartı')), devK));
  }

  // ---------- paket fişi / sevk irsaliyesi (fiyatsız) ----------
  async function paketFisi(id) {
    const [d, a] = await Promise.all([api('/siparis/' + id), AYAR ? Promise.resolve(AYAR) : api('/ayar')]); AYAR = a; const x = d.siparis, te = x.teslimat || { tip: 'bayi' };
    const TS = d.alt_siparisler || [], tsku = new Set(TS.filter((t) => t.durum !== 'iptal').flatMap((t) => t.satirlar.map((k) => k.sku)));
    const kendi = x.kalemler.filter((k) => !tsku.has(k.sku)), alici = te.tip === 'musteri' ? te.musteri : x.adres;
    const gonderen = te.tip === 'bayi' ? (a.unvan || a.firma) : x.firma;
    rc($app, h('div', { class: 'y-arac' }, h('div', { class: 'satir-b' }, bagA('Geri', '#/siparis/' + id, '', 'sol'), btn('Yazdır', 'ana', () => window.print(), 'yazdir'), h('span', { class: 'solgun', style: 'font-size:13px' }, 'Fiyat içermez; pakete konabilir.'))),
      h('article', { class: 'yazdir' },
        h('div', { class: 'yb' }, h('div', null, te.tip === 'bayi' ? h('img', { src: LOGO, alt: 'HasTürk', class: 'yazdir-logo' }) : h('h1', null, gonderen), te.tip === 'bayi' ? h('div', { class: 'solgun', style: 'font-size:13px;margin-top:6px' }, [a.adres, a.telefon].filter(Boolean).join(' · ')) : null),
          h('div', { style: 'text-align:right' }, h('div', { style: 'font-size:12px;color:var(--soluk);text-transform:uppercase;letter-spacing:.06em' }, 'Paket fişi / sevk listesi'), h('div', { style: 'font-size:18px;font-weight:700' }, x.no), h('div', { class: 'solgun', style: 'font-size:13px' }, tarih(Date.now(), 1)))),
        h('div', { class: 'iki' }, h('div', null, h('h4', null, 'Gönderen'), h('div', { class: 'kalin' }, gonderen)),
          h('div', null, h('h4', null, 'Alıcı'), te.tip === 'etiket' ? h('div', null, 'Bayi etiketi kullanılır' + (te.kargo_firma ? ' · ' + te.kargo_firma : '') + (te.takip_no ? ' · ' + te.takip_no : '')) : alici ? [h('div', { class: 'kalin' }, alici.ad || alici.baslik || ''), h('div', null, alici.adres), h('div', null, [alici.mahalle, alici.ilce, alici.il].filter(Boolean).join(', ') + (alici.posta_kodu ? ' ' + alici.posta_kodu : '')), alici.tel ? h('div', null, alici.tel) : null] : h('div', null, '—'))),
        h('table', null, h('thead', null, h('tr', null, ['#', 'Ürün', 'Kod', 'Adet', 'Kontrol'].map((t, i) => h('th', { style: i === 3 ? 'text-align:right' : i === 4 ? 'text-align:center;width:70px' : '' }, t)))),
          h('tbody', null, kendi.map((k, i) => h('tr', null, h('td', null, i + 1), h('td', null, k.ad + (k.varyant ? ' · ' + k.varyant : '')), h('td', null, k.sku), h('td', { style: 'text-align:right;font-weight:700' }, sayiF(k.adet)), h('td', { style: 'text-align:center' }, '☐'))))),
        h('p', { style: 'margin-top:14px;font-size:13px' }, 'Toplam ' + sayiF(kendi.reduce((t, k) => t + k.adet, 0)) + ' adet, ' + kendi.length + ' kalem.' + (tsku.size ? ' Tedarikçinin gönderdiği ' + tsku.size + ' kalem bu listede yok.' : '')),
        te.tip === 'musteri' && te.musteri && te.musteri.not ? h('p', { style: 'font-size:13px' }, 'Teslimat notu: ' + te.musteri.not) : null,
        h('div', { class: 'iki', style: 'margin-top:40px' }, h('div', null, h('h4', null, 'Hazırlayan'), h('div', { style: 'border-bottom:1px solid #94a3b8;height:36px' })), h('div', null, h('h4', null, 'Kontrol eden'), h('div', { style: 'border-bottom:1px solid #94a3b8;height:36px' })))));
    document.title = x.no + ' · Paket fişi';
  }

  // ---------- yazdırma görünümü ----------
  async function yazdir(id) {
    const [d, a] = await Promise.all([api('/siparis/' + id), AYAR ? Promise.resolve(AYAR) : api('/ayar')]); AYAR = a; const x = d.siparis, b = d.bayi || {};
    rc($app, h('div', { class: 'y-arac' }, h('div', { class: 'satir-b' }, bagA('Geri', '#/siparis/' + id, '', 'sol'), btn('Yazdır', 'ana', () => window.print(), 'yazdir'))),
      h('article', { class: 'yazdir' },
        h('div', { class: 'yb' }, h('div', null, h('img', { src: LOGO, alt: 'HasTürk', class: 'yazdir-logo' }), h('h1', { style: 'margin-top:8px' }, a.unvan || a.firma), h('div', { class: 'solgun', style: 'font-size:13px;margin-top:4px' }, [a.adres, a.telefon, a.eposta].filter(Boolean).join(' · ')), a.vergi_no ? h('div', { class: 'solgun', style: 'font-size:13px' }, (a.vergi_dairesi ? a.vergi_dairesi + ' VD · ' : '') + 'VKN ' + a.vergi_no) : null),
          h('div', { style: 'text-align:right' }, h('div', { style: 'font-size:12px;color:var(--soluk);text-transform:uppercase;letter-spacing:.06em' }, 'Sipariş formu'), h('div', { style: 'font-size:18px;font-weight:700' }, x.no), h('div', { class: 'solgun', style: 'font-size:13px' }, tarih(x.t, 1)), h('div', { style: 'font-size:13px;margin-top:4px' }, DURUM[x.durum]))),
        h('div', { class: 'iki' }, h('div', null, h('h4', null, 'Bayi'), h('div', { class: 'kalin' }, x.firma), h('div', null, [b.yetkili, b.tel].filter(Boolean).join(' · ')), b.vergi_no ? h('div', null, (b.vergi_dairesi ? b.vergi_dairesi + ' VD · ' : '') + 'VKN ' + b.vergi_no) : null),
          h('div', null, h('h4', null, 'Teslimat'), x.adres ? [h('div', { class: 'kalin' }, x.adres.ad || x.adres.baslik || ''), h('div', null, x.adres.adres), h('div', null, [x.adres.ilce, x.adres.il].filter(Boolean).join(' / ')), x.adres.tel ? h('div', null, x.adres.tel) : null] : h('div', null, '—'), h('div', { style: 'margin-top:6px' }, 'Ödeme: ' + x.yontem_ad + (x.vade ? ' · vade ' + tarih(x.vade) : '')))),
        h('table', null, h('thead', null, h('tr', null, ['#', 'Ürün', 'Kod', 'Adet', 'Birim (KDV dahil)', 'Tutar (KDV dahil)'].map((t, i) => h('th', { style: i >= 3 ? 'text-align:right' : '' }, t)))),
          h('tbody', null, x.kalemler.map((k, i) => h('tr', null, h('td', null, i + 1), h('td', null, k.ad + (k.varyant ? ' · ' + k.varyant : '')), h('td', null, k.sku), h('td', { style: 'text-align:right' }, sayiF(k.adet)), h('td', { style: 'text-align:right' }, tl(k.net)), h('td', { style: 'text-align:right' }, tl(k.tutar)))))),
        h('dl', { class: 'toplamlar', style: 'margin-top:16px' }, h('dt', null, 'KDV hariç'), h('dd', null, tl(x.toplam.ara)), h('dt', null, 'KDV'), h('dd', null, tl(x.toplam.kdv)), h('dt', null, 'Kargo'), h('dd', null, tl(x.toplam.kargo)), h('dt', { class: 'g' }, 'Genel toplam'), h('dd', { class: 'g' }, tl(x.toplam.genel))),
        x.not ? h('p', { style: 'margin-top:20px;font-size:13px' }, 'Bayi notu: ' + x.not) : null,
        h('div', { class: 'iki', style: 'margin-top:48px' }, h('div', null, h('h4', null, 'Teslim eden'), h('div', { style: 'border-bottom:1px solid #94a3b8;height:36px' })), h('div', null, h('h4', null, 'Teslim alan'), h('div', { style: 'border-bottom:1px solid #94a3b8;height:36px' })))));
    document.title = x.no + ' · Sipariş formu';
  }

  // ---------- seçici (bayi / ürün arama) ----------
  function secici(o) {
    // o: { yer, ara(t) -> [{ id, ad, alt, img, deger }], sec(deger) }
    const i = h('input', { type: 'search', placeholder: o.yer, autocomplete: 'off', 'aria-label': o.yer }), L = h('div', { class: 'liste', role: 'listbox', hidden: true }), k = h('div', { class: 'secici' }, h('div', { class: 'ara', style: 'max-width:none' }, ik('ara'), i), L);
    let S = [], on = -1;
    const kapat = () => { L.hidden = true; on = -1; };
    const ciz = () => { S = o.ara(i.value.trim()).slice(0, 30); rc(L, S.length ? S.map((x, j) => h('button', { type: 'button', role: 'option', class: j === on ? 'on' : '', onmousedown: (e) => { e.preventDefault(); sec(x); } }, x.img !== undefined ? kucukGorsel(x.img) : null, h('span', { style: 'min-width:0' }, h('span', { class: 'kalin' }, x.ad), x.alt ? h('small', null, x.alt) : null))) : h('div', { class: 'bos-s' }, 'Sonuç yok')); L.hidden = false; };
    const sec = (x) => { o.sec(x.deger); i.value = o.temizle === false ? x.ad : ''; kapat(); };
    i.addEventListener('input', () => { on = -1; ciz(); }); i.addEventListener('focus', ciz); i.addEventListener('blur', () => setTimeout(kapat, 120));
    i.addEventListener('keydown', (e) => { if (L.hidden) return; if (e.key === 'ArrowDown') { on = Math.min(S.length - 1, on + 1); ciz(); e.preventDefault(); } else if (e.key === 'ArrowUp') { on = Math.max(0, on - 1); ciz(); e.preventDefault(); } else if (e.key === 'Enter' && S[on >= 0 ? on : 0]) { e.preventDefault(); sec(S[on >= 0 ? on : 0]); } else if (e.key === 'Escape') kapat(); });
    k.input = i; return k;
  }
  const varyantAra = (U, t) => { const q = trK(t); const R = []; for (const u of U) for (const v of u.varyantlar || []) { if (v.aktif === false || u.aktif === false) continue; if (!q || trK(u.ad + ' ' + (v.ad || '') + ' ' + v.sku + ' ' + u.marka).includes(q)) R.push({ ad: u.ad + (v.ad ? ' · ' + v.ad : ''), alt: v.sku + ' · ' + u.marka + ' · liste ' + tl(v.liste) + ' KDV dahil (hariç ' + tl(haric(v.liste, u.kdv ?? 20)) + ')', img: gorselListe(u)[0] || '', deger: { u, v } }); if (R.length > 40) return R; } return R; };
  let KATS = null; const kategorileriAl = async (yeni) => { if (!KATS || yeni) KATS = (await api('/kategoriler')).kategoriler; return KATS; };
  // Kategori iskonto tablosu: { <kategori>: % }. ust: üstten gelen değerler (grup / kategori varsayılanı) yer tutucu olarak
  function katIskTablo(K, D, ust, degisti) {
    return h('div', { class: 'tablo-sar' }, h('table', { class: 'ed-tablo kat-isk' }, h('thead', null, h('tr', null, h('th', null, 'Kategori'), h('th', { class: 'sag' }, 'Ürün'), h('th', null, 'Geçerli olacak'), h('th', { class: 'sag', style: 'width:150px' }, 'Oran'))),
      h('tbody', null, K.map((k) => { const u = ust(k), e = sayiInp(D[k.ad] ?? '', { min: 0, max: 100, placeholder: u.oran != null ? String(u.oran) : '—', 'aria-label': k.ad + ' iskonto', style: 'text-align:right' }), g = h('span', { class: 'solgun' });
        const yaz = () => rc(g, e.value !== '' ? h('span', { class: 'kalin', style: 'color:var(--mavi)' }, '%' + e.value + ' · bu kayıt') : u.oran != null ? '%' + u.oran + ' · ' + u.kaynak : 'Genel iskonto');
        e.oninput = () => { if (e.value === '') delete D[k.ad]; else D[k.ad] = e.value; yaz(); degisti && degisti(); }; yaz();
        return h('tr', null, h('td', null, h('b', null, k.ad), !k.gorunur ? h('small', { class: 'solgun', style: 'display:block' }, 'Bayilere gizli') : null), h('td', { class: 'sag solgun' }, sayiF(k.urun)), h('td', null, g), h('td', { class: 'sag' }, ekli(e, '%'))); }))));
  }
  // Marka iskontoları: çok marka olduğundan oran yazılanlar üstte, gerisi aranabilir açılır listede
  function markaIsk(markalar, D, yer) {
    const kap = h('div'), q = h('input', { type: 'search', placeholder: 'Marka ara', 'aria-label': 'Marka ara' }), liste = h('div');
    const alanM = (m) => { const e = sayiInp(D[m] ?? '', { min: 0, max: 100, placeholder: yer(m) }); e.oninput = () => { if (e.value === '') delete D[m]; else D[m] = e.value; kirlet(); }; return alan(m, ekli(e, '%')); };
    const yazili = markalar.filter((m) => D[m] != null && D[m] !== '');
    const ciz = () => { const t = trK(q.value.trim()); rc(liste, izgara(3, markalar.filter((m) => !yazili.includes(m) && (!t || trK(m).includes(t))).map(alanM))); };
    q.oninput = ciz; ciz();
    rc(kap, yazili.length ? izgara(3, yazili.map(alanM)) : h('p', { class: 'solgun', style: 'margin:0;font-size:13.5px' }, 'Markaya özel oran yok.'),
      h('details', { class: 'ac-k', style: 'margin-top:14px' }, h('summary', null, 'Diğer markalar (' + (markalar.length - yazili.length) + ')'), h('div', { style: 'margin:12px 0;max-width:320px' }, h('div', { class: 'ara', style: 'max-width:none' }, ik('ara'), q)), liste));
    return kap;
  }
  async function urunleriAl(yeni) { if (!URUNLER || yeni) URUNLER = (await api('/urunler')).urunler; return URUNLER; }

  // ---------- manuel sipariş ----------
  async function manuelSiparis(q) {
    const ic = duzen({ aktif: 'siparis.manuel', baslik: 'Manuel sipariş', yol: [['Siparişler', '#/siparisler?g=tum'], ['Manuel sipariş']] });
    ic.append(kart(iskelet(4, 3)));
    const [BL, U] = await Promise.all([api('/bayiler'), urunleriAl()]), B = BL.bayiler.filter((b) => b.aktif);
    const st = { bid: new URLSearchParams(q || '').get('bayi') || '', satir: [], yontem: '', adres: '', not: '', zorla: false, S: null, tip: 'bayi', musteri: { ad: '', tel: '', il: '', ilce: '', mahalle: '', adres: '', not: '' } };
    const sol = h('div'), sagK = h('div');
    let z;
    const hesapla = () => { clearTimeout(z); z = setTimeout(async () => { if (!st.bid) return ciz(); try { st.S = await api('/sepet', { bid: st.bid, satirlar: st.satir.map((x) => ({ sku: x.sku, adet: x.adet })), teslimat_tip: st.tip }); if (!st.yontem || !st.S.yontemler.find((y) => y.id === st.yontem)) { const ilk = st.S.yontemler.find((y) => y.acik); st.yontem = ilk ? ilk.id : 'cari'; } } catch (e) { if (e.message !== 'oturum') bildir(e.message, true); } ciz(); }, 200); };
    const bayiSec = secici({ yer: 'Bayi ara (firma, yetkili, e-posta)', ara: (t) => B.filter((b) => !t || trK(b.firma + ' ' + b.yetkili + ' ' + b.eposta).includes(trK(t))).map((b) => ({ ad: b.firma, alt: HESAP_K[b.hesap.tip] + ' · bakiye ' + tl(b.cari.bakiye), deger: b.id })), sec: (id) => { st.bid = id; st.adres = ''; st.tip = 'bayi'; hesapla(); } });
    const urunSec = secici({ yer: 'Ürün ekle: ad, seçenek ya da kod yazın', ara: (t) => varyantAra(U, t), sec: ({ u, v }) => { const v0 = st.satir.find((x) => x.sku === v.sku); const min = Math.max(1, (u.kural && u.kural.sadece_koli && u.kural.koli > 1 ? u.kural.koli : (u.kural && u.kural.min) || 1)); if (v0) v0.adet += min; else st.satir.push({ sku: v.sku, adet: min }); hesapla(); setTimeout(() => urunSec.input.focus(), 0); } });
    function ciz() {
      const b = B.find((x) => x.id === st.bid), S = st.S, odak = document.activeElement === urunSec.input;
      setTimeout(() => { if (odak && urunSec.isConnected) urunSec.input.focus(); }, 0);
      const kalemBul = (sku) => S && S.kalemler.find((k) => k.sku === sku);
      rc(sol,
        kart(kartBas('Bayi', 'Sipariş bu bayi adına, bayinin fiyat ve hesap koşullarıyla açılır'), kartIc(b ? h('div', { class: 'satir-b', style: 'justify-content:space-between' }, h('div', null, h('div', { class: 'kalin', style: 'font-size:15px' }, b.firma), h('div', { class: 'solgun', style: 'font-size:13px' }, HESAP_K[b.hesap.tip] + (b.grup_ad ? ' · ' + b.grup_ad : '') + ' · genel iskonto %' + (b.iskonto ?? b.grup_iskonto ?? 0))), btn('Değiştir', 'kucuk', () => { st.bid = ''; st.S = null; ciz(); })) : bayiSec)),
        b ? kart(kartBas('Ürünler', st.satir.length ? st.satir.length + ' kalem' : 'Ürün arayıp ekleyin'), kartIc(urunSec),
          st.satir.length ? tablo(['Ürün', ['Adet', 'sag'], ['Birim net (KDV dahil)', 'sag'], ['Tutar (KDV dahil)', 'sag'], ''], st.satir.map((x) => { const k = kalemBul(x.sku), uv = U.flatMap((u) => u.varyantlar.map((v) => ({ u, v }))).find((o) => o.v.sku === x.sku); const a = sayiInp(x.adet, { min: 1, style: 'width:90px;text-align:right', 'aria-label': 'Adet' }); a.onchange = () => { x.adet = Math.max(1, Math.floor(+a.value || 1)); hesapla(); };
            return h('tr', null, td(h('div', { class: 'urun-h' }, kucukGorsel(uv ? gorselListe(uv.u)[0] : ''), h('div', null, h('b', null, uv ? uv.u.ad : x.sku), h('small', null, (uv && uv.v.ad ? uv.v.ad + ' · ' : '') + x.sku), k && k.hata ? h('small', { class: 'borc' }, k.hata) : k && k.kural && (k.kural.koli > 1 || k.kural.min > 1) ? h('small', null, [k.kural.sadece_koli ? 'Koli ' + k.kural.koli : null, k.kural.min > 1 ? 'en az ' + k.kural.min : null, k.kural.adim > 1 && !k.kural.sadece_koli ? k.kural.adim + "'şer" : null].filter(Boolean).join(' · ')) : null))),
              td(a, 'sag'), td(k ? [kdvD(k.net, k.net_haric), h('span', { class: 'alt-s' }, k.ozel ? 'Özel fiyat' : '%' + k.bayi_iskonto + (k.kademe_iskonto ? ' + %' + k.kademe_iskonto : ''))] : '—', 'sag'), td(k ? kdvD(k.tutar, k.tutar_haric, 1) : '—', 'sag'), td(btn(null, 'sade kucuk ikon', () => { st.satir = st.satir.filter((y) => y !== x); hesapla(); }, 'cop', { 'aria-label': 'Satırı sil' }), 'dar')); })) : bos('Henüz ürün yok', 'Yukarıdaki kutuya ürün adı ya da kodu yazın.', null, 'sepet')) : null,
        b && b.dropship ? kart(kartBas('Gönderim', 'Bu bayi dropshipping yapabilir'), kartIc(h('div', { class: 'secim-k', role: 'radiogroup', 'aria-label': 'Gönderim', style: 'grid-template-columns:repeat(2,minmax(0,1fr))' }, [['bayi', 'Bayiye', 'Bayinin kayıtlı adresine'], ['musteri', 'Müşteriye', 'Bayinin müşterisine, bizim kargomuzla']].map(([k, et, alt]) => h('label', { class: st.tip === k ? 'on' : '' }, h('input', { type: 'radio', name: 'mtip', checked: st.tip === k, onchange: () => { st.tip = k; hesapla(); } }), h('span', null, h('b', null, et), h('small', null, alt))))),
          st.tip === 'musteri' ? h('div', { style: 'margin-top:14px' }, izgara(2, alan('Alıcı ad soyad', inp(st.musteri.ad, { oninput: (e) => (st.musteri.ad = e.target.value) })), alan('Alıcı telefon', h('input', { type: 'tel', value: st.musteri.tel, placeholder: '05xx xxx xx xx', oninput: (e) => (st.musteri.tel = e.target.value) }))), h('div', { style: 'margin-top:12px' }, adresSec(st.musteri)), h('div', { style: 'margin-top:12px' }, alan('Teslimat notu', inp(st.musteri.not, { oninput: (e) => (st.musteri.not = e.target.value) }), null, true))) : null)) : null,
        b ? kart(kartBas(st.tip === 'musteri' ? 'Not' : 'Teslimat ve not'), kartIc(izgara(2, st.tip === 'musteri' ? null : alan('Teslimat adresi', sec(st.adres, [['', (b.adresler || []).length ? 'İlk kayıtlı adres' : 'Kayıtlı adres yok'], ...(b.adresler || []).map((a) => [a.id, (a.baslik || a.ad || 'Adres') + ' · ' + [a.ilce, a.il].filter(Boolean).join('/')])], { onchange: (e) => (st.adres = e.target.value) })),
          alan('Sipariş notu', inp(st.not, { oninput: (e) => (st.not = e.target.value), placeholder: 'Bayi de görür' }), null, true)))) : null);
      const yontemEl = S ? h('div', { style: 'display:flex;flex-direction:column;gap:8px' }, S.yontemler.map((y) => h('label', { class: 'onay', style: 'border:1px solid ' + (st.yontem === y.id ? 'var(--mavi)' : 'var(--cizgi)') + ';border-radius:10px;padding:10px 12px;opacity:' + (y.acik || y.id === 'cari' ? 1 : .55) },
        h('input', { type: 'radio', name: 'yontem', checked: st.yontem === y.id, disabled: !y.acik && !(y.id === 'cari' && b && b.hesap.tip !== 'pesin'), onchange: () => { st.yontem = y.id; ciz(); } }), h('span', null, y.ad, h('small', { class: !y.acik ? 'borc' : '' }, y.not))))) : null;
      const cariKapali = S && st.yontem === 'cari' && !(S.yontemler.find((y) => y.id === 'cari') || {}).acik;
      const zor = kutuOnay(st.zorla, 'Engeli aşarak açık hesaba yaz', 'Limit ya da vade engeli yönetici kararıyla aşılır; sipariş geçmişine yazılır.'); zor.c.onchange = () => { st.zorla = zor.c.checked; ciz(); };
      const olustur = btn('Siparişi oluştur', 'ana', (bt) => bekle(bt, async () => { const r = await api('/siparis', { bid: st.bid, satirlar: st.satir, yontem: st.yontem, adres: st.adres, not: st.not, zorla: st.zorla, beklenen: S.genel, teslimat: st.tip === 'musteri' ? { tip: 'musteri', musteri: st.musteri } : { tip: 'bayi', adres_id: st.adres } }); bildir('Sipariş ' + r.no + ' oluşturuldu'); await rozetAl(); location.hash = '#/siparis/' + r.id; }), 'tamam', { disabled: !S || !S.kalemler.length || S.hatalar.length > 0 || (cariKapali && !st.zorla), style: 'width:100%' });
      rc(sagK, b ? bayiRiskKart(b) : null,
        kart(kartBas('Özet'), kartIc(S && S.kalemler.length ? h('dl', { class: 'toplamlar', style: 'max-width:none' }, h('dt', null, 'Liste toplamı'), h('dd', null, tl(S.liste)), h('dt', null, 'İskonto'), h('dd', { class: 'alacak' }, '− ' + tl(S.iskonto)), h('dt', null, 'KDV hariç'), h('dd', null, tl(S.ara)), h('dt', null, 'KDV'), h('dd', null, tl(S.kdv)), S.teslimat_ucreti ? [h('dt', null, 'Müşteriye gönderim'), h('dd', null, tl(S.teslimat_ucreti))] : [h('dt', null, 'Kargo'), h('dd', null, S.kargo ? tl(S.kargo) : 'Ücretsiz')], h('dt', { class: 'g' }, 'Genel toplam'), h('dd', { class: 'g' }, tl(S.genel))) : h('span', { class: 'solgun' }, b ? 'Ürün ekleyince tutar burada hesaplanır.' : 'Önce bayi seçin.'),
          S && S.hatalar.filter((x) => !x.sku).map((x) => h('div', { style: 'margin-top:10px' }, notK(x.hata, 's'))))),
        S && S.kalemler.length ? kart(kartBas('Ödeme yöntemi'), kartIc(yontemEl, cariKapali ? h('div', { style: 'margin-top:12px' }, zor.el) : null, h('div', { style: 'margin-top:14px' }, olustur))) : null);
    }
    rc(ic, h('div', { class: 'duzen' }, sol, sagK));
    if (st.bid) hesapla(); else ciz();
  }

  // ---------------------------------------------------------------- bayiler
  const BF = { q: '', grup: '', tip: '', durum: '', risk: '', bolge: '', s: 1, n: 50 };
  const BF_A = ['q', 'grup', 'tip', 'durum', 'risk', 'bolge', 'ds', 's'];
  async function bayilerSayfa(q) {
    Object.assign(BF, { q: '', grup: BF.grup || '', tip: '', durum: '', risk: '', bolge: '', ds: '', s: 1, n: 50, n0: 50 }); urlOku(q, BF, BF_A);
    const ic = duzen({ aktif: 'bayi.liste', baslik: 'Bayiler', alt: 'Bayi hesapları, ticari koşullar ve risk durumu', yol: [['Bayiler']], sag: bagA('Yeni bayi', '#/bayi/yeni', 'ana', 'arti') });
    ic.append(kart(iskelet(8, 6)));
    const d = await api('/bayiler'), L = d.bayiler, G = d.gruplar;
    const bolgeler = [...new Set(L.map((b) => b.bolge).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'tr'));
    const ara = h('input', { type: 'search', placeholder: 'Firma, yetkili, e-posta, il ara', value: BF.q, 'aria-label': 'Bayi ara' });
    const fS = (k, S, et) => { const e = sec(BF[k], [['', et], ...S], { 'aria-label': et }); e.onchange = () => { BF[k] = e.value; BF.s = 1; ciz(); }; return e; };
    const govde = h('div');
    const vg = L.filter((b) => b.cari.vadesi_gecen > 0), dolu = L.filter((b) => b.doluluk != null && b.doluluk >= 80);
    const kpi = (et, v, alt, ek) => h('div', { class: 'kpi ' + (ek || '') }, h('em', null, et), h('strong', null, v), alt ? h('small', null, alt) : null);
    function ciz() {
      const q = trK(BF.q);
      const F = L.filter((b) => (!q || trK([b.firma, b.yetkili, b.eposta, b.il, b.ilce, b.tel].join(' ')).includes(q)) && (!BF.grup || (BF.grup === '-' ? !b.grup : b.grup === BF.grup)) && (!BF.tip || b.hesap.tip === BF.tip) && (!BF.bolge || b.bolge === BF.bolge)
        && (!BF.durum || (BF.durum === 'aktif' ? b.aktif : !b.aktif)) && (!BF.ds || (BF.ds === 'evet' ? b.dropship : !b.dropship)) && (!BF.risk || (BF.risk === 'gecikme' ? b.cari.vadesi_gecen > 0 : BF.risk === 'limit' ? b.doluluk != null && b.doluluk >= 80 : b.cari.bakiye > 0)));
      const { dilim, alt } = sayfala(F, BF, ciz); urlYaz('/bayiler', BF, BF_A);
      rc(govde, tablo(['Bayi', 'Grup / bölge', 'Hesap', ['İskonto', 'sag'], ['Bakiye', 'sag'], ['Vadesi geçen', 'sag'], 'Limit', 'Son ödeme', 'Son giriş'], dilim.map((b) => h('tr', { class: 'tik', onclick: () => (location.hash = '#/bayi/' + b.id) },
        td([h('span', { class: 'kalin' }, b.firma, !b.aktif ? [' ', rozet('Pasif', '', 1)] : null, b.dropship ? [' ', rozet('Dropship', 'mor', 1)] : null), h('span', { class: 'alt-s' }, [b.yetkili, [b.ilce, b.il].filter(Boolean).join(' / ')].filter(Boolean).join(' · ') || b.eposta)], 'bas-h'),
        td([b.grup_ad ? h('span', { class: 'etk m' }, b.grup_ad) : h('span', { class: 'solgun' }, 'Grupsuz'), b.bolge || b.temsilci ? h('span', { class: 'alt-s' }, [b.bolge, b.temsilci].filter(Boolean).join(' · ')) : null], null, 'Grup'),
        td([h('span', null, HESAP_K[b.hesap.tip]), b.hesap.vade_gun ? h('span', { class: 'alt-s' }, b.hesap.vade_gun + ' gün vade') : null], null, 'Hesap'),
        td(b.iskonto == null ? h('span', { class: 'solgun' }, '%' + (b.grup_iskonto || 0) + ' (grup)') : '%' + b.iskonto, 'sag', 'İskonto'),
        td(tl(b.cari.bakiye), 'sag kalin', 'Bakiye'), td(b.cari.vadesi_gecen > 0 ? [h('span', { class: 'borc kalin' }, tl(b.cari.vadesi_gecen)), h('span', { class: 'alt-s' }, b.cari.gecikme_gun + ' gün')] : h('span', { class: 'solgun' }, '—'), 'sag', 'Vadesi geçen'),
        td(b.hesap.tip === 'limitli' ? dolulukEl(b) : h('span', { class: 'solgun' }, b.hesap.tip === 'pesin' ? 'Peşin' : 'Limit yok'), null, 'Limit'),
        td(b.son_odeme ? [tl(b.son_odeme.tutar), h('span', { class: 'alt-s' }, tarih(b.son_odeme.t))] : h('span', { class: 'solgun' }, '—'), null, 'Son ödeme'), td(once(b.son_giris), 'solgun', 'Son giriş'))),
        bos(L.length ? 'Bu filtreyle bayi yok' : 'Henüz bayi yok', L.length ? 'Filtreleri değiştirin.' : 'Yeni bayi ekleyin ya da başvuruları dönüştürün.', L.length ? null : bagA('Yeni bayi', '#/bayi/yeni', 'ana', 'arti'), 'bina'), { yigin: true, uzun: true }), alt);
    }
    let z; ara.oninput = () => { clearTimeout(z); z = setTimeout(() => { BF.q = ara.value.trim(); BF.s = 1; ciz(); }, 120); };
    rc(ic, kart(h('div', { class: 'kpi-serit', style: '--n:5' }, kpi('Bayi', sayiF(L.length), L.filter((b) => b.aktif).length + ' aktif'), kpi('Toplam alacak', tl(L.reduce((a, b) => a + Math.max(0, b.cari.bakiye), 0))), kpi('Vadesi geçen', tl(vg.reduce((a, b) => a + b.cari.vadesi_gecen, 0)), vg.length + ' bayide', vg.length ? 'kotu' : ''), kpi('Limiti %80+ dolu', sayiF(dolu.length), 'limitli hesaplardan'), kpi('Grup', sayiF(G.length), h('a', { class: 'bag', href: '#/gruplar' }, 'Grupları yönet')))),
      kart(h('div', { class: 'filtre' }, h('div', { class: 'ara' }, ik('ara'), ara), fS('grup', [...G.map((g) => [g.id, g.ad]), ['-', 'Grupsuz']], 'Grup: tümü'), fS('tip', Object.entries(HESAP_K), 'Hesap: tümü'), bolgeler.length ? fS('bolge', bolgeler.map((b) => [b, b]), 'Bölge: tümü') : null, fS('risk', [['gecikme', 'Vadesi geçen'], ['limit', 'Limiti %80+ dolu'], ['bakiye', 'Borcu olan']], 'Risk: tümü'), fS('ds', [['evet', 'Dropship yapan'], ['hayir', 'Dropship yapmayan']], 'Gönderim: tümü'), fS('durum', [['aktif', 'Aktif'], ['pasif', 'Pasif']], 'Durum: tümü')), govde));
    ciz();
  }

  // ---------- bayi formu (yeni ve düzenleme ortak) ----------
  function bayiDurum(b) {
    return { id: b.id || null, firma: b.firma || '', yetkili: b.yetkili || '', eposta: b.eposta || '', tel: b.tel || '', vergi_dairesi: b.vergi_dairesi || '', vergi_no: b.vergi_no || '', il: b.il || '', ilce: b.ilce || '', bolge: b.bolge || '', temsilci: b.temsilci || '', ic_not: b.ic_not || '',
      grup: b.grup || '', iskonto: b.iskonto == null ? '' : b.iskonto, marka_iskonto: { ...(b.marka_iskonto || {}) }, kategori_iskonto: { ...(b.kategori_iskonto || {}) }, dropship: !!b.dropship, mahalle: b.mahalle || '', adres: b.adres || '', posta_kodu: b.posta_kodu || '', ozel_fiyat: { ...(b.ozel_fiyat || {}) }, hesap: { tip: 'pesin', limit: 0, vade_gun: 30, vade_engel: true, ...(b.hesap || {}) },
      adresler: (b.adresler || []).map((a) => ({ ...a })), kisiler: (b.kisiler || []).map((k) => ({ ...k })), aktif: b.aktif !== false, sifre: '' };
  }
  const bagla = (F, k, el, sayiMi) => { el.addEventListener('input', () => { F[k] = el.type === 'checkbox' ? el.checked : el.value; }); el.addEventListener('change', () => { F[k] = el.type === 'checkbox' ? el.checked : el.value; }); return el; };
  function bolumFirma(F) {
    const I = (k, ek) => bagla(F, k, inp(F[k], ek));
    return kart(kartBas('Firma bilgileri', 'Fatura ve iletişim bilgileri'), kartIc(izgara(2,
      alan('Firma unvanı', I('firma', { required: true })), alan('Yetkili kişi', I('yetkili')),
      alan('Vergi dairesi', I('vergi_dairesi')), alan('Vergi / TC kimlik no', I('vergi_no', { inputMode: 'numeric' })),
      alan('Cep telefonu', bagla(F, 'tel', h('input', { type: 'tel', value: F.tel, placeholder: '05xx xxx xx xx' })), 'Ödeme hatırlatma SMS’i bu numaraya gider.'), alan('E-posta', bagla(F, 'eposta', h('input', { type: 'email', value: F.eposta, required: true })), 'Bayi bu adresle giriş yapar.'),
      alan('Bölge', I('bolge', { placeholder: 'Ör. Ege, İç Anadolu', list: 'bolge-l' }), null, true), alan('Satış temsilcisi', I('temsilci', { placeholder: 'Bayiden sorumlu kişi' }), null, true)),
      h('div', { style: 'margin-top:16px' }, h('div', { class: 'alt-bas' }, 'Firma (fatura) adresi'), adresSec(F, { degisti: kirlet }))));
  }
  function bolumKisiler(F) {
    const kap = h('div');
    const ciz = () => rc(kap, F.kisiler.length ? h('table', { class: 'ed-tablo' }, h('thead', null, h('tr', null, ['Ad soyad', 'Görev', 'Telefon', 'E-posta', ''].map((t) => h('th', null, t)))),
      h('tbody', null, F.kisiler.map((k, i) => h('tr', null, ['ad', 'gorev', 'tel', 'eposta'].map((a) => h('td', null, h('input', { type: a === 'eposta' ? 'email' : a === 'tel' ? 'tel' : 'text', value: k[a] || '', 'aria-label': a, placeholder: { ad: 'Ad soyad', gorev: 'Ör. Satın alma', tel: 'Telefon', eposta: 'E-posta' }[a], oninput: (e) => (k[a] = e.target.value) }))),
        h('td', { class: 'dar' }, btn(null, 'sade kucuk ikon', () => { F.kisiler.splice(i, 1); ciz(); kirlet(); }, 'cop', { 'aria-label': 'Kişiyi sil' })))))) : h('p', { class: 'solgun', style: 'margin:0 0 4px;font-size:13.5px' }, 'Muhasebe, satın alma gibi ek kişileri ekleyebilirsiniz.'),
      h('div', { style: 'margin-top:10px' }, btn('Kişi ekle', 'kucuk', () => { F.kisiler.push({ ad: '', gorev: '', tel: '', eposta: '' }); ciz(); kirlet(); }, 'arti')));
    ciz();
    return kart(kartBas('Yetkili kişiler', 'Bayi firmasındaki iletişim kişileri'), kartIc(kap));
  }
  function bolumHesap(F) {
    const k = h('div'), H = F.hesap;
    const ciz = () => {
      const tipK = h('div', { class: 'secim-k', role: 'radiogroup', 'aria-label': 'Hesap tipi' }, [['pesin', 'Peşin', 'Ödeme alınmadan sipariş onaylanmaz (havale/kart).'], ['limitli', 'Açık hesap, limitli', 'Toplam borç limiti aşamaz.'], ['sinirsiz', 'Açık hesap, limitsiz', 'Limit uygulanmaz. Bayi yalnız “Açık hesap” görür.']].map(([t, et, alt]) =>
        h('label', { class: H.tip === t ? 'on' : '' }, h('input', { type: 'radio', name: 'hesap-tip', checked: H.tip === t, onchange: () => { H.tip = t; ciz(); kirlet(); } }), h('span', null, h('b', null, et), h('small', null, alt)))));
      const lim = sayiInp(H.limit || '', { min: 0, placeholder: '0' }); lim.oninput = () => (H.limit = lim.value);
      const vade = sayiInp(H.vade_gun ?? '', { min: 0, max: 365 }); vade.oninput = () => (H.vade_gun = vade.value);
      const en = anahtar(H.vade_engel !== false, 'Vadesi geçen borç varsa açık hesap siparişini engelle', 'Bayi borcunu ödeyene kadar yalnız havale ya da kartla sipariş verebilir.'); en.c.onchange = () => { H.vade_engel = en.c.checked; kirlet(); };
      rc(k, tipK, H.tip !== 'pesin' ? h('div', { style: 'margin-top:16px' }, izgara(3, H.tip === 'limitli' ? alan('Kredi limiti', ekli(lim, '₺', true), 'Bakiye bu tutarı aşamaz (KDV dahil).') : null, alan('Vade', ekli(vade, 'gün'), 'Sipariş tarihinden itibaren.')), h('div', { style: 'margin-top:14px' }, en.el)) : null);
    };
    ciz();
    const ds = anahtar(F.dropship, 'Dropshipping (müşterisine gönderim) yapabilir', 'Bayi siparişte müşterisinin adresini girebilir ya da kendi kargo etiketini yükleyebilir. Gönderim ücretleri Ayarlar › Sipariş kurallarında.'); ds.c.onchange = () => { F.dropship = ds.c.checked; kirlet(); };
    return [kart(kartBas('Hesap ve kredi limiti', 'Bayinin hangi koşulla sipariş verebileceği'), kartIc(k)), kart(kartBas('Gönderim yetkisi'), kartIc(ds.el))];
  }
  function bolumTicari(F, U, G) {
    const markalar = [...new Set(U.map((u) => u.marka).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'tr'));
    const grupSec = sec(F.grup, [['', 'Grup yok'], ...G.map((g) => [g.id, g.ad + ' · %' + (g.iskonto || 0)])]);
    const isk = sayiInp(F.iskonto, { min: 0, max: 100 }), iskIp = h('span', { class: 'ip' });
    const gAl = () => G.find((g) => g.id === F.grup);
    const ipGuncel = () => { const g = gAl(); isk.placeholder = g ? 'Grup oranı %' + (g.iskonto || 0) : '0'; rc(iskIp, g ? 'Boş bırakılırsa grubun oranı (%' + (g.iskonto || 0) + ') geçerli olur.' : 'Liste fiyatından düşülen oran.'); };
    grupSec.onchange = () => { F.grup = grupSec.value; ipGuncel(); cizOF(); cizMI(); cizKI(); kirlet(); }; isk.oninput = () => (F.iskonto = isk.value); ipGuncel();
    const mi = h('div'), cizMI = () => { const g = gAl(); rc(mi, markaIsk(markalar, F.marka_iskonto, (m) => (g && g.marka_iskonto && g.marka_iskonto[m] != null ? 'Grup %' + g.marka_iskonto[m] : 'Genel oran'))); };
    cizMI();
    const ki = h('div'), cizKI = () => { const g = gAl(); rc(ki, KAT && KAT.length ? katIskTablo(KAT, F.kategori_iskonto, (k) => g && g.kategori_iskonto && g.kategori_iskonto[k.ad] != null ? { oran: g.kategori_iskonto[k.ad], kaynak: 'grup' } : k.iskonto != null ? { oran: k.iskonto, kaynak: 'kategori varsayılanı' } : { oran: null }, kirlet) : h('span', { class: 'solgun' }, 'Kategori yok')); };
    const KAT = (bolumTicari.K || []); cizKI();
    const of = h('div'), skuBul = (sku) => { for (const u of U) for (const v of u.varyantlar || []) if (v.sku === sku) return { u, v }; return null; };
    const cizOF = () => { const g = gAl(), K = Object.keys(F.ozel_fiyat); rc(of, K.length ? h('div', { class: 'tablo-sar' }, h('table', { class: 'tablo' }, h('thead', null, h('tr', null, h('th', null, 'Ürün'), h('th', { class: 'sag' }, 'Liste (KDV dahil)'), g ? h('th', { class: 'sag' }, 'Grup fiyatı') : null, h('th', { class: 'sag' }, 'Bayiye net (KDV dahil)'), h('th', { class: 'sag' }, 'İndirim'), h('th'))),
      h('tbody', null, K.map((sku) => { const o = skuBul(sku), e = sayiInp(F.ozel_fiyat[sku], { min: 0, style: 'width:130px;text-align:right', 'aria-label': 'Net fiyat' }), ind = h('span', { class: 'solgun' }); const kh = h('span', { class: 'alt-s kdv-h' }); const g2 = () => { rc(ind, o && +e.value > 0 ? '%' + Math.round((1 - e.value / o.v.liste) * 1000) / 10 : '—'); rc(kh, o && +e.value > 0 ? 'KDV hariç ' + tl(haric(e.value, o.u.kdv ?? 20)) : ''); }; e.oninput = () => { F.ozel_fiyat[sku] = e.value; g2(); }; g2();
        return h('tr', null, td(h('div', { class: 'urun-h' }, kucukGorsel(o ? gorselListe(o.u)[0] : ''), h('div', null, h('b', null, o ? o.u.ad : sku), h('small', null, (o && o.v.ad ? o.v.ad + ' · ' : '') + sku + (o ? '' : ' · ürün bulunamadı'))))), td(o ? kdvD(o.v.liste, haric(o.v.liste, o.u.kdv ?? 20)) : '—', 'sag'), g ? td(g.ozel_fiyat && g.ozel_fiyat[sku] ? tl(g.ozel_fiyat[sku]) : '—', 'sag solgun') : null, td([e, kh], 'sag'), td(ind, 'sag'), td(btn(null, 'sade kucuk ikon', () => { delete F.ozel_fiyat[sku]; cizOF(); kirlet(); }, 'cop', { 'aria-label': 'Kaldır' }), 'dar')); })))) : h('p', { class: 'solgun', style: 'margin:0;font-size:13.5px' }, 'Özel fiyat yok. Bu bayiye ürün bazında sabit net fiyat vermek için ürün ekleyin.')); };
    cizOF();
    const ofSec = secici({ yer: 'Ürün ya da kod arayın, özel fiyat ekleyin', ara: (t) => varyantAra(U, t).filter((x) => F.ozel_fiyat[x.deger.v.sku] == null), sec: ({ v }) => { const g = gAl(), b0 = g && g.ozel_fiyat && g.ozel_fiyat[v.sku]; F.ozel_fiyat[v.sku] = b0 || Math.round(v.liste * (1 - (+(F.iskonto === '' ? g ? g.iskonto : 0 : F.iskonto) || 0) / 100) * 100) / 100; cizOF(); kirlet(); } });
    return [kart(kartBas('Bayi grubu ve iskonto', 'Grup, bayinin fiyat listesidir; bayide yazılan oran gruptakini geçersiz kılar'), kartIc(izgara(2, alan('Bayi grubu / fiyat listesi', grupSec, h('a', { class: 'bag', href: '#/gruplar' }, 'Grupları düzenle')), h('div', { class: 'alan' }, h('label', { for: isk.id = 'isk' + ++alanNo }, 'Genel iskonto'), ekli(isk, '%'), iskIp)))),
      kart(kartBas('Kategoriye göre iskonto', 'Öncelik: ürüne özel fiyat › bayi kategori › grup kategori › bayi marka › grup marka › kategori varsayılanı › genel. Kademe iskontosu bunun üstüne eklenir.'), kartIc(ki)),
      kart(kartBas('Markaya göre iskonto', 'Boş bırakılan markada genel iskonto uygulanır'), kartIc(markalar.length ? mi : h('span', { class: 'solgun' }, 'Ürün markası yok'))),
      kart(kartBas('Ürüne özel net fiyat', 'Bu ürünlerde iskonto ve kademe uygulanmaz; yazılan KDV dahil fiyat geçerlidir'), kartIc(ofSec, h('div', { style: 'margin-top:12px' }, of)))];
  }
  function bolumAdres(F) {
    const kap = h('div');
    const ciz = () => rc(kap, F.adresler.length ? F.adresler.map((a, i) => h('div', { style: 'border:1px solid var(--cizgi);border-radius:12px;padding:14px;margin-bottom:12px' },
      h('div', { class: 'satir-b', style: 'justify-content:space-between;margin-bottom:10px' }, h('b', null, (i + 1) + '. adres' + (i === 0 ? ' (varsayılan)' : '')), h('div', { class: 'satir-b' }, i > 0 ? btn('Varsayılan yap', 'sade kucuk', () => { F.adresler.unshift(F.adresler.splice(i, 1)[0]); ciz(); kirlet(); }) : null, btn(null, 'sade kucuk ikon', () => { F.adresler.splice(i, 1); ciz(); kirlet(); }, 'cop', { 'aria-label': 'Adresi sil' }))),
      izgara(3, ...[['baslik', 'Adres adı', 'Ör. Depo, Mağaza'], ['ad', 'Teslim alacak kişi'], ['tel', 'Telefon']].map(([k, et, yer]) => alan(et, inp(a[k], { placeholder: yer || '', oninput: (e) => (a[k] = e.target.value) })))),
      h('div', { style: 'margin-top:12px' }, adresSec(a, { degisti: kirlet })), !a.mahalle && a.adres ? h('p', { class: 'ip', style: 'margin:8px 0 0' }, 'Eski kayıt: mahalle seçilmemiş. Değiştirmezseniz olduğu gibi kalır.') : null)) : h('p', { class: 'solgun', style: 'margin:0 0 8px' }, 'Kayıtlı adres yok. Bayi de kendi panelinden adres ekleyebilir.'),
      btn('Adres ekle', 'kucuk', () => { F.adresler.push({ baslik: '', ad: F.yetkili, tel: F.tel, il: F.il, ilce: F.ilce, mahalle: F.mahalle, adres: '' }); ciz(); kirlet(); }, 'arti'));
    ciz();
    return kart(kartBas('Teslimat adresleri', 'Siparişte seçilen adresler'), kartIc(kap));
  }
  function bolumGiris(F, yeni, b) {
    const s = h('input', { type: 'text', autocomplete: 'new-password', placeholder: yeni ? 'İlk şifre' : 'Değiştirmek için yazın', value: F.sifre, spellcheck: false }); s.oninput = () => (F.sifre = s.value);
    const uret = () => { const a = 'abcdefghjkmnpqrstuvwxyz', r = crypto.getRandomValues(new Uint32Array(10)); let x = ''; for (let i = 0; i < 10; i++) x += i < 7 ? a[r[i] % a.length] : String(r[i] % 10); s.value = F.sifre = x; kirlet(); };
    const ak = anahtar(F.aktif, 'Bayi aktif', 'Pasif bayi giriş yapamaz; açık oturumları kapanır.'); ak.c.onchange = () => { F.aktif = ak.c.checked; kirlet(); };
    const icn = ta(F.ic_not, 3, { placeholder: 'Yalnız yöneticiler görür' }); icn.oninput = () => (F.ic_not = icn.value);
    return [kart(kartBas('Giriş ve erişim', b && b.son_giris ? 'Son giriş: ' + tarih(b.son_giris, 1) : yeni ? 'Bayiye giriş bilgilerini siz iletin' : 'Bayi henüz giriş yapmadı'), kartIc(izgara(2, alan('Giriş e-postası', h('input', { type: 'email', value: F.eposta, readOnly: true }), 'Firma bilgilerinden değiştirilir.'),
      h('div', { class: 'alan' }, h('label', { for: s.id = 'sf' + ++alanNo }, yeni ? 'İlk şifre' : 'Yeni şifre'), h('div', { class: 'satir-b', style: 'flex-wrap:nowrap' }, s, btn('Oluştur', '', uret)), h('span', { class: 'ip' }, 'En az 8 karakter; harf ve rakam içermeli.'))), h('div', { style: 'margin-top:16px' }, ak.el))),
      kart(kartBas('İç not', 'Bayi görmez'), kartIc(icn))];
  }
  const bayiGovde = (F, basvuru) => ({ id: F.id, basvuru: basvuru || undefined, firma: F.firma, yetkili: F.yetkili, eposta: F.eposta, tel: F.tel, vergi_dairesi: F.vergi_dairesi, vergi_no: F.vergi_no, il: F.il, ilce: F.ilce, mahalle: F.mahalle, adres: F.adres, bolge: F.bolge, temsilci: F.temsilci, ic_not: F.ic_not,
    grup: F.grup, iskonto: F.iskonto, marka_iskonto: F.marka_iskonto, kategori_iskonto: F.kategori_iskonto, dropship: F.dropship, ozel_fiyat: F.ozel_fiyat, hesap: F.hesap, adresler: F.adresler, kisiler: F.kisiler, aktif: F.aktif, sifre: F.sifre || undefined });
  // kaydet çubuğu: değişiklik olunca uyarı metni
  let KIRLI = null; const kirlet = () => KIRLI && KIRLI();
  function kaydetCubuk(et, is, ek) {
    const dur = h('span', { class: 'durum' }, 'Değişiklik yok'), b = islemBtn(et, 'ana', async () => { await is(); rc(dur, 'Kaydedildi'); dur.classList.remove('d'); }, 'tamam');
    KIRLI = () => { rc(dur, 'Kaydedilmemiş değişiklik var'); dur.classList.add('d'); };
    const c = h('div', { class: 'kaydet-cubuk' }, dur, h('div', { class: 'sag' }, ek || null, b));
    c.addEventListener('input', () => 0);
    return c;
  }
  const izle = (el) => { el.addEventListener('input', kirlet); el.addEventListener('change', kirlet); return el; };

  // ---------- yeni bayi ----------
  async function yeniBayi(q) {
    const bid = new URLSearchParams(q || '').get('basvuru');
    const ic = duzen({ aktif: 'bayi.yeni', baslik: 'Yeni bayi', yol: [['Bayiler', '#/bayiler'], ['Yeni bayi']] });
    const [U, Gd, BS, KK] = await Promise.all([urunleriAl(), api('/gruplar'), bid ? api('/basvurular') : Promise.resolve(null), kategorileriAl()]); bolumTicari.K = KK;
    const F = bayiDurum({ hesap: { tip: 'pesin', limit: 0, vade_gun: 30, vade_engel: true } });
    const B = BS && BS.basvurular.find((x) => x.id === bid);
    if (B) { Object.assign(F, { firma: B.firma, yetkili: B.yetkili, eposta: B.eposta, tel: B.tel, il: B.il, ilce: B.ilce || '', mahalle: B.mahalle || '', adres: B.adres || '', vergi_dairesi: B.vergi_dairesi || '', vergi_no: B.vergi_no, ic_not: B.not ? 'Başvuru notu: ' + B.not : '' }); if (B.adres) F.adresler.push({ baslik: 'Merkez', ad: B.yetkili, tel: B.tel, il: B.il, ilce: B.ilce || '', mahalle: B.mahalle || '', adres: B.adres }); }
    const form = izle(h('div', { class: 'duz-ic' }, B ? notK('“' + B.firma + '” başvurusundan oluşturuluyor. Kayıttan sonra başvuru “Bayi yapıldı” olarak işaretlenir.', 'y') : null, bolumFirma(F), bolumKisiler(F), bolumTicari(F, U, Gd.gruplar), ...bolumHesap(F), bolumAdres(F), bolumGiris(F, true)));
    rc(ic, form, kaydetCubuk('Bayiyi oluştur', async () => { const r = await api('/bayi', bayiGovde(F, B && B.id)); bildir('Bayi oluşturuldu'); await rozetAl(); location.hash = '#/bayi/' + r.id; }, bagA('Vazgeç', '#/bayiler', 'sade')));
  }

  // ---------- bayi ayrıntısı (sekmeli) ----------
  const BSEKME = [['ozet', 'Özet'], ['bilgi', 'Firma ve kişiler'], ['ticari', 'Fiyat ve iskonto'], ['hesap', 'Hesap ve limit'], ['cari', 'Cari ekstre'], ['siparis', 'Siparişler'], ['adres', 'Adresler'], ['giris', 'Giriş']];
  async function bayiSayfa(id, sekme) {
    sekme = BSEKME.some(([k]) => k === sekme) ? sekme : 'ozet';
    const ic0 = duzen({ aktif: 'bayi.liste', baslik: 'Bayi', yol: [['Bayiler', '#/bayiler'], ['…']] }); ic0.append(kart(iskelet(5, 4)));
    const [d, U, KK] = await Promise.all([api('/bayi/' + id), urunleriAl(), kategorileriAl()]), b = d.bayi, c = b.cari, F = bayiDurum(b); bolumTicari.K = KK;
    const tahsilat = () => hareketCekmece(b, 'odeme');
    const ic = duzen({ aktif: 'bayi.liste', baslik: b.firma, yol: [['Bayiler', '#/bayiler'], [b.firma]], kaydir: true,
      sag: [btn('Tahsilat ekle', '', tahsilat, 'tl'), bagA('Sipariş aç', '#/siparis/yeni?bayi=' + b.id, 'ana', 'arti')] });
    const kpi = (et, v, alt, ek) => h('div', { class: 'kpi ' + (ek || '') }, h('em', null, et), h('strong', null, v), alt ? h('small', null, alt) : null);
    const ust = h('div', { style: 'margin-bottom:16px' },
      h('div', { class: 'satir-b', style: 'margin-bottom:12px' }, b.aktif ? rozet('Aktif', 'yesil') : rozet('Pasif', ''), rozet(HESAP_K[b.hesap.tip], b.hesap.tip === 'pesin' ? '' : 'mavi', 1), b.dropship ? rozet('Dropshipping', 'mor', 1) : null, b.grup_ad ? rozet(b.grup_ad, 'mor', 1) : null, b.bolge ? rozet(b.bolge, '', 1) : null, b.temsilci ? h('span', { class: 'solgun', style: 'font-size:13px' }, 'Temsilci: ' + b.temsilci) : null),
      kart(h('div', { class: 'kpi-serit', style: '--n:5' }, kpi('Bakiye', tl(c.bakiye), c.bakiye < 0 ? 'Bayi alacaklı' : null), kpi('Vadesi geçen', tl(c.vadesi_gecen), c.gecikme_gun ? c.gecikme_gun + ' gün gecikme' : 'Gecikme yok', c.vadesi_gecen > 0 ? 'kotu' : ''),
        h('div', { class: 'kpi' }, h('em', null, b.hesap.tip === 'limitli' ? 'Kullanılabilir limit' : 'Kredi'), h('strong', null, b.hesap.tip === 'pesin' ? 'Peşin' : c.kullanilabilir == null ? 'Limit yok' : tl(c.kullanilabilir)), b.hesap.tip === 'limitli' ? h('div', { style: 'margin-top:6px' }, dolulukEl(b)) : h('small', null, b.hesap.vade_gun ? b.hesap.vade_gun + ' gün vade' : '')),
        kpi('Son ödeme', b.son_odeme ? tl(b.son_odeme.tutar) : '—', b.son_odeme ? tarih(b.son_odeme.t) + ' · ' + once(b.son_odeme.t) : 'Kayıt yok'), kpi('Ort. ödeme süresi', b.ort_odeme_gun == null ? '—' : b.ort_odeme_gun + ' gün', 'Borçtan ödemeye'))),
      h('nav', { class: 'sayfa-sekme', 'aria-label': 'Bayi bölümleri' }, BSEKME.map(([k, et]) => h('a', { href: '#/bayi/' + b.id + '/' + k, class: k === sekme ? 'on' : '', 'aria-current': k === sekme ? 'page' : null }, et + (k === 'siparis' ? ' (' + d.siparisler.length + ')' : '')))));
    const kaydet = async () => { await api('/bayi', bayiGovde(F)); bildir('Bayi kaydedildi'); F.sifre = ''; bayiSayfa(b.id, sekme); };
    const duzenle = (...bolumler) => [izle(h('div', { class: 'duz-ic' }, bolumler)), kaydetCubuk('Kaydet', kaydet)];
    let govde;
    if (sekme === 'ozet') {
      const Y = b.yaslandirma, sonS = d.siparisler.slice(0, 6);
      govde = h('div', { class: 'duzen' }, h('div', null,
        yasKart(Y, 'Alacak yaşlandırma', true),
        kart(kartBas('Açık borçlar', 'Vadesine göre, ödenmemiş kalan tutarlar'), tablo(['Tarih', 'Açıklama', 'Vade', ['Kalan', 'sag']], d.acik.slice().sort((a, b2) => a.vade - b2.vade).map((a) => h('tr', null, td(tarih(a.t)), td(a.aciklama), td([tarih(a.vade), a.vade < Date.now() ? h('span', { class: 'alt-s borc' }, Math.floor((Date.now() - a.vade) / 864e5) + ' gün geçti') : h('span', { class: 'alt-s' }, Math.ceil((a.vade - Date.now()) / 864e5) + ' gün kaldı')]), td(tl(a.kalan), 'sag kalin'))), bos('Açık borç yok', null, null, 'tamam'))),
        kart(kartBas('Son siparişler', null, h('a', { class: 'bag', href: '#/bayi/' + b.id + '/siparis' }, 'Tümü')), siparisTablo(sonS, false, true))),
        h('div', null, kart(kartBas('Firma', null, h('a', { class: 'bag', href: '#/bayi/' + b.id + '/bilgi' }, 'Düzenle')), kartIc(bl([['Yetkili', b.yetkili], ['Telefon', b.tel], ['E-posta', b.eposta], ['Vergi', [b.vergi_dairesi, b.vergi_no].filter(Boolean).join(' · ')], ['Adres', [b.adres, [b.mahalle, b.ilce, b.il].filter(Boolean).join(', ')].filter(Boolean).join(' · ')], ['Bölge', b.bolge], ['Temsilci', b.temsilci], ['Kayıt', tarih(b.t)]]))),
          kart(kartBas('Ticari koşullar', null, h('a', { class: 'bag', href: '#/bayi/' + b.id + '/ticari' }, 'Düzenle')), kartIc(bl([['Grup', b.grup_ad || 'Yok'], ['Genel iskonto', b.iskonto == null ? '%' + (b.grup_iskonto || 0) + ' (gruptan)' : '%' + b.iskonto], ['Kategori iskontosu', Object.keys(b.kategori_iskonto || {}).length ? Object.entries(b.kategori_iskonto).map(([m, o]) => m + ' %' + o).join(', ') : 'Yok'], ['Marka iskontosu', Object.keys(b.marka_iskonto).length ? Object.entries(b.marka_iskonto).map(([m, o]) => m + ' %' + o).join(', ') : 'Yok'], ['Dropshipping', b.dropship ? 'Açık' : 'Kapalı'], ['Özel fiyatlı ürün', Object.keys(b.ozel_fiyat).length + ' ürün'], ['Hesap', HESAP[b.hesap.tip]], ['Vade', b.hesap.vade_gun ? b.hesap.vade_gun + ' gün' : '—'], ['Vade engeli', b.hesap.tip === 'pesin' ? '—' : b.hesap.vade_engel ? 'Açık' : 'Kapalı']]))),
          (b.kisiler || []).length ? kart(kartBas('Yetkili kişiler'), kartIc(b.kisiler.map((k) => h('div', { style: 'margin-bottom:10px;font-size:13.5px' }, h('div', { class: 'kalin' }, k.ad + (k.gorev ? ' · ' + k.gorev : '')), h('div', { class: 'solgun' }, [k.tel, k.eposta].filter(Boolean).join(' · ')))))) : null,
          b.ic_not ? kart(kartBas('İç not'), kartIc(h('div', { style: 'white-space:pre-wrap;font-size:13.5px' }, b.ic_not))) : null));
    } else if (sekme === 'bilgi') govde = duzenle(bolumFirma(F), bolumKisiler(F));
    else if (sekme === 'ticari') govde = duzenle(bolumTicari(F, U, d.gruplar));
    else if (sekme === 'hesap') govde = duzenle(b.hesap.tip !== 'pesin' && c.vadesi_gecen > 0 && b.hesap.vade_engel ? notK('Bu bayinin vadesi geçen borcu var; vade engeli açık olduğundan şu an açık hesapla sipariş veremez.', 's') : null, ...bolumHesap(F));
    else if (sekme === 'adres') govde = duzenle(bolumAdres(F));
    else if (sekme === 'giris') govde = duzenle(bolumGiris(F, false, b));
    else if (sekme === 'siparis') govde = kart(kartBas('Siparişler', d.siparisler.length + ' sipariş', [bagA('Sipariş listesinde aç', '#/siparisler?g=tum&bayi=' + b.id, 'kucuk'), bagA('Sipariş aç', '#/siparis/yeni?bayi=' + b.id, 'kucuk ana', 'arti')]), siparisTablo(d.siparisler, false, true));
    else if (sekme === 'cari') govde = cariEkstre(b, d);
    rc(ic, ust, govde);
  }
  function cariEkstre(b, d) {
    const H = d.hareketler, top = H.reduce((a, x) => [a[0] + (+x.borc || 0), a[1] + (+x.alacak || 0)], [0, 0]);
    const durum = { tur: '', bas: '', bit: '' }, govde = h('div');
    const tS = sec('', [['', 'Tür: tümü'], ...Object.entries(TUR)], { 'aria-label': 'Hareket türü' }), bs = h('input', { type: 'date', 'aria-label': 'Başlangıç' }), bt = h('input', { type: 'date', 'aria-label': 'Bitiş' });
    const ciz = () => { const L = H.filter((x) => (!durum.tur || x.tur === durum.tur) && (!durum.bas || x.t >= gunMs(durum.bas)) && (!durum.bit || x.t < gunMs(durum.bit) + 864e5));
      rc(govde, tablo(['Tarih', 'Tür', 'Açıklama', 'Vade', ['Borç', 'sag'], ['Alacak', 'sag'], ['Bakiye', 'sag'], ''], L.map((x) => h('tr', null, td(tarih(x.t, 1), null, 'Tarih'), td(rozet(TUR[x.tur] || x.tur, x.tur === 'odeme' ? 'yesil' : x.tur === 'siparis' ? 'mavi' : x.tur === 'iade' ? 'mor' : '', 1), null, 'Tür'), td([x.aciklama, x.kim ? h('span', { class: 'alt-s' }, x.kim) : null], 'bas-h'), td(x.borc ? tarih(x.vade) : '', 'solgun', 'Vade'),
        td(x.borc ? tl(x.borc) : '', 'sag borc', 'Borç'), td(x.alacak ? tl(x.alacak) : '', 'sag alacak', 'Alacak'), td(tl(x.bakiye), 'sag kalin', 'Bakiye'),
        td(x.manuel ? onayBtn(null, 'Sil?', 'sade kucuk', async () => { await api('/bayi/' + b.id + '/hareket/' + x.id, null, 'DELETE'); bildir('Hareket silindi'); bayiSayfa(b.id, 'cari'); }, 'cop') : null, 'dar'))),
        bos('Cari hareket yok', 'Açılış bakiyesi ya da tahsilat ekleyebilirsiniz.', null, 'cuzdan'), { yigin: true, alt: h('tr', null, h('td', { colSpan: 4 }, 'Toplam'), h('td', { class: 'sag' }, tl(top[0])), h('td', { class: 'sag' }, tl(top[1])), h('td', { class: 'sag' }, tl(b.cari.bakiye)), h('td')) })); };
    tS.onchange = () => { durum.tur = tS.value; ciz(); }; bs.onchange = () => { durum.bas = bs.value; ciz(); }; bt.onchange = () => { durum.bit = bt.value; ciz(); };
    ciz();
    return kart(kartBas('Cari ekstre', H.length + ' hareket · en yeni üstte', [btn('Hareket ekle', 'kucuk', () => hareketCekmece(b, 'borc'), 'arti'), btn('Tahsilat ekle', 'kucuk ana', () => hareketCekmece(b, 'odeme'), 'tl')]), h('div', { class: 'filtre' }, tS, bs, h('span', { class: 'solgun' }, '–'), bt, h('span', { class: 'sag solgun', style: 'font-size:12.5px' }, 'Siparişe bağlı otomatik kayıtlar silinemez.')), govde);
  }
  // Cari hareket / tahsilat girişi (çekmece)
  function hareketCekmece(b, tur, sonra) {
    const TS = { odeme: 'Tahsilat (ödeme alındı)', iade: 'İade (bayiye alacak)', borc: 'Borç kaydı', acilis: 'Açılış bakiyesi (borç)', duzeltme: 'Düzeltme' };
    const t = sec(tur, TS), tut = sayiInp('', { min: 0, placeholder: '0,00' }), yon = sec('alacak', { alacak: 'Alacak (bakiyeyi azaltır)', borc: 'Borç (bakiyeyi artırır)' }), acik = inp('', { placeholder: 'Ör. Havale, Ziraat 12.01, çek no' }), vade = h('input', { type: 'date' });
    const yonA = alan('Yön', yon), vadeA = alan('Vade', vade, 'Boşsa bayinin vadesi (' + (b.hesap.vade_gun || 0) + ' gün) uygulanır.'), ipk = h('div');
    const gun = () => { const borcMu = t.value === 'borc' || t.value === 'acilis' || (t.value === 'duzeltme' && yon.value === 'borc'); yonA.hidden = t.value !== 'duzeltme'; vadeA.hidden = !borcMu; rc(ipk, h('div', { class: 'solgun', style: 'font-size:13px' }, 'Mevcut bakiye ', h('b', null, tl(b.cari.bakiye)), b.cari.vadesi_gecen > 0 ? [' · vadesi geçen ', h('b', { class: 'borc' }, tl(b.cari.vadesi_gecen))] : null)); };
    t.onchange = gun; yon.onchange = gun; gun();
    let kap;
    const kaydet = islemBtn(tur === 'odeme' ? 'Tahsilatı kaydet' : 'Hareketi kaydet', 'ana', async () => { await api('/bayi/' + b.id + '/cari', { tur: t.value, tutar: tut.value, aciklama: acik.value, vade: vade.value || null, yon: yon.value }); bildir(t.value === 'odeme' ? 'Tahsilat kaydedildi' : 'Hareket eklendi'); kap(); if (sonra) sonra(); else yol(); }, 'tamam');
    kap = cekmece((tur === 'odeme' ? 'Tahsilat ekle · ' : 'Cari hareket · ') + b.firma, [ipk, alan('Hareket türü', t), alan('Tutar', ekli(tut, '₺', true)), yonA, alan('Açıklama', acik), vadeA, notK('Tahsilat en eski vadeli borçtan düşülür (FIFO).', '')], [kaydet, btn('Vazgeç', 'sade', () => kap())]);
  }

  // ---------- bayi grupları (fiyat listeleri) ----------
  async function gruplar() {
    const ic = duzen({ aktif: 'bayi.grup', baslik: 'Gruplar ve fiyat listeleri', sag: bagA('Yeni grup', '#/grup/yeni', 'ana', 'arti') });
    ic.append(kart(iskelet(4, 5)));
    const G = (await api('/gruplar')).gruplar;
    rc(ic, notK('Her grup bir fiyat listesidir: genel iskonto, kategoriye ve markaya göre iskonto ve ürüne özel net fiyatlar. Gruba bağlı bayi bu koşulları alır; bayi kartında yazılan değer gruptakinin önüne geçer.', ''),
      kart(kartBas('Gruplar', G.length + ' grup'), tablo(['Grup', ['Genel iskonto', 'sag'], 'Kategori iskontosu', 'Marka iskontosu', ['Özel fiyat', 'sag'], ['Bayi', 'sag'], 'Güncelleme'], G.map((g) => h('tr', { class: 'tik', onclick: () => (location.hash = '#/grup/' + g.id) },
        td([h('span', { class: 'kalin' }, g.ad), g.aciklama ? h('span', { class: 'alt-s' }, g.aciklama) : null], 'bas-h'), td('%' + (g.iskonto || 0), 'sag kalin', 'Genel iskonto'), td(Object.keys(g.kategori_iskonto || {}).length ? Object.entries(g.kategori_iskonto).map(([m, o]) => h('span', { class: 'etk' }, m + ' %' + o)) : h('span', { class: 'solgun' }, '—'), null, 'Kategori'), td(Object.keys(g.marka_iskonto || {}).length ? Object.entries(g.marka_iskonto).map(([m, o]) => h('span', { class: 'etk' }, m + ' %' + o)) : h('span', { class: 'solgun' }, '—'), null, 'Marka'),
        td(Object.keys(g.ozel_fiyat || {}).length + ' ürün', 'sag', 'Özel fiyat'), td(h('a', { class: 'bag', href: '#/bayiler', onclick: () => { BF.grup = g.id; } }, g.bayi_sayisi + ' bayi'), 'sag', 'Bayi'), td(tarih(g.guncel || g.t), 'solgun', 'Güncelleme'))),
        bos('Henüz grup yok', 'Ör. “A grubu bayiler %25”, “Peyzaj firmaları”, “Toptancılar”.', bagA('Yeni grup', '#/grup/yeni', 'ana', 'arti'), 'katman'), { yigin: true })));
  }
  async function grupSayfa(id) {
    const yeni = id === 'yeni';
    const ic = duzen({ aktif: 'bayi.grup', baslik: yeni ? 'Yeni grup' : 'Grup', yol: [['Gruplar', '#/gruplar'], [yeni ? 'Yeni grup' : '…']] });
    const [Gd, U, BL, KK] = await Promise.all([api('/gruplar'), urunleriAl(), api('/bayiler'), kategorileriAl()]);
    const g0 = yeni ? { ad: '', aciklama: '', iskonto: 0, marka_iskonto: {}, ozel_fiyat: {} } : Gd.gruplar.find((x) => x.id === id);
    if (!g0) { rc(ic, kart(bos('Grup bulunamadı', null, bagA('Gruplara dön', '#/gruplar'), 'katman'))); return; }
    const F = { id: yeni ? null : g0.id, ad: g0.ad, aciklama: g0.aciklama || '', iskonto: g0.iskonto || 0, marka_iskonto: { ...(g0.marka_iskonto || {}) }, kategori_iskonto: { ...(g0.kategori_iskonto || {}) }, ozel_fiyat: { ...(g0.ozel_fiyat || {}) } };
    const ic2 = duzen({ aktif: 'bayi.grup', baslik: yeni ? 'Yeni grup' : g0.ad, yol: [['Gruplar', '#/gruplar'], [yeni ? 'Yeni grup' : g0.ad]], kaydir: true });
    const markalar = [...new Set(U.map((u) => u.marka).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'tr'));
    const I = (k, el) => { el.oninput = () => (F[k] = el.value); return el; };
    const of = h('div'), skuBul = (sku) => { for (const u of U) for (const v of u.varyantlar || []) if (v.sku === sku) return { u, v }; return null; };
    const cizOF = () => { const K = Object.keys(F.ozel_fiyat); rc(of, K.length ? tablo(['Ürün', ['Liste (KDV dahil)', 'sag'], ['Genel iskontoyla', 'sag'], ['Grup net fiyatı (KDV dahil)', 'sag'], ''], K.map((sku) => { const o = skuBul(sku), e = sayiInp(F.ozel_fiyat[sku], { min: 0, style: 'width:130px;text-align:right', 'aria-label': 'Net fiyat' }), kh = h('span', { class: 'alt-s kdv-h' }), kg = () => rc(kh, o && +e.value > 0 ? 'KDV hariç ' + tl(haric(e.value, o.u.kdv ?? 20)) : ''); kg(); e.oninput = () => { F.ozel_fiyat[sku] = e.value; kg(); };
      return h('tr', null, td(h('div', { class: 'urun-h' }, kucukGorsel(o ? gorselListe(o.u)[0] : ''), h('div', null, h('b', null, o ? o.u.ad : sku), h('small', null, (o && o.v.ad ? o.v.ad + ' · ' : '') + sku)))), td(o ? kdvD(o.v.liste, haric(o.v.liste, o.u.kdv ?? 20)) : '—', 'sag'), td(o ? tl(o.v.liste * (1 - (+F.iskonto || 0) / 100)) : '—', 'sag solgun'), td([e, kh], 'sag'), td(btn(null, 'sade kucuk ikon', () => { delete F.ozel_fiyat[sku]; cizOF(); kirlet(); }, 'cop', { 'aria-label': 'Kaldır' }), 'dar')); })) : h('p', { class: 'solgun', style: 'margin:0;padding:0 20px 18px;font-size:13.5px' }, 'Özel fiyatlı ürün yok. Yukarıdan ürün arayıp ekleyin.')); };
    cizOF();
    const ofSec = secici({ yer: 'Ürün ya da kod arayın', ara: (t) => varyantAra(U, t).filter((x) => F.ozel_fiyat[x.deger.v.sku] == null), sec: ({ v }) => { F.ozel_fiyat[v.sku] = Math.round(v.liste * (1 - (+F.iskonto || 0) / 100) * 100) / 100; cizOF(); kirlet(); } });
    const uyeler = BL.bayiler.filter((b) => b.grup === id);
    const form = izle(h('div', { class: 'duz-ic' },
      kart(kartBas('Grup bilgisi'), kartIc(izgara(2, alan('Grup adı', I('ad', inp(F.ad, { placeholder: 'Ör. A grubu bayiler' }))), h('div', { class: 'alan' }, h('label', { for: 'gis' }, 'Genel iskonto'), ekli(I('iskonto', sayiInp(F.iskonto, { id: 'gis', min: 0, max: 100 })), '%'), h('span', { class: 'ip' }, 'Liste fiyatından düşülür.'))), h('div', { style: 'margin-top:14px' }, alan('Açıklama', I('aciklama', inp(F.aciklama, { placeholder: 'Bu grubun kimlere uygulandığı' })), null, true)))),
      kart(kartBas('Kategoriye göre iskonto', 'Bu gruptaki bayilere; bayi kartında kategori oranı yazılırsa o geçerli olur'), kartIc(katIskTablo(KK, F.kategori_iskonto, (k) => (k.iskonto != null ? { oran: k.iskonto, kaynak: 'kategori varsayılanı' } : { oran: null }), kirlet))),
      kart(kartBas('Markaya göre iskonto', 'Boş bırakılan markada genel iskonto uygulanır'), kartIc(markaIsk(markalar, F.marka_iskonto, () => 'Genel oran'))),
      kart(kartBas('Ürüne özel net fiyatlar', 'KDV dahil; bu ürünlerde iskonto ve kademe uygulanmaz'), kartIc(ofSec), of),
      !yeni ? kart(kartBas('Bu gruptaki bayiler', uyeler.length + ' bayi'), tablo(['Bayi', 'Hesap', ['Bakiye', 'sag']], uyeler.map((b) => h('tr', { class: 'tik', onclick: () => (location.hash = '#/bayi/' + b.id + '/ticari') }, td(b.firma, 'kalin'), td(HESAP_K[b.hesap.tip]), td(tl(b.cari.bakiye), 'sag'))), bos('Bu grupta bayi yok', 'Bayi kartında “Fiyat ve iskonto” bölümünden gruba alın.', null, 'bina'))) : null));
    rc(ic2, form, kaydetCubuk(yeni ? 'Grubu oluştur' : 'Kaydet', async () => { const r = await api('/grup', F); bildir(yeni ? 'Grup oluşturuldu' : 'Grup kaydedildi'); location.hash = '#/grup/' + r.grup.id; if (!yeni) grupSayfa(id); },
      !yeni ? onayBtn('Grubu sil', 'Silinsin mi? Tekrar tıklayın', 'tehlike', async () => { await api('/grup/' + id, null, 'DELETE'); bildir('Grup silindi'); location.hash = '#/gruplar'; }, 'cop') : bagA('Vazgeç', '#/gruplar', 'sade')));
  }

  // ---------- başvurular ----------
  async function basvurular(q) {
    const D = { yeni: 'Yeni', gorusuldu: 'Görüşüldü', bayi: 'Bayi yapıldı', red: 'Reddedildi' }, DR = { yeni: 'sari', gorusuldu: 'mavi', bayi: 'yesil', red: '' };
    const dur = new URLSearchParams(q || '').get('durum') || 'yeni';
    const ic = duzen({ aktif: 'bayi.basvuru', baslik: 'Bayilik başvuruları' });
    ic.append(kart(iskelet(4, 5)));
    const L = (await api('/basvurular')).basvurular, F = dur === 'tumu' ? L : L.filter((x) => x.durum === dur);
    rc(ic, kart(h('nav', { class: 'sekmeler', 'aria-label': 'Başvuru durumu' }, [...Object.entries(D), ['tumu', 'Tümü']].map(([k, et]) => h('a', { href: '#/basvurular?durum=' + k, class: k === dur ? 'on' : '' }, et, h('span', { class: 'n' }, k === 'tumu' ? L.length : L.filter((x) => x.durum === k).length)))),
      tablo(['Başvuru', 'Yetkili / iletişim', 'Adres', 'Not', 'Durum', ''], F.map((x) => { const s = sec(x.durum, D, { 'aria-label': 'Durum', style: 'width:auto;min-width:140px;height:34px' }); s.onchange = () => api('/basvuru/' + x.id, { durum: s.value }).then(async () => { bildir('Başvuru güncellendi'); await rozetAl(); basvurular(q); }).catch((e) => bildir(e.message, true));
        return h('tr', null, td([h('span', { class: 'kalin' }, x.firma), h('span', { class: 'alt-s' }, tarih(x.t, 1) + (x.vergi_no ? ' · VKN ' + x.vergi_no : ''))], 'bas-h'), td([x.yetkili, h('span', { class: 'alt-s' }, [x.tel, x.eposta].filter(Boolean).join(' · '))], null, 'Yetkili'), td([x.il || '—', x.ilce ? h('span', { class: 'alt-s' }, [x.ilce, x.mahalle].filter(Boolean).join(' · ')) : null, x.adres ? h('span', { class: 'alt-s', style: 'max-width:240px' }, x.adres) : null], null, 'Adres'), td(x.not ? h('span', { style: 'display:block;max-width:320px;font-size:13px' }, x.not) : '—', 'solgun', 'Not'),
          td(x.durum === 'bayi' ? [rozet('Bayi yapıldı', 'yesil'), x.bid ? h('a', { class: 'alt-s bag', href: '#/bayi/' + x.bid }, 'Bayi kartı') : null] : s, null, 'Durum'), td(x.durum !== 'bayi' ? bagA('Bayi yap', '#/bayi/yeni?basvuru=' + x.id, 'kucuk ana', 'arti') : null, 'sag dar')); }),
        bos(dur === 'yeni' ? 'Yeni başvuru yok' : 'Bu durumda başvuru yok', 'Bayi giriş sayfasındaki başvuru formundan gelenler burada listelenir.', null, 'form'), { yigin: true })));
  }

  // ---------------------------------------------------------------- finans
  const FF = { q: '', filtre: 'bakiye', sira: 'gecen', s: 1, n: 50 };
  async function finans(q) {
    if (new URLSearchParams(q || '').get('gecikme')) FF.filtre = 'gecikme';
    const ic = duzen({ aktif: 'finans.alacak', baslik: 'Alacaklar ve yaşlandırma', sag: btn('Tahsilat ekle', 'ana', () => tahsilatSec(), 'tl') });
    ic.append(kart(iskelet(6, 6)));
    const d = await api('/cari'), L = d.bayiler, T = d.toplam;
    const kpi = (et, v, alt, ek) => h('div', { class: 'kpi ' + (ek || '') }, h('em', null, et), h('strong', null, v), alt ? h('small', null, alt) : null);
    const ara = h('input', { type: 'search', placeholder: 'Bayi ara', value: FF.q, 'aria-label': 'Bayi ara' });
    const fS = sec(FF.filtre, [['bakiye', 'Borcu olanlar'], ['gecikme', 'Vadesi geçenler'], ['g90', '90 günü geçenler'], ['tumu', 'Tüm bayiler']], { 'aria-label': 'Filtre' }), sS = sec(FF.sira, [['gecen', 'Sırala: vadesi geçen'], ['bakiye', 'Sırala: bakiye'], ['gun', 'Sırala: gecikme günü'], ['firma', 'Sırala: firma']], { 'aria-label': 'Sıralama' });
    const govde = h('div');
    function ciz() {
      const q2 = trK(FF.q);
      let F = L.filter((b) => (!q2 || trK(b.firma).includes(q2)) && (FF.filtre === 'tumu' || (FF.filtre === 'bakiye' ? b.cari.bakiye > 0.004 : FF.filtre === 'gecikme' ? b.cari.vadesi_gecen > 0 : b.yaslandirma.g90p > 0)));
      const S = { gecen: (a, b) => b.cari.vadesi_gecen - a.cari.vadesi_gecen || b.cari.bakiye - a.cari.bakiye, bakiye: (a, b) => b.cari.bakiye - a.cari.bakiye, gun: (a, b) => b.cari.gecikme_gun - a.cari.gecikme_gun, firma: (a, b) => a.firma.localeCompare(b.firma, 'tr') }[FF.sira];
      F = F.slice().sort(S);
      const { dilim, alt } = sayfala(F, FF, ciz), top = (k) => F.reduce((a, b) => a + (b.yaslandirma[k] || 0), 0);
      rc(govde, tablo(['Bayi', ['Bakiye', 'sag'], ...YAS.map(([, et]) => [et, 'sag']), 'Son ödeme', ['Ort. süre', 'sag'], ''], dilim.map((b) => h('tr', null,
        td([h('a', { class: 'kalin', href: '#/bayi/' + b.id + '/cari' }, b.firma), h('span', { class: 'alt-s' }, HESAP_K[b.hesap.tip] + (b.hesap.vade_gun ? ' · ' + b.hesap.vade_gun + ' gün' : ''))], 'bas-h'),
        td(tl(b.cari.bakiye), 'sag kalin', 'Bakiye'), ...YAS.map(([k, et], i) => td(b.yaslandirma[k] ? h('span', { class: i >= 2 ? 'borc kalin' : i === 1 ? 'borc' : '' }, tl(b.yaslandirma[k])) : h('span', { class: 'solgun' }, '—'), 'sag', et)),
        td(b.son_odeme ? [tl(b.son_odeme.tutar), h('span', { class: 'alt-s' }, once(b.son_odeme.t))] : h('span', { class: 'solgun' }, 'Yok'), null, 'Son ödeme'), td(b.ort_odeme_gun == null ? '—' : b.ort_odeme_gun + ' gün', 'sag', 'Ort. süre'),
        td(btn('Tahsilat', 'kucuk', () => hareketCekmece(b, 'odeme'), 'tl'), 'sag dar'))),
        bos('Bu filtreyle alacak yok', null, null, 'tamam'), { yigin: true, alt: F.length ? h('tr', null, h('td', null, F.length + ' bayi'), h('td', { class: 'sag' }, tl(F.reduce((a, b) => a + b.cari.bakiye, 0))), YAS.map(([k]) => h('td', { class: 'sag' }, tl(top(k)))), h('td', { colSpan: 3 })) : null }), alt);
    }
    let z; ara.oninput = () => { clearTimeout(z); z = setTimeout(() => { FF.q = ara.value.trim(); FF.s = 1; ciz(); }, 120); };
    fS.onchange = () => { FF.filtre = fS.value; FF.s = 1; ciz(); }; sS.onchange = () => { FF.sira = sS.value; ciz(); };
    rc(ic, kart(h('div', { class: 'kpi-serit', style: '--n:4' }, kpi('Toplam alacak', tl(T.alacak), L.filter((b) => b.cari.bakiye > 0.004).length + ' bayide'), kpi('Vadesi geçen', tl(T.vadesi_gecen), L.filter((b) => b.cari.vadesi_gecen > 0).length + ' bayide', T.vadesi_gecen > 0 ? 'kotu' : ''), kpi('7 gün içinde vadesi gelen', tl(T.yaklasan)), kpi('Bu ay tahsilat', tl(T.bu_ay_tahsilat), h('a', { class: 'bag', href: '#/tahsilat' }, 'Tahsilatlar')))),
      h('div', { class: 'bolum' }, yasKart(d.yaslandirma, 'Alacak yaşlandırma (tüm bayiler)', true)),
      h('div', { class: 'bolum' }), kart(kartBas('Bayi bazında alacaklar', 'Tutarlar açık borçların vadesine göre dağıtılmıştır'), h('div', { class: 'filtre' }, h('div', { class: 'ara' }, ik('ara'), ara), fS, sS), govde));
    ciz();
  }
  async function tahsilatSec(sonra) {
    const B = (await api('/bayiler')).bayiler;
    let kap;
    const s = secici({ yer: 'Bayi ara', ara: (t) => B.filter((b) => !t || trK(b.firma + ' ' + b.yetkili).includes(trK(t))).sort((a, b) => b.cari.bakiye - a.cari.bakiye).map((b) => ({ ad: b.firma, alt: 'Bakiye ' + tl(b.cari.bakiye) + (b.cari.vadesi_gecen > 0 ? ' · vadesi geçen ' + tl(b.cari.vadesi_gecen) : ''), deger: b })), sec: (b) => { kap(); hareketCekmece(b, 'odeme', sonra); } });
    kap = cekmece('Tahsilat ekle', [h('p', { class: 'solgun', style: 'margin:0' }, 'Ödemeyi yapan bayiyi seçin.'), s]);
  }
  async function tahsilatlar() {
    const ic = duzen({ aktif: 'finans.tahsilat', baslik: 'Tahsilatlar', sag: btn('Tahsilat ekle', 'ana', () => tahsilatSec(), 'tl') });
    ic.append(kart(iskelet(6, 4)));
    const d = await api('/cari'), L = d.son_tahsilat, gun = trK(gunStr(Date.now()));
    const kpi = (et, v, alt) => h('div', { class: 'kpi' }, h('em', null, et), h('strong', null, v), alt ? h('small', null, alt) : null);
    const top = (f) => L.filter(f).reduce((a, x) => a + x.tutar, 0);
    rc(ic, kart(h('div', { class: 'kpi-serit', style: '--n:3' }, kpi('Bugün', tl(top((x) => gunStr(x.t) === gun))), kpi('Bu ay', tl(d.toplam.bu_ay_tahsilat)), kpi('Son 90 gün', tl(top(() => true)), L.length + ' kayıt'))),
      kart(kartBas('Son tahsilatlar', 'Son 90 gün · bayi kartından ya da buradan girilenler'), tablo(['Tarih', 'Bayi', 'Açıklama', 'Giren', ['Tutar', 'sag']], L.map((x) => h('tr', { class: 'tik', onclick: () => (location.hash = '#/bayi/' + x.bid + '/cari') }, td(tarih(x.t, 1), null, 'Tarih'), td(x.firma, 'kalin bas-h'), td(x.aciklama || '—', null, 'Açıklama'), td(x.kim || '—', 'solgun', 'Giren'), td(tl(x.tutar), 'sag kalin alacak', 'Tutar'))), bos('Son 90 günde tahsilat yok', null, btn('Tahsilat ekle', 'ana', () => tahsilatSec(), 'tl'), 'tl'), { yigin: true })));
  }

  // ---------- ödeme hatırlatma ----------
  async function hatirlatma() {
    const ic = duzen({ aktif: 'finans.hatirlatma', baslik: 'Ödeme hatırlatma', sag: bagA('Ayarlar', '#/ayarlar/sms', '', 'ayar') });
    ic.append(kart(iskelet(4, 4)));
    const d = await api('/hatirlatma'), sirada = d.adaylar.filter((x) => x.siradaki);
    const tum = onayBtn('Sıradakilerin tümünü gönder (' + sirada.length + ')', 'Gönderilsin mi? Tekrar tıklayın', 'ana', async () => { const r = await api('/hatirlatma/gonder', {}); bildir(r.gonderilen + ' SMS gönderildi'); hatirlatma(); }, 'mesaj');
    if (!sirada.length) tum.disabled = true;
    const tek = (x) => onayBtn('Şimdi gönder', 'Gönderilsin mi?', 'kucuk', async () => { const r = await api('/hatirlatma/gonder', { bid: x.id }); const s = r.sonuc[0]; bildir(s ? (s.ok ? 'SMS gönderildi' : 'Gönderilemedi: ' + s.hata) : 'Bu bayi için gönderilecek hatırlatma yok', s && !s.ok); hatirlatma(); }, 'mesaj');
    rc(ic,
      !d.sms_hazir ? notK(h('div', null, 'SMS ayarı yapılmamış: hatırlatmalar kayda geçer ama gönderilmez. ', h('a', { class: 'bag', href: '#/ayarlar/sms' }, 'NetGSM bilgilerini girin')), 's') : null,
      !d.ayar.acik ? notK('Otomatik hatırlatma kapalı. Elle gönderim yapılabilir.', 's') : null,
      kart(kartBas('Nasıl çalışır', null, null), kartIc(h('div', { class: 'satir-b', style: 'gap:24px;font-size:13.5px' }, h('span', null, ik('saat', 'vertical-align:-4px;margin-right:6px;color:var(--soluk)'), 'Her sabah otomatik çalışır'), h('span', null, ik('takvim', 'vertical-align:-4px;margin-right:6px;color:var(--soluk)'), 'Vadeye ' + d.ayar.once_gun + ' gün kala bir kez'), h('span', null, ik('yenile', 'vertical-align:-4px;margin-right:6px;color:var(--soluk)'), 'Gecikmede ' + d.ayar.tekrar_gun + ' günde bir'), h('span', null, ik('mesaj', 'vertical-align:-4px;margin-right:6px;color:var(--soluk)'), d.ayar.sms ? 'SMS ile' : 'SMS kapalı')))),
      kart(kartBas('Vadesi yaklaşan ve geçen bayiler', d.adaylar.length + ' bayi · ' + sirada.length + ' bayiye sırada mesaj var', tum),
        tablo(['Bayi', ['Vadesi geçen', 'sag'], ['Yaklaşan', 'sag'], 'Sıradaki mesaj', 'Son gönderim', ''], d.adaylar.map((x) => h('tr', null,
          td([h('a', { class: 'kalin', href: '#/bayi/' + x.id + '/cari' }, x.firma), h('span', { class: 'alt-s' }, x.tel || 'Cep telefonu yok')], 'bas-h'),
          td(x.vadesi_gecen > 0 ? [h('span', { class: 'borc kalin' }, tl(x.vadesi_gecen)), h('span', { class: 'alt-s' }, x.gecikme_gun + ' gün')] : h('span', { class: 'solgun' }, '—'), 'sag', 'Vadesi geçen'),
          td(x.yaklasan ? [tl(x.yaklasan), h('span', { class: 'alt-s' }, tarih(x.yaklasan_vade))] : h('span', { class: 'solgun' }, '—'), 'sag', 'Yaklaşan'),
          td(x.metin ? h('div', { style: 'max-width:380px;font-size:13px;background:#f8fafc;border:1px solid var(--cizgi2);border-radius:10px;padding:8px 10px;white-space:normal' }, x.metin) : h('span', { class: 'solgun' }, 'Bu dönem için gönderildi'), null, 'Mesaj'),
          td(x.son && (x.son.gecikmis || x.son.yaklasan_vade) ? (x.son.gecikmis ? tarih(x.son.gecikmis, 1) : 'Vade ' + tarih(x.son.yaklasan_vade) + ' için') : '—', 'solgun', 'Son gönderim'),
          td(x.tel ? tek(x) : null, 'sag dar'))), bos('Vadesi yaklaşan ya da geçen borç yok', null, null, 'tamam'), { yigin: true })),
      kart(kartBas('Gönderim kaydı', 'Son 100 kayıt'), tablo(['Tarih', 'Bayi', 'Tür', ['Tutar', 'sag'], 'Sonuç', 'Gönderen'], d.kayit.slice(0, 100).map((x) => h('tr', null, td(tarih(x.t, 1), null, 'Tarih'), td(x.firma, 'kalin bas-h'), td(x.tur === 'gecikmis' ? 'Vadesi geçmiş' : 'Vadesi yaklaşan', null, 'Tür'), td(tl(x.tutar), 'sag', 'Tutar'), td(rozet(x.sonuc, x.sonuc === 'Gönderildi' ? 'yesil' : 'sari'), null, 'Sonuç'), td(x.kim || 'Sistem', 'solgun', 'Gönderen'))), bos('Henüz gönderim yok', null, null, 'mesaj'), { yigin: true })));
  }

  // ---------------------------------------------------------------- ürünler
  const UF = { q: '', kat: '', marka: '', durum: '', kural: '', stok: '', s: 1, n: 20 };
  let TOPLU_SEC = new Set();
  const kuralOzet = (k) => { k = k || {}; const L = []; if (k.sadece_koli && k.koli > 1) L.push(['Koli ' + k.koli, 'm']); else if (k.koli > 1) L.push(['Koli içi ' + k.koli]); if (k.min > 1) L.push(['En az ' + k.min]); if (k.adim > 1 && !k.sadece_koli) L.push([k.adim + "'şer"]); for (const t of k.kademe || []) L.push([t.min + '+ %' + t.iskonto, 'm']); return L; };
  const kuralVar = (k) => kuralOzet(k).length > 0;
  const fiyatAraligi = (u) => { const L = (u.varyantlar || []).map((v) => +v.liste || 0).filter((x) => x > 0); if (!L.length) return '—'; const a = Math.min(...L), b = Math.max(...L), k = u.kdv ?? 20;
    return [h('span', { class: 'kalin' }, a === b ? tl(a) : tl(a) + ' – ' + tl(b)), h('span', { class: 'alt-s kdv-h' }, 'KDV hariç ' + (a === b ? tl(haric(a, k)) : tl(haric(a, k)) + ' – ' + tl(haric(b, k))))]; };
  const stokTop = (u) => { const L = (u.varyantlar || []).filter((v) => v.stok != null); return L.length ? L.reduce((a, v) => a + (+v.stok || 0), 0) : null; };
  const UF_A = ['q', 'kat', 'marka', 'durum', 'kural', 'stok', 'ted', 's', 'n'];
  async function urunler(q) {
    if (q !== undefined) { Object.assign(UF, { q: '', kat: '', marka: '', durum: '', kural: '', stok: '', ted: '', s: 1, n: 20 }); urlOku(q, UF, UF_A); }
    const ic = duzen({ aktif: 'urun.liste', baslik: 'Ürünler', alt: 'Bayi kataloğundaki ürünler; fiyatlar KDV dahil', yol: [['Ürünler']], sag: [bagA('Kategoriler', '#/kategoriler', '', 'izgara'), bagA('Toplu fiyat ve kural', '#/toplu', '', 'katman'), bagA('Yeni ürün', '#/urun/yeni', 'ana', 'arti')] });
    ic.append(kart(iskelet(8, 6)));
    const [U, TD] = await Promise.all([urunleriAl(true), tedarikcileriAl(true)]), secili = TOPLU_SEC, tedAd = new Map(TD.map((t) => [t.id, t.ad]));
    const kats = [...new Set(U.map((u) => u.kategori || 'Diğer'))].sort((a, b) => a.localeCompare(b, 'tr')), markalar = [...new Set(U.map((u) => u.marka).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'tr'));
    const ara = h('input', { type: 'search', placeholder: 'Ürün adı, marka ya da kod (SKU) ara', value: UF.q, 'aria-label': 'Ürün ara' });
    const fS = (k, S, et) => { const e = sec(UF[k], [['', et], ...S], { 'aria-label': et }); e.onchange = () => { UF[k] = e.value; UF.s = 1; ciz(); }; return e; };
    const govde = h('div'), toplu = h('div');
    const filtre = () => { const q = trK(UF.q); return U.filter((u) => (!q || trK(u.ad + ' ' + u.marka + ' ' + (u.varyantlar || []).map((v) => v.sku + ' ' + (v.ad || '')).join(' ')).includes(q)) && (!UF.kat || (u.kategori || 'Diğer') === UF.kat) && (!UF.marka || u.marka === UF.marka)
      && (!UF.durum || (UF.durum === 'aktif' ? u.aktif !== false : u.aktif === false)) && (!UF.kural || (UF.kural === 'var' ? kuralVar(u.kural) : UF.kural === 'koli' ? u.kural && u.kural.koli > 1 : UF.kural === 'kademe' ? u.kural && (u.kural.kademe || []).length : !kuralVar(u.kural)))
      && (!UF.stok || (UF.stok === 'yok' ? (u.varyantlar || []).some((v) => v.stok != null && +v.stok <= 0) : stokTop(u) == null)) && (!UF.ted || (UF.ted === '-' ? !u.tedarikci_id : UF.ted === '+' ? !!u.tedarikci_id : u.tedarikci_id === UF.ted))); };
    async function topluIs(govde2, mesaj) { const r = await api('/urunler/toplu', { ids: [...secili], ...govde2 }); bildir(r.n + ' ürün ' + mesaj); secili.clear(); urunler(); }
    function ciz() {
      const F = filtre(), { dilim, alt } = sayfala(F, UF, ciz); urlYaz('/urunler', UF, UF_A);
      const hepsi = dilim.length && dilim.every((u) => secili.has(u.id));
      rc(toplu, secili.size ? h('div', { class: 'toplu-cubuk' }, h('strong', null, secili.size + ' ürün seçili'), islemBtn('Satışa aç', 'kucuk', () => topluIs({ aktif: true }, 'satışa açıldı')), islemBtn('Satıştan kaldır', 'kucuk', () => topluIs({ aktif: false }, 'satıştan kaldırıldı')), bagA('Fiyat, kural ve KDV uygula', '#/toplu', 'kucuk ana', 'katman'), btn('Tüm filtrelenenleri seç (' + F.length + ')', 'sade kucuk', () => { F.forEach((u) => secili.add(u.id)); ciz(); }), btn('Seçimi kaldır', 'sade kucuk', () => { secili.clear(); ciz(); })) : null);
      rc(govde, tablo([['', 'dar'], 'Ürün', 'Marka / kategori', ['Liste fiyatı (KDV dahil)', 'sag'], ['Stok', 'sag'], 'Bayi satış kuralı', ['KDV', 'sag'], 'Satışta'], dilim.map((u) => {
        const ak = anahtar(u.aktif !== false, ''); ak.el.title = u.aktif !== false ? 'Bayi sitesinde satışta' : 'Satışta değil'; ak.c.setAttribute('aria-label', u.ad + ' satışta');
        ak.c.onchange = async () => { try { await api('/urunler/toplu', { ids: [u.id], aktif: ak.c.checked }); u.aktif = ak.c.checked; bildir(ak.c.checked ? 'Ürün satışa açıldı' : 'Ürün satıştan kaldırıldı'); } catch (e) { ak.c.checked = !ak.c.checked; bildir(e.message, true); } };
        const st = stokTop(u);
        return h('tr', { class: 'tik' + (secili.has(u.id) ? ' sec' : ''), onclick: (e) => { if (!e.target.closest('input,label,button,a')) location.hash = '#/urun/' + u.id; } },
          td(h('input', { type: 'checkbox', checked: secili.has(u.id), 'aria-label': u.ad + ' seç', onchange: (e) => { e.target.checked ? secili.add(u.id) : secili.delete(u.id); ciz(); } }), 'dar gz'),
          td(h('div', { class: 'urun-h' }, kucukGorsel(gorselListe(u)[0]), h('div', { style: 'min-width:0' }, h('b', null, u.ad), h('small', null, (u.varyantlar || []).length > 1 ? u.varyantlar.length + ' seçenek · ' + u.varyantlar[0].sku + '…' : (u.varyantlar[0] || {}).sku))), 'bas-h'),
          td([h('span', { class: 'tek' }, u.marka || '—'), h('span', { class: 'alt-s tek', title: (u.kategori || 'Diğer') + (u.alt ? ' › ' + u.alt : '') }, u.alt || u.kategori || 'Diğer'), u.tedarikci_id ? h('span', { class: 'alt-s tek mor-y' }, 'Tedarikçi: ' + (tedAd.get(u.tedarikci_id) || '?')) : null], null, 'Marka'), td(fiyatAraligi(u), 'sag', 'Fiyat'),
          td(st == null ? h('span', { class: 'solgun' }, 'Takip yok') : h('span', { class: st <= 0 ? 'borc kalin' : '' }, sayiF(st)), 'sag', 'Stok'),
          td(kuralVar(u.kural) ? kuralOzet(u.kural).map(([t, c]) => h('span', { class: 'etk ' + (c || '') }, t)) : h('span', { class: 'solgun' }, 'Serbest adet'), null, 'Kural'), td('%' + (u.kdv ?? 20), 'sag', 'KDV'), td(ak.el, null, 'Satışta'));
      }), bos(U.length ? 'Bu filtreyle ürün yok' : 'Henüz ürün yok', null, U.length ? null : bagA('Yeni ürün', '#/urun/yeni', 'ana', 'arti'), 'kutu'), { yigin: true, uzun: true }), alt);
      const th0 = govde.querySelector('thead th'); if (th0) rc(th0, h('input', { type: 'checkbox', checked: !!hepsi, 'aria-label': 'Sayfadakileri seç', onchange: (e) => { dilim.forEach((u) => (e.target.checked ? secili.add(u.id) : secili.delete(u.id))); ciz(); } }));
    }
    let z; ara.oninput = () => { clearTimeout(z); z = setTimeout(() => { UF.q = ara.value.trim(); UF.s = 1; ciz(); }, 120); };
    const pasif = U.filter((u) => u.aktif === false).length, kuralli = U.filter((u) => kuralVar(u.kural)).length, stoksuz = U.filter((u) => (u.varyantlar || []).some((v) => v.stok != null && +v.stok <= 0)).length;
    const kpi = (et, v, alt) => h('div', { class: 'kpi' }, h('em', null, et), h('strong', null, v), alt ? h('small', null, alt) : null);
    rc(ic, kart(h('div', { class: 'kpi-serit', style: '--n:4' }, kpi('Ürün', sayiF(U.length), U.reduce((a, u) => a + (u.varyantlar || []).length, 0) + ' seçenek'), kpi('Satışta', sayiF(U.length - pasif), pasif + ' ürün kapalı'), kpi('Bayi kuralı olan', sayiF(kuralli), 'koli, en az adet, kademe'), kpi('Stoku biten seçenekli', sayiF(stoksuz), 'stok takibi yapılanlarda'))),
      kart(h('div', { class: 'filtre' }, h('div', { class: 'ara' }, ik('ara'), ara), fS('kat', kats.map((k) => [k, k]), 'Kategori: tümü'), fS('marka', markalar.map((m) => [m, m]), 'Marka: tümü'), fS('durum', [['aktif', 'Satışta'], ['pasif', 'Satışta değil']], 'Durum: tümü'), fS('kural', [['var', 'Kuralı olan'], ['koli', 'Koli kuralı'], ['kademe', 'Kademeli iskonto'], ['yok', 'Kuralsız']], 'Kural: tümü'), fS('stok', [['yok', 'Stoku biten'], ['takipsiz', 'Stok takibi yok']], 'Stok: tümü'), TD.length ? fS('ted', [['+', 'Tedarikçili'], ['-', 'Kendi stoğumuz'], ...TD.map((t) => [t.id, t.ad])], 'Tedarikçi: tümü') : null), toplu, govde));
    ciz();
  }

  // ---------- ürün düzenleyici ----------
  const GORSEL_RE = /^https:\/\/[^\s"'()]+$/i, REF_RE = /^[0-9a-f-]{36}\/[\w.-]{1,200}$/i;
  function kuralBolum(K, guncel) {
    // K: { koli, sadece_koli, min, adim, kademe:[{min, iskonto}] } (yerinde değiştirilir)
    const kap = h('div');
    const ciz = () => {
      const koli = sayiInp(K.koli || '', { min: 0, placeholder: '0' }), min = sayiInp(K.min || 1, { min: 1 }), adim = sayiInp(K.adim || 1, { min: 1 });
      koli.oninput = () => { K.koli = koli.value; guncel(); }; min.oninput = () => { K.min = min.value; guncel(); }; adim.oninput = () => { K.adim = adim.value; guncel(); };
      const sk = anahtar(K.sadece_koli, 'Yalnız koli ile satılsın', 'Adet, koli adedinin katı olur.'); sk.c.onchange = () => { K.sadece_koli = sk.c.checked; ciz(); guncel(); kirlet(); };
      const kd = h('tbody', null, K.kademe.map((t, i) => { const a = sayiInp(t.min, { min: 2, placeholder: 'Ör. 50', 'aria-label': 'Adet ve üzeri' }), o = sayiInp(t.iskonto, { min: 0, max: 100, placeholder: 'Ör. 5', 'aria-label': 'Ek iskonto' }); a.oninput = () => { t.min = a.value; guncel(); }; o.oninput = () => { t.iskonto = o.value; guncel(); };
        return h('tr', null, h('td', null, ekli(a, 'adet ve üzeri')), h('td', null, ekli(o, '%')), h('td', { class: 'dar' }, btn(null, 'sade kucuk ikon', () => { K.kademe.splice(i, 1); ciz(); guncel(); kirlet(); }, 'cop', { 'aria-label': 'Kademeyi sil' }))); }));
      rc(kap, izgara(3, alan('Koli adedi', ekli(koli, 'adet'), '0: koli yok. Bayiye “1 koli = N adet” gösterilir.'), alan('En az sipariş adedi', ekli(min, 'adet')), alan('Artış adımı', ekli(adim, 'adet'), K.sadece_koli ? 'Yalnız kolide adım koli adedidir.' : 'Ör. 2: 2, 4, 6…', ) ),
        h('div', { style: 'margin-top:14px' }, sk.el), h('div', { class: 'ayrac' }),
        h('div', { class: 'satir-b', style: 'justify-content:space-between;margin-bottom:8px' }, h('div', null, h('b', null, 'Kademeli iskonto'), h('div', { class: 'solgun', style: 'font-size:12.5px' }, 'Satırdaki adet eşiğe ulaşınca bayi iskontosunun üstüne ek iskonto uygulanır.')), btn('Kademe ekle', 'kucuk', () => { K.kademe.push({ min: '', iskonto: '' }); ciz(); kirlet(); }, 'arti')),
        K.kademe.length ? h('table', { class: 'ed-tablo', style: 'max-width:560px' }, h('thead', null, h('tr', null, h('th', null, 'Eşik'), h('th', null, 'Ek iskonto'), h('th'))), kd) : h('p', { class: 'solgun', style: 'margin:0;font-size:13.5px' }, 'Kademe yok.'));
    };
    ciz(); return kap;
  }
  async function urunSayfa(id) {
    const yeni = id === 'yeni';
    const ic0 = duzen({ aktif: yeni ? 'urun.yeni' : 'urun.liste', baslik: yeni ? 'Yeni ürün' : 'Ürün', yol: [['Ürünler', '#/urunler'], ['…']] }); ic0.append(kart(iskelet(5, 3)));
    const [U, TD] = await Promise.all([urunleriAl(true), tedarikcileriAl()]), u0 = yeni ? null : U.find((x) => x.id === id);
    if (!yeni && !u0) { rc(ic0, kart(bos('Ürün bulunamadı', 'Silinmiş olabilir.', bagA('Ürünlere dön', '#/urunler'), 'kutu'))); return; }
    const u = u0 || { ad: '', aciklama: '', marka: '', kategori: '', alt: '', aktif: true, kdv: 20, varyantlar: [{ sku: '', ad: '', liste: '', stok: '', aktif: true }], kural: {} };
    const k0 = u.kural || {};
    const F = { id: yeni ? null : u.id, ad: u.ad, aciklama: u.aciklama || '', marka: u.marka || '', kategori: u.kategori || '', alt: u.alt || '', aktif: u.aktif !== false, kdv: u.kdv ?? 20, gorseller: [...gorselListe(u)],
      tedarikci_id: u.tedarikci_id || '', varyantlar: (u.varyantlar || []).map((v) => ({ sku: v.sku, ad: v.ad || '', liste: v.liste, stok: v.stok == null ? '' : v.stok, aktif: v.aktif !== false, alis: v.alis ?? '', alis_kdv: v.alis_kdv ?? '' })), kural: { koli: k0.koli || 0, sadece_koli: !!k0.sadece_koli, min: k0.min || 1, adim: k0.adim || 1, kademe: (k0.kademe || []).map((t) => ({ ...t })) } };
    const ic = duzen({ aktif: yeni ? 'urun.yeni' : 'urun.liste', baslik: yeni ? 'Yeni ürün' : u.ad, yol: [['Ürünler', '#/urunler'], [yeni ? 'Yeni ürün' : u.ad]], kaydir: true });
    const dl = (idd, L) => h('datalist', { id: idd }, [...new Set(L.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'tr')).map((x) => h('option', { value: x })));
    const I = (k, el) => { el.addEventListener('input', () => { F[k] = el.value; if (k === 'kdv' || k === 'marka') onizle(); }); return el; };
    // temel
    const durum = anahtar(F.aktif, 'Bayi sitesinde satışta', 'Kapalı ürün bayi kataloğunda görünmez.'); durum.c.onchange = () => (F.aktif = durum.c.checked);
    const temel = kart(kartBas('Temel bilgiler'), kartIc(alan('Ürün adı', I('ad', inp(F.ad, { required: true, maxLength: 200, placeholder: 'Ör. Solucan Gübresi 20 Kg' }))),
      h('div', { style: 'margin-top:14px' }, izgara(3, alan('Marka', I('marka', inp(F.marka, { list: 'dl-marka', maxLength: 60 }))), alan('Kategori', I('kategori', inp(F.kategori, { list: 'dl-kat', maxLength: 60 }))), alan('Alt kategori', I('alt', inp(F.alt, { list: 'dl-alt', maxLength: 80 })), null, true))),
      dl('dl-marka', U.map((x) => x.marka)), dl('dl-kat', U.map((x) => x.kategori)), dl('dl-alt', U.map((x) => x.alt)),
      h('div', { style: 'margin-top:14px' }, alan('Açıklama', I('aciklama', ta(F.aciklama, 9, { maxLength: 20000 })), 'Bayi ürün sayfasında görünür. Satır sonları korunur.')), h('div', { style: 'margin-top:16px' }, durum.el)));
    temel.id = 'b-temel';
    // görseller
    const gk = h('div'), gInp = inp('', { placeholder: 'https://… adresi ya da ikas görsel kodu (uuid/ad)', 'aria-label': 'Görsel adresi' });
    const gEkle = () => { const v = gInp.value.trim(); if (!v) return; if (!GORSEL_RE.test(v) && !REF_RE.test(v)) return bildir('Görsel adresi https:// ile başlamalı ya da ikas kodu olmalı.', true); if (F.gorseller.includes(v)) return bildir('Bu görsel zaten ekli.', true); if (F.gorseller.length >= 20) return bildir('En çok 20 görsel eklenir.', true); F.gorseller.push(v); gInp.value = ''; cizG(); kirlet(); };
    gInp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); gEkle(); } });
    const tasi = (i, d) => { const j = i + d; if (j < 0 || j >= F.gorseller.length) return; [F.gorseller[i], F.gorseller[j]] = [F.gorseller[j], F.gorseller[i]]; cizG(); kirlet(); };
    const cizG = () => rc(gk, h('div', { class: 'gorseller' }, F.gorseller.map((g, i) => { const im = h('img', { src: gorselUrl(g, 360), alt: 'Görsel ' + (i + 1), loading: 'lazy' }); im.onerror = () => im.replaceWith(h('div', { style: 'height:100%;display:grid;place-items:center;color:var(--soluk2)' }, ik('resim')));
      const sil = btn(null, '', null, 'cop', { 'aria-label': 'Görseli kaldır', title: 'Kaldır' }); let zz; sil.onclick = () => { if (sil.dataset.o) { F.gorseller.splice(i, 1); cizG(); kirlet(); return; } sil.dataset.o = 1; sil.classList.add('onay'); zz = setTimeout(() => { delete sil.dataset.o; sil.classList.remove('onay'); }, 3000); };
      return h('div', { class: 'gorsel' }, im, i === 0 ? h('span', { class: 'ana-e' }, 'Ana görsel') : null, h('div', { class: 'ara-c' }, i > 0 ? btn(null, '', () => tasi(i, -1), 'sol', { 'aria-label': 'Sola taşı', title: 'Sola taşı' }) : null, i < F.gorseller.length - 1 ? btn(null, '', () => tasi(i, 1), 'ok', { 'aria-label': 'Sağa taşı', title: 'Sağa taşı' }) : null, i > 0 ? btn(null, '', () => { F.gorseller.unshift(F.gorseller.splice(i, 1)[0]); cizG(); kirlet(); }, 'yukari', { 'aria-label': 'Ana görsel yap', title: 'Ana görsel yap' }) : null, sil)); }),
      h('div', { class: 'gorsel-ekle' }, h('div', null, ik('resim', 'width:22px;height:22px;display:block;margin:0 auto 6px')), F.gorseller.length ? F.gorseller.length + ' / 20 görsel' : 'Görsel yok')));
    cizG();
    const gorsel = kart(kartBas('Görseller', 'İlk görsel ana görseldir; sıralamayı oklarla değiştirin'), kartIc(gk, h('div', { class: 'satir-b', style: 'margin-top:14px;flex-wrap:nowrap' }, gInp, btn('Ekle', '', gEkle, 'arti'))));
    gorsel.id = 'b-gorsel';
    // seçenekler
    const vk = h('div');
    const cizV = () => rc(vk, h('div', { class: 'tablo-sar' }, h('table', { class: 'ed-tablo', style: 'min-width:760px' }, h('thead', null, h('tr', null, h('th', null, 'Seçenek adı'), h('th', null, 'Ürün kodu (SKU)'), h('th', { class: 'sag' }, 'Liste fiyatı (KDV dahil)'), h('th', { class: 'sag' }, 'KDV hariç'), h('th', { class: 'sag' }, 'Stok'), h('th', null, 'Satışta'), h('th'))),
      h('tbody', null, F.varyantlar.map((v, i) => { const har = h('span', { class: 'solgun sayi' }); const hg = () => rc(har, +v.liste > 0 ? tl(v.liste / (1 + (+F.kdv || 0) / 100)) : '—'); hg();
        const li = sayiInp(v.liste, { min: 0, placeholder: '0,00', 'aria-label': 'Liste fiyatı', style: 'text-align:right' }); li.oninput = () => { v.liste = li.value; hg(); onizle(); };
        const ak = h('input', { type: 'checkbox', checked: v.aktif, 'aria-label': 'Satışta', onchange: (e) => { v.aktif = e.target.checked; onizle(); } });
        return h('tr', null, h('td', null, inp(v.ad, { placeholder: 'Ör. 20 Kg (tek seçenekte boş)', 'aria-label': 'Seçenek adı', oninput: (e) => (v.ad = e.target.value) })), h('td', null, inp(v.sku, { placeholder: 'Zorunlu', 'aria-label': 'SKU', oninput: (e) => { v.sku = e.target.value.trim(); onizle(); } })),
          h('td', { class: 'sag', style: 'width:170px' }, li), h('td', { class: 'sag', style: 'width:110px' }, har), h('td', { class: 'sag', style: 'width:110px' }, sayiInp(v.stok, { min: 0, placeholder: 'Takip yok', 'aria-label': 'Stok', style: 'text-align:right', oninput: (e) => (v.stok = e.target.value) })), h('td', { class: 'orta', style: 'width:70px' }, ak),
          h('td', { class: 'dar' }, F.varyantlar.length > 1 ? btn(null, 'sade kucuk ikon', () => { F.varyantlar.splice(i, 1); cizV(); onizle(); kirlet(); }, 'cop', { 'aria-label': 'Seçeneği sil' }) : null)); })))),
      h('div', { style: 'margin-top:10px' }, btn('Seçenek ekle', 'kucuk', () => { F.varyantlar.push({ sku: '', ad: '', liste: '', stok: '', aktif: true }); cizV(); kirlet(); }, 'arti')));
    cizV();
    const kdvS = sec(String(F.kdv), [['0', '%0'], ['1', '%1'], ['10', '%10'], ['20', '%20']].concat(['0', '1', '10', '20'].includes(String(F.kdv)) ? [] : [[String(F.kdv), '%' + F.kdv]]));
    kdvS.onchange = () => { F.kdv = kdvS.value; cizV(); onizle(); };
    const secenek = kart(kartBas('Seçenekler, fiyat ve stok', 'Liste fiyatları KDV dahildir; bayi iskontosu bu fiyattan düşülür'), kartIc(h('div', { style: 'max-width:240px;margin-bottom:16px' }, alan('KDV oranı', kdvS)), vk));
    secenek.id = 'b-secenek';
    // kurallar
    const kural = kart(kartBas('Bayi satış kuralları', 'Koli, en az adet, artış adımı ve kademeli iskonto'), kartIc(kuralBolum(F.kural, () => onizle())));
    kural.id = 'b-kural';
    // tedarikçi ve alış
    const tedS = sec(F.tedarikci_id, [['', 'Yok · kendi stoğumuzdan gönderilir'], ...TD.map((t) => [t.id, t.ad + (t.aktif ? '' : ' (pasif)')])], { 'aria-label': 'Tedarikçi' }), ak2 = h('div');
    const cizA = () => rc(ak2, F.tedarikci_id ? h('table', { class: 'ed-tablo', style: 'margin-top:14px' }, h('thead', null, h('tr', null, h('th', null, 'Seçenek'), h('th', { class: 'sag' }, 'Alış (KDV hariç)'), h('th', { class: 'sag' }, 'Alış KDV'), h('th', { class: 'sag' }, 'Alış (KDV dahil)'))),
      h('tbody', null, F.varyantlar.map((v) => { const al = sayiInp(v.alis, { min: 0, placeholder: '0,00', style: 'width:120px;text-align:right', 'aria-label': 'Alış KDV hariç' }), kd = sayiInp(v.alis_kdv, { min: 0, max: 100, placeholder: String(F.kdv), style: 'width:70px;text-align:right', 'aria-label': 'Alış KDV' }), dh = h('span', { class: 'kalin' });
        const g = () => { const a = +v.alis, k = v.alis_kdv === '' ? +F.kdv : +v.alis_kdv; rc(dh, a > 0 ? tl(a * (1 + k / 100)) : '—'); }; al.oninput = () => { v.alis = al.value; g(); }; kd.oninput = () => { v.alis_kdv = kd.value; g(); }; g();
        return h('tr', null, h('td', null, h('b', null, v.ad || 'Standart'), h('span', { class: 'alt-s' }, v.sku || 'kodsuz')), h('td', { class: 'sag' }, al), h('td', { class: 'sag' }, ekli(kd, '%')), h('td', { class: 'sag' }, dh)); }))) : h('p', { class: 'solgun', style: 'margin:12px 0 0;font-size:13.5px' }, 'Tedarikçi seçerseniz bu ürünün satırları onaylanan siparişlerde tedarikçiye alt sipariş olarak düşer.'));
    tedS.onchange = () => { F.tedarikci_id = tedS.value; cizA(); }; cizA();
    const tedK = kart(kartBas('Tedarikçi ve alış fiyatı', 'Dropship ürünü: siparişi tedarikçi gönderir. Alış fiyatı bayiye gösterilmez.'), kartIc(h('div', { style: 'max-width:420px' }, alan('Tedarikçi', tedS)), ak2));
    tedK.id = 'b-ted';
    // önizleme
    const oIsk = sayiInp(20, { min: 0, max: 100, 'aria-label': 'Örnek bayi iskontosu', style: 'width:90px' }), ok = h('div');
    let oz;
    const onizle = () => { cizA(); clearTimeout(oz); oz = setTimeout(async () => { try { const r = await api('/onizleme', { kdv: F.kdv, marka: F.marka, kural: F.kural, iskonto: oIsk.value, varyantlar: F.varyantlar.filter((v) => v.aktif && +v.liste > 0) }); const k = r.kural;
      rc(ok, h('div', { class: 'oniz' }, h('div', { class: 'ob' }, h('span', null, 'Bayi görünümü · en az ' + k.min + ' adet' + (k.sadece_koli ? ' · koli ' + k.koli : k.koli > 1 ? ' · koli içi ' + k.koli : '') + (k.adim > 1 && !k.sadece_koli ? ' · ' + k.adim + "'şer" : ''))),
        r.varyantlar.length ? tablo(['Seçenek', ['Liste (KDV dahil)', 'sag'], ['Bayiye net (KDV dahil)', 'sag'], ...k.kademe.map((t) => [t.min + '+ adet', 'sag'])], r.varyantlar.map((v) => { const vv = F.varyantlar.find((x) => x.sku === v.sku) || {}; return h('tr', null, td([h('span', { class: 'kalin' }, vv.ad || 'Standart'), h('span', { class: 'alt-s' }, v.sku || 'kodsuz')]), td(kdvD(v.liste, v.liste_haric), 'sag solgun'), td(kdvD(v.net, v.net_haric, 1), 'sag'), v.kademeler.map((t) => td(kdvD(t.net, haric(t.net, F.kdv)), 'sag'))); })) : h('div', { class: 'bos', style: 'padding:20px' }, 'Fiyatı girilmiş satışta seçenek yok.'))); } catch (e) { if (e.message !== 'oturum') rc(ok, notK(e.message, 'k')); } }, 250); };
    oIsk.oninput = onizle;
    const oniz = kart(kartBas('Bayi önizleme', 'Kaydetmeden, örnek bir bayinin göreceği fiyatlar', h('label', { class: 'satir-b', style: 'font-size:13px;color:var(--soluk)' }, 'Örnek iskonto', ekli(oIsk, '%'))), kartIc(ok));
    oniz.id = 'b-oniz';
    onizle();
    const NAV = [['b-temel', 'Temel bilgiler'], ['b-gorsel', 'Görseller'], ['b-secenek', 'Seçenekler ve fiyat'], ['b-kural', 'Bayi satış kuralları'], ['b-ted', 'Tedarikçi ve alış'], ['b-oniz', 'Bayi önizleme']];
    const nav = h('nav', { class: 'duz-yan', 'aria-label': 'Ürün bölümleri' }, NAV.map(([k, et], i) => h('a', { href: '#' + k, class: i === 0 ? 'on' : '', onclick: (e) => { e.preventDefault(); document.getElementById(k).scrollIntoView({ behavior: 'smooth', block: 'start' }); nav.querySelectorAll('a').forEach((a) => a.classList.toggle('on', a.textContent === et)); } }, et)));
    const kaydet = async () => {
      const g = { ...F, varyantlar: F.varyantlar.map((v) => ({ ...v, stok: v.stok === '' ? null : v.stok, alis: F.tedarikci_id ? v.alis : '', alis_kdv: F.tedarikci_id ? v.alis_kdv : '' })) };
      const r = await api('/urun', g); bildir(yeni ? 'Ürün oluşturuldu' : 'Ürün kaydedildi'); URUNLER = null;
      if (yeni) location.hash = '#/urun/' + r.urun.id; else urunSayfa(r.urun.id);
    };
    const sil = !yeni ? onayBtn('Ürünü sil', 'Silinsin mi? Tekrar tıklayın', 'tehlike', async () => { await api('/urun/' + u.id, null, 'DELETE'); bildir('Ürün silindi'); URUNLER = null; location.hash = '#/urunler'; }, 'cop') : bagA('Vazgeç', '#/urunler', 'sade');
    rc(ic, h('div', { class: 'duz' }, nav, izle(h('div', { class: 'duz-ic' }, temel, gorsel, secenek, kural, tedK, oniz))), kaydetCubuk(yeni ? 'Ürünü oluştur' : 'Kaydet', kaydet, sil));
  }

  // ---------- toplu fiyat ve kural ----------
  async function topluSayfa() {
    const ic = duzen({ aktif: 'urun.toplu', baslik: 'Toplu fiyat ve kural', yol: [['Ürünler', '#/urunler'], ['Toplu işlem']] });
    ic.append(kart(iskelet(6, 4)));
    const U = await urunleriAl(true), secili = TOPLU_SEC;
    const kats = [...new Set(U.map((u) => u.kategori || 'Diğer'))].sort((a, b) => a.localeCompare(b, 'tr')), markalar = [...new Set(U.map((u) => u.marka).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'tr'));
    const D = { q: '', kat: '', marka: '' };
    const yz = sayiInp('', { min: -90, max: 500, placeholder: 'Ör. 8 ya da -5', 'aria-label': 'Fiyat değişimi' }), kdv = sec('', [['', 'Değiştirme'], ['0', '%0'], ['1', '%1'], ['10', '%10'], ['20', '%20']]);
    const ko = sayiInp('', { min: 0, placeholder: 'Değiştirme' }), mn = sayiInp('', { min: 1, placeholder: 'Değiştirme' }), ad = sayiInp('', { min: 1, placeholder: 'Değiştirme' }), skS = sec('', [['', 'Değiştirme'], ['1', 'Evet, yalnız koli'], ['0', 'Hayır']]);
    const kdmK = { kademe: [] }, kdmDegis = anahtar(false, 'Kademeli iskontoyu bununla değiştir', 'Kapalıyken mevcut kademeler korunur.');
    const kdmEl = h('div'), cizKd = () => rc(kdmEl, kdmK.kademe.map((t, i) => h('div', { class: 'satir-b', style: 'margin-bottom:8px;flex-wrap:nowrap' }, ekli(sayiInp(t.min, { min: 2, 'aria-label': 'Eşik', oninput: (e) => (t.min = e.target.value) }), 'adet+'), ekli(sayiInp(t.iskonto, { min: 0, max: 100, 'aria-label': 'Ek iskonto', oninput: (e) => (t.iskonto = e.target.value) }), '%'), btn(null, 'sade kucuk ikon', () => { kdmK.kademe.splice(i, 1); cizKd(); }, 'cop', { 'aria-label': 'Sil' }))), btn('Kademe ekle', 'kucuk', () => { kdmK.kademe.push({ min: '', iskonto: '' }); cizKd(); }, 'arti'));
    cizKd();
    const liste = h('div'), ozet = h('div');
    const ornek = () => { const p = +String(yz.value).replace(',', '.') || 0; const S = U.filter((u) => secili.has(u.id)).slice(0, 4); rc(ozet, p && S.length ? h('div', { class: 'oniz', style: 'margin-top:14px' }, h('div', { class: 'ob' }, 'Örnek: liste fiyatı ' + (p > 0 ? '+' : '') + p + '%'), tablo(['Ürün', ['Şimdi', 'sag'], ['Sonra', 'sag']], S.flatMap((u) => (u.varyantlar || []).slice(0, 1).map((v) => h('tr', null, td(u.ad + (v.ad ? ' · ' + v.ad : '')), td(tl(v.liste), 'sag solgun'), td(tl(Math.round(v.liste * (1 + p / 100) * 100) / 100), 'sag kalin')))))) : null); };
    yz.oninput = ornek;
    const ara = h('input', { type: 'search', placeholder: 'Ürün ara', 'aria-label': 'Ürün ara' });
    const kS = sec('', [['', 'Kategori: tümü'], ...kats.map((k) => [k, k])]), mS = sec('', [['', 'Marka: tümü'], ...markalar.map((m) => [m, m])]);
    const cizL = () => { const q = trK(D.q), F = U.filter((u) => (!q || trK(u.ad + ' ' + (u.varyantlar || []).map((v) => v.sku).join(' ')).includes(q)) && (!D.kat || (u.kategori || 'Diğer') === D.kat) && (!D.marka || u.marka === D.marka));
      rc(liste, h('div', { class: 'toplu-cubuk', style: secili.size ? '' : 'background:#fafbfd;border-color:var(--cizgi2)' }, h('strong', null, secili.size + ' ürün seçili'), btn('Görünenleri seç (' + F.length + ')', 'sade kucuk', () => { F.forEach((u) => secili.add(u.id)); cizL(); ornek(); }), secili.size ? btn('Seçimi kaldır', 'sade kucuk', () => { secili.clear(); cizL(); ornek(); }) : null),
        h('div', { style: 'max-height:560px;overflow:auto' }, tablo([['', 'dar'], 'Ürün', ['Fiyat', 'sag'], 'Kural', ['KDV', 'sag']], F.map((u) => h('tr', { class: 'tik' + (secili.has(u.id) ? ' sec' : ''), onclick: (e) => { if (e.target.tagName !== 'INPUT') { secili.has(u.id) ? secili.delete(u.id) : secili.add(u.id); cizL(); ornek(); } } },
          td(h('input', { type: 'checkbox', checked: secili.has(u.id), 'aria-label': u.ad + ' seç', onchange: (e) => { e.target.checked ? secili.add(u.id) : secili.delete(u.id); cizL(); ornek(); } }), 'dar'), td(h('div', { class: 'urun-h', style: 'min-width:200px' }, kucukGorsel(gorselListe(u)[0]), h('div', { style: 'min-width:0' }, h('b', null, u.ad), h('small', null, u.marka + ' · ' + (u.kategori || 'Diğer'))))), td(fiyatAraligi(u), 'sag'), td(kuralVar(u.kural) ? kuralOzet(u.kural).map(([t, c]) => h('span', { class: 'etk ' + (c || '') }, t)) : h('span', { class: 'solgun' }, '—')), td('%' + (u.kdv ?? 20), 'sag'))), bos('Ürün yok')))); };
    let z; ara.oninput = () => { clearTimeout(z); z = setTimeout(() => { D.q = ara.value.trim(); cizL(); }, 120); }; kS.onchange = () => { D.kat = kS.value; cizL(); }; mS.onchange = () => { D.marka = mS.value; cizL(); };
    const uygula = onayBtn('Seçili ürünlere uygula', 'Uygulansın mı? Tekrar tıklayın', 'ana', async () => {
      if (!secili.size) throw new Error('Önce ürün seçin.');
      const kural = {}; if (ko.value !== '') kural.koli = ko.value; if (mn.value !== '') kural.min = mn.value; if (ad.value !== '') kural.adim = ad.value; if (skS.value !== '') kural.sadece_koli = skS.value === '1'; if (kdmDegis.c.checked) kural.kademe = kdmK.kademe;
      const r = await api('/urunler/toplu', { ids: [...secili], fiyat_yuzde: yz.value, kdv: kdv.value, kural: Object.keys(kural).length ? kural : undefined });
      bildir(r.n + ' ürün güncellendi'); secili.clear(); URUNLER = null; topluSayfa();
    }, 'tamam');
    rc(ic, h('div', { class: 'duzen genis-yan' },
      h('div', null, kart(kartBas('1. Ürünleri seçin', 'Ürün listesinden seçtikleriniz burada da seçili gelir'), h('div', { class: 'filtre' }, h('div', { class: 'ara' }, ik('ara'), ara), kS, mS), liste)),
      h('div', null,
        kart(kartBas('2. Liste fiyatı'), kartIc(alan('Yüzde değişim', ekli(yz, '%'), 'Tüm seçeneklerin liste fiyatına uygulanır; eksi değer indirir. Kuruşa yuvarlanır.'), ozet)),
        kart(kartBas('3. Satış kuralları ve KDV', 'Boş bırakılan alan değişmez'), kartIc(izgara(2, alan('Koli adedi', ko), alan('Yalnız koli', skS), alan('En az adet', mn), alan('Artış adımı', ad), alan('KDV', kdv)), h('div', { class: 'ayrac' }), kdmDegis.el, h('div', { style: 'margin-top:12px' }, kdmEl))),
        kart(kartIc(notK('Değişiklik geri alınamaz; önce birkaç üründe deneyin.', 's'), h('div', { style: 'margin-top:12px' }, uygula))))));
    cizL(); ornek();
  }

  // ---------------------------------------------------------------- ayarlar
  const AYAR_ALT = [['firma', 'Firma bilgileri', 'bina'], ['siparis', 'Sipariş kuralları', 'sepet'], ['odeme', 'Ödeme ve banka', 'banka'], ['sms', 'SMS ve hatırlatma', 'mesaj'], ['yonetici', 'Yöneticiler', 'kalkan'], ['ben', 'Bilgilerim', 'kisi']];
  function tahsilatKart(a) {
    const t = a.tahsilat, kok = a.kok || location.origin, sonuc = h('div');
    const ac = anahtar(t.acik, 'Kartla ödeme açık', 'Bayi “Kredi kartı” seçince tahsilat sistemine yönlendirilir; ödeme alınınca sipariş kendiliğinden onaylanır.'); ac.c.onchange = () => { t.acik = ac.c.checked; kirlet(); };
    const ad = inp(t.adres, { placeholder: 'https://tahsilat.hasturkgubre.com.tr', spellcheck: false, inputMode: 'url' }); ad.oninput = () => { t.adres = ad.value.trim(); };
    const an = h('input', { type: 'password', autocomplete: 'new-password', spellcheck: false, placeholder: t.anahtar_var ? 'Kayıtlı · değiştirmek için yazın' : 'Tahsilat sisteminden alınan anahtar' }); an.oninput = () => { if (an.value) t.anahtar = an.value; else delete t.anahtar; };
    const url = (et, u) => h('div', { class: 'url-s' }, h('div', null, h('small', null, et), h('code', null, u)), kopyala(u));
    return kart(kartBas('Kredi kartı · HasTürk Tahsilat', t.acik && t.adres && t.anahtar_var ? 'Bağlantı kayıtlı' : 'Kart bilgisi bu sisteme girilmez; ödeme tahsilat sitesinde alınır'), kartIc(h('div', { style: 'display:flex;flex-direction:column;gap:16px' }, ac.el,
      izgara(2, alan('Tahsilat adresi', ad, 'https:// ile başlamalı.'), alan('Entegrasyon anahtarı', an, 'Şifreli saklanır; ekranda gösterilmez.')),
      h('div', { class: 'satir-b' }, islemBtn('Bağlantıyı test et', '', async () => { const r = await api('/tahsilat/test', { adres: t.adres, anahtar: t.anahtar || '' }); rc(sonuc, notK(r.mesaj || (r.ok ? 'Bağlantı doğru.' : 'Bağlantı kurulamadı.'), r.ok ? 'y' : 'k', r.ok ? 'tamam' : 'uyari')); }, 'yenile'), sonuc),
      h('div', null, h('div', { class: 'alt-bas' }, 'Tahsilat sistemine yapıştırın'), url('Dönüş adresi', kok + '/odeme/donus'), url('Bildirim (webhook) adresi', kok + '/odeme/bildirim')),
      notK('Taksit yalnız vade farkıyla yapılır; oranlar tahsilat sisteminde tanımlıdır. Bayinin carisine anapara yazılır, vade farkı bayi borcu sayılmaz.', 's'))));
  }
  async function ayarlar(alt) {
    alt = AYAR_ALT.some(([k]) => k === alt) ? alt : 'firma';
    const [, et] = AYAR_ALT.find(([k]) => k === alt);
    const ic = duzen({ aktif: 'ayar.' + alt, baslik: et, yol: [['Ayarlar', '#/ayarlar/firma'], [et]] });
    ic.append(kart(iskelet(4, 2)));
    const a = await api('/ayar'); AYAR = a;
    const mnav = h('nav', { class: 'sayfa-sekme ayar-m', 'aria-label': 'Ayarlar' }, AYAR_ALT.map(([k, e]) => h('a', { href: '#/ayarlar/' + k, class: k === alt ? 'on' : '' }, e)));
    const kaydet = async () => { await api('/ayar', a); bildir('Ayarlar kaydedildi'); };
    const I = (yol, el, tur) => { const [p1, p2] = yol.split('.'); const al = () => (tur === 'onay' ? el.checked : el.value); el.addEventListener(tur === 'onay' ? 'change' : 'input', () => { if (p2) a[p1][p2] = al(); else a[p1] = al(); }); return el; };
    const A = (yol, ek) => { const [p1, p2] = yol.split('.'); return I(yol, inp(p2 ? a[p1][p2] : a[p1], ek)); };
    const N = (yol, ek) => { const [p1, p2] = yol.split('.'); return I(yol, sayiInp(p2 ? a[p1][p2] : a[p1], ek)); };
    const T = (yol, et2, alt2) => { const [p1, p2] = yol.split('.'); const s = anahtar(p2 ? a[p1][p2] : a[p1], et2, alt2); I(yol, s.c, 'onay'); return s.el; };
    let icerik;
    if (alt === 'firma') icerik = [kart(kartBas('Firma', 'Bayi sitesinde, sipariş formunda ve SMS’lerde kullanılır'), kartIc(izgara(2, alan('Kısa ad', A('firma', { maxLength: 100 }), 'SMS’lerde {firma} yerine geçer.'), alan('Ticari unvan', A('unvan', { maxLength: 200 }), 'Sipariş formunun başlığında görünür.', true), alan('Telefon', A('telefon', { maxLength: 30 })), alan('E-posta', A('eposta', { type: 'email', maxLength: 120 })), alan('Vergi dairesi', A('vergi_dairesi', { maxLength: 60 }), null, true), alan('Vergi no', A('vergi_no', { maxLength: 20, inputMode: 'numeric' }), null, true)), h('div', { style: 'margin-top:14px' }, alan('Adres', I('adres', ta(a.adres, 2, { maxLength: 400 })), null, true)))),
      kart(kartBas('Bayi sitesi duyurusu', 'Bayi sitesinin üstünde şerit olarak görünür; boşsa gösterilmez'), kartIc(alan('Duyuru', A('duyuru', { maxLength: 300, placeholder: 'Ör. Yılbaşı siparişleri 27 Aralık’a kadar sevk edilir.' })))) ];
    else if (alt === 'siparis') {
      const co = h('div', { class: 'secim-k', style: 'grid-template-columns:repeat(2,minmax(0,1fr))', role: 'radiogroup', 'aria-label': 'Açık hesap onayı' });
      const cizCo = () => rc(co, [['elle', 'Ben onaylayayım', 'Açık hesap siparişleri “Onay bekliyor” düşer; risk uyarılarıyla onay kuyruğunda görünür.'], ['otomatik', 'Otomatik onay', 'Limit ve vade kontrolünden geçen sipariş doğrudan “Hazırlanıyor” olur.']].map(([k, e, s]) => h('label', { class: a.cari_onay === k ? 'on' : '' }, h('input', { type: 'radio', name: 'co', checked: a.cari_onay === k, onchange: () => { a.cari_onay = k; cizCo(); kirlet(); } }), h('span', null, h('b', null, e), h('small', null, s)))));
      cizCo();
      icerik = [kart(kartBas('Sipariş tutarı ve kargo'), kartIc(izgara(3, alan('En az sipariş tutarı', ekli(N('min_siparis', { min: 0 }), '₺', true), 'KDV dahil; 0: sınır yok.'), alan('Kargo ücreti', ekli(N('kargo.ucret', { min: 0 }), '₺', true), '0: kargo ücretsiz.'), alan('Ücretsiz kargo eşiği', ekli(N('kargo.esik', { min: 0 }), '₺', true), 'Bu tutar ve üstünde kargo alınmaz.')))),
        kart(kartBas('Dropshipping gönderim ücreti', 'Dropship yetkili bayilerde normal kargo yerine bu ücret alınır (KDV dahil)'), kartIc(izgara(2, alan('Müşteriye gönderim (bizim kargomuzla)', ekli(N('dropship_kargo_ucreti', { min: 0 }), '₺', true), 'Paketleme ve kargo; 0: ücretsiz.'), alan('Bayi etiketiyle gönderim', ekli(N('dropship_etiket_ucreti', { min: 0 }), '₺', true), 'Paketleme / hizmet ücreti; kargoyu bayi öder.')))),
        kart(kartBas('Açık hesap siparişleri'), kartIc(co)),
        kart(kartBas('Stok ve KDV'), kartIc(T('stok_engel', 'Stoktan fazla adetle sipariş verilemesin', 'Stok takibi yapılan seçeneklerde geçerlidir.'), h('div', { style: 'margin-top:16px;max-width:240px' }, alan('Yeni ürünlerde varsayılan KDV', ekli(N('kdv_varsayilan', { min: 0, max: 100 }), '%')))))];
    } else if (alt === 'odeme') {
      const HS = a.havale.hesaplar, hk = h('div');
      const ibanOk = (x) => /^TR\d{24}$/.test(String(x || '').replace(/\s/g, '').toUpperCase());
      const cizH = () => rc(hk, HS.length ? h('table', { class: 'ed-tablo' }, h('thead', null, h('tr', null, h('th', null, 'Banka'), h('th', null, 'Alıcı adı'), h('th', null, 'IBAN'), h('th'))), h('tbody', null, HS.map((x, i) => { const ib = inp(x.iban, { placeholder: 'TR00 0000 0000 0000 0000 0000 00', 'aria-label': 'IBAN', spellcheck: false }), ui = h('span', { class: 'hata-m', style: 'font-size:12px' }); const kon = () => rc(ui, x.iban && !ibanOk(x.iban) ? 'IBAN TR ile başlayıp 24 rakam içermeli' : ''); ib.oninput = () => { x.iban = ib.value; kon(); }; kon();
        return h('tr', null, h('td', null, inp(x.banka, { placeholder: 'Ör. Ziraat Bankası', 'aria-label': 'Banka', oninput: (e) => (x.banka = e.target.value) })), h('td', null, inp(x.alici, { placeholder: 'Hesap sahibi', 'aria-label': 'Alıcı', oninput: (e) => (x.alici = e.target.value) })), h('td', { style: 'width:40%' }, ib, ui), h('td', { class: 'dar' }, btn(null, 'sade kucuk ikon', () => { HS.splice(i, 1); cizH(); kirlet(); }, 'cop', { 'aria-label': 'Hesabı sil' }))); }))) : h('p', { class: 'solgun', style: 'margin:0 0 8px;font-size:13.5px' }, 'Banka hesabı yok. Havale siparişinde bayiye hesap bilgisi gösterilmez.'),
        h('div', { style: 'margin-top:10px' }, btn('Hesap ekle', 'kucuk', () => { HS.push({ banka: '', alici: a.unvan || a.firma, iban: '' }); cizH(); kirlet(); }, 'arti')));
      cizH();
      icerik = [kart(kartBas('Ödeme yöntemleri', 'Açık hesap, bayi kartındaki hesap tipine göre açılır'), kartIc(h('div', { style: 'display:flex;flex-direction:column;gap:16px' }, T('havale_acik', 'Havale / EFT ile sipariş', 'Sipariş “Ödeme bekleniyor” düşer; ödeme hesaba geçince onaylarsınız.')))),
        tahsilatKart(a),
        kart(kartBas('Banka hesapları', 'Havale siparişinde bayiye gösterilir'), kartIc(hk))];
    } else if (alt === 'sms') {
      const ornek = { firma: a.firma, bayi: 'Örnek Tarım', tutar: tl(12450.5).replace('₺', '') + ' TL (KDV dahil)', vade: tarih(Date.now() + 3 * 864e5), telefon: a.telefon || '' };
      const VAR = { gecikmis: '{firma}: Sayın {bayi}, cari hesabınızda vadesi geçmiş {tutar} borç bulunmaktadır. Ödemeniz için teşekkür ederiz. Bilgi: {telefon}', yaklasan: '{firma}: Sayın {bayi}, {vade} vadeli {tutar} ödemeniz yaklaşıyor. Bilgi: {telefon}' };
      const sablon = (k, et2) => { const t = ta(a.hatirlatma['sablon_' + k], 3, { maxLength: 400, placeholder: VAR[k] }), on = h('div', { style: 'font-size:13px;background:#f8fafc;border:1px solid var(--cizgi2);border-radius:10px;padding:10px 12px;margin-top:8px' }), say = h('span', { class: 'ip' });
        const gun = () => { const m = (t.value || VAR[k]).replace(/\{(\w+)\}/g, (_, x) => ornek[x] ?? '').replace(/\s*Bilgi:\s*$/, '').trim(); rc(on, h('div', { class: 'solgun', style: 'font-size:12px;margin-bottom:4px' }, 'Önizleme'), m); rc(say, m.length + ' karakter · ' + Math.max(1, Math.ceil(m.length / 155)) + ' SMS'); };
        t.oninput = () => { a.hatirlatma['sablon_' + k] = t.value; gun(); }; gun();
        const ekle = (v) => { const s = t.selectionStart ?? t.value.length; t.value = t.value.slice(0, s) + '{' + v + '}' + t.value.slice(t.selectionEnd ?? s); t.dispatchEvent(new Event('input', { bubbles: true })); t.focus(); };
        return h('div', { class: 'alan' }, h('label', { for: t.id = 'sb' + k }, et2), t, h('div', { class: 'satir-b', style: 'gap:4px' }, ['firma', 'bayi', 'tutar', 'vade', 'telefon'].map((v) => h('button', { type: 'button', class: 'etk', style: 'border:0;cursor:pointer', onclick: () => ekle(v) }, '{' + v + '}')), say), on); };
      const ss = h('input', { type: 'password', autocomplete: 'new-password', placeholder: a.sms.sifre_var ? 'Kayıtlı · değiştirmek için yazın' : 'NetGSM şifresi' }); ss.oninput = () => (a.sms.sifre = ss.value);
      icerik = [kart(kartBas('SMS hesabı (NetGSM)', a.sms.sifre_var && a.sms.kullanici && a.sms.baslik ? 'Bağlantı bilgileri kayıtlı' : 'Hatırlatma SMS’i için gerekli'), kartIc(izgara(3, alan('Kullanıcı kodu', A('sms.kullanici', { autocomplete: 'off', maxLength: 60 })), alan('Şifre', ss, 'Şifreli saklanır; ekranda gösterilmez.'), alan('Mesaj başlığı', A('sms.baslik', { maxLength: 20 }), 'NetGSM’de onaylı başlık.')))),
        kart(kartBas('Otomatik ödeme hatırlatması'), kartIc(h('div', { style: 'display:flex;flex-direction:column;gap:16px' }, T('hatirlatma.acik', 'Otomatik hatırlatma açık', 'Her sabah vadesi yaklaşan ve geçen bayiler taranır.'), T('hatirlatma.sms', 'SMS ile gönder')), h('div', { style: 'margin-top:16px' }, izgara(2, alan('Vadeye kaç gün kala', ekli(N('hatirlatma.once_gun', { min: 0, max: 30 }), 'gün'), 'Her vade için bir kez gönderilir.'), alan('Gecikmede tekrar aralığı', ekli(N('hatirlatma.tekrar_gun', { min: 1, max: 60 }), 'gün')))))),
        kart(kartBas('Mesaj şablonları', 'Boş bırakılırsa varsayılan metin kullanılır'), kartIc(h('div', { style: 'display:flex;flex-direction:column;gap:18px' }, sablon('gecikmis', 'Vadesi geçmiş borç'), sablon('yaklasan', 'Vadesi yaklaşan borç'))))];
    } else if (alt === 'yonetici') {
      const Y = (await api('/yoneticiler')).yoneticiler, sahip = BEN.rol === 'sahip';
      const yy = { ad: inp(''), e: h('input', { type: 'email' }), s: h('input', { type: 'text', autocomplete: 'new-password', spellcheck: false }) };
      icerik = [kart(kartBas('Yöneticiler', Y.length + ' kişi'), tablo(['Ad', 'E-posta', 'Rol', 'Durum', ''], Y.map((y) => h('tr', null, td(h('span', { class: 'kalin' }, y.ad || '—'), 'bas-h'), td(y.eposta, null, 'E-posta'), td(y.rol === 'sahip' ? rozet('Sistem sahibi', 'mavi', 1) : 'Yönetici', null, 'Rol'), td(y.aktif ? rozet('Aktif', 'yesil') : rozet('Pasif', ''), null, 'Durum'),
          td(sahip && y.rol !== 'sahip' && y.id !== BEN.id ? onayBtn(y.aktif ? 'Pasif yap' : 'Aktif yap', 'Tekrar tıklayın', 'kucuk', async () => { await api('/yonetici', { id: y.id, ad: y.ad, eposta: y.eposta, aktif: !y.aktif }); bildir('Yönetici güncellendi'); ayarlar('yonetici'); }) : y.id === BEN.id ? h('a', { class: 'bag', href: '#/ayarlar/ben' }, 'Bilgilerim') : null, 'sag dar'))), null, { yigin: true })),
        sahip ? kart(kartBas('Yönetici ekle', 'Yeni yönetici bayileri, siparişleri ve ayarları yönetebilir'), kartIc(izgara(3, alan('Ad soyad', yy.ad), alan('E-posta', yy.e), alan('İlk şifre', yy.s, 'En az 8 karakter; harf ve rakam.')), h('div', { style: 'margin-top:14px' }, islemBtn('Yöneticiyi ekle', 'ana', async () => { await api('/yonetici', { ad: yy.ad.value, eposta: yy.e.value, sifre: yy.s.value }); bildir('Yönetici eklendi'); ayarlar('yonetici'); }, 'arti')))) : notK('Yönetici eklemeyi yalnız sistem sahibi yapabilir.', '')];
    } else if (alt === 'ben') {
      const bb = { ad: inp(BEN.ad || '', { autocomplete: 'name' }), e: h('input', { type: 'email', value: BEN.eposta || '', autocomplete: 'username' }), s: h('input', { type: 'password', autocomplete: 'new-password', placeholder: 'Değiştirmek için yazın' }), s2: h('input', { type: 'password', autocomplete: 'new-password', placeholder: 'Yeni şifre tekrar' }) };
      icerik = [kart(kartBas('Bilgilerim', BEN.rol === 'sahip' ? 'Sistem sahibi' : 'Yönetici'), kartIc(izgara(2, alan('Ad soyad', bb.ad), alan('Giriş e-postası', bb.e)))),
        kart(kartBas('Şifre değiştir', 'Şifre değişince tüm oturumlar kapanır; yeniden giriş yaparsınız'), kartIc(izgara(2, alan('Yeni şifre', bb.s, 'En az 8 karakter; harf ve rakam.'), alan('Yeni şifre (tekrar)', bb.s2)))),
        h('div', { class: 'kaydet-cubuk' }, h('span', { class: 'durum' }, ''), h('div', { class: 'sag' }, islemBtn('Bilgilerimi kaydet', 'ana', async () => { if (bb.s.value && bb.s.value !== bb.s2.value) throw new Error('Yeni şifreler aynı değil.'); await api('/yonetici', { id: BEN.id, ad: bb.ad.value, eposta: bb.e.value, sifre: bb.s.value || undefined }); bildir(bb.s.value ? 'Şifre değişti; yeniden giriş yapın' : 'Bilgileriniz kaydedildi'); try { await benAl(); ayarlar('ben'); } catch (e) { /* oturum kapandıysa giriş ekranı açılır */ } }, 'tamam')))];
    }
    const duzenlenir = !['yonetici', 'ben'].includes(alt);
    rc(ic, mnav, izle(h('div', { class: 'ayar-ic' }, icerik)), duzenlenir ? kaydetCubuk('Kaydet', kaydet) : null);
  }

  // ---------------------------------------------------------------- kategoriler
  async function kategorilerSayfa() {
    const ic = duzen({ aktif: 'urun.kategori', baslik: 'Kategoriler ve iskonto', alt: 'Bayi kataloğundaki üst kategoriler: sıra, görünürlük ve varsayılan bayi iskontosu', yol: [['Ürünler', '#/urunler'], ['Kategoriler']], sag: btn('Bayilere toplu iskonto', 'ana', () => topluIskonto(K), 'katman') });
    ic.append(kart(iskelet(8, 5)));
    const K = (await kategorileriAl(true)).map((k) => ({ ...k, iskonto: k.iskonto == null ? '' : k.iskonto }));
    const govde = h('div');
    const tasi = (i, d) => { const j = i + d; if (j < 0 || j >= K.length) return; [K[i], K[j]] = [K[j], K[i]]; ciz(); kirlet(); };
    function ciz() {
      rc(govde, h('div', { class: 'tablo-sar' }, h('table', { class: 'tablo kat-t' }, h('thead', null, h('tr', null, h('th', { class: 'dar' }, 'Sıra'), h('th', null, 'Kategori'), h('th', { class: 'sag' }, 'Ürün'), h('th', null, 'Bayilere görünür'), h('th', { class: 'sag' }, 'Varsayılan iskonto'), h('th', null, 'Görsel'))),
        h('tbody', null, K.map((k, i) => { const g = anahtar(k.gorunur, ''); g.c.setAttribute('aria-label', k.ad + ' görünür'); g.c.onchange = () => { k.gorunur = g.c.checked; kirlet(); ciz(); };
          const isk = sayiInp(k.iskonto, { min: 0, max: 100, placeholder: 'Yok', 'aria-label': k.ad + ' varsayılan iskonto', style: 'width:90px;text-align:right' }); isk.oninput = () => { k.iskonto = isk.value; kirlet(); };
          const gr = inp(k.gorsel || '', { placeholder: 'https://… ya da ikas kodu', 'aria-label': k.ad + ' görseli', style: 'min-width:200px' }); gr.oninput = () => { k.gorsel = gr.value.trim(); kirlet(); };
          return h('tr', { class: k.gorunur ? '' : 'soluk-s' }, h('td', { class: 'dar' }, h('div', { class: 'satir-b', style: 'gap:2px;flex-wrap:nowrap' }, h('b', { style: 'width:22px;text-align:right' }, i + 1), btn(null, 'sade kucuk ikon', () => tasi(i, -1), 'yukari', { 'aria-label': 'Yukarı taşı', disabled: i === 0 }), btn(null, 'sade kucuk ikon', () => tasi(i, 1), 'asagi', { 'aria-label': 'Aşağı taşı', disabled: i === K.length - 1 }))),
            h('td', null, h('div', { class: 'urun-h' }, kucukGorsel(k.gorsel), h('div', null, h('b', null, k.ad), h('small', null, h('a', { class: 'bag', href: '#/urunler?kat=' + encodeURIComponent(k.ad) }, 'Ürünleri gör'))))),
            h('td', { class: 'sag' }, sayiF(k.urun), h('span', { class: 'alt-s' }, sayiF(k.aktif_urun) + ' satışta')), h('td', null, g.el, !k.gorunur ? h('span', { class: 'alt-s' }, 'Ürünleri bayi kataloğunda görünmez') : null), h('td', { class: 'sag' }, ekli(isk, '%')), h('td', null, gr)); })))));
    }
    ciz();
    rc(ic, notK('Varsayılan iskonto, bayi ya da grubunda bu kategori ya da marka için oran yazılmamışsa uygulanır ve bayinin genel iskontosunun önüne geçer. Öncelik: ürüne özel fiyat › bayi kategori › grup kategori › bayi marka › grup marka › kategori varsayılanı › genel. Kademe iskontosu bunun üstüne eklenir.', ''),
      izle(kart(kartBas('Üst kategoriler', K.length + ' kategori · ' + K.filter((k) => !k.gorunur).length + ' gizli'), govde)),
      kaydetCubuk('Kaydet', async () => { await api('/kategoriler', { kategoriler: K }); KATS = null; bildir('Kategoriler kaydedildi'); kategorilerSayfa(); }));
  }
  async function topluIskonto(K) {
    const [BL, G] = await Promise.all([api('/bayiler'), api('/gruplar')]), B = BL.bayiler, secB = new Set();
    const O = {}, hedef = { tip: 'bayi', grup: '' };
    const oranlar = h('div', null, K.map((k) => { const e = sayiInp('', { min: 0, max: 100, placeholder: 'Değiştirme', 'aria-label': k.ad, style: 'text-align:right' }); const kal = kutuOnay(false, 'Kaldır'); e.oninput = () => { if (e.value === '') delete O[k.ad]; else O[k.ad] = e.value; }; kal.c.onchange = () => { if (kal.c.checked) { O[k.ad] = ''; e.value = ''; e.disabled = true; } else { delete O[k.ad]; e.disabled = false; } };
      return h('div', { class: 'satir-b', style: 'justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--cizgi2);flex-wrap:nowrap' }, h('span', { style: 'flex:1' }, k.ad), h('div', { style: 'width:120px' }, ekli(e, '%')), kal.el); }));
    const bk = h('div');
    const cizB = () => rc(bk, hedef.tip === 'grup' ? alan('Grup', sec(hedef.grup, [['', 'Grup seçin'], ...G.gruplar.map((g) => [g.id, g.ad])], { onchange: (e) => (hedef.grup = e.target.value) })) : hedef.tip === 'tum' ? notK(B.length + ' bayinin tamamına uygulanır.', 's') : [secici({ yer: 'Bayi ara ve ekle', ara: (t) => B.filter((b) => !secB.has(b.id) && (!t || trK(b.firma + ' ' + b.il).includes(trK(t)))).map((b) => ({ ad: b.firma, alt: [b.il, b.grup_ad].filter(Boolean).join(' · '), deger: b.id })), sec: (id) => { secB.add(id); cizB(); } }),
      h('div', { class: 'satir-b', style: 'margin-top:8px' }, [...secB].map((id) => h('span', { class: 'etk' }, (B.find((b) => b.id === id) || {}).firma, ' ', h('button', { type: 'button', class: 'etk-x', 'aria-label': 'Çıkar', onclick: () => { secB.delete(id); cizB(); } }, '×'))), secB.size ? null : h('span', { class: 'solgun', style: 'font-size:13px' }, 'Henüz bayi seçilmedi'))]);
    const tipS = sec('bayi', [['bayi', 'Seçtiğim bayiler'], ['grup', 'Bir grup'], ['tum', 'Tüm bayiler']], { onchange: (e) => { hedef.tip = e.target.value; cizB(); } });
    cizB(); let kap;
    kap = cekmece('Kategoriye göre toplu iskonto', [notK('Yalnız oran yazdığınız ya da “Kaldır” işaretlediğiniz kategoriler değişir; diğerleri olduğu gibi kalır.', ''), alan('Uygulanacak yer', tipS), bk, h('div', { class: 'alt-bas' }, 'Kategori oranları'), oranlar],
      [onayBtn('Uygula', 'Uygulansın mı? Tekrar tıklayın', 'ana', async () => { if (!Object.keys(O).length) throw new Error('En az bir kategori için oran yazın.'); const r = await api('/iskonto/toplu', { oranlar: O, ...(hedef.tip === 'grup' ? { grup: hedef.grup } : hedef.tip === 'tum' ? { tum: true } : { bayiler: [...secB] }) }); bildir(hedef.tip === 'grup' ? 'Gruba uygulandı' : r.n + ' bayiye uygulandı'); kap(); }, 'tamam'), btn('Vazgeç', 'sade', () => kap())]);
  }

  // ---------------------------------------------------------------- tedarikçiler
  async function tedarikcilerSayfa() {
    const ic = duzen({ aktif: 'ted.liste', baslik: 'Tedarikçiler', alt: 'Dropshipping yaptığımız depolar: ürünleri müşteriye doğrudan onlar gönderir', yol: [['Tedarikçiler']], sag: bagA('Yeni tedarikçi', '#/tedarikci/yeni', 'ana', 'arti') });
    ic.append(kart(iskelet(5, 6)));
    const T = await tedarikcileriAl(true);
    rc(ic, kart(kartBas('Tedarikçi listesi', T.length + ' tedarikçi', h('a', { class: 'bag', href: '/tedarikci', target: '_blank', rel: 'noopener' }, 'Tedarikçi giriş sayfası')),
      tablo(['Tedarikçi', 'İletişim', ['Ürün', 'sag'], ['Açık iş', 'sag'], ['Ödenecek', 'sag'], 'Durum', 'Son giriş'], T.map((t) => h('tr', { class: 'tik', onclick: () => (location.hash = '#/tedarikci/' + t.id) },
        td([h('span', { class: 'kalin' }, t.ad), t.il ? h('span', { class: 'alt-s' }, [t.ilce, t.il].filter(Boolean).join(' / ')) : null], 'bas-h'), td([t.yetkili || '—', h('span', { class: 'alt-s' }, [t.tel, t.eposta].filter(Boolean).join(' · '))], null, 'İletişim'),
        td(sayiF(t.urun), 'sag', 'Ürün'), td(t.acik ? h('b', null, sayiF(t.acik)) : h('span', { class: 'solgun' }, '0'), 'sag', 'Açık iş'), td(tl(t.cari.bakiye), 'sag kalin', 'Ödenecek'), td(t.aktif ? rozet('Aktif', 'yesil') : rozet('Pasif', ''), null, 'Durum'), td(once(t.son_giris), 'solgun', 'Son giriş'))),
        bos('Henüz tedarikçi yok', 'Dropshipping yaptığınız depoyu ekleyin; ürünlerini atayın, siparişler doğrudan onun paneline düşsün.', bagA('Yeni tedarikçi', '#/tedarikci/yeni', 'ana', 'arti'), 'depo'), { yigin: true })));
  }
  function tedForm(t, yeni) {
    const F = { id: t.id || null, ad: t.ad || '', yetkili: t.yetkili || '', eposta: t.eposta || '', tel: t.tel || '', vergi_no: t.vergi_no || '', notlar: t.notlar || '', aktif: t.aktif !== false, il: t.il || '', ilce: t.ilce || '', mahalle: t.mahalle || '', adres: t.adres || '', sifre: '' };
    const I = (k, ek) => { const e = inp(F[k], ek); e.oninput = () => (F[k] = e.value); return e; };
    const s = h('input', { type: 'text', autocomplete: 'new-password', placeholder: yeni ? 'İlk şifre' : 'Değiştirmek için yazın', spellcheck: false }); s.oninput = () => (F.sifre = s.value);
    const uret = () => { const a = 'abcdefghjkmnpqrstuvwxyz', r = crypto.getRandomValues(new Uint32Array(10)); let x = ''; for (let i = 0; i < 10; i++) x += i < 7 ? a[r[i] % a.length] : String(r[i] % 10); s.value = F.sifre = x; kirlet(); };
    const ak = anahtar(F.aktif, 'Tedarikçi aktif', 'Pasif tedarikçi giriş yapamaz.'); ak.c.onchange = () => { F.aktif = ak.c.checked; kirlet(); };
    const el = izle(h('div', { class: 'duz-ic' }, kart(kartBas('Tedarikçi bilgileri'), kartIc(izgara(2, alan('Firma adı', I('ad', { maxLength: 140 })), alan('Yetkili kişi', I('yetkili')), alan('E-posta', (() => { const e = h('input', { type: 'email', value: F.eposta }); e.oninput = () => (F.eposta = e.value); return e; })(), 'Tedarikçi bununla giriş yapar.'), alan('Telefon', I('tel', { type: 'tel' })), alan('Vergi no', I('vergi_no', { inputMode: 'numeric' }), null, true)),
      h('div', { style: 'margin-top:16px' }, h('div', { class: 'alt-bas' }, 'Depo adresi'), adresSec(F, { degisti: kirlet })), h('div', { style: 'margin-top:14px' }, alan('İç not', (() => { const e = ta(F.notlar, 3, { placeholder: 'Yalnız yöneticiler görür' }); e.oninput = () => (F.notlar = e.value); return e; })(), null, true)))),
      kart(kartBas('Giriş', yeni ? 'Giriş bilgilerini tedarikçiye siz iletin' : t.son_giris ? 'Son giriş: ' + tarih(t.son_giris, 1) : 'Henüz giriş yapmadı'), kartIc(h('div', { class: 'alan', style: 'max-width:420px' }, h('label', { for: s.id = 'ts' + ++alanNo }, yeni ? 'İlk şifre' : 'Yeni şifre'), h('div', { class: 'satir-b', style: 'flex-wrap:nowrap' }, s, btn('Oluştur', '', uret)), h('span', { class: 'ip' }, 'En az 8 karakter; harf ve rakam içermeli.')), h('div', { style: 'margin-top:16px' }, ak.el)))));
    return { F, el };
  }
  const TSEKME = [['ozet', 'Özet'], ['urun', 'Ürünler ve alış fiyatı'], ['siparis', 'Siparişler'], ['cari', 'Ödemeler'], ['bilgi', 'Bilgiler ve giriş']];
  async function tedarikciSayfa(id, sekme) {
    if (id === 'yeni') {
      const ic = duzen({ aktif: 'ted.yeni', baslik: 'Yeni tedarikçi', yol: [['Tedarikçiler', '#/tedarikciler'], ['Yeni tedarikçi']] }); const { F, el } = tedForm({}, true);
      rc(ic, el, kaydetCubuk('Tedarikçiyi oluştur', async () => { const r = await api('/tedarikci', F); TED_LISTE = null; bildir('Tedarikçi oluşturuldu'); location.hash = '#/tedarikci/' + r.id + '/urun'; }, bagA('Vazgeç', '#/tedarikciler', 'sade'))); return;
    }
    sekme = TSEKME.some(([k]) => k === sekme) ? sekme : 'ozet';
    const ic0 = duzen({ aktif: 'ted.liste', baslik: 'Tedarikçi', yol: [['Tedarikçiler', '#/tedarikciler'], ['…']] }); ic0.append(kart(iskelet(5, 4)));
    const [d, U] = await Promise.all([api('/tedarikci/' + id), urunleriAl(true)]), t = d.tedarikci;
    const odeme = () => tedOdemeCekmece(t, d.cari, () => tedarikciSayfa(id, 'cari'));
    const ic = duzen({ aktif: 'ted.liste', baslik: t.ad, yol: [['Tedarikçiler', '#/tedarikciler'], [t.ad]], kaydir: true, sag: [btn('Ödeme kaydet', 'ana', odeme, 'tl')] });
    const kpi = (et, v, alt, ek) => h('div', { class: 'kpi ' + (ek || '') }, h('em', null, et), h('strong', null, v), alt ? h('small', null, alt) : null);
    const acik = d.siparisler.filter((x) => ['yeni', 'hazirlaniyor', 'sorun'].includes(x.durum));
    const ust = h('div', { style: 'margin-bottom:16px' }, h('div', { class: 'satir-b', style: 'margin-bottom:12px' }, t.aktif ? rozet('Aktif', 'yesil') : rozet('Pasif', ''), h('span', { class: 'solgun', style: 'font-size:13px' }, [t.yetkili, t.tel, t.eposta].filter(Boolean).join(' · '))),
      kart(h('div', { class: 'kpi-serit', style: '--n:4' }, kpi('Ödenecek bakiye', tl(d.cari.bakiye), 'KDV dahil alış'), kpi('Toplam gönderim', tl(d.cari.borc), 'Ödenen ' + tl(d.cari.odenen)), kpi('Açık iş', sayiF(acik.length), acik.filter((x) => x.durum === 'sorun').length + ' sorunlu', acik.some((x) => x.durum === 'sorun') ? 'kotu' : ''), kpi('Atanmış ürün', sayiF(d.urunler.length), h('a', { class: 'bag', href: '#/tedarikci/' + id + '/urun' }, 'Ürünler')))),
      h('nav', { class: 'sayfa-sekme', 'aria-label': 'Tedarikçi bölümleri' }, TSEKME.map(([k, et]) => h('a', { href: '#/tedarikci/' + id + '/' + k, class: k === sekme ? 'on' : '' }, et))));
    let govde;
    const tsTablo = (L) => tablo(['Alt sipariş', 'Ana sipariş', ['Adet', 'sag'], ['Alış (KDV dahil)', 'sag'], 'Durum'], L.map((x) => h('tr', { class: 'tik', onclick: () => (location.hash = '#/siparis/' + x.sid) }, td([h('span', { class: 'kalin' }, x.id), h('span', { class: 'alt-s' }, tarih(x.t, 1))], 'bas-h'), td(x.siparis_no, null, 'Sipariş'), td(sayiF(x.adet), 'sag', 'Adet'), td(x.toplam_alis_kdvli != null ? kdvD(x.toplam_alis_kdvli, x.toplam_alis, 1) : tl(x.toplam_alis), 'sag', 'Alış'), td(tsRozet(x.durum), null, 'Durum'))), bos('Alt sipariş yok', 'Bu tedarikçinin ürünlerinden sipariş onaylanınca burada görünür.', null, 'depo'), { yigin: true });
    if (sekme === 'ozet') govde = h('div', { class: 'duzen' }, h('div', null, kart(kartBas('Açık işler', acik.length + ' alt sipariş'), tsTablo(acik)), kart(kartBas('Son alt siparişler', null, h('a', { class: 'bag', href: '#/tedarikci/' + id + '/siparis' }, 'Tümü')), tsTablo(d.siparisler.slice(0, 8)))),
      h('div', null, kart(kartBas('Bilgiler', null, h('a', { class: 'bag', href: '#/tedarikci/' + id + '/bilgi' }, 'Düzenle')), kartIc(bl([['Yetkili', t.yetkili], ['Telefon', t.tel], ['E-posta', t.eposta], ['Vergi no', t.vergi_no], ['Depo', [t.adres, [t.mahalle, t.ilce, t.il].filter(Boolean).join(', ')].filter(Boolean).join(' · ')], ['Son giriş', once(t.son_giris)]]))), t.notlar ? kart(kartBas('İç not'), kartIc(h('div', { style: 'white-space:pre-wrap;font-size:13.5px' }, t.notlar))) : null));
    else if (sekme === 'siparis') govde = kart(kartBas('Alt siparişler', d.siparisler.length + ' kayıt'), tsTablo(d.siparisler));
    else if (sekme === 'cari') govde = tedCari(t, d, () => tedarikciSayfa(id, 'cari'));
    else if (sekme === 'bilgi') { const { F, el } = tedForm(t, false); govde = [el, kaydetCubuk('Kaydet', async () => { await api('/tedarikci', F); TED_LISTE = null; bildir('Tedarikçi kaydedildi'); tedarikciSayfa(id, 'bilgi'); })]; }
    else govde = tedUrunler(t, d, U, () => tedarikciSayfa(id, 'urun'));
    rc(ic, ust, govde);
  }
  function tedUrunler(t, d, U, yenile) {
    const A = {}, AK = {}, atanan = new Set(d.urunler.map((u) => u.id)), ekle = new Set(), cikar = new Set();
    const kats = [...new Set(U.map((u) => u.kategori || 'Diğer'))].sort(trS), markalar = [...new Set(U.map((u) => u.marka).filter(Boolean))].sort(trS);
    const L = h('div');
    const cizL = () => { const G = U.filter((u) => (atanan.has(u.id) || ekle.has(u.id)) && !cikar.has(u.id));
      rc(L, G.length ? h('div', { class: 'tablo-sar uzun' }, h('table', { class: 'tablo ted-u' }, h('thead', null, h('tr', null, h('th', null, 'Ürün / seçenek'), h('th', { class: 'sag' }, 'Bayi liste (KDV dahil)'), h('th', { class: 'sag' }, 'Alış (KDV hariç)'), h('th', { class: 'sag' }, 'Alış KDV'), h('th', { class: 'sag' }, 'Alış (KDV dahil)'), h('th'))),
        h('tbody', null, G.flatMap((u) => (u.varyantlar || []).map((v, j) => { const kd = sayiInp(AK[v.sku] ?? v.alis_kdv ?? '', { min: 0, max: 100, placeholder: String(u.kdv ?? 20), style: 'width:70px;text-align:right', 'aria-label': 'Alış KDV' }), al = sayiInp(A[v.sku] ?? v.alis ?? '', { min: 0, placeholder: '0,00', style: 'width:110px;text-align:right', 'aria-label': 'Alış fiyatı KDV hariç' }), dh = h('span', { class: 'kalin' }), mr = h('span', { class: 'alt-s' });
          const g = () => { const a = +al.value, k = kd.value === '' ? +(u.kdv ?? 20) : +kd.value; rc(dh, a > 0 ? tl(a * (1 + k / 100)) : '—'); rc(mr, a > 0 && +v.liste > 0 ? 'Bayi listesine göre %' + Math.round((1 - (a * (1 + k / 100)) / v.liste) * 1000) / 10 + ' altında' : ''); };
          al.oninput = () => { A[v.sku] = al.value; g(); kirlet(); }; kd.oninput = () => { AK[v.sku] = kd.value; g(); kirlet(); }; g();
          return h('tr', null, h('td', null, j === 0 ? h('b', { class: 'kalin' }, u.ad) : null, h('span', { class: 'alt-s' }, (v.ad || 'Standart') + ' · ' + v.sku)), h('td', { class: 'sag' }, kdvD(v.liste, haric(v.liste, u.kdv ?? 20))), h('td', { class: 'sag' }, al), h('td', { class: 'sag' }, ekli(kd, '%')), h('td', { class: 'sag' }, dh, mr), h('td', { class: 'dar' }, j === 0 ? btn(null, 'sade kucuk ikon', () => { if (ekle.has(u.id)) ekle.delete(u.id); else cikar.add(u.id); cizL(); kirlet(); }, 'cop', { 'aria-label': 'Tedarikçiden çıkar' }) : null)); }))))) : bos('Atanmış ürün yok', 'Ürün arayıp ekleyin ya da kategori/marka ile toplu atayın.', null, 'kutu')); };
    cizL();
    const ara = secici({ yer: 'Ürün ara ve tedarikçiye ekle', ara: (q) => U.filter((u) => !atanan.has(u.id) && !ekle.has(u.id) && (!q || trK(u.ad + ' ' + u.marka + ' ' + (u.varyantlar || []).map((v) => v.sku).join(' ')).includes(trK(q)))).slice(0, 30).map((u) => ({ ad: u.ad, alt: [u.marka, u.kategori, u.tedarikci_id ? 'başka tedarikçide' : null].filter(Boolean).join(' · '), img: gorselListe(u)[0] || '', deger: u.id })), sec: (id) => { cikar.delete(id); ekle.add(id); cizL(); kirlet(); } });
    const tk = sec('', [['', 'Kategori seçin'], ...kats.map((k) => [k, k])], { 'aria-label': 'Kategori', style: 'width:auto;min-width:220px;flex:1 1 220px' }), tm = sec('', [['', 'Marka: tümü'], ...markalar.map((k) => [k, k])], { 'aria-label': 'Marka', style: 'width:auto;min-width:180px;flex:1 1 180px' });
    const kaydet = async () => { if (ekle.size) await api('/urunler/tedarikci', { tedarikci_id: t.id, ids: [...ekle] }); if (cikar.size) await api('/urunler/tedarikci', { tedarikci_id: '', ids: [...cikar] }); if (Object.keys(A).length || Object.keys(AK).length) await api('/urunler/tedarikci', { tedarikci_id: t.id, alis: A, alis_kdv: AK }); URUNLER = null; bildir('Ürünler ve alış fiyatları kaydedildi'); yenile(); };
    return [notK('Alış fiyatını KDV hariç ve KDV oranıyla girin; tablo KDV dahil tutarı gösterir. Tedarikçi yalnız kendi alış fiyatlarını görür; bayi fiyatı, iskonto ve satış tutarı ona gösterilmez. Alış fiyatı bayilere hiçbir yerde gitmez.', ''),
      kart(kartBas('Toplu ata', 'Bir kategorideki (isteğe bağlı markayla) bütün ürünleri bu tedarikçiye verin'), kartIc(h('div', { class: 'satir-b' }, tk, tm, onayBtn('Toplu ata', 'Atansın mı? Tekrar tıklayın', 'kucuk', async () => { if (!tk.value && !tm.value) throw new Error('Kategori ya da marka seçin.'); const r = await api('/urunler/tedarikci', { tedarikci_id: t.id, kategori: tk.value, marka: tm.value }); URUNLER = null; bildir(r.n + ' ürün atandı'); yenile(); }, 'katman')))),
      izle(kart(kartBas('Atanmış ürünler', d.urunler.length + ' ürün'), kartIc(ara), L)), kaydetCubuk('Kaydet', kaydet)];
  }
  function tedCari(t, d, yenile) {
    const H = d.hareketler;
    return kart(kartBas('Tedarikçi ödemeleri', 'Gönderilen alt siparişler borç (KDV dahil alış), yapılan ödemeler alacak yazılır', btn('Ödeme kaydet', 'kucuk ana', () => tedOdemeCekmece(t, d.cari, yenile), 'tl')),
      tablo(['Tarih', 'Açıklama', ['Borç (ödenecek)', 'sag'], ['Ödenen', 'sag'], ['Bakiye', 'sag'], ''], H.map((x) => h('tr', null, td(tarih(x.t, 1), null, 'Tarih'), td([x.aciklama || x.tur, x.kim ? h('span', { class: 'alt-s' }, x.kim) : null], 'bas-h'), td(x.borc ? tl(x.borc) : '', 'sag borc', 'Borç'), td(x.alacak ? tl(x.alacak) : '', 'sag alacak', 'Ödenen'), td(tl(x.bakiye), 'sag kalin', 'Bakiye'),
        td(!x.ref ? onayBtn(null, 'Sil?', 'sade kucuk', async () => { await api('/tedarikci/' + t.id + '/hareket/' + x.id, null, 'DELETE'); bildir('Hareket silindi'); yenile(); }, 'cop') : null, 'dar'))), bos('Hareket yok', 'Tedarikçi bir alt siparişi kargoya verince alış tutarı buraya borç olarak yazılır.', null, 'cuzdan'),
        { yigin: true, alt: h('tr', null, h('td', { colSpan: 2 }, 'Toplam'), h('td', { class: 'sag' }, tl(d.cari.borc)), h('td', { class: 'sag' }, tl(d.cari.odenen)), h('td', { class: 'sag' }, tl(d.cari.bakiye)), h('td')) }));
  }
  function tedOdemeCekmece(t, cari, sonra) {
    const tur = sec('odeme', { odeme: 'Ödeme (tedarikçiye ödedik)', duzeltme: 'Düzeltme' }), yon = sec('alacak', { alacak: 'Bakiyeyi azalt', borc: 'Bakiyeyi artır' }), tut = sayiInp('', { min: 0, placeholder: '0,00' }), ac = inp('', { placeholder: 'Ör. Havale, Ziraat 12.01' });
    const yA = alan('Yön', yon); yA.hidden = true; tur.onchange = () => (yA.hidden = tur.value !== 'duzeltme');
    let kap; kap = cekmece('Tedarikçi ödemesi · ' + t.ad, [h('div', { class: 'solgun', style: 'font-size:13px' }, 'Ödenecek bakiye ', h('b', null, tl(cari.bakiye))), alan('Tür', tur), yA, alan('Tutar (KDV dahil)', ekli(tut, '₺', true)), alan('Açıklama', ac)],
      [islemBtn('Kaydet', 'ana', async () => { await api('/tedarikci/' + t.id + '/odeme', { tutar: tut.value, tur: tur.value, yon: yon.value, aciklama: ac.value }); bildir('Kaydedildi'); kap(); sonra(); }, 'tamam'), btn('Vazgeç', 'sade', () => kap())]);
  }
  const TF = { durum: '', ted: '', q: '' };
  async function tsiparislerSayfa(q) {
    Object.assign(TF, { durum: '', ted: '', q: '' }); urlOku(q, TF, ['durum', 'ted', 'q']);
    const ic = duzen({ aktif: 'ted.siparis', baslik: 'Tedarikçi siparişleri', alt: 'Tedarikçilere düşen alt siparişler ve durumları', yol: [['Tedarikçiler', '#/tedarikciler'], ['Siparişler']] });
    ic.append(kart(iskelet(8, 6)));
    const [L, T] = await Promise.all([api('/tsiparisler').then((d) => d.siparisler), tedarikcileriAl(true)]);
    const govde = h('div'), ara = h('input', { type: 'search', placeholder: 'Alt sipariş ya da sipariş no', value: TF.q, 'aria-label': 'Ara' });
    const tS = sec(TF.ted, [['', 'Tedarikçi: tümü'], ...T.map((t) => [t.id, t.ad])], { 'aria-label': 'Tedarikçi' });
    function ciz() { urlYaz('/tsiparisler', TF, ['durum', 'ted', 'q']);
      const F = L.filter((x) => (!TF.durum || x.durum === TF.durum) && (!TF.ted || x.tedarikci_id === TF.ted) && (!TF.q || trK(x.id + ' ' + x.siparis_no).includes(trK(TF.q))));
      rc(govde, h('nav', { class: 'sekmeler', 'aria-label': 'Durum' }, [['', 'Tümü'], ...Object.entries(TSDURUM)].map(([k, et]) => h('a', { href: '#', class: k === TF.durum ? 'on' : '', onclick: (e) => { e.preventDefault(); TF.durum = k; ciz(); } }, et, h('span', { class: 'n' }, L.filter((x) => (!k || x.durum === k) && (!TF.ted || x.tedarikci_id === TF.ted)).length)))),
        h('div', { class: 'filtre' }, h('div', { class: 'ara' }, ik('ara'), ara), tS),
        tablo(['Alt sipariş', 'Tedarikçi', 'Ana sipariş', ['Adet', 'sag'], ['Alış (KDV dahil)', 'sag'], 'Durum'], F.slice(0, 500).map((x) => h('tr', { class: 'tik', onclick: () => (location.hash = '#/siparis/' + x.sid) }, td([h('span', { class: 'kalin' }, x.id), h('span', { class: 'alt-s' }, tarih(x.t, 1))], 'bas-h'), td(h('a', { class: 'kalin', href: '#/tedarikci/' + x.tedarikci_id }, x.tedarikci_ad || '—'), null, 'Tedarikçi'), td(x.siparis_no, null, 'Sipariş'), td(sayiF(x.adet), 'sag', 'Adet'), td(x.toplam_alis_kdvli != null ? kdvD(x.toplam_alis_kdvli, x.toplam_alis, 1) : tl(x.toplam_alis), 'sag', 'Alış'), td(tsRozet(x.durum), null, 'Durum'))),
          bos('Alt sipariş yok', 'Tedarikçisi tanımlı ürün içeren sipariş onaylanınca (ya da ödemesi alınınca) burada açılır.', null, 'depo'), { yigin: true, uzun: true })); }
    let z; ara.oninput = () => { clearTimeout(z); z = setTimeout(() => { TF.q = ara.value.trim(); ciz(); }, 150); }; tS.onchange = () => { TF.ted = tS.value; ciz(); };
    rc(ic, kart(govde)); ciz();
  }
  async function tedOdemeleriSayfa() {
    const ic = duzen({ aktif: 'ted.odeme', baslik: 'Tedarikçi ödemeleri', alt: 'Tedarikçilere ödenecek tutarlar (gönderilen alt siparişlerin KDV dahil alış toplamı)', yol: [['Tedarikçiler', '#/tedarikciler'], ['Ödemeler']] });
    ic.append(kart(iskelet(4, 5)));
    const T = await tedarikcileriAl(true), top = T.reduce((a, t) => a + Math.max(0, t.cari.bakiye), 0);
    const kpi = (et, v, alt) => h('div', { class: 'kpi' }, h('em', null, et), h('strong', null, v), alt ? h('small', null, alt) : null);
    rc(ic, kart(h('div', { class: 'kpi-serit', style: '--n:3' }, kpi('Toplam ödenecek', tl(top), T.filter((t) => t.cari.bakiye > 0).length + ' tedarikçiye'), kpi('Toplam gönderim', tl(T.reduce((a, t) => a + t.cari.borc, 0))), kpi('Toplam ödenen', tl(T.reduce((a, t) => a + t.cari.odenen, 0))))),
      kart(kartBas('Tedarikçi bakiyeleri'), tablo(['Tedarikçi', ['Gönderim (borç)', 'sag'], ['Ödenen', 'sag'], ['Ödenecek', 'sag'], ''], T.map((t) => h('tr', null, td(h('a', { class: 'kalin', href: '#/tedarikci/' + t.id + '/cari' }, t.ad), 'bas-h'), td(tl(t.cari.borc), 'sag', 'Gönderim'), td(tl(t.cari.odenen), 'sag alacak', 'Ödenen'), td(tl(t.cari.bakiye), 'sag kalin', 'Ödenecek'), td(btn('Ödeme kaydet', 'kucuk', () => tedOdemeCekmece(t, t.cari, () => tedOdemeleriSayfa()), 'tl'), 'sag dar'))), bos('Tedarikçi yok', null, bagA('Yeni tedarikçi', '#/tedarikci/yeni', 'ana', 'arti'), 'depo'), { yigin: true })));
  }

  // ---------------------------------------------------------------- hareket kaydı
  const HKIM = { yonetici: 'Yönetici', bayi: 'Bayi', tedarikci: 'Tedarikçi', sistem: 'Sistem' }, HKR = { yonetici: 'mavi', bayi: 'yesil', tedarikci: 'mor', sistem: '' };
  const HHEDEF = { siparis: 'Sipariş', tsiparis: 'Alt sipariş', bayi: 'Bayi', urun: 'Ürün', grup: 'Grup', kategori: 'Kategori', tedarikci: 'Tedarikçi', ayar: 'Ayar', basvuru: 'Başvuru', etiket: 'Etiket', yonetici: 'Yönetici' };
  const HF = { tip: '', kim: '', hedef: '', bas: '', bit: '', q: '', s: 1, n: 50, n0: 50 }, HF_A = ['tip', 'kim', 'hedef', 'bas', 'bit', 'q', 's'];
  const hedefBag = (x) => { const h0 = x.hedef || {}; const u = h0.tip === 'siparis' && h0.id ? '#/siparis/' + h0.id : h0.tip === 'bayi' && h0.id ? '#/bayi/' + h0.id : h0.tip === 'urun' && h0.id ? '#/urun/' + h0.id : h0.tip === 'tedarikci' && h0.id ? '#/tedarikci/' + h0.id : h0.tip === 'grup' && h0.id ? '#/grup/' + h0.id : h0.tip === 'tsiparis' ? '#/tsiparisler?q=' + encodeURIComponent(h0.id || '') : null;
    const et = (HHEDEF[h0.tip] || h0.tip || '—') + (h0.no ? ' ' + h0.no : h0.tip === 'tsiparis' ? ' ' + h0.id : ''); return u ? h('a', { class: 'bag', href: u }, et) : h('span', { class: 'solgun' }, et); };
  const DET = { iskonto: 'iskonto %', dropship: 'dropship', hesap: 'hesap', yontem: 'ödeme', gonderim: 'gönderim', alis: 'alış girilen seçenek', kategori: 'kategori', marka: 'marka', oranlar: 'oranlar', beklenen: 'beklenen', tutar: 'tutar', taksit: 'taksit', vade_farki: 'vade farkı', kategoriler: 'kategoriler', fiyat_yuzde: 'fiyat %', kdv: 'KDV', aktif: 'satışta', kural: 'kural', grup: 'grup' };
  const detV = (v) => (v === true ? 'evet' : v === false ? 'hayır' : typeof v === 'object' ? (Array.isArray(v) ? v.join(', ') : Object.entries(v).map(([a, b]) => a + ' ' + (b === '' ? 'kaldırıldı' : '%' + b)).join(', ')) : GONDERIM[v] || YONTEM[v] || HESAP_K[v] || v);
  const detayMetni = (d) => (d && typeof d === 'object' ? Object.entries(d).filter(([k, v]) => DET[k] && v != null && v !== '').map(([k, v]) => DET[k] + ': ' + detV(v)).join(' · ') : '');
  async function hareketlerSayfa(q) {
    Object.assign(HF, { tip: '', kim: '', hedef: '', bas: '', bit: '', q: '', s: 1 }); urlOku(q, HF, HF_A);
    const ic = duzen({ aktif: 'ayar.hareket', baslik: 'Hareket kaydı', alt: 'Yöneticilerin, bayilerin, tedarikçilerin ve sistemin yaptığı işlemler (365 gün saklanır)', yol: [['Ayarlar', '#/ayarlar/firma'], ['Hareket kaydı']] });
    ic.append(kart(iskelet(10, 4)));
    const yukle = async () => { const p = new URLSearchParams(); for (const k of ['tip', 'kim', 'hedef', 'bas', 'bit', 'q']) if (HF[k]) p.set(k, HF[k]); return api('/hareketler?' + p); };
    let d = await yukle();
    const govde = h('div');
    const fS = (k, S, et) => { const e = sec(HF[k], [['', et], ...S], { 'aria-label': et }); e.onchange = async () => { HF[k] = e.value; if (k === 'tip') HF.kim = ''; HF.s = 1; d = await yukle(); ciz(); }; return e; };
    const ara = h('input', { type: 'search', placeholder: 'İşlemde ara (ör. sipariş no, firma)', value: HF.q, 'aria-label': 'Ara' });
    const bs = h('input', { type: 'date', value: HF.bas, 'aria-label': 'Başlangıç' }), bt = h('input', { type: 'date', value: HF.bit, 'aria-label': 'Bitiş' });
    const filtre = h('div', { class: 'filtre' });
    function ciz() {
      urlYaz('/hareketler', HF, HF_A);
      const K = d.kisiler.filter((k) => !HF.tip || k.tip === HF.tip).sort((a, b) => trS(a.ad, b.ad));
      rc(filtre, h('div', { class: 'ara' }, ik('ara'), ara), fS('tip', Object.entries(HKIM), 'Kim: herkes'), fS('kim', K.map((k) => [k.id, k.ad + ' (' + (HKIM[k.tip] || k.tip) + ')']), 'Kişi: tümü'), fS('hedef', Object.entries(HHEDEF), 'Konu: tümü'), bs, h('span', { class: 'solgun' }, '–'), bt);
      const { dilim, alt } = sayfala(d.hareketler, HF, ciz);
      rc(govde, tablo(['Zaman', 'Kim', 'İşlem', 'Konu'], dilim.map((x) => h('tr', null, td([h('span', { class: 'kalin' }, tarih(x.t, 1)), h('span', { class: 'alt-s' }, once(x.t))], null, 'Zaman'), td([rozet(HKIM[x.kim.tip] || x.kim.tip, HKR[x.kim.tip], 1), h('span', { class: 'alt-s' }, x.kim.ad || '')], null, 'Kim'),
        td([h('span', null, x.olay), detayMetni(x.detay) ? h('span', { class: 'alt-s' }, detayMetni(x.detay)) : null], 'bas-h'), td(hedefBag(x), null, 'Konu'))), bos('Kayıt yok', 'Bu filtreyle hareket bulunamadı.', null, 'liste'), { yigin: true, uzun: true }), alt);
    }
    let z; ara.oninput = () => { clearTimeout(z); z = setTimeout(async () => { HF.q = ara.value.trim(); HF.s = 1; d = await yukle(); ciz(); }, 300); };
    bs.onchange = async () => { HF.bas = bs.value; d = await yukle(); ciz(); }; bt.onchange = async () => { HF.bit = bt.value; d = await yukle(); ciz(); };
    rc(ic, kart(kartBas('Hareketler', sayiF(d.toplam) + ' kayıt' + (d.toplam > 1000 ? ' · ilk 1000 gösteriliyor' : '')), filtre, govde)); ciz();
  }

  // ---------------------------------------------------------------- yönlendirme
  async function yol() {
    if (!BEN) return giris();
    KIRLI = null;
    const [p, q] = (location.hash.slice(1) || '/').split('?'), r = p.split('/').filter(Boolean);
    rozetAl();
    try {
      if (!r.length) await ozet(q);
      else if (r[0] === 'siparisler') await siparisler(q);
      else if (r[0] === 'siparis' && r[1] === 'yeni') await manuelSiparis(q);
      else if (r[0] === 'siparis' && r[2] === 'yazdir') await yazdir(r[1]);
      else if (r[0] === 'siparis' && r[2] === 'paket') await paketFisi(r[1]);
      else if (r[0] === 'siparis' && r[1]) await siparisDetay(r[1]);
      else if (r[0] === 'bayiler') await bayilerSayfa(q);
      else if (r[0] === 'bayi' && r[1] === 'yeni') await yeniBayi(q);
      else if (r[0] === 'bayi' && r[1]) await bayiSayfa(r[1], r[2]);
      else if (r[0] === 'gruplar') await gruplar();
      else if (r[0] === 'grup' && r[1]) await grupSayfa(r[1]);
      else if (r[0] === 'basvurular') await basvurular(q);
      else if (r[0] === 'finans') await finans(q);
      else if (r[0] === 'tahsilat') await tahsilatlar();
      else if (r[0] === 'hatirlatma') await hatirlatma();
      else if (r[0] === 'urunler') await urunler(q || '');
      else if (r[0] === 'urun' && r[1]) await urunSayfa(r[1]);
      else if (r[0] === 'toplu') await topluSayfa();
      else if (r[0] === 'kategoriler') await kategorilerSayfa();
      else if (r[0] === 'tedarikciler') await tedarikcilerSayfa();
      else if (r[0] === 'tedarikci' && r[1]) await tedarikciSayfa(r[1], r[2]);
      else if (r[0] === 'tsiparisler') await tsiparislerSayfa(q);
      else if (r[0] === 'tedarikci-odemeleri') await tedOdemeleriSayfa();
      else if (r[0] === 'hareketler') await hareketlerSayfa(q);
      else if (r[0] === 'ayarlar') await ayarlar(r[1]);
      else await ozet();
    } catch (e) {
      if (e.message === 'oturum') return;
      const ic = duzen({ aktif: '', baslik: 'Sayfa açılamadı' });
      rc(ic, kart(h('div', { class: 'bos' }, h('div', { class: 'ik' }, ik('uyari')), h('strong', null, 'Sayfa açılamadı'), h('div', null, e.message), btn('Tekrar dene', 'ana', () => yol(), 'yenile'))));
    }
  }
  window.addEventListener('hashchange', yol);
  (async () => { try { await benAl(); } catch (e) { BEN = null; } yol(); })();
})();
