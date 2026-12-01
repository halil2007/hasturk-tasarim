// Baskı yapılandırıcısı: sunum katmanı (ürün sayfasındaki seçenek kartları, adet tablosu, adımlar).
// Fiyat ve kural mantığı baski-cekirdek.js'tedir; burası yalnız görünüm. Renkler sitenin/temanın değişkenlerinden gelir:
// matbaa teması --mb-ana/--mb-vurgu/--mb-metin, diğer siteler --g/--g-dd; yoksa koyu yeşil.
export const BASKI_STIL = `
.tb{--tbA:var(--mb-ana,var(--g,#1d6b34));--tbM:var(--mb-metin,#16202e);--tbS:#64707d;--tbC:#e3e7ec;--tbZ:#f7f8fa;--tbT:color-mix(in srgb,var(--tbA) 7%,#fff);--tbO:color-mix(in srgb,var(--tbA) 28%,transparent);
 margin:16px 0 8px;min-width:0;max-width:100%;border:1px solid var(--tbC);border-radius:18px;padding:0;background:#fff;display:grid;gap:0;color:var(--tbM);overflow:hidden;box-shadow:0 1px 2px rgba(16,24,40,.04)}
.tb>h3{margin:0;padding:16px 18px 14px;font-size:16.5px;letter-spacing:-.01em;border-bottom:1px solid var(--tbC);background:linear-gradient(180deg,#fff,var(--tbZ));display:flex;align-items:baseline;justify-content:space-between;gap:10px;flex-wrap:wrap}
.tb>h3 small{font-size:12.5px;font-weight:500;color:var(--tbS)}
.tb>.tbG,.tb>.tbO,.tb>.tbIn{margin:0 18px}
.tb>.tbG{padding:16px 0;border-bottom:1px solid #eef1f4;gap:10px}
.tb>.tbG:last-of-type{border-bottom:0}
.tb .tbL{display:flex;align-items:center;gap:10px;font-size:14.5px;font-weight:700;color:var(--tbM);justify-content:flex-start}
.tb .tbL small{font-weight:500;color:var(--tbS);font-size:12px}
.tb .tbNo{flex:none;width:24px;height:24px;border-radius:50%;display:grid;place-items:center;font-size:12px;font-weight:800;background:#eef1f5;color:#475467;transition:background .15s,color .15s}
.tb .tbG.tm .tbNo{background:var(--tbA);color:#fff;font-size:0}
.tb .tbG.tm .tbNo::after{content:"";width:9px;height:5px;border:solid #fff;border-width:0 0 2px 2px;transform:translateY(-1px) rotate(-45deg);display:block}
.tb .tbBs{flex:none}
.tb .tbSc{flex:1 1 0;width:0;margin-left:auto;font-size:13px;font-weight:600;color:var(--tbA);text-align:right;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tb .tbI{flex:none;width:20px;height:20px;border-radius:50%;border:1px solid #cfd5dd;background:#fff;color:#667085;font:italic 700 11.5px/1 Georgia,serif;cursor:help;padding:0;display:grid;place-items:center}
.tb .tbI:focus-visible{outline:2px solid var(--tbA);outline-offset:2px}
.tb .tbG>.tbN{font-size:12.5px;color:var(--tbS);margin:-4px 0 0 34px;line-height:1.45}
.tb .tbC{display:grid;gap:8px;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));margin-left:34px}
.tb .tbC.n2{grid-template-columns:repeat(2,minmax(0,1fr))}
.tb .tbC.n3{grid-template-columns:repeat(2,minmax(0,1fr))}
.tb .tbC.n4{grid-template-columns:repeat(2,minmax(0,1fr))}
.tb .tbC button{position:relative;display:flex;flex-direction:column;align-items:flex-start;gap:3px;min-height:56px;padding:11px 12px 11px 12px;border:1.5px solid var(--tbC);border-radius:12px;background:#fff;font:inherit;font-size:14px;color:var(--tbM);text-align:left;line-height:1.3;cursor:pointer;transition:border-color .15s,box-shadow .15s,background .15s;text-decoration:none}
.tb .tbC button:hover:not(:disabled){border-color:color-mix(in srgb,var(--tbA) 55%,var(--tbC))}
.tb .tbC button:focus-visible{outline:none;box-shadow:0 0 0 3px var(--tbO)}
.tb .tbC button>b{font-size:14.5px;font-weight:700;padding-right:22px}
.tb .tbC button>small{font-size:12px;color:var(--tbS);font-weight:500}
.tb .tbC button>i{font-style:normal;font-size:12px;font-weight:700;color:var(--tbM);background:var(--tbZ);border:1px solid var(--tbC);border-radius:999px;padding:1px 8px;margin:2px 0 0}
.tb .tbC button.on{border-color:var(--tbA);background:var(--tbT);box-shadow:inset 0 0 0 1px var(--tbA)}
.tb .tbC button.on::after{content:"";position:absolute;top:10px;right:10px;width:18px;height:18px;border-radius:50%;background:var(--tbA) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath d='M4 8.2l2.6 2.6L12 5.4' fill='none' stroke='%23fff' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") center/12px no-repeat}
.tb .tbC button:disabled{opacity:1;text-decoration:none;background:#fafbfc;border-style:dashed;color:#98a2b3;cursor:not-allowed}
.tb .tbC button:disabled>b{color:#98a2b3}
.tb .tbC button:disabled .tbOl i,.tb .tbC button:disabled .tbDk{opacity:.45}
.tb .tbC button .tbNd{display:none;font-size:11.5px;color:#98a2b3;font-weight:500;text-decoration:none}
.tb .tbC button:disabled .tbNd{display:block}
.tb .tbC button:disabled>i{display:none}
.tb .tbC.k-ebat button{flex-direction:row;align-items:center;gap:12px}
.tb .tbC.k-ebat button>span.t{display:flex;flex-direction:column;gap:2px;min-width:0}
.tb .tbC.k-ebat button>span.t b{font-size:14.5px;padding-right:22px}
.tb .tbC.k-ebat button>span.t small{font-size:12px;color:var(--tbS)}
.tb .tbOl{flex:none;width:48px;height:48px;display:grid;place-items:center;background:var(--tbZ);border-radius:8px}
.tb .tbOl i{display:block;border:1.5px solid color-mix(in srgb,var(--tbM) 55%,#fff);background:#fff;border-radius:2px;box-shadow:1px 1px 0 rgba(16,24,40,.08)}
.tb .tbC button.on .tbOl i{border-color:var(--tbA)}
.tb .tbC.k-kagit{grid-template-columns:repeat(auto-fill,minmax(210px,1fr))}.tb .tbC.k-ebat{grid-template-columns:repeat(auto-fill,minmax(210px,1fr))}.tb .tbC.k-kagit button{flex-direction:row;align-items:center;gap:12px}
.tb .tbC.k-kagit button>span.t{display:flex;flex-direction:column;gap:1px;min-width:0}
.tb .tbC.k-kagit button>span.t b{font-size:14px;padding-right:22px;font-weight:700}
.tb .tbC.k-kagit button>span.t small{font-size:12px;color:var(--tbS)}
.tb .tbDk{flex:none;width:44px;height:44px;border-radius:9px;border:1px solid rgba(16,24,40,.1);display:grid;place-items:center;font-size:13px;font-weight:800;color:#344054;line-height:1;text-align:center;box-shadow:inset 0 -6px 10px -8px rgba(0,0,0,.18)}
.tb .tbDk small{display:block;font-size:9.5px;font-weight:700;color:#667085;margin-top:1px}
.tb .dk-mat{background:linear-gradient(160deg,#fbfbfb,#ececec)}
.tb .dk-parlak{background:linear-gradient(125deg,#fdfdfd 0%,#eef1f5 38%,#fff 50%,#e3e8ee 72%,#fafbfc 100%)}
.tb .dk-kraft{background:repeating-linear-gradient(105deg,#cfab76 0 3px,#c49d65 3px 5px,#d4b382 5px 8px);color:#4a3415}
.tb .dk-kraft small{color:#5c4420}
.tb .dk-doku{background:repeating-linear-gradient(45deg,#f7f4ee 0 2px,#ebe6dc 2px 4px),#f4f1ea}
.tb .dk-bristol{background:linear-gradient(160deg,#fffefb,#f3f1ea)}
.tb .dk-seffaf{background:conic-gradient(#e9edf2 25%,#fff 0 50%,#e9edf2 0 75%,#fff 0) 0 0/12px 12px}
.tb .dk-renkli{background:linear-gradient(135deg,#fde6d8,#fff4cf 50%,#dff1ff)}
.tb .tbC.k-sure button>small.tr{color:var(--tbM);font-weight:600;font-size:12.5px}
.tb .tbG.kilit .tbC{display:none}
.tb .tbKv{display:none;margin-left:34px;font-size:13.5px;color:var(--tbM);background:var(--tbZ);border:1px solid var(--tbC);border-radius:10px;padding:10px 12px}
.tb .tbKv span{color:var(--tbS);font-size:12.5px}
.tb .tbG.kilit .tbKv{display:block}
.tb .tbG select{margin-left:34px;width:calc(100% - 34px);appearance:none;-webkit-appearance:none;background:#fff url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath d='M4 6l4 4 4-4' fill='none' stroke='%23667085' stroke-width='1.8' stroke-linecap='round'/%3E%3C/svg%3E") right 12px center/16px no-repeat;border:1.5px solid var(--tbC);border-radius:12px;min-height:48px;padding:10px 40px 10px 12px;font-weight:600}
.tb .tbG select:focus-visible{outline:none;border-color:var(--tbA);box-shadow:0 0 0 3px var(--tbO)}
.tb .tbU{margin-left:34px}
.tb .tbK{display:grid;grid-template-columns:none;gap:6px;margin-left:34px}
.tb .tbKh{display:grid;grid-template-columns:22px minmax(0,1.15fr) minmax(0,1fr) minmax(0,1fr) 84px;gap:10px;padding:0 12px 2px;font-size:11.5px;font-weight:700;color:var(--tbS);text-transform:uppercase;letter-spacing:.04em}
.tb .tbKh span:nth-child(4){text-align:right}
.tb .tbK button.tbKr{display:grid;grid-template-columns:22px minmax(0,1.15fr) minmax(0,1fr) minmax(0,1fr) 84px;align-items:center;gap:10px;width:100%;min-height:50px;padding:10px 12px;border:1.5px solid var(--tbC);border-radius:12px;background:#fff;font:inherit;color:var(--tbM);text-align:left;cursor:pointer;transition:border-color .15s,background .15s}
.tb .tbK button.tbKr:hover{border-color:color-mix(in srgb,var(--tbA) 55%,var(--tbC))}
.tb .tbK button.tbKr:focus-visible{outline:none;box-shadow:0 0 0 3px var(--tbO)}
.tb .tbK button.tbKr .r{width:18px;height:18px;border-radius:50%;border:2px solid #c3cad3;background:#fff}
.tb .tbK button.tbKr.on{border-color:var(--tbA);background:var(--tbT);box-shadow:inset 0 0 0 1px var(--tbA)}
.tb .tbK button.tbKr.on .r{border-color:var(--tbA);box-shadow:inset 0 0 0 4px #fff;background:var(--tbA)}
.tb .tbK button.tbKr b{font-size:15px;font-weight:700;display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px}
.tb .tbK button.tbKr .bf{font-size:13px;color:var(--tbS)}
.tb .tbK button.tbKr .tp{font-size:15px;font-weight:800;text-align:right}
.tb .tbK button.tbKr .av{justify-self:end;display:flex;gap:4px;align-items:center}
.tb .tbK button.tbKr em{font-style:normal;font-size:11.5px;font-weight:800;color:#067647;background:#ecfdf3;border:1px solid #abefc6;border-radius:999px;padding:1px 7px;margin:0}
.tbKr .bf{white-space:nowrap;font-size:12.5px}.tbKr .tp{white-space:nowrap}.tbKr em{white-space:nowrap}.tb .tbK button.tbKr>b{display:flex;align-items:center;flex-wrap:wrap;gap:4px 8px;line-height:1.25}.tb>h3{display:none}.tb .tbK button.tbKr mark{line-height:1.5;display:inline-block;vertical-align:middle;font-size:10.5px;font-weight:800;color:#fff;background:var(--mb-vurgu,#e8590c);border-radius:999px;padding:2px 7px;text-transform:uppercase;letter-spacing:.03em;white-space:nowrap}
.tb .tbK a.tbKf,.tb .tbK a.tbKm{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;min-height:48px;padding:10px 12px 10px 44px;border:1.5px dashed #d0d5dd;border-radius:12px;background:var(--tbZ);text-decoration:none;color:var(--tbM);font-size:14px}
.tb .tbK a.tbKf b,.tb .tbK a.tbKm b{font-size:14.5px}
.tb .tbK a.tbKf small,.tb .tbK a.tbKm small{color:var(--tbA);font-weight:700;font-size:13px}
.tb>.tbIn{margin-top:14px;margin-bottom:2px;display:block;position:relative;padding-left:44px!important;font-size:13.5px;line-height:1.55;color:#1d3557;background:#f2f7ff;border:1px solid #d5e4fa;border-radius:12px;padding:12px 14px}
.tb>.tbIn::before{content:"i";position:absolute;left:14px;top:13px;width:20px;height:20px;border-radius:50%;background:#2e6bd6;color:#fff;font:italic 700 12px/20px Georgia,serif;text-align:center}
.tb>.tbO{padding:14px 0;border-bottom:1px solid #eef1f4}
.tb .tbT{margin:0;padding:16px 18px;background:var(--tbZ);border-top:1px solid var(--tbC);gap:5px}
.tb .tbT .a span{font-size:13px;font-weight:700;color:var(--tbS);text-transform:uppercase;letter-spacing:.05em}
.tb .tbT .a b{font-size:24px;letter-spacing:-.02em}
.tb .tbH{margin:0 18px}
.tb .tbH:not(:empty){margin:10px 18px 0}
.tb>.tbTk{margin:12px 18px 16px}
.tb .tbG textarea{margin-left:34px;width:calc(100% - 34px);border-radius:12px;border-color:var(--tbC)}
.tb .tbG textarea:focus-visible{outline:none;border-color:var(--tbA);box-shadow:0 0 0 3px var(--tbO)}
.tb .tbD,.tb .tbF,.tb .tbG>label.tbO,.tb .tbM{margin-left:34px}
@media(max-width:700px){
 .tb .tbC.n4{grid-template-columns:repeat(2,minmax(0,1fr))}
 .tb .tbC.n3{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@media(max-width:560px){
 .tb{border-radius:16px}
 .tb>h3{padding:14px 14px 12px}
 .tb>.tbG,.tb>.tbO,.tb>.tbIn{margin:0 14px}
 .tb>.tbIn{margin-top:12px}
 .tb .tbC,.tb .tbK,.tb .tbKv,.tb .tbU,.tb .tbD,.tb .tbF,.tb .tbG>label.tbO,.tb .tbM{margin-left:0}
 .tb .tbG>.tbN{margin-left:0;margin-top:-2px}
 .tb .tbG select,.tb .tbG textarea{margin-left:0;width:100%}
 .tb .tbC,.tb .tbC.n3{grid-template-columns:repeat(2,minmax(0,1fr))}
 .tb .tbC.n2{grid-template-columns:repeat(2,minmax(0,1fr))}
 .tb .tbC.k-ebat,.tb .tbC.k-kagit{grid-template-columns:minmax(0,1fr)}
 .tb .tbKh{display:none}
 .tb .tbK button.tbKr{grid-template-columns:22px minmax(0,1fr) auto;grid-template-areas:"r a t" "r b v";row-gap:2px;column-gap:10px}
 .tb .tbK button.tbKr .r{grid-area:r}
 .tb .tbK button.tbKr b{grid-area:a}
 .tb .tbK button.tbKr .bf{grid-area:b}
 .tb .tbK button.tbKr .tp{grid-area:t}
 .tb .tbK button.tbKr .av{grid-area:v}
 .tb .tbK a.tbKf,.tb .tbK a.tbKm{padding-left:12px}
 .tb .tbT{padding:14px}
 .tb .tbH{margin:0 14px}
 .tb>.tbTk{margin:12px 14px 14px}
}
@media (prefers-reduced-motion:reduce){.tb *{transition:none!important}}
/* adet tablosu: satırlar kendini açıklıyor (adet · birim · toplam); ayrı başlık satırı sütunlarla kayıyordu */
.tbKh{display:none!important}
.tbI{position:relative}.tbI::after{content:"";position:absolute;inset:-12px}
/* "En avantajlı" rozeti satır yüksekliğini değiştirmez: satırın üst kenarında durur */
.tbKr{position:relative}.tbKr mark{position:absolute;top:-9px;right:12px;margin:0;line-height:16px}
`;

// Seçenek adına göre bir satırlık açıklama (yalnız genel, doğru bilgi; şablonda değer açıklaması varsa o kullanılır)
export const BASKI_ACIK = {
  'dijital': 'Kısa tiraj, hızlı üretim', 'ofset': 'Yüksek adette düşük birim fiyat',
  'tek yön': 'Yalnız ön yüz baskılı', 'çift yön': 'Ön ve arka yüz baskılı',
  'yok': 'Kaplamasız, kâğıdın kendi yüzeyi', 'mat selefon': 'Yansımasız, ipeksi yüzey', 'parlak selefon': 'Canlı renkler, parlak yüzey',
  'soft touch selefon': 'Kadife dokulu yüzey', 'düz kesim': 'Dik köşeli klasik kesim', 'oval köşe': 'Dört köşe yuvarlatılmış', 'iki kenar oval': 'İki köşe yuvarlatılmış',
};
