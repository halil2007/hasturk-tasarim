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
    sepet: P('M3 4h2l2.4 11h10.2L20 7H6.2') + '<circle cx="9" cy="19" r="1.5"/><circle cx="17" cy="19" r="1.5"/>', grafik: P('M4 20V10M10 20V4M16 20v-7M22 20H2'),
  };
  const ik = (n, s) => { const e = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); e.setAttribute('viewBox', '0 0 24 24'); e.setAttribute('class', 'i'); e.setAttribute('aria-hidden', 'true'); if (s) e.style.cssText = s; e.innerHTML = IK[n] || ''; return e; };
  const tl = (n) => '₺' + (+n || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const tlK = (n) => { n = +n || 0; const a = Math.abs(n); return a >= 1e6 ? '₺' + (n / 1e6).toLocaleString('tr-TR', { maximumFractionDigits: 1 }) + ' mn' : a >= 1e4 ? '₺' + Math.round(n / 1e3).toLocaleString('tr-TR') + ' bin' : tl(n); };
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
    return satirlar.length ? h('div', { class: 'tablo-sar' }, t) : bosEl || bos('Kayıt yok');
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

  // ---------------------------------------------------------------- düzen
  const MENU = [
    { k: 'ozet', ad: 'Genel Bakış', ik: 'pano', u: '#/' },
    { k: 'siparis', ad: 'Siparişler', ik: 'siparis', rz: () => ROZET.onay + ROZET.odeme, alt: [['onay', 'Onay kuyruğu', '#/siparisler?g=onay', () => ROZET.onay + ROZET.odeme], ['sevk', 'Sevkiyat', '#/siparisler?g=sevk', () => ROZET.hazirlaniyor], ['tum', 'Tüm siparişler', '#/siparisler?g=tum'], ['manuel', 'Manuel sipariş', '#/siparis/yeni']] },
    { k: 'bayi', ad: 'Bayiler', ik: 'bina', rz: () => ROZET.basvuru, rzs: 1, alt: [['liste', 'Bayi listesi', '#/bayiler'], ['grup', 'Gruplar ve fiyat listeleri', '#/gruplar'], ['basvuru', 'Başvurular', '#/basvurular', () => ROZET.basvuru, 1], ['yeni', 'Yeni bayi', '#/bayi/yeni']] },
    { k: 'finans', ad: 'Finans', ik: 'cuzdan', alt: [['alacak', 'Alacaklar ve yaşlandırma', '#/finans'], ['tahsilat', 'Tahsilatlar', '#/tahsilat'], ['hatirlatma', 'Ödeme hatırlatma', '#/hatirlatma']] },
    { k: 'urun', ad: 'Ürünler ve fiyat', ik: 'kutu', alt: [['liste', 'Ürün listesi', '#/urunler'], ['toplu', 'Toplu fiyat ve kural', '#/toplu'], ['yeni', 'Yeni ürün', '#/urun/yeni']] },
    { k: 'ayar', ad: 'Ayarlar', ik: 'ayar', alt: [['firma', 'Firma bilgileri', '#/ayarlar/firma'], ['siparis', 'Sipariş kuralları', '#/ayarlar/siparis'], ['odeme', 'Ödeme ve banka', '#/ayarlar/odeme'], ['sms', 'SMS ve hatırlatma', '#/ayarlar/sms'], ['yonetici', 'Yöneticiler', '#/ayarlar/yonetici'], ['ben', 'Bilgilerim', '#/ayarlar/ben']] },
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
    const yan = h('aside', { class: 'y-yan' }, h('a', { class: 'y-logo', href: '#/' }, h('b', null, 'H'), h('span', null, 'HasTürk Bayi', h('small', null, 'Bayi yönetim paneli'))), menu,
      h('div', { class: 'y-alt' }, h('div', { class: 'y-kul' }, h('span', { class: 'av' }, harf), h('div', null, h('strong', null, BEN.ad || 'Yönetici'), h('span', null, BEN.rol === 'sahip' ? 'Sistem sahibi' : 'Yönetici')),
        btn(null, 'sade kucuk ikon', async () => { await api('/cikis', {}).catch(() => 0); BEN = null; location.hash = '#/'; giris(); }, 'cikis', { 'aria-label': 'Çıkış yap', title: 'Çıkış yap' }))));
    const ic = h('div', { class: 'y-ic' });
    const ust = h('header', { class: 'y-ust' }, btn(null, 'sade ikon y-menu-ac', () => app.classList.add('menu-acik'), 'menu', { 'aria-label': 'Menüyü aç' }),
      h('div', { class: 'bas-k' }, o.yol ? h('div', { class: 'yolk' }, o.yol.map(([et, u], i) => [i ? h('span', null, '/') : null, u ? h('a', { href: u }, et) : h('span', null, et)])) : null, h('h1', null, o.baslik)),
      h('div', { class: 'sag' }, btn(null, 'sade ikon', () => yol(), 'yenile', { 'aria-label': 'Yenile', title: 'Yenile' }), h('a', { class: 'btn sade ikon', href: '/', target: '_blank', rel: 'noopener', title: 'Bayi sitesini aç', 'aria-label': 'Bayi sitesini aç' }, ik('dis')), o.sag || null));
    app.append(yan, h('div', { class: 'y-ort', onclick: kapat }), h('main', { class: 'y-ana' }, ust, ic));
    rc($app, app); document.title = o.baslik + ' · HasTürk Bayi';
    if (!o.kaydir) window.scrollTo(0, 0);
    return ic;
  }
  async function rozetAl() { try { ROZET = await api('/rozet'); } catch (e) { ROZET = {}; } }

  // ---------------------------------------------------------------- giriş / kurulum
  async function giris() {
    let d = { kurulu: true }; try { d = await api('/durum'); } catch (e) { /* sunucu kapalıysa giriş formu yine gösterilir */ }
    const kur = !d.kurulu, msj = h('div', { role: 'alert' });
    const F = { ad: inp('', { autocomplete: 'name' }), e: h('input', { type: 'email', autocomplete: 'username', required: true }), p: h('input', { type: 'password', autocomplete: kur ? 'new-password' : 'current-password', required: true }) };
    const gb = h('button', { class: 'btn ana', type: 'submit' }, kur ? 'Yönetici hesabını oluştur' : 'Giriş yap');
    rc($app, h('div', { class: 'giris' }, h('form', { class: 'giris-k', onsubmit: (ev) => { ev.preventDefault(); rc(msj); bekle(gb, async () => { try { const r = await api(kur ? '/kurulum' : '/giris', { ad: F.ad.value, eposta: F.e.value, sifre: F.p.value }); CSRF = r.csrf; await benAl(); yol(); } catch (e) { rc(msj, notK(e.message, 'k')); } }); } },
      h('div', { class: 'y-logo' }, h('b', null, 'H'), h('span', null, 'HasTürk Bayi', h('small', null, 'Bayi yönetim paneli'))),
      h('h1', null, kur ? 'İlk kurulum' : 'Yönetici girişi'), h('p', null, kur ? 'Sistemin sahibi olacak yönetici hesabını oluşturun.' : 'Bayileri, siparişleri ve cari hesapları yönetin.'),
      kur ? alan('Ad soyad', F.ad) : null, alan('E-posta', F.e), alan('Şifre', F.p, kur ? 'En az 8 karakter; harf ve rakam içermeli.' : null), msj, gb)));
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
    tum: { ad: 'Tüm siparişler', alt: 'Bayilerden gelen ve yönetimden açılan bütün siparişler', d: Object.keys(DURUM) },
  };
  const SF = { q: '', bas: '', bit: '', yontem: '', s: 1, n: 20 };
  async function siparisler(q) {
    const p = new URLSearchParams(q || ''), g = SG[p.get('g')] ? p.get('g') : 'tum', G = SG[g], durum = G.d.includes(p.get('durum')) ? p.get('durum') : '', bayiF = p.get('bayi') || '';
    const ic = duzen({ aktif: 'siparis.' + g, baslik: G.ad, sag: bagA('Manuel sipariş', '#/siparis/yeni', 'ana', 'arti') });
    const kap = h('section', { class: 'kart' }, iskelet(8, 6)); ic.append(kap);
    const T = (await api('/siparisler')).siparisler, secili = new Set();
    const ara = h('input', { type: 'search', placeholder: 'Sipariş no ya da bayi ara', value: SF.q, 'aria-label': 'Sipariş ara' }), bas = h('input', { type: 'date', value: SF.bas, 'aria-label': 'Başlangıç tarihi' }), bit = h('input', { type: 'date', value: SF.bit, 'aria-label': 'Bitiş tarihi' });
    const yon = sec(SF.yontem, [['', 'Ödeme: tümü'], ...Object.entries(YONTEM)], { 'aria-label': 'Ödeme yöntemi' });
    const govde = h('div');
    const filtrele = () => T.filter((x) => G.d.includes(x.durum) && (!durum || x.durum === durum) && (!bayiF || x.bid === bayiF) && (!SF.yontem || x.yontem === SF.yontem) && (!SF.q || trK(x.no + ' ' + x.firma).includes(trK(SF.q))) && (!SF.bas || x.t >= gunMs(SF.bas)) && (!SF.bit || x.t < gunMs(SF.bit) + 864e5));
    function ciz() {
      const L = filtrele(), { dilim, alt } = sayfala(L, SF, ciz), say = (d) => T.filter((x) => (d ? x.durum === d : G.d.includes(x.durum)) && (!bayiF || x.bid === bayiF)).length;
      const sekme = h('nav', { class: 'sekmeler', 'aria-label': 'Durum' }, [['', 'Tümü'], ...G.d.map((d) => [d, DURUM[d]])].map(([d, et]) => h('a', { href: '#/siparisler?g=' + g + (d ? '&durum=' + d : '') + (bayiF ? '&bayi=' + bayiF : ''), class: d === durum ? 'on' : '' }, et, h('span', { class: 'n' }, say(d)))));
      const onaylanabilir = dilim.filter((x) => x.durum === 'onay_bekliyor');
      const tumSec = h('input', { type: 'checkbox', 'aria-label': 'Tümünü seç', checked: onaylanabilir.length > 0 && onaylanabilir.every((x) => secili.has(x.id)), onchange: (e) => { for (const x of onaylanabilir) e.target.checked ? secili.add(x.id) : secili.delete(x.id); ciz(); } });
      const toplu = secili.size ? h('div', { class: 'toplu-cubuk' }, h('strong', null, secili.size + ' sipariş seçili'), onayBtn('Seçilenleri onayla', 'Onaylansın mı? Tekrar tıklayın', 'ana kucuk', async () => { let n = 0; for (const id of secili) { await api('/siparis/' + id + '/islem', { islem: 'onayla' }); n++; } bildir(n + ' sipariş onaylandı'); secili.clear(); await rozetAl(); yol(); }, 'tamam'), btn('Seçimi kaldır', 'sade kucuk', () => { secili.clear(); ciz(); })) : null;
      const kutuluk = g !== 'sevk';
      const satir = (x) => h('tr', { class: 'tik' + (secili.has(x.id) ? ' sec' : ''), onclick: (e) => { if (!e.target.closest('input,button,a')) location.hash = '#/siparis/' + x.id; } },
        kutuluk ? td(x.durum === 'onay_bekliyor' ? h('input', { type: 'checkbox', 'aria-label': x.no + ' seç', checked: secili.has(x.id), onchange: (e) => { e.target.checked ? secili.add(x.id) : secili.delete(x.id); ciz(); } }) : null, 'dar gz') : null,
        td([h('span', { class: 'kalin' }, x.no), h('span', { class: 'alt-s' }, tarih(x.t, 1))], 'bas-h'),
        td(h('a', { href: '#/bayi/' + x.bid, class: 'kalin' }, x.firma), null, 'Bayi'), td(YONTEM[x.yontem] || x.yontem, null, 'Ödeme'), td(sayiF(x.adet) + ' adet', 'sag', 'Adet'), td(tl(x.genel), 'sag kalin', 'Tutar'),
        td(durumRozet(x.durum), null, 'Durum'),
        g === 'onay' ? td(x.uyari && x.uyari.length ? h('div', { class: 'uyari-s' }, x.uyari.map((u) => h('span', null, ik('uyari'), u))) : x.durum === 'onay_bekliyor' ? h('span', { class: 'alacak', style: 'font-size:12.5px;font-weight:600' }, 'Risk yok') : h('span', { class: 'solgun' }, '—'), null, 'Kontrol') : null,
        td(x.durum === 'onay_bekliyor' ? (x.uyari && x.uyari.length ? onayBtn('Onayla', 'Uyarıya rağmen onayla', 'kucuk', () => hizliIslem(x, 'onayla')) : islemBtn('Onayla', 'kucuk ana', () => hizliIslem(x, 'onayla')))
          : x.durum === 'odeme_bekliyor' ? onayBtn('Ödeme alındı', 'Hesaba geçti mi?', 'kucuk', () => hizliIslem(x, 'odeme')) : x.durum === 'hazirlaniyor' ? bagA('Sevk et', '#/siparis/' + x.id, 'kucuk', 'kamyon') : x.durum === 'kargoda' ? islemBtn('Teslim edildi', 'kucuk', () => hizliIslem(x, 'teslim')) : null, 'sag dar'));
      rc(govde, sekme, h('div', { class: 'filtre' }, h('div', { class: 'ara' }, ik('ara'), ara), bas, h('span', { class: 'solgun' }, '–'), bit, yon,
        (SF.q || SF.bas || SF.bit || SF.yontem) ? btn('Filtreyi temizle', 'sade kucuk', () => { SF.q = SF.bas = SF.bit = SF.yontem = ''; ara.value = bas.value = bit.value = ''; yon.value = ''; ciz(); }, 'carpi') : null), toplu,
        tablo([...(kutuluk ? [['', 'dar']] : []), 'Sipariş / tarih', 'Bayi', 'Ödeme', ['Adet', 'sag'], ['Tutar', 'sag'], 'Durum', ...(g === 'onay' ? ['Risk kontrolü'] : []), ['', 'sag']], dilim.map(satir),
          bos(SF.q || SF.bas || SF.bit || SF.yontem ? 'Bu filtreyle sipariş yok' : g === 'onay' ? 'Onay bekleyen sipariş yok' : 'Sipariş yok', g === 'onay' ? 'Yeni açık hesap ve havale siparişleri burada görünür.' : null, null, 'siparis'), { yigin: true }), alt);
      if (kutuluk) rc(govde.querySelector('thead th') || h('th'), tumSec);
    }
    async function hizliIslem(x, is) { await api('/siparis/' + x.id + '/islem', { islem: is }); bildir(x.no + ': ' + ({ onayla: 'onaylandı', odeme: 'ödeme alındı', teslim: 'teslim edildi' })[is]); await rozetAl(); yol(); }
    let z; ara.oninput = () => { clearTimeout(z); z = setTimeout(() => { SF.q = ara.value.trim(); SF.s = 1; ciz(); }, 150); };
    bas.onchange = () => { SF.bas = bas.value; SF.s = 1; ciz(); }; bit.onchange = () => { SF.bit = bit.value; SF.s = 1; ciz(); }; yon.onchange = () => { SF.yontem = yon.value; SF.s = 1; ciz(); };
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
    const kalan = (k) => Math.max(0, k.adet - (gonderilen[k.sku] || 0)), kismi = (x.sevkiyatlar || []).length > 0;
    // ana eylem
    const eylem = [];
    if (x.durum === 'onay_bekliyor') eylem.push(d.uyari.length ? onayBtn('Siparişi onayla', 'Uyarıya rağmen onayla', 'ana', () => islem('onayla'), 'tamam') : islemBtn('Siparişi onayla', 'ana', () => islem('onayla'), 'tamam'));
    if (x.durum === 'odeme_bekliyor') eylem.push(onayBtn('Ödeme alındı', 'Ödeme hesaba geçti mi? Tekrar tıklayın', 'ana', () => islem('odeme'), 'tamam'));
    if (x.durum === 'kargoda') eylem.push(islemBtn('Teslim edildi', 'ana', () => islem('teslim'), 'tamam'));
    const ustSag = [h('a', { class: 'btn', href: '#/siparis/' + id + '/yazdir' }, ik('yazdir'), h('span', null, 'Yazdır')), ...eylem];
    const ic2 = duzen({ aktif: 'siparis.tum', baslik: 'Sipariş ' + x.no, yol: [['Siparişler', '#/siparisler?g=tum'], [x.no]], sag: ustSag, kaydir: true });
    // ilerleyiş
    const AD = x.yontem === 'cari' ? ['Alındı', 'Onaylandı', 'Hazırlanıyor', 'Kargoda', 'Teslim'] : ['Alındı', 'Ödeme alındı', 'Hazırlanıyor', 'Kargoda', 'Teslim'];
    const sira = { onay_bekliyor: 1, odeme_bekliyor: 1, hazirlaniyor: 2, kargoda: 3, teslim: 5, iptal: 0 }[x.durum] ?? 0;
    const adim = h('div', { class: 'adimlar' + (x.durum === 'iptal' ? ' iptal' : ''), 'aria-label': 'Sipariş ilerleyişi' }, AD.map((a, i) => h('div', { class: i < sira || (i === 0) ? 'ok' : i === sira ? 'su' : '' }, a)));
    // ürünler
    const urunTablo = tablo(['Ürün', ['Adet', 'sag'], ...(kismi ? [['Gönderilen', 'sag']] : []), ['Birim net', 'sag'], ['İskonto', 'sag'], ['Tutar', 'sag']], x.kalemler.map((k) => h('tr', null,
      td(h('div', { class: 'urun-h' }, kucukGorsel(k.img), h('div', null, h('b', null, k.ad), h('small', null, (k.varyant || 'Standart') + ' · ' + k.sku))), 'bas-h'),
      td(sayiF(k.adet), 'sag', 'Adet'), kismi ? td(h('span', { class: gonderilen[k.sku] >= k.adet ? 'alacak kalin' : '' }, sayiF(gonderilen[k.sku] || 0)), 'sag', 'Gönderilen') : null,
      td(tl(k.net), 'sag', 'Birim net'), td(k.ozel ? rozet('Özel fiyat', 'mor', 1) : '%' + k.bayi_iskonto + (k.kademe_iskonto ? ' + %' + k.kademe_iskonto : ''), 'sag solgun', 'İskonto'), td(tl(k.tutar), 'sag kalin', 'Tutar'))), null, { yigin: true });
    const toplam = h('dl', { class: 'toplamlar' }, h('dt', null, 'Liste toplamı'), h('dd', null, tl(x.toplam.liste)), h('dt', null, 'Bayi iskontosu'), h('dd', { class: 'alacak' }, '− ' + tl(x.toplam.iskonto)), h('dt', null, 'KDV hariç'), h('dd', null, tl(x.toplam.ara)), h('dt', null, 'KDV'), h('dd', null, tl(x.toplam.kdv)), h('dt', null, 'Kargo'), h('dd', null, x.toplam.kargo ? tl(x.toplam.kargo) : 'Ücretsiz'), h('dt', { class: 'g' }, 'Genel toplam'), h('dd', { class: 'g' }, tl(x.toplam.genel)));
    // sevkiyat
    let sevkKart = null;
    if (['hazirlaniyor', 'kargoda'].includes(x.durum) || kismi) {
      const firma = inp(x.kargo ? x.kargo.firma : '', { placeholder: 'Ör. Yurtiçi Kargo, kendi aracımız', list: 'kargo-firmalari' }), takip = inp(x.kargo ? x.kargo.takip : '', { placeholder: 'Takip ya da irsaliye no' }), snot = inp('', { placeholder: 'Sevkiyat notu (isteğe bağlı)' });
      const dl = h('datalist', { id: 'kargo-firmalari' }, ['Yurtiçi Kargo', 'Aras Kargo', 'MNG Kargo', 'Sürat Kargo', 'PTT Kargo', 'Kendi aracımız', 'Ambar / nakliye'].map((f) => h('option', { value: f })));
      const ad = {}; const satirlar = x.kalemler.filter((k) => kalan(k) > 0).map((k) => { ad[k.sku] = sayiInp(kalan(k), { min: 0, max: kalan(k), style: 'width:96px;text-align:right', 'aria-label': k.ad + ' gönderilecek adet' }); return h('tr', null, td(h('div', null, h('b', { class: 'kalin' }, k.ad), h('span', { class: 'alt-s' }, (k.varyant || 'Standart') + ' · ' + k.sku))), td(sayiF(kalan(k)), 'sag'), td(ad[k.sku], 'sag')); });
      const gonder = () => islem('kargo', { firma: firma.value, takip: takip.value, not: snot.value, kalemler: x.kalemler.filter((k) => ad[k.sku]).map((k) => ({ sku: k.sku, adet: ad[k.sku].value })) });
      sevkKart = kart(kartBas('Sevkiyat', x.durum === 'hazirlaniyor' ? (kismi ? 'Kalan ürünleri gönderin' : 'Tamamını ya da bir kısmını gönderin') : 'Sipariş kargoda'),
        x.durum === 'hazirlaniyor' ? kartIc(izgara(3, alan('Kargo / sevk firması', firma), alan('Takip no', takip), alan('Not', snot)), dl,
          h('div', { style: 'margin-top:14px' }, h('table', { class: 'ed-tablo' }, h('thead', null, h('tr', null, h('th', null, 'Ürün'), h('th', { class: 'sag' }, 'Kalan'), h('th', { class: 'sag' }, 'Gönderilecek'))), h('tbody', null, satirlar))),
          h('div', { class: 'satir-b', style: 'margin-top:14px' }, islemBtn('Sevkiyatı kaydet', 'ana', gonder, 'kamyon'), btn('Tamamını seç', 'sade', () => x.kalemler.forEach((k) => ad[k.sku] && (ad[k.sku].value = kalan(k)))), h('span', { class: 'solgun', style: 'font-size:12.5px' }, 'Tamamı gönderilince sipariş “Kargoda” olur.')))
          : x.durum === 'kargoda' ? kartIc(izgara(2, alan('Kargo firması', firma), alan('Takip no', takip)), dl, h('div', { style: 'margin-top:12px' }, islemBtn('Kargo bilgisini güncelle', '', () => islem('kargo', { firma: firma.value, takip: takip.value })))) : null,
        (x.sevkiyatlar || []).length ? tablo(['Sevkiyat', 'Firma / takip', ['Adet', 'sag'], 'Not'], x.sevkiyatlar.map((sv, i) => h('tr', null, td([h('span', { class: 'kalin' }, (i + 1) + '. sevkiyat'), h('span', { class: 'alt-s' }, tarih(sv.t, 1))]), td([sv.firma || '—', sv.takip ? h('span', { class: 'alt-s' }, sv.takip) : null]), td(sayiF(sv.kalemler.reduce((a, k) => a + k.adet, 0)), 'sag'), td(sv.not || '—', 'solgun')))) : null);
    }
    // iç not
    const icNot = ta(x.ic_not, 3, { placeholder: 'Yalnız yöneticiler görür' });
    const iptalNeden = inp('', { placeholder: 'İptal nedeni' });
    const iptalEdilebilir = !['iptal', 'kargoda', 'teslim'].includes(x.durum);
    const sag = h('div', null,
      x.durum === 'iptal' ? notK('Bu sipariş iptal edildi.', 's') : null,
      b ? bayiRiskKart(b) : kart(kartBas('Bayi'), kartIc(x.firma)),
      kart(kartBas('Ödeme'), kartIc(bl([['Yöntem', x.yontem_ad], ['Durum', x.yontem === 'cari' ? 'Cariye borç yazıldı' : x.odeme && x.odeme.durum === 'alindi' ? 'Ödeme alındı · ' + tarih(x.odeme.t) : x.durum === 'iptal' ? '—' : 'Ödeme bekleniyor'], x.vade ? ['Vade', tarih(x.vade)] : null]))),
      kart(kartBas('Teslimat adresi'), kartIc(x.adres ? h('div', { style: 'font-size:13.5px;line-height:1.6' }, h('div', { class: 'kalin' }, x.adres.baslik || x.adres.ad || ''), x.adres.ad && x.adres.baslik ? h('div', null, x.adres.ad) : null, h('div', null, x.adres.adres), h('div', null, [x.adres.ilce, x.adres.il].filter(Boolean).join(' / ')), x.adres.tel ? h('div', { class: 'solgun' }, x.adres.tel) : null) : h('span', { class: 'solgun' }, 'Adres seçilmemiş'))),
      iptalEdilebilir ? kart(kartBas('Siparişi iptal et', x.yontem === 'cari' ? 'Cariye yazılan borç ters kayıtla kapatılır.' : 'Ödeme alınmışsa cariye iade kaydı düşülür.'), kartIc(alan('Neden', iptalNeden), h('div', { style: 'margin-top:12px' }, onayBtn('Siparişi iptal et', 'Emin misiniz? Tekrar tıklayın', 'tehlike', () => islem('iptal', { neden: iptalNeden.value }), 'carpi')))) : null);
    rc(ic2,
      d.uyari && d.uyari.length ? notK(h('div', null, h('b', null, 'Onaydan önce kontrol edin: '), d.uyari.join(' · ')), 'k') : x.durum === 'onay_bekliyor' ? notK('Risk kontrolü temiz: vadesi geçen borç ya da limit aşımı yok.', 'y', 'tamam') : null,
      h('div', { class: 'duzen', style: x.durum === 'onay_bekliyor' ? 'margin-top:12px' : '' },
        h('div', null,
          kart(h('div', { class: 'kart-bas' }, h('div', null, h('h2', null, x.firma), h('p', null, tarih(x.t, 1) + ' · ' + x.yontem_ad + ' · ' + sayiF(x.toplam.adet) + ' adet')), h('div', { class: 'sag' }, durumRozet(x.durum))), adim),
          kart(kartBas('Ürünler', x.kalemler.length + ' kalem'), urunTablo, h('div', { class: 'kart-ic', style: 'border-top:1px solid var(--cizgi2)' }, toplam)),
          x.not ? kart(kartBas('Bayi notu'), kartIc(h('div', { style: 'white-space:pre-wrap' }, x.not))) : null,
          sevkKart,
          kart(kartBas('İç not', 'Bayi görmez'), kartIc(icNot, h('div', { style: 'margin-top:10px' }, islemBtn('Notu kaydet', 'kucuk', () => islem('not', { not: icNot.value }))))),
          kart(kartBas('Sipariş geçmişi'), kartIc(h('ol', { class: 'zc' }, x.gecmis.slice().reverse().map((g) => h('li', null, g.olay, h('small', null, tarih(g.t, 1) + (g.kim ? ' · ' + g.kim : '')))))))),
        sag));
  }

  // ---------- yazdırma görünümü ----------
  async function yazdir(id) {
    const [d, a] = await Promise.all([api('/siparis/' + id), AYAR ? Promise.resolve(AYAR) : api('/ayar')]); AYAR = a; const x = d.siparis, b = d.bayi || {};
    rc($app, h('div', { class: 'y-arac' }, h('div', { class: 'satir-b' }, bagA('Geri', '#/siparis/' + id, '', 'sol'), btn('Yazdır', 'ana', () => window.print(), 'yazdir'))),
      h('article', { class: 'yazdir' },
        h('div', { class: 'yb' }, h('div', null, h('h1', null, a.unvan || a.firma), h('div', { class: 'solgun', style: 'font-size:13px;margin-top:4px' }, [a.adres, a.telefon, a.eposta].filter(Boolean).join(' · ')), a.vergi_no ? h('div', { class: 'solgun', style: 'font-size:13px' }, (a.vergi_dairesi ? a.vergi_dairesi + ' VD · ' : '') + 'VKN ' + a.vergi_no) : null),
          h('div', { style: 'text-align:right' }, h('div', { style: 'font-size:12px;color:var(--soluk);text-transform:uppercase;letter-spacing:.06em' }, 'Sipariş formu'), h('div', { style: 'font-size:18px;font-weight:700' }, x.no), h('div', { class: 'solgun', style: 'font-size:13px' }, tarih(x.t, 1)), h('div', { style: 'font-size:13px;margin-top:4px' }, DURUM[x.durum]))),
        h('div', { class: 'iki' }, h('div', null, h('h4', null, 'Bayi'), h('div', { class: 'kalin' }, x.firma), h('div', null, [b.yetkili, b.tel].filter(Boolean).join(' · ')), b.vergi_no ? h('div', null, (b.vergi_dairesi ? b.vergi_dairesi + ' VD · ' : '') + 'VKN ' + b.vergi_no) : null),
          h('div', null, h('h4', null, 'Teslimat'), x.adres ? [h('div', { class: 'kalin' }, x.adres.ad || x.adres.baslik || ''), h('div', null, x.adres.adres), h('div', null, [x.adres.ilce, x.adres.il].filter(Boolean).join(' / ')), x.adres.tel ? h('div', null, x.adres.tel) : null] : h('div', null, '—'), h('div', { style: 'margin-top:6px' }, 'Ödeme: ' + x.yontem_ad + (x.vade ? ' · vade ' + tarih(x.vade) : '')))),
        h('table', null, h('thead', null, h('tr', null, ['#', 'Ürün', 'Kod', 'Adet', 'Birim (KDV dahil)', 'Tutar'].map((t, i) => h('th', { style: i >= 3 ? 'text-align:right' : '' }, t)))),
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
  const varyantAra = (U, t) => { const q = trK(t); const R = []; for (const u of U) for (const v of u.varyantlar || []) { if (v.aktif === false || u.aktif === false) continue; if (!q || trK(u.ad + ' ' + (v.ad || '') + ' ' + v.sku + ' ' + u.marka).includes(q)) R.push({ ad: u.ad + (v.ad ? ' · ' + v.ad : ''), alt: v.sku + ' · ' + u.marka + ' · liste ' + tl(v.liste), img: gorselListe(u)[0] || '', deger: { u, v } }); if (R.length > 40) return R; } return R; };
  async function urunleriAl(yeni) { if (!URUNLER || yeni) URUNLER = (await api('/urunler')).urunler; return URUNLER; }

  // ---------- manuel sipariş ----------
  async function manuelSiparis(q) {
    const ic = duzen({ aktif: 'siparis.manuel', baslik: 'Manuel sipariş', yol: [['Siparişler', '#/siparisler?g=tum'], ['Manuel sipariş']] });
    ic.append(kart(iskelet(4, 3)));
    const [BL, U] = await Promise.all([api('/bayiler'), urunleriAl()]), B = BL.bayiler.filter((b) => b.aktif);
    const st = { bid: new URLSearchParams(q || '').get('bayi') || '', satir: [], yontem: '', adres: '', not: '', zorla: false, S: null };
    const sol = h('div'), sagK = h('div');
    let z;
    const hesapla = () => { clearTimeout(z); z = setTimeout(async () => { if (!st.bid) return ciz(); try { st.S = await api('/sepet', { bid: st.bid, satirlar: st.satir.map((x) => ({ sku: x.sku, adet: x.adet })) }); if (!st.yontem || !st.S.yontemler.find((y) => y.id === st.yontem)) { const ilk = st.S.yontemler.find((y) => y.acik); st.yontem = ilk ? ilk.id : 'cari'; } } catch (e) { if (e.message !== 'oturum') bildir(e.message, true); } ciz(); }, 200); };
    const bayiSec = secici({ yer: 'Bayi ara (firma, yetkili, e-posta)', ara: (t) => B.filter((b) => !t || trK(b.firma + ' ' + b.yetkili + ' ' + b.eposta).includes(trK(t))).map((b) => ({ ad: b.firma, alt: HESAP_K[b.hesap.tip] + ' · bakiye ' + tl(b.cari.bakiye), deger: b.id })), sec: (id) => { st.bid = id; st.adres = ''; hesapla(); } });
    const urunSec = secici({ yer: 'Ürün ekle: ad, seçenek ya da kod yazın', ara: (t) => varyantAra(U, t), sec: ({ u, v }) => { const v0 = st.satir.find((x) => x.sku === v.sku); const min = Math.max(1, (u.kural && u.kural.sadece_koli && u.kural.koli > 1 ? u.kural.koli : (u.kural && u.kural.min) || 1)); if (v0) v0.adet += min; else st.satir.push({ sku: v.sku, adet: min }); hesapla(); setTimeout(() => urunSec.input.focus(), 0); } });
    function ciz() {
      const b = B.find((x) => x.id === st.bid), S = st.S, odak = document.activeElement === urunSec.input;
      setTimeout(() => { if (odak && urunSec.isConnected) urunSec.input.focus(); }, 0);
      const kalemBul = (sku) => S && S.kalemler.find((k) => k.sku === sku);
      rc(sol,
        kart(kartBas('Bayi', 'Sipariş bu bayi adına, bayinin fiyat ve hesap koşullarıyla açılır'), kartIc(b ? h('div', { class: 'satir-b', style: 'justify-content:space-between' }, h('div', null, h('div', { class: 'kalin', style: 'font-size:15px' }, b.firma), h('div', { class: 'solgun', style: 'font-size:13px' }, HESAP_K[b.hesap.tip] + (b.grup_ad ? ' · ' + b.grup_ad : '') + ' · genel iskonto %' + (b.iskonto ?? b.grup_iskonto ?? 0))), btn('Değiştir', 'kucuk', () => { st.bid = ''; st.S = null; ciz(); })) : bayiSec)),
        b ? kart(kartBas('Ürünler', st.satir.length ? st.satir.length + ' kalem' : 'Ürün arayıp ekleyin'), kartIc(urunSec),
          st.satir.length ? tablo(['Ürün', ['Adet', 'sag'], ['Birim net', 'sag'], ['Tutar', 'sag'], ''], st.satir.map((x) => { const k = kalemBul(x.sku), uv = U.flatMap((u) => u.varyantlar.map((v) => ({ u, v }))).find((o) => o.v.sku === x.sku); const a = sayiInp(x.adet, { min: 1, style: 'width:90px;text-align:right', 'aria-label': 'Adet' }); a.onchange = () => { x.adet = Math.max(1, Math.floor(+a.value || 1)); hesapla(); };
            return h('tr', null, td(h('div', { class: 'urun-h' }, kucukGorsel(uv ? gorselListe(uv.u)[0] : ''), h('div', null, h('b', null, uv ? uv.u.ad : x.sku), h('small', null, (uv && uv.v.ad ? uv.v.ad + ' · ' : '') + x.sku), k && k.hata ? h('small', { class: 'borc' }, k.hata) : k && k.kural && (k.kural.koli > 1 || k.kural.min > 1) ? h('small', null, [k.kural.sadece_koli ? 'Koli ' + k.kural.koli : null, k.kural.min > 1 ? 'en az ' + k.kural.min : null, k.kural.adim > 1 && !k.kural.sadece_koli ? k.kural.adim + "'şer" : null].filter(Boolean).join(' · ')) : null))),
              td(a, 'sag'), td(k ? [tl(k.net), h('span', { class: 'alt-s' }, k.ozel ? 'Özel fiyat' : '%' + k.bayi_iskonto + (k.kademe_iskonto ? ' + %' + k.kademe_iskonto : ''))] : '—', 'sag'), td(k ? tl(k.tutar) : '—', 'sag kalin'), td(btn(null, 'sade kucuk ikon', () => { st.satir = st.satir.filter((y) => y !== x); hesapla(); }, 'cop', { 'aria-label': 'Satırı sil' }), 'dar')); })) : bos('Henüz ürün yok', 'Yukarıdaki kutuya ürün adı ya da kodu yazın.', null, 'sepet')) : null,
        b ? kart(kartBas('Teslimat ve not'), kartIc(izgara(2, alan('Teslimat adresi', sec(st.adres, [['', (b.adresler || []).length ? 'İlk kayıtlı adres' : 'Kayıtlı adres yok'], ...(b.adresler || []).map((a) => [a.id, (a.baslik || a.ad || 'Adres') + ' · ' + [a.ilce, a.il].filter(Boolean).join('/')])], { onchange: (e) => (st.adres = e.target.value) })),
          alan('Sipariş notu', inp(st.not, { oninput: (e) => (st.not = e.target.value), placeholder: 'Bayi de görür' }), null, true)))) : null);
      const yontemEl = S ? h('div', { style: 'display:flex;flex-direction:column;gap:8px' }, S.yontemler.map((y) => h('label', { class: 'onay', style: 'border:1px solid ' + (st.yontem === y.id ? 'var(--mavi)' : 'var(--cizgi)') + ';border-radius:10px;padding:10px 12px;opacity:' + (y.acik || y.id === 'cari' ? 1 : .55) },
        h('input', { type: 'radio', name: 'yontem', checked: st.yontem === y.id, disabled: !y.acik && !(y.id === 'cari' && b && b.hesap.tip !== 'pesin'), onchange: () => { st.yontem = y.id; ciz(); } }), h('span', null, y.ad, h('small', { class: !y.acik ? 'borc' : '' }, y.not))))) : null;
      const cariKapali = S && st.yontem === 'cari' && !(S.yontemler.find((y) => y.id === 'cari') || {}).acik;
      const zor = kutuOnay(st.zorla, 'Engeli aşarak açık hesaba yaz', 'Limit ya da vade engeli yönetici kararıyla aşılır; sipariş geçmişine yazılır.'); zor.c.onchange = () => { st.zorla = zor.c.checked; ciz(); };
      const olustur = btn('Siparişi oluştur', 'ana', (bt) => bekle(bt, async () => { const r = await api('/siparis', { bid: st.bid, satirlar: st.satir, yontem: st.yontem, adres: st.adres, not: st.not, zorla: st.zorla, beklenen: S.genel }); bildir('Sipariş ' + r.no + ' oluşturuldu'); await rozetAl(); location.hash = '#/siparis/' + r.id; }), 'tamam', { disabled: !S || !S.kalemler.length || S.hatalar.length > 0 || (cariKapali && !st.zorla), style: 'width:100%' });
      rc(sagK, b ? bayiRiskKart(b) : null,
        kart(kartBas('Özet'), kartIc(S && S.kalemler.length ? h('dl', { class: 'toplamlar', style: 'max-width:none' }, h('dt', null, 'Liste toplamı'), h('dd', null, tl(S.liste)), h('dt', null, 'İskonto'), h('dd', { class: 'alacak' }, '− ' + tl(S.iskonto)), h('dt', null, 'KDV hariç'), h('dd', null, tl(S.ara)), h('dt', null, 'KDV'), h('dd', null, tl(S.kdv)), h('dt', null, 'Kargo'), h('dd', null, S.kargo ? tl(S.kargo) : 'Ücretsiz'), h('dt', { class: 'g' }, 'Genel toplam'), h('dd', { class: 'g' }, tl(S.genel))) : h('span', { class: 'solgun' }, b ? 'Ürün ekleyince tutar burada hesaplanır.' : 'Önce bayi seçin.'),
          S && S.hatalar.filter((x) => !x.sku).map((x) => h('div', { style: 'margin-top:10px' }, notK(x.hata, 's'))))),
        S && S.kalemler.length ? kart(kartBas('Ödeme yöntemi'), kartIc(yontemEl, cariKapali ? h('div', { style: 'margin-top:12px' }, zor.el) : null, h('div', { style: 'margin-top:14px' }, olustur))) : null);
    }
    rc(ic, h('div', { class: 'duzen' }, sol, sagK));
    if (st.bid) hesapla(); else ciz();
  }

  // ---------------------------------------------------------------- bayiler
  const BF = { q: '', grup: '', tip: '', durum: '', risk: '', bolge: '', s: 1, n: 50 };
  async function bayilerSayfa() {
    const ic = duzen({ aktif: 'bayi.liste', baslik: 'Bayiler', sag: bagA('Yeni bayi', '#/bayi/yeni', 'ana', 'arti') });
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
        && (!BF.durum || (BF.durum === 'aktif' ? b.aktif : !b.aktif)) && (!BF.risk || (BF.risk === 'gecikme' ? b.cari.vadesi_gecen > 0 : BF.risk === 'limit' ? b.doluluk != null && b.doluluk >= 80 : b.cari.bakiye > 0)));
      const { dilim, alt } = sayfala(F, BF, ciz);
      rc(govde, tablo(['Bayi', 'Grup / bölge', 'Hesap', ['İskonto', 'sag'], ['Bakiye', 'sag'], ['Vadesi geçen', 'sag'], 'Limit', 'Son ödeme', 'Son giriş'], dilim.map((b) => h('tr', { class: 'tik', onclick: () => (location.hash = '#/bayi/' + b.id) },
        td([h('span', { class: 'kalin' }, b.firma, !b.aktif ? [' ', rozet('Pasif', '', 1)] : null), h('span', { class: 'alt-s' }, [b.yetkili, [b.ilce, b.il].filter(Boolean).join(' / ')].filter(Boolean).join(' · ') || b.eposta)], 'bas-h'),
        td([b.grup_ad ? h('span', { class: 'etk m' }, b.grup_ad) : h('span', { class: 'solgun' }, 'Grupsuz'), b.bolge || b.temsilci ? h('span', { class: 'alt-s' }, [b.bolge, b.temsilci].filter(Boolean).join(' · ')) : null], null, 'Grup'),
        td([h('span', null, HESAP_K[b.hesap.tip]), b.hesap.vade_gun ? h('span', { class: 'alt-s' }, b.hesap.vade_gun + ' gün vade') : null], null, 'Hesap'),
        td(b.iskonto == null ? h('span', { class: 'solgun' }, '%' + (b.grup_iskonto || 0) + ' (grup)') : '%' + b.iskonto, 'sag', 'İskonto'),
        td(tl(b.cari.bakiye), 'sag kalin', 'Bakiye'), td(b.cari.vadesi_gecen > 0 ? [h('span', { class: 'borc kalin' }, tl(b.cari.vadesi_gecen)), h('span', { class: 'alt-s' }, b.cari.gecikme_gun + ' gün')] : h('span', { class: 'solgun' }, '—'), 'sag', 'Vadesi geçen'),
        td(b.hesap.tip === 'limitli' ? dolulukEl(b) : h('span', { class: 'solgun' }, b.hesap.tip === 'pesin' ? 'Peşin' : 'Limit yok'), null, 'Limit'),
        td(b.son_odeme ? [tl(b.son_odeme.tutar), h('span', { class: 'alt-s' }, tarih(b.son_odeme.t))] : h('span', { class: 'solgun' }, '—'), null, 'Son ödeme'), td(once(b.son_giris), 'solgun', 'Son giriş'))),
        bos(L.length ? 'Bu filtreyle bayi yok' : 'Henüz bayi yok', L.length ? 'Filtreleri değiştirin.' : 'Yeni bayi ekleyin ya da başvuruları dönüştürün.', L.length ? null : bagA('Yeni bayi', '#/bayi/yeni', 'ana', 'arti'), 'bina'), { yigin: true }), alt);
    }
    let z; ara.oninput = () => { clearTimeout(z); z = setTimeout(() => { BF.q = ara.value.trim(); BF.s = 1; ciz(); }, 120); };
    rc(ic, kart(h('div', { class: 'kpi-serit', style: '--n:5' }, kpi('Bayi', sayiF(L.length), L.filter((b) => b.aktif).length + ' aktif'), kpi('Toplam alacak', tl(L.reduce((a, b) => a + Math.max(0, b.cari.bakiye), 0))), kpi('Vadesi geçen', tl(vg.reduce((a, b) => a + b.cari.vadesi_gecen, 0)), vg.length + ' bayide', vg.length ? 'kotu' : ''), kpi('Limiti %80+ dolu', sayiF(dolu.length), 'limitli hesaplardan'), kpi('Grup', sayiF(G.length), h('a', { class: 'bag', href: '#/gruplar' }, 'Grupları yönet')))),
      kart(h('div', { class: 'filtre' }, h('div', { class: 'ara' }, ik('ara'), ara), fS('grup', [...G.map((g) => [g.id, g.ad]), ['-', 'Grupsuz']], 'Grup: tümü'), fS('tip', Object.entries(HESAP_K), 'Hesap: tümü'), bolgeler.length ? fS('bolge', bolgeler.map((b) => [b, b]), 'Bölge: tümü') : null, fS('risk', [['gecikme', 'Vadesi geçen'], ['limit', 'Limiti %80+ dolu'], ['bakiye', 'Borcu olan']], 'Risk: tümü'), fS('durum', [['aktif', 'Aktif'], ['pasif', 'Pasif']], 'Durum: tümü')), govde));
    ciz();
  }

  // ---------- bayi formu (yeni ve düzenleme ortak) ----------
  function bayiDurum(b) {
    return { id: b.id || null, firma: b.firma || '', yetkili: b.yetkili || '', eposta: b.eposta || '', tel: b.tel || '', vergi_dairesi: b.vergi_dairesi || '', vergi_no: b.vergi_no || '', il: b.il || '', ilce: b.ilce || '', bolge: b.bolge || '', temsilci: b.temsilci || '', ic_not: b.ic_not || '',
      grup: b.grup || '', iskonto: b.iskonto == null ? '' : b.iskonto, marka_iskonto: { ...(b.marka_iskonto || {}) }, ozel_fiyat: { ...(b.ozel_fiyat || {}) }, hesap: { tip: 'pesin', limit: 0, vade_gun: 30, vade_engel: true, ...(b.hesap || {}) },
      adresler: (b.adresler || []).map((a) => ({ ...a })), kisiler: (b.kisiler || []).map((k) => ({ ...k })), aktif: b.aktif !== false, sifre: '' };
  }
  const bagla = (F, k, el, sayiMi) => { el.addEventListener('input', () => { F[k] = el.type === 'checkbox' ? el.checked : el.value; }); el.addEventListener('change', () => { F[k] = el.type === 'checkbox' ? el.checked : el.value; }); return el; };
  function bolumFirma(F) {
    const I = (k, ek) => bagla(F, k, inp(F[k], ek));
    return kart(kartBas('Firma bilgileri', 'Fatura ve iletişim bilgileri'), kartIc(izgara(2,
      alan('Firma unvanı', I('firma', { required: true })), alan('Yetkili kişi', I('yetkili')),
      alan('Vergi dairesi', I('vergi_dairesi')), alan('Vergi / TC kimlik no', I('vergi_no', { inputMode: 'numeric' })),
      alan('Cep telefonu', bagla(F, 'tel', h('input', { type: 'tel', value: F.tel, placeholder: '05xx xxx xx xx' })), 'Ödeme hatırlatma SMS’i bu numaraya gider.'), alan('E-posta', bagla(F, 'eposta', h('input', { type: 'email', value: F.eposta, required: true })), 'Bayi bu adresle giriş yapar.'),
      alan('İl', I('il')), alan('İlçe', I('ilce')),
      alan('Bölge', I('bolge', { placeholder: 'Ör. Ege, İç Anadolu', list: 'bolge-l' }), null, true), alan('Satış temsilcisi', I('temsilci', { placeholder: 'Bayiden sorumlu kişi' }), null, true))));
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
    return kart(kartBas('Hesap ve kredi limiti', 'Bayinin hangi koşulla sipariş verebileceği'), kartIc(k));
  }
  function bolumTicari(F, U, G) {
    const markalar = [...new Set(U.map((u) => u.marka).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'tr'));
    const grupSec = sec(F.grup, [['', 'Grup yok'], ...G.map((g) => [g.id, g.ad + ' · %' + (g.iskonto || 0)])]);
    const isk = sayiInp(F.iskonto, { min: 0, max: 100 }), iskIp = h('span', { class: 'ip' });
    const gAl = () => G.find((g) => g.id === F.grup);
    const ipGuncel = () => { const g = gAl(); isk.placeholder = g ? 'Grup oranı %' + (g.iskonto || 0) : '0'; rc(iskIp, g ? 'Boş bırakılırsa grubun oranı (%' + (g.iskonto || 0) + ') geçerli olur.' : 'Liste fiyatından düşülen oran.'); };
    grupSec.onchange = () => { F.grup = grupSec.value; ipGuncel(); cizOF(); cizMI(); kirlet(); }; isk.oninput = () => (F.iskonto = isk.value); ipGuncel();
    const mi = h('div'), cizMI = () => { const g = gAl(); rc(mi, izgara(3, markalar.map((m) => { const e = sayiInp(F.marka_iskonto[m] ?? '', { min: 0, max: 100, placeholder: g && g.marka_iskonto && g.marka_iskonto[m] != null ? 'Grup %' + g.marka_iskonto[m] : 'Genel oran' }); e.oninput = () => { if (e.value === '') delete F.marka_iskonto[m]; else F.marka_iskonto[m] = e.value; }; return alan(m, ekli(e, '%')); }))); };
    cizMI();
    const of = h('div'), skuBul = (sku) => { for (const u of U) for (const v of u.varyantlar || []) if (v.sku === sku) return { u, v }; return null; };
    const cizOF = () => { const g = gAl(), K = Object.keys(F.ozel_fiyat); rc(of, K.length ? h('div', { class: 'tablo-sar' }, h('table', { class: 'tablo' }, h('thead', null, h('tr', null, h('th', null, 'Ürün'), h('th', { class: 'sag' }, 'Liste'), g ? h('th', { class: 'sag' }, 'Grup fiyatı') : null, h('th', { class: 'sag' }, 'Bayiye net (KDV dahil)'), h('th', { class: 'sag' }, 'İndirim'), h('th'))),
      h('tbody', null, K.map((sku) => { const o = skuBul(sku), e = sayiInp(F.ozel_fiyat[sku], { min: 0, style: 'width:130px;text-align:right', 'aria-label': 'Net fiyat' }), ind = h('span', { class: 'solgun' }); const g2 = () => rc(ind, o && +e.value > 0 ? '%' + Math.round((1 - e.value / o.v.liste) * 1000) / 10 : '—'); e.oninput = () => { F.ozel_fiyat[sku] = e.value; g2(); }; g2();
        return h('tr', null, td(h('div', { class: 'urun-h' }, kucukGorsel(o ? gorselListe(o.u)[0] : ''), h('div', null, h('b', null, o ? o.u.ad : sku), h('small', null, (o && o.v.ad ? o.v.ad + ' · ' : '') + sku + (o ? '' : ' · ürün bulunamadı'))))), td(o ? tl(o.v.liste) : '—', 'sag'), g ? td(g.ozel_fiyat && g.ozel_fiyat[sku] ? tl(g.ozel_fiyat[sku]) : '—', 'sag solgun') : null, td(e, 'sag'), td(ind, 'sag'), td(btn(null, 'sade kucuk ikon', () => { delete F.ozel_fiyat[sku]; cizOF(); kirlet(); }, 'cop', { 'aria-label': 'Kaldır' }), 'dar')); })))) : h('p', { class: 'solgun', style: 'margin:0;font-size:13.5px' }, 'Özel fiyat yok. Bu bayiye ürün bazında sabit net fiyat vermek için ürün ekleyin.')); };
    cizOF();
    const ofSec = secici({ yer: 'Ürün ya da kod arayın, özel fiyat ekleyin', ara: (t) => varyantAra(U, t).filter((x) => F.ozel_fiyat[x.deger.v.sku] == null), sec: ({ v }) => { const g = gAl(), b0 = g && g.ozel_fiyat && g.ozel_fiyat[v.sku]; F.ozel_fiyat[v.sku] = b0 || Math.round(v.liste * (1 - (+(F.iskonto === '' ? g ? g.iskonto : 0 : F.iskonto) || 0) / 100) * 100) / 100; cizOF(); kirlet(); } });
    return [kart(kartBas('Bayi grubu ve iskonto', 'Grup, bayinin fiyat listesidir; bayide yazılan oran gruptakini geçersiz kılar'), kartIc(izgara(2, alan('Bayi grubu / fiyat listesi', grupSec, h('a', { class: 'bag', href: '#/gruplar' }, 'Grupları düzenle')), h('div', { class: 'alan' }, h('label', { for: isk.id = 'isk' + ++alanNo }, 'Genel iskonto'), ekli(isk, '%'), iskIp)))),
      kart(kartBas('Markaya göre iskonto', 'Boş bırakılan markada genel iskonto uygulanır'), kartIc(markalar.length ? mi : h('span', { class: 'solgun' }, 'Ürün markası yok'))),
      kart(kartBas('Ürüne özel net fiyat', 'Bu ürünlerde iskonto ve kademe uygulanmaz; yazılan KDV dahil fiyat geçerlidir'), kartIc(ofSec, h('div', { style: 'margin-top:12px' }, of)))];
  }
  function bolumAdres(F) {
    const kap = h('div');
    const ciz = () => rc(kap, F.adresler.length ? F.adresler.map((a, i) => h('div', { style: 'border:1px solid var(--cizgi);border-radius:12px;padding:14px;margin-bottom:12px' },
      h('div', { class: 'satir-b', style: 'justify-content:space-between;margin-bottom:10px' }, h('b', null, (i + 1) + '. adres' + (i === 0 ? ' (varsayılan)' : '')), h('div', { class: 'satir-b' }, i > 0 ? btn('Varsayılan yap', 'sade kucuk', () => { F.adresler.unshift(F.adresler.splice(i, 1)[0]); ciz(); kirlet(); }) : null, btn(null, 'sade kucuk ikon', () => { F.adresler.splice(i, 1); ciz(); kirlet(); }, 'cop', { 'aria-label': 'Adresi sil' }))),
      izgara(3, ...[['baslik', 'Adres adı', 'Ör. Depo, Mağaza'], ['ad', 'Teslim alacak kişi'], ['tel', 'Telefon'], ['il', 'İl'], ['ilce', 'İlçe']].map(([k, et, yer]) => alan(et, inp(a[k], { placeholder: yer || '', oninput: (e) => (a[k] = e.target.value) })))),
      h('div', { style: 'margin-top:12px' }, alan('Açık adres', ta(a.adres, 2, { oninput: (e) => (a.adres = e.target.value) }))))) : h('p', { class: 'solgun', style: 'margin:0 0 8px' }, 'Kayıtlı adres yok. Bayi de kendi panelinden adres ekleyebilir.'),
      btn('Adres ekle', 'kucuk', () => { F.adresler.push({ baslik: '', ad: F.yetkili, tel: F.tel, il: F.il, ilce: F.ilce, adres: '' }); ciz(); kirlet(); }, 'arti'));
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
  const bayiGovde = (F, basvuru) => ({ id: F.id, basvuru: basvuru || undefined, firma: F.firma, yetkili: F.yetkili, eposta: F.eposta, tel: F.tel, vergi_dairesi: F.vergi_dairesi, vergi_no: F.vergi_no, il: F.il, ilce: F.ilce, bolge: F.bolge, temsilci: F.temsilci, ic_not: F.ic_not,
    grup: F.grup, iskonto: F.iskonto, marka_iskonto: F.marka_iskonto, ozel_fiyat: F.ozel_fiyat, hesap: F.hesap, adresler: F.adresler, kisiler: F.kisiler, aktif: F.aktif, sifre: F.sifre || undefined });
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
    const [U, Gd, BS] = await Promise.all([urunleriAl(), api('/gruplar'), bid ? api('/basvurular') : Promise.resolve(null)]);
    const F = bayiDurum({ hesap: { tip: 'pesin', limit: 0, vade_gun: 30, vade_engel: true } });
    const B = BS && BS.basvurular.find((x) => x.id === bid);
    if (B) Object.assign(F, { firma: B.firma, yetkili: B.yetkili, eposta: B.eposta, tel: B.tel, il: B.il, vergi_no: B.vergi_no, ic_not: B.not ? 'Başvuru notu: ' + B.not : '' });
    const form = izle(h('div', { class: 'duz-ic' }, B ? notK('“' + B.firma + '” başvurusundan oluşturuluyor. Kayıttan sonra başvuru “Bayi yapıldı” olarak işaretlenir.', 'y') : null, bolumFirma(F), bolumKisiler(F), bolumTicari(F, U, Gd.gruplar), bolumHesap(F), bolumAdres(F), bolumGiris(F, true)));
    rc(ic, form, kaydetCubuk('Bayiyi oluştur', async () => { const r = await api('/bayi', bayiGovde(F, B && B.id)); bildir('Bayi oluşturuldu'); await rozetAl(); location.hash = '#/bayi/' + r.id; }, bagA('Vazgeç', '#/bayiler', 'sade')));
  }

  // ---------- bayi ayrıntısı (sekmeli) ----------
  const BSEKME = [['ozet', 'Özet'], ['bilgi', 'Firma ve kişiler'], ['ticari', 'Fiyat ve iskonto'], ['hesap', 'Hesap ve limit'], ['cari', 'Cari ekstre'], ['siparis', 'Siparişler'], ['adres', 'Adresler'], ['giris', 'Giriş']];
  async function bayiSayfa(id, sekme) {
    sekme = BSEKME.some(([k]) => k === sekme) ? sekme : 'ozet';
    const ic0 = duzen({ aktif: 'bayi.liste', baslik: 'Bayi', yol: [['Bayiler', '#/bayiler'], ['…']] }); ic0.append(kart(iskelet(5, 4)));
    const [d, U] = await Promise.all([api('/bayi/' + id), urunleriAl()]), b = d.bayi, c = b.cari, F = bayiDurum(b);
    const tahsilat = () => hareketCekmece(b, 'odeme');
    const ic = duzen({ aktif: 'bayi.liste', baslik: b.firma, yol: [['Bayiler', '#/bayiler'], [b.firma]], kaydir: true,
      sag: [btn('Tahsilat ekle', '', tahsilat, 'tl'), bagA('Sipariş aç', '#/siparis/yeni?bayi=' + b.id, 'ana', 'arti')] });
    const kpi = (et, v, alt, ek) => h('div', { class: 'kpi ' + (ek || '') }, h('em', null, et), h('strong', null, v), alt ? h('small', null, alt) : null);
    const ust = h('div', { style: 'margin-bottom:16px' },
      h('div', { class: 'satir-b', style: 'margin-bottom:12px' }, b.aktif ? rozet('Aktif', 'yesil') : rozet('Pasif', ''), rozet(HESAP_K[b.hesap.tip], b.hesap.tip === 'pesin' ? '' : 'mavi', 1), b.grup_ad ? rozet(b.grup_ad, 'mor', 1) : null, b.bolge ? rozet(b.bolge, '', 1) : null, b.temsilci ? h('span', { class: 'solgun', style: 'font-size:13px' }, 'Temsilci: ' + b.temsilci) : null),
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
        h('div', null, kart(kartBas('Firma', null, h('a', { class: 'bag', href: '#/bayi/' + b.id + '/bilgi' }, 'Düzenle')), kartIc(bl([['Yetkili', b.yetkili], ['Telefon', b.tel], ['E-posta', b.eposta], ['Vergi', [b.vergi_dairesi, b.vergi_no].filter(Boolean).join(' · ')], ['Konum', [b.ilce, b.il].filter(Boolean).join(' / ')], ['Bölge', b.bolge], ['Temsilci', b.temsilci], ['Kayıt', tarih(b.t)]]))),
          kart(kartBas('Ticari koşullar', null, h('a', { class: 'bag', href: '#/bayi/' + b.id + '/ticari' }, 'Düzenle')), kartIc(bl([['Grup', b.grup_ad || 'Yok'], ['Genel iskonto', b.iskonto == null ? '%' + (b.grup_iskonto || 0) + ' (gruptan)' : '%' + b.iskonto], ['Marka iskontosu', Object.keys(b.marka_iskonto).length ? Object.entries(b.marka_iskonto).map(([m, o]) => m + ' %' + o).join(', ') : 'Yok'], ['Özel fiyatlı ürün', Object.keys(b.ozel_fiyat).length + ' ürün'], ['Hesap', HESAP[b.hesap.tip]], ['Vade', b.hesap.vade_gun ? b.hesap.vade_gun + ' gün' : '—'], ['Vade engeli', b.hesap.tip === 'pesin' ? '—' : b.hesap.vade_engel ? 'Açık' : 'Kapalı']]))),
          (b.kisiler || []).length ? kart(kartBas('Yetkili kişiler'), kartIc(b.kisiler.map((k) => h('div', { style: 'margin-bottom:10px;font-size:13.5px' }, h('div', { class: 'kalin' }, k.ad + (k.gorev ? ' · ' + k.gorev : '')), h('div', { class: 'solgun' }, [k.tel, k.eposta].filter(Boolean).join(' · ')))))) : null,
          b.ic_not ? kart(kartBas('İç not'), kartIc(h('div', { style: 'white-space:pre-wrap;font-size:13.5px' }, b.ic_not))) : null));
    } else if (sekme === 'bilgi') govde = duzenle(bolumFirma(F), bolumKisiler(F));
    else if (sekme === 'ticari') govde = duzenle(bolumTicari(F, U, d.gruplar));
    else if (sekme === 'hesap') govde = duzenle(b.hesap.tip !== 'pesin' && c.vadesi_gecen > 0 && b.hesap.vade_engel ? notK('Bu bayinin vadesi geçen borcu var; vade engeli açık olduğundan şu an açık hesapla sipariş veremez.', 's') : null, bolumHesap(F));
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
    rc(ic, notK('Her grup bir fiyat listesidir: genel iskonto, markaya göre iskonto ve ürüne özel net fiyatlar. Gruba bağlı bayi bu koşulları alır; bayi kartında yazılan değer gruptakinin önüne geçer.', ''),
      kart(kartBas('Gruplar', G.length + ' grup'), tablo(['Grup', ['Genel iskonto', 'sag'], 'Marka iskontosu', ['Özel fiyat', 'sag'], ['Bayi', 'sag'], 'Güncelleme'], G.map((g) => h('tr', { class: 'tik', onclick: () => (location.hash = '#/grup/' + g.id) },
        td([h('span', { class: 'kalin' }, g.ad), g.aciklama ? h('span', { class: 'alt-s' }, g.aciklama) : null], 'bas-h'), td('%' + (g.iskonto || 0), 'sag kalin', 'Genel iskonto'), td(Object.keys(g.marka_iskonto || {}).length ? Object.entries(g.marka_iskonto).map(([m, o]) => h('span', { class: 'etk' }, m + ' %' + o)) : h('span', { class: 'solgun' }, '—'), null, 'Marka'),
        td(Object.keys(g.ozel_fiyat || {}).length + ' ürün', 'sag', 'Özel fiyat'), td(h('a', { class: 'bag', href: '#/bayiler', onclick: () => { BF.grup = g.id; } }, g.bayi_sayisi + ' bayi'), 'sag', 'Bayi'), td(tarih(g.guncel || g.t), 'solgun', 'Güncelleme'))),
        bos('Henüz grup yok', 'Ör. “A grubu bayiler %25”, “Peyzaj firmaları”, “Toptancılar”.', bagA('Yeni grup', '#/grup/yeni', 'ana', 'arti'), 'katman'), { yigin: true })));
  }
  async function grupSayfa(id) {
    const yeni = id === 'yeni';
    const ic = duzen({ aktif: 'bayi.grup', baslik: yeni ? 'Yeni grup' : 'Grup', yol: [['Gruplar', '#/gruplar'], [yeni ? 'Yeni grup' : '…']] });
    const [Gd, U, BL] = await Promise.all([api('/gruplar'), urunleriAl(), api('/bayiler')]);
    const g0 = yeni ? { ad: '', aciklama: '', iskonto: 0, marka_iskonto: {}, ozel_fiyat: {} } : Gd.gruplar.find((x) => x.id === id);
    if (!g0) { rc(ic, kart(bos('Grup bulunamadı', null, bagA('Gruplara dön', '#/gruplar'), 'katman'))); return; }
    const F = { id: yeni ? null : g0.id, ad: g0.ad, aciklama: g0.aciklama || '', iskonto: g0.iskonto || 0, marka_iskonto: { ...(g0.marka_iskonto || {}) }, ozel_fiyat: { ...(g0.ozel_fiyat || {}) } };
    const ic2 = duzen({ aktif: 'bayi.grup', baslik: yeni ? 'Yeni grup' : g0.ad, yol: [['Gruplar', '#/gruplar'], [yeni ? 'Yeni grup' : g0.ad]], kaydir: true });
    const markalar = [...new Set(U.map((u) => u.marka).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'tr'));
    const I = (k, el) => { el.oninput = () => (F[k] = el.value); return el; };
    const of = h('div'), skuBul = (sku) => { for (const u of U) for (const v of u.varyantlar || []) if (v.sku === sku) return { u, v }; return null; };
    const cizOF = () => { const K = Object.keys(F.ozel_fiyat); rc(of, K.length ? tablo(['Ürün', ['Liste', 'sag'], ['Genel iskontoyla', 'sag'], ['Grup net fiyatı', 'sag'], ''], K.map((sku) => { const o = skuBul(sku), e = sayiInp(F.ozel_fiyat[sku], { min: 0, style: 'width:130px;text-align:right', 'aria-label': 'Net fiyat' }); e.oninput = () => (F.ozel_fiyat[sku] = e.value);
      return h('tr', null, td(h('div', { class: 'urun-h' }, kucukGorsel(o ? gorselListe(o.u)[0] : ''), h('div', null, h('b', null, o ? o.u.ad : sku), h('small', null, (o && o.v.ad ? o.v.ad + ' · ' : '') + sku)))), td(o ? tl(o.v.liste) : '—', 'sag'), td(o ? tl(o.v.liste * (1 - (+F.iskonto || 0) / 100)) : '—', 'sag solgun'), td(e, 'sag'), td(btn(null, 'sade kucuk ikon', () => { delete F.ozel_fiyat[sku]; cizOF(); kirlet(); }, 'cop', { 'aria-label': 'Kaldır' }), 'dar')); })) : h('p', { class: 'solgun', style: 'margin:0;padding:0 20px 18px;font-size:13.5px' }, 'Özel fiyatlı ürün yok. Yukarıdan ürün arayıp ekleyin.')); };
    cizOF();
    const ofSec = secici({ yer: 'Ürün ya da kod arayın', ara: (t) => varyantAra(U, t).filter((x) => F.ozel_fiyat[x.deger.v.sku] == null), sec: ({ v }) => { F.ozel_fiyat[v.sku] = Math.round(v.liste * (1 - (+F.iskonto || 0) / 100) * 100) / 100; cizOF(); kirlet(); } });
    const uyeler = BL.bayiler.filter((b) => b.grup === id);
    const form = izle(h('div', { class: 'duz-ic' },
      kart(kartBas('Grup bilgisi'), kartIc(izgara(2, alan('Grup adı', I('ad', inp(F.ad, { placeholder: 'Ör. A grubu bayiler' }))), h('div', { class: 'alan' }, h('label', { for: 'gis' }, 'Genel iskonto'), ekli(I('iskonto', sayiInp(F.iskonto, { id: 'gis', min: 0, max: 100 })), '%'), h('span', { class: 'ip' }, 'Liste fiyatından düşülür.'))), h('div', { style: 'margin-top:14px' }, alan('Açıklama', I('aciklama', inp(F.aciklama, { placeholder: 'Bu grubun kimlere uygulandığı' })), null, true)))),
      kart(kartBas('Markaya göre iskonto', 'Boş bırakılan markada genel iskonto uygulanır'), kartIc(izgara(3, markalar.map((m) => { const e = sayiInp(F.marka_iskonto[m] ?? '', { min: 0, max: 100, placeholder: 'Genel oran' }); e.oninput = () => { if (e.value === '') delete F.marka_iskonto[m]; else F.marka_iskonto[m] = e.value; }; return alan(m, ekli(e, '%')); })))),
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
      tablo(['Başvuru', 'Yetkili / iletişim', 'İl', 'Not', 'Durum', ''], F.map((x) => { const s = sec(x.durum, D, { 'aria-label': 'Durum', style: 'width:auto;min-width:140px;height:34px' }); s.onchange = () => api('/basvuru/' + x.id, { durum: s.value }).then(async () => { bildir('Başvuru güncellendi'); await rozetAl(); basvurular(q); }).catch((e) => bildir(e.message, true));
        return h('tr', null, td([h('span', { class: 'kalin' }, x.firma), h('span', { class: 'alt-s' }, tarih(x.t, 1) + (x.vergi_no ? ' · VKN ' + x.vergi_no : ''))], 'bas-h'), td([x.yetkili, h('span', { class: 'alt-s' }, [x.tel, x.eposta].filter(Boolean).join(' · '))], null, 'Yetkili'), td(x.il || '—', null, 'İl'), td(x.not ? h('span', { style: 'display:block;max-width:320px;font-size:13px' }, x.not) : '—', 'solgun', 'Not'),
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
  const fiyatAraligi = (u) => { const L = (u.varyantlar || []).map((v) => +v.liste || 0).filter((x) => x > 0); if (!L.length) return '—'; const a = Math.min(...L), b = Math.max(...L); return a === b ? tl(a) : tl(a) + ' – ' + tl(b); };
  const stokTop = (u) => { const L = (u.varyantlar || []).filter((v) => v.stok != null); return L.length ? L.reduce((a, v) => a + (+v.stok || 0), 0) : null; };
  async function urunler() {
    const ic = duzen({ aktif: 'urun.liste', baslik: 'Ürünler', sag: [bagA('Toplu fiyat ve kural', '#/toplu', '', 'katman'), bagA('Yeni ürün', '#/urun/yeni', 'ana', 'arti')] });
    ic.append(kart(iskelet(8, 6)));
    const U = await urunleriAl(true), secili = TOPLU_SEC;
    const kats = [...new Set(U.map((u) => u.kategori || 'Diğer'))].sort((a, b) => a.localeCompare(b, 'tr')), markalar = [...new Set(U.map((u) => u.marka).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'tr'));
    const ara = h('input', { type: 'search', placeholder: 'Ürün adı, marka ya da kod (SKU) ara', value: UF.q, 'aria-label': 'Ürün ara' });
    const fS = (k, S, et) => { const e = sec(UF[k], [['', et], ...S], { 'aria-label': et }); e.onchange = () => { UF[k] = e.value; UF.s = 1; ciz(); }; return e; };
    const govde = h('div'), toplu = h('div');
    const filtre = () => { const q = trK(UF.q); return U.filter((u) => (!q || trK(u.ad + ' ' + u.marka + ' ' + (u.varyantlar || []).map((v) => v.sku + ' ' + (v.ad || '')).join(' ')).includes(q)) && (!UF.kat || (u.kategori || 'Diğer') === UF.kat) && (!UF.marka || u.marka === UF.marka)
      && (!UF.durum || (UF.durum === 'aktif' ? u.aktif !== false : u.aktif === false)) && (!UF.kural || (UF.kural === 'var' ? kuralVar(u.kural) : UF.kural === 'koli' ? u.kural && u.kural.koli > 1 : UF.kural === 'kademe' ? u.kural && (u.kural.kademe || []).length : !kuralVar(u.kural)))
      && (!UF.stok || (UF.stok === 'yok' ? (u.varyantlar || []).some((v) => v.stok != null && +v.stok <= 0) : stokTop(u) == null))); };
    async function topluIs(govde2, mesaj) { const r = await api('/urunler/toplu', { ids: [...secili], ...govde2 }); bildir(r.n + ' ürün ' + mesaj); secili.clear(); urunler(); }
    function ciz() {
      const F = filtre(), { dilim, alt } = sayfala(F, UF, ciz);
      const hepsi = dilim.length && dilim.every((u) => secili.has(u.id));
      rc(toplu, secili.size ? h('div', { class: 'toplu-cubuk' }, h('strong', null, secili.size + ' ürün seçili'), islemBtn('Satışa aç', 'kucuk', () => topluIs({ aktif: true }, 'satışa açıldı')), islemBtn('Satıştan kaldır', 'kucuk', () => topluIs({ aktif: false }, 'satıştan kaldırıldı')), bagA('Fiyat, kural ve KDV uygula', '#/toplu', 'kucuk ana', 'katman'), btn('Tüm filtrelenenleri seç (' + F.length + ')', 'sade kucuk', () => { F.forEach((u) => secili.add(u.id)); ciz(); }), btn('Seçimi kaldır', 'sade kucuk', () => { secili.clear(); ciz(); })) : null);
      rc(govde, tablo([['', 'dar'], 'Ürün', 'Marka / kategori', ['Liste fiyatı', 'sag'], ['Stok', 'sag'], 'Bayi satış kuralı', ['KDV', 'sag'], 'Satışta'], dilim.map((u) => {
        const ak = anahtar(u.aktif !== false, ''); ak.el.title = u.aktif !== false ? 'Bayi sitesinde satışta' : 'Satışta değil'; ak.c.setAttribute('aria-label', u.ad + ' satışta');
        ak.c.onchange = async () => { try { await api('/urunler/toplu', { ids: [u.id], aktif: ak.c.checked }); u.aktif = ak.c.checked; bildir(ak.c.checked ? 'Ürün satışa açıldı' : 'Ürün satıştan kaldırıldı'); } catch (e) { ak.c.checked = !ak.c.checked; bildir(e.message, true); } };
        const st = stokTop(u);
        return h('tr', { class: 'tik' + (secili.has(u.id) ? ' sec' : ''), onclick: (e) => { if (!e.target.closest('input,label,button,a')) location.hash = '#/urun/' + u.id; } },
          td(h('input', { type: 'checkbox', checked: secili.has(u.id), 'aria-label': u.ad + ' seç', onchange: (e) => { e.target.checked ? secili.add(u.id) : secili.delete(u.id); ciz(); } }), 'dar gz'),
          td(h('div', { class: 'urun-h' }, kucukGorsel(gorselListe(u)[0]), h('div', { style: 'min-width:0' }, h('b', null, u.ad), h('small', null, (u.varyantlar || []).length > 1 ? u.varyantlar.length + ' seçenek · ' + u.varyantlar[0].sku + '…' : (u.varyantlar[0] || {}).sku))), 'bas-h'),
          td([h('span', { class: 'tek' }, u.marka || '—'), h('span', { class: 'alt-s tek', title: (u.kategori || 'Diğer') + (u.alt ? ' › ' + u.alt : '') }, u.alt || u.kategori || 'Diğer')], null, 'Marka'), td(fiyatAraligi(u), 'sag kalin', 'Fiyat'),
          td(st == null ? h('span', { class: 'solgun' }, 'Takip yok') : h('span', { class: st <= 0 ? 'borc kalin' : '' }, sayiF(st)), 'sag', 'Stok'),
          td(kuralVar(u.kural) ? kuralOzet(u.kural).map(([t, c]) => h('span', { class: 'etk ' + (c || '') }, t)) : h('span', { class: 'solgun' }, 'Serbest adet'), null, 'Kural'), td('%' + (u.kdv ?? 20), 'sag', 'KDV'), td(ak.el, null, 'Satışta'));
      }), bos(U.length ? 'Bu filtreyle ürün yok' : 'Henüz ürün yok', null, U.length ? null : bagA('Yeni ürün', '#/urun/yeni', 'ana', 'arti'), 'kutu'), { yigin: true }), alt);
      const th0 = govde.querySelector('thead th'); if (th0) rc(th0, h('input', { type: 'checkbox', checked: !!hepsi, 'aria-label': 'Sayfadakileri seç', onchange: (e) => { dilim.forEach((u) => (e.target.checked ? secili.add(u.id) : secili.delete(u.id))); ciz(); } }));
    }
    let z; ara.oninput = () => { clearTimeout(z); z = setTimeout(() => { UF.q = ara.value.trim(); UF.s = 1; ciz(); }, 120); };
    const pasif = U.filter((u) => u.aktif === false).length, kuralli = U.filter((u) => kuralVar(u.kural)).length, stoksuz = U.filter((u) => (u.varyantlar || []).some((v) => v.stok != null && +v.stok <= 0)).length;
    const kpi = (et, v, alt) => h('div', { class: 'kpi' }, h('em', null, et), h('strong', null, v), alt ? h('small', null, alt) : null);
    rc(ic, kart(h('div', { class: 'kpi-serit', style: '--n:4' }, kpi('Ürün', sayiF(U.length), U.reduce((a, u) => a + (u.varyantlar || []).length, 0) + ' seçenek'), kpi('Satışta', sayiF(U.length - pasif), pasif + ' ürün kapalı'), kpi('Bayi kuralı olan', sayiF(kuralli), 'koli, en az adet, kademe'), kpi('Stoku biten seçenekli', sayiF(stoksuz), 'stok takibi yapılanlarda'))),
      kart(h('div', { class: 'filtre' }, h('div', { class: 'ara' }, ik('ara'), ara), fS('kat', kats.map((k) => [k, k]), 'Kategori: tümü'), fS('marka', markalar.map((m) => [m, m]), 'Marka: tümü'), fS('durum', [['aktif', 'Satışta'], ['pasif', 'Satışta değil']], 'Durum: tümü'), fS('kural', [['var', 'Kuralı olan'], ['koli', 'Koli kuralı'], ['kademe', 'Kademeli iskonto'], ['yok', 'Kuralsız']], 'Kural: tümü'), fS('stok', [['yok', 'Stoku biten'], ['takipsiz', 'Stok takibi yok']], 'Stok: tümü')), toplu, govde));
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
    const U = await urunleriAl(true), u0 = yeni ? null : U.find((x) => x.id === id);
    if (!yeni && !u0) { rc(ic0, kart(bos('Ürün bulunamadı', 'Silinmiş olabilir.', bagA('Ürünlere dön', '#/urunler'), 'kutu'))); return; }
    const u = u0 || { ad: '', aciklama: '', marka: '', kategori: '', alt: '', aktif: true, kdv: 20, varyantlar: [{ sku: '', ad: '', liste: '', stok: '', aktif: true }], kural: {} };
    const k0 = u.kural || {};
    const F = { id: yeni ? null : u.id, ad: u.ad, aciklama: u.aciklama || '', marka: u.marka || '', kategori: u.kategori || '', alt: u.alt || '', aktif: u.aktif !== false, kdv: u.kdv ?? 20, gorseller: [...gorselListe(u)],
      varyantlar: (u.varyantlar || []).map((v) => ({ sku: v.sku, ad: v.ad || '', liste: v.liste, stok: v.stok == null ? '' : v.stok, aktif: v.aktif !== false })), kural: { koli: k0.koli || 0, sadece_koli: !!k0.sadece_koli, min: k0.min || 1, adim: k0.adim || 1, kademe: (k0.kademe || []).map((t) => ({ ...t })) } };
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
    // önizleme
    const oIsk = sayiInp(20, { min: 0, max: 100, 'aria-label': 'Örnek bayi iskontosu', style: 'width:90px' }), ok = h('div');
    let oz;
    const onizle = () => { clearTimeout(oz); oz = setTimeout(async () => { try { const r = await api('/onizleme', { kdv: F.kdv, marka: F.marka, kural: F.kural, iskonto: oIsk.value, varyantlar: F.varyantlar.filter((v) => v.aktif && +v.liste > 0) }); const k = r.kural;
      rc(ok, h('div', { class: 'oniz' }, h('div', { class: 'ob' }, h('span', null, 'Bayi görünümü · en az ' + k.min + ' adet' + (k.sadece_koli ? ' · koli ' + k.koli : k.koli > 1 ? ' · koli içi ' + k.koli : '') + (k.adim > 1 && !k.sadece_koli ? ' · ' + k.adim + "'şer" : ''))),
        r.varyantlar.length ? tablo(['Seçenek', ['Liste', 'sag'], ['Bayiye net', 'sag'], ['KDV hariç', 'sag'], ...k.kademe.map((t) => [t.min + '+ adet', 'sag'])], r.varyantlar.map((v) => { const vv = F.varyantlar.find((x) => x.sku === v.sku) || {}; return h('tr', null, td([h('span', { class: 'kalin' }, vv.ad || 'Standart'), h('span', { class: 'alt-s' }, v.sku || 'kodsuz')]), td(tl(v.liste), 'sag solgun'), td(tl(v.net), 'sag kalin'), td(tl(v.net_haric), 'sag'), v.kademeler.map((t) => td(tl(t.net), 'sag'))); })) : h('div', { class: 'bos', style: 'padding:20px' }, 'Fiyatı girilmiş satışta seçenek yok.'))); } catch (e) { if (e.message !== 'oturum') rc(ok, notK(e.message, 'k')); } }, 250); };
    oIsk.oninput = onizle;
    const oniz = kart(kartBas('Bayi önizleme', 'Kaydetmeden, örnek bir bayinin göreceği fiyatlar', h('label', { class: 'satir-b', style: 'font-size:13px;color:var(--soluk)' }, 'Örnek iskonto', ekli(oIsk, '%'))), kartIc(ok));
    oniz.id = 'b-oniz';
    onizle();
    const NAV = [['b-temel', 'Temel bilgiler'], ['b-gorsel', 'Görseller'], ['b-secenek', 'Seçenekler ve fiyat'], ['b-kural', 'Bayi satış kuralları'], ['b-oniz', 'Bayi önizleme']];
    const nav = h('nav', { class: 'duz-yan', 'aria-label': 'Ürün bölümleri' }, NAV.map(([k, et], i) => h('a', { href: '#' + k, class: i === 0 ? 'on' : '', onclick: (e) => { e.preventDefault(); document.getElementById(k).scrollIntoView({ behavior: 'smooth', block: 'start' }); nav.querySelectorAll('a').forEach((a) => a.classList.toggle('on', a.textContent === et)); } }, et)));
    const kaydet = async () => {
      const g = { ...F, varyantlar: F.varyantlar.map((v) => ({ ...v, stok: v.stok === '' ? null : v.stok })) };
      const r = await api('/urun', g); bildir(yeni ? 'Ürün oluşturuldu' : 'Ürün kaydedildi'); URUNLER = null;
      if (yeni) location.hash = '#/urun/' + r.urun.id; else urunSayfa(r.urun.id);
    };
    const sil = !yeni ? onayBtn('Ürünü sil', 'Silinsin mi? Tekrar tıklayın', 'tehlike', async () => { await api('/urun/' + u.id, null, 'DELETE'); bildir('Ürün silindi'); URUNLER = null; location.hash = '#/urunler'; }, 'cop') : bagA('Vazgeç', '#/urunler', 'sade');
    rc(ic, h('div', { class: 'duz' }, nav, izle(h('div', { class: 'duz-ic' }, temel, gorsel, secenek, kural, oniz))), kaydetCubuk(yeni ? 'Ürünü oluştur' : 'Kaydet', kaydet, sil));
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
        kart(kartBas('Açık hesap siparişleri'), kartIc(co)),
        kart(kartBas('Stok ve KDV'), kartIc(T('stok_engel', 'Stoktan fazla adetle sipariş verilemesin', 'Stok takibi yapılan seçeneklerde geçerlidir.'), h('div', { style: 'margin-top:16px;max-width:240px' }, alan('Yeni ürünlerde varsayılan KDV', ekli(N('kdv_varsayilan', { min: 0, max: 100 }), '%')))))];
    } else if (alt === 'odeme') {
      const HS = a.havale.hesaplar, hk = h('div');
      const ibanOk = (x) => /^TR\d{24}$/.test(String(x || '').replace(/\s/g, '').toUpperCase());
      const cizH = () => rc(hk, HS.length ? h('table', { class: 'ed-tablo' }, h('thead', null, h('tr', null, h('th', null, 'Banka'), h('th', null, 'Alıcı adı'), h('th', null, 'IBAN'), h('th'))), h('tbody', null, HS.map((x, i) => { const ib = inp(x.iban, { placeholder: 'TR00 0000 0000 0000 0000 0000 00', 'aria-label': 'IBAN', spellcheck: false }), ui = h('span', { class: 'hata-m', style: 'font-size:12px' }); const kon = () => rc(ui, x.iban && !ibanOk(x.iban) ? 'IBAN TR ile başlayıp 24 rakam içermeli' : ''); ib.oninput = () => { x.iban = ib.value; kon(); }; kon();
        return h('tr', null, h('td', null, inp(x.banka, { placeholder: 'Ör. Ziraat Bankası', 'aria-label': 'Banka', oninput: (e) => (x.banka = e.target.value) })), h('td', null, inp(x.alici, { placeholder: 'Hesap sahibi', 'aria-label': 'Alıcı', oninput: (e) => (x.alici = e.target.value) })), h('td', { style: 'width:40%' }, ib, ui), h('td', { class: 'dar' }, btn(null, 'sade kucuk ikon', () => { HS.splice(i, 1); cizH(); kirlet(); }, 'cop', { 'aria-label': 'Hesabı sil' }))); }))) : h('p', { class: 'solgun', style: 'margin:0 0 8px;font-size:13.5px' }, 'Banka hesabı yok. Havale siparişinde bayiye hesap bilgisi gösterilmez.'),
        h('div', { style: 'margin-top:10px' }, btn('Hesap ekle', 'kucuk', () => { HS.push({ banka: '', alici: a.unvan || a.firma, iban: '' }); cizH(); kirlet(); }, 'arti')));
      cizH();
      icerik = [kart(kartBas('Ödeme yöntemleri', 'Açık hesap, bayi kartındaki hesap tipine göre açılır'), kartIc(h('div', { style: 'display:flex;flex-direction:column;gap:16px' }, T('havale_acik', 'Havale / EFT ile sipariş', 'Sipariş “Ödeme bekleniyor” düşer; ödeme hesaba geçince onaylarsınız.'), T('kart_acik', 'Kredi kartı (ödeme linki) ile sipariş', 'Sipariş sonrası bayiye kart ödeme linki iletilir.')))),
        kart(kartBas('Banka hesapları', 'Havale siparişinde bayiye gösterilir'), kartIc(hk))];
    } else if (alt === 'sms') {
      const ornek = { firma: a.firma, bayi: 'Örnek Tarım', tutar: tl(12450.5).replace('₺', '') + ' TL', vade: tarih(Date.now() + 3 * 864e5), telefon: a.telefon || '' };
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
      else if (r[0] === 'siparis' && r[1]) await siparisDetay(r[1]);
      else if (r[0] === 'bayiler') await bayilerSayfa();
      else if (r[0] === 'bayi' && r[1] === 'yeni') await yeniBayi(q);
      else if (r[0] === 'bayi' && r[1]) await bayiSayfa(r[1], r[2]);
      else if (r[0] === 'gruplar') await gruplar();
      else if (r[0] === 'grup' && r[1]) await grupSayfa(r[1]);
      else if (r[0] === 'basvurular') await basvurular(q);
      else if (r[0] === 'finans') await finans(q);
      else if (r[0] === 'tahsilat') await tahsilatlar();
      else if (r[0] === 'hatirlatma') await hatirlatma();
      else if (r[0] === 'urunler') await urunler();
      else if (r[0] === 'urun' && r[1]) await urunSayfa(r[1]);
      else if (r[0] === 'toplu') await topluSayfa();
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
