# Terk edilen sepet detayı (TERKWA_PANEL): WhatsApp ile kurtarma mesajı — düğmeye basınca müşterinin numarasına WhatsApp açılır,
# hazır mesaj (ad, sepetteki ürünler, toplam, kurtarma bağlantısı) yazılı gelir; gönder'e basmak yeterli.
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'TERKWA_PANEL' in s:
    print('zaten'); raise SystemExit
a = """<button class="btn" type="button" id="tdtSms"${t.tel && t.durum !== 'kurtarildi' ? '' : ' disabled'}>💬 Kurtarma SMS'i gönder</button>"""
assert s.count(a) == 1
s = s.replace(a, a + """<a class="btn tdtWa${t.tel && t.durum !== 'kurtarildi' ? '' : ' dis'}" id="tdtWa" href="${waLink(t)}" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.4.1-.2 0-.3 0-.5l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3z"/></svg> WhatsApp ile yaz</a><TERKWA_PANEL>""".replace('<TERKWA_PANEL>', '<!-- TERKWA_PANEL -->'), 1)
a = "  const terkAc = async (sid) => {"
assert s.count(a) == 1
s = s.replace(a, """  // WhatsApp kurtarma mesajı (TERKWA_PANEL)
  const waNo = (t0) => { let n = String(t0 || '').replace(/\\D/g, ''); if (n.startsWith('0')) n = n.slice(1); if (n.length === 10) n = '90' + n; return n; };
  const waLink = (t) => { if (!t.tel) return '#'; const ad = String(t.ad || '').trim().split(/\\s+/)[0], K = t.kalemler || [], ur = K.slice(0, 3).map((x) => '• ' + x.adet + ' × ' + x.ad).join('\\n') + (K.length > 3 ? '\\n• ve ' + (K.length - 3) + ' ürün daha' : '');
    const m = `Merhaba${ad ? ' ' + ad : ''}, Tohum Express'ten yazıyoruz. 🌱\\n\\nSepetinizde bıraktığınız ürünleri sizin için sakladık:\\n${ur}\\nToplam: ${tlx(t.toplam)}\\n\\nSiparişinizi kaldığınız yerden tamamlamak için bu bağlantıya dokunmanız yeterli; ürünleriniz ve bilgileriniz hazır:\\n${t.link}\\n\\nAklınıza takılan bir şey olursa bu mesaja yanıt verebilirsiniz, memnuniyetle yardımcı oluruz.`;
    return 'https://wa.me/' + waNo(t.tel) + '?text=' + encodeURIComponent(m); };
""" + a, 1)
a = "    $e('tdtEp').onclick = gon('email'); $e('tdtSms').onclick = gon('sms');"
assert s.count(a) == 1
s = s.replace(a, a + " { const w = $e('tdtWa'); if (w) w.addEventListener('click', (e) => { if (w.classList.contains('dis')) { e.preventDefault(); return; } tdtMsj('WhatsApp açıldı; mesaj hazır, gönder düğmesine basmanız yeterli.'); }); }", 1)
s = s.replace('</head>', '<style>/* TERKWA_PANEL */.tdtWa{display:inline-flex;align-items:center;gap:6px;background:#25d366!important;border-color:#25d366!important;color:#fff!important;text-decoration:none}.tdtWa:hover{background:#1ebe5b!important}.tdtWa.dis{opacity:.45;pointer-events:none}</style></head>', 1)
open(P, 'w', encoding='utf-8').write(s); print('terkwa ok')
