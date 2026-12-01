# Ayarlar › Mağaza bilgileri: "Mağaza adı ve logo" kartı (MAGAZAMARKA_PANEL). KV ayar:magaza.ad / .logo (/settings/store).
# Tema havuzundaki temalar (ör. Matbaa ve Promosyon) metin logoda bu adı, logo yüklüyse logoyu gösterir (tema-havuz.js markaDoldur).
# Logo: dosya seç → /api/v1/images'a yüklenir, adresi alana yazılır; ya da https adresi yapıştırılır. İdempotent.
import sys
P = sys.argv[1] if len(sys.argv) > 1 else 'taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'MAGAZAMARKA_PANEL' in s:
    print('magazamarka zaten'); raise SystemExit
CSS = """<style>/* MAGAZAMARKA_PANEL */
.mmK{margin-bottom:14px}.mmG{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px}
.mmL{display:flex;align-items:center;gap:14px;flex-wrap:wrap}.mmOn{width:180px;height:64px;border:1px dashed var(--line);border-radius:12px;display:grid;place-items:center;background:#f8fafc;overflow:hidden;color:#64748b;font-size:12.5px;text-align:center}
.mmOn img{max-width:100%;max-height:100%;object-fit:contain}.mmAlt{display:flex;justify-content:flex-end;align-items:center;gap:12px;margin-top:14px;padding-top:12px;border-top:1px solid var(--line)}.mmAlt .kMsj{margin-right:auto}
@media(max-width:760px){.mmG{grid-template-columns:minmax(0,1fr)}}
</style></head>"""
s = s.replace('</head>', CSS, 1)
JS = r"""
// MAGAZAMARKA_PANEL: Ayarlar › Mağaza bilgileri › Mağaza adı ve logo
(function () {
  const $e = (x) => document.getElementById(x), mg = $e('ay-magaza'); if (!mg) return;
  const kur = () => { if ($e('mmK')) return;
    const h = `<div class="card mmK" id="mmK"><div class="hd"><div><h3>Mağaza adı ve logo</h3></div></div>
      <p class="kN" style="margin:-4px 0 12px">Temalarda logo alanında görünür. Logo yüklemezseniz mağaza adı yazı olarak gösterilir.</p>
      <div class="mmG"><label class="f">Mağaza adı<input id="mmAd" maxlength="60" placeholder="ör. Firma Adı"></label>
      <div class="f">Logo<div class="mmL"><div class="mmOn" id="mmOn">Logo yok</div><div style="display:grid;gap:8px;min-width:0;flex:1">
        <input id="mmLogo" maxlength="300" placeholder="https://… ya da yüklenen görselin adresi">
        <div style="display:flex;gap:8px;flex-wrap:wrap"><label class="btn" style="cursor:pointer">Görsel yükle<input type="file" id="mmDos" accept="image/png,image/jpeg,image/webp,image/avif" hidden></label><button class="btn" type="button" id="mmSil">Logoyu kaldır</button></div>
        <small class="kN">PNG, JPG ya da WebP · en çok 4 MB · yatay logo önerilir (ör. 480×160).</small></div></div></div></div>
      <div class="mmAlt"><span class="kMsj" id="mmM"></span><button class="btn pri" type="button" id="mmKyd">Kaydet</button></div></div>`;
    const ilk = mg.querySelector('.card'); if (ilk) ilk.insertAdjacentHTML('beforebegin', h); else mg.insertAdjacentHTML('beforeend', h);
    const on = () => { const v = $e('mmLogo').value.trim(), vs = document.querySelector('.side .brand img'); $e('mmOn').innerHTML = /^(https:\/\/|\/)/.test(v) ? '<img alt="Logo önizleme" src="' + esc(v) + '">' : vs ? '<img alt="Şu an kullanılan logo" src="' + esc(vs.getAttribute('src')) + '"><small class="mmVs">Varsayılan logo</small>' : esc($e('mmAd').value.trim() || 'Logo yok'); };
    const yaz = (t, h) => { $e('mmM').innerHTML = h ? '<span style="color:var(--red)">' + esc(t) + '</span>' : '<span style="color:var(--g)">' + esc(t) + '</span>'; };
    sipApi('/settings/store', 'GET').then((d) => { $e('mmAd').value = d.ad || ''; $e('mmLogo').value = d.logo || ''; on(); }).catch(() => {});
    $e('mmLogo').addEventListener('input', on); $e('mmAd').addEventListener('input', on);
    $e('mmSil').onclick = () => { $e('mmLogo').value = ''; on(); };
    $e('mmDos').onchange = async (e) => { const f = e.target.files[0]; if (!f) return; if (f.size > 4 * 1048576) return yaz('Görsel en çok 4 MB olmalı.', 1); yaz('Yükleniyor…');
      try { const r = await fetch('/api/v1/images', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': f.type }, body: f }); const j = await r.json(); if (!r.ok) throw new Error(j.hata || 'Yüklenemedi'); $e('mmLogo').value = j.data.url.replace(location.origin, ''); on(); yaz('Görsel yüklendi; kaydetmeyi unutmayın.'); }
      catch (x) { yaz(x.message, 1); } e.target.value = ''; };
    $e('mmKyd').onclick = async () => { yaz('Kaydediliyor…'); try { await sipApi('/settings/store', 'PUT', { ad: $e('mmAd').value, logo: $e('mmLogo').value }); yaz('✓ Kaydedildi.'); } catch (x) { yaz(x.message, 1); } };
  };
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', kur); else kur();
})();
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w', encoding='utf-8').write(s); print('magazamarka ok')
