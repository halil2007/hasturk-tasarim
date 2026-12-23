// HasTürk Bayi — bayi arayüzü (tek sayfa). Tüm metinler textContent ile basılır; sunucu her siparişte fiyatı yeniden hesaplar.
(function () {
  'use strict';
  const $app = document.getElementById('app');
  let CSRF = '', BEN = null, AYAR = {}, KATALOG = null, SKU = new Map();

  // ---------- yardımcılar ----------
  const rc = (el, ...c) => el.replaceChildren(...c.flat(9).filter((x) => x != null && x !== false));
  addEventListener('hashchange', () => document.querySelectorAll('.cekmece').forEach((x) => x.remove()));
  function h(t, a, ...c) {
    const e = document.createElement(t);
    if (a) for (const k in a) { const v = a[k]; if (v == null || v === false) continue; if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'html') e.innerHTML = v; else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v === true ? '' : v); }
    for (const x of c.flat(9)) if (x != null && x !== false) e.append(x.nodeType ? x : document.createTextNode(String(x)));
    return e;
  }
  const IK = {
    ara: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>', sepet: '<path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6"/><circle cx="10" cy="20" r="1.3"/><circle cx="17" cy="20" r="1.3"/>',
    kutu: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/>', liste: '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r="1"/><circle cx="3.5" cy="12" r="1"/><circle cx="3.5" cy="18" r="1"/>',
    defter: '<path d="M6 3h11a2 2 0 0 1 2 2v16l-3-2-3 2-3-2-3 2V5a2 2 0 0 1 2-2z"/><path d="M9 8h7M9 12h7M9 16h4"/>', ev: '<path d="m3 11 9-7 9 7"/><path d="M5 10v10h14V10"/>',
    kul: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>', simsek: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>', arti: '<path d="M12 5v14M5 12h14"/>', eksi: '<path d="M5 12h14"/>',
    cop: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>', tik: '<path d="m5 12 5 5 9-10"/>', cikis: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H4"/>', yazdir: '<path d="M7 9V3h10v6M7 18H5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M7 14h10v7H7z"/>',
    tekrar: '<path d="M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5"/>',
  };
  const ik = (n) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'i'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = IK[n]; return s; };
  const tl = (n) => (+n || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' TL';
  const tarih = (t, saat) => t ? new Date(t).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul', day: '2-digit', month: '2-digit', year: 'numeric', ...(saat ? { hour: '2-digit', minute: '2-digit' } : {}) }) : '—';
  const img = (p, w = 180) => { if (!p) return ''; if (/^https:\/\//.test(p)) return p; const [a, b] = String(p).split('/'); return 'https://cdn.myikas.com/images/dcff75f6-d4ea-4a7a-8726-d44f86a1aac5/' + a + '/' + w + '/' + encodeURIComponent(b || 'image') + '.webp'; };
  const gorsel = (p, alt, w) => p ? h('img', { src: img(p, w), alt: alt || '', loading: 'lazy', width: 64, height: 64 }) : h('div', { class: 'gorsel-y', 'aria-hidden': 'true' });
  function bildir(m, kotu) { document.querySelectorAll('.bildirim').forEach((x) => x.remove()); const e = h('div', { class: 'bildirim' + (kotu ? ' k' : ''), role: 'status' }, m); document.body.append(e); setTimeout(() => e.remove(), 3200); }
  async function api(yol, govde, yontem) {
    const r = await fetch('/api' + yol, { method: yontem || (govde ? 'POST' : 'GET'), headers: { 'Content-Type': 'application/json', 'X-CSRF': CSRF }, body: govde ? JSON.stringify(govde) : undefined, credentials: 'same-origin' });
    const d = await r.json().catch(() => ({ hata: 'Sunucuya ulaşılamadı.' }));
    if (r.status === 401 && !/^\/(giris|basvuru)/.test(yol)) { BEN = null; girisSayfa(); throw new Error('oturum'); }
    if (!r.ok) { const e = new Error(d.hata || 'İşlem yapılamadı.'); e.d = d; e.s = r.status; throw e; }
    return d;
  }
  async function bekle(btn, is) { btn.disabled = true; btn.classList.add('bekle'); try { return await is(); } finally { btn.disabled = false; btn.classList.remove('bekle'); } }

  // ---------- sepet (tarayıcıda; sunucu her adımda yeniden hesaplar) ----------
  const sk = () => 'hb_sepet_' + (BEN ? BEN.id : '');
  const sepetAl = () => { try { return JSON.parse(localStorage.getItem(sk()) || '[]'); } catch (e) { return []; } };
  const sepetYaz = (L) => { localStorage.setItem(sk(), JSON.stringify(L.filter((x) => x.adet > 0))); sayac(); };
  function sepeteEkle(sku, adet, sessiz) { const L = sepetAl(), x = L.find((y) => y.sku === sku); if (x) x.adet += adet; else L.push({ sku, adet }); sepetYaz(L); if (!sessiz) { const s = SKU.get(sku); bildir((s ? s.u.ad + (s.v.ad ? ' · ' + s.v.ad : '') : sku) + ' sepete eklendi (' + adet + ' adet)'); } }
  function sayac() { const e = document.getElementById('sepetN'); if (e) e.textContent = sepetAl().length; }

  // ---------- adet kuralı (sunucudaki fiyat.js ile aynı mantık) ----------
  const duzelt = (k, a) => { a = Math.max(k.min, Math.floor(+a || 0)); if (k.sadece_koli) return Math.ceil(a / k.koli) * k.koli; if (k.adim > 1) return k.min + Math.ceil((a - k.min) / k.adim) * k.adim; return a; };
  function adetKutusu(kural, baslangic, degisti) {
    const inp = h('input', { type: 'number', inputMode: 'numeric', min: kural.min, step: kural.adim, value: baslangic, 'aria-label': 'Adet' });
    const ayarla = (v) => { inp.value = duzelt(kural, v); degisti && degisti(+inp.value); };
    inp.addEventListener('change', () => ayarla(inp.value));
    return { el: h('div', { class: 'adet' }, h('button', { type: 'button', 'aria-label': 'Azalt', onclick: () => ayarla(Math.max(kural.min, +inp.value - kural.adim)) }, ik('eksi')), inp, h('button', { type: 'button', 'aria-label': 'Artır', onclick: () => ayarla(+inp.value + kural.adim) }, ik('arti'))), deger: () => duzelt(kural, inp.value) };
  }
  function kuralEtiketleri(k) {
    const L = [];
    if (k.sadece_koli) L.push(h('span', { class: 'etiket' }, ik('kutu'), 'Koli ile satılır · 1 koli = ' + k.koli + ' adet'));
    else if (k.koli > 1) L.push(h('span', { class: 'etiket' }, ik('kutu'), 'Koli içi ' + k.koli + ' adet'));
    if (k.min > 1 && !k.sadece_koli) L.push(h('span', { class: 'etiket s' }, 'En az ' + k.min + ' adet'));
    if (k.sadece_koli && k.min > k.koli) L.push(h('span', { class: 'etiket s' }, 'En az ' + k.min / k.koli + ' koli'));
    if (!k.sadece_koli && k.adim > 1) L.push(h('span', { class: 'etiket' }, k.adim + "'şer adet"));
    if (k.kademe.length) L.push(h('span', { class: 'etiket y' }, 'Adet arttıkça fiyat düşer'));
    return L;
  }
  function fiyatKutusu(v) {
    return h('div', { class: 'fiyat' },
      h('strong', null, tl(v.net_haric)), h('small', null, '+ KDV %' + v.kdv + ' · KDV dahil ' + tl(v.net)),
      v.ozel ? h('span', { class: 'isk' }, 'Size özel fiyat') : (v.bayi_iskonto || v.kademe_iskonto) ? h('small', null, h('s', null, tl(v.liste_haric)), ' ', h('span', { class: 'isk' }, '%' + (v.bayi_iskonto + (v.kademe_iskonto ? ' + %' + v.kademe_iskonto : '')) + ' iskonto')) : null);
  }

  // ---------- düzen ----------
  function duzen(aktif, icerik) {
    const c = BEN.cari || {}, H = BEN.hesap || {};
    const menu = [['#/', 'ev', 'Özet', 'ozet'], ['#/urunler', 'liste', 'Ürünler', 'urunler'], ['#/hizli', 'simsek', 'Hızlı sipariş', 'hizli'], ['#/siparisler', 'kutu', 'Siparişlerim', 'siparisler'], ['#/cari', 'defter', 'Cari hesap', 'cari']];
    const serit = h('div', { class: 'serit' }, h('div', { class: 'serit-ic' },
      h('span', null, h('em', null, 'Hesap'), h('strong', null, H.ad)),
      H.tip !== 'pesin' ? h('span', null, h('em', null, 'Kullanılabilir limit'), h('strong', null, c.kullanilabilir == null ? 'Limitsiz' : tl(c.kullanilabilir))) : null,
      h('span', null, h('em', null, 'Bakiye'), h('strong', null, tl(c.bakiye))),
      H.vade_gun ? h('span', null, h('em', null, 'Vade'), h('strong', null, H.vade_gun + ' gün')) : null,
      c.vadesi_gecen > 0 ? h('span', { class: 'uyari' }, 'Vadesi geçmiş borç: ', h('strong', null, tl(c.vadesi_gecen)), ' · ', h('a', { href: '#/cari' }, 'Ekstreyi gör')) : null,
      BEN.iskonto ? h('span', null, h('em', null, 'Genel iskontonuz'), h('strong', null, '%' + BEN.iskonto)) : null));
    rc($app, 
      h('header', { class: 'ust' }, h('div', { class: 'ust-ic' },
        h('a', { class: 'logo', href: '#/' }, h('b', null, 'H'), h('span', null, 'HasTürk Bayi', h('small', null, AYAR.firma || 'HasTürk Gübre'))),
        h('nav', { class: 'menu', 'aria-label': 'Ana menü' }, menu.map(([u, i, ad, k]) => h('a', { href: u, class: aktif === k ? 'on' : '' }, ik(i), h('span', null, ad)))),
        h('div', { class: 'ust-sag' },
          h('a', { class: 'hesap-d', href: '#/hesap', title: BEN.firma }, ik('kul'), h('span', null, BEN.firma)),
          h('a', { class: 'sepet-d', href: '#/sepet', 'aria-label': 'Sepet' }, ik('sepet'), h('span', { class: 'n', id: 'sepetN' }, sepetAl().length))))),
      serit,
      AYAR.duyuru ? h('div', { class: 'duyuru' }, h('div', null, AYAR.duyuru)) : null,
      h('main', { class: 'ana' }, icerik));
    window.scrollTo(0, 0);
  }

  async function katalogAl() {
    if (!KATALOG) { const d = await api('/katalog'); KATALOG = d.urunler; SKU = new Map(); for (const u of KATALOG) for (const v of u.varyantlar) SKU.set(v.sku, { u, v }); }
    return KATALOG;
  }
  async function benYenile() { const d = await api('/ben'); BEN = d.bayi; AYAR = d.ayar; CSRF = d.csrf; }

  // ---------- giriş ve başvuru ----------
  function girisSayfa(sekme) {
    const sol = h('div', { class: 'giris-sol' },
      h('div', null, h('div', { class: 'logo', style: 'color:#fff' }, h('b', null, 'H'), h('span', null, 'HasTürk Bayi', h('small', { style: 'color:#a59c8f' }, 'Bayi sipariş sistemi'))),
        h('h1', null, 'Bayilerimize özel fiyat ve sipariş ekranı'),
        h('p', null, 'Size tanımlı iskontolu fiyatları görün, koli ve adet kurallarına göre sipariş verin, cari hesabınızı ve vadelerinizi tek yerden takip edin.'),
        h('ul', null, ['Size özel iskonto ve kademeli adet fiyatları', 'Açık hesap limiti ve vade takibi', 'Hızlı sipariş: ürün kodu ve adetle toplu giriş', 'Sipariş geçmişi ve tek tıkla tekrar sipariş'].map((x) => h('li', null, ik('tik'), x)))),
      h('small', { style: 'color:#8f877b' }, 'Bayi hesabınız yoksa başvuru formunu doldurun; size dönüş yapalım.'));
    const sag = h('div', { class: 'giris-sag' });
    rc($app, h('div', { class: 'giris' }, sol, sag));
    const ciz = (s) => {
      const tab = h('div', { class: 'sekme', role: 'tablist' }, h('button', { class: s === 'g' ? 'on' : '', onclick: () => ciz('g') }, 'Giriş yap'), h('button', { class: s === 'b' ? 'on' : '', onclick: () => ciz('b') }, 'Bayi başvurusu'));
      const msj = h('div', { role: 'alert' });
      if (s === 'g') {
        const e = h('input', { type: 'email', autocomplete: 'username', required: true, id: 'ge' }), p = h('input', { type: 'password', autocomplete: 'current-password', required: true, id: 'gp' });
        const btn = h('button', { class: 'btn ana-b', type: 'submit', style: 'width:100%' }, 'Giriş yap');
        const f = h('form', { class: 'giris-form', onsubmit: async (ev) => { ev.preventDefault(); rc(msj, ); try { await bekle(btn, async () => { const d = await api('/giris', { eposta: e.value, sifre: p.value }); CSRF = d.csrf; await benYenile(); KATALOG = null; yol(); }); } catch (x) { rc(msj, h('div', { class: 'not-k k' }, x.message)); } } },
          h('h2', { style: 'margin-top:0' }, 'Bayi girişi'), tab, h('div', { class: 'alan' }, h('label', { for: 'ge' }, 'E-posta'), e), h('div', { class: 'alan' }, h('label', { for: 'gp' }, 'Şifre'), p), msj, btn,
          h('p', { class: 'solgun', style: 'font-size:13.5px;margin-top:16px' }, 'Şifrenizi unuttuysanız bize ulaşın; yeni şifre tanımlayalım.'));
        rc(sag, f); e.focus();
      } else {
        const F = {}; const al = (k, et, tip, ek) => h('div', { class: 'alan' }, h('label', { for: 'b' + k }, et), F[k] = h(tip === 'ta' ? 'textarea' : 'input', { id: 'b' + k, type: tip || 'text', ...(ek || {}) }));
        const kv = h('input', { type: 'checkbox' }), btn = h('button', { class: 'btn ana-b', type: 'submit', style: 'width:100%' }, 'Başvuruyu gönder');
        const f = h('form', { class: 'giris-form', onsubmit: async (ev) => { ev.preventDefault(); rc(msj, ); try { await bekle(btn, () => api('/basvuru', { firma: F.firma.value, yetkili: F.yetkili.value, tel: F.tel.value, eposta: F.eposta.value, il: F.il.value, vergi_no: F.vn.value, not: F.not.value, kvkk: kv.checked })); rc(f, h('h2', { style: 'margin-top:0' }, 'Başvurunuz alındı'), h('p', { class: 'alt' }, 'Başvurunuzu inceleyip size telefon ya da e-postayla dönüş yapacağız. Hesabınız açılınca bu sayfadan giriş yapabilirsiniz.'), h('button', { class: 'btn', type: 'button', onclick: () => ciz('g') }, 'Giriş ekranına dön')); } catch (x) { rc(msj, h('div', { class: 'not-k k' }, x.message)); } } },
          h('h2', { style: 'margin-top:0' }, 'Bayimiz olun'), tab, al('firma', 'Firma adı', 'text', { required: true }), al('yetkili', 'Yetkili adı soyadı', 'text', { required: true }),
          h('div', { class: 'izgara2' }, al('tel', 'Cep telefonu', 'tel', { required: true, autocomplete: 'tel' }), al('eposta', 'E-posta', 'email', { required: true })),
          h('div', { class: 'izgara2' }, al('il', 'İl'), al('vn', 'Vergi no', 'text', { inputMode: 'numeric' })), al('not', 'Kısaca işletmeniz (isteğe bağlı)', 'ta'),
          h('label', { class: 'onay', style: 'margin-bottom:14px' }, kv, h('span', null, 'Bilgilerimin bayilik başvurusunu değerlendirmek ve benimle iletişime geçmek için işlenmesini kabul ediyorum.')), msj, btn);
        rc(sag, f);
      }
    };
    ciz(sekme || 'g');
  }

  // ---------- özet (ana sayfa) ----------
  async function ozet() {
    const [S, C] = await Promise.all([api('/siparisler'), api('/cari')]);
    const c = BEN.cari, H = BEN.hesap;
    const bekleyen = S.siparisler.filter((x) => ['odeme_bekliyor', 'onay_bekliyor', 'hazirlaniyor', 'kargoda'].includes(x.durum));
    duzen('ozet', [
      h('div', { class: 'bas' }, h('div', null, h('h1', null, 'Merhaba, ' + (BEN.yetkili || BEN.firma)), h('p', { class: 'alt' }, BEN.firma)),
        h('div', { class: 'satir-a' }, h('a', { class: 'btn', href: '#/hizli' }, ik('simsek'), 'Hızlı sipariş'), h('a', { class: 'btn ana-b', href: '#/urunler' }, 'Ürünlere git'))),
      h('div', { class: 'ozet-sira' },
        h('div', null, h('em', null, 'Cari bakiye'), h('strong', null, tl(c.bakiye)), h('small', null, c.bakiye > 0 ? 'Borcunuz' : c.bakiye < 0 ? 'Alacağınız' : 'Borcunuz yok')),
        h('div', { class: c.vadesi_gecen > 0 ? 'kotu' : '' }, h('em', null, 'Vadesi geçen'), h('strong', null, tl(c.vadesi_gecen)), h('small', null, c.vadesi_gecen > 0 ? c.gecikme_gun + ' gün gecikme' : 'Gecikme yok')),
        h('div', null, h('em', null, 'Yaklaşan ödeme (7 gün)'), h('strong', null, tl(c.yaklasan)), h('small', null, c.yaklasan_vade ? 'İlk vade ' + tarih(c.yaklasan_vade) : 'Yaklaşan vade yok')),
        h('div', { class: H.tip === 'pesin' ? '' : 'iyi' }, h('em', null, 'Kullanılabilir limit'), h('strong', null, H.tip === 'pesin' ? 'Peşin' : c.kullanilabilir == null ? 'Limitsiz' : tl(c.kullanilabilir)), h('small', null, H.tip === 'limitli' ? 'Limit ' + tl(H.limit) : H.ad))),
      h('h2', null, 'Süren siparişler'),
      bekleyen.length ? siparisTablo(bekleyen.slice(0, 8)) : h('div', { class: 'kutu bos' }, h('strong', null, 'Süren siparişiniz yok'), 'Yeni sipariş için ürünlere göz atın ya da hızlı sipariş ekranını kullanın.'),
      C.acik.length ? [h('h2', null, 'Açık borçlarınız'), h('div', { class: 'kutu sik tablo-k' }, h('table', null, h('thead', null, h('tr', null, h('th', null, 'Belge'), h('th', null, 'Tarih'), h('th', null, 'Vade'), h('th', { class: 'sag' }, 'Kalan'))),
        h('tbody', null, C.acik.slice(0, 8).map((a) => h('tr', null, h('td', null, a.aciklama), h('td', null, tarih(a.t)), h('td', null, h('span', { class: 'etiket ' + (a.vade < Date.now() ? 'k' : 's') }, tarih(a.vade))), h('td', { class: 'sag kalin' }, tl(a.kalan)))))))] : null,
    ]);
  }
  function siparisTablo(L) {
    const renk = { odeme_bekliyor: 's', onay_bekliyor: 's', hazirlaniyor: '', kargoda: '', teslim: 'y', iptal: 'k' };
    return h('div', { class: 'kutu sik tablo-k' }, h('table', null, h('thead', null, h('tr', null, h('th', null, 'Sipariş no'), h('th', null, 'Tarih'), h('th', null, 'Ödeme'), h('th', null, 'Durum'), h('th', { class: 'sag' }, 'Ürün'), h('th', { class: 'sag' }, 'Tutar'))),
      h('tbody', null, L.map((x) => h('tr', { class: 'tik', onclick: () => (location.hash = '#/siparis/' + x.id) }, h('td', { class: 'kalin' }, h('a', { href: '#/siparis/' + x.id }, x.no)), h('td', null, tarih(x.t, 1)), h('td', null, x.yontem), h('td', null, h('span', { class: 'etiket ' + (renk[x.durum] || '') }, x.durum_ad)), h('td', { class: 'sag' }, x.kalem + ' kalem · ' + x.adet + ' adet'), h('td', { class: 'sag kalin' }, tl(x.genel)))))));
  }

  // ---------- ürünler ----------
  const tr = (s) => String(s || '').toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i');
  async function urunler(q) {
    const U = await katalogAl(), p = new URLSearchParams(q || ''), kat = p.get('kat') || '', marka = p.get('marka') || '', ara = p.get('q') || '';
    const katSay = new Map(); for (const u of U) katSay.set(u.kategori, (katSay.get(u.kategori) || 0) + 1);
    const markalar = [...new Set(U.map((u) => u.marka))].sort((a, b) => a.localeCompare(b, 'tr'));
    const git = (o) => { const n = new URLSearchParams({ kat, marka, q: ara, ...o }); for (const [k, v] of [...n]) if (!v) n.delete(k); location.hash = '#/urunler' + (n.toString() ? '?' + n : ''); };
    const ai = h('input', { type: 'search', placeholder: 'Ürün adı ya da kodu ara', value: ara, 'aria-label': 'Ürün ara' });
    let z; ai.addEventListener('input', () => { clearTimeout(z); z = setTimeout(() => ciz(ai.value), 160); });
    const ms = h('select', { 'aria-label': 'Marka', onchange: () => git({ marka: ms.value }) }, h('option', { value: '' }, 'Tüm markalar'), markalar.map((m) => h('option', { value: m, selected: m === marka }, m)));
    const liste = h('div', { class: 'kutu sik' }), say = h('p', { class: 'solgun', style: 'margin:0 0 10px;font-size:13.5px' });
    function ciz(a) {
      const t = tr(a), L = U.filter((u) => (!kat || u.kategori === kat) && (!marka || u.marka === marka) && (!t || tr(u.ad + ' ' + u.marka + ' ' + u.varyantlar.map((v) => v.sku + ' ' + v.ad).join(' ')).includes(t)));
      say.textContent = L.length + ' ürün';
      rc(liste, ...(L.length ? L.slice(0, 200).map(urunSatir) : [h('div', { class: 'bos' }, h('strong', null, 'Ürün bulunamadı'), 'Aramayı ya da filtreyi değiştirin.')]));
    }
    duzen('urunler', [
      h('div', { class: 'bas' }, h('div', null, h('h1', null, kat || 'Ürünler'), h('p', { class: 'alt' }, 'Fiyatlar size tanımlı iskontolarla hesaplanmıştır.'))),
      h('div', { class: 'katalog' },
        h('nav', { class: 'yan', 'aria-label': 'Kategoriler' }, h('h4', null, 'Kategoriler'), h('a', { href: '#/urunler', class: !kat ? 'on' : '', onclick: (e) => { e.preventDefault(); git({ kat: '' }); } }, 'Tümü', h('span', null, U.length)),
          [...katSay].sort((a, b) => b[1] - a[1]).map(([k, n]) => h('a', { href: '#', class: kat === k ? 'on' : '', onclick: (e) => { e.preventDefault(); git({ kat: k }); } }, k, h('span', null, n)))),
        h('div', null, h('div', { class: 'arac' }, h('div', { class: 'ara' }, ik('ara'), ai), ms), say, liste))]);
    ciz(ara);
  }
  function urunSatir(u) {
    return h('div', { class: 'urun' },
      h('a', { href: '#/urun/' + u.slug, tabIndex: -1 }, gorsel(u.img, u.ad)),
      h('div', null, h('a', { class: 'ad', href: '#/urun/' + u.slug }, u.ad), h('div', { class: 'solgun', style: 'font-size:13px' }, u.marka + (u.alt ? ' · ' + u.alt : '')), h('div', { class: 'bilgi' }, kuralEtiketleri(u.kural))),
      h('div', { class: 'secenekler' }, u.varyantlar.map((v) => secenekSatir(u, v))));
  }
  function secenekSatir(u, v) {
    const ak = adetKutusu(u.kural, u.kural.min);
    return h('div', null, h('div', { class: 'sec' },
      h('div', { class: 'vad' }, v.ad || 'Standart', h('div', { class: 'solgun', style: 'font-size:12px' }, v.sku), v.stok === 0 ? h('span', { class: 'etiket k' }, 'Stokta yok') : null),
      fiyatKutusu(v), ak.el,
      h('button', { class: 'btn koyu', type: 'button', onclick: () => sepeteEkle(v.sku, ak.deger()) }, 'Ekle')),
      v.kademeler.length ? h('div', { class: 'kademe-t' }, v.kademeler.map((k) => h('span', null, k.min + '+ adet: ' + tl(k.net / (1 + v.kdv / 100)) + ' (+%' + k.iskonto + ')'))) : null);
  }
  async function urunDetay(slug) {
    const U = await katalogAl(), u = U.find((x) => x.slug === slug);
    if (!u) return duzen('urunler', h('div', { class: 'kutu bos' }, h('strong', null, 'Ürün bulunamadı'), h('a', { href: '#/urunler' }, 'Ürünlere dön')));
    duzen('urunler', [
      h('div', { class: 'yol' }, h('a', { href: '#/urunler' }, 'Ürünler'), ' / ', h('a', { href: '#/urunler?kat=' + encodeURIComponent(u.kategori) }, u.kategori)),
      h('div', { class: 'detay' }, u.img ? h('img', { src: img(u.img, 720), alt: u.ad }) : h('div', { class: 'gorsel-y', style: 'width:100%;height:auto;aspect-ratio:1' }),
        h('div', null, h('h1', null, u.ad), h('p', { class: 'alt' }, u.marka), h('div', { class: 'bilgi', style: 'display:flex;gap:6px;flex-wrap:wrap;margin-bottom:16px' }, kuralEtiketleri(u.kural)),
          h('div', { class: 'kutu' }, h('div', { class: 'secenekler' }, u.varyantlar.map((v) => secenekSatir(u, v)))),
          u.varyantlar.some((v) => v.kademeler.length) ? h('div', { class: 'kutu' }, h('h3', null, 'Adet fiyatları'), h('div', { class: 'tablo-k' }, h('table', null,
            h('thead', null, h('tr', null, h('th', null, 'Seçenek'), h('th', { class: 'sag' }, u.kural.min + '+ adet'), u.varyantlar[0].kademeler.map((k) => h('th', { class: 'sag' }, k.min + '+ adet')))),
            h('tbody', null, u.varyantlar.map((v) => h('tr', null, h('td', null, v.ad || 'Standart'), h('td', { class: 'sag' }, tl(v.net_haric)), v.kademeler.map((k) => h('td', { class: 'sag' }, tl(k.net / (1 + v.kdv / 100)))))))), h('small', { class: 'solgun' }, 'Fiyatlar KDV hariç birim fiyattır.'))) : null,
          u.aciklama ? h('div', { class: 'kutu' }, h('h3', null, 'Ürün bilgisi'), h('div', { class: 'aciklama' }, u.aciklama)) : null))]);
  }

  // ---------- hızlı sipariş ----------
  async function hizli() {
    const U = await katalogAl();
    const dl = h('datalist', { id: 'skular' }, [...SKU.values()].map(({ u, v }) => h('option', { value: v.sku }, u.ad + (v.ad ? ' · ' + v.ad : ''))));
    const govde = h('tbody');
    const satir = (sku = '', adet = '') => {
      const s = h('input', { type: 'text', list: 'skular', value: sku, placeholder: 'Ürün kodu', 'aria-label': 'Ürün kodu' }), a = h('input', { type: 'number', min: 1, value: adet, 'aria-label': 'Adet', style: 'max-width:110px' });
      const ad = h('td', { class: 'solgun' }), fy = h('td', { class: 'sag' });
      const guncel = () => { const x = SKU.get(s.value.trim()); rc(ad, x ? h('span', { style: 'color:var(--metin)' }, x.u.ad + (x.v.ad ? ' · ' + x.v.ad : '')) : s.value ? h('span', { class: 'borc' }, 'Kod bulunamadı') : ''); if (x) { const k = x.u.kural; ad.append(h('div', { style: 'font-size:12px' }, k.sadece_koli ? 'Koli: ' + k.koli + ' adet' : k.min > 1 ? 'En az ' + k.min : '')); if (!a.value) a.value = k.min; else a.value = duzelt(k, a.value); fy.textContent = tl(x.v.net_haric) + ' + KDV'; } else fy.textContent = ''; };
      s.addEventListener('change', guncel); a.addEventListener('change', guncel);
      const tr_ = h('tr', null, h('td', null, s), ad, h('td', null, a), fy, h('td', null, h('button', { class: 'btn sade kucuk', type: 'button', 'aria-label': 'Satırı sil', onclick: () => tr_.remove() }, ik('cop'))));
      govde.append(tr_); if (sku) guncel(); return s;
    };
    for (let i = 0; i < 5; i++) satir();
    const yap = h('textarea', { placeholder: 'Her satıra: ÜRÜN-KODU adet\nörn.\nHG-BAR-05L 24\nHG-BAR-10L 12', rows: 5 });
    const ekle = () => {
      let n = 0, hatali = [];
      for (const tr_ of govde.children) { const [s, a] = tr_.querySelectorAll('input'); const x = SKU.get(s.value.trim()); if (!s.value.trim()) continue; if (!x || !(+a.value > 0)) { hatali.push(s.value); continue; } sepeteEkle(x.v.sku, duzelt(x.u.kural, a.value), true); n++; }
      if (hatali.length) bildir('Eklenemedi: ' + hatali.join(', '), true);
      if (n) { bildir(n + ' ürün sepete eklendi'); location.hash = '#/sepet'; }
    };
    duzen('hizli', [
      h('div', { class: 'bas' }, h('div', null, h('h1', null, 'Hızlı sipariş'), h('p', { class: 'alt' }, 'Ürün kodunu yazın ya da listeden seçin, adedi girin. Adetler koli ve en az adet kuralına göre kendiliğinden düzeltilir.'))),
      dl,
      h('div', { class: 'kutu sik tablo-k' }, h('table', { class: 'hizli' }, h('thead', null, h('tr', null, h('th', { style: 'width:220px' }, 'Ürün kodu'), h('th', null, 'Ürün'), h('th', { style: 'width:130px' }, 'Adet'), h('th', { class: 'sag' }, 'Birim fiyat'), h('th', { style: 'width:50px' }))), govde)),
      h('div', { class: 'satir-a', style: 'margin:12px 0 26px' }, h('button', { class: 'btn', type: 'button', onclick: () => satir().focus() }, ik('arti'), 'Satır ekle'), h('button', { class: 'btn ana-b', type: 'button', onclick: ekle }, ik('sepet'), 'Sepete ekle')),
      h('div', { class: 'kutu' }, h('h3', null, 'Listeden yapıştır'), h('p', { class: 'alt', style: 'margin-bottom:10px' }, 'Excel ya da not defterinden kod ve adet sütunlarını kopyalayıp buraya yapıştırın.'), yap,
        h('div', { style: 'margin-top:10px' }, h('button', { class: 'btn', type: 'button', onclick: () => { let n = 0; for (const s of yap.value.split(/\n/)) { const m = s.trim().match(/^(\S+)[\s;,\t]+(\d+)/); if (m) { satir(m[1], m[2]); n++; } } for (const tr_ of [...govde.children]) if (!tr_.querySelector('input').value) tr_.remove(); yap.value = ''; bildir(n + ' satır tabloya aktarıldı'); } }, 'Tabloya aktar'))),
    ]);
    void U;
  }

  // ---------- sepet ----------
  async function sepet() {
    await katalogAl();
    const L = sepetAl();
    if (!L.length) return duzen('', [h('h1', null, 'Sepet'), h('div', { class: 'kutu bos', style: 'margin-top:16px' }, h('strong', null, 'Sepetiniz boş'), 'Ürünler ya da hızlı sipariş ekranından ürün ekleyin.', h('div', { style: 'margin-top:14px' }, h('a', { class: 'btn ana-b', href: '#/urunler' }, 'Ürünlere git')))]);
    let S; try { S = await api('/sepet', { satirlar: L }); } catch (e) { if (e.message === 'oturum') return; throw e; }
    const adresler = BEN.adresler || [];
    let secili = (S.yontemler.find((y) => y.acik) || {}).id;
    const yonK = h('div'), adrS = h('select', { 'aria-label': 'Teslimat adresi' }, adresler.map((a) => h('option', { value: a.id }, (a.baslik ? a.baslik + ' · ' : '') + a.il + ' ' + a.ilce)));
    const notA = h('textarea', { placeholder: 'Sipariş notu (isteğe bağlı)', rows: 3, maxLength: 600 }), msj = h('div', { role: 'alert' });
    const cizYon = () => rc(yonK, ...S.yontemler.map((y) => h('label', { class: 'yontem' + (y.id === secili ? ' on' : '') + (y.acik ? '' : ' kapali') },
      h('input', { type: 'radio', name: 'yon', value: y.id, checked: y.id === secili, disabled: !y.acik, onchange: () => { secili = y.id; cizYon(); } }), h('span', null, h('strong', null, y.ad), h('small', null, y.not)))));
    cizYon();
    const onay = h('button', { class: 'btn ana-b', type: 'button', style: 'width:100%;min-height:46px', disabled: S.hatalar.length > 0 }, 'Siparişi onayla');
    onay.addEventListener('click', () => bekle(onay, async () => {
      rc(msj, );
      try { const d = await api('/siparis', { satirlar: L, yontem: secili, adres: adrS.value || null, not: notA.value, beklenen: S.genel }); localStorage.removeItem(sk()); sayac(); await benYenile(); bildir('Siparişiniz alındı: ' + d.no); location.hash = '#/siparis/' + d.id + '?yeni=1'; }
      catch (e) { if (e.d && e.d.yeniden) { bildir(e.message, true); return sepet(); } rc(msj, h('div', { class: 'not-k k' }, e.message)); }
    }));
    const degistir = (sku, adet) => { const M = sepetAl(), x = M.find((y) => y.sku === sku); if (x) x.adet = adet; sepetYaz(M); sepet(); };
    duzen('', [
      h('div', { class: 'bas' }, h('div', null, h('h1', null, 'Sepet'), h('p', { class: 'alt' }, S.kalemler.length + ' kalem · ' + S.adet + ' adet')), h('button', { class: 'btn sade', type: 'button', onclick: () => { sepetYaz([]); sepet(); } }, ik('cop'), 'Sepeti boşalt')),
      h('div', { class: 'sepet' },
        h('div', null, h('div', { class: 'kutu sik' }, S.kalemler.map((k) => { const ak = adetKutusu(k.kural, k.adet, (a) => degistir(k.sku, a)); return h('div', { class: 'urun' }, gorsel(k.img, k.ad),
          h('div', null, h('a', { class: 'ad', href: '#/urun/' + k.slug }, k.ad), h('div', { class: 'solgun', style: 'font-size:13px' }, (k.varyant || 'Standart') + ' · ' + k.sku), h('div', { class: 'bilgi' }, kuralEtiketleri(k.kural)),
            k.hata ? h('div', { class: 'hata-s' }, k.hata) : null, k.sonraki ? h('div', { class: 'sonraki' }, (k.sonraki.min - k.adet) + ' adet daha eklerseniz ek %' + k.sonraki.iskonto + ' kademe iskontosu uygulanır.') : null),
          h('div', { class: 'secenekler' }, h('div', { class: 'sec' }, h('div', { class: 'fiyat' }, h('small', null, 'Birim'), h('strong', { style: 'font-size:14.5px' }, tl(k.net_haric)), h('small', null, k.ozel ? 'Size özel fiyat' : '%' + k.bayi_iskonto + (k.kademe_iskonto ? ' + %' + k.kademe_iskonto : '') + ' iskonto')),
            h('div', { class: 'fiyat' }, h('small', null, 'Tutar (KDV hariç)'), h('strong', null, tl(k.tutar_haric))), ak.el, h('button', { class: 'btn sade', type: 'button', 'aria-label': 'Sepetten çıkar', onclick: () => degistir(k.sku, 0) }, ik('cop'))))); })),
          S.hatalar.filter((x) => !x.sku || !S.kalemler.some((k) => k.sku === x.sku)).map((x) => h('div', { class: 'not-k k' }, (x.sku ? x.sku + ': ' : '') + x.hata))),
        h('aside', { class: 'toplam kutu' }, h('h3', null, 'Sipariş özeti'),
          h('dl', null, h('dt', null, 'Liste toplamı'), h('dd', null, h('s', { class: 'solgun' }, tl(S.liste))), h('dt', null, 'İskonto'), h('dd', { class: 'alacak' }, '− ' + tl(S.iskonto)), h('dt', null, 'Ara toplam (KDV hariç)'), h('dd', null, tl(S.ara)), h('dt', null, 'KDV'), h('dd', null, tl(S.kdv)),
            h('dt', null, 'Kargo'), h('dd', null, S.kargo ? tl(S.kargo) : 'Ücretsiz'), h('dt', { class: 'genel' }, 'Genel toplam'), h('dd', { class: 'genel' }, tl(S.genel))),
          h('h3', null, 'Ödeme'), yonK,
          adresler.length ? [h('h3', { style: 'margin-top:14px' }, 'Teslimat adresi'), adrS] : h('div', { class: 'not-k s' }, 'Kayıtlı teslimat adresiniz yok. ', h('a', { href: '#/hesap' }, 'Adres ekleyin'), ' ya da sipariş notuna yazın.'),
          h('div', { style: 'margin-top:12px' }, notA), msj, h('div', { style: 'margin-top:10px' }, onay)))]);
  }

  // ---------- siparişler ----------
  async function siparisler() { const d = await api('/siparisler'); duzen('siparisler', [h('h1', null, 'Siparişlerim'), h('p', { class: 'alt' }, 'Son 200 sipariş'), d.siparisler.length ? siparisTablo(d.siparisler) : h('div', { class: 'kutu bos' }, h('strong', null, 'Henüz siparişiniz yok'))]); }
  async function siparisDetay(id, q) {
    const d = await api('/siparis/' + id), x = d.siparis, yeni = /yeni=1/.test(q || '');
    const hv = (d.havale && d.havale.hesaplar) || [];
    duzen('siparisler', [
      h('div', { class: 'yol' }, h('a', { href: '#/siparisler' }, 'Siparişlerim'), ' / ' + x.no),
      h('div', { class: 'bas' }, h('div', null, h('h1', null, 'Sipariş ' + x.no), h('p', { class: 'alt' }, tarih(x.t, 1) + ' · ' + x.yontem_ad)),
        h('div', { class: 'satir-a' }, h('span', { class: 'etiket ' + (x.durum === 'teslim' ? 'y' : x.durum === 'iptal' ? 'k' : 's') }, x.durum_ad),
          h('button', { class: 'btn', type: 'button', onclick: () => { for (const k of x.kalemler) if (SKU.size === 0 || SKU.has(k.sku)) sepeteEkle(k.sku, k.adet, true); bildir('Ürünler sepete eklendi'); location.hash = '#/sepet'; } }, ik('tekrar'), 'Tekrar sipariş ver'),
          h('button', { class: 'btn sade', type: 'button', onclick: () => print() }, ik('yazdir'), 'Yazdır'))),
      yeni ? h('div', { class: 'not-k y' }, 'Siparişiniz alındı. ' + (x.durum === 'odeme_bekliyor' ? 'Ödemeniz hesabımıza geçince sipariş onaylanıp hazırlanacak.' : x.durum === 'onay_bekliyor' ? 'Siparişiniz onaylanınca hazırlanacak.' : 'Siparişiniz hazırlanıyor.')) : null,
      x.durum === 'odeme_bekliyor' && x.yontem === 'havale' ? h('div', { class: 'kutu' }, h('h3', null, 'Havale / EFT bilgileri'), hv.length ? hv.map((b) => h('p', { style: 'margin:0 0 8px' }, h('strong', null, b.banka), ' · ' + b.alici, h('br'), h('span', { style: 'font-family:ui-monospace,monospace' }, b.iban))) : h('p', { class: 'alt' }, 'Banka hesap bilgilerimiz size ayrıca iletilecek.'), h('p', { class: 'solgun', style: 'margin:6px 0 0' }, 'Açıklamaya sipariş numarasını (' + x.no + ') yazın. Tutar: ' + tl(x.toplam.genel))) : null,
      x.durum === 'odeme_bekliyor' && x.yontem === 'kart' ? h('div', { class: 'not-k s' }, 'Kartla ödeme linkiniz cep telefonunuza gönderilecek. Ödeme alınınca sipariş onaylanır.') : null,
      h('div', { class: 'sepet', style: 'margin-top:16px' },
        h('div', { class: 'kutu sik tablo-k' }, h('table', null, h('thead', null, h('tr', null, h('th', null, 'Ürün'), h('th', { class: 'sag' }, 'Adet'), h('th', { class: 'sag' }, 'Birim (KDV hariç)'), h('th', { class: 'sag' }, 'İskonto'), h('th', { class: 'sag' }, 'Tutar (KDV hariç)'))),
          h('tbody', null, x.kalemler.map((k) => h('tr', null, h('td', null, h('div', { class: 'kalin' }, k.ad), h('div', { class: 'solgun', style: 'font-size:12.5px' }, (k.varyant || 'Standart') + ' · ' + k.sku)), h('td', { class: 'sag' }, k.adet), h('td', { class: 'sag' }, tl(k.net_haric)), h('td', { class: 'sag solgun' }, k.ozel ? 'Özel fiyat' : '%' + k.bayi_iskonto + (k.kademe_iskonto ? ' + %' + k.kademe_iskonto : '')), h('td', { class: 'sag kalin' }, tl(k.tutar_haric))))))),
        h('aside', { class: 'kutu' }, h('h3', null, 'Tutar'), h('div', { class: 'toplam', style: 'position:static' }, h('dl', null, h('dt', null, 'Ara toplam'), h('dd', null, tl(x.toplam.ara)), h('dt', null, 'KDV'), h('dd', null, tl(x.toplam.kdv)), h('dt', null, 'Kargo'), h('dd', null, x.toplam.kargo ? tl(x.toplam.kargo) : 'Ücretsiz'), h('dt', { class: 'genel' }, 'Genel toplam'), h('dd', { class: 'genel' }, tl(x.toplam.genel)))),
          x.vade ? h('p', { class: 'solgun' }, 'Vade: ' + tarih(x.vade)) : null, x.kargo && x.kargo.firma ? h('p', null, 'Kargo: ' + x.kargo.firma + (x.kargo.takip ? ' · ' + x.kargo.takip : '')) : null,
          x.adres ? [h('h3', { style: 'margin-top:14px' }, 'Teslimat'), h('p', { class: 'alt', style: 'margin:0' }, [x.adres.ad, x.adres.adres, x.adres.ilce + ' / ' + x.adres.il].filter(Boolean).join('\n'))] : null,
          h('h3', { style: 'margin-top:14px' }, 'Geçmiş'), x.gecmis.slice().reverse().map((g) => h('div', { style: 'font-size:13.5px;margin-bottom:6px' }, h('div', null, g.olay), h('div', { class: 'solgun' }, tarih(g.t, 1))))))]);
  }

  // ---------- cari ----------
  async function cari() {
    const d = await api('/cari'), c = d.ozet, TUR = { siparis: 'Sipariş', odeme: 'Ödeme', iade: 'İade', duzeltme: 'Düzeltme', acilis: 'Açılış' };
    duzen('cari', [
      h('div', { class: 'bas' }, h('div', null, h('h1', null, 'Cari hesap ekstresi'), h('p', { class: 'alt' }, BEN.firma + ' · ' + BEN.hesap.ad + (BEN.hesap.vade_gun ? ' · ' + BEN.hesap.vade_gun + ' gün vade' : ''))), h('button', { class: 'btn', type: 'button', onclick: () => print() }, ik('yazdir'), 'Ekstreyi yazdır')),
      h('div', { class: 'ozet-sira' }, h('div', null, h('em', null, 'Bakiye'), h('strong', null, tl(c.bakiye))), h('div', { class: c.vadesi_gecen > 0 ? 'kotu' : '' }, h('em', null, 'Vadesi geçen'), h('strong', null, tl(c.vadesi_gecen)), c.gecikme_gun ? h('small', null, c.gecikme_gun + ' gün') : null),
        h('div', null, h('em', null, 'Yaklaşan (7 gün)'), h('strong', null, tl(c.yaklasan))), h('div', null, h('em', null, 'Kullanılabilir limit'), h('strong', null, BEN.hesap.tip === 'pesin' ? 'Peşin' : c.kullanilabilir == null ? 'Limitsiz' : tl(c.kullanilabilir)))),
      h('h2', null, 'Hesap hareketleri'),
      d.hareketler.length ? h('div', { class: 'kutu sik tablo-k' }, h('table', null, h('thead', null, h('tr', null, h('th', null, 'Tarih'), h('th', null, 'Tür'), h('th', null, 'Açıklama'), h('th', null, 'Vade'), h('th', { class: 'sag' }, 'Borç'), h('th', { class: 'sag' }, 'Alacak'), h('th', { class: 'sag' }, 'Bakiye'))),
        h('tbody', null, d.hareketler.map((x) => h('tr', null, h('td', null, tarih(x.t)), h('td', null, TUR[x.tur] || x.tur), h('td', null, x.aciklama), h('td', { class: 'solgun' }, x.vade && x.borc ? tarih(x.vade) : ''), h('td', { class: 'sag borc' }, x.borc ? tl(x.borc) : ''), h('td', { class: 'sag alacak' }, x.alacak ? tl(x.alacak) : ''), h('td', { class: 'sag kalin' }, tl(x.bakiye))))))) : h('div', { class: 'kutu bos' }, h('strong', null, 'Hesap hareketi yok')),
    ]);
  }

  // ---------- hesabım ----------
  function hesap() {
    const A = (BEN.adresler || []).map((a) => ({ ...a })), ak = h('div');
    const cizA = () => rc(ak, ...A.map((a, i) => h('div', { class: 'kutu', style: 'margin-bottom:10px' },
      h('div', { class: 'izgara2' }, ['baslik:Adres adı', 'ad:Teslim alacak kişi', 'tel:Telefon', 'il:İl', 'ilce:İlçe'].map((s) => { const [k, et] = s.split(':'); return h('div', { class: 'alan' }, h('label', null, et), h('input', { type: 'text', value: a[k] || '', oninput: (e) => (a[k] = e.target.value) })); })),
      h('div', { class: 'alan' }, h('label', null, 'Açık adres'), h('textarea', { rows: 2, value: a.adres || '', oninput: (e) => (a.adres = e.target.value) })), h('button', { class: 'btn tehlike kucuk', type: 'button', onclick: () => { A.splice(i, 1); cizA(); } }, 'Adresi sil'))));
    cizA();
    const kaydet = h('button', { class: 'btn ana-b', type: 'button' }, 'Adresleri kaydet');
    kaydet.onclick = () => bekle(kaydet, async () => { try { const d = await api('/adres', { adresler: A }); BEN.adresler = d.adresler; bildir('Adresler kaydedildi'); } catch (e) { bildir(e.message, true); } });
    const e1 = h('input', { type: 'password', autocomplete: 'current-password' }), e2 = h('input', { type: 'password', autocomplete: 'new-password' }), sb = h('button', { class: 'btn', type: 'button' }, 'Şifreyi değiştir');
    sb.onclick = () => bekle(sb, async () => { try { const d = await api('/sifre', { eski: e1.value, yeni: e2.value }); CSRF = d.csrf; e1.value = e2.value = ''; bildir('Şifreniz değiştirildi'); } catch (e) { bildir(e.message, true); } });
    const bilgi = (et, v) => [h('dt', null, et), h('dd', null, v || '—')];
    duzen('', [h('h1', null, 'Hesabım'), h('p', { class: 'alt' }, 'Firma bilgilerinizde değişiklik için bizimle iletişime geçin' + (AYAR.telefon ? ' (' + AYAR.telefon + ')' : '') + '.'),
      h('div', { class: 'sepet' }, h('div', null, h('h2', { style: 'margin-top:0' }, 'Teslimat adresleri'), ak, h('div', { class: 'satir-a' }, h('button', { class: 'btn', type: 'button', onclick: () => { A.push({ baslik: '', ad: BEN.yetkili, tel: BEN.tel, il: BEN.il, ilce: BEN.ilce, adres: '' }); cizA(); } }, ik('arti'), 'Adres ekle'), kaydet)),
        h('aside', null, h('div', { class: 'kutu' }, h('h3', null, 'Firma'), h('div', { class: 'toplam', style: 'position:static' }, h('dl', null, bilgi('Firma', BEN.firma), bilgi('Yetkili', BEN.yetkili), bilgi('E-posta', BEN.eposta), bilgi('Telefon', BEN.tel), bilgi('Vergi', [BEN.vergi_dairesi, BEN.vergi_no].filter(Boolean).join(' · ')), bilgi('Hesap', BEN.hesap.ad), bilgi('İskonto', '%' + BEN.iskonto + Object.entries(BEN.marka_iskonto || {}).map(([m, o]) => ' · ' + m + ' %' + o).join(''))))),
          h('div', { class: 'kutu' }, h('h3', null, 'Şifre'), h('div', { class: 'alan' }, h('label', null, 'Mevcut şifre'), e1), h('div', { class: 'alan' }, h('label', null, 'Yeni şifre'), e2, h('span', { class: 'ip' }, 'En az 8 karakter, harf ve rakam')), sb),
          h('div', { class: 'kutu' }, h('button', { class: 'btn tehlike', type: 'button', onclick: async () => { await api('/cikis', {}).catch(() => 0); BEN = null; KATALOG = null; girisSayfa(); } }, ik('cikis'), 'Çıkış yap'))))]);
  }

  // ---------- yönlendirme ----------
  async function yol() {
    if (!BEN) return girisSayfa();
    const [p, q] = (location.hash.slice(1) || '/').split('?'), r = p.split('/').filter(Boolean);
    try {
      if (!r.length) await ozet();
      else if (r[0] === 'urunler') await urunler(q);
      else if (r[0] === 'urun') await urunDetay(decodeURIComponent(r[1] || ''));
      else if (r[0] === 'hizli') await hizli();
      else if (r[0] === 'sepet') await sepet();
      else if (r[0] === 'siparisler') await siparisler();
      else if (r[0] === 'siparis') { await katalogAl(); await siparisDetay(r[1], q); }
      else if (r[0] === 'cari') await cari();
      else if (r[0] === 'hesap') hesap();
      else await ozet();
    } catch (e) { if (e.message !== 'oturum') duzen('', h('div', { class: 'kutu bos' }, h('strong', null, 'Sayfa açılamadı'), e.message)); }
  }
  window.addEventListener('hashchange', yol);
  (async () => { try { await benYenile(); } catch (e) { BEN = null; } yol(); })();
})();
