// Bilge Bey (tarım asistanı) bu sitede: Ürün Bul menüsünün "Bilge Bey" özelliği açıkken çalışır (varsayılan kapalı).
// Bilge Bey'in kendisi ayrı bir Worker'dadır (hasturk-arama, src/akbilge.js) ve ona HİÇ dokunulmaz: bu dosya yalnız
// müşterinin sorusunu sunucu tarafında oraya iletir ve cevaptaki HasTürk Gübre iletişim numarasını bu sitenin
// Mağaza bilgilerindeki numarayla değiştirir. Önerilen ürünleri Ürün Bul bileşeni zaten yalnız bu sitenin ürün
// listesinde varsa gösterir (bu sitede satılmayan ürün önerilmez).
//   POST /urunbul/ak     {q, p, g, on, ...}  → Bilge Bey cevabı
//   POST /urunbul/ak/oy  {q, oy, ...}        → "İşime yaradı" oyu
// Kişisel veri tutulmaz; soru metni Bilge Bey'in kendi kaydına "site" alanı bu sitenin adıyla düşer.
import { urunbulAyar } from './urunbul.js';
import { magazaAyar } from './magaza.js';

const UZAK = 'https://hasturk-arama.halilc2007.workers.dev';
// Bilge Bey'in izin verdiği kaynak (yalnız sunucudan sunucuya; tarayıcı bu isteği görmez)
const KAYNAK = 'https://www.hasturkgubre.com.tr';
const MAX = 40000;

export const bilgeAcik = (A) => !!(A && A.aktif !== false && A.ozellik && A.ozellik.bilge === true);

// Bu sitenin adı (Bilge Bey raporunda soruların hangi siteden geldiği ayrılsın): tohumexpress, ilaclamapompasi…
const siteAdi = (host) => String(host || '').toLowerCase().replace(/^www\./, '').split('.')[0].replace(/[^a-z0-9-]/g, '').slice(0, 30) || 'site';

// "0505 118 29 29" → { goster: '+90 505 118 29 29', rakam: '905051182929' }
export function telBicim(t) {
  let d = String(t || '').replace(/\D/g, '');
  if (d.startsWith('90') && d.length === 12) d = d.slice(2); else if (d.startsWith('0') && d.length === 11) d = d.slice(1);
  if (!/^5\d{9}$/.test(d)) return null;
  return { goster: `+90 ${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6, 8)} ${d.slice(8)}`, rakam: '90' + d };
}

// Cevap metnindeki HasTürk Gübre numarası (her yazılışıyla) → bu sitenin numarası. JSON metni üzerinde çalışır.
export function numaraDegistir(s, tel) {
  const t = telBicim(tel); if (!t || !s) return s;
  return String(s)
    .replace(/(?<!\d)(?:\+?90|0)?5537272929(?!\d)/g, t.rakam)
    .replace(/(?<![\d+])(?:\+90[\s-]?|0)?553[\s-]?727[\s-]?29[\s-]?29(?![\d])/g, t.goster);
}

const js = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });

export async function bilgeVekil(req, env, p, url) {
  if (p !== '/urunbul/ak' && p !== '/urunbul/ak/oy') return null;
  if (req.method !== 'POST') return js({ ok: false, why: 'yontem' }, 405);
  let A = null; try { A = await urunbulAyar(env); } catch (e) {}
  if (!bilgeAcik(A)) return js({ ok: false, why: 'kapali' }, 404);
  const ham = await req.text(); if (ham.length > MAX) return js({ ok: false, why: 'uzun' }, 413);
  let b; try { b = JSON.parse(ham); } catch (e) { return js({ ok: false, why: 'json' }, 400); }
  if (!b || typeof b !== 'object' || Array.isArray(b)) return js({ ok: false, why: 'json' }, 400);
  b.s = siteAdi(url && url.hostname);
  const istek = new Request(UZAK + (p === '/urunbul/ak/oy' ? '/ak/oy' : '/ak'), { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: KAYNAK }, body: JSON.stringify(b) });
  let r; try { r = await (env.BILGE && env.BILGE.fetch ? env.BILGE.fetch(istek) : fetch(istek)); } catch (e) { return js({ ok: false, why: 'baglanti' }, 502); }
  let govde = await r.text();
  let tel = ''; try { tel = (await magazaAyar(env)).tel || ''; } catch (e) {}
  govde = numaraDegistir(govde, tel);
  return new Response(govde, { status: r.status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
}
