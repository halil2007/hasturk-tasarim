# Panel › Sipariş detayı (ikas gibi): zaman çizelgesi (yapan, e-posta önizleme, personel yorumu), dönüşüm detayları
# (cihaz, oturum süresi, kaynak, UTM, gezilen sayfalar), etiketler, fatura, önceki/sonraki (SIPDET_PANEL)
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'SIPDET_PANEL' in s:
    print('zaten'); raise SystemExit
r = [
 ("""    <div class="od-c" style="grid-column:1/-1"><h4>İşlem geçmişi</h4><div class="log">${log.slice().reverse().map(([t, x]) => `<div><span>${t}</span><div>${x}</div></div>`).join('')}</div></div>""",
  """    <div class="od-c"><h4>Dönüşüm detayları</h4><div id="dnK"><small style="color:var(--muted)">Yükleniyor…</small></div></div>
    <div class="od-c"><h4>Etiketler</h4><div id="etK"></div>${g.invoice && g.invoice.url ? `<h4 style="margin-top:14px">Fatura</h4><a class="act gh" href="${esc(g.invoice.url)}" target="_blank" rel="noopener">Faturayı aç ↗</a>` : ''}</div>
    <div class="od-c" style="grid-column:1/-1"><h4>Zaman çizelgesi</h4><div class="zcYaz"><span class="ava">PN</span><textarea id="zcYaz" rows="1" placeholder="Yorum yaz… (yalnız siz ve diğer personel görebilir)"></textarea><button class="pri" type="button" id="zcGon">Gönder</button></div><small class="zcN">🔒 Yorumları yalnız siz ve diğer personel görebilir.</small><div id="zcList" class="zcL"><small style="color:var(--muted)">Yükleniyor…</small></div></div>"""),
 ("""      <button class="full" onclick="const t=prompt('Not (müşteri görmez):');if(t&&t.trim())sipIsle('${o.no}',{note:t.trim()},this)">+ Not ekle</button>""",
  """      <button class="full" onclick="const z=document.getElementById('zcYaz');if(z){z.scrollIntoView({behavior:'smooth',block:'center'});z.focus()}">+ Not / yorum ekle</button>"""),
 ("""onclick="if(confirm('Sipariş iptal edilsin mi? Ürünler stoğa geri eklenir.'))sipIsle('${o.no}',{status:'iptal'},this)">Siparişi iptal et</button>""",
  """onclick="if(!this.dataset.on){this.dataset.on=1;this.textContent='İptal edilsin mi? Ürünler stoğa döner — onay için tekrar basın';return}sipIsle('${o.no}',{status:'iptal'},this)">Siparişi iptal et</button>"""),
 ("${g.note ? `<div class=\"od-c\" style=\"grid-column:1/-1\"><h4>Müşteri notu</h4><div class=\"addr\">${esc(g.note)}</div></div>` : ''}", "${g.customer_note ? `<div class=\"od-c\" style=\"grid-column:1/-1\"><h4>Müşteri notu</h4><div class=\"addr\">${esc(g.customer_note)}</div></div>` : ''}"),
 ("  if (kg && g.status === 'hazirlaniyor') kgDurumCiz();\n}", "  if (kg && g.status === 'hazirlaniyor') kgDurumCiz();\n  sipDetEk(o); /* SIPDET_PANEL */\n}"),
]
for a, b in r:
    assert s.count(a) == 1, a[:70]
    s = s.replace(a, b, 1)
import re
m = re.search(r"\$\{tr\(o\.tarih\)\} · \$\{f\.type === 'corporate' \? 'Kurumsal' : 'Bireysel'\} · \$\{ode\}</div>", s)
assert m
s = s.replace(m.group(0), m.group(0)[:-6] + """<span class="odNav"><button type="button" onclick="sipKomsu('${o.no}',-1)">← Önceki</button><button type="button" onclick="sipKomsu('${o.no}',1)">Sonraki →</button></span></div>""", 1)

CSS = """<style>/* SIPDET_PANEL */
.od-top{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.odNav{margin-left:auto;display:flex;gap:6px}.odNav button{height:34px;padding:0 12px;border:1px solid var(--line);border-radius:9px;background:#fff;font-weight:600;cursor:pointer}
.dnB{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px}.dnB div{border:1px solid var(--line);border-radius:10px;padding:8px 10px;font-size:12.5px;color:var(--muted)}.dnB b{display:block;color:#0f172a;font-size:14px;margin-top:2px}
.dnS{display:flex;gap:8px;font-size:13.5px;line-height:1.5}.dnS i{width:8px;height:8px;border-radius:50%;background:#16a34a;margin-top:6px;flex:none}.dnA{display:inline-block;margin-top:10px;font-size:13.5px;font-weight:600;color:var(--p,#2563eb);cursor:pointer;background:none;border:0;padding:0}
.etC{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.etC span{display:inline-flex;gap:6px;align-items:center;background:#eef2ff;color:#3730a3;border-radius:8px;padding:3px 9px;font-size:12.5px}.etC button{border:0;background:none;cursor:pointer;color:inherit;padding:0;font-size:14px}
#etIn{width:100%;height:40px;border:1px solid var(--line);border-radius:10px;padding:0 10px}
.zcYaz{display:flex;gap:8px;align-items:flex-start}.zcYaz .ava{flex:none}.zcYaz textarea{flex:1;min-height:42px;border:1px solid var(--line);border-radius:10px;padding:10px 12px;font:inherit;resize:vertical}.zcYaz button{height:42px;padding:0 16px;border:0;border-radius:10px;background:var(--p,#2563eb);color:#fff;font-weight:700;cursor:pointer}
.zcN{display:block;color:var(--muted);margin:6px 0 10px 44px}
.zcL{max-height:520px;overflow:auto;padding-right:4px}.zcG{display:flex;align-items:center;gap:10px;margin:14px 0 8px;font-size:12px;color:#475569}.zcG span{border:1px solid var(--line);border-radius:999px;padding:2px 10px;background:#fff}.zcG::after{content:'';flex:1;height:1px;background:var(--line)}
.zcI{display:grid;grid-template-columns:30px minmax(0,1fr);gap:10px;padding:7px 0;position:relative}.zcI .ic{width:30px;height:30px;border-radius:50%;background:#eef2ff;display:grid;place-items:center;font-size:14px}
.zcI .zcM{font-size:13.5px;line-height:1.5;color:#334155}.zcI .zcM b.by{display:inline-flex;align-items:center;gap:5px;font-weight:600;color:#0f172a;margin-right:4px}.zcI .zcM b.by em{font-style:normal;font-size:10.5px;background:#f1f5f9;border-radius:5px;padding:1px 5px;color:#475569}
.zcI .zcM time{color:var(--muted);font-size:12px;margin-left:6px}.zcI .zcM .ep{display:inline-flex;gap:4px;align-items:center;border:1px solid var(--line);border-radius:7px;padding:1px 7px;background:#fff;font-weight:600;cursor:pointer;font-size:12.5px}.zcI .zcM .hata{color:var(--red)}
.zcI.yorum .m{background:#fffbeb;border:1px solid #fde68a;border-radius:10px;padding:8px 10px}
#epOn,#otOn{position:fixed;inset:0;background:rgba(15,23,42,.5);z-index:120;display:none;align-items:center;justify-content:center;padding:16px}#epOn.on,#otOn.on{display:flex}
#epOn .k,#otOn .k{background:#fff;border-radius:16px;width:100%;max-width:760px;max-height:92vh;display:flex;flex-direction:column;overflow:hidden}#epOn .h,#otOn .h{display:flex;justify-content:space-between;align-items:center;padding:14px 18px;border-bottom:1px solid var(--line)}#epOn .h b,#otOn .h b{font-size:16px}
#epOn .h button,#otOn .h button{width:36px;height:36px;border:0;border-radius:9px;background:#f1f5f9;font-size:20px;cursor:pointer}#epOn .d{display:flex;gap:18px;padding:12px 18px;font-size:12.5px;color:var(--muted);flex-wrap:wrap}#epOn .d b{color:#0f172a;display:block;font-size:13px}
#epOn iframe{flex:1;width:100%;min-height:60vh;border:0;background:#f5f7fb}#otOn .b{padding:16px 18px;overflow:auto;font-size:14px;line-height:1.7}#otOn .b .s{background:#f8fafc;border-radius:12px;padding:12px 14px;margin-bottom:12px}#otOn .b ol{margin:6px 0 0;padding-left:20px;font-size:13px}
@media(max-width:860px){.odNav{margin-left:0;width:100%}.odNav button{flex:1}.zcN{margin-left:0}}
</style>"""
s = s.replace('</head>', CSS + '</head>', 1)

JS = r"""
// ---------- SIPDET_PANEL ----------
function sipKomsu(no, yon) { const L = (typeof SIPARIS !== 'undefined' ? SIPARIS : []), i = L.findIndex((x) => x.no === no), y = L[i + yon]; if (y) sipDet(y.no); }
const sdSure = (sn) => { sn = +sn || 0; return String(Math.floor(sn / 60)).padStart(2, '0') + ':' + String(sn % 60).padStart(2, '0') + ' dk'; };
const sdKaynak = (s) => { const u = s.utm || {}; if (u.source) return esc(u.source) + (u.medium ? ' / ' + esc(u.medium) : '') + ' kampanyası'; if (s.ref) { try { return esc(new URL(s.ref).hostname.replace(/^www\./, '')) + ' yönlendirmesi'; } catch (e) {} } return 'doğrudan ziyaret'; };
function sdOturum(no) {
  const o = sipBul(no), s = o && o.ham && o.ham.session; if (!s) return; let m = document.getElementById('otOn');
  if (!m) { document.body.insertAdjacentHTML('beforeend', '<div id="otOn"><div class="k"><div class="h"><b>Sipariş oturum ayrıntıları</b><button type="button" aria-label="Kapat">×</button></div><div class="b"></div></div></div>'); m = document.getElementById('otOn'); m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('.h button')) m.classList.remove('on'); }); }
  const u = s.utm || {}, b0 = (s.sayfalar[0] || {}).t || 0;
  m.querySelector('.b').innerHTML = `<div class="s">🧭 Sipariş <b>${sdKaynak(s)}</b> ile oluşturulmuştur.<br>🌐 Yönlendiren: ${s.ref ? `<a href="${esc(guvUrl(s.ref))}" target="_blank" rel="noopener">${esc(s.ref)}</a>` : '—'}<br>🖥 Cihaz: ${esc(s.cihaz)} - ${esc(s.os)} - ${esc(s.tarayici)}<br>⏳ Oturum süresi: ${sdSure(s.sure)}<br>🔗 Başlangıç sayfası: ${s.ilk ? `<a href="${esc(guvUrl(s.ilk))}" target="_blank" rel="noopener">${esc(s.ilk)}</a>` : '—'}</div>
    <b>UTM bilgileri</b><div style="color:var(--muted);margin-bottom:12px">${Object.keys(u).length ? Object.entries(u).map(([k, v]) => `utm_${esc(k)}: <b style="color:#0f172a">${esc(v)}</b>`).join('<br>') : 'UTM bilgisi bulunamadı.'}</div>
    <b>Gezilen sayfalar (${s.sayfalar.length})</b><ol>${s.sayfalar.map((x) => `<li>${esc(x.u)} <span style="color:var(--muted)">+${sdSure(Math.round((x.t - b0) / 1000))}</span></li>`).join('')}</ol>`;
  m.classList.add('on');
}
function sdEposta(no, id, konu, kime, t, ok) {
  let m = document.getElementById('epOn');
  if (!m) { document.body.insertAdjacentHTML('beforeend', '<div id="epOn"><div class="k"><div class="h"><b>E-posta önizlemesi</b><button type="button" aria-label="Kapat">×</button></div><div class="d"></div><iframe title="E-posta"></iframe></div></div>'); m = document.getElementById('epOn'); m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('.h button')) { m.classList.remove('on'); m.querySelector('iframe').src = 'about:blank'; } }); }
  m.querySelector('.d').innerHTML = `<div>Konu<b>${esc(konu)}</b></div><div>Alıcı<b>${esc(kime)}</b></div><div>${ok ? 'Gönderildi' : '<span style="color:var(--red)">Gönderilemedi</span>'}<b>${esc(new Date(t).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' }))}</b></div>`;
  m.querySelector('iframe').src = '/api/v1/orders/' + encodeURIComponent(String(no).replace(/\D/g, '')) + '/emails/' + encodeURIComponent(id); m.classList.add('on');
}
async function sipDetEk(o) {
  const g = o.ham, no = String(g.order_no), $i = (x) => document.getElementById(x);
  // Dönüşüm detayları
  const s = g.session, dn = $i('dnK');
  if (dn) dn.innerHTML = s ? `<div class="dnB"><div>Cihaz<b>${esc(s.cihaz)}</b></div><div>Oturum süresi<b>${sdSure(s.sure)}</b></div></div><div class="dnS"><i></i><div>Sipariş <b>${sdKaynak(s)}</b> ile oluşturulmuştur.<br><small style="color:var(--muted)">${esc(new Date(g.created_at).toLocaleDateString('tr-TR', { dateStyle: 'long' }))}</small></div></div><button type="button" class="dnA" onclick="sdOturum('${esc(o.no)}')">Oturum detaylarını göster</button>`
    : '<small style="color:var(--muted)">Bu sipariş için oturum bilgisi yok (oturum izi 30 Kasım 2026\'dan sonraki sitedeki siparişlerde görünür).</small>';
  // Etiketler
  const et = $i('etK'), ciz = () => { if (!et) return; et.innerHTML = `<input id="etIn" placeholder="Etiket yazıp Enter'a basın" maxlength="40"><div class="etC">${(g.tags || []).map((x) => `<span>${esc(x)}<button type="button" data-x="${esc(x)}" aria-label="Kaldır">×</button></span>`).join('')}</div>`;
    const kay = async (L) => { try { const d = await sipApi('/orders/' + no, 'PATCH', { tags: L }); g.tags = d.tags || L; ciz(); } catch (e) {} };
    $i('etIn').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); const v = e.target.value.trim(); if (v && !(g.tags || []).includes(v)) kay([...(g.tags || []), v]); } });
    et.querySelector('.etC').addEventListener('click', (e) => { const b = e.target.closest('button[data-x]'); if (b) kay((g.tags || []).filter((x) => x !== b.dataset.x)); }); };
  ciz();
  // Personel yorumu
  const gon = $i('zcGon'); if (gon) gon.onclick = async () => { const t = $i('zcYaz').value.trim(); if (!t) return; gon.disabled = true; try { const d = await sipApi('/orders/' + no, 'PATCH', { comment: t }); o.ham = d; $i('zcYaz').value = ''; g.history = d.history; zc(); } catch (e) { $i('zcYaz').value = ''; $i('zcYaz').placeholder = 'Kaydedilemedi: ' + e.message; } finally { gon.disabled = false; } };
  // Zaman çizelgesi: sipariş geçmişi + gönderilen e-postalar, günlere göre
  let E = []; const zc = () => { const yer = $i('zcList'); if (!yer) return;
    const ikon = (x) => x.ep ? '✉' : x.type === 'yorum' ? '💬' : x.type === 'odeme' || /ödeme|kart|iade/i.test(x.message) ? '💳' : x.type === 'kargo' || /kargo|teslim/i.test(x.message) ? '🚚' : '🛒';
    const L = [...(g.history || []).map((x) => ({ ...x, z: Date.parse(x.at) })), ...E.map((x) => ({ ep: x, z: Date.parse(x.t), at: x.t }))].sort((a, b) => b.z - a.z);
    const gun = (z) => { const d = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(z).setHours(0, 0, 0, 0)) / 864e5); return d <= 0 ? 'Bugün' : d === 1 ? 'Dün' : d + ' gün önce'; };
    let son = ''; yer.innerHTML = L.map((x) => { const gg = gun(x.z), bas = gg !== son ? `<div class="zcG"><span>${gg}</span></div>` : ''; son = gg; const saat = new Date(x.z).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
      if (x.ep) { const e = x.ep; return bas + `<div class="zcI"><span class="ic">✉</span><div class="zcM">${esc(e.ad || e.konu)} <span class="ep" onclick="sdEposta('${esc(no)}','${esc(e.id)}',${esc(JSON.stringify(e.konu))},${esc(JSON.stringify(e.kime))},'${esc(e.t)}',${e.ok ? 1 : 0})">✉ E-postası</span> ${e.ok ? 'gönderildi' : '<span class="hata">gönderilemedi</span>'}<time>${saat}</time></div></div>`; }
      const by = x.by ? `<b class="by">${esc(x.by)}${x.by === 'Panel' ? ' <em>personel</em>' : /Ziraat|Kargonomi|Müşteri/.test(x.by) ? '' : ' <em>entegrasyon</em>'}</b>` : '';
      return bas + `<div class="zcI${x.type === 'yorum' ? ' yorum' : ''}"><span class="ic">${ikon(x)}</span><div class="zcM">${by}${esc(x.message)}<time>${saat}</time></div></div>`; }).join('') || '<small style="color:var(--muted)">Kayıt yok.</small>'; };
  zc(); try { E = await sipApi('/orders/' + no + '/emails', 'GET'); zc(); } catch (e) {}
}
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w', encoding='utf-8').write(s); print('sipdet panel ok')
