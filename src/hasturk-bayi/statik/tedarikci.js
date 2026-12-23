// HasTürk Bayi — tedarikçi portalı (dropshipping). Tedarikçi yalnız kendisine düşen alt siparişleri, gönderim adresini ve alış tutarlarını görür.
// Kurallar: tüm değişken metinler textContent ile basılır (h() yardımcısı); innerHTML yalnız sabit ikon çizimlerinde kullanılır.
(function () {
  'use strict';
  const $app = document.getElementById('app');
  let CSRF = '', BEN = null, AYAR = {}, OZET = null;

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
    ev: '<path d="m3 11 9-7 9 7"/><path d="M5 10v10h14V10"/>',
    kutu: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
    kul: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
    cikis: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H4"/>',
    ara: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    sag: '<path d="m9 6 6 6-6 6"/>', sol: '<path d="m15 6-6 6 6 6"/>', kapat: '<path d="M6 6l12 12M18 6 6 18"/>', tik: '<path d="m5 12 5 5 9-10"/>',
    kamyon: '<path d="M3 6h11v10H3zM14 9h4l3 3v4h-7"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>',
    saat: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    uyari: '<path d="M12 4 2.8 19.5h18.4z"/><path d="M12 10v4.5M12 17.2v.3"/>',
    bilgi: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.8v.3"/>',
    konum: '<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
    kilit: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
    goz: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
    etiket: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.3"/>',
    telefon: '<path d="M5 4h3.5l1.5 4.5-2.2 1.3a11 11 0 0 0 6.4 6.4l1.3-2.2L20 15.5V19a1.5 1.5 0 0 1-1.6 1.5C10.5 20 4 13.5 3.5 5.6A1.5 1.5 0 0 1 5 4z"/>',
    posta: '<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="m3.5 7 8.5 6 8.5-6"/>',
    belge: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/>',
    defter: '<path d="M6 3h11a2 2 0 0 1 2 2v16l-3-2-3 2-3-2-3 2V5a2 2 0 0 1 2-2z"/><path d="M9 8h7M9 12h7M9 16h4"/>',
    yazdir: '<path d="M7 9V3h10v6M7 18H5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M7 14h10v7H7z"/>',
    kopya: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
    indir: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
    not: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
    para: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6.5 9.5v5M17.5 9.5v5"/>',
    tekrar: '<path d="M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5"/>',
  };
  const ik = (n, c) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'i' + (c ? ' ' + c : '')); s.setAttribute('aria-hidden', 'true'); s.innerHTML = IK[n] || ''; return s; };
  function desen() {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('class', 'gm-desen'); s.setAttribute('viewBox', '0 0 600 600'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('preserveAspectRatio', 'xMidYMid slice');
    s.innerHTML = '<g fill="none" stroke="currentColor" stroke-width="1">' + Array.from({ length: 16 }, (_, i) => '<path d="M-20 ' + (60 + i * 36) + ' C 140 ' + (20 + i * 36) + ', 320 ' + (120 + i * 36) + ', 620 ' + (40 + i * 36) + '"/>').join('') + '</g>';
    return s;
  }

  const fmt = (n) => (+n || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const tl = (n) => fmt(n) + ' TL';
  const para = (n, cls) => h('span', { class: 'para' + (cls ? ' ' + cls : '') }, fmt(n), h('span', { class: 'pb' }, ' TL'));
  const yuv = (n) => Math.round((+n || 0) * 100) / 100;
  const TZ = { timeZone: 'Europe/Istanbul' };
  const tarih = (t, saat) => t ? new Date(t).toLocaleString('tr-TR', { ...TZ, day: '2-digit', month: '2-digit', year: 'numeric', ...(saat ? { hour: '2-digit', minute: '2-digit' } : {}) }) : '—';

  function bildir(m, tur) {
    document.querySelectorAll('.bildirim').forEach((x) => x.remove());
    const e = h('div', { class: 'bildirim' + (tur ? ' ' + tur : ''), role: tur === 'k' ? 'alert' : 'status' },
      ik(tur === 'k' ? 'uyari' : 'tik'), h('div', { class: 'bil-m' }, m),
      h('button', { type: 'button', class: 'bil-x', 'aria-label': 'Kapat', onclick: () => e.remove() }, ik('kapat')));
    document.body.append(e); setTimeout(() => e.remove(), 3600);
  }
  async function api(yol, govde) {
    let r;
    try { r = await fetch('/api/t' + yol, { method: govde ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', 'X-CSRF': CSRF }, body: govde ? JSON.stringify(govde) : undefined, credentials: 'same-origin' }); }
    catch (e) { throw new Error('Sunucuya ulaşılamadı. İnternet bağlantınızı kontrol edin.'); }
    const d = await r.json().catch(() => ({ hata: 'Sunucudan beklenmeyen yanıt geldi.' }));
    if (r.status === 401 && yol !== '/giris') { BEN = null; girisSayfa(); throw new Error('oturum'); }
    if (!r.ok) { const e = new Error(d.hata || 'İşlem yapılamadı.'); e.s = r.status; throw e; }
    return d;
  }
  async function bekle(b, is) { if (b.disabled) return; b.disabled = true; b.classList.add('bekle'); try { return await is(); } finally { b.disabled = false; b.classList.remove('bekle'); } }
  const btn = (et, o = {}) => h(o.href ? 'a' : 'button', { class: 'btn' + (o.c ? ' ' + o.c : ''), type: o.href ? null : (o.type || 'button'), href: o.href || null, onclick: o.onclick || null, disabled: o.disabled || null, 'aria-label': o.aria || null, title: o.title || null, download: o.indir ? '' : null }, o.ik ? ik(o.ik) : null, et != null ? h('span', null, et) : null);
  const rozet = (m, c, i) => h('span', { class: 'rozet' + (c ? ' ' + c : '') }, i ? ik(i) : null, m);
  const iskelet = (n = 4) => h('div', { class: 'iskelet-izgara' }, Array.from({ length: n }, () => h('div', { class: 'iskelet' })));
  const hataKutu = (m, yeniden) => h('div', { class: 'not k' }, ik('uyari'), h('span', null, m), yeniden ? btn('Yeniden dene', { c: 'kucuk', onclick: yeniden }) : null);

  const DURUM = { yeni: 'Yeni', hazirlaniyor: 'Hazırlanıyor', kargoda: 'Kargoda', teslim: 'Teslim edildi', sorun: 'Sorun bildirildi', iptal: 'İptal' };
  const RENK = { yeni: 'mavi', hazirlaniyor: 'sari', kargoda: 'mavi', teslim: 'yesil', sorun: 'kirmizi', iptal: 'gri' };
  const durumRozet = (x) => rozet(x.durum_ad || DURUM[x.durum] || x.durum, 'durum ' + (RENK[x.durum] || ''));
  const TESLIMAT = { musteri: 'Müşteriye gönderim', bayi: 'Bayi adresine', etiket: 'Bayinin kargo etiketiyle' };
  const KARGO = ['Yurtiçi Kargo', 'Aras Kargo', 'MNG Kargo', 'PTT Kargo', 'Sürat Kargo', 'Kolay Gelsin', 'HepsiJet', 'Sendeo', 'UPS', 'DHL'];
  const kdvli = (x) => x.toplam_alis_kdvli != null ? x.toplam_alis_kdvli : yuv((x.satirlar || []).reduce((a, k) => a + k.alis_toplam * (1 + (+k.kdv || 0) / 100), 0));
  // Çift fiyat: KDV dahil birincil, KDV hariç ikinci satır
  const ciftFiyat = (dahil, haric, cls) => h('span', { class: 't-cf' + (cls ? ' ' + cls : '') }, para(dahil), h('small', null, 'KDV hariç ' + tl(haric)));
  const telG = (t) => { const d = String(t || '').replace(/\D/g, '').replace(/^90(?=5\d{9}$)/, '').replace(/^0(?=5\d{9}$)/, ''); return /^5\d{9}$/.test(d) ? '0' + d.slice(0, 3) + ' ' + d.slice(3, 6) + ' ' + d.slice(6, 8) + ' ' + d.slice(8) : String(t || ''); };
  const alici = (te) => (te && te.alici) || null;
  const yerMetni = (a) => a ? [a.ilce, a.il].filter(Boolean).join(' / ') : '';
  const adresSatir = (a) => [a.adres, a.mahalle, [a.posta_kodu, a.ilce, a.il].filter(Boolean).join(' ')].filter(Boolean);

  async function kopyala(m, b) {
    let ok = false;
    try { await navigator.clipboard.writeText(m); ok = true; }
    catch (e) { const t = h('textarea', { style: 'position:fixed;opacity:0' }); t.value = m; document.body.append(t); t.select(); try { ok = document.execCommand('copy'); } catch (x) { ok = false; } t.remove(); }
    if (b) { b.classList.toggle('ok', ok); const s = b.querySelector('span'); if (s) { const e = s.textContent; s.textContent = ok ? 'Kopyalandı' : 'Kopyalanamadı'; setTimeout(() => { s.textContent = e; b.classList.remove('ok'); }, 1600); } }
    else bildir(ok ? 'Kopyalandı.' : 'Kopyalanamadı; metni seçip kopyalayın.', ok ? '' : 'k');
  }

  function logo(koyu) {
    const im = h('img', { src: '/s/logo-hasturk.webp', alt: 'HasTürk Gübre', width: 150, height: 39, class: 'logo-r', decoding: 'async' });
    im.addEventListener('error', () => im.replaceWith(h('span', { class: 'logo-m', 'aria-hidden': 'true' }, 'H'), h('b', { class: 'logo-ad' }, 'HasTürk')), { once: true });
    return h('a', { class: 'logo' + (koyu ? ' koyu' : ''), href: '#/', 'aria-label': 'Tedarikçi portalı ana sayfa' }, h('span', { class: 'logo-g' }, im), h('span', { class: 'logo-y' }, h('b', null, 'Tedarikçi'), h('small', null, 'Gönderim portalı')));
  }

  // =============================================== giriş ===============================================
  function girisSayfa() {
    document.body.dataset.sayfa = 'giris'; document.title = 'Tedarikçi girişi · HasTürk';
    const e = h('input', { type: 'email', autocomplete: 'username', required: true, id: 'te', placeholder: 'ornek@firma.com' });
    const p = h('input', { type: 'password', autocomplete: 'current-password', required: true, id: 'tp' });
    const goz = h('button', { type: 'button', class: 'goz', 'aria-label': 'Şifreyi göster', onclick: () => { p.type = p.type === 'password' ? 'text' : 'password'; goz.setAttribute('aria-label', p.type === 'password' ? 'Şifreyi göster' : 'Şifreyi gizle'); } }, ik('goz'));
    const b = btn('Giriş yap', { c: 'ana-b genis buyuk', type: 'submit' }), msj = h('div', { class: 'msj', role: 'alert' });
    const f = h('form', { class: 'g-form', novalidate: true, onsubmit: async (ev) => {
      ev.preventDefault(); rc(msj);
      if (!e.value.trim() || !p.value) { rc(msj, hataKutu('E-posta ve şifrenizi girin.')); return; }
      try { await bekle(b, async () => { await api('/giris', { eposta: e.value, sifre: p.value }); await baslat(); }); }
      catch (x) { rc(msj, hataKutu(x.message)); }
    } },
      h('h2', null, 'Tedarikçi girişi'), h('p', { class: 'g-alt' }, 'Size iletilen siparişleri görmek, hazırlamak ve kargo bilgisini girmek için tedarikçi hesabınızla giriş yapın.'),
      h('div', { class: 'alan' }, h('label', { for: 'te' }, 'E-posta adresi'), e),
      h('div', { class: 'alan' }, h('label', { for: 'tp' }, 'Şifre'), h('div', { class: 'sifre-k' }, p, goz)),
      msj, b,
      h('p', { class: 'g-not' }, 'Hesabınız yoksa ya da şifrenizi unuttuysanız bizimle iletişime geçin. ', h('a', { href: '/' }, 'Bayi girişine dön')));
    const marka = h('section', { class: 'giris-marka' },
      h('div', { class: 'gm-ust' }, logo(true)),
      h('div', { class: 'gm-orta' },
        h('p', { class: 'gm-ust-b' }, 'HasTürk Gübre tedarikçi portalı'),
        h('h1', null, 'Size iletilen siparişleri buradan gönderin.'),
        h('p', { class: 'gm-p' }, 'Gönderim adresini ya da bayinin kargo etiketini görün, siparişi hazırlayın, kargo ve takip numarasını girin. Alış tutarları ve ödemeler de burada.'),
        h('ul', { class: 'gm-l' }, [['kutu', 'Yeni siparişler tek listede'], ['konum', 'Kopyalanabilir gönderim adresi'], ['kamyon', 'Kargo firması ve takip numarası girişi'], ['para', 'Alış tutarları ve ödeme durumu']]
          .map(([i, m]) => h('li', null, h('span', null, ik(i)), m)))),
      h('div', { class: 'gm-alt' }, h('span', null, '© ' + new Date().getFullYear() + ' HasTürk Gübre')),
      desen());
    rc($app, h('div', { class: 'giris' }, marka, h('section', { class: 'giris-sag' }, f)));
    setTimeout(() => e.focus(), 0);
  }

  // =============================================== kabuk ===============================================
  const K = {};
  function kabuk() {
    if (K.ana && document.body.contains(K.ana)) return;
    const nav = (k, et, i, href) => h('a', { href, class: 't-nav-a', 'data-k': k }, ik(i), h('span', null, et), k === 'siparisler' ? (K.yeniSay = h('em', { class: 't-say', hidden: true })) : null);
    K.nav = h('nav', { class: 't-nav', 'aria-label': 'Ana menü' }, nav('ozet', 'Özet', 'ev', '#/'), nav('siparisler', 'Siparişler', 'kutu', '#/siparisler'), nav('hesap', 'Hesabım', 'kul', '#/hesap'));
    K.firma = h('span', { class: 't-firma' });
    K.ana = h('main', { class: 'ana t-ana', id: 'ana', tabIndex: -1 });
    rc($app,
      h('a', { class: 'atla', href: '#ana' }, 'İçeriğe geç'),
      h('header', { class: 't-ust' }, h('div', { class: 't-ust-i' }, logo(), K.nav,
        h('div', { class: 't-ust-s' }, h('span', { class: 't-kim' }, h('span', { class: 't-av', 'aria-hidden': 'true' }), h('span', { class: 't-kim-m' }, h('small', null, 'Tedarikçi'), K.firma)),
          btn('Çıkış', { c: 'sade kucuk', ik: 'cikis', onclick: cikis })))),
      K.ana,
      h('footer', { class: 't-alt' }, h('div', { class: 't-alt-i' }, h('span', null, 'HasTürk Gübre · Tedarikçi portalı'),
        AYAR.telefon ? h('a', { href: 'tel:' + String(AYAR.telefon).replace(/\s/g, '') }, ik('telefon'), AYAR.telefon) : null,
        AYAR.eposta ? h('a', { href: 'mailto:' + AYAR.eposta }, ik('posta'), AYAR.eposta) : null)));
    K.firma.textContent = BEN.ad || '';
    $app.querySelector('.t-av').textContent = (BEN.ad || 'T').trim().charAt(0).toLocaleUpperCase('tr');
  }
  function sayfa(k, baslik, ...ic) {
    kabuk(); document.body.dataset.sayfa = 'ted-' + k; document.title = baslik + ' · HasTürk Tedarikçi';
    K.nav.querySelectorAll('.t-nav-a').forEach((a) => { const on = a.dataset.k === k; a.classList.toggle('on', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    rc(K.ana, ...ic); window.scrollTo(0, 0);
  }
  function sayacGuncelle() {
    if (!K.yeniSay || !OZET) return; const n = (OZET.sayilar || {}).yeni || 0;
    K.yeniSay.hidden = !n; K.yeniSay.textContent = n > 99 ? '99+' : String(n); K.yeniSay.setAttribute('aria-label', n + ' yeni sipariş');
  }
  const baslik = (b, alt, ...eylem) => h('div', { class: 'sayfa-bas' }, h('div', null, h('h1', null, b), alt ? h('p', null, alt) : null), eylem.length ? h('div', { class: 'sb-e' }, eylem) : null);
  async function cikis() { try { await api('/cikis', {}); } catch (e) { /* oturum zaten kapalı olabilir */ } BEN = null; for (const k in K) delete K[k]; girisSayfa(); history.replaceState(null, '', location.pathname); }
  async function ozetAl() { OZET = await api('/ozet'); sayacGuncelle(); return OZET; }

  // =============================================== özet ===============================================
  async function ozetSayfa() {
    sayfa('ozet', 'Özet', iskelet(4));
    const [O, L] = await Promise.all([ozetAl(), api('/siparisler?sayfa=1')]);
    const S = O.sayilar || {}, bekleyen = (L.siparisler || []).filter((x) => ['yeni', 'hazirlaniyor', 'sorun'].includes(x.durum)).slice(0, 8);
    const sayKart = (k, et, alt) => h('a', { class: 't-sk t-sk-' + k, href: '#/siparisler?durum=' + k }, h('em', null, et), h('strong', null, String(S[k] || 0)), h('small', null, alt));
    const H = (O.hareketler || []).slice(0, 10);
    sayfa('ozet', 'Özet',
      baslik('Merhaba, ' + (BEN.yetkili || BEN.ad), 'Size iletilen dropshipping siparişleri ve alış tutarlarınız.'),
      S.sorun ? h('div', { class: 'not k t-ust-not' }, ik('uyari'), h('span', null, S.sorun + ' siparişte sorun bildirdiniz. HasTürk ekibi sizinle iletişime geçecek.'), btn('Görüntüle', { c: 'kucuk', href: '#/siparisler?durum=sorun' })) : null,
      h('div', { class: 't-sk-l' },
        sayKart('yeni', 'Yeni', 'Hazırlanmayı bekliyor'), sayKart('hazirlaniyor', 'Hazırlanıyor', 'Kargoya verilecek'),
        sayKart('kargoda', 'Kargoda', 'Teslim bekleniyor'), sayKart('teslim', 'Teslim edildi', 'Tamamlanan')),
      h('div', { class: 't-iki' },
        h('section', { class: 'blok t-bek' },
          h('div', { class: 'blok-b' }, h('h2', null, 'Gönderilmeyi bekleyenler'), h('a', { href: '#/siparisler', class: 'bag-ok' }, 'Tüm siparişler', ik('sag'))),
          bekleyen.length ? h('ul', { class: 't-bl' }, bekleyen.map(satirKart)) : h('div', { class: 't-bos' }, ik('tik'), h('strong', null, 'Bekleyen sipariş yok'), h('p', null, 'Yeni sipariş geldiğinde burada ve Siparişler sayfasında görünür.'))),
        h('section', { class: 'blok t-odeme' },
          h('div', { class: 'blok-b' }, h('h2', null, 'Alış tutarları')),
          h('div', { class: 't-od' },
            h('div', { class: 't-od-k vurgu' }, h('em', null, 'Ödenecek toplam'), para(O.toplam_odenecek || 0, 'buyuk'), h('small', null, 'Gönderdiğiniz siparişlerden, ödemeler düşülmüş (KDV dahil)')),
            h('div', { class: 't-od-k' }, h('em', null, 'Bu ay gönderilen'), para(O.bu_ay_odenecek || 0), h('small', null, 'Bu ay kargoya verilen siparişler')),
            O.odenen != null ? h('div', { class: 't-od-k' }, h('em', null, 'Bugüne kadar ödenen'), para(O.odenen || 0), h('small', null, 'HasTürk tarafından yapılan ödemeler')) : null),
          H.length ? h('div', { class: 't-har' }, h('h3', null, 'Son hareketler'),
            h('ul', null, H.map((x) => h('li', null, h('span', null, h('b', null, x.aciklama || (x.alacak ? 'Ödeme' : 'Gönderim')), h('small', null, tarih(x.t))),
              x.alacak ? h('strong', { class: 'yesil-m' }, '− ' + tl(x.alacak)) : h('strong', null, '+ ' + tl(x.borc)))))) : null,
          h('p', { class: 'ip t-od-ip' }, 'Tutar, siparişi kargoya verdiğinizde alış fiyatı üzerinden hesaplanır. Ödeme planı için HasTürk ile iletişime geçin.'))));
  }
  function satirKart(x) {
    const a = alici(x.teslimat), say = (x.satirlar || []).length;
    return h('li', null, h('a', { class: 't-bk', href: '#/siparis/' + encodeURIComponent(x.id) },
      h('span', { class: 't-bk-i' }, ik(x.teslimat && x.teslimat.tip === 'etiket' ? 'etiket' : 'kamyon')),
      h('span', { class: 't-bk-m' }, h('b', null, x.siparis_no), h('small', null, tarih(x.t, 1) + ' · ' + say + ' kalem · ' + (x.adet || 0) + ' adet'),
        h('small', null, (TESLIMAT[x.teslimat && x.teslimat.tip] || '') + (yerMetni(a) ? ' · ' + yerMetni(a) : ''))),
      h('span', { class: 't-bk-s' }, durumRozet(x), para(kdvli(x))), ik('sag', 't-bk-ok')));
  }

  // =============================================== siparişler ===============================================
  async function siparislerSayfa(q) {
    const durum = DURUM[q.get('durum')] ? q.get('durum') : '', ara = (q.get('q') || '').slice(0, 40), no = Math.max(1, +q.get('sayfa') || 1);
    sayfa('siparisler', 'Siparişler', iskelet(3));
    const prm = new URLSearchParams(); if (durum) prm.set('durum', durum); if (ara) prm.set('q', ara); prm.set('sayfa', no);
    const [O, L] = await Promise.all([OZET ? Promise.resolve(OZET) : ozetAl(), api('/siparisler?' + prm)]);
    const S = O.sayilar || {}, top = Object.values(S).reduce((a, n) => a + (+n || 0), 0);
    const git = (o) => { const p = new URLSearchParams(); const d = o.durum ?? durum, s = o.q ?? ara, n = o.sayfa || 1; if (d) p.set('durum', d); if (s) p.set('q', s); if (n > 1) p.set('sayfa', n); location.hash = '#/siparisler' + (p.toString() ? '?' + p : ''); };
    const cip = h('div', { class: 'durum-cip', role: 'tablist', 'aria-label': 'Duruma göre' },
      [['', 'Tümü', top], ...['yeni', 'hazirlaniyor', 'kargoda', 'teslim', 'sorun', 'iptal'].map((k) => [k, DURUM[k], S[k] || 0])].filter(([k, , n]) => !k || n || k === durum)
        .map(([k, et, n]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(k === durum), class: k === durum ? 'on' : '', onclick: () => git({ durum: k, sayfa: 1 }) }, et, h('em', null, String(n)))));
    const giris = h('input', { type: 'search', value: ara, placeholder: 'Sipariş numarasıyla arayın', 'aria-label': 'Sipariş ara', maxLength: 40 });
    const form = h('form', { class: 't-ara', role: 'search', onsubmit: (e) => { e.preventDefault(); git({ q: giris.value.trim(), sayfa: 1 }); } }, ik('ara'), giris, btn('Ara', { type: 'submit', c: 'kucuk' }));
    const T = L.siparisler || [];
    const liste = T.length ? h('div', { class: 'blok t-liste' },
      h('div', { class: 't-ls t-ls-b', 'aria-hidden': 'true' }, h('span', null, 'Sipariş'), h('span', null, 'Gönderim'), h('span', { class: 'sg' }, 'Kalem'), h('span', { class: 'sg' }, 'Alış tutarı'), h('span', null, 'Durum'), h('span')),
      T.map((x) => { const a = alici(x.teslimat), tip = x.teslimat && x.teslimat.tip;
        return h('a', { class: 't-ls', href: '#/siparis/' + encodeURIComponent(x.id) },
          h('span', { class: 't-ls-no' }, h('b', null, x.siparis_no), h('small', { class: 'kod' }, x.id), h('small', null, tarih(x.t, 1))),
          h('span', { class: 't-ls-g' }, h('b', null, tip === 'etiket' ? 'Etiketli gönderim' : (a && a.ad) || '—'), h('small', null, tip === 'etiket' ? 'Bayinin kargo etiketi' : yerMetni(a) || TESLIMAT[tip] || '')),
          h('span', { class: 'sg t-ls-k', 'data-et': 'Kalem' }, (x.satirlar || []).length + ' kalem', h('small', null, (x.adet || 0) + ' adet')),
          h('span', { class: 'sg t-ls-t', 'data-et': 'Alış' }, ciftFiyat(kdvli(x), x.toplam_alis || 0)),
          h('span', { class: 't-ls-d' }, durumRozet(x)), ik('sag', 't-ls-ok')); }))
      : h('div', { class: 'blok t-bos' }, ik('kutu'), h('strong', null, ara || durum ? 'Bu filtreye uyan sipariş yok' : 'Henüz size iletilen sipariş yok'),
        h('p', null, ara || durum ? 'Filtreyi kaldırıp tüm siparişlere bakabilirsiniz.' : 'HasTürk bir sipariş ilettiğinde burada görünür.'), ara || durum ? btn('Filtreyi kaldır', { c: 'kucuk', onclick: () => { location.hash = '#/siparisler'; } }) : null);
    const ss = L.sayfa_sayisi || 1;
    sayfa('siparisler', 'Siparişler',
      baslik('Siparişler', (L.toplam || 0) + ' sipariş' + (durum ? ' · ' + DURUM[durum] : '')),
      h('div', { class: 't-filtre' }, cip, form), liste,
      ss > 1 ? h('nav', { class: 't-sayfa', 'aria-label': 'Sayfalar' }, btn('Önceki', { c: 'kucuk', ik: 'sol', disabled: no <= 1, onclick: () => git({ sayfa: no - 1 }) }), h('span', null, no + ' / ' + ss), btn('Sonraki', { c: 'kucuk', disabled: no >= ss, onclick: () => git({ sayfa: no + 1 }) })) : null);
  }

  // =============================================== sipariş detayı ===============================================
  async function detaySayfa(id) {
    sayfa('siparisler', 'Sipariş', iskelet(2));
    let x;
    try { x = (await api('/siparis/' + encodeURIComponent(id))).siparis; }
    catch (e) { if (e.message === 'oturum') return; sayfa('siparisler', 'Sipariş', baslik('Sipariş bulunamadı'), hataKutu(e.message), btn('Siparişlere dön', { ik: 'sol', href: '#/siparisler' })); return; }
    detayCiz(x);
  }
  function detayCiz(x) {
    const te = x.teslimat || {}, a = alici(te), kapali = ['teslim', 'iptal'].includes(x.durum);
    const msj = h('div', { class: 'msj', role: 'alert' });
    const islem = async (b, govde, tamam) => {
      rc(msj);
      try { await bekle(b, async () => { const d = await api('/siparis/' + encodeURIComponent(x.id) + '/islem', govde); OZET = null; ozetAl().catch(() => 0); detayCiz(d.siparis || x); bildir(tamam); }); }
      catch (e) { if (e.message !== 'oturum') rc(msj, hataKutu(e.message)); }
    };

    // gönderim kartı
    const kopyaB = (deger, et) => btn(et || 'Kopyala', { c: 'sade kucuk t-kop', ik: 'kopya', aria: (et || 'Kopyala') + ': ' + deger, onclick: (e) => kopyala(deger, e.currentTarget) });
    const sat = (et, deger, kop = true) => deger ? h('div', { class: 't-as' }, h('dt', null, et), h('dd', null, h('span', null, deger), kop ? kopyaB(deger) : null)) : null;
    let gonderim;
    if (te.tip === 'etiket') {
      const E = te.etiketler || [];
      gonderim = h('section', { class: 'blok t-gon etiket' },
        h('div', { class: 'blok-b' }, h('h2', null, ik('etiket'), 'Bayinin kargo etiketi'), rozet('Etiketli gönderim', 'mavi')),
        h('div', { class: 'not s' }, ik('bilgi'), h('span', null, 'Paketi bayinin yüklediği etiketle gönderin. Alıcı adresi etiketin üzerindedir; ayrı adres yazmayın.')),
        E.length ? h('ul', { class: 't-etk' }, E.map((e, i) => h('li', null, h('span', { class: 't-etk-t' }, String(e.tur || 'pdf').toUpperCase()),
          h('span', { class: 't-etk-m' }, h('b', null, e.ad || 'Etiket ' + (i + 1)), h('small', null, e.boyut ? Math.max(1, Math.round(e.boyut / 1024)) + ' KB' : '')),
          btn('İndir', { c: 'kucuk', ik: 'indir', href: '/api/t/etiket/' + encodeURIComponent(e.id), indir: true })))) : h('p', { class: 'ip' }, 'Etiket dosyası bulunamadı; HasTürk ile iletişime geçin.'),
        h('dl', { class: 't-adr' }, sat('Kargo firması', te.kargo_firma), sat('Takip numarası', te.takip_no), sat('Paketleme notu', te.not, false)));
    } else {
      const tam = a ? [a.ad, telG(a.tel), ...adresSatir(a)].filter(Boolean).join('\n') : '';
      gonderim = h('section', { class: 'blok t-gon' },
        h('div', { class: 'blok-b' }, h('h2', null, ik('konum'), 'Gönderim adresi'), rozet(te.tip === 'bayi' ? 'Bayi adresine' : 'Müşteriye gönderim', te.tip === 'bayi' ? 'gri' : 'yesil'), a ? kopyaB(tam, 'Tümünü kopyala') : null),
        a ? h('div', { class: 't-adr-b' },
          h('div', { class: 't-alici' }, h('strong', null, a.ad || '—'), te.tip === 'bayi' && te.firma && te.firma !== a.ad ? h('small', null, te.firma) : null),
          h('address', { class: 't-adr-m' }, adresSatir(a).map((s) => h('span', null, s))),
          h('dl', { class: 't-adr' }, sat('Alıcı', a.ad), sat('Telefon', telG(a.tel)), sat('Açık adres', a.adres), sat('Mahalle', a.mahalle), sat('İlçe / il', yerMetni(a)), sat('Posta kodu', a.posta_kodu)),
          a.not ? h('div', { class: 'not y' }, ik('bilgi'), h('span', null, h('b', null, 'Kargo notu: '), a.not)) : null,
          te.tip === 'musteri' ? h('p', { class: 'ip' }, 'Paketin içine fiyat içeren belge koymayın; alıcı son müşteridir.') : null)
          : h('p', { class: 'ip' }, 'Adres bilgisi eksik; HasTürk ile iletişime geçin.'));
    }

    // ürünler
    const sats = x.satirlar || [], top = x.toplam_alis || 0, dahil = kdvli(x);
    const urunler = h('section', { class: 'blok t-urun' },
      h('div', { class: 'blok-b' }, h('h2', null, ik('kutu'), 'Ürünler'), h('span', { class: 'ip' }, sats.length + ' kalem · ' + (x.adet || sats.reduce((s, k) => s + k.adet, 0)) + ' adet')),
      h('div', { class: 'tablo-k' }, h('table', { class: 'tablo t-ut' },
        h('thead', null, h('tr', null, h('th', null, 'Ürün'), h('th', null, 'Ürün kodu'), h('th', { class: 'sg' }, 'Adet'), h('th', { class: 'sg' }, 'Alış birim'), h('th', { class: 'sg' }, 'Tutar'))),
        h('tbody', null, sats.map((k) => { const kd = +k.kdv || 0, bd = yuv(k.alis_birim * (1 + kd / 100)), td = yuv(k.alis_toplam * (1 + kd / 100));
          return h('tr', null, h('td', { 'data-et': 'Ürün' }, h('strong', null, k.urun || k.ad || ''), k.secenek ? h('small', null, k.secenek) : null), h('td', { 'data-et': 'Kod' }, h('span', { class: 'kod' }, k.sku || '')),
            h('td', { class: 'sg kalin', 'data-et': 'Adet' }, String(k.adet)), h('td', { class: 'sg', 'data-et': 'Birim' }, ciftFiyat(bd, k.alis_birim)), h('td', { class: 'sg', 'data-et': 'Tutar' }, ciftFiyat(td, k.alis_toplam, 'kalin'))); })))),
      h('dl', { class: 't-top' }, h('dt', null, 'Alış toplamı (KDV hariç)'), h('dd', null, tl(top)), h('dt', null, 'KDV'), h('dd', null, tl(yuv(dahil - top))),
        h('dt', { class: 'g' }, 'Alış toplamı (KDV dahil)'), h('dd', { class: 'g' }, tl(dahil))),
      h('p', { class: 'ip t-urun-ip' }, 'Bu tutar HasTürk’ün size ödeyeceği alış tutarıdır; bayi ya da müşteri fiyatı değildir.'));

    // durum adımları ve işlemler
    const ADIM = [['yeni', 'Alındı'], ['hazirlaniyor', 'Hazırlanıyor'], ['kargoda', 'Kargoda'], ['teslim', 'Teslim']];
    const sira = { yeni: 0, sorun: 0, hazirlaniyor: 1, kargoda: 2, teslim: 3 }[x.durum] ?? -1;
    const adimlar = x.durum === 'iptal' ? null : h('ol', { class: 't-adim', 'aria-label': 'Sipariş durumu' }, ADIM.map(([k, et], i) => h('li', { class: i < sira ? 'bitti' : i === sira ? 'su' : '', 'aria-current': i === sira ? 'step' : null }, h('span', null, i < sira ? ik('tik') : String(i + 1)), et)));
    const firma = h('input', { id: 'kf', type: 'text', list: 'kf-l', autocomplete: 'off', maxLength: 60, value: (x.kargo && x.kargo.firma) || '', placeholder: 'Ör. Yurtiçi Kargo' });
    const takip = h('input', { id: 'kt', type: 'text', maxLength: 60, value: (x.kargo && x.kargo.takip_no) || '', placeholder: 'Kargo takip numarası', autocomplete: 'off' });
    const kfH = h('small', { class: 'alan-h', id: 'kf-h' }), ktH = h('small', { class: 'alan-h', id: 'kt-h' });
    firma.setAttribute('aria-describedby', 'kf-h'); takip.setAttribute('aria-describedby', 'kt-h');
    const kargoB = btn(x.durum === 'kargoda' ? 'Kargo bilgisini kaydet' : 'Kargoya verdim', { c: 'ana-b genis', ik: 'kamyon', type: 'submit' });
    const kargoForm = h('form', { class: 't-kf', novalidate: true, hidden: x.durum === 'kargoda', onsubmit: (e) => {
      e.preventDefault(); let ok = true;
      for (const [i, hh, m] of [[firma, kfH, 'Kargo firmasını yazın.'], [takip, ktH, 'Takip numarasını yazın.']]) { const bos = !i.value.trim(); i.setAttribute('aria-invalid', String(bos)); hh.textContent = bos ? m : ''; if (bos && ok) { i.focus(); ok = false; } }
      if (ok) islem(kargoB, { islem: 'kargo', firma: firma.value.trim(), takip_no: takip.value.trim() }, 'Kargo bilgisi kaydedildi.');
    } },
      h('div', { class: 'alan' }, h('label', { for: 'kf' }, 'Kargo firması'), firma, kfH, h('datalist', { id: 'kf-l' }, KARGO.map((k) => h('option', { value: k })))),
      h('div', { class: 'alan' }, h('label', { for: 'kt' }, 'Takip numarası'), takip, ktH), kargoB);
    const metinKutu = (tur) => {
      const id = 'm-' + tur, t = h('textarea', { id, rows: 3, maxLength: 600, placeholder: tur === 'sorun' ? 'Ör. bir ürün stokta yok, adres eksik' : 'HasTürk ekibine iletilecek not' });
      const b = btn(tur === 'sorun' ? 'Sorunu bildir' : 'Notu ekle', { c: tur === 'sorun' ? 'tehlike kucuk' : 'kucuk', type: 'submit' }), hh = h('small', { class: 'alan-h' });
      const f = h('form', { class: 't-mf', hidden: true, novalidate: true, onsubmit: (e) => { e.preventDefault(); const m = t.value.trim(); hh.textContent = m ? '' : (tur === 'sorun' ? 'Sorunu kısaca yazın.' : 'Not yazın.'); t.setAttribute('aria-invalid', String(!m)); if (!m) { t.focus(); return; }
        islem(b, { islem: tur, metin: m }, tur === 'sorun' ? 'Sorun HasTürk’e iletildi.' : 'Not eklendi.'); } },
        h('div', { class: 'alan' }, h('label', { for: id }, tur === 'sorun' ? 'Sorun nedir?' : 'Notunuz'), t, hh), h('div', { class: 't-mf-e' }, btn('Vazgeç', { c: 'sade kucuk', onclick: () => { f.hidden = true; } }), b));
      return f;
    };
    const sorunF = metinKutu('sorun'), notF = metinKutu('not');
    const ac = (f) => { f.hidden = !f.hidden; if (!f.hidden) f.querySelector('textarea').focus(); };
    let ana = null;
    if (x.durum === 'yeni' || x.durum === 'sorun') { const b = btn('Hazırlamaya başladım', { c: 'ana-b genis', ik: 'kutu' }); b.addEventListener('click', () => islem(b, { islem: 'hazirlaniyor' }, 'Sipariş hazırlanıyor olarak işaretlendi.')); ana = b; }
    let teslimB = null;
    if (x.durum === 'kargoda') { teslimB = btn('Teslim edildi', { c: 'ana-b genis', ik: 'tik' }); teslimB.addEventListener('click', () => islem(teslimB, { islem: 'teslim' }, 'Teslim edildi olarak işaretlendi.')); }
    const islemKart = h('section', { class: 'blok t-is' },
      h('div', { class: 'blok-b' }, h('h2', null, 'Gönderim adımları'), durumRozet(x)), adimlar,
      x.durum === 'iptal' ? h('div', { class: 'not' }, ik('bilgi'), 'Bu sipariş iptal edildi; gönderim yapmayın.') : null,
      x.durum === 'teslim' ? h('div', { class: 'not s' }, ik('tik'), 'Sipariş teslim edildi. Teşekkürler.') : null,
      x.sorun && x.durum === 'sorun' ? h('div', { class: 'not k' }, ik('uyari'), h('span', null, h('b', null, 'Bildirdiğiniz sorun: '), x.sorun.metin, h('small', { class: 'ip' }, ' · ' + tarih(x.sorun.t, 1)))) : null,
      x.kargo && x.kargo.firma ? h('div', { class: 't-kargo' }, ik('kamyon'), h('span', null, h('b', null, x.kargo.firma), x.kargo.takip_no ? h('span', { class: 'kod' }, x.kargo.takip_no) : null), x.kargo.takip_no ? kopyaB(x.kargo.takip_no) : null) : null,
      !kapali ? h('div', { class: 't-is-e' },
        ana, ana ? h('div', { class: 't-veya' }, h('span', null, 'ya da doğrudan kargo bilgisini girin')) : null,
        x.durum === 'kargoda' ? [teslimB, btn('Kargo bilgisini düzelt', { c: 'sade kucuk', ik: 'not', onclick: () => { kargoForm.hidden = !kargoForm.hidden; if (!kargoForm.hidden) firma.focus(); } })] : null,
        kargoForm) : null,
      msj,
      h('div', { class: 't-is-alt' }, !kapali ? btn('Sorun bildir', { c: 'sade kucuk', ik: 'uyari', onclick: () => ac(sorunF) }) : null, btn('Not ekle', { c: 'sade kucuk', ik: 'not', onclick: () => ac(notF) })),
      sorunF, notF);

    const notlar = (x.notlar || []).length ? h('section', { class: 'blok t-not' }, h('div', { class: 'blok-b' }, h('h2', null, 'Notlar')),
      h('ul', null, x.notlar.slice().reverse().map((n) => h('li', { class: n.kim === 'Siz' ? 'biz' : '' }, h('b', null, n.kim || ''), h('small', null, tarih(n.t, 1)), h('p', null, n.metin))))) : null;
    const gecmis = h('section', { class: 'blok t-gec' }, h('div', { class: 'blok-b' }, h('h2', null, 'Sipariş geçmişi')),
      (x.gecmis || []).length ? h('ul', { class: 'gecmis' }, x.gecmis.slice().reverse().map((g) => h('li', null, h('strong', null, g.olay), h('small', null, tarih(g.t, 1) + (g.kim ? ' · ' + g.kim : '')), g.detay ? h('p', { class: 'ip' }, g.detay) : null))) : h('p', { class: 'ip' }, 'Kayıt yok.'));

    sayfa('siparisler', 'Sipariş ' + x.siparis_no,
      h('nav', { class: 'yol', 'aria-label': 'Konum' }, h('a', { href: '#/' }, 'Özet'), ik('sag'), h('a', { href: '#/siparisler' }, 'Siparişler'), ik('sag'), h('span', { 'aria-current': 'page' }, x.siparis_no)),
      baslik('Sipariş ' + x.siparis_no, tarih(x.t, 1) + ' · ' + (TESLIMAT[te.tip] || '') + ' · ' + x.id,
        btn('Paket listesi yazdır', { c: 'sade', ik: 'yazdir', onclick: () => irsaliye(x) }), btn('Siparişler', { ik: 'sol', href: '#/siparisler' })),
      h('div', { class: 't-detay' }, h('div', { class: 't-d-sol' }, gonderim, urunler), h('div', { class: 't-d-sag' }, islemKart, notlar, gecmis)));
  }

  // Paket listesi: fiyat içermez; paketin içine konabilir
  function irsaliye(x) {
    const te = x.teslimat || {}, a = alici(te);
    const k = h('div', { class: 't-irs', 'aria-hidden': 'true' },
      h('div', { class: 't-irs-b' }, h('div', null, h('img', { src: '/s/logo-hasturk.webp', alt: '', width: 150, height: 39 }), h('small', null, 'HasTürk Gübre')),
        h('div', { class: 't-irs-n' }, h('h1', null, 'Paket listesi'), h('span', null, 'Sipariş ' + x.siparis_no), h('span', null, tarih(x.t)))),
      h('div', { class: 't-irs-a' },
        te.tip === 'etiket' ? h('div', null, h('h2', null, 'Gönderim'), h('p', null, 'Bayinin kargo etiketiyle gönderilir.'), te.kargo_firma ? h('p', null, te.kargo_firma + (te.takip_no ? ' · ' + te.takip_no : '')) : null)
          : a ? h('div', null, h('h2', null, 'Alıcı'), h('p', null, h('b', null, a.ad || '')), adresSatir(a).map((s) => h('p', null, s)), a.tel ? h('p', null, telG(a.tel)) : null) : null),
      h('table', null, h('thead', null, h('tr', null, h('th', null, '#'), h('th', null, 'Ürün'), h('th', null, 'Ürün kodu'), h('th', null, 'Adet'), h('th', null, 'Kontrol'))),
        h('tbody', null, (x.satirlar || []).map((s, i) => h('tr', null, h('td', null, String(i + 1)), h('td', null, (s.urun || s.ad || '') + (s.secenek ? ' · ' + s.secenek : '')), h('td', null, s.sku || ''), h('td', null, String(s.adet)), h('td', null, '☐'))))),
      h('p', { class: 't-irs-t' }, 'Toplam ' + (x.satirlar || []).reduce((s, k) => s + k.adet, 0) + ' adet, ' + (x.satirlar || []).length + ' kalem.'),
      h('div', { class: 't-irs-i' }, h('span', null, 'Hazırlayan'), h('span', null, 'Teslim alan')));
    document.querySelectorAll('.t-irs').forEach((e) => e.remove());
    document.body.append(k); document.body.classList.add('t-yazdir');
    const bitir = () => { document.body.classList.remove('t-yazdir'); k.remove(); window.removeEventListener('afterprint', bitir); };
    window.addEventListener('afterprint', bitir);
    setTimeout(() => { print(); setTimeout(() => { if (document.body.classList.contains('t-yazdir') && !matchMedia('print').matches) bitir(); }, 1000); }, 50);
  }

  // =============================================== hesap ===============================================
  function hesapSayfa() {
    const satir = (et, d) => h('div', null, h('dt', null, et), h('dd', null, d || '—'));
    const F = {}, msj = h('div', { class: 'msj', role: 'alert' });
    const al = (k, et, ip, ac) => h('div', { class: 'alan' }, h('label', { for: 's' + k }, et), F[k] = h('input', { id: 's' + k, type: 'password', autocomplete: ac, required: true }), ip ? h('small', { class: 'ip' }, ip) : null);
    const b = btn('Şifreyi değiştir', { c: 'ana-b', type: 'submit' });
    const f = h('form', { class: 't-sifre', novalidate: true, onsubmit: async (e) => {
      e.preventDefault(); rc(msj);
      if (!F.eski.value || !F.yeni.value) { rc(msj, hataKutu('Mevcut ve yeni şifrenizi girin.')); return; }
      if (F.yeni.value.length < 8) { rc(msj, hataKutu('Yeni şifre en az 8 karakter olmalı.')); F.yeni.focus(); return; }
      if (F.yeni.value !== F.tekrar.value) { rc(msj, hataKutu('Yeni şifreler aynı değil.')); F.tekrar.focus(); return; }
      try { await bekle(b, async () => { const d = await api('/sifre', { eski: F.eski.value, yeni: F.yeni.value }); if (d.csrf) CSRF = d.csrf; f.reset(); rc(msj, h('div', { class: 'not s' }, ik('tik'), 'Şifreniz değiştirildi.')); }); }
      catch (x) { if (x.message !== 'oturum') rc(msj, hataKutu(x.message)); }
    } }, al('eski', 'Mevcut şifre', null, 'current-password'), al('yeni', 'Yeni şifre', 'En az 8 karakter; harf ve rakam kullanın.', 'new-password'), al('tekrar', 'Yeni şifre (tekrar)', null, 'new-password'), msj, b);
    const adr = [BEN.adres, BEN.mahalle, [BEN.ilce, BEN.il].filter(Boolean).join(' / ')].filter(Boolean).join(', ');
    sayfa('hesap', 'Hesabım',
      baslik('Hesabım', BEN.ad),
      h('div', { class: 't-iki' },
        h('section', { class: 'blok' }, h('div', { class: 'blok-b' }, h('h2', null, ik('kul'), 'Firma bilgileri')),
          h('dl', { class: 't-dl' }, satir('Firma', BEN.ad), satir('Yetkili', BEN.yetkili), satir('E-posta', BEN.eposta), satir('Telefon', telG(BEN.tel)), satir('Adres', adr)),
          h('p', { class: 'ip' }, 'Bu bilgilerde değişiklik için HasTürk ile iletişime geçin' + (AYAR.telefon ? ': ' + AYAR.telefon : '') + (AYAR.eposta ? ' · ' + AYAR.eposta : '') + '.')),
        h('section', { class: 'blok' }, h('div', { class: 'blok-b' }, h('h2', null, ik('kilit'), 'Şifre değiştir')), f)));
  }

  // =============================================== yönlendirme ===============================================
  async function yol() {
    if (!BEN) return;
    const [p, qs] = (location.hash.replace(/^#/, '') || '/').split('?'), q = new URLSearchParams(qs || '');
    let m;
    try {
      if (p === '/' || p === '') await ozetSayfa();
      else if (p === '/siparisler') await siparislerSayfa(q);
      else if ((m = p.match(/^\/siparis\/(TS-[A-Za-z0-9-]{4,40})$/))) await detaySayfa(decodeURIComponent(m[1]));
      else if (p === '/hesap') hesapSayfa();
      else { location.hash = '#/'; }
    } catch (e) {
      if (e.message === 'oturum') return;
      sayfa('hata', 'Hata', baslik('Sayfa yüklenemedi'), hataKutu(e.message, () => yol()));
    }
    if (K.ana && document.activeElement === document.body) K.ana.focus({ preventScroll: true });
  }
  async function baslat() {
    try { const d = await api('/ben'); BEN = d.tedarikci; CSRF = d.csrf || ''; AYAR = d.ayar || {}; }
    catch (e) { if (e.message !== 'oturum') rc($app, h('div', { class: 'ana' }, hataKutu(e.message, baslat))); return; }
    if (/^#(tedarikci-giris)?$/.test(location.hash)) history.replaceState(null, '', location.pathname + '#/');
    for (const k in K) delete K[k];
    await yol();
  }
  window.addEventListener('hashchange', yol);
  baslat();
})();
