#!/usr/bin/env python3
# "Gelince haber ver" formu: ad soyad, cep telefonu ve e-posta (üçü zorunlu) + aydınlatma onayı. Sunucu: siparis-api.js stokBildirim.
# Müşterinin yazdıkları yalnız kendi tarayıcısında hatırlanır (bir sonraki formda hazır gelir). Tekrar çalıştırılabilir.
#   python3 scripts/tohumexpress-haber-ver2.py
import glob, os
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = [
 ('#hb input[type=email]{height:48px;', '#hb input[type=email],#hb input[type=tel],#hb input[type=text]{height:48px;'),
 ('#hb input[type=email]:focus{', '#hb input[type=email]:focus,#hb input[type=tel]:focus,#hb input[type=text]:focus{'),
 ("stoğa girdiğinde size bir kez e-posta göndereceğiz.</p>\n   <input type=\"email\" name=\"e\" placeholder=\"E-posta adresiniz\" autocomplete=\"email\" required>",
  "stoğa girdiğinde size haber vereceğiz.</p>\n   <input type=\"text\" name=\"a\" placeholder=\"Adınız soyadınız\" autocomplete=\"name\" maxlength=\"80\" required>\n   <input type=\"tel\" name=\"t\" placeholder=\"Cep telefonunuz (05xx xxx xx xx)\" autocomplete=\"tel\" inputmode=\"tel\" maxlength=\"16\" required>\n   <input type=\"email\" name=\"e\" placeholder=\"E-posta adresiniz\" autocomplete=\"email\" inputmode=\"email\" required>"),
 ('<span>E-posta adresimin yalnız bu ürünün stok bildirimi için işlenmesine',
  '<span>Ad soyad, telefon ve e-posta bilgilerimin yalnız bu ürünün stok bildirimi için işlenmesine'),
 ("w.className = 'on'; const f = w.querySelector('form'), h = f.querySelector('.h'); setTimeout(() => f.e.focus(), 50);",
  "w.className = 'on'; const f = w.querySelector('form'), h = f.querySelector('.h'); try { const o = JSON.parse(localStorage.getItem('te_hb') || '{}'); f.a.value = o.a || ''; f.t.value = o.t || ''; f.e.value = o.e || ''; } catch (e) {} setTimeout(() => (f.a.value ? f.e : f.a).focus(), 50);"),
 ("    if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$/.test(f.e.value.trim())) { h.textContent = 'Geçerli bir e-posta adresi girin.'; h.hidden = false; return; }",
  "    if (!/\\S+\\s+\\S+/.test(f.a.value.trim()) || f.a.value.trim().length < 5) { h.textContent = 'Adınızı ve soyadınızı yazın.'; h.hidden = false; f.a.focus(); return; }\n    { let d = f.t.value.replace(/\\D/g, ''); if (d.startsWith('90') && d.length === 12) d = d.slice(2); if (d.length === 10) d = '0' + d; if (!/^05\\d{9}$/.test(d)) { h.textContent = 'Geçerli bir cep telefonu numarası yazın (05xx xxx xx xx).'; h.hidden = false; f.t.focus(); return; } }\n    if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$/.test(f.e.value.trim())) { h.textContent = 'Geçerli bir e-posta adresi girin.'; h.hidden = false; f.e.focus(); return; }"),
 ("body: JSON.stringify({ urun: k, eposta: f.e.value.trim(), onay: true }) });",
  "body: JSON.stringify({ urun: k, ad: f.a.value.trim(), tel: f.t.value.trim(), eposta: f.e.value.trim(), onay: true }) }); try { localStorage.setItem('te_hb', JSON.stringify({ a: f.a.value.trim(), t: f.t.value.trim(), e: f.e.value.trim() })); } catch (e) {}"),
 ("stoğa girince ${esc(f.e.value.trim())} adresine haber vereceğiz.</div>",
  "stoğa girince ${esc(f.e.value.trim())} adresine e-posta ile haber vereceğiz.</div>"),
]
n = 0
for f in sorted(glob.glob(os.path.join(R, 'taslak', '*.html'))):
    s = open(f, encoding='utf-8').read()
    if 'function haberVer(k)' not in s or 'Gelince haber verelim' not in s: continue
    o = s
    for a, b in D:
        if b in s: continue
        if s.count(a) != 1: raise SystemExit(f'{os.path.basename(f)}: bulunamadı ({s.count(a)}): {a[:60]}')
        s = s.replace(a, b)
    if s != o: open(f, 'w', encoding='utf-8').write(s); n += 1
print('güncellenen', n)
