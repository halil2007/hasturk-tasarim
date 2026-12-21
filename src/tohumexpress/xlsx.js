// Küçük Excel (.xlsx) üretici: dış kütüphane yok (Worker'da çalışır). Sayfa başına başlık satırı (kalın, sabit) ve
// satırlar; sayılar sayı hücresi, diğerleri metin. ZIP sıkıştırmasız (stored) yazılır; Excel, LibreOffice ve Google E-Tablolar açar.
// Kullanım: xlsx([{ ad: 'Fideler', basliklar: ['Kod', 'Ürün'], satirlar: [['PF-1', 'Domates']], genislik: [12, 50] }]) → Uint8Array

const xe = (s) => String(s == null ? '' : s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const sutun = (i) => { let s = ''; for (i++; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s; return s; };
const sayfaAdi = (s, i) => (String(s || 'Sayfa ' + (i + 1)).replace(/[\\/?*[\]:]/g, ' ').trim().slice(0, 31) || 'Sayfa ' + (i + 1));

function hucre(v, r, c, stil) {
  const ref = sutun(c) + (r + 1), s = stil ? ` s="${stil}"` : '';
  if (typeof v === 'number' && Number.isFinite(v)) return `<c r="${ref}"${s}><v>${v}</v></c>`;
  if (v == null || v === '') return '';
  return `<c r="${ref}"${s} t="inlineStr"><is><t xml:space="preserve">${xe(v)}</t></is></c>`;
}

function sayfaXml(S) {
  const B = S.basliklar || [], L = S.satirlar || [], gen = S.genislik || [];
  const cols = B.length ? `<cols>${B.map((_, i) => `<col min="${i + 1}" max="${i + 1}" width="${gen[i] || 18}" customWidth="1"/>`).join('')}</cols>` : '';
  const satirlar = [B.length ? `<row r="1">${B.map((v, c) => hucre(v, 0, c, 1)).join('')}</row>` : '', ...L.map((R, r) => `<row r="${r + 2}">${R.map((v, c) => hucre(v, r + 1, c, 0)).join('')}</row>`)].join('');
  const son = B.length && L.length ? `<autoFilter ref="A1:${sutun(B.length - 1)}${L.length + 1}"/>` : '';
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0">${B.length ? '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>' : ''}</sheetView></sheetViews>${cols}<sheetData>${satirlar}</sheetData>${son}</worksheet>`;
}

// CRC-32 (ZIP)
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

function zip(dosyalar) {
  const te = new TextEncoder(), parca = [], merkez = []; let ofs = 0;
  const u16 = (v) => [v & 255, (v >>> 8) & 255], u32 = (v) => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255];
  for (const [ad, icerik] of dosyalar) {
    const a = te.encode(ad), d = typeof icerik === 'string' ? te.encode(icerik) : icerik, c = crc32(d);
    const yerel = new Uint8Array([...u32(0x04034b50), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(c), ...u32(d.length), ...u32(d.length), ...u16(a.length), ...u16(0)]);
    parca.push(yerel, a, d);
    merkez.push(new Uint8Array([...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(c), ...u32(d.length), ...u32(d.length), ...u16(a.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(ofs)]), a);
    ofs += yerel.length + a.length + d.length;
  }
  const mBoy = merkez.reduce((t, x) => t + x.length, 0);
  const son = new Uint8Array([...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(dosyalar.length), ...u16(dosyalar.length), ...u32(mBoy), ...u32(ofs), ...u16(0)]);
  const hepsi = [...parca, ...merkez, son], out = new Uint8Array(hepsi.reduce((t, x) => t + x.length, 0)); let i = 0;
  for (const x of hepsi) { out.set(x, i); i += x.length; }
  return out;
}

export function xlsx(sayfalar) {
  const S = (sayfalar && sayfalar.length ? sayfalar : [{ ad: 'Sayfa 1' }]).map((x, i) => ({ ...x, ad: sayfaAdi(x.ad, i) }));
  const ns = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  return zip([
    ['[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${S.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${ns}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${ns}"><sheets>${S.map((x, i) => `<sheet name="${xe(x.ad)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${S.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${ns}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${S.length + 1}" Type="${ns}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><name val="Arial"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE8F3EA"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'],
    ...S.map((x, i) => [`xl/worksheets/sheet${i + 1}.xml`, sayfaXml(x)]),
  ]);
}
