"""What maps.mjs does when a map goes wrong, and what it records for the page (#292, #295).

usage: python3 build/test_map_failures.py

  F  The Hwy 46 fixture with one kind of request refused (MAP_FAIL): its vector tiles, its glyphs, its sprite and
     the tile index. Each fails the job, keeps the image that was there, removes the stamp and leaves no
     temporary file. Before, it drew the map without them and stamped it. The same for a vector tile and a glyph
     answered 404, which MapLibre takes for an empty tile and a missing letter.
  H  With its vector tiles never answered (MAP_HANG) and a limit of 0.1 minutes, the job fails the same way.
     Before, it waited for ever.
  G  Control: the same job with nothing refused renders and stamps.
  T  tilejob.mjs owner(): an imagery request belongs to the run it was tagged with, only while that run is the
     one running, and is fetched and cached without its tag.
  C  boxes.json `counts` lists every station of the job by place, and the ones not drawn are those in `dropped`.
  S  The scale bar reads whole miles past a mile: 1 and 2 MI at two zooms, where it read 1.89 MI and 5,000 FT,
     and feet below one.
Needs network, like every map render. Exits 1 on any failure.
"""
import json, os, re, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
BASE = json.load(open(os.path.join(HERE, 'test', 'fixture-traffic-job.json')))
KINGSVILLE = json.load(open(os.path.join(HERE, 'test', 'fixture-kingsville-job.json')))
fails = []


def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what)
    if not ok:
        fails.append(what)


def run(tmp, name, jobs, **env):
    d = os.path.join(tmp, name)
    os.makedirs(d)
    out = [os.path.join(d, f'{i}.jpg') for i in range(len(jobs))]
    for p in out:
        open(p, 'w').write('old')
        open(p + '.job.json', 'w').write('old')
    spec = os.path.join(d, 'jobs.json')
    json.dump([{**j, 'out': p} for j, p in zip(jobs, out)], open(spec, 'w'))
    try:
        r = subprocess.run(['node', os.path.join(HERE, 'maps.mjs'), spec], capture_output=True, text=True, env={**os.environ, **env}, timeout=120)
    except subprocess.TimeoutExpired:
        r = subprocess.CompletedProcess([], 'still running after 2 minutes', '', '')
    return r, out, sorted(f for f in os.listdir(d) if '.tmp' in f)


def main():
    miles = lambda z: {k: v for k, v in {**BASE, 'zoom': z}.items() if k not in ('bounds', 'businesses', 'traffic', 'polygon', 'refs')}
    with tempfile.TemporaryDirectory() as t, ThreadPoolExecutor(3) as ex:
        bad = {'vector tiles': r'/planet/.*\.pbf', 'glyphs': r'/fonts?/', 'the sprite': r'sprite', 'the tile index': r'openfreemap\.org/planet$'}
        todo = {f'F. {k} refused': ex.submit(run, t, f'f{i}', [BASE], MAP_FAIL=v) for i, (k, v) in enumerate(bad.items())}
        todo.update({f'F. {k} answered 404': ex.submit(run, t, f'n{i}', [BASE], MAP_FAIL=bad[k], MAP_FAIL_404='1') for i, k in enumerate(('vector tiles', 'glyphs'))})
        todo['H. vector tiles never answered'] = ex.submit(run, t, 'h', [BASE], MAP_HANG=r'/planet/.*\.pbf', MAP_JOB_MINUTES='0.1')
        good = ex.submit(run, t, 'g', [BASE, KINGSVILLE, miles(10.6), miles(11.6), miles(13.5)])
        for what, f in todo.items():
            r, (out,), tmps = f.result()
            check(r.returncode == 1 and open(out, 'rb').read() == b'old' and not os.path.exists(out + '.job.json') and not tmps and 'nothing is stamped' in r.stderr,
                  f'{what}: the job fails and the old image stays (exit {r.returncode}, stamped {os.path.exists(out + ".job.json")}, left {tmps}; {(r.stderr.strip().splitlines() or [""])[-1][-170:]})')
        r, out, tmps = good.result()
        check(r.returncode == 0 and not tmps and all(open(p, 'rb').read(2) == b'\xff\xd8' and os.path.getsize(p + '.job.json') > 9 for p in out), f'G. control: nothing refused, every map renders and is stamped (exit {r.returncode}) {r.stderr[-200:]}')
        rec = json.load(open(out[1] + '.boxes.json')) if r.returncode == 0 else {'dropped': []}
        got = rec.get('counts', [])
        off = [f"count {c['qty']}" for c in got if not c['drawn']]
        check([(c['lat'], c['lon']) for c in got] == [(x['lat'], x['lon']) for x in KINGSVILLE['traffic']] and off and off == [d for d in rec['dropped'] if d.startswith('count ')], f'C. counts lists every station, and the ones not drawn are the dropped ones ({off} of {len(got)})')
        bars = re.findall(r'scale=(.*?) \d+ms', r.stdout)
        check(bars[2:] == ['2 MI', '1 MI', '2,000 FT'], f'S. the scale bars read {bars[2:]}')
    js = """import { owner } from './build/tilejob.mjs';
      const u = 'https://x/exportImage?bbox=1,2&f=image', now = { id: 12 };
      const o = (s, c) => { const r = owner(u + s, c); return [r.url === u, r.run?.id ?? null]; };
      console.log(JSON.stringify([o('&mapjob=12', now), o('&mapjob=1', now), o('&mapjob=12', null), o('', now)]));"""
    r = subprocess.run(['node', '--input-type=module', '-e', js], capture_output=True, text=True, cwd=os.path.dirname(HERE))
    check(r.stdout.strip() == '[[true,12],[true,null],[true,null],[true,null]]', f'T. a request is charged to its own run while it runs, and to nobody after: {r.stdout.strip() or r.stderr[-200:]}')
    if fails:
        sys.exit(f'{len(fails)} check(s) failed')
    print('all checks passed')


if __name__ == '__main__':
    main()
