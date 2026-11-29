# Panel güvenlik düzeltmeleri (GUVENLIK_PANEL): müşteri verisinin kaçışlanması, güvenli bağlantılar,
# HTML önizlemelerinde izinli liste temizleyicisi, ana anahtarın kalıcı saklanmaması. Panel üreticilerinden sonra çalışır.
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P).read()
if 'GUVENLIK_PANEL' in s:
    print('zaten'); raise SystemExit
def r(a, b, n=1):
    global s
    c = s.count(a)
    assert c == n, (a[:90], c)
    s = s.replace(a, b)

# 1) esc tek tırnağı da kaçışlasın; güvenli bağlantı ve güvenli HTML yardımcıları
i = s.index('const esc = (t) =>'); j = s.index(';', s.index('[c]', i)) + 1
s = s[:i] + r"""const esc = (t) => String(t ?? '').replace(/[&<>"'`]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' })[c]); /* GUVENLIK_PANEL */
const gBag = (u) => { const d = String(u || '').replace(/[\u0000- \u007f-\u009f]/g, ''); return /^https:\/\/[^"'<>`]+$/i.test(d) || /^\/(?!\/)[^"'<>`]*$/.test(d) ? d : '#'; };
const gHtml = (h) => { const doc = new DOMParser().parseFromString('<body>' + String(h || ''), 'text/html'), IZ = /^(p|br|hr|h[1-6]|strong|b|em|i|u|s|small|sup|sub|mark|blockquote|ul|ol|li|dl|dt|dd|a|img|figure|figcaption|table|thead|tbody|tfoot|tr|th|td|caption|div|span|section|article|details|summary|address|code|pre)$/i, OZ = { a: ['href', 'target', 'rel'], img: ['src', 'alt', 'width', 'height', 'loading'], td: ['colspan', 'rowspan'], th: ['colspan', 'rowspan', 'scope'] };
  const gez = (el) => { [...el.children].forEach((c) => { const ad = c.tagName.toLowerCase(); if (!IZ.test(ad)) { if (/^(script|style|iframe|object|embed|svg|math|template|noscript|textarea|select|frame|frameset)$/.test(ad)) c.remove(); else { gez(c); c.replaceWith(...c.childNodes); } return; }
    [...c.attributes].forEach((a) => { const k = a.name.toLowerCase(); if (!['class', 'id', 'title'].concat(OZ[ad] || []).includes(k)) c.removeAttribute(a.name); else if (k === 'href' || k === 'src') { const v = a.value.replace(/[\u0000- ]/g, ''); if (!(/^(https?:\/\/|mailto:|tel:|#)/i.test(v) || /^\/(?!\/)/.test(v)) || (k === 'src' && !/^(https:\/\/|\/(?!\/))/i.test(v))) c.removeAttribute(a.name); } });
    gez(c); }); };
  gez(doc.body); return doc.body.innerHTML; };
// Sunucudan gelen sipariş verisinde HTML/JS karakterleri zararsızlaştırılır (ikinci savunma katmanı)
(function () { const t = (x) => typeof x === 'string' ? x.replace(/[<>`]/g, '') : Array.isArray(x) ? x.map(t) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, t(v)])) : x; if (window.GERCEK) window.GERCEK = t(window.GERCEK); window.gTemiz = t; })();""" + s[j:]

# 2) Kaçışlanmamış müşteri alanları
r("<br><small>${m.il}${m.k ? ' · Kurumsal' : ''}</small>", "<br><small>${esc(m.il)}${m.k ? ' · Kurumsal' : ''}</small>")
r("${o.dur === 'kar' || o.dur === 'tes' ? o.kar + ' Kargo' : '1 paket'}", "${o.dur === 'kar' || o.dur === 'tes' ? esc(o.kar) + ' Kargo' : '1 paket'}")
r("<dt>E-posta</dt><dd>${m.mail}</dd><dt>Telefon</dt><dd>${m.tel}</dd><dt>İl / ilçe</dt><dd>${m.il}</dd>", "<dt>E-posta</dt><dd>${esc(m.mail)}</dd><dt>Telefon</dt><dd>${esc(m.tel)}</dd><dt>İl / ilçe</dt><dd>${esc(m.il)}</dd>")
r("<b>${esc(m.ad)}</b><br><small>${m.mail}</small></div></div></td><td>${m.il}</td>", "<b>${esc(m.ad)}</b><br><small>${esc(m.mail)}</small></div></div></td><td>${esc(m.il)}</td>")
r("<dl class=\"kv\"><dt>Teslimat</dt><dd>${m.il}</dd>", "<dl class=\"kv\"><dt>Teslimat</dt><dd>${esc(m.il)}</dd>")
r("$('#mnMusBilgi').innerHTML = m ? `${m.il} ·", "$('#mnMusBilgi').innerHTML = m ? `${esc(m.il)} ·")
import re
for pat in [r'\$\{m\.tel\}', r'\$\{a\.m\.mail\}']:
    s = re.sub(pat, lambda x: '${esc(' + x.group(0)[2:-1] + ')}', s)
# 3) Kopyala düğmesi: satır içi JS yerine veri özniteliği
r("""<button class="cp" onclick="navigator.clipboard && navigator.clipboard.writeText(${JSON.stringify(kopya).replace(/"/g, '&quot;')})">⧉ Kopyala</button>""",
  """<button class="cp" data-kopya="${esc(kopya)}" onclick="navigator.clipboard && navigator.clipboard.writeText(this.dataset.kopya)">⧉ Kopyala</button>""")
# 4) Bağlantılar yalnız https ya da site içi yol
r('href="${esc(g.shipment.tracking_url)}"', 'href="${esc(gBag(g.shipment.tracking_url))}"')
r('href="${esc(f.url)}"', 'href="${esc(gBag(f.url))}"')
r('href="${esc(x.sayfa)}"', 'href="${esc(gBag(x.sayfa))}"')
r('href="${esc(x.yol)}"', 'href="${esc(gBag(x.yol))}"')
# 5) HTML önizlemeleri: izinli liste temizleyicisi
r("""const onz = () => { const d = document.createElement('div'); d.innerHTML = $u('#ueAck').value.replace(/<\\s*(script|iframe|style)[\\s\\S]*?<\\s*\\/\\s*\\1\\s*>/gi, ''); d.querySelectorAll('*').forEach((x) => [...x.attributes].forEach((a) => /^on/i.test(a.name) && x.removeAttribute(a.name))); $u('#ueOnz').innerHTML = d.innerHTML; };""",
  """const onz = () => { $u('#ueOnz').innerHTML = gHtml($u('#ueAck').value); };""")
r("""onz = () => { $w('#sgO').innerHTML = $w('#sgH').value.replace(/<\\s*(script|iframe|style)[\\s\\S]*?<\\s*\\/\\s*\\1\\s*>/gi, ''); };""",
  """onz = () => { $w('#sgO').innerHTML = gHtml($w('#sgH').value); };""")
# 6) Ana API anahtarı tarayıcıda kalıcı saklanmaz (yalnız bu sekme); eski kayıt silinir
r("anaAl = () => { try { return localStorage.getItem('teAnaAnahtar') || ''; } catch (e) { return ''; } };",
  "anaAl = () => { try { localStorage.removeItem('teAnaAnahtar'); return sessionStorage.getItem('teAnaAnahtar') || ''; } catch (e) { return ''; } };")
r("try { localStorage.setItem('teAnaAnahtar', $a('apiAna').value.trim()); } catch (e) {}", "try { sessionStorage.setItem('teAnaAnahtar', $a('apiAna').value.trim()); } catch (e) {}")
r("try { localStorage.removeItem('teAnaAnahtar'); } catch (e) {}", "try { sessionStorage.removeItem('teAnaAnahtar'); localStorage.removeItem('teAnaAnahtar'); } catch (e) {}")
open(P, 'w').write(s); print('güvenlik panel ok')
