# Terk edilen sepet zaman çizelgesi (TERKZC_PANEL): sipariş detayındaki gibi gün gruplu çizelge — sepet oluştu/güncellendi (eklenen, çıkarılan ürünler),
# gönderilen e-posta (tıklayınca müşterinin gördüğü önizleme), SMS ve WhatsApp mesajı (tıklayınca metin), kurtarma bağlantısının açılması,
# müşterinin siteye geri dönüşleri (ziyaret başına gezilen sayfalar), sipariş ve personel yorumları.
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'TERKZC_PANEL' in s:
    print('zaten'); raise SystemExit
def r(a, b):
    global s
    assert s.count(a) == 1, a[:80]
    s = s.replace(a, b)
r("${iletKart(t)}</div>", "${terkZc(t)}</div>")
FN = r"""  // TERKZC_PANEL: zaman çizelgesi
  const tzGun = (z) => { const d = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(z).setHours(0, 0, 0, 0)) / 864e5); return d <= 0 ? 'Bugün' : d === 1 ? 'Dün' : d < 7 ? d + ' gün önce' : new Date(z).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' }); };
  const tzSa = (z) => new Date(z).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
  const tzSayfa = (y, b) => { const t0 = String(b || '').replace(/\s*[|–-]\s*(Tohum Express|İlaçlama Pompası).*$/i, '').trim(); return t0 || (y === '/' ? 'Ana sayfa' : y); };
  let TZ = null;
  const terkZc = (t) => { TZ = t; const L = [];
    L.push({ z: Date.parse(t.ilk), ic: '🛒', h: 'Sepet oluşturuldu' + (t.olaylar && t.olaylar.length && t.olaylar[t.olaylar.length - 1].tur === 'olustu' ? ': ' + esc(t.olaylar[t.olaylar.length - 1].metin) : '') });
    (t.olaylar || []).filter((x) => x.tur === 'sepet').forEach((x) => L.push({ z: Date.parse(x.t), ic: '🔄', h: 'Sepet güncellendi' + (x.cihaz ? ' <em class="tzE">' + esc(x.cihaz) + '</em>' : '') + '<div class="tzD">' + x.metin.split(' · ').map((m) => `<span class="${m[0] === '+' ? 'ek' : m[0] === '−' ? 'cik' : ''}">${esc(m)}</span>`).join('') + '</div>' }));
    (t.iletisim || []).forEach((x, i) => { const ad = { eposta: ['✉', 'Kurtarma', '✉ E-postası'], sms: ['💬', 'Kurtarma', '💬 SMS'], whatsapp: ['🟢', 'WhatsApp', '🟢 mesajı'] }[x.kanal];
      L.push({ z: Date.parse(x.t), ic: ad[0], h: `<b class="by">${x.elle === false ? 'Otomasyon <em>sistem</em>' : 'Panel <em>personel</em>'}</b>${ad[1]} <span class="ep" data-il="${i}">${ad[2]}</span> ${x.kanal === 'whatsapp' ? 'WhatsApp’ta açıldı' : x.ok ? 'gönderildi' : '<span class="hata">gönderilemedi</span>'}${x.kime ? ' <span class="tzK">· ' + esc(x.kime) + '</span>' : ''}` }); });
    if (!(t.iletisim || []).length) { if (t.eposta_durum) L.push({ z: Date.parse(t.eposta_durum.t), ic: '✉', h: 'Kurtarma e-postası ' + (t.eposta_durum.ok ? 'gönderildi' : '<span class="hata">gönderilemedi</span>') }); if (t.sms_durum) L.push({ z: Date.parse(t.sms_durum.t), ic: '💬', h: 'Kurtarma SMS’i ' + (t.sms_durum.ok ? 'gönderildi' : '<span class="hata">gönderilemedi</span>') }); }
    if (t.acildi) L.push({ z: Date.parse(t.acildi), ic: '🔗', h: 'Müşteri kurtarma bağlantısını açtı' });
    // ziyaretler: 30 dk içindeki sayfalar tek ziyaret
    const Z = [...(t.ziyaret || [])].sort((a, b) => Date.parse(a.t) - Date.parse(b.t)), G = [];
    Z.forEach((x) => { const z = Date.parse(x.t), g = G[G.length - 1]; if (g && z - g.son < 30 * 6e4) { g.L.push(x); g.son = z; } else G.push({ bas: z, son: z, L: [x] }); });
    G.forEach((g) => { const dk = Math.max(1, Math.round((g.son - g.bas) / 6e4)); L.push({ z: g.bas, ic: '👀', h: `Müşteri siteye geri döndü · <b>${g.L.length} sayfa</b>${g.L.length > 1 ? ', ~' + dk + ' dk' : ''}<div class="tzD tzS">${g.L.map((x) => `<span><time>${tzSa(Date.parse(x.t))}</time><a href="${esc(guvUrl(x.y))}" target="_blank" rel="noopener">${esc(tzSayfa(x.y, x.b))}</a></span>`).join('')}</div>` }); });
    if (t.siparis) L.push({ z: Date.parse(t.kapanis || t.son), ic: '✅', h: `Sipariş verildi: <a href="#siparis/${esc(t.siparis)}">#${esc(t.siparis)}</a> · ${tlx(t.ciro)}` });
    (t.yorumlar || []).forEach((x) => L.push({ z: Date.parse(x.t), ic: '💬', y: 1, h: `<b class="by">${esc(x.kim || 'Personel')} <em>personel</em></b><div class="tzY">${esc(x.metin)}</div>` }));
    L.sort((a, b) => b.z - a.z); let son = '';
    const satir = L.map((x) => { const g = tzGun(x.z), bas = g !== son ? `<div class="zcG"><span>${g}</span></div>` : ''; son = g; return bas + `<div class="zcI${x.y ? ' yorum' : ''}"><span class="ic">${x.ic}</span><div class="zcM">${x.h}<time>${tzSa(x.z)}</time></div></div>`; }).join('');
    return `<div class="card tzK0"><div class="hd"><h3>Zaman çizelgesi</h3></div><div class="zcYaz"><span class="ava">PN</span><textarea id="tzYaz" rows="1" placeholder="Yorum yaz… (yalnız siz ve diğer personel görebilir)"></textarea><button type="button" id="tzGon">Gönder</button></div><small class="zcN">🔒 Yorumları yalnız siz ve diğer personel görebilir.</small><div class="zcL" id="tzL">${satir}</div></div>`; };
  const tzPencere = (x) => { const d = document.createElement('div'); d.className = 'tzPz'; const ad = { eposta: 'E-posta', sms: 'SMS', whatsapp: 'WhatsApp mesajı' }[x.kanal];
    d.innerHTML = `<div role="dialog" aria-modal="true"><div class="u"><b>${ad}</b><small>${trh(x.t)}${x.kime ? ' · ' + esc(x.kime) : ''}${x.kanal === 'whatsapp' ? '' : x.ok ? ' · Gönderildi' : ' · Gönderilemedi'}</small><button type="button" aria-label="Kapat">×</button></div>${x.hata ? `<p class="h">${esc(x.hata)}</p>` : ''}${x.kanal === 'eposta' ? (x.govde ? `<div class="k">Konu: <b>${esc(x.konu || '')}</b></div><iframe sandbox="" title="E-posta önizleme" srcdoc="${esc('<div style="font-family:system-ui,sans-serif;font-size:14px;color:#1d2a1f;padding:16px;max-width:600px;margin:0 auto">' + x.govde + '</div>')}"></iframe>` : '<p class="k">Bu gönderimin içeriği kaydedilmemiş (eski kayıt).</p>') : `<pre>${esc(x.metin || 'Mesaj metni kaydedilmemiş.')}</pre>`}</div>`;
    document.body.appendChild(d); const k = () => d.remove(); d.onclick = (e) => { if (e.target === d || e.target.closest('.u button')) k(); }; };
  document.addEventListener('click', (e) => { const b = e.target.closest('#tzL .ep[data-il]'); if (b && TZ) tzPencere(TZ.iletisim[+b.dataset.il]); });
  document.addEventListener('click', async (e) => { if (!e.target.closest('#tzGon') || !TZ) return; const a = $e('tzYaz'), m = a.value.trim(); if (!m) return; e.target.disabled = true; try { await sipApi('/abandoned-carts/' + TZ.sid + '/not', 'POST', { metin: m }); terkAc(TZ.sid); } catch (z) { e.target.disabled = false; tdtMsj(z.message, true); } });
"""
r("  const terkAc = async (sid) => {", FN + "  const terkAc = async (sid) => {")
CSS = """<style>/* TERKZC_PANEL */
.card:has(>.tdtZ){display:none}
.tzK0 .zcL{max-height:640px}.tzY{background:#fffbeb;border:1px solid #fde68a;border-radius:10px;padding:8px 10px;margin-top:4px;white-space:pre-wrap;font:inherit;font-size:13.5px;text-align:left;color:#1f2937}
.tzD{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}.tzD span{font-size:12.5px;border:1px solid var(--line);border-radius:8px;padding:2px 8px;background:#f8fafc;color:#334155}.tzD span.ek{background:#f0fdf4;border-color:#bbf7d0;color:#166534}.tzD span.cik{background:#fef2f2;border-color:#fecaca;color:#991b1b}
.tzS{display:grid;gap:4px}.tzS span{display:flex;gap:8px;align-items:center;background:#fff}.tzS time{color:var(--muted);font-size:11.5px;margin:0!important;font-variant-numeric:tabular-nums}.tzS a{color:#1d4ed8;text-decoration:none;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tzE{font-style:normal;font-size:11px;background:#eef2ff;color:#3730a3;border-radius:5px;padding:1px 6px}.tzK{color:var(--muted);font-size:12.5px}
.tzPz{position:fixed;inset:0;background:rgba(15,23,42,.45);z-index:90;display:grid;place-items:center;padding:16px}.tzPz>div{background:#fff;border-radius:16px;width:100%;max-width:680px;max-height:90vh;overflow:auto}
.tzPz .u{display:flex;gap:10px;align-items:center;padding:14px 16px;border-bottom:1px solid var(--line);position:sticky;top:0;background:#fff}.tzPz .u small{color:var(--muted)}.tzPz .u button{margin-left:auto;border:0;background:#f1f5f9;border-radius:8px;width:32px;height:32px;font-size:18px;cursor:pointer}
.tzPz iframe{display:block;width:100%;height:60vh;border:0}.tzPz pre{white-space:pre-wrap;margin:0;padding:16px;font:inherit;font-size:14px;line-height:1.55;background:#f8fafc!important;color:#1f2937!important}.tzPz .k{padding:10px 16px;margin:0;font-size:13.5px;color:#475569}.tzPz .h{color:var(--red);padding:10px 16px;margin:0}
</style></head>"""
s = s.replace('</head>', CSS, 1)
open(P, 'w', encoding='utf-8').write(s); print('terkzc ok')
