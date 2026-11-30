# Panel › İndirimler: Kampanyalar (otomatik indirim / indirim kodu), Kuponlar, Kampanya Teklifleri (INDIRIMLER_PANEL)
# Sunucu: src/tohumexpress/kampanya.js (/campaigns, /campaign-coupons), cuzdan.js (/coupons), capraz.js (/cross-sell)
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'INDIRIMLER_PANEL' in s:
    print('zaten'); raise SystemExit

# 1) Yan menü: İNDİRİMLER bölümü (Ürünler'den sonra)
a = '   <div class="sep">MÜŞTERİLER</div>'
assert s.count(a) == 1
IK = lambda d: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>'
s = s.replace(a, '   <div class="sep">İNDİRİMLER</div>\n'
  '   <a href="#kampanyalar" data-v="kampanyalar">' + IK('<circle cx="12" cy="12" r="9"/><path d="m9 15 6-6"/><circle cx="9.5" cy="9.5" r=".6"/><circle cx="14.5" cy="14.5" r=".6"/>') + 'Kampanyalar</a>\n'
  '   <a href="#kuponlar" data-v="kuponlar" class="sub">Kuponlar</a><a href="#teklifler" data-v="teklifler" class="sub">Kampanya teklifleri</a>\n' + a, 1)
a = "const BASLIK = { genel: 'Genel Bakış',"
assert s.count(a) == 1
s = s.replace(a, "const BASLIK = { kampanyalar: 'Kampanyalar', 'kampanya-duz': 'Kampanya', kuponlar: 'Kuponlar', teklifler: 'Kampanya teklifleri', genel: 'Genel Bakış',", 1)
# Ayarlar'daki eski kartlar bu bölüme taşındı
for x in ["<button data-k=\"kupon\" class=\"\">İndirim kuponları</button>", "<button data-k=\"capraz\" class=\"\">Çapraz satış</button>"]:
    assert s.count(x) == 1; s = s.replace(x, '', 1)
import re
s, n1 = re.subn(r"      \['kupon', 'İndirim kuponları',[^\n]*\n", '', s, count=1)
s, n2 = re.subn(r"      \['capraz', 'Çapraz satış teklifleri',[^\n]*\n", '', s, count=1)
assert n1 == 1 and n2 == 1

SW = lambda i, b, a='': f'<label class="kSw"><input type="checkbox" id="{i}"><span class="kT"></span><span><b>{b}</b>{("<small>" + a + "</small>") if a else ""}</span></label>'
HTML = """<section id="v-kampanyalar"><!-- INDIRIMLER_PANEL -->
   <div class="top"><h1>Kampanyalar</h1><div class="r"><button class="btn pri" type="button" onclick="kmpYeniAc()">+ Kampanya ekle</button></div></div>
   <div class="kOz" id="kmpOz"></div>
   <div class="card" style="padding:0"><div style="padding:12px 14px;border-bottom:1px solid var(--line)"><input id="kmpAra" placeholder="Kampanyalarda ara" style="width:100%;max-width:360px;height:40px;border:1px solid var(--line);border-radius:10px;padding:0 12px"></div><div id="kmpList"><div style="padding:20px;color:var(--muted)">Yükleniyor…</div></div></div>
  </section>
  <section id="v-kampanya-duz">
   <div class="top"><h1><a href="#kampanyalar" style="color:var(--muted)">Kampanyalar</a> › <span id="kdBas">Yeni kampanya</span></h1><div class="r"><button class="btn" type="button" id="kdSil" hidden>Sil</button><button class="btn pri" type="button" id="kdKaydet">Kaydet</button></div></div>
   <div id="kdMsj" class="kMsj"></div>
   <nav class="kSek" id="kdSek"></nav>
   <div class="card kK" id="ks-baslik"><h3>Başlık</h3><label class="f">İndirim başlığı *<input id="kdBaslik" maxlength="100" placeholder="ör. Yeni yıl indirimi"></label><small class="kN">Müşteriler bu başlığı ödeme sırasında görür.</small></div>
   <div class="card kK" id="ks-kupon" hidden><h3>Kuponlar</h3><div id="kdKuponlar"></div></div>
   <div class="card kK" id="ks-tur"><h3>İndirim türü</h3><div class="kSec4" id="kdTur">
     <button type="button" data-v="yuzde"><i>%</i>Yüzdelik</button><button type="button" data-v="tutar"><i>₺</i>Sabit tutar</button><button type="button" data-v="kargo"><i>🚚</i>Ücretsiz kargo</button><button type="button" data-v="xaly"><i>🎁</i>X al Y kazan</button></div></div>
   <div class="card kK" id="ks-oran"><h3>İndirim oranı</h3>
     <div class="kSec4 iki" id="kdKatliSec"><button type="button" data-v="tek"><i>%</i>İndirim</button><button type="button" data-v="katli"><i>≡</i>Katlı indirim</button></div>
     <div id="kdTek"><label class="f" style="max-width:220px"><span id="kdOranL">İndirim oranı (%)</span><input id="kdOran" inputmode="decimal" placeholder="10"></label></div>
     <div id="kdKatli" hidden><p class="kN" style="margin:0 0 8px">Sepetteki kampanyaya dahil ürünlerin toplamı basamağı geçince o basamağın indirimi uygulanır.</p><div id="kdBasamak"></div><button type="button" class="btn" id="kdBasEkle">+ Basamak ekle</button></div>
     <div id="kdXaly" hidden><div class="two"><label class="f">Kaç adet alınca (X)<input id="kdAl" inputmode="numeric" placeholder="2"></label><label class="f">Kaç adet kazanır (Y)<input id="kdKz" inputmode="numeric" placeholder="1"></label><label class="f">Kazanılan üründe indirim (%) — 100 = bedava<input id="kdXOr" inputmode="numeric" placeholder="100"></label></div><small class="kN">Uygun ürünler pahalıdan ucuza sıralanır; her X+Y adetlik grupta en ucuz Y adede indirim uygulanır.</small></div>
   </div>
   <div class="card kK" id="ks-ek"><h3>Ek indirimler</h3>""" + SW('kdEkKargo', 'Kargo ücretsiz olsun', 'Kampanya uygulandığında kargo ücretsiz olur.') + """</div>
   <div class="card kK" id="ks-kosul"><h3>Koşullar</h3><div class="kSec4 iki" id="kdKapsam"><button type="button" data-v="tum"><i>▦</i>Tüm ürünler</button><button type="button" data-v="belirli"><i>⛉</i>Belirli ürünler</button></div>
     <div id="kdBelirli" hidden><div class="two"><label class="f">Ürün ekle<input id="kdUrunAra" list="kdUrunL" autocomplete="off" placeholder="Ürün adını yazıp seçin"><datalist id="kdUrunL"></datalist></label><label class="f">Kategori ekle<select id="kdKatSec"><option value="">Kategori seçin</option></select></label></div><div class="kChip" id="kdSecili"></div></div>
     <label class="kCb"><input type="checkbox" id="kdIndirimli"> İndirimli ürünleri kampanyaya dahil et</label></div>
   <div class="card kK" id="ks-gerek"><h3>Gereksinimler</h3><p class="kN">Kampanya, müşterinin sepeti aşağıdaki şartları sağlarsa uygulanır.</p>
     """ + SW('kdGT', 'Satın alma tutarını sınırla', 'Sepetteki toplam tutara alt ve üst sınır.') + """<div class="kAlt two" data-sw="kdGT"><label class="f">En az (TL)<input id="kdMinT" inputmode="decimal"></label><label class="f">En çok (TL)<input id="kdMaxT" inputmode="decimal"></label></div>
     """ + SW('kdGA', 'Ürün adedini sınırla', 'Sepetteki toplam ürün adedine alt ve üst sınır.') + """<div class="kAlt two" data-sw="kdGA"><label class="f">En az adet<input id="kdMinA" inputmode="numeric"></label><label class="f">En çok adet<input id="kdMaxA" inputmode="numeric"></label></div></div>
   <div class="card kK" id="ks-limit"><h3>Kullanım limitleri</h3>
     """ + SW('kdLT', 'Toplam kullanım limiti belirle', 'Toplamda kaç kez kullanılabileceği.') + """<div class="kAlt" data-sw="kdLT"><label class="f" style="max-width:220px">Toplam<input id="kdLToplam" inputmode="numeric"></label></div><span class="kVe">VE</span>
     """ + SW('kdLK', 'Kullanıcı başına limit belirle', 'Bir müşterinin (e-postaya göre) kaç kez kullanabileceği.') + """<div class="kAlt" data-sw="kdLK"><label class="f" style="max-width:220px">Müşteri başına<input id="kdLKisi" inputmode="numeric"></label></div><span class="kVe">VE</span>
     """ + SW('kdLD', 'Dönem bazlı kullanım limiti belirle', 'Bir müşterinin belirli gün içinde kaç kez kullanabileceği.') + """<div class="kAlt two" data-sw="kdLD"><label class="f">Kaç kez<input id="kdLDA" inputmode="numeric"></label><label class="f">Kaç gün içinde<input id="kdLDG" inputmode="numeric"></label></div></div>
   <div class="card kK" id="ks-musteri"><h3>Müşteriler</h3><div class="kSec4 iki" id="kdMus"><button type="button" data-v="hepsi"><i>👤</i>Tüm kişiler</button><button type="button" data-v="belirli"><i>✦</i>Belirli müşteriler</button></div>
     <div id="kdMusB" hidden><label class="f">Müşteri e-postaları (virgül ya da satır başıyla)<textarea id="kdEposta" rows="4" placeholder="ornek@eposta.com"></textarea></label></div>
     <label class="kCb"><input type="checkbox" id="kdUye"> Kampanyadan yalnız müşteri hesabı olanlar yararlanabilsin</label></div>
   <div class="card kK" id="ks-ayar"><h3>Ayarlar</h3>""" + SW('kdBirles', 'Diğer kampanyalarla birleştirilsin', 'Birleştirilebilir kampanyalar aynı sepette birlikte uygulanır.') + SW('kdAktif', 'Kampanya etkin', 'Kapatırsanız kampanya uygulanmaz.') + """</div>
   <div class="card kK" id="ks-tarih"><h3>Aktif tarihler</h3>""" + SW('kdTB', 'Başlangıç tarihi ekle') + """<div class="kAlt" data-sw="kdTB"><input type="datetime-local" id="kdBasT" class="kIn"></div>""" + SW('kdTS', 'Bitiş tarihi ekle') + """<div class="kAlt" data-sw="kdTS"><input type="datetime-local" id="kdSonT" class="kIn"></div></div>
  </section>
  <section id="v-kuponlar">
   <div class="top"><h1>Kuponlar</h1><div class="r"><button class="btn pri" type="button" onclick="kpnYeniAc()">+ Kupon oluştur</button></div></div>
   <div class="card" style="padding:0;margin-bottom:14px"><div style="padding:12px 14px;border-bottom:1px solid var(--line);display:flex;gap:10px;flex-wrap:wrap;align-items:center"><b>Kampanya kuponları</b><input id="kpnAra" placeholder="Kodlarda ara" style="margin-left:auto;height:38px;border:1px solid var(--line);border-radius:10px;padding:0 12px;width:220px;max-width:100%"></div><div id="kpnList"><div style="padding:20px;color:var(--muted)">Yükleniyor…</div></div></div>
   <div id="kpnBasit"></div>
  </section>
  <section id="v-teklifler">
   <div class="top"><h1>Kampanya teklifleri</h1></div>
   <div class="kOz" id="tkOzet3"></div>
   <div id="tkYer"></div>
  </section>
  <div class="modal" id="kmpModal"><div class="box" style="max-width:520px"><div style="display:flex;justify-content:space-between;align-items:center"><h3 style="margin:0;font-size:18px">Kampanya ekle</h3><button class="btn" type="button" onclick="document.getElementById('kmpModal').classList.remove('on')">✕</button></div>
   <button type="button" class="kSecB" onclick="kmpYeni('otomatik')"><b>Otomatik indirim</b><small>İndirim, şartları sağlayan sepette otomatik uygulanır.</small></button>
   <button type="button" class="kSecB" onclick="kmpYeni('kod')"><b>İndirim kodu</b><small>Müşteri ödeme sırasında kod girerse indirim alır.</small></button></div></div>
  <div class="modal" id="kpnModal"><div class="box" style="max-width:520px"><div style="display:flex;justify-content:space-between;align-items:center"><h3 style="margin:0;font-size:18px">Kupon oluştur</h3><button class="btn" type="button" onclick="document.getElementById('kpnModal').classList.remove('on')">✕</button></div>
   <label class="f">Kampanya<select id="kpnKmp"></select></label>
   <div class="kSec4 iki" id="kpnMod" style="margin:6px 0 10px"><button type="button" data-v="tek" class="on">Tek kod</button><button type="button" data-v="toplu">Toplu (rastgele)</button></div>
   <label class="f" id="kpnTekL">Kupon kodu<div style="display:flex;gap:6px"><input id="kpnKod" maxlength="24" style="text-transform:uppercase;flex:1;min-width:0" placeholder="ör. KIS10"><button type="button" class="btn" id="kpnRast">Rastgele</button></div></label>
   <div class="two" id="kpnTopluL" hidden><label class="f">Kaç kod<input id="kpnAdet" inputmode="numeric" placeholder="50"></label><label class="f">Ön ek (isteğe bağlı)<input id="kpnOnek" maxlength="8" style="text-transform:uppercase" placeholder="KIS-"></label></div>
   <div class="two"><label class="f">Toplam kullanım (boş = sınırsız)<input id="kpnLimit" inputmode="numeric"></label><label class="f">Müşteri başına (boş = sınırsız)<input id="kpnKisi" inputmode="numeric"></label></div>
   <div style="display:flex;gap:8px;align-items:center;margin-top:8px"><button class="btn pri" type="button" id="kpnKaydet">Oluştur</button><span id="kpnMsj" style="font-size:13.5px"></span></div></div></div>
"""
a = '<section id="v-kategoriler">'
assert s.count(a) == 1
s = s.replace(a, HTML + '  ' + a, 1)

CSS = """<style>/* INDIRIMLER_PANEL */
.kOz{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-bottom:14px}.kOz>div{background:#fff;border:1px solid var(--line);border-radius:14px;padding:14px 16px}.kOz small{color:var(--muted);font-size:12.5px}.kOz b{display:block;font-size:24px;margin-top:4px}.kOz .vu{background:#eef2ff;border-color:#c7d2fe}
.kT2{width:100%;border-collapse:collapse}.kT2 th{text-align:left;font-size:12.5px;color:var(--muted);font-weight:600;padding:10px 14px;background:#f8fafc}.kT2 td{padding:12px 14px;border-top:1px solid var(--line);font-size:14px;vertical-align:middle}.kT2 tr.tk{cursor:pointer}.kT2 tr.tk:hover td{background:#fafbff}.kT2 td small{display:block;color:var(--muted);font-size:12.5px;margin-top:2px}
.kEt{display:inline-block;font-size:11.5px;font-weight:700;padding:2px 8px;border-radius:6px;background:#eef2ff;color:#3730a3;margin-left:6px}.kEt.g{background:#e8f5ec;color:#15803d}.kEt.o{background:#f1f5f9;color:#64748b}.kEt.y{background:#fff4e5;color:#b54708}
.kSek{display:flex;gap:4px;overflow-x:auto;position:sticky;top:64px;z-index:5;background:var(--bg,#f5f7fb);padding:6px 0 10px;margin-bottom:6px}.kSek a{white-space:nowrap;padding:7px 11px;border-radius:9px;font-size:13.5px;color:#475569;text-decoration:none}.kSek a:hover{background:#eef2f7}
.kK{margin-bottom:14px;scroll-margin-top:120px}.kK h3{margin:0 0 12px;font-size:16px}.kN{color:var(--muted);font-size:12.5px}.kMsj{font-size:14px;margin:0 0 8px}
.kSec4{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}.kSec4.iki{grid-template-columns:repeat(2,minmax(0,220px))}.kSec4 button{display:flex;align-items:center;gap:10px;height:52px;border:1.5px solid var(--line);border-radius:12px;background:#fff;padding:0 14px;font-weight:600;font-size:14px;cursor:pointer;text-align:left}
.kSec4 button i{font-style:normal;width:28px;height:28px;border-radius:50%;background:#f1f5f9;display:grid;place-items:center;font-size:13px;flex:none}.kSec4 button.on{border-color:var(--p,#2563eb);background:#f5f7ff;box-shadow:0 0 0 1px var(--p,#2563eb)}
.kSw{display:flex;gap:12px;align-items:flex-start;padding:12px 0;border-top:1px solid var(--line);cursor:pointer}.kSw:first-of-type{border-top:0}.kSw input{display:none}.kSw .kT{width:38px;height:22px;border-radius:11px;background:#cbd5e1;position:relative;flex:none;transition:.15s;margin-top:1px}.kSw .kT::after{content:'';position:absolute;top:3px;left:3px;width:16px;height:16px;border-radius:50%;background:#fff;transition:.15s}
.kSw input:checked+.kT{background:var(--p,#2563eb)}.kSw input:checked+.kT::after{left:19px}.kSw b{display:block;font-size:14px;font-weight:600}.kSw small{display:block;color:var(--muted);font-size:12.5px;margin-top:2px}
.kAlt{padding:0 0 10px 50px}.kAlt[hidden]{display:none}.kVe{display:inline-block;margin-left:50px;font-size:11px;font-weight:700;background:#eef2ff;color:#3730a3;border-radius:5px;padding:1px 6px}
.kCb{display:flex;gap:8px;align-items:center;font-size:14px;margin-top:12px}.kCb input{width:17px;height:17px}.kIn{height:42px;border:1px solid var(--line);border-radius:10px;padding:0 10px;font:inherit}
.kChip{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.kChip span{display:inline-flex;gap:6px;align-items:center;background:#eef2ff;color:#3730a3;border-radius:8px;padding:4px 9px;font-size:13px}.kChip button{border:0;background:none;cursor:pointer;color:inherit;font-size:15px;padding:0}
.kBas{display:grid;grid-template-columns:1fr 1fr auto;gap:8px;align-items:end;margin-bottom:8px}
.kSecB{display:block;width:100%;text-align:left;border:1.5px solid var(--line);border-radius:12px;background:#fff;padding:14px 16px;margin-top:10px;cursor:pointer}.kSecB:hover{border-color:var(--p,#2563eb)}.kSecB b{display:block;font-size:15px}.kSecB small{color:var(--muted)}
#kpnMod button{height:40px;justify-content:center}
#v-kampanya-duz [hidden],#kpnModal [hidden],#v-kuponlar [hidden]{display:none!important}
@media (max-width:860px){.kOz{grid-template-columns:1fr}.kSec4{grid-template-columns:1fr 1fr}.kSec4.iki{grid-template-columns:1fr 1fr}.kAlt{padding-left:0}.kVe{margin-left:0}.kSek{top:58px}
 .kT2 thead{display:none}.kT2,.kT2 tbody,.kT2 tr,.kT2 td{display:block;width:100%}.kT2 tr{padding:10px 14px;border-top:1px solid var(--line)}.kT2 td{border:0;padding:3px 0}}
</style>"""
s = s.replace('</head>', CSS + '</head>', 1)

JS = r"""
// ---------- INDIRIMLER_PANEL ----------
(function () {
  const $e = (x) => document.getElementById(x); if (!$e('kmpList')) return;
  const tl = (n) => (+n || 0).toLocaleString('tr-TR', { style: 'currency', currency: 'TRY', maximumFractionDigits: 2 });
  const trh = (iso) => iso ? new Date(iso).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' }) : '';
  const yerel = (iso) => { if (!iso) return ''; const d = new Date(iso); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16); };
  let K = [], U = {}, KAT = [], duz = null, tip = 'otomatik', secU = [], secK = [];
  // Ürün ve kategori listesi (koşullar için)
  const urunler = (async () => { for (let pg = 1; pg <= 10; pg++) { const d = await fetch('/api/v1/products?per_page=200&page=' + pg, { credentials: 'same-origin' }).then((r) => r.json()).catch(() => null); if (!d || !d.data) break; d.data.forEach((x) => { U[x.slug] = x; }); if (pg * 200 >= ((d.meta && d.meta.total) || 0)) break; }
    const ks = new Set(); Object.values(U).forEach((x) => { [x.category, ...(x.subcategories || [])].filter(Boolean).forEach((k) => ks.add(k)); }); KAT = [...ks].sort((a, b) => a.localeCompare(b, 'tr'));
    $e('kdUrunL').innerHTML = Object.values(U).map((x) => `<option value="${esc(x.name)}"></option>`).join(''); $e('kdKatSec').innerHTML = '<option value="">Kategori seçin</option>' + KAT.map((k) => `<option>${esc(k)}</option>`).join(''); })();
  const ozet = (c) => { const ad = c.tur === 'kargo' ? 'Ücretsiz kargo' : c.tur === 'xaly' ? `${(c.xaly || {}).al || 1} al ${(c.xaly || {}).kazan || 1} kazan` : c.katli && c.katli.length ? 'Katlı indirim' : c.tur === 'tutar' ? tl(c.oran) + ' indirim' : '%' + c.oran + ' indirim';
    const ks = (c.kapsam || {}).tur === 'belirli' ? 'Belirli ürünlerde' : 'Tüm ürünlerde'; const g = c.gerek || {}; return ks + ' ' + ad + (c.ekKargo && c.tur !== 'kargo' ? ' + ücretsiz kargo' : '') + (g.minTutar ? ' · en az ' + tl(g.minTutar) : ''); };
  const durum = (c) => { const t = Date.now(); if (!c.aktif) return ['o', 'Kapalı']; if (c.bitis && Date.parse(c.bitis) < t) return ['o', 'Süresi doldu']; if (c.baslangic && Date.parse(c.baslangic) > t) return ['y', 'Planlandı']; return ['g', 'Aktif']; };
  const listeCiz = () => { const q = ($e('kmpAra').value || '').toLocaleLowerCase('tr'), L = K.filter((c) => !q || (c.baslik + ' ' + ozet(c)).toLocaleLowerCase('tr').includes(q));
    const akt = K.filter((c) => durum(c)[0] === 'g').length, kul = K.reduce((s2, c) => s2 + (+c.kullanim || 0), 0);
    $e('kmpOz').innerHTML = `<div><small>Toplam kampanya</small><b>${K.length}</b></div><div><small>Şu an aktif</small><b>${akt}</b></div><div class="vu"><small>Toplam kullanım</small><b>${kul}</b></div>`;
    $e('kmpList').innerHTML = L.length ? '<table class="kT2"><thead><tr><th>Başlık</th><th>Tür</th><th>Kullanılan</th><th>Tarih</th><th>Durum</th></tr></thead><tbody>' + L.map((c) => { const [d, dl] = durum(c); return `<tr class="tk" data-id="${esc(c.id)}"><td><b>${esc(c.baslik)}</b><small>${esc(ozet(c))}</small></td><td>${c.tip === 'kod' ? 'İndirim kodu' + (c.kupon_sayisi ? ` <span class="kEt">${c.kupon_sayisi} kupon</span>` : '') : 'Otomatik'}</td><td>${+c.kullanim || 0}</td><td><small style="margin:0">${c.baslangic ? trh(c.baslangic) : '—'}${c.bitis ? ' → ' + trh(c.bitis) : ''}</small></td><td><span class="kEt ${d}">${dl}</span></td></tr>`; }).join('') + '</tbody></table>'
      : '<div style="padding:22px;color:var(--muted)">Henüz kampanya yok. "Kampanya ekle" ile ilk kampanyanızı oluşturun.</div>'; };
  const yukle = async () => { try { K = await sipApi('/campaigns', 'GET'); listeCiz(); } catch (e) { $e('kmpList').innerHTML = '<div style="padding:20px;color:var(--red)">' + esc(e.message) + '</div>'; } };
  $e('kmpAra').oninput = listeCiz;
  $e('kmpList').addEventListener('click', (e) => { const tr = e.target.closest('tr[data-id]'); if (tr) { const c = K.find((x) => x.id === tr.dataset.id); if (c) ac(c); } });
  window.kmpYeniAc = () => $e('kmpModal').classList.add('on');
  window.kmpYeni = (t) => { $e('kmpModal').classList.remove('on'); ac(null, t); };
  // Düzenleyici
  const sec = (grp, v) => { $e(grp).querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.v === v)); $e(grp).dataset.v = v; gor(); };
  ['kdTur', 'kdKatliSec', 'kdKapsam', 'kdMus'].forEach((g) => $e(g).addEventListener('click', (e) => { const b = e.target.closest('button[data-v]'); if (b) sec(g, b.dataset.v); }));
  const gor = () => { const t = $e('kdTur').dataset.v, kt = $e('kdKatliSec').dataset.v;
    $e('ks-oran').hidden = t === 'kargo'; $e('kdKatliSec').hidden = t === 'xaly'; $e('kdTek').hidden = t === 'xaly' || kt === 'katli'; $e('kdKatli').hidden = t === 'xaly' || kt !== 'katli'; $e('kdXaly').hidden = t !== 'xaly';
    $e('kdOranL').textContent = t === 'tutar' ? 'İndirim tutarı (TL)' : 'İndirim oranı (%)'; $e('ks-ek').hidden = t === 'kargo';
    $e('kdBelirli').hidden = $e('kdKapsam').dataset.v !== 'belirli'; $e('kdMusB').hidden = $e('kdMus').dataset.v !== 'belirli';
    document.querySelectorAll('#v-kampanya-duz .kAlt[data-sw]').forEach((d) => { d.hidden = !$e(d.dataset.sw).checked; });
    $e('ks-kupon').hidden = tip !== 'kod'; sekCiz(); };
  document.querySelectorAll('#v-kampanya-duz .kSw input').forEach((i) => i.addEventListener('change', gor));
  const sekCiz = () => { $e('kdSek').innerHTML = [...document.querySelectorAll('#v-kampanya-duz .kK')].filter((k) => !k.hidden).map((k) => `<a href="javascript:void 0" data-k="${k.id}">${esc(k.querySelector('h3').textContent)}</a>`).join(''); };
  $e('kdSek').addEventListener('click', (e) => { const a = e.target.closest('a[data-k]'); if (a) $e(a.dataset.k).scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  const basamakCiz = (L) => { $e('kdBasamak').innerHTML = (L.length ? L : [{ esik: '', deger: '' }]).map((x) => `<div class="kBas"><label class="f" style="margin:0">Sepet en az (TL)<input class="bE" inputmode="decimal" value="${x.esik ?? ''}"></label><label class="f" style="margin:0">İndirim<input class="bD" inputmode="decimal" value="${x.deger ?? ''}"></label><button type="button" class="btn bS">Sil</button></div>`).join(''); };
  $e('kdBasEkle').onclick = () => { const L = basamaklar(); L.push({ esik: '', deger: '' }); basamakCiz(L); };
  $e('kdBasamak').addEventListener('click', (e) => { if (e.target.closest('.bS')) { e.target.closest('.kBas').remove(); } });
  const basamaklar = () => [...document.querySelectorAll('#kdBasamak .kBas')].map((r) => ({ esik: r.querySelector('.bE').value.trim(), deger: r.querySelector('.bD').value.trim() })).filter((x) => x.esik !== '' || x.deger !== '');
  const chipCiz = () => { $e('kdSecili').innerHTML = secU.map((sl) => `<span>📦 ${esc((U[sl] || {}).name || sl)}<button type="button" data-u="${esc(sl)}">×</button></span>`).join('') + secK.map((k) => `<span>🗂 ${esc(k)}<button type="button" data-k="${esc(k)}">×</button></span>`).join(''); };
  $e('kdUrunAra').addEventListener('change', () => { const ad = $e('kdUrunAra').value.trim(), x = Object.values(U).find((y) => y.name === ad); if (x && !secU.includes(x.slug)) secU.push(x.slug); $e('kdUrunAra').value = ''; chipCiz(); });
  $e('kdKatSec').addEventListener('change', () => { const k = $e('kdKatSec').value; if (k && !secK.includes(k)) secK.push(k); $e('kdKatSec').value = ''; chipCiz(); });
  $e('kdSecili').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.u) secU = secU.filter((x) => x !== b.dataset.u); if (b.dataset.k) secK = secK.filter((x) => x !== b.dataset.k); chipCiz(); });
  const sw = (i, v) => { $e(i).checked = !!v; }, val = (i, v) => { $e(i).value = v == null || v === 0 ? '' : String(v).replace('.', ','); };
  const ac = async (c, t) => { duz = c ? c.id : null; tip = c ? c.tip : (t || 'otomatik'); c = c || { tur: 'yuzde', aktif: true, kapsam: { tur: 'tum' }, musteri: { tur: 'hepsi' } };
    $e('kdBas').textContent = duz ? c.baslik : (tip === 'kod' ? 'Yeni indirim kodu' : 'Yeni otomatik indirim'); $e('kdSil').hidden = !duz; $e('kdMsj').innerHTML = '';
    $e('kdBaslik').value = c.baslik || ''; sec('kdTur', c.tur || 'yuzde'); sec('kdKatliSec', c.katli && c.katli.length ? 'katli' : 'tek'); val('kdOran', c.oran); basamakCiz(c.katli || []);
    const x = c.xaly || {}; val('kdAl', x.al); val('kdKz', x.kazan); val('kdXOr', x.oran); sw('kdEkKargo', c.ekKargo);
    sec('kdKapsam', (c.kapsam || {}).tur || 'tum'); secU = [...((c.kapsam || {}).urunler || [])]; secK = [...((c.kapsam || {}).kategoriler || [])]; chipCiz(); sw('kdIndirimli', c.indirimliDahil);
    const g = c.gerek || {}; sw('kdGT', g.minTutar || g.maxTutar); val('kdMinT', g.minTutar); val('kdMaxT', g.maxTutar); sw('kdGA', g.minAdet || g.maxAdet); val('kdMinA', g.minAdet); val('kdMaxA', g.maxAdet);
    const l = c.limit || {}; sw('kdLT', l.toplam); val('kdLToplam', l.toplam); sw('kdLK', l.kisi); val('kdLKisi', l.kisi); sw('kdLD', l.donemAdet); val('kdLDA', l.donemAdet); val('kdLDG', l.donemGun);
    const m = c.musteri || {}; sec('kdMus', m.tur || 'hepsi'); $e('kdEposta').value = (m.epostalar || []).join('\n'); sw('kdUye', m.sadeceUye);
    sw('kdBirles', c.birlesir); sw('kdAktif', c.aktif !== false); sw('kdTB', c.baslangic); $e('kdBasT').value = yerel(c.baslangic); sw('kdTS', c.bitis); $e('kdSonT').value = yerel(c.bitis);
    gor(); kuponCiz(); location.hash = '#kampanya-duz'; };
  const topla = () => { const t = $e('kdTur').dataset.v, n = (i) => $e(i).value.trim().replace(',', '.'), on = (i) => $e(i).checked;
    return { tip, baslik: $e('kdBaslik').value.trim(), tur: t, oran: n('kdOran') || 0, katli: t !== 'xaly' && t !== 'kargo' && $e('kdKatliSec').dataset.v === 'katli' ? basamaklar() : null,
      xaly: { al: n('kdAl') || 1, kazan: n('kdKz') || 1, oran: n('kdXOr') || 100 }, ekKargo: on('kdEkKargo'), kapsam: { tur: $e('kdKapsam').dataset.v, urunler: secU, kategoriler: secK }, indirimliDahil: on('kdIndirimli'),
      gerek: on('kdGT') ? { minTutar: n('kdMinT'), maxTutar: n('kdMaxT') } : {}, ...(on('kdGA') ? {} : {}), limit: { toplam: on('kdLT') ? n('kdLToplam') : 0, kisi: on('kdLK') ? n('kdLKisi') : 0, donemAdet: on('kdLD') ? n('kdLDA') : 0, donemGun: on('kdLD') ? n('kdLDG') : 0 },
      musteri: { tur: $e('kdMus').dataset.v, epostalar: $e('kdEposta').value.split(/[\s,;]+/).filter(Boolean), sadeceUye: on('kdUye') }, birlesir: on('kdBirles'), aktif: on('kdAktif'),
      baslangic: on('kdTB') && $e('kdBasT').value ? new Date($e('kdBasT').value).toISOString() : null, bitis: on('kdTS') && $e('kdSonT').value ? new Date($e('kdSonT').value).toISOString() : null }; };
  const msj = (t, h) => { $e('kdMsj').innerHTML = t ? `<span style="color:${h ? 'var(--red)' : 'var(--g)'}">${esc(t)}</span>` : ''; };
  $e('kdKaydet').onclick = async () => { const v = topla(); if ($e('kdGA').checked) { v.gerek = { ...v.gerek, minAdet: $e('kdMinA').value.trim(), maxAdet: $e('kdMaxA').value.trim() }; }
    $e('kdKaydet').disabled = true; msj('Kaydediliyor…');
    try { const d = await sipApi(duz ? '/campaigns/' + duz : '/campaigns', duz ? 'PATCH' : 'POST', v); duz = d.id; $e('kdBas').textContent = d.baslik; $e('kdSil').hidden = false; msj('✓ Kampanya kaydedildi.' + (tip === 'kod' && !d.kupon_sayisi ? ' Şimdi aşağıdan kupon kodu ekleyin.' : '')); await yukle(); kuponCiz(); }
    catch (e) { msj(e.message, true); } finally { $e('kdKaydet').disabled = false; } };
  $e('kdSil').onclick = async () => { const b = $e('kdSil'); if (!b.dataset.on) { b.dataset.on = '1'; b.textContent = 'Kuponlarıyla silinsin mi? Onaylamak için tekrar basın'; b.style.color = 'var(--red)'; setTimeout(() => { b.dataset.on = ''; b.textContent = 'Sil'; b.style.color = ''; }, 5000); return; }
    b.disabled = true; try { await sipApi('/campaigns/' + duz, 'DELETE'); b.dataset.on = ''; b.textContent = 'Sil'; b.style.color = ''; await yukle(); location.hash = '#kampanyalar'; } catch (e) { msj(e.message, true); } finally { b.disabled = false; } };
  // Kampanyanın kuponları (düzenleyici içinde)
  const kuponCiz = async () => { if (tip !== 'kod') return; const yer = $e('kdKuponlar'); if (!duz) { yer.innerHTML = '<p class="kN" style="margin:0">Kupon eklemek için önce kampanyayı kaydedin.</p>'; return; }
    let L = []; try { L = (await sipApi('/campaign-coupons', 'GET')).filter((x) => x.kampanya === duz); } catch (e) {}
    yer.innerHTML = (L.length ? '<table class="kT2"><thead><tr><th>Kod</th><th>Kullanılan</th><th>Toplam limit</th><th>Müşteri limiti</th><th></th></tr></thead><tbody>' + L.map((k) => `<tr><td><b>${esc(k.kod)}</b></td><td>${k.kullanim}</td><td>${k.limit || '—'}</td><td>${k.kisi || '—'}</td><td style="text-align:right"><button type="button" class="btn" data-sil="${esc(k.kod)}">Sil</button></td></tr>`).join('') + '</tbody></table>' : '<p class="kN" style="margin:0 0 10px">Henüz kupon eklenmedi.</p>')
      + '<div style="margin-top:10px"><button type="button" class="btn pri" onclick="kpnYeniAc(\'' + duz + '\')">+ Kupon ekle</button></div>'; };
  $e('kdKuponlar').addEventListener('click', async (e) => { const b = e.target.closest('[data-sil]'); if (!b) return; b.disabled = true; try { await sipApi('/campaign-coupons/' + b.dataset.sil, 'DELETE'); kuponCiz(); kpnYukle(); } catch (x) { b.disabled = false; } });
  // Kuponlar sayfası
  let KP = []; const kpnCiz = () => { const q = ($e('kpnAra').value || '').toUpperCase(), L = KP.filter((k) => !q || k.kod.includes(q) || k.kampanya_baslik.toUpperCase().includes(q));
    $e('kpnList').innerHTML = L.length ? '<table class="kT2"><thead><tr><th>Kod</th><th>Kampanya</th><th>Kullanılan</th><th>Toplam limit</th><th>Müşteri limiti</th><th></th></tr></thead><tbody>' + L.map((k) => `<tr><td><b>${esc(k.kod)}</b></td><td><a href="javascript:void 0" data-kmp="${esc(k.kampanya)}">${esc(k.kampanya_baslik)}</a></td><td>${k.kullanim}</td><td>${k.limit || '—'}</td><td>${k.kisi || '—'}</td><td style="text-align:right"><button type="button" class="btn" data-sil="${esc(k.kod)}">Sil</button></td></tr>`).join('') + '</tbody></table>' : '<div style="padding:20px;color:var(--muted)">Kampanyaya bağlı kupon yok. Önce "İndirim kodu" türünde bir kampanya oluşturun.</div>'; };
  const kpnYukle = async () => { try { KP = await sipApi('/campaign-coupons', 'GET'); kpnCiz(); } catch (e) {} };
  $e('kpnAra').oninput = kpnCiz;
  $e('kpnList').addEventListener('click', async (e) => { const a = e.target.closest('[data-kmp]'); if (a) { const c = K.find((x) => x.id === a.dataset.kmp); if (c) ac(c); return; } const b = e.target.closest('[data-sil]'); if (!b) return; b.disabled = true; try { await sipApi('/campaign-coupons/' + b.dataset.sil, 'DELETE'); kpnYukle(); } catch (x) { b.disabled = false; } });
  window.kpnYeniAc = (kid) => { const L = K.filter((c) => c.tip === 'kod'); $e('kpnKmp').innerHTML = L.length ? L.map((c) => `<option value="${esc(c.id)}" ${c.id === kid ? 'selected' : ''}>${esc(c.baslik)}</option>`).join('') : '<option value="">Önce "İndirim kodu" kampanyası oluşturun</option>'; $e('kpnMsj').textContent = ''; $e('kpnModal').classList.add('on'); };
  $e('kpnMod').addEventListener('click', (e) => { const b = e.target.closest('button[data-v]'); if (!b) return; $e('kpnMod').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); $e('kpnTekL').hidden = b.dataset.v !== 'tek'; $e('kpnTopluL').hidden = b.dataset.v !== 'toplu'; });
  $e('kpnRast').onclick = () => { const H = 'ABCDEFGHJKLMNPRSTUVYZ23456789'; $e('kpnKod').value = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => H[b % H.length]).join(''); };
  $e('kpnKaydet').onclick = async () => { const toplu = !$e('kpnTopluL').hidden, v = { kampanya: $e('kpnKmp').value, limit: $e('kpnLimit').value.trim(), kisi: $e('kpnKisi').value.trim() };
    if (toplu) { v.adet = $e('kpnAdet').value.trim(); v.onek = $e('kpnOnek').value.trim(); } else v.kodlar = [$e('kpnKod').value.trim()];
    $e('kpnMsj').textContent = 'Oluşturuluyor…'; try { const d = await sipApi('/campaign-coupons', 'POST', v); $e('kpnMsj').innerHTML = `<span style="color:var(--g)">✓ ${d.eklenen.length} kupon oluşturuldu.${d.zaten_var.length ? ' ' + d.zaten_var.length + ' kod zaten vardı.' : ''}</span>`; $e('kpnKod').value = ''; kpnYukle(); yukle(); kuponCiz(); }
    catch (e) { $e('kpnMsj').innerHTML = `<span style="color:var(--red)">${esc(e.message)}</span>`; } };
  // Eski "İndirim kuponları" (basit kod) ve "Çapraz satış" ekranları bu bölüme taşınır
  const tasi = (id, hedef, baslik) => { const x = $e(id); if (!x) return; x.hidden = false; x.classList.remove('ay-p'); const h = x.querySelector('.ay-h'); if (h) h.textContent = baslik; $e(hedef).appendChild(x); };
  tasi('ay-kupon', 'kpnBasit', 'Basit kuponlar (kampanyasız tek kod)'); tasi('ay-capraz', 'tkYer', 'Çapraz satış teklifleri');
  // Kampanya teklifleri raporu (son 30 gün, gerçek siparişlerden)
  const tkRapor = () => { const G = ((window.GERCEK && GERCEK.siparisler) || []).filter((o) => o.offer && !['iptal', 'iade'].includes(o.status) && Date.now() - Date.parse(o.created_at) < 30 * 864e5);
    const ek = G.reduce((s2, o) => { const it = o.items.find((x) => String(x.slug).split('|')[0] === String(o.offer.line).split('|')[0]); return s2 + (it ? it.unit_price - (+o.offer.amount || 0) : 0); }, 0);
    $e('tkOzet3').innerHTML = `<div><small>Teklif kullanılan sipariş (son 30 gün)</small><b>${G.length}</b></div><div><small>Sepete eklenen ürün</small><b>${G.length}</b></div><div class="vu"><small>Yaratılan ek ciro</small><b>${tl(ek)}</b></div>`; };
  const bak = () => { const h = location.hash; if (h === '#kampanyalar') yukle(); if (h === '#kuponlar') { yukle(); kpnYukle(); } if (h === '#teklifler') tkRapor(); };
  addEventListener('hashchange', bak); setTimeout(bak, 300); yukle();
})();
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w', encoding='utf-8').write(s); print('indirimler panel ok')
