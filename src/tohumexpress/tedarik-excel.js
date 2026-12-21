// Günlük tedarikçi raporunun Excel eki (kullanıcı isteği, 21 Aralık 2026): e-postadaki değişiklikler, diğer sitede güncelleyecek
// ekibe doğrudan verilebilsin diye tablo olarak. Sayfalar: Fideler (Perlit Market / HG Fide), Saksılar (Serinova), Canlı bitkiler.
// Her satır: kod, ürün, yapılacak iş, eski ve yeni değer (sayı), açıklama. Yalnız yeni taraması olan bölümler yazılır.
import { xlsx } from './xlsx.js';

const sayi = (s) => { const t = String(s || '').replace(/\./g, '').replace(',', '.'); const n = parseFloat(t); return Number.isFinite(n) ? n : ''; };
const BAS = ['Kod', 'Ürün', 'Yapılacak', 'Eski', 'Yeni', 'Açıklama'], GEN = [24, 64, 20, 10, 10, 48];

// Rapor satırındaki açıklamadan iş ve değerler: { is, eski, yeni }
export function cozumle(d, tur) {
  d = String(d || ''); let m;
  if ((m = /fiyat\s+(?:bizde\s+)?([\d.,]+)\s*(?:TL)?\s*(?:→|,\s*Perlit Market'te)\s*([\d.,]+)/i.exec(d))) return { is: 'Fiyat güncelle', eski: sayi(m[1]), yeni: sayi(m[2]) };
  if ((m = /Stok\s+(-?\d+)\s*→\s*(-?\d+)/i.exec(d))) return { is: +m[2] <= 0 ? 'Satışa kapat' : +m[1] <= 0 ? 'Satışa aç' : 'Stok güncelle', eski: +m[1], yeni: +m[2] };
  if ((m = /(-?\d+)\s*→\s*(-?\d+)\s*adet/.exec(d))) return { is: +m[2] <= 0 ? 'Satışa kapat' : 'Stok güncelle', eski: +m[1], yeni: +m[2] };
  if ((m = /Yeniden stokta\s*·\s*(\d+)/i.exec(d))) return { is: 'Satışa aç', eski: 0, yeni: +m[1] };
  if (/tükendi|kaldırıldı/i.test(d)) { m = /önceki\s+(\d+)/.exec(d); return { is: 'Satışa kapat', eski: m ? +m[1] : '', yeni: 0 }; }
  if ((m = /Yeni (?:fide|seçenek\/ürün)\s*·\s*([\d.,]+)/i.exec(d)) || (m = /Bizde yok\s*·\s*([\d.,]+)/i.exec(d))) return { is: 'Ürün ekle', eski: '', yeni: sayi(m[1]) };
  if (/Yeni ürün sayfası|Yeniden listelendi/i.test(d)) return { is: 'Ürün ekle', eski: '', yeni: '' };
  if (tur === 'fiyat') return { is: 'Fiyat güncelle', eski: '', yeni: '' };
  return { is: 'Kontrol et', eski: '', yeni: '' };
}
const satir = (x, ek) => { const c = cozumle(x.d, x.tur); return [x.sku || '', x.ad || '', c.is, c.eski, c.yeni, (ek ? ek + ': ' : '') + (x.d || '')]; };

export function tedarikSayfalari(v) {
  const S = [], F = v && v.fide, Sr = v && v.serinova, Bk = v && v.bitkim;
  if (F && F.yeni) {
    const pm = F.pm || [], yeni = (F.yeni_fide || F.yeniler || []).filter((y) => !pm.some((x) => x.sku === y.sku)).map((y) => ({ ...y, d: `Bizde yok · ${y.fiyat} TL` }));
    S.push({ ad: 'Fideler', basliklar: BAS, genislik: GEN, satirlar: [...pm.map((x) => satir(x, 'Perlit Market')), ...(F.elle || []).map((x) => satir(x, 'HG Fide')), ...yeni.map((x) => satir(x, 'Eklenecek'))] });
  }
  if (Sr && Sr.yeni) {
    const L = [...(Sr.kapanan || []), ...(Sr.acilan || []), ...(Sr.degisen || []), ...(Sr.yeni_kalem || Sr.yeniler || [])];
    S.push({ ad: 'Saksılar (Serinova)', basliklar: BAS, genislik: GEN, satirlar: L.map((x) => satir(x)) });
  }
  if (Bk && Bk.yeni) {
    const U = Bk.uygulanan || {}, L = [...(Bk.kapanan || []).map((x) => satir(x, 'Tedarikçide')), ...(Bk.acilan || []).map((x) => satir(x, 'Tedarikçide')), ...(U.fiyat || []).map((x) => satir(x)), ...(U.stok || []).map((x) => satir(x)), ...(Bk.yeni_sayfa || Bk.yeniler || []).map((x) => satir(x, 'Tedarikçide yeni'))];
    S.push({ ad: 'Canlı bitkiler', basliklar: BAS, genislik: GEN, satirlar: L });
  }
  return S.filter((x) => x.satirlar.length);
}

// E-posta eki; değişiklik yoksa null
export function tedarikExcel(v) {
  const S = tedarikSayfalari(v); if (!S.length) return null;
  return { ad: `tedarikci-raporu-${(v && v.gun) || new Date().toISOString().slice(0, 10)}.xlsx`, tur: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', veri: xlsx(S) };
}
