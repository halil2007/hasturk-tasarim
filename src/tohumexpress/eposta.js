// Tohum Express e-postaları: cPanel (ya da başka) SMTP sunucusu üzerinden gönderim.
// Ayar KV'de "ayar:eposta": { host, port, guvenlik: 'ssl'|'starttls', kullanici, sifre, gonderen_ad, gonderen, yanit, bildirim, olay: {...} }
// Şifre hiçbir yanıtta geri verilmez. Son 60 gönderimin sonucu "eposta:gunluk" anahtarında tutulur (panelde görünür).
import { mesajAyar, epostaUygula, degiskenler } from './mesaj.js';
import { magazaAyar, magazaUygula } from './magaza.js';
import { degerlendirmeBaglantisi } from './uye-api.js';
import { connect } from 'cloudflare:sockets';
import { tedarikExcel } from './tedarik-excel.js';

const AYAR = 'ayar:eposta', GUNLUK = 'eposta:gunluk', SITE = 'https://tohumexpress.com';
const LOGO = 'https://tohumexpress.com/g/theme-images/eebd094d-0ef6-4a42-9105-720bb3f2f004/image_720.webp';
export const OLAYLAR = {
  soru_yeni: 'Mağazaya "Yeni ürün sorusu" bildirimi (Ürün soru-cevap)',
  soru_cevap: 'Müşteriye "Sorunuz yanıtlandı" e-postası (Ürün soru-cevap)',
  bayi_basvuru: 'Mağazaya "Yeni bayi başvurusu" bildirimi',
  bayi_onay: 'Müşteriye "Bayi başvurunuz onaylandı" e-postası',
  musteri_siparis: 'Müşteriye "Siparişiniz alındı" e-postası',
  musteri_kargo: 'Müşteriye "Siparişiniz kargoya verildi" e-postası (takip numarasıyla)',
  musteri_teslim: 'Müşteriye "Siparişiniz teslim edildi" e-postası (ürünleri değerlendirme bağlantısıyla)',
  musteri_iptal: 'Müşteriye "Siparişiniz iptal edildi" e-postası',
  yeni_siparis: 'Yeni siparişte bildirim adresine e-posta',
  havale_hatirlat: 'Ödemesi gelmeyen havale/EFT siparişine hatırlatma e-postası (Ayarlar › Otomasyonlar)',
  dusuk_stok: 'Stoğu azalan ürünler için bildirim adresine uyarı (Ayarlar › Otomasyonlar)',
  bitkim_degisim: 'Canlı bitki tedarikçi takibi: fiyatı ve stoğu değişen, kapanan, açılan bitkiler ve bizde otomatik yapılan güncellemeler (bildirim adresine, günde en fazla bir kez)',
  serinova_degisim: 'Serinova stok ve fiyat takibi: otomatik eklenen seçenekler, Serinova\'da olup bizde olmayanlar, hatalar ve fiyatı elle kontrol edilecekler (hemen); güncellenen fiyat/stoklar, kapanan, açılan ve eşiğin altına düşenler (bildirim adresine)',
  tedarik_ozet: 'Günlük tedarikçi özeti: fideler (Perlit Market; Tohum Express, HasTürk ve Tarım Dünyası\'nda otomatik yapılanlar), Serinova saksıları ve canlı bitkiler; diğer sitede elle güncellenecekler (bildirim adresine, her gün bir kez)',
  fide_degisim: 'Perlit Market fide eşitlemesi: değişen fiyat/stok, yeni ve kaldırılan fideler (bildirim adresine, günde en fazla bir kez)',
  bahcekulesi_uyari: 'Bahçe Kulesi eşitleme uyarısı (bahcekulesi.com): site okunamadı, ikas ya da katalog yazımı başarısız, 26 saattir başarılı tur yok, güvenlik durdurması, yeni ürün ya da onay bekleyen fiyat (bildirim adresine, aynı sorun için 12 saatte en fazla bir kez)',
  fide_uyari: 'Fide eşitleme uyarısı: Perlit Market okunamadı, ikas mağazasına yazılamadı, 26 saattir tam tur yok ya da güvenlik denetimi yazmayı durdurdu (bildirim adresine, aynı sorun için 12 saatte en fazla bir kez)',
  odeme_linki: 'Panelden gönderilen kartla ödeme linki',
  tahsilat_linki: 'Özel tahsilat: serbest tutarlı kartla ödeme linki (Siparişler › Özel tahsilat)',
  odeme_alindi: 'Ödeme linkiyle kartla ödeme alındığında müşteriye onay',
  onsiparis_stok: 'Ön sipariş verilen ürün stoğa girince müşteriye haber (Uygulamalar › Ön sipariş)',
  tedarikci_siparis: 'Dropshipping: tedarikçiye yeni sipariş ve günlük bekleyen siparişler e-postası',
  stok_tahmin: 'Stok tahmini özeti: tükenmek üzere olanlar ve önerilen sipariş adetleri (Uygulamalar › Stok tahmini)',
  iletisim: 'İletişim formu mesajında bildirim adresine e-posta',
  kiralama_talep: 'Teklif talebinde bildirim adresine e-posta (Uygulamalar › Kiralama ve teklif)',
  hosgeldin: 'Üye olan müşteriye hoş geldin e-postası',
  puan: 'Müşteriye "Mağaza puanı kazandınız" e-postası (yorum ödülü)',
  kupon: 'Teslimattan sonra müşteriye özel indirim kuponu e-postası',
  ekim: 'Aylık ekim e-postası: kişinin tohumları ve “bu ay ne ekilir?” (yalnız iletişim izni verenlere, ayda en çok bir)',
};
const ePostaMi = (x) => /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/.test(String(x || ''));
const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Yorum e-postası bağlantısı: imzalı değerlendirme sayfası (giriş gerekmez, ürünler sırayla); imza yoksa eski ürün sayfası bağlantısı
const degSlug = (x) => String(x.slug || x.anahtar || '').split('|')[0].split('~')[0];
const degLink = (o, x) => o._deg ? esc(o._deg + '&u=' + encodeURIComponent(degSlug(x))) : SITE + '/' + esc(String(x.anahtar || '').split('|')[0]) + '#yorumlar';
// Değerlendirme e-postası: üstte ve altta tam genişlikte büyük düğme; ürün satırındaki "Değerlendir" de aynı tek sayfayı o ürüne kaydırarak açar
const degDugme = (o, L, alt) => o._deg && L.length ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:${alt ? '18px 0 4px' : '6px 0 16px'}"><tr><td align="center" style="border-radius:12px;background:#1d6b34"><a href="${esc(o._deg)}" style="display:block;padding:15px 18px;color:#fff;text-decoration:none;font-weight:bold;font-size:16px;border-radius:12px">${L.length > 1 ? 'Ürünlerimi değerlendir' : 'Ürünü değerlendir'}</a></td></tr></table>` : '';
const tl = (n) => (+n || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' TL';

export async function ayarOku(env) { return (await env.SIPARIS.get(AYAR, 'json')) || {}; }
const hazir = (a) => !!(a.host && a.port && a.kullanici && a.sifre && ePostaMi(a.gonderen || a.kullanici));

// ---------- SMTP ----------
function b64(s) {
  const b = new TextEncoder().encode(s); let r = '';
  for (let i = 0; i < b.length; i += 0x8000) r += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(r);
}
const satirla = (s) => s.replace(/.{1,76}/g, '$&\r\n');
const b64b = (b) => { let r = ''; for (let i = 0; i < b.length; i += 0x8000) r += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(r); };
const ekAdi = (s) => String(s || 'ek').replace(/[^\w.\-]+/g, '-').slice(0, 80);
const baslik = (s) => /^[\x20-\x7e]*$/.test(s) ? s : '=?UTF-8?B?' + b64(s) + '?=';
const temiz = (s) => String(s || '').replace(/[\r\n]+/g, ' ').trim();

class Hat {
  constructor(sok) { this.bagla(sok); this.tampon = ''; }
  bagla(sok) { this.sok = sok; this.r = sok.readable.getReader(); this.w = sok.writable.getWriter(); }
  birak() { this.r.releaseLock(); this.w.releaseLock(); }
  async yaz(s) { await this.w.write(new TextEncoder().encode(s)); }
  async oku() {
    const dc = new TextDecoder();
    for (;;) {
      const L = this.tampon.split('\r\n');
      for (let i = 0; i < L.length - 1; i++) {
        const m = L[i].match(/^(\d{3})([ -])(.*)$/);
        if (m && m[2] === ' ') { const metin = L.slice(0, i + 1).join('\n'); this.tampon = L.slice(i + 1).join('\r\n'); return { kod: +m[1], metin }; }
      }
      const { value, done } = await this.r.read();
      if (done) throw new Error('SMTP sunucusu bağlantıyı kapattı');
      this.tampon += dc.decode(value, { stream: true });
      if (this.tampon.length > 65536) throw new Error('SMTP yanıtı çok uzun');
    }
  }
  async komut(s, bekle, gizle) {
    await this.yaz(s + '\r\n'); const y = await this.oku();
    if (!bekle.includes(y.kod)) throw new Error(`SMTP ${gizle || s.split(' ')[0]}: ${y.kod} ${y.metin.slice(0, 200)}`);
    return y;
  }
}

// Geçici bağlantı kopmalarında (ör. "Stream was cancelled", bağlantı sıfırlandı, zaman aşımı) ileti henüz gönderilmediyse 3 kez denenir
async function smtpGonder(a, x) {
  let son;
  let veriGecti = false;
  for (let n = 0; n < 3; n++) { const D = { veri: false };
    try { return await smtpDene(a, x, D); } catch (e) { son = e; veriGecti = D.veri; const m = String(e && e.message || e);
      if (D.veri || !/stream|cancel|reset|closed|kapattı|network|socket|yanıt vermedi|timed? ?out|EOF|aborted|bağlanılamadı/i.test(m) || /SMTP (giriş|kullanıcı|MAIL|RCPT|karşılama)|certificate|STARTTLS desteklemiyor/i.test(m)) break;
      await new Promise((ok) => setTimeout(ok, n ? 4000 : 1500)); } }
  const m = String(son && son.message || son);
  const gecici = !veriGecti && /stream|cancel|reset|closed|kapattı|network|socket|yanıt vermedi|timed? ?out|EOF|aborted|bağlanılamadı/i.test(m) && !/SMTP (giriş|kullanıcı|MAIL|RCPT|karşılama)|certificate|STARTTLS desteklemiyor/i.test(m);
  if (gecici) { const e2 = /stream was cancelled|cancel|reset/i.test(m) ? new Error('E-posta sunucusuyla bağlantı koptu (3 deneme). Sunucu geçici olarak yanıt vermemiş olabilir; e-posta sıraya alındı, saatlik olarak yeniden denenir. Sürerse cPanel e-posta sunucusunun saatlik gönderim sınırını ve güvenlik duvarını (cPHulk/CSF) kontrol edin.') : son instanceof Error ? son : new Error(m); e2.gecici = true; throw e2; }
  if (/stream was cancelled|cancel|reset/i.test(m)) throw new Error('E-posta sunucusuyla bağlantı koptu (3 deneme). Sunucu geçici olarak yanıt vermemiş olabilir; tekrar deneyin. Sürerse cPanel e-posta sunucusunun saatlik gönderim sınırını kontrol edin.');
  throw son;
}
async function smtpDene(a, { kime, konu, html, metin, yanit, ekler }, D) {
  const port = +a.port || 465, ssl = a.guvenlik ? a.guvenlik === 'ssl' : port === 465, duz = a.guvenlik === 'yok'; // 'yok' yalnız yerel testte (API bu değeri kabul etmez)
  if (port === 25) throw new Error('25 numaralı port Cloudflare tarafından kapalı; 465 (SSL) ya da 587 (STARTTLS) kullanın');
  const gonderen = temiz(a.gonderen || a.kullanici), alici = temiz(kime);
  if (!ePostaMi(gonderen) || !ePostaMi(alici)) throw new Error('geçersiz e-posta adresi');
  const alan = gonderen.split('@')[1], sinir = 'te' + crypto.randomUUID().replace(/-/g, '');
  const EK = (ekler || []).filter((x) => x && x.veri && x.veri.length), karma = 'tm' + crypto.randomUUID().replace(/-/g, ''); // ekler: [{ ad, tur, veri: Uint8Array }]
  const ileti = [
    `From: ${baslik(temiz(a.gonderen_ad || 'Tohum Express'))} <${gonderen}>`, `To: <${alici}>`,
    ...(yanit && ePostaMi(temiz(yanit)) ? [`Reply-To: <${temiz(yanit)}>`] : ePostaMi(a.yanit) ? [`Reply-To: <${temiz(a.yanit)}>`] : []),
    `Subject: ${baslik(temiz(konu))}`, `Date: ${new Date().toUTCString().replace('GMT', '+0000')}`,
    `Message-ID: <${crypto.randomUUID()}@${alan}>`, 'MIME-Version: 1.0',
    ...(EK.length ? [`Content-Type: multipart/mixed; boundary="${karma}"`, '', `--${karma}`] : []), `Content-Type: multipart/alternative; boundary="${sinir}"`, '',
    `--${sinir}`, 'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', satirla(b64(metin)),
    `--${sinir}`, 'Content-Type: text/html; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', satirla(b64(html)),
    `--${sinir}--`, '',
    ...EK.flatMap((x) => [`--${karma}`, `Content-Type: ${x.tur || 'application/octet-stream'}; name="${ekAdi(x.ad)}"`, 'Content-Transfer-Encoding: base64', `Content-Disposition: attachment; filename="${ekAdi(x.ad)}"`, '', satirla(b64b(x.veri))]),
    ...(EK.length ? [`--${karma}--`, ''] : []),
  ].join('\r\n').replace(/\r\n\./g, '\r\n..');
  const sok = connect({ hostname: temiz(a.host), port }, { secureTransport: duz ? 'off' : ssl ? 'on' : 'starttls', allowHalfOpen: false });
  const h = new Hat(sok);
  const is = (async () => {
    let y = await h.oku(); if (y.kod !== 220) throw new Error('SMTP karşılama: ' + y.metin.slice(0, 200));
    y = await h.komut('EHLO tohumexpress.com', [250]);
    if (!ssl && !duz) {
      if (!/STARTTLS/i.test(y.metin)) throw new Error('Sunucu STARTTLS desteklemiyor; 465 (SSL) portunu deneyin');
      await h.komut('STARTTLS', [220]); h.birak(); h.bagla(sok.startTls());
      y = await h.komut('EHLO tohumexpress.com', [250]);
    }
    if (/AUTH[ =][^\n]*PLAIN/i.test(y.metin)) await h.komut('AUTH PLAIN ' + b64('\0' + a.kullanici + '\0' + a.sifre), [235], 'giriş (kullanıcı adı ya da şifre)');
    else { await h.komut('AUTH LOGIN', [334]); await h.komut(b64(a.kullanici), [334], 'kullanıcı adı'); await h.komut(b64(a.sifre), [235], 'giriş (kullanıcı adı ya da şifre)'); }
    await h.komut(`MAIL FROM:<${gonderen}>`, [250]);
    await h.komut(`RCPT TO:<${alici}>`, [250, 251]);
    D.veri = true; await h.komut('DATA', [354]); // bu noktadan sonra ileti sunucuya geçmiş olabilir: tekrar denenmez (çift e-posta olmasın)
    await h.yaz(ileti); await h.komut('.', [250], 'ileti');
    try { await h.yaz('QUIT\r\n'); } catch (e) {}
  })();
  try { await Promise.race([is, new Promise((_, r) => setTimeout(() => r(new Error('SMTP sunucusu 25 saniyede yanıt vermedi (sunucu adı/port doğru mu?)')), 25000))]); }
  catch (e) {
    const m = String(e && e.message || e);
    if (/certificate|TLS|SSL|handshake/i.test(m)) throw new Error('Güvenli bağlantı kurulamadı: ' + m + '. cPanel › E-posta Hesapları › Connect Devices sayfasındaki "Secure SSL/TLS" sunucu adını yazın.');
    if (/connect|refused|resolve|lookup|proxy/i.test(m) && !/^SMTP/.test(m)) throw new Error('Sunucuya bağlanılamadı: ' + m + '. Sunucu adını ve portu kontrol edin; mail kaydı Cloudflare\'de "proxied" (turuncu bulut) olmamalı.');
    throw e;
  } finally { try { await sok.close(); } catch (e) {} }
}

async function gunluge(env, kayit) {
  const L = (await env.SIPARIS.get(GUNLUK, 'json')) || [];
  L.unshift({ t: new Date().toISOString(), ...kayit }); await env.SIPARIS.put(GUNLUK, JSON.stringify(L.slice(0, 60)));
}

// ---------- Şablonlar ----------
function kabuk(baslikMetni, govde, alt) {
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(baslikMetni)}</title></head>
<body style="margin:0;background:#f3f5f0;font-family:Arial,Helvetica,sans-serif;color:#1d2b1f">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f5f0;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:14px;overflow:hidden">
<tr><td style="padding:22px 28px;border-bottom:1px solid #e6eadf"><a href="${SITE}"><img src="${LOGO}" alt="Tohum Express" width="160" style="display:block;border:0;width:160px;height:auto"></a></td></tr>
<tr><td style="padding:26px 28px;font-size:15px;line-height:1.6">${govde}</td></tr>
<tr><td style="padding:18px 28px;background:#f7f8f4;font-size:12.5px;color:#66725f;line-height:1.6">${alt || ''}Tohum Express · <a href="${SITE}" style="color:#1f6b3a">tohumexpress.com</a> · WhatsApp: <a href="https://wa.me/905051182929" style="color:#1f6b3a">0505 118 29 29</a> · Telefon: <a href="tel:+905051182929" style="color:#1f6b3a">0505 118 29 29</a></td></tr>
</table></td></tr></table></body></html>`;
}
const dugme = (href, yazi) => `<p style="margin:22px 0 4px"><a href="${href}" style="display:inline-block;background:#1f6b3a;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:10px">${esc(yazi)}</a></p>`;
const adresMetni = (a) => [a.ad, [a.mahalle, a.adres].filter(Boolean).join(' '), [a.ilce, a.il].filter(Boolean).join(' / '), a.tel].filter(Boolean).map(esc).join('<br>');
// Dijital ürün: sipariş tamamen dijital mi ('tam'), bir kısmı mı ('kismi')
const djDurum = (o) => { const D = o && o.dijital && o.dijital.kalemler; if (!D || !D.length) return null; const S = new Set(D.map((x) => x.anahtar)); return (o.kalemler || []).every((k) => S.has(k.anahtar)) ? 'tam' : 'kismi'; };
function kalemTablosu(o) {
  const satir = (sol, sag, kalin) => `<tr><td style="padding:6px 0;${kalin ? 'font-weight:bold;' : ''}">${sol}</td><td align="right" style="padding:6px 0;white-space:nowrap;${kalin ? 'font-weight:bold;' : ''}">${sag}</td></tr>`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #e6eadf;border-bottom:1px solid #e6eadf;margin:14px 0;font-size:14px">
${o.kalemler.map((x) => { const g = /^https:\/\//.test(x.gorsel || '') ? x.gorsel : ''; return `<tr><td style="padding:8px 0"><table role="presentation" cellpadding="0" cellspacing="0"><tr>${g ? `<td style="padding-right:12px;vertical-align:middle"><img src="${esc(g)}" alt="" width="52" height="52" style="display:block;width:52px;height:52px;object-fit:contain;border:1px solid #e6eadf;border-radius:8px;background:#ffffff"></td>` : ''}<td style="vertical-align:middle;font-size:14px;line-height:1.4">${esc(x.ad)}<br><span style="color:#66725f;font-size:13px">${x.adet} adet × ${tl(x.birim)}</span>${x.onsiparis ? `<br><span style="display:inline-block;margin-top:4px;background:#eef2ff;color:#3730a3;border:1px solid #c7d2fe;border-radius:6px;padding:2px 7px;font-size:12px;font-weight:bold">Ön sipariş · tahmini gönderim ${esc(x.onsiparis.gonderim)}</span>` : ''}</td></tr></table></td><td align="right" style="padding:8px 0;white-space:nowrap;vertical-align:middle">${tl(x.birim * x.adet)}</td></tr>`; }).join('')}
${satir('Ara toplam', tl(o.ara_toplam))}${djDurum(o) === 'tam' ? satir('Teslimat', 'E-posta ile') : satir('Kargo', o.kargo ? tl(o.kargo) : 'Ücretsiz')}${o.indirim ? satir('İndirim', '−' + tl(o.indirim)) : ''}${satir('Toplam', tl(o.toplam), true)}</table>`;
}
const duzMetin = (html) => html.replace(/<head>[\s\S]*?<\/head>/i, '').replace(/<\/td>/gi, '  ').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|tr|h\d|li)>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/[ \t]+/g, ' ').replace(/\n\s*\n\s*\n+/g, '\n\n').trim();

// Ön sipariş ürünü olan siparişte açık bilgi kutusu (müşteri tahmini gönderim tarihini sipariş e-postasında da görür)
// Baskı işi (baski.js): sipariş e-postasında iş sayfası bağlantısı; dosya bekleniyorsa "Dosyamı yükle"
const baskiKutu = (o) => { const B = o && o.baski; if (!B || !B.token) return ''; const bek = B.durum === 'dosya_bekleniyor', u = SITE + '/baski/is/' + o.no + '/' + B.token;
  return `<div style="background:${bek ? '#fff8e6' : '#eef6ff'};border:1px solid ${bek ? '#f3dfb0' : '#c7dcf5'};border-radius:10px;padding:14px 16px;margin:16px 0;font-size:14px"><b>${bek ? 'Baskı dosyanızı yükleyin' : 'Baskı işiniz'}</b><br>${bek ? 'Üretime başlayabilmemiz için baskı dosyanızı aşağıdaki bağlantıdan yükleyin. Hesabım › Baskı işlerim bölümünden de ulaşabilirsiniz.' : B.tasarim ? 'Tasarımınızı hazırlayıp onayınıza sunacağız; durumu aşağıdaki bağlantıdan takip edebilirsiniz.' : 'Prova ve onay adımlarını aşağıdaki bağlantıdan takip edebilirsiniz.'}<br>${dugme(u, bek ? 'Dosyamı yükle' : 'Baskı işimi görüntüle')}</div>`; };
const onsiparisKutu = (o) => { const L = (o.kalemler || []).filter((x) => x.onsiparis); return L.length ? `<div style="background:#eef2ff;border:1px solid #c7d2fe;border-radius:10px;padding:14px 16px;margin:16px 0;font-size:14px;color:#1e1b4b"><b>Siparişinizde ön sipariş ürünü var</b><br>${L.map((x) => `${esc(x.ad)}: tahmini gönderim <b>${esc(x.onsiparis.gonderim)}</b>`).join('<br>')}<br><span style="color:#4338ca">Bu ürünler henüz stokta değil; belirtilen tarih aralığında kargoya verilir.</span></div>` : ''; };
// Üye olmayan müşteriye sipariş e-postasında hesap oluşturma bağlantısı (üyelik zorunlu değil; _hesapYok epostaOlay'da belirlenir)
const hesapKutu = (o) => { const e = o && o._hesapYok === true && o.musteri && o.musteri.eposta; if (!e) return '';
  const u = SITE + '/giris?uye&eposta=' + encodeURIComponent(e) + '&ad=' + encodeURIComponent(o.musteri.ad || '') + '&s=' + encodeURIComponent(o.no);
  return `<div style="background:#f4f8f2;border:1px solid #d6e6d0;border-radius:10px;padding:14px 16px;margin:16px 0;font-size:14px"><b>Hesap oluşturun, siparişinizi takip edin</b><br>Bu e-posta adresiyle bir şifre belirlemeniz yeterli. Siparişiniz hesabınıza kaydedilir; kargo durumunu takip edersiniz, sonraki siparişlerde adresinizi yeniden yazmazsınız. Üyelik zorunlu değildir.${dugme(u, 'Hesabımı oluştur')}</div>`; };
export const SABLON = {
  musteri_siparis(o) {
    const dj = djDurum(o), eft = o.odeme === 'eft', kargolu = dj !== 'tam' && (!o.teslim || o.teslim === 'kargo');
    const govde = `<h1 style="font-size:21px;margin:0 0 10px">Siparişiniz alındı</h1>
<p style="margin:0 0 6px">Merhaba ${esc((o.musteri.ad || '').split(' ')[0])},</p>
<p style="margin:0">#${o.no} numaralı siparişiniz bize ulaştı. ${dj === 'tam' ? (o.odeme === 'ucretsiz' ? 'Ücretsiz dijital ürününüzün indirme bağlantısı bu e-posta adresine ayrı bir e-postayla gönderildi. Hesabım › Dijital ürünlerim bölümünden de ulaşabilirsiniz.' : eft ? 'Ödemeniz hesabımıza geçtiğinde dijital ürünleriniz bu e-posta adresine gönderilecek.' : 'Dijital ürünleriniz (indirme bağlantısı ya da kod) ödemeniz onaylanınca bu e-posta adresine ayrı bir e-postayla gönderilir. Hesabım › Dijital ürünlerim bölümünden de ulaşabilirsiniz.') : (eft ? 'Ödemeniz hesabımıza geçtiğinde siparişinizi hazırlamaya başlayacağız.' : o.odeme === 'kapida' ? 'Ödemeyi teslimatta yapacaksınız; siparişinizi hazırlamaya başlıyoruz.' : 'Siparişinizi hazırlamaya başlıyoruz.') + (kargolu ? ' Kargoya verildiğinde takip numarasını ayrıca e-postayla göndereceğiz.' : '') + (dj === 'kismi' ? ' Siparişinizdeki dijital ürünler ödeme onaylanınca e-postayla ayrıca gönderilir.' : '')}</p>
${eft ? `<div style="background:#fff8e6;border:1px solid #f3dfb0;border-radius:10px;padding:14px 16px;margin:16px 0;font-size:14px"><b>Havale / EFT bilgileri</b><br>Hesap adı: Hastürk Gübre Sanayi Ticaret Limited Şirketi<br>IBAN: <b>TR63 0020 9000 0207 5858 0000 01</b><br>Tutar: <b>${tl(o.toplam)}</b><br>Açıklama kısmına sipariş numaranızı (<b>${o.no}</b>) yazın.</div>` : ''}
${+o.puan_kazanilacak ? `<div style="background:#ecf7ef;border:1px solid #cfe8d6;border-radius:10px;padding:12px 16px;margin:16px 0;font-size:14px">Bu siparişle <b>${tl(o.puan_kazanilacak)} mağaza puanı</b> kazanacaksınız. Puan, siparişiniz teslim edildiğinde hesabınıza tanımlanır ve bir sonraki siparişinizde kullanılabilir.</div>` : ''}${onsiparisKutu(o)}${baskiKutu(o)}${hesapKutu(o)}${kalemTablosu(o)}
${kargolu ? `<p style="margin:0 0 4px;font-weight:bold">Teslimat adresi</p><p style="margin:0;font-size:14px;color:#3b4a3c">${adresMetni(o.teslimat || {})}</p>` : ''}
<p style="margin:18px 0 0;font-size:14px">Sorunuz olursa bu e-postayı yanıtlayabilir ya da WhatsApp'tan yazabilirsiniz.</p>`;
    return { konu: `Siparişiniz alındı (#${o.no})`, html: kabuk('Siparişiniz alındı', govde) };
  },
  musteri_kargo(o) {
    const k = o.kargo_bilgi || {};
    const govde = `<h1 style="font-size:21px;margin:0 0 10px">Siparişiniz kargoya verildi</h1>
<p style="margin:0 0 6px">Merhaba ${esc((o.musteri.ad || '').split(' ')[0])},</p>
<p style="margin:0">#${o.no} numaralı siparişiniz ${esc(k.carrier || 'kargo firmasına')} teslim edildi.</p>
<div style="background:#eef5ea;border-radius:10px;padding:14px 16px;margin:16px 0;font-size:14px">Kargo firması: <b>${esc(k.carrier || '-')}</b><br>Takip numarası: <b>${esc(k.tracking_number || '-')}</b></div>
${k.tracking_url && /^https:\/\//.test(k.tracking_url) ? dugme(k.tracking_url, 'Kargomu takip et') : ''}
${kalemTablosu(o)}
<p style="margin:0;font-size:14px">Teslimatta paketinizde hasar varsa kargo görevlisine tutanak tutturmanızı rica ederiz.</p>`;
    return { konu: `Siparişiniz kargoya verildi (#${o.no})`, html: kabuk('Siparişiniz kargoya verildi', govde) };
  },
  musteri_teslim(o) {
    const L = (o.kalemler || []).filter((x) => (x.iptal || 0) + (x.iade || 0) < x.adet);
    const govde = `<h1 style="font-size:21px;margin:0 0 10px">Siparişiniz teslim edildi</h1>
<p style="margin:0 0 6px">Merhaba ${esc((o.musteri.ad || '').split(' ')[0])},</p>
<p style="margin:0 0 14px">#${o.no} numaralı siparişiniz teslim edildi. Bizi tercih ettiğiniz için teşekkür ederiz.</p>
<p style="margin:0 0 8px;font-weight:bold">Ürünlerinizi değerlendirir misiniz?</p><p style="margin:0 0 12px;font-size:14px">Deneyiminiz diğer müşterilere yol gösterir. Yorumunuz onaylandıktan sonra yayınlanır.</p>
${degDugme(o, L)}${L.map((x) => `<div style="display:flex;align-items:center;gap:12px;border:1px solid #e3e9e1;border-radius:10px;padding:10px 12px;margin:0 0 8px">${x.gorsel ? `<img src="${esc(x.gorsel)}" width="48" height="48" alt="" style="border-radius:8px;object-fit:cover">` : ''}<div style="flex:1;font-size:14px">${esc(x.ad)}</div><a href="${degLink(o, x)}" style="background:#1d6b34;color:#fff;text-decoration:none;font-weight:bold;font-size:13px;padding:8px 12px;border-radius:8px;white-space:nowrap">Değerlendir</a></div>`).join('')}${degDugme(o, L, 1)}
<p style="margin:16px 0 0;font-size:14px">Bir sorun varsa bu e-postayı yanıtlayabilirsiniz.</p>`;
    return { konu: `Siparişiniz teslim edildi (#${o.no})`, html: kabuk('Siparişiniz teslim edildi', govde) };
  },
  // Panelden elle: ürün değerlendirme isteği (teslim bilgisi içermez; kargodaki ya da teslim edilmiş siparişe)
  musteri_yorum(o) {
    const L = (o.kalemler || []).filter((x) => (x.iptal || 0) + (x.iade || 0) < x.adet);
    const govde = `<h1 style="font-size:21px;margin:0 0 10px">Ürünlerinizi değerlendirir misiniz?</h1>
<p style="margin:0 0 6px">Merhaba ${esc((o.musteri.ad || '').split(' ')[0])},</p>
<p style="margin:0 0 14px">#${o.no} numaralı siparişinizdeki ürünlerle ilgili görüşünüz bizim için değerli. Deneyiminiz diğer müşterilere yol gösterir; yorumunuz onaylandıktan sonra yayınlanır.</p>
${degDugme(o, L)}${L.map((x) => `<div style="display:flex;align-items:center;gap:12px;border:1px solid #e3e9e1;border-radius:10px;padding:10px 12px;margin:0 0 8px">${x.gorsel ? `<img src="${esc(x.gorsel)}" width="48" height="48" alt="" style="border-radius:8px;object-fit:cover">` : ''}<div style="flex:1;font-size:14px">${esc(x.ad)}</div><a href="${degLink(o, x)}" style="background:#1f6b3a;color:#fff;text-decoration:none;font-size:13px;font-weight:bold;padding:8px 12px;border-radius:8px;white-space:nowrap">Değerlendir</a></div>`).join('')}${degDugme(o, L, 1)}
<p style="margin:16px 0 0;font-size:14px">Bir sorun varsa bu e-postayı yanıtlayabilirsiniz.</p>`;
    return { konu: `Ürünlerinizi değerlendirir misiniz? (#${o.no})`, html: kabuk('Ürün değerlendirme', govde) };
  },
  musteri_iptal(o) {
    const govde = `<h1 style="font-size:21px;margin:0 0 10px">Siparişiniz iptal edildi</h1>
<p style="margin:0 0 6px">Merhaba ${esc((o.musteri.ad || '').split(' ')[0])},</p>
<p style="margin:0 0 14px">#${o.no} numaralı siparişiniz iptal edildi.${o.odeme === 'kart' && o.odeme_bilgi ? ' Kartınızdan çekilen tutar bankanızın süreçlerine göre kartınıza iade edilir.' : ''}${o.iptal_neden ? ' ' + esc(o.iptal_neden) : ''}</p>
${kalemTablosu(o)}
<p style="margin:16px 0 0;font-size:14px">Sorunuz olursa bu e-postayı yanıtlayabilirsiniz.</p>`;
    return { konu: `Siparişiniz iptal edildi (#${o.no})`, html: kabuk('Siparişiniz iptal edildi', govde) };
  },
  havale_hatirlat(o) {
    const govde = `<h1 style="font-size:21px;margin:0 0 10px">Ödemeniz bekleniyor</h1>
<p style="margin:0 0 6px">Merhaba ${esc((o.musteri.ad || '').split(' ')[0])},</p>
<p style="margin:0">#${o.no} numaralı siparişinizin havale/EFT ödemesi henüz hesabımıza ulaşmadı. Ödemeyi yaptıysanız bu e-postayı dikkate almayın; ödeme geçtiğinde siparişinizi hazırlamaya başlayacağız.${o.iptal_saat ? ` Ödenmeyen siparişler ${o.iptal_saat} saat sonunda iptal edilir.` : ''}</p>
<div style="background:#fff8e6;border:1px solid #f3dfb0;border-radius:10px;padding:14px 16px;margin:16px 0;font-size:14px"><b>Havale / EFT bilgileri</b><br>Hesap adı: Hastürk Gübre Sanayi Ticaret Limited Şirketi<br>IBAN: <b>TR63 0020 9000 0207 5858 0000 01</b><br>Tutar: <b>${tl(o.toplam)}</b><br>Açıklama kısmına sipariş numaranızı (<b>${o.no}</b>) yazın.</div>
${kalemTablosu(o)}
<p style="margin:16px 0 0;font-size:14px">Sorunuz olursa bu e-postayı yanıtlayabilirsiniz.</p>`;
    return { konu: `Ödemeniz bekleniyor (#${o.no})`, html: kabuk('Ödemeniz bekleniyor', govde) };
  },
  tahsilat_linki(o) {
    const govde = `<h1 style="font-size:21px;margin:0 0 10px">Ödeme bağlantınız</h1>
${o.ad ? `<p style="margin:0 0 6px">Merhaba ${esc(String(o.ad).split(' ')[0])},</p>` : ''}<p style="margin:0">Aşağıdaki güvenli bağlantıdan <b>${tl(o.tutar)}</b> tutarındaki ödemenizi kartla yapabilirsiniz. Kart bilgileri bankanın 3D Secure sayfasında girilir.</p>
${o.aciklama ? `<p style="margin:14px 0 0;background:#f6f8f6;border-radius:10px;padding:10px 12px;font-size:14px">${esc(o.aciklama)}</p>` : ''}
${dugme(o.link, 'Kartla öde · ' + tl(o.tutar))}
<p style="margin:12px 0 0;font-size:12.5px;color:#66725f">Bu bağlantıyı başkasıyla paylaşmayın.</p>`;
    return { konu: 'Ödeme bağlantınız', html: kabuk('Ödeme bağlantınız', govde) };
  },
  odeme_linki(o) {
    const govde = `<h1 style="font-size:21px;margin:0 0 10px">Siparişinizin ödemesi</h1>
<p style="margin:0 0 6px">Merhaba ${esc((o.musteri.ad || '').split(' ')[0])},</p>
<p style="margin:0">#${o.no} numaralı siparişinizin ödemesini aşağıdaki güvenli bağlantıdan kartla yapabilirsiniz. Kart bilgileri bankanın 3D Secure sayfasında girilir.</p>
${kalemTablosu(o)}
${dugme(o.link, 'Kartla öde · ' + tl(o.toplam))}
<p style="margin:12px 0 0;font-size:12.5px;color:#66725f">Bu bağlantı yalnız bu sipariş içindir; başkasıyla paylaşmayın.</p>`;
    return { konu: `Ödeme bağlantınız (#${o.no})`, html: kabuk('Ödeme bağlantınız', govde) };
  },
  odeme_alindi(o) {
    const govde = `<h1 style="font-size:21px;margin:0 0 10px">Ödemeniz alındı</h1>
<p style="margin:0 0 6px">Merhaba ${esc((o.musteri.ad || '').split(' ')[0])},</p>
<p style="margin:0 0 14px">#${o.no} numaralı siparişinizin ${tl(o.toplam)} tutarındaki ödemesi kartınızdan alındı. Siparişinizi hazırlamaya başlıyoruz; kargoya verildiğinde takip numarasını ayrıca göndereceğiz.</p>
${kalemTablosu(o)}`;
    return { konu: `Ödemeniz alındı (#${o.no})`, html: kabuk('Ödemeniz alındı', govde) };
  },
  onsiparis_stok(o) {
    const govde = `<h1 style="font-size:21px;margin:0 0 10px">Ürününüz stoğa girdi</h1>
<p style="margin:0 0 6px">Merhaba ${esc((o.musteri.ad || '').split(' ')[0])},</p>
<p style="margin:0 0 14px">#${o.no} numaralı ön siparişinizdeki <b>${esc(o.urun)}</b> stoğumuza girdi. Siparişinizi hazırlayıp en kısa sürede kargoya vereceğiz; kargo takip numarası ayrıca e-postayla gelecek.</p>
${kalemTablosu(o)}
<p style="margin:16px 0 0;font-size:14px">Sorunuz olursa bu e-postayı yanıtlayabilirsiniz.</p>`;
    return { konu: `Ürününüz stoğa girdi (#${o.no})`, html: kabuk('Ürününüz stoğa girdi', govde) };
  },
  tedarikci_siparis(v) {
    const L = v.siparisler || [];
    const govde = `<h1 style="font-size:20px;margin:0 0 10px">${v.yeni ? 'Yeni sipariş' : 'Bugün hazırlanacak siparişler'}</h1>
<p style="margin:0 0 12px">Merhaba ${esc(v.tedarikci)}, ${v.yeni ? 'size iletilen yeni bir sipariş var.' : `hazırlanmayı bekleyen ${L.length} siparişiniz var.`} Kargoya verdiğinizde takip numarasını aşağıdaki sayfanızdan girin.</p>
${L.map((x) => `<div style="border:1px solid #e3e9e1;border-radius:10px;padding:12px 14px;margin:0 0 10px;font-size:14px"><b>Sipariş #${x.no}</b> · ${new Date(x.tarih).toLocaleDateString('tr-TR')}<br>${x.kalemler.map((k) => `${k.adet} × ${esc(k.ad)}${k.sku ? ' (' + esc(k.sku) + ')' : ''}`).join('<br>')}<div style="background:#f7f8f4;border-radius:8px;padding:8px 10px;margin-top:8px"><b>${esc(x.alici.ad)}</b> · ${esc(x.alici.tel)}<br>${esc(x.alici.adres)}<br>${esc(x.alici.ilce)} / ${esc(x.alici.il)}${x.not ? `<br><i>Not: ${esc(x.not)}</i>` : ''}</div></div>`).join('')}
${dugme(v.link, 'Siparişlerimi aç ve takip numarası gir')}
<p style="margin:12px 0 0;font-size:12.5px;color:#66725f">Bu bağlantı size özeldir; başkasıyla paylaşmayın.</p>`;
    return { konu: v.yeni ? `Yeni sipariş #${L[0] && L[0].no}` : `Bugün hazırlanacak ${L.length} sipariş`, html: kabuk('Siparişler', govde) };
  },
  stok_tahmin(v) {
    const govde = `<h1 style="font-size:20px;margin:0 0 10px">Stok tahmini: sipariş verilmesi gerekenler</h1>
<p style="margin:0 0 12px">Satış hızına göre tükenmek üzere olan ${v.liste.length} ürün. Önerilen adet; tedarik süresi, güvenlik stoğu ve kapsama gününe göre hesaplandı.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:13.5px;border-top:1px solid #e6eadf"><tr><td style="padding:6px 0;color:#7a857b">Ürün</td><td align="right" style="color:#7a857b">Stok</td><td align="right" style="color:#7a857b">Kalan gün</td><td align="right" style="color:#7a857b">Önerilen</td></tr>
${v.liste.map((x) => `<tr><td style="padding:7px 0;border-top:1px solid #eef1ea">${esc(x.ad)}</td><td align="right" style="border-top:1px solid #eef1ea">${x.stok}</td><td align="right" style="border-top:1px solid #eef1ea;color:${x.durum === 'acil' ? '#b42318' : '#7a5200'};font-weight:bold">${x.kalan_gun ?? '–'}</td><td align="right" style="border-top:1px solid #eef1ea;font-weight:bold">${x.oneri || '–'}</td></tr>`).join('')}</table>
${dugme(SITE + '/yonetim#stok-tahmini', 'Panelde stok tahminini aç')}`;
    return { konu: `Stok tahmini: ${v.liste.length} ürün için sipariş zamanı`, html: kabuk('Stok tahmini', govde) };
  },
  fide_uyari(v) {
    const zaman = (() => { try { return new Date(v.t).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } })();
    const govde = `<h1 style="font-size:20px;margin:0 0 10px">Fide eşitleme uyarısı</h1>
<div style="margin:0 0 12px;padding:12px 14px;border:1px solid #e3b4ae;border-left:5px solid #b42318;border-radius:8px;background:#fdf3f2"><b>${esc(v.baslik)}</b>${v.ayrinti ? `<p style="margin:6px 0 0;font-size:14px">${esc(v.ayrinti)}</p>` : ''}<p style="margin:6px 0 0;font-size:12.5px;color:#66725f">${esc(zaman)}</p></div>
<p style="margin:0 0 4px;font-size:14px">Fidelerin Perlit Market ile eşitlenmesi (Tohum Express, HasTürk, Tarım Dünyası) bu sorun giderilene kadar eksik kalabilir. Durum panelde: Ayarlar › Otomasyonlar › HasTürk ve Tarım Dünyası stok eşitleme › Fide eşitleme (Perlit Market).</p>
${dugme(SITE + '/yonetim#ayarlar', 'Panelde eşitleme durumunu aç')}`;
    return { konu: `Fide eşitleme uyarısı: ${String(v.baslik || '').slice(0, 90)}`, html: kabuk('Fide eşitleme uyarısı', govde) };
  },
  bahcekulesi_uyari(v) {
    const zaman = (() => { try { return new Date(v.t).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } })();
    const L = Array.isArray(v.liste) ? v.liste : [];
    const tablo = L.length ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;border-top:1px solid #e6eadf;margin:10px 0 0">${L.map((x) => `<tr><td style="padding:7px 0;border-bottom:1px solid #eef1ea">${esc(x.ad || '')}</td><td align="right" style="padding:7px 0 7px 10px;border-bottom:1px solid #eef1ea;font-weight:bold">${esc(x.d || '')}</td></tr>`).join('')}</table>` : '';
    const govde = `<h1 style="font-size:20px;margin:0 0 10px">Bahçe Kulesi eşitleme</h1>
<div style="margin:0 0 12px;padding:12px 14px;border:1px solid #e3b4ae;border-left:5px solid #b42318;border-radius:8px;background:#fdf3f2"><b>${esc(v.baslik)}</b>${v.ayrinti ? `<p style="margin:6px 0 0;font-size:14px">${esc(v.ayrinti)}</p>` : ''}<p style="margin:6px 0 0;font-size:12.5px;color:#66725f">${esc(zaman)}</p></div>${tablo}
<p style="margin:12px 0 4px;font-size:14px">Bahçe Kulesi ürünlerinin (sebze yatakları, dikey tarım, balkon) bahcekulesi.com ile eşitlenmesi (Tohum Express, HasTürk, Tarım Dünyası). Durum panelde: Ayarlar › Otomasyonlar › HasTürk ve Tarım Dünyası stok eşitleme › Bahçe Kulesi eşitleme.</p>
${dugme(SITE + '/yonetim#ayarlar', 'Panelde eşitleme durumunu aç')}`;
    return { konu: `Bahçe Kulesi eşitleme: ${String(v.baslik || '').slice(0, 90)}`, html: kabuk('Bahçe Kulesi eşitleme', govde) };
  },
  fide_degisim(v) {
    const satir = (x) => `<tr><td style="padding:7px 0;border-bottom:1px solid #eef1ea">${esc(x.ad || '')}${x.sku ? ` <span style="color:#7a857b">(${esc(x.sku)})</span>` : ''}</td><td align="right" style="padding:7px 0 7px 10px;border-bottom:1px solid #eef1ea;font-weight:bold">${esc(x.d)}</td></tr>`;
    const tablo = (b, L) => (L.length ? `<p style="margin:16px 0 6px;font-weight:bold">${b} (${L.length})</p><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;border-top:1px solid #e6eadf">${L.slice(0, 150).map(satir).join('')}</table>` : '');
    const pm = v.pm || [], yeni = (v.yeni || []).filter((y) => !pm.some((x) => x.sku === y.sku)).map((y) => ({ ...y, d: `Bizde yok · ${y.fiyat} TL` }));
    const govde = `<h1 style="font-size:20px;margin:0 0 10px">Fide değişiklikleri (Perlit Market)</h1>
<p style="margin:0 0 4px">Perlit Market'teki ${v.okunan} fide tarandı. Fiyat ve stok değişiklikleri Tohum Express, HasTürk ve Tarım Dünyası'na otomatik uygulanır; yeni fideler içerik gerektirdiği için elle eklenir.</p>
${tablo('Perlit Market\'te değişenler', pm)}${tablo('Eklenmesi gereken fideler', yeni)}${tablo('Tohum Express\'te otomatik yapılanlar', v.degisen || [])}
${dugme(SITE + '/yonetim#urunler', 'Panelde ürünleri aç')}`;
    const n = pm.length + yeni.length + (pm.length ? 0 : (v.degisen || []).length);
    return { konu: `Fide değişikliği: ${n} ürün (Perlit Market)`, html: kabuk('Fide değişiklikleri', govde) };
  },
  // Günlük tedarikçi özeti (kullanıcı isteği, 18 Aralık 2026): her gün bir e-posta; fideler ayrı ve en üstte
  tedarik_ozet(v) {
    const satir = (x) => `<tr><td style="padding:7px 0;border-bottom:1px solid #eef1ea">${esc(x.ad || '')}${x.sku ? ` <span style="color:#7a857b">(${esc(x.sku)})</span>` : ''}</td><td align="right" style="padding:7px 0 7px 10px;border-bottom:1px solid #eef1ea;font-weight:bold">${esc(x.d)}</td></tr>`;
    const tablo = (b, L, not) => (L && L.length ? `<p style="margin:16px 0 6px;font-weight:bold">${b} (${L.length})</p>${not ? `<p style="margin:0 0 6px;font-size:13px;color:#5b665c">${not}</p>` : ''}<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;border-top:1px solid #e6eadf">${L.slice(0, 150).map(satir).join('')}</table>${L.length > 150 ? `<p style="font-size:13px;color:#5b665c">… ve ${L.length - 150} satır daha (panelde tamamı).</p>` : ''}` : '');
    const tarih = (t) => { try { return new Date(t).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }); } catch (e) { return String(t || ''); } };
    const durum = (r, ad) => (!r ? `<p style="margin:6px 0 0;color:#5b665c">${ad} için henüz tamamlanmış tarama yok.</p>` : !r.yeni ? `<p style="margin:6px 0 0;color:#5b665c">Son e-postadan bu yana yeni tarama tamamlanmadı (son tarama: ${esc(tarih(r.tarih))}). O taramanın sonuçları önceki e-postadaydı.</p>` : `<p style="margin:6px 0 0;font-size:13px;color:#5b665c">Tarama: ${esc(tarih(r.tarih))}</p>`);
    const bos = '<p style="margin:10px 0 0">Değişiklik yok.</p>', bolum = (renk, zemin, baslik, ic) => `<div style="margin:18px 0 0;padding:14px 16px;border:1px solid ${renk};border-left:5px solid ${renk};border-radius:8px;background:${zemin}"><h2 style="font-size:17px;margin:0">${baslik}</h2>${ic}</div>`;
    const F = v.fide, Sr = v.serinova, Bk = v.bitkim, Bh = v.bahcekulesi;
    // Bahçe Kulesi (bahcekulesi.com): 3 sitede otomatik yapılanlar, onay bekleyenler, yeniler, sorunlar
    let bhi = Bh ? durum(Bh, 'Bahçe Kulesi') : '', bhn = 0;
    if (Bh && Bh.yeni) { const M = Bh.magaza || {}, yap = Object.values(M).flatMap((m) => (m.degisen || []).map((x) => ({ ad: `${m.ad}: ${x.ad}`, d: x.d }))), so = [...(Bh.guvenli === false ? [{ ad: 'Tur eksik okundu, hiçbir siteye yazılmadı', d: Bh.neden || '' }] : []), ...Object.values(M).filter((m) => m.hata || m.dogrulama || m.durduruldu).map((m) => ({ ad: m.ad, d: m.hata || m.durduruldu || (m.dogrulama || []).join(' · ') }))];
      const yeniB = (Bh.yeniBildir || []).map((y) => ({ ad: y.ad, d: `${y.tur === 'set' ? 'yeni (kapsam dışı olabilir)' : 'yeni ' + y.tur} · ${y.fiyat} TL` }));
      bhn = yap.length + (Bh.onay || []).length + (Bh.bk || []).length + yeniB.length + (Bh.kalkan || []).length + so.length;
      bhi += (!Bh.uygula ? '<p style="margin:8px 0 0;font-size:13px;color:#7a5200">Yalnız rapor modu: aşağıdakiler henüz uygulanmadı (panelden açılır).</p>' : '') + (bhn ? tablo('Sorunlar', so) + tablo('bahcekulesi.com\'da değişenler', Bh.bk) + tablo(Bh.uygula ? '3 sitede otomatik yapılanlar' : '3 sitede yapılacaklar (yalnız rapor)', yap) + tablo('Onay bekleyen fiyatlar', Bh.onay, 'Fark çok büyük olduğu için otomatik uygulanmadı.') + tablo('bahcekulesi.com\'da kaldırılanlar', Bh.kalkan) + tablo('Yeni ürünler (otomatik eklenmez)', yeniB) : bos); }
    // Fideler
    let fi = durum(F, 'Fideler'), fn = 0;
    const pm = (F) => F.pm || [], yeniF = (F) => (F.yeni_fide || F.yeniler || []).filter((y) => !pm(F).some((x) => x.sku === y.sku)).map((y) => ({ ...y, d: `Bizde yok · ${y.fiyat} TL` }));
    if (F && F.yeni) {
      fn = pm(F).length + yeniF(F).length + (F.degisen || []).length; }
    if (F) { const I = F.ikas || {}, ik = I.kayit || [], ek = I.eksik || [], so = I.sorun || [];
      fn += ik.length + ek.length + so.length;
      fi += (F.yeni && (pm(F).length || yeniF(F).length || (F.degisen || []).length)) || ik.length || ek.length || so.length
        ? tablo('Sorunlar', so, 'Ayrıntı ve durum panelde: Ayarlar › Otomasyonlar › Fide eşitleme.') + (F.yeni ? tablo('Perlit Market\'te değişen fideler', pm(F)) + tablo('Eklenmesi gereken fideler (Tohum Express)', yeniF(F)) + tablo('Tohum Express\'te otomatik yapılanlar', F.degisen) : '') + tablo('HasTürk ve Tarım Dünyası\'nda otomatik yapılanlar', ik) + tablo('HasTürk ve Tarım Dünyası\'nda eklenmesi gereken fideler', ek)
        : (F.yeni ? bos : ''); }
    // Saksılar (Serinova)
    let si = durum(Sr, 'Serinova'), sn = 0;
    if (Sr && Sr.yeni) { const U = Sr.uygulanan || {}, diger = [...(Sr.kapanan || []), ...(Sr.acilan || []), ...(Sr.degisen || []), ...(Sr.yeni_kalem || Sr.yeniler || [])];
      const SF = (Sr.fiyat || {}), SI = Sr.ikas || [], sorun = [...(Sr.hatalar || []), ...(Sr.eksik || []), ...(SF.onay || []), ...SI.flatMap((m) => [...(m.bekleyen || []), ...(m.onay || [])])], ikasY = SI.flatMap((m) => [...(m.eklenen || []), ...(m.fiyat || []), ...(m.stok || [])].map((x) => ({ ...x, ad: m.ad + ': ' + x.ad })));
      sn = (U.stok || []).length + (U.onay || []).length + diger.length + (Sr.celiski || []).length + (SF.yapilan || []).length + (Sr.eklenen || []).length + sorun.length + ikasY.length;
      si += (Sr.guvenli === false ? `<p style="margin:8px 0 0;font-size:13px;color:#7a5200">Serinova sitesine bu turda tam ulaşılamadı (${(Sr.hata || []).length} sayfa okunamadı); okunabilenler güncellendi, okunamayan sayfaların ürünlerine dokunulmadı.</p>` : '')
        + (sn ? tablo('İlgi bekleyenler (hata, eksik ürün, fiyat kontrolü)', sorun) + tablo('Tohum Express\'e eklenen seçenekler', Sr.eklenen) + tablo('Tohum Express\'te güncellenen fiyatlar', SF.yapilan) + tablo('HasTürk ve Tarım Dünyası\'nda otomatik yapılanlar', ikasY) + tablo('Tohum Express\'te otomatik güncellenen stoklar', U.stok) + tablo('Elle kontrol edilecek stoklar', U.onay, 'Çok sayıda ürün birden kapanacağı için otomatik uygulanmadı.') + tablo('Bizde düzeltilmesi gerekenler', Sr.celiski, 'Serinova ile bizim stok durumumuz çelişiyor.') + tablo('Diğer sitede güncelleyin: Serinova\'da değişenler', diger, 'Kapanan, yeniden açılan, stoğu değişen ve yeni kalemler; stok kodu parantez içinde.') : bos)
        + tablo(`Bugün ${Sr.esik} adet ve altına inenler`, (Sr.esikAlti || []).filter((x) => x.yeniDustu)); }
    // Canlı bitkiler
    let bi = durum(Bk, 'Canlı bitki'), bn = 0;
    if (Bk && Bk.yeni) { const U = Bk.uygulanan || {};
      bn = (U.fiyat || []).length + (U.stok || []).length + (U.onay || []).length + (Bk.celiski || []).length + (Bk.kapanan || []).length + (Bk.acilan || []).length + (Bk.yeni_sayfa || Bk.yeniler || []).length;
      bi += bn ? tablo('Tohum Express\'te otomatik güncellenen fiyatlar', U.fiyat) + tablo('Tohum Express\'te otomatik güncellenen stoklar', U.stok) + tablo('Elle kontrol edilecek fiyatlar', U.onay, 'Fiyat farkı çok büyük olduğu için otomatik uygulanmadı.') + tablo('Bizde düzeltilmesi gerekenler (stok)', Bk.celiski) + tablo('Tedarikçide satışa kapananlar', Bk.kapanan) + tablo('Tedarikçide yeniden açılanlar', Bk.acilan) + tablo('Tedarikçide yeni ürün sayfaları', Bk.yeni_sayfa || Bk.yeniler) : bos; }
    const govde = `<h1 style="font-size:20px;margin:0 0 6px">Günlük tedarikçi raporu</h1>
<p style="margin:0">Fideler: <b>${F && F.yeni ? fn + ' değişiklik' : 'yeni tarama yok'}</b> · Saksılar (Serinova): <b>${Sr && Sr.yeni ? sn + ' değişiklik' : 'yeni tarama yok'}</b>${Bk ? ` · Canlı bitkiler: <b>${Bk.yeni ? bn + ' değişiklik' : 'yeni tarama yok'}</b>` : ''}${Bh ? ` · Bahçe Kulesi: <b>${Bh.yeni ? bhn + ' değişiklik' : 'yeni tarama yok'}</b>` : ''}</p>${tedarikExcel(v) ? '<p style="margin:6px 0 0;font-size:13px;color:#5b665c">Diğer sitede güncellenecek değişikliklerin tablosu ekteki Excel dosyasındadır.</p>' : ''}
${bolum('#1f6b3a', '#f3f8ef', 'Fideler (Perlit Market: Tohum Express, HasTürk, Tarım Dünyası)', fi)}
${bolum('#b0772a', '#fdf8f0', 'Saksılar (Serinova)', si)}
${Bk ? bolum('#5b7a99', '#f4f7fa', 'Canlı bitkiler', bi) : ''}
${Bh ? bolum('#6b5b99', '#f6f4fa', 'Bahçe Kulesi ürünleri (bahcekulesi.com: Tohum Express, HasTürk, Tarım Dünyası)', bhi) : ''}
${dugme(SITE + '/yonetim#ayarlar', 'Panelde otomasyonları aç')}`;
    return { konu: `Günlük tedarikçi raporu: fide ${F && F.yeni ? fn : '–'} · saksı ${Sr && Sr.yeni ? sn : '–'}${Bk ? ` · bitki ${Bk.yeni ? bn : '–'}` : ''}${Bh ? ` · bahçe kulesi ${Bh.yeni ? bhn : '–'}` : ''}`, html: kabuk('Günlük tedarikçi raporu', govde), ekler: [tedarikExcel(v)].filter(Boolean) }; // Excel eki: diğer sitede güncelleyecek ekibe doğrudan verilir
  },
  serinova_degisim(v) {
    const satir = (x) => `<tr><td style="padding:7px 0;border-bottom:1px solid #eef1ea">${esc(x.ad || '')}${x.sku ? ` <span style="color:#7a857b">(${esc(x.sku)})</span>` : ''}</td><td align="right" style="padding:7px 0 7px 10px;border-bottom:1px solid #eef1ea;font-weight:bold">${esc(x.d)}</td></tr>`;
    const tablo = (b, L, not, renk) => (L && L.length ? `<p style="margin:18px 0 6px;font-weight:bold${renk ? ';color:' + renk : ''}">${b} (${L.length})</p>${not ? `<p style="margin:0 0 6px;font-size:13px;color:#5b665c">${not}</p>` : ''}<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;border-top:1px solid #e6eadf">${L.slice(0, 200).map(satir).join('')}</table>${L.length > 200 ? `<p style="font-size:13px;color:#5b665c">… ve ${L.length - 200} satır daha (panelde tamamı).</p>` : ''}` : '');
    const I = v.ikas || [], Fy = v.fiyat || {}, U = v.uygulanan || {}, kirmizi = '#b42318';
    const ikasT = I.map((m) => (m.hata ? `<p style="margin:12px 0 0;color:${kirmizi}"><b>${esc(m.ad)}</b>: ${esc(m.hata)}</p>` : '') + (m.durduruldu ? `<p style="margin:12px 0 0;color:#7a5200"><b>${esc(m.ad)}</b>: ${esc(m.durduruldu)}</p>` : '')
      + tablo(`${esc(m.ad)}: otomatik eklenen seçenekler`, m.eklenen) + tablo(`${esc(m.ad)}: eklenemeyen seçenekler`, m.bekleyen, 'Elle eklenmeli.', kirmizi) + tablo(`${esc(m.ad)}: fiyatı elle kontrol edilecekler`, m.onay, null, '#7a5200')
      + tablo(`${esc(m.ad)}: güncellenen fiyatlar`, m.fiyat) + tablo(`${esc(m.ad)}: güncellenen stoklar`, m.stok)).join('');
    const sayi = (L) => (L || []).length, tFiyat = sayi(Fy.yapilan) + I.reduce((t, m) => t + sayi(m.fiyat), 0), tStok = sayi(U.stok) + I.reduce((t, m) => t + sayi(m.stok), 0);
    const tEk = sayi(v.eklenen) + I.reduce((t, m) => t + sayi(m.eklenen), 0), tSorun = sayi(v.hatalar) + sayi(v.eksik) + sayi(Fy.onay) + I.reduce((t, m) => t + sayi(m.bekleyen) + sayi(m.onay) + (m.hata || m.durduruldu ? 1 : 0), 0);
    const govde = `<h1 style="font-size:20px;margin:0 0 10px">Serinova stok ve fiyat takibi</h1>
<p style="margin:0 0 4px">Serinova'daki ${v.urun} sayfa tarandı: ${v.okunan} satış kalemi${v.ust ? ` ve ${v.ust} üst ürün sayfası` : ''}${v.ilk ? ' (ilk tarama)' : ''}. Fiyat kuralı: Serinova fiyatı × ${String(v.carpan || 1.25).replace('.', ',')}, kuruşa yuvarlanır.</p>
<p style="margin:0 0 4px"><b>${tEk}</b> seçenek eklendi · <b>${tFiyat}</b> fiyat ve <b>${tStok}</b> stok güncellendi (Tohum Express, HasTürk, Tarım Dünyası)${tSorun ? ` · <b style="color:${kirmizi}">${tSorun} konu ilgi bekliyor</b>` : ''}.</p>
${v.hata && v.hata.length ? `<p style="margin:6px 0 0;font-size:13px;color:#7a5200">${v.hata.length} Serinova sayfası okunamadı; o kalemlerin fiyat ve stoğuna dokunulmadı.</p>` : ''}
${tablo('Hatalar', v.hatalar, 'Otomasyon bu adımları tamamlayamadı.', kirmizi)}${tablo('Serinova\'da var, bizde yok', v.eksik, 'Otomatik eklenemedi; elle eklenmeli (satmadıklarımız Panel › Ayarlar › Otomasyonlar\'daki listeye yazılırsa bir daha bildirilmez).', kirmizi)}${tablo('Fiyatı elle kontrol edilecekler (Tohum Express)', Fy.onay, 'Serinova fiyatı bir turda %40\'tan fazla değişti; otomatik uygulanmadı. Bizdeki fiyat hedefe elle getirilirse kabul edilir.', '#7a5200')}${tablo('Elle kontrol edilecek stoklar', U.onay, 'Bir turda çok sayıda ürün birden kapanacağı için otomatik uygulanmadı (Serinova sitesinde geçici bir sorun olabilir).', '#7a5200')}
${tablo('Tohum Express\'e otomatik eklenen seçenekler', v.eklenen)}${ikasT}
${tablo('Tohum Express\'te güncellenen fiyatlar', Fy.yapilan)}${tablo('Tohum Express\'te otomatik güncellenen stoklar', U.stok)}${tablo('Bizde düzeltilmesi gerekenler', v.celiski, 'Serinova ile bizim stok durumumuz çelişiyor.')}${tablo('Satışa kapananlar', v.kapanan)}${tablo('Yeniden açılanlar', v.acilan)}${tablo('Yeni ürün ve seçenekler', v.yeni)}${tablo(`Stoğu ${v.esik} adet ve altında olanlar`, v.esikAlti)}${tablo('Stok adedi değişenler', v.degisen)}
${dugme(SITE + '/yonetim#ayarlar', 'Panelde Serinova takibini aç')}`;
    const n = (v.celiski || []).length + (v.kapanan || []).length + (v.acilan || []).length + (v.yeni || []).length;
    return { konu: `Serinova: ${tSorun ? tSorun + ' konu ilgi bekliyor · ' : ''}${tEk ? tEk + ' seçenek eklendi · ' : ''}${tFiyat} fiyat, ${tStok} stok güncellendi${n ? ' · ' + n + ' önemli değişiklik' : ''}`, html: kabuk('Serinova stok ve fiyat takibi', govde) };
  },

  bitkim_degisim(v) {
    const satir = (x) => `<tr><td style="padding:7px 0;border-bottom:1px solid #eef1ea">${esc(x.ad || '')}${x.sku ? ` <span style="color:#7a857b">(${esc(x.sku)})</span>` : ''}</td><td align="right" style="padding:7px 0 7px 10px;border-bottom:1px solid #eef1ea;font-weight:bold">${esc(x.d)}</td></tr>`;
    const tablo = (b, L, not) => (L && L.length ? `<p style="margin:18px 0 6px;font-weight:bold">${b} (${L.length})</p>${not ? `<p style="margin:0 0 6px;font-size:13px;color:#5b665c">${not}</p>` : ''}<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;border-top:1px solid #e6eadf">${L.slice(0, 200).map(satir).join('')}</table>${L.length > 200 ? `<p style="font-size:13px;color:#5b665c">… ve ${L.length - 200} satır daha (panelde tamamı).</p>` : ''}` : '');
    const govde = `<h1 style="font-size:20px;margin:0 0 10px">Canlı bitki tedarikçi takibi</h1>
<p style="margin:0 0 4px">Tedarikçideki ${v.urun} bitki sayfası ve ${v.okunan} seçenek tarandı${v.ilk ? ' (ilk tarama: bundan sonraki e-postalar bir önceki günle karşılaştırır)' : ''}. ${v.uygulanan && v.uygulanan.otomatik ? 'Fiyat (tedarikçi fiyatı × 1,25, sepet indirimi dahil) ve stok bizde otomatik güncellendi.' : 'Katalogda otomatik değişiklik yapılmadı.'}</p>
${v.hata && v.hata.length ? `<p style="margin:6px 0 0;font-size:13px;color:#7a5200">${v.hata.length} sayfa okunamadı; onlar için önceki bilgi kullanıldı.</p>` : ''}
<p style="margin:6px 0 0;font-size:13px;color:#5b665c">Tedarikçi sitesi stoğu en çok 10 gösterir: 10 adet "en az 10" demektir, gerçek stok daha fazla olabilir.</p>
${tablo('Otomatik güncellenen fiyatlar', (v.uygulanan || {}).fiyat)}${tablo('Otomatik güncellenen stoklar', (v.uygulanan || {}).stok)}${tablo('Elle kontrol edilecek fiyatlar', (v.uygulanan || {}).onay, 'Fiyat farkı çok büyük olduğu için otomatik uygulanmadı.')}${tablo('Bizde düzeltilmesi gerekenler (stok)', v.celiski, 'Tedarikçi ile bizim stok durumumuz çelişiyor.')}${tablo('Fiyatı değişenler', v.fiyat)}${tablo('Fiyatı hedefe uymayanlar', v.hedef, 'Hedef satış fiyatı: tedarikçinin müşteri fiyatı × 1,25 (sepet indirimi dahil).')}${tablo('Satışa kapananlar', v.kapanan)}${tablo('Yeniden açılanlar', v.acilan)}${tablo('Tedarikçide yeni ürün sayfaları', v.yeni)}
${dugme(SITE + '/yonetim#urunler', 'Panelde ürünleri aç')}`;
    const U = v.uygulanan || {}, n = (v.celiski || []).length + (v.fiyat || []).length + (v.kapanan || []).length + (v.acilan || []).length + (U.stok || []).length;
    return { konu: `Canlı bitki takibi: ${n ? n + ' değişiklik' : 'günlük rapor'}${(v.hedef || []).length ? ', ' + v.hedef.length + ' fiyat hedef dışı' : ''}`, html: kabuk('Canlı bitki takibi', govde) };
  },
  dusuk_stok(v) {
    const govde = `<h1 style="font-size:20px;margin:0 0 10px">Stoğu azalan ürünler</h1>
<p style="margin:0 0 12px">Stoğu ${v.esik} adet ve altında olan yayındaki ürünler (${v.liste.length}):</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;border-top:1px solid #e6eadf">${v.liste.slice(0, 200).map((x) => `<tr><td style="padding:7px 0;border-bottom:1px solid #eef1ea">${esc(x.ad)}${x.sku ? ` <span style="color:#7a857b">(${esc(x.sku)})</span>` : ''}</td><td align="right" style="padding:7px 0;border-bottom:1px solid #eef1ea;font-weight:bold;color:${x.stok <= 0 ? '#b42318' : '#7a5200'}">${x.stok <= 0 ? 'Tükendi' : x.stok + ' adet'}</td></tr>`).join('')}</table>
${dugme(SITE + '/yonetim#urunler', 'Panelde ürünleri aç')}`;
    return { konu: `Stok uyarısı: ${v.liste.length} ürün azaldı`, html: kabuk('Stok uyarısı', govde) };
  },
  yeni_siparis(o) {
    const govde = `<h1 style="font-size:20px;margin:0 0 10px">Yeni sipariş: #${o.no}</h1>
<p style="margin:0">${esc(o.musteri.ad)} · ${esc(o.musteri.tel)}${o.musteri.eposta ? ' · ' + esc(o.musteri.eposta) : ''}<br>Ödeme: ${o.odeme === 'ucretsiz' ? 'Ücretsiz (ödeme yok)' : o.odeme === 'kart' ? 'Kart' : 'Havale / EFT (ödeme bekleniyor)'}</p>
${kalemTablosu(o)}
<p style="margin:0 0 4px;font-weight:bold">Teslimat adresi</p><p style="margin:0;font-size:14px">${adresMetni(o.teslimat || {})}</p>
${o.not ? `<p style="margin:14px 0 0;font-size:14px"><b>Müşteri notu:</b> ${esc(o.not)}</p>` : ''}
${dugme(SITE + '/yonetim', 'Panelde aç')}`;
    return { konu: `Yeni sipariş #${o.no} · ${tl(o.toplam)}`, html: kabuk('Yeni sipariş', govde) };
  },
  iletisim(m) {
    const govde = `<h1 style="font-size:20px;margin:0 0 10px">İletişim formundan yeni mesaj</h1>
<p style="margin:0;font-size:14px"><b>${esc(m.ad)} ${esc(m.soyad)}</b><br>E-posta: ${esc(m.eposta)}<br>Telefon: ${esc(m.tel)}<br>Konu: ${esc(m.konu || '-')}${m.siparis ? '<br>Sipariş no: ' + esc(m.siparis) : ''}</p>
<div style="background:#f7f8f4;border-radius:10px;padding:14px 16px;margin:16px 0;white-space:pre-wrap;font-size:14.5px">${esc(m.mesaj)}</div>
<p style="margin:0;font-size:13px;color:#66725f">Bu e-postayı yanıtladığınızda yanıtınız doğrudan müşteriye gider.</p>${dugme(SITE + '/yonetim', 'Panelde aç')}`;
    return { konu: `İletişim formu: ${m.konu || 'Yeni mesaj'} · ${m.ad} ${m.soyad}`, html: kabuk('İletişim formu', govde), yanit: m.eposta };
  },
  kiralama_talep(x) {
    const sat = (a, b) => (b ? `<tr><td style="padding:6px 12px 6px 0;color:#66725f;white-space:nowrap;vertical-align:top">${a}</td><td style="padding:6px 0;font-weight:bold">${esc(b)}</td></tr>` : '');
    const sure = { gunluk: 'Günlük', haftalik: 'Haftalık', aylik: 'Aylık', proje: 'Proje bazlı' }[x.sure] || '', op = { operatorlu: 'Operatörlü', operatorsuz: 'Operatörsüz' }[x.operator] || 'Fark etmez';
    const govde = `<h1 style="font-size:20px;margin:0 0 10px">Yeni teklif talebi: ${esc(x.no)}</h1>
<table role="presentation" cellpadding="0" cellspacing="0" style="font-size:14.5px;margin:0 0 14px">${sat('Ürün', x.makine_ad)}${sat('Süre', sure)}${sat('Başlangıç', x.baslangic)}${sat('Teslim yeri', [x.il, x.ilce].filter(Boolean).join(' / '))}${x.operator ? sat('Operatör', op) : ''}${sat('Ad soyad', x.ad)}${sat('Firma', x.firma)}${sat('Telefon', x.tel)}${sat('E-posta', x.eposta)}</table>
${x.not ? `<div style="background:#f7f8f4;border-radius:10px;padding:14px 16px;margin:0 0 16px;white-space:pre-wrap;font-size:14.5px">${esc(x.not)}</div>` : ''}${dugme(SITE + '/yonetim#kiralama-talepleri', 'Panelde aç')}`;
    return { konu: `Teklif talebi ${x.no}: ${x.makine_ad} · ${x.ad}`, html: kabuk('Teklif talebi', govde), yanit: x.eposta || undefined };
  },
  ekim(u) {
    const tablo = (L) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #e6eadf;font-size:14px">${L.map((x) => `<tr><td style="padding:10px 0;border-bottom:1px solid #e6eadf"><a href="https://tohumexpress.com/${esc(x.slug)}" style="color:#1f6b3a;font-weight:bold;text-decoration:none">${esc(x.ad)}</a><br><span style="color:#3b4a3c">${esc(x.is)}${x.not ? ' · ' + esc(x.not) : ''}</span><br><span style="color:#66725f">${[x.derinlik && 'Ekim derinliği ' + x.derinlik, x.cimlenme && 'çimlenme ' + x.cimlenme].filter(Boolean).map(esc).join(' · ')}</span></td></tr>`).join('')}</table>`;
    const ad = (u.ad || '').split(' ')[0];
    const govde = `<h1 style="font-size:21px;margin:0 0 10px">${esc(u.ay)} ayında ne ekilir?</h1>
<p style="margin:0 0 14px">${ad ? 'Merhaba ' + esc(ad) + ',' : 'Merhaba,'}<br>Bu ay ekim ya da dikim zamanı gelen tohumları sizin için derledik.</p>
${u.kalemler && u.kalemler.length ? `<p style="margin:0 0 6px;font-weight:bold">Sizin tohumlarınız</p><p style="margin:0 0 8px;color:#66725f;font-size:13.5px">Daha önce aldığınız tohumlardan ekim zamanı gelenler:</p>${tablo(u.kalemler)}${dugme('https://tohumexpress.com/hesabim#tohumlar', 'Ekim takvimimi gör')}` : ''}
${u.genel && u.genel.length ? `<p style="margin:${u.kalemler && u.kalemler.length ? '22px' : '0'} 0 8px;font-weight:bold">Bu ay ekim zamanı gelen diğer tohumlar</p>${tablo(u.genel)}${dugme('https://tohumexpress.com/#planla', 'Bu ay ne ekilir?')}` : ''}`;
    return { konu: u.kalemler && u.kalemler.length ? `${u.ay} ayında ekim zamanı gelen tohumlarınız` : `${u.ay} ayında ne ekilir? Ekim zamanı gelen tohumlar`, html: kabuk('Ekim takvimi', govde, `Bu e-postayı ekim hatırlatmaları ve yeni ürünlerle ilgili bilgilendirmeye onay verdiğiniz için aldınız. <a href="${esc(u.ayril)}" style="color:#1f6b3a">E-postaları kapat</a><br>`) };
  },
  dogrula(u) {
    const govde = `<h1 style="font-size:21px;margin:0 0 10px">E-posta adresinizi doğrulayın</h1>
<p style="margin:0 0 6px">Merhaba ${esc((u.ad || '').split(' ')[0])},</p>
<p style="margin:0">Tohum Express üyeliğiniz oluşturuldu. Önceki siparişlerinizin hesabınıza bağlanması, mağaza puanınızı ve kuponlarınızı görebilmeniz için e-posta adresinizi doğrulayın.</p>
${dugme(u.baglanti, 'E-postamı doğrula')}
<p style="margin:18px 0 0;font-size:13.5px;color:#66725f">Bu üyeliği siz oluşturmadıysanız bu e-postayı dikkate almayın; adresiniz doğrulanmadan hesap siparişlerinize ve puanınıza erişemez.</p>`;
    return { konu: 'Tohum Express: e-posta adresinizi doğrulayın', html: kabuk('E-posta doğrulama', govde) };
  },
  sifre(u) {
    const govde = `<h1 style="font-size:21px;margin:0 0 10px">Şifrenizi yenileyin</h1>
<p style="margin:0 0 6px">Merhaba ${esc((u.ad || '').split(' ')[0])},</p>
<p style="margin:0">Tohum Express hesabınız için şifre yenileme isteği aldık. Aşağıdaki düğmeyle yeni şifrenizi belirleyebilirsiniz. Bağlantı 1 saat geçerlidir ve bir kez kullanılabilir.</p>
${dugme(u.baglanti, 'Yeni şifre belirle')}
<p style="margin:18px 0 0;font-size:13.5px;color:#66725f">Bu isteği siz yapmadıysanız bu e-postayı dikkate almayın; şifreniz değişmez.</p>`;
    return { konu: 'Tohum Express şifre yenileme', html: kabuk('Şifre yenileme', govde) };
  },
  hosgeldin(u) {
    const govde = `<h1 style="font-size:21px;margin:0 0 10px">Tohum Express'e hoş geldiniz</h1>
<p style="margin:0 0 6px">Merhaba ${esc((u.ad || '').split(' ')[0])},</p>
<p style="margin:0">Üyeliğiniz oluşturuldu. Hesabınızdan siparişlerinizi ve kargo durumunu takip edebilir, adres bilgilerinizi kaydedip sonraki siparişlerinizi daha hızlı verebilirsiniz.</p>
${dugme(SITE + '/hesabim', 'Hesabıma git')}
<p style="margin:18px 0 0;font-size:14px">Ekim, bakım ve hasat rehberlerimiz <a href="${SITE}/blog" style="color:#1f6b3a">blogumuzda</a>.</p>`;
    return { konu: "Tohum Express'e hoş geldiniz", html: kabuk('Hoş geldiniz', govde, 'Bu e-postayı tohumexpress.com\'da üyelik oluşturduğunuz için aldınız.<br>') };
  },
  puan(v) {
    const ad = esc(String(v.ad || '').split(' ')[0]);
    const gir = v.tip === 'davet' ? `Davet ettiğiniz arkadaşınızın ilk siparişi teslim edildi, teşekkür ederiz. Davet ödülü olarak` : v.tip === 'sadakat' ? `#${esc(v.no)} numaralı siparişiniz teslim edildi, bizi tercih ettiğiniz için teşekkür ederiz. Siparişinizin %${esc(v.oran)}'si kadar` : `Yorumunuz yayınlandı, teşekkür ederiz. ${esc(v.neden || '')}`;
    const govde = `<h1 style="font-size:21px;margin:0 0 10px">${tl(v.tutar)} mağaza puanı kazandınız</h1>
<p style="margin:0 0 6px">Merhaba ${ad},</p>
<p style="margin:0">${gir} hesabınıza <b>${tl(v.tutar)}</b> mağaza puanı tanımlandı. Güncel puanınız: <b>${tl(v.bakiye)}</b>.</p>
<p style="margin:12px 0 0">Puanınızı bir sonraki siparişinizde, hesabınıza giriş yaptıktan sonra ödeme sayfasında "Mağaza puanımı kullan" seçeneğiyle kullanabilirsiniz. Hesabınız yoksa bu e-posta adresiyle üye olmanız yeterli.</p>
${dugme(SITE + '/hesabim', 'Puanımı gör')}`;
    return { konu: 'Hesabınıza ' + tl(v.tutar) + ' mağaza puanı tanımlandı', html: kabuk('Mağaza puanı', govde) };
  },
  soru_yeni(v) {
    const govde = `<h1 style="font-size:21px;margin:0 0 10px">Yeni ürün sorusu</h1>
<p style="margin:0 0 6px"><b>${esc(v.urun_ad || v.slug)}</b></p>
<p style="margin:0 0 12px;padding:12px 14px;background:#f4f6f3;border-radius:10px">${esc(v.soru)}</p>
<p style="margin:0;font-size:14px;color:#4a5560">${esc(v.ad || 'Ad belirtilmedi')}${v.eposta ? ' · ' + esc(v.eposta) : ''}${v.tel ? ' · ' + esc(v.tel) : ''}</p>
${dugme(SITE + '/yonetim#soru-cevap', 'Panelde yanıtla')}`;
    return { konu: 'Yeni ürün sorusu: ' + String(v.urun_ad || v.slug).slice(0, 60), html: kabuk('Ürün sorusu', govde), yanit: v.eposta || undefined };
  },
  soru_cevap(v) {
    const govde = `<h1 style="font-size:21px;margin:0 0 10px">Sorunuz yanıtlandı</h1>
<p style="margin:0 0 6px">Merhaba ${esc(String(v.ad || '').split(' ')[0])},</p>
<p style="margin:0 0 12px"><b>${esc(v.urun_ad || '')}</b> hakkında sorduğunuz soruyu yanıtladık.</p>
<p style="margin:0 0 4px;font-size:13px;color:#66725f">Sorunuz</p><p style="margin:0 0 12px;padding:12px 14px;background:#f4f6f3;border-radius:10px">${esc(v.soru)}</p>
<p style="margin:0 0 4px;font-size:13px;color:#66725f">Yanıtımız</p><p style="margin:0 0 4px;padding:12px 14px;background:#ecf7ef;border-radius:10px">${esc(v.cevap).replace(/\n/g, '<br>')}</p>
${dugme(SITE + '/' + encodeURI(v.slug || ''), 'Ürünü görüntüle')}`;
    return { konu: 'Sorunuz yanıtlandı: ' + String(v.urun_ad || '').slice(0, 60), html: kabuk('Sorunuz yanıtlandı', govde) };
  },
  bayi_basvuru(v) {
    const govde = `<h1 style="font-size:21px;margin:0 0 10px">Yeni bayi başvurusu</h1>
<p style="margin:0">${esc(v.firma)} · ${esc(v.ad)} · ${esc(v.eposta)} · ${esc(v.tel || '')} · ${esc(v.il || '')}</p>${v.not ? `<p style="margin:10px 0 0;padding:12px 14px;background:#f4f6f3;border-radius:10px">${esc(v.not)}</p>` : ''}
${dugme(SITE + '/yonetim#bayi', 'Başvuruyu incele')}`;
    return { konu: 'Yeni bayi başvurusu: ' + String(v.firma || '').slice(0, 60), html: kabuk('Bayi başvurusu', govde), yanit: v.eposta || undefined };
  },
  bayi_onay(v) {
    const govde = `<h1 style="font-size:21px;margin:0 0 10px">Bayi hesabınız açıldı</h1>
<p style="margin:0 0 6px">Merhaba ${esc(String(v.ad || '').split(' ')[0])},</p>
<p style="margin:0">${esc(v.firma || '')} için bayi başvurunuz onaylandı. Bu e-posta adresiyle giriş yaptığınızda ürün sayfalarında bayi fiyatınızı görürsünüz; indiriminiz ödeme sayfasında uygulanır.${+v.min ? ` Bayi siparişlerinde en az sipariş tutarı ${tl(v.min)}'dir.` : ''}</p>
<p style="margin:12px 0 0;font-size:14px;color:#4a5560">Hesabınız yoksa bu e-posta adresiyle üye olmanız yeterlidir.</p>
${dugme(SITE + '/giris', 'Giriş yap')}`;
    return { konu: 'Bayi hesabınız açıldı', html: kabuk('Bayi hesabı', govde) };
  },
  kupon(v) {
    const son = new Date(v.son).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
    const govde = `<h1 style="font-size:21px;margin:0 0 10px">Bir sonraki siparişinize %${esc(v.oran)} indirim</h1>
<p style="margin:0 0 6px">Merhaba ${esc(String(v.ad || '').split(' ')[0])},</p>
<p style="margin:0">#${esc(v.no)} numaralı siparişinizi bizden aldığınız için teşekkür ederiz. Bir sonraki siparişinizde kullanabilmeniz için size özel, tek kullanımlık bir indirim kuponu tanımladık.</p>
<p style="margin:16px 0;text-align:center"><span style="display:inline-block;border:2px dashed #1f6b3a;border-radius:12px;padding:12px 22px;font-size:20px;font-weight:bold;letter-spacing:2px;color:#1f6b3a">${esc(v.kod)}</span></p>
<p style="margin:0;font-size:14px;color:#4a5560">Kupon yalnız bu e-posta adresiyle (${esc(v.eposta)}) verilen siparişte geçerlidir, bir kez kullanılabilir ve ${son} tarihine kadar geçerlidir. Ödeme sayfasında "İndirim kuponu" alanına yazmanız yeterli.</p>
${v.yorum ? `<p style="margin:14px 0 0;font-size:14px">Aldığınız ürünlere yazdığınız ilk yorum onaylandığında bir kerelik <b>${tl(v.yorum)}</b> mağaza puanı kazanırsınız.</p>` : ''}
${dugme(v._deg ? esc(v._deg) : SITE + '/hesabim#yorumlar', 'Ürünleri değerlendir')}`;
    return { konu: 'Size özel %' + v.oran + ' indirim kuponunuz', html: kabuk('İndirim kuponu', govde, 'Bu e-postayı Tohum Express\'ten verdiğiniz sipariş nedeniyle aldınız.<br>') };
  },
};

// Olay e-postası: ayar yoksa ya da olay kapalıysa sessizce geçer; sonuç günlüğe yazılır. ctx.waitUntil içinde çağrılır.
// Siparişe bağlı e-posta kaydı (panelde sipariş zaman çizelgesi ve önizleme): "eposta-sip:<no>" [{ id, t, tur, konu, kime, ok }], "eposta-html:<no>:<id>"
// ---- E-posta takibi: gönderildi / açıldı / tıklandı (yalnız müşteriye giden e-postalar) ----
// Açılma: e-postanın sonuna 1x1 görünmez görsel; tıklama: bağlantılar /ep/t/<id>/<n> üzerinden asıl adrese yönlenir (adresler kayıtta durur, açık yönlendirme yok).
// Not: Apple Mail gizlilik koruması görselleri önceden indirebilir; Gmail görselleri kendi sunucusundan çeker. "Açıldı" kesin değil, yaklaşık bir işarettir.
const IZ_TTL = 400 * 86400;
function izHazirla(html) {
  const id = [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, '0')).join(''), L = [];
  let h = String(html || '').replace(/href="(https?:\/\/[^"]+)"/gi, (m, u) => { if (/\/api\/uye\/ayril|unsubscribe/i.test(u)) return m; const ac = u.replace(/&amp;/g, '&'); let n = L.indexOf(ac); if (n < 0) { n = L.length; L.push(ac); } return `href="${SITE}/ep/t/${id}/${n}"`; });
  const piksel = `<img src="${SITE}/ep/o/${id}.gif" width="1" height="1" alt="" style="display:block;width:1px;height:1px;border:0;opacity:0">`;
  h = /<\/body>/i.test(h) ? h.replace(/<\/body>(?![\s\S]*<\/body>)/i, piksel + '</body>') : h + piksel;
  return { id, html: h, linkler: L };
}
async function izKaydet(env, iz, tur) { try { await env.SIPARIS.put('eposta-iz:' + iz.id, JSON.stringify({ t: new Date().toISOString(), tur: tur || '', linkler: iz.linkler, acilma: [], tik: [] }), { expirationTtl: IZ_TTL }); } catch (e) {} }
export async function epostaIzOku(env, id) { if (!/^[a-f0-9]{24}$/.test(String(id || ''))) return null; const x = await env.SIPARIS.get('eposta-iz:' + id, 'json'); if (!x) return null;
  return { gonderildi: x.t, acildi: x.acilma[0] || null, acilma_sayisi: x.acilma_n || x.acilma.length, tiklandi: x.tik[0] ? x.tik[0].t : null, tik_sayisi: x.tik_n || x.tik.length, son_acilma: x.acilma[x.acilma.length - 1] || null }; }
const GIF = Uint8Array.from(atob('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'), (c) => c.charCodeAt(0));
// Herkese açık uçlar: /ep/o/<id>.gif (açılma), /ep/t/<id>/<n> (tıklama)
export async function epostaIzIstek(req, env, p, ctx) {
  let m = p.match(/^\/ep\/o\/([a-f0-9]{24})\.gif$/);
  if (m) { const id = m[1], is = (async () => { try { const k = 'eposta-iz:' + id, x = await env.SIPARIS.get(k, 'json'); if (!x) return; const t = new Date().toISOString(); x.acilma_n = (x.acilma_n || x.acilma.length) + 1; if (x.acilma.length < 20) x.acilma.push(t); else x.acilma[19] = t; await env.SIPARIS.put(k, JSON.stringify(x), { expirationTtl: IZ_TTL }); } catch (e) {} })();
    if (ctx && ctx.waitUntil) ctx.waitUntil(is); else await is;
    return new Response(GIF, { headers: { 'Content-Type': 'image/gif', 'Cache-Control': 'no-store, no-cache, must-revalidate, private', 'X-Robots-Tag': 'noindex' } }); }
  m = p.match(/^\/ep\/t\/([a-f0-9]{24})\/(\d{1,3})$/);
  if (m) { const k = 'eposta-iz:' + m[1], x = await env.SIPARIS.get(k, 'json'); const hedef = x && x.linkler && x.linkler[+m[2]];
    if (!hedef || !/^https?:\/\//i.test(hedef)) return Response.redirect(SITE + '/', 302);
    const is = (async () => { try { const t = new Date().toISOString(); x.tik_n = (x.tik_n || x.tik.length) + 1; if (x.tik.length < 20) x.tik.push({ t, n: +m[2] }); if (!x.acilma.length) { x.acilma.push(t); x.acilma_n = (x.acilma_n || 0) + 1; } await env.SIPARIS.put(k, JSON.stringify(x), { expirationTtl: IZ_TTL }); } catch (e) {} })();
    if (ctx && ctx.waitUntil) ctx.waitUntil(is); else await is;
    return new Response(null, { status: 302, headers: { Location: hedef, 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } }); }
  return null;
}

export const EPOSTA_AD = { musteri_yorum: 'Değerlendirme isteği', musteri_siparis: 'Sipariş oluşturuldu', musteri_kargo: 'Sipariş kargolandı', musteri_teslim: 'Sipariş teslim edildi', musteri_iptal: 'Sipariş iptal edildi', havale_hatirlat: 'Havale ödeme hatırlatması', yeni_siparis: 'Yeni sipariş bildirimi (mağaza)', yorum: 'Yorum isteği', puan: 'Mağaza puanı', kupon: 'İndirim kuponu', iade: 'İade', iptal: 'Sipariş iptal edildi' };
async function sipEpostaKaydet(env, no, k, html) {
  try { const id = Date.now().toString(36), key = 'eposta-sip:' + no, L = (await env.SIPARIS.get(key, 'json')) || [];
    L.push({ id, t: new Date().toISOString(), ...k }); await env.SIPARIS.put(key, JSON.stringify(L.slice(-60)), { expirationTtl: 400 * 86400 });
    await env.SIPARIS.put('eposta-html:' + no + ':' + id, String(html || '').slice(0, 400000), { expirationTtl: 400 * 86400 }); } catch (e) {}
}
export async function sipEpostalari(env, no) { return (await env.SIPARIS.get('eposta-sip:' + no, 'json')) || []; }
export async function sipEpostaHtml(env, no, id) { return env.SIPARIS.get('eposta-html:' + no + ':' + String(id).replace(/[^a-z0-9]/g, '')); }
// Pazarlama e-postası (kampanya / otomasyon): mağaza kabuğu + ayrılma bağlantısı; { ok, hata }
export async function pazarlamaEpostasi(env, { kime, konu, govde, alt }) {
  const a = await ayarOku(env); if (!hazir(a)) return { ok: false, hata: 'E-posta (SMTP) ayarı yapılmamış' };
  const html = kabuk(konu, govde, alt), iz = izHazirla(html);
  try { await smtpGonder(a, { kime, konu, html: iz.html, metin: duzMetin(html) }); await izKaydet(env, iz, 'pazarlama'); return { ok: true, html, iz: iz.id }; } catch (e) { return { ok: false, hata: String(e.message || e).slice(0, 200) }; }
}
export const epostaDugme = (href, yazi) => dugme(href, yazi);
// Şablon testi (panel › Mesaj şablonları): hazır HTML'i verilen adrese gönderir; { ok, hata }
export async function testEpostasi(env, kime, konu, html) {
  const a = await ayarOku(env); if (!hazir(a)) return { ok: false, hata: 'E-posta (SMTP) ayarı yapılmamış' };
  kime = kime || a.bildirim || a.gonderen || a.kullanici; if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(kime || '')) return { ok: false, hata: 'Geçerli bir e-posta adresi girin' };
  try { await smtpGonder(a, { kime, konu, html, metin: duzMetin(html) }); await gunluge(env, { tur: 'test', kime, ok: true }); return { ok: true }; } catch (e) { return { ok: false, hata: String(e.message || e).slice(0, 200) }; }
}
const MAGAZAYA = ['yeni_siparis', 'iletisim', 'kiralama_talep', 'dusuk_stok', 'fide_degisim', 'fide_uyari', 'bahcekulesi_uyari', 'serinova_degisim', 'bitkim_degisim', 'tedarik_ozet', 'stok_tahmin', 'soru_yeni', 'bayi_basvuru']; // mağazanın kendisine giden bildirimler: takip yok
// Geçici SMTP hatasında (bağlantı koptu, zaman aşımı; ileti sunucuya geçmeden) e-posta KV'de sıraya alınır, saatlik zamanlayıcı 24 saat boyunca yeniden dener
const BEKLE = 'eposta-bekle:', BEKLE_YOK = ['test', 'sifre', 'dogrula'], BEKLE_MAX = 12;
async function siradanSil(env, tur, no) {
  try { for (const k of (await env.SIPARIS.list({ prefix: BEKLE, limit: 100 })).keys) { const b = await env.SIPARIS.get(k.name, 'json'); if (b && b.tur === tur && b.veri && String(b.veri.no) === String(no)) await env.SIPARIS.delete(k.name); } } catch (e) {}
}
export async function epostaYenidenDene(env) {
  // Sırayı tek tek (paralel değil) gönderir: aynı çalışmada çok sayıda açık bağlantı olunca Cloudflare en eski bağlantıyı keser
  // ("Stream was cancelled"); SMTP bağlantısı bu yüzden kopuyordu. Ayrı 5 dakikalık zamanlayıcıda (yalnız bu iş) çalışır.
  try { const L = (await env.SIPARIS.list({ prefix: BEKLE, limit: 50 })).keys; let n = 0;
    for (const k of L) { if (n >= 20) break; const b = await env.SIPARIS.get(k.name, 'json'); if (!b) continue; if (!b.deneme && Date.now() - Date.parse(b.ilk) < 2 * 60e3) continue; // yeni yazılan: gönderimi hâlâ sürüyor olabilir
      if (b.isleniyor && Date.now() - Date.parse(b.isleniyor) < 4 * 60e3) continue; // başka bir çalışma şu an gönderiyor
      n++; await env.SIPARIS.put(k.name, JSON.stringify({ ...b, isleniyor: new Date().toISOString() }), { expirationTtl: 2 * 86400 });
      const r = await epostaOlay(env, b.tur, b.veri, b);
      if (r === 'bekle' && (b.deneme || 0) + 1 < BEKLE_MAX && Date.now() - Date.parse(b.ilk) < 30 * 3600e3) await env.SIPARIS.put(k.name, JSON.stringify({ ...b, isleniyor: null, deneme: (b.deneme || 0) + 1, son: new Date().toISOString() }), { expirationTtl: 2 * 86400 });
      else await env.SIPARIS.delete(k.name); } } catch (e) {}
}
// Müşteriye giden e-postalar göndermeden ÖNCE sıraya yazılır (giden kutusu): sunucu yavaş yanıt verip çalışma süresi
// dolsa da e-posta kaybolmaz, saatlik zamanlayıcı yeniden dener. Başarı ya da kalıcı hatada sıradan silinir.
// opt.elle: panelden elle gönderim (otomatik e-posta ayarı kapalı olsa da gönderir; sonuç beklenir; { ok, hata } döner)
export async function epostaOlay(env, tur, veri, _bekle, opt) {
  const elle = !!(opt && opt.elle); let kuyruk = null;
  try {
    const a = await ayarOku(env); if (!hazir(a)) return elle ? { ok: false, hata: 'E-posta (SMTP) ayarı yapılmamış' } : undefined;
    if (!elle && a.olay && a.olay[tur] === false) return;
    const kime = tur === 'kiralama_talep' && veri && ePostaMi(veri._kime) ? veri._kime : MAGAZAYA.includes(tur) ? (a.bildirim || a.gonderen || a.kullanici) : ['hosgeldin', 'sifre', 'dogrula', 'ekim', 'puan', 'kupon', 'tedarikci_siparis', 'soru_cevap', 'bayi_onay'].includes(tur) ? veri.eposta : veri.musteri && veri.musteri.eposta;
    if (!ePostaMi(kime)) return elle ? { ok: false, hata: 'Müşterinin geçerli bir e-posta adresi yok' } : undefined;
    if (!_bekle && !elle && !BEKLE_YOK.includes(tur)) { kuyruk = BEKLE + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); try { await env.SIPARIS.put(kuyruk, JSON.stringify({ tur, veri, ilk: new Date().toISOString(), deneme: 0 }), { expirationTtl: 2 * 86400 }); } catch (e) { kuyruk = null; } }
    if (tur === 'musteri_siparis' && veri && veri.musteri && veri.musteri.eposta) { try { veri = { ...veri, _hesapYok: !(await env.SIPARIS.get('uye:' + String(veri.musteri.eposta).trim().toLocaleLowerCase('tr').slice(0, 160))) }; } catch (e) {} }
    if ((tur === 'musteri_yorum' || tur === 'musteri_teslim') && veri && veri.no && veri.musteri) { try { veri = { ...veri, _deg: await degerlendirmeBaglantisi(env, veri.no, veri.musteri.eposta) }; } catch (e) {} } // girişsiz değerlendirme sayfası
    if (tur === 'kupon' && veri && veri.no && veri.eposta) { try { veri = { ...veri, _deg: await degerlendirmeBaglantisi(env, veri.no, veri.eposta) }; } catch (e) {} }
    let s = SABLON[tur](veri);
    { const MZ = await magazaAyar(env), MA = await mesajAyar(env); if (MA.eposta[tur]) s = epostaUygula(s, MA.eposta[tur], degiskenler(veri, MZ.tel)); s = { ...s, html: magazaUygula(s.html, MZ) }; } // Ayarlar › Mesaj şablonları ve Mağaza bilgileri
    let ok = true, hata = null; const iz = MAGAZAYA.includes(tur) || ['sifre', 'dogrula', 'tedarikci_siparis', 'test'].includes(tur) ? null : izHazirla(s.html); // gizli bağlantılı ve mağazaya giden e-postalar takip edilmez
    try { await smtpGonder(a, { kime, konu: s.konu, html: iz ? iz.html : s.html, metin: duzMetin(s.html), yanit: s.yanit, ekler: s.ekler }); if (kuyruk) { try { await env.SIPARIS.delete(kuyruk); } catch (e) {} kuyruk = null; } if (iz) await izKaydet(env, iz, tur); await gunluge(env, { tur, kime, ok: true, ref: veri.no || null, ...(iz ? { iz: iz.id } : {}) }); }
    catch (e) { ok = false; hata = String(e.message || e).slice(0, 300); await gunluge(env, { tur, kime, ok: false, hata, ref: veri.no || null, ...(_bekle ? { yeniden: (_bekle.deneme || 0) + 1 } : {}) });
      if (e && e.gecici && !BEKLE_YOK.includes(tur) && !elle) { if (_bekle) return 'bekle'; if (kuyruk) kuyruk = null; /* sırada kalır, saatlik yeniden denenir */ else try { await env.SIPARIS.put(BEKLE + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), JSON.stringify({ tur, veri, ilk: new Date().toISOString(), deneme: 0 }), { expirationTtl: 2 * 86400 }); } catch (e2) {} }
      else if (kuyruk) { try { await env.SIPARIS.delete(kuyruk); } catch (e2) {} kuyruk = null; } }
    if (elle && ok && veri && veri.no) await siradanSil(env, tur, veri.no); // elle gönderildi: sırada bekleyen aynı e-posta ikinci kez gitmesin
    if (veri.no && (ok || !_bekle)) await sipEpostaKaydet(env, veri.no, { tur, konu: s.konu, kime, ok, hata, ...(ok && iz ? { iz: iz.id } : {}), ...(ok && _bekle ? { yeniden: true } : {}), ...(elle ? { elle: true } : {}) }, s.html);
    return elle ? { ok, hata } : ok; // gönderildi mi (ayar kapalı / adres yok / hata: false ya da undefined)
  } catch (e) { /* e-posta hatası siparişi etkilemez */ if (elle) return { ok: false, hata: String((e && e.message) || e).slice(0, 200) }; }
}

const disa = (a) => ({ host: a.host || '', port: +a.port || 465, guvenlik: a.guvenlik || 'ssl', kullanici: a.kullanici || '', sifre_var: !!a.sifre, gonderen_ad: a.gonderen_ad || 'Tohum Express', gonderen: a.gonderen || '', yanit: a.yanit || '', bildirim: a.bildirim || '', olay: { ...Object.fromEntries(Object.keys(OLAYLAR).map((k) => [k, true])), ...(a.olay || {}) }, olaylar: OLAYLAR, hazir: hazir(a) });

// /eposta/ayar GET|PUT, /eposta/test POST { alici }, /eposta/gunluk GET
export async function epostaApi(req, env, p, j) {
  if (!p.startsWith('/eposta/')) return null;
  const a = await ayarOku(env);
  if (p === '/eposta/ayar' && req.method === 'GET') return j({ data: disa(a) });
  if (p === '/eposta/ayar' && req.method === 'PUT') {
    let v; try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); }
    const t = (x, n) => temiz(x).slice(0, n);
    if (v.host !== undefined) { const h = t(v.host, 120).toLowerCase(); if (h && !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(h)) return j({ hata: 'Sunucu adı geçersiz (ör. mail.tohumexpress.com)' }, 422); a.host = h; }
    if (v.port !== undefined) { const n = parseInt(v.port, 10); if (![465, 587, 2525].includes(n)) return j({ hata: 'Port 465 (SSL) ya da 587 (STARTTLS) olmalı' }, 422); a.port = n; }
    if (v.guvenlik !== undefined) a.guvenlik = v.guvenlik === 'starttls' ? 'starttls' : 'ssl';
    if (v.kullanici !== undefined) a.kullanici = t(v.kullanici, 160);
    if (v.sifre) a.sifre = String(v.sifre).slice(0, 200);
    if (v.gonderen_ad !== undefined) a.gonderen_ad = t(v.gonderen_ad, 80);
    for (const k of ['gonderen', 'yanit', 'bildirim']) if (v[k] !== undefined) { const e = t(v[k], 160); if (e && !ePostaMi(e)) return j({ hata: k + ' geçerli bir e-posta adresi olmalı' }, 422); a[k] = e; }
    if (v.olay && typeof v.olay === 'object') a.olay = Object.fromEntries(Object.keys(OLAYLAR).map((k) => [k, v.olay[k] !== false]));
    await env.SIPARIS.put(AYAR, JSON.stringify(a));
    return j({ data: disa(a) });
  }
  if (p === '/eposta/test' && req.method === 'POST') {
    let v; try { v = await req.json(); } catch (e) { v = {}; }
    if (!hazir(a)) return j({ hata: 'Önce sunucu, port, kullanıcı adı ve şifreyi kaydedin.' }, 412);
    const kime = temiz(v.alici) || a.bildirim || a.kullanici; if (!ePostaMi(kime)) return j({ hata: 'Test için geçerli bir alıcı adresi yazın.' }, 422);
    const html = kabuk('Test e-postası', `<h1 style="font-size:20px;margin:0 0 10px">E-posta ayarları çalışıyor</h1><p style="margin:0">Bu test e-postası Tohum Express yönetim panelinden gönderildi. Siparişler, kargo bildirimleri ve iletişim formu e-postaları bu ayarlarla gönderilecek.</p>`);
    try { await smtpGonder(a, { kime, konu: 'Tohum Express test e-postası', html, metin: duzMetin(html) }); await gunluge(env, { tur: 'test', kime, ok: true }); return j({ data: { gonderildi: true, kime } }); }
    catch (e) { await gunluge(env, { tur: 'test', kime, ok: false, hata: String(e.message || e).slice(0, 300) }); return j({ hata: String(e.message || e) }, 502); }
  }
  { const m = p.match(/^\/eposta\/iz\/([0-9a-f]{24})$/); if (m && req.method === 'GET') return j({ data: await epostaIzOku(env, m[1]) }); }
  if (p === '/eposta/gunluk' && req.method === 'GET') { const L = (await env.SIPARIS.get(GUNLUK, 'json')) || [];
    return j({ data: await Promise.all(L.map(async (x, i) => (x.iz && i < 30 ? { ...x, izd: await epostaIzOku(env, x.iz).catch(() => null) } : x))) }); }
  return null;
}
