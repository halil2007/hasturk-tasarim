// Müşteriye açık sayfaların (ödeme, sonuç, belge) ortak kabuğu: marka logosu, kurumsal alt bilgi, güven öğeleri.
import { esc, csp, html } from '../yardimci.js';
import { KURULUS_NOTU } from '../veri.js';

export const logoUrl = (M) => (M.logo_kv ? '/marka-logo/' + encodeURIComponent(M.kod) + '?v=' + encodeURIComponent(M.logo_surum || 1) : M.logo || '');
const IKONLU = ['hasturk', 'tohumexpress', 'ilaclamapompasi', 'perlitmarket'];
export const ikonHtml = (M) => (!M.logo_kv && IKONLU.includes(M.kod) ? `<link rel="icon" type="image/png" href="/ikon/${M.kod}-64.png"><link rel="apple-touch-icon" href="/ikon/${M.kod}-180.png">` : logoUrl(M) ? `<link rel="icon" href="${esc(logoUrl(M))}">` : '');
export const logoHtml = (M, cls = 'lg') => (logoUrl(M) ? `<img class="${cls}" src="${esc(logoUrl(M))}" alt="${esc(M.ad)}">` : `<span class="${cls} lgy">${esc(M.ad)}</span>`);

const IKON = {
  kilit: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M12 1a5 5 0 0 0-5 5v3H6a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-9a2 2 0 0 0-2-2h-1V6a5 5 0 0 0-5-5Zm-3 8V6a3 3 0 1 1 6 0v3H9Z"/></svg>',
  kalkan: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M12 2 4 5v6c0 5 3.4 9.7 8 11 4.6-1.3 8-6 8-11V5l-8-3Zm-1.2 14.2-3.5-3.5 1.4-1.4 2.1 2.1 4.9-4.9 1.4 1.4-6.3 6.3Z"/></svg>',
  kart: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M3 5h18a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm1 4v2h16V9H4Zm0 5v3h6v-3H4Z"/></svg>',
  sms: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Zm0 3v13h10V5H7Zm5 14.2a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z"/></svg>',
};
export { IKON };
export const KART_SEMALARI = `<span class="sm" aria-label="Visa, Mastercard, Troy"><b class="v">VISA</b><b class="mc"><i></i><i></i></b><b class="tr">troy</b></span>`;

const temaCss = (renk) => `:root{--ana:${renk};--ana-k:color-mix(in srgb,${renk} 10%,#fff);--ana-o:color-mix(in srgb,${renk} 80%,#000);--yazi:#141a1f;--ikinci:#56606b;--soluk:#8a949e;--cizgi:#e4e8ec;--zemin:#f4f6f8;--kart:#fff;--yesil:#137a3e;--yesil-k:#e9f6ee;--kirmizi:#b42318;--kirmizi-k:#fdeceb;--sari:#a15c00;--sari-k:#fff5e6;--r:14px}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}body{margin:0;background:var(--zemin);color:var(--yazi);font:15px/1.55 "Inter",system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;font-feature-settings:"tnum" 1}
a{color:var(--ana-o)}button,input,select{font:inherit;color:inherit}
.ust{background:#fff;border-bottom:1px solid var(--cizgi)}.ust .ic{max-width:1040px;margin:0 auto;padding:14px 20px;display:flex;align-items:center;justify-content:space-between;gap:16px}
.lg{height:60px;width:auto;max-width:250px;object-fit:contain;display:block}.lgy{font-weight:800;font-size:20px;letter-spacing:-.02em;color:var(--ana-o);height:auto;line-height:42px}
.gv{display:inline-flex;align-items:center;gap:7px;font-size:13px;font-weight:600;color:var(--yesil);background:var(--yesil-k);border-radius:999px;padding:6px 12px;white-space:nowrap}
.alt{max-width:1040px;margin:0 auto;padding:26px 20px 40px;color:var(--ikinci);font-size:13px;text-align:center}.alt .un{color:var(--yazi);font-weight:600}.alt .ku{display:block;margin-top:6px;font-weight:600;color:var(--ikinci)}
.alt .sat{display:flex;gap:6px 18px;justify-content:center;flex-wrap:wrap;margin-top:6px}
.sm{display:inline-flex;gap:6px;align-items:center}.sm b{display:inline-grid;place-items:center;height:22px;min-width:36px;padding:0 6px;border:1px solid var(--cizgi);border-radius:5px;background:#fff;font-size:11px;font-weight:800;letter-spacing:.02em}
.sm .v{color:#1a1f71;font-style:italic}.sm .tr{color:#00a19a;text-transform:lowercase}.sm .mc{position:relative;width:36px}.sm .mc i{position:absolute;width:13px;height:13px;border-radius:50%;top:4px}.sm .mc i:first-child{background:#eb001b;left:7px}.sm .mc i:last-child{background:#f79e1b;left:15px;mix-blend-mode:multiply}
@media(max-width:560px){.ust .ic{padding:12px 16px}.lg{height:50px;max-width:200px}.gv{font-size:12px;padding:5px 10px}.gv span{display:none}}`;

export function kabuk({ M, baslik, govde, n, formlar = [], ekCss = '', ekBas = '', bot = false }) {
  const alt = [M.unvan, M.adres].filter(Boolean), ilet = [M.tel ? 'Tel: ' + M.tel : '', M.eposta || '', M.vergi ? 'Vergi: ' + M.vergi : ''].filter(Boolean);
  const sayfa = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer">
<title>${esc(baslik)} · ${esc(M.ad)}</title>${ikonHtml(M)}${ekBas}
<style>${temaCss(/^#[0-9a-f]{6}$/i.test(M.renk || '') ? M.renk : '#1d6b34')}${ekCss}</style></head><body>
<header class="ust"><div class="ic">${logoHtml(M)}<span class="gv">${IKON.kilit}<span>Güvenli ödeme</span></span></div></header>
${govde}
<footer class="alt">${alt.length ? `<div><span class="un">${esc(alt[0])}</span>${alt[1] ? ' · ' + esc(alt[1]) : ''}</div>` : `<div class="un">${esc(M.ad)}</div>`}${ilet.length ? `<div class="sat">${ilet.map((x) => `<span>${esc(x)}</span>`).join('')}</div>` : ''}${M.kurulus_notu ? `<span class="ku">${esc(M.ad)} bir ${esc(KURULUS_NOTU)}</span>` : ''}</footer>
</body></html>`;
  return html(sayfa, 200, { 'Content-Security-Policy': csp(n, formlar, bot) });
}
