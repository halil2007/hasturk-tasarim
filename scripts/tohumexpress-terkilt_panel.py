# Terk edilen sepet iletişim geçmişi (TERKILT_PANEL): listede e-posta / SMS / WhatsApp rozetleri; detayda giden e-postanın önizlemesi,
# SMS ve WhatsApp mesaj metni (kim, ne zaman, elle/otomatik). WhatsApp düğmesine basılınca mesaj kayda geçer.
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'TERKILT_PANEL' in s:
    print('zaten'); raise SystemExit
def r(a, b):
    global s
    assert s.count(a) == 1, a[:80]
    s = s.replace(a, b)
r("""  const epD = (t) => t.eposta_durum ? (t.eposta_durum.ok ? '<span class="tkE ok">✓ Gönderildi</span>' : '<span class="tkE yok">✕ Gönderilemedi</span>') : '<span class="tkE izinsiz">Gönderilmedi</span>';""",
  """  const epD = (t) => { const b = []; if (t.eposta_durum) b.push(t.eposta_durum.ok ? '<span class="tkE ok">✉ E-posta</span>' : '<span class="tkE yok">✉ Gitmedi</span>'); if (t.sms_durum) b.push(t.sms_durum.ok ? '<span class="tkE ok">SMS</span>' : '<span class="tkE yok">SMS gitmedi</span>'); if (t.wa_durum) b.push('<span class="tkE ok">WhatsApp</span>'); return b.length ? '<span class="tkEs">' + b.join('') + '</span>' : '<span class="tkE izinsiz">Gönderilmedi</span>'; }; // TERKILT_PANEL
  const IKN = { eposta: ['✉', 'E-posta'], sms: ['💬', 'SMS'], whatsapp: ['🟢', 'WhatsApp'] };
  const iletKart = (t) => { let L = t.iletisim || []; if (!L.length) L = [t.eposta_durum && { kanal: 'eposta', ...t.eposta_durum }, t.sms_durum && { kanal: 'sms', ...t.sms_durum }].filter(Boolean);
    return `<div class="card"><div class="hd"><h3>İletişim geçmişi</h3></div><div class="tdtI">${L.length ? L.map((x) => `<details class="tdtIx"><summary><span>${IKN[x.kanal][0]}</span><b>${IKN[x.kanal][1]}</b>${x.kanal === 'whatsapp' ? '<span class="tkE ok">WhatsApp’ta açıldı</span>' : x.ok ? '<span class="tkE ok">Gönderildi</span>' : '<span class="tkE yok">Gönderilemedi</span>'}<small>${trh(x.t)}${x.kime ? ' · ' + esc(x.kime) : ''}${x.elle === false ? ' · otomatik' : x.elle ? ' · panelden' : ''}</small></summary>${x.hata ? `<p class="tdtIh">${esc(x.hata)}</p>` : ''}${x.kanal === 'eposta' ? (x.govde ? `<div class="tdtIk">Konu: <b>${esc(x.konu || '')}</b></div><iframe sandbox="" title="E-posta önizleme" srcdoc="${esc('<div style="font-family:system-ui,sans-serif;font-size:14px;color:#1d2a1f;padding:14px;max-width:600px">' + x.govde + '</div>')}"></iframe>` : '<p class="tdtIk">Bu gönderimin içeriği kaydedilmemiş (eski kayıt).</p>') : x.metin ? `<pre>${esc(x.metin)}</pre>` : '<p class="tdtIk">Mesaj metni kaydedilmemiş (eski kayıt).</p>'}</details>`).join('') : '<p class="kN" style="margin:0">Bu sepete henüz e-posta, SMS ya da WhatsApp mesajı gönderilmedi.</p>'}</div></div>`; };""")
r("""'<span class="kN">Müşteri adres alanına geçmeden ayrıldı.</span>'}</div></div></div></div>""",
  """'<span class="kN">Müşteri adres alanına geçmeden ayrıldı.</span>'}</div></div></div>${iletKart(t)}</div>""")
r("""tdtMsj('WhatsApp açıldı; mesaj hazır, gönder düğmesine basmanız yeterli.'); }""",
  """tdtMsj('WhatsApp açıldı; mesaj hazır, gönder düğmesine basmanız yeterli.'); let m = ''; try { m = decodeURIComponent(w.href.split('?text=')[1] || ''); } catch (z) {} sipApi('/abandoned-carts/' + t.sid + '/whatsapp', 'POST', { metin: m }).then(() => setTimeout(() => terkAc(t.sid), 600)).catch(() => {}); }""")
s = s.replace("<th>E-posta durumu</th>", "<th>İletişim</th>")
CSS = """<style>/* TERKILT_PANEL */
.tkEs{display:inline-flex;gap:4px;flex-wrap:wrap}
.tdtI{display:grid;gap:8px}.tdtIx{border:1px solid var(--line);border-radius:12px;background:#fff;overflow:hidden}
.tdtIx summary{list-style:none;cursor:pointer;padding:10px 12px;display:flex;gap:8px;align-items:center;flex-wrap:wrap;font-size:14px}.tdtIx summary::-webkit-details-marker{display:none}
.tdtIx summary small{color:var(--muted);font-size:12.5px;margin-left:auto}.tdtIx[open] summary{border-bottom:1px solid var(--line);background:#f8fafc}
.tdtIx pre{white-space:pre-wrap;margin:0;padding:12px;font:inherit;font-size:13.5px;line-height:1.5;color:#1f2937!important;background:#f8fafc!important;border:0;border-radius:0}.tdtIx iframe{display:block;width:100%;height:380px;border:0;background:#fff}
.tdtIk{margin:0;padding:8px 12px;font-size:13px;color:var(--muted)}.tdtIh{margin:0;padding:8px 12px;color:var(--red);font-size:13px}
</style></head>"""
s = s.replace('</head>', CSS, 1)
open(P, 'w', encoding='utf-8').write(s); print('terkilt ok')
