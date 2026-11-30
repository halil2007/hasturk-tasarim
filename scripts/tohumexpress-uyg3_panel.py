# Uygulamalar v3 (UYG3_PANEL):
#  • Uygulama pazarı: kurulmamış uygulamada tanıtım + faydalar + "Kur"; kurulum sihirbazında özelliklerin açıklaması ve aç/kapa;
#    kurulunca tanıtım gizlenir, kompakt kart (aç/kapa, Ayarla, Özellikler, Kaldır). Kaynak: GET /apps/catalog.
#  • Soru-cevap: nerede görüneceği (örnek çizimlerle), özel form alanları, mağazanın kendi soru-cevabını eklemesi, SSS sayfası
#  • Arkadaşını getir: arkadaşa % / TL / ücretsiz kargo / Kampanyalar'daki bir indirim kodu kampanyası; ödül puan/%/kupon; kurallar ve metinler
#  • Bayi v2: bayiler, gruplar, fiyat listeleri (genel / kategori / ürün, alt alta iskonto), cari hesaplar (ekstre, tahsilat), başvurular, bayilik sayfası, ayarlar
# UYG2_PANEL'in soru/davet/bayi bölümlerinin ve betiğinin yerine geçer (CSS'i korunur).
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'UYG3_PANEL' in s:
    print('zaten'); raise SystemExit
# --- eski bölümler ve betik ---
i = s.index('<section id="v-soru-cevap">'); jb = s.index('<section id="v-bayi">'); j = s.index('</section>', jb) + len('</section>')
s = s[:i] + '<!--UYG3_BOLUMLER-->' + s[j:]
k = s.index('// ---------- UYG2_PANEL ----------'); e = s.index('\n})();\n', k) + len('\n})();\n')
s = s[:k] + s[e:]

SEC = r"""<section id="v-soru-cevap"><div class="k2Ust"><a href="#uygulamalar" class="g" aria-label="Geri">←</a><span class="y"><a href="#uygulamalar">Uygulamalar</a> › <b>Soru-cevap</b></span><span class="sg"><label class="kSw" style="margin:0;padding:0;border:0"><input type="checkbox" id="sqA"><span class="kT"></span><span><b id="sqAd">Kapalı</b></span></label><button class="btn pri" type="button" id="sqK">Kaydet</button></span></div><div id="sqM" class="kMsj"></div>
 <div class="u3Tab" id="sqSek"><button type="button" data-t="sorular" class="on">Sorular</button><button type="button" data-t="yer">Nerede görünsün?</button><button type="button" data-t="form">Soru formu</button><button type="button" data-t="ayar">Ayarlar</button></div>
 <div data-p="sorular"><div class="card kK"><div class="u3Bas"><h3>Sorular</h3><button type="button" class="btn" id="sqYeniAc">+ Soru-cevap ekle</button></div>
   <div id="sqYeni" class="u3Kutu" hidden><p class="kN" style="margin:0 0 10px">Müşterilerin sık sorduğu soruları kendiniz de ekleyebilirsiniz; doğrudan yayınlanır.</p><div class="u2F"><label class="f">Ürün<input id="sqYU" list="u3UrunL" autocomplete="off" placeholder="Ürün adını yazıp seçin"></label><label class="f">Görünen ad<input id="sqYAd" value="Mağaza" maxlength="80"></label></div><label class="f">Soru<input id="sqYS" maxlength="1000"></label><label class="f">Yanıt<textarea id="sqYC" rows="3" maxlength="2000"></textarea></label><button type="button" class="btn pri" id="sqYK">Ekle ve yayınla</button></div>
   <div class="u2Tab" id="sqTab"></div><div id="sqL"><p class="kN">Yükleniyor…</p></div></div></div>
 <div data-p="yer" hidden><div class="card kK"><h3>Soru-cevap sitede nerede görünsün?</h3><p class="kN" style="margin:-6px 0 14px">İstediğiniz kadar yeri açabilirsiniz. Her kartın üstündeki çizim, bölümün sayfada nerede duracağını gösterir.</p><div class="u3Yer" id="sqYer"></div>
   <div id="sqSss" class="u3Kutu" style="margin-top:12px"><b>Sıkça sorulan sorular sayfası</b><div class="u2F"><label class="f">Sayfa başlığı<input id="sqSB" maxlength="120"></label></div><label class="f">Giriş metni<textarea id="sqSG" rows="2" maxlength="600"></textarea></label><label class="kSw"><input type="checkbox" id="sqSL"><span class="kT"></span><span><b>Alt bilgide (footer) bağlantı göster</b><small>Sayfa adresi: <a href="/sorular" target="_blank">/sorular</a></small></span></label></div></div></div>
 <div data-p="form" hidden><div class="card kK"><h3>Müşteriden istenecek bilgiler</h3><p class="kN" style="margin:-6px 0 12px">Yanıtı iletebilmek için e-posta ya da telefondan en az biri alınmalı.</p><div id="sqAl"></div></div>
  <div class="card kK"><h3>Özel alanlar</h3><p class="kN" style="margin:-6px 0 12px">Soru formuna kendi alanlarınızı ekleyin: ör. “Sipariş numarası”, “Ürünü nerede kullanacaksınız?” (liste), “Fotoğraf göndermek ister misiniz?” (onay).</p><div id="sqOz"></div></div></div>
 <div data-p="ayar" hidden><div class="card kK"><h3>Bildirimler</h3><div id="sqOzl"></div></div></div></section>
<section id="v-davet"><div class="k2Ust"><a href="#uygulamalar" class="g" aria-label="Geri">←</a><span class="y"><a href="#uygulamalar">Uygulamalar</a> › <b>Arkadaşını getir</b></span><span class="sg"><label class="kSw" style="margin:0;padding:0;border:0"><input type="checkbox" id="dvA"><span class="kT"></span><span><b id="dvAd">Kapalı</b></span></label><button class="btn pri" type="button" id="dvK">Kaydet</button></span></div><div id="dvM" class="kMsj"></div>
 <div class="u3Tab" id="dvSek"><button type="button" data-t="odul" class="on">İndirim ve ödül</button><button type="button" data-t="kural">Kurallar</button><button type="button" data-t="metin">Metinler ve görünüm</button><button type="button" data-t="rapor">Rapor</button></div>
 <div data-p="odul"><div class="card kK"><h3>Davet edilen arkadaşa</h3><div class="kSec4" id="dvGT"><button type="button" data-v="yuzde"><i>%</i>Yüzde indirim</button><button type="button" data-v="tutar"><i>₺</i>Tutar indirimi</button><button type="button" data-v="kargo"><i>🚚</i>Ücretsiz kargo</button><button type="button" data-v="kampanya"><i>★</i>Bir kampanya</button></div>
   <div class="u2F" id="dvGD1"><label class="f"><span id="dvGL">İndirim (%)</span><input id="dvGD" inputmode="decimal" placeholder="10"></label><label class="f">En az sepet tutarı (TL)<input id="dvGM" inputmode="decimal" placeholder="0 = sınır yok"></label></div>
   <div id="dvGK" hidden><label class="f">Uygulanacak kampanya<select id="dvGKs"></select></label><p class="kN" style="margin:6px 0 0">Kampanyalar › “İndirim kodu” türündeki kampanyalardan birini seçin; ürün/kategori kapsamı, en az tutar, kullanım limiti, müşteri segmenti gibi tüm koşulları o kampanyadan gelir. <a href="#kampanyalar">Kampanyalar’da yeni indirim kodu oluştur ›</a></p></div></div>
  <div class="card kK"><h3>Davet edene ödül</h3><p class="kN" style="margin:-6px 0 12px">Arkadaşın siparişi teslim edilince verilir; sipariş tamamen iptal ya da iade edilirse puan ödülü geri alınır.</p><div class="kSec4" id="dvOT"><button type="button" data-v="tutar"><i>₺</i>Sabit puan</button><button type="button" data-v="yuzde"><i>%</i>Siparişin %’si puan</button><button type="button" data-v="kupon"><i>🎟</i>İndirim kuponu</button></div>
   <div class="u2F"><label class="f"><span id="dvOL">Ödül (TL)</span><input id="dvOD" inputmode="decimal" placeholder="50"></label><label class="f" id="dvOGw">Kupon geçerliliği (gün)<input id="dvOG" inputmode="numeric" placeholder="60"></label></div></div></div>
 <div data-p="kural" hidden><div class="card kK"><h3>Kurallar</h3>
   <label class="kSw"><input type="checkbox" id="dvIlk"><span class="kT"></span><span><b>Kod yalnız arkadaşın ilk siparişinde geçerli</b><small>Kapalıysa daha önce alışveriş yapmış kişiler de bir kez kullanabilir.</small></span></label>
   <label class="kSw"><input type="checkbox" id="dvGS"><span class="kT"></span><span><b>Davet eden en az bir teslim edilmiş siparişe sahip olsun</b><small>Sahte hesaplarla kod üretilmesini önler; kod, ilk siparişi teslim edilince Hesabım’da görünür.</small></span></label>
   <div class="u2F"><label class="f">Üye başına en çok ödüllü davet<input id="dvSn" inputmode="numeric" placeholder="0 = sınırsız"></label><label class="f">Program bitiş tarihi<input id="dvBt" type="date"></label></div></div></div>
 <div data-p="metin" hidden><div class="card kK"><h3>Hesabım’daki davet kartı</h3><label class="f">Başlık<input id="dvMB" maxlength="120"></label><label class="f">Açıklama <small>(boşsa kurallara göre otomatik yazılır)</small><textarea id="dvMA" rows="2" maxlength="600"></textarea></label>
   <label class="f">Paylaşım metni <small>{indirim} {link} {kod} değişkenleri kullanılabilir</small><textarea id="dvMP" rows="2" maxlength="400"></textarea></label></div>
  <div class="card kK"><h3>Görünüm</h3><div id="dvOzl"></div></div></div>
 <div data-p="rapor" hidden><div class="card kK"><h3>Davetle gelen siparişler</h3><div id="dvL"><p class="kN">Yükleniyor…</p></div></div></div></section>
<section id="v-bayi"><div class="k2Ust"><a href="#uygulamalar" class="g" aria-label="Geri">←</a><span class="y"><a href="#uygulamalar">Uygulamalar</a> › <b>Bayi / toptan</b></span><span class="sg"><label class="kSw" style="margin:0;padding:0;border:0"><input type="checkbox" id="byA"><span class="kT"></span><span><b id="byAd">Kapalı</b></span></label><button class="btn pri" type="button" id="byK">Kaydet</button></span></div><div id="byM" class="kMsj"></div>
 <div class="u3Tab" id="bySek"><button type="button" data-t="bayiler" class="on">Bayiler</button><button type="button" data-t="gruplar">Gruplar</button><button type="button" data-t="listeler">Fiyat listeleri</button><button type="button" data-t="cari">Cari hesaplar</button><button type="button" data-t="basvuru">Başvurular <i id="byBsS"></i></button><button type="button" data-t="sayfa">Bayilik sayfası</button><button type="button" data-t="ayar">Ayarlar</button></div>
 <div data-p="bayiler"><div class="card kK"><div class="u3Bas"><h3>Bayiler <span class="u2S" id="byLS"></span></h3><input id="byAra" class="u3Ara" placeholder="Firma ya da e-posta ara"></div><div id="byL"></div>
   <details class="u2Ek"><summary>+ Bayi ekle</summary><div class="u2F"><label class="f">E-posta *<input id="byYE" type="email"></label><label class="f">Firma<input id="byYF"></label><label class="f">Yetkili<input id="byYA"></label><label class="f">Telefon<input id="byYT" inputmode="tel"></label><label class="f">İl<input id="byYI"></label><label class="f">Grup<select id="byYS"></select></label></div>
    <label class="kSw"><input type="checkbox" id="byYB" checked><span class="kT"></span><span><b>Bayiye e-postayla bildir</b><small>Bu e-posta adresiyle üye girişi yapınca bayi fiyatını görür.</small></span></label><button type="button" class="btn pri" id="byYK">Bayiyi ekle</button></details></div>
  <div class="card kK" id="byDet" hidden></div></div>
 <div data-p="gruplar" hidden><div class="card kK"><h3>Bayi grupları</h3><p class="kN" style="margin:-6px 0 12px">Bayilerinizi gruplara ayırın (ör. A bayileri, B bayileri, toptancılar). Her grup bir fiyat listesi ya da basit bir iskonto, en az sipariş tutarı ve cari koşullarıyla çalışır. Bayiye özel ayar grubunkini geçersiz kılar.</p><div id="byGr"></div><button type="button" class="btn" id="byGrE">+ Grup ekle</button></div></div>
 <div data-p="listeler" hidden><div class="card kK"><div class="u3Bas"><h3>Fiyat listeleri</h3><button type="button" class="btn" id="byLsE">+ Yeni fiyat listesi</button></div><p class="kN" style="margin:-4px 0 12px">Öncelik: ürün kuralı → kategori kuralı → listenin genel iskontosu. İskontoyu alt alta yazabilirsiniz: “10+5” = önce %10, kalan üzerinden %5 (toplam %14,5).</p><div id="byLs"></div></div><div class="card kK" id="byLsD" hidden></div></div>
 <div data-p="cari" hidden><div class="card kK"><h3>Cari hesaplar</h3><p class="kN" style="margin:-6px 0 12px">Açık hesabı olan bayiler ödeme sayfasında “Cari hesaba yaz” seçeneğini görür; limit ve vadesi geçmiş borç kontrol edilir. Tahsilatları buradan işleyin.</p><div id="byCr"></div></div><div class="card kK" id="byCrD" hidden></div></div>
 <div data-p="basvuru" hidden><div class="card kK"><h3>Başvurular</h3><div id="byBL"></div></div></div>
 <div data-p="sayfa" hidden><div class="card kK"><div class="u3Bas"><h3>Bayilik sayfası</h3><a class="btn" href="/bayilik" target="_blank" rel="noopener">Sayfayı aç ↗</a></div><p class="kN" style="margin:-4px 0 12px">Sitenin kendi tasarımında açılan /bayilik sayfası. Uygulama ve “Bayilik sayfası” özelliği açıkken yayındadır.</p>
   <label class="f">Başlık<input id="bySB" maxlength="120"></label><label class="f">Giriş metni<textarea id="bySG" rows="3" maxlength="1500"></textarea></label><label class="f">Avantajlar <small>(her satır bir madde)</small><textarea id="bySM" rows="4"></textarea></label>
   <div class="sqAl"><span>İl</span><div class="kSec4" id="bySA_il"></div></div><div class="sqAl"><span>Vergi no / T.C.</span><div class="kSec4" id="bySA_vkn"></div></div><div class="sqAl"><span>Not</span><div class="kSec4" id="bySA_not"></div></div>
   <b style="display:block;margin:12px 0 6px">Özel alanlar</b><div id="byOz"></div>
   <label class="f" style="margin-top:12px">Gönderim sonrası teşekkür metni<textarea id="bySTs" rows="2" maxlength="500"></textarea></label>
   <label class="kSw"><input type="checkbox" id="bySL"><span class="kT"></span><span><b>Alt bilgide (footer) bağlantı göster</b></span></label><label class="f">Bağlantı adı<input id="bySLA" maxlength="40"></label></div></div>
 <div data-p="ayar" hidden><div class="card kK"><h3>Genel</h3>
   <label class="kSw"><input type="checkbox" id="byBr"><span class="kT"></span><span><b>Bayi fiyatı kampanya ve kuponlarla birleşsin</b><small>Kapalıyken bayi siparişinde yalnız bayi fiyatı uygulanır.</small></span></label>
   <label class="kSw"><input type="checkbox" id="byBs"><span class="kT"></span><span><b>Bayi başvurusu açık</b></span></label>
   <label class="kSw"><input type="checkbox" id="byVE"><span class="kT"></span><span><b>Vadesi geçmiş borcu olan bayi açık hesapla sipariş veremesin</b></span></label></div>
  <div class="card kK"><h3>Özellikler</h3><div id="byOzl"></div></div></div></section>
"""
s = s.replace('<!--UYG3_BOLUMLER-->', SEC, 1)

CSS = """<style>/* UYG3_PANEL */
.u3Tab{display:flex;gap:4px;flex-wrap:nowrap;overflow-x:auto;border-bottom:1px solid var(--line);margin:0 0 14px;padding:0 2px}
.u3Tab button{flex:none;border:0;background:none;padding:10px 12px;font:inherit;font-size:14px;font-weight:600;color:var(--muted);border-bottom:2px solid transparent;cursor:pointer;white-space:nowrap}
.u3Tab button.on{color:#1d4ed8;border-color:#1d4ed8}.u3Tab i{font-style:normal;font-size:11.5px;background:#fee2e2;color:#b42318;border-radius:999px;padding:0 6px;margin-left:4px}.u3Tab i:empty{display:none}
.u3Bas{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px}.u3Bas h3{margin:0}
.u3Kutu{border:1px solid var(--line);border-radius:12px;padding:14px;background:#f8fafc;margin:0 0 12px;display:grid;gap:8px}
.u3Ara{height:38px;border:1px solid var(--line);border-radius:10px;padding:0 12px;font:inherit;min-width:0;flex:0 1 260px}
.u3Yer{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px}
.u3YK{border:1.5px solid var(--line);border-radius:14px;padding:10px;background:#fff;cursor:pointer;display:grid;gap:8px;text-align:left;font:inherit;color:inherit}
.u3YK.on{border-color:#1d6b34;box-shadow:0 0 0 3px rgba(29,107,52,.12)}.u3YK b{font-size:14px}.u3YK small{color:var(--muted);font-size:12.5px;line-height:1.4}
.u3YK .ch{display:flex;justify-content:space-between;align-items:center}.u3YK .ch span{font-size:11.5px;font-weight:700;border-radius:999px;padding:2px 8px;background:#f1f5f9;color:#475569}.u3YK.on .ch span{background:#dcfce7;color:#166534}
.mk{background:#f1f5f9;border-radius:10px;padding:8px;display:grid;gap:5px;min-height:150px;align-content:start}.mk i{display:block;background:#dbe2ea;border-radius:4px;height:7px}.mk .im{height:44px;border-radius:6px}.mk .bt{height:12px;background:#1d4ed8;opacity:.35;border-radius:5px}
.mk .vg{background:#bbf7d0;border:1.5px dashed #16a34a;border-radius:6px;padding:5px;display:grid;gap:4px}.mk .vg i{background:#86efac}.mk .vg em{font-style:normal;font-size:9.5px;font-weight:800;color:#166534}
.mk .m2{display:grid!important;grid-template-columns:1fr 1fr!important;gap:5px}.mk .ln{height:9px;width:60%;background:#86efac;border:1.5px dashed #16a34a;border-radius:4px}
.u3Al{display:grid;grid-template-columns:minmax(0,1.4fr) 140px minmax(0,1fr) auto auto;gap:8px;align-items:end;margin-bottom:8px;padding:8px;border:1px solid var(--line);border-radius:10px;background:#fff}
.u3Al label{display:grid;gap:4px;font-size:12.5px;font-weight:600;min-width:0}.u3Al input,.u3Al select{height:38px;border:1px solid var(--line);border-radius:8px;padding:0 8px;font:inherit;min-width:0;width:100%;box-sizing:border-box;background:#fff}.u3Al .z{display:flex;align-items:center;gap:6px;font-weight:500;height:38px}
.u3Gr{border:1px solid var(--line);border-radius:12px;padding:12px;margin-bottom:10px;background:#fff;display:grid;gap:8px}.u3Gr .u2F{margin:0}
.u3Ls{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:10px}.u3LsK{border:1px solid var(--line);border-radius:12px;padding:12px;background:#fff;cursor:pointer;display:grid;gap:4px}.u3LsK:hover{border-color:#94a3b8}.u3LsK small{color:var(--muted)}
.u3Kr{display:grid;grid-template-columns:minmax(0,1fr) 140px 120px auto;gap:8px;align-items:center;margin-bottom:6px}.u3Kr input,.u3Kr select{height:38px;border:1px solid var(--line);border-radius:8px;padding:0 8px;font:inherit;min-width:0;width:100%;box-sizing:border-box;background:#fff}
.u3Sy{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:8px 0 12px}.u3Sy div{border:1px solid var(--line);border-radius:12px;padding:10px 12px;background:#fff}.u3Sy small{display:block;color:var(--muted);font-size:12px}.u3Sy b{font-size:18px}
.u3Pz{position:fixed;inset:0;background:rgba(15,23,42,.45);z-index:80;display:grid;place-items:center;padding:16px}.u3Pz>div{background:#fff;border-radius:18px;max-width:640px;width:100%;max-height:90vh;overflow:auto;padding:22px}
.u3Pz h3{margin:0;font-size:19px}.u3Pz .ust{display:flex;gap:12px;align-items:center;margin-bottom:10px}.u3Pz .ik{width:46px;height:46px;border-radius:12px;display:grid;place-items:center;color:#fff;flex:none}.u3Pz .ik svg{width:22px;height:22px}
.u3Pz ul.fy{margin:6px 0 14px;padding-left:18px;color:#334155;font-size:14px;line-height:1.6}.u3Pz .oz{border:1px solid var(--line);border-radius:12px;padding:2px 12px;margin-bottom:14px}.u3Pz .alt{display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap}
.uyM h3.bl{font-size:15px;margin:18px 0 10px;color:#334155}.uyM .gr{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:12px}
.uyK2{background:#fff;border:1px solid var(--line);border-radius:14px;padding:14px;display:flex;flex-direction:column;gap:10px}.uyK2 ul{flex:1}.uyK2 .a{margin-top:auto}.uyK2 .a .sol{flex:1 1 100%}.uyK2 .kx{background:none;border:0;color:var(--red);font:inherit;font-size:13.5px;cursor:pointer;padding:6px 4px;margin-right:auto}.uyK2 .b{display:flex;gap:12px;align-items:flex-start}.uyK2 .ik{width:42px;height:42px;border-radius:12px;display:grid;place-items:center;flex:none;color:#fff}.uyK2 .ik svg{width:21px;height:21px}
.uyK2 h4{margin:0 0 3px;font-size:15.5px;display:flex;gap:8px;align-items:center;flex-wrap:wrap}.uyK2 h4 .k2D{margin:0;font-size:11.5px;line-height:18px;padding:0 8px;border-radius:999px}.uyK2 small{color:var(--muted);font-size:13px;line-height:1.45;display:block}
.uyK2 ul{margin:0;padding-left:18px;color:#334155;font-size:13px;line-height:1.55}.uyK2 .a{display:flex;gap:8px;align-items:center;justify-content:flex-end;flex-wrap:wrap;border-top:1px solid var(--line);padding-top:10px}.uyK2 .a .sol{margin-right:auto;font-size:12.5px;color:var(--muted)}
.uyK2.yeni{border-style:dashed}
@media (max-width:700px){.u3Al{grid-template-columns:1fr 1fr}.u3Al>label:first-child{grid-column:1/-1}.u3Kr{grid-template-columns:1fr 1fr}.u3Kr>:first-child{grid-column:1/-1}.uyM .gr{grid-template-columns:minmax(0,1fr)}}
</style></head>"""
s = s.replace('</head>', CSS, 1)

JS = open('/home/user/hasturk-tasarim/scripts/tohumexpress-uyg3_panel.js', encoding='utf-8').read()
k = s.rindex('</script>'); s = s[:k] + '\n// ---------- UYG3_PANEL ----------\n' + JS + '\n' + s[k:]
open(P, 'w', encoding='utf-8').write(s); print('uyg3 ok')
