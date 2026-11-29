# İletişim sayfası: kartlar, form (KV + panel + e-posta), yan bağlantılar. sayfalar.py içinden kullanılır.
IKON = {'wa': '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z"/></svg>',
 'tel': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2Z"/></svg>',
 'mail': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>',
 'pin': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12Z"/><circle cx="12" cy="10" r="2.5"/></svg>'}
KART = [('wa', 'WhatsApp', '0505 118 29 29', 'https://wa.me/905051182929', 'Mesaj gönder'),
        ('tel', 'Telefon', '0505 118 29 29<br>Hafta içi 09:00–18:00', 'tel:+905051182929', 'Ara'),
        ('mail', 'E-posta', 'info@hasturkgubre.com.tr', 'mailto:info@hasturkgubre.com.tr', 'E-posta yaz'),
        ('pin', 'Adres', 'Kızılcaali Mah. Karakoçan Çıkmazı No:7, Çatalca / İstanbul', 'https://www.google.com/maps/search/?api=1&query=K%C4%B1z%C4%B1lcaali+Mahallesi+Karako%C3%A7an+%C3%87%C4%B1kmaz%C4%B1+No%3A7+%C3%87atalca+%C4%B0stanbul', 'Haritada aç')]
KARTLAR = '<div class="kartlar">' + ''.join(
    f'<a class="ik" href="{u}"' + (' target="_blank" rel="noopener"' if u.startswith('http') else '') + f'><span class="ic">{IKON[i]}</span><b>{b}</b><span class="d">{d}</span><span class="l">{l} →</span></a>'
    for i, b, d, u, l in KART) + '</div>'
FORM = r"""<div class="ig"><form class="form" id="ilForm" novalidate><span class="ust-et">Mesaj gönderin</span><h2>Bize yazın</h2>
 <div class="iki"><label>Ad*<input name="ad" autocomplete="given-name"></label><label>Soyad*<input name="soyad" autocomplete="family-name"></label></div>
 <div class="iki"><label>E-posta*<input name="eposta" type="email" autocomplete="email"></label><label>Telefon*<input name="tel" type="tel" inputmode="tel" autocomplete="tel" placeholder="05XX XXX XX XX"></label></div>
 <div class="iki"><label>Konu<select name="konu"><option>Sipariş ve kargo</option><option>Ürün ve ekim sorusu</option><option>İade ve değişim</option><option>Toptan ve kurumsal</option><option>Diğer</option></select></label><label>Sipariş no (varsa)<input name="siparis" inputmode="numeric"></label></div>
 <label>Mesajınız*<textarea name="mesaj" rows="5"></textarea></label>
 <label class="onay"><input type="checkbox" name="onay"><span>Kişisel verilerimin talebime dönüş yapılması amacıyla işlenmesine ilişkin <a href="/gizlilik-politikasi" target="_blank">Aydınlatma Metni</a>’ni okudum ve onaylıyorum.</span></label>
 <p class="hata" hidden></p><button type="submit">Mesajı gönder</button>
 <p class="alt-n">Mesajınız doğrudan bize ulaşır. Hemen yanıt için <a href="https://wa.me/905051182929" target="_blank" rel="noopener">WhatsApp’tan</a> da yazabilirsiniz.</p></form>
 <aside class="yan2"><div class="vurgu"><span class="ust-et">Ekim takvimi</span><h3>Bu ay ne ekilir?</h3><p>Ay ay hangi tohumun ekileceğini ve fide dikim zamanlarını tek tabloda görün.</p><a href="/#planla">Ekim takvimine git →</a></div>
 <div class="bag"><span class="ust-et">Faydalı bağlantılar</span><a href="/teslimat-ve-iade">Teslimat ve iade koşulları →</a><a href="/mesafeli-satis-sozlesmesi">Mesafeli satış sözleşmesi →</a><a href="/blog">Ekim ve yetiştirme rehberi →</a><a href="/kategori?k=sebze">Tüm tohumlar →</a></div></aside></div>
<script>(function () { const f = document.getElementById('ilForm'), h = f.querySelector('.hata'); const t = (x) => String(x).replace(/[<>&"]/g, '');
 f.onsubmit = async (e) => { e.preventDefault(); h.hidden = true; const v = (n) => f[n].value.trim(), hata = (x) => { h.textContent = x; h.hidden = false; };
  if (!v('ad') || !v('soyad')) return hata('Adınızı ve soyadınızı yazın.'); if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v('eposta'))) return hata('Geçerli bir e-posta adresi yazın.');
  if (v('tel').replace(/\D/g, '').length < 10) return hata('Telefon numaranızı yazın.'); if (v('mesaj').length < 5) return hata('Mesajınızı yazın.'); if (!f.onay.checked) return hata('Devam etmek için onay kutusunu işaretleyin.');
  const b = f.querySelector('[type=submit]'); b.disabled = true; b.textContent = 'Gönderiliyor…';
  try { const r = await fetch('/api/iletisim', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ad: v('ad'), soyad: v('soyad'), eposta: v('eposta'), tel: v('tel'), konu: v('konu'), siparis: v('siparis'), mesaj: v('mesaj'), onay: true }) }); const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.hata || 'Gönderilemedi.');
   f.innerHTML = '<span class="ust-et">Mesaj gönderin</span><h2>Mesajınız bize ulaştı</h2><div class="tamam">✓ Teşekkürler ' + t(v('ad')) + '. En kısa sürede ' + t(v('eposta')) + ' adresine ya da telefonla dönüş yapacağız.</div>'; }
  catch (er) { hata(er.message + ' Lütfen tekrar deneyin ya da WhatsApp’tan yazın.'); b.disabled = false; b.textContent = 'Mesajı gönder'; } }; })();</script>"""
ILET = KARTLAR + FORM
ILET_CSS = """<style>
.ilet { padding: 26px 0 70px; } .ilet .ust { max-width: 640px; margin-bottom: 26px; } .ust-et { display: block; font-size: 12px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; color: var(--g); margin-bottom: 6px; }
.ilet .ust h1 { font-family: Fraunces, Georgia, serif; font-size: clamp(30px, 4.4vw, 44px); color: var(--g-dd); margin: 0 0 10px; line-height: 1.1; } .ilet .giris { color: var(--muted); font-size: 17px; margin: 0; line-height: 1.6; }
.kartlar { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; margin-bottom: 34px; }
.ik { border: 1px solid var(--line); border-radius: 16px; padding: 18px; display: grid; gap: 6px; align-content: start; background: #fff; color: var(--ink); transition: border-color .15s, transform .15s; } .ik:hover { border-color: var(--g); transform: translateY(-2px); }
.ik .ic { width: 42px; height: 42px; border-radius: 50%; background: var(--g-s); color: var(--g); display: grid; place-items: center; margin-bottom: 6px; } .ik .ic svg { width: 21px; height: 21px; }
.ik b { font-size: 16px; } .ik .d { color: var(--muted); font-size: 14px; line-height: 1.5; min-height: 42px; } .ik .l { font-weight: 700; color: var(--g); font-size: 14px; margin-top: 4px; }
.ig { display: grid; grid-template-columns: minmax(0, 1fr) 360px; gap: 22px; align-items: start; }
.form { background: #f6f8f5; border: 1px solid var(--line); border-radius: 20px; padding: 26px; display: grid; gap: 14px; } .form h2 { margin: 0 0 4px; font-size: 26px; color: var(--g-dd); font-family: Fraunces, Georgia, serif; }
.form .iki { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; } .form label { display: grid; gap: 6px; font-size: 13.5px; font-weight: 700; color: var(--ink); } .form label em { font-weight: 400; color: var(--muted); font-style: normal; }
.form input, .form select, .form textarea { height: 48px; border: 1.5px solid var(--line); border-radius: 12px; padding: 0 13px; font: inherit; font-size: 15.5px; font-weight: 400; background: #fff; color: var(--ink); width: 100%; box-sizing: border-box; } .form textarea { height: auto; padding: 12px 13px; resize: vertical; }
.form input:focus, .form select:focus, .form textarea:focus { outline: none; border-color: var(--g); }
.form label.onay { display: flex; gap: 10px; align-items: flex-start; font-weight: 400; color: #384239; font-size: 13.5px; line-height: 1.5; } .form label.onay input { width: 20px; height: 20px; flex: none; accent-color: var(--g); margin-top: 1px; } .form label.onay a, .form .alt-n a { color: var(--g); font-weight: 600; text-decoration: underline; }
.form button { justify-self: start; min-height: 50px; padding: 0 28px; border: 0; border-radius: 999px; background: var(--g); color: #fff; font-weight: 800; font-size: 16px; cursor: pointer; } .form .hata { color: #b42318; margin: 0; font-size: 14px; } .form .alt-n { color: var(--muted); font-size: 13px; margin: 0; }
.form .tamam { background: #ecfdf3; border: 1px solid #abefc6; border-radius: 14px; padding: 16px; color: #067647; font-weight: 600; line-height: 1.5; }
.yan2 { display: grid; gap: 14px; } .vurgu { background: var(--g-dd); color: #fff; border-radius: 20px; padding: 22px; } .vurgu .ust-et { color: #b8e0c0; } .vurgu h3 { margin: 0 0 6px; font-size: 21px; } .vurgu p { margin: 0 0 14px; color: #d9eadc; font-size: 14.5px; line-height: 1.5; }
.vurgu a { display: inline-flex; align-items: center; min-height: 44px; padding: 0 18px; border-radius: 999px; background: #fff; color: var(--g-dd); font-weight: 800; font-size: 14.5px; }
.bag { border: 1px solid var(--line); border-radius: 20px; padding: 20px 22px; display: grid; gap: 4px; background: #fff; } .bag a { color: var(--ink); font-weight: 700; font-size: 14.5px; min-height: 36px; display: flex; align-items: center; } .bag a:hover { color: var(--g); }
@media (max-width: 960px) { .kartlar { grid-template-columns: 1fr 1fr; } .ig { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 560px) { .kartlar { grid-template-columns: minmax(0, 1fr); gap: 10px; } .ik { grid-template-columns: 42px minmax(0, 1fr); column-gap: 14px; } .ik .ic { grid-row: span 3; margin: 0; } .ik .d { min-height: 0; } .form { padding: 18px; } .form .iki { grid-template-columns: minmax(0, 1fr); } .form button { justify-self: stretch; } }
</style>"""
