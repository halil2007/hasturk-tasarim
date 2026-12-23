// HasTürk Bayi — yönetim arayüzü (bayiler, iskonto, açık hesap, siparişler, ürün kuralları, hatırlatma, ayarlar).
(function () {
  'use strict';
  const $app = document.getElementById('app');
  let CSRF = '', BEN = null, URUNLER = null;

  const rc = (el, ...c) => el.replaceChildren(...c.flat(9).filter((x) => x != null && x !== false));
  addEventListener('hashchange', () => document.querySelectorAll('.cekmece').forEach((x) => x.remove()));
  function h(t, a, ...c) {
    const e = document.createElement(t);
    if (a) for (const k in a) { const v = a[k]; if (v == null || v === false) continue; if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v === true ? '' : v); }
    for (const x of c.flat(9)) if (x != null && x !== false) e.append(x.nodeType ? x : document.createTextNode(String(x)));
    return e;
  }
  const IK = {
    pano: '<path d="M4 13h6V4H4zM14 20h6v-9h-6zM14 4h6v4h-6zM4 20h6v-3H4z"/>', kul: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c1-3.5 3.5-5.5 6.5-5.5s5.5 2 6.5 5.5M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5c2 .8 3.2 2.6 3.8 5.5"/>',
    kutu: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/>', etiket: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.3"/>', zil: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4"/>',
    ayar: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    form: '<path d="M7 3h10l4 4v14H3V3h4"/><path d="M8 12h8M8 16h5M8 8h4"/>', arti: '<path d="M12 5v14M5 12h14"/>', cop: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>', menu: '<path d="M4 7h16M4 12h16M4 17h16"/>', cikis: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H4"/>', dis: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  };
  const ik = (n) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'i'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = IK[n]; return s; };
  const tl = (n) => (+n || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' TL';
  const tarih = (t, saat) => t ? new Date(t).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul', day: '2-digit', month: '2-digit', year: 'numeric', ...(saat ? { hour: '2-digit', minute: '2-digit' } : {}) }) : '—';
  const gunStr = (t) => t ? new Date(t + 3 * 3600e3).toISOString().slice(0, 10) : '';
  const img = (p, w = 180) => { if (!p) return ''; const [a, b] = String(p).split('/'); return 'https://cdn.myikas.com/images/dcff75f6-d4ea-4a7a-8726-d44f86a1aac5/' + a + '/' + w + '/' + encodeURIComponent(b || 'image') + '.webp'; };
  function bildir(m, kotu) { document.querySelectorAll('.bildirim').forEach((x) => x.remove()); const e = h('div', { class: 'bildirim' + (kotu ? ' k' : ''), role: 'status' }, m); document.body.append(e); setTimeout(() => e.remove(), 3400); }
  async function api(yol, govde, yontem) {
    const r = await fetch('/api/y' + yol, { method: yontem || (govde ? 'POST' : 'GET'), headers: { 'Content-Type': 'application/json', 'X-CSRF': CSRF }, body: govde ? JSON.stringify(govde) : undefined, credentials: 'same-origin' });
    const d = await r.json().catch(() => ({ hata: 'Sunucuya ulaşılamadı.' }));
    if (r.status === 401 && !/^\/(giris|kurulum|durum)/.test(yol)) { BEN = null; giris(); throw new Error('oturum'); }
    if (!r.ok) throw new Error(d.hata || 'İşlem yapılamadı.');
    return d;
  }
  async function bekle(btn, is) { btn.disabled = true; btn.classList.add('bekle'); try { return await is(); } catch (e) { if (e.message !== 'oturum') bildir(e.message, true); } finally { btn.disabled = false; btn.classList.remove('bekle'); } }
  // İkinci tıklamada onaylanan düğme (tarayıcı onay penceresi kullanılmaz)
  function onayliBtn(et, onEt, sinif, is) { const b = h('button', { class: 'btn ' + (sinif || ''), type: 'button' }, et); let z; b.onclick = () => { if (b.dataset.o) { delete b.dataset.o; clearTimeout(z); b.textContent = et; return bekle(b, is); } b.dataset.o = 1; b.textContent = onEt; z = setTimeout(() => { delete b.dataset.o; b.textContent = et; }, 3500); }; return b; }
  const alan = (et, el, ip) => h('div', { class: 'alan' }, h('label', null, et), el, ip ? h('span', { class: 'ip' }, ip) : null);
  const inp = (v, ek) => h('input', { type: 'text', value: v == null ? '' : v, ...(ek || {}) });
  const sayiInp = (v, ek) => h('input', { type: 'number', inputMode: 'decimal', value: v == null ? '' : v, step: 'any', ...(ek || {}) });
  const sec = (v, S) => h('select', null, Object.entries(S).map(([k, et]) => h('option', { value: k, selected: k === v }, et)));
  const kutuOnay = (v, et) => { const c = h('input', { type: 'checkbox', checked: !!v }); return { el: h('label', { class: 'onay', style: 'margin-bottom:12px' }, c, h('span', null, et)), c }; };
  function cekmece(icerik) { const k = h('div', { class: 'cekmece', onclick: (e) => { if (e.target === k) k.remove(); } }, h('div', { role: 'dialog', 'aria-modal': 'true' }, icerik)); document.body.append(k); const kapat = () => k.remove(); document.addEventListener('keydown', function es(e) { if (e.key === 'Escape') { kapat(); document.removeEventListener('keydown', es); } }); return kapat; }
  const HESAP = { pesin: 'Peşin (kapalı hesap)', limitli: 'Açık hesap (limitli)', sinirsiz: 'Açık hesap (limitsiz)' };
  const DURUM = { odeme_bekliyor: 'Ödeme bekleniyor', onay_bekliyor: 'Onay bekliyor', hazirlaniyor: 'Hazırlanıyor', kargoda: 'Kargoda', teslim: 'Teslim edildi', iptal: 'İptal edildi' };
  const DRENK = { odeme_bekliyor: 's', onay_bekliyor: 's', teslim: 'y', iptal: 'k' };

  // ---------- düzen ----------
  function duzen(aktif, icerik) {
    const M = [['#/', 'pano', 'Özet', 'ozet'], ['#/siparisler', 'kutu', 'Siparişler', 'siparisler'], ['#/bayiler', 'kul', 'Bayiler', 'bayiler'], ['#/urunler', 'etiket', 'Ürün kuralları', 'urunler'], ['#/hatirlatma', 'zil', 'Ödeme hatırlatma', 'hatirlatma'], ['#/basvurular', 'form', 'Başvurular', 'basvurular'], ['#/ayarlar', 'ayar', 'Ayarlar', 'ayarlar']];
    const yan = h('nav', { class: 'yon-yan', 'aria-label': 'Yönetim menüsü' },
      h('a', { class: 'logo', href: '#/' }, h('b', null, 'H'), h('span', null, 'HasTürk Bayi', h('small', null, 'Yönetim'))),
      M.map(([u, i, ad, k]) => h('a', { href: u, class: aktif === k ? 'on' : '', onclick: () => yan.classList.remove('acik') }, ik(i), ad)),
      h('div', { class: 'ayrac', style: 'background:#38342f' }),
      h('a', { href: '/', target: '_blank', rel: 'noopener' }, ik('dis'), 'Bayi sitesini aç'),
      h('a', { href: '#', onclick: async (e) => { e.preventDefault(); await api('/cikis', {}).catch(() => 0); BEN = null; giris(); } }, ik('cikis'), 'Çıkış (' + (BEN.ad || BEN.eposta) + ')'));
    rc($app, h('div', { class: 'yon' }, yan, h('main', { class: 'yon-ana' }, h('button', { class: 'btn sade mobil-menu', type: 'button', 'aria-label': 'Menü', onclick: () => yan.classList.add('acik'), style: 'margin-bottom:10px' }, ik('menu'), 'Menü'), icerik)));
    window.scrollTo(0, 0);
  }
  const baslik = (t, alt, sag) => h('div', { class: 'bas' }, h('div', null, h('h1', null, t), alt ? h('p', { class: 'alt' }, alt) : null), sag ? h('div', { class: 'satir-a' }, sag) : null);
  const tablo = (bas, satirlar, bos) => satirlar.length ? h('div', { class: 'kutu sik tablo-k' }, h('table', null, h('thead', null, h('tr', null, bas.map((b) => (typeof b === 'string' ? h('th', null, b) : h('th', { class: b[1] }, b[0]))))), h('tbody', null, satirlar))) : h('div', { class: 'kutu bos' }, h('strong', null, bos || 'Kayıt yok'));

  // ---------- giriş / kurulum ----------
  async function giris() {
    const d = await api('/durum'), kur = !d.kurulu, msj = h('div', { role: 'alert' });
    const F = { ad: inp('', { autocomplete: 'name' }), e: h('input', { type: 'email', autocomplete: 'username' }), p: h('input', { type: 'password', autocomplete: kur ? 'new-password' : 'current-password' }) };
    const btn = h('button', { class: 'btn ana-b', type: 'submit', style: 'width:100%' }, kur ? 'Yönetici hesabını oluştur' : 'Giriş yap');
    rc($app, h('div', { class: 'giris' }, h('div', { class: 'giris-sol' }, h('div', null, h('div', { class: 'logo', style: 'color:#fff' }, h('b', null, 'H'), h('span', null, 'HasTürk Bayi', h('small', { style: 'color:#a59c8f' }, 'Yönetim'))), h('h1', null, kur ? 'İlk kurulum' : 'Bayi yönetimi'), h('p', null, kur ? 'Sistemin sahibi olacak yönetici hesabını oluşturun. Diğer yöneticileri sonra Ayarlar’dan eklersiniz.' : 'Bayileri, iskontoları, açık hesap limitlerini ve siparişleri buradan yönetin.'))),
      h('div', { class: 'giris-sag' }, h('form', { class: 'giris-form', onsubmit: (ev) => { ev.preventDefault(); rc(msj, ); bekle(btn, async () => { try { const r = await api(kur ? '/kurulum' : '/giris', { ad: F.ad.value, eposta: F.e.value, sifre: F.p.value }); CSRF = r.csrf; await benAl(); yol(); } catch (e) { rc(msj, h('div', { class: 'not-k k' }, e.message)); } }); } },
        h('h2', { style: 'margin-top:0' }, kur ? 'Yönetici hesabı' : 'Yönetici girişi'), kur ? alan('Ad soyad', F.ad) : null, alan('E-posta', F.e), alan('Şifre', F.p, kur ? 'En az 8 karakter, harf ve rakam' : null), msj, btn))));
  }
  async function benAl() { const d = await api('/ben'); BEN = d.yonetici; CSRF = d.csrf; }

  // ---------- özet ----------
  async function ozet() {
    const d = await api('/ozet');
    duzen('ozet', [baslik('Özet', 'Bayi siparişleri ve açık hesap durumu'),
      h('div', { class: 'ozet-sira' }, h('div', null, h('em', null, 'Bugünkü sipariş'), h('strong', null, tl(d.bugun))), h('div', null, h('em', null, 'Bu ay'), h('strong', null, tl(d.ay))),
        h('div', null, h('em', null, 'Toplam alacak'), h('strong', null, tl(d.alacak)), h('small', null, d.aktif_bayi + ' aktif bayi')), h('div', { class: d.gecikmis > 0 ? 'kotu' : '' }, h('em', null, 'Vadesi geçen alacak'), h('strong', null, tl(d.gecikmis)))),
      d.bekleyen || d.basvuru ? h('div', { class: 'satir-a', style: 'margin-bottom:8px' }, d.bekleyen ? h('a', { class: 'btn', href: '#/siparisler' }, d.bekleyen + ' sipariş işlem bekliyor') : null, d.basvuru ? h('a', { class: 'btn', href: '#/basvurular' }, d.basvuru + ' bayi başvurusu') : null) : null,
      h('h2', null, 'Son siparişler'), siparisTablo(d.son),
      h('h2', null, 'Vadesi geçen bayiler'), tablo(['Bayi', ['Gecikme', 'sag'], ['Tutar', 'sag']], d.gecikenler.map((x) => h('tr', { class: 'tik', onclick: () => (location.hash = '#/bayi/' + x.id) }, h('td', { class: 'kalin' }, x.firma), h('td', { class: 'sag' }, x.gun + ' gün'), h('td', { class: 'sag borc kalin' }, tl(x.tutar)))), 'Vadesi geçen alacak yok')]);
  }
  function siparisTablo(L) {
    return tablo(['No', 'Tarih', 'Bayi', 'Ödeme', 'Durum', ['Tutar', 'sag']], L.map((x) => h('tr', { class: 'tik', onclick: () => siparisAc(x.id) },
      h('td', { class: 'kalin' }, x.no), h('td', null, tarih(x.t, 1)), h('td', null, x.firma), h('td', null, ({ cari: 'Açık hesap', havale: 'Havale', kart: 'Kart' })[x.yontem]), h('td', null, h('span', { class: 'etiket ' + (DRENK[x.durum] || '') }, DURUM[x.durum])), h('td', { class: 'sag kalin' }, tl(x.genel)))), 'Sipariş yok');
  }

  // ---------- siparişler ----------
  async function siparisler(q) {
    const p = new URLSearchParams(q || ''), d = p.get('durum') || '', L = (await api('/siparisler' + (d ? '?durum=' + d : ''))).siparisler;
    duzen('siparisler', [baslik('Siparişler', 'Bayilerin verdiği siparişler'),
      h('div', { class: 'satir-a', style: 'margin-bottom:14px' }, [['', 'Tümü'], ...Object.entries(DURUM)].map(([k, et]) => h('a', { class: 'btn kucuk ' + (k === d ? 'koyu' : ''), href: '#/siparisler' + (k ? '?durum=' + k : '') }, et))),
      siparisTablo(L)]);
  }
  async function siparisAc(id) {
    const d = await api('/siparis/' + id), x = d.siparis, kutu = h('div');
    const kapat = cekmece(kutu);
    const yenile = (s) => { Object.assign(x, s); ciz(); yol(); };
    const islem = (is, ek) => api('/siparis/' + id + '/islem', { islem: is, ...(ek || {}) }).then((r) => { bildir('Sipariş güncellendi'); yenile(r.siparis); });
    function ciz() {
      const firma = inp(x.kargo ? x.kargo.firma : ''), takip = inp(x.kargo ? x.kargo.takip : ''), neden = inp('', { placeholder: 'İptal nedeni (isteğe bağlı)' }), icNot = h('textarea', { rows: 2, value: x.ic_not || '' });
      const eylem = [];
      if (x.durum === 'onay_bekliyor') eylem.push(h('button', { class: 'btn ana-b', type: 'button', onclick: (e) => bekle(e.currentTarget, () => islem('onayla')) }, 'Siparişi onayla'));
      if (x.durum === 'odeme_bekliyor') eylem.push(onayliBtn('Ödeme alındı', 'Ödeme alındı: onaylıyor musunuz?', 'ana-b', () => islem('odeme')));
      if (x.durum === 'kargoda') eylem.push(h('button', { class: 'btn', type: 'button', onclick: (e) => bekle(e.currentTarget, () => islem('teslim')) }, 'Teslim edildi'));
      rc(kutu, 
        h('div', { class: 'bas' }, h('div', null, h('h2', { style: 'margin:0' }, 'Sipariş ' + x.no), h('p', { class: 'alt' }, tarih(x.t, 1) + ' · ' + x.firma)), h('button', { class: 'btn sade', type: 'button', onclick: kapat }, 'Kapat')),
        h('div', { class: 'satir-a', style: 'margin-bottom:14px' }, h('span', { class: 'etiket ' + (DRENK[x.durum] || '') }, x.durum_ad), h('span', { class: 'etiket' }, x.yontem_ad), x.vade ? h('span', { class: 'etiket' }, 'Vade ' + tarih(x.vade)) : null),
        eylem.length ? h('div', { class: 'satir-a', style: 'margin-bottom:16px' }, eylem) : null,
        h('div', { class: 'kutu sik tablo-k' }, h('table', null, h('thead', null, h('tr', null, h('th', null, 'Ürün'), h('th', { class: 'sag' }, 'Adet'), h('th', { class: 'sag' }, 'İskonto'), h('th', { class: 'sag' }, 'Tutar (KDV dahil)'))),
          h('tbody', null, x.kalemler.map((k) => h('tr', null, h('td', null, h('div', { class: 'kalin' }, k.ad), h('div', { class: 'solgun', style: 'font-size:12.5px' }, (k.varyant || 'Standart') + ' · ' + k.sku)), h('td', { class: 'sag' }, k.adet), h('td', { class: 'sag solgun' }, k.ozel ? 'Özel' : '%' + k.bayi_iskonto + (k.kademe_iskonto ? '+%' + k.kademe_iskonto : '')), h('td', { class: 'sag' }, tl(k.tutar))))))),
        h('div', { class: 'toplam', style: 'position:static;margin-top:14px' }, h('dl', null, h('dt', null, 'Liste toplamı'), h('dd', null, tl(x.toplam.liste)), h('dt', null, 'İskonto'), h('dd', { class: 'alacak' }, '− ' + tl(x.toplam.iskonto)), h('dt', null, 'KDV hariç'), h('dd', null, tl(x.toplam.ara)), h('dt', null, 'KDV'), h('dd', null, tl(x.toplam.kdv)), h('dt', null, 'Kargo'), h('dd', null, tl(x.toplam.kargo)), h('dt', { class: 'genel' }, 'Genel toplam'), h('dd', { class: 'genel' }, tl(x.toplam.genel)))),
        x.adres ? h('p', { class: 'alt' }, 'Teslimat: ' + [x.adres.ad, x.adres.tel, x.adres.adres, x.adres.ilce + ' / ' + x.adres.il].filter(Boolean).join(' · ')) : null,
        x.not ? h('div', { class: 'not-k s' }, 'Bayi notu: ' + x.not) : null,
        ['hazirlaniyor', 'kargoda'].includes(x.durum) ? h('div', { class: 'kutu' }, h('h3', null, 'Kargo'), h('div', { class: 'izgara2' }, alan('Kargo firması', firma), alan('Takip no', takip)), h('button', { class: 'btn koyu', type: 'button', onclick: (e) => bekle(e.currentTarget, () => islem('kargo', { firma: firma.value, takip: takip.value })) }, x.durum === 'kargoda' ? 'Kargo bilgisini güncelle' : 'Kargoya verildi')) : null,
        h('div', { class: 'kutu' }, h('h3', null, 'İç not (bayi görmez)'), icNot, h('div', { style: 'margin-top:8px' }, h('button', { class: 'btn kucuk', type: 'button', onclick: (e) => bekle(e.currentTarget, () => islem('not', { not: icNot.value })) }, 'Notu kaydet'))),
        h('h3', { style: 'margin-top:18px' }, 'Geçmiş'), x.gecmis.slice().reverse().map((g) => h('div', { style: 'font-size:13.5px;margin-bottom:6px' }, g.olay, h('span', { class: 'solgun' }, ' · ' + tarih(g.t, 1) + (g.kim ? ' · ' + g.kim : '')))),
        !['iptal', 'kargoda', 'teslim'].includes(x.durum) ? h('div', { class: 'kutu', style: 'margin-top:16px' }, h('h3', null, 'Siparişi iptal et'), h('p', { class: 'alt', style: 'margin-bottom:10px' }, x.yontem === 'cari' ? 'Cariye yazılan borç ters kayıtla kapatılır.' : 'Ödeme alınmışsa cariye iade kaydı düşülür.'), neden, h('div', { style: 'margin-top:8px' }, onayliBtn('İptal et', 'Emin misiniz? Tekrar tıklayın', 'tehlike', () => islem('iptal', { neden: neden.value })))) : null);
    }
    ciz();
  }

  // ---------- bayiler ----------
  async function bayilerSayfa() {
    const L = (await api('/bayiler')).bayiler, ara = h('input', { type: 'search', placeholder: 'Firma, yetkili, e-posta ara' }), govde = h('div');
    const ciz = () => { const t = ara.value.toLocaleLowerCase('tr'); rc(govde, tablo(['Firma', 'Hesap', ['İskonto', 'sag'], ['Bakiye', 'sag'], ['Vadesi geçen', 'sag'], ['Kullanılabilir', 'sag'], 'Son giriş'],
      L.filter((b) => !t || (b.firma + ' ' + b.yetkili + ' ' + b.eposta).toLocaleLowerCase('tr').includes(t)).map((b) => h('tr', { class: 'tik', onclick: () => (location.hash = '#/bayi/' + b.id) },
        h('td', null, h('div', { class: 'kalin' }, b.firma, !b.aktif ? h('span', { class: 'etiket k', style: 'margin-left:6px' }, 'Pasif') : null), h('div', { class: 'solgun', style: 'font-size:12.5px' }, b.yetkili + ' · ' + b.eposta)),
        h('td', null, h('span', { class: 'etiket ' + (b.hesap.tip === 'pesin' ? '' : 'y') }, b.hesap.ad), b.hesap.vade_gun ? h('div', { class: 'solgun', style: 'font-size:12.5px' }, b.hesap.vade_gun + ' gün vade') : null),
        h('td', { class: 'sag' }, '%' + b.iskonto, Object.keys(b.marka_iskonto).length ? h('div', { class: 'solgun', style: 'font-size:12px' }, Object.entries(b.marka_iskonto).map(([m, o]) => m + ' %' + o).join(', ')) : null),
        h('td', { class: 'sag kalin' }, tl(b.cari.bakiye)), h('td', { class: 'sag ' + (b.cari.vadesi_gecen > 0 ? 'borc kalin' : 'solgun') }, b.cari.vadesi_gecen > 0 ? tl(b.cari.vadesi_gecen) : '—'),
        h('td', { class: 'sag' }, b.hesap.tip === 'pesin' ? '—' : b.cari.kullanilabilir == null ? 'Limitsiz' : tl(b.cari.kullanilabilir)), h('td', { class: 'solgun' }, tarih(b.son_giris, 1)))), 'Henüz bayi yok')); };
    ara.addEventListener('input', ciz);
    duzen('bayiler', [baslik('Bayiler', L.length + ' bayi', h('a', { class: 'btn ana-b', href: '#/bayi/yeni' }, ik('arti'), 'Yeni bayi')), h('div', { class: 'arac' }, h('div', { class: 'ara' }, ara)), govde]);
    ciz();
  }
  async function bayiSayfa(id, q) {
    const yeni = id === 'yeni', U = URUNLER || (URUNLER = (await api('/urunler')).urunler), markalar = [...new Set(U.map((u) => u.marka))].sort();
    let d = { bayi: { firma: '', yetkili: '', eposta: '', tel: '', iskonto: 0, marka_iskonto: {}, ozel_fiyat: {}, hesap: { tip: 'pesin', limit: 0, vade_gun: 30, vade_engel: true }, aktif: true, adresler: [] }, hareketler: [], siparisler: [] };
    let basvuru = null;
    if (!yeni) d = await api('/bayi/' + id);
    else if (q && /basvuru=/.test(q)) { const bid = new URLSearchParams(q).get('basvuru'); const B = (await api('/basvurular')).basvurular.find((x) => x.id === bid); if (B) { basvuru = B.id; Object.assign(d.bayi, { firma: B.firma, yetkili: B.yetkili, eposta: B.eposta, tel: B.tel, il: B.il, vergi_no: B.vergi_no }); } }
    const b = d.bayi;
    const F = { firma: inp(b.firma), yetkili: inp(b.yetkili), eposta: h('input', { type: 'email', value: b.eposta || '' }), tel: h('input', { type: 'tel', value: b.tel || '' }), vd: inp(b.vergi_dairesi), vn: inp(b.vergi_no), il: inp(b.il), ilce: inp(b.ilce),
      isk: sayiInp(b.iskonto, { min: 0, max: 100 }), tip: sec(b.hesap.tip, HESAP), limit: sayiInp(b.hesap.limit, { min: 0 }), vade: sayiInp(b.hesap.vade_gun, { min: 0, max: 365 }), sifre: h('input', { type: 'text', autocomplete: 'new-password', placeholder: yeni ? 'İlk şifre' : 'Değiştirmek için yazın' }), icnot: h('textarea', { rows: 2, value: b.ic_not || '' }) };
    const engel = kutuOnay(b.hesap.vade_engel !== false, 'Vadesi geçmiş borcu varsa açık hesapla sipariş veremesin'), aktif = kutuOnay(b.aktif !== false, 'Bayi aktif (giriş yapabilir)');
    const MI = {}; const miK = h('div', { class: 'izgara3' }, markalar.map((m) => h('div', { class: 'alan' }, h('label', null, m), MI[m] = sayiInp(b.marka_iskonto[m] ?? '', { placeholder: 'Genel oran', min: 0, max: 100 }))));
    const OF = Object.entries(b.ozel_fiyat || {}).map(([sku, f]) => ({ sku, f })), ofK = h('div');
    const cizOF = () => rc(ofK, ...OF.map((o, i) => h('div', { class: 'kademe-d', style: 'grid-template-columns:1.3fr 1fr 36px' }, h('input', { type: 'text', value: o.sku, placeholder: 'Ürün kodu (SKU)', oninput: (e) => (o.sku = e.target.value.trim()) }), h('input', { type: 'number', step: 'any', value: o.f, placeholder: 'Net fiyat (KDV dahil)', oninput: (e) => (o.f = e.target.value) }), h('button', { class: 'btn sade kucuk', type: 'button', 'aria-label': 'Sil', onclick: () => { OF.splice(i, 1); cizOF(); } }, ik('cop')))));
    cizOF();
    const limitAlan = alan('Limit (TL)', F.limit, 'Açık hesap toplam borç sınırı'), tipGuncel = () => { limitAlan.style.display = F.tip.value === 'limitli' ? '' : 'none'; };
    F.tip.addEventListener('change', tipGuncel); tipGuncel();
    const kaydet = h('button', { class: 'btn ana-b', type: 'button' }, yeni ? 'Bayiyi oluştur' : 'Kaydet');
    kaydet.onclick = () => bekle(kaydet, async () => {
      const mi = {}; for (const m of markalar) if (MI[m].value !== '') mi[m] = MI[m].value; const of = {}; for (const o of OF) if (o.sku && +o.f > 0) of[o.sku] = o.f;
      const r = await api('/bayi', { id: yeni ? null : b.id, basvuru, firma: F.firma.value, yetkili: F.yetkili.value, eposta: F.eposta.value, tel: F.tel.value, vergi_dairesi: F.vd.value, vergi_no: F.vn.value, il: F.il.value, ilce: F.ilce.value, ic_not: F.icnot.value,
        iskonto: F.isk.value, marka_iskonto: mi, ozel_fiyat: of, hesap: { tip: F.tip.value, limit: F.limit.value, vade_gun: F.vade.value, vade_engel: engel.c.checked }, aktif: aktif.c.checked, sifre: F.sifre.value || undefined });
      bildir(yeni ? 'Bayi oluşturuldu' : 'Kaydedildi'); location.hash = '#/bayi/' + r.id; if (!yeni) yol();
    });
    const form = h('div', { class: 'kutu' },
      h('h3', null, 'Firma'), h('div', { class: 'izgara2' }, alan('Firma adı', F.firma), alan('Yetkili', F.yetkili), alan('E-posta (giriş)', F.eposta), alan('Cep telefonu', F.tel, 'Ödeme hatırlatma SMS’i buraya gider'), alan('Vergi dairesi', F.vd), alan('Vergi no', F.vn), alan('İl', F.il), alan('İlçe', F.ilce)),
      h('div', { class: 'ayrac' }), h('h3', null, 'İskonto'), alan('Genel iskonto (%)', F.isk, 'Liste fiyatından düşülür; marka oranı girilen markada o oran geçerli'),
      h('details', null, h('summary', { style: 'cursor:pointer;font-weight:600;margin-bottom:10px' }, 'Markaya göre iskonto'), miK),
      h('details', { style: 'margin-top:8px' }, h('summary', { style: 'cursor:pointer;font-weight:600;margin-bottom:10px' }, 'Ürüne özel net fiyat (' + OF.length + ')'), h('p', { class: 'ip solgun', style: 'margin:0 0 8px' }, 'Bu ürünlerde iskonto ve kademe uygulanmaz; yazılan KDV dahil fiyat geçerlidir.'), ofK, h('button', { class: 'btn kucuk', type: 'button', onclick: () => { OF.push({ sku: '', f: '' }); cizOF(); } }, ik('arti'), 'Ürün ekle')),
      h('div', { class: 'ayrac' }), h('h3', null, 'Ödeme ve açık hesap'), h('div', { class: 'izgara3' }, alan('Hesap türü', F.tip), limitAlan, alan('Vade (gün)', F.vade, 'Sipariş tarihinden itibaren')), engel.el,
      h('div', { class: 'ayrac' }), h('h3', null, 'Giriş'), h('div', { class: 'izgara2' }, alan('Şifre', F.sifre, 'En az 8 karakter, harf ve rakam. Bayiye siz iletin.'), h('div', { style: 'padding-top:26px' }, aktif.el)), alan('İç not (bayi görmez)', F.icnot),
      h('div', { class: 'satir-a' }, kaydet, h('a', { class: 'btn sade', href: '#/bayiler' }, 'Vazgeç')));
    if (yeni) return duzen('bayiler', [baslik('Yeni bayi', basvuru ? 'Başvurudan oluşturuluyor' : 'Bayi bilgileri, iskonto ve hesap türü'), form]);
    // Cari hareket ekleme
    const ht = sec('odeme', { odeme: 'Ödeme (tahsilat)', iade: 'İade (alacak)', borc: 'Borç kaydı', acilis: 'Açılış bakiyesi (borç)', duzeltme: 'Düzeltme (alacak)' }), htu = sayiInp('', { min: 0, placeholder: '0,00' }), hta = inp('', { placeholder: 'Açıklama (ör. Havale 12.01)' }), htv = h('input', { type: 'date' });
    const hEkle = h('button', { class: 'btn koyu', type: 'button' }, 'Hareketi ekle');
    hEkle.onclick = () => bekle(hEkle, async () => { await api('/bayi/' + b.id + '/cari', { tur: ht.value, tutar: htu.value, aciklama: hta.value, vade: htv.value || null }); bildir('Cari hareket eklendi'); yol(); });
    const TUR = { siparis: 'Sipariş', odeme: 'Ödeme', iade: 'İade', duzeltme: 'Düzeltme', acilis: 'Açılış' };
    const c = b.cari;
    duzen('bayiler', [
      h('div', { class: 'yol' }, h('a', { href: '#/bayiler' }, 'Bayiler'), ' / ' + b.firma),
      baslik(b.firma, b.hesap.ad + (b.hesap.vade_gun ? ' · ' + b.hesap.vade_gun + ' gün vade' : '') + ' · genel iskonto %' + b.iskonto, h('button', { class: 'btn', type: 'button', onclick: () => hatirlatGonder(b.id) }, ik('zil'), 'Ödeme hatırlatması gönder')),
      h('div', { class: 'ozet-sira' }, h('div', null, h('em', null, 'Bakiye'), h('strong', null, tl(c.bakiye))), h('div', { class: c.vadesi_gecen > 0 ? 'kotu' : '' }, h('em', null, 'Vadesi geçen'), h('strong', null, tl(c.vadesi_gecen)), c.gecikme_gun ? h('small', null, c.gecikme_gun + ' gün') : null),
        h('div', null, h('em', null, 'Yaklaşan (7 gün)'), h('strong', null, tl(c.yaklasan))), h('div', null, h('em', null, 'Kullanılabilir limit'), h('strong', null, b.hesap.tip === 'pesin' ? 'Peşin' : c.kullanilabilir == null ? 'Limitsiz' : tl(c.kullanilabilir)))),
      h('div', { class: 'sepet' }, h('div', null, form),
        h('aside', null, h('div', { class: 'kutu' }, h('h3', null, 'Cari hareket ekle'), alan('Tür', ht), alan('Tutar (TL)', htu), alan('Açıklama', hta), alan('Vade (borç kayıtlarında)', htv, 'Boşsa bayinin vadesi uygulanır'), hEkle),
          h('div', { class: 'kutu' }, h('h3', null, 'Son siparişler'), d.siparisler.length ? d.siparisler.slice(0, 10).map((x) => h('div', { style: 'display:flex;justify-content:space-between;gap:8px;font-size:14px;margin-bottom:8px;cursor:pointer', onclick: () => siparisAc(x.id) }, h('span', null, h('strong', null, x.no), h('span', { class: 'solgun' }, ' · ' + x.durum_ad)), h('span', null, tl(x.genel)))) : h('p', { class: 'solgun', style: 'margin:0' }, 'Sipariş yok')))),
      h('h2', null, 'Cari ekstre'),
      tablo(['Tarih', 'Tür', 'Açıklama', 'Vade', ['Borç', 'sag'], ['Alacak', 'sag'], ['Bakiye', 'sag'], ''], d.hareketler.map((x) => h('tr', null, h('td', null, tarih(x.t)), h('td', null, TUR[x.tur] || x.tur), h('td', null, x.aciklama, x.kim ? h('div', { class: 'solgun', style: 'font-size:12px' }, x.kim) : null), h('td', { class: 'solgun' }, x.borc ? tarih(x.vade) : ''),
        h('td', { class: 'sag borc' }, x.borc ? tl(x.borc) : ''), h('td', { class: 'sag alacak' }, x.alacak ? tl(x.alacak) : ''), h('td', { class: 'sag kalin' }, tl(x.bakiye)),
        h('td', null, x.tur !== 'siparis' ? onayliBtn('Sil', 'Emin misiniz?', 'sade kucuk', async () => { await api('/bayi/' + b.id + '/hareket/' + x.id, null, 'DELETE'); bildir('Hareket silindi'); yol(); }) : null))), 'Cari hareket yok')]);
  }
  async function hatirlatGonder(bid) { try { const r = await api('/hatirlatma/gonder', { bid }); const s = r.sonuc[0]; bildir(s ? (s.ok ? 'Hatırlatma SMS’i gönderildi' : 'Gönderilemedi: ' + s.hata) : 'Bu bayi için gönderilecek hatırlatma yok', s && !s.ok); } catch (e) { bildir(e.message, true); } }

  // ---------- ürün kuralları ----------
  async function urunler() {
    URUNLER = (await api('/urunler')).urunler;
    const ara = h('input', { type: 'search', placeholder: 'Ürün ara' }), govde = h('div'), secili = new Set();
    const ozetK = (k) => { k = k || {}; const L = []; if (k.sadece_koli && k.koli > 1) L.push('Koli ' + k.koli); else if (k.koli > 1) L.push('Koli içi ' + k.koli); if (k.min > 1) L.push('En az ' + k.min); if (k.adim > 1 && !k.sadece_koli) L.push(k.adim + "'şer"); if ((k.kademe || []).length) L.push(k.kademe.map((t) => t.min + '+ %' + t.iskonto).join(', ')); return L.join(' · ') || '—'; };
    const ciz = () => { const t = ara.value.toLocaleLowerCase('tr'); rc(govde, tablo(['', 'Ürün', 'Marka', ['Seçenek', 'sag'], 'Kurallar', ['KDV', 'sag'], 'Durum'],
      URUNLER.filter((u) => !t || (u.ad + ' ' + u.marka + ' ' + u.varyantlar.map((v) => v.sku).join(' ')).toLocaleLowerCase('tr').includes(t)).map((u) => h('tr', { class: 'tik', onclick: (e) => { if (e.target.type !== 'checkbox') urunAc(u); } },
        h('td', null, h('input', { type: 'checkbox', checked: secili.has(u.id), 'aria-label': 'Seç', onchange: (e) => { e.target.checked ? secili.add(u.id) : secili.delete(u.id); } })),
        h('td', null, h('div', { style: 'display:flex;gap:10px;align-items:center' }, u.img ? h('img', { src: img(u.img), alt: '', width: 36, height: 36, style: 'border-radius:6px;object-fit:cover' }) : null, h('span', { class: 'kalin' }, u.ad))), h('td', null, u.marka), h('td', { class: 'sag' }, u.varyantlar.length),
        h('td', { class: 'solgun', style: 'font-size:13.5px' }, ozetK(u.kural)), h('td', { class: 'sag' }, '%' + (u.kdv ?? 20)), h('td', null, u.aktif === false ? h('span', { class: 'etiket k' }, 'Bayiye kapalı') : h('span', { class: 'etiket y' }, 'Açık')))), 'Ürün yok')); };
    ara.addEventListener('input', ciz);
    const tk = { koli: sayiInp('', { placeholder: 'Koli adedi' }), min: sayiInp('', { placeholder: 'En az adet' }), kdv: sayiInp('', { placeholder: 'KDV %' }) }, ts = kutuOnay(false, 'Yalnız koli ile satılsın');
    const tb = h('button', { class: 'btn koyu', type: 'button' }, 'Seçili ürünlere uygula');
    tb.onclick = () => bekle(tb, async () => { if (!secili.size) throw new Error('Önce ürün seçin.'); const kural = {}; if (tk.koli.value !== '') kural.koli = +tk.koli.value; if (tk.min.value !== '') kural.min = +tk.min.value; kural.sadece_koli = ts.c.checked; const r = await api('/urunler/toplu', { ids: [...secili], kural, kdv: tk.kdv.value }); bildir(r.n + ' ürün güncellendi'); urunler(); });
    duzen('urunler', [baslik('Ürün kuralları', 'Koli, en az adet, adım, kademeli iskonto, KDV ve bayiye açık/kapalı. Liste fiyatları ikas’tan içe aktarıldı; burada değiştirilebilir.'),
      h('details', { class: 'kutu', style: 'margin-bottom:14px' }, h('summary', { style: 'cursor:pointer;font-weight:600' }, 'Toplu kural uygula'), h('div', { class: 'izgara3', style: 'margin-top:12px' }, alan('Koli adedi', tk.koli), alan('En az adet', tk.min), alan('KDV %', tk.kdv)), ts.el, tb),
      h('div', { class: 'arac' }, h('div', { class: 'ara' }, ara)), govde]);
    ciz();
  }
  function urunAc(u) {
    const k = u.kural || {}, kutu = h('div'), kapat = cekmece(kutu);
    const F = { koli: sayiInp(k.koli || '', { min: 0 }), min: sayiInp(k.min || 1, { min: 1 }), adim: sayiInp(k.adim || 1, { min: 1 }), kdv: sayiInp(u.kdv ?? 20, { min: 0, max: 100 }) };
    const sk = kutuOnay(k.sadece_koli, 'Yalnız koli ile satılsın (adet koli adedinin katı olur)'), ak = kutuOnay(u.aktif !== false, 'Bayi sitesinde göster');
    const KD = (k.kademe || []).map((t) => ({ ...t })), kdK = h('div');
    const cizK = () => rc(kdK, ...KD.map((t, i) => h('div', { class: 'kademe-d' }, h('input', { type: 'number', value: t.min, placeholder: 'Adet ve üzeri', oninput: (e) => (t.min = e.target.value) }), h('input', { type: 'number', step: 'any', value: t.iskonto, placeholder: 'Ek iskonto %', oninput: (e) => (t.iskonto = e.target.value) }), h('button', { class: 'btn sade kucuk', type: 'button', 'aria-label': 'Sil', onclick: () => { KD.splice(i, 1); cizK(); } }, ik('cop')))));
    cizK();
    const V = u.varyantlar.map((v) => ({ sku: v.sku, ad: v.ad, liste: v.liste, aktif: v.aktif !== false }));
    const kaydet = h('button', { class: 'btn ana-b', type: 'button' }, 'Kaydet');
    kaydet.onclick = () => bekle(kaydet, async () => { await api('/urun', { id: u.id, aktif: ak.c.checked, kdv: F.kdv.value, kural: { koli: F.koli.value, sadece_koli: sk.c.checked, min: F.min.value, adim: F.adim.value, kademe: KD }, varyantlar: V }); bildir('Ürün kuralı kaydedildi'); kapat(); urunler(); });
    kutu.append(h('div', { class: 'bas' }, h('div', null, h('h2', { style: 'margin:0' }, u.ad), h('p', { class: 'alt' }, u.marka + ' · ' + u.kategori)), h('button', { class: 'btn sade', type: 'button', onclick: kapat }, 'Kapat')),
      ak.el, h('h3', null, 'Adet kuralları'), h('div', { class: 'izgara3' }, alan('Koli adedi', F.koli, '0: koli yok'), alan('En az adet', F.min), alan('Artış adımı', F.adim)), sk.el,
      h('h3', null, 'Kademeli iskonto'), h('p', { class: 'ip solgun', style: 'margin:0 0 8px' }, 'Satırdaki adet eşiğe ulaşınca bayi iskontosunun üstüne ek iskonto uygulanır.'), h('div', { class: 'kademe-d solgun', style: 'font-size:12.5px' }, h('span', null, 'Adet ve üzeri'), h('span', null, 'Ek iskonto %'), h('span')), kdK,
      h('button', { class: 'btn kucuk', type: 'button', onclick: () => { KD.push({ min: '', iskonto: '' }); cizK(); } }, ik('arti'), 'Kademe ekle'),
      h('h3', { style: 'margin-top:18px' }, 'KDV'), alan('KDV oranı (%)', F.kdv, 'Liste fiyatları KDV dahildir; bayiye KDV hariç fiyat bu oranla gösterilir.'),
      h('h3', null, 'Seçenekler ve liste fiyatı (KDV dahil)'), tablo(['Seçenek', 'Kod', ['Liste fiyatı', 'sag'], 'Açık'], V.map((v) => h('tr', null, h('td', null, v.ad || 'Standart'), h('td', { class: 'solgun' }, v.sku), h('td', { class: 'sag' }, h('input', { type: 'number', step: 'any', value: v.liste, style: 'max-width:130px;text-align:right', oninput: (e) => (v.liste = e.target.value) })), h('td', null, h('input', { type: 'checkbox', checked: v.aktif, onchange: (e) => (v.aktif = e.target.checked) }))))),
      h('div', { class: 'satir-a', style: 'margin-top:16px' }, kaydet));
  }

  // ---------- başvurular ----------
  async function basvurular() {
    const L = (await api('/basvurular')).basvurular, D = { yeni: 'Yeni', gorusuldu: 'Görüşüldü', bayi: 'Bayi yapıldı', red: 'Reddedildi' };
    duzen('basvurular', [baslik('Bayi başvuruları', 'Bayi giriş sayfasındaki form'),
      tablo(['Tarih', 'Firma', 'Yetkili', 'İletişim', 'İl', 'Not', 'Durum', ''], L.map((x) => { const s = sec(x.durum, D); s.onchange = () => api('/basvuru/' + x.id, { durum: s.value }).then(() => bildir('Güncellendi')).catch((e) => bildir(e.message, true)); return h('tr', null, h('td', null, tarih(x.t, 1)), h('td', { class: 'kalin' }, x.firma), h('td', null, x.yetkili), h('td', null, x.tel, h('div', { class: 'solgun', style: 'font-size:12.5px' }, x.eposta)), h('td', null, x.il), h('td', { class: 'solgun', style: 'max-width:240px' }, x.not), h('td', null, s), h('td', null, x.durum !== 'bayi' ? h('a', { class: 'btn kucuk', href: '#/bayi/yeni?basvuru=' + x.id }, 'Bayi yap') : null)); }), 'Başvuru yok')]);
  }

  // ---------- hatırlatma ----------
  async function hatirlatma() {
    const d = await api('/hatirlatma');
    const tum = onayliBtn('Sıradaki tüm hatırlatmaları gönder', 'Gönderilsin mi? Tekrar tıklayın', 'ana-b', async () => { const r = await api('/hatirlatma/gonder', {}); bildir(r.gonderilen + ' SMS gönderildi'); hatirlatma(); });
    duzen('hatirlatma', [baslik('Ödeme hatırlatma', 'Her sabah otomatik çalışır: vadesine ' + d.ayar.once_gun + ' gün kalan ve vadesi geçen borçlar için bayiye SMS gider (vadesi geçende ' + d.ayar.tekrar_gun + ' günde bir).', [h('a', { class: 'btn', href: '#/ayarlar' }, 'Ayarlar'), tum]),
      !d.sms_hazir ? h('div', { class: 'not-k s' }, 'SMS ayarı yapılmamış: hatırlatmalar kaydedilir ama gönderilmez. Ayarlar › SMS (NetGSM) bölümünden bilgileri girin.') : null,
      !d.ayar.acik ? h('div', { class: 'not-k s' }, 'Otomatik hatırlatma kapalı.') : null,
      h('h2', null, 'Vadesi yaklaşan ve geçen bayiler'),
      tablo(['Bayi', ['Vadesi geçen', 'sag'], ['Yaklaşan', 'sag'], 'Sıradaki mesaj', ''], d.adaylar.map((x) => h('tr', null, h('td', null, h('a', { class: 'kalin', href: '#/bayi/' + x.id }, x.firma), h('div', { class: 'solgun', style: 'font-size:12.5px' }, x.tel || 'Telefon yok')),
        h('td', { class: 'sag ' + (x.vadesi_gecen > 0 ? 'borc kalin' : 'solgun') }, x.vadesi_gecen > 0 ? tl(x.vadesi_gecen) + ' · ' + x.gecikme_gun + ' gün' : '—'), h('td', { class: 'sag' }, x.yaklasan ? tl(x.yaklasan) + ' · ' + tarih(x.yaklasan_vade) : '—'),
        h('td', { class: 'solgun', style: 'font-size:13px;max-width:360px' }, x.metin || 'Bu dönem için gönderildi'), h('td', null, h('button', { class: 'btn kucuk', type: 'button', onclick: async (e) => { await bekle(e.currentTarget, () => hatirlatGonder(x.id)); hatirlatma(); } }, 'Şimdi gönder')))), 'Vadesi yaklaşan ya da geçen borç yok'),
      h('h2', null, 'Gönderim kaydı'), tablo(['Tarih', 'Bayi', 'Tür', ['Tutar', 'sag'], 'Sonuç', 'Kim'], d.kayit.slice(0, 100).map((x) => h('tr', null, h('td', null, tarih(x.t, 1)), h('td', null, x.firma), h('td', null, x.tur === 'gecikmis' ? 'Vadesi geçmiş' : 'Vadesi yaklaşan'), h('td', { class: 'sag' }, tl(x.tutar)), h('td', null, h('span', { class: 'etiket ' + (x.sonuc === 'Gönderildi' ? 'y' : 's') }, x.sonuc)), h('td', { class: 'solgun' }, x.kim))), 'Henüz hatırlatma yok')]);
  }

  // ---------- ayarlar ----------
  async function ayarlar() {
    const [a, Y] = await Promise.all([api('/ayar'), api('/yoneticiler')]);
    const F = { firma: inp(a.firma), tel: inp(a.telefon), ep: inp(a.eposta), duyuru: inp(a.duyuru, { placeholder: 'Bayi sitesinin üstünde görünür (ör. Yılbaşı siparişleri 27 Aralık’a kadar)' }), min: sayiInp(a.min_siparis), ku: sayiInp(a.kargo.ucret), ke: sayiInp(a.kargo.esik),
      onay: sec(a.cari_onay, { elle: 'Açık hesap siparişlerini ben onaylayayım', otomatik: 'Açık hesap siparişleri doğrudan hazırlansın' }),
      hog: sayiInp(a.hatirlatma.once_gun), htg: sayiInp(a.hatirlatma.tekrar_gun), hsg: h('textarea', { rows: 2, value: a.hatirlatma.sablon_gecikmis || '', placeholder: '{firma}: Sayın {bayi}, cari hesabınızda vadesi geçmiş {tutar} borç bulunmaktadır…' }), hsy: h('textarea', { rows: 2, value: a.hatirlatma.sablon_yaklasan || '', placeholder: '{firma}: Sayın {bayi}, {vade} vadeli {tutar} ödemeniz yaklaşıyor…' }),
      sk: inp(a.sms.kullanici, { autocomplete: 'off' }), ss: h('input', { type: 'password', autocomplete: 'new-password', placeholder: a.sms.sifre_var ? 'Kayıtlı (değiştirmek için yazın)' : '' }), sb: inp(a.sms.baslik) };
    const C = { hav: kutuOnay(a.havale_acik, 'Havale / EFT ile sipariş'), kart: kutuOnay(a.kart_acik, 'Kartla ödeme linkiyle sipariş'), stok: kutuOnay(a.stok_engel, 'Stokta olmayan adetle sipariş verilemesin'), ha: kutuOnay(a.hatirlatma.acik, 'Otomatik ödeme hatırlatması açık'), hs: kutuOnay(a.hatirlatma.sms, 'Hatırlatmayı SMS ile gönder') };
    const HS = (a.havale.hesaplar || []).map((x) => ({ ...x })), hsK = h('div');
    const cizH = () => rc(hsK, ...HS.map((x, i) => h('div', { class: 'kademe-d', style: 'grid-template-columns:1fr 1.2fr 1.6fr 36px' }, ['banka:Banka', 'alici:Alıcı', 'iban:IBAN'].map((s) => { const [k, et] = s.split(':'); return h('input', { type: 'text', value: x[k] || '', placeholder: et, oninput: (e) => (x[k] = e.target.value) }); }), h('button', { class: 'btn sade kucuk', type: 'button', 'aria-label': 'Sil', onclick: () => { HS.splice(i, 1); cizH(); } }, ik('cop')))));
    cizH();
    const kaydet = h('button', { class: 'btn ana-b', type: 'button' }, 'Ayarları kaydet');
    kaydet.onclick = () => bekle(kaydet, async () => { await api('/ayar', { firma: F.firma.value, telefon: F.tel.value, eposta: F.ep.value, duyuru: F.duyuru.value, min_siparis: F.min.value, kargo: { ucret: F.ku.value, esik: F.ke.value }, cari_onay: F.onay.value, havale_acik: C.hav.c.checked, kart_acik: C.kart.c.checked, stok_engel: C.stok.c.checked, havale: { hesaplar: HS },
      hatirlatma: { acik: C.ha.c.checked, sms: C.hs.c.checked, once_gun: F.hog.value, tekrar_gun: F.htg.value, sablon_gecikmis: F.hsg.value, sablon_yaklasan: F.hsy.value }, sms: { kullanici: F.sk.value, sifre: F.ss.value, baslik: F.sb.value } }); bildir('Ayarlar kaydedildi'); ayarlar(); });
    const bb = { ad: inp(BEN.ad || ''), e: h('input', { type: 'email', value: BEN.eposta || '', autocomplete: 'username' }), s: h('input', { type: 'password', autocomplete: 'new-password', placeholder: 'Değiştirmek için yazın' }) }, bbt = h('button', { class: 'btn', type: 'button' }, 'Bilgilerimi kaydet');
    bbt.onclick = () => bekle(bbt, async () => { await api('/yonetici', { id: BEN.id, ad: bb.ad.value, eposta: bb.e.value, sifre: bb.s.value || undefined }); bildir(bb.s.value ? 'Şifre değişti; yeniden giriş yapın' : 'Bilgileriniz kaydedildi'); await benAl().catch(() => 0); if (BEN) ayarlar(); });
    const yy = { ad: inp(''), e: h('input', { type: 'email' }), s: h('input', { type: 'text', autocomplete: 'new-password' }) }, yb = h('button', { class: 'btn', type: 'button' }, 'Yönetici ekle');
    yb.onclick = () => bekle(yb, async () => { await api('/yonetici', { ad: yy.ad.value, eposta: yy.e.value, sifre: yy.s.value }); bildir('Yönetici eklendi'); ayarlar(); });
    duzen('ayarlar', [baslik('Ayarlar', null, kaydet),
      h('div', { class: 'kutu' }, h('h3', null, 'Firma'), h('div', { class: 'izgara3' }, alan('Firma adı', F.firma), alan('Telefon', F.tel), alan('E-posta', F.ep)), alan('Duyuru şeridi', F.duyuru)),
      h('div', { class: 'kutu' }, h('h3', null, 'Sipariş'), h('div', { class: 'izgara3' }, alan('En az sipariş tutarı (TL, KDV dahil)', F.min), alan('Kargo ücreti (TL)', F.ku, '0: kargo ücretsiz'), alan('Ücretsiz kargo eşiği (TL)', F.ke)), alan('Açık hesap siparişleri', F.onay), C.stok.el),
      h('div', { class: 'kutu' }, h('h3', null, 'Ödeme'), C.hav.el, C.kart.el, h('p', { class: 'ip solgun', style: 'margin:0 0 8px' }, 'Havale siparişlerinde bayiye gösterilen banka hesapları:'), hsK, h('button', { class: 'btn kucuk', type: 'button', onclick: () => { HS.push({}); cizH(); } }, ik('arti'), 'Hesap ekle')),
      h('div', { class: 'kutu' }, h('h3', null, 'Ödeme hatırlatma'), C.ha.el, C.hs.el, h('div', { class: 'izgara2' }, alan('Vadeye kaç gün kala', F.hog), alan('Gecikmede kaç günde bir', F.htg)), alan('Vadesi geçmiş mesajı', F.hsg, 'Boşsa varsayılan metin. Değişkenler: {firma} {bayi} {tutar} {vade} {telefon}'), alan('Vadesi yaklaşan mesajı', F.hsy)),
      h('div', { class: 'kutu' }, h('h3', null, 'SMS (NetGSM)'), h('div', { class: 'izgara3' }, alan('Kullanıcı kodu', F.sk), alan('Şifre', F.ss, 'Şifreli saklanır'), alan('Mesaj başlığı', F.sb))),
      h('div', { class: 'kutu' }, h('h3', null, 'Bilgilerim'), h('div', { class: 'izgara3' }, alan('Ad', bb.ad), alan('Giriş e-postası', bb.e), alan('Yeni şifre', bb.s, 'En az 8 karakter, harf ve rakam')), bbt),
      h('div', { class: 'kutu' }, h('h3', null, 'Yöneticiler'), Y.yoneticiler.map((y) => h('div', { style: 'margin-bottom:6px' }, h('strong', null, y.ad || y.eposta), h('span', { class: 'solgun' }, ' · ' + y.eposta + ' · ' + (y.rol === 'sahip' ? 'Sistem sahibi' : 'Yönetici')))),
        BEN.rol === 'sahip' ? [h('div', { class: 'ayrac' }), h('div', { class: 'izgara3' }, alan('Ad', yy.ad), alan('E-posta', yy.e), alan('İlk şifre', yy.s)), yb] : null),
      h('div', { style: 'margin-top:16px' }, kaydet)]);
  }

  async function yol() {
    if (!BEN) return giris();
    const [p, q] = (location.hash.slice(1) || '/').split('?'), r = p.split('/').filter(Boolean);
    try {
      if (!r.length) await ozet();
      else if (r[0] === 'siparisler') await siparisler(q);
      else if (r[0] === 'bayiler') await bayilerSayfa();
      else if (r[0] === 'bayi') await bayiSayfa(r[1], q);
      else if (r[0] === 'urunler') await urunler();
      else if (r[0] === 'basvurular') await basvurular();
      else if (r[0] === 'hatirlatma') await hatirlatma();
      else if (r[0] === 'ayarlar') await ayarlar();
      else await ozet();
    } catch (e) { if (e.message !== 'oturum') duzen('', h('div', { class: 'kutu bos' }, h('strong', null, 'Sayfa açılamadı'), e.message)); }
  }
  window.addEventListener('hashchange', yol);
  (async () => { try { await benAl(); } catch (e) { BEN = null; } yol(); })();
})();
