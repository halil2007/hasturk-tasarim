// HasTürk Bayi — bayi sipariş portalı (tek sayfa uygulama).
// Kurallar: tüm değişken metinler textContent ile basılır (h() yardımcısı); innerHTML yalnız sabit ikon çizimlerinde kullanılır.
// Fiyatlar sunucuda hesaplanır; tarayıcıdaki tutarlar ön bilgidir, sepet ve sipariş her adımda sunucuda yeniden hesaplanır.
(function () {
  'use strict';
  const $app = document.getElementById('app');
  let CSRF = '', BEN = null, AYAR = {}, KATALOG = null, SKU = new Map(), GENEL = null, katalogSoz = null;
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
    if (r.status === 401 && !/^\/(giris|basvuru|genel)/.test(yol)) { BEN = null; girisSayfa(); throw new Error('oturum'); }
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
    L.push(['etiket', 'Fiyatlara KDV dahil değildir; KDV oranı %' + (u.kdv ?? 20) + '.']);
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
    for (const x of L) { const s = SKU.get(x.sku); if (s) t += birimHaric(s.v, x.adet) * x.adet; }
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
      KATALOG = d.urunler; SKU = new Map();
      for (const u of KATALOG) { u._ara = tr([u.ad, u.marka, u.kategori, u.alt, ...u.varyantlar.map((v) => v.sku + ' ' + v.ad)].join(' ')); for (const v of u.varyantlar) SKU.set(v.sku, { u, v }); }
      sayac(); return KATALOG;
    }).catch((e) => { katalogSoz = null; throw e; });
    return katalogSoz;
  }
  async function benYenile() { const d = await api('/ben'); BEN = d.bayi; AYAR = d.ayar || {}; CSRF = d.csrf; }
  function kategoriAgaci(U) {
    const M = new Map();
    for (const u of U) {
      const k = u.kategori || 'Diğer'; if (!M.has(k)) M.set(k, { ad: k, n: 0, alt: new Map(), img: '' });
      const x = M.get(k); x.n++; if (!x.img && u.img) x.img = u.img;
      if (u.alt) { if (!x.alt.has(u.alt)) x.alt.set(u.alt, { ad: u.alt, n: 0, img: '' }); const a = x.alt.get(u.alt); a.n++; if (!a.img && u.img) a.img = u.img; }
    }
    return [...M.values()].sort((a, b) => b.n - a.n).map((x) => ({ ...x, alt: [...x.alt.values()].sort((a, b) => b.n - a.n) }));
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
  const logo = (koyu) => h('a', { class: 'logo' + (koyu ? ' koyu' : ''), href: '#/', 'aria-label': 'HasTürk Bayi ana sayfa' },
    h('span', { class: 'logo-m', 'aria-hidden': 'true' }, h('span', null, 'H')), h('span', { class: 'logo-y' }, h('b', null, 'HasTürk', h('em', null, ' Bayi')), h('small', null, 'Bayi sipariş portalı')));

  function kabuk() {
    if (document.getElementById('kabuk')) return;
    // --- arama ---
    const araI = h('input', { type: 'search', placeholder: 'Ürün adı ya da ürün kodu ile arayın', 'aria-label': 'Ürün ara', autocomplete: 'off', enterKeyHint: 'search', role: 'combobox', 'aria-expanded': 'false', 'aria-controls': 'ara-son' });
    const araS = h('div', { class: 'ara-son', id: 'ara-son', role: 'listbox', hidden: true });
    let araSec = -1, araL = [];
    const araKapat = () => { araS.hidden = true; araI.setAttribute('aria-expanded', 'false'); araSec = -1; };
    const araGit = (q) => { araKapat(); araI.blur(); location.hash = '#/urunler?' + new URLSearchParams({ q }); };
    async function araCiz() {
      const q = araI.value.trim(); if (!q) return araKapat();
      const U = await katalogAl().catch(() => []); araL = urunAra(U, q, 7); araSec = -1;
      rc(araS, araL.length ? [
        araL.map(({ u, v }, i) => { const b = v || baslangic(u); return h('a', { class: 'ara-s', role: 'option', href: '#/urun/' + encodeURIComponent(u.slug), 'data-i': i, onclick: araKapat },
          h('span', { class: 'ara-g' }, resim(u.img, '', 180)), h('span', { class: 'ara-m' }, h('strong', null, u.ad), h('small', null, v ? v.sku + (v.ad ? ' · ' + v.ad : '') : u.marka + ' · ' + u.varyantlar.length + ' seçenek')),
          h('span', { class: 'ara-f' }, h('small', null, v ? 'Birim' : 'Başlangıç'), para(b.net_haric))); }),
        h('button', { type: 'button', class: 'ara-tum', onclick: () => araGit(q) }, 'Tüm sonuçları gör', ik('sag'))]
        : h('div', { class: 'ara-yok' }, h('strong', null, 'Sonuç bulunamadı'), h('span', null, 'Ürün adının bir kısmını ya da ürün kodunu deneyin.')));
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
    const ara = h('form', { class: 'ust-ara', role: 'search', onsubmit: (e) => { e.preventDefault(); if (araI.value.trim()) araGit(araI.value.trim()); } }, ik('ara'), araI, araS);
    K.araI = araI;
    // --- hesap menüsü ---
    const hesapP = h('div', { class: 'acilir hesap-p', hidden: true });
    const hesapB = h('button', { type: 'button', class: 'ust-hesap', 'aria-haspopup': 'true', 'aria-expanded': 'false' }, h('span', { class: 'avatar', 'aria-hidden': 'true' }), h('span', { class: 'uh-m' }, h('small', null, 'Bayi hesabı'), h('strong', null)), ik('asagi', 'kucuk'));
    hesapB.onclick = (e) => { e.stopPropagation(); acilirAc(hesapP, hesapB); };
    // --- ürünler menüsü (kategoriler) ---
    const katP = h('div', { class: 'acilir kat-p', hidden: true });
    const katB = h('button', { type: 'button', class: 'nav-a nav-kat', 'aria-haspopup': 'true', 'aria-expanded': 'false' }, ik('izgara'), h('span', null, 'Ürünler'), ik('asagi', 'kucuk'));
    katB.onclick = async (e) => { e.stopPropagation(); if (!katP.childNodes.length) { const U = await katalogAl().catch(() => null); if (U) katMenuCiz(katP, U); } acilirAc(katP, katB); };
    // --- sepet ---
    K.sepetN = h('span', { class: 'sepet-n', hidden: true }); K.sepetT = h('small', null, 'Boş');
    K.sepetBtn = h('a', { class: 'ust-sepet', href: '#/sepet', 'aria-label': 'Sepet' }, h('span', { class: 'sepet-i' }, ik('sepet'), K.sepetN), h('span', { class: 'us-m' }, h('strong', null, 'Sepet'), K.sepetT));
    K.nav = {};
    const nav = h('nav', { class: 'nav', 'aria-label': 'Ana menü' },
      h('a', { class: 'nav-a nav-ev', href: '#/' }, ik('ev'), h('span', null, 'Ana sayfa')), h('div', { class: 'nav-kat-k' }, katB, katP),
      MENU.slice(2).map(([k, u, i, ad]) => (K.nav[k] = h('a', { class: 'nav-a', href: u }, ik(i), h('span', null, ad)))));
    K.nav.ana = nav.firstChild; K.nav.urunler = katB;
    K.serit = h('div', { class: 'hesap-serit', 'aria-label': 'Hesap özeti' });
    K.duyuru = h('div', { class: 'duyuru', hidden: true });
    K.ana = h('main', { class: 'ana', id: 'icerik', tabIndex: -1 });
    K.ilerleme = h('div', { class: 'ilerleme', 'aria-hidden': 'true' });
    K.alt = {};
    K.altSepetN = h('span', { class: 'sepet-n', hidden: true });
    const altNav = h('nav', { class: 'alt-nav', 'aria-label': 'Alt menü' },
      [['ana', '#/', 'ev', 'Ana sayfa'], ['urunler', '#/urunler', 'izgara', 'Ürünler'], ['hizli', '#/hizli', 'simsek', 'Hızlı'], ['sepet', '#/sepet', 'sepet', 'Sepet'], ['hesap', '#/hesap', 'kul', 'Hesabım']]
        .map(([k, u, i, ad]) => (K.alt[k] = h('a', { href: u }, h('span', { class: 'sepet-i' }, ik(i), k === 'sepet' ? K.altSepetN : null), h('span', null, ad)))));
    K.altBilgi = h('footer', { class: 'alt-bilgi' });
    rc($app, h('div', { id: 'kabuk' }, h('a', { class: 'atla', href: '#icerik', onclick: (e) => { e.preventDefault(); K.ana.focus(); } }, 'İçeriğe geç'), K.ilerleme, K.duyuru,
      h('header', { class: 'ust' },
        h('div', { class: 'ust-1' }, h('div', { class: 'ic' }, logo(), ara, h('div', { class: 'ust-sag' }, h('div', { class: 'hesap-k' }, hesapB, hesapP), K.sepetBtn))),
        h('div', { class: 'ust-2' }, h('div', { class: 'ic' }, nav, K.serit))),
      K.ana, K.altBilgi, altNav));
    K.hesapB = hesapB; K.hesapP = hesapP;
    document.addEventListener('click', (e) => { document.querySelectorAll('.acilir:not([hidden])').forEach((p) => { if (!p.parentNode.contains(e.target)) acilirKapat(p); }); if (!ara.contains(e.target)) araKapat(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') document.querySelectorAll('.acilir:not([hidden])').forEach(acilirKapat); });
    kabukGuncelle();
  }
  function acilirAc(p, b) { const ac = p.hidden; document.querySelectorAll('.acilir:not([hidden])').forEach(acilirKapat); if (ac) { p.hidden = false; b.setAttribute('aria-expanded', 'true'); } }
  function acilirKapat(p) { p.hidden = true; const b = p.parentNode.querySelector('[aria-expanded]'); b && b.setAttribute('aria-expanded', 'false'); }
  function katMenuCiz(p, U) {
    const A = kategoriAgaci(U);
    rc(p, h('div', { class: 'kat-p-ic' },
      A.map((k) => h('div', { class: 'kat-p-s' },
        h('a', { class: 'kat-p-b', href: katLink(k.ad), onclick: () => acilirKapat(p) }, h('span', { class: 'kat-p-g' }, resim(k.img, '', 180)), h('span', null, h('strong', null, k.ad), h('small', null, k.n + ' ürün'))),
        k.alt.length ? h('ul', null, k.alt.map((a) => h('li', null, h('a', { href: katLink(k.ad, a.ad), onclick: () => acilirKapat(p) }, a.ad, h('span', null, a.n))))) : null))),
      h('div', { class: 'kat-p-alt' }, h('a', { href: '#/urunler', onclick: () => acilirKapat(p) }, 'Tüm ürünler (' + U.length + ')', ik('sag')), h('a', { href: '#/hizli', onclick: () => acilirKapat(p) }, 'Ürün koduyla hızlı sipariş', ik('sag'))));
  }
  function kabukGuncelle() {
    if (!K.hesapB) return;
    const c = BEN.cari || {}, H = BEN.hesap || {};
    K.hesapB.querySelector('strong').textContent = BEN.firma;
    K.hesapB.querySelector('.avatar').textContent = (BEN.firma || '?').trim().charAt(0).toLocaleUpperCase('tr');
    rc(K.hesapP, h('div', { class: 'hp-bas' }, h('strong', null, BEN.firma), h('small', null, [BEN.yetkili, BEN.eposta].filter(Boolean).join(' · '))),
      h('div', { class: 'hp-l' }, [['#/hesap', 'kul', 'Firma bilgilerim'], ['#/hesap?s=adres', 'konum', 'Teslimat adreslerim'], ['#/siparisler', 'kutu', 'Siparişlerim'], ['#/cari', 'defter', 'Cari hesap ekstresi'], ['#/hesap?s=sifre', 'kilit', 'Şifre değiştir']]
        .map(([u, i, ad]) => h('a', { href: u, onclick: () => acilirKapat(K.hesapP) }, ik(i), ad))),
      h('button', { type: 'button', class: 'hp-cikis', onclick: cikis }, ik('cikis'), 'Çıkış yap'));
    // hesap şeridi: sakin, küçük; yalnız vadesi geçen borç vurgulanır. Kullanılabilir limit yalnız sunucu gönderdiğinde (limit tanımlı hesapta) gösterilir.
    const oge = (et, deger, o = {}) => h(o.href ? 'a' : 'span', { class: 'hso' + (o.c ? ' ' + o.c : ''), href: o.href || null }, h('em', null, et), h('strong', null, deger));
    rc(K.serit,
      c.vadesi_gecen > 0 ? h('a', { class: 'hs-uyari', href: '#/cari' }, ik('uyari'), h('span', null, 'Vadesi geçen ', h('strong', null, tl(c.vadesi_gecen)))) : null,
      oge(c.bakiye < 0 ? 'Alacak' : 'Bakiye', tl(Math.abs(c.bakiye || 0)), { href: '#/cari' }),
      limitVar() ? oge('Kalan limit', tl(c.kullanilabilir), { c: 'gz' }) : null,
      BEN.iskonto ? oge('İskonto', '%' + BEN.iskonto, { c: 'gz2' }) : null,
      H.tip === 'pesin' ? oge('Ödeme', 'Peşin', { c: 'gz3' }) : H.vade_gun ? oge('Vade', H.vade_gun + ' gün', { c: 'gz3' }) : null);
    if (AYAR.duyuru && sessionStorage.getItem('hb_duyuru_x') !== AYAR.duyuru) {
      rc(K.duyuru, h('div', { class: 'ic' }, ik('bilgi'), h('span', null, AYAR.duyuru), h('button', { type: 'button', 'aria-label': 'Duyuruyu kapat', onclick: () => { sessionStorage.setItem('hb_duyuru_x', AYAR.duyuru); K.duyuru.hidden = true; } }, ik('kapat'))));
      K.duyuru.hidden = false;
    } else K.duyuru.hidden = true;
    rc(K.altBilgi, h('div', { class: 'ic' },
      h('div', { class: 'ab-1' }, logo(), h('p', null, 'Fiyatlar size tanımlı iskontolarla, KDV hariç gösterilir. Sepet ve sipariş tutarları onay anında yeniden hesaplanır.')),
      h('div', { class: 'ab-2' }, h('strong', null, AYAR.firma || 'HasTürk Gübre'), AYAR.telefon ? h('a', { href: 'tel:' + AYAR.telefon.replace(/\s/g, '') }, ik('telefon'), AYAR.telefon) : null, AYAR.eposta ? h('a', { href: 'mailto:' + AYAR.eposta }, ik('posta'), AYAR.eposta) : null),
      h('div', { class: 'ab-3' }, MENU.map(([, u, , ad]) => h('a', { href: u }, ad)), h('a', { href: '#/hesap' }, 'Hesabım'))));
    sayac();
  }
  async function cikis() { await api('/cikis', {}).catch(() => 0); BEN = null; KATALOG = null; katalogSoz = null; location.hash = '#/'; girisSayfa(); }

  // Sayfa içeriğini kabuğa koyar
  function sayfa(aktif, icerik, o = {}) {
    kabuk();
    for (const k in K.nav) K.nav[k].classList.toggle('on', k === aktif);
    for (const k in K.alt) K.alt[k].classList.toggle('on', k === aktif);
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
      const tab = h('div', { class: 'g-sekme', role: 'tablist' },
        h('button', { type: 'button', role: 'tab', 'aria-selected': String(s === 'g'), class: s === 'g' ? 'on' : '', onclick: () => ciz('g') }, 'Bayi girişi'),
        h('button', { type: 'button', role: 'tab', 'aria-selected': String(s === 'b'), class: s === 'b' ? 'on' : '', onclick: () => ciz('b') }, 'Bayi başvurusu'));
      const msj = h('div', { class: 'msj', role: 'alert' });
      if (s === 'g') {
        const e = h('input', { type: 'email', autocomplete: 'username', required: true, id: 'ge', placeholder: 'ornek@firma.com' });
        const p = h('input', { type: 'password', autocomplete: 'current-password', required: true, id: 'gp' });
        const goz = h('button', { type: 'button', class: 'goz', 'aria-label': 'Şifreyi göster', onclick: () => { p.type = p.type === 'password' ? 'text' : 'password'; goz.setAttribute('aria-label', p.type === 'password' ? 'Şifreyi göster' : 'Şifreyi gizle'); } }, ik('goz'));
        const b = btn('Giriş yap', { c: 'ana-b genis buyuk', type: 'submit' });
        const unut = h('div', { class: 'unut', hidden: true }, ik('bilgi'), h('span', null, 'Yeni şifre için bizimle iletişime geçin' + (GENEL.telefon ? ': ' + GENEL.telefon : '') + (GENEL.eposta ? ' · ' + GENEL.eposta : '') + '. Hesabınızı doğruladıktan sonra yeni şifre tanımlarız.'));
        const f = h('form', { class: 'g-form', novalidate: true, onsubmit: async (ev) => {
          ev.preventDefault(); rc(msj);
          if (!e.value.trim() || !p.value) { rc(msj, h('div', { class: 'not k' }, ik('uyari'), 'E-posta ve şifrenizi girin.')); return; }
          try { await bekle(b, async () => { const d = await api('/giris', { eposta: e.value, sifre: p.value }); CSRF = d.csrf; await benYenile(); KATALOG = null; katalogSoz = null; katalogAl().catch(() => 0); yol(); }); }
          catch (x) { rc(msj, h('div', { class: 'not k' }, ik('uyari'), x.message)); }
        } },
          h('h2', null, 'Hesabınıza giriş yapın'), h('p', { class: 'g-alt' }, 'Bayi hesabınıza tanımlı e-posta adresi ve şifrenizle giriş yapın.'), tab,
          h('div', { class: 'alan' }, h('label', { for: 'ge' }, 'E-posta adresi'), e),
          h('div', { class: 'alan' }, h('div', { class: 'alan-u' }, h('label', { for: 'gp' }, 'Şifre'), h('button', { type: 'button', class: 'bag', onclick: () => { unut.hidden = !unut.hidden; } }, 'Şifremi unuttum')), h('div', { class: 'sifre-k' }, p, goz)),
          unut, msj, b,
          h('p', { class: 'g-not' }, 'Henüz bayimiz değil misiniz? ', h('button', { type: 'button', class: 'bag', onclick: () => ciz('b') }, 'Bayi başvurusu yapın')));
        rc(sag, f); setTimeout(() => e.focus(), 0);
      } else {
        const F = {};
        const al = (k, et, tip, ek, ip) => h('div', { class: 'alan' }, h('label', { for: 'b' + k }, et), F[k] = h(tip === 'ta' ? 'textarea' : 'input', { id: 'b' + k, type: tip === 'ta' ? null : tip || 'text', rows: tip === 'ta' ? 3 : null, ...(ek || {}) }), ip ? h('small', { class: 'ip' }, ip) : null);
        const kv = h('input', { type: 'checkbox', id: 'bkv' }), b = btn('Başvuruyu gönder', { c: 'ana-b genis buyuk', type: 'submit' });
        const f = h('form', { class: 'g-form', novalidate: true, onsubmit: async (ev) => {
          ev.preventDefault(); rc(msj);
          try {
            await bekle(b, () => api('/basvuru', { firma: F.firma.value, yetkili: F.yetkili.value, tel: F.tel.value, eposta: F.eposta.value, il: F.il.value, vergi_no: F.vn.value, not: F.not.value, kvkk: kv.checked }));
            rc(f, h('div', { class: 'g-tamam' }, h('span', { class: 'g-tamam-i' }, ik('tik')), h('h2', null, 'Başvurunuz alındı'),
              h('p', { class: 'g-alt' }, 'Başvurunuzu inceleyip size telefon ya da e-posta ile dönüş yapacağız. Hesabınız açıldığında bu sayfadan giriş yapabilirsiniz.'), btn('Giriş ekranına dön', { c: 'genis', onclick: () => ciz('g') })));
          } catch (x) { rc(msj, h('div', { class: 'not k' }, ik('uyari'), x.message)); }
        } },
          h('h2', null, 'Bayimiz olun'), h('p', { class: 'g-alt' }, 'Formu doldurun; başvurunuzu değerlendirip size dönüş yapalım.'), tab,
          al('firma', 'Firma unvanı', 'text', { required: true, autocomplete: 'organization' }), al('yetkili', 'Yetkili adı soyadı', 'text', { required: true, autocomplete: 'name' }),
          h('div', { class: 'iki' }, al('tel', 'Cep telefonu', 'tel', { required: true, autocomplete: 'tel', placeholder: '05xx xxx xx xx' }), al('eposta', 'E-posta', 'email', { required: true, autocomplete: 'email' })),
          h('div', { class: 'iki' }, al('il', 'İl', 'text', { autocomplete: 'address-level1' }), al('vn', 'Vergi numarası', 'text', { inputMode: 'numeric' })),
          al('not', 'İşletmeniz hakkında kısa bilgi', 'ta', { maxLength: 600, placeholder: 'Ör. satış noktanız, çalıştığınız ürün grupları' }, 'İsteğe bağlı'),
          h('label', { class: 'onay', for: 'bkv' }, kv, h('span', null, 'Bilgilerimin bayilik başvurumun değerlendirilmesi ve benimle iletişime geçilmesi amacıyla işlenmesine ilişkin aydınlatma metnini okudum, onaylıyorum.')),
          msj, b);
        rc(sag, f);
      }
    };
    ciz(sekme || 'g');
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
      kartlar.push(kart('Bayi iskontonuz', '%' + (BEN.iskonto || 0), iskontoMetni() || 'Tüm ürünlerde uygulanır', { ik: 'yuzde' }));
    } else {
      kartlar.push(kart('Cari bakiye', para(Math.abs(c.bakiye || 0)), c.bakiye > 0 ? 'Borç bakiyesi' : c.bakiye < 0 ? 'Alacak bakiyesi' : 'Bakiyeniz kapalı', { ik: 'defter', href: '#/cari' }));
      kartlar.push(kart('Vadesi geçen', c.vadesi_gecen > 0 ? para(c.vadesi_gecen) : 'Yok', c.vadesi_gecen > 0 ? 'En eskisi ' + c.gecikme_gun + ' gün gecikmede' : 'Vadesi geçmiş borcunuz yok', { ik: 'uyari', href: '#/cari', c: c.vadesi_gecen > 0 ? 'kotu' : 'iyi' }));
      kartlar.push(kart('Yaklaşan ödeme', c.yaklasan > 0 ? para(c.yaklasan) : 'Yok', c.yaklasan_vade ? 'İlk vade ' + tarih(c.yaklasan_vade) + ' (7 gün içinde)' : 'Önümüzdeki 7 günde vade yok', { ik: 'saat', href: '#/cari', c: c.yaklasan > 0 ? 'sari' : '' }));
      if (limitVar()) {
        const lim = +H.limit || 0, kul = lim ? Math.min(100, Math.max(0, (lim - c.kullanilabilir) / lim * 100)) : 0;
        kartlar.push(kart('Kullanılabilir limit', para(c.kullanilabilir), lim ? 'Toplam limit ' + tl(lim) : 'Açık hesap', { ik: 'kart', ek: lim ? h('div', { class: 'cubuk', role: 'img', 'aria-label': 'Limitin yüzde ' + Math.round(kul) + ' kısmı kullanılıyor' }, h('span', { style: 'width:' + kul.toFixed(1) + '%' })) : null }));
      } else kartlar.push(kart('Ödeme koşulu', H.vade_gun ? H.vade_gun + ' gün vade' : 'Açık hesap', 'Bayi iskontonuz %' + (BEN.iskonto || 0) + (iskontoMetni() ? ' · ' + iskontoMetni() : ''), { ik: 'yuzde' }));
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
    for (const k of A) { if (k.alt.length > 1) for (const a of k.alt) kutucuk.push({ ad: a.ad, ust: k.ad, n: a.n, img: a.img, href: katLink(k.ad, a.ad) }); else kutucuk.push({ ad: k.ad, ust: '', n: k.n, img: k.img, href: katLink(k.ad) }); }
    kutucuk.sort((a, b) => b.n - a.n);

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
      h('section', { class: 'kat-bolum' }, h('div', { class: 'blok-b' }, h('h2', null, 'Ürün grupları'), h('a', { class: 'bag', href: '#/urunler' }, 'Tüm ürünler (' + U.length + ')', ik('sag'))),
        h('div', { class: 'kat-izgara' }, kutucuk.slice(0, 8).map((k) => h('a', { class: 'kat-k', href: k.href },
          h('span', { class: 'kat-k-g' }, resim(k.img, '', 360, { sizes: '(max-width: 700px) 45vw, 280px' })),
          h('span', { class: 'kat-k-m' }, k.ust ? h('small', null, k.ust) : null, h('strong', null, k.ad), h('span', null, k.n + ' ürün', ik('sag'))))))),
    ], { baslik: 'Ana sayfa' });
  }
  // Limit yalnız limitli açık hesapta gösterilir (sunucu limitsiz hesapta alanı göndermez; peşinde 0 gelebilir)
  const limitVar = () => !!(BEN && BEN.hesap && BEN.hesap.limitli && BEN.hesap.tip === 'acik' && BEN.cari && BEN.cari.kullanilabilir != null);
  const iskontoMetni = () => Object.entries(BEN.marka_iskonto || {}).filter(([, o]) => o !== '' && o != null).map(([m, o]) => m + ' ürünlerinde %' + o).join(', ');
  function sikSatir(x) {
    const { u, v } = SKU.get(x.sku), as = adetSecici(u.kural, duzelt(u.kural, x.son), { etiket: u.ad + ' adet' });
    return h('div', { class: 'sik-s' },
      h('a', { class: 'sik-g', href: '#/urun/' + encodeURIComponent(u.slug), tabIndex: -1 }, resim(u.img, u.ad, 180)),
      h('div', { class: 'sik-m' }, h('a', { href: '#/urun/' + encodeURIComponent(u.slug) }, u.ad), h('small', null, [v.ad, v.sku].filter(Boolean).join(' · ')), h('small', { class: 'ip' }, x.kez > 1 ? 'Son ' + x.kez + ' siparişte · son adet ' + x.son : 'Son adet ' + x.son)),
      h('div', { class: 'sik-f' }, para(v.net_haric), h('small', null, '+ KDV')),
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
    function filtreCiz() {
      const kU = suz('kat'), kSay = new Map(), aSay = new Map();
      for (const u of kU) { kSay.set(u.kategori, (kSay.get(u.kategori) || 0) + 1); aSay.set(u.kategori + '|' + u.alt, (aSay.get(u.kategori + '|' + u.alt) || 0) + 1); }
      const mU = suz('marka'), mSay = new Map(); for (const u of mU) mSay.set(u.marka, (mSay.get(u.marka) || 0) + 1);
      const markalar = [...new Set(U.map((u) => u.marka))].sort((a, b) => a.localeCompare(b, 'tr'));
      const onay = (et, acik, deg, n) => h('label', { class: 'f-onay' }, h('input', { type: 'checkbox', checked: acik, onchange: (e) => deg(e.target.checked) }), h('span', null, et), n != null ? h('em', null, n) : null);
      const koliN = U.filter((u) => u.kural.koli > 1).length, kadN = U.filter((u) => u.kural.kademe.length).length;
      rc(yan,
        h('div', { class: 'f-bas' }, h('strong', null, 'Filtreler'), h('button', { type: 'button', class: 'f-kapat', 'aria-label': 'Filtreleri kapat', onclick: filtreKapat }, ik('kapat'))),
        h('div', { class: 'f-grup' }, h('h3', null, 'Kategori'),
          h('a', { href: '#/urunler', class: 'f-kat' + (!f.kat ? ' on' : ''), onclick: (e) => { e.preventDefault(); f.kat = ''; f.alt = ''; uygula(); } }, h('span', null, 'Tüm ürünler'), h('em', null, kU.length)),
          A.map((k) => [
            h('a', { href: katLink(k.ad), class: 'f-kat' + (f.kat === k.ad && !f.alt ? ' on' : '') + (f.kat === k.ad ? ' acik' : ''), onclick: (e) => { e.preventDefault(); f.kat = k.ad; f.alt = ''; uygula(); } }, h('span', null, k.ad), h('em', null, kSay.get(k.ad) || 0)),
            f.kat === k.ad && k.alt.length > 1 ? h('div', { class: 'f-alt' }, k.alt.map((a) => h('a', { href: katLink(k.ad, a.ad), class: f.alt === a.ad ? 'on' : '', onclick: (e) => { e.preventDefault(); f.alt = f.alt === a.ad ? '' : a.ad; uygula(); } }, h('span', null, a.ad), h('em', null, aSay.get(k.ad + '|' + a.ad) || 0)))) : null])),
        markalar.length > 1 ? h('div', { class: 'f-grup' }, h('h3', null, 'Marka'), markalar.map((m) => onay(m, f.marka.includes(m), (v) => { f.marka = v ? [...f.marka, m] : f.marka.filter((x) => x !== m); uygula(); }, mSay.get(m) || 0))) : null,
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
        h('div', { class: 'kart-marka' }, u.marka, u.alt ? h('span', null, ' · ' + u.alt) : null),
        h('h3', null, h('a', { href: link }, u.ad)),
        h('div', { class: 'kart-sec' }, tek ? (b.ad || b.sku) : u.varyantlar.slice(0, 4).map((v) => v.ad || v.sku).join(' · ') + (u.varyantlar.length > 4 ? ' …' : '')),
        h('div', { class: 'kart-f' }, h('small', null, tek ? 'Bayi fiyatınız' : 'Başlangıç fiyatı'),
          h('div', { class: 'kf-s' }, para(b.net_haric, 'fiyat'), h('span', { class: 'kdv' }, '+ KDV')),
          h('div', { class: 'kf-l' }, b.liste_haric > b.net_haric ? h('s', null, tl(b.liste_haric)) : null, isk ? h('span', null, isk) : null))),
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
            h('span', { class: 'sg lt-liste' }, h('s', null, tl(v.liste_haric))),
            h('span', { class: 'sg lt-net' }, para(v.net_haric), h('small', null, v.ozel ? 'Size özel' : v.kademeler.length ? v.kademeler.map((k) => k.min + '+: ' + fmt(haric(v, k.net))).join(' · ') : '+ KDV')),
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
      const v = V[sec], a = asAl.deger(), bh = birimHaric(v, a), ko = kademeOrani(v, a), sn = sonrakiKademe(v, a);
      [...chipK.children].forEach((c, i) => { c.classList.toggle('on', i === sec); c.setAttribute('aria-checked', String(i === sec)); });
      rc(secBilgi, h('span', null, 'Ürün kodu ', h('b', { class: 'kod' }, v.sku)), stokRozet(v));
      rc(fiyatK,
        h('small', { class: 'al-et' }, 'Sizin fiyatınız · birim, KDV hariç'),
        h('div', { class: 'al-f1' }, para(bh, 'fiyat buyuk'), h('span', { class: 'kdv' }, '+ KDV %' + v.kdv)),
        h('div', { class: 'al-f2' }, v.liste_haric > bh ? h('s', null, 'Liste ' + tl(v.liste_haric)) : null,
          v.ozel ? rozet('Size özel fiyat', 'yesil') : [v.bayi_iskonto ? rozet('%' + v.bayi_iskonto + ' bayi iskontosu', 'yesil') : null, ko ? rozet('+%' + ko + ' adet indirimi', 'yesil') : null]),
        h('small', { class: 'al-dahil' }, 'KDV dahil birim ' + tl(yuv(bh * (1 + v.kdv / 100)))));
      rc(alAlt,
        h('div', { class: 'al-tutar' }, h('span', null, a + ' adet' + (koliMetni(k, a) ? ' (' + koliMetni(k, a) + ')' : '')), h('strong', null, tl(yuv(bh * a)), h('small', null, ' + KDV'))),
        sn && !v.ozel ? h('div', { class: 'al-ipucu' }, ik('yuzde'), h('span', null, sn.min + ' adet ve üzerinde birim fiyat ', h('b', null, tl(haric(v, sn.net))), ' (%' + sn.iskonto + ' adet indirimi). ', h('button', { type: 'button', class: 'bag', onclick: () => { asAl.yaz(sn.min); } }, sn.min + ' adede çıkar'))) : null);
      alB.disabled = v.stok === 0; alB.querySelector('span').textContent = v.stok === 0 ? 'Stokta yok' : 'Sepete ekle';
      cubukGuncelle();
    }
    rc(chipK, V.map((v, i) => h('button', { type: 'button', role: 'radio', class: 'sec-c' + (v.stok === 0 ? ' yok' : ''), onclick: () => { sec = i; alCiz(); } },
      h('span', null, v.ad || 'Standart'), h('small', null, tl(v.net_haric)))));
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
        const d = m.as.deger(), bh = birimHaric(m.v, d || k.min);
        rc(m.birim, para(bh), h('small', null, 'KDV dahil ' + fmt(yuv(bh * (1 + m.v.kdv / 100)))), kademeOrani(m.v, d) > (m.v.kademe_iskonto || 0) ? rozet('+%' + kademeOrani(m.v, d), 'yesil kucuk') : null);
        rc(m.tutar, d ? para(yuv(bh * d)) : h('span', { class: 'ip' }, '—'));
        if (d) { n++; a += d; t += bh * d; }
      }
      rc(secimOzet, n ? [h('span', null, h('b', null, n + ' seçenek'), ' · ' + a + ' adet'), h('strong', null, tl(yuv(t)), h('small', null, ' + KDV'))] : h('span', { class: 'ip' }, 'Adet girin; birden çok seçeneği tek seferde sepete ekleyebilirsiniz.'));
      topluB.disabled = !n; cubukGuncelle();
    }
    for (const m of M) m.as = adetSecici(k, 0, { sifir: true, not: k.koli > 1, etiket: (m.v.ad || 'Standart') + ' adet', degisti: mtGuncelle, enter: () => { if (m.as.deger() > 0) topluEkle(); } });
    const matris = h('section', { class: 'blok matris', id: 'secenekler' },
      h('div', { class: 'blok-b' }, h('h2', null, 'Seçenekler ve fiyatlar'), h('span', { class: 'ip' }, 'Birim fiyatlar KDV hariçtir; adet indirimi girilen adede göre uygulanır.')),
      h('div', { class: 'mt', role: 'table', 'aria-label': 'Seçenekler ve fiyatlar' },
        h('div', { class: 'mt-s mt-bas', role: 'row' }, ['Seçenek', 'Ürün kodu', 'Liste fiyatı', 'Sizin fiyatınız', 'Stok', 'Adet', 'Tutar', ''].map((x, i) => h('span', { role: 'columnheader', class: [2, 3, 6].includes(i) ? 'sg' : null }, x))),
        M.map((m) => h('div', { class: 'mt-s' + (m.v.stok === 0 ? ' yok' : ''), role: 'row' },
          h('span', { class: 'mt-ad', role: 'cell' }, m.v.ad || 'Standart'), h('span', { class: 'mt-sku kod', role: 'cell' }, m.v.sku),
          h('span', { class: 'sg mt-liste', role: 'cell' }, h('s', null, tl(m.v.liste_haric))),
          h('span', { class: 'sg mt-net', role: 'cell' }, m.birim), h('span', { class: 'mt-stok', role: 'cell' }, stokRozet(m.v)),
          h('span', { class: 'mt-adet', role: 'cell' }, m.as.el), h('span', { class: 'sg', role: 'cell' }, m.tutar),
          h('span', { class: 'mt-e', role: 'cell' }, btn('Ekle', { c: 'koyu kucuk', disabled: m.v.stok === 0, onclick: () => { const a = m.as.deger() || k.min; sepeteEkle([{ sku: m.v.sku, adet: a }]); m.as.yaz(0); } }))))),
      h('div', { class: 'mt-alt' }, secimOzet, topluB));
    mtGuncelle();

    // --- adet indirimi tablosu ---
    const kadV = V.filter((v) => v.kademeler.length);
    const kademeT = kadV.length ? h('section', { class: 'blok' },
      h('div', { class: 'blok-b' }, h('h2', null, 'Adet arttıkça fiyat'), h('span', { class: 'ip' }, 'Birim fiyat, KDV hariç')),
      h('div', { class: 'tablo-k' }, h('table', { class: 'tablo kademe-t' },
        h('thead', null, h('tr', null, h('th', null, 'Seçenek'), h('th', { class: 'sg' }, k.min + '+ adet'), k.kademe.map((x) => h('th', { class: 'sg' }, x.min + '+ adet', h('small', null, '%' + x.iskonto + ' ek indirim'))))),
        h('tbody', null, kadV.map((v) => h('tr', null, h('td', null, h('strong', null, v.ad || 'Standart'), h('small', { class: 'kod' }, v.sku)), h('td', { class: 'sg' }, tl(v.net_haric)),
          k.kademe.map((x) => { const y = v.kademeler.find((z) => z.min === x.min); return h('td', { class: 'sg yesil-m' }, y ? tl(haric(v, y.net)) : '—'); })))))),
      k.koli > 1 ? h('p', { class: 'ip' }, 'Koli içi ' + k.koli + ' adet: ' + k.kademe.map((x) => x.min % k.koli === 0 ? x.min + ' adet = ' + x.min / k.koli + ' koli' : null).filter(Boolean).join(', ') + '.') : null) : null;

    // --- açıklama ---
    const ac = aciklamaBlok(u);
    const ilgili = U.filter((x) => x.id !== u.id && x.alt && x.alt === u.alt).concat(U.filter((x) => x.id !== u.id && x.kategori === u.kategori && x.alt !== u.alt)).slice(0, 8);

    // --- mobil sabit çubuk ---
    const cubuk = h('div', { class: 'mob-cubuk' });
    function cubukGuncelle() {
      if (!hazir) return;
      const S = secimler();
      if (S.length) { const t = S.reduce((s, x) => s + birimHaric(x.m.v, x.adet) * x.adet, 0); rc(cubuk, h('div', { class: 'mc-m' }, h('small', null, S.length + ' seçenek · ' + S.reduce((s, x) => s + x.adet, 0) + ' adet'), h('strong', null, tl(yuv(t)), h('small', null, ' + KDV'))), btn('Sepete ekle', { c: 'ana-b', ik: 'sepet', onclick: topluEkle })); }
      else { const v = V[sec], a = asAl.deger(); rc(cubuk, h('div', { class: 'mc-m' }, h('small', null, (v.ad || 'Standart') + ' · ' + a + ' adet'), h('strong', null, tl(yuv(birimHaric(v, a) * a)), h('small', null, ' + KDV'))), btn(v.stok === 0 ? 'Stokta yok' : 'Sepete ekle', { c: 'ana-b', ik: 'sepet', disabled: v.stok === 0, onclick: alEkle })); }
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
      const t = D.reduce((s, r) => s + birimHaric(r.x.v, r.as.deger()) * r.as.deger(), 0);
      rc(ozet, h('div', null, h('small', null, 'Eklenecek'), h('strong', null, D.length + ' kalem · ' + D.reduce((s, r) => s + r.as.deger(), 0) + ' adet')),
        h('div', null, h('small', null, 'Tahmini tutar (KDV hariç)'), h('strong', null, tl(yuv(t)))),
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
      const fiyatCiz = () => { if (!r.x) { rc(birimH); rc(tutarH); return; } const a = r.as.deger(), b = birimHaric(r.x.v, a); rc(birimH, para(b)); rc(tutarH, para(yuv(b * a))); ozetCiz(); };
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
          h('span', { class: 'kod' }, x.v.sku), h('span', null, x.u.ad + (x.v.ad ? ' · ' + x.v.ad : '')), h('b', null, tl(x.v.net_haric)))) : h('div', { class: 'hs-o-yok' }, 'Eşleşen ürün yok'));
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
          h('div', { class: 'hs-s hs-bas', 'aria-hidden': 'true' }, h('span', null, '#'), h('span', null, 'Ürün kodu'), h('span', null, 'Ürün'), h('span', null, 'Adet'), h('span', { class: 'sg' }, 'Birim (KDV hariç)'), h('span', { class: 'sg' }, 'Tutar'), h('span')),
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
  let sepetDurum = { yontem: null, adres: null, not: '' };
  async function sepet(o = {}) {
    if (!o.yenile) sayfa('sepet', [yolGoster('Sepet'), iskelet(2)]);
    await katalogAl();
    const L = sepetAl();
    if (!L.length) return sayfa('sepet', [yolGoster('Sepet'), baslik('Sepet'), h('section', { class: 'blok' }, bos('Sepetiniz boş', 'Ürün kataloğundan ya da ürün koduyla hızlı sipariş ekranından ürün ekleyebilirsiniz.', btn('Ürün kataloğu', { c: 'ana-b', href: '#/urunler' }), btn('Hızlı sipariş', { ik: 'simsek', href: '#/hizli' })))], { baslik: 'Sepet' });
    let S; try { S = await api('/sepet', { satirlar: L }); } catch (e) { if (e.message === 'oturum') return; throw e; }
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
          h('div', { class: 'sp-b' }, h('span', null, para(k.net_haric), ' birim'), k.liste_haric > k.net_haric ? h('s', null, tl(k.liste_haric)) : null,
            h('span', { class: 'sp-isk' }, k.ozel ? 'Size özel fiyat' : ['%' + k.bayi_iskonto + ' bayi', k.kademe_iskonto ? '%' + k.kademe_iskonto + ' adet indirimi' : null].filter(Boolean).join(' + '))),
          k.hata ? h('div', { class: 'not k kucuk' }, ik('uyari'), k.hata) : null,
          k.sonraki ? h('div', { class: 'sp-ipucu' }, ik('yuzde'), h('span', null, h('b', null, (k.sonraki.min - k.adet) + ' adet'), ' daha ekleyin, ', h('b', null, '%' + k.sonraki.iskonto), ' adet indirimi uygulansın.'), h('button', { type: 'button', class: 'bag', onclick: () => { as.yaz(k.sonraki.min); } }, k.sonraki.min + ' adede çıkar')) : null),
        h('div', { class: 'sp-adet' }, as.el),
        h('div', { class: 'sp-t' }, para(k.tutar_haric), h('small', null, '+ KDV')),
        h('button', { type: 'button', class: 'btn sade ikon sp-sil', 'aria-label': 'Sepetten çıkar: ' + k.ad, onclick: () => degistir(k.sku, 0) }, ik('cop')));
    });
    const ICON = { cari: 'defter', havale: 'banka', kart: 'kart' };
    const yonK = h('div', { class: 'yon-l', role: 'radiogroup', 'aria-label': 'Ödeme yöntemi' });
    const yonCiz = () => rc(yonK, S.yontemler.map((y) => h('label', { class: 'yon' + (y.id === sepetDurum.yontem ? ' on' : '') + (y.acik ? '' : ' kapali') },
      h('input', { type: 'radio', name: 'yon', value: y.id, checked: y.id === sepetDurum.yontem, disabled: !y.acik, onchange: () => { sepetDurum.yontem = y.id; yonCiz(); onayCiz(); } }),
      h('span', { class: 'yon-i' }, ik(ICON[y.id] || 'kart')), h('span', { class: 'yon-m' }, h('strong', null, y.ad), h('small', null, y.not)), h('span', { class: 'yon-r', 'aria-hidden': 'true' }))));
    yonCiz();
    const adrK = h('div', { class: 'adr-l', role: 'radiogroup', 'aria-label': 'Teslimat adresi' });
    const adrCiz = () => rc(adrK, adresler.length ? adresler.map((a) => h('label', { class: 'adr' + (a.id === sepetDurum.adres ? ' on' : '') },
      h('input', { type: 'radio', name: 'adr', checked: a.id === sepetDurum.adres, onchange: () => { sepetDurum.adres = a.id; adrCiz(); } }),
      h('span', null, h('strong', null, a.baslik || 'Adres'), h('small', null, [a.ad, a.adres, [a.ilce, a.il].filter(Boolean).join(' / '), a.tel].filter(Boolean).join(' · '))))) : h('div', { class: 'not s' }, ik('bilgi'), h('span', null, 'Kayıtlı teslimat adresiniz yok. ', h('a', { href: '#/hesap?s=adres' }, 'Adres ekleyin'), ' ya da adresi sipariş notuna yazın.')),
      adresler.length ? h('a', { class: 'bag kucuk', href: '#/hesap?s=adres' }, 'Adresleri düzenle') : null);
    adrCiz();
    const notA = h('textarea', { rows: 3, maxLength: 600, placeholder: 'Teslimat ya da sipariş ile ilgili notunuz (isteğe bağlı)', value: sepetDurum.not, 'aria-label': 'Sipariş notu', oninput: (e) => (sepetDurum.not = e.target.value) });
    const onay = btn('Siparişi onayla', { c: 'ana-b buyuk genis' });
    const genelHata = S.hatalar.filter((x) => !x.sku || !S.kalemler.some((k) => k.sku === x.sku));
    const onayCiz = () => { onay.disabled = S.hatalar.length > 0 || !sepetDurum.yontem; onay.querySelector('span').textContent = sepetDurum.yontem ? 'Siparişi onayla · ' + tl(S.genel) : 'Ödeme yöntemi seçin'; };
    onayCiz();
    onay.addEventListener('click', () => bekle(onay, async () => {
      rc(msj);
      try {
        const d = await api('/siparis', { satirlar: L, yontem: sepetDurum.yontem, adres: sepetDurum.adres, not: notA.value, beklenen: S.genel });
        localStorage.removeItem(sk()); sepetDurum = { yontem: null, adres: null, not: '' }; sayac(); await benYenile(); kabukGuncelle();
        location.hash = '#/siparis/' + d.id + '?yeni=1';
      } catch (e) {
        if (e.message === 'oturum') return;
        if (e.s === 409 || (e.d && e.d.yeniden)) return sepet({ yenile: true, not: h('div', { class: 'not s' }, ik('bilgi'), h('span', null, h('strong', null, 'Fiyatlar güncellendi. '), 'Sepetiniz güncel fiyatlarla yeniden hesaplandı; tutarları kontrol edip siparişi yeniden onaylayın.')) });
        rc(msj, h('div', { class: 'not k' }, ik('uyari'), h('div', null, e.message, e.d && e.d.hatalar && e.d.hatalar.length > 1 ? h('ul', null, e.d.hatalar.map((x) => h('li', null, (x.sku ? x.sku + ': ' : '') + x.hata))) : null)));
      }
    }));
    const minT = +AYAR.min_siparis || 0;
    const ozetK = h('section', { class: 'blok sp-ozet', id: 'ozet' },
      h('h2', null, 'Sipariş özeti'),
      h('dl', { class: 'top-dl' },
        h('dt', null, 'Liste fiyatı toplamı'), h('dd', null, h('s', null, tl(S.liste))),
        h('dt', null, 'Toplam iskonto'), h('dd', { class: 'yesil-m' }, '− ' + tl(S.iskonto)),
        h('dt', { class: 'ara' }, 'Ara toplam (KDV hariç)'), h('dd', { class: 'ara' }, tl(S.ara)),
        h('dt', null, 'KDV'), h('dd', null, tl(S.kdv)),
        h('dt', null, 'Kargo'), h('dd', null, S.kargo ? tl(S.kargo) : 'Ücretsiz'),
        h('dt', { class: 'genel' }, 'Genel toplam'), h('dd', { class: 'genel' }, tl(S.genel))),
      minT > 0 && S.genel < minT ? h('div', { class: 'not s kucuk' }, ik('bilgi'), 'En az sipariş tutarı ' + tl(minT) + ' (KDV dahil). ' + tl(minT - S.genel) + ' daha eklemeniz gerekiyor.') : null,
      AYAR.kargo && +AYAR.kargo.esik > 0 && S.kargo ? h('p', { class: 'ip' }, tl(AYAR.kargo.esik) + ' ve üzeri siparişlerde kargo ücretsizdir.') : null);
    const odemeK = h('section', { class: 'blok', id: 'odeme' }, h('h2', null, 'Ödeme yöntemi'), yonK);
    sayfa('sepet', [
      yolGoster('Sepet'),
      baslik('Sepet', S.kalemler.length + ' kalem · ' + S.adet + ' adet', btn('Sepeti boşalt', { c: 'sade', ik: 'cop', onclick: (e) => { const b = e.currentTarget; if (b.dataset.o) { sepetYaz([]); sepet(); return; } b.dataset.o = 1; b.querySelector('span').textContent = 'Emin misiniz? Tekrar tıklayın'; b.classList.add('tehlike'); setTimeout(() => { if (b.isConnected) { delete b.dataset.o; b.querySelector('span').textContent = 'Sepeti boşalt'; b.classList.remove('tehlike'); } }, 3500); } }), btn('Alışverişe devam', { href: '#/urunler' })),
      o.not ? msj : null,
      h('div', { class: 'sp-yer' },
        h('div', { class: 'sp-sol' },
          h('section', { class: 'blok sp-liste' }, h('div', { class: 'sp-s sp-bas', 'aria-hidden': 'true' }, h('span'), h('span', null, 'Ürün'), h('span', null, 'Adet'), h('span', { class: 'sg' }, 'Tutar (KDV hariç)'), h('span')), satirlar,
            genelHata.length ? h('div', { class: 'sp-gh' }, genelHata.map((x) => h('div', { class: 'not k kucuk' }, ik('uyari'), (x.sku ? x.sku + ': ' : '') + x.hata))) : null),
          odemeK,
          h('section', { class: 'blok' }, h('h2', null, 'Teslimat adresi'), adrK),
          h('section', { class: 'blok' }, h('h2', null, 'Sipariş notu'), notA)),
        h('aside', { class: 'sp-sag' }, ozetK, h('div', { class: 'sp-onay' }, o.not ? null : msj, onay, h('p', { class: 'ip' }, 'Siparişi onayladığınızda tutar sunucuda yeniden hesaplanır; fiyat değişmişse onayınız tekrar istenir.')))),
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
  async function siparisDetay(id, q) {
    sayfa('siparisler', [yolGoster(['Siparişlerim', '#/siparisler'], '…'), iskelet(2)]);
    const [d] = await Promise.all([api('/siparis/' + id), katalogAl().catch(() => null)]);
    const x = d.siparis, yeni = /yeni=1/.test(q || ''), hv = (d.havale && d.havale.hesaplar) || [];
    // zaman çizelgesi
    const ikinci = x.yontem === 'cari' ? 'Onay' : 'Ödeme';
    const adim = { odeme_bekliyor: 1, onay_bekliyor: 1, hazirlaniyor: 2, kargoda: 3, teslim: 5 }[x.durum] ?? 0;
    const adimlar = ['Sipariş alındı', ikinci, 'Hazırlanıyor', 'Kargoda', 'Teslim edildi'];
    const cizelge = x.durum === 'iptal' ? h('div', { class: 'not k' }, ik('uyari'), h('span', null, h('strong', null, 'Bu sipariş iptal edildi. '), 'Açık hesapla verildiyse tutarı cari hesabınızdan düşülmüştür.'))
      : h('ol', { class: 'cizelge' }, adimlar.map((a, i) => h('li', { class: i < adim ? 'bitti' : i === adim ? 'simdi' : '' }, h('span', { class: 'cz-n' }, i < adim ? ik('tik') : String(i + 1)), h('span', { class: 'cz-m' }, i === 1 && adim === 1 ? (x.durum === 'odeme_bekliyor' ? 'Ödeme bekleniyor' : 'Onay bekleniyor') : a))));
    const satirlar = x.kalemler.map((k) => h('tr', null,
      h('td', null, h('div', { class: 'sd-u' }, h('span', { class: 'sd-g' }, resim(k.img, '', 180)), h('div', null, SKU.has(k.sku) ? h('a', { class: 'kalin', href: '#/urun/' + encodeURIComponent(k.slug) }, k.ad) : h('strong', null, k.ad), h('small', null, (k.varyant || 'Standart') + ' · ', h('span', { class: 'kod' }, k.sku))))),
      h('td', { class: 'sg', 'data-et': 'Adet' }, k.adet), h('td', { class: 'sg', 'data-et': 'Birim' }, tl(k.net_haric)),
      h('td', { class: 'sg ip', 'data-et': 'İskonto' }, k.ozel ? 'Özel fiyat' : '%' + k.bayi_iskonto + (k.kademe_iskonto ? ' + %' + k.kademe_iskonto : '')), h('td', { class: 'sg kalin', 'data-et': 'Tutar' }, tl(k.tutar_haric))));
    sayfa('siparisler', [
      yolGoster(['Siparişlerim', '#/siparisler'], x.no),
      h('div', { class: 'yazdir-bas' }, h('strong', null, AYAR.firma || 'HasTürk Gübre'), h('span', null, 'Sipariş özeti · ' + BEN.firma)),
      baslik('Sipariş ' + x.no, tarih(x.t, 1) + ' · ' + x.yontem_ad, durumRozet(x), btn('Tekrar sipariş ver', { ik: 'tekrar', onclick: () => tekrarSiparis(x) }), btn('Yazdır', { c: 'sade', ik: 'yazdir', onclick: () => print() })),
      yeni ? h('div', { class: 'tebrik' }, h('span', { class: 'tb-i' }, ik('tik')), h('div', null, h('strong', null, 'Siparişiniz alındı'), h('p', null, 'Sipariş numaranız ' + x.no + '. ' + (x.durum === 'odeme_bekliyor' ? (x.yontem === 'havale' ? 'Aşağıdaki hesap bilgileriyle ödemenizi yapın; ödemeniz hesabımıza geçince siparişiniz onaylanıp hazırlanır.' : 'Kartla ödeme linkiniz size iletilecek; ödeme alınınca siparişiniz onaylanır.') : x.durum === 'onay_bekliyor' ? 'Siparişiniz onaylandığında hazırlanmaya başlanacak.' : 'Siparişiniz hazırlanıyor.')))) : null,
      h('section', { class: 'blok' }, cizelge),
      x.durum === 'odeme_bekliyor' && x.yontem === 'havale' ? h('section', { class: 'blok havale' }, h('h2', null, ik('banka'), 'Havale / EFT bilgileri'),
        hv.length ? h('div', { class: 'iban-l' }, hv.map((b) => h('div', { class: 'iban' }, h('strong', null, b.banka), h('span', null, b.alici), h('span', { class: 'kod' }, b.iban),
          btn('IBAN kopyala', { c: 'kucuk', onclick: (e) => { const b2 = e.currentTarget; if (navigator.clipboard) navigator.clipboard.writeText(String(b.iban).replace(/\s/g, '')).then(() => { b2.querySelector('span').textContent = 'Kopyalandı'; }).catch(() => 0); } })))) : h('p', { class: 'ip' }, 'Banka hesap bilgilerimiz size ayrıca iletilecek.'),
        h('p', { class: 'ip' }, 'Açıklama alanına sipariş numaranızı (' + x.no + ') yazın. Ödenecek tutar: ', h('b', null, tl(x.toplam.genel)))) : null,
      x.durum === 'odeme_bekliyor' && x.yontem === 'kart' ? h('div', { class: 'not s' }, ik('kart'), 'Kartla ödeme linkiniz cep telefonunuza ya da e-postanıza gönderilecek. Ödeme alınınca sipariş onaylanır.') : null,
      h('div', { class: 'sd-yer' },
        h('section', { class: 'blok sik' }, h('div', { class: 'blok-b ic-b' }, h('h2', null, 'Ürünler'), h('span', { class: 'ip' }, x.kalemler.length + ' kalem · ' + x.toplam.adet + ' adet')),
          h('div', { class: 'tablo-k' }, h('table', { class: 'tablo sd-t' }, h('thead', null, h('tr', null, h('th', null, 'Ürün'), h('th', { class: 'sg' }, 'Adet'), h('th', { class: 'sg' }, 'Birim (KDV hariç)'), h('th', { class: 'sg' }, 'İskonto'), h('th', { class: 'sg' }, 'Tutar (KDV hariç)'))), h('tbody', null, satirlar)))),
        h('aside', { class: 'sd-yan' },
          h('section', { class: 'blok' }, h('h2', null, 'Tutar'), h('dl', { class: 'top-dl' },
            h('dt', null, 'Liste fiyatı toplamı'), h('dd', null, h('s', null, tl(x.toplam.liste))), h('dt', null, 'İskonto'), h('dd', { class: 'yesil-m' }, '− ' + tl(x.toplam.iskonto)),
            h('dt', { class: 'ara' }, 'Ara toplam (KDV hariç)'), h('dd', { class: 'ara' }, tl(x.toplam.ara)), h('dt', null, 'KDV'), h('dd', null, tl(x.toplam.kdv)), h('dt', null, 'Kargo'), h('dd', null, x.toplam.kargo ? tl(x.toplam.kargo) : 'Ücretsiz'),
            h('dt', { class: 'genel' }, 'Genel toplam'), h('dd', { class: 'genel' }, tl(x.toplam.genel))),
            x.vade ? h('p', { class: 'sd-vade' }, ik('saat'), 'Vade tarihi: ', h('b', null, tarih(x.vade))) : null),
          x.kargo && (x.kargo.firma || x.kargo.takip) ? h('section', { class: 'blok' }, h('h2', null, ik('kamyon'), 'Kargo'), h('p', null, x.kargo.firma || ''), x.kargo.takip ? h('p', { class: 'kod' }, 'Takip no: ' + x.kargo.takip) : null) : null,
          x.adres ? h('section', { class: 'blok' }, h('h2', null, ik('konum'), 'Teslimat adresi'), h('address', { class: 'adres-m' }, [x.adres.baslik, x.adres.ad, x.adres.adres, [x.adres.ilce, x.adres.il].filter(Boolean).join(' / '), x.adres.tel].filter(Boolean).map((s) => h('span', null, s)))) : null,
          x.not ? h('section', { class: 'blok' }, h('h2', null, 'Sipariş notu'), h('p', { class: 'on-satir' }, x.not)) : null,
          h('section', { class: 'blok' }, h('h2', null, 'Sipariş geçmişi'), h('ul', { class: 'gecmis' }, x.gecmis.slice().reverse().map((g) => h('li', null, h('strong', null, g.olay), h('small', null, tarih(g.t, 1)))))))),
    ], { baslik: 'Sipariş ' + x.no });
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
      h('div', { class: 'oz-izgara' }, kartlar),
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
  function hesap(q) {
    const s = new URLSearchParams(q || '').get('s') || 'firma', H = BEN.hesap || {}, c = BEN.cari || {};
    const sekme = h('nav', { class: 'hesap-sekme', 'aria-label': 'Hesap bölümleri' }, [['firma', 'kul', 'Firma bilgileri'], ['adres', 'konum', 'Teslimat adresleri'], ['sifre', 'kilit', 'Şifre değiştir']]
      .map(([k, i, m]) => h('a', { href: '#/hesap' + (k === 'firma' ? '' : '?s=' + k), class: s === k ? 'on' : '' }, ik(i), m)), h('button', { type: 'button', class: 'hs-cikis', onclick: cikis }, ik('cikis'), 'Çıkış yap'));
    let ic;
    if (s === 'adres') ic = adresBolum();
    else if (s === 'sifre') ic = sifreBolum();
    else {
      const dl = (L) => h('dl', { class: 'bilgi-dl' }, L.filter(([, v]) => v !== false).map(([a, b]) => [h('dt', null, a), h('dd', null, b || '—')]));
      ic = [h('section', { class: 'blok' }, h('h2', null, 'Firma bilgileri'), dl([['Firma unvanı', BEN.firma], ['Yetkili', BEN.yetkili], ['E-posta', BEN.eposta], ['Telefon', BEN.tel], ['Vergi dairesi', BEN.vergi_dairesi], ['Vergi numarası', BEN.vergi_no], ['İl / ilçe', [BEN.il, BEN.ilce].filter(Boolean).join(' / ')]]),
        h('p', { class: 'ip' }, 'Firma bilgilerinizde değişiklik için bizimle iletişime geçin' + (AYAR.telefon ? ': ' + AYAR.telefon : '') + (AYAR.eposta ? ' · ' + AYAR.eposta : '') + '.')),
      h('section', { class: 'blok' }, h('h2', null, 'Ticari koşullar'), dl([['Hesap türü', H.ad], ['Vade', H.tip === 'pesin' ? false : H.vade_gun ? H.vade_gun + ' gün' : 'Vadesiz'], ['Kullanılabilir limit', limitVar() ? tl(c.kullanilabilir) : false],
        ['Genel iskonto', '%' + (BEN.iskonto || 0)], ['Markaya özel iskonto', iskontoMetni() || false]]), h('p', { class: 'ip' }, 'Ürün fiyatlarınız bu koşullara göre hesaplanır; adet indirimleri ürün sayfalarında gösterilir.'))];
    }
    sayfa('hesap', [yolGoster('Hesabım'), baslik('Hesabım', BEN.firma), h('div', { class: 'hesap-yer' }, sekme, h('div', { class: 'hesap-ic' }, ic))], { baslik: 'Hesabım' });
  }
  function adresBolum() {
    const A = (BEN.adresler || []).map((a) => ({ ...a }));
    const k = h('section', { class: 'blok' });
    const kaydet = async (b) => { const d = await api('/adres', { adresler: A }); BEN.adresler = d.adresler; A.splice(0, A.length, ...d.adresler.map((a) => ({ ...a }))); bildir('Adresleriniz kaydedildi', 'y'); };
    function ciz(duzen) {
      rc(k, h('div', { class: 'blok-b' }, h('h2', null, 'Teslimat adresleri'), duzen == null ? btn('Yeni adres', { ik: 'arti', c: 'kucuk', onclick: () => { A.push({ id: '', baslik: '', ad: BEN.yetkili || '', tel: BEN.tel || '', il: BEN.il || '', ilce: BEN.ilce || '', adres: '' }); ciz(A.length - 1); } }) : null),
        A.length ? h('div', { class: 'adres-izgara' }, A.map((a, i) => i === duzen ? adresForm(a, i) : adresKart(a, i, duzen != null))) : bos('Kayıtlı adresiniz yok', 'Siparişlerinizin teslim edileceği adresi ekleyin.'),
        h('p', { class: 'ip' }, 'Sepette siparişin teslim edileceği adresi bu listeden seçersiniz.'));
    }
    function adresKart(a, i, kilitli) {
      const sil = h('button', { type: 'button', class: 'btn sade kucuk', disabled: kilitli }, ik('cop'), h('span', null, 'Sil'));
      sil.onclick = () => {
        if (!sil.dataset.o) { sil.dataset.o = 1; sil.classList.add('tehlike'); sil.querySelector('span').textContent = 'Silinsin mi?'; setTimeout(() => { if (sil.isConnected) { delete sil.dataset.o; sil.classList.remove('tehlike'); sil.querySelector('span').textContent = 'Sil'; } }, 3500); return; }
        bekle(sil, async () => { const yedek = A.slice(); A.splice(i, 1); try { await kaydet(); ciz(); } catch (e) { A.splice(0, A.length, ...yedek); bildir(e.message, 'k'); } });
      };
      return h('div', { class: 'adres-k' }, h('div', { class: 'ak-b' }, ik('konum'), h('strong', null, a.baslik || 'Adres ' + (i + 1)), i === 0 ? rozet('Varsayılan', 'gri') : null),
        h('address', { class: 'adres-m' }, [a.ad, a.adres, [a.ilce, a.il].filter(Boolean).join(' / '), a.tel].filter(Boolean).map((s) => h('span', null, s))),
        h('div', { class: 'ak-e' }, btn('Düzenle', { c: 'kucuk', ik: 'duzenle', disabled: kilitli, onclick: () => ciz(i) }), sil, i > 0 ? btn('Varsayılan yap', { c: 'sade kucuk', disabled: kilitli, onclick: async (e) => { const b = e.currentTarget; const y = A.slice(); A.unshift(A.splice(i, 1)[0]); try { await bekle(b, kaydet); ciz(); } catch (x) { A.splice(0, A.length, ...y); bildir(x.message, 'k'); } } }) : null));
    }
    function adresForm(a, i) {
      const F = {}, msj = h('div', { role: 'alert' });
      const al = (key, et, o = {}) => h('div', { class: 'alan' + (o.genis ? ' genis' : '') }, h('label', { for: 'a_' + key }, et), F[key] = h(o.ta ? 'textarea' : 'input', { id: 'a_' + key, type: o.ta ? null : o.tip || 'text', rows: o.ta ? 3 : null, value: a[key] || '', maxLength: o.max || 100, autocomplete: o.ac || null, placeholder: o.ph || null }));
      const kB = btn('Adresi kaydet', { c: 'ana-b', type: 'submit' });
      const f = h('form', { class: 'adres-form', onsubmit: async (e) => {
        e.preventDefault(); rc(msj);
        const y = { ...a }; for (const key in F) a[key] = F[key].value.trim();
        if (!a.adres) { rc(msj, h('div', { class: 'not k kucuk' }, ik('uyari'), 'Açık adres gerekli.')); return; }
        try { await bekle(kB, kaydet); ciz(); } catch (x) { Object.assign(a, y); rc(msj, h('div', { class: 'not k kucuk' }, ik('uyari'), x.message)); }
      } },
        h('h3', null, a.id ? 'Adresi düzenle' : 'Yeni adres'),
        h('div', { class: 'form-izgara' }, al('baslik', 'Adres adı', { ph: 'Ör. Depo, Mağaza', max: 60 }), al('ad', 'Teslim alacak kişi', { ac: 'name' }), al('tel', 'Telefon', { tip: 'tel', ac: 'tel', max: 20 }), al('il', 'İl', { max: 40, ac: 'address-level1' }), al('ilce', 'İlçe', { max: 60, ac: 'address-level2' }), al('adres', 'Açık adres', { ta: 1, genis: 1, max: 400, ac: 'street-address' })),
        msj, h('div', { class: 'satir-e' }, kB, btn('Vazgeç', { c: 'sade', onclick: () => { if (!a.id && !a.adres) A.splice(i, 1); ciz(); } })));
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
      else if (r[0] === 'hesap') hesap(q);
      else await anaSayfa();
    } catch (e) {
      if (e.message !== 'oturum' && no === yolNo) sayfa('', h('section', { class: 'blok hata-d' }, h('div', { class: 'bos-ik k' }, ik('uyari')), h('strong', null, 'Sayfa açılamadı'), h('p', null, e.message), h('div', { class: 'bos-e' }, btn('Tekrar dene', { c: 'ana-b', ik: 'tekrar', onclick: yol }), btn('Ana sayfa', { href: '#/' }))));
    } finally { if (no === yolNo && K.ilerleme) K.ilerleme.classList.remove('on'); }
  }
  window.addEventListener('hashchange', () => { document.querySelectorAll('.acilir:not([hidden])').forEach(acilirKapat); document.body.classList.remove('kilit'); yol(); });
  window.addEventListener('storage', (e) => { if (e.key === sk()) sayac(); });
  (async () => { try { await benYenile(); katalogAl().catch(() => 0); } catch (e) { BEN = null; } yol(); })();
})();
