"""The package pages and the small helpers behind them, offline (#292, #294, #375).

usage: python3 build/test_packages.py

  P  pkg.build, with the images stubbed: the traffic caption says the specification pages quote counts only
     where they do; a count under 0.05 mi from the site reads "at the site", never "0.0 mi from site"; a
     count the map had no room for is not quoted, and a map with no record of its counts stops the build.
  S  showcase.py claims no survey, since no package carries one.
  I  lib/intersection.py: a crossing with a motorway or trunk sorts before one between two primary roads,
     and an exit number (a motorway junction's point, not a line) is never a road.
  B  lib/pois.py: two featured names that read as one name stop the build.
  A  build/all.sh: when any map process fails, the others are stopped at once, and a build that works signals
     none.
  R  pkg.count_rows: the two nearest counts and the strongest, on five listings read by hand and on made-up rows.
  L  lib/logos.py: a logo file cut short stops the build.
Exits 1 on any failure.
"""
import json, os, re, shutil, subprocess, sys, tempfile, time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(ROOT, 'lib'))
import intersection, logos, pkg, pois

fails = []


def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what)
    if not ok:
        fails.append(what)


def stops(f):
    try:
        f()
    except SystemExit as e:
        return str(e)
    return None


def pages():
    pkg.img_uri = lambda *a, **k: ''
    real, shown = pkg.on_map, {'hide': set()}
    pkg.on_map = lambda st, jpg: [t for t in st if (t['lat'], t['lon']) not in shown['hide']]
    # Read by hand from data/*.json (2026-12-29): these four give no count on their spec pages (5001 Walzem only
    # says "High traffic counts"), and the last two have no original package.
    silent = {'101-w-commerce-street', '5001-walzem-road', 'st-marys-at-martin-river-walk', 'urban-loop-road', 'hwy-46-and-coughran-road', 'ih-10-and-fm-1518'}
    said = {}
    for f in sorted(os.listdir(os.path.join(ROOT, 'data'))):
        if not f.endswith('.json'):
            continue
        uid = f[:-5]
        doc = pkg.build(uid, {})[0]
        said[uid] = 'The specification pages quote the counts' in doc
        if uid == 'ih-10-and-fm-1518':
            listed = re.findall(r'([\d,]+) vehicles per day', doc)
            check(listed == ['10,714', '11,696', '55,763'], f'P. the page itself lists IH 10, not Pfeil 309 ({listed})')
        if uid == 'st-marys-at-martin-river-walk':
            facts = re.findall(r'<div class="fk">(.*?)</div>.*?font-size:9.5px">(.*?)</span>', doc)
            check(facts and facts[0][1].startswith('at the site · ') and '0.0 mi' not in doc, f"P. St. Mary's 6,017 count, 78 m away, reads at the site ({facts})")
            check(len(facts) > 1 and re.match(r'0\.\d mi from site · ', facts[1][1]), f'P. control: a count farther out keeps its distance ({facts[1:2]})')
    nueva = '402-w-nueva-street'
    st = json.load(open(os.path.join(ROOT, 'geo', 'meta.json')))[nueva]['traffic']
    with tempfile.TemporaryDirectory() as t:
        jpg, quoted = os.path.join(t, 'traffic.jpg'), lambda: '175,000 vehicles' in pkg.build(nueva, {})[0]
        json.dump({'counts': [{'lat': x['lat'], 'lon': x['lon'], 'qty': '1', 'drawn': x['qty'] != 175000} for x in st]}, open(jpg + '.boxes.json', 'w'))
        left = real(st, jpg)
        before = quoted()
        pkg.on_map = lambda s, _: real(s, jpg)
        check(before and not quoted() and len(left) == len(st) - 1, "P. a count the map had no room for is not quoted under it (402 W. Nueva's 175,000)")
        json.dump({'dropped': []}, open(jpg + '.boxes.json', 'w'))
        check('run build/maps.mjs again' in (stops(lambda: real(st, jpg)) or ''), 'P. a map with no record of its counts stops the build')
    wrong = sorted(u for u in said if said[u] != (u not in silent))
    check(not wrong and len(said) == 25, f'P. the caption claims quoted counts on {sum(said.values())} of {len(said)} listings, all but the {len(silent)} that quote none (wrong on {wrong})')


def rows():
    """The three counts under the map (#353), as (label, count), against rows read off the 25 lists by hand."""
    meta = json.load(open(os.path.join(ROOT, 'geo', 'meta.json')))
    got = {u: [(t['label'], t['qty']) for t in pkg.count_rows([t for t in m['traffic'] if t.get('label')])] for u, m in meta.items() if m.get('traffic')}
    want = {
        'ih-10-and-fm-1518': [('FM 1518', 10714), ('FM 1518', 11696), ('IH 10', 55763)],
        '101-w-commerce-street': [('Dolorosa', 4392), ('Commerce', 6592), ('IH 35', 175000)],
        'ih-10-at-fm-725-seguin': [('FM 725', 5264), ('US 90', 5971), ('IH 10', 54905)],
        'loop-1604-at-highway-181': [('US 181', 23338), ('Loop 1604', 6593), ('US 181', 25093)],
        'st-marys-at-martin-river-walk': [("St Mary's", 6017), ('Soledad', 4511), ('IH 35', 165490)]}
    for u, r in want.items():
        check(got[u] == r, f'R. {u}: the two nearest, then the strongest ({got[u]})')
    r = got['hwy-46-and-coughran-road']
    check(r == [('SH 46', 10340), ('IH 10', 49714), ('SH 46', 14001)], f'R. control: the strongest is already listed, so the three nearest stay ({r})')
    st = lambda *a: [{'label': str(q), 'qty': q, 'd': d} for q, d in a]
    q = lambda *a: [t['qty'] for t in pkg.count_rows(st(*a))]
    check((q(), q((5, 100)), q((5, 100), (9000, 900))) == ([], [5], [5, 9000]), 'R. fewer than three counts are all listed')
    check(q((90, 100), (50, 300), (60, 400), (40, 500)) == [90, 50, 60], 'R. four counts, the nearest the strongest: the three nearest, never four rows')
    check(q((900, 2000), (50, 300), (60, 100), (70, 400), (80, 500)) == [60, 50, 900], 'R. rows run from the nearest out, whatever order they come in')
    check(q((60, 100), (50, 300), (70, 400), (90000, 60000), (3000, 700)) == [60, 50, 3000], 'R. strongest weighs distance: 90,000 at 60 km loses to 3,000 at 700 m')


def surveys():
    plans = json.load(open(os.path.join(HERE, 'plans.json')))
    kept = [u for u, p in plans.items() if p.get('keep_survey') and any(c.get('kind') == 'survey' for c in p.get('carry', []))]
    said = 'Surveys' in open(os.path.join(HERE, 'showcase.py')).read()
    check(said == bool(kept), f'S. the before-and-after sheet mentions surveys ({said}) only if a package keeps one ({kept})')


def crossings():
    line = lambda *c: {'type': 'LineString', 'coordinates': list(c)}
    f = lambda cls, ref, g: {'properties': {'class': cls, 'ref': ref}, 'geometry': g}
    # One tile: a trunk x primary crossing far from the site, a primary x primary one near it, and a motorway
    # junction whose ref, 540, is also a primary road's number.
    tile = {'transportation_name': {'extent': 4096, 'features': [
        f('motorway', '540', {'type': 'Point', 'coordinates': [100, 100]}),
        f('trunk', 'US 1', line([3000, 0], [3000, 4096])),
        f('primary', 'FM 2', line([0, 2000], [4096, 2000])),
        f('primary', 'FM 3', line([2000, 0], [2000, 4096])),
        f('primary', '540', line([1000, 0], [1000, 4096])),
    ]}}
    intersection.fetch_tile = lambda z, x, y: tile
    x, y = intersection._tile(29.5, -98.5, intersection.Z)
    lon, lat = intersection._lonlat(x, y, 2000, 2000, intersection.Z, 4096)
    got = [(r['a'], r['b'], r['rank']) for r in intersection.crossings(lat, lon, radius_tiles=0)]
    check(len(got) == 3 and got[0] == ('US 1', 'FM 2', 3) and got[1][:2] == ('FM 2', 'FM 3'), f'I. trunk x primary comes before a nearer primary x primary ({got})')
    roads = intersection.major_roads(lat, lon, radius_tiles=0)
    check(roads.get('540', {}).get('class') == 'primary', f"I. exit 540 does not make FM 540 a motorway ({roads.get('540', {}).get('class')})")


def featured():
    n = 2 ** 14
    pois.fetch_tile = lambda z, x, y: {'poi': {'extent': 4096, 'features': [{'properties': {'name': 'The Home Depot', 'class': 'shop'}, 'geometry': {'type': 'Point', 'coordinates': [2000, 2000]}}]}}
    x, y = pois._tile(29.5, -98.5, 14)
    lon, lat = pois._lonlat(x, y, 2000, 2000, 14, 4096)
    b = [lat - 0.001, lon - 0.001, lat + 0.001, lon + 0.001]
    one, _ = pois.businesses(b, (lat, lon), ['The Home Depot'])
    check([v['name'] for v in one] == ['The Home Depot'], f'B. control: one featured name is found ({one})')
    stop = stops(lambda: pois.businesses(b, (lat, lon), ['The Home Depot', 'Home Depot']))
    check(stop and 'Home Depot' in stop, f'B. two featured names that read as one stop the build ({stop})')


def all_sh():
    """all.sh with stand-ins for python3 and node: the map process `bad` fails after a second, the others sleep."""
    def go(bad, sleep=30):
        with tempfile.TemporaryDirectory() as t:
            os.makedirs(os.path.join(t, 'tool', 'build'))
            os.makedirs(os.path.join(t, 'bin'))
            shutil.copy(os.path.join(HERE, 'all.sh'), os.path.join(t, 'tool', 'build'))
            stubs = {'python3': f'case "$1" in -c) echo u;; esac\nexit 0\n',
                     'node': f'case "$2" in *jobs-{bad}.json) sleep 1; exit 3;; *jobs-*) echo $$ >> "{t}/pids"; exec sleep {sleep};; esac\n'}
            for n, body in stubs.items():
                p = os.path.join(t, 'bin', n)
                open(p, 'w').write('#!/bin/bash\n' + body)
                os.chmod(p, 0o755)
            t0 = time.time()
            r = subprocess.run(['bash', '-x', os.path.join(t, 'tool', 'build', 'all.sh')], capture_output=True, text=True, timeout=60,
                               env={**os.environ, 'PATH': os.path.join(t, 'bin') + os.pathsep + os.environ['PATH']})
            took = time.time() - t0
            pids = open(os.path.join(t, 'pids')).read().split()
            time.sleep(0.5)
            # A killed orphan may stay a zombie (state Z) here, which is stopped all the same.
            state = [subprocess.run(['ps', '-o', 'state=', '-p', p], capture_output=True, text=True).stdout.strip() for p in pids]
            return r, took, state
    for bad in (0, 2):
        r, took, state = go(bad)
        live = [x for x in state if x and x != 'Z']
        check(r.returncode == 3 and len(state) == 2 and not live and took < 10, f'A. map process {bad} fails: the other 2 are stopped at once (exit {r.returncode}, {took:.0f} s, still running {len(live)})')
    r, _, _ = go('none', 1)
    check(r.returncode == 0 and 'assemble.py' in r.stderr and not re.search(r'^\+ kill', r.stderr, re.M), f'A. control: a build that works signals no process when it ends (exit {r.returncode})')


def truncated():
    src = os.path.join(HERE, 'assets', 'logos', 'ross.png')
    with tempfile.TemporaryDirectory() as t:
        spec, png = os.path.join(t, 'logos.json'), os.path.join(t, 'ross.png')
        json.dump({'logos': [{'file': png, 'names': ['Ross']}]}, open(spec, 'w'))
        whole = open(src, 'rb').read()
        open(png, 'wb').write(whole)
        check(logos._index(spec).get('ross', {}).get('logo') == png, 'L. control: a whole logo file is indexed')
        for n in (300, len(whole) // 2):
            open(png, 'wb').write(whole[:n])
            stop = stops(lambda: logos._index(spec))
            check(stop and 'ross.png' in stop, f'L. its first {n} of {len(whole)} bytes stop the build ({stop})')


def main():
    pages()
    rows()
    surveys()
    crossings()
    featured()
    all_sh()
    truncated()
    if fails:
        sys.exit(f'{len(fails)} check(s) failed')
    print('all checks passed')


if __name__ == '__main__':
    main()
