// Panel API: Ayarlar › Mesaj şablonları
//   GET  /settings/messages                 → e-posta ve SMS şablonları (varsayılan + özel)
//   PUT  /settings/messages {kanal, tur, konu?, baslik?, metin?}  (boş gönderilirse varsayılana döner)
//   POST /settings/messages/preview {kanal, tur, konu, baslik, metin} → örnek siparişle önizleme
//   POST /settings/messages/test {kanal, tur, kime} → örnek veriyle test gönderimi
import { SABLON, OLAYLAR, EPOSTA_AD, testEpostasi } from './eposta.js';
import { SMS_SABLON, SMS_OLAYLAR, smsGonder } from './sms.js';
import { mesajAyar, EPOSTA_DUZENLENIR, acilis, epostaUygula, degiskenler, doldur } from './mesaj.js';
import { magazaAyar, magazaUygula } from './magaza.js';

const ORNEK = () => ({ no: 10500, tarih: new Date().toISOString(), odeme: 'kart', durum: 'hazirlaniyor', toplam: 459.9, ara_toplam: 349.9, kargo: 110, indirim: 0,
  musteri: { ad: 'Ayşe Yılmaz', eposta: 'ornek@ornek.com', tel: '5550000000' }, teslimat: { ad: 'Ayşe Yılmaz', il: 'İstanbul', ilce: 'Kadıköy', mahalle: 'Moda Mah.', adres: 'Örnek Sk. No:1' },
  kalemler: [{ ad: 'Örnek ürün', adet: 1, birim: 349.9 }], kargo_bilgi: { carrier: 'Yurtiçi Kargo', tracking_number: '123456789', tracking_url: 'https://www.yurticikargo.com' },
  link: 'https://tohumexpress.com/ode/10500/ornek', tutar: 459.9, ad: 'Ayşe Yılmaz', eposta: 'ornek@ornek.com', baglanti: 'https://tohumexpress.com/hesabim', kod: 'ORNEK10', puan: 50, oran: 5, urun: 'Örnek ürün', iptal_neden: '', aciklama: '' });
const GERI = (t) => String(t || '').replace(/Ayşe Yılmaz/g, '{ad_soyad}').replace(/Ayşe/g, '{ad}').replace(/#?10500/g, (m) => (m[0] === '#' ? '#' : '') + '{siparis_no}').replace(/459,90 TL/g, '{tutar}').replace(/Yurtiçi Kargo/g, '{kargo_firma}').replace(/123456789/g, '{takip_no}');
const AD2 = { odeme_linki: 'Ödeme linki', tahsilat_linki: 'Özel tahsilat linki', odeme_alindi: 'Ödeme alındı', onsiparis_stok: 'Ön sipariş ürünü stokta', hosgeldin: 'Hoş geldiniz (yeni üyelik)', puan: 'Mağaza puanı kazanıldı', kupon: 'Müşteriye özel kupon', dogrula: 'E-posta doğrulama', sifre: 'Şifre sıfırlama' };
const EP = (tur) => { try { return SABLON[tur](ORNEK()); } catch (e) { return null; } };

export async function sablonApi(req, env, p, j) {
  if (!p.startsWith('/settings/messages')) return null;
  const MA = await mesajAyar(env, true), MZ = await magazaAyar(env);
  if (p === '/settings/messages' && req.method === 'GET') {
    const eposta = EPOSTA_DUZENLENIR.filter((t) => SABLON[t]).map((t) => { const s = EP(t), v = s ? acilis(s.html) : { baslik: '', metin: '' }; return { tur: t, ad: AD2[t] || EPOSTA_AD[t] || t, aciklama: OLAYLAR[t] || '', varsayilan: { konu: GERI(s ? s.konu : ''), baslik: GERI(v.baslik), metin: GERI(v.metin) }, ozel: MA.eposta[t] || null }; });
    const sms = Object.keys(SMS_SABLON).map((o) => ({ olay: o, ad: SMS_OLAYLAR[o] || o, varsayilan: SMS_SABLON[o]({ ad: 'Ayşe', no: '{siparis_no}', toplam: 0, kargo: '{kargo_firma}', takip: '{takip_no}', url: o === 'yorum' ? '{degerlendirme_link}' : '{takip_link}', odeme: 'kart' }).replace('0,00 TL', '{tutar}'), ozel: MA.sms[o] || null }));
    return j({ data: { eposta, sms, degiskenler: ['ad', 'ad_soyad', 'siparis_no', 'tutar', 'magaza', 'site', 'telefon', 'kargo_firma', 'takip_no', 'takip_link', 'degerlendirme_link'] } });
  }
  let v = {}; try { v = await req.json(); } catch (e) {}
  const temiz = (x, n) => String(x == null ? '' : x).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, n);
  if (p === '/settings/messages' && req.method === 'PUT') {
    const A = { eposta: { ...MA.eposta }, sms: { ...MA.sms } };
    if (v.kanal === 'eposta') { if (!EPOSTA_DUZENLENIR.includes(v.tur)) return j({ hata: 'Bu e-posta düzenlenemez.' }, 422);
      const o = { konu: temiz(v.konu, 160).trim(), baslik: temiz(v.baslik, 120).trim(), metin: temiz(v.metin, 3000).trim() }; Object.keys(o).forEach((k) => { if (!o[k]) delete o[k]; }); if (Object.keys(o).length) A.eposta[v.tur] = o; else delete A.eposta[v.tur]; }
    else if (v.kanal === 'sms') { if (!SMS_SABLON[v.tur]) return j({ hata: 'Bu SMS düzenlenemez.' }, 422); const m = temiz(v.metin, 900).trim(); if (m) A.sms[v.tur] = m; else delete A.sms[v.tur]; }
    else return j({ hata: 'kanal: eposta ya da sms' }, 422);
    await env.SIPARIS.put('ayar:mesaj', JSON.stringify(A)); await mesajAyar(env, true); return j({ data: { ok: true } });
  }
  const D = { ...degiskenler(ORNEK(), MZ.tel), degerlendirme_link: 'tohumexpress.com/d/10500/0123456789abcdef' };
  if (p === '/settings/messages/preview' && req.method === 'POST') {
    if (v.kanal === 'sms') { const t = temiz(v.metin, 900).trim(); const m = t ? doldur(t, D) : SMS_SABLON[v.tur] ? SMS_SABLON[v.tur]({ ad: 'Ayşe', no: 10500, toplam: 459.9, kargo: 'Yurtiçi Kargo', takip: '123456789', url: v.tur === 'yorum' ? D.degerlendirme_link : 'https://www.yurticikargo.com', odeme: 'kart' }) : ''; return j({ data: { metin: m, uzunluk: m.length, sms_adet: Math.max(1, Math.ceil(m.length / 155)) } }); }
    const s = EP(v.tur); if (!s) return j({ hata: 'Şablon bulunamadı' }, 404);
    const r = epostaUygula(s, { konu: temiz(v.konu, 160).trim(), baslik: temiz(v.baslik, 120).trim(), metin: temiz(v.metin, 3000).trim() }, D);
    return j({ data: { konu: r.konu, html: magazaUygula(r.html, MZ) } });
  }
  if (p === '/settings/messages/test' && req.method === 'POST') {
    if (v.kanal === 'sms') { const om = temiz(v.metin, 900).trim() || MA.sms[v.tur]; const t = (om ? doldur(om, D) : SMS_SABLON[v.tur]({ ad: 'Ayşe', no: 10500, toplam: 459.9, kargo: 'Yurtiçi Kargo', takip: '123456789', url: v.tur === 'yorum' ? D.degerlendirme_link : '', odeme: 'kart' })); const r = await smsGonder(env, v.kime, '[TEST] ' + t, 'test'); return r.ok ? j({ data: { ok: true } }) : j({ hata: r.hata }, 502); }
    const s0 = EP(v.tur); if (!s0) return j({ hata: 'Şablon bulunamadı' }, 404); const fo = { konu: temiz(v.konu, 160).trim(), baslik: temiz(v.baslik, 120).trim(), metin: temiz(v.metin, 3000).trim() }; const s = epostaUygula(s0, fo.konu || fo.baslik || fo.metin ? fo : MA.eposta[v.tur], D);
    const r = await testEpostasi(env, String(v.kime || '').trim(), '[TEST] ' + s.konu, magazaUygula(s.html, MZ)); return r && r.ok ? j({ data: { ok: true } }) : j({ hata: (r && r.hata) || 'Gönderilemedi' }, 502);
  }
  return j({ hata: 'uç nokta bulunamadı' }, 404);
}
