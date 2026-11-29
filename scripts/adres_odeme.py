# Ödeme sayfası: örnek il/ilçe/mahalle listesi yerine tüm Türkiye (ADRES_LISTE)
import json
p = '/tmp/claude-0/-home-user-hasturk-tasarim/9bcdfcf6-a401-5bad-947a-f41bd64ca3e4/scratchpad/odeme.py'
t = open(p).read()
if 'ADRES_LISTE' in t:
    print('zaten'); raise SystemExit
L = t.split('\n'); i = next(k for k, l in enumerate(L) if l.startswith("const ILCE = {"))
assert L[i + 1].startswith("$$('[data-il]')") and L[i + 5] == '});'
IL = json.load(open('/home/user/hasturk-tasarim/veri/tohumexpress/adres/iller.json'))
yeni = r"""/* ADRES_LISTE: tüm Türkiye il / ilçe / mahalle (PTT posta kodu listesi); il seçilince yalnız o ilin listesi indirilir */
const ILLER = __IL__, ADRES = {};
const adresAl = (k) => ADRES[k] || (ADRES[k] = fetch('/adres/' + k + '.json').then((r) => r.ok ? r.json() : Promise.reject(r.status)).catch((e) => { ADRES[k] = null; throw e; }));
const sec = (ad) => `<option value="${String(ad).replace(/"/g, '&quot;')}">${ad}</option>`;
$$('[data-il]').forEach((il) => {
  const box = il.closest('.fg'), ilce = $('[data-ilce]', box), mah = $('[data-mah]', box), pk = box.querySelector('[name$="posta"]');
  il.innerHTML = '<option value="">Seçin</option>' + ILLER.map(([k, a]) => `<option value="${a}" data-k="${k}">${a}</option>`).join('');
  let V = null;
  il.onchange = async () => { mah.disabled = true; mah.innerHTML = '<option value="">Önce ilçe seçin</option>'; V = null;
    if (!il.value) { ilce.disabled = true; ilce.innerHTML = '<option value="">Önce il seçin</option>'; return; }
    ilce.disabled = true; ilce.innerHTML = '<option value="">Yükleniyor…</option>';
    try { V = await adresAl(il.selectedOptions[0].dataset.k); ilce.innerHTML = '<option value="">Seçin</option>' + Object.keys(V).map(sec).join(''); ilce.disabled = false; }
    catch (e) { ilce.innerHTML = '<option value="">Liste yüklenemedi, sayfayı yenileyin</option>'; } };
  ilce.onchange = () => { const L = (V && V[ilce.value]) || []; mah.disabled = !L.length; mah.innerHTML = '<option value="">Seçin</option>' + L.map(([m, p]) => `<option value="${m.replace(/"/g, '&quot;')}" data-pk="${p}">${m}</option>`).join(''); };
  mah.addEventListener('change', () => { const o = mah.selectedOptions[0]; if (pk && o && o.dataset.pk && !pk.dataset.elle) pk.value = o.dataset.pk; });
  if (pk) pk.addEventListener('input', () => { pk.dataset.elle = pk.value ? '1' : ''; });
});""".replace('__IL__', json.dumps(IL, ensure_ascii=False, separators=(',', ':')))
L[i:i + 6] = [yeni]
open(p, 'w').write('\n'.join(L))
print('ok')
