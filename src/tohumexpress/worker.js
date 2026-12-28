// Tohum Express Worker: sayfalar, yönlendirmeler, sipariş kaydı ve API.
// Yayın betiği (scripts/tohumexpress-taslak-yayinla.py) bu dosyanın başına sayfaları, ürün temelini ve yönlendirmeleri ekler:
//   F (dosyalar), URUNLER, YONLENDIR, GIZLI, SITEMAP_URL, BASE
import { katalogYaz, KATEGORILER } from './katalog-api.js';
import { kart2, urunApi, katalogOku, canliBetik, canliKatman, merchantAkisi, birimFiyat, akisKimlikleri, urunAkisKimlikleri } from './katalog-api.js';
import { urunDisa } from './katalog-api.js';
import { fiyatTeklifPublic, fiyatTeklifPanel } from './fiyat-teklif.js';
import { siparisKaydet, siparisApi, siparisDisa, stokBildirim, stokBildirimListe, iletisimKaydet, mesajApi, odenmeyenKartIptal, odenmemisKart } from './siparis-api.js';
import { kimlik, gerekenIzin, yetkiApi, IZINLER } from './yetki-api.js';
import { adminIstek, oturumVar, paneldenApi, guvenlikApi, tsSiteAnahtar, TS_JS } from './oturum.js';
import { kargonomiApi, kargonomiWebhook } from './kargonomi-api.js';
import { epostaApi, epostaIzIstek } from './eposta.js';
import { smsApi, smsBekleyenTest, degSmsZamanla } from './sms.js';
import { odemeIstek, posApi } from './pos.js';
import { sepetIzle, terkApi, terkZiyaret } from './sepet-terk.js';
import { teklifIstek, caprazApi, TEKLIF_JS } from './capraz.js';
import { segmentApi } from './segment.js';
import { kisiselApi, kisiselSetler } from './kisisel.js';
import { tanimApi, tanimOku, sepetLinki } from './tanim.js';
import { olcumApi, olcumBetik, olcumKimlikKaynagi } from './olcum.js';
import { oyunIstek, oyunApi, oyunAyar, oyunAcik, OYUN_JS } from './oyun.js';
import { stokTahminApi, stokTahminOzet } from './stok-tahmin.js';
import { dropApi, dropDagit, dropGunluk, xmlZamanla, tedarikciSayfa } from './dropship.js';
import { onsiparisKatman, onsiparisApi, onsiparisKontrol, ONSIPARIS_JS, ONSIPARIS_SEPET_JS } from './onsiparis.js';
import { aygKatman, aygApi, aygPanelApi, AYG_JS } from './aynigun.js';
import { sayacListe, SAYAC_JS, adetListe } from './kampanya.js';
import { odemeLinkiSayfa, odemeLinkiApi, tahsilatIstek, tahsilatApi } from './pos.js';
import { odemeYeniIstek, odemeYeniApi, odemeMutabakat, odemeIptalOncesi } from './odeme/akis.js'; // yeni ödeme sağlayıcıları (Ziraat'e dokunmaz; seçilmedikçe null döner)
import { CERCEVE_KAYNAKLARI } from './odeme/katman.js';
import { sablonApi } from './mesaj-api.js';
import { eklentiApi, scriptKatman, dosyaYanit } from './eklenti.js';
import { baskiPublic, baskiPanel, baskiKatman, BASKI_TANIM, baskiHatirlat } from './baski.js';
import { kurPanel, kurZamanla, kurKatman, kurDurum, KUR_TANIM } from './kur.js';
import { depoApi } from './depo.js';
import { SOZLESME_JS } from './sozlesme-site.js';
import { odemeAyarApi, odemeAyarPublic, odemeKatman } from './odemeayar.js';
import { urunAyar, urunAyarApi, urunAyarKatman } from './urunayar.js';
import { temaApi, temaUygula } from './tema.js';
import { havuzSec, havuzApi, havuzNs, markaDoldur, demoYanit, petshopDemoYanit, marketDemoYanit, aktifTema, yerelTema } from './tema-havuz.js';
import { renkApi, renkUygula } from './tema-renk.js'; // Temalar › Renkler (türetilmiş temalar; şimdilik Pet Shop)
import { gkatJson } from './google-kategori.js';
import { dijitalPanel, dijitalPublic, dijitalIndir, dijitalListe, dijitalStokKoru } from './dijital.js';
import { DIJITAL_JS } from './dijital-site.js';
import { KUR_JS } from './kur-site.js';
import { modaPublic, modaPanel, modaStokBildir, modaAyar, MODA_TANIM } from './moda.js';
import { MODA_JS } from './moda-site.js';
import { fideEsitle } from './fide-esitle.js';
import { serinovaTakip } from './serinova-takip.js';
import { serinovaIkas } from './serinova-ikas.js';
import { urunbulYanit, urunbulApi, urunbulHtml, urunbulOnizleme, URUNBUL_OZEL_JS, urunbulVeriHesapla, urunbulCanliHarita, urunbulAyar, URUNBUL_TANIM } from './urunbul.js';
import { bilgeVekil } from './bilge.js';
import { karisimYanit } from './karisim.js';
import { soruApi, uyg2Public, uyg2Panel, uyg2Durum, bayilikAcik, bayilikIcerik, adetAyar, sssAcik, sssIcerik, soruLd, tanimEkle } from './uygulama-ek.js';
import { UYG2_JS } from './uygulama-ek-site.js';
import { magazaApi, magazaAyar, magazaUygula } from './magaza.js';
import { otomasyonApi, havaleKontrol, dusukStokKontrol, otoAyar } from './otomasyon.js';
import { ikasEsitleApi, ikasEsitleZamanla } from './ikas-esitle.js';
import { ikasKatGorunurZamanla } from './ikas-kat-gorunur.js'; // HasTürk / Tarım Dünyası: boş kategori gizli, ürün gelince yeniden görünür (günde bir)
import { fideIkasApi, fideIkasZamanla } from './fide-ikas.js';
import { bahcekulesiApi, bahcekulesiZamanla } from './bahcekulesi-esitle.js'; // Bahçe Kulesi ürünleri: bahcekulesi.com ile 3 sitede günlük eşitleme
import { kalkanSar, kalkanApi, uyariHtml } from './kalkan.js'; // saldırı/bot seli koruması, sayfa kenar önbelleği, Saldırı modu (Ayarlar › Güvenlik)
const teUrunleri = async (env) => { const K = await katalogOku(env); return [...new Set([...URUNLER, ...Object.keys(K).filter((s) => K[s] && K[s].yeni)])].map((s) => urunDisa(s, BASE, K)).filter(Boolean); }; // HasTürk / Tarım Dünyası stok eşitlemesi için birleşik ürün listesi
import { tedarikOzet, ozetAcik } from './tedarik-ozet.js';
import { siparisEkApi } from './siparis-ek.js';
import { sepetGeri } from './sepet-terk.js';
import { raporApi, favIstek } from './rapor.js';
import { pazarlamaApi, popupIstek, POPUP_JS, pzTiklama, pazarlamaZamanla } from './pazarlama.js';
import { kampanyaOnizle, kampanyaApi, adetIlerleme } from './kampanya.js';
import { kuponZamanla, sadakatApi, sadakatAyar, indirimOnizle, kuponApi, cuzdan, yorumOdulAlmis } from './cuzdan.js';
import { epostaOlay, epostaYenidenDene, ayarOku as epostaAyarOku, pazarlamaEpostasi } from './eposta.js';
import { blogApi, blogYazi, blogSayfa, blogListe, blogSiteHaritasi, blogYeniAcilan } from './blog-api.js';
import { psBlogListe, psBlogSayfa, psBlogKv } from './petshop-blog.js';
import { giyimDemoYanit, gyUrunSunucu, gyBlogListe, gyBlogSayfa, gyStil } from './giyim-tema.js';
import { platformDemoYanit, plSayfa, plMakineVar, plVeri } from './platform-tema.js'; // İş Makinesi Kiralama teması (talep toplama; sepet/ödeme yok)
import { talepKaydet, talepPanel, kiralamaAyar, KIRALAMA_TANIM, KIRALAMA_JS } from './kiralama-talep.js'; // Uygulamalar › Kiralama ve teklif: /api/talep, /kiralama.js, Siparişler › Teklif talepleri
import { mkBlogListe, mkBlogSayfa, mkBlogKv } from './market-blog.js'; // Market teması: tarif düzeni
import { marketAyar, marketAyarApi, marketAyarEkle } from './market-ayar.js'; // Market teması: teslimat ayarları
import { tumYorumlar, yorumOzet, yorumSorgu, yorumGaleri, yorumlarApi } from './yorum-liste.js';
import { uyeApi, uyeOturum, uyeListesi, yorumApi, urunYorumlari, aboneApi, degerlendirApi, yorumFotoApi, yorumFotoVer, degerlendirmeKisa, degerlendirmeKisaAc, siparisDegerlendirildi } from './uye-api.js';
import { DEG_HTML } from './degerlendir-sayfa.js';
import { ekimHatirlatma } from './hatirlatma.js';
import { indexNowAnahtarDosyasi, indexNowBildir, dogrulamaEtiketleri, seoApi } from './indexnow.js';
import { guvenliHtml } from './temizlik.js';
import { Canli, canliOlay, canliDurum, botKaydet, botOzet } from './canli.js';
import { DUNYA_JS } from './dunya-veri.js'; // panel canlı takip küresi (d3-geo + world-atlas, ISC)
import { googleApi } from './google.js';
import { Gorsel, gorselVer, gorselYukleApi } from './gorsel.js';
import { tasimaDisa } from './tasima.js';
import { urunSayfasi, kategoriSayfasi, ogGenel, KAT_AD } from './seo-sunucu.js';
import { ALT3, ALT3_UST, ALT3_METIN } from './alt3.js';
import { katGorunurluk, ustAdres, gizliBaglantilariCikar, haritaSuz, urunbulSuz } from './kat-gorunur.js'; // boş kategoriler müşteriden gizli (hesaplanır; ürün gelince kendiliğinden görünür)
import { KAT_YOL_ACIK, KAT_SLUG, ARA_YOL, altKaydet, altlariKaydet, ucuncuKaydet, markaKaydet, katalogKaydet, altAdlari, katYolu, eskiHedef, yolCoz, adresCevir, sorguKalan, katIstemciJs, katSablonYol } from './kat-yol.js'; // temiz kategori adresleri
const ALT_BANNER = { 'gubre|Bitki Besinleri': { y: 'bitki-besinleri', w: 1950, h: 609, alt: 'Bitki Besinleri: kaktüs ve sukulent, çiçekli bitki, orkide ve tüm bitkiler için Florist konsantre sıvı bitki besinleri' } };
const KAT_BANNER = { sebze: 'Sebze Tohumları: Arzuman ve Altınvadi domates, fasulye ve hıyar tohumu paketleri', fide: 'Fideler: viyollerde lahana, marul, pak choi ve kırmızı lahana fideleri', ata: 'Ata Tohumları: Topak ve Yamula patlıcan, Ayaş domatesi ve Şahnalı biber ata tohumu paketleri', cim: 'Çim ve Yonca: DSV Lippa çim tohumları ile Gold Valley süs yoncası ve fare kulağı', cicek: 'Çiçek Tohumları: hercai menekşe, portakal nergisi, lavanta ve karagöz tohumları', yatak: 'Bahçe Yatakları ve Kuleleri: galvaniz yükseltilmiş yataklar ve katlı bahçe kuleleri', gubre: 'Gübreler: HasTürk sıvı ve katı solucan gübresi, Hümix sıvı hümik asit ve leonardit', aroma: 'Aromatik ve Yeşillik: Arzuman dereotu, maydanoz, roka ve nane tohumları', saksi: 'Saksılar: farklı renk ve biçimlerde iç ve dış mekân saksıları', toprak: 'Topraklar: sebze yetiştirme toprağı, limon ağacı toprağı, perlit, asidik torf ve cocopeat', hasere: 'Halk Sağlığı Ürünleri: Chrysamed İnsektisit Max, Unicid C-10, Envira Effect ve Repellent D30' }; // kategori bannerları: /g/banner/<slug>/(900|1774).webp
export { Canli, Gorsel };

const KURUM = ['hakkimizda', 'iletisim', 'teslimat-ve-iade', 'on-bilgilendirme-formu', 'mesafeli-satis-sozlesmesi', 'gizlilik-politikasi'];
const TEMIZ = new Set([...KURUM, 'kategori', 'sepet', 'odeme', 'giris', 'hesabim', 'bilgi', 'yorum-yap', 'panel', 'eposta-sablonlari', 'eposta-yorum']);
// Reklam ölçümü (Meta Conversions API): sipariş satırlarının ürün akışı kimliği (google-urunler.xml g:id) bu katalogdan bulunur
olcumKimlikKaynagi(async (env, L) => akisKimlikleri(BASE, await katalogOku(env), L));
const KAPALI = new Set(['/tohumexpress-panel.html', '/tohumexpress-eposta-sablonlari.html', '/tohumexpress-eposta-yorum.html']);
tanimEkle(BASKI_TANIM, MODA_TANIM, KUR_TANIM, KIRALAMA_TANIM, ...(F['/urunbul/menu.json'] ? [URUNBUL_TANIM] : [])); // Ürün Bul yalnız menüsü olan sitede // Uygulama pazarı: modüllerin kendi tanımları
const CANLI_SAYFA = new Set(['/tohumexpress-ana-sayfa.html', '/tohumexpress-kategori.html', '/tohumexpress-urun.html', '/tohumexpress-sepet.html', '/tohumexpress-odeme.html', '/tohumexpress-bilgi.html', '/tohumexpress-hesabim.html', '/tohumexpress-panel.html']);
const bin = (b) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0));
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });

// İstek sınırı: anahtar başına dakikada 120 istek (her sunucu örneğinde ayrı sayılır; yaklaşık sınır)
const SAYAC = new Map();
function sinirAsildi(anahtar, sinir = 120) {
  const dk = Math.floor(Date.now() / 60000), k = String(anahtar).slice(-12) + ':' + dk, n = (SAYAC.get(k) || 0) + 1;
  SAYAC.set(k, n); if (SAYAC.size > 1000) SAYAC.clear();
  return n > sinir;
}

// Soru formu için ürün kaydı: KV kataloğundaki alanlar, ad yoksa ana katalogdaki ürün adı (SMS ve e-postada ürün adresi yerine adı görünsün)
const urunAdlari = (K) => new Proxy(K || {}, { get: (t, s) => { const u = typeof s === 'string' ? BASE.urun[s] : null; return t[s] || u ? { ...(u ? { ad: u[0] } : {}), ...(t[s] || {}), ...(t[s] && !t[s].ad && u ? { ad: u[0] } : {}) } : undefined; } });
async function api(req, env, yol, ctx) {
  if (!env || !env.SIPARIS) return json({ hata: 'kayıt alanı yok' }, 503);
  let kim = await kimlik(req, env);
  // Panelde oturum açmış yönetici: ana anahtar yetkisi (yalnız aynı siteden gelen isteklerde)
  if (!kim && !req.headers.get('authorization')?.replace(/^Bearer\s*/i, '').trim() && (await paneldenApi(req, env))) kim = { ad: 'Panel oturumu', izinler: Object.keys(IZINLER), ana: true, panel: true };
  if (!kim) return json({ hata: 'yetkisiz' }, 401);
  if (sinirAsildi(kim.id || (kim.panel ? 'panel' : 'ana'), kim.panel ? 300 : 120)) return new Response(JSON.stringify({ hata: 'Kısa sürede çok fazla işlem yapıldı. Birkaç saniye sonra yeniden deneyin.' }), { status: 429, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Retry-After': '60' } });
  const p = yol.replace(/^\/api\/v1/, ''), iz = gerekenIzin(p, req.method) || 'ana'; // eşlenmemiş uçlar varsayılan olarak yalnız ana yetki
  if (iz === 'ana' ? !kim.ana : iz && !kim.izinler.includes(iz)) return json({ hata: 'bu anahtarın izni yok: ' + (iz === 'ana' ? 'yalnız ana anahtar' : iz) }, 403);
  try {
    if (p === '/images' && req.method === 'POST') return await gorselYukle(req, env);
    { const sm = p.match(/^\/pages\/([a-z-]+)$/); if (sm) { if (!KURUM.includes(sm[1])) return json({ hata: 'sayfa yok', sayfalar: KURUM }, 404);
      if (req.method === 'GET') { const kv = await env.SIPARIS.get('sayfa:' + sm[1]); const f0 = F['/tohumexpress-' + sm[1] + '.html']; const m0 = f0 && f0[2].match(/<!--SAYFA-->([\s\S]*?)<!--\/SAYFA-->/); return json({ data: { ad: sm[1], html: kv || (m0 ? m0[1] : ''), duzenlendi: !!kv } }); }
      if (req.method === 'PUT') { let v; try { v = await req.json(); } catch (e) { return json({ hata: 'biçim' }, 400); } const h0 = guvenliHtml(v.html, 100000); if (v.sifirla) await env.SIPARIS.delete('sayfa:' + sm[1]); else await env.SIPARIS.put('sayfa:' + sm[1], h0); return json({ data: { ad: sm[1], kaydedildi: true } }); }
      return json({ hata: 'yöntem' }, 405); } }
    { const r = await soruApi(req, env, p, json, ctx); if (r) { if (req.method !== 'GET' && r.status < 400) { const is = etkinlikYaz(env, kim, req.method, p, r); if (ctx && ctx.waitUntil) ctx.waitUntil(is); else await is; } return r; } } // ürün soruları (entegrasyon): yanıt müşteriye SMS + e-posta
    if (p === '/live' && req.method === 'GET') return json({ data: await canliDurum(env) });
    if (p === '/bots' && req.method === 'GET') { const urller = await siteHaritasiUrller(env); return json({ data: await botOzet(env, urller) }); }
    if (p === '/members' && req.method === 'GET') return json({ data: await uyeListesi(env) });
    if (p === '/stock-alerts' && req.method === 'GET') return json({ data: await stokBildirimListe(env) });
    if (p === '/apps' && req.method === 'GET') { const g = async (k) => (await env.SIPARIS.get(k, 'json')) || {}; const [o, st, d, on] = await Promise.all([g('app:oyun'), g('app:stok'), g('app:drop'), g('app:onsiparis')]); return json({ data: { oyun: !!o.aktif, stok: !!st.aktif, drop: !!d.aktif, onsiparis: !!on.aktif, ...(await uyg2Durum(env)), moda: !!(await modaAyar(env)).aktif, baski: !!(((await env.SIPARIS.get('app:baski', 'json')) || {}).aktif), kur: await kurDurum(env), kiralama: (await kiralamaAyar(env, true)).acik } }); }
    if (p === '/activity' && req.method === 'GET') return json({ data: (await env.SIPARIS.get('etkinlik', 'json')) || [] });
    { const r = await guvenlikApi(req, env, p, json, kim); if (r) return r; }
    { const r = await kalkanApi(req, env, p, json, kim); if (r) return r; } // Ayarlar › Güvenlik: Saldırı modu ve son 24 saat özeti
    { const r = await odemeYeniApi(req, env, p, json, kim); if (r) return r; } // yeni sağlayıcılar: /pos/altyapi…, yalnız onların iade/iptal/sorgusu
    const yanit = (p === '/products/categories' && req.method === 'GET' ? json({ data: KATEGORILER }) : null) || (await magazaApi(req, env, p, json)) || (await aygPanelApi(req, env, p, json, BASE)) || (await marketAyarApi(req, env, p, json)) || (await urunbulApi(req, env, p, json, { menu: F['/urunbul/menu.json'] && F['/urunbul/menu.json'][2], urunler: F['/urunbul/products.json'] && F['/urunbul/products.json'][2] })) || (await sablonApi(req, env, p, json)) || (await urunAyarApi(req, env, p, json)) || (await fiyatTeklifPanel(req, env, p, json, { ana: !!kim.ana })) || (await talepPanel(req, env, p, json, { kim: kim.ad, ana: !!kim.ana })) || (await havuzApi(req, env, p, json, { F })) || (await renkApi(req, env, p, json, { aktif: () => aktifTema(env, true) })) || (await temaApi(req, env, p, json, { html: (y, ns) => ((ns && F['/~' + ns + y]) || F[y] || [])[2], BASE, ns: (r) => havuzNs(env, r, F) })) || (await odemeAyarApi(req, env, p, json)) || (await dijitalPanel(req, env, p, json, BASE)) || (await eklentiApi(req, env, p, json, { cakisir: (a) => !!F['/' + a] })) || (await kurPanel(req, env, p, json, BASE)) || (await depoApi(req, env, p, json, BASE, 'Panel')) || (await baskiPanel(req, env, p, json, BASE, () => katalogOku(env))) || (await uyg2Panel(req, env, p, json)) || (await modaPanel(req, env, p, json, BASE)) || (await tahsilatApi(req, env, p, json)) || (await odemeLinkiApi(req, env, p, json)) || (await yonlendirmeApi(req, env, p, json)) || (await oyunApi(req, env, p, json)) || (await stokTahminApi(req, env, p, json, BASE, URUNLER)) || (await dropApi(req, env, p, json, BASE, URUNLER)) || (await onsiparisApi(req, env, p, json, BASE)) || (await olcumApi(req, env, p, json, 'https://tohumexpress.com')) || (await fideIkasApi(req, env, p, json)) || (await bahcekulesiApi(req, env, p, json)) || (await ikasEsitleApi(req, env, p, json, teUrunleri)) || (await otomasyonApi(req, env, p, json, BASE, URUNLER)) || (await seoApi(req, env, p, json, ctx, () => siteHaritasiUrller(env))) || (await kargonomiApi(req, env, p, json, ctx)) || (await epostaApi(req, env, p, json)) || (await smsApi(req, env, p, json, kim)) || (await posApi(req, env, p, json, kim)) || (await terkApi(req, env, p, json, BASE)) || (await sadakatApi(req, env, p, json, kim)) || (await kuponApi(req, env, p, json)) || (await caprazApi(req, env, p, json, BASE)) || (await segmentApi(req, env, p, json, BASE)) || (await tanimApi(req, env, p, json, BASE, kim)) || (p.startsWith('/personalizations') ? await kisiselApi(req, env, p, json, BASE, await katalogOku(env), katalogYaz) : null) || (await siparisEkApi(req, env, p, json, kim)) || (await raporApi(req, env, p, json, BASE)) || (await pazarlamaApi(req, env, p, json, BASE, ctx)) || (await kampanyaApi(req, env, p, json)) || (await blogApi(req, env, p, json)) || (await yorumApi(req, env, p, json)) || (await googleApi(req, env, p, json)) || (p.startsWith('/messages') ? await mesajApi(req, env, p, json) : null) || (await yetkiApi(req, env, p, json, kim)) || (await siparisApi(req, env, p, BASE, json, ctx, kim)) || (await urunApi(req, env, p, BASE, json)) || json({ hata: 'uç nokta bulunamadı' }, 404);
    // Değişen ürün ve blog sayfaları arama motorlarına (IndexNow) bildirilir
    if (req.method !== 'GET' && yanit.status < 300 && ctx && (/^\/(products|variants)/.test(p) || /^\/blog\//.test(p))) {
      ctx.waitUntil((async () => { try { const d = await yanit.clone().json(), x = d && d.data; const L = [];
        if (/^\/blog\//.test(p)) { if (x && x.durum === 'yayinda') L.push('https://tohumexpress.com/blog/' + x.slug, 'https://tohumexpress.com/blog'); }
        else (Array.isArray(x) ? x : [x]).forEach((y) => { const s = y && (y.slug || (y.data && y.data.slug)); if (s) L.push('https://tohumexpress.com/' + s); });
        if (L.length) await indexNowBildir(env, L, p.startsWith('/blog') ? 'Blog yazısı' : 'Ürün güncellemesi'); } catch (e) {} })());
    }
    if (req.method !== 'GET' && yanit.status < 400) { const is = etkinlikYaz(env, kim, req.method, p, yanit); if (ctx && ctx.waitUntil) ctx.waitUntil(is); else await is; }
    return yanit;
  } catch (e) {
    return json({ hata: 'sunucu hatası', ayrinti: String(e && e.message || e).slice(0, 200) }, 500);
  }
}

// Ürün sayfası: ana görsel betikle oluşturulduğu için tarayıcı onu geç fark eder; başlıkta önceden yüklenir (LCP)
function anaGorsel(K, s) {
  if (!s) return '';
  const k = K && K[s], u = BASE.urun[s], im = String((k && k.img) || (u && u[5]) || '');
  if (!im || /^https?:/.test(im)) return '';
  const b = ('/g/' + im).replace('/image_540.webp', '/image_1080.webp').replace(/\/540\//, '/1080/');
  return /^\/g\/[\w./-]+$/.test(b) ? b : '';
}
function anaGorselOnyukle(K, s) { const b = anaGorsel(K, s); return b ? `<link rel="preload" as="image" href="${b}" fetchpriority="high">` : ''; }
// Panelden görsel yükleme: KV'de "gorsel:<id>", /gorsel/<id> adresinden sunulur
const GORSEL_TUR = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/avif': 'avif' };
async function gorselYukle(req, env) {
  const tur = (req.headers.get('content-type') || '').split(';')[0].trim();
  if (!GORSEL_TUR[tur]) return json({ hata: 'yalnız webp, jpeg, png ya da avif' }, 415);
  const b = await req.arrayBuffer();
  if (!b.byteLength || b.byteLength > 4 * 1024 * 1024) return json({ hata: 'görsel en çok 4 MB olmalı' }, 413);
  const id = crypto.randomUUID().replace(/-/g, '') + '.' + GORSEL_TUR[tur];
  await env.SIPARIS.put('gorsel:' + id, b, { metadata: { tur } });
  return json({ data: { url: new URL(req.url).origin + '/gorsel/' + id } }, 201);
}

// Yapay zekâ araçları için site özeti (llmstxt.org biçimi)
async function llmsMetni(env) {
  const K = await katalogOku(env), A = 'https://tohumexpress.com';
  const kat = [['fide', 'Fideler'], ['sebze', 'Sebze Tohumları'], ['ata', 'Ata Tohumları'], ['aroma', 'Aromatik ve Yeşillik'], ['cicek', 'Çiçek Tohumları'], ['cim', 'Çim ve Yonca'], ['meyve', 'Meyve Tohumu'], ['set', 'Aylık Tohum Setleri'], ['toprak', 'Toprak ve Gübre'], ['yatak', 'Bahçe Yatakları ve Kuleleri'], ['saksi', 'Saksılar']];
  const urunler = Object.entries(BASE.urun).filter(([s]) => !(K[s] && K[s].aktif === false)).map(([s, u]) => `- [${(K[s] && K[s].ad) || u[0]}](${A}/${s})`);
  Object.entries(K).filter(([, c]) => c.yeni && c.aktif !== false).forEach(([s, c]) => urunler.push(`- [${c.ad}](${A}/${s})`));
  return ['# Tohum Express', '', '> Türkiye merkezli çevrim içi tohum, fide, toprak-gübre, modüler sebze yatağı ve saksı mağazası. Her tohum sayfasında ekim zamanı, ekim derinliği, çimlenme süresi ve hasat bilgisi bulunur.', '',
    'Kargo: 975 TL ve üzeri siparişlerde ücretsiz, altında 110 TL. Ödeme: kredi/banka kartı (tek çekim, 3D Secure) veya havale/EFT. İletişim: 0505 118 29 29, info@hasturkgubre.com.tr. Adres: Kızılcaali Mah., Karakoçan Çıkmazı Sk. No:7/1, 34540 Çatalca / İstanbul.', '',
    '## Kategoriler', ...kat.map(([k, a]) => `- [${a}](${A}/kategori?k=${k})`), ...Object.keys(ALT3).map((a) => `  - [${a}](${A}/kategori?k=toprak&alt2=${encodeURIComponent(a)}) (${ALT3_UST})`), '',
    '## Bilgi', `- [Bu ay ne ekilir? Ekim takvimi](${A}/#planla)`, `- [Hakkımızda](${A}/hakkimizda)`, `- [İletişim](${A}/iletisim)`, `- [Teslimat ve iade koşulları](${A}/teslimat-ve-iade)`, `- [Mesafeli satış sözleşmesi](${A}/mesafeli-satis-sozlesmesi)`, `- [Gizlilik politikası ve KVKK](${A}/gizlilik-politikasi)`, `- [Blog](${A}/blog)`, '',
    '## Ürünler', ...urunler, ''].join('\n');
}

// robots.txt: arama motorları ve yapay zekâ arama/alıntı tarayıcıları açıkça izinli; yalnız hesap, sepet, ödeme ve panel kapalı
const ROBOT_KAPALI = ['/panel', '/hesabim', '/odeme', '/sepet', '/tohumexpress-panel', '/tohumexpress-hesabim', '/api/', '/yonetim'];
const AI_BOTLAR = ['Googlebot', 'Bingbot', 'YandexBot', 'Applebot', 'GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'Applebot-Extended', 'Meta-ExternalAgent', 'DuckAssistBot', 'MistralAI-User'];
function robotsMetni() {
  const kapali = ROBOT_KAPALI.map((x) => 'Disallow: ' + x).join('\n');
  return 'User-agent: *\n' + kapali + '\nAllow: /\n\n' + AI_BOTLAR.map((b) => 'User-agent: ' + b).join('\n') + '\n' + kapali + '\nAllow: /\n\nSitemap: https://tohumexpress.com/sitemap.xml\n';
}

// Temiz kategori adresleri (kat-yol.js) yalnız sitenin kendi temasında: havuzdan başka bir tema etkinse o temanın /kategori?k=… adresleri aynen çalışır
async function katAcikMi(env, url) { if (!KAT_YOL_ACIK) return false; try { return !(await havuzSec(env, url || new URL('https://tohumexpress.com/'), '/tohumexpress-kategori.html', F, {})).ns; } catch (e) { return true; } }
let KAT_HAZIR = false;
async function katHazirla(env, K) { // bilinen alt kategoriler (yayın betiği KAT_ALTLAR, alt kategori metinleri, Topraklar alt seviyesi, katalog) ve markalar
  if (!KAT_HAZIR) { KAT_HAZIR = true;
    if (typeof KAT_ALTLAR !== 'undefined') altlariKaydet(KAT_ALTLAR);
    if (typeof ALT_METIN !== 'undefined') for (const x of Object.keys(ALT_METIN)) { const [k, a] = x.split('|'); if (a) altKaydet(k, a); }
    ucuncuKaydet(ALT3_UST, Object.keys(ALT3));
    for (const u of Object.values(BASE.urun || {})) if (u && u[1]) markaKaydet(String(u[1]));
  }
  try { katalogKaydet(K || (await katalogOku(env))); } catch (e) {}
}
// Boş kategoriler (kat-gorunur.js): satışta ürünü olmayan kategori menüde, listelerde, Ürün Bul'da ve site haritasında görünmez; adresi üst kategoriye 302
async function katGizli(env, K) { try { if (!env || !env.SIPARIS || !(await katAcikMi(env))) return null; if (!K || typeof K !== 'object' || !Object.keys(K).length) K = await katalogOku(env); await katHazirla(env, K); return katGorunurluk({ BASE, K, ubStr: F['/urunbul/products.json'] && F['/urunbul/products.json'][2], ALT3, ALT3_UST, adlar: typeof KAT_ALTLAR === 'undefined' ? {} : KAT_ALTLAR, onbellek: true }); } catch (e) { return null; } }
const yonHedef = (y, search) => { if (!search || /^https:\/\//.test(y)) return y; const i = y.indexOf('#'), a = i < 0 ? y : y.slice(0, i), b = i < 0 ? '' : y.slice(i); return a + (a.includes('?') ? '&' : '?') + search.slice(1) + b; }; // 301'de sorgu parametreleri (gclid, utm_* …) korunur

// Canlı fiyat/stok verisi (window.CANLI, ~500 KB) her sayfaya gömülmek yerine içerik özetli adresten verilir: veri değişmedikçe
// tarayıcı önbelleğinden gelir (kategoriden kategoriye geçişte yeniden indirilip işlenmez); değişince sayfa yeni adresi ister.
const CANLI_ON = new Map();
async function canliJs(CK) { const j = 'window.CANLI=' + JSON.stringify(CK).replace(/</g, '\\u003c') + ';';
  const h = [...new Uint8Array(await crypto.subtle.digest('SHA-1', new TextEncoder().encode(j)))].slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('');
  if (!CANLI_ON.has(h)) { CANLI_ON.set(h, j); while (CANLI_ON.size > 4) CANLI_ON.delete(CANLI_ON.keys().next().value); } return [h, j]; }
async function canliDis(CK) { const [h] = await canliJs(CK); return '<script src="/canli.js?v=' + h + '"></script>'; }
async function canliDosya(env, url) { const v = url.searchParams.get('v') || ''; let j = CANLI_ON.get(v), sabit = !!j;
  if (!j) { const K = await katalogOku(env), CK = canliKatman(K, BASE, null, null); await onsiparisKatman(env, CK, K, BASE); const [h, jj] = await canliJs(CK); j = jj; sabit = h === v; }
  return new Response(j, { headers: { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': sabit ? 'public, max-age=31536000, immutable' : 'no-store' } }); }
// Bağlantıya dokunulunca / üzerine gelinince sayfa önceden istenir (yalnız HTML; betik çalışmaz). Destekleyen tarayıcılarda geçiş anında olur.
const ON_GETIR = '<script type="speculationrules">{"prefetch":[{"where":{"and":[{"href_matches":"/*"},{"not":{"href_matches":["/api/*","/odeme*","/sepet*","/yonetim*","/hesabim*","/cikis*","/dijital/*","/*\\\\?*"]}},{"not":{"selector_matches":"[rel~=nofollow],[download]"}}]},"eagerness":"moderate"}]}</script>';
async function siteHaritasiUrller(env) {
  const K = await katalogOku(env);
  const pasif = new Set(Object.keys(K).filter((s) => K[s].aktif === false || K[s].noindex)), yeni = Object.keys(K).filter((s) => K[s].yeni && K[s].aktif !== false && !K[s].noindex);
  const kat = ['fide', 'sebze', 'ata', 'aroma', 'cicek', 'cim', 'meyve', 'set', 'toprak', 'gubre', 'yatak', 'saksi', 'ekipman', 'hasere', 'bitki'], A = 'https://tohumexpress.com';
  const bh = await blogSiteHaritasi(env);
  const alt = typeof ALT_METIN === 'undefined' ? [] : Object.keys(ALT_METIN).filter((k) => k.split('|')[1]).map((k) => `${A}/kategori?k=${k.split('|')[0]}&alt=${encodeURIComponent(k.split('|')[1]).replace(/[()]/g, (c) => (c === '(' ? '%28' : '%29'))}`);
  let L = [A + '/', ...kat.map((k) => `${A}/kategori?k=${k}`), ...alt, ...Object.keys(ALT3).map((a) => `${A}/kategori?k=toprak&alt2=${encodeURIComponent(a).replace(/[()]/g, (c) => (c === '(' ? '%28' : '%29'))}`), ...[...URUNLER].filter((u) => !pasif.has(u)).concat(yeni).map((u) => `${A}/${u}`), ...KURUM.map((k) => A + '/' + k), A + '/blog', ...Object.keys(F).filter((k) => k.startsWith('/tohumexpress-blog-') && k !== '/tohumexpress-blog-sablon.html' && !bh.gizli.includes(k.slice(19, -5))).map((k) => A + '/blog/' + k.slice(19, -5)), ...bh.ek];
  if (await katAcikMi(env)) { await katHazirla(env, K); L = [...new Set(L.map(adresCevir))]; const G = await katGizli(env, K); if (G) L = haritaSuz(L, G); } // temiz kategori adresleri; boş kategoriler çıkar
  return L;
}
async function siteHaritasi(env) {
  const L = await siteHaritasiUrller(env), K = await katalogOku(env), A = 'https://tohumexpress.com/';
  const x = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  // Ürünlerde son güncelleme tarihi ve ana görsel (Google görsel araması)
  const ek = (u) => { if (!u.startsWith(A)) return ''; const sl = u.slice(A.length); if (!sl || /[?/]/.test(sl)) return ''; const c = K[sl] || {}, b = BASE.urun[sl];
    const lm = c.guncelleme && /^\d{4}-\d\d-\d\d/.test(c.guncelleme) ? `<lastmod>${c.guncelleme.slice(0, 10)}</lastmod>` : '';
    const g = anaGorsel(K, sl), ad = c.ad || (b && b[0]);
    return lm + (g ? `<image:image><image:loc>${x('https://tohumexpress.com' + g)}</image:loc>${ad ? `<image:title>${x(ad)}</image:title>` : ''}</image:image>` : ''); };
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n' + L.map((u) => `<url><loc>${x(u)}</loc>${ek(u)}</url>\n`).join('') + '</urlset>\n';
}

// Güvenlik başlıkları: her yanıta (HSTS, nosniff, referrer, çerçeveleme); panelde sıkı CSP
const CSP_SITE = "base-uri 'self'; object-src 'none'; frame-ancestors 'self'; form-action 'self' https://wa.me https:; upgrade-insecure-requests";
const CSP_PANEL = "default-src 'self'; script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com; img-src 'self' data: blob: https://cdn.myikas.com; connect-src 'self'; frame-src 'self' https://challenges.cloudflare.com; base-uri 'none'; object-src 'none'; form-action 'self'; frame-ancestors 'none'";
function basliklar(r, req) {
  const y = new Response(r.body, r), h = y.headers, yol = new URL(req.url).pathname;
  h.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  h.set('X-Content-Type-Options', 'nosniff');
  if (!h.has('Referrer-Policy')) h.set('Referrer-Policy', 'strict-origin-when-cross-origin'); // imzalı bağlantı sayfaları no-referrer verir; ezilmesin
  h.set('Permissions-Policy', 'camera=(), microphone=(), payment=(), usb=()');
  const html = /text\/html/.test(h.get('Content-Type') || '');
  if (yol === '/yonetim' || yol.startsWith('/yonetim/')) { h.set('Content-Security-Policy', CSP_PANEL); h.set('X-Frame-Options', 'DENY'); h.set('Cross-Origin-Opener-Policy', 'same-origin'); }
  else if (html && /^\/(odeme|tahsilat)\/donus\//.test(yol)) { h.set('Content-Security-Policy', CSP_SITE.replace("frame-ancestors 'self'", "frame-ancestors 'self' " + CERCEVE_KAYNAKLARI.join(' '))); h.delete('X-Frame-Options'); } // yeni sağlayıcının çerçevesinden dönüş
  else if (html && yol.startsWith('/odeme/3d/') && h.has('Content-Security-Policy')) { h.set('X-Frame-Options', 'DENY'); } // yeni sağlayıcının 3D sayfası kendi sıkı CSP'siyle gelir (odeme/akis.js)
  else if (html) { h.set('Content-Security-Policy', CSP_SITE); if (!h.has('X-Frame-Options')) h.set('X-Frame-Options', 'SAMEORIGIN'); }
  if (html && y.status === 200 && !/^\/(yonetim|odeme|tahsil|tahsilat|ode)(\/|$)/.test(yol) && typeof HTMLRewriter !== 'undefined') return new HTMLRewriter().on('body', { element(e) { e.append('<script src="/te-ts.js" defer></script>', { html: true }); } }).transform(y); // müşteri formlarında robot doğrulaması
  return y;
}

// Meta başlık: site adı yalnız sığarsa (≤60 karakter) eklenir; uzun başlıkta anahtar kelimeler kesilmesin diye atlanır
const SITE_EK = ' | Tohum Express';
function baslikEk(b) { b = String(b || '').replace(/\s*\|\s*(Tohum Express|tohumexpress\.com)\s*$/i, '').trim(); return (b + SITE_EK).length <= 60 ? b + SITE_EK : b; }

const ONYUKLE = ['urun-ayar', 'site-tema', 'yonlendir', 'ayar:dogrulama', 'ayar:magaza', 'tema:genel', 'tema:ana', 'tema:urun', 'tema:kategori', 'eklenti-script', 'katalog', 'urun-tanim', 'kisisel-setler', 'dijital-urun', 'kampanyalar', 'olcum', 'app:onsiparis', 'app:baski', 'app:kur', 'app:davet', 'app:adet', 'app:soru', 'app:bayi', 'app:moda', 'app:kiralama', 'app:urunbul', 'app:oyun', 'app:drop', 'app:stok', 'odeme-ayar'], ONYUKLE_SET = new Set(ONYUKLE); // sayfalarda sık okunan ayarlar (Server-Timing ölçümüyle çıkarıldı)
const UB_HIZ = new Map(); // Ürün Bul JSON yanıtları (2 dk; bkz. /urunbul/products.json)
// Kalkan (kalkan.js): saldırı yoklamaları KV'ye inmeden 404, uç nokta türüne göre IP başına sınır (429), anonim sayfalara kenar önbelleği.
// Ödeme, banka dönüşü, tahsilat, kargo/tedarikçi bildirimleri ve /api/v1 kalkanın dışındadır (kalkan.js > MUAF).
const KALKAN_OPT = { surum: typeof YAYIN_SURUM !== 'undefined' ? YAYIN_SURUM : 'yerel', oturumVar, botKaydet,
  uyari: async (env, ozet) => { const a = await epostaAyarOku(env), k = a.bildirim || a.gonderen || a.kullanici; if (k) await pazarlamaEpostasi(env, { kime: k, konu: 'Güvenlik uyarısı: olağan dışı trafik', govde: uyariHtml(ozet, 'tohumexpress.com'), alt: '' }); } };
async function anaIslem(req, env, ctx) {
    let r;
    { const u0 = new URL(req.url); if (u0.protocol === 'http:' && u0.hostname.includes('.') && !/^(127\.|10\.|192\.168\.)/.test(u0.hostname)) { u0.protocol = 'https:'; return Response.redirect(u0.toString(), 301); } } // tek adres: http → https (yinelenen içerik olmasın)
    // Hız: değişmeyen görseller (kategori/menü fotoğrafları, ürün görselleri) kenar önbelleğinden verilir; her istekte
    // Worker'ın ayar/katalog okumalarından geçip 1–2 sn beklemesin (telefon menüsünde görseller yüklenemiyordu).
    const gK = req.method === 'GET' && /^\/(tohumexpress-foto|g)\/[^?]+\.(webp|png|jpe?g|svg|avif)$/i.test(new URL(req.url).pathname) ? new Request(new URL(req.url).origin + new URL(req.url).pathname) : null;
    if (gK) { try { const hit = await caches.default.match(gK); if (hit) return hit; } catch (e) {} }
    // Hız: sayfa isteklerinde sık okunan ayarlar istek başında TEK toplu KV okumasıyla alınır (önceden ~21 ayrı okuma sırayla
    // yapılıyordu; kenar önbelleği soğukken her biri ~100 ms → sayfa 2 sn bekliyordu). İstek içinde put/delete edilen anahtar
    // toplu okumadan verilmez. Ölçüm: yanıtta Server-Timing (toplam süre, KV okuma sayısı/süresi; kişisel veri içermez).
    const t0 = Date.now(), kvO = { n: 0, ms: 0, k: [] };
    if (env.SIPARIS && !env.__olcum) {
      const S = env.SIPARIS, u0 = new URL(req.url), son = u0.pathname.split('/').pop();
      const sayfa = req.method === 'GET' && !/^\/(api|yonetim|urunbul|odeme\/3d)\b/.test(u0.pathname) && (!son.includes('.') || son.endsWith('.html'));
      let toplu = null; const degisti = new Set();
      const dyn = []; { const m1 = u0.pathname.match(/^\/([a-z0-9-]{3,120})$/), m2 = u0.pathname.match(/^\/blog\/([a-z0-9-]{3,120})$/); if (m1) dyn.push('soru-u:' + m1[1], 'yorum-urun:' + m1[1]); if (m2) dyn.push('blog:' + m2[1]); if (u0.pathname === '/blog') dyn.push('blog'); }
      const OY = dyn.length ? [...ONYUKLE, ...dyn] : ONYUKLE, OYS = dyn.length ? new Set(OY) : ONYUKLE_SET;
      if (sayfa) { const t = Date.now(); toplu = S.get(OY, 'text').then((m) => { kvO.n++; kvO.ms += Date.now() - t; kvO.k.push('toplu' + OY.length + '=' + (Date.now() - t)); return m; }).catch(() => null); }
      env = { ...env, __olcum: kvO, SIPARIS: new Proxy(S, { get(o, ad) { const f = o[ad];
        if ((ad === 'put' || ad === 'delete') && typeof f === 'function') return (...a) => { degisti.add(String(a[0])); return f.apply(o, a); };
        if (ad !== 'get' || typeof f !== 'function') return typeof f === 'function' ? f.bind(o) : f;
        return async (...a) => {
          const key = a[0], tur = typeof a[1] === 'string' ? a[1] : (a[1] && a[1].type) || 'text';
          if (toplu && typeof key === 'string' && !degisti.has(key) && (tur === 'text' || tur === 'json') && OYS.has(key)) {
            const m = await toplu; if (m && m.has(key)) { const v = m.get(key); return v == null ? null : tur === 'json' ? JSON.parse(v) : v; } }
          const t = Date.now(); try { return await f.apply(o, a); } finally { const d = Date.now() - t; kvO.n++; kvO.ms += d; if (kvO.k.length < 12) kvO.k.push(String(key).split(':')[0].slice(0, 24) + '=' + d); } }; } }) };
    }
    if (env.SIPARIS) await urunAyar(env).catch(() => 0); // paket stok ayarı (30 sn bellekte)
    try { r = await isle(req, env, ctx); }
    catch (e) { if (e instanceof URIError) r = new Response('Geçersiz adres', { status: 400, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }); else throw e; }
    if (r.status === 101) return r;
    r = basliklar(r, req);
    try { if (!r.headers.has('Server-Timing')) { const h2 = new Headers(r.headers); h2.set('Server-Timing', `app;dur=${Date.now() - t0}, kv;desc="${kvO.n} okuma ${kvO.k.join(' ').replace(/[^\w=\-: ]/g, '')}";dur=${kvO.ms}`); r = new Response(r.body, { status: r.status, statusText: r.statusText, headers: h2 }); } } catch (e) {}
    if (gK && r.status === 200 && /immutable|max-age=[1-9]\d{4,}/.test(r.headers.get('Cache-Control') || '')) { try { ctx.waitUntil(caches.default.put(gK, r.clone())); } catch (e) {} }
    return r;
}
export default {
  async fetch(req, env, ctx) { return kalkanSar(req, env, ctx, (q) => anaIslem(q, env, ctx), KALKAN_OPT); },
  // Zamanlanmış görev (her gün 09.05 TSİ): ekim zamanı hatırlatmaları
  async scheduled(ev, env, ctx) {
    if (ev.cron === '*/5 * * * *') { // e-posta sırası önce (başka bağlantı açılmadan, sırayla gönderilir)
      if (env.SIPARIS) { await epostaYenidenDene(env); ctx.waitUntil(bahcekulesiZamanla(env, { BASE }).catch(() => 0)); ctx.waitUntil(fideIkasZamanla(env).catch(() => null).then((r) => (r ? null : ikasEsitleZamanla(env, teUrunleri))).catch(() => 0)); } // HasTürk / Tarım Dünyası: önce fideler Perlit Market ile (fide-ikas.js), iş yoksa tedarikçi turu bitince stok eşitlemesi (sırayla bir mağaza)
      return;
    }
    if (env.SIPARIS) await urunAyar(env).catch(() => 0);
    if (ev.cron === '12 * * * *') ctx.waitUntil(kurZamanla(env, BASE).catch(() => 0));
    if (ev.cron === '12 * * * *' && env.SIPARIS) ctx.waitUntil(dijitalStokKoru(env, BASE).catch(() => 0)); // dijital dosya/bağlantı ürünü stokta yok görünmesin
    // Tedarikçi takipleri; günlük tedarikçi özeti açıkken (varsayılan) modüller ayrı e-posta göndermez, hepsi tek günlük e-postada (tedarik-ozet.js)
    const sus = (a) => (ozetAcik(a) ? { bildir: () => 0 } : {});
    if (ev.cron === '12 * * * *') ctx.waitUntil((env.SIPARIS ? otoAyar(env).catch(() => ({})) : Promise.resolve({})).then((a) => fideEsitle(env, BASE, sus(a))).catch(() => 0)); // fide fiyat/stok: Perlit Market ile eşitle (saatte 6 ürün, günde bir tur)
    if (ev.cron === '12 * * * *' && env.SIPARIS) ctx.waitUntil(otoAyar(env).then((a) => (a.serinova_takip === false ? null : serinovaTakip(env, { ayar: a, BASE, ...sus(a), ikas: (G) => serinovaIkas(env, G, { gorselAl: async (u) => { const r = await fetch(u, { signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error('görsel ' + r.status); return r.arrayBuffer(); } }) }))).catch(() => 0)); // Serinova: stok, fiyat (× çarpan) ve yeni seçenekler; Tohum Express + HasTürk/Tarım Dünyası (ikas); eklenen/eksik/hata hemen e-postalanır
    // bitkim.com canlı bitki takibi kaldırıldı (kullanıcı isteği, 28 Aralık 2026): bitkim.com ürünleri tüm mağazalardan silindi; tur ve saatlik eşik kapatma çalışmaz
    if (ev.cron === '12 * * * *' && env.SIPARIS) ctx.waitUntil(ikasKatGorunurZamanla(env).catch(() => 0)); // ikas: boş kategoriler gizlenir, satışta ürünü olan gizli kategori yeniden görünür (her mağaza günde bir)
    if (ev.cron === '12 * * * *' && env.SIPARIS) ctx.waitUntil(otoAyar(env).then((a) => tedarikOzet(env, { ayar: a })).catch(() => 0)); // her gün bir kez (TSİ saat ayarı) tedarikçi özeti // Canlı bitki tedarikçisi: günlük fiyat/stok takibi; fiyat (×1,20) ve stok otomatik eşitlenir, rapor e-postası
    if (ev.cron === '12 * * * *') ctx.waitUntil(baskiHatirlat(env).catch(() => 0)); // Baskı: dosya bekleyen siparişlere hatırlatma // Kur endeksli fiyat: ayara göre TCMB'den çek ve uygula
    if (!BASE.parca) BASE.parca = URUN_PARCA;
    ctx.waitUntil(smsBekleyenTest(env));
    if (ev.cron === '12 * * * *' && env.SIPARIS) ctx.waitUntil(degSmsZamanla(env, { kisaLink: (o) => degerlendirmeKisa(env, o), degerlendirildi: (o) => siparisDegerlendirildi(env, o) })); // teslimden 1 gün sonra değerlendirme SMS'i
    if (ev.cron === '12 * * * *' && env.SIPARIS) ctx.waitUntil(epostaYenidenDene(env)); // geçici SMTP hatasıyla gidemeyen e-postalar (saatlik yeniden deneme)
    ctx.waitUntil(odenmeyenKartIptal(env, BASE, odemeIptalOncesi)); // yeni sağlayıcı denemesi olan siparişte iptalden önce sağlayıcıya sorulur (Ziraat siparişinde davranış aynı)
    if (ev.cron === '12 * * * *' && env.SIPARIS) ctx.waitUntil(odemeMutabakat(env, ctx).catch(() => 0)); // yeni sağlayıcılar: saatlik ödeme mutabakatı (son 24 saat)
    ctx.waitUntil(havaleKontrol(env, BASE));
    ctx.waitUntil(dropDagit(env, BASE).then(() => dropGunluk(env))); // dropshipping: ödenmiş siparişleri tedarikçiye ilet, günlük özet
    ctx.waitUntil(xmlZamanla(env, BASE, URUNLER));
    ctx.waitUntil(onsiparisKontrol(env, BASE)); // ön sipariş: stok gelince kapat, bekleyenlere haber // tedarikçi XML stok/fiyat eşitleme // havale hatırlatma ve süresi geçen havaleyi iptal (Ayarlar › Otomasyonlar)
    ctx.waitUntil(pazarlamaZamanla(env, BASE)); // planlı e-posta/SMS kampanyaları, süren gönderimler, geri kazanım
    // Teslimattan sonra müşteriye özel kupon; siparişin devamı olarak her müşteriye gönderilir (işletme kararı, 30 Kasım 2026)
    ctx.waitUntil(kuponZamanla(env, async (o, k) => { const e = String((o.musteri && o.musteri.eposta) || '').toLowerCase(); if (!e) return;
      await epostaOlay(env, 'kupon', { eposta: e, ad: o.musteri.ad, no: o.no, kod: k.kod, oran: k.oran, son: k.son, yorum: yorumOdulAlmis(await cuzdan(env, e)) ? 0 : (await sadakatAyar(env)).yorum }); }));
    ctx.waitUntil(modaStokBildir(env, BASE).catch(() => 0)); // Moda: bedene göre gelince haber ver (özellik açıkken)
    if (ev.cron === '5 6 * * *') ctx.waitUntil(dusukStokKontrol(env, BASE, URUNLER));
    if (ev.cron === '5 6 * * *') ctx.waitUntil((async () => { try { const ub = await urunbulAyar(env, true); if (!ub || (ub.aktif !== false && ub.capraz && (ub.capraz.mod !== 'kural' || ub.capraz.cokSatan === 'otomatik'))) await urunbulVeriHesapla(env); } catch (e) {} })()); // günlük düşük stok uyarısı
    if (ev.cron === '5 6 * * *') ctx.waitUntil(stokTahminOzet(env, BASE, URUNLER)); // stok tahmini özeti (günlük/haftalık)
    if (ev.cron === '5 6 * * *') ctx.waitUntil(ekimHatirlatma(env, BASE)); // aylık ekim e-postası (günlük denetim)
    else ctx.waitUntil(blogYeniAcilan(env).then((L) => L.length ? indexNowBildir(env, [...L, 'https://tohumexpress.com/blog'], 'zamanlı blog yazısı') : null)); // saatlik: yayın anı gelen yazılar
  },
};

// Etkinlik geçmişi (Panel › Ayarlar › Etkinlik geçmişi): panelde ve API'de yapılan her değişiklik (kim, ne zaman, ne)
const ETK = [[/^\/collections/, 'Tahsilat', 'Özel tahsilat'], [/^\/products\/bulk|^\/products\/(stock|prices?)$/, 'Ürün', 'Toplu ürün güncellemesi'], [/^\/products\/([a-z0-9-]+)$/, 'Ürün'], [/^\/products$/, 'Ürün', 'Yeni ürün'], [/^\/orders\/(\d+)/, 'Sipariş'], [/^\/campaigns/, 'Kampanya'], [/^\/coupons|^\/campaign-coupons/, 'Kupon'],
  [/^\/cross-sell|^\/upsell|^\/offers/, 'Teklif'], [/^\/marketing|^\/popups|^\/segments/, 'Pazarlama'], [/^\/blog/, 'Blog'], [/^\/pages/, 'Sayfa'], [/^\/product-definitions|^\/personalizations|^\/catalog-links|^\/suppliers|^\/purchases|^\/stock-counts/, 'Tanımlama'],
  [/^\/gift-cards|^\/order-drafts|^\/order-tags/, 'Sipariş'], [/^\/reviews/, 'Yorum'], [/^\/keys|^\/webhooks/, 'API'], [/^\/apps/, 'Uygulama'], [/^\/redirects|^\/eposta|^\/sms|^\/pos|^\/kargonomi|^\/seo|^\/measurement|^\/automations|^\/loyalty|^\/settings/, 'Ayar'], [/^\/abandoned-carts/, 'Terk edilen sepet']];
// 301 yönlendirmeleri (Panel › Ayarlar › SEO ve yönlendirmeler): KV "yonlendir" { "/eski": "/yeni" }; 60 sn bellekte
let YON = null, YON_T = 0;
async function yonlendirmeler(env, taze) { if (!taze && YON && Date.now() - YON_T < 60e3) return YON; YON = (await env.SIPARIS.get('yonlendir', 'json')) || {}; YON_T = Date.now(); return YON; }
async function yonlendirmeApi(req, env, p, j) {
  if (p !== '/redirects') return null;
  if (req.method === 'GET') return j({ data: Object.entries(await yonlendirmeler(env, true)).map(([eski, yeni]) => ({ eski, yeni })) });
  if (req.method === 'PUT') { let v = {}; try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); }
    const L = Array.isArray(v.data) ? v.data.slice(0, 2000) : null; if (!L) return j({ hata: 'data dizisi gerekli' }, 422); const o = {};
    for (const x of L) { let e = String(x.eski || '').trim(), y = String(x.yeni || '').trim(); if (!e && !y) continue;
      try { if (/^https?:\/\//i.test(e)) e = new URL(e).pathname; } catch (er) {} e = '/' + decodeURIComponent(e).replace(/^\/+|\/+$/g, '');
      if (e === '/' || e.length > 300 || /^\/(api|yonetim)/.test(e)) return j({ hata: `“${e}” yönlendirilemez.` }, 422);
      if (!(y.startsWith('/') || /^https:\/\//.test(y)) || y.length > 400) return j({ hata: `“${e}” için yeni adres / ile ya da https:// ile başlamalı.` }, 422);
      if (y === e) return j({ hata: `“${e}” kendisine yönlendirilemez.` }, 422); o[e] = y; }
    for (const [e, y] of Object.entries(o)) if (o[y]) return j({ hata: `Zincir/döngü: ${e} → ${y} → ${o[y]}. Eski adresi doğrudan son adrese yönlendirin.` }, 422);
    await env.SIPARIS.put('yonlendir', JSON.stringify(o)); YON = o; YON_T = Date.now(); return j({ data: Object.entries(o).map(([eski, yeni]) => ({ eski, yeni })) }); }
  return j({ hata: 'yöntem' }, 405);
}
async function etkinlikYaz(env, kim, yontem, p, yanit) {
  try { let tur = 'Diğer', nesne = null; for (const [re, t, ad] of ETK) { const m = p.match(re); if (m) { tur = t; nesne = ad || (m[1] ? (t === 'Sipariş' ? '#' + m[1] : m[1]) : null); break; } }
    const L = (await env.SIPARIS.get('etkinlik', 'json')) || []; L.push({ t: new Date().toISOString(), kim: (kim && kim.ad) || 'Panel', y: yontem, p: p.slice(0, 160), tur, nesne, s: yanit.status });
    await env.SIPARIS.put('etkinlik', JSON.stringify(L.slice(-3000))); } catch (e) {}
}

// Paket dışı dosyalar (yayın betiği > paket_disi_ayir): F'de [tür, 3, '<KV paket anahtarı>'] işaretiyle durur. Tema demolarının
// sayfaları ve yönetim paneli ilk gerektiğinde KV'den bir kez okunur, F yerinde doldurulur (Worker örneği yaşadıkça bellekte).
// Neden: hepsi pakete gömülüyken Worker 28 MB'tı; her yeni örneğin açılışı 1–2 sn sürüyordu (menü görselleri, Ürün Bul geç yükleniyordu).
const PAKET = new Map();
function paketYukle(env, a) {
  let pr = PAKET.get(a);
  if (!pr) {
    pr = (async () => { const o = await env.SIPARIS.get(a, { type: 'json', cacheTtl: 86400 }); if (!o) throw new Error('paket yok: ' + a);
      for (const k in o) { const f = F[k]; if (f && f[1] === 3 && f[2] === a) { f[2] = o[k]; f[1] = 0; } } })();
    pr.catch(() => PAKET.delete(a)); PAKET.set(a, pr);
  }
  return pr;
}
const nsPaket = (ns) => { for (const k in F) if (k.startsWith('/~' + ns + '/') && F[k][1] === 3) return F[k][2]; return null; };
const TEMA_NS = ['matbaa', 'petshop', 'giyim', 'platform', 'market'];
async function paketHazirla(env, url) {
  if (!env.SIPARIS) return;
  const p = url.pathname, L = new Set(), m = p.match(/^\/(matbaa|petshop|giyim|platform|market)-demo(?:\/|$)/) || p.match(/^\/~([a-z]+)\//);
  if (m) L.add(m[1]);
  for (const q of ['tema-onizle', 'tema']) { const v = url.searchParams.get(q); if (v && /^[a-z]+$/.test(v)) L.add(v); }
  if (/\/(theme|themes)(\/|$)/.test(p)) TEMA_NS.forEach((n) => L.add(n)); // panel: tema düzenleyici ve tema havuzu
  try { const at = await aktifTema(env); if (at) L.add(at); } catch (e) {}
  const A = [...new Set([...L].map(nsPaket).filter(Boolean))];
  if (A.length) await Promise.all(A.map((a) => paketYukle(env, a).catch(() => 0)));
}

async function isle(req, env, ctx) {
  {
    if (typeof BLOG_STATIK !== 'undefined' && !globalThis.BLOG_STATIK) globalThis.BLOG_STATIK = BLOG_STATIK; // blog modülü yayındaki yazıları buradan okur
    if (!BASE.parca) BASE.parca = URUN_PARCA; // tek ürün API'si açıklama ve SEO alanlarını buradan okur
    const url = new URL(req.url), taslak = url.hostname.endsWith('workers.dev') || url.hostname === 'localhost';
    if (url.hostname === 'www.tohumexpress.com') return Response.redirect('https://tohumexpress.com' + url.pathname + url.search, 301);
    await paketHazirla(env, url); // tema demosu/aktif tema dosyaları KV'den (gerekirse)
    if (url.pathname === '/matbaa-demo' || url.pathname.startsWith('/matbaa-demo/')) { const dr = await demoYanit(req, env, url, F, { magaza: await magazaAyar(env) }); if (dr) return dr; } // GEÇİCİ: matbaa teması demosu
    if (url.pathname === '/petshop-demo' || url.pathname.startsWith('/petshop-demo/')) { const dr = await petshopDemoYanit(req, env, url, F, { magaza: await magazaAyar(env) }); if (dr) return dr; } // Pet Shop teması önizlemesi (noindex)
    if (url.pathname === '/giyim-demo' || url.pathname.startsWith('/giyim-demo/')) { const dr = await giyimDemoYanit(req, env, url, F, { magaza: await magazaAyar(env) }); if (dr) return dr; } // Giyim teması önizlemesi (noindex)
    if (url.pathname === '/platform-demo' || url.pathname.startsWith('/platform-demo/')) { const dr = await platformDemoYanit(req, env, url, F); if (dr) return dr; } // İş Makinesi Kiralama teması önizlemesi (noindex)
    if (url.pathname === '/market-demo' || url.pathname.startsWith('/market-demo/')) { const dr = await marketDemoYanit(req, env, url, F, { magaza: await magazaAyar(env), market: await marketAyar(env) }); if (dr) return dr; } // Market teması önizlemesi (noindex)
    let p = decodeURIComponent(url.pathname).replace(/\/+$/, '') || '/';
    if (req.method === 'GET' && url.searchParams.has('pz') && env.SIPARIS && !p.startsWith('/api/')) { const r = await pzTiklama(req, env, url); if (r) return r; } // pazarlama bağlantısı: kaynak çerezi
    if (p.startsWith('/gorsel/') && env.SIPARIS) { const g = await env.SIPARIS.getWithMetadata('gorsel:' + p.slice(8), 'arrayBuffer'); return g.value ? new Response(g.value, { headers: { 'Content-Type': (g.metadata && g.metadata.tur) || 'image/webp', 'Cache-Control': 'public, max-age=31536000, immutable' } }) : new Response('yok', { status: 404 }); }
    // Ürün görselleri ve videoları kendi alanımızda (/g/…): gorsel.js
    if (p.startsWith('/g/')) return gorselVer(req, env, ctx, p);
    if (p === '/api/gorsel') return gorselYukleApi(req, env);
    if (p === '/__tasima') return tasimaDisa(req, env, url); // sunucu taşıma: tek seferlik anahtarla DO verisi (tasima.js)
    if (p === '/kargonomi/webhook' && req.method === 'POST' && env.SIPARIS) return kargonomiWebhook(req, env, ctx);
    if (p === '/api/canli') { if (/[?&](tl|tema-onizle)=/.test(req.headers.get('referer') || '')) return new Response(null, { status: 204 }); return canliOlay(req, env); } // panel önizlemeleri canlı ziyaretçi sayılmaz
    if (p === '/api/stok-bildirim') return stokBildirim(req, env, json, BASE);
    if (p === '/api/iletisim') return iletisimKaydet(req, env, json, ctx);
    if (p === '/api/ts' && req.method === 'GET') return new Response(JSON.stringify({ sitekey: await tsSiteAnahtar(env) }), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } }); // müşteri formları: Turnstile site anahtarı (gizli anahtar hiç verilmez)
    if (p === '/te-ts.js') return new Response(TS_JS, { headers: { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'public, max-age=600' } });
    if (p === '/api/talep') { const V = (await aktifTema(env)) === 'platform' ? plVeri(F) : null; // Kiralama ve teklif uygulaması (kapalıyken 404): platform temasında makine listesi, diğer temalarda katalog ürünü
      return talepKaydet(req, env, json, ctx, { makineBul: async (s) => { if (V) return V.S[s] ? { ad: V.S[s].ad, kat: (V.KS[V.S[s].kat] || {}).ad || '' } : null; const u = urunDisa(s, BASE, await katalogOku(env)); return u && u.active ? { ad: u.name, kat: u.category || '' } : null; },
        grupBul: (s) => (V && V.KS[s] && V.KS[s].ad) || null }); }
    if (p === '/kiralama.js') return new Response(KIRALAMA_JS, { headers: { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'public, max-age=300' } });
    // Türkiye il/ilçe/mahalle listesi (ödeme sayfası): KV "adres:<plaka>" ve "adres:iller"
    { const am = p.match(/^\/adres\/(iller|\d{2})\.json$/); if (am && env.SIPARIS) { const v = await env.SIPARIS.get('adres:' + am[1]); return v ? new Response(v, { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=86400' } }) : json({ hata: 'yok' }, 404); } }
    // Bot taraması: sayfa ve site haritası istekleri (varlık dosyaları ve API hariç)
    if (req.method === 'GET' && !/^\/(api|tohumexpress-foto|urunbul|gorsel|adres|kargonomi)\//.test(p) && !/\.(png|webp|jpg|js|ico)$/.test(p)) botKaydet(env, ctx, req.headers.get('user-agent'), url.pathname + url.search, 200);
    if (p === '/sozlesme.js') return new Response(SOZLESME_JS, { headers: { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'public, max-age=600' } });
    if (p === '/gkat.json') return new Response(gkatJson(), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=86400' } }); // panel: Google ürün kategorisi seçici
    if (p === '/kur.js') return new Response(KUR_JS, { headers: { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'public, max-age=300' } });
    if (p === '/teklif-iste' || p === '/api/fiyat-teklifi' || p.startsWith('/fiyat-teklifi/') || p.startsWith('/api/fiyat-teklifi/')) { const r = await fiyatTeklifPublic(req, env, p, json, url, { urunAd: async (s) => { if (!s) return null; const u = urunDisa(s, BASE, await katalogOku(env)); return u ? u.name : null; }, sablon: () => F['/tohumexpress-hakkimizda.html'] && F['/tohumexpress-hakkimizda.html'][2], baskiTeklif: async () => { const b = await env.SIPARIS.get('app:baski', 'json'); return !!(b && b.aktif && !(b.ozellik && b.ozellik.teklif === false)); }, sektor: async () => { const t = (await aktifTema(env)) || yerelTema(F); return t === 'matbaa' ? 'matbaa' : t === 'pompa' ? 'pompa' : 'tohum'; } }); if (r) return r; } // Siparişler › Fiyat teklifleri
    if (p === '/baski.js' || p === '/teklif-iste' || p.startsWith('/api/baski/') || p.startsWith('/baski/')) { const r = await baskiPublic(req, env, p, json, url, BASE, () => katalogOku(env)); if (r) return r; }
    if (p.startsWith('/api/moda/')) { const r = await modaPublic(req, env, p, json, url, BASE, null); if (r) return r; }
    if (p === '/moda.js') return new Response(MODA_JS, { headers: { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'public, max-age=300' } });
    if (p === '/api/soru' || p === '/api/soru/benim' || p === '/api/uye/davet' || p === '/api/bayi' || p === '/api/bayi/basvuru') { const r = await uyg2Public(req, env, p, json, url, p === '/api/soru' && req.method === 'POST' ? urunAdlari(await katalogOku(env)) : null); if (r) return r; }
    if (p.startsWith('/api/uye/')) return uyeApi(req, env, p, json);
    if (p === '/api/yorumlar') return yorumlarApi(req, env, url, URUN_PARCA.YALL, URUN_PARCA.TYS || [], async (x) => URUNLER.has(x) || Object.hasOwn(BASE.urun, x) || Object.hasOwn(await katalogOku(env), x)); // ürün yorumları: süzme, sıralama, sayfalama, fotoğraf galerisi
    if (p === '/api/degerlendir') return degerlendirApi(req, env, json); // yorum e-postası: girişsiz, sırayla ürün değerlendirme
    if (p === '/api/yorum-foto') return yorumFotoApi(req, env, json); // yoruma fotoğraf (imzalı bağlantı ya da üye oturumu)
    if (p.startsWith('/yorum-foto/')) return yorumFotoVer(req, env, p); // onaylı yorumun fotoğrafı
    if (p.startsWith('/d/')) { const r = await degerlendirmeKisaAc(env, p); if (r) return r; } // değerlendirme SMS'indeki kısa bağlantı
    if (p === '/degerlendir') return new Response(DEG_HTML, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'Referrer-Policy': 'no-referrer' } });
    if (p === '/api/abone') return aboneApi(req, env, json);
    if (/^\/[a-f0-9]{32}\.txt$/.test(p)) { const ix = await indexNowAnahtarDosyasi(env, p); if (ix) return ix; }
    if (/^\/[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/.test(p)) { const dy = await dosyaYanit(env, p); if (dy) return dy; } // Ayarlar › Eklentiler › Dosyalar
    if (p === '/api/siparis') return siparisKaydet(req, env, BASE, json, ctx);
    if (p === '/api/sepet-iz') return sepetIzle(req, env, BASE, json);
    if (p === '/api/terk-ziyaret') return terkZiyaret(req, env, json);
    if (p === '/uygulama.js') return new Response(UYG2_JS, { headers: { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'public, max-age=300' } });
    if (p === '/canli.js' && req.method === 'GET') return canliDosya(env, url); // sayfaların ortak canlı fiyat/stok verisi (sürümlü, önbellekli)
    if (p === '/dijital.js') return new Response(DIJITAL_JS, { headers: { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'public, max-age=300' } });
    if (p.startsWith('/dijital/')) return dijitalIndir(env, p); // dijital ürün indirme (süre ve sayı kontrollü)
    if (p.startsWith('/api/dijital/')) { const r = await dijitalPublic(req, env, p, json); if (r) return r; }
    if (p === '/api/odeme-ayar') return odemeAyarPublic(env);
    if (p === '/api/adet-ilerleme') return adetIlerleme(req, env, BASE, json, birimFiyat);
    if (p === '/api/kart2' && req.method === 'GET') return kart2(env); // ürün kartı ikinci görsel
    if (p === '/api/aynigun' && req.method === 'POST') return aygApi(req, env, BASE, json); // aynı gün kargo: sepetteki ürünler uygun mu
    if (p === '/api/kampanya') return kampanyaOnizle(req, env, BASE, json, await uyeOturum(req, env), birimFiyat);
    if (p === '/api/teklif') return teklifIstek(req, env, BASE, json);
    if (p.startsWith('/api/popup')) { const r = await popupIstek(req, env, p, json); if (r) return r; }
    if (p.startsWith('/sepet/geri/') && env.SIPARIS) return sepetGeri(req, env, p);
    if (p === '/sepet/l') return sepetLinki(req, env);
    if (p === '/api/fav') return favIstek(req, env, BASE);
    if ((p.startsWith('/tahsil/') || p.startsWith('/ode/') || p.startsWith('/api/odeme/') || p === '/api/tahsilat/baslat' || p.startsWith('/odeme/donus/') || p.startsWith('/odeme/bildirim/') || p.startsWith('/odeme/3d/') || p.startsWith('/tahsilat/donus/') || p === '/odeme/sonuc' || p === '/tahsilat/sonuc') && env.SIPARIS) { const r = await odemeYeniIstek(req, env, p, json, ctx); if (r) return r; } // /odeme/sonuc, /tahsilat/sonuc: yalnız yeni sağlayıcı denemesi (s) ise yeni akışa yönlendirilir; Ziraat işleminde null // yeni sağlayıcı seçili değilse null → aşağıdaki Ziraat yolları aynen
    if ((p.startsWith('/tahsil/') || p === '/api/tahsilat/baslat' || p === '/tahsilat/sonuc') && env.SIPARIS) { const r = await tahsilatIstek(req, env, p, json); if (r) return r; } // Siparişler › Özel tahsilat
    if (p.startsWith('/ode/') && env.SIPARIS) { const r = await odemeLinkiSayfa(req, env, p); if (r) return r; } // panelden gönderilen ödeme linki
    if (p.startsWith('/api/oyun') && env.SIPARIS) return oyunIstek(req, env, p, json);
    if (p.startsWith('/ep/') && env.SIPARIS) { const r = await epostaIzIstek(req, env, p, ctx); if (r) return r; } // e-posta açılma pikseli ve tıklama yönlendirmesi
    if (p.startsWith('/tedarikci/') && env.SIPARIS) { const r = await tedarikciSayfa(req, env, p, (no, govde, ad) => siparisApi(new Request(url.origin + '/api/v1/orders/' + no, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(govde) }), env, '/orders/' + no, BASE, json, ctx, { ad })); if (r) return r; } // dropshipping: tedarikçinin sipariş sayfası
    if (p === '/api/sayac' && env.SIPARIS) return new Response(JSON.stringify({ data: await sayacListe(env), adet: await adetListe(env), adet_ayar: await adetAyar(env) }), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=60' } });
    if (p === '/urunbul/ak' || p === '/urunbul/ak/oy') return bilgeVekil(req, env, p, url); // Bilge Bey (bkz. bilge.js)
    if (p === '/urunbul/karisim.json' || p === '/urunbul/tarif') return karisimYanit(req, env, p, url, katalogOku, typeof KARISIM_FORMUL === 'undefined' ? null : KARISIM_FORMUL); // Kendi toprak karışımı sihirbazı (bkz. karisim.js; tablo yayın betiğinden)
    if (p === '/urunbul/ozel.js') return new Response(URUNBUL_OZEL_JS, { headers: { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'public, max-age=600' } });
    if (p === '/urunbul/onizleme') return new Response(urunbulOnizleme(url), { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' } });
    if (p === '/urunbul/onizleme/menu.json' || p === '/urunbul/onizleme/products.json') { const q = p.replace('/onizleme', ''); return urunbulYanit(env, q, F[q] && F[q][2], {}, { taslak: true, urunlerStr: F['/urunbul/products.json'] && F['/urunbul/products.json'][2] }); }
    if (p === '/sayac.js') return new Response(SAYAC_JS, { headers: { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'public, max-age=300' } });
    if (p === '/aynigun.js') return new Response(AYG_JS, { headers: { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'public, max-age=300' } });
    if (p === '/onsiparis.js') return new Response(ONSIPARIS_JS + '\n' + ONSIPARIS_SEPET_JS, { headers: { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'public, max-age=300' } });
    if (p === '/oyun.js') return new Response(OYUN_JS, { headers: { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'public, max-age=300' } });
    if (p === '/popup.js') return new Response(POPUP_JS, { headers: { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'public, max-age=300' } });
    if (p === '/teklif.js') return new Response(TEKLIF_JS, { headers: { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'public, max-age=300' } });
    if (p === '/api/indirim') return indirimOnizle(req, env, json, await uyeOturum(req, env));
    if (p.startsWith('/api/odeme/') || p === '/odeme/sonuc') { const r = await odemeIstek(req, env, p, json, ctx); if (r) return r; }
    if (p.startsWith('/api/v1/')) return api(req, env, p, ctx);
    const robots = (yol) => (taslak || GIZLI.has(yol) ? { 'X-Robots-Tag': 'noindex, nofollow' } : {});
    if (p === '/robots.txt') return new Response(taslak ? 'User-agent: *\nDisallow: /\n' : robotsMetni(), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    if (p === '/llms.txt') return new Response(magazaUygula(await katCevir(env, url, await llmsMetni(env)), await magazaAyar(env)), { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
    if (p === '/marka-yorumlari') { // marka sayfasının altındaki "Marka yorumları" bölümü: markanın tüm ürünlerine yapılmış değerlendirmeler
      const m = (url.searchParams.get('m') || '').trim().slice(0, 80), K = await katalogOku(env), L = [];
      const bil = (s) => { const k = Object.hasOwn(K, s) ? K[s] : null, b = Object.hasOwn(BASE.urun, s) ? BASE.urun[s] : null; return { ad: (k && k.ad) || (b && b[0]) || '', marka: (k && k.marka) || (b && b[1]) || '', gizli: !!(k && k.aktif === false) }; };
      const SY = {}; // sitede yazılıp onaylanan yorumlar (KV "yorum-urun:<slug>")
      if (m && env.SIPARIS) { let c; const ad = []; do { const r = await env.SIPARIS.list({ prefix: 'yorum-urun:', cursor: c }); ad.push(...r.keys.map((x) => x.name.slice(11))); c = r.list_complete ? null : r.cursor; } while (c);
        await Promise.all(ad.filter((s) => bil(s).marka === m).map(async (s) => { SY[s] = await urunYorumlari(env, s); })); }
      if (m && env.SIPARIS) await Promise.all((URUN_PARCA.TYS || []).filter((s) => bil(s).marka === m).map(async (s) => { SY[s] = [...(SY[s] || []), ...(((await env.SIPARIS.get('yorum-ty:' + s, { type: 'json', cacheTtl: 600 })) || []))]; }));
      if (m) for (const s of new Set([...Object.keys(URUN_PARCA.YALL || {}), ...Object.keys(SY)])) { const u = bil(s); if (u.marka === m && !u.gizli) for (const r of [...(SY[s] || []), ...((URUN_PARCA.YALL || {})[s] || [])]) if (r && r.y) L.push({ y: r.y, m: r.m || '', k: r.k || '', t: r.t || '', s, u: u.ad }); }
      L.sort((a, b) => String(b.t).localeCompare(String(a.t)));
      const ort = L.length ? Math.round(L.reduce((t, r) => t + r.y, 0) / L.length * 10) / 10 : 0;
      return new Response(JSON.stringify({ n: L.length, ort, yildiz: [5, 4, 3, 2, 1].map((y) => L.filter((r) => r.y === y).length), yorumlar: L.filter((r) => r.m.trim()).slice(0, 120) }), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=1800' } });
    }
    if (p === '/api/olcum/kimlik' && req.method === 'GET') { let L = []; try { L = JSON.parse(url.searchParams.get('k') || '[]'); } catch (e) {} // reklam ölçümü: sepet anahtarı → ürün akışı kimliği (Meta content_ids)
      L = (Array.isArray(L) ? L : []).slice(0, 60).map((x) => String(x).slice(0, 200));
      return new Response(JSON.stringify({ data: L.length ? akisKimlikleri(BASE, await katalogOku(env), L) : {} }), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=600', 'X-Robots-Tag': 'noindex' } }); }
    if (p === '/google-urunler.xml') return new Response(merchantAkisi(BASE, await katalogOku(env), URUNLER), { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=1800', 'X-Robots-Tag': 'noindex' } }); // Google Merchant Center akışı
    if (p === '/sitemap.xml') return new Response(await siteHaritasi(env), { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600', ...robots('') } });
    // Yönetim paneli: tohumexpress.com/yonetim (şifreli giriş)
    let panelAcik = false;
    if (p === '/yonetim' || p.startsWith('/yonetim/')) { const r = await adminIstek(req, env, p); if (r) return r; if (p === '/yonetim/dunya.js') return new Response(DUNYA_JS, { headers: { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'private, max-age=86400' } }); p = '/tohumexpress-panel.html'; panelAcik = true; } // dunya.js: Canlı takip › Dünya küresi (yalnız oturumla; panel küre açılınca yükler)
    // Eski kategori adresleri (/kategori?k=…, /tohumexpress-kategori.html?k=…, /kategori.html, ikas /search) tek adımda yeni adrese; k, alt, alt2, m dışındaki parametreler aynen
    if ((req.method === 'GET' || req.method === 'HEAD') && !panelAcik && /^\/(kategori|kategori\.html|tohumexpress-kategori|tohumexpress-kategori\.html|search)$/i.test(p) && (await katAcikMi(env, url))) {
      await katHazirla(env); const y = eskiHedef(url.search); if (y) return Response.redirect(url.origin + y, 301);
    }
    // Sepet/çekmecede seçenekli ürün bağlantısı /slug|seçenek biçiminde gelir: ürün sayfasının seçenekli adresine (/slug?s=seçenek)
    if ((req.method === 'GET' || req.method === 'HEAD') && p.includes('|')) { const [sl, ...vr] = p.slice(1).split('|'), v = vr.join('|'); if (/^[a-z0-9-]+$/.test(sl) && v && (Object.hasOwn(BASE.urun, sl) || URUNLER.has(sl))) return Response.redirect(url.origin + '/' + sl + '?s=' + encodeURIComponent(v), 301); }
    if (YONLENDIR[p]) { let y = encodeURI(YONLENDIR[p]); if (/kategori/.test(y) && (await katAcikMi(env, url))) { await katHazirla(env); y = adresCevir(y); } return Response.redirect(url.origin + yonHedef(y, url.search), 301); } // marka hedefleri (/kategori?m=…) doğrudan /marka/… adresine
    if (env.SIPARIS && !p.startsWith('/api/') && !p.startsWith('/yonetim')) { let y = (await yonlendirmeler(env))[decodeURIComponent(p).replace(/\/+$/, '') || '/']; if (y && !/^https:\/\//.test(y)) { y = encodeURI(y); if (/kategori/.test(y) && (await katAcikMi(env, url))) { await katHazirla(env); y = adresCevir(y); } } if (y) return Response.redirect(/^https:\/\//.test(y) ? y : url.origin + yonHedef(y, url.search), 301); } // panelden eklenen 301'ler
    // Eski .html adresleri uzantısız adrese kalıcı yönlenir (/tohumexpress-kategori.html?k=x → /kategori?k=x)
    const hm = p.match(/^\/tohumexpress-([a-z0-9-]+)\.html$/);
    if (hm && !panelAcik && req.method === 'GET') {
      const q = new URLSearchParams(url.search); let y;
      if (hm[1] === 'ana-sayfa') y = '/';
      else if (hm[1] === 'urun') { const u = q.get('u'); q.delete('u'); y = u ? '/' + u.split('|')[0] : '/'; }
      else if (hm[1] === 'blog') y = '/blog'; else if (hm[1].startsWith('blog-')) y = '/blog/' + hm[1].slice(5);
      else y = '/' + hm[1];
      const qs = q.toString(); return Response.redirect(url.origin + encodeURI(y) + (qs ? '?' + qs : ''), 301);
    }
    let bayiSayfa = null; // Uygulamalar › Bayi: /bayilik sayfası (uygulama ve sayfa özelliği açıkken), kurumsal sayfa tasarımıyla
    let sssSayfa = null; if (p === '/sorular' && env.SIPARIS) { sssSayfa = await sssAcik(env); if (sssSayfa) p = '/tohumexpress-hakkimizda.html'; }
    if ((p === '/bayilik' || p === '/bayi-basvuru') && env.SIPARIS) { bayiSayfa = await bayilikAcik(env); if (bayiSayfa && p === '/bayi-basvuru') return Response.redirect(url.origin + '/bayilik', 301); if (bayiSayfa) p = '/tohumexpress-hakkimizda.html'; }
    if (TEMIZ.has(p.slice(1))) p = '/tohumexpress-' + p.slice(1) + '.html';
    else if (p === '/makineler' || p === '/teklif-al') p = '/tohumexpress-' + p.slice(1) + '.html'; // İş Makinesi Kiralama teması (yalnız tema etkinken F['/~platform/…'] bulunur; yoksa 404)
    const bulunamadi = () => new Response(F['/tohumexpress-bulunamadi.html'] ? F['/tohumexpress-bulunamadi.html'][2] : 'Sayfa bulunamadı', { status: 404, headers: { 'X-Robots-Tag': 'noindex', 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=0, must-revalidate' } });
    // Canlı alan adında henüz açılmayan sayfalar (panel girişi ve üyelik kurulana kadar); test adresinde açık
    if (!taslak && !panelAcik && /eposta-/.test(p) && (await oturumVar(req, env))) panelAcik = true;
    // Eski örnek yorum sayfası: yorumlar artık Hesabım › Yorumlarım'dan yazılır
    if (/^\/tohumexpress-yorum-yap(\.html)?$/.test(p)) return Response.redirect(url.origin + '/hesabim#yorumlar', 302);
    // Hesabım: yalnız giriş yapmış üyeye; değilse giriş sayfasına
    if (/^\/tohumexpress-hesabim(\.html)?$/.test(p) && !(await uyeOturum(req, env))) return new Response(null, { status: 302, headers: { Location: url.origin + '/giris?don=/hesabim', 'Cache-Control': 'no-store' } });
    if (!taslak && !panelAcik && KAPALI.has(p.replace(/\.html$/, '') + '.html')) return p.startsWith('/tohumexpress-hesabim') ? Response.redirect(url.origin + '/giris', 302) : bulunamadi();
    let K = null, psYazi = null, gyYazi = false, mkYazi = null, plSlug = '';
    // Temiz kategori adresleri: /sebze-tohumlari/domates-tohumu → kategori sayfası (k ve alt yoldan; sayfa betiği window.KATQ ile okur)
    let katY = null;
    if ((req.method === 'GET' || req.method === 'HEAD') && !panelAcik && KAT_YOL_ACIK && /^\/[A-Za-z0-9-]+(\/[A-Za-z0-9-]+){0,2}$/.test(p)) {
      const s0 = p.split('/')[1].toLowerCase();
      if ((Object.values(KAT_SLUG).includes(s0) || s0 === 'marka' || p.toLowerCase() === ARA_YOL) && (await katAcikMi(env, url))) {
        await katHazirla(env); const c = yolCoz(p);
        if (c && c.yok) return bulunamadi();
        if (c && c.yonlen) return Response.redirect(url.origin + c.yonlen + url.search, 301);
        if (c && c.kanon !== url.pathname) return Response.redirect(url.origin + c.kanon + url.search, 301); // büyük harf, sondaki eğik çizgi
        if (c && c.ara && !(url.searchParams.get('q') || '').trim()) { const r = sorguKalan(url.search, ['q', 'k', 'alt', 'alt2', 'm']); return Response.redirect(url.origin + '/' + KAT_SLUG.toprak + (r ? '?' + r : ''), 301); }
        if (c && c.k) { const G = await katGizli(env); if (G && G.bosMu(c.k, c.alt2 ? ALT3_UST : c.alt, c.alt2)) return new Response(null, { status: 302, headers: { Location: url.origin + ustAdres(G, c.k, c.alt2 ? ALT3_UST : c.alt, c.alt2) + url.search, 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } }); } // boş kategori: üst kategoriye (ürün gelince sayfa yeniden açılır)
        if (c) {
          for (const x of ['k', 'alt', 'alt2', 'm', ...(c.ara ? [] : ['q'])]) url.searchParams.delete(x);
          const Q = c.k ? { k: c.k, ...(c.alt ? { alt: c.alt } : {}), ...(c.alt2 ? { alt2: c.alt2 } : {}) } : c.m ? { m: c.m } : {};
          for (const [a, b] of Object.entries(Q)) url.searchParams.set(a, b);
          katY = { ...c, q: new URLSearchParams(Q).toString() }; p = '/tohumexpress-kategori.html';
        }
      }
    }
    if (p === '/blog') p = '/tohumexpress-blog.html';
    else if (p.startsWith('/blog/')) {
      const bs = p.slice(6); if (bs === 'sablon') return bulunamadi();
      const by = await blogYazi(env, bs); // panelden yazılan/düzenlenen yazı
      if (by === null) return bulunamadi();
      const bns = by && (F['/~petshop/tohumexpress-blog-sablon.html'] || F['/~giyim/tohumexpress-blog-sablon.html']) ? (await havuzSec(env, url, '/tohumexpress-blog-sablon.html', F, { oturum: () => oturumVar(req, env) })).ns : null;
      if (by && F['/~petshop/tohumexpress-blog-sablon.html'] && bns === 'petshop') psYazi = by; // Pet Shop teması: kendi yazı şablonu (aşağıda, tema katmanlarıyla)
      else if (by && F['/~giyim/tohumexpress-blog-sablon.html'] && bns === 'giyim') { psYazi = by; gyYazi = true; } // Giyim teması: stil rehberi yazı şablonu
      else if (by && F['/~market/tohumexpress-blog-sablon.html'] && (await havuzSec(env, url, '/tohumexpress-blog-sablon.html', F, { oturum: () => oturumVar(req, env) })).ns === 'market') mkYazi = by; // Market teması: tarif şablonu
      else if (by && F['/tohumexpress-blog-sablon.html']) return new Response(await (async () => { const t = await katCevir(env, url, blogSayfa(F['/tohumexpress-blog-sablon.html'][2], by), true), G = await katGizli(env); return G ? gizliBaglantilariCikar(t, G) : t; })(), { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=0, must-revalidate' } });
      p = psYazi || mkYazi ? '/tohumexpress-blog-sablon.html' : '/tohumexpress-blog-' + bs + '.html';
    }
    if (p === '/') p = '/tohumexpress-ana-sayfa.html';
    else if (p === '/favicon.ico') p = '/tohumexpress-foto/favicon-32.png';
    else if (URUNLER.has(p.slice(1))) p = '/tohumexpress-urun.html';
    else if (plMakineVar(F, p.slice(1))) { plSlug = p.slice(1); p = '/tohumexpress-makine.html'; } // İş Makinesi Kiralama teması: makine sayfası
    else if (/^\/[a-z0-9-]{3,}$/.test(p) && !F[p + '.html']) { K = await katalogOku(env); if (K[p.slice(1)] && K[p.slice(1)].yeni && K[p.slice(1)].aktif !== false) p = '/tohumexpress-urun.html'; }
    if (!F[p] && F[p + '.html']) p = p + '.html';
    const TS = env.SIPARIS && /\.html$/.test(p) && !/panel|eposta-/.test(p) ? await havuzSec(env, url, p, F, { oturum: () => oturumVar(req, env) }) : null; // Ayarlar › Temalar: aktif tema / önizleme
    const f = (TS && TS.f) || F[p];
    if (f && f[1] === 3 && env.SIPARIS) { try { await paketYukle(env, f[2]); } catch (e) { return new Response('Sayfa şu an yüklenemedi, lütfen yenileyin.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Retry-After': '5', 'Cache-Control': 'no-store' } }); } } // paket dışı sayfa (panel, tema): ilk istekte KV'den
    const foto = p.startsWith('/tohumexpress-foto/') || /^\/tv-[a-f0-9]{12}\.js$/.test(p); // ortak veri dosyası adı içeriğe göre değişir: uzun önbellek
    const h = { ...robots(p), 'Cache-Control': foto ? 'public, max-age=2592000, immutable' : p.startsWith('/urunbul/') ? 'public, max-age=600' : panelAcik ? 'no-store' : 'public, max-age=0, must-revalidate', ...(panelAcik ? { 'X-Robots-Tag': 'noindex, nofollow', 'X-Frame-Options': 'DENY' } : {}) };
    if (!f && foto && env.ASSETS && req.method === 'GET') { const r = await env.ASSETS.fetch(new Request(url.origin + p)); if (r.ok) return new Response(r.body, { headers: { ...h, 'Content-Type': r.headers.get('Content-Type') || 'application/octet-stream' } }); } // F'de olmayan görsel: Static Assets'te varsa oradan
    if (!f || p === '/tohumexpress-bulunamadi.html') return bulunamadi();
    if (p === '/urunbul/menu.json' || p === '/urunbul/products.json') {
      // Hız: products.json (~500 KB) her istekte ayar + canlı stok + dönüştürme ile 1–1,7 sn'de üretiliyordu; Ürün Bul menüsü
      // ve Bilge Bey (hasturk-arama) bunu bekliyordu. Üretilen yanıt 2 dakika bellekte ve kenar önbelleğinde tutulur
      // (panelde değişen ayar/fiyat/stok en geç 2 dakikada yansır).
      // Tükenen ürünler (canlı stok) Ürün Bul'da gösterilmez: products.json'dan ve menu.json önerilerinden çıkar (urunbulStoktakiler).
      const ok = p + '|' + url.search, oh = UB_HIZ.get(ok);
      if (oh && Date.now() - oh.t < 120000) return new Response(oh.s, { headers: oh.h });
      const ck = new Request('https://tohumexpress.com/__ub' + p + url.search);
      try { const cr = await caches.default.match(ck); if (cr) { const cs = await cr.text(), chh = Object.fromEntries(cr.headers); UB_HIZ.set(ok, { t: Date.now(), s: cs, h: chh }); return new Response(cs, { headers: chh }); } } catch (e) {}
      const ur0 = await (async () => { let CM = null; const UBs = F['/urunbul/products.json'] && F['/urunbul/products.json'][2]; if (UBs && env.SIPARIS) { try { CM = await urunbulCanliHarita(env, UBs, () => katalogOku(env), (sl, K) => urunDisa(sl, BASE, K)); } catch (e) {} } const ur = await urunbulYanit(env, p, f[2], h, { urunlerStr: F['/urunbul/products.json'] && F['/urunbul/products.json'][2], canli: CM ? (sl) => CM[sl] || null : null }); if (!(await katAcikMi(env, url))) return ur; const G = await katGizli(env), us0 = await katCevir(env, url, await ur.text()); return new Response(G ? urunbulSuz(us0, G) : us0, ur); })(); // boş kategoriler Ürün Bul menüsünde de yok
      if (!ur0.ok) return ur0;
      const us = await ur0.text(), uh = Object.fromEntries(ur0.headers);
      if (UB_HIZ.size > 10) UB_HIZ.clear(); UB_HIZ.set(ok, { t: Date.now(), s: us, h: uh });
      try { ctx.waitUntil(caches.default.put(ck, new Response(us, { headers: { ...uh, 'Cache-Control': 'public, max-age=120' } }))); } catch (e) {}
      return new Response(us, { headers: uh });
    }
    if (f[1] === 2) { // tema demosu görseli: içerik sitenin KV'sinde ('tema-gorsel:<sha>', yayın betiği yazar); başlıklar F'deki görsellerle aynı
      const b = env.SIPARIS ? await env.SIPARIS.get('tema-gorsel:' + f[2], { type: 'arrayBuffer', cacheTtl: 86400 }) : null;
      return b ? new Response(b, { headers: { ...h, 'Content-Type': f[0] } }) : bulunamadi();
    }
    if (f[1]) return new Response(bin(f[2]), { headers: { ...h, 'Content-Type': f[0] } });
    let govde = f[2];
    if (TS && TS.ns === 'platform' && TS.f) govde = plSayfa(govde, F, { sayfa: p.replace(/^\/tohumexpress-|\.html$/g, ''), slug: plSlug, k: url.searchParams.get('k') || '', makine: url.searchParams.get('makine') || '' }); // İş Makinesi Kiralama teması
    if (p === '/tohumexpress-blog.html' && TS && TS.ns === 'petshop' && TS.f) govde = psBlogListe(govde, await psBlogKv(env), { origin: url.origin }); // Pet Shop teması: dergi düzeni
    else if (p === '/tohumexpress-blog.html' && TS && TS.ns === 'giyim' && TS.f) govde = gyBlogListe(govde, await psBlogKv(env)); // Giyim teması: stil rehberi listesi
    else if (p === '/tohumexpress-blog.html' && TS && TS.ns === 'market' && TS.f) govde = mkBlogListe(govde, await mkBlogKv(env), { origin: url.origin }); // Market teması: tarifler
    else if (p === '/tohumexpress-blog.html') govde = await blogListe(env, govde);
    if (psYazi) govde = gyYazi ? gyBlogSayfa(govde, psYazi, { ilgili: await psBlogKv(env, 24) }) : psBlogSayfa(govde, psYazi, { origin: url.origin, ilgili: await psBlogKv(env, 24) });
    if (mkYazi) govde = mkBlogSayfa(govde, mkYazi, { origin: url.origin, ilgili: await mkBlogKv(env, 12) });
    if (p === '/tohumexpress-ana-sayfa.html' && TS && TS.ns === 'giyim' && TS.f) govde = gyStil(govde, await psBlogKv(env, 3)); // Giyim teması: ana sayfada stil rehberi kartları (yazı yoksa bölüm gizli)
    if (p === '/tohumexpress-ana-sayfa.html') { const dg = await dogrulamaEtiketleri(env); if (dg) govde = govde.replace('</head>', dg + '\n</head>'); }
    if (env.SIPARIS && /\.html$/.test(p) && !/panel|eposta-/.test(p)) { const onz = TS ? TS.onizle : false; govde = await temaUygula(env, p, govde, { onizle: onz, BASE, url, ns: TS && TS.ns }); if (onz) h['Cache-Control'] = 'no-store'; if (TS && TS.ns) { govde = markaDoldur(govde, url, await magazaAyar(env)); govde = await renkUygula(env, TS.ns, govde, { onizle: onz, url }); if (TS.ns === 'market') govde = marketAyarEkle(govde, await marketAyar(env), await magazaAyar(env)); } } // Ayarlar › Tema (ana, kategori, ürün, site geneli)
    if (/\.html$/.test(p) && !/panel/.test(p)) govde = govde.replace('</head>', '<script src="/sozlesme.js" defer></script>\n</head>'); // sözleşmeler açılır pencerede
    // Site adı: Google arama sonucunda başlığın sonuna kendi tahminini (ör. "Ata Tohumları") eklemesin diye açık site adı
    if (/\.html$/.test(p) && !/panel|eposta-/.test(p) && !/og:site_name/.test(govde)) govde = govde.replace('</head>', '<meta property="og:site_name" content="Tohum Express">\n</head>');
    if (p === '/tohumexpress-ana-sayfa.html' && !/"WebSite"/.test(govde)) govde = govde.replace('</head>', '<script type="application/ld+json">' + JSON.stringify({ '@context': 'https://schema.org', '@type': 'WebSite', name: 'Tohum Express', alternateName: ['TohumExpress', 'tohumexpress.com'], url: 'https://tohumexpress.com/' }) + '</script>\n</head>');
    if (env.SIPARIS) { const ua = await urunAyarKatman(env, p); if (ua) govde = govde.replace('</head>', ua + '\n</head>'); } // Ayarlar › Ürün ve stok
    if (env.SIPARIS && /\.html$/.test(p)) { const ek = await scriptKatman(env, p); if (ek.head) govde = govde.replace('</head>', ek.head + '\n</head>'); if (ek.body) govde = govde.replace('</body>', ek.body + '\n</body>'); } // Ayarlar › Eklentiler › Scriptler
    // Kurumsal sayfalar: panelden düzenlenen içerik (KV "sayfa:<ad>") varsa o gösterilir
    { const ka = p.match(/^\/tohumexpress-([a-z-]+)\.html$/); if (ka && KURUM.includes(ka[1]) && env.SIPARIS) { const kv = await env.SIPARIS.get('sayfa:' + ka[1]); if (kv) govde = govde.replace(/<!--SAYFA-->[\s\S]*?<!--\/SAYFA-->/, () => '<!--SAYFA-->' + kv + '<!--/SAYFA-->'); } }
    if (sssSayfa) { const kc = (x) => String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
      govde = govde.replace(/<!--SAYFA-->[\s\S]*?<!--\/SAYFA-->/, '<!--SAYFA-->' + (await sssIcerik(env, sssSayfa)) + '<!--/SAYFA-->').replace(/<title>[^<]*<\/title>/, '<title>' + kc(baslikEk(sssSayfa.sss.baslik)) + '</title>').replace(/<meta name="description" content="[^"]*">/, '<meta name="description" content="' + kc(String(sssSayfa.sss.giris || '').slice(0, 155)) + '">').replace(/<link rel="canonical" href="[^"]*">/, '<link rel="canonical" href="https://tohumexpress.com/sorular">'); }
    if (bayiSayfa) { const kc = (x) => String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
      govde = govde.replace(/<!--SAYFA-->[\s\S]*?<!--\/SAYFA-->/, '<!--SAYFA-->' + bayilikIcerik(bayiSayfa) + '<!--/SAYFA-->').replace(/<title>[^<]*<\/title>/, '<title>' + kc(baslikEk(bayiSayfa.sayfa.baslik)) + '</title>').replace(/<meta name="description" content="[^"]*">/, '<meta name="description" content="' + kc(String(bayiSayfa.sayfa.giris || '').slice(0, 155)) + '">').replace(/<link rel="canonical" href="[^"]*">/, '<link rel="canonical" href="https://tohumexpress.com/bayilik">'); }
    // Kategori sayfası: altta SEO bilgi metni ve SSS (sunucuda, arama motorları ilk HTML'de görür)
    if (p === '/tohumexpress-kategori.html' && typeof KAT_METIN !== 'undefined') {
      const kk = url.searchParams.get('m') || url.searchParams.get('q') ? '' : url.searchParams.get('k') || 'toprak', altAd = url.searchParams.get('alt') || '';
      if (p === '/tohumexpress-kategori.html' && url.searchParams.get('q')) govde = govde.replace('</head>', '<meta name="robots" content="noindex, follow">\n</head>'); // arama sonuç sayfaları dizine alınmaz
      const AM = typeof ALT_METIN === 'undefined' ? {} : ALT_METIN, am = kk && altAd && Object.hasOwn(AM, kk + '|' + altAd) ? AM[kk + '|' + altAd] : null;
      const a2q = kk === 'toprak' && !am ? url.searchParams.get('alt2') : null, a2m = a2q && Object.hasOwn(ALT3, a2q) && Object.hasOwn(ALT3_METIN, a2q) ? ALT3_METIN[a2q] : null; // üçüncü seviye kategori yazısı
      // Marka sayfası (/marka/<slug>): kendi başlığı, açıklaması, H1, girişi, bilgi metni ve SSS (veri/tohumexpress/marka-seo.json)
      const mq = url.searchParams.get('q') ? '' : (url.searchParams.get('m') || '').trim(), MSD = typeof MARKA_SEO === 'undefined' ? {} : MARKA_SEO;
      const ms = mq ? Object.values(MSD).find((x) => x && x.ad === mq) || null : null;
      const km = am || a2m || ms || (kk && Object.hasOwn(AM, kk + '|') ? AM[kk + '|'] : KAT_METIN[kk]);
      if (mq) {
        const e3 = (x) => String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
        const M3 = ms || { metab: mq + ' Ürünleri', meta: mq + ' markasının Tohum Express\'teki ürünleri: ürün çeşitleri, boy seçenekleri ve kullanım bilgisi.', h1: mq, giris: mq + ' markasının Tohum Express\'teki ürünleri.' };
        if (mq === '—') govde = govde.replace('</head>', '<meta name="robots" content="noindex, follow">\n</head>'); // markasız ürünler sayfası dizine alınmaz
        govde = govde.replace(/<title>[^<]*<\/title>/, '<title>' + e3(baslikEk(M3.metab)) + '</title>').replace(/<meta name="description" content="[^"]*">/, '<meta name="description" content="' + e3(M3.meta) + '">').replace(/<h1 id="kH">[^<]*<\/h1>/, '<h1 id="kH">' + e3(M3.h1) + '</h1>').replace(/<p id="kP">[^<]*<\/p>/, '<p id="kP">' + e3(M3.giris) + '</p>');
        govde = govde.replace('</body>', '<script>window.ALT_SAYFA=' + JSON.stringify({ h1: M3.h1, giris: M3.giris, baslik: baslikEk(M3.metab), meta: M3.meta }).replace(/</g, '\\u003c') + ';(function(){var A=window.ALT_SAYFA,u=function(){var h=document.getElementById("kH"),p=document.getElementById("kP");if(h)h.textContent=A.h1;if(p)p.textContent=A.giris;document.title=A.baslik;var m=document.querySelector("meta[name=description]");if(m)m.setAttribute("content",A.meta);};if(document.readyState!=="loading")setTimeout(u,0);else addEventListener("DOMContentLoaded",function(){setTimeout(u,0);});})();</script>\n</body>');
      }
      if (kk && KAT_METIN[kk]) { // kanonik adres: kategori (ve metni olan alt kategori); filtre/sayfa parametreleri hariç
        const kan = 'https://tohumexpress.com/kategori?k=' + encodeURIComponent(kk) + (am ? '&alt=' + encodeURIComponent(altAd) : '');
        govde = govde.replace('</head>', '<link rel="canonical" href="' + kan.replace(/&/g, '&amp;') + '">\n</head>');
      }
      if (!am && kk && typeof KAT_SEO !== 'undefined' && KAT_SEO[kk]) { // ana kategori: kendi başlığı ve açıklaması
        const e1 = (x) => String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
        govde = govde.replace(/<title>[^<]*<\/title>/, '<title>' + e1(baslikEk(KAT_SEO[kk][0])) + '</title>');
        if (KAT_SEO[kk][1]) govde = govde.replace(/<meta name="description" content="[^"]*">/, '<meta name="description" content="' + e1(KAT_SEO[kk][1]) + '">');
      }
      if (!am && kk && typeof KAT_SEO !== 'undefined' && KAT_SEO[kk] && !url.searchParams.get('alt2')) { // istemci betiği başlığı kısaltmasın (sunucudaki SEO başlığı ve açıklaması kalsın)
        govde = govde.replace('</body>', '<script>(function(){var T=' + JSON.stringify(baslikEk(KAT_SEO[kk][0])).replace(/</g, '\\u003c') + ',u=function(){document.title=T};if(document.readyState!=="loading")setTimeout(u,0);else addEventListener("DOMContentLoaded",function(){setTimeout(u,0)});})();</script>\n</body>');
      }
      if (kk && !mq) { // "Alt kategori" filtre kutusu: işaretlenince alt kategorinin kendi sayfasına gider (kendi başlığı, açıklaması ve metni olan sayfa); kaldırılınca ana kategoriye döner
        const G = await katGizli(env, K), ay = {}; for (const a of altAdlari(kk)) { const y = katYolu(kk, a); if (y && y !== '/' + KAT_SLUG[kk] && !(G && G.bosMu(kk, a))) ay[a] = y; }
        if (Object.keys(ay).length) govde = govde.replace('</body>', '<script>(function(){var Y=' + JSON.stringify(ay).replace(/</g, '\\u003c') + ',ANA=' + JSON.stringify('/' + KAT_SLUG[kk]) + ',CUR=' + JSON.stringify(am ? altAd : '').replace(/</g, '\\u003c') + ';document.addEventListener("change",function(e){var t=e.target;if(!t||!t.matches||!t.matches("input[data-k=alt],input[data-gk=alt]"))return;var v=t.value,h=t.checked?Y[v]:(v===CUR?ANA:null);if(!h||h===location.pathname)return;e.stopImmediatePropagation();location.href=h},true);})();</script>\n</body>');
      }
      if (am) { // alt kategori sayfası: başlık, açıklama, H1 ve giriş sunucuda
        const e0 = (x) => String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
        govde = govde.replace(/<title>[^<]*<\/title>/, '<title>' + e0(baslikEk(am.metab)) + '</title>').replace(/<meta name="description" content="[^"]*">/, '<meta name="description" content="' + e0(am.meta) + '">').replace(/<h1 id="kH">[^<]*<\/h1>/, '<h1 id="kH">' + e0(am.h1) + '</h1>');
        govde = govde.replace('</body>', '<script>window.ALT_SAYFA=' + JSON.stringify({ h1: am.h1, giris: am.giris, baslik: baslikEk(am.metab), meta: am.meta }).replace(/</g, '\\u003c') + ';(function(){var A=window.ALT_SAYFA,u=function(){var h=document.getElementById("kH"),p=document.getElementById("kP");if(h)h.textContent=A.h1;if(p)p.textContent=A.giris;document.title=A.baslik;var m=document.querySelector("meta[name=description]");if(m)m.setAttribute("content",A.meta);};if(document.readyState!=="loading")setTimeout(u,0);else addEventListener("DOMContentLoaded",function(){setTimeout(u,0);});})();</script>\n</body>');
      }
      if (km) {
        const e = (x) => String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
        const sss = (km.sss || []).map((x) => `<details><summary>${e(x.soru)}</summary><p>${e(x.cevap)}</p></details>`).join('');
        govde = govde.replace('<!--KAT_METIN-->', `<div class="km"><h2>${e(km.baslik)}</h2>${km.html}</div>${sss ? `<aside class="sss"><h2>Sık sorulanlar</h2>${sss}</aside>` : ''}`);
        if (km.sss && km.sss.length) govde = govde.replace('</head>', '<script type="application/ld+json">' + JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: km.sss.map((x) => ({ '@type': 'Question', name: x.soru, acceptedAnswer: { '@type': 'Answer', text: x.cevap } })) }).replace(/</g, '\\u003c') + '</script></head>');
      }
      // Üst başlık sayfasında alt kategorilere bağlantı (gezinme, arama motorları ve yapay zekâ için iç bağlantı)
      if (am && kk === 'toprak' && altAd === ALT3_UST) govde = govde.replace(/(<p id="kP">[^<]*<\/p>)/, '$1<nav class="alt3n" aria-label="Alt kategoriler">' + Object.keys(ALT3).map((a) => '<a href="/kategori?k=toprak&amp;alt2=' + encodeURIComponent(a) + '">' + a + ' <small>' + ALT3[a].length + '</small></a>').join('') + '</nav><style>.alt3n{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0 4px}.alt3n a{display:inline-flex;align-items:center;gap:6px;padding:8px 14px;border:1.5px solid var(--line);border-radius:999px;background:#fff;color:var(--ink);font-weight:600;font-size:14px}.alt3n a:hover{border-color:var(--g);color:var(--g)}.alt3n small{color:var(--muted);font-weight:500}</style>');
      // Üçüncü seviye (Topraklar › Toprak Düzenleyiciler ve Katkı Maddeleri › Torf …): /kategori?k=toprak&alt2=Torf
      const a2 = kk === 'toprak' && !am ? url.searchParams.get('alt2') : null;
      if (a2 && Object.hasOwn(ALT3, a2)) {
        const e2 = (x) => String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
        const U2 = {}; for (const x of ALT3[a2]) U2[x] = 1;
        const kan2 = 'https://tohumexpress.com/kategori?k=toprak&alt2=' + encodeURIComponent(a2);
        const M2 = Object.hasOwn(ALT3_METIN, a2) ? ALT3_METIN[a2] : {};
        const bas2 = M2.metab || (a2 + ': ' + ALT3_UST), ac2 = M2.meta || (a2 + ' ürünleri: ambalaj seçenekleri, fiyat ve kullanım bilgisi.');
        const gir2 = M2.giris || (ALT3_UST + ' içinde ' + a2.toLocaleLowerCase('tr') + ' ürünleri.');
        govde = govde.replace(/<link rel="canonical"[^>]*>/, '<link rel="canonical" href="' + e2(kan2) + '">')
          .replace(/<title>[^<]*<\/title>/, '<title>' + e2(baslikEk(bas2)) + '</title>').replace(/<meta name="description" content="[^"]*">/, '<meta name="description" content="' + e2(ac2) + '">')
          .replace('</head>', '<script>window.ALT2_U=' + JSON.stringify(U2) + ';</script>\n</head>')
          .replace('</body>', '<script>(function(){var A=' + JSON.stringify({ h1: M2.h1 || a2, giris: gir2, baslik: baslikEk(bas2), meta: ac2, ust: ALT3_UST, ustU: '/kategori?k=toprak&alt=' + encodeURIComponent(ALT3_UST) }).replace(/</g, '\\u003c') + ',u=function(){var h=document.getElementById("kH"),p=document.getElementById("kP"),c=document.getElementById("kC");if(h)h.textContent=A.h1;if(p)p.textContent=A.giris;if(c)c.textContent=A.h1;document.title=A.baslik;var m=document.querySelector("meta[name=description]");if(m)m.setAttribute("content",A.meta);};if(document.readyState!=="loading")setTimeout(u,0);else addEventListener("DOMContentLoaded",function(){setTimeout(u,0);});})();</script>\n</body>');
        try { K = K || (await katalogOku(env)); govde = kategoriSayfasi(govde, { kk, altAd: a2, ustAlt: ALT3_UST, BASE, K, ubStr: F['/urunbul/products.json'] && F['/urunbul/products.json'][2], h1: M2.h1 || a2, giris: gir2, liste: ALT3[a2] }); } catch (e) {}
      } else
      // Sunucuda kategori başlığı, girişi, ilk 20 ürün ve ItemList/BreadcrumbList (filtre/arama sayfaları hariç)
      if (kk) { try { K = K || (await katalogOku(env)); govde = kategoriSayfasi(govde, { kk, altAd: am ? altAd : '', BASE, K, ubStr: F['/urunbul/products.json'] && F['/urunbul/products.json'][2], h1: am ? null : undefined, giris: am ? am.giris : (typeof KAT_SEO !== 'undefined' && KAT_SEO[kk] && KAT_SEO[kk][1]) || null }); } catch (e) {} }
    }
    // Oturum açık panel: gerçek siparişler (en yeni 500) sayfaya eklenir; örnek veri yok
    if (panelAcik && p === '/tohumexpress-panel.html' && env.SIPARIS) {
      const ad = []; let c; do { const r = await env.SIPARIS.list({ prefix: 'siparis:', cursor: c }); ad.push(...r.keys.map((k) => k.name)); c = r.list_complete ? null : r.cursor; } while (c);
      ad.sort((a, b) => +b.split(':')[1] - +a.split(':')[1]);
      const L = (await Promise.all(ad.slice(0, 500).map((k) => env.SIPARIS.get(k, 'json')))).filter(Boolean).filter((o) => !odenmemisKart(o)).map(siparisDisa); // ödenmemiş kart siparişi sipariş değildir: Terk edilen sepetler'de
      govde = govde.replace('<head>', '<head>\n<script>window.GERCEK = ' + JSON.stringify({ siparisler: L }).replace(/</g, '\\u003c') + ';</script>');
    }
    // Güncel stok, fiyat ve yeni ürünler sayfaya eklenir
    if ((CANLI_SAYFA.has(p) && !(TS && TS.ns === 'platform')) || psYazi || mkYazi) { K = K || (await katalogOku(env)); const acik = p === '/tohumexpress-urun.html' ? String(url.searchParams.get('u') || decodeURIComponent(url.pathname).slice(1)).split('|')[0] : null; const CK = canliKatman(K, BASE, acik, acik ? { ...(await tanimOku(env)), kisisel: await kisiselSetler(env) } : null); await onsiparisKatman(env, CK, K, BASE); const CB = acik ? canliKatman(K, BASE, null, null) : CK; if (acik) await onsiparisKatman(env, CB, K, BASE); if (acik && TS && TS.ns === 'giyim' && CK[acik]) govde = gyUrunSunucu(govde, CK[acik], acik, { kok: url.origin, esik: (await magazaAyar(env)).esik }); govde = govde.replace('<head>', '<head>\n' + (await canliDis(CB)) + (acik && CK[acik] ? '<script>window.CANLI[' + JSON.stringify(acik) + ']=' + JSON.stringify(CK[acik]).replace(/</g, '\\u003c') + ';</script>' : '') + (/panel/.test(p) ? '' : ON_GETIR) + anaGorselOnyukle(K, acik) + '<script src="/popup.js" defer></script>' + (p === '/tohumexpress-odeme.html' ? await odemeKatman(env) : '') + (Object.keys(await dijitalListe(env)).length && !/panel/.test(p) ? '<script src="/dijital.js" defer></script>' : '') + '<script>addEventListener("load",function(){try{var s=localStorage.getItem("teTerk");if(!s||/^\\/(odeme|yonetim)/.test(location.pathname))return;fetch("/api/terk-ziyaret",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({s:s,y:location.pathname+location.search,b:document.title}),keepalive:true}).then(function(r){return r.json()}).then(function(d){if(d&&d.bitti)localStorage.removeItem("teTerk")})["catch"](function(){})}catch(e){}})</script>' + (await baskiKatman(env, p, acik, { BASE, K })) + (p === '/tohumexpress-urun.html' ? await kurKatman(env, BASE, acik) : '') + (p === '/tohumexpress-urun.html' ? await aygKatman(env, BASE, K, acik) : p === '/tohumexpress-sepet.html' ? '<script src="/aynigun.js" defer></script>' : '') + (Object.values(CK).some((x) => x && x.on) ? '<script src="/onsiparis.js" defer></script>' : '') + (!/panel/.test(p) && ((await sayacListe(env)).length || (await adetListe(env)).length) ? '<script src="/sayac.js" defer></script>' : '') + (!/panel/.test(p) && Object.entries(await uyg2Durum(env)).some(([k, v]) => v && k !== 'adet') ? '<script src="/uygulama.js" defer></script>' : '') + (!/panel/.test(p) && (await modaAyar(env)).aktif ? '<script src="/moda.js" defer></script>' : '') + (p === '/tohumexpress-urun.html' && !(TS && TS.ns === 'platform') && (await kiralamaAyar(env).then((A) => A.acik && A.ozellik.teklif_modu === true)) ? '<script src="/kiralama.js" defer></script>' : ''));
      // Şablondaki örnek ana görsel yerine bu ürünün görseli (yoksa boş): tarayıcı yanlış görseli indirmez
      if (acik) { const b = anaGorsel(K, acik), ad = (BASE.urun[acik] || [])[0] || ''; govde = govde.replace(/<img id="mainImg" src="[^"]*" alt="[^"]*">/, `<img id="mainImg" ${b ? `src="${b}" ` : ''}alt="${String(ad).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])}" fetchpriority="high">`); } }
    // Ürün sayfası: yalnız açılan ürünün açıklaması ve yorumları gönderilir (sayfa küçülür, geçiş hızlanır)
    if (p === '/tohumexpress-urun.html') {
      const yol = decodeURIComponent(url.pathname).slice(1), s = String(url.searchParams.get('u') || (URUNLER.has(yol) || (K && K[yol]) ? yol : '') || 'altinvadi-koy-tipi-domates-tohumu-5-gr').split('|')[0];
      const sec = (o, alan) => { const v = K && K[s] && alan && K[s][alan] ? K[s][alan] : o[s]; return JSON.stringify(v !== undefined ? { [s]: v } : {}).replace(/</g, '\\u003c'); };
      { const ld = await soruLd(env, s); if (ld) govde = govde.replace('</head>', ld + '\n</head>'); } // Soru-cevap: FAQPage yapılandırılmış veri
      const yy = await tumYorumlar(env, s, URUN_PARCA.YALL, URUN_PARCA.TYS || []); // sitede yazılanlar + eski mağaza + pazaryeri (önerilen sırada)
      // Sayfaya yalnız özet ve ilk yorumlar gömülür; gerisi /api/yorumlar ile sayfa sayfa gelir (binlerce yorumda sayfa ağırlaşmaz)
      { const oz = yorumOzet(yy); oz.galeri = yorumGaleri(yy, 0, 16); govde = govde.replace('</head>', '<script>window.YOZ=' + JSON.stringify(oz).replace(/</g, '\\u003c') + ';</script>\n</head>'); }
      govde = govde.replace('__YALL__', JSON.stringify({ [s]: yorumSorgu(yy, { n: 10 }).liste }).replace(/</g, '\\u003c')).replace('__DESC__', sec(URUN_PARCA.DESC)).replace('__META__', sec(URUN_PARCA.META, 'meta')).replace('__METAB__', sec(URUN_PARCA.METAB, 'metab'));
      // Başlık, açıklama ve kanonik adres sunucuda yazılır (arama motorları ilk HTML'de doğru ürünü görür)
      const kc = (x) => String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
      const ad = (K && K[s] && K[s].ad) || (BASE.urun[s] && BASE.urun[s][0]);
      if (ad) {
        govde = govde.replace(/<title>[^<]*<\/title>/, '<title>' + kc(baslikEk((K && K[s] && K[s].metab) || URUN_PARCA.METAB[s] || ad)) + '</title>');
        { const md = (K && K[s] && K[s].meta) || URUN_PARCA.META[s]; if (md) govde = govde.replace(/<meta name="description" content="[^"]*">/, '<meta name="description" content="' + kc(md) + '">'); }
        const ks = K && K[s] ? K[s] : {}; // Ürün › SEO: özel canonical adres ve "arama motorlarının taramasını engelle"
        if (ks.kanon) govde = govde.replace(/<link rel="canonical"[^>]*>\n?/, '');
        if (!/rel="canonical"/.test(govde)) govde = govde.replace('</head>', '<link rel="canonical" href="' + (ks.kanon ? kc(ks.kanon) : 'https://tohumexpress.com/' + encodeURI(s)) + '">\n</head>');
        if (ks.noindex) { govde = govde.replace(/<meta name="robots"[^>]*>/, '').replace('</head>', '<meta name="robots" content="noindex, follow">\n</head>'); }
        // Sunucuda doğru ürün içeriği + Product/BreadcrumbList + Open Graph (JavaScript çalıştırmayan tarayıcılar için)
        try { const M = env.SIPARIS ? await magazaAyar(env) : {}; govde = urunSayfasi(govde, s, BASE, K || {}, { yorumlar: yy, esik: M.esik ?? 975, kargo: M.kargo ?? 110, ubStr: F['/urunbul/products.json'] && F['/urunbul/products.json'][2] }); } catch (e) {}
      }
    }
    // Ölçüm ve reklam kodları (Ayarlar › Ölçüm ve reklam): panel dışındaki sayfalarda
    if (env.SIPARIS && /html/.test(f[0]) && !/panel/.test(p) && govde.includes('</head>')) { const ob = await olcumBetik(env, p === '/tohumexpress-urun.html' ? { kimlik: async () => urunAkisKimlikleri(BASE, K || (await katalogOku(env)), String(url.searchParams.get('u') || decodeURIComponent(url.pathname).slice(1)).split('|')[0]) } : null); if (ob) govde = govde.replace('</head>', ob + '</head>'); }
    if (env.SIPARIS && ['/tohumexpress-ana-sayfa.html', '/tohumexpress-kategori.html', '/tohumexpress-urun.html', '/tohumexpress-bilgi.html'].includes(p) && !(TS && TS.ns === 'platform') && oyunAcik(await oyunAyar(env))) govde = govde.replace('</body>', '<script src="/oyun.js" defer></script></body>'); // Uygulamalar › Oyunla indirim
    if (env.SIPARIS && /html/.test(f[0])) govde = magazaUygula(govde, await magazaAyar(env));
    if (env.SIPARIS && /html/.test(f[0])) govde = await urunbulHtml(env, govde); // Uygulamalar › Ürün Bul menüsü // Ayarlar › Mağaza bilgileri ve Kargo: değişen telefon, adres, kargo eşiği/ücreti
    if (katY && /html/.test(f[0])) { // temiz kategori adresi: göreli bağlantılar kökten, sayfa betiği k/alt değerini window.KATQ'dan okur; marka sayfasının kanonik adresi
      govde = katSablonYol(govde).replace('<head>', '<head>\n<base href="/"><script>window.KATQ=' + JSON.stringify(katY.q).replace(/</g, '\\u003c') + ';</script>');
      if (katY.m) govde = govde.replace(/<link rel="canonical"[^>]*>\n?/g, '').replace('</head>', '<link rel="canonical" href="https://tohumexpress.com' + katY.kanon + '">\n</head>');
      if (katY.ara) govde = govde.replace(/<link rel="canonical"[^>]*>\n?/g, '');
      // Kategori bannerı (Aralık 2026): yalnız telefonda ve ana kategori sayfasında (alt kategoride değil), başlığın üstünde; tıklanınca ürünlere iner.
      // Bilgisayarda gösterilmez (kullanıcı: çok yer kaplıyor); bannerların asıl yeri Ürün Bul › Kategoriler kartları (urunbul-veri.py UB_BANNER)
      const bn = !katY.alt && !katY.alt2 && katY.k && KAT_BANNER[katY.k];
      // Alt kategori bannerı (Aralık 2026): kendi oranıyla, kırpılmadan; şimdilik yalnız Gübreler › Bitki Besinleri
      const ab = !bn && katY.k && katY.alt && !katY.alt2 && ALT_BANNER[katY.k + '|' + katY.alt];
      if (ab && govde.includes('<div class="kt-h"><div class="crumb2">')) {
        const g = '/g/banner/' + ab.y + '/', ss = g + '900.webp 900w, ' + g + '1774.webp 1774w', sz = '(max-width: 1300px) 100vw, 1240px';
        govde = govde.replace('</head>', `<link rel="preload" as="image" imagesrcset="${ss}" imagesizes="${sz}" media="(max-width: 700px)">\n<style>.kbn{display:block;margin:18px 0 0;border-radius:18px;overflow:hidden;aspect-ratio:${ab.w}/${ab.h};background:#f3efe4}.kbn img{display:block;width:100%;height:100%;object-fit:contain}@media(max-width:700px){.kbn{border-radius:12px;margin-top:12px}}@media(min-width:701px){.kbn{display:none}}</style>\n</head>`)
          .replace('<div class="kt-h"><div class="crumb2">', `<a class="kbn" href="#grid" onclick="var g=document.getElementById('grid');if(g){event.preventDefault();g.scrollIntoView({behavior:'smooth'})}"><img src="${g}1774.webp" srcset="${ss}" sizes="${sz}" width="${ab.w}" height="${ab.h}" alt="${ab.alt}" loading="lazy" decoding="async"></a><div class="kt-h"><div class="crumb2">`);
      }
      if (bn && govde.includes('<div class="kt-h"><div class="crumb2">')) {
        const g = '/g/banner/' + KAT_SLUG[katY.k] + '/', ss = g + '900.webp 900w, ' + g + '1774.webp 1774w', sz = '(max-width: 1300px) 100vw, 1240px';
        govde = govde.replace('</head>', `<link rel="preload" as="image" imagesrcset="${ss}" imagesizes="${sz}" media="(max-width: 700px)">\n<style>.kbn{display:block;margin:18px 0 0;border-radius:18px;overflow:hidden;aspect-ratio:2/1;background:#f3efe4}.kbn img{display:block;width:100%;height:100%;object-fit:cover}@media(max-width:700px){.kbn{border-radius:12px;margin-top:12px}}@media(min-width:701px){.kbn{display:none}}</style>\n</head>`)
          .replace('<div class="kt-h"><div class="crumb2">', `<a class="kbn" href="#grid" onclick="var g=document.getElementById('grid');if(g){event.preventDefault();g.scrollIntoView({behavior:'smooth'})}"><img src="${g}1774.webp" srcset="${ss}" sizes="${sz}" width="1774" height="887" alt="${bn}" loading="lazy" decoding="async"></a><div class="kt-h"><div class="crumb2">`);
      }
    }
    if (/html/.test(f[0]) && /\.html$/.test(p) && !/panel|eposta-/.test(p)) { // SEO son katman: ana sayfa kanonik adresi, menü görsellerinde alt metni, Open Graph / Twitter
      if (p === '/tohumexpress-ana-sayfa.html' && !/rel="canonical"/.test(govde)) govde = govde.replace('</head>', '<link rel="canonical" href="https://tohumexpress.com/">\n</head>');
      govde = govde.replace(/<img data-u="([a-z0-9-]+)" alt=""/g, (m, sl) => { const ad = (K && K[sl] && K[sl].ad) || (BASE.urun[sl] && BASE.urun[sl][0]); return ad ? `<img data-u="${sl}" alt="${String(ad).replace(/&amp;/g, '&').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])}"` : m; });
      govde = govde.replace(/(<img src="tohumexpress-foto\/kat-([a-z]+)\.webp"[^>]*?) alt=""/g, (m, a, k) => (KAT_AD[k] ? `${a} alt="${KAT_AD[k]}"` : m)); // menü kategori görselleri
      govde = ogGenel(govde, 'https://tohumexpress.com/g/theme-images/eebd094d-0ef6-4a42-9105-720bb3f2f004/image_720.webp');
    }
    if (/html/.test(f[0]) && KAT_YOL_ACIK && !(TS && TS.ns) && !/panel|eposta-/.test(p)) { // temiz kategori adresleri: sayfadaki eski bağlantılar, kategori sayfasının yolu
      govde = await katCevir(env, url, govde, true, K);
      const G = await katGizli(env, K); if (G) govde = gizliBaglantilariCikar(govde, G); // boş kategori bağlantıları (menü, kutular, sayfa içi)
    }
    return new Response(govde, { headers: { ...h, 'Content-Type': f[0] } });
  }
}
// Sayfa/metindeki eski kategori bağlantıları yeni adrese (kendi temada); html ise tarayıcı betiği de eklenir
async function katCevir(env, url, metin, html, K) {
  if (!KAT_YOL_ACIK || typeof metin !== 'string' || !(await katAcikMi(env, url))) return metin;
  await katHazirla(env, K); metin = adresCevir(metin);
  return html && metin.includes('</head>') ? metin.replace('</head>', katIstemciJs() + '\n</head>') : metin;
}
