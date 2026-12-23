// HasTürk Bayi — bayi sipariş portalı (tek sayfa uygulama).
// Kurallar: tüm değişken metinler textContent ile basılır (h() yardımcısı); innerHTML yalnız sabit ikon çizimlerinde kullanılır.
// Fiyatlar sunucuda hesaplanır; tarayıcıdaki tutarlar ön bilgidir, sepet ve sipariş her adımda sunucuda yeniden hesaplanır.
(function () {
  'use strict';
  const $app = document.getElementById('app');
  let CSRF = '', BEN = null, AYAR = {}, KATALOG = null, KATS = null, SKU = new Map(), GENEL = null, katalogSoz = null;
  const K = {}; // kabuk öğeleri

  // =============================================== yardımcılar ===============================================
  const rc = (el, ...c) => { el.replaceChildren(...c.flat(9).filter((x) => x != null && x !== false && x !== '')); return el; };
  function h(t, a, ...c) {
    const e = document.createElement(t);
    if (a) for (const k in a) {
      const v = a[k]; if (v == null || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (k === 'style') e.setAttribute('style', v);
      else if (k in e && k !== 'list' && !k.includes('-')) e[k] = v;
      else e.setAttribute(k, v === true ? '' : v);
    }
    for (const x of c.flat(9)) if (x != null && x !== false && x !== '') e.append(x.nodeType ? x : document.createTextNode(String(x)));
    return e;
  }
  const IK = {
    ara: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    sepet: '<path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6"/><circle cx="10" cy="20" r="1.3"/><circle cx="17" cy="20" r="1.3"/>',
    kutu: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
    defter: '<path d="M6 3h11a2 2 0 0 1 2 2v16l-3-2-3 2-3-2-3 2V5a2 2 0 0 1 2-2z"/><path d="M9 8h7M9 12h7M9 16h4"/>',
    ev: '<path d="m3 11 9-7 9 7"/><path d="M5 10v10h14V10"/>',
    kul: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
    simsek: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>', arti: '<path d="M12 5v14M5 12h14"/>', eksi: '<path d="M5 12h14"/>',
    cop: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>', tik: '<path d="m5 12 5 5 9-10"/>',
    cikis: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H4"/>',
    yazdir: '<path d="M7 9V3h10v6M7 18H5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M7 14h10v7H7z"/>',
    tekrar: '<path d="M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5"/>',
    sag: '<path d="m9 6 6 6-6 6"/>', sol: '<path d="m15 6-6 6 6 6"/>', asagi: '<path d="m6 9 6 6 6-6"/>', kapat: '<path d="M6 6l12 12M18 6 6 18"/>',
    filtre: '<path d="M4 6h16M7 12h10M10 18h4"/>',
    izgara: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
    satirlar: '<path d="M9 6h11M9 12h11M9 18h11"/><rect x="3.5" y="4.5" width="3" height="3" rx=".6"/><rect x="3.5" y="10.5" width="3" height="3" rx=".6"/><rect x="3.5" y="16.5" width="3" height="3" rx=".6"/>',
    banka: '<path d="M3 10 12 4l9 6"/><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18"/>',
    kart: '<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="M3 10h18M7 15h4"/>',
    kamyon: '<path d="M3 6h11v10H3zM14 9h4l3 3v4h-7"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>',
    saat: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    uyari: '<path d="M12 4 2.8 19.5h18.4z"/><path d="M12 10v4.5M12 17.2v.3"/>',
    bilgi: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.8v.3"/>',
    konum: '<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
    kilit: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
    goz: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
    duzenle: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
    etiket: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.3"/>',
    buyut: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5M11 8v6M8 11h6"/>',
    telefon: '<path d="M5 4h3.5l1.5 4.5-2.2 1.3a11 11 0 0 0 6.4 6.4l1.3-2.2L20 15.5V19a1.5 1.5 0 0 1-1.6 1.5C10.5 20 4 13.5 3.5 5.6A1.5 1.5 0 0 1 5 4z"/>',
    posta: '<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="m3.5 7 8.5 6 8.5-6"/>',
    belge: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/>',
    yuzde: '<path d="M19 5 5 19"/><circle cx="7" cy="7" r="2.2"/><circle cx="17" cy="17" r="2.2"/>',
    yapistir: '<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4V3h6v1M9 10h6M9 14h6M9 18h3"/>',
  };
  // giriş ekranı dekoru: ince eş yükselti çizgileri (tarla izi); sabit çizim, veri içermez
  function desen() {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('class', 'gm-desen'); s.setAttribute('viewBox', '0 0 600 600'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('preserveAspectRatio', 'xMidYMid slice');
    s.innerHTML = '<g fill="none" stroke="currentColor" stroke-width="1">' + Array.from({ length: 16 }, (_, i) => '<path d="M-20 ' + (60 + i * 36) + ' C 140 ' + (20 + i * 36) + ', 320 ' + (120 + i * 36) + ', 620 ' + (40 + i * 36) + '"/>').join('') + '</g>';
    return s;
  }
  const ik = (n, c) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'i' + (c ? ' ' + c : '')); s.setAttribute('aria-hidden', 'true'); s.innerHTML = IK[n] || ''; return s; };

  const fmt = (n) => (+n || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const tl = (n) => fmt(n) + ' TL';
  const para = (n, cls) => h('span', { class: 'para' + (cls ? ' ' + cls : '') }, fmt(n), h('span', { class: 'pb' }, ' TL'));
  const yuv = (n) => Math.round((+n || 0) * 100) / 100;
  const TZ = { timeZone: 'Europe/Istanbul' };
  const tarih = (t, saat) => t ? new Date(t).toLocaleString('tr-TR', { ...TZ, day: '2-digit', month: '2-digit', year: 'numeric', ...(saat ? { hour: '2-digit', minute: '2-digit' } : {}) }) : '—';
  const tarihUzun = (t) => new Date(t).toLocaleDateString('tr-TR', { ...TZ, day: 'numeric', month: 'long', year: 'numeric', weekday: 'long' });
  const GUN = 86400000, gunFark = (t) => Math.ceil((t - Date.now()) / GUN);
  const tr = (s) => String(s || '').toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i');

  // ikas görselleri: yalnız 180, 360, 640, 720, 1080 genişlikleri vardır
  const img = (p, w = 360) => { if (!p) return ''; if (/^https:\/\//.test(p)) return p; const [a, b] = String(p).split('/'); return 'https://cdn.myikas.com/images/dcff75f6-d4ea-4a7a-8726-d44f86a1aac5/' + a + '/' + w + '/' + encodeURIComponent(b || 'image') + '.webp'; };
  const bosGorsel = (cls) => h('div', { class: 'gorsel-y' + (cls ? ' ' + cls : ''), 'aria-hidden': 'true' }, ik('kutu'));
  function resim(p, alt, w, o = {}) {
    if (!p) return bosGorsel(o.cls);
    const ikas = !/^https:\/\//.test(p);
    const e = h('img', { src: img(p, w), alt: alt || '', loading: o.hemen ? 'eager' : 'lazy', decoding: 'async', class: o.cls || null,
      srcset: ikas && o.sizes ? [180, 360, 640, 1080].map((x) => img(p, x) + ' ' + x + 'w').join(', ') : null, sizes: ikas && o.sizes ? o.sizes : null });
    e.addEventListener('error', () => e.replaceWith(bosGorsel(o.cls)), { once: true });
    return e;
  }
  const gorseller = (u) => (Array.isArray(u.gorseller) && u.gorseller.length ? u.gorseller : [u.img]).filter(Boolean);

  function bildir(m, tur, eylem) {
    document.querySelectorAll('.bildirim').forEach((x) => x.remove());
    const e = h('div', { class: 'bildirim' + (tur ? ' ' + tur : ''), role: tur === 'k' ? 'alert' : 'status' },
      ik(tur === 'k' ? 'uyari' : 'tik'), h('div', { class: 'bil-m' }, m), eylem || null,
      h('button', { type: 'button', class: 'bil-x', 'aria-label': 'Kapat', onclick: () => e.remove() }, ik('kapat')));
    document.body.append(e); setTimeout(() => e.remove(), eylem ? 5200 : 3600);
  }
  async function api(yol, govde, yontem) {
    let r;
    try { r = await fetch('/api' + yol, { method: yontem || (govde ? 'POST' : 'GET'), headers: { 'Content-Type': 'application/json', 'X-CSRF': CSRF }, body: govde ? JSON.stringify(govde) : undefined, credentials: 'same-origin' }); }
    catch (e) { throw new Error('Sunucuya ulaşılamadı. İnternet bağlantınızı kontrol edin.'); }
    const d = await r.json().catch(() => ({ hata: 'Sunucudan beklenmeyen yanıt geldi.' }));
    if (r.status === 401 && !/^\/(giris|basvuru|genel|t\/giris)/.test(yol)) { BEN = null; girisSayfa(); throw new Error('oturum'); }
    if (!r.ok) { const e = new Error(d.hata || 'İşlem yapılamadı.'); e.d = d; e.s = r.status; throw e; }
    return d;
  }
  async function bekle(btn, is) { if (btn.disabled) return; btn.disabled = true; btn.classList.add('bekle'); try { return await is(); } finally { btn.disabled = false; btn.classList.remove('bekle'); } }
  const btn = (et, o = {}, ...ic) => h(o.href ? 'a' : 'button', { class: 'btn' + (o.c ? ' ' + o.c : ''), type: o.href ? null : (o.type || 'button'), href: o.href || null, onclick: o.onclick || null, disabled: o.disabled || null, 'aria-label': o.aria || null, title: o.title || null }, o.ik ? ik(o.ik) : null, et != null ? h('span', null, et) : null, ...ic);
  const rozet = (m, c, i) => h('span', { class: 'rozet' + (c ? ' ' + c : '') }, i ? ik(i) : null, m);
  const bos = (baslik, metin, ...eylem) => h('div', { class: 'bos-d' }, h('div', { class: 'bos-ik' }, ik('kutu')), h('strong', null, baslik), metin ? h('p', null, metin) : null, eylem.length ? h('div', { class: 'bos-e' }, eylem) : null);
  const iskelet = (n = 6) => h('div', { class: 'iskelet-izgara' }, Array.from({ length: n }, () => h('div', { class: 'iskelet' })));

  // =============================================== fiyat ve adet kuralı ===============================================
  // fiyat.js ile aynı mantık; tarayıcıda yalnız gösterim içindir.
  const duzelt = (k, a) => { a = Math.max(k.min, Math.floor(+a || 0)); if (k.sadece_koli) return Math.ceil(a / k.koli) * k.koli; if (k.adim > 1) return k.min + Math.ceil((a - k.min) / k.adim) * k.adim; return a; };
  const birimNet = (v, a) => { let n = v.net; for (const x of v.kademeler || []) if (a >= x.min) n = x.net; return n; };
  const haric = (v, n) => yuv(n / (1 + (+v.kdv || 0) / 100));
  // Birincil fiyat KDV dahildir (net); KDV hariç tutar ikinci satırda gösterilir
  const birimDahil = (v, a) => (a >= 1 && (v.kademeler || []).some((x) => a >= x.min)) ? birimNet(v, a) : v.net;
  const kdvH = (n, on) => h('small', { class: 'kdv-h' }, (on || 'KDV hariç ') + tl(n));
  const birimHaric = (v, a) => (a >= 1 && (v.kademeler || []).some((x) => a >= x.min)) ? haric(v, birimNet(v, a)) : v.net_haric;
  const kademeOrani = (v, a) => { let r = v.kademe_iskonto || 0; for (const x of v.kademeler || []) if (a >= x.min) r = x.iskonto; return r; };
  const sonrakiKademe = (v, a) => (v.kademeler || []).find((x) => x.min > a) || null;
  const koliMetni = (k, a) => { if (!(k.koli > 1) || !(a > 0)) return ''; const t = Math.floor(a / k.koli), r = a % k.koli; return t ? (t + ' koli' + (r ? ' + ' + r + ' adet' : '')) : ''; };
  const baslangic = (u) => u.varyantlar.reduce((m, v) => (!m || v.net_haric < m.net_haric ? v : m), null);
  const stokVar = (v) => v.stok == null || v.stok > 0;
  function kuralRozetleri(k, kisa) {
    const L = [];
    if (k.sadece_koli) L.push(rozet(kisa ? 'Koli ' + k.koli : 'Koli ile satılır · ' + k.koli + ' adet', 'koli', 'kutu'));
    else if (k.koli > 1) L.push(rozet('Koli içi ' + k.koli, 'koli', 'kutu'));
    if (k.min > 1 && !k.sadece_koli) L.push(rozet('En az ' + k.min + ' adet', 'not'));
    if (k.sadece_koli && k.min > k.koli) L.push(rozet('En az ' + k.min / k.koli + ' koli', 'not'));
    if (!k.sadece_koli && k.adim > 1) L.push(rozet(k.adim + "'er adet", 'not'));
    if (k.kademe && k.kademe.length) L.push(rozet('Adet indirimi', 'kademe', 'yuzde'));
    return L;
  }
  function kuralCumleleri(u) {
    const k = u.kural, L = [];
    if (k.sadece_koli) L.push(['kutu', 'Koli ile satılır: 1 koli = ' + k.koli + ' adet. Sipariş adedi ' + k.koli + "'nin katı olmalıdır."]);
    else if (k.koli > 1) L.push(['kutu', 'Koli içi ' + k.koli + ' adettir. Koli dışında adet ile de sipariş verebilirsiniz.']);
    if (k.sadece_koli && k.min > k.koli) L.push(['bilgi', 'En az ' + k.min / k.koli + ' koli (' + k.min + ' adet) sipariş verilir.']);
    else if (k.min > 1) L.push(['bilgi', 'En az ' + k.min + ' adet sipariş verilir.']);
    if (!k.sadece_koli && k.adim > 1) L.push(['bilgi', 'Adetler ' + k.adim + "'er artar (" + [0, 1, 2].map((i) => k.min + i * k.adim).join(', ') + '…).']);
    if (k.kademe.length && !u.varyantlar.every((v) => v.ozel)) L.push(['yuzde', k.kademe.map((x) => x.min + ' adet ve üzeri %' + x.iskonto).join(', ') + ' ek adet indirimi; bayi iskontonuzun üstüne uygulanır.']);
    if (!L.length) L.push(['bilgi', 'Adet ile sipariş verilir.']);
    L.push(['etiket', 'Fiyatlar KDV dahildir; KDV oranı %' + (u.kdv ?? 20) + '. KDV hariç tutar fiyatın altında ayrıca yazılır.']);
    return L;
  }

  // Adet seçici: eksi / kutu / artı. sifir: 0 değeri seçilebilir (tablolarda "seçilmedi").
  function adetSecici(k, bas, o = {}) {
    const adim = k.sadece_koli ? k.koli : k.adim;
    let deger = bas;
    const inp = h('input', { type: 'text', inputMode: 'numeric', autocomplete: 'off', value: String(bas), 'aria-label': o.etiket || 'Adet', class: 'adet-i' });
    const not = o.not ? h('small', { class: 'adet-not' }) : null;
    const eksi = h('button', { type: 'button', class: 'adet-b', 'aria-label': 'Azalt', tabIndex: -1 }, ik('eksi'));
    const arti = h('button', { type: 'button', class: 'adet-b', 'aria-label': 'Artır', tabIndex: -1 }, ik('arti'));
    const yaz = (v, sessiz) => {
      v = Math.floor(+String(v).replace(/\D/g, '') || 0);
      v = o.sifir && v <= 0 ? 0 : duzelt(k, v);
      const degisti = v !== deger; deger = v; inp.value = String(v);
      eksi.disabled = o.sifir ? v <= 0 : v <= k.min;
      if (not) not.textContent = koliMetni(k, v);
      if (!sessiz && o.degisti && degisti) o.degisti(v);
    };
    eksi.onclick = () => yaz(deger <= k.min ? (o.sifir ? 0 : k.min) : deger - adim);
    arti.onclick = () => yaz(deger < k.min ? k.min : deger + adim);
    inp.addEventListener('input', () => { inp.value = inp.value.replace(/\D/g, '').slice(0, 6); });
    inp.addEventListener('change', () => yaz(inp.value));
    inp.addEventListener('focus', () => inp.select());
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowUp') { e.preventDefault(); arti.onclick(); } else if (e.key === 'ArrowDown') { e.preventDefault(); eksi.onclick(); }
      else if (e.key === 'Enter') { e.preventDefault(); yaz(inp.value); o.enter && o.enter(deger); }
    });
    yaz(bas, true);
    const el = h('div', { class: 'adet' + (o.buyuk ? ' buyuk' : '') }, eksi, inp, arti);
    return { el: not ? h('div', { class: 'adet-k' }, el, not) : el, deger: () => { if (inp.value !== String(deger)) yaz(inp.value, true); return deger; }, yaz, inp };
  }

  // =============================================== adres seçici (il → ilçe → mahalle) ===============================================
  // Veri: /adres/iller.json → [[plaka, il]]; /adres/<plaka>.json → { ilçe: [[mahalle, posta kodu]] }. Liste yüklenemezse alanlar serbest metne döner.
  const ADRES = { iller: null, il: new Map() };
  const adresIller = () => ADRES.iller || (ADRES.iller = fetch('/adres/iller.json', { credentials: 'same-origin' }).then((r) => { if (!r.ok) throw new Error('il'); return r.json(); }).then((L) => (Array.isArray(L) ? L : [])).catch((e) => { ADRES.iller = null; throw e; }));
  const adresIl = (plaka) => { if (!ADRES.il.has(plaka)) ADRES.il.set(plaka, fetch('/adres/' + encodeURIComponent(plaka) + '.json', { credentials: 'same-origin' }).then((r) => { if (!r.ok) throw new Error('ilce'); return r.json(); }).catch((e) => { ADRES.il.delete(plaka); throw e; })); return ADRES.il.get(plaka); };
  let secNo = 0;
  // Aranabilir seçim kutusu: masaüstünde yazarak süzülür, dokunmatik/dar ekranda yerel select kullanılır
  function secKutu(o) {
    const id = o.id || 'sk' + (++secNo), yerel = window.matchMedia('(max-width: 860px), (pointer: coarse)').matches;
    let L = [], deger = '', acikMi = false, isaret = -1, F = [];
    const hata = h('small', { class: 'alan-h', id: id + '-h', hidden: true });
    if (yerel) {
      const s = h('select', { id, 'aria-describedby': id + '-h', onchange: () => { deger = s.value; o.degisti && o.degisti(deger); } });
      const ciz = () => rc(s, h('option', { value: '' }, o.bos || 'Seçin'), L.map((x) => h('option', { value: x, selected: x === deger }, x)));
      ciz();
      return { el: h('div', { class: 'alan sec-alan' }, h('label', { for: id }, o.etiket), s, hata), hata, liste(Y) { L = Y; if (!L.includes(deger)) deger = ''; ciz(); }, deger: () => deger, yaz(v) { deger = L.includes(v) ? v : ''; s.value = deger; }, kapali(b) { s.disabled = b; }, odak: () => s.focus(), kutu: s };
    }
    const inp = h('input', { id, type: 'text', autocomplete: 'off', spellcheck: false, role: 'combobox', 'aria-autocomplete': 'list', 'aria-expanded': 'false', 'aria-controls': id + '-l', 'aria-describedby': id + '-h', placeholder: o.bos || 'Seçin ya da yazın' });
    const ul = h('ul', { class: 'sec-l', id: id + '-l', role: 'listbox', hidden: true });
    const ac = (hepsi) => { const t = hepsi ? '' : tr(inp.value).trim(); F = (t ? L.filter((x) => tr(x).includes(t)).sort((a, b) => (tr(b).startsWith(t) - tr(a).startsWith(t))) : L).slice(0, 300); isaret = F.indexOf(deger); ciz(); ul.hidden = false; acikMi = true; inp.setAttribute('aria-expanded', 'true'); };
    const kapat = () => { ul.hidden = true; acikMi = false; inp.setAttribute('aria-expanded', 'false'); inp.removeAttribute('aria-activedescendant'); };
    const sec = (v) => { const d = v !== deger; deger = v; inp.value = v; kapat(); if (d) o.degisti && o.degisti(v); };
    const ciz = () => { rc(ul, F.length ? F.map((x, i) => h('li', { id: id + '-o' + i, role: 'option', class: i === isaret ? 'on' : '', 'aria-selected': String(x === deger), onmousedown: (e) => e.preventDefault(), onclick: () => sec(x) }, x)) : h('li', { class: 'sec-yok' }, 'Eşleşen kayıt yok'));
      if (isaret >= 0) { inp.setAttribute('aria-activedescendant', id + '-o' + isaret); const li = ul.children[isaret]; li && li.scrollIntoView({ block: 'nearest' }); } };
    inp.addEventListener('focus', () => { if (!inp.disabled) { inp.select(); ac(true); } });
    inp.addEventListener('input', () => ac(false));
    inp.addEventListener('blur', () => { const t = tr(inp.value).trim(); const tam = L.find((x) => tr(x) === t) || (t && F.length === 1 ? F[0] : null); if (tam) sec(tam); else { inp.value = deger; kapat(); } });
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!acikMi) return ac(true); if (!F.length) return; isaret = (isaret + (e.key === 'ArrowDown' ? 1 : -1) + F.length) % F.length; ciz(); }
      else if (e.key === 'Enter') { if (acikMi) { e.preventDefault(); if (isaret >= 0 && F[isaret]) sec(F[isaret]); else if (F.length === 1) sec(F[0]); } }
      else if (e.key === 'Escape') { if (acikMi) { e.preventDefault(); e.stopPropagation(); inp.value = deger; kapat(); } }
      else if (e.key === 'Tab' && acikMi && isaret >= 0 && F[isaret]) sec(F[isaret]);
    });
    const ok = h('button', { type: 'button', class: 'sec-ok', tabIndex: -1, 'aria-hidden': 'true', onmousedown: (e) => e.preventDefault(), onclick: () => { if (inp.disabled) return; acikMi ? kapat() : (inp.focus(), ac(true)); } }, ik('asagi', 'kucuk'));
    return { el: h('div', { class: 'alan sec-alan' }, h('label', { for: id }, o.etiket), h('div', { class: 'sec-k' }, inp, ok, ul), hata), hata, liste(Y) { L = Y; if (!L.includes(deger)) { deger = ''; inp.value = ''; } }, deger: () => deger, yaz(v) { deger = L.includes(v) ? v : ''; inp.value = deger; }, kapali(b) { inp.disabled = b; ok.disabled = b; if (b) kapat(); }, odak: () => inp.focus(), kutu: inp };
  }
  // Adres alanları: il, ilçe, mahalle (listeden), posta kodu (mahalleden dolar), açık adres. bas: { il, ilce, mahalle, posta_kodu, adres }
  function adresSecici(bas = {}, o = {}) {
    const p = o.on || 'ad' + (++secNo);
    const yerine = { il: null, ilce: null, mahalle: null }; let serbest = false, ilVeri = null, plaka = '', IL = [];
    const pk = h('input', { id: p + '-pk', type: 'text', inputMode: 'numeric', maxLength: 5, autocomplete: 'postal-code', value: bas.posta_kodu || '', 'aria-describedby': p + '-pk-h' });
    const pkH = h('small', { class: 'alan-h', id: p + '-pk-h', hidden: true });
    const acik = h('textarea', { id: p + '-acik', rows: 2, maxLength: 400, autocomplete: 'street-address', placeholder: 'Sokak / cadde, bina no, daire no', 'aria-describedby': p + '-acik-h' }); acik.value = bas.adres || '';
    const acikH = h('small', { class: 'alan-h', id: p + '-acik-h', hidden: true });
    const il = secKutu({ id: p + '-il', etiket: 'İl', bos: 'İl seçin', degisti: (v) => ilSec(v) });
    const ilce = secKutu({ id: p + '-ilce', etiket: 'İlçe', bos: 'Önce il seçin', degisti: (v) => ilceSec(v) });
    const mah = secKutu({ id: p + '-mah', etiket: 'Mahalle', bos: 'Önce ilçe seçin', degisti: (v) => mahSec(v) });
    ilce.kapali(true); mah.kapali(true);
    const durum = h('small', { class: 'ip adr-durum', role: 'status' });
    const kutu = h('div', { class: 'adr-sec' + (o.sinif ? ' ' + o.sinif : '') }, h('div', { class: 'adr-sec-u' }, il.el, ilce.el, mah.el),
      h('div', { class: 'adr-sec-a' }, h('div', { class: 'alan adr-acik' }, h('label', { for: p + '-acik' }, 'Açık adres'), acik, acikH), h('div', { class: 'alan adr-pk' }, h('label', { for: p + '-pk' }, 'Posta kodu'), pk, pkH)), durum);
    pk.addEventListener('input', () => { pk.value = pk.value.replace(/\D/g, '').slice(0, 5); o.degisti && o.degisti(); });
    acik.addEventListener('input', () => { if (!acikH.hidden) dogrula(['adres']); o.degisti && o.degisti(); });
    acik.addEventListener('blur', () => acik.value.trim() && dogrula(['adres']));
    async function ilSec(v, ilk) {
      plaka = (IL.find((x) => x[1] === v) || [])[0] || ''; ilVeri = null;
      ilce.liste([]); mah.liste([]); ilce.kapali(true); mah.kapali(true); if (!ilk) pk.value = '';
      if (v) temizle('il');
      if (!plaka) { o.degisti && o.degisti(); return; }
      durum.textContent = 'İlçeler yükleniyor…';
      try { ilVeri = await adresIl(plaka); } catch (e) { durum.textContent = 'İlçe listesi yüklenemedi; sayfayı yenileyip tekrar deneyin.'; return; }
      if ((IL.find((x) => x[1] === il.deger()) || [])[0] !== plaka) return;
      durum.textContent = '';
      ilce.liste(Object.keys(ilVeri).sort((a, b) => a.localeCompare(b, 'tr'))); ilce.kapali(false);
      if (ilk && bas.ilce) { ilce.yaz(bas.ilce); if (ilce.deger()) ilceSec(ilce.deger(), true); }
      o.degisti && o.degisti();
    }
    function ilceSec(v, ilk) {
      const M = (ilVeri && ilVeri[v]) || []; mah.liste(M.map((x) => x[0])); mah.kapali(!M.length); if (!ilk) pk.value = '';
      if (v) temizle('ilce');
      if (ilk && bas.mahalle) { mah.yaz(bas.mahalle); }
      o.degisti && o.degisti();
    }
    function mahSec(v) { const x = ((ilVeri && ilVeri[ilce.deger()]) || []).find((y) => y[0] === v); if (x && x[1]) { pk.value = x[1]; temizle('pk'); } if (v) temizle('mah'); o.degisti && o.degisti(); }
    // il listesi
    adresIller().then((L) => { IL = L; il.liste(L.map((x) => x[1]).sort((a, b) => a.localeCompare(b, 'tr'))); if (bas.il) { il.yaz(bas.il); if (il.deger()) ilSec(il.deger(), true); } })
      .catch(() => { serbest = true; durum.textContent = 'İl ve ilçe listesi yüklenemedi; adres bilgilerini yazarak girin.';
        const yaz = (k, et, v, ac) => { const i = h('input', { id: p + '-' + k, type: 'text', maxLength: 80, value: v || '', autocomplete: ac || null, oninput: () => o.degisti && o.degisti() }); yerine[k] = i; return h('div', { class: 'alan' }, h('label', { for: p + '-' + k }, et), i, h('small', { class: 'alan-h', hidden: true })); };
        rc(kutu.firstChild, yaz('il', 'İl', bas.il, 'address-level1'), yaz('ilce', 'İlçe', bas.ilce, 'address-level2'), yaz('mahalle', 'Mahalle', bas.mahalle)); o.degisti && o.degisti(); });
    const deger = () => serbest ? { il: yerine.il.value.trim(), ilce: yerine.ilce.value.trim(), mahalle: yerine.mahalle.value.trim(), posta_kodu: pk.value.trim(), adres: acik.value.trim() }
      : { il: il.deger(), ilce: ilce.deger(), mahalle: mah.deger(), posta_kodu: pk.value.trim(), adres: acik.value.trim() };
    const goster = (hEl, m, kutuEl) => { hEl.textContent = m || ''; hEl.hidden = !m; if (kutuEl) kutuEl.setAttribute('aria-invalid', m ? 'true' : 'false'); };
    function temizle(k) { if (k === 'il') goster(il.hata, '', il.kutu); if (k === 'ilce') goster(ilce.hata, '', ilce.kutu); if (k === 'mah') goster(mah.hata, '', mah.kutu); if (k === 'pk') goster(pkH, '', pk); }
    // Hataları alanların altında gösterir; ilk hatalı alanı döndürür
    function dogrula(sadece) {
      const d = deger(), H = [];
      const kont = (k, kosul, m, hEl, el) => { if (sadece && !sadece.includes(k)) return; goster(hEl, kosul ? '' : m, el); if (!kosul) H.push(el); };
      if (serbest) { for (const [k, m] of [['il', 'İl gerekli.'], ['ilce', 'İlçe gerekli.']]) kont(k, !!d[k], m, yerine[k].nextSibling, yerine[k]); }
      else { kont('il', !!d.il, 'İl seçin.', il.hata, il.kutu); kont('ilce', !!d.ilce, 'İlçe seçin.', ilce.hata, ilce.kutu); if (!o.mahalleIstege) kont('mahalle', !!d.mahalle || mah.kutu.disabled && !!d.ilce, 'Mahalle seçin.', mah.hata, mah.kutu); }
      kont('adres', d.adres.length >= 8, d.adres ? 'Sokak, bina ve daire numarasıyla açık adresi yazın.' : 'Açık adres gerekli.', acikH, acik);
      kont('posta_kodu', !d.posta_kodu || /^\d{5}$/.test(d.posta_kodu), 'Posta kodu 5 haneli olmalı.', pkH, pk);
      return H[0] || null;
    }
    const tamam = () => { const d = deger(); return !!(d.il && d.ilce && (serbest || o.mahalleIstege || d.mahalle || mah.kutu.disabled) && d.adres.length >= 8 && (!d.posta_kodu || /^\d{5}$/.test(d.posta_kodu))); };
    return { el: kutu, deger, dogrula, tamam };
  }
  const adresMetni = (a) => [a.mahalle, a.adres].filter(Boolean).join(', ') + ' ' + [a.posta_kodu, [a.ilce, a.il].filter(Boolean).join(' / ')].filter(Boolean).join(' ');

  // =============================================== sepet (tarayıcıda) ===============================================
  const sk = () => 'hb_sepet_' + (BEN ? BEN.id : '');
  const sepetAl = () => { try { const L = JSON.parse(localStorage.getItem(sk()) || '[]'); return Array.isArray(L) ? L.filter((x) => x && x.sku && x.adet > 0) : []; } catch (e) { return []; } };
  const sepetYaz = (L) => { try { localStorage.setItem(sk(), JSON.stringify(L.filter((x) => x.adet > 0))); } catch (e) { /* depolama dolu */ } sayac(); };
  function sepeteEkle(satirlar, o = {}) {
    const L = sepetAl(); let n = 0, adet = 0;
    for (const { sku, adet: a } of satirlar) {
      if (!(a > 0)) continue;
      const s = SKU.get(sku), x = L.find((y) => y.sku === sku);
      let yeni = (x ? x.adet : 0) + a; if (s) yeni = duzelt(s.u.kural, yeni);
      if (x) x.adet = yeni; else L.push({ sku, adet: yeni });
      n++; adet += a;
    }
    sepetYaz(L);
    if (!n || o.sessiz) return n;
    const s = satirlar.length === 1 ? SKU.get(satirlar[0].sku) : null;
    const m = s ? [h('strong', null, 'Sepete eklendi'), h('span', null, s.u.ad + (s.v.ad ? ' · ' + s.v.ad : '') + ' · ' + satirlar[0].adet + ' adet')] : [h('strong', null, n + ' ürün sepete eklendi'), h('span', null, 'Toplam ' + adet + ' adet')];
    bildir(m, 'y', h('a', { class: 'btn kucuk', href: '#/sepet' }, 'Sepete git'));
    K.sepetBtn && (K.sepetBtn.classList.remove('vur'), void K.sepetBtn.offsetWidth, K.sepetBtn.classList.add('vur'));
    return n;
  }
  function sepetOzet() {
    const L = sepetAl(); let t = 0;
    for (const x of L) { const s = SKU.get(x.sku); if (s) t += birimDahil(s.v, x.adet) * x.adet; }
    return { n: L.length, t: yuv(t) };
  }
  function sayac() {
    const o = sepetOzet();
    if (K.sepetN) { K.sepetN.textContent = o.n; K.sepetN.hidden = !o.n; }
    if (K.sepetT) K.sepetT.textContent = o.n ? tl(o.t) : 'Boş';
    if (K.altSepetN) { K.altSepetN.textContent = o.n; K.altSepetN.hidden = !o.n; }
  }

  // =============================================== veri ===============================================
  function katalogAl() {
    if (KATALOG) return Promise.resolve(KATALOG);
    if (!katalogSoz) katalogSoz = api('/katalog').then((d) => {
      KATALOG = d.urunler; SKU = new Map(); KATS = Array.isArray(d.kategoriler) ? d.kategoriler : null; megaA = null;
      for (const u of KATALOG) { u._ara = tr([u.ad, u.marka, u.kategori, u.alt, ...u.varyantlar.map((v) => v.sku + ' ' + v.ad)].join(' ')); for (const v of u.varyantlar) SKU.set(v.sku, { u, v }); }
      sayac(); return KATALOG;
    }).catch((e) => { katalogSoz = null; throw e; });
    return katalogSoz;
  }
  async function benYenile() { const d = await api('/ben'); BEN = d.bayi; AYAR = d.ayar || {}; CSRF = d.csrf; }
  // Kategori ağacı: sıra sunucudan (katalog.kategoriler) gelirse o sıra, yoksa ürün sayısına göre
  function kategoriAgaci(U) {
    const M = new Map();
    for (const u of U) {
      const k = u.kategori || 'Diğer'; if (!M.has(k)) M.set(k, { ad: k, n: 0, alt: new Map(), img: '', gorsel: '' });
      const x = M.get(k); x.n++; if (!x.img && u.img) x.img = u.img;
      if (u.alt) { if (!x.alt.has(u.alt)) x.alt.set(u.alt, { ad: u.alt, n: 0, img: '' }); const a = x.alt.get(u.alt); a.n++; if (!a.img && u.img) a.img = u.img; }
    }
    const sira = new Map();
    if (KATS) KATS.forEach((k, i) => { const ad = typeof k === 'string' ? k : k && k.ad; if (!ad) return; sira.set(ad, k.sira != null && isFinite(+k.sira) ? +k.sira : i); const x = M.get(ad); if (x && k.gorsel && typeof k.gorsel === 'string') x.gorsel = k.gorsel; });
    return [...M.values()].sort((a, b) => sira.size ? ((sira.has(a.ad) ? sira.get(a.ad) : 1e6) - (sira.has(b.ad) ? sira.get(b.ad) : 1e6) || b.n - a.n) : b.n - a.n)
      .map((x) => ({ ...x, alt: [...x.alt.values()].sort((a, b) => b.n - a.n) }));
  }
  const katLink = (kat, alt) => '#/urunler?' + new URLSearchParams({ kat, ...(alt ? { alt } : {}) });
  function urunAra(U, q, sinir = 8) {
    const t = tr(q).trim(); if (!t) return [];
    const P = t.split(/\s+/);
    const R = [];
    for (const u of U) {
      if (!P.every((p) => u._ara.includes(p))) continue;
      const ad = tr(u.ad), v = u.varyantlar.find((x) => tr(x.sku) === t || tr(x.sku).startsWith(t));
      R.push({ u, v, p: (v ? 0 : ad.startsWith(t) ? 1 : ad.includes(t) ? 2 : 3) });
    }
    return R.sort((a, b) => a.p - b.p || a.u.ad.localeCompare(b.u.ad, 'tr')).slice(0, sinir);
  }

  // =============================================== kabuk ===============================================
  const MENU = [['ana', '#/', 'ev', 'Ana sayfa'], ['urunler', '#/urunler', 'izgara', 'Ürünler'], ['hizli', '#/hizli', 'simsek', 'Hızlı sipariş'], ['siparisler', '#/siparisler', 'kutu', 'Siparişlerim'], ['cari', '#/cari', 'defter', 'Cari hesap']];
  // Gerçek logo; dosya yüklenemezse yazı ile yetinilir
  function logo(koyu) {
    const im = h('img', { src: '/s/logo-hasturk.webp', alt: 'HasTürk Gübre', width: 150, height: 39, class: 'logo-r', decoding: 'async' });
    im.addEventListener('error', () => im.replaceWith(h('span', { class: 'logo-m', 'aria-hidden': 'true' }, 'H'), h('b', { class: 'logo-ad' }, 'HasTürk')), { once: true });
    return h('a', { class: 'logo' + (koyu ? ' koyu' : ''), href: '#/', 'aria-label': 'HasTürk Bayi ana sayfa' }, h('span', { class: 'logo-g' }, im), h('span', { class: 'logo-y' }, h('b', null, 'Bayi'), h('small', null, 'Sipariş portalı')));
  }
  // Etkin iskontolar: sunucu iskontolar alanını gönderiyorsa onu, yoksa eski alanları kullanır
  function iskontolar() {
    const I = (BEN && BEN.iskontolar) || {};
    const temiz = (o) => Object.entries(o || {}).filter(([, v]) => v !== '' && v != null && +v > 0).map(([ad, v]) => [ad, +v]).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'tr'));
    return { genel: +(I.genel ?? (BEN && BEN.iskonto) ?? 0) || 0, kategori: temiz(I.kategori), marka: temiz(I.marka || (BEN && BEN.marka_iskonto)) };
  }
  const hoverVar = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const mobil = () => window.matchMedia('(max-width: 860px)').matches;

  function kabuk() {
    if (document.getElementById('kabuk')) return;
    // --- arama (kategori kapsamlı) ---
    const kapsam = h('select', { class: 'ara-kapsam', 'aria-label': 'Arama kapsamı', onchange: () => { kapsamGenislik(); if (araI.value.trim()) araCiz(); } }, h('option', { value: '' }, 'Tüm ürünler'));
    const kapsamGenislik = () => { const t = kapsam.options[kapsam.selectedIndex] ? kapsam.options[kapsam.selectedIndex].text : ''; kapsam.style.width = Math.min(190, Math.max(96, t.length * 7.6 + 40)) + 'px'; };
    const araI = h('input', { type: 'search', placeholder: 'Ürün adı ya da ürün kodu ile arayın', 'aria-label': 'Ürün ara', autocomplete: 'off', enterKeyHint: 'search', role: 'combobox', 'aria-expanded': 'false', 'aria-controls': 'ara-son' });
    const araS = h('div', { class: 'ara-son', id: 'ara-son', role: 'listbox', hidden: true });
    let araSec = -1, araL = [];
    const araKapat = () => { araS.hidden = true; araI.setAttribute('aria-expanded', 'false'); araSec = -1; };
    const araGit = (q) => { araKapat(); araI.blur(); location.hash = '#/urunler?' + new URLSearchParams({ q, ...(kapsam.value ? { kat: kapsam.value } : {}) }); };
    async function araCiz() {
      const q = araI.value.trim(); if (!q) return araKapat();
      const U = await katalogAl().catch(() => []); araL = urunAra(kapsam.value ? U.filter((u) => u.kategori === kapsam.value) : U, q, 7); araSec = -1;
      rc(araS, araL.length ? [
        araL.map(({ u, v }, i) => { const b = v || baslangic(u); return h('a', { class: 'ara-s', role: 'option', href: '#/urun/' + encodeURIComponent(u.slug), 'data-i': i, onclick: araKapat },
          h('span', { class: 'ara-g' }, resim(u.img, '', 180)), h('span', { class: 'ara-m' }, h('strong', null, u.ad), h('small', null, v ? v.sku + (v.ad ? ' · ' + v.ad : '') : u.kategori + ' · ' + u.varyantlar.length + ' seçenek')),
          h('span', { class: 'ara-f' }, h('small', null, v ? 'Birim, KDV dahil' : 'Başlangıç, KDV dahil'), para(b.net))); }),
        h('button', { type: 'button', class: 'ara-tum', onclick: () => araGit(q) }, kapsam.value ? kapsam.value + ' içinde tüm sonuçlar' : 'Tüm sonuçları gör', ik('sag'))]
        : h('div', { class: 'ara-yok' }, h('strong', null, 'Sonuç bulunamadı'), h('span', null, kapsam.value ? 'Kapsamı “Tüm ürünler” yapın ya da ürün kodunu deneyin.' : 'Ürün adının bir kısmını ya da ürün kodunu deneyin.')));
      araS.hidden = false; araI.setAttribute('aria-expanded', 'true');
    }
    let az; araI.addEventListener('input', () => { clearTimeout(az); az = setTimeout(araCiz, 90); });
    araI.addEventListener('focus', () => { if (araI.value.trim()) araCiz(); });
    araI.addEventListener('keydown', (e) => {
      const S = [...araS.querySelectorAll('.ara-s')];
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { if (!S.length) return; e.preventDefault(); araSec = (araSec + (e.key === 'ArrowDown' ? 1 : -1) + S.length) % S.length; S.forEach((x, i) => x.classList.toggle('on', i === araSec)); S[araSec].scrollIntoView({ block: 'nearest' }); }
      else if (e.key === 'Enter') { e.preventDefault(); if (araSec >= 0 && S[araSec]) { location.hash = S[araSec].getAttribute('href'); araKapat(); araI.blur(); } else if (araI.value.trim()) araGit(araI.value.trim()); }
      else if (e.key === 'Escape') { araKapat(); }
    });
    const ara = h('form', { class: 'ust-ara', role: 'search', onsubmit: (e) => { e.preventDefault(); if (araI.value.trim()) araGit(araI.value.trim()); } },
      h('span', { class: 'ara-kapsam-k' }, kapsam, ik('asagi', 'kucuk')), h('span', { class: 'ara-alan' }, ik('ara'), araI), h('button', { type: 'submit', class: 'ara-git' }, 'Ara'), araS);
    K.araI = araI; K.kapsam = kapsam; K.kapsamGenislik = kapsamGenislik; kapsamGenislik();

    // --- hesap menüsü ---
    const hesapP = h('div', { class: 'acilir hesap-p', hidden: true });
    const hesapB = h('button', { type: 'button', class: 'ust-hesap', 'aria-haspopup': 'true', 'aria-expanded': 'false' }, h('span', { class: 'avatar', 'aria-hidden': 'true' }), h('span', { class: 'uh-m' }, h('small', null, 'Hesabım'), h('strong', null)), ik('asagi', 'kucuk'));
    hesapB.onclick = (e) => { e.stopPropagation(); acilirAc(hesapP, hesapB); };

    // --- sepet ve mini sepet ---
    K.sepetN = h('span', { class: 'sepet-n', hidden: true }); K.sepetT = h('small', null, 'Boş');
    K.sepetBtn = h('a', { class: 'ust-sepet', href: '#/sepet', 'aria-label': 'Sepet', 'aria-haspopup': 'true', 'aria-expanded': 'false' }, h('span', { class: 'sepet-i' }, ik('sepet'), K.sepetN), h('span', { class: 'us-m' }, h('strong', null, 'Sepet'), K.sepetT));
    K.mini = h('div', { class: 'acilir mini-sepet', hidden: true, role: 'dialog', 'aria-label': 'Sepet özeti' });
    const sepetK = h('div', { class: 'sepet-k' }, K.sepetBtn, K.mini);
    let miniZ;
    const miniAc = () => { clearTimeout(miniZ); if (!hoverVar() || mobil() || document.body.dataset.sayfa === 'sepet') return; if (K.mini.hidden) { miniCiz(); document.querySelectorAll('.acilir:not([hidden])').forEach((p) => p !== K.mini && acilirKapat(p)); K.mini.hidden = false; K.sepetBtn.setAttribute('aria-expanded', 'true'); } };
    const miniKapat = (hemen) => { clearTimeout(miniZ); miniZ = setTimeout(() => acilirKapat(K.mini), hemen ? 0 : 220); };
    sepetK.addEventListener('mouseenter', () => { clearTimeout(miniZ); miniZ = setTimeout(miniAc, 120); });
    sepetK.addEventListener('mouseleave', () => miniKapat());
    sepetK.addEventListener('focusin', miniAc);
    sepetK.addEventListener('focusout', (e) => { if (!sepetK.contains(e.relatedTarget)) miniKapat(true); });

    // --- mobil çekmece düğmesi ---
    const menuB = h('button', { type: 'button', class: 'ust-menu', 'aria-label': 'Menüyü aç', onclick: () => cekmeceAc() }, h('span', { class: 'hb' }, h('i'), h('i'), h('i')));

    // --- üst şerit (yardımcı satır) ---
    K.serit = h('div', { class: 'hesap-serit', 'aria-label': 'Hesap özeti' });
    K.nav = {};
    K.yardim = h('span', { class: 'u0-yardim' });
    const u0 = h('div', { class: 'ust-0' }, h('div', { class: 'ic' }, K.serit,
      h('nav', { class: 'u0-l', 'aria-label': 'Hesap bağlantıları' },
        (K.nav.siparisler = h('a', { href: '#/siparisler' }, 'Siparişlerim')), (K.nav.cari = h('a', { href: '#/cari' }, 'Cari hesap')), (K.nav.hesap = h('a', { href: '#/hesap' }, 'Hesabım')), K.yardim,
        h('button', { type: 'button', class: 'u0-cikis', onclick: cikis }, ik('cikis'), 'Çıkış'))));

    // --- kategori çubuğu ve mega menü ---
    K.katP = h('div', { class: 'acilir kat-p', hidden: true });
    K.katB = h('button', { type: 'button', class: 'kat-tum', 'aria-haspopup': 'true', 'aria-expanded': 'false' }, h('span', { class: 'hb' }, h('i'), h('i'), h('i')), h('span', null, 'Tüm kategoriler'), ik('asagi', 'kucuk'));
    K.katBar = h('nav', { class: 'kat-bar', 'aria-label': 'Kategoriler' });
    K.katB.onclick = async (e) => { e.stopPropagation(); await megaHazirla(); if (!K.katP.hidden && K.katP.dataset.hover) { delete K.katP.dataset.hover; return; } acilirAc(K.katP, K.katB); };
    K.nav.hizli = h('a', { class: 'u2-hizli', href: '#/hizli' }, ik('simsek'), h('span', null, 'Hızlı sipariş'));
    K.nav.urunler = K.katB;
    const u2 = h('div', { class: 'ust-2' }, h('div', { class: 'ic' }, K.katB, K.katBar, K.nav.hizli, K.katP));
    // fareyle üzerine gelince açılan mega menü (yalnız fare kullanan geniş ekranlarda)
    let megaZ;
    const megaHoverAc = (kat) => { clearTimeout(megaZ); megaZ = setTimeout(async () => { await megaHazirla(); if (kat) megaSec(kat); if (K.katP.hidden) { document.querySelectorAll('.acilir:not([hidden])').forEach(acilirKapat); K.katP.hidden = false; K.katP.dataset.hover = '1'; K.katB.setAttribute('aria-expanded', 'true'); } }, 160); };
    u2.addEventListener('mouseleave', () => { clearTimeout(megaZ); if (K.katP.dataset.hover) megaZ = setTimeout(() => { acilirKapat(K.katP); delete K.katP.dataset.hover; }, 260); });
    u2.addEventListener('mouseenter', () => { if (!K.katP.hidden) clearTimeout(megaZ); });
    K.katB.addEventListener('mouseenter', () => { if (hoverVar()) megaHoverAc(null); });
    K.katBar.addEventListener('mouseover', (e) => { const a = e.target.closest('a[data-kat]'); if (a && hoverVar()) megaHoverAc(a.dataset.kat); });
    K.katBar.addEventListener('mouseleave', () => { if (K.katP.hidden) clearTimeout(megaZ); });

    K.duyuru = h('div', { class: 'duyuru', hidden: true });
    K.ana = h('main', { class: 'ana', id: 'icerik', tabIndex: -1 });
    K.ilerleme = h('div', { class: 'ilerleme', 'aria-hidden': 'true' });
    K.alt = {};
    K.altSepetN = h('span', { class: 'sepet-n', hidden: true });
    const altNav = h('nav', { class: 'alt-nav', 'aria-label': 'Alt menü' },
      [['ana', '#/', 'ev', 'Ana sayfa'], ['urunler', '#/urunler', 'izgara', 'Ürünler'], ['hizli', '#/hizli', 'simsek', 'Hızlı'], ['sepet', '#/sepet', 'sepet', 'Sepet'], ['hesap', '#/hesap', 'kul', 'Hesabım']]
        .map(([k, u, i, ad]) => (K.alt[k] = h('a', { href: u }, h('span', { class: 'sepet-i' }, ik(i), k === 'sepet' ? K.altSepetN : null), h('span', null, ad)))));
    K.altBilgi = h('footer', { class: 'alt-bilgi' });
    K.cekmece = h('div', { class: 'cekmece', hidden: true });
    rc($app, h('div', { id: 'kabuk' }, h('a', { class: 'atla', href: '#icerik', onclick: (e) => { e.preventDefault(); K.ana.focus(); } }, 'İçeriğe geç'), K.ilerleme, K.duyuru,
      h('header', { class: 'ust' }, u0,
        h('div', { class: 'ust-1' }, h('div', { class: 'ic' }, menuB, logo(), ara, h('div', { class: 'ust-sag' }, h('div', { class: 'hesap-k' }, hesapB, hesapP), sepetK))),
        u2),
      K.ana, K.altBilgi, altNav, K.cekmece));
    K.hesapB = hesapB; K.hesapP = hesapP;
    document.addEventListener('click', (e) => { document.querySelectorAll('.acilir:not([hidden])').forEach((p) => { if (!p.parentNode.contains(e.target)) acilirKapat(p); }); if (!ara.contains(e.target)) araKapat(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { document.querySelectorAll('.acilir:not([hidden])').forEach(acilirKapat); if (!K.cekmece.hidden) cekmeceKapat(); } });
    let rz; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(katBarSigdir, 120); });
    kabukGuncelle();
    katalogAl().then(katBarCiz).catch(() => 0);
  }
  function acilirAc(p, b) { const ac = p.hidden; document.querySelectorAll('.acilir:not([hidden])').forEach(acilirKapat); if (ac) { p.hidden = false; b.setAttribute('aria-expanded', 'true'); } }
  function acilirKapat(p) { p.hidden = true; delete p.dataset.hover; const b = p === K.katP ? K.katB : p === K.mini ? K.sepetBtn : p.parentNode.querySelector('[aria-expanded]'); b && b.setAttribute('aria-expanded', 'false'); }

  // Kategori çubuğu: üst kategoriler; sığmayanlar "Diğer" altında mega menüye bırakılır
  function katBarCiz() {
    if (!K.katBar || !KATALOG) return;
    const A = kategoriAgaci(KATALOG);
    rc(K.katBar, A.map((k) => h('a', { href: katLink(k.ad), 'data-kat': k.ad }, k.ad)), (K.katDiger = h('button', { type: 'button', class: 'kat-diger', hidden: true, onclick: async (e) => { e.stopPropagation(); await megaHazirla(); acilirAc(K.katP, K.katB); } }, h('span'), ik('asagi', 'kucuk'))));
    if (K.kapsam) { const v = K.kapsam.value; rc(K.kapsam, h('option', { value: '' }, 'Tüm ürünler'), A.map((k) => h('option', { value: k.ad, selected: k.ad === v }, k.ad))); K.kapsamGenislik(); }
    katBarAktif(); requestAnimationFrame(katBarSigdir);
  }
  function katBarSigdir() {
    const bar = K.katBar; if (!bar || !bar.isConnected || !K.katDiger) return;
    const L = [...bar.querySelectorAll('a')]; L.forEach((a) => (a.hidden = false)); K.katDiger.hidden = true;
    if (bar.scrollWidth <= bar.clientWidth + 1) return;
    K.katDiger.hidden = false; const yer = bar.clientWidth - K.katDiger.offsetWidth - 8; let gizli = 0;
    for (const a of L) if (a.offsetLeft + a.offsetWidth > yer) { a.hidden = true; gizli++; }
    K.katDiger.firstChild.textContent = 'Diğer (' + gizli + ')';
  }
  function katBarAktif() {
    if (!K.katBar) return;
    const [p, q] = (location.hash.slice(1) || '/').split('?'), kat = p.startsWith('/urunler') ? new URLSearchParams(q || '').get('kat') : null;
    K.katBar.querySelectorAll('a').forEach((a) => a.classList.toggle('on', !!kat && a.dataset.kat === kat));
  }
  // Mega menü: solda üst kategoriler, sağda seçili kategorinin alt grupları (görsel ve ürün sayısıyla)
  let megaA = null;
  async function megaHazirla() {
    if (megaA && K.katP.childNodes.length) return;
    const U = await katalogAl().catch(() => null); if (!U) return;
    megaA = kategoriAgaci(U);
    K.megaSol = h('div', { class: 'mm-sol', role: 'menu' }); K.megaSag = h('div', { class: 'mm-sag' });
    rc(K.megaSol, megaA.map((k) => h('a', { href: katLink(k.ad), role: 'menuitem', 'data-kat': k.ad, onmouseenter: () => megaSec(k.ad), onfocus: () => megaSec(k.ad), onclick: () => acilirKapat(K.katP) },
      h('span', { class: 'mm-g' }, resim(k.gorsel || k.img, '', 180)), h('span', { class: 'mm-ad' }, k.ad), h('em', null, k.n), ik('sag', 'kucuk'))));
    rc(K.katP, h('div', { class: 'mm' }, K.megaSol, K.megaSag),
      h('div', { class: 'kat-p-alt' }, h('a', { href: '#/urunler', onclick: () => acilirKapat(K.katP) }, 'Tüm ürünler (' + U.length + ')', ik('sag')), h('a', { href: '#/hizli', onclick: () => acilirKapat(K.katP) }, 'Ürün koduyla hızlı sipariş', ik('sag')),
        h('span', { class: 'ip' }, megaA.length + ' kategori')));
    megaSec(megaA[0] && megaA[0].ad);
  }
  function megaSec(ad) {
    const k = megaA && megaA.find((x) => x.ad === ad); if (!k) return;
    K.megaSol.querySelectorAll('a').forEach((a) => a.classList.toggle('on', a.dataset.kat === ad));
    const kapat = () => acilirKapat(K.katP);
    const urunler = KATALOG.filter((u) => u.kategori === ad).slice(0, 8);
    rc(K.megaSag, h('div', { class: 'mm-bas' }, h('div', null, h('strong', null, k.ad), h('small', null, k.n + ' ürün' + (k.alt.length ? ' · ' + k.alt.length + ' ürün grubu' : ''))), h('a', { class: 'bag', href: katLink(k.ad), onclick: kapat }, 'Tümünü gör', ik('sag'))),
      k.alt.length ? h('div', { class: 'mm-izgara' }, k.alt.map((a) => h('a', { class: 'mm-k', href: katLink(k.ad, a.ad), onclick: kapat }, h('span', { class: 'mm-kg' }, resim(a.img, '', 180)), h('span', null, h('strong', null, a.ad), h('small', null, a.n + ' ürün')))))
        : h('div', { class: 'mm-izgara' }, urunler.map((u) => h('a', { class: 'mm-k', href: '#/urun/' + encodeURIComponent(u.slug), onclick: kapat }, h('span', { class: 'mm-kg' }, resim(u.img, '', 180)), h('span', null, h('strong', null, u.ad), h('small', null, u.varyantlar.length > 1 ? u.varyantlar.length + ' seçenek' : (u.varyantlar[0].ad || u.varyantlar[0].sku)))))));
  }

  // Mini sepet: satırlar, tahmini toplam, sepete git
  function miniCiz() {
    if (!K.mini) return;
    const L = sepetAl(), o = sepetOzet();
    if (!L.length) return rc(K.mini, h('div', { class: 'ms-bos' }, h('div', { class: 'bos-ik' }, ik('sepet')), h('strong', null, 'Sepetiniz boş'), h('p', null, 'Katalogdan ya da ürün koduyla hızlı sipariş ekranından ürün ekleyin.'), h('div', { class: 'ms-e' }, btn('Hızlı sipariş', { href: '#/hizli', ik: 'simsek', c: 'kucuk' }))));
    const G = L.slice(0, 5);
    rc(K.mini, h('div', { class: 'ms-bas' }, h('strong', null, 'Sepetiniz'), h('span', null, L.length + ' kalem')),
      h('ul', { class: 'ms-l' }, G.map((x) => { const s = SKU.get(x.sku); if (!s) return h('li', { class: 'ms-s' }, h('span', { class: 'ms-g' }, bosGorsel()), h('span', { class: 'ms-m' }, h('strong', null, x.sku), h('small', null, x.adet + ' adet')), h('span'));
        const b = birimDahil(s.v, x.adet);
        return h('li', { class: 'ms-s' }, h('a', { class: 'ms-g', href: '#/urun/' + encodeURIComponent(s.u.slug), tabIndex: -1 }, resim(s.u.img, '', 180)),
          h('span', { class: 'ms-m' }, h('a', { href: '#/urun/' + encodeURIComponent(s.u.slug) }, s.u.ad), h('small', null, (s.v.ad || 'Standart') + ' · ' + x.adet + ' × ' + tl(b))),
          h('span', { class: 'ms-t' }, para(yuv(b * x.adet))),
          h('button', { type: 'button', class: 'ms-sil', 'aria-label': 'Sepetten çıkar: ' + s.u.ad, onclick: (e) => { e.stopPropagation(); sepetYaz(sepetAl().filter((y) => y.sku !== x.sku)); miniCiz(); if (document.body.dataset.sayfa === 'sepet') sepet({ yenile: true }); } }, ik('kapat'))); })),
      L.length > G.length ? h('p', { class: 'ms-fazla' }, '+' + (L.length - G.length) + ' kalem daha') : null,
      h('div', { class: 'ms-top' }, h('span', null, 'Toplam', h('small', null, 'KDV dahil, tahmini')), h('strong', null, tl(o.t))),
      h('div', { class: 'ms-e' }, btn('Sepete git', { href: '#/sepet', c: 'ana-b genis' }), btn('Hızlı sipariş', { href: '#/hizli', ik: 'simsek' })),
      h('p', { class: 'ip ms-ip' }, 'Kesin tutar sepette, adet indirimleri ve gönderim seçimiyle hesaplanır.'));
  }

  // Mobil çekmece: kategoriler (açılır) ve hesap bağlantıları
  async function cekmeceAc() {
    const c = K.cekmece, onceki = document.activeElement;
    const U = await katalogAl().catch(() => []), A = kategoriAgaci(U), H = BEN.hesap || {}, I = iskontolar();
    const xB = h('button', { type: 'button', class: 'ck-x', 'aria-label': 'Menüyü kapat', onclick: () => cekmeceKapat() }, ik('kapat'));
    const kapat = () => cekmeceKapat(true);
    const lnk = (u, i, m) => h('a', { href: u, onclick: kapat }, ik(i), h('span', null, m));
    rc(c, h('div', { class: 'ck-zemin', onclick: () => cekmeceKapat() }),
      h('aside', { class: 'ck-p', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Menü' },
        h('div', { class: 'ck-bas' }, logo(), xB),
        h('div', { class: 'ck-firma' }, h('span', { class: 'avatar' }, (BEN.firma || '?').trim().charAt(0).toLocaleUpperCase('tr')), h('div', null, h('strong', null, BEN.firma), h('small', null, [H.ad, I.genel ? 'Genel iskonto %' + I.genel : ''].filter(Boolean).join(' · ')))),
        h('div', { class: 'ck-b' }, h('h3', null, 'Kategoriler'),
          h('a', { class: 'ck-kat', href: '#/urunler', onclick: kapat }, h('span', null, 'Tüm ürünler'), h('em', null, U.length)),
          A.map((k) => { const alt = k.alt.length ? h('div', { class: 'ck-alt', hidden: true }, k.alt.map((a) => h('a', { href: katLink(k.ad, a.ad), onclick: kapat }, h('span', null, a.ad), h('em', null, a.n)))) : null;
            const ac = alt ? h('button', { type: 'button', class: 'ck-ac', 'aria-expanded': 'false', 'aria-label': k.ad + ' alt grupları', onclick: (e) => { alt.hidden = !alt.hidden; e.currentTarget.setAttribute('aria-expanded', String(!alt.hidden)); } }, ik('asagi')) : null;
            return h('div', { class: 'ck-kk' }, h('div', { class: 'ck-ks' }, h('a', { class: 'ck-kat', href: katLink(k.ad), onclick: kapat }, h('span', { class: 'mm-g' }, resim(k.gorsel || k.img, '', 180)), h('span', null, k.ad), h('em', null, k.n)), ac), alt); })),
        h('div', { class: 'ck-b' }, h('h3', null, 'Hesap'), h('div', { class: 'ck-l' },
          lnk('#/hizli', 'simsek', 'Hızlı sipariş'), lnk('#/siparisler', 'kutu', 'Siparişlerim'), lnk('#/cari', 'defter', 'Cari hesap'), lnk('#/hesap', 'kul', 'Hesabım'), lnk('#/hesap?s=adres', 'konum', 'Adreslerim'),
          BEN.dropship ? lnk('#/hesap?s=dropship', 'kamyon', 'Dropshipping') : null, lnk('#/hesap?s=iletisim', 'telefon', 'İletişim'),
          h('button', { type: 'button', onclick: () => { cekmeceKapat(true); cikis(); } }, ik('cikis'), h('span', null, 'Çıkış yap'))))));
    c.hidden = false; document.body.classList.add('kilit'); requestAnimationFrame(() => c.classList.add('acik')); xB.focus();
    c._onceki = onceki;
  }
  function cekmeceKapat(hemen) {
    const c = K.cekmece; if (!c || c.hidden) return;
    c.classList.remove('acik'); document.body.classList.remove('kilit');
    setTimeout(() => { c.hidden = true; rc(c); }, hemen ? 0 : 200);
    if (!hemen && c._onceki && c._onceki.focus) c._onceki.focus();
  }

  function kabukGuncelle() {
    if (!K.hesapB) return;
    const c = BEN.cari || {}, H = BEN.hesap || {}, I = iskontolar();
    K.hesapB.querySelector('strong').textContent = BEN.firma;
    K.hesapB.querySelector('.avatar').textContent = (BEN.firma || '?').trim().charAt(0).toLocaleUpperCase('tr');
    const kapat = () => acilirKapat(K.hesapP);
    const ozel = I.kategori.slice(0, 3);
    rc(K.hesapP, h('div', { class: 'hp-bas' }, h('span', { class: 'avatar' }, (BEN.firma || '?').trim().charAt(0).toLocaleUpperCase('tr')), h('div', null, h('strong', null, BEN.firma), h('small', null, [BEN.yetkili, BEN.eposta].filter(Boolean).join(' · ')))),
      h('a', { class: 'hp-isk', href: '#/hesap?b=iskonto', onclick: kapat },
        h('div', { class: 'hp-isk-u' }, h('span', null, 'İskontolarınız'), h('strong', null, 'Genel %' + I.genel)),
        ozel.length || I.marka.length ? h('div', { class: 'hp-isk-l' }, ozel.map(([ad, o]) => h('span', null, ad + ' %' + o)), I.kategori.length + I.marka.length > ozel.length ? h('span', { class: 'fazla' }, 'Tümünü gör') : null) : null),
      h('div', { class: 'hp-l' }, [['#/hesap', 'kul', 'Hesap özeti'], ['#/siparisler', 'kutu', 'Siparişlerim'], ['#/cari', 'defter', 'Cari hesap'], ['#/hesap?s=adres', 'konum', 'Adreslerim'], BEN.dropship ? ['#/hesap?s=dropship', 'kamyon', 'Dropshipping'] : null, ['#/hesap?s=guvenlik', 'kilit', 'Güvenlik ve şifre'], ['#/hesap?s=iletisim', 'telefon', 'İletişim bilgileri']]
        .filter(Boolean).map(([u, i, ad]) => h('a', { href: u, onclick: kapat }, ik(i), ad))),
      h('button', { type: 'button', class: 'hp-cikis', onclick: cikis }, ik('cikis'), 'Çıkış yap'));
    // hesap şeridi: sakin, küçük; yalnız vadesi geçen borç vurgulanır. Kullanılabilir limit yalnız limitli açık hesapta gösterilir.
    const oge = (et, deger, o = {}) => h(o.href ? 'a' : 'span', { class: 'hso' + (o.c ? ' ' + o.c : ''), href: o.href || null }, h('em', null, et), h('strong', null, deger));
    rc(K.serit,
      c.vadesi_gecen > 0 ? h('a', { class: 'hs-uyari', href: '#/cari' }, ik('uyari'), h('span', null, 'Vadesi geçen ', h('strong', null, tl(c.vadesi_gecen)))) : null,
      H.tip === 'pesin' ? null : oge(c.bakiye < 0 ? 'Alacak' : 'Bakiye', tl(Math.abs(c.bakiye || 0)), { href: '#/cari' }),
      limitVar() ? oge('Kalan limit', tl(c.kullanilabilir), { c: 'gz' }) : null,
      I.genel ? oge('İskonto', '%' + I.genel + (I.kategori.length ? ' + kategori' : ''), { c: 'gz2', href: '#/hesap?b=iskonto' }) : null,
      H.tip === 'pesin' ? oge('Ödeme', 'Peşin', { c: 'gz3' }) : H.vade_gun ? oge('Vade', H.vade_gun + ' gün', { c: 'gz3' }) : null);
    rc(K.yardim, AYAR.telefon ? h('a', { href: 'tel:' + AYAR.telefon.replace(/\s/g, ''), title: 'Destek hattı' }, ik('telefon', 'kucuk'), AYAR.telefon) : AYAR.eposta ? h('a', { href: 'mailto:' + AYAR.eposta }, ik('posta', 'kucuk'), 'Destek') : h('a', { href: '#/hesap?s=iletisim' }, 'Yardım'));
    if (AYAR.duyuru && sessionStorage.getItem('hb_duyuru_x') !== AYAR.duyuru) {
      rc(K.duyuru, h('div', { class: 'ic' }, ik('bilgi'), h('span', null, AYAR.duyuru), h('button', { type: 'button', 'aria-label': 'Duyuruyu kapat', onclick: () => { sessionStorage.setItem('hb_duyuru_x', AYAR.duyuru); K.duyuru.hidden = true; } }, ik('kapat'))));
      K.duyuru.hidden = false;
    } else K.duyuru.hidden = true;
    rc(K.altBilgi, h('div', { class: 'ic' },
      h('div', { class: 'ab-1' }, logo(), h('p', null, 'Fiyatlar size tanımlı iskontolarla, KDV dahil gösterilir; KDV hariç tutar altında yazılır. Sepet ve sipariş tutarları onay anında yeniden hesaplanır.')),
      h('div', { class: 'ab-2' }, h('strong', null, AYAR.firma || 'HasTürk Gübre'), AYAR.telefon ? h('a', { href: 'tel:' + AYAR.telefon.replace(/\s/g, '') }, ik('telefon'), AYAR.telefon) : null, AYAR.eposta ? h('a', { href: 'mailto:' + AYAR.eposta }, ik('posta'), AYAR.eposta) : null),
      h('div', { class: 'ab-3' }, MENU.map(([, u, , ad]) => h('a', { href: u }, ad)), h('a', { href: '#/hesap' }, 'Hesabım'))));
    sayac();
  }
  async function cikis() { await api('/cikis', {}).catch(() => 0); BEN = null; KATALOG = null; katalogSoz = null; megaA = null; location.hash = '#/'; girisSayfa(); }

  // Sayfa içeriğini kabuğa koyar
  function sayfa(aktif, icerik, o = {}) {
    kabuk();
    for (const k in K.nav) K.nav[k].classList.toggle('on', k === aktif);
    for (const k in K.alt) K.alt[k].classList.toggle('on', k === aktif);
    katBarAktif(); if (K.mini) acilirKapat(K.mini);
    document.body.dataset.sayfa = aktif || '';
    rc(K.ana, icerik);
    if (!o.kaydirma) window.scrollTo(0, 0);
    document.title = (o.baslik ? o.baslik + ' · ' : '') + 'HasTürk Bayi';
  }
  const yolGoster = (...L) => h('nav', { class: 'yol', 'aria-label': 'Konum' }, h('a', { href: '#/' }, 'Ana sayfa'), L.map((x) => [ik('sag'), Array.isArray(x) ? h('a', { href: x[1] }, x[0]) : h('span', { 'aria-current': 'page' }, x)]));
  const baslik = (b, alt, ...sag) => h('div', { class: 'sayfa-bas' }, h('div', null, h('h1', null, b), alt ? h('p', null, alt) : null), sag.length ? h('div', { class: 'sb-e' }, sag) : null);

  // =============================================== giriş ve başvuru ===============================================
  async function girisSayfa(sekme) {
    document.body.dataset.sayfa = 'giris'; document.title = 'Bayi girişi · HasTürk Bayi';
    for (const k in K) delete K[k];
    if (!GENEL) GENEL = await api('/genel').catch(() => ({}));
    const sag = h('div', { class: 'giris-form-k' });
    const marka = h('section', { class: 'giris-marka' },
      h('div', { class: 'gm-ust' }, logo(true)),
      h('div', { class: 'gm-orta' },
        h('p', { class: 'gm-ust-b' }, (GENEL.firma || 'HasTürk Gübre') + ' bayi ağı'),
        h('h1', null, 'Toprak, gübre ve bitki besini siparişleriniz tek ekranda.'),
        h('p', { class: 'gm-p' }, 'Size tanımlı bayi fiyatlarını görün, koli ve adet koşullarına göre sipariş verin; siparişlerinizi ve cari hesabınızı buradan takip edin.'),
        h('ul', { class: 'gm-l' }, [['yuzde', 'Bayiye özel iskonto ve adet indirimleri'], ['simsek', 'Ürün koduyla hızlı ve toplu sipariş'], ['defter', 'Cari hesap ekstresi ve vade takibi'], ['tekrar', 'Önceki siparişi tek tıkla yineleme']]
          .map(([i, m]) => h('li', null, h('span', null, ik(i)), m)))),
      h('div', { class: 'gm-alt' }, GENEL.telefon ? h('a', { href: 'tel:' + GENEL.telefon.replace(/\s/g, '') }, ik('telefon'), GENEL.telefon) : null, GENEL.eposta ? h('a', { href: 'mailto:' + GENEL.eposta }, ik('posta'), GENEL.eposta) : null,
        h('span', null, '© ' + new Date().getFullYear() + ' ' + (GENEL.firma || 'HasTürk Gübre'))),
      desen());
    rc($app, h('div', { class: 'giris' }, marka, h('section', { class: 'giris-sag' }, sag)));
    const ciz = (s) => {
      const tab = h('div', { class: 'g-sekme uc', role: 'tablist', 'aria-label': 'Giriş türü' },
        [['g', 'Bayi girişi'], ['t', 'Tedarikçi girişi'], ['b', 'Bayi başvurusu']].map(([k, m]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(s === k), class: s === k ? 'on' : '', onclick: () => { history.replaceState(null, '', k === 't' ? '#tedarikci-giris' : k === 'b' ? '#basvuru' : location.pathname); ciz(k); } }, m)));
      const msj = h('div', { class: 'msj', role: 'alert' });
      if (s === 'g' || s === 't') {
        const ted = s === 't';
        const e = h('input', { type: 'email', autocomplete: 'username', required: true, id: 'ge', placeholder: 'ornek@firma.com' });
        const p = h('input', { type: 'password', autocomplete: 'current-password', required: true, id: 'gp' });
        const goz = h('button', { type: 'button', class: 'goz', 'aria-label': 'Şifreyi göster', onclick: () => { p.type = p.type === 'password' ? 'text' : 'password'; goz.setAttribute('aria-label', p.type === 'password' ? 'Şifreyi göster' : 'Şifreyi gizle'); } }, ik('goz'));
        const b = btn('Giriş yap', { c: 'ana-b genis buyuk', type: 'submit' });
        const unut = h('div', { class: 'unut', hidden: true }, ik('bilgi'), h('span', null, 'Yeni şifre için bizimle iletişime geçin' + (GENEL.telefon ? ': ' + GENEL.telefon : '') + (GENEL.eposta ? ' · ' + GENEL.eposta : '') + '. Hesabınızı doğruladıktan sonra yeni şifre tanımlarız.'));
        const f = h('form', { class: 'g-form', novalidate: true, onsubmit: async (ev) => {
          ev.preventDefault(); rc(msj);
          if (!e.value.trim() || !p.value) { rc(msj, h('div', { class: 'not k' }, ik('uyari'), 'E-posta ve şifrenizi girin.')); return; }
          try { await bekle(b, async () => {
            if (ted) { await api('/t/giris', { eposta: e.value, sifre: p.value }); location.assign('/tedarikci'); return; }
            const d = await api('/giris', { eposta: e.value, sifre: p.value }); CSRF = d.csrf; await benYenile(); KATALOG = null; katalogSoz = null; katalogAl().catch(() => 0); if (/^#(tedarikci-giris|basvuru)$/.test(location.hash)) history.replaceState(null, '', location.pathname); yol(); }); }
          catch (x) { rc(msj, h('div', { class: 'not k' }, ik('uyari'), x.message)); }
        } },
          h('h2', null, ted ? 'Tedarikçi girişi' : 'Hesabınıza giriş yapın'), h('p', { class: 'g-alt' }, ted ? 'Size gönderilen siparişleri görmek ve kargo bilgisini girmek için tedarikçi hesabınızla giriş yapın.' : 'Bayi hesabınıza tanımlı e-posta adresi ve şifrenizle giriş yapın.'), tab,
          h('div', { class: 'alan' }, h('label', { for: 'ge' }, 'E-posta adresi'), e),
          h('div', { class: 'alan' }, h('div', { class: 'alan-u' }, h('label', { for: 'gp' }, 'Şifre'), h('button', { type: 'button', class: 'bag', onclick: () => { unut.hidden = !unut.hidden; } }, 'Şifremi unuttum')), h('div', { class: 'sifre-k' }, p, goz)),
          unut, msj, b,
          ted ? h('p', { class: 'g-not' }, 'Tedarikçi hesabınız yoksa bizimle iletişime geçin.') : h('p', { class: 'g-not' }, 'Henüz bayimiz değil misiniz? ', h('button', { type: 'button', class: 'bag', onclick: () => ciz('b') }, 'Bayi başvurusu yapın')));
        rc(sag, f); setTimeout(() => e.focus(), 0);
      } else {
        const F = {};
        const al = (k, et, tip, ek, ip) => h('div', { class: 'alan' }, h('label', { for: 'b' + k }, et), F[k] = h(tip === 'ta' ? 'textarea' : 'input', { id: 'b' + k, type: tip === 'ta' ? null : tip || 'text', rows: tip === 'ta' ? 3 : null, ...(ek || {}) }), ip ? h('small', { class: 'ip' }, ip) : null);
        const kv = h('input', { type: 'checkbox', id: 'bkv' }), b = btn('Başvuruyu gönder', { c: 'ana-b genis buyuk', type: 'submit' }), adr = adresSecici({}, { on: 'bas', mahalleIstege: false });
        const f = h('form', { class: 'g-form', novalidate: true, onsubmit: async (ev) => {
          ev.preventDefault(); rc(msj);
          try {
            const ilk = adr.dogrula(); if (ilk) { rc(msj, h('div', { class: 'not k' }, ik('uyari'), 'Adres bilgilerini tamamlayın.')); ilk.focus(); return; }
            await bekle(b, () => api('/basvuru', { firma: F.firma.value, yetkili: F.yetkili.value, tel: F.tel.value, eposta: F.eposta.value, ...adr.deger(), vergi_dairesi: F.vd.value, vergi_no: F.vn.value, not: F.not.value, kvkk: kv.checked }));
            rc(f, h('div', { class: 'g-tamam' }, h('span', { class: 'g-tamam-i' }, ik('tik')), h('h2', null, 'Başvurunuz alındı'),
              h('p', { class: 'g-alt' }, 'Başvurunuzu inceleyip size telefon ya da e-posta ile dönüş yapacağız. Hesabınız açıldığında bu sayfadan giriş yapabilirsiniz.'), btn('Giriş ekranına dön', { c: 'genis', onclick: () => ciz('g') })));
          } catch (x) { rc(msj, h('div', { class: 'not k' }, ik('uyari'), x.message)); }
        } },
          h('h2', null, 'Bayimiz olun'), h('p', { class: 'g-alt' }, 'Formu doldurun; başvurunuzu değerlendirip size dönüş yapalım.'), tab,
          al('firma', 'Firma unvanı', 'text', { required: true, autocomplete: 'organization' }), al('yetkili', 'Yetkili adı soyadı', 'text', { required: true, autocomplete: 'name' }),
          h('div', { class: 'iki' }, al('tel', 'Cep telefonu', 'tel', { required: true, autocomplete: 'tel', placeholder: '05xx xxx xx xx' }), al('eposta', 'E-posta', 'email', { required: true, autocomplete: 'email' })),
          h('div', { class: 'iki' }, al('vd', 'Vergi dairesi', 'text', { maxLength: 60 }), al('vn', 'Vergi numarası', 'text', { inputMode: 'numeric', maxLength: 11 })),
          h('fieldset', { class: 'g-adres' }, h('legend', null, 'İşletme adresi'), adr.el),
          al('not', 'İşletmeniz hakkında kısa bilgi', 'ta', { maxLength: 600, placeholder: 'Ör. satış noktanız, çalıştığınız ürün grupları' }, 'İsteğe bağlı'),
          h('label', { class: 'onay', for: 'bkv' }, kv, h('span', null, 'Bilgilerimin bayilik başvurumun değerlendirilmesi ve benimle iletişime geçilmesi amacıyla işlenmesine ilişkin aydınlatma metnini okudum, onaylıyorum.')),
          msj, b);
        rc(sag, f);
      }
    };
    ciz(sekme || (location.hash === '#tedarikci-giris' ? 't' : location.hash === '#basvuru' ? 'b' : 'g'));
  }

  // =============================================== ana sayfa ===============================================
  async function anaSayfa() {
    sayfa('ana', iskelet(4));
    const [S, U] = await Promise.all([api('/siparisler'), katalogAl()]);
    const c = BEN.cari || {}, H = BEN.hesap || {}, L = S.siparisler;
    const suren = L.filter((x) => ['odeme_bekliyor', 'onay_bekliyor', 'hazirlaniyor', 'kargoda'].includes(x.durum));
    const gecerli = L.filter((x) => x.durum !== 'iptal');
    const D = (await Promise.all(gecerli.slice(0, 6).map((x) => api('/siparis/' + x.id).then((d) => d.siparis).catch(() => null)))).filter(Boolean);
    // sık alınanlar: son siparişlerde kaç kez ve hangi adetle
    const F = new Map();
    for (const s of D) for (const k of s.kalemler) { if (!SKU.has(k.sku)) continue; const x = F.get(k.sku) || { sku: k.sku, kez: 0, son: k.adet, t: s.t }; x.kez++; if (s.t >= x.t) { x.son = k.adet; x.t = s.t; } F.set(k.sku, x); }
    const sik = [...F.values()].sort((a, b) => b.kez - a.kez || b.t - a.t).slice(0, 8);
    const saat = +new Date().toLocaleString('en-US', { ...TZ, hour: 'numeric', hour12: false });
    const selam = saat < 12 ? 'Günaydın' : saat < 18 ? 'İyi günler' : 'İyi akşamlar';

    const kart = (et, deger, alt, o = {}) => h(o.href ? 'a' : 'div', { class: 'oz-k' + (o.c ? ' ' + o.c : ''), href: o.href || null },
      h('div', { class: 'oz-u' }, h('span', { class: 'oz-i' }, ik(o.ik || 'defter')), h('em', null, et)), h('strong', null, deger), alt ? h('small', null, alt) : null, o.ek || null);
    const kartlar = [];
    if (H.tip === 'pesin') {
      const ob = L.filter((x) => x.durum === 'odeme_bekliyor');
      kartlar.push(kart('Ödeme şekli', 'Peşin ödeme', 'Siparişler ödeme alındıktan sonra onaylanır', { ik: 'kart' }));
      kartlar.push(kart('Ödeme bekleyen', ob.length ? para(ob.reduce((a, x) => a + x.genel, 0)) : 'Yok', ob.length ? ob.length + ' sipariş ödemenizi bekliyor' : 'Ödeme bekleyen siparişiniz yok', { ik: 'saat', href: '#/siparisler?d=odeme_bekliyor', c: ob.length ? 'sari' : '' }));
      kartlar.push(kart('Süren siparişler', String(suren.length), suren.length ? 'Hazırlanan ve yoldaki siparişleriniz' : 'Şu an süren siparişiniz yok', { ik: 'kamyon', href: '#/siparisler?d=suren' }));
      kartlar.push(kart('Bayi iskontonuz', '%' + iskontolar().genel, iskontoMetni() || 'Tüm ürünlerde uygulanır', { ik: 'yuzde', href: '#/hesap?b=iskonto' }));
    } else {
      kartlar.push(kart('Cari bakiye', para(Math.abs(c.bakiye || 0)), c.bakiye > 0 ? 'Borç bakiyesi' : c.bakiye < 0 ? 'Alacak bakiyesi' : 'Bakiyeniz kapalı', { ik: 'defter', href: '#/cari' }));
      kartlar.push(kart('Vadesi geçen', c.vadesi_gecen > 0 ? para(c.vadesi_gecen) : 'Yok', c.vadesi_gecen > 0 ? 'En eskisi ' + c.gecikme_gun + ' gün gecikmede' : 'Vadesi geçmiş borcunuz yok', { ik: 'uyari', href: '#/cari', c: c.vadesi_gecen > 0 ? 'kotu' : 'iyi' }));
      kartlar.push(kart('Yaklaşan ödeme', c.yaklasan > 0 ? para(c.yaklasan) : 'Yok', c.yaklasan_vade ? 'İlk vade ' + tarih(c.yaklasan_vade) + ' (7 gün içinde)' : 'Önümüzdeki 7 günde vade yok', { ik: 'saat', href: '#/cari', c: c.yaklasan > 0 ? 'sari' : '' }));
      if (limitVar()) {
        const lim = +H.limit || 0, kul = lim ? Math.min(100, Math.max(0, (lim - c.kullanilabilir) / lim * 100)) : 0;
        kartlar.push(kart('Kullanılabilir limit', para(c.kullanilabilir), lim ? 'Toplam limit ' + tl(lim) : 'Açık hesap', { ik: 'kart', ek: lim ? h('div', { class: 'cubuk', role: 'img', 'aria-label': 'Limitin yüzde ' + Math.round(kul) + ' kısmı kullanılıyor' }, h('span', { style: 'width:' + kul.toFixed(1) + '%' })) : null }));
      } else kartlar.push(kart('Ödeme koşulu', H.vade_gun ? H.vade_gun + ' gün vade' : 'Açık hesap', 'Genel iskonto %' + iskontolar().genel + (iskontoMetni() ? ' · ' + iskontoMetni() : ''), { ik: 'yuzde', href: '#/hesap?b=iskonto' }));
    }

    const son = D[0];
    const tekrarK = son ? h('section', { class: 'blok tekrar-k' },
      h('div', { class: 'blok-b' }, h('h2', null, 'Son siparişinizi yineleyin'), h('a', { href: '#/siparis/' + son.id, class: 'bag' }, son.no)),
      h('p', { class: 'tk-m' }, tarih(son.t) + ' · ' + son.kalemler.length + ' kalem · ' + son.toplam.adet + ' adet'),
      h('div', { class: 'tk-g' }, son.kalemler.slice(0, 5).map((k) => h('span', { title: k.ad + (k.varyant ? ' · ' + k.varyant : '') }, resim(k.img, k.ad, 180))), son.kalemler.length > 5 ? h('span', { class: 'tk-fazla' }, '+' + (son.kalemler.length - 5)) : null),
      h('ul', { class: 'tk-l' }, son.kalemler.slice(0, 4).map((k) => h('li', null, h('span', null, k.ad + (k.varyant ? ' · ' + k.varyant : '')), h('b', null, k.adet + ' adet')))),
      h('div', { class: 'tk-alt' }, h('div', null, h('small', null, 'Sipariş tutarı'), para(son.toplam.genel)), btn('Sepete ekle', { c: 'ana-b', ik: 'tekrar', onclick: () => tekrarSiparis(son) })),
      h('p', { class: 'ip' }, 'Fiyatlar bugünkü fiyatlarınızla yeniden hesaplanır.'))
      : h('section', { class: 'blok tekrar-k' }, h('div', { class: 'blok-b' }, h('h2', null, 'İlk siparişinizi verin')), h('p', { class: 'tk-m' }, 'Ürün kataloğundan seçin ya da ürün kodu ve adetle hızlı sipariş ekranını kullanın.'), h('div', { class: 'sb-e' }, btn('Ürünlere göz atın', { c: 'ana-b', href: '#/urunler' }), btn('Hızlı sipariş', { href: '#/hizli', ik: 'simsek' })));

    const A = kategoriAgaci(U);
    const kutucuk = [];
    // Az kategori varsa alt gruplar, çok kategoride (5+) üst kategoriler sunucu sırasıyla gösterilir
    const cok = A.length >= 5;
    if (cok) for (const k of A) kutucuk.push({ ad: k.ad, ust: '', n: k.n, img: k.gorsel || k.img, href: katLink(k.ad), altlar: k.alt.slice(0, 3).map((a) => a.ad) });
    else { for (const k of A) { if (k.alt.length > 1) for (const a of k.alt) kutucuk.push({ ad: a.ad, ust: k.ad, n: a.n, img: a.img, href: katLink(k.ad, a.ad) }); else kutucuk.push({ ad: k.ad, ust: '', n: k.n, img: k.img, href: katLink(k.ad) }); } kutucuk.sort((a, b) => b.n - a.n); }

    sayfa('ana', [
      h('div', { class: 'karsilama' },
        h('div', null, h('p', { class: 'k-tarih' }, tarihUzun(Date.now())), h('h1', null, selam + ', ' + (BEN.yetkili || BEN.firma)), h('p', { class: 'k-firma' }, BEN.firma + ' · ' + (H.ad || ''))),
        h('div', { class: 'sb-e' }, btn('Hızlı sipariş', { ik: 'simsek', href: '#/hizli' }), btn('Ürün kataloğu', { c: 'ana-b', ik: 'izgara', href: '#/urunler' }))),
      c.vadesi_gecen > 0 ? h('div', { class: 'serit-uyari' }, h('span', { class: 'su-i' }, ik('uyari')),
        h('div', null, h('strong', null, 'Vadesi geçmiş ' + tl(c.vadesi_gecen) + ' borcunuz bulunuyor'), h('p', null, 'En eski borcunuzun vadesi ' + c.gecikme_gun + ' gün önce doldu. Ödemenizi yaptıktan sonra açık hesapla sipariş vermeye devam edebilirsiniz; havale ya da kartla sipariş verebilirsiniz.')),
        btn('Ekstreyi görüntüle', { href: '#/cari', c: 'kucuk' })) : null,
      h('div', { class: 'oz-izgara' }, kartlar),
      h('div', { class: 'ana-iki' },
        h('section', { class: 'blok' }, h('div', { class: 'blok-b' }, h('h2', null, 'Süren siparişler'), h('a', { class: 'bag', href: '#/siparisler' }, 'Tüm siparişler', ik('sag'))),
          suren.length ? h('div', { class: 'sip-liste' }, suren.slice(0, 5).map(siparisSatiri)) : bos('Süren siparişiniz yok', 'Verdiğiniz siparişler hazırlanırken ve yoldayken burada görünür.')),
        tekrarK),
      sik.length ? h('section', { class: 'blok' }, h('div', { class: 'blok-b' }, h('h2', null, 'Sık aldıklarınız'), h('span', { class: 'ip' }, 'Son siparişlerinize göre')),
        h('div', { class: 'sik-liste' }, sik.map((x) => sikSatir(x)))) : null,
      h('section', { class: 'kat-bolum' }, h('div', { class: 'blok-b' }, h('h2', null, cok ? 'Kategoriler' : 'Ürün grupları'), h('a', { class: 'bag', href: '#/urunler' }, 'Tüm ürünler (' + U.length + ')', ik('sag'))),
        h('div', { class: 'kat-izgara' + (cok ? ' cok' : '') }, kutucuk.slice(0, cok ? 20 : 8).map((k) => h('a', { class: 'kat-k', href: k.href },
          h('span', { class: 'kat-k-g' }, resim(k.img, '', 360, { sizes: '(max-width: 700px) 45vw, 280px' })),
          h('span', { class: 'kat-k-m' }, k.ust ? h('small', null, k.ust) : null, h('strong', null, k.ad), k.altlar && k.altlar.length ? h('em', null, k.altlar.join(' · ')) : null, h('span', null, k.n + ' ürün', ik('sag'))))))),
    ], { baslik: 'Ana sayfa' });
  }
  // Limit yalnız limitli açık hesapta gösterilir (sunucu limitsiz hesapta alanı göndermez; peşinde 0 gelebilir)
  const limitVar = () => !!(BEN && BEN.hesap && BEN.hesap.limitli && BEN.hesap.tip === 'acik' && BEN.cari && BEN.cari.kullanilabilir != null);
  const iskontoMetni = () => { const I = iskontolar(), L = [...I.kategori, ...I.marka]; return L.length ? L.slice(0, 2).map(([m, o]) => m + ' %' + o).join(', ') + (L.length > 2 ? ' ve ' + (L.length - 2) + ' oran daha' : '') : ''; };
  function sikSatir(x) {
    const { u, v } = SKU.get(x.sku), as = adetSecici(u.kural, duzelt(u.kural, x.son), { etiket: u.ad + ' adet' });
    return h('div', { class: 'sik-s' },
      h('a', { class: 'sik-g', href: '#/urun/' + encodeURIComponent(u.slug), tabIndex: -1 }, resim(u.img, u.ad, 180)),
      h('div', { class: 'sik-m' }, h('a', { href: '#/urun/' + encodeURIComponent(u.slug) }, u.ad), h('small', null, [v.ad, v.sku].filter(Boolean).join(' · ')), h('small', { class: 'ip' }, x.kez > 1 ? 'Son ' + x.kez + ' siparişte · son adet ' + x.son : 'Son adet ' + x.son)),
      h('div', { class: 'sik-f' }, para(v.net), kdvH(v.net_haric)),
      as.el, btn(null, { c: 'ana-b ikon', ik: 'sepet', aria: 'Sepete ekle', onclick: () => sepeteEkle([{ sku: v.sku, adet: as.deger() }]) }));
  }
  const DURUM_RENK = { odeme_bekliyor: 'sari', onay_bekliyor: 'sari', hazirlaniyor: 'mavi', kargoda: 'mavi', teslim: 'yesil', iptal: 'gri' };
  const durumRozet = (x) => rozet(x.durum_ad || x.durum, 'durum ' + (DURUM_RENK[x.durum] || ''));
  const siparisSatiri = (x) => h('a', { class: 'sip-s', href: '#/siparis/' + x.id },
    h('div', { class: 'sip-1' }, h('strong', null, x.no), h('small', null, tarih(x.t, 1))), h('div', { class: 'sip-2' }, durumRozet(x)),
    h('div', { class: 'sip-3' }, h('small', null, (x.kalem ? x.kalem + ' kalem · ' : '') + x.adet + ' adet'), para(x.genel)), ik('sag', 'sip-ok'));

  // =============================================== ürün kataloğu ===============================================
  const SAYFA_N = 24;
  async function urunlerSayfa(q) {
    sayfa('urunler', [yolGoster('Ürünler'), iskelet(8)]);
    const U = await katalogAl(), P = new URLSearchParams(q || '');
    const f = { kat: P.get('kat') || '', alt: P.get('alt') || '', marka: (P.get('marka') || '').split('|').filter(Boolean), koli: P.get('koli') === '1', kademe: P.get('kademe') === '1', stok: P.get('stok') === '1', q: P.get('q') || '', sira: P.get('sira') || 'oneri', gor: P.get('gor') || localStorage.getItem('hb_gor') || 'kart' };
    if (K.araI && f.q && K.araI.value !== f.q) K.araI.value = f.q;
    const A = kategoriAgaci(U);
    let goster = SAYFA_N;
    const sonuc = h('div', { class: 'sonuc' }), sayi = h('p', { class: 'say' }), cipler = h('div', { class: 'cipler' });
    const yan = h('aside', { class: 'filtre', 'aria-label': 'Filtreler' });
    const ust = h('div', { class: 'k-ust' });
    const gorB = (g, i, et) => h('button', { type: 'button', class: f.gor === g ? 'on' : '', 'aria-pressed': String(f.gor === g), title: et, 'aria-label': et, onclick: () => { f.gor = g; localStorage.setItem('hb_gor', g); uygula(true); } }, ik(i));
    const siraS = h('select', { 'aria-label': 'Sıralama', onchange: () => { f.sira = siraS.value; uygula(); } },
      [['oneri', 'Önerilen sıra'], ['ad', 'Ürün adı (A–Z)'], ['fiyat-a', 'Fiyat (artan)'], ['fiyat-z', 'Fiyat (azalan)']].map(([v, m]) => h('option', { value: v, selected: f.sira === v }, m)));
    const icAra = h('input', { type: 'search', placeholder: 'Bu listede ara', value: f.q, 'aria-label': 'Listede ara' });
    let iz; icAra.addEventListener('input', () => { clearTimeout(iz); iz = setTimeout(() => { f.q = icAra.value.trim(); uygula(); }, 180); });
    const filtreB = btn('Filtrele', { c: 'filtre-ac', ik: 'filtre', onclick: () => { yan.classList.add('acik'); document.body.classList.add('kilit'); } });
    const filtreKapat = () => { yan.classList.remove('acik'); document.body.classList.remove('kilit'); };

    function suz(haric) {
      const t = tr(f.q).trim(), Pq = t ? t.split(/\s+/) : [];
      return U.filter((u) => (haric === 'kat' || !f.kat || u.kategori === f.kat) && (haric === 'kat' || !f.alt || u.alt === f.alt) && (haric === 'marka' || !f.marka.length || f.marka.includes(u.marka))
        && (!f.koli || u.kural.koli > 1) && (!f.kademe || (u.kural.kademe.length && u.varyantlar.some((v) => v.kademeler.length))) && (!f.stok || u.varyantlar.some((v) => v.stok > 0 || v.stok == null)) && Pq.every((p) => u._ara.includes(p)));
    }
    function adresYaz() {
      const n = new URLSearchParams();
      if (f.kat) n.set('kat', f.kat); if (f.alt) n.set('alt', f.alt); if (f.marka.length) n.set('marka', f.marka.join('|'));
      if (f.koli) n.set('koli', '1'); if (f.kademe) n.set('kademe', '1'); if (f.stok) n.set('stok', '1'); if (f.q) n.set('q', f.q); if (f.sira !== 'oneri') n.set('sira', f.sira);
      history.replaceState(null, '', '#/urunler' + (n.toString() ? '?' + n : ''));
    }
    function uygula(korunsun) { if (!korunsun) goster = SAYFA_N; adresYaz(); ciz(); }
    // Çok kategoride: listede arama, ilk KAT_N kategori, seçili kategori her zaman görünür
    const KAT_N = 8; let katAcik = false, markaAcik = false, katAra = '';
    const katAraI = h('input', { type: 'search', placeholder: 'Kategori ara', 'aria-label': 'Kategori ara', oninput: () => { katAra = katAraI.value.trim(); filtreCiz(); katAraI.focus(); } });
    const katAraK = A.length > KAT_N ? h('div', { class: 'ara-ic f-ara' }, ik('ara'), katAraI) : null;
    const katGorunen = () => { if (katAra) { const t = tr(katAra); return A.filter((k) => tr(k.ad).includes(t) || k.alt.some((a) => tr(a.ad).includes(t))); } return katAcik || A.length <= KAT_N ? A : A.filter((k, i) => i < KAT_N || k.ad === f.kat); };
    function filtreCiz() {
      const kU = suz('kat'), kSay = new Map(), aSay = new Map();
      for (const u of kU) { kSay.set(u.kategori, (kSay.get(u.kategori) || 0) + 1); aSay.set(u.kategori + '|' + u.alt, (aSay.get(u.kategori + '|' + u.alt) || 0) + 1); }
      const mU = suz('marka'), mSay = new Map(); for (const u of mU) mSay.set(u.marka, (mSay.get(u.marka) || 0) + 1);
      const markalar = [...new Set(U.map((u) => u.marka))].sort((a, b) => a.localeCompare(b, 'tr'));
      const onay = (et, acik, deg, n) => h('label', { class: 'f-onay' }, h('input', { type: 'checkbox', checked: acik, onchange: (e) => deg(e.target.checked) }), h('span', null, et), n != null ? h('em', null, n) : null);
      const koliN = U.filter((u) => u.kural.koli > 1).length, kadN = U.filter((u) => u.kural.kademe.length).length;
      rc(yan,
        h('div', { class: 'f-bas' }, h('strong', null, 'Filtreler'), h('button', { type: 'button', class: 'f-kapat', 'aria-label': 'Filtreleri kapat', onclick: filtreKapat }, ik('kapat'))),
        h('div', { class: 'f-grup' }, h('h3', null, 'Kategori', A.length > 1 ? h('em', null, A.length) : null),
          katAraK,
          h('a', { href: '#/urunler', class: 'f-kat' + (!f.kat ? ' on' : ''), onclick: (e) => { e.preventDefault(); f.kat = ''; f.alt = ''; uygula(); } }, h('span', null, 'Tüm ürünler'), h('em', null, kU.length)),
          katGorunen().map((k) => [
            h('a', { href: katLink(k.ad), class: 'f-kat' + (f.kat === k.ad && !f.alt ? ' on' : '') + (f.kat === k.ad ? ' acik' : ''), onclick: (e) => { e.preventDefault(); f.kat = k.ad; f.alt = ''; uygula(); } }, h('span', null, k.ad), h('em', null, kSay.get(k.ad) || 0)),
            f.kat === k.ad && k.alt.length > 1 ? h('div', { class: 'f-alt' }, k.alt.map((a) => h('a', { href: katLink(k.ad, a.ad), class: f.alt === a.ad ? 'on' : '', onclick: (e) => { e.preventDefault(); f.alt = f.alt === a.ad ? '' : a.ad; uygula(); } }, h('span', null, a.ad), h('em', null, aSay.get(k.ad + '|' + a.ad) || 0)))) : null]),
          katAra ? (katGorunen().length ? null : h('p', { class: 'ip f-yok' }, 'Eşleşen kategori yok')) : A.length > KAT_N ? h('button', { type: 'button', class: 'f-daha', 'aria-expanded': String(katAcik), onclick: () => { katAcik = !katAcik; filtreCiz(); } }, katAcik ? 'Daha az göster' : 'Tüm kategoriler (' + A.length + ')', ik('asagi', 'kucuk')) : null),
        markalar.length > 1 ? h('div', { class: 'f-grup' }, h('h3', null, 'Marka'), (markaAcik ? markalar : markalar.filter((m, i) => i < KAT_N || f.marka.includes(m))).map((m) => onay(m, f.marka.includes(m), (v) => { f.marka = v ? [...f.marka, m] : f.marka.filter((x) => x !== m); uygula(); }, mSay.get(m) || 0)),
          markalar.length > KAT_N ? h('button', { type: 'button', class: 'f-daha', 'aria-expanded': String(markaAcik), onclick: () => { markaAcik = !markaAcik; filtreCiz(); } }, markaAcik ? 'Daha az göster' : 'Tüm markalar (' + markalar.length + ')', ik('asagi', 'kucuk')) : null) : null,
        h('div', { class: 'f-grup' }, h('h3', null, 'Satış koşulu'),
          koliN ? onay('Koli ile satılanlar', f.koli, (v) => { f.koli = v; uygula(); }, koliN) : null,
          kadN ? onay('Adet indirimi olanlar', f.kademe, (v) => { f.kademe = v; uygula(); }, kadN) : null,
          onay('Yalnız stokta olanlar', f.stok, (v) => { f.stok = v; uygula(); })),
        h('div', { class: 'f-alt-b' }, btn('Temizle', { onclick: () => { Object.assign(f, { kat: '', alt: '', marka: [], koli: false, kademe: false, stok: false, q: '' }); icAra.value = ''; uygula(); } }), btn('Sonuçları göster', { c: 'ana-b', onclick: filtreKapat })));
    }
    function ciz() {
      filtreCiz();
      let L = suz();
      if (f.sira === 'ad') L = L.slice().sort((a, b) => a.ad.localeCompare(b.ad, 'tr'));
      else if (f.sira === 'fiyat-a' || f.sira === 'fiyat-z') { const y = f.sira === 'fiyat-a' ? 1 : -1; L = L.slice().sort((a, b) => y * (baslangic(a).net_haric - baslangic(b).net_haric)); }
      const fn = (f.kat ? 1 : 0) + (f.alt ? 1 : 0) + f.marka.length + f.koli + f.kademe + f.stok;
      filtreB.querySelector('span').textContent = fn ? 'Filtrele (' + fn + ')' : 'Filtrele';
      const cip = (m, kaldir) => h('button', { type: 'button', class: 'cip', onclick: kaldir }, m, ik('kapat'));
      rc(cipler, f.q ? cip('Arama: ' + f.q, () => { f.q = ''; icAra.value = ''; if (K.araI) K.araI.value = ''; uygula(); }) : null,
        f.alt ? cip(f.alt, () => { f.alt = ''; uygula(); }) : f.kat ? cip(f.kat, () => { f.kat = ''; uygula(); }) : null,
        f.marka.map((m) => cip(m, () => { f.marka = f.marka.filter((x) => x !== m); uygula(); })),
        f.koli ? cip('Koli ile satılanlar', () => { f.koli = false; uygula(); }) : null, f.kademe ? cip('Adet indirimi olanlar', () => { f.kademe = false; uygula(); }) : null, f.stok ? cip('Stokta', () => { f.stok = false; uygula(); }) : null);
      const gorunen = L.slice(0, goster);
      rc(sayi, h('strong', null, L.length + ' ürün'), L.length > gorunen.length ? ' · ' + gorunen.length + ' tanesi gösteriliyor' : '');
      rc(ust, h('div', { class: 'ku-sol' }, filtreB, h('div', { class: 'ara-ic' }, ik('ara'), icAra)), h('div', { class: 'ku-sag' }, h('label', { class: 'sira' }, h('span', null, 'Sırala'), siraS), h('div', { class: 'gor', role: 'group', 'aria-label': 'Görünüm' }, gorB('kart', 'izgara', 'Kart görünümü'), gorB('liste', 'satirlar', 'Liste görünümü (hızlı sipariş)'))));
      if (!L.length) return rc(sonuc, bos('Bu ölçütlere uyan ürün yok', 'Filtreleri azaltın ya da farklı bir arama deneyin.', btn('Filtreleri temizle', { onclick: () => { Object.assign(f, { kat: '', alt: '', marka: [], koli: false, kademe: false, stok: false, q: '' }); icAra.value = ''; uygula(); } })));
      rc(sonuc, f.gor === 'liste' ? listeTablo(gorunen) : h('div', { class: 'kart-izgara' }, gorunen.map(urunKart)),
        L.length > gorunen.length ? h('div', { class: 'daha' }, h('div', { class: 'daha-c' }, h('span', { style: 'width:' + (gorunen.length / L.length * 100).toFixed(1) + '%' })), h('small', null, L.length + ' üründen ' + gorunen.length + ' tanesini gördünüz'),
          btn('Daha fazla ürün göster', { onclick: () => { goster += SAYFA_N; ciz(); } })) : null);
    }
    const bas = f.alt || f.kat || (f.q ? '“' + f.q + '” için sonuçlar' : 'Tüm ürünler');
    sayfa('urunler', [
      yolGoster(...(f.kat ? [['Ürünler', '#/urunler'], ...(f.alt ? [[f.kat, katLink(f.kat)], f.alt] : [f.kat])] : ['Ürünler'])),
      h('div', { class: 'sayfa-bas' }, h('div', null, h('h1', null, bas), sayi)),
      h('div', { class: 'katalog' }, yan, h('div', { class: 'k-sag' }, ust, cipler, sonuc))], { baslik: bas });
    ciz();
  }
  function urunKart(u) {
    const b = baslangic(u), tek = u.varyantlar.length === 1, hepYok = u.varyantlar.every((v) => v.stok === 0);
    const link = '#/urun/' + encodeURIComponent(u.slug);
    const isk = b.ozel ? 'Size özel' : b.bayi_iskonto ? '%' + b.bayi_iskonto + ' bayi iskontosu' : '';
    let alt;
    if (tek && !hepYok) { const as = adetSecici(u.kural, u.kural.min, { etiket: u.ad + ' adet' }); alt = h('div', { class: 'kart-al' }, as.el, btn('Ekle', { c: 'ana-b', ik: 'sepet', onclick: () => sepeteEkle([{ sku: b.sku, adet: as.deger() }]) })); }
    else alt = h('div', { class: 'kart-al' }, btn(hepYok ? 'Ürünü incele' : u.varyantlar.length + ' seçeneği gör', { c: 'genis', href: link }, ik('sag')));
    return h('article', { class: 'kart' + (hepYok ? ' tukendi' : '') },
      h('a', { class: 'kart-g', href: link, tabIndex: -1, 'aria-hidden': 'true' }, resim(u.img, u.ad, 360, { sizes: '(max-width: 560px) 46vw, (max-width: 1100px) 30vw, 260px' }),
        h('span', { class: 'kart-rz' }, kuralRozetleri(u.kural, true).filter((x) => !x.classList.contains('not')), hepYok ? rozet('Stokta yok', 'yok') : null)),
      h('div', { class: 'kart-m' },
        h('div', { class: 'kart-marka' }, u.kategori, u.alt ? h('span', null, ' · ' + u.alt) : null),
        h('h3', null, h('a', { href: link }, u.ad)),
        h('div', { class: 'kart-sec' }, tek ? (b.ad || b.sku) : u.varyantlar.slice(0, 4).map((v) => v.ad || v.sku).join(' · ') + (u.varyantlar.length > 4 ? ' …' : '')),
        h('div', { class: 'kart-f' }, h('small', null, tek ? 'Bayi fiyatınız (KDV dahil)' : 'Başlangıç fiyatı (KDV dahil)'),
          h('div', { class: 'kf-s' }, para(b.net, 'fiyat')), kdvH(b.net_haric),
          h('div', { class: 'kf-l' }, b.liste > b.net ? h('s', null, tl(b.liste)) : null, isk ? h('span', null, isk) : null))),
      alt);
  }
  function listeTablo(L) {
    return h('div', { class: 'lt' }, h('div', { class: 'lt-bas', 'aria-hidden': 'true' }, h('span', null, 'Ürün / seçenek'), h('span', null, 'Ürün kodu'), h('span', { class: 'sg' }, 'Liste'), h('span', { class: 'sg' }, 'Sizin fiyatınız'), h('span', null, 'Stok'), h('span', null, 'Adet'), h('span')),
      L.map((u) => h('div', { class: 'lt-urun' },
        h('div', { class: 'lt-u' }, h('a', { class: 'lt-g', href: '#/urun/' + encodeURIComponent(u.slug), tabIndex: -1 }, resim(u.img, '', 180)),
          h('div', null, h('a', { class: 'lt-ad', href: '#/urun/' + encodeURIComponent(u.slug) }, u.ad), h('div', { class: 'lt-r' }, h('small', null, u.marka), kuralRozetleri(u.kural, true)))),
        u.varyantlar.map((v) => { const as = adetSecici(u.kural, u.kural.min, { etiket: u.ad + ' ' + (v.ad || '') + ' adet', not: u.kural.koli > 1 }); const ekle = () => sepeteEkle([{ sku: v.sku, adet: as.deger() }]); as.inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') ekle(); });
          return h('div', { class: 'lt-v' + (v.stok === 0 ? ' yok' : '') },
            h('span', { class: 'lt-vad' }, v.ad || 'Standart'), h('span', { class: 'lt-sku kod' }, v.sku),
            h('span', { class: 'sg lt-liste' }, h('s', null, tl(v.liste))),
            h('span', { class: 'sg lt-net' }, para(v.net), h('small', null, 'KDV hariç ' + tl(v.net_haric)), v.ozel ? h('small', null, 'Size özel') : v.kademeler.length ? h('small', null, v.kademeler.map((k) => k.min + '+: ' + fmt(k.net)).join(' · ')) : null),
            h('span', { class: 'lt-stok' }, stokRozet(v)), h('span', { class: 'lt-adet' }, as.el),
            h('span', { class: 'lt-e' }, btn('Ekle', { c: 'koyu kucuk', ik: 'sepet', disabled: v.stok === 0, onclick: ekle }))); }))));
  }
  const stokRozet = (v) => v.stok === 0 ? rozet('Stokta yok', 'yok') : v.stok == null ? h('span', { class: 'stok-b' }, '—') : v.stok <= 20 ? rozet('Az: ' + v.stok, 'az') : rozet('Stokta', 'var');

  // =============================================== ürün detay ===============================================
  async function urunDetay(slug) {
    sayfa('urunler', [yolGoster(['Ürünler', '#/urunler'], '…'), iskelet(2)]);
    const U = await katalogAl(), u = U.find((x) => x.slug === slug);
    if (!u) return sayfa('urunler', [yolGoster(['Ürünler', '#/urunler'], 'Bulunamadı'), bos('Ürün bulunamadı', 'Bu ürün satıştan kalkmış ya da adresi değişmiş olabilir.', btn('Ürünlere dön', { c: 'ana-b', href: '#/urunler' }))]);
    const G = gorseller(u), k = u.kural, V = u.varyantlar;
    let hazir = false;
    let sec = Math.max(0, V.findIndex(stokVar));

    // --- galeri ---
    let gi = 0;
    const anaG = h('button', { type: 'button', class: 'gal-ana', 'aria-label': 'Görseli büyüt' });
    const kucukler = h('div', { class: 'gal-k', role: 'tablist', 'aria-label': 'Ürün görselleri' });
    const galCiz = () => { rc(anaG, G.length ? resim(G[gi], u.ad, 720, { hemen: true, sizes: '(max-width: 900px) 92vw, 560px' }) : bosGorsel('buyuk'), G.length ? h('span', { class: 'gal-buyut' }, ik('buyut'), 'Büyüt') : null); [...kucukler.children].forEach((b, i) => { b.classList.toggle('on', i === gi); b.setAttribute('aria-selected', String(i === gi)); }); };
    if (G.length > 1) rc(kucukler, G.map((g, i) => h('button', { type: 'button', role: 'tab', 'aria-label': 'Görsel ' + (i + 1), onclick: () => { gi = i; galCiz(); } }, resim(g, '', 180))));
    anaG.onclick = () => G.length && buyutec(G, gi, u.ad);
    galCiz();
    const galeri = h('div', { class: 'galeri' }, anaG, G.length > 1 ? kucukler : null);

    // --- satın alma kutusu ---
    const chipK = h('div', { class: 'sec-ler', role: 'radiogroup', 'aria-label': 'Seçenek' });
    const secBilgi = h('div', { class: 'sec-bilgi' }), fiyatK = h('div', { class: 'al-fiyat' }), alAlt = h('div', { class: 'al-alt' });
    const asAl = adetSecici(k, k.min, { buyuk: true, not: k.koli > 1, etiket: 'Adet', degisti: () => alCiz(), enter: () => alEkle() });
    const alB = btn('Sepete ekle', { c: 'ana-b buyuk', ik: 'sepet', onclick: () => alEkle() });
    function alEkle() { const v = V[sec]; if (v.stok === 0) return; sepeteEkle([{ sku: v.sku, adet: asAl.deger() }]); }
    function alCiz() {
      const v = V[sec], a = asAl.deger(), bh = birimHaric(v, a), bd = birimDahil(v, a), ko = kademeOrani(v, a), sn = sonrakiKademe(v, a);
      [...chipK.children].forEach((c, i) => { c.classList.toggle('on', i === sec); c.setAttribute('aria-checked', String(i === sec)); });
      rc(secBilgi, h('span', null, 'Ürün kodu ', h('b', { class: 'kod' }, v.sku)), stokRozet(v));
      rc(fiyatK,
        h('small', { class: 'al-et' }, 'Sizin fiyatınız · KDV dahil'),
        h('div', { class: 'al-f1' }, para(bd, 'fiyat buyuk'), h('span', { class: 'kdv' }, 'birim')),
        h('div', { class: 'al-f2' }, v.liste > bd ? h('s', null, 'Liste ' + tl(v.liste)) : null,
          v.ozel ? rozet('Size özel fiyat', 'yesil') : [v.bayi_iskonto ? rozet('%' + v.bayi_iskonto + ' bayi iskontosu', 'yesil') : null, ko ? rozet('+%' + ko + ' adet indirimi', 'yesil') : null]),
        h('small', { class: 'al-dahil' }, 'KDV hariç birim ' + tl(bh) + ' · KDV %' + v.kdv));
      rc(alAlt,
        h('div', { class: 'al-tutar' }, h('span', null, a + ' adet' + (koliMetni(k, a) ? ' (' + koliMetni(k, a) + ')' : '')), h('strong', null, tl(yuv(bd * a)), h('small', null, ' KDV dahil'))),
        sn && !v.ozel ? h('div', { class: 'al-ipucu' }, ik('yuzde'), h('span', null, sn.min + ' adet ve üzerinde birim fiyat ', h('b', null, tl(sn.net)), ' (KDV dahil)', ' (%' + sn.iskonto + ' adet indirimi). ', h('button', { type: 'button', class: 'bag', onclick: () => { asAl.yaz(sn.min); } }, sn.min + ' adede çıkar'))) : null);
      alB.disabled = v.stok === 0; alB.querySelector('span').textContent = v.stok === 0 ? 'Stokta yok' : 'Sepete ekle';
      cubukGuncelle();
    }
    rc(chipK, V.map((v, i) => h('button', { type: 'button', role: 'radio', class: 'sec-c' + (v.stok === 0 ? ' yok' : ''), onclick: () => { sec = i; alCiz(); } },
      h('span', null, v.ad || 'Standart'), h('small', null, tl(v.net)))));
    alCiz();

    // --- seçenek ve fiyat tablosu ---
    const M = V.map((v) => ({ v, as: null, tutar: h('span', { class: 'mt-tutar' }), birim: h('span') }));
    const secimOzet = h('div', { class: 'mt-ozet' });
    const topluB = btn('Seçilenleri sepete ekle', { c: 'ana-b', ik: 'sepet', disabled: true, onclick: () => topluEkle() });
    function secimler() { return M.map((m) => ({ sku: m.v.sku, adet: m.as.deger(), m })).filter((x) => x.adet > 0); }
    function topluEkle() { const S = secimler(); if (!S.length) return; sepeteEkle(S.map(({ sku, adet }) => ({ sku, adet }))); for (const x of S) x.m.as.yaz(0); }
    function mtGuncelle() {
      let n = 0, a = 0, t = 0;
      for (const m of M) {
        const d = m.as.deger(), bh = birimHaric(m.v, d || k.min), bd = birimDahil(m.v, d || k.min);
        rc(m.birim, para(bd), h('small', null, 'KDV hariç ' + fmt(bh)), kademeOrani(m.v, d) > (m.v.kademe_iskonto || 0) ? rozet('+%' + kademeOrani(m.v, d), 'yesil kucuk') : null);
        rc(m.tutar, d ? para(yuv(bd * d)) : h('span', { class: 'ip' }, '—'));
        if (d) { n++; a += d; t += bd * d; }
      }
      rc(secimOzet, n ? [h('span', null, h('b', null, n + ' seçenek'), ' · ' + a + ' adet'), h('strong', null, tl(yuv(t)), h('small', null, ' KDV dahil'))] : h('span', { class: 'ip' }, 'Adet girin; birden çok seçeneği tek seferde sepete ekleyebilirsiniz.'));
      topluB.disabled = !n; cubukGuncelle();
    }
    for (const m of M) m.as = adetSecici(k, 0, { sifir: true, not: k.koli > 1, etiket: (m.v.ad || 'Standart') + ' adet', degisti: mtGuncelle, enter: () => { if (m.as.deger() > 0) topluEkle(); } });
    const matris = h('section', { class: 'blok matris', id: 'secenekler' },
      h('div', { class: 'blok-b' }, h('h2', null, 'Seçenekler ve fiyatlar'), h('span', { class: 'ip' }, 'Birim fiyatlar KDV dahildir; adet indirimi girilen adede göre uygulanır.')),
      h('div', { class: 'mt', role: 'table', 'aria-label': 'Seçenekler ve fiyatlar' },
        h('div', { class: 'mt-s mt-bas', role: 'row' }, ['Seçenek', 'Ürün kodu', 'Liste fiyatı', 'Sizin fiyatınız (KDV dahil)', 'Stok', 'Adet', 'Tutar', ''].map((x, i) => h('span', { role: 'columnheader', class: [2, 3, 6].includes(i) ? 'sg' : null }, x))),
        M.map((m) => h('div', { class: 'mt-s' + (m.v.stok === 0 ? ' yok' : ''), role: 'row' },
          h('span', { class: 'mt-ad', role: 'cell' }, m.v.ad || 'Standart'), h('span', { class: 'mt-sku kod', role: 'cell' }, m.v.sku),
          h('span', { class: 'sg mt-liste', role: 'cell' }, h('s', null, tl(m.v.liste))),
          h('span', { class: 'sg mt-net', role: 'cell' }, m.birim), h('span', { class: 'mt-stok', role: 'cell' }, stokRozet(m.v)),
          h('span', { class: 'mt-adet', role: 'cell' }, m.as.el), h('span', { class: 'sg', role: 'cell' }, m.tutar),
          h('span', { class: 'mt-e', role: 'cell' }, btn('Ekle', { c: 'koyu kucuk', disabled: m.v.stok === 0, onclick: () => { const a = m.as.deger() || k.min; sepeteEkle([{ sku: m.v.sku, adet: a }]); m.as.yaz(0); } }))))),
      h('div', { class: 'mt-alt' }, secimOzet, topluB));
    mtGuncelle();

    // --- adet indirimi tablosu ---
    const kadV = V.filter((v) => v.kademeler.length);
    const kademeT = kadV.length ? h('section', { class: 'blok' },
      h('div', { class: 'blok-b' }, h('h2', null, 'Adet arttıkça fiyat'), h('span', { class: 'ip' }, 'Birim fiyat, KDV dahil')),
      h('div', { class: 'tablo-k' }, h('table', { class: 'tablo kademe-t' },
        h('thead', null, h('tr', null, h('th', null, 'Seçenek'), h('th', { class: 'sg' }, k.min + '+ adet'), k.kademe.map((x) => h('th', { class: 'sg' }, x.min + '+ adet', h('small', null, '%' + x.iskonto + ' ek indirim'))))),
        h('tbody', null, kadV.map((v) => h('tr', null, h('td', null, h('strong', null, v.ad || 'Standart'), h('small', { class: 'kod' }, v.sku)), h('td', { class: 'sg' }, tl(v.net), h('small', null, 'KDV hariç ' + tl(v.net_haric))),
          k.kademe.map((x) => { const y = v.kademeler.find((z) => z.min === x.min); return h('td', { class: 'sg yesil-m' }, y ? [tl(y.net), h('small', null, 'KDV hariç ' + tl(haric(v, y.net)))] : '—'); })))))),
      k.koli > 1 ? h('p', { class: 'ip' }, 'Koli içi ' + k.koli + ' adet: ' + k.kademe.map((x) => x.min % k.koli === 0 ? x.min + ' adet = ' + x.min / k.koli + ' koli' : null).filter(Boolean).join(', ') + '.') : null) : null;

    // --- açıklama ---
    const ac = aciklamaBlok(u);
    const ilgili = U.filter((x) => x.id !== u.id && x.alt && x.alt === u.alt).concat(U.filter((x) => x.id !== u.id && x.kategori === u.kategori && x.alt !== u.alt)).slice(0, 8);

    // --- mobil sabit çubuk ---
    const cubuk = h('div', { class: 'mob-cubuk' });
    function cubukGuncelle() {
      if (!hazir) return;
      const S = secimler();
      if (S.length) { const t = S.reduce((s, x) => s + birimDahil(x.m.v, x.adet) * x.adet, 0); rc(cubuk, h('div', { class: 'mc-m' }, h('small', null, S.length + ' seçenek · ' + S.reduce((s, x) => s + x.adet, 0) + ' adet'), h('strong', null, tl(yuv(t)), h('small', null, ' KDV dahil'))), btn('Sepete ekle', { c: 'ana-b', ik: 'sepet', onclick: topluEkle })); }
      else { const v = V[sec], a = asAl.deger(); rc(cubuk, h('div', { class: 'mc-m' }, h('small', null, (v.ad || 'Standart') + ' · ' + a + ' adet'), h('strong', null, tl(yuv(birimDahil(v, a) * a)), h('small', null, ' KDV dahil'))), btn(v.stok === 0 ? 'Stokta yok' : 'Sepete ekle', { c: 'ana-b', ik: 'sepet', disabled: v.stok === 0, onclick: alEkle })); }
    }
    hazir = true; cubukGuncelle();

    sayfa('urunler', [
      yolGoster(['Ürünler', '#/urunler'], [u.kategori, katLink(u.kategori)], ...(u.alt ? [[u.alt, katLink(u.kategori, u.alt)]] : []), u.ad),
      h('div', { class: 'ud' },
        galeri,
        h('div', { class: 'ud-bilgi' },
          h('div', { class: 'ud-marka' }, u.marka, u.alt ? h('span', null, u.alt) : null),
          h('h1', null, u.ad),
          h('div', { class: 'ud-meta' }, h('span', null, V.length > 1 ? V.length + ' seçenek' : 'Tek seçenek'), h('span', null, 'KDV %' + u.kdv), kuralRozetleri(k)),
          h('div', { class: 'al-kutu' },
            V.length > 1 ? [h('div', { class: 'al-b' }, 'Seçenek'), chipK] : null,
            secBilgi, fiyatK,
            h('div', { class: 'al-eylem' }, asAl.el, alB), alAlt,
            V.length > 1 ? h('a', { class: 'bag al-tum', href: '#secenekler', onclick: (e) => { e.preventDefault(); document.getElementById('secenekler').scrollIntoView({ behavior: 'smooth', block: 'start' }); } }, 'Tüm seçenekleri tablo hâlinde sipariş edin', ik('asagi')) : null),
          h('ul', { class: 'kosul' }, kuralCumleleri(u).map(([i, m]) => h('li', null, ik(i), h('span', null, m)))))),
      matris, kademeT,
      h('div', { class: 'ud-alt' }, ac, h('section', { class: 'blok ozellik' }, h('h2', null, 'Ürün bilgileri'), h('dl', { class: 'bilgi-dl' },
        [['Marka', u.marka], ['Kategori', u.kategori], ['Ürün grubu', u.alt], ['Seçenekler', V.map((v) => v.ad).filter(Boolean).join(', ')], ['Ürün kodları', V.map((v) => v.sku).join(', ')], ['KDV oranı', '%' + u.kdv],
          ['Satış birimi', k.sadece_koli ? 'Koli (' + k.koli + ' adet)' : k.koli > 1 ? 'Adet · koli içi ' + k.koli : 'Adet'], ['En az sipariş', k.min + ' adet']].filter(([, x]) => x).map(([a, b]) => [h('dt', null, a), h('dd', { class: a === 'Ürün kodları' ? 'kod' : null }, b)])))),
      ilgili.length ? h('section', { class: 'ilgili' }, h('div', { class: 'blok-b' }, h('h2', null, 'Aynı gruptaki ürünler'), h('a', { class: 'bag', href: katLink(u.kategori, u.alt) }, 'Tümünü gör', ik('sag'))), h('div', { class: 'kart-serit' }, ilgili.map(urunKart))) : null,
      cubuk,
    ], { baslik: u.ad });
  }
  function aciklamaBlok(u) {
    const satir = String(u.aciklama || '').split(/\r?\n/).map((s) => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
    if (satir.length && tr(satir[0]) === tr(u.ad)) satir.shift();
    if (!satir.length) return h('section', { class: 'blok aciklama' }, h('h2', null, 'Ürün açıklaması'), h('p', { class: 'ip' }, 'Bu ürün için açıklama eklenmemiş. Ürünle ilgili sorularınız için bizimle iletişime geçin.'));
    const ic = h('div', { class: 'ac-ic' }, satir.map((s) => {
      const m = s.match(/^([^.:!?]{3,60}):\s+(.+)$/);
      if (s.length <= 80 && !/[.!;,]$/.test(s)) return h('h3', null, s);
      if (m) return h('p', null, h('strong', null, m[1] + ': '), m[2]);
      return h('p', null, s);
    }));
    const uzun = satir.join(' ').length > 1400;
    const blok = h('section', { class: 'blok aciklama' + (uzun ? ' kisa' : '') }, h('h2', null, 'Ürün açıklaması'), ic);
    if (uzun) blok.append(h('button', { type: 'button', class: 'btn sade ac-dev', onclick: (e) => { blok.classList.toggle('kisa'); e.currentTarget.querySelector('span').textContent = blok.classList.contains('kisa') ? 'Devamını göster' : 'Daha az göster'; } }, h('span', null, 'Devamını göster'), ik('asagi')));
    return blok;
  }
  function buyutec(G, i, ad) {
    const onceki = document.activeElement;
    const resimK = h('div', { class: 'bt-r' }), say = h('span', { class: 'bt-say' }), kk = h('div', { class: 'bt-k' });
    const kapat = () => { o.remove(); document.body.classList.remove('kilit'); document.removeEventListener('keydown', tus); onceki && onceki.focus && onceki.focus(); };
    const git = (n) => { i = (n + G.length) % G.length; ciz(); };
    const ciz = () => {
      const im = resim(G[i], ad, 1080, { hemen: true });
      im.addEventListener('click', (e) => { im.classList.toggle('zum'); konum(e); });
      const konum = (e) => { if (!im.classList.contains('zum')) return; const r = im.getBoundingClientRect(); im.style.transformOrigin = ((e.clientX - r.left) / r.width * 100) + '% ' + ((e.clientY - r.top) / r.height * 100) + '%'; };
      im.addEventListener('mousemove', konum);
      rc(resimK, im); say.textContent = (i + 1) + ' / ' + G.length;
      [...kk.children].forEach((b, j) => b.classList.toggle('on', j === i));
    };
    const tus = (e) => { if (e.key === 'Escape') kapat(); else if (e.key === 'ArrowRight' && G.length > 1) git(i + 1); else if (e.key === 'ArrowLeft' && G.length > 1) git(i - 1); };
    if (G.length > 1) rc(kk, G.map((g, j) => h('button', { type: 'button', 'aria-label': 'Görsel ' + (j + 1), onclick: () => git(j) }, resim(g, '', 180))));
    const xB = h('button', { type: 'button', class: 'bt-x', 'aria-label': 'Kapat', onclick: kapat }, ik('kapat'));
    const o = h('div', { class: 'buyutec', role: 'dialog', 'aria-modal': 'true', 'aria-label': ad, onclick: (e) => { if (e.target === o || e.target === resimK) kapat(); } },
      h('div', { class: 'bt-ust' }, h('strong', null, ad), say, xB), resimK,
      G.length > 1 ? [h('button', { type: 'button', class: 'bt-o sol', 'aria-label': 'Önceki görsel', onclick: () => git(i - 1) }, ik('sol')), h('button', { type: 'button', class: 'bt-o sag', 'aria-label': 'Sonraki görsel', onclick: () => git(i + 1) }, ik('sag'))] : null,
      kk, h('small', { class: 'bt-ip' }, 'Yakınlaştırmak için görsele tıklayın'));
    document.body.append(o); document.body.classList.add('kilit'); document.addEventListener('keydown', tus); ciz(); xB.focus();
  }

  // =============================================== hızlı sipariş ===============================================
  async function hizli() {
    sayfa('hizli', [yolGoster('Hızlı sipariş'), iskelet(2)]);
    await katalogAl();
    const V = [...SKU.values()].map(({ u, v }) => ({ u, v, s: tr(v.sku + ' ' + u.ad + ' ' + v.ad + ' ' + u.marka) }));
    const govde = h('div', { class: 'hs-govde' }), ozet = h('div', { class: 'hs-ozet' });
    const R = [];
    function ozetCiz() {
      const D = R.filter((r) => r.x && r.as && r.as.deger() > 0);
      const t = D.reduce((s, r) => s + birimDahil(r.x.v, r.as.deger()) * r.as.deger(), 0);
      rc(ozet, h('div', null, h('small', null, 'Eklenecek'), h('strong', null, D.length + ' kalem · ' + D.reduce((s, r) => s + r.as.deger(), 0) + ' adet')),
        h('div', null, h('small', null, 'Tahmini tutar (KDV dahil)'), h('strong', null, tl(yuv(t)))),
        h('div', { class: 'hs-e' }, btn('Sepete ekle', { ik: 'sepet', disabled: !D.length, onclick: () => ekle(false) }), btn('Sepete ekle ve sepete git', { c: 'ana-b', disabled: !D.length, onclick: () => ekle(true) })));
    }
    function satir(x0, adet0) {
      const r = { x: null, as: null };
      const inp = h('input', { type: 'text', placeholder: 'Ürün kodu ya da adı yazın', 'aria-label': 'Ürün kodu ya da adı', autocomplete: 'off', spellcheck: false, role: 'combobox', 'aria-expanded': 'false' });
      const liste = h('div', { class: 'hs-oneri', role: 'listbox', hidden: true });
      const urunH = h('div', { class: 'hs-urun' }), adetH = h('div', { class: 'hs-adet' }), birimH = h('div', { class: 'hs-birim sg' }), tutarH = h('div', { class: 'hs-tutar sg' });
      const sil = h('button', { type: 'button', class: 'btn sade ikon kucuk', 'aria-label': 'Satırı sil', onclick: () => { R.splice(R.indexOf(r), 1); el.remove(); if (!R.length) satir(); ozetCiz(); } }, ik('cop'));
      const no = h('span', { class: 'hs-no' });
      const el = h('div', { class: 'hs-s' }, no, h('div', { class: 'hs-kod' }, inp, liste), urunH, adetH, birimH, tutarH, sil);
      let os = -1, oL = [];
      const fiyatCiz = () => { if (!r.x) { rc(birimH); rc(tutarH); return; } const a = r.as.deger(), b = birimDahil(r.x.v, a); rc(birimH, para(b), kdvH(birimHaric(r.x.v, a))); rc(tutarH, para(yuv(b * a))); ozetCiz(); };
      const sec = (x, adet) => {
        r.x = x; inp.value = x.v.sku; liste.hidden = true; inp.setAttribute('aria-expanded', 'false'); el.classList.remove('hata');
        const k = x.u.kural;
        rc(urunH, h('a', { href: '#/urun/' + encodeURIComponent(x.u.slug), class: 'hs-g', tabIndex: -1 }, resim(x.u.img, '', 180)), h('div', null, h('strong', null, x.u.ad), h('small', null, (x.v.ad || 'Standart') + (k.sadece_koli ? ' · koli ' + k.koli + ' adet' : k.koli > 1 ? ' · koli içi ' + k.koli : '') + (k.min > 1 && !k.sadece_koli ? ' · en az ' + k.min : '') + (k.adim > 1 && !k.sadece_koli ? ' · ' + k.adim + "'er" : '')), x.v.stok === 0 ? rozet('Stokta yok', 'yok') : null));
        const ist = adet || k.min;
        r.as = adetSecici(k, ist, { not: k.koli > 1, degisti: fiyatCiz, enter: () => { const son = R[R.length - 1]; (son === r || son.x ? satir() : son).inp.focus(); } });
        rc(adetH, r.as.el, adet && duzelt(k, adet) !== adet ? h('small', { class: 'hs-duz' }, adet + ' → ' + duzelt(k, adet) + ' (kurala göre)') : null);
        fiyatCiz();
      };
      r.sec = sec; r.inp = inp;
      const oneriCiz = () => {
        const t = tr(inp.value).trim(); os = -1;
        if (!t) { liste.hidden = true; return; }
        const P = t.split(/\s+/);
        oL = V.filter((x) => P.every((p) => x.s.includes(p))).sort((a, b) => (tr(b.v.sku).startsWith(t) - tr(a.v.sku).startsWith(t))).slice(0, 8);
        rc(liste, oL.length ? oL.map((x, i) => h('button', { type: 'button', role: 'option', class: 'hs-o', onmousedown: (e) => e.preventDefault(), onclick: () => { sec(x); r.as.inp.focus(); } },
          h('span', { class: 'kod' }, x.v.sku), h('span', null, x.u.ad + (x.v.ad ? ' · ' + x.v.ad : '')), h('b', null, tl(x.v.net)))) : h('div', { class: 'hs-o-yok' }, 'Eşleşen ürün yok'));
        liste.hidden = false; inp.setAttribute('aria-expanded', 'true');
      };
      inp.addEventListener('input', () => { if (r.x && inp.value !== r.x.v.sku) { r.x = null; r.as = null; rc(urunH); rc(adetH); rc(birimH); rc(tutarH); ozetCiz(); } oneriCiz(); });
      inp.addEventListener('blur', () => setTimeout(() => {
        liste.hidden = true; inp.setAttribute('aria-expanded', 'false');
        if (!r.x && inp.value.trim()) { const x = SKU.get(inp.value.trim()) || [...SKU.values()].find((y) => tr(y.v.sku) === tr(inp.value)); if (x) sec(x); else { el.classList.add('hata'); rc(urunH, h('span', { class: 'hs-yok' }, ik('uyari'), 'Bu kodla ürün bulunamadı')); } }
      }, 120));
      inp.addEventListener('keydown', (e) => {
        const B = [...liste.querySelectorAll('.hs-o')];
        if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !liste.hidden && B.length) { e.preventDefault(); os = (os + (e.key === 'ArrowDown' ? 1 : -1) + B.length) % B.length; B.forEach((b, i) => b.classList.toggle('on', i === os)); }
        else if (e.key === 'Enter') { e.preventDefault(); const x = os >= 0 ? oL[os] : (SKU.get(inp.value.trim()) ? { ...SKU.get(inp.value.trim()) } : oL.length === 1 ? oL[0] : null); if (x) { sec(x.v ? x : x); r.as.inp.focus(); } }
        else if (e.key === 'Escape') liste.hidden = true;
      });
      inp.addEventListener('paste', (e) => { const t = (e.clipboardData || window.clipboardData).getData('text'); if (/\n/.test(t.trim())) { e.preventDefault(); yapistir(t); } });
      R.push(r); govde.append(el); numara();
      if (x0) sec(x0, adet0);
      return r;
    }
    const numara = () => [...govde.children].forEach((e, i) => (e.querySelector('.hs-no').textContent = i + 1));
    new MutationObserver(numara).observe(govde, { childList: true });
    function ekle(git) {
      const D = R.filter((r) => r.x && r.as && r.as.deger() > 0);
      if (!D.length) return;
      sepeteEkle(D.map((r) => ({ sku: r.x.v.sku, adet: r.as.deger() })), { sessiz: git });
      if (git) location.hash = '#/sepet';
      else { for (const r of D) { R.splice(R.indexOf(r), 1); } rc(govde); R.length = 0; for (let i = 0; i < 3; i++) satir(); ozetCiz(); }
    }
    const yapK = h('textarea', { rows: 6, spellcheck: false, placeholder: 'HG-CCK-20L 24\nHG-FDE-40L\t12\nHG-HMX-01L;48', 'aria-label': 'Ürün kodu ve adet listesi' });
    const yapSonuc = h('div', { class: 'yap-sonuc', role: 'status' });
    function yapistir(metin) {
      const tamam = [], hatali = [];
      for (const s of String(metin).split(/\r?\n/)) {
        const t = s.trim(); if (!t) continue;
        const p = t.split(/[\t;,]+|\s+/).filter(Boolean);
        const kod = p[0], adet = Math.floor(+String(p[p.length - 1]).replace(/\D/g, '') || 0);
        const x = SKU.get(kod) || [...SKU.values()].find((y) => tr(y.v.sku) === tr(kod));
        if (!x || p.length < 2 || !(adet > 0)) { hatali.push(t); continue; }
        tamam.push([x, adet]);
      }
      for (const r of [...R]) if (!r.x && !r.inp.value.trim()) { R.splice(R.indexOf(r), 1); [...govde.children].find((e) => e.contains(r.inp))?.remove(); }
      for (const [x, a] of tamam) satir(x, a);
      if (!R.length) satir();
      ozetCiz();
      rc(yapSonuc, tamam.length ? h('div', { class: 'not y' }, ik('tik'), tamam.length + ' satır tabloya eklendi.') : null,
        hatali.length ? h('div', { class: 'not k' }, ik('uyari'), h('div', null, h('strong', null, hatali.length + ' satır tanınmadı'), h('ul', null, hatali.slice(0, 8).map((x) => h('li', { class: 'kod' }, x))), h('small', null, 'Her satırda önce ürün kodu, sonra adet olmalı.'))) : null);
    }
    sayfa('hizli', [
      yolGoster('Hızlı sipariş'),
      baslik('Hızlı sipariş', 'Ürün kodunu ya da adını yazın, listeden seçin ve adedi girin. Adetler koli ve en az adet koşuluna göre kendiliğinden düzeltilir.'),
      h('div', { class: 'hs-yer' },
        h('section', { class: 'blok hs-tablo' },
          h('div', { class: 'hs-s hs-bas', 'aria-hidden': 'true' }, h('span', null, '#'), h('span', null, 'Ürün kodu'), h('span', null, 'Ürün'), h('span', null, 'Adet'), h('span', { class: 'sg' }, 'Birim (KDV dahil)'), h('span', { class: 'sg' }, 'Tutar'), h('span')),
          govde,
          h('div', { class: 'hs-alt' }, btn('Satır ekle', { ik: 'arti', c: 'sade', onclick: () => satir().inp.focus() }), h('span', { class: 'ip' }, 'Kısayol: kod kutusunda Enter adede, adet kutusunda Enter yeni satıra geçer.'))),
        h('aside', { class: 'hs-yan' },
          h('section', { class: 'blok' }, h('h2', null, ik('yapistir'), 'Listeden yapıştır'), h('p', { class: 'ip' }, 'Excel ya da not defterinden “ürün kodu – adet” sütunlarını kopyalayıp yapıştırın. Her satıra bir ürün.'), yapK,
            btn('Tabloya aktar', { c: 'genis', onclick: () => { yapistir(yapK.value); yapK.value = ''; } }), yapSonuc))),
      h('div', { class: 'hs-ozet-k' }, ozet)], { baslik: 'Hızlı sipariş' });
    for (let i = 0; i < 4; i++) satir();
    ozetCiz();
    setTimeout(() => R[0] && R[0].inp.focus(), 0);
  }

  // =============================================== sepet ===============================================
  const sepetSifir = () => ({ yontem: null, adres: null, not: '', teslimat: 'bayi', etiketler: [], kargo_firma: '', takip_no: '', etiket_not: '', musteri: {} });
  let sepetDurum = sepetSifir();
  // Kargo etiketi: dosya ham gövdeyle yüklenir (ilerleme için XMLHttpRequest)
  const ETIKET_TUR = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg' }, ETIKET_MB = 3, ETIKET_N = 5;
  const boyutMetni = (n) => n >= 1048576 ? (n / 1048576).toLocaleString('tr-TR', { maximumFractionDigits: 1 }) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
  const etiketTuru = (f) => { const u = (String(f.name).match(/\.([a-z0-9]+)$/i) || [])[1]; const t = u && ETIKET_TUR[u.toLowerCase()]; return Object.values(ETIKET_TUR).includes(f.type) ? f.type : t || ''; };
  function etiketYukle(dosya, tur, ilerle) {
    return new Promise((ok, red) => {
      const x = new XMLHttpRequest(); x.open('POST', '/api/etiket'); x.withCredentials = true;
      x.setRequestHeader('Content-Type', tur); x.setRequestHeader('X-Dosya-Ad', encodeURIComponent(dosya.name)); x.setRequestHeader('X-CSRF', CSRF);
      x.upload.onprogress = (e) => { if (e.lengthComputable) ilerle(e.loaded / e.total); };
      x.onload = () => { let d = {}; try { d = JSON.parse(x.responseText); } catch (e) { /* yanıt json değil */ } if (x.status >= 200 && x.status < 300 && d.id) ok(d); else red(new Error(d.hata || (x.status === 413 ? 'Dosya 3 MB sınırını aşıyor.' : x.status === 404 ? 'Etiket yükleme şu an kullanılamıyor.' : 'Dosya yüklenemedi.'))); };
      x.onerror = () => red(new Error('Sunucuya ulaşılamadı.'));
      x.send(dosya);
    });
  }
  const telGecerli = (t) => /^0?5\d{9}$/.test(String(t || '').replace(/\D/g, '')) || /^0?[2-4]\d{9}$/.test(String(t || '').replace(/\D/g, ''));
  function teslimatTamam() {
    const d = sepetDurum;
    if (!BEN.dropship || d.teslimat === 'bayi') return true;
    if (d.teslimat === 'etiket') return d.etiketler.some((x) => x.durum === 'tamam') && !d.etiketler.some((x) => x.durum === 'yukleniyor');
    const m = d.musteri; return !!(m.ad && m.ad.trim().length >= 3 && telGecerli(m.tel) && m._tamam);
  }
  function teslimatGovde() {
    const d = sepetDurum;
    if (!BEN.dropship || d.teslimat === 'bayi') return { tip: 'bayi', adres_id: d.adres };
    if (d.teslimat === 'etiket') return { tip: 'etiket', etiketler: d.etiketler.filter((x) => x.durum === 'tamam').map((x) => x.id), kargo_firma: d.kargo_firma.trim(), takip_no: d.takip_no.trim(), not: d.etiket_not.trim() };
    const { _tamam, ...m } = d.musteri; return { tip: 'musteri', musteri: { ad: (m.ad || '').trim(), tel: (m.tel || '').trim(), il: m.il || '', ilce: m.ilce || '', mahalle: m.mahalle || '', adres: (m.adres || '').trim(), posta_kodu: m.posta_kodu || '', not: (m.not || '').trim() } };
  }
  // Güvenli ödeme sayfasına geçiş (yalnız https)
  function odemeyeGit(url) {
    if (!/^https:\/\//i.test(String(url || ''))) return false;
    document.body.append(h('div', { class: 'yonlen', role: 'status', 'aria-live': 'polite' }, h('div', { class: 'yonlen-k' }, h('span', { class: 'yonlen-d', 'aria-hidden': 'true' }), ik('kilit'),
      h('strong', null, 'Güvenli ödeme sayfasına yönlendiriliyorsunuz'), h('p', null, 'Kart bilgileriniz bu portalda istenmez; ödemeyi açılan sayfada tamamlarsınız. Ödemeden sonra bu sayfaya kendiliğinden dönersiniz.'),
      h('a', { href: url, rel: 'noopener' }, 'Sayfa açılmazsa buraya tıklayın'))));
    setTimeout(() => location.assign(url), 700);
    return true;
  }

  async function sepet(o = {}) {
    if (!o.yenile) sayfa('sepet', [yolGoster('Sepet'), iskelet(2)]);
    await katalogAl();
    const L = sepetAl();
    if (!L.length) return sayfa('sepet', [yolGoster('Sepet'), baslik('Sepet'), h('section', { class: 'blok' }, bos('Sepetiniz boş', 'Ürün kataloğundan ya da ürün koduyla hızlı sipariş ekranından ürün ekleyebilirsiniz.', btn('Ürün kataloğu', { c: 'ana-b', href: '#/urunler' }), btn('Hızlı sipariş', { ik: 'simsek', href: '#/hizli' })))], { baslik: 'Sepet' });
    const ds = !!BEN.dropship;
    if (!ds) sepetDurum.teslimat = 'bayi';
    let S; try { S = await api('/sepet', { satirlar: L, ...(ds ? { teslimat_tip: sepetDurum.teslimat } : {}) }); } catch (e) { if (e.message === 'oturum') return; throw e; }
    const adresler = BEN.adresler || [];
    if (!S.yontemler.some((y) => y.id === sepetDurum.yontem && y.acik)) sepetDurum.yontem = (S.yontemler.find((y) => y.acik) || {}).id || null;
    if (!adresler.some((a) => a.id === sepetDurum.adres)) sepetDurum.adres = adresler[0] ? adresler[0].id : null;
    const msj = h('div', { role: 'alert' }, o.not || null);
    let zz;
    const degistir = (sku, adet) => { const M = sepetAl(), x = M.find((y) => y.sku === sku); if (x) x.adet = adet; sepetYaz(M); clearTimeout(zz); zz = setTimeout(() => sepet({ yenile: true }), adet ? 350 : 0); };
    const satirlar = S.kalemler.map((k) => {
      const s = SKU.get(k.sku), as = adetSecici(k.kural, k.adet, { not: k.kural.koli > 1, etiket: k.ad + ' adet', degisti: (a) => degistir(k.sku, a) });
      return h('div', { class: 'sp-s' + (k.hata ? ' hata' : '') },
        h('a', { class: 'sp-g', href: '#/urun/' + encodeURIComponent(k.slug), tabIndex: -1 }, resim(k.img, k.ad, 180)),
        h('div', { class: 'sp-m' },
          h('a', { class: 'sp-ad', href: '#/urun/' + encodeURIComponent(k.slug) }, k.ad),
          h('div', { class: 'sp-v' }, h('span', null, k.varyant || 'Standart'), h('span', { class: 'kod' }, k.sku), s && s.v.stok === 0 ? rozet('Stokta yok', 'yok') : null),
          h('div', { class: 'sp-r' }, kuralRozetleri(k.kural, true)),
          h('div', { class: 'sp-b' }, h('span', null, para(k.net), ' birim'), k.liste > k.net ? h('s', null, tl(k.liste)) : null,
            h('span', { class: 'sp-isk' }, k.ozel ? 'Size özel fiyat' : [k.bayi_iskonto ? '%' + k.bayi_iskonto + ' bayi' : null, k.kademe_iskonto ? '%' + k.kademe_iskonto + ' adet indirimi' : null].filter(Boolean).join(' + '))),
          k.hata ? h('div', { class: 'not k kucuk' }, ik('uyari'), k.hata) : null,
          k.sonraki ? h('div', { class: 'sp-ipucu' }, ik('yuzde'), h('span', null, h('b', null, (k.sonraki.min - k.adet) + ' adet'), ' daha ekleyin, ', h('b', null, '%' + k.sonraki.iskonto), ' adet indirimi uygulansın.'), h('button', { type: 'button', class: 'bag', onclick: () => { as.yaz(k.sonraki.min); } }, k.sonraki.min + ' adede çıkar')) : null),
        h('div', { class: 'sp-adet' }, as.el),
        h('div', { class: 'sp-t' }, para(k.tutar), kdvH(k.tutar_haric)),
        h('button', { type: 'button', class: 'btn sade ikon sp-sil', 'aria-label': 'Sepetten çıkar: ' + k.ad, onclick: () => degistir(k.sku, 0) }, ik('cop')));
    });

    // --- ödeme yöntemi ---
    const ICON = { cari: 'defter', havale: 'banka', kart: 'kart' };
    const yonNot = (y) => y.id === 'kart' && y.acik ? 'Güvenli ödeme sayfasına yönlendirilirsiniz. Tek çekim ya da vade farkıyla taksit; taksit seçenekleri ödeme sayfasında gösterilir.' : y.not;
    const yonK = h('div', { class: 'yon-l', role: 'radiogroup', 'aria-label': 'Ödeme yöntemi' });
    const yonCiz = () => rc(yonK, S.yontemler.map((y) => h('label', { class: 'yon' + (y.id === sepetDurum.yontem ? ' on' : '') + (y.acik ? '' : ' kapali') },
      h('input', { type: 'radio', name: 'yon', value: y.id, checked: y.id === sepetDurum.yontem, disabled: !y.acik, onchange: () => { sepetDurum.yontem = y.id; yonCiz(); onayCiz(); } }),
      h('span', { class: 'yon-i' }, ik(ICON[y.id] || 'kart')), h('span', { class: 'yon-m' }, h('strong', null, y.id === 'kart' && y.acik ? 'Kredi kartı' : y.ad), h('small', null, yonNot(y))), h('span', { class: 'yon-r', 'aria-hidden': 'true' }))));
    yonCiz();

    // --- teslimat ---
    const adrK = h('div', { class: 'adr-l', role: 'radiogroup', 'aria-label': 'Teslimat adresi' });
    const adrCiz = () => rc(adrK, adresler.length ? adresler.map((a) => h('label', { class: 'adr' + (a.id === sepetDurum.adres ? ' on' : '') },
      h('input', { type: 'radio', name: 'adr', checked: a.id === sepetDurum.adres, onchange: () => { sepetDurum.adres = a.id; adrCiz(); } }),
      h('span', null, h('strong', null, a.baslik || 'Adres'), h('small', null, [a.ad, [a.mahalle, a.adres].filter(Boolean).join(', '), [a.ilce, a.il].filter(Boolean).join(' / '), a.tel].filter(Boolean).join(' · '))))) : h('div', { class: 'not s' }, ik('bilgi'), h('span', null, 'Kayıtlı teslimat adresiniz yok. ', h('a', { href: '#/hesap?s=adres' }, 'Adres ekleyin'), ' ya da adresi sipariş notuna yazın.')),
      adresler.length ? h('a', { class: 'bag kucuk', href: '#/hesap?s=adres' }, 'Adresleri düzenle') : null);
    adrCiz();
    let teslimatK;
    if (!ds) teslimatK = h('section', { class: 'blok', id: 'teslimat' }, h('h2', null, 'Teslimat adresi'), adrK);
    else {
      const TS = [['bayi', 'konum', 'Adresime gönderin', 'Kayıtlı adreslerinizden birine'], ['etiket', 'etiket', 'Kendi kargo etiketimi yükleyeceğim', 'Etiketinizle paketleyip kargoya veririz'], ['musteri', 'kamyon', 'Müşterime HasTürk kargosuyla gönderin', 'Müşterinizin adresine doğrudan gönderim']];
      const secK = h('div', { class: 'tsl-l', role: 'radiogroup', 'aria-label': 'Teslimat şekli' }, TS.map(([k, i, b, a]) => h('label', { class: 'tsl' + (sepetDurum.teslimat === k ? ' on' : '') },
        h('input', { type: 'radio', name: 'tsl', value: k, checked: sepetDurum.teslimat === k, onchange: () => { sepetDurum.teslimat = k; sepet({ yenile: true }); } }),
        h('span', { class: 'tsl-i' }, ik(i)), h('span', { class: 'tsl-m' }, h('strong', null, b), h('small', null, a)), h('span', { class: 'yon-r', 'aria-hidden': 'true' }))));
      let panel;
      if (sepetDurum.teslimat === 'bayi') panel = h('div', { class: 'tsl-p' }, adrK);
      else if (sepetDurum.teslimat === 'etiket') panel = etiketPanel();
      else panel = musteriPanel();
      teslimatK = h('section', { class: 'blok', id: 'teslimat' }, h('div', { class: 'blok-b' }, h('h2', null, 'Teslimat'), S.teslimat_ucreti > 0 ? h('span', { class: 'ip' }, 'Bu seçenekte gönderim ücreti ' + tl(S.teslimat_ucreti)) : null), secK, panel);
    }
    function etiketPanel() {
      const D = sepetDurum;
      const inp = h('input', { type: 'file', multiple: true, accept: '.pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg', class: 'gizli-dosya', id: 'etiket-d', onchange: () => { ekle([...inp.files]); inp.value = ''; } });
      const liste = h('ul', { class: 'etk-l', 'aria-live': 'polite' }), uyari = h('div', { role: 'alert' });
      const alan = h('label', { class: 'etk-alan', for: 'etiket-d', tabIndex: 0, onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inp.click(); } } },
        h('span', { class: 'etk-i' }, ik('belge')), h('strong', null, 'Etiket dosyalarını buraya bırakın ya da seçin'), h('small', null, 'PDF, PNG ya da JPG · dosya başına en çok ' + ETIKET_MB + ' MB · en çok ' + ETIKET_N + ' dosya'));
      ['dragenter', 'dragover'].forEach((t) => alan.addEventListener(t, (e) => { e.preventDefault(); alan.classList.add('ust'); }));
      ['dragleave', 'drop'].forEach((t) => alan.addEventListener(t, (e) => { e.preventDefault(); alan.classList.remove('ust'); }));
      alan.addEventListener('drop', (e) => ekle([...(e.dataTransfer && e.dataTransfer.files || [])]));
      function ekle(F) {
        const H = [];
        for (const f of F) {
          if (D.etiketler.filter((x) => x.durum !== 'hata').length >= ETIKET_N) { H.push('En çok ' + ETIKET_N + ' dosya yükleyebilirsiniz.'); break; }
          const tur = etiketTuru(f);
          if (!tur) { H.push(f.name + ': yalnız PDF, PNG ya da JPG yüklenebilir.'); continue; }
          if (f.size > ETIKET_MB * 1048576) { H.push(f.name + ': dosya ' + ETIKET_MB + ' MB sınırını aşıyor (' + boyutMetni(f.size) + ').'); continue; }
          if (!f.size) { H.push(f.name + ': dosya boş.'); continue; }
          const x = { y: Math.random().toString(36).slice(2), ad: f.name, boyut: f.size, tur, durum: 'yukleniyor', oran: 0 };
          D.etiketler.push(x);
          etiketYukle(f, tur, (r) => { x.oran = r; yenile(); }).then((d) => { Object.assign(x, { id: d.id, ad: d.ad || x.ad, boyut: d.boyut || x.boyut, durum: 'tamam', oran: 1 }); yenile(); })
            .catch((e) => { if (e.message === 'oturum') return; x.durum = 'hata'; x.hata = e.message; yenile(); });
        }
        rc(uyari, H.length ? h('div', { class: 'not k kucuk' }, ik('uyari'), h('div', null, H.map((m) => h('div', null, m)))) : null);
        yenile();
      }
      function yenile() {
        if (!liste.isConnected && D.etiketler.length && K.etiketYenile && K.etiketYenile !== yenile) return K.etiketYenile();
        rc(liste, D.etiketler.map((x) => h('li', { class: 'etk-s ' + x.durum },
          h('span', { class: 'etk-ti' }, x.tur === 'application/pdf' ? 'PDF' : x.tur === 'image/png' ? 'PNG' : 'JPG'),
          h('span', { class: 'etk-m' }, h('strong', null, x.ad), h('small', null, boyutMetni(x.boyut) + ' · ' + (x.durum === 'tamam' ? 'Yüklendi' : x.durum === 'hata' ? x.hata : 'Yükleniyor %' + Math.round(x.oran * 100))),
            x.durum === 'yukleniyor' ? h('span', { class: 'etk-c', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(x.oran * 100), 'aria-label': x.ad + ' yükleniyor' }, h('span', { style: 'width:' + Math.round(x.oran * 100) + '%' })) : null),
          x.durum === 'tamam' ? h('span', { class: 'etk-ok', 'aria-hidden': 'true' }, ik('tik')) : null,
          h('button', { type: 'button', class: 'btn sade ikon kucuk', 'aria-label': 'Kaldır: ' + x.ad, disabled: x.durum === 'yukleniyor', onclick: () => { D.etiketler.splice(D.etiketler.indexOf(x), 1); yenile(); } }, ik('cop')))));
        onayCiz && onayCiz();
      }
      K.etiketYenile = yenile;
      const al = (k, et, ph, ek) => h('div', { class: 'alan' }, h('label', { for: 'etk-' + k }, et), h('input', { id: 'etk-' + k, type: 'text', maxLength: 80, value: D[k] || '', placeholder: ph, list: ek || null, oninput: (e) => (D[k] = e.target.value) }));
      const firmalar = h('datalist', { id: 'kargo-firmalari' }, ['Yurtiçi Kargo', 'Aras Kargo', 'MNG Kargo', 'PTT Kargo', 'Sürat Kargo', 'UPS', 'DHL', 'Kolay Gelsin', 'HepsiJet', 'Trendyol Express'].map((x) => h('option', { value: x })));
      const p = h('div', { class: 'tsl-p' }, inp, alan, uyari, liste,
        h('div', { class: 'form-izgara' }, al('kargo_firma', 'Kargo firması', 'İsteğe bağlı', 'kargo-firmalari'), al('takip_no', 'Takip numarası', 'İsteğe bağlı'), al('etiket_not', 'Paketleme notu', 'İsteğe bağlı')), firmalar,
        h('p', { class: 'ip' }, 'Birden çok koli için her koliye ait etiketi ayrı dosya olarak yükleyin. Yükleme tamamlanınca siparişi onaylayabilirsiniz.'));
      setTimeout(yenile, 0);
      return p;
    }
    function musteriPanel() {
      const m = sepetDurum.musteri;
      const hata = (el, msg) => { const s = el.parentNode.querySelector('.alan-h'); s.textContent = msg || ''; s.hidden = !msg; el.setAttribute('aria-invalid', msg ? 'true' : 'false'); };
      const al = (k, et, o = {}) => { const i = h(o.ta ? 'textarea' : 'input', { id: 'mus-' + k, type: o.ta ? null : o.tip || 'text', rows: o.ta ? 2 : null, maxLength: o.max || 100, autocomplete: o.ac || null, placeholder: o.ph || null, inputMode: o.im || null, oninput: (e) => { m[k] = e.target.value; if (e.target.getAttribute('aria-invalid') === 'true') kontrol(k, i); onayCiz(); }, onblur: () => i.value.trim() && kontrol(k, i) }); i.value = m[k] || ''; return [h('div', { class: 'alan' + (o.genis ? ' genis' : '') }, h('label', { for: 'mus-' + k }, et, o.istege ? h('span', { class: 'ip' }, ' (isteğe bağlı)') : null), i, h('small', { class: 'alan-h', hidden: true })), i]; };
      const kontrol = (k, i) => { const v = (m[k] || '').trim(); const msg = k === 'ad' ? (v.length >= 3 ? '' : 'Alıcının adını ve soyadını yazın.') : k === 'tel' ? (telGecerli(v) ? '' : 'Telefonu 0 ile başlayan 11 hane olarak yazın.') : ''; hata(i, msg); return !msg; };
      const [adA, adI] = al('ad', 'Alıcı adı soyadı', { ac: 'name', max: 100 }), [telA, telI] = al('tel', 'Alıcı telefonu', { tip: 'tel', ac: 'tel', max: 20, ph: '05xx xxx xx xx', im: 'tel' }), [notA2] = al('not', 'Kargo notu', { ta: 1, genis: 1, max: 300, istege: 1, ph: 'Ör. teslimat saati, kapı kodu' });
      const adr = adresSecici(m, { on: 'mus', degisti: () => { Object.assign(m, adr.deger()); m._tamam = adr.tamam(); onayCiz(); } });
      m._tamam = false;
      K.musteriDogrula = () => { const a = kontrol('ad', adI), t = kontrol('tel', telI), ilk = adr.dogrula(); return (!a && adI) || (!t && telI) || ilk || null; };
      return h('div', { class: 'tsl-p' }, h('div', { class: 'not s kucuk' }, ik('bilgi'), h('span', null, 'Paket doğrudan müşterinize gider; içinde fiyat bilgisi bulunmaz.')),
        h('div', { class: 'form-izgara iki-s' }, adA, telA), adr.el, h('div', { class: 'form-izgara' }, notA2));
    }

    const notA = h('textarea', { rows: 3, maxLength: 600, placeholder: 'Sipariş ile ilgili notunuz (isteğe bağlı)', value: sepetDurum.not, 'aria-label': 'Sipariş notu', oninput: (e) => (sepetDurum.not = e.target.value) });
    const onay = btn('Siparişi onayla', { c: 'ana-b buyuk genis' });
    const onayIp = h('small', { class: 'onay-ip', role: 'status' });
    const genelHata = S.hatalar.filter((x) => !x.sku || !S.kalemler.some((k) => k.sku === x.sku));
    function onayCiz() {
      const tt = teslimatTamam(), kart = sepetDurum.yontem === 'kart';
      onay.disabled = S.hatalar.length > 0 || !sepetDurum.yontem || !tt;
      onay.querySelector('span').textContent = !sepetDurum.yontem ? 'Ödeme yöntemi seçin' : (kart ? 'Ödemeye geç · ' : 'Siparişi onayla · ') + tl(S.genel);
      onayIp.textContent = tt ? '' : sepetDurum.teslimat === 'etiket' ? (sepetDurum.etiketler.some((x) => x.durum === 'yukleniyor') ? 'Etiket yüklemesi sürüyor…' : 'Onay için en az bir kargo etiketi yükleyin.') : 'Onay için müşteri bilgilerini tamamlayın.';
      onay.classList.toggle('eksik', !tt);
    }
    onayCiz();
    onay.addEventListener('click', () => {
      if (!teslimatTamam()) { if (sepetDurum.teslimat === 'musteri' && K.musteriDogrula) { const ilk = K.musteriDogrula(); if (ilk) { ilk.scrollIntoView({ block: 'center', behavior: 'smooth' }); ilk.focus({ preventScroll: true }); } } else document.getElementById('teslimat').scrollIntoView({ behavior: 'smooth' }); return; }
      bekle(onay, async () => {
        rc(msj);
        try {
          const ted = teslimatGovde(), yontem = sepetDurum.yontem;
          const d = await api('/siparis', { satirlar: L, yontem, adres: sepetDurum.adres, teslimat: ted, not: notA.value, beklenen: S.genel });
          localStorage.removeItem(sk()); sepetDurum = sepetSifir(); sayac(); benYenile().then(kabukGuncelle).catch(() => 0);
          const no = d.id || d.no;
          if (d.odeme_url && odemeyeGit(d.odeme_url)) return;
          location.hash = '#/siparis/' + encodeURIComponent(no) + '?yeni=1' + (yontem === 'kart' && (d.odeme_hata || d.odeme_url) ? '&odeme=hata' : '');
        } catch (e) {
          if (e.message === 'oturum') return;
          if (e.s === 409 || (e.d && e.d.yeniden)) return sepet({ yenile: true, not: h('div', { class: 'not s' }, ik('bilgi'), h('span', null, h('strong', null, 'Fiyatlar güncellendi. '), 'Sepetiniz güncel fiyatlarla yeniden hesaplandı; tutarları kontrol edip siparişi yeniden onaylayın.')) });
          rc(msj, h('div', { class: 'not k' }, ik('uyari'), h('div', null, e.message, e.d && e.d.hatalar && e.d.hatalar.length > 1 ? h('ul', null, e.d.hatalar.map((x) => h('li', null, (x.sku ? x.sku + ': ' : '') + x.hata))) : null)));
        }
      });
    });
    const minT = +AYAR.min_siparis || 0;
    const tu = +S.teslimat_ucreti || 0;
    const ozetK = h('section', { class: 'blok sp-ozet', id: 'ozet' },
      h('h2', null, 'Sipariş özeti'),
      h('dl', { class: 'top-dl' },
        h('dt', null, 'Liste fiyatı toplamı'), h('dd', null, h('s', null, tl(S.liste))),
        h('dt', null, 'Toplam iskonto'), h('dd', { class: 'yesil-m' }, '− ' + tl(S.iskonto)),
        h('dt', { class: 'ara' }, 'Ara toplam (KDV hariç)'), h('dd', { class: 'ara' }, tl(S.ara)),
        h('dt', null, 'KDV'), h('dd', null, tl(S.kdv)),
        h('dt', null, 'Kargo'), h('dd', null, S.kargo ? tl(S.kargo) : 'Ücretsiz'),
        tu > 0 ? [h('dt', null, sepetDurum.teslimat === 'etiket' ? 'Etiketli gönderim' : 'Müşteriye gönderim'), h('dd', null, tl(tu))] : null,
        h('dt', { class: 'genel' }, 'Genel toplam'), h('dd', { class: 'genel' }, tl(S.genel))),
      ds && sepetDurum.teslimat !== 'bayi' ? h('p', { class: 'sp-tsl' }, ik(sepetDurum.teslimat === 'etiket' ? 'etiket' : 'kamyon'), sepetDurum.teslimat === 'etiket' ? 'Kendi etiketinizle gönderim' : 'Müşterinize HasTürk kargosuyla') : null,
      minT > 0 && S.genel < minT ? h('div', { class: 'not s kucuk' }, ik('bilgi'), 'En az sipariş tutarı ' + tl(minT) + ' (KDV dahil). ' + tl(minT - S.genel) + ' daha eklemeniz gerekiyor.') : null,
      AYAR.kargo && +AYAR.kargo.esik > 0 && S.kargo ? h('p', { class: 'ip' }, tl(AYAR.kargo.esik) + ' ve üzeri siparişlerde kargo ücretsizdir.') : null);
    const odemeK = h('section', { class: 'blok', id: 'odeme' }, h('h2', null, 'Ödeme yöntemi'), yonK);
    sayfa('sepet', [
      yolGoster('Sepet'),
      baslik('Sepet', S.kalemler.length + ' kalem · ' + S.adet + ' adet', btn('Sepeti boşalt', { c: 'sade', ik: 'cop', onclick: (e) => { const b = e.currentTarget; if (b.dataset.o) { sepetYaz([]); sepet(); return; } b.dataset.o = 1; b.querySelector('span').textContent = 'Emin misiniz? Tekrar tıklayın'; b.classList.add('tehlike'); setTimeout(() => { if (b.isConnected) { delete b.dataset.o; b.querySelector('span').textContent = 'Sepeti boşalt'; b.classList.remove('tehlike'); } }, 3500); } }), btn('Alışverişe devam', { href: '#/urunler' })),
      o.not ? msj : null,
      h('div', { class: 'sp-yer' },
        h('div', { class: 'sp-sol' },
          h('section', { class: 'blok sp-liste' }, h('div', { class: 'sp-s sp-bas', 'aria-hidden': 'true' }, h('span'), h('span', null, 'Ürün'), h('span', null, 'Adet'), h('span', { class: 'sg' }, 'Tutar (KDV dahil)'), h('span')), satirlar,
            genelHata.length ? h('div', { class: 'sp-gh' }, genelHata.map((x) => h('div', { class: 'not k kucuk' }, ik('uyari'), (x.sku ? x.sku + ': ' : '') + x.hata))) : null),
          teslimatK, odemeK,
          h('section', { class: 'blok' }, h('h2', null, 'Sipariş notu'), notA)),
        h('aside', { class: 'sp-sag' }, ozetK, h('div', { class: 'sp-onay' }, o.not ? null : msj, onay, onayIp, h('p', { class: 'ip' }, sepetDurum.yontem === 'kart' ? 'Sipariş oluşturulduktan sonra güvenli ödeme sayfasına geçersiniz; kart bilgisi bu portalda istenmez.' : 'Siparişi onayladığınızda tutar sunucuda yeniden hesaplanır; fiyat değişmişse onayınız tekrar istenir.')))),
      h('div', { class: 'mob-cubuk sp-mc' }, h('div', { class: 'mc-m' }, h('small', null, 'Genel toplam'), h('strong', null, tl(S.genel))), btn('Onaya geç', { c: 'ana-b', onclick: () => document.querySelector('.sp-sag').scrollIntoView({ behavior: 'smooth' }) })),
    ], { baslik: 'Sepet', kaydirma: o.yenile });
  }
  function tekrarSiparis(x) {
    const S = [], eksik = [];
    for (const k of x.kalemler) { const s = SKU.get(k.sku); if (s) S.push({ sku: k.sku, adet: duzelt(s.u.kural, k.adet) }); else eksik.push(k.ad + (k.varyant ? ' · ' + k.varyant : '')); }
    if (S.length) sepeteEkle(S, { sessiz: true });
    if (eksik.length) bildir([h('strong', null, S.length + ' ürün sepete eklendi'), h('span', null, 'Satışta olmayan: ' + eksik.join(', '))], 'k');
    else bildir([h('strong', null, 'Siparişteki ürünler sepete eklendi'), h('span', null, S.length + ' kalem')], 'y');
    location.hash = '#/sepet';
  }

  // =============================================== siparişler ===============================================
  const DURUMLAR = [['', 'Tümü'], ['suren', 'Süren'], ['odeme_bekliyor', 'Ödeme bekliyor'], ['onay_bekliyor', 'Onay bekliyor'], ['hazirlaniyor', 'Hazırlanıyor'], ['kargoda', 'Kargoda'], ['teslim', 'Teslim edildi'], ['iptal', 'İptal']];
  const SUREN = ['odeme_bekliyor', 'onay_bekliyor', 'hazirlaniyor', 'kargoda'];
  async function siparisler(q) {
    sayfa('siparisler', [yolGoster('Siparişlerim'), iskelet(3)]);
    const d = await api('/siparisler'), L = d.siparisler, P = new URLSearchParams(q || '');
    let dz = P.get('d') || '', ara = '';
    const ciplerK = h('div', { class: 'durum-cip', role: 'tablist' }), liste = h('div');
    const araI = h('input', { type: 'search', placeholder: 'Sipariş numarası ara', 'aria-label': 'Sipariş numarası ara', oninput: () => { ara = araI.value.trim(); ciz(); } });
    const uy = (x) => !dz || (dz === 'suren' ? SUREN.includes(x.durum) : x.durum === dz);
    function ciz() {
      rc(ciplerK, DURUMLAR.map(([k, m]) => { const n = L.filter((x) => !k || (k === 'suren' ? SUREN.includes(x.durum) : x.durum === k)).length; return (n || !k || k === dz) ? h('button', { type: 'button', role: 'tab', 'aria-selected': String(dz === k), class: dz === k ? 'on' : '', onclick: () => { dz = k; history.replaceState(null, '', '#/siparisler' + (k ? '?d=' + k : '')); ciz(); } }, m, h('em', null, n)) : null; }));
      const F = L.filter((x) => uy(x) && (!ara || tr(x.no).includes(tr(ara))));
      rc(liste, F.length ? h('div', { class: 'blok sik tablo-k' }, h('table', { class: 'tablo sip-t' },
        h('thead', null, h('tr', null, h('th', null, 'Sipariş no'), h('th', null, 'Tarih'), h('th', null, 'Ödeme'), h('th', null, 'Durum'), h('th', { class: 'sg' }, 'Kalem / adet'), h('th', { class: 'sg' }, 'Tutar'), h('th'))),
        h('tbody', null, F.map((x) => h('tr', { class: 'tikla', onclick: (e) => { if (!e.target.closest('a')) location.hash = '#/siparis/' + x.id; } },
          h('td', { 'data-et': 'Sipariş' }, h('a', { class: 'kalin', href: '#/siparis/' + x.id }, x.no)), h('td', { 'data-et': 'Tarih' }, tarih(x.t, 1)), h('td', { 'data-et': 'Ödeme' }, x.yontem), h('td', { 'data-et': 'Durum' }, durumRozet(x)),
          h('td', { class: 'sg', 'data-et': 'İçerik' }, x.kalem + ' kalem · ' + x.adet + ' adet'), h('td', { class: 'sg kalin', 'data-et': 'Tutar' }, tl(x.genel)), h('td', { class: 'sg ok-td' }, ik('sag')))))))
        : h('section', { class: 'blok' }, L.length ? bos('Bu durumda sipariş yok', 'Başka bir durum seçin.') : bos('Henüz siparişiniz yok', 'Verdiğiniz siparişler burada listelenir.', btn('Ürün kataloğu', { c: 'ana-b', href: '#/urunler' }))));
    }
    sayfa('siparisler', [yolGoster('Siparişlerim'), baslik('Siparişlerim', L.length ? 'Son ' + L.length + ' sipariş' : null, h('div', { class: 'ara-ic' }, ik('ara'), araI)), ciplerK, liste], { baslik: 'Siparişlerim' });
    ciz();
  }
  async function siparisDetay(id, q, o = {}) {
    if (!o.yenile) sayfa('siparisler', [yolGoster(['Siparişlerim', '#/siparisler'], '…'), iskelet(2)]);
    // Ödeme dönüşü sipariş numarasıyla gelebilir: numarayı kimliğe çevir
    if (id && !/^[0-9a-z]{9,20}$/.test(id)) { const L = (await api('/siparisler')).siparisler, y = L.find((s2) => s2.no === id); if (!y) throw new Error('Sipariş bulunamadı.'); id = y.id; }
    const [d] = await Promise.all([api('/siparis/' + id), katalogAl().catch(() => null)]);
    const P = new URLSearchParams(q || ''), x = d.siparis, yeni = P.get('yeni') === '1', hv = (d.havale && d.havale.hesaplar) || [];
    const od = x.odeme || {}, odendi = od.durum === 'odendi' || od.durum === 'alindi' || (x.yontem === 'kart' && x.durum !== 'odeme_bekliyor' && x.durum !== 'iptal');
    let odDurum = P.get('odeme') || (o.kontrol ? 'kontrol' : '');
    if (odDurum && odDurum !== 'basarisiz' && odDurum !== 'iptal' && odDurum !== 'hata' && odendi) odDurum = 'odendi';
    const odemeBaslat = (b) => bekle(b, async () => { try { const r = await api('/odeme/' + encodeURIComponent(x.no) + '/baslat', {}); if (!odemeyeGit(r.url)) bildir('Ödeme sayfası açılamadı. Biraz sonra tekrar deneyin.', 'k'); } catch (e) { if (e.message !== 'oturum') bildir(e.message, 'k'); } });
    const odemeB = (et) => btn(et || 'Ödemeyi tamamla', { c: 'ana-b', ik: 'kart', onclick: (e) => odemeBaslat(e.currentTarget) });
    let odBanner = null;
    if (odDurum === 'odendi') odBanner = h('div', { class: 'tebrik' }, h('span', { class: 'tb-i' }, ik('tik')), h('div', null, h('strong', null, 'Ödemeniz alındı'), h('p', null, 'Sipariş ' + x.no + ' için kartla ödemeniz tamamlandı. Siparişiniz onaylanıp hazırlanacak.')));
    else if (odDurum === 'basarisiz' || odDurum === 'iptal' || odDurum === 'hata') odBanner = h('div', { class: 'od-b kotu' }, h('span', { class: 'od-i' }, ik('uyari')), h('div', null, h('strong', null, odDurum === 'hata' ? 'Ödeme sayfası açılamadı' : 'Ödeme tamamlanmadı'), h('p', null, odDurum === 'hata' ? 'Siparişiniz alındı ancak ödeme sayfası şu an açılamadı. Aşağıdaki düğmeyle yeniden deneyin.' : odDurum === 'iptal' ? 'Ödeme sayfasından çıkıldı; kartınızdan çekim yapılmadı. Siparişiniz ödeme bekliyor.' : 'Ödeme onaylanmadı; kartınızdan çekim yapılmadı. Bilgilerinizi kontrol edip tekrar deneyin.')), x.durum === 'odeme_bekliyor' ? odemeB('Tekrar dene') : null);
    else if (odDurum && x.durum === 'odeme_bekliyor') odBanner = h('div', { class: 'od-b bekle' }, h('span', { class: 'od-i don' }), h('div', null, h('strong', null, 'Ödeme kontrol ediliyor'), h('p', null, (o.deneme || 0) >= 4 ? 'Ödeme sonucu henüz bize ulaşmadı. Kartınızdan çekim yapıldıysa birkaç dakika içinde sipariş durumu güncellenir.' : 'Ödeme sonucunu bekliyoruz; bu sayfa birkaç saniye içinde kendiliğinden yenilenir.')),
      (o.deneme || 0) >= 4 ? btn('Yeniden kontrol et', { ik: 'tekrar', onclick: () => siparisDetay(id, 'odeme=kontrol', { yenile: true }) }) : null);
    // zaman çizelgesi
    const ikinci = x.yontem === 'cari' ? 'Onay' : 'Ödeme';
    const adim = { odeme_bekliyor: 1, onay_bekliyor: 1, hazirlaniyor: 2, kargoda: 3, teslim: 5 }[x.durum] ?? 0;
    const adimlar = ['Sipariş alındı', ikinci, 'Hazırlanıyor', 'Kargoda', 'Teslim edildi'];
    const cizelge = x.durum === 'iptal' ? h('div', { class: 'not k' }, ik('uyari'), h('span', null, h('strong', null, 'Bu sipariş iptal edildi. '), 'Açık hesapla verildiyse tutarı cari hesabınızdan düşülmüştür.'))
      : h('ol', { class: 'cizelge' }, adimlar.map((a, i) => h('li', { class: i < adim ? 'bitti' : i === adim ? 'simdi' : '' }, h('span', { class: 'cz-n' }, i < adim ? ik('tik') : String(i + 1)), h('span', { class: 'cz-m' }, i === 1 && adim === 1 ? (x.durum === 'odeme_bekliyor' ? 'Ödeme bekleniyor' : 'Onay bekleniyor') : a))));
    const satirlar = x.kalemler.map((k) => h('tr', null,
      h('td', null, h('div', { class: 'sd-u' }, h('span', { class: 'sd-g' }, resim(k.img, '', 180)), h('div', null, SKU.has(k.sku) ? h('a', { class: 'kalin', href: '#/urun/' + encodeURIComponent(k.slug) }, k.ad) : h('strong', null, k.ad), h('small', null, (k.varyant || 'Standart') + ' · ', h('span', { class: 'kod' }, k.sku))))),
      h('td', { class: 'sg', 'data-et': 'Adet' }, k.adet), h('td', { class: 'sg', 'data-et': 'Birim' }, tl(k.net)),
      h('td', { class: 'sg ip', 'data-et': 'İskonto' }, k.ozel ? 'Özel fiyat' : '%' + k.bayi_iskonto + (k.kademe_iskonto ? ' + %' + k.kademe_iskonto : '')), h('td', { class: 'sg kalin', 'data-et': 'Tutar' }, tl(k.tutar ?? k.tutar_haric))));
    sayfa('siparisler', [
      yolGoster(['Siparişlerim', '#/siparisler'], x.no),
      h('div', { class: 'yazdir-bas' }, h('strong', null, AYAR.firma || 'HasTürk Gübre'), h('span', null, 'Sipariş özeti · ' + BEN.firma)),
      baslik('Sipariş ' + x.no, tarih(x.t, 1) + ' · ' + x.yontem_ad, durumRozet(x), btn('Tekrar sipariş ver', { ik: 'tekrar', onclick: () => tekrarSiparis(x) }), btn('Yazdır', { c: 'sade', ik: 'yazdir', onclick: () => print() })),
      odBanner,
      yeni && odDurum !== 'odendi' && !(odDurum && x.yontem === 'kart') ? h('div', { class: 'tebrik' }, h('span', { class: 'tb-i' }, ik('tik')), h('div', null, h('strong', null, 'Siparişiniz alındı'), h('p', null, 'Sipariş numaranız ' + x.no + '. ' + (x.durum === 'odeme_bekliyor' ? (x.yontem === 'havale' ? 'Aşağıdaki hesap bilgileriyle ödemenizi yapın; ödemeniz hesabımıza geçince siparişiniz onaylanıp hazırlanır.' : 'Kartla ödemeyi tamamladığınızda siparişiniz onaylanır.') : x.durum === 'onay_bekliyor' ? 'Siparişiniz onaylandığında hazırlanmaya başlanacak.' : 'Siparişiniz hazırlanıyor.')))) : null,
      h('section', { class: 'blok' }, cizelge),
      x.durum === 'odeme_bekliyor' && x.yontem === 'havale' ? h('section', { class: 'blok havale' }, h('h2', null, ik('banka'), 'Havale / EFT bilgileri'),
        hv.length ? h('div', { class: 'iban-l' }, hv.map((b) => h('div', { class: 'iban' }, h('strong', null, b.banka), h('span', null, b.alici), h('span', { class: 'kod' }, b.iban),
          btn('IBAN kopyala', { c: 'kucuk', onclick: (e) => { const b2 = e.currentTarget; if (navigator.clipboard) navigator.clipboard.writeText(String(b.iban).replace(/\s/g, '')).then(() => { b2.querySelector('span').textContent = 'Kopyalandı'; }).catch(() => 0); } })))) : h('p', { class: 'ip' }, 'Banka hesap bilgilerimiz size ayrıca iletilecek.'),
        h('p', { class: 'ip' }, 'Açıklama alanına sipariş numaranızı (' + x.no + ') yazın. Ödenecek tutar: ', h('b', null, tl(x.toplam.genel)))) : null,
      x.durum === 'odeme_bekliyor' && x.yontem === 'kart' && !odBanner ? h('section', { class: 'blok od-k' }, h('span', { class: 'od-i' }, ik('kart')), h('div', null, h('strong', null, 'Kartla ödeme bekleniyor'), h('p', { class: 'ip' }, 'Ödenecek tutar ' + tl(x.toplam.genel) + '. Tek çekim ya da vade farkıyla taksit; taksit seçenekleri ödeme sayfasında gösterilir.')), odemeB()) : null,
      h('div', { class: 'sd-yer' },
        h('section', { class: 'blok sik' }, h('div', { class: 'blok-b ic-b' }, h('h2', null, 'Ürünler'), h('span', { class: 'ip' }, x.kalemler.length + ' kalem · ' + x.toplam.adet + ' adet')),
          h('div', { class: 'tablo-k' }, h('table', { class: 'tablo sd-t' }, h('thead', null, h('tr', null, h('th', null, 'Ürün'), h('th', { class: 'sg' }, 'Adet'), h('th', { class: 'sg' }, 'Birim (KDV dahil)'), h('th', { class: 'sg' }, 'İskonto'), h('th', { class: 'sg' }, 'Tutar (KDV dahil)'))), h('tbody', null, satirlar)))),
        h('aside', { class: 'sd-yan' },
          h('section', { class: 'blok' }, h('h2', null, 'Tutar'), h('dl', { class: 'top-dl' },
            h('dt', null, 'Liste fiyatı toplamı'), h('dd', null, h('s', null, tl(x.toplam.liste))), h('dt', null, 'İskonto'), h('dd', { class: 'yesil-m' }, '− ' + tl(x.toplam.iskonto)),
            h('dt', { class: 'ara' }, 'Ara toplam (KDV hariç)'), h('dd', { class: 'ara' }, tl(x.toplam.ara)), h('dt', null, 'KDV'), h('dd', null, tl(x.toplam.kdv)), h('dt', null, 'Kargo'), h('dd', null, x.toplam.kargo ? tl(x.toplam.kargo) : 'Ücretsiz'),
            h('dt', { class: 'genel' }, 'Genel toplam'), h('dd', { class: 'genel' }, tl(x.toplam.genel))),
            x.vade ? h('p', { class: 'sd-vade' }, ik('saat'), 'Vade tarihi: ', h('b', null, tarih(x.vade))) : null),

          x.kargo && (x.kargo.firma || x.kargo.takip) ? h('section', { class: 'blok' }, h('h2', null, ik('kamyon'), 'Kargo'), h('p', null, x.kargo.firma || ''), x.kargo.takip ? h('p', { class: 'kod' }, 'Takip no: ' + x.kargo.takip) : null) : null,
          teslimatBlok(x),
          odemeBilgi(x),
          x.not ? h('section', { class: 'blok' }, h('h2', null, 'Sipariş notu'), h('p', { class: 'on-satir' }, x.not)) : null,
          h('section', { class: 'blok' }, h('h2', null, 'Sipariş geçmişi'), h('ul', { class: 'gecmis' }, x.gecmis.slice().reverse().map((g) => h('li', null, h('strong', null, g.olay), h('small', null, tarih(g.t, 1)))))))),
    ], { baslik: 'Sipariş ' + x.no, kaydirma: o.yenile });
    // Ödeme dönüşünde sonuç henüz gelmediyse birkaç kez yeniden sorulur
    if (odDurum && !['odendi', 'basarisiz', 'iptal', 'hata'].includes(odDurum) && x.durum === 'odeme_bekliyor' && (o.deneme || 0) < 4) {
      const n = yolNo; setTimeout(() => { if (n === yolNo && document.body.dataset.sayfa === 'siparisler') siparisDetay(id, q, { yenile: true, deneme: (o.deneme || 0) + 1 }).catch(() => 0); }, 3500);
    }
  }
  const maskeTel = (t) => { const d = String(t || '').replace(/\D/g, ''); return d.length >= 7 ? d.slice(0, 4) + ' *** ' + d.slice(-4, -2) + ' ' + d.slice(-2) : t || ''; };
  function teslimatBlok(x) {
    const t = x.teslimat || (x.adres ? { tip: 'bayi', adres: x.adres } : null); if (!t) return null;
    if (t.tip === 'etiket') return h('section', { class: 'blok' }, h('h2', null, ik('etiket'), 'Etiketli gönderim'),
      h('ul', { class: 'etk-l kucuk' }, (t.etiketler || []).map((e) => { const id = typeof e === 'string' ? e : e.id, ad = (e && e.ad) || 'Etiket'; return h('li', { class: 'etk-s tamam' }, h('span', { class: 'etk-ti' }, /pdf/i.test(e.tur || ad) ? 'PDF' : /png/i.test(e.tur || ad) ? 'PNG' : 'JPG'), h('span', { class: 'etk-m' }, h('a', { href: '/api/etiket/' + encodeURIComponent(id), download: ad }, ad), e.boyut ? h('small', null, boyutMetni(e.boyut)) : null)); })),
      h('dl', { class: 'bilgi-dl kisa' }, [['Kargo firması', t.kargo_firma], ['Takip no', t.takip_no], ['Not', t.not]].filter(([, v]) => v).map(([a, b]) => [h('dt', null, a), h('dd', { class: a === 'Takip no' ? 'kod' : null }, b)])));
    if (t.tip === 'musteri') { const m = t.musteri || t; return h('section', { class: 'blok' }, h('h2', null, ik('kamyon'), 'Müşteriye gönderim'),
      h('address', { class: 'adres-m' }, [m.ad, maskeTel(m.tel), [m.mahalle, m.adres].filter(Boolean).join(', '), [m.posta_kodu, [m.ilce, m.il].filter(Boolean).join(' / ')].filter(Boolean).join(' ')].filter(Boolean).map((s) => h('span', null, s))),
      m.not ? h('p', { class: 'ip' }, 'Not: ' + m.not) : null, h('p', { class: 'ip' }, 'HasTürk kargo anlaşmasıyla doğrudan alıcıya gönderilir.')); }
    const a = t.adres || x.adres; if (!a) return null;
    return h('section', { class: 'blok' }, h('h2', null, ik('konum'), 'Teslimat adresi'), h('address', { class: 'adres-m' }, [a.baslik, a.ad, [a.mahalle, a.adres].filter(Boolean).join(', '), [a.posta_kodu, [a.ilce, a.il].filter(Boolean).join(' / ')].filter(Boolean).join(' '), a.tel].filter(Boolean).map((s) => h('span', null, s))));
  }
  function odemeBilgi(x) {
    const o = x.odeme || {}; if (!(+o.cekilen > 0)) return null;
    const taksit = +o.taksit > 1 ? o.taksit + ' taksit' : 'Tek çekim';
    return h('section', { class: 'blok' }, h('h2', null, ik('kart'), 'Ödeme'), h('p', { class: 'od-ozet' }, 'Kartla ödendi · ' + taksit + (+o.vade_farki > 0 ? ' · vade farkı ' + tl(o.vade_farki) : '')),
      h('dl', { class: 'top-dl' }, h('dt', null, 'Sipariş tutarı'), h('dd', null, tl(x.toplam.genel)), +o.vade_farki > 0 ? [h('dt', null, 'Vade farkı'), h('dd', null, tl(o.vade_farki))] : null, h('dt', { class: 'ara' }, 'Karttan çekilen'), h('dd', { class: 'ara' }, tl(o.cekilen))));
  }

  // =============================================== cari hesap ===============================================
  const TUR = { siparis: 'Sipariş', odeme: 'Ödeme', iade: 'İade', duzeltme: 'Düzeltme', acilis: 'Açılış' };
  const bakiyeM = (n) => n > 0.004 ? [tl(n), h('small', { class: 'ba' }, ' B')] : n < -0.004 ? [tl(-n), h('small', { class: 'ba' }, ' A')] : tl(0);
  async function cari(q) {
    sayfa('cari', [yolGoster('Cari hesap'), iskelet(3)]);
    const d = await api('/cari'), c = d.ozet || {}, H = BEN.hesap || {};
    let donem = new URLSearchParams(q || '').get('donem') || 'tum';
    const tablo = h('div');
    const kart = (et, deger, alt, cls) => h('div', { class: 'oz-k' + (cls ? ' ' + cls : '') }, h('div', { class: 'oz-u' }, h('em', null, et)), h('strong', null, deger), alt ? h('small', null, alt) : null);
    const kartlar = [kart('Bakiye', bakiyeM(c.bakiye || 0), c.bakiye > 0 ? 'Borç bakiyesi' : c.bakiye < 0 ? 'Alacak bakiyesi' : 'Hesabınız kapalı'),
      kart('Vadesi geçen', c.vadesi_gecen > 0 ? tl(c.vadesi_gecen) : 'Yok', c.vadesi_gecen > 0 ? 'En eskisi ' + c.gecikme_gun + ' gün gecikmede' : 'Gecikmiş borç yok', c.vadesi_gecen > 0 ? 'kotu' : 'iyi'),
      kart('Yaklaşan ödeme (7 gün)', c.yaklasan > 0 ? tl(c.yaklasan) : 'Yok', c.yaklasan_vade ? 'İlk vade ' + tarih(c.yaklasan_vade) : null, c.yaklasan > 0 ? 'sari' : '')];
    if (limitVar() && c.kullanilabilir != null) kartlar.push(kart('Kullanılabilir limit', tl(c.kullanilabilir), H.limit ? 'Toplam limit ' + tl(H.limit) : null));
    else kartlar.push(kart('Ödeme koşulu', H.tip === 'pesin' ? 'Peşin' : H.vade_gun ? H.vade_gun + ' gün vade' : 'Açık hesap', H.ad));
    const acik = d.acik || [];
    // Kartla ödeme: tutar güvenli ödeme sayfasında ödenir; kart bilgisi burada alınmaz
    const odP = new URLSearchParams(q || '').get('odeme');
    const varsayilan = yuv(c.vadesi_gecen > 0 ? c.vadesi_gecen : Math.max(0, c.bakiye || 0));
    const tutarI = h('input', { type: 'text', inputMode: 'decimal', id: 'kart-tutar', autocomplete: 'off', value: varsayilan > 0 ? fmt(varsayilan) : '', 'aria-describedby': 'kart-tutar-h' });
    const tutarH = h('small', { class: 'alan-h', id: 'kart-tutar-h', hidden: true });
    const kartB = btn('Kartla öde', { c: 'ana-b', ik: 'kart', type: 'submit' });
    const hazirB = (n, et) => h('button', { type: 'button', class: 'cip', onclick: () => { tutarI.value = fmt(n); tutarH.hidden = true; } }, et + ' · ' + tl(n));
    const kartK = (c.bakiye || 0) > 0.004 ? h('section', { class: 'blok kart-ode', id: 'kartla-ode' },
      h('div', { class: 'ko-m' }, h('span', { class: 'od-i' }, ik('kart')), h('div', null, h('h2', null, 'Kartla öde'), h('p', { class: 'ip' }, 'Tutarı girin; güvenli ödeme sayfasında kartla ödersiniz. Tek çekim ya da vade farkıyla taksit; taksit seçenekleri ödeme sayfasında gösterilir.'))),
      h('form', { class: 'ko-f', novalidate: true, onsubmit: (e) => { e.preventDefault();
        const n = yuv(+String(tutarI.value).replace(/\./g, '').replace(',', '.').replace(/[^\d.]/g, ''));
        const m = !(n > 0) ? 'Ödenecek tutarı girin.' : n > yuv(c.bakiye) ? 'Tutar borç bakiyenizden (' + tl(c.bakiye) + ') fazla olamaz.' : '';
        tutarH.textContent = m; tutarH.hidden = !m; tutarI.setAttribute('aria-invalid', m ? 'true' : 'false'); if (m) { tutarI.focus(); return; }
        bekle(kartB, async () => { try { const r = await api('/cari/kart-odeme', { tutar: n }); if (!odemeyeGit(r.url)) { tutarH.textContent = 'Ödeme sayfası açılamadı. Biraz sonra tekrar deneyin.'; tutarH.hidden = false; } } catch (x) { if (x.message !== 'oturum') { tutarH.textContent = x.message; tutarH.hidden = false; } } }); } },
        h('div', { class: 'alan' }, h('label', { for: 'kart-tutar' }, 'Ödenecek tutar (TL)'), h('div', { class: 'ko-g' }, tutarI, kartB), tutarH),
        h('div', { class: 'cipler' }, c.vadesi_gecen > 0 ? hazirB(c.vadesi_gecen, 'Vadesi geçen') : null, hazirB(yuv(c.bakiye), 'Tüm bakiye')))) : null;
    const odBanner = odP === 'odendi' ? h('div', { class: 'tebrik' }, h('span', { class: 'tb-i' }, ik('tik')), h('div', null, h('strong', null, 'Ödemeniz alındı'), h('p', null, 'Kartla ödemeniz cari hesabınıza işlendiğinde ekstrede görünür.')))
      : odP === 'basarisiz' || odP === 'iptal' ? h('div', { class: 'od-b kotu' }, h('span', { class: 'od-i' }, ik('uyari')), h('div', null, h('strong', null, 'Ödeme tamamlanmadı'), h('p', null, 'Kartınızdan çekim yapılmadı. Tutarı kontrol edip yeniden deneyebilirsiniz.')), kartK ? btn('Tekrar dene', { c: 'ana-b', onclick: () => { document.getElementById('kartla-ode').scrollIntoView({ behavior: 'smooth' }); tutarI.focus({ preventScroll: true }); } }) : null)
      : odP ? h('div', { class: 'od-b bekle' }, h('span', { class: 'od-i don' }), h('div', null, h('strong', null, 'Ödeme kontrol ediliyor'), h('p', null, 'Sonuç birkaç saniye içinde ekstreye yansır. Bu sayfayı birazdan yenileyin.')), btn('Yenile', { ik: 'tekrar', onclick: () => cari(q) })) : null;
    function ciz() {
      const sinir = { '30': 30, '90': 90, '365': 365 }[donem];
      const L = sinir ? d.hareketler.filter((x) => x.t >= Date.now() - sinir * GUN) : d.hareketler;
      const tb = L.reduce((s, x) => s + x.borc, 0), ta = L.reduce((s, x) => s + x.alacak, 0);
      rc(tablo, L.length ? h('div', { class: 'blok sik tablo-k' }, h('table', { class: 'tablo ekstre' },
        h('thead', null, h('tr', null, h('th', null, 'Tarih'), h('th', null, 'İşlem'), h('th', null, 'Açıklama'), h('th', null, 'Vade'), h('th', { class: 'sg' }, 'Borç'), h('th', { class: 'sg' }, 'Alacak'), h('th', { class: 'sg' }, 'Bakiye'))),
        h('tbody', null, L.map((x) => h('tr', null, h('td', { 'data-et': 'Tarih' }, tarih(x.t)), h('td', { 'data-et': 'İşlem' }, rozet(TUR[x.tur] || x.tur, 'tur ' + x.tur)),
          h('td', { 'data-et': 'Açıklama' }, x.ref && x.tur === 'siparis' ? h('a', { href: '#/siparis/' + x.ref }, x.aciklama) : x.aciklama), h('td', { class: 'ip', 'data-et': 'Vade' }, x.vade && x.borc ? tarih(x.vade) : ''),
          h('td', { class: 'sg borc', 'data-et': 'Borç' }, x.borc ? tl(x.borc) : ''), h('td', { class: 'sg alacak', 'data-et': 'Alacak' }, x.alacak ? tl(x.alacak) : ''), h('td', { class: 'sg kalin', 'data-et': 'Bakiye' }, bakiyeM(x.bakiye))))),
        h('tfoot', null, h('tr', null, h('td', { colSpan: 4 }, 'Dönem toplamı (' + L.length + ' hareket)'), h('td', { class: 'sg borc' }, tl(tb)), h('td', { class: 'sg alacak' }, tl(ta)), h('td', { class: 'sg kalin' }, bakiyeM(c.bakiye || 0))))))
        : h('section', { class: 'blok' }, bos('Bu dönemde hesap hareketi yok', d.hareketler.length ? 'Daha uzun bir dönem seçin.' : 'Siparişleriniz ve ödemeleriniz burada listelenir.')));
    }
    const donemS = h('select', { 'aria-label': 'Dönem', onchange: () => { donem = donemS.value; history.replaceState(null, '', '#/cari' + (donem !== 'tum' ? '?donem=' + donem : '')); ciz(); } }, [['tum', 'Tüm hareketler'], ['30', 'Son 30 gün'], ['90', 'Son 90 gün'], ['365', 'Son 1 yıl']].map(([v, m]) => h('option', { value: v, selected: donem === v }, m)));
    sayfa('cari', [
      yolGoster('Cari hesap'),
      h('div', { class: 'yazdir-bas' }, h('strong', null, AYAR.firma || 'HasTürk Gübre'), h('span', null, 'Cari hesap ekstresi · ' + BEN.firma + ' · ' + tarih(Date.now(), 1))),
      baslik('Cari hesap ekstresi', BEN.firma + ' · ' + (H.ad || '') + (H.vade_gun ? ' · ' + H.vade_gun + ' gün vade' : ''), btn('Ekstreyi yazdır', { ik: 'yazdir', onclick: () => print() })),
      odBanner,
      h('div', { class: 'oz-izgara' }, kartlar),
      kartK,
      acik.length ? h('section', { class: 'blok sik' }, h('div', { class: 'blok-b ic-b' }, h('h2', null, 'Açık kalemler'), h('span', { class: 'ip' }, 'Ödemeler en eski vadeden başlayarak düşülür')),
        h('div', { class: 'tablo-k' }, h('table', { class: 'tablo mk' }, h('thead', null, h('tr', null, h('th', null, 'Belge'), h('th', null, 'Tarih'), h('th', null, 'Vade'), h('th', null, 'Durum'), h('th', { class: 'sg' }, 'Kalan tutar'))),
          h('tbody', null, acik.map((a) => { const g = gunFark(a.vade); return h('tr', null, h('td', { 'data-et': 'Belge' }, a.aciklama || 'Borç'), h('td', { 'data-et': 'Tarih' }, tarih(a.t)), h('td', { 'data-et': 'Vade' }, tarih(a.vade)),
            h('td', { 'data-et': 'Durum' }, g < 0 ? rozet(-g + ' gün gecikti', 'durum kirmizi') : g === 0 ? rozet('Bugün', 'durum sari') : g <= 7 ? rozet(g + ' gün kaldı', 'durum sari') : rozet(g + ' gün kaldı', 'durum gri')), h('td', { class: 'sg kalin', 'data-et': 'Kalan' }, tl(a.kalan))); })),
          h('tfoot', null, h('tr', null, h('td', { colSpan: 4 }, 'Toplam açık'), h('td', { class: 'sg kalin' }, tl(acik.reduce((s, a) => s + a.kalan, 0)))))))) : null,
      h('div', { class: 'blok-b dis' }, h('h2', null, 'Hesap hareketleri'), h('label', { class: 'sira' }, h('span', null, 'Dönem'), donemS)), tablo,
      h('p', { class: 'ip' }, 'B: borç bakiyesi, A: alacak bakiyesi. Ekstrede bir uyuşmazlık görürseniz bizimle iletişime geçin' + (AYAR.telefon ? ' (' + AYAR.telefon + ')' : '') + '.'),
    ], { baslik: 'Cari hesap' });
    ciz();
  }

  // =============================================== hesabım ===============================================
  // Hesap merkezi: solda bölüm menüsü, sağda seçilen bölüm
  async function hesap(q) {
    const P = new URLSearchParams(q || ''); let s = P.get('s') || 'ozet'; if (s === 'sifre') s = 'guvenlik'; if (s === 'firma') s = 'ozet';
    const H = BEN.hesap || {}, c = BEN.cari || {}, I = iskontolar();
    const B = [['ozet', 'kul', 'Hesap özeti'], ['adres', 'konum', 'Adreslerim'], ['siparis', 'kutu', 'Siparişlerim'], ['cari', 'defter', 'Cari hesap'], BEN.dropship ? ['dropship', 'kamyon', 'Dropshipping'] : null, ['guvenlik', 'kilit', 'Güvenlik'], ['iletisim', 'telefon', 'İletişim bilgileri']].filter(Boolean);
    if (!B.some((x) => x[0] === s)) s = 'ozet';
    const harf = (BEN.firma || '?').trim().charAt(0).toLocaleUpperCase('tr');
    const menu = h('nav', { class: 'hm', 'aria-label': 'Hesap bölümleri' },
      h('div', { class: 'hm-bas' }, h('span', { class: 'avatar buyuk' }, harf), h('div', null, h('strong', null, BEN.firma), h('small', null, H.ad || ''))),
      h('div', { class: 'hm-l' }, B.map(([k, i, m]) => h('a', { href: '#/hesap' + (k === 'ozet' ? '' : '?s=' + k), class: s === k ? 'on' : '', 'aria-current': s === k ? 'page' : null }, ik(i), h('span', null, m), ik('sag', 'kucuk hm-ok')))),
      h('button', { type: 'button', class: 'hm-cikis', onclick: cikis }, ik('cikis'), 'Çıkış yap'));
    const ic = h('div', { class: 'hesap-ic' });
    const ad = (B.find((x) => x[0] === s) || [])[2];
    sayfa('hesap', [yolGoster(['Hesabım', '#/hesap'], ad), h('div', { class: 'hesap-yer' }, menu, ic)], { baslik: ad + ' · Hesabım' });
    const bolumBas = (b, alt, ...sag) => h('div', { class: 'hb-bas' }, h('div', null, h('h1', null, b), alt ? h('p', null, alt) : null), sag.length ? h('div', { class: 'sb-e' }, sag) : null);
    const dl = (L) => h('dl', { class: 'bilgi-dl' }, L.filter(([, v]) => v !== false).map(([a, b]) => [h('dt', null, a), h('dd', null, b || '—')]));
    const iletisimNot = () => h('p', { class: 'ip' }, 'Bu bilgilerde değişiklik için bizimle iletişime geçin' + (AYAR.telefon ? ': ' + AYAR.telefon : '') + (AYAR.eposta ? ' · ' + AYAR.eposta : '') + '.');

    if (s === 'ozet') {
      const st = (et, deger, alt, o = {}) => h(o.href ? 'a' : 'div', { class: 'hk' + (o.c ? ' ' + o.c : ''), href: o.href || null }, h('em', null, et), h('strong', null, deger), alt ? h('small', null, alt) : null);
      const yontem = [H.tip !== 'pesin' ? 'Açık hesap' + (H.vade_gun ? ' · ' + H.vade_gun + ' gün vade' : '') : null, 'Havale / EFT', 'Kredi kartı'].filter(Boolean);
      const satir = (kapsam, tur, oran) => h('tr', null, h('td', null, kapsam), h('td', null, rozet(tur, tur === 'Genel' ? 'gri' : tur === 'Kategori' ? 'yesil' : 'mavi')), h('td', { class: 'sg kalin' }, '%' + oran));
      rc(ic, bolumBas('Hesap özeti', BEN.firma),
        h('div', { class: 'hk-izgara' },
          H.tip === 'pesin' ? st('Ödeme şekli', 'Peşin', 'Sipariş ödeme alınınca onaylanır') : st('Cari bakiye', tl(Math.abs(c.bakiye || 0)), c.bakiye > 0 ? 'Borç' : c.bakiye < 0 ? 'Alacak' : 'Hesabınız kapalı', { href: '#/cari' }),
          H.tip === 'pesin' ? null : st('Vadesi geçen', c.vadesi_gecen > 0 ? tl(c.vadesi_gecen) : 'Yok', c.vadesi_gecen > 0 ? c.gecikme_gun + ' gün gecikmede' : 'Gecikmiş borç yok', { href: '#/cari', c: c.vadesi_gecen > 0 ? 'kotu' : '' }),
          limitVar() ? st('Kalan limit', tl(c.kullanilabilir), H.limit ? 'Toplam ' + tl(H.limit) : null) : null,
          st('Genel iskonto', '%' + I.genel, I.kategori.length ? I.kategori.length + ' kategoriye ayrı oran' : 'Tüm ürünlerde', { href: '#/hesap?b=iskonto' })),
        h('div', { class: 'hesap-iki' },
          h('section', { class: 'blok' }, h('div', { class: 'blok-b' }, h('h2', null, ik('kul'), 'Firma bilgileri')),
            dl([['Firma unvanı', BEN.firma], ['Yetkili', BEN.yetkili], ['E-posta', BEN.eposta], ['Telefon', BEN.tel], ['Vergi dairesi', BEN.vergi_dairesi], ['Vergi numarası', BEN.vergi_no], ['İl / ilçe', [BEN.ilce, BEN.il].filter(Boolean).join(' / ')]]), iletisimNot()),
          h('section', { class: 'blok' }, h('div', { class: 'blok-b' }, h('h2', null, ik('belge'), 'Ticari koşullar')),
            dl([['Hesap türü', H.ad], ['Vade', H.tip === 'pesin' ? false : H.vade_gun ? H.vade_gun + ' gün' : 'Vadesiz'], ['Kullanılabilir limit', limitVar() ? tl(c.kullanilabilir) : false],
              ['Ödeme yöntemleri', h('span', { class: 'cip-l' }, yontem.map((y) => rozet(y, 'gri')))], ['En az sipariş', +AYAR.min_siparis > 0 ? tl(AYAR.min_siparis) + ' (KDV dahil)' : false],
              ['Gönderim', BEN.dropship ? 'Adresinize, ya da dropshipping ile müşterinize' : 'Kayıtlı adreslerinize']]),
            h('p', { class: 'ip' }, 'Sepette yalnız o sipariş için kullanabileceğiniz ödeme yöntemleri açık görünür.'))),
        h('section', { class: 'blok sik', id: 'iskonto' }, h('div', { class: 'blok-b ic-b' }, h('h2', null, ik('yuzde'), 'İskontolarınız'), h('span', { class: 'ip' }, 'Liste fiyatı üzerinden uygulanır')),
          h('div', { class: 'tablo-k' }, h('table', { class: 'tablo isk-t' }, h('thead', null, h('tr', null, h('th', null, 'Kapsam'), h('th', null, 'Tür'), h('th', { class: 'sg' }, 'Oran'))),
            h('tbody', null, satir('Tüm ürünler', 'Genel', I.genel), I.kategori.map(([k, o]) => satir(k, 'Kategori', o)), I.marka.map(([m, o]) => satir(m, 'Marka', o))))),
          h('p', { class: 'ip isk-ip' }, 'Her üründe uygulanan oran ürün kartında ve ürün sayfasında gösterilir. Adet indirimleri ve size özel fiyatlar ürün sayfasında ayrıca belirtilir.')));
      if (P.get('b') === 'iskonto') setTimeout(() => { const e = document.getElementById('iskonto'); e && e.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 60);
    } else if (s === 'adres') rc(ic, bolumBas('Adreslerim', 'Siparişlerinizin teslim edileceği adresler'), adresBolum());
    else if (s === 'guvenlik') rc(ic, bolumBas('Güvenlik', 'Şifrenizi değiştirin'), sifreBolum(),
      h('section', { class: 'blok dar' }, h('h2', null, ik('bilgi'), 'Güvenli kullanım'), h('ul', { class: 'madde' }, h('li', null, 'Şifrenizi kimseyle paylaşmayın; her kullanıcı için ayrı hesap isteyin.'), h('li', null, 'Ortak bilgisayarlarda işiniz bitince çıkış yapın.'), h('li', null, 'Kart bilgileriniz bu portalda istenmez; kartla ödemeler güvenli ödeme sayfasında yapılır.'))));
    else if (s === 'iletisim') rc(ic, bolumBas('İletişim bilgileri'),
      h('div', { class: 'hesap-iki' },
        h('section', { class: 'blok' }, h('h2', null, ik('kul'), 'Kayıtlı iletişim bilgileriniz'), dl([['Yetkili', BEN.yetkili], ['E-posta', BEN.eposta], ['Telefon', BEN.tel], ['İl / ilçe', [BEN.ilce, BEN.il].filter(Boolean).join(' / ')]]), h('p', { class: 'ip' }, 'Sipariş ve ödeme bildirimleri bu bilgilere gönderilir.')),
        h('section', { class: 'blok' }, h('h2', null, ik('telefon'), AYAR.firma || 'HasTürk Gübre'),
          AYAR.telefon || AYAR.eposta ? h('div', { class: 'ilt-l' }, AYAR.telefon ? h('a', { class: 'ilt', href: 'tel:' + AYAR.telefon.replace(/\s/g, '') }, ik('telefon'), h('span', null, h('small', null, 'Telefon'), h('strong', null, AYAR.telefon))) : null,
            AYAR.eposta ? h('a', { class: 'ilt', href: 'mailto:' + AYAR.eposta }, ik('posta'), h('span', null, h('small', null, 'E-posta'), h('strong', null, AYAR.eposta))) : null) : h('p', { class: 'ip' }, 'İletişim bilgileri henüz eklenmemiş.'),
          h('p', { class: 'ip' }, 'Firma bilgilerinizde değişiklik, yeni kullanıcı ya da ekstre uyuşmazlığı için bize ulaşın.'))));
    else {
      rc(ic, bolumBas(ad), h('section', { class: 'blok' }, iskelet(2)));
      try {
        if (s === 'siparis') {
          const L = (await api('/siparisler')).siparisler, sur = L.filter((x) => SUREN.includes(x.durum));
          rc(ic, bolumBas('Siparişlerim', L.length ? L.length + ' sipariş · ' + sur.length + ' süren' : null, btn('Tüm siparişler', { href: '#/siparisler', ik: 'kutu' })),
            h('section', { class: 'blok' }, h('div', { class: 'blok-b' }, h('h2', null, 'Son siparişler'), h('a', { class: 'bag', href: '#/siparisler' }, 'Tümü', ik('sag'))),
              L.length ? h('div', { class: 'sip-liste' }, L.slice(0, 8).map(siparisSatiri)) : bos('Henüz siparişiniz yok', 'Verdiğiniz siparişler burada listelenir.', btn('Ürün kataloğu', { c: 'ana-b', href: '#/urunler' }))));
        } else if (s === 'cari') {
          const d = await api('/cari'), o = d.ozet || {}, acik = d.acik || [];
          rc(ic, bolumBas('Cari hesap', H.ad + (H.vade_gun ? ' · ' + H.vade_gun + ' gün vade' : ''), btn('Ekstreyi aç', { href: '#/cari', ik: 'defter', c: 'ana-b' })),
            h('div', { class: 'hk-izgara' }, h('div', { class: 'hk' }, h('em', null, 'Bakiye'), h('strong', null, bakiyeM(o.bakiye || 0))), h('div', { class: 'hk' + (o.vadesi_gecen > 0 ? ' kotu' : '') }, h('em', null, 'Vadesi geçen'), h('strong', null, o.vadesi_gecen > 0 ? tl(o.vadesi_gecen) : 'Yok')),
              h('div', { class: 'hk' }, h('em', null, 'Yaklaşan (7 gün)'), h('strong', null, o.yaklasan > 0 ? tl(o.yaklasan) : 'Yok'))),
            h('section', { class: 'blok' }, h('div', { class: 'blok-b' }, h('h2', null, 'Açık kalemler'), h('a', { class: 'bag', href: '#/cari' }, 'Ekstre ve kartla ödeme', ik('sag'))),
              acik.length ? h('ul', { class: 'acik-l' }, acik.slice(0, 6).map((a) => { const g = gunFark(a.vade); return h('li', null, h('span', null, h('strong', null, a.aciklama || 'Borç'), h('small', null, 'Vade ' + tarih(a.vade))), g < 0 ? rozet(-g + ' gün gecikti', 'durum kirmizi') : rozet(g + ' gün kaldı', 'durum ' + (g <= 7 ? 'sari' : 'gri')), h('b', null, tl(a.kalan))); })) : bos('Açık kaleminiz yok', 'Vadesi gelen borçlarınız burada görünür.')));
        } else if (s === 'dropship') {
          const L = (await api('/siparisler')).siparisler;
          let D = L.filter((x) => { const t = x.teslimat_tip || (x.teslimat && x.teslimat.tip); return t === 'etiket' || t === 'musteri'; });
          if (!L.some((x) => x.teslimat_tip || x.teslimat)) D = (await Promise.all(L.slice(0, 12).map((x) => api('/siparis/' + x.id).then((d) => d.siparis).catch(() => null)))).filter((x) => x && x.teslimat && ['etiket', 'musteri'].includes(x.teslimat.tip))
            .map((x) => ({ id: x.id, no: x.no, t: x.t, durum: x.durum, durum_ad: x.durum_ad, genel: x.toplam.genel, adet: x.toplam.adet, kalem: x.kalemler.length, teslimat: x.teslimat }));
          const U = AYAR.dropship || AYAR.teslimat || {};
          const ucret = (n) => +n > 0 ? 'Sipariş başına ' + tl(n) + ' gönderim ücreti eklenir.' : 'Varsa gönderim ücreti sepet özetinde ayrı satır olarak gösterilir.';
          rc(ic, bolumBas('Dropshipping', 'Ürünleri doğrudan kendi müşterinize gönderin'),
            h('div', { class: 'ds-iki' },
              h('section', { class: 'blok ds-k' }, h('span', { class: 'ds-i' }, ik('etiket')), h('h2', null, 'Kendi kargo etiketinizle'),
                h('p', null, 'Kendi kargo anlaşmanızla aldığınız etiketi sepette yüklersiniz. Paketi etiketinizle hazırlayıp kargoya teslim ederiz.'),
                h('ul', { class: 'madde' }, h('li', null, 'PDF, PNG ya da JPG; dosya başına en çok 3 MB, en çok 5 dosya.'), h('li', null, 'Kargo firması ve takip numarasını isteğe bağlı olarak girebilirsiniz.')), h('p', { class: 'ip' }, ucret(U.etiket_ucreti ?? U.etiket))),
              h('section', { class: 'blok ds-k' }, h('span', { class: 'ds-i' }, ik('kamyon')), h('h2', null, 'Müşterinize HasTürk kargosuyla'),
                h('p', null, 'Müşterinizin adını, telefonunu ve adresini sepette girersiniz. Ürünleri HasTürk’ün kargo anlaşmasıyla doğrudan müşterinize göndeririz.'),
                h('ul', { class: 'madde' }, h('li', null, 'İl, ilçe ve mahalle listeden seçilir; posta kodu kendiliğinden dolar.'), h('li', null, 'Kargo takip bilgisi sipariş sayfanızda görünür.')), h('p', { class: 'ip' }, ucret(U.musteri_ucreti ?? U.musteri)))),
            h('section', { class: 'blok' }, h('div', { class: 'blok-b' }, h('h2', null, 'Son dropshipping siparişleri'), btn('Yeni sipariş', { href: '#/urunler', c: 'kucuk' })),
              D.length ? h('div', { class: 'sip-liste' }, D.slice(0, 8).map((x) => { const t = x.teslimat || { tip: x.teslimat_tip }; const e = siparisSatiri(x); e.querySelector('.sip-1').append(h('small', { class: 'ds-r' }, t.tip === 'etiket' ? 'Etiketli gönderim' : 'Müşteriye: ' + [t.musteri && t.musteri.ad || t.ad, t.musteri && t.musteri.il || t.il].filter(Boolean).join(' · '))); return e; }))
                : bos('Henüz dropshipping siparişiniz yok', 'Sepette “Kendi kargo etiketimi yükleyeceğim” ya da “Müşterime gönderin” seçeneğini seçerek verebilirsiniz.')));
        }
      } catch (e) { if (e.message !== 'oturum') rc(ic, bolumBas(ad), h('section', { class: 'blok hata-d' }, h('strong', null, 'Bilgiler yüklenemedi'), h('p', null, e.message), h('div', { class: 'bos-e' }, btn('Tekrar dene', { c: 'ana-b', onclick: () => hesap(q) })))); }
    }
  }
  function adresBolum() {
    const A = (BEN.adresler || []).map((a) => ({ ...a }));
    const k = h('section', { class: 'blok' });
    const kaydet = async () => { const d = await api('/adres', { adresler: A }); BEN.adresler = d.adresler; A.splice(0, A.length, ...d.adresler.map((a) => ({ ...a }))); bildir('Adresleriniz kaydedildi', 'y'); };
    function ciz(duzen) {
      rc(k, h('div', { class: 'blok-b' }, h('h2', null, ik('konum'), 'Teslimat adresleri'), duzen == null ? btn('Yeni adres', { ik: 'arti', c: 'kucuk', onclick: () => { A.push({ id: '', baslik: '', ad: BEN.yetkili || '', tel: BEN.tel || '', il: BEN.il || '', ilce: BEN.ilce || '', mahalle: '', posta_kodu: '', adres: '' }); ciz(A.length - 1); } }) : null),
        A.length ? h('div', { class: 'adres-izgara' }, A.map((a, i) => i === duzen ? adresForm(a, i) : adresKart(a, i, duzen != null))) : bos('Kayıtlı adresiniz yok', 'Siparişlerinizin teslim edileceği adresi ekleyin.'),
        h('p', { class: 'ip' }, 'Sepette siparişin teslim edileceği adresi bu listeden seçersiniz. İlk adres varsayılandır.'));
    }
    function adresKart(a, i, kilitli) {
      const sil = h('button', { type: 'button', class: 'btn sade kucuk', disabled: kilitli }, ik('cop'), h('span', null, 'Sil'));
      sil.onclick = () => {
        if (!sil.dataset.o) { sil.dataset.o = 1; sil.classList.add('tehlike'); sil.querySelector('span').textContent = 'Silinsin mi?'; setTimeout(() => { if (sil.isConnected) { delete sil.dataset.o; sil.classList.remove('tehlike'); sil.querySelector('span').textContent = 'Sil'; } }, 3500); return; }
        bekle(sil, async () => { const yedek = A.slice(); A.splice(i, 1); try { await kaydet(); ciz(); } catch (e) { A.splice(0, A.length, ...yedek); bildir(e.message, 'k'); } });
      };
      return h('div', { class: 'adres-k' }, h('div', { class: 'ak-b' }, ik('konum'), h('strong', null, a.baslik || 'Adres ' + (i + 1)), i === 0 ? rozet('Varsayılan', 'gri') : null),
        h('address', { class: 'adres-m' }, [a.ad, [a.mahalle, a.adres].filter(Boolean).join(', '), [a.posta_kodu, [a.ilce, a.il].filter(Boolean).join(' / ')].filter(Boolean).join(' '), a.tel].filter(Boolean).map((s) => h('span', null, s))),
        h('div', { class: 'ak-e' }, btn('Düzenle', { c: 'kucuk', ik: 'duzenle', disabled: kilitli, onclick: () => ciz(i) }), sil, i > 0 ? btn('Varsayılan yap', { c: 'sade kucuk', disabled: kilitli, onclick: async (e) => { const b = e.currentTarget; const y = A.slice(); A.unshift(A.splice(i, 1)[0]); try { await bekle(b, kaydet); ciz(); } catch (x) { A.splice(0, A.length, ...y); bildir(x.message, 'k'); } } }) : null));
    }
    function adresForm(a, i) {
      const F = {}, msj = h('div', { role: 'alert' });
      const al = (key, et, o = {}) => h('div', { class: 'alan' }, h('label', { for: 'a_' + key }, et), F[key] = h('input', { id: 'a_' + key, type: o.tip || 'text', value: a[key] || '', maxLength: o.max || 100, autocomplete: o.ac || null, placeholder: o.ph || null }), h('small', { class: 'alan-h', hidden: true }));
      const adr = adresSecici(a, { on: 'af' });
      const kB = btn('Adresi kaydet', { c: 'ana-b', type: 'submit' });
      const f = h('form', { class: 'adres-form', novalidate: true, onsubmit: async (e) => {
        e.preventDefault(); rc(msj);
        const telH = F.tel.nextSibling, telOk = !F.tel.value.trim() || /^0?5\d{9}$|^0?[2-4]\d{9}$/.test(F.tel.value.replace(/\D/g, ''));
        telH.textContent = telOk ? '' : 'Telefonu 0 ile başlayan 11 hane olarak yazın.'; telH.hidden = telOk;
        const ilk = adr.dogrula() || (telOk ? null : F.tel); if (ilk) { ilk.focus(); return; }
        const y = { ...a }; for (const key in F) a[key] = F[key].value.trim(); Object.assign(a, adr.deger());
        try { await bekle(kB, kaydet); ciz(); } catch (x) { Object.keys(a).forEach((k2) => delete a[k2]); Object.assign(a, y); rc(msj, h('div', { class: 'not k kucuk' }, ik('uyari'), x.message)); }
      } },
        h('h3', null, a.id ? 'Adresi düzenle' : 'Yeni adres'),
        h('div', { class: 'form-izgara' }, al('baslik', 'Adres adı', { ph: 'Ör. Depo, Mağaza', max: 60 }), al('ad', 'Teslim alacak kişi', { ac: 'name' }), al('tel', 'Telefon', { tip: 'tel', ac: 'tel', max: 20, ph: '05xx xxx xx xx' })),
        adr.el, msj, h('div', { class: 'satir-e' }, kB, btn('Vazgeç', { c: 'sade', onclick: () => { if (!a.id && !a.adres) A.splice(i, 1); ciz(); } })));
      setTimeout(() => F.baslik.focus(), 0);
      return h('div', { class: 'adres-k duzen' }, f);
    }
    ciz();
    return k;
  }
  function sifreBolum() {
    const msj = h('div', { role: 'alert' });
    const al = (id, et, ac) => { const i = h('input', { id, type: 'password', autocomplete: ac, required: true }); return [h('div', { class: 'alan' }, h('label', { for: id }, et), i), i]; };
    const [a1, e1] = al('s1', 'Mevcut şifre', 'current-password'), [a2, e2] = al('s2', 'Yeni şifre', 'new-password'), [a3, e3] = al('s3', 'Yeni şifre (tekrar)', 'new-password');
    const b = btn('Şifreyi değiştir', { c: 'ana-b', type: 'submit' });
    return h('section', { class: 'blok dar' }, h('h2', null, 'Şifre değiştir'), h('p', { class: 'ip' }, 'Yeni şifreniz en az 8 karakter olmalı, harf ve rakam içermelidir. Şifre değişince diğer cihazlardaki oturumlarınız kapanır.'),
      h('form', { onsubmit: async (ev) => {
        ev.preventDefault(); rc(msj);
        if (e2.value !== e3.value) { rc(msj, h('div', { class: 'not k kucuk' }, ik('uyari'), 'Yeni şifreler birbiriyle aynı değil.')); return; }
        try { await bekle(b, async () => { const d = await api('/sifre', { eski: e1.value, yeni: e2.value }); CSRF = d.csrf; }); e1.value = e2.value = e3.value = ''; rc(msj, h('div', { class: 'not y kucuk' }, ik('tik'), 'Şifreniz değiştirildi.')); }
        catch (x) { if (x.message !== 'oturum') rc(msj, h('div', { class: 'not k kucuk' }, ik('uyari'), x.message)); }
      } }, a1, a2, a3, msj, b));
  }

  // =============================================== yönlendirme ===============================================
  let yolNo = 0;
  async function yol() {
    if (!BEN) return girisSayfa();
    if (document.body.dataset.sayfa === 'giris') { $app.replaceChildren(); }
    kabuk(); kabukGuncelle();
    const no = ++yolNo;
    K.ilerleme.classList.add('on');
    document.querySelectorAll('.buyutec').forEach((x) => x.remove()); document.body.classList.remove('kilit');
    const [p, q] = (location.hash.slice(1) || '/').split('?'), r = p.split('/').filter(Boolean);
    try {
      if (!r.length) await anaSayfa();
      else if (r[0] === 'urunler') await urunlerSayfa(q);
      else if (r[0] === 'urun') await urunDetay(decodeURIComponent(r[1] || ''));
      else if (r[0] === 'hizli') await hizli();
      else if (r[0] === 'sepet') await sepet();
      else if (r[0] === 'siparisler') await siparisler(q);
      else if (r[0] === 'siparis') await siparisDetay(r[1], q);
      else if (r[0] === 'cari') await cari(q);
      else if (r[0] === 'hesap') await hesap(q);
      else await anaSayfa();
    } catch (e) {
      if (e.message !== 'oturum' && no === yolNo) sayfa('', h('section', { class: 'blok hata-d' }, h('div', { class: 'bos-ik k' }, ik('uyari')), h('strong', null, 'Sayfa açılamadı'), h('p', null, e.message), h('div', { class: 'bos-e' }, btn('Tekrar dene', { c: 'ana-b', ik: 'tekrar', onclick: yol }), btn('Ana sayfa', { href: '#/' }))));
    } finally { if (no === yolNo && K.ilerleme) K.ilerleme.classList.remove('on'); }
  }
  window.addEventListener('hashchange', () => { document.querySelectorAll('.acilir:not([hidden])').forEach(acilirKapat); document.body.classList.remove('kilit'); yol(); });
  window.addEventListener('storage', (e) => { if (e.key === sk()) sayac(); });
  (async () => { try { await benYenile(); katalogAl().catch(() => 0); } catch (e) { BEN = null; } yol(); })();
})();
