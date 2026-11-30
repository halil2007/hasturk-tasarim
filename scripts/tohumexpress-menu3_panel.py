# Panel yan menüsü 3 (MENU3): aynı anda en çok 2 grup açık kalır; üçüncü açılınca en önce açılan kapanır.
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'MENU3' in s:
    print('zaten'); raise SystemExit
r = [("const k = g.dataset.g; acik = acik.includes(k) ? acik.filter((x) => x !== k) : [...acik, k]; sakla(); ciz(false); }));",
      "const k = g.dataset.g; acik = acik.includes(k) ? acik.filter((x) => x !== k) : [...acik, k].slice(-2); /* MENU3 */ sakla(); ciz(false); }));"),
     ("if (ac && icinde && !acik.includes(g.dataset.g)) acik.push(g.dataset.g);", "if (ac && icinde && !acik.includes(g.dataset.g)) { acik.push(g.dataset.g); acik = acik.slice(-2); }")]
for a, b in r:
    assert s.count(a) == 1, a[:60]
    s = s.replace(a, b, 1)
s = s.replace("if (!acik) acik = G.filter((g) => g.dataset.acik === '1').map((g) => g.dataset.g);", "if (!acik) acik = G.filter((g) => g.dataset.acik === '1').map((g) => g.dataset.g); acik = acik.slice(-2);", 1)
open(P, 'w', encoding='utf-8').write(s); print('menu3 ok')
