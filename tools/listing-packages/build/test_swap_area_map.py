"""swap_area_map.py on a package saved again after an earlier swap.

usage: python3 build/test_swap_area_map.py [uid]

Needs a rendered, stamped maps/<uid>/traffic.jpg (make_jobs.py, then maps.mjs); the default uid is
loop-1604-at-dove-canyon. Builds two one-page PDFs titled "Area Map with Traffic Counts", each with
an old map image of the generator's size:

  plain   the map drawn once.
  copied  the map drawn once and an identical copy listed in the page's resources but not drawn,
          which is how Erik's 5001 Walzem Road package stood on 2026-11-16, after our 11-13 swap and
          his editor's save. PyMuPDF's get_image_info names the copy, not the drawn image.

  shared  a first page that draws the same image as the map page (the map copied onto another page
          by hand). replace_image changes an image everywhere, so this must be refused.

  resources  a first page that shares the map page's Resources dict, so it lists the map, but does not draw it.
          It must swap (#368).

Checks: plain, copied and resources swap, and every image of the map's size on that page is the new map, so
whichever one the page draws, it is not the old map. Swapping the plain result again writes nothing
and says the map is already current. The shared case is refused, nothing is written, and the
message names the other page. A swap adds no image and no content stream to the page, and leaves none
undrawn but a copy that was already there (#367). A map stamped from other inputs than today's is refused,
naming the field (#385), and so, on today's Circle K at Scenic Loop, is a forced logo's changed `at`.
Exits 1 on any failure.
"""
import copy, io, json, os, subprocess, sys, tempfile

import pymupdf
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
fails = []


def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what)
    if not ok:
        fails.append(what)


def build(path, size, copied, shared=False, resources=False):
    b = io.BytesIO()
    Image.new('RGB', size, (200, 180, 160)).save(b, 'JPEG')
    doc = pymupdf.open()
    if shared or resources:
        cover = doc.new_page(width=612, height=792)
        cover.insert_text((54, 90), 'Location Overview', fontsize=14)
    pg = doc.new_page(width=612, height=792)
    pg.insert_text((54, 90), 'Area Map with Traffic Counts', fontsize=14)
    x1 = pg.insert_image(pymupdf.Rect(54, 116.25, 558, 633.75), stream=b.getvalue())
    if copied:
        x2 = doc.get_new_xref()
        doc.update_object(x2, doc.xref_object(x1))
        doc.update_stream(x2, doc.xref_stream_raw(x1), compress=False)
        doc.xref_set_key(x2, 'Filter', '/DCTDecode')
        res = int(doc.xref_get_key(pg.xref, 'Resources')[1].split()[0])
        doc.xref_set_key(res, 'XObject', doc.xref_get_key(res, 'XObject')[1][:-2] + f'/fzImg9 {x2} 0 R>>')
    if shared:
        doc[0].insert_image(pymupdf.Rect(54, 116.25, 558, 633.75), xref=x1)
    if resources:
        doc.xref_set_key(doc[0].xref, 'Resources', doc.xref_get_key(pg.xref, 'Resources')[1])
    doc.save(path)
    return x1


def clutter(pdf, size):
    """(images the map page lists, its content streams, map-sized images in the whole file)."""
    d = pymupdf.open(pdf)
    pg = next(p for p in d if 'Area Map with Traffic Counts' in p.get_text())
    every = [x for x in range(1, d.xref_length()) if d.xref_is_image(x) and d.xref_get_key(x, 'Width')[1] == str(size[0])]
    return len(pg.get_images(full=True)), len(pg.get_contents()), len(every)


def main(uid):
    new = os.path.join(ROOT, 'maps', uid, 'traffic.jpg')
    size = Image.open(new).size
    want = pymupdf.Pixmap(new).tobytes('png')
    with tempfile.TemporaryDirectory() as t:
        for case in ('plain', 'copied', 'resources'):
            src, out = os.path.join(t, f'{case}.pdf'), os.path.join(t, f'{case}-out.pdf')
            drawn = build(src, size, case == 'copied', resources=case == 'resources')
            if case == 'copied':
                named = [i['xref'] for i in pymupdf.open(src)[0].get_image_info(xrefs=True)]
                check(named != [drawn], f'control: get_image_info names the undrawn copy here, as on 5001 Walzem ({named}, drawn {drawn})')
            r = subprocess.run([sys.executable, os.path.join(HERE, 'swap_area_map.py'), uid, src, out], capture_output=True, text=True)
            check(r.returncode == 0, f'{case}: the swap succeeds ({(r.stdout + r.stderr).strip()[-160:]})')
            if case == 'resources':
                first = pymupdf.open(src)[0]
                check(drawn in [x[0] for x in first.get_images(full=True)] and not first.get_image_info(), 'control: page 1 lists the map and does not draw it')
            if r.returncode == 0:
                before, after = clutter(src, size), clutter(out, size)
                check(after == before, f'{case}: the swap leaves no spare image or content stream (images listed, streams, images in the file: {before}, then {after})')
                imgs = [x[0] for x in pymupdf.open(out)[-1].get_images(full=True) if (x[2], x[3]) == size]
                same = [pymupdf.Pixmap(pymupdf.open(out), x).tobytes('png') == want for x in imgs]
                check(bool(imgs) and all(same), f'{case}: every map-sized image on the page is the new map ({sum(same)} of {len(imgs)})')
        again = os.path.join(t, 'again.pdf')
        r = subprocess.run([sys.executable, os.path.join(HERE, 'swap_area_map.py'), uid, os.path.join(t, 'plain-out.pdf'), again], capture_output=True, text=True)
        check(r.returncode == 0 and 'already' in r.stdout and not os.path.exists(again), f'rerun: an already-swapped map writes nothing and says so ({(r.stdout + r.stderr).strip()[-120:]})')
        src, out = os.path.join(t, 'shared.pdf'), os.path.join(t, 'shared-out.pdf')
        build(src, size, False, shared=True)
        r = subprocess.run([sys.executable, os.path.join(HERE, 'swap_area_map.py'), uid, src, out], capture_output=True, text=True)
        check(r.returncode != 0 and 'also used on page(s) [1]' in r.stderr and not os.path.exists(out), f'shared: refused, nothing written ({(r.stdout + r.stderr).strip()[-120:]})')
        stamp = new + '.job.json'
        kept = open(stamp).read()
        try:
            j = json.loads(kept)
            j['businesses'][0]['lat'] += 0.001
            open(stamp, 'w').write(json.dumps(j))
            out = os.path.join(t, 'stale-out.pdf')
            r = subprocess.run([sys.executable, os.path.join(HERE, 'swap_area_map.py'), uid, os.path.join(t, 'plain.pdf'), out], capture_output=True, text=True)
        finally:
            open(stamp, 'w').write(kept)
        check(r.returncode != 0 and 'other inputs' in r.stderr and '(businesses)' in r.stderr and not os.path.exists(out), f'stale: a map drawn from other inputs is refused, nothing written ({r.stderr.strip()[-170:]})')
    from swap_area_map import job_now, stale
    now = job_now('ih-10-at-scenic-loop')
    was = copy.deepcopy(now)
    at = [b['force'] for b in was['businesses'] if b.get('force')]
    check(len(at) == 1 and stale({**was, 'renderer': 'x'}, now) == [], "control: Scenic Loop's own job is not stale")
    at[0]['at'] = [at[0]['at'][0], at[0]['at'][1] + 1]
    check(stale(was, now) == ['businesses'], f"stale: Circle K's changed `at` is seen ({stale(was, now)})")
    if fails:
        sys.exit(f'{len(fails)} check(s) failed')
    print('all checks passed')


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'loop-1604-at-dove-canyon')
