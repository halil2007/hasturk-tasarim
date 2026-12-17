// Google ürün kategorisi (Google Merchant Center, google_product_category): bahçe ve tarım ürünleriyle ilgili seçilmiş kategoriler.
// Kaynak: Google ürün taksonomisi (taxonomy-with-ids, 2021-09-21). [kimlik, Türkçe ad, Google yolu]
import { GTAX, GTAX_SURUM } from './google-taksonomi.js';
export const GKAT = [["543562", "Tohum", "Home & Garden > Plants > Seeds > Seeds & Seed Tape"], ["543561", "Soğan ve yumru (çiçek soğanı)", "Home & Garden > Plants > Seeds > Plant & Flower Bulbs"], ["2802", "Tohumlar (genel)", "Home & Garden > Plants > Seeds"], ["543560", "Bahçe bitkileri / fide", "Home & Garden > Plants > Indoor & Outdoor Plants > Landscaping & Garden Plants"], ["543558", "Saksı bitkisi (ev bitkisi)", "Home & Garden > Plants > Indoor & Outdoor Plants > Potted Houseplants"], ["984", "Çiçek", "Home & Garden > Plants > Flowers"], ["1684", "Ağaç / fidan", "Home & Garden > Plants > Trees"], ["505285", "Bitki yetiştirme seti", "Home & Garden > Plants > Plant & Herb Growing Kits"], ["113", "Gübre", "Home & Garden > Lawn & Garden > Gardening > Fertilizers"], ["690", "Kompost", "Home & Garden > Lawn & Garden > Gardening > Composting > Compost"], ["4085", "Kompostlama", "Home & Garden > Lawn & Garden > Gardening > Composting"], ["543678", "Toprak", "Home & Garden > Lawn & Garden > Gardening > Sands & Soils > Soil"], ["1794", "Kum ve toprak", "Home & Garden > Lawn & Garden > Gardening > Sands & Soils"], ["2988", "Malç", "Home & Garden > Lawn & Garden > Gardening > Mulch"], ["721", "Saksı ve yükseltilmiş yatak", "Home & Garden > Lawn & Garden > Gardening > Pots & Planters"], ["500033", "Saksı altlığı", "Home & Garden > Lawn & Garden > Gardening > Garden Pot Saucers & Trays"], ["499962", "Saksı astarı", "Home & Garden > Lawn & Garden > Gardening > Pot & Planter Liners"], ["6428", "Bitki standı", "Home & Garden > Lawn & Garden > Gardening > Plant Stands"], ["499894", "Bitki destek / kafes", "Home & Garden > Lawn & Garden > Gardening > Plant Cages & Supports"], ["693", "Sera", "Home & Garden > Lawn & Garden > Gardening > Greenhouses"], ["3173", "Bahçe aletleri", "Home & Garden > Lawn & Garden > Gardening > Gardening Tools"], ["1967", "İlaçlama pompası / bahçe püskürtücü", "Home & Garden > Lawn & Garden > Gardening > Gardening Tools > Lawn & Garden Sprayers"], ["3841", "Budama makası", "Home & Garden > Lawn & Garden > Gardening > Gardening Tools > Pruning Shears"], ["3644", "Bahçe küreği (mala)", "Home & Garden > Lawn & Garden > Gardening > Gardening Tools > Gardening Trowels"], ["4000", "Çapa / toprak işleme aleti", "Home & Garden > Lawn & Garden > Gardening > Gardening Tools > Cultivating Tools"], ["2147", "Kürek ve bel", "Home & Garden > Lawn & Garden > Gardening > Gardening Tools > Shovels & Spades"], ["3388", "Tırmık", "Home & Garden > Lawn & Garden > Gardening > Gardening Tools > Rakes"], ["3828", "Gübre serpme aleti", "Home & Garden > Lawn & Garden > Gardening > Gardening Tools > Spreaders"], ["505326", "Bahçe aleti yedek parçası", "Home & Garden > Lawn & Garden > Gardening > Gardening Tool Accessories"], ["691", "Hastalık kontrolü", "Home & Garden > Lawn & Garden > Gardening > Disease Control"], ["3103", "Yabancı ot ilacı", "Home & Garden > Lawn & Garden > Gardening > Herbicides"], ["2869", "Böcek ilacı (pestisit)", "Home & Garden > Household Supplies > Pest Control > Pesticides"], ["2631", "Haşere tuzağı", "Home & Garden > Household Supplies > Pest Control > Pest Control Traps"], ["2865", "Kovucu", "Home & Garden > Household Supplies > Pest Control > Repellents"], ["3568", "Sulama", "Home & Garden > Lawn & Garden > Watering & Irrigation"], ["2313", "Bahçe hortumu", "Home & Garden > Lawn & Garden > Watering & Irrigation > Garden Hoses"], ["4718", "Hortum bağlantı ve vanaları", "Home & Garden > Lawn & Garden > Watering & Irrigation > Garden Hose Fittings & Valves"], ["4201", "Hortum püskürtme başlığı", "Home & Garden > Lawn & Garden > Watering & Irrigation > Garden Hose Spray Nozzles"], ["7561", "Fıskiye", "Home & Garden > Lawn & Garden > Watering & Irrigation > Sprinklers & Sprinkler Heads"], ["6318", "Sulama kabı", "Home & Garden > Lawn & Garden > Watering & Irrigation > Watering Cans"], ["6381", "Bahçe örtüsü (malç örtüsü)", "Home & Garden > Lawn & Garden > Gardening > Landscape Fabric"], ["2962", "Bahçecilik (genel)", "Home & Garden > Lawn & Garden > Gardening"], ["112", "Tarım (genel)", "Business & Industrial > Agriculture"]];
const GK = new Map(GKAT.map((x) => [x[0], x]));
// Tam taksonomi (google-taksonomi.js): satır "kimlik|üst kimlik|Türkçe ad|İngilizce ad"; ilk kullanımda bir kez ayrıştırılır
let TX = null;
function tx() {
  if (TX) return TX; TX = new Map();
  for (const l of GTAX.split('\n')) { const [id, p, tr, en] = l.split('|'); if (id) TX.set(id, { p, tr, en }); }
  return TX;
}
const yol = (id, alan) => { const M = tx(), a = []; let x = M.get(id), n = 0; while (x && n++ < 10) { a.unshift(x[alan]); x = M.get(x.p); } return a.join(' > '); };
// [kimlik, kısa Türkçe ad, Türkçe tam yol, İngilizce tam yol] — bilinmeyen kimlikte null
export const gkatBul = (id) => { id = String(id || ''); const x = tx().get(id); if (!x) return null; const g = GK.get(id); return [id, g ? g[1] : x.tr, yol(id, 'tr'), yol(id, 'en')]; };
export const gkatVar = (id) => tx().has(String(id || ''));
// Panel seçicisi için tüm liste: [[kimlik, üst kimlik, Türkçe ad, İngilizce ad], …] + öneriler (mağazaya uygun kısa liste)
let JS = null;
export function gkatJson() { if (!JS) JS = JSON.stringify({ surum: GTAX_SURUM, oneri: GKAT.map((x) => x[0]), d: [...tx()].map(([id, x]) => [id, x.p, x.tr, x.en]) }); return JS; }
// Ürüne kategori seçilmemişse site kategorisinden ve addan varsayılan
export function gkatVarsayilan(kategori, ad) {
  const a = String(ad || '').toLocaleLowerCase('tr');
  if (/hortum/.test(a)) return '2313';
  if (/çubu|tetik|conta|meme|nozul|yedek|parça|başlı|manometre|kayış|filtre|şarj aleti|yedek akü/.test(a)) return '505326'; // pompa yedek parçası ve aksesuarı
  if (/pompa|püskürt|pulveriz/.test(a)) return '1967';
  if (/budama/.test(a)) return '3841';
  const k = { fide: '543560', sebze: '543562', ata: '543562', aroma: '543562', cicek: '543562', cim: '543562', meyve: '543562', set: '505285', toprak: '543678', gubre: '113', yatak: '721', saksi: '721', ekipman: '3173', hasere: '2631', bitki: '543558', pompa: '1967' }[kategori];
  if (k) return k;
  // site kategorisi bilinmiyorsa addan
  if (/soğanı|yumru/.test(a)) return '543561';
  if (/tohum/.test(a)) return '543562';
  if (/fidan/.test(a)) return '1684';
  if (/fide/.test(a)) return '543560';
  if (/kompost/.test(a)) return '690';
  if (/mantar önleyici|fungisit/.test(a)) return '691';
  if (/sinek|unlu bit|böcek|haşere|önleyici/.test(a)) return '2865';
  if (/gübre|hümik|humik|leonardit|vermikompost|biyostimülan|besin|amino/.test(a)) return '113';
  if (/toprak|toprağ|torf|perlit|vermikülit|kokopit|cocopeat|coco|harç|hidroton/.test(a)) return '543678';
  if (/kil bilye|podima|\btaş\b|taşı|\bkum\b|çakıl/.test(a)) return '1794';
  if (/saksı|yatak|yatağ|kule|çiçeklik|kat ilavesi|tekerlek seti/.test(a)) return '721';
  if (/\bset\b|\bseti\b|\bkit\b|yetiştirme kiti/.test(a)) return '505285';
  if (/tuzak/.test(a)) return '2631';
  if (/makas/.test(a)) return '3841';
  if (/küre[kğ]|mala\b/.test(a)) return '3644';
  if (/tırmı/.test(a)) return '3388';
  if (/çapa/.test(a)) return '4000';
  if (/malç/.test(a)) return '2988';
  if (/sulama|damla/.test(a)) return '3568';
  if (/aleti/.test(a)) return '3173';
  return '2962'; // mağazanın tüm ürünleri bahçecilik; eşleşmeyen ürün genel bahçecilik kategorisinde
}
