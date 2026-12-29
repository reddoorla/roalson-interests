"""Where maps.mjs may put a label or a logo (#294, #366, #368, #373, #376), on renders of real and crowded jobs.

usage: python3 build/test_map_places.py

  S  Loop 1604 at Highway 181's wide map and IH 10 at FM 1518's traffic map: no label box or leader line lies on
     the site. Until 2026-12-29 an intersection label hid a third of the first one's frontage, and a count a
     corner of the second.
  C  Eight maps of 45 random businesses and counts each, in a small area, so most marks need a leader line: no
     line crosses another mark's dot, however near its own dot that is, no line touches a logo's outline, and
     nothing lies on the scale bar, the credit or the north arrow, all three of which are recorded.
     A ninth map puts counts beside the arrow and the credit.
  A  Dove Canyon with no logo listed as approved: every logo keeps 2 px from every dot. As approved, Costco and
     Walmart Supercenter keep the exact spots build/logo-check-approved.json lists.
  L  Two logos that had no room until 2026-12-29 are drawn: El Merkadito at 101 W. Commerce (its line may cross
     its own name, which goes) and at 402 W. Nueva (a business left off frees its dot's room).
     There, H-E-B's logo lies over a minor street where it is a bridge, as it may anywhere else on one.
  N  St. Mary's at Martin: UTSA's and El Merkadito's logos sit beside their dots with no line. Letting a line cross
     its own name at once, not last, put them on 85 and 57 px lines (review round 1, 2026-12-29).
Jobs are read from geo/ through lib/mapjobs.py. Needs network, like every map render. Exits 1 on any failure.
"""
import json, math, os, random, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(ROOT, 'lib'))
from test_logos import box_dist, seg_in_rect, segs_cross

fails = []


def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what)
    if not ok:
        fails.append(what)


def crowded(base, seed):
    r = random.Random(seed)
    lat, lon = base['pin']['lat'], base['pin']['lon']
    at = lambda: {'lat': lat + r.uniform(-.006, .006), 'lon': lon + r.uniform(-.007, .007)}
    logo = next(b for b in base['businesses'] if b.get('logo'))
    biz = [{**({k: logo[k] for k in ('logo', 'logo_sha', 'logo_px') if k in logo} if i % 2 else {}), 'name': f'Shop {i}', **at()} for i in range(25)]
    return {**{k: v for k, v in base.items() if k not in ('bounds', 'polygon', 'refs')}, 'center': [lat, lon], 'zoom': 14.2, 'businesses': biz,
            'traffic': [{'qty': f'{i},000', 'label': 'IH 10', 'road': 'IH 10', 'year': 2025, **at()} for i in range(20)]}


def corner(base):
    """Counts just under the north arrow, and at the bottom right by the credit, where only their labels' spots reach them."""
    z, w, h = 14.2, base['width'], base['height']
    lat, lon = base['pin']['lat'], base['pin']['lon']
    k = 512 * 2 ** z / 360
    at = lambda x, y: {'lat': lat - (y - h / 2) / k * math.cos(math.radians(lat)), 'lon': lon + (x - w / 2) / k}
    pts = [(w - 32, 95), (w - 60, 170), (w - 60, 246), (w - 70, h - 34), (w - 70, h - 110)]
    return {**{k: v for k, v in base.items() if k not in ('bounds', 'polygon', 'refs')}, 'center': [lat, lon], 'zoom': z, 'businesses': [],
            'traffic': [{'qty': f'{i}0', 'label': 'I', 'road': 'I', 'year': 2025, **at(*p)} for i, p in enumerate(pts, 1)]}


def on_site(d, poly):
    """Label boxes and leader lines on the site, whose outline `poly` is in px as maps.mjs recorded it."""
    edges = [(*a, *b) for a, b in zip(poly, poly[1:])]
    def inside(x, y):
        n = False
        for x1, y1, x2, y2 in edges:
            if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
                n = not n
        return n
    out = []
    for m in d['marks']:
        if m['kind'] in ('aadt', 'ref') and (inside((m['l'] + m['r']) / 2, (m['t'] + m['b']) / 2) or any(seg_in_rect(*e, m, touch=True) for e in edges)):
            out.append(f"{m['kind']} on the site")
    for sg in d['segs']:
        if not inside(*sg[:2]) and (inside(*sg[2:]) or any(segs_cross(sg, e) for e in edges)):
            out.append('a line on the site')
    return out


def crossings(d):
    """What the crowded maps may not have. Counted, not named: the marks are random."""
    dots = [((m['l'] + m['r']) / 2, (m['t'] + m['b']) / 2, m) for m in d['marks'] if m['kind'] in ('biz-dot', 'aadt-dot', 'xring')]
    over = sum(seg_in_rect(*sg, m) for sg in d['segs'] for x, y, m in dots if abs(sg[0] - x) + abs(sg[1] - y) > 0.5 and not (m['l'] <= sg[0] <= m['r'] and m['t'] <= sg[1] <= m['b']))
    logos = [b for b in d['businesses'] if b['kind'] == 'logo']
    grown = lambda b: {'l': b['l'] - 1.55, 't': b['t'] - 1.55, 'r': b['r'] + 1.55, 'b': b['b'] + 1.55}
    touch = sum(seg_in_rect(*sg, grown(b), touch=True) for sg in d['segs'] for b in logos if sg != b.get('line'))
    fixed = [m for m in d['marks'] if m['kind'] in ('scale', 'credit', 'north')]
    hits = sum(a['l'] < m['r'] and a['r'] > m['l'] and a['t'] < m['b'] and a['b'] > m['t'] for m in fixed for a in d['marks'] if a['kind'] in ('aadt', 'biz', 'ref'))
    hits += sum(seg_in_rect(*sg, m) for m in fixed for sg in d['segs'])
    return over, touch, hits, len(fixed), len(d['segs']), len(logos)


def main():
    subprocess.run([sys.executable, os.path.join(HERE, 'make_jobs.py')], check=True, stdout=subprocess.DEVNULL)
    jobs = {'/'.join(j['out'].split('/')[-2:])[:-4]: j for j in json.load(open(os.path.join(HERE, 'jobs-all.json')))}
    dove = jobs['loop-1604-at-dove-canyon/traffic']
    plain = {**dove, 'businesses': [{k: v for k, v in b.items() if k != 'tight'} for b in dove['businesses']]}
    todo = {'181': {**jobs['loop-1604-at-highway-181/aerial-wide'], 'kind': 'brand', 'businesses': []}, '1518': jobs['ih-10-and-fm-1518/traffic'],
            'dove': dove, 'plain': plain, 'commerce': jobs['101-w-commerce-street/traffic'], 'nueva': jobs['402-w-nueva-street/traffic'], 'marys': jobs['st-marys-at-martin-river-walk/traffic'],
            'corner': corner(dove),
            **{f'crowd{i}': crowded(dove, i) for i in range(8)}}
    names = list(todo)
    with tempfile.TemporaryDirectory() as t, ThreadPoolExecutor(3) as ex:
        def run(i):
            spec = os.path.join(t, f'{i}.json')
            json.dump([{**todo[n], 'out': os.path.join(t, n + '.png')} for n in names[i::3]], open(spec, 'w'))
            return subprocess.run(['node', os.path.join(HERE, 'maps.mjs'), spec], capture_output=True, text=True)
        rs = list(ex.map(run, range(3)))
        for r in rs:
            if r.returncode:
                sys.exit(r.stderr[-600:])
        rec = {n: json.load(open(os.path.join(t, n + '.png.boxes.json'))) for n in names}
    for n in ('181', '1518'):
        d = rec[n]
        got = on_site(d, d['site'][0][0])
        check(not got and any(m['kind'] in ('ref', 'aadt') for m in d['marks']), f'S. {n}: no label or leader line on the site ({got})')
    c = [crossings(rec[f'crowd{i}']) for i in range(8)] + [crossings(rec['corner'])]
    tot = [sum(x[k] for x in c) for k in range(6)]
    check(tot[0] == 0 and tot[4] > 50, f"C. no leader line crosses another mark's dot ({tot[0]} of {tot[4]} lines)")
    check(tot[1] == 0 and tot[5] > 30, f"C. no leader line touches a logo's outline ({tot[1]}, {tot[5]} logos)")
    check(tot[2] == 0 and tot[3] == 27, f'C. nothing lies on the scale bar, credit or north arrow ({tot[2]}; {tot[3]} recorded on 9 maps)')
    gaps = {}
    for b in rec['plain']['businesses']:
        if b['kind'] == 'logo':
            gaps[b['name']] = min(round(max(m['l'] - b['r'], b['l'] - m['r'], m['t'] - b['b'], b['t'] - m['b']), 2) for m in rec['plain']['marks'] if m['kind'] in ('biz-dot', 'aadt-dot', 'xring'))
    check(len(gaps) > 1 and min(gaps.values()) >= 1.95, f'A. Dove Canyon with nothing approved: every logo is 2 px from every dot ({gaps})')
    want = json.load(open(os.path.join(HERE, 'logo-check-approved.json')))['listings']['loop-1604-at-dove-canyon']
    at = {b['name']: [b[k] for k in 'ltrb'] for b in rec['dove']['businesses'] if b['kind'] == 'logo'}
    check(all(n in at and max(abs(u - v) for u, v in zip(at[n], e['box'])) < 0.5 for n, e in want.items()), f'A. as approved, {sorted(want)} keep their spots')
    for n in ('commerce', 'nueva'):
        k = [b['kind'] for b in rec[n]['businesses'] if b['name'].startswith('El Merkadito')]
        check(k == ['logo'], f'L. {n}: El Merkadito is a logo ({k})')
    heb = [b for b in rec['nueva']['businesses'] if b['name'] == 'H-E-B']
    check(len(heb) == 1 and 'bridge_street' in heb[0].get('roads', []) and heb[0]['under'] == [], f"L. nueva: H-E-B's logo may lie over a minor street's bridge ({[b.get('roads') for b in heb]})")
    near = {b['name'][:12]: (b['kind'], b['line']) for b in rec['marys']['businesses'] if b['name'].startswith(('UTSA', 'El Merkadito'))}
    check(len(near) == 2 and all(v == ('logo', None) for v in near.values()), f'N. marys: both logos sit beside their dots ({near})')
    if fails:
        sys.exit(f'{len(fails)} check(s) failed')
    print('all checks passed')


if __name__ == '__main__':
    main()
