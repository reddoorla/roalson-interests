import json, subprocess, time, urllib.parse

PAUSE = 5  # seconds before the second try; the third waits twice as long, the fourth three times


def query(what, url, params, timeout):
    """The JSON answer of one ArcGIS layer query, tried four times. It returns only an answer that holds
    `features` and all of them; anything else stops the build, naming `what` and the URL. Until 2026-12-29 a
    failed query read as an empty answer: FEMA's printed "Zone X, minimal flood hazard" (#352), and TxDOT's was
    cached as "no stations" (#365)."""
    full = url + '?' + urllib.parse.urlencode(params)
    for i in range(4):
        time.sleep(PAUSE * i)
        r = subprocess.run(['curl', '-sS', '-m', str(timeout), full], capture_output=True, text=True)
        if r.returncode:
            why = r.stderr.strip()[:200] or f'curl exited {r.returncode}'
            continue
        try:
            d = json.loads(r.stdout)
        except ValueError:
            why = r.stdout.strip()[:200] or 'an empty body'
            continue
        if isinstance(d, dict) and isinstance(d.get('features'), list) and 'error' not in d:
            break
        why = json.dumps(d)[:200]
    else:
        raise SystemExit(f'{what}: the query failed four times ({why}); nothing was cached, so run again when the service answers: {full}')
    # The server says so when it returns only the first features (GeoJSON answers put it in `properties`).
    if d.get('exceededTransferLimit') or (d.get('properties') or {}).get('exceededTransferLimit'):
        raise SystemExit(f'{what}: the answer was cut off at the server limit, so features are missing: {full}')
    return d
