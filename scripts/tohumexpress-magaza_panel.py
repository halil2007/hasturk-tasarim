# Ayarlar › Mağaza bilgileri ve Ayarlar › Kargo (MAGAZA_PANEL): telefon, WhatsApp, e-posta, adres, çalışma saatleri, sosyal medya,
# ücretsiz kargo eşiği ve eşik altı kargo ücreti panelden düzenlenir (KV ayar:magaza; site, ödeme ve hesaplar bu değerleri kullanır).
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'MAGAZA_PANEL' in s:
    print('zaten'); raise SystemExit
# ayar2'nin salt okunur yapan satırı ve "koda işlenmiştir" notları kaldırılır
a = "const kargoK = [...document.querySelectorAll('#ay-kargo .card')].find((c) => /Kargo ücreti/.test(c.textContent)); if (kargoK) kargoK.querySelectorAll('.two input').forEach((i) => { i.readOnly = true; i.style.background = '#f8fafc'; });"
assert s.count(a) == 1
s = s.replace(a, "const kargoK = null; /* MAGAZA_PANEL: kargo eşiği artık düzenlenebilir */", 1)
a = "const mg = $e('ay-magaza'); if (mg) { mg.querySelectorAll('input,select').forEach((i) => { i.disabled = true; i.style.background = '#f8fafc'; });"
assert s.count(a) == 1
s = s.replace(a, "const mg = $e('ay-magaza'); if (mg) { mg.querySelectorAll('select').forEach((i) => { i.disabled = true; });", 1)
a = "mg.insertAdjacentHTML('beforeend', '<p class=\"pzNot\">Mağaza adı, iletişim bilgileri, adres ve kargo ücretleri sitenin sayfalarına, e-postalara ve yasal metinlere işlenmiştir; değiştirilmesi gerektiğinde site dosyalarında birlikte güncellenir.</p>');"
assert s.count(a) == 1
s = s.replace(a, "mg.insertAdjacentHTML('beforeend', '<p class=\"pzNot\">Buradaki telefon, WhatsApp, e-posta, adres ve çalışma saatleri sitenin tüm sayfalarında, yasal metinlerde, e-postalarda ve SMS’lerde kullanılır. Kaydettiğiniz an sitede güncellenir.</p>');", 1)
JS = r"""
// ---------- MAGAZA_PANEL ----------
(function () {
  const $e = (x) => document.getElementById(x), mg = $e('ay-magaza'), kg = $e('ay-kargo'); if (!mg || !kg) return;
  const lab = (kok, re) => [...kok.querySelectorAll('label.f')].find((l) => re.test(l.childNodes[0] ? l.childNodes[0].textContent : l.textContent));
  const ALAN = [[mg, /^Telefon/, 'tel'], [mg, /^WhatsApp/, 'wa'], [mg, /^E-posta/, 'eposta'], [mg, /^Adres/, 'adres'], [mg, /^Çalışma saatleri/, 'calisma'], [kg, /^Ücretsiz kargo eşiği/, 'esik'], [kg, /^Eşik altı kargo ücreti/, 'kargo']];
  const kur = () => { if ($e('mgKyd')) return true; const I = {};
    for (const [kok, re, k] of ALAN) { const l = lab(kok, re); if (!l) return false; const i = l.querySelector('input'); i.disabled = false; i.readOnly = false; i.style.background = ''; i.id = 'mg_' + k; I[k] = i; if (k === 'esik' || k === 'kargo') i.inputMode = 'decimal'; }
    const ad = lab(mg, /^Mağaza adı/); if (ad) { const i = ad.querySelector('input'); i.readOnly = true; i.title = 'Mağaza adı logoda ve marka metinlerinde kullanılır'; }
    const al = lab(mg, /^Alan adı/); if (al) al.querySelector('input').readOnly = true;
    const k1 = I.tel.closest('.card'); k1.insertAdjacentHTML('beforeend', '<div class="mgAlt"><span class="kMsj" id="mgM"></span><button class="btn pri" type="button" id="mgKyd">Kaydet</button></div>');
    const k2 = I.esik.closest('.card'); k2.insertAdjacentHTML('beforeend', '<div class="mgAlt"><span class="kMsj" id="mgM2"></span><button class="btn pri" type="button" id="mgKyd2">Kaydet</button></div>');
    const yukle = async () => { const d = await sipApi('/settings/store', 'GET'); for (const k of Object.keys(I)) I[k].value = d[k] == null ? '' : String(d[k]); };
    const kaydet = async (alanlar, m) => { const v = {}; alanlar.forEach((k) => { v[k] = I[k].value; }); $e(m).textContent = 'Kaydediliyor…';
      try { await sipApi('/settings/store', 'PUT', v); await yukle(); $e(m).innerHTML = '<span style="color:var(--g)">✓ Kaydedildi; sitede güncellendi.</span>'; } catch (x) { $e(m).innerHTML = '<span style="color:var(--red)">' + esc(x.message) + '</span>'; } };
    $e('mgKyd').onclick = () => kaydet(['tel', 'wa', 'eposta', 'adres', 'calisma'], 'mgM'); $e('mgKyd2').onclick = () => kaydet(['esik', 'kargo'], 'mgM2');
    yukle().catch(() => {}); return true; };
  const dene = () => { if (!kur()) setTimeout(dene, 600); }; if (document.readyState === 'loading') addEventListener('DOMContentLoaded', () => setTimeout(dene, 500)); else setTimeout(dene, 500);
})();
"""
s = s.replace('</head>', '<style>/* MAGAZA_PANEL */.mgAlt{display:flex;justify-content:flex-end;align-items:center;gap:12px;margin-top:14px;padding-top:12px;border-top:1px solid var(--line)}.mgAlt .kMsj{margin-right:auto}</style></head>', 1)
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w', encoding='utf-8').write(s); print('magaza ok')
