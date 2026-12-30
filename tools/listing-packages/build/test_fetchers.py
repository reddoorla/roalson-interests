"""The FEMA and TxDOT queries, and the map-only fields, when something is wrong (#352, #365, #387).

usage: python3 build/test_fetchers.py

Offline: a stand-in `curl`, first on PATH, answers every query with the body a case gives it and counts the
calls, so the real code runs from the query to the exit. Every cache is a temporary folder.

  F  FEMA. A query that fails (a non-JSON body, an ArcGIS error body, curl exiting non-zero whatever it
     printed) is tried four times and then stops the build, naming the URL; flood_verdicts.py writes no verdict. An answer cut off at
     the server's limit stops it too, and so does one with no zone at all, fresh or cached: FEMA maps Zone X as
     a zone, so an empty answer is a place it has not mapped, never "Zone X, minimal flood hazard". The same
     goes for a site that no A, V or X zone covers whole: Zone D, AREA NOT INCLUDED, or a gap.
     Control: a site inside a mapped Zone X does get that sentence, and the answer is cached.
  T  TxDOT. The same failures stop make_jobs.site_jobs and write no cache file. An answer with no station is
     not cached and is said out loud, and an old cached [] is asked again (Cascade Caverns, 2026-11-16).
     Control: a good answer is cached and asked for once.
  M  geo/map-only.json. logo_line_across_site reaches the job as siteLine, a value that is not true or false
     stops the build, and so does a key map_only.py does not read.
Exits 1 on any failure.
"""
import contextlib, io, json, os, stat, sys, tempfile
from urllib.parse import urlsplit

from shapely.geometry import shape

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(ROOT, 'lib'))
import arcgis, flood, flood_verdicts, make_jobs, map_only, mapjobs, traffic

UID = 'cascade-caverns-at-old-san-antonio-road'
MAP_ONLY = 'hwy-46-west-development-site'
SITE = make_jobs.sites[UID]
LAT, LON = SITE['centroid'] if SITE.get('geom') and SITE.get('centroid') else [SITE['lat'], SITE['lon']]
CENTRE = LON
fails = []


def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what)
    if not ok:
        fails.append(what)


def zone(name, sub, half=0.05, east=0):
    LON = CENTRE + east
    ring = [[LON - half, LAT - half], [LON + half, LAT - half], [LON + half, LAT + half], [LON - half, LAT + half], [LON - half, LAT - half]]
    return {'type': 'Feature', 'geometry': {'type': 'Polygon', 'coordinates': [ring]}, 'properties': {'FLD_ZONE': name, 'ZONE_SUBTY': sub, 'DFIRM_ID': '48259C'}}


STATION = {'attributes': {'TRFC_STATN_ID': '131H1006', 'AADT_RPT_YEAR': 2025, 'AADT_RPT_QTY': 12456, 'AADT_RPT_HIST_01_QTY': 12000, 'ON_ROAD': 'IH0010', 'LATITUDE': LAT + 0.005, 'LONGITUDE': LON}}
X = {'type': 'FeatureCollection', 'features': [zone('X', 'AREA OF MINIMAL FLOOD HAZARD')]}
ERROR = {'error': {'code': 500, 'message': 'Error performing query operation'}}
BROKEN = [
    ('a non-JSON body', '<html>503</html>', 0),
    ('an ArcGIS error body', json.dumps(ERROR), 0),
    ('an error body that also holds features', json.dumps({**X, **ERROR}), 0),
    ('features that are not a list', '{"features": null}', 0),
    ('curl exiting 28 with a whole body', json.dumps(X), 28),
]


class Curl:
    """A `curl` first on PATH that prints `body` and exits `code`, and counts its calls."""

    def __init__(self, tmp):
        self.dir = tmp
        p = os.path.join(tmp, 'curl')
        open(p, 'w').write(f'#!/bin/sh\necho x >> "{tmp}/calls"\ncat "{tmp}/body"\nexit $(cat "{tmp}/code")\n')
        os.chmod(p, os.stat(p).st_mode | stat.S_IXUSR)
        os.environ['PATH'] = tmp + os.pathsep + os.environ['PATH']

    def answer(self, body, code=0):
        open(os.path.join(self.dir, 'body'), 'w').write(body if isinstance(body, str) else json.dumps(body))
        open(os.path.join(self.dir, 'code'), 'w').write(str(code))
        open(os.path.join(self.dir, 'calls'), 'w').close()

    @property
    def calls(self):
        return len(open(os.path.join(self.dir, 'calls')).readlines())


def run(f):
    """(what f returned, or None; what it stopped with, or None; what it printed)."""
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        try:
            return f(), None, out.getvalue()
        except SystemExit as e:
            return None, str(e), out.getvalue()


def fema(curl, tmp):
    root = os.path.join(tmp, 'root')
    os.makedirs(os.path.join(root, 'geo'))
    json.dump({UID: SITE}, open(os.path.join(root, 'geo', 'sites.json'), 'w'))
    flood_verdicts.A = lambda *p: os.path.join(root, *p)
    verdicts = os.path.join(root, 'geo', 'flood-verdicts.json')
    cache = lambda: os.listdir(flood.CACHE)
    for what, body, code in BROKEN:
        curl.answer(body, code)
        _, stop, out = run(flood_verdicts.main)
        check(stop and urlsplit(stop.rsplit(': ', 1)[-1]).hostname == 'hazards.fema.gov' and UID in stop and curl.calls == 4 and not os.path.exists(verdicts) and not cache() and 'Zone X' not in out,
              f'F. {what}: stops after {curl.calls} tries, no verdict, no cache ({(stop or out)[:90]})')
    for what, body in [('top level', {**X, 'exceededTransferLimit': True}), ('in properties', {**X, 'properties': {'exceededTransferLimit': True}})]:
        curl.answer(body)
        _, stop, _ = run(flood_verdicts.main)
        check(stop and 'cut off' in stop and not os.path.exists(verdicts) and not cache(), f'F. an answer cut off at the server limit ({what}) stops ({(stop or "")[:90]})')
    curl.answer({'type': 'FeatureCollection', 'features': []})
    _, stop, out = run(flood_verdicts.main)
    check(stop and 'no flood zone' in stop and not os.path.exists(verdicts) and not cache(), f'F. an answer with no zone at all stops ({(stop or out)[:90]})')
    old = os.path.join(flood.CACHE, f'{UID}@{LAT:.6f},{LON:.6f},1500.geojson')
    json.dump({'type': 'FeatureCollection', 'features': [], '_zones': [], '_dfirm': []}, open(old, 'w'))
    _, stop, out = run(flood_verdicts.main)
    check(stop and 'no flood zone' in stop and not os.path.exists(verdicts), f'F. nor does a cached one pass ({(stop or out)[:90]})')
    os.remove(old)
    json.dump({'type': 'FeatureCollection', 'features': [], '_zones': [['X', None]], '_dfirm': []}, open(old, 'w'))
    curl.answer({'type': 'FeatureCollection', 'features': []})
    run(flood_verdicts.main)
    check(curl.calls == 1, f'F. a cache file from before the coverage check is asked again ({curl.calls} call)')
    os.remove(old)
    for what, feats in [
        ('Zone D, undetermined', [zone('D', None)]),
        ('AREA NOT INCLUDED', [zone('AREA NOT INCLUDED', None)]),
        ('only a Zone X about 1 km away', [zone('X', 'AREA OF MINIMAL FLOOD HAZARD', 0.002, 0.01)]),
        ('Zone X over the pin and nothing over the east of the site', [zone('X', 'AREA OF MINIMAL FLOOD HAZARD', 0.05, -0.0495)]),
    ]:
        curl.answer({'type': 'FeatureCollection', 'features': feats})
        _, stop, out = run(flood_verdicts.main)
        check(stop and 'not in an A, V or X zone' in stop and UID in stop and not os.path.exists(verdicts), f'F. {what}: stops ({(stop or out).strip()[:120]})')
        for f in cache():
            os.remove(os.path.join(flood.CACHE, f))
    curl.answer({'type': 'FeatureCollection', 'features': [zone('AE', None, 0.05, -0.05), zone('X', 'AREA OF MINIMAL FLOOD HAZARD', 0.05, 0.05), zone('D', None, 0.002, 0.01)]})
    _, stop, out = run(flood_verdicts.main)
    check(not stop and '100-year' in out, f'F. control: AE and X side by side cover the site, and a Zone D 1 km away does not matter ({(stop or out).strip()[:120]})')
    for f in cache():
        os.remove(os.path.join(flood.CACHE, f))
    os.path.exists(verdicts) and os.remove(verdicts)
    curl.answer(X)
    _, stop, out = run(flood_verdicts.main)
    got = json.load(open(verdicts))[UID]['verdict'] if os.path.exists(verdicts) else None
    check(not stop and got and 'Zone X, minimal flood hazard' in got and len(cache()) == 1 and curl.calls == 1, f'F. control: a site in a mapped Zone X gets the sentence ({got or stop})')


def txdot(curl):
    make_jobs.verdicts.setdefault(UID, {'verdict': ''})
    sites_asked = []
    mapjobs.flood_geojson = lambda *a: sites_asked.append(a[4]) or {'features': [], '_zones': [['X', None]], '_dfirm': []}
    # The tiles are not under test, and need the network.
    mapjobs.businesses = lambda *a, **k: ([], [])
    mapjobs.forced = lambda uid: {}
    site_jobs = lambda: make_jobs.site_jobs(UID, SITE)[0]
    names = lambda J: [os.path.basename(j['out']) for j in J or []]
    cache = lambda: os.listdir(traffic.CACHE)
    for what, body, code in BROKEN:
        curl.answer(body, code)
        J, stop, _ = run(site_jobs)
        check(stop and 'TxDOT' in stop and UID in stop and curl.calls == 4 and not cache(), f'T. {what}: stops after {curl.calls} tries, nothing cached ({(stop or str(names(J)))[:90]})')
    curl.answer({'features': [STATION], 'exceededTransferLimit': True})
    J, stop, _ = run(site_jobs)
    check(stop and 'cut off' in stop and not cache(), f'T. an answer cut off at the server limit stops ({(stop or str(names(J)))[:90]})')
    curl.answer({'features': []})
    J, stop, out = run(site_jobs)
    check(not stop and 'area.jpg' in names(J) and UID in out and 'no TxDOT' in out and not cache(), f'T. no station: a plain Area Map, said out loud, nothing cached ({(stop or out).strip()[:110]})')
    old = os.path.join(traffic.CACHE, f'{UID}@{LAT:.6f},{LON:.6f},2600.json')
    json.dump([], open(old, 'w'))
    curl.answer({'features': [STATION]})
    J, stop, _ = run(site_jobs)
    check(not stop and 'traffic.jpg' in names(J) and curl.calls == 1, f'T. an old cached [] is asked again ({stop or names(J)}, {curl.calls} call)')
    J, stop, _ = run(site_jobs)
    check(sites_asked[-1] is not None and sites_asked[-1].equals(shape(SITE['geom'])), 'F. the flood map asks about the whole site, as the verdict does')
    check(not stop and 'traffic.jpg' in names(J) and curl.calls == 1 and len(json.load(open(old))) == 1, f'T. control: a good answer is cached and asked once ({stop or names(J)})')


def fields():
    entry = json.load(open(map_only.PATH))[MAP_ONLY]
    mapjobs.pinned_stations = lambda uid, lat, lon, ids, radius=4000: [{'lat': lat, 'lon': lon, 'qty': 1, 'label': 'IH 10', 'year': 2025}]
    mapjobs.businesses = lambda *a, **k: ([], [])
    job = lambda **k: run(lambda: map_only.jobs(MAP_ONLY, dict(entry, **k), outdir='/nowhere'))
    line = lambda r: r[0] and r[0][0].get('siteLine')
    check(line(job(logo_line_across_site=True)) is True, 'M. logo_line_across_site: true reaches the job as siteLine')
    plain, off = job(), job(logo_line_across_site=False)
    check(plain[0] and off[0] and not line(plain) and not line(off), f'M. control: without it, or false, the job has no siteLine ({plain[1] or off[1] or "built"})')
    for v in ('false', 1, None):
        stop = job(logo_line_across_site=v)[1]
        check(stop and 'must be true or false' in stop and MAP_ONLY in stop and 'geo/map-only.json' in stop, f'M. logo_line_across_site {v!r} stops the build ({stop})')
    stop = job(exclude_businesses=[{'name': 'x', 'why': 'y'}])[1]
    check(stop and 'exclude_businesses' in stop and MAP_ONLY in stop, f'M. a key map_only.py does not read stops the build ({stop})')


def main():
    with tempfile.TemporaryDirectory() as tmp:
        flood.CACHE, traffic.CACHE = os.path.join(tmp, 'flood'), os.path.join(tmp, 'traffic')
        os.makedirs(flood.CACHE)
        os.makedirs(traffic.CACHE)
        curl = Curl(tmp)
        arcgis.PAUSE = 0
        fema(curl, tmp)
        txdot(curl)
        fields()
    if fails:
        sys.exit(f'{len(fails)} check(s) failed')
    print('all checks passed')


if __name__ == '__main__':
    main()
