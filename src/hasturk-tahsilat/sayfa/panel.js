// Personel paneli kabuğu. Uygulama betiği /panel.js (statik); oturuma bağlı CSRF anahtarı meta etiketinde.
import { html, csp, nonce, esc } from '../yardimci.js';

const CSS = `:root{--ana:#1d6b34;--ana-k:#e8f3ec;--ana-o:#155027;--kir:#b3261e;--yazi:#141a1f;--ik:#56606b;--sol:#8a949e;--ci:#e4e8ec;--zem:#f5f7f9;--kart:#fff;--yes:#137a3e;--yes-k:#e9f6ee;--krm:#b42318;--krm-k:#fdeceb;--sar:#a15c00;--sar-k:#fff5e6;--mav:#175cd3;--mav-k:#eaf1fd;--r:12px}
*{box-sizing:border-box}body{margin:0;background:var(--zem);color:var(--yazi);font:14px/1.5 "Inter",system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;font-feature-settings:"tnum" 1}button,input,select,textarea{font:inherit;color:inherit}a{color:var(--ana-o)}
.uyg{display:grid;grid-template-columns:248px 1fr;min-height:100vh}
.yan{background:#0f1720;color:#c9d1d9;padding:18px 12px;position:sticky;top:0;height:100vh;overflow:auto;display:flex;flex-direction:column}
.yan .lg{display:flex;align-items:center;gap:10px;padding:4px 10px 18px;color:#fff;font-weight:750;letter-spacing:-.01em}.yan .lg img{height:28px;background:#fff;border-radius:6px;padding:3px 6px}
.yan nav{display:grid;gap:2px}.yan .gr{font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#6b7785;padding:14px 10px 6px;font-weight:700}
.yan a{display:flex;align-items:center;gap:10px;padding:9px 10px;border-radius:9px;color:#c9d1d9;text-decoration:none;font-weight:550}.yan a:hover{background:#1a2430;color:#fff}.yan a.ak{background:#1d6b34;color:#fff}
.yan a .rz{margin-left:auto;background:var(--kir);color:#fff;border-radius:999px;font-size:11px;padding:0 7px;line-height:18px;font-weight:700}
.yan .kul{margin-top:auto;padding:12px 10px 4px;border-top:1px solid #1f2a36;font-size:13px}.yan .kul b{display:block;color:#fff}.yan .kul a{display:inline;padding:0;color:#8fb3ff}
.ic{padding:26px 30px 60px;min-width:0}.bas{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;margin:0 0 20px;flex-wrap:wrap}.bas h1{font-size:23px;margin:0;letter-spacing:-.02em}.bas p{margin:3px 0 0;color:var(--ik)}
.kt{background:var(--kart);border:1px solid var(--ci);border-radius:var(--r);box-shadow:0 1px 2px rgba(16,24,40,.04)}.kt.p{padding:20px}.kt h2{font-size:15.5px;margin:0 0 14px;letter-spacing:-.01em}
.ızg{display:grid;gap:16px}.k4{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px}.k2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}.k3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}
.kpi{padding:16px 18px}.kpi span{display:block;color:var(--ik);font-size:12.5px;font-weight:600}.kpi b{display:block;font-size:24px;letter-spacing:-.02em;margin-top:4px}.kpi small{color:var(--sol);font-size:12px}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;height:40px;padding:0 16px;border-radius:10px;border:1px solid var(--ci);background:#fff;font-weight:650;cursor:pointer;text-decoration:none;color:var(--yazi);white-space:nowrap}.btn:hover{background:#f7f9fa}
.btn.a{background:var(--ana);border-color:var(--ana);color:#fff}.btn.a:hover{background:var(--ana-o)}.btn.k{color:var(--krm);border-color:#f5c2bd}.btn.kc{height:32px;padding:0 11px;font-size:13px;border-radius:8px}.btn[disabled]{opacity:.55;cursor:not-allowed}
.al{display:block}.al>span{display:block;font-size:12.5px;font-weight:650;margin:0 0 6px;color:#2b343c}.al>small{display:block;color:var(--sol);font-size:12px;margin-top:4px}
.gi{width:100%;height:42px;border:1.5px solid #d3d9df;border-radius:10px;padding:0 12px;background:#fff;outline:none}.gi:focus{border-color:var(--ana);box-shadow:0 0 0 3px var(--ana-k)}textarea.gi{height:auto;padding:10px 12px;min-height:80px}
.sat{display:grid;gap:14px}.sat2{display:grid;grid-template-columns:1fr 1fr;gap:14px}.sat3{display:grid;grid-template-columns:1fr 1fr 1fr;gap:14px}
.tb{width:100%;border-collapse:collapse;font-size:13.5px}.tb th{text-align:left;font-size:12px;color:var(--ik);font-weight:650;padding:10px 12px;border-bottom:1px solid var(--ci);background:#fafbfc;white-space:nowrap}.tb td{padding:11px 12px;border-bottom:1px solid #eef1f4;vertical-align:middle}
.tb tr.tk{cursor:pointer}.tb tr.tk:hover td{background:#f8fafb}.tb .sg{text-align:right;white-space:nowrap}.tb .no{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12.5px}.ky{overflow:auto}
.rz{display:inline-flex;align-items:center;gap:5px;font-size:12px;font-weight:650;border-radius:999px;padding:3px 9px;white-space:nowrap}.rz.odendi{background:var(--yes-k);color:var(--yes)}.rz.bekliyor,.rz.d3d{background:var(--mav-k);color:var(--mav)}.rz.basarisiz,.rz.link_iptal{background:#f2f4f7;color:#475467}
.rz.kontrol{background:var(--sar-k);color:var(--sar)}.rz.iade,.rz.iptal,.rz.kismi_iade{background:var(--krm-k);color:var(--krm)}.rz.gri{background:#f2f4f7;color:#475467}.rz.yes{background:var(--yes-k);color:var(--yes)}
.flt{display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;padding:14px;border-bottom:1px solid var(--ci)}.flt .al{min-width:140px}.flt .gi{height:38px}
.bos{padding:40px 20px;text-align:center;color:var(--ik)}.bos b{display:block;color:var(--yazi);font-size:15px;margin-bottom:4px}
.bil{position:fixed;right:20px;bottom:20px;z-index:50;display:grid;gap:8px}.bil div{background:#0f1720;color:#fff;padding:12px 16px;border-radius:10px;box-shadow:0 10px 30px rgba(0,0,0,.25);max-width:380px;font-weight:550}.bil div.h{background:var(--krm)}
.mod{position:fixed;inset:0;background:rgba(15,23,32,.55);display:grid;place-items:center;z-index:40;padding:20px}.mod .mk{background:#fff;border-radius:16px;width:100%;max-width:560px;max-height:calc(100vh - 40px);overflow:auto;box-shadow:0 30px 80px -20px rgba(0,0,0,.45)}
.mod .mk.gn{max-width:860px}.mod .mb{display:flex;justify-content:space-between;align-items:center;padding:18px 22px;border-bottom:1px solid var(--ci);position:sticky;top:0;background:#fff;z-index:1}.mod .mb h3{margin:0;font-size:17px}.mod .mi{padding:20px 22px}.mod .ma{display:flex;gap:10px;justify-content:flex-end;padding:14px 22px;border-top:1px solid var(--ci);position:sticky;bottom:0;background:#fff}
.kap{border:0;background:none;font-size:22px;line-height:1;cursor:pointer;color:var(--ik);padding:4px 8px}
.dl{display:grid;grid-template-columns:auto 1fr;gap:8px 18px;margin:0}.dl dt{color:var(--ik)}.dl dd{margin:0;font-weight:600;word-break:break-word}
.zc{list-style:none;margin:0;padding:0;display:grid;gap:0}.zc li{position:relative;padding:0 0 14px 20px;border-left:2px solid var(--ci);margin-left:6px}.zc li:last-child{border-color:transparent}.zc li:before{content:"";position:absolute;left:-6px;top:4px;width:10px;height:10px;border-radius:50%;background:var(--ana);box-shadow:0 0 0 3px #fff}
.zc b{display:block;font-size:13.5px}.zc small{color:var(--sol)}.zc p{margin:2px 0 0;color:var(--ik);font-size:13px}
.cub{display:grid;gap:8px}.cub div{display:grid;grid-template-columns:140px 1fr auto;gap:10px;align-items:center;font-size:13px}.cub i{display:block;height:10px;border-radius:6px;background:var(--ana);min-width:2px}.cub span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.grf{display:flex;align-items:flex-end;gap:3px;height:140px;padding-top:10px}.grf div{flex:1;background:var(--ana);border-radius:4px 4px 0 0;min-height:2px;position:relative;opacity:.85}.grf div:hover{opacity:1}
.sec{display:flex;flex-wrap:wrap;gap:8px}.sec label{display:inline-flex;align-items:center;gap:7px;border:1.5px solid var(--ci);border-radius:9px;padding:7px 11px;cursor:pointer;font-weight:550;font-size:13px}.sec label:has(input:checked){border-color:var(--ana);background:var(--ana-k)}.sec input{accent-color:var(--ana)}
.yk{display:grid;gap:6px}.yk label{display:flex;gap:10px;align-items:flex-start;padding:9px 11px;border:1px solid var(--ci);border-radius:10px;cursor:pointer}.yk label:has(input:checked){border-color:var(--ana);background:#f4faf6}.yk input{margin-top:3px;accent-color:var(--ana)}.yk b{display:block;font-size:13.5px}.yk small{color:var(--ik)}.yk .gb{font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--sol);font-weight:700;margin:8px 0 0}
.not{padding:11px 14px;border-radius:10px;background:var(--mav-k);color:#1849a9;font-size:13px}.not.s{background:var(--sar-k);color:var(--sar)}.not.k{background:var(--krm-k);color:var(--krm)}
.lnk{display:flex;gap:8px}.lnk input{flex:1;font-family:ui-monospace,Menlo,monospace;font-size:12.5px}
.sek{display:flex;gap:4px;border-bottom:1px solid var(--ci);margin:0 0 16px}.sek button{border:0;background:none;padding:10px 14px;font-weight:650;color:var(--ik);border-bottom:2px solid transparent;cursor:pointer}.sek button.ak{color:var(--ana-o);border-color:var(--ana)}
.mb-ac{display:none}
@media(max-width:1100px){.k4{grid-template-columns:repeat(2,1fr)}.k3{grid-template-columns:1fr 1fr}}
@media(max-width:860px){.uyg{grid-template-columns:1fr}.yan{position:fixed;inset:0 auto 0 0;width:270px;z-index:30;transform:translateX(-100%);transition:transform .2s}.yan.ac{transform:none}.mb-ac{display:inline-flex}.ic{padding:16px 14px 50px}.k2,.k3,.sat2,.sat3{grid-template-columns:1fr}.bas h1{font-size:20px}.cub div{grid-template-columns:100px 1fr auto}}`;

export function panelSayfasi(csrf) {
  const n = nonce();
  return html(`<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="csrf" content="${esc(csrf)}"><title>HasTürk Tahsilat</title><link rel="icon" href="/logo/hasturk.webp"><style>${CSS}</style></head>
<body><div class="uyg"><aside class="yan" id="yan"></aside><main class="ic" id="ic"><div class="bos">Yükleniyor…</div></main></div><div class="bil" id="bil" aria-live="polite"></div><div id="modal"></div>
<script src="/panel.js" nonce="${n}"></script></body></html>`, 200, { 'Content-Security-Policy': csp(n, [], true) });
}
