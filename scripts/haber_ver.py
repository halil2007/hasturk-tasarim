# "Gelince haber ver": e-posta + aydınlatma onayı penceresi (HABER_VER); ana sayfa ortak kodu → tüm sayfalar
A = '/home/user/hasturk-tasarim/taslak/tohumexpress-ana-sayfa.html'
s = open(A).read()
if 'HABER_VER' not in s:
    a = "function hsKapat() {"
    JS = r"""// ---------- HABER_VER: stoğa girince e-posta ile haber ----------
function haberVer(k) {
  const u = URUN[k]; if (!u) return;
  let w = document.getElementById('hb');
  if (!w) { const st = document.createElement('style'); st.textContent = `#hb{position:fixed;inset:0;z-index:10001;display:none;align-items:center;justify-content:center;padding:16px;background:rgba(17,32,22,.55)}#hb.on{display:flex}#hb form{background:#fff;border-radius:20px;width:min(440px,100%);padding:24px 22px 20px;display:grid;gap:12px;position:relative;box-shadow:0 30px 80px rgba(0,0,0,.3)}#hb h3{margin:0;font-size:19px;color:var(--g-dd);padding-right:40px;line-height:1.3}#hb p{margin:0;color:var(--muted);font-size:14.5px}#hb input[type=email]{height:48px;border:1.5px solid var(--line);border-radius:12px;padding:0 14px;font-size:16px}#hb input[type=email]:focus{outline:none;border-color:var(--g)}#hb label.on2{display:flex;gap:10px;align-items:flex-start;font-size:13.5px;color:#384239;line-height:1.45;cursor:pointer}#hb label.on2 input{width:20px;height:20px;flex:none;margin-top:1px;accent-color:var(--g)}#hb label.on2 a{color:var(--g);font-weight:600;text-decoration:underline}#hb button[type=submit]{min-height:50px;border:0;border-radius:12px;background:var(--g);color:#fff;font-weight:800;font-size:16px;cursor:pointer}#hb .x{position:absolute;top:10px;right:10px;width:44px;height:44px;border:0;border-radius:50%;background:#f1f3ef;font-size:22px;cursor:pointer}#hb .h{color:#b42318;font-size:13.5px;margin:0}#hb .tm{background:#ecfdf3;border:1px solid #abefc6;border-radius:12px;padding:14px;color:#067647;font-weight:600}`; document.head.appendChild(st); w = document.createElement('div'); w.id = 'hb'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); document.body.appendChild(w); w.addEventListener('click', (e) => { if (e.target === w || e.target.closest('.x')) w.className = ''; }); }
  w.innerHTML = `<form novalidate><button type="button" class="x" aria-label="Kapat">×</button><h3>Gelince haber verelim</h3><p><b>${esc(u[0])}</b> stoğa girdiğinde size bir kez e-posta göndereceğiz.</p>
   <input type="email" name="e" placeholder="E-posta adresiniz" autocomplete="email" required>
   <label class="on2"><input type="checkbox" name="o"><span>E-posta adresimin yalnız bu ürünün stok bildirimi için işlenmesine ilişkin <a href="tohumexpress-bilgi.html#gizlilik" target="_blank">Aydınlatma Metni</a>'ni okudum ve onaylıyorum.</span></label>
   <p class="h" hidden></p><button type="submit">Haber ver</button></form>`;
  w.className = 'on'; const f = w.querySelector('form'), h = f.querySelector('.h'); setTimeout(() => f.e.focus(), 50);
  f.onsubmit = async (ev) => { ev.preventDefault(); h.hidden = true;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.e.value.trim())) { h.textContent = 'Geçerli bir e-posta adresi girin.'; h.hidden = false; return; }
    if (!f.o.checked) { h.textContent = 'Devam etmek için onay kutusunu işaretleyin.'; h.hidden = false; return; }
    const b = f.querySelector('[type=submit]'); b.disabled = true; b.textContent = 'Kaydediliyor…';
    try { const r = await fetch('/api/stok-bildirim', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ urun: k, eposta: f.e.value.trim(), onay: true }) }); const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.hata || 'Kaydedilemedi'); f.innerHTML = `<button type="button" class="x" aria-label="Kapat">×</button><h3>Talebiniz alındı</h3><div class="tm">✓ ${esc(u[0])} stoğa girince ${esc(f.e.value.trim())} adresine haber vereceğiz.</div>`; }
    catch (er) { h.textContent = er.message; h.hidden = false; b.disabled = false; b.textContent = 'Haber ver'; } };
}
"""
    assert a in s; s = s.replace(a, JS + a, 1)
    a2 = "  if (VARY[s] || !URUN[s][4]) { location.href = 'tohumexpress-urun.html?u=' + encodeURIComponent(s); return; }"
    assert a2 in s; s = s.replace(a2, "  if (!VARY[s] && !URUN[s][4]) { haberVer(s); return; }\n" + a2, 1)
    open(A, 'w').write(s)
# Ürün sayfası: "Stoğa girince haber vereceğiz" yazısı yerine pencere
p = '/tmp/claude-0/-home-user-hasturk-tasarim/9bcdfcf6-a401-5bad-947a-f41bd64ca3e4/scratchpad/sepet.py'; t = open(p).read()
t = t.replace("if (!URUN[s][4]) { b.textContent = 'Stoğa girince e-posta ile haber vereceğiz'; return; }", "if (!URUN[s][4]) { if (typeof haberVer === 'function') haberVer(s); return; }")
open(p, 'w').write(t)
print('haber ver ok', s.count('HABER_VER'))
