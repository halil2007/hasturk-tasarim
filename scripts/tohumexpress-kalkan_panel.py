# Panel › Ayarlar › Güvenlik: "Saldırı modu" anahtarı ve "Son 24 saat" güvenlik özeti (KALKAN_PANEL).
# Sunucu tarafı: src/tohumexpress/kalkan.js (GET/PUT /api/v1/security/shield). Onay penceresi (alert/confirm) kullanılmaz.
# Tekrar çalıştırılırsa değişiklik yapmaz.
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'KALKAN_PANEL' in s:
    print('zaten'); raise SystemExit
def r(a, b, n=1):
    global s
    c = s.count(a)
    assert c == n, (a[:90], c)
    s = s.replace(a, b)

CSS = """.kkG{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:4px 0 12px}.kkG>div{border:1px solid var(--line);border-radius:12px;padding:10px 12px}.kkG b{display:block;font-size:22px;line-height:1.2}.kkG small{color:var(--muted);font-size:12.5px}
.kkZ{display:flex;align-items:flex-end;gap:2px;height:56px;margin:6px 0 14px;border-bottom:1px solid var(--line)}.kkZ i{flex:1;min-width:3px;background:#cbd5e1;border-radius:2px 2px 0 0}.kkZ i.u{background:#f59e0b}.kkZ i.k{background:#dc2626}
.kkT{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.kkT h4{margin:0 0 6px;font-size:13.5px}.kkT table{width:100%;border-collapse:collapse;font-size:13px}.kkT td{padding:4px 0;border-top:1px solid var(--line);word-break:break-all}.kkT td:last-child{text-align:right;white-space:nowrap;padding-left:8px}
.kkD.u{background:#fef3c7;color:#92400e}.kkD.k{background:#fee2e2;color:#991b1b}.kkS{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:8px}.kkS input[type=number]{width:110px;height:36px;border:1px solid var(--line);border-radius:8px;padding:0 8px}
.kkL{width:100%;border-collapse:collapse;font-size:13px;margin-top:6px}.kkL td,.kkL th{padding:5px 6px;border-top:1px solid var(--line);text-align:left}.kkL th{font-weight:600;color:var(--muted)}
@media(max-width:760px){.kkG{grid-template-columns:repeat(2,minmax(0,1fr))}.kkT{grid-template-columns:1fr}}
"""
r('.tsD.on{background:#dcfce7;color:#166534}', '.tsD.on{background:#dcfce7;color:#166534}\n/* KALKAN_PANEL */' + CSS.replace('\n', ''), 1)

HTML = """<!-- KALKAN_PANEL -->
<div class="card" style="margin-bottom:14px" id="kkK"><div class="hd"><div><h3>Saldırı modu</h3><small style="color:var(--muted)">Siteye yoğun bot ya da saldırı trafiği gelirken açın; sakinleşince kapatın.</small></div><span class="tsD kkD" id="kkD">…</span></div>
 <label class="kSw"><input type="checkbox" id="kkSal"><span class="kT"></span><span><b>Saldırı modu</b><small>Açıkken ziyaretçi başına sınırlar yaklaşık yarıya iner ve sayfalar 1 saate kadar önbellekten verilir; sunucu ve veritabanı yükü düşer. Ödeme ve banka dönüşleri, panel ve Google, Bing, Yandex gibi doğrulanmış arama motorları etkilenmez. Ürün, fiyat ve stok değişiklikleri açıkken sitede daha geç görünebilir.</small></span></label>
 <div class="kN" id="kkSalN"></div>
 <label class="kSw"><input type="checkbox" id="kkUy"><span class="kT"></span><span><b>Olağan dışı trafikte e-posta gönder</b><small>Son bir saatte sınırlanan ve engellenen istek sayısı eşiği aşarsa bildirim adresine (Ayarlar › E-posta) saatte en çok bir e-posta gider.</small></span></label>
 <div class="kkS">Uyarı eşiği<input type="number" id="kkEs" min="50" max="1000000" step="50">istek / saat<button type="button" class="btn" id="kkKay">Kaydet</button><span class="kMsj" id="kkMsj"></span></div></div>
<div class="card" style="margin-bottom:14px" id="kkO"><div class="hd"><div><h3>Son 24 saat</h3><small style="color:var(--muted)">Sınırlanan ve engellenen istekler. IP adreslerinin son hanesi gizlenir.</small></div><button type="button" class="btn" id="kkYen">Yenile</button></div>
 <div class="kkG"><div><b id="kkTop">–</b><small>İstek (sunucuya gelen)</small></div><div><b id="kkSin">–</b><small>Sınırlanan (429)</small></div><div><b id="kkSon">–</b><small>Saldırı yoklaması (engellendi)</small></div><div><b id="kk404">–</b><small>Bulunamayan sayfa (404)</small></div></div>
 <div class="kkZ" id="kkZ" title="Saatlik sınırlanan + engellenen istek"></div>
 <div class="kkT"><div><h4>En çok sınırlanan adresler</h4><table id="kkYol"></table></div><div><h4>Ülkeler</h4><table id="kkUlke"></table></div><div><h4>Ağlar (IP)</h4><table id="kkIp"></table></div><div><h4>Bulunamayan sayfalar (404)</h4><table id="kkY404"></table></div><div><h4>Türe göre</h4><table id="kkKad"></table></div></div>
 <div class="kN" id="kkAlt" style="margin-top:8px"></div></div>
<div class="card" style="margin-bottom:14px"><div class="hd"><div><h3>Ziyaretçi başına sınırlar</h3><small style="color:var(--muted)">Aynı IP adresinden (IPv6'da aynı ağdan) dakikada en çok istek. Aşınca ziyaretçi kısa bir "biraz bekleyin" sayfası görür; dakika dolunca kendiliğinden açılır.</small></div></div>
 <table class="kkL" id="kkSnr"></table>
 <ul class="tsL" style="margin-top:10px"><li>Hiç sınırlanmaz: ödeme, banka dönüş ve bildirim adresleri, özel tahsilat ve ödeme linkleri, kargo ve tedarikçi bildirimleri, API anahtarıyla gelen istekler, panel oturumu, doğrulanmış arama motorları (Google, Bing, Yandex, Apple, Meta).</li><li>/wp-login.php, /.env, /phpmyadmin gibi saldırı yoklamaları veritabanına hiç inmeden küçük bir "bulunamadı" yanıtı alır.</li><li>Sayfalar Cloudflare kenar önbelleğinden de verilir (60 saniye taze); üye girişli ziyaretçiler, sepet, ödeme ve hesap sayfaları önbelleğe alınmaz.</li></ul></div>
"""
r('<div class="ay-p" id="ay-guvenlik" hidden><h2 class="ay-h">Güvenlik</h2><!-- GUVENLIK_PANEL -->\n',
  '<div class="ay-p" id="ay-guvenlik" hidden><h2 class="ay-h">Güvenlik</h2><!-- GUVENLIK_PANEL -->\n' + HTML)
r("['guvenlik', 'Güvenlik', 'Cloudflare bot koruması ve giriş güvenliği.',", "['guvenlik', 'Güvenlik', 'Saldırı modu, son 24 saatin güvenlik özeti, bot koruması ve giriş güvenliği.',")

JS = r"""
// ---------- KALKAN_PANEL: Saldırı modu ve güvenlik özeti (src/tohumexpress/kalkan.js) ----------
(function () {
  const $e = (x) => document.getElementById(x); if (!$e('kkK')) return;
  const sayi = (n) => (+n || 0).toLocaleString('tr-TR');
  const msj = (t, h) => { $e('kkMsj').innerHTML = t ? `<span style="color:${h ? 'var(--red)' : 'var(--g)'}">${esc(t)}</span>` : ''; };
  const tablo = (id, L, ad) => { $e(id).innerHTML = L && L.length ? L.map(([k, n]) => `<tr><td>${esc(ad ? ad[k] || k : k)}</td><td>${sayi(n)}</td></tr>`).join('') : '<tr><td style="color:var(--muted)">Kayıt yok</td><td></td></tr>'; };
  let A = null;
  function ciz(d) {
    A = d.ayar; const o = d.ozet || {}, sal = !!A.saldiri;
    $e('kkSal').checked = sal; $e('kkUy').checked = A.uyari !== false; if (document.activeElement !== $e('kkEs')) $e('kkEs').value = A.esik;
    $e('kkSalN').textContent = sal && A.t ? 'Açıldı: ' + new Date(A.t).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' }) + (A.kim ? ' · ' + A.kim : '') : '';
    const olay = (o.sinir || 0) + (o.sonda || 0), Z = o.zaman || [], enCok = Math.max(1, ...Z.map((z) => z.sinir + z.sonda)), esik = +A.esik || 1000;
    const durum = sal ? ['Saldırı modu açık', 'k'] : Z.some((z) => z.sinir + z.sonda >= esik) ? ['Saldırı olabilir', 'k'] : olay > esik / 4 ? ['Yoğun', 'u'] : ['Sakin', 'on'];
    const dd = $e('kkD'); dd.textContent = durum[0]; dd.className = 'tsD kkD ' + durum[1];
    $e('kkTop').textContent = d.ozet ? sayi(o.top) : '–'; $e('kkSin').textContent = d.ozet ? sayi(o.sinir) : '–'; $e('kkSon').textContent = d.ozet ? sayi(o.sonda) : '–'; $e('kk404').textContent = d.ozet ? sayi(o.n404) : '–';
    $e('kkZ').innerHTML = Z.map((z) => { const n = z.sinir + z.sonda, s = z.saat; return `<i class="${n >= esik ? 'k' : n > esik / 4 ? 'u' : ''}" style="height:${Math.max(2, Math.round(n / enCok * 54))}px" title="${esc(s.slice(6, 8) + '.' + s.slice(4, 6) + ' ' + String((+s.slice(8, 10) + 3) % 24).padStart(2, '0') + ':00 TSİ · ' + sayi(n) + ' sınırlanan/engellenen · ' + sayi(z.n404) + ' 404')}"></i>`; }).join('');
    tablo('kkYol', o.yollar); tablo('kkUlke', o.ulkeler); tablo('kkIp', o.ipler); tablo('kkY404', o.y404); tablo('kkKad', o.kademe, d.adlar);
    const bag = d.bag || {}; $e('kkAlt').textContent = (d.ozet ? '' : 'Özet şu an okunamadı. ') + (o.sonUyari ? 'Son uyarı e-postası: ' + new Date(o.sonUyari).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' }) + '. ' : '') + (bag.dar && bag.orta && bag.genis ? 'Sınırlar Cloudflare veri merkezi genelinde de uygulanıyor.' : 'Sınırlar sunucu örneği başına uygulanıyor.');
    $e('kkSnr').innerHTML = '<tr><th>Tür</th><th>Normal</th><th>Saldırı modu</th></tr>' + (d.sinirlar || []).map((x) => `<tr><td>${esc(x.ad)}</td><td>${sayi(x.normal)} / dk</td><td>${sayi(x.saldiri)} / dk</td></tr>`).join('');
  }
  const yukle = () => sipApi('/security/shield', 'GET').then(ciz).catch((e) => { $e('kkD').textContent = '—'; msj(e.message, 1); });
  const kaydet = async (v, el) => { if (el) el.disabled = true; msj('Kaydediliyor…'); try { ciz(await sipApi('/security/shield', 'PUT', v)); msj('Kaydedildi.'); setTimeout(() => msj(''), 2500); } catch (e) { msj(e.message, 1); if (A) ciz({ ayar: A }); } finally { if (el) el.disabled = false; } };
  $e('kkSal').onchange = (ev) => kaydet({ saldiri: ev.target.checked }, ev.target);
  $e('kkUy').onchange = (ev) => kaydet({ uyari: ev.target.checked }, ev.target);
  $e('kkKay').onclick = (ev) => kaydet({ esik: +$e('kkEs').value }, ev.currentTarget);
  $e('kkYen').onclick = () => yukle();
  new MutationObserver(() => { if (!$e('ay-guvenlik').hidden && !$e('ay-guvenlik').dataset.kk) { $e('ay-guvenlik').dataset.kk = 1; yukle(); } }).observe($e('ay-guvenlik'), { attributes: true, attributeFilter: ['hidden'] });
  if (!$e('ay-guvenlik').hidden) { $e('ay-guvenlik').dataset.kk = 1; yukle(); }
})();
"""
r("\n// ---------- MODA_PANEL ----------", JS + "\n// ---------- MODA_PANEL ----------")
open(P, 'w', encoding='utf-8').write(s)
print('tamam')
