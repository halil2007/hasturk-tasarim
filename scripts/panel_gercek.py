# Panel: örnek sipariş/müşteri/yorum verisi kaldırılır; siparişler ve müşteriler sunucunun eklediği window.GERCEK'ten (KV) kurulur
import re
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P).read()
i = s.index("const ADLAR = ["); j = s.index("const ay = ['Oca'", i)
yeni = r"""// GERCEK_VERI: siparişler sunucudan (yalnız oturum açık panelde) gelir; örnek veri yok
const ILLER = [];
const DUR = [['yeni', 'Yeni'], ['haz', 'Hazırlanıyor'], ['kar', 'Kargoda'], ['tes', 'Teslim edildi'], ['ipt', 'İptal']];
const _G = (window.GERCEK && window.GERCEK.siparisler) || [];
const _DM = { yeni: 'yeni', odeme_bekleniyor: 'yeni', hazirlaniyor: 'haz', kargoda: 'kar', teslim_edildi: 'tes', iptal: 'ipt', iade: 'ipt' };
const MUSTERI = [], _MI = {};
const SIPARIS = _G.map((g) => {
  const a = g.shipping_address || {}, anah = (g.customer.phone || '') + '|' + (g.customer.name || '');
  if (_MI[anah] === undefined) { _MI[anah] = MUSTERI.length; MUSTERI.push({ id: MUSTERI.length, ad: g.customer.name || '—', il: [a.city, a.district].filter(Boolean).join(' / '), mail: g.customer.email || '', tel: g.customer.phone || '', k: g.invoice && g.invoice.type === 'corporate' }); }
  const urun = g.items.map((x) => { const sl = String(x.slug || '').split('|')[0]; if (!URUN[sl]) URUN[sl] = [x.product_name, '', x.unit_price, null, 1, '']; return sl; });
  const d = new Date(g.created_at);
  return { m: _MI[anah], no: '#' + g.order_no, urun, adet: g.items.map((x) => x.quantity), tutar: g.subtotal, kargo: g.shipping_fee, dur: _DM[g.status] || 'yeni', ode: g.payment_method === 'card' ? 'Kart' : 'Havale/EFT', kar: (g.shipment && g.shipment.carrier) || '', tarih: d, gun: Math.floor((Date.now() - d) / 864e5), sira: 0, ham: g };
}).sort((a, b) => b.tarih - a.tarih);
MUSTERI.forEach((m) => { const os = SIPARIS.filter((o) => o.m === m.id).sort((a, b) => a.tarih - b.tarih); os.forEach((o, i) => o.sira = i + 1); m.n = os.length; m.top = os.reduce((t, o) => t + o.tutar + o.kargo, 0); m.son = os.length ? os[os.length - 1].tarih : new Date(); m.ilk = os.length ? os[0].tarih : new Date(); });
const UL = Object.keys(URUN);
"""
s = s[:i] + yeni + s[j:]
# Örnek bekleyen yorumlar
s = re.sub(r"const YEREL = \[.*?\];\n", "const YEREL = [];\n", s, count=1, flags=re.S)
open(P, 'w').write(s)
print('panel gerçek veri', s.count('GERCEK_VERI'))
