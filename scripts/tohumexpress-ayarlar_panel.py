# Panel › Ayarlar: gruplu kart düzeni (AYARLAR_DUZEN). Açılışta kategoriler kart olarak listelenir; karta tıklanınca o ayar
# sayfası açılır, üstte "← Tüm ayarlar" ile geri dönülür. E-posta, SMS ve kartla ödeme kendi sayfalarına taşınır;
# "API ve entegrasyonlar" yan menüden kalkar, Ayarlar › Entegrasyonlar altından açılır (kullanıcı isteği, 30 Kasım 2026).
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'AYARLAR_DUZEN' in s:
    print('zaten'); raise SystemExit

# Yeni ayar sayfaları (boş kap; kartlar sayfa açılırken içine taşınır) ve gizli menü düğmeleri
A = '<div class="ay-p" id="ay-guvenlik"'
assert s.count(A) == 1
s = s.replace(A, '<div class="ay-p" id="ay-eposta" hidden><h2 class="ay-h">E-posta</h2></div><div class="ay-p" id="ay-sms" hidden><h2 class="ay-h">SMS</h2></div>' + A, 1)
B = '<button data-k="guvenlik" class="">Güvenlik</button>'
assert s.count(B) == 1
s = s.replace(B, '<button data-k="eposta" class="">E-posta</button><button data-k="sms" class="">SMS</button>' + B, 1)

CSS = """<style>/* AYARLAR_DUZEN */
#ayAna{display:grid;gap:26px}#ayAna h2{margin:0 0 12px;font-size:18px;font-weight:700;color:#0f172a}
#ayAna .ag{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}
#ayAna .ak{display:flex;gap:14px;align-items:flex-start;text-align:left;background:#fff;border:1px solid var(--line);border-radius:14px;padding:18px;cursor:pointer;font:inherit;color:inherit;transition:border-color .15s,box-shadow .15s}
#ayAna .ak:hover{border-color:var(--p);box-shadow:0 6px 18px rgba(15,23,42,.06)}
#ayAna .ak i{flex:none;width:40px;height:40px;border-radius:11px;border:1px solid var(--line);display:grid;place-items:center;color:#334155;background:#f8fafc}
#ayAna .ak i svg{width:20px;height:20px}
#ayAna .ak b{display:block;font-size:15.5px;font-weight:700;color:#0f172a;margin-bottom:4px}
#ayAna .ak span{display:block;font-size:13.5px;line-height:1.45;color:var(--muted)}
#ayAna .ak em{font-style:normal;font-size:11.5px;font-weight:700;padding:2px 7px;border-radius:6px;margin-left:6px;vertical-align:2px}
#ayAna .ak em.on{background:#e8f5ec;color:#15803d}#ayAna .ak em.off{background:#f1f5f9;color:#64748b}
.ayGeri{display:inline-flex;align-items:center;gap:6px;border:0;background:none;color:var(--p);font-weight:600;font-size:14px;cursor:pointer;padding:4px 0;margin:0 0 10px}
#v-ayarlar .savebar{display:none}#v-ayarlar .ay.tek{grid-template-columns:minmax(0,1fr)}#v-ayarlar .ay.tek #ayNav{display:none}
@media (max-width:1100px){#ayAna .ag{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:640px){#ayAna .ag{grid-template-columns:1fr}}
@media (max-width:860px){.app{grid-template-columns:minmax(0,1fr)!important}header a.add{font-size:0!important;width:40px;height:40px;padding:0!important;display:grid!important;place-items:center;border-radius:12px}header a.add::before{content:'+';font-size:24px;line-height:1}} /* telefonda içerik tam genişlik (sonraki 264px kuralı medya kuralını eziyordu) */
</style>"""
s = s.replace('</head>', CSS + '</head>', 1)

JS = r"""
// ---------- AYARLAR_DUZEN: gruplu ayarlar ana sayfası ----------
(function () {
  const sek = document.getElementById('v-ayarlar'), ay = sek && sek.querySelector('.ay'); if (!ay) return;
  const I = (d) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>';
  const G = [
    ['Mağaza yönetimi', [
      ['magaza', 'Mağaza bilgileri', 'Mağaza adı, logo, iletişim bilgileri ve sosyal medya hesapları.', I('<path d="M3 9l1.5-5h15L21 9"/><path d="M4 9v11h16V9"/><path d="M3 9h18"/><path d="M9 20v-6h6v6"/>')],
      ['personel', 'Personel ve yetkiler', 'Panel kullanıcıları ve her birinin erişebileceği alanlar.', I('<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>')],
      ['vergi', 'Vergi ve fatura', 'KDV oranları ve fatura bilgileri.', I('<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h3"/>')],
      ['yasal', 'Yasal metinler ve KVKK', 'Mesafeli satış, iade, gizlilik metinleri ve çerez onayı.', I('<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/><path d="M10 13h6M10 17h6"/>')],
    ]],
    ['Satış, ödeme ve kargo', [
      ['odeme', 'Ödeme', 'Kartla ödeme (Ziraat Katılım sanal POS) ve havale/EFT hesapları.', I('<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M7 15h3"/>'), 'pos'],
      ['kargo', 'Kargo ve teslimat', 'Kargonomi entegrasyonu, kargo ücreti ve gönderim ayarları.', I('<path d="M3 7h11v10H3z"/><path d="M14 10h4l3 3v4h-7"/><circle cx="7" cy="18" r="1.6"/><circle cx="17" cy="18" r="1.6"/>')],
      ['urun', 'Ürün ve stok', 'Stok kuralları ve ürün sayfası ayarları.', I('<path d="M21 8l-9-5-9 5 9 5z"/><path d="M3 8v8l9 5 9-5V8"/><path d="M12 13v8"/>')],
      ['sadakat', 'Mağaza puanı ve kuponlar', 'Yorum ödülü, %2 sadakat puanı ve teslimat sonrası müşteriye özel kupon.', I('<path d="M20 12v8H4v-8"/><path d="M2 7h20v5H2z"/><path d="M12 20V7"/><path d="M12 7c-2-4-6-4-6-1.5S9 7 12 7zM12 7c2-4 6-4 6-1.5S15 7 12 7z"/>')],
      ['vitrin', 'Mevsim ve vitrin', 'Mevsime göre ürün sıralaması ve ana sayfa vitrini.', I('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 10v10"/>')],
    ]],
    ['İletişim ve bildirimler', [
      ['eposta', 'E-posta', 'Sipariş ve kargo e-postalarının gönderildiği SMTP hesabı ve test.', I('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>'), 'ep'],
      ['sms', 'SMS (NetGSM)', 'Sipariş durumlarında müşteriye giden SMS\'ler, bakiye ve test.', I('<path d="M4 5h16v11H8l-4 4z"/><path d="M8 9h8M8 12h5"/>'), 'sms'],
      ['@otomasyon', 'Bildirimler ve otomasyonlar', 'Müşteriye otomatik giden e-posta ve SMS\'lerin özeti, yorum isteği, terk edilen sepetler.', I('<path d="M6 16V11a6 6 0 1 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>')],
    ]],
    ['Pazarlama ve arama motorları', [
      ['seo', 'SEO ve yönlendirmeler', 'Varsayılan başlık ve açıklamalar, 301 yönlendirmeleri.', I('<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>')],
      ['izleme', 'Analiz ve izleme kodları', 'Google Analytics, Search Console ve arama motoru doğrulama.', I('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>')],
    ]],
    ['Entegrasyonlar ve sistem', [
      ['@api', 'API ve entegrasyonlar', 'API anahtarları, entegrasyon bağlantısı, webhook\'lar ve uç noktalar.', I('<path d="M8 8l-4 4 4 4M16 8l4 4-4 4M13 5l-2 14"/>')],
      ['alan', 'Alan adı', 'Sitenin alan adı ve bağlantı ayarları.', I('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/>')],
      ['guvenlik', 'Güvenlik', 'Hesap güvenliği ve açık oturumlar.', I('<path d="M12 3l8 3v6c0 5-3.5 8.3-8 9-4.5-.7-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>')],
      ['yedek', 'Yedekleme ve dışa aktarma', 'Verileri dışa/içe aktarma ve otomatik yedek.', I('<path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 17v3h16v-3"/>')],
    ]],
  ];
  // Kartları yeni sayfalarına taşı (kimlik ve olaylar korunur)
  const tasi = (kart, hedef, basa) => { const k = document.getElementById(kart), h = document.getElementById(hedef); if (k && h) { if (basa) h.querySelector('.ay-h').after(k); else h.appendChild(k); } };
  tasi('epKart', 'ay-eposta'); tasi('smsKart', 'ay-sms'); tasi('posKart', 'ay-odeme', true);
  const alanBtn = document.querySelector('#ayNav button[data-k="alan"]'); if (alanBtn) alanBtn.textContent = 'Alan adı';
  const alanH = document.querySelector('#ay-alan .ay-h'); if (alanH) alanH.textContent = 'Alan adı';
  // API yan menüden kalkar; API sayfasında "← Ayarlar" bağlantısı
  const apiNav = document.querySelector('a[data-v="api"]'); if (apiNav) apiNav.style.display = 'none';
  const apiTop = document.querySelector('#v-api .top'); if (apiTop) apiTop.insertAdjacentHTML('beforebegin', '<button class="ayGeri" type="button" onclick="location.hash=\'#ayarlar\'">← Ayarlar</button>');
  // Ana sayfa
  const ana = document.createElement('div'); ana.id = 'ayAna';
  ana.innerHTML = G.map(([baslik, L]) => `<section><h2>${baslik}</h2><div class="ag">${L.map(([k, ad, ac, ik, d]) => `<button type="button" class="ak" data-ay="${k}"><i>${ik}</i><span><b>${ad}${d ? `<em class="off" data-dr="${d}">…</em>` : ''}</b><span>${ac}</span></span></button>`).join('')}</div></section>`).join('');
  ay.before(ana);
  const geri = document.createElement('button'); geri.type = 'button'; geri.className = 'ayGeri'; geri.textContent = '← Tüm ayarlar'; geri.onclick = () => goster(null); ay.before(geri);
  const goster = (k) => {
    const ac = !!k; ana.style.display = ac ? 'none' : ''; ay.style.display = ac ? '' : 'none'; geri.style.display = ac ? '' : 'none'; ay.classList.add('tek');
    if (ac) { const b = document.querySelector('#ayNav button[data-k="' + k + '"]'); if (b) b.click(); scrollTo(0, 0); }
  };
  window.ayAc = (k) => { if (location.hash !== '#ayarlar') location.hash = '#ayarlar'; setTimeout(() => goster(k), 0); };
  ana.onclick = (e) => { const b = e.target.closest('[data-ay]'); if (!b) return; const k = b.dataset.ay; if (k[0] === '@') { location.hash = '#' + k.slice(1); return; } goster(k); };
  goster(null);
  addEventListener('hashchange', () => { if (location.hash === '#ayarlar') goster(null); });
  const git = document.getElementById('epGit'); if (git) git.onclick = (e) => { e.preventDefault(); goster('eposta'); };
  // Kartlarda durum etiketi (Açık / Kapalı)
  const etiket = (d, acik, yazi) => { const e = ana.querySelector('[data-dr="' + d + '"]'); if (e) { e.className = acik ? 'on' : 'off'; e.textContent = yazi || (acik ? 'Açık' : 'Kapalı'); } };
  if (typeof sipApi === 'function') {
    sipApi('/pos/ayar', 'GET').then((d) => etiket('pos', d.acik, d.acik ? 'Kart açık' : 'Kart kapalı')).catch(() => etiket('pos', false, '—'));
    sipApi('/eposta/ayar', 'GET').then((d) => etiket('ep', d.hazir, d.hazir ? 'Ayarlı' : 'Ayarsız')).catch(() => etiket('ep', false, '—'));
    sipApi('/sms/ayar', 'GET').then((d) => etiket('sms', d.hazir, d.hazir ? 'Ayarlı' : 'Ayarsız')).catch(() => etiket('sms', false, '—'));
  }
})();
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w', encoding='utf-8').write(s); print('ayarlar düzeni ok')
