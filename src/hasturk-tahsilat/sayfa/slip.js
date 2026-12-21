// Tahsilat belgesi (slip): marka logolu, A4 ve 80 mm termal yazıcı biçimi, yazdır / PDF kaydet.
import { esc, tl, trTarih, nonce, html, csp } from '../yardimci.js';
import { logoUrl } from './ortak.js';
import { KURULUS_NOTU } from '../veri.js';

const CSS = `:root{--ana:#1d6b34;--yazi:#111;--ik:#555;--ci:#dcdfe3}*{box-sizing:border-box}body{margin:0;background:#eef0f2;color:var(--yazi);font:14px/1.5 "Inter",system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;font-feature-settings:"tnum" 1}
.arac{max-width:794px;margin:18px auto 0;padding:0 16px;display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap}.arac button{height:40px;padding:0 16px;border-radius:10px;border:1px solid var(--ci);background:#fff;font:inherit;font-weight:600;cursor:pointer}.arac .bs{background:var(--ana);border-color:var(--ana);color:#fff}.arac button[aria-pressed=true]{border-color:var(--ana);color:var(--ana)}
.bl{position:relative;max-width:794px;margin:12px auto 32px;background:#fff;padding:44px 48px;box-shadow:0 10px 40px -12px rgba(0,0,0,.18);border-radius:6px;overflow:hidden}
.bas{display:flex;justify-content:space-between;align-items:flex-start;gap:20px;padding-bottom:20px;border-bottom:3px solid var(--ana)}.bas img{height:76px;max-width:280px;object-fit:contain}.bas .lgy{font-size:22px;font-weight:800;color:var(--ana)}
.bas .sg{text-align:right}.bas h1{margin:0;font-size:19px;letter-spacing:.04em;text-transform:uppercase}.bas .sg div{color:var(--ik);font-size:12.5px;margin-top:2px}
.dm{margin:22px 0 4px;display:flex;align-items:center;gap:10px}.dm span{display:inline-flex;align-items:center;gap:6px;font-weight:700;font-size:13px;padding:6px 12px;border-radius:999px;background:#e9f6ee;color:#137a3e}.dm span.ia{background:#fdeceb;color:#b42318}
.tut{margin:10px 0 0;font-size:34px;font-weight:800;letter-spacing:-.02em}.tut small{font-size:15px;color:var(--ik);font-weight:600;margin-left:6px}
.iki{display:grid;grid-template-columns:1fr 1fr;gap:26px;margin-top:22px}.bk h2{font-size:11.5px;letter-spacing:.08em;text-transform:uppercase;color:var(--ik);margin:0 0 8px;font-weight:700}
table{width:100%;border-collapse:collapse}td{padding:7px 0;border-bottom:1px solid #eef0f2;vertical-align:top}td:first-child{color:var(--ik);width:44%}td:last-child{font-weight:600;text-align:right;word-break:break-word}
.ia-t{margin-top:22px}.ia-t td:last-child{color:#b42318}
.imza{margin-top:30px;display:flex;justify-content:space-between;gap:20px;align-items:flex-end;font-size:12px;color:var(--ik)}.imza .kd{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12px;color:var(--yazi);background:#f4f5f7;padding:6px 10px;border-radius:6px;letter-spacing:.06em}
.alt{margin-top:26px;padding-top:16px;border-top:1px solid var(--ci);font-size:12px;color:var(--ik);text-align:center;line-height:1.6}.alt b{color:var(--yazi)}.alt .ku{display:block;font-weight:700;color:var(--yazi);margin-top:4px}
.fil{position:absolute;top:44%;left:50%;transform:translate(-50%,-50%) rotate(-22deg);font-size:90px;font-weight:900;color:rgba(180,35,24,.08);letter-spacing:.1em;pointer-events:none;white-space:nowrap}
body.t80{background:#eef0f2}body.t80 .bl{max-width:302px;padding:14px 12px;border-radius:0;font-size:12px}body.t80 .bas{flex-direction:column;align-items:center;text-align:center;border-bottom-width:2px;padding-bottom:10px}body.t80 .bas .sg{text-align:center}body.t80 .bas img{height:56px;max-width:220px}
body.t80 .bas h1{font-size:14px}body.t80 .iki{grid-template-columns:1fr;gap:10px}body.t80 .tut{font-size:24px;text-align:center}body.t80 .dm{justify-content:center}body.t80 td{padding:4px 0}body.t80 .imza{flex-direction:column;align-items:center;text-align:center}body.t80 .fil{font-size:44px}body.t80 .arac{max-width:302px}
@media print{body{background:#fff}.arac{display:none}.bl{box-shadow:none;margin:0 auto;border-radius:0}@page{margin:12mm}body.t80 .bl{max-width:72mm;padding:0}}
@media(max-width:640px){.bl{padding:24px 18px;margin:10px 8px 24px}.iki{grid-template-columns:1fr;gap:14px}.bas{flex-direction:column}.bas .sg{text-align:left}.tut{font-size:28px}}`;

export function slipSayfasi({ t, M, P, yapan, dogrulama, onizleme }) {
  const n = nonce(), o = t.odeme || {}, iadeler = (t.iadeler || []).filter((x) => x.durum === 'tamam');
  const satir = (L) => `<table>${L.filter(Boolean).map(([a, b]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td></tr>`).join('')}</table>`;
  const islem = [['Belge no', t.no], ['İşlem tarihi', trTarih(o.tarih)], ['İşlem türü', 'Kredi kartı ile tahsilat (3D Secure)'], ['Ödeme altyapısı', P ? P.ad : '-'], o.onay ? ['Onay kodu', o.onay] : null, o.ref ? ['Referans no', o.ref] : null, ['İşlem no', o.islemNo]];
  const odeme = [['Ödeyen', (t.musteri || {}).ad || '-'], o.kart ? ['Kart', o.kart.slice(0, 4) + ' ' + o.kart.slice(4, 6) + '** **** ' + o.kart.slice(-4)] : null, ['Taksit', o.taksit > 1 ? o.taksit + ' taksit × ' + tl(t.cekilen / o.taksit) : 'Tek çekim'], t.aciklama ? ['Açıklama', t.aciklama] : null,
    ['Tutar', tl(t.tutar)], +t.vade_farki > 0 ? ['Vade farkı', tl(t.vade_farki)] : null, ['Kartınızdan çekilen', tl(t.cekilen)]];
  const iadeT = iadeler.length ? `<div class="bk ia-t"><h2>İade ve iptal hareketleri</h2>${satir(iadeler.map((x) => [(x.tur === 'iptal' ? 'İptal' : 'İade') + ' · ' + trTarih(x.sonuc && x.sonuc.t).slice(0, 16), '−' + tl(x.tutar)]))}</div>` : '';
  const durum = t.durum === 'iptal' ? 'İPTAL EDİLDİ' : t.durum === 'iade' ? 'İADE EDİLDİ' : t.durum === 'kismi_iade' ? 'KISMİ İADE' : '';
  const alt = [M.unvan || M.ad, M.adres].filter(Boolean).join(' · '), ilet = [M.tel ? 'Tel: ' + M.tel : '', M.eposta, M.site, M.vergi ? 'Vergi: ' + M.vergi : ''].filter(Boolean).join(' · ');
  const logo = logoUrl(M);
  const sayfa = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer"><title>Tahsilat belgesi ${esc(t.no)} · ${esc(M.ad)}</title>
<style>${CSS.replace('--ana:#1d6b34', '--ana:' + (/^#[0-9a-f]{6}$/i.test(M.renk || '') ? M.renk : '#1d6b34'))}</style></head><body>
<div class="arac"><button type="button" id="a4" aria-pressed="true">A4</button><button type="button" id="t80" aria-pressed="false">80 mm fiş</button><button type="button" class="bs" id="yz">Yazdır / PDF kaydet</button></div>
<article class="bl">${durum ? `<div class="fil">${durum}</div>` : ''}
<header class="bas">${logo ? `<img src="${esc(logo)}" alt="${esc(M.ad)}">` : `<span class="lgy">${esc(M.ad)}</span>`}<div class="sg"><h1>Tahsilat Belgesi</h1><div>Kredi kartı tahsilat makbuzu</div><div>${esc(t.no)}</div></div></header>
<div class="dm">${durum ? `<span class="ia">${esc(durum)}</span>` : '<span>✓ Ödeme onaylandı</span>'}</div>
<div class="tut">${esc(tl(t.cekilen).replace(' TL', ''))}<small>TL</small></div>
<div class="iki"><div class="bk"><h2>Ödeme bilgileri</h2>${satir(odeme)}</div><div class="bk"><h2>İşlem bilgileri</h2>${satir(islem)}</div></div>${iadeT}
<div class="imza"><div>Tahsilatı yapan: <b>${esc(yapan || M.ad)}</b><br>Belge düzenleme: ${esc(trTarih(Date.now()).slice(0, 16))}</div><div>Doğrulama kodu<br><span class="kd">${esc(dogrulama)}</span></div></div>
<footer class="alt"><b>${esc(alt)}</b>${ilet ? '<br>' + esc(ilet) : ''}${M.kurulus_notu ? `<span class="ku">${esc(M.ad)} bir ${esc(KURULUS_NOTU)}</span>` : ''}<br>Bu belge kartla yapılan ödemenin bilgilendirme makbuzudur; fatura yerine geçmez. Kart numaranızın tamamı ve güvenlik kodu saklanmaz.</footer>
</article>
<script nonce="${n}">(function(){var b=document.body,a=document.getElementById('a4'),t=document.getElementById('t80');function s(x){b.classList.toggle('t80',x);a.setAttribute('aria-pressed',String(!x));t.setAttribute('aria-pressed',String(x))}a.onclick=function(){s(false)};t.onclick=function(){s(true)};document.getElementById('yz').onclick=function(){window.print()};if(/[?&]bicim=80/.test(location.search))s(true);${onizleme ? '' : ''}})();</script></body></html>`;
  return html(sayfa, 200, { 'Content-Security-Policy': csp(n) });
}
