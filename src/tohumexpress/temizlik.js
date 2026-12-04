// Güvenli HTML: yalnız izin verilen etiket ve öznitelikler kalır (ürün açıklaması, kurumsal sayfalar).
// Etiketler sıfırdan yeniden yazılır; metin içindeki "<" ve ">" kaçışlanır. Bağlantılar yalnız https/http, "/", "#", mailto:, tel:.
const ETIKET = new Set(['p', 'br', 'hr', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'strong', 'b', 'em', 'i', 'u', 's', 'small', 'sup', 'sub', 'mark', 'blockquote', 'ul', 'ol', 'li', 'dl', 'dt', 'dd', 'a', 'img', 'figure', 'figcaption', 'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'caption', 'div', 'span', 'section', 'article', 'details', 'summary', 'address', 'code', 'pre']);
const TEK = new Set(['br', 'hr', 'img']);
const OZ = { '*': ['class', 'id', 'title', 'lang', 'dir'], a: ['href', 'target', 'rel'], img: ['src', 'alt', 'width', 'height', 'loading', 'decoding'], td: ['colspan', 'rowspan'], th: ['colspan', 'rowspan', 'scope'], ol: ['start', 'type'], details: ['open'] };
const ICERIKLE_SIL = /<\s*(script|style|iframe|object|embed|noscript|template|textarea|select|svg|math|frameset|frame|xmp|plaintext)\b[\s\S]*?<\s*\/\s*\1\s*>/gi;
const kac = (s) => String(s).replace(/&(?![a-zA-Z][a-zA-Z0-9]{1,30};|#\d{1,7};|#x[0-9a-fA-F]{1,6};)/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const ozKac = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// Öznitelik değerindeki karakter başvurularını çöz (kontrol çözülmüş değer üzerinde yapılır)
const coz = (s) => String(s).replace(/&#x([0-9a-f]+);?/gi, (_, h) => String.fromCodePoint(Math.min(parseInt(h, 16) || 32, 0x10ffff))).replace(/&#(\d+);?/g, (_, d) => String.fromCodePoint(Math.min(+d || 32, 0x10ffff))).replace(/&colon;/gi, ':').replace(/&tab;|&newline;/gi, '').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
export function guvenliBaglanti(u, resim) {
  const d = coz(u).replace(/[\u0000- \u007f-\u009f]/g, '');
  if (resim) return /^https:\/\/[^"'<>]+$/i.test(d) || /^\/(?![\/\\])[^"'<>]*$/.test(d) ? d : null;
  return /^(https?:\/\/|mailto:|tel:)[^"'<>]+$/i.test(d) || /^\/(?![\/\\])[^"'<>]*$/.test(d) || /^#[\w-]*$/.test(d) ? d : null;
}
function etiketYaz(ad, kapanis, ozler) {
  ad = ad.toLowerCase();
  if (!ETIKET.has(ad)) return '';
  if (kapanis) return TEK.has(ad) ? '' : `</${ad}>`;
  const izin = [...OZ['*'], ...(OZ[ad] || [])], cikti = [];
  const re = /([^\s"'<>\/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g; let m;
  while ((m = re.exec(ozler))) {
    const k = m[1].toLowerCase(); if (!izin.includes(k)) continue;
    let v = coz(m[2] ?? m[3] ?? m[4] ?? '');
    if (k === 'href') { v = guvenliBaglanti(v, false); if (v === null) continue; }
    else if (k === 'src') { v = guvenliBaglanti(v, true); if (v === null) continue; }
    else if (k === 'target') { v = v === '_blank' ? '_blank' : null; if (!v) continue; }
    else if (['width', 'height', 'colspan', 'rowspan', 'start'].includes(k)) { v = String(parseInt(v, 10) || ''); if (!v) continue; }
    else if (k === 'id' || k === 'class') v = v.replace(/[^\w\- ]/g, '').slice(0, 120);
    else v = v.slice(0, 300);
    cikti.push(`${k}="${ozKac(v)}"`);
  }
  if (ad === 'a' && cikti.some((x) => x.startsWith('target='))) { const i = cikti.findIndex((x) => x.startsWith('rel=')); if (i >= 0) cikti.splice(i, 1); cikti.push('rel="noopener noreferrer"'); }
  return `<${ad}${cikti.length ? ' ' + cikti.join(' ') : ''}>`;
}
export function guvenliHtml(h, sinir = 100000) {
  let s = String(h || '').slice(0, sinir).replace(/\u0000/g, '').replace(/<!--[\s\S]*?(-->|$)/g, '').replace(/<!\[CDATA\[[\s\S]*?(\]\]>|$)/gi, '').replace(/<![^>]*>/g, '');
  for (let i = 0; i < 3; i++) s = s.replace(ICERIKLE_SIL, '');
  let out = '', son = 0; const re = /<(\/?)([a-zA-Z][a-zA-Z0-9-]*)((?:\s+[^>]*?)?)\s*\/?>/g; let m;
  while ((m = re.exec(s))) { out += kac(s.slice(son, m.index)) + etiketYaz(m[2], m[1] === '/', m[3] || ''); son = re.lastIndex; }
  return out + kac(s.slice(son));
}
// Düz metin alanları (ad, adres, e-posta, not): HTML/JS bağlamından çıkış karakterlerini zararsızlaştırır
export const guvenliMetin = (x, n, cokSatir) => String(x ?? '').replace(cokSatir ? /[\u0000-\u0009\u000b-\u001f\u007f]/g : /[\u0000-\u001f\u007f]/g, ' ').replace(/[<>`]/g, '').replace(/"/g, '”').replace(/'/g, '’').replace(/&(?=[#a-zA-Z])/g, '& ').trim().slice(0, n);
