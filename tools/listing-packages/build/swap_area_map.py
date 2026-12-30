"""Put this generator's Area Map with Traffic Counts into a package someone has edited by hand.

usage: python3 build/swap_area_map.py <uid> <their.pdf> <out.pdf>

Since 2026-10-14 Erik edits the delivered packages by hand (contact blocks, prices, sizes), and none
of that is in data/. A full rebuild would revert him, so for the area-map logos the operator chose
(reddoor-workspace decisions/2026-11-12-2308-roalson-logo-review-set-keeps-eriks-edits.md) to
replace only the map image on that page of his PDF with maps/<uid>/traffic.jpg, as the generator
renders it now. Nothing is drawn over a map: the whole image is the generator's. Every other byte
of his page and of every other page is kept.

It refuses unless his PDF has exactly one Area Map with Traffic Counts page, whose largest image
has the generator map's pixel size, so a page laid out some other way is never touched.
"""
import hashlib, json, os, sys

import pymupdf
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
TITLE = 'Area Map with Traffic Counts'
sys.path.insert(0, os.path.join(ROOT, 'lib'))
from logos import forced  # noqa: E402


def job_now(uid):
    """The traffic-map job the inputs on disk give `uid` today, as build/make_jobs.py builds it."""
    import make_jobs, map_only  # beside this file; make_jobs first, so `logos` stays lib/logos.py
    only = map_only.load(make_jobs.sites)
    J = map_only.jobs(uid, only[uid]) if uid in only else make_jobs.site_jobs(uid, make_jobs.sites[uid])[0] if uid in make_jobs.sites else []
    return next((j for j in J if j['out'].endswith('/traffic.jpg')), None)


def stale(stamp, job):
    """The fields in which a map's stamp (its job, as maps.mjs drew it) differs from today's job (#385: a
    forced logo's `at` changed in build/logo-overrides.json, and the map drawn at the old spot was swapped in).
    `out` is where the map was written, not an input: this folder can move."""
    if job is None:
        return ['no traffic map is built for this listing']
    return sorted(k for k in {*stamp, *job} - {'renderer', 'out'} if stamp.get(k) != job.get(k))


def put(doc, xrefs, path):
    """Writes the JPEG at `path` into each image in `xrefs`, in place, as page.insert_image would store it (its
    sRGB profile included). page.replace_image instead inserts a second image and blanks its draw call, so every
    swap left an undrawn copy of the map and spare content streams on the page (#367)."""
    one = pymupdf.open()
    x = one.new_page().insert_image(pymupdf.Rect(0, 0, 72, 72), filename=path)
    kind, ref = one.xref_get_key(x, 'ColorSpace')
    profile = None
    if kind == 'xref':
        cs = int(ref.split()[0])
        kind, ref = 'array', one.xref_object(cs, compressed=True)
    if ref.startswith('[/ICCBased'):
        icc = int(ref.split('ICCBased')[1].split()[0])
        profile = doc.get_new_xref()
        doc.update_object(profile, '<</N 3/Alternate/DeviceRGB>>')
        doc.update_stream(profile, one.xref_stream(icc))
    w, h = (one.xref_get_key(x, k)[1] for k in ('Width', 'Height'))
    space = f'[/ICCBased {profile} 0 R]' if profile else '/DeviceRGB'
    for xref in xrefs:
        doc.update_object(xref, f'<</Type/XObject/Subtype/Image/Width {w}/Height {h}/ColorSpace {space}/BitsPerComponent 8>>')
        doc.update_stream(xref, one.xref_stream_raw(x), compress=False)
        doc.xref_set_key(xref, 'Filter', '/DCTDecode')


def under_ok(b, want):
    """Whether logo record `b` covers only what it may: nothing, or for a logo drawn at a forced spot, exactly
    the protected layers its override (`want`, lib/logos.forced) lists as "under <layer>"."""
    if b.get('via') == 'forced' and b['name'] in want:
        return isinstance(b.get('under'), list) and {f'under {x}' for x in b['under']} == {x for x in want[b['name']]['breaks'] if x.startswith('under ')}
    return b.get('under') == []


def swap(uid, src, out):
    new = os.path.join(ROOT, 'maps', uid, 'traffic.jpg')
    if os.path.abspath(out) == os.path.abspath(src):
        sys.exit(f'{uid}: write to a new file, not over {src}')
    # maps.mjs writes the stamp only for a map that rendered completely; the map must be at least
    # as new as the logo assignment in build/logos.json.
    if not os.path.exists(new + '.job.json') or os.path.getmtime(new) < os.path.getmtime(os.path.join(HERE, 'logos.json')):
        sys.exit(f'{uid}: {new} is unstamped or older than build/logos.json; run make_jobs.py and maps.mjs first')
    # The same two files, in the same order, as RENDERER in maps.mjs.
    renderer = hashlib.sha1(b''.join(open(os.path.join(HERE, f), 'rb').read() for f in ('maps.mjs', 'tilejob.mjs'))).hexdigest()[:12]
    if os.path.exists(new + '.job.json') and json.load(open(new + '.job.json')).get('renderer') != renderer:
        sys.exit(f'{uid}: {new} was drawn by another version of maps.mjs; render it again first')
    old = stale(json.load(open(new + '.job.json')), job_now(uid))
    if old:
        sys.exit(f'{uid}: {new} was drawn from other inputs than today\'s ({", ".join(old)}); run make_jobs.py and maps.mjs first')
    rec = json.load(open(new + '.boxes.json')) if os.path.exists(new + '.boxes.json') else None
    # A logo at a forced spot (build/logo-overrides.json, Erik's 11-17 asks) may cover exactly the protected
    # layers its override's `breaks` list as "under <layer>"; any other logo, nothing (2026-11-17).
    want = forced(uid)
    if not rec or any(b['kind'] == 'logo' and not under_ok(b, want) for b in rec['businesses']):
        sys.exit(f'{uid}: {new}.boxes.json is missing, or a logo has something protected under it that build/logo-overrides.json does not allow, or no record of it')
    doc = pymupdf.open(src)
    pages = [p for p in doc if TITLE in p.get_text()]
    if len(pages) != 1:
        sys.exit(f'{uid}: {len(pages)} "{TITLE}" pages in {src}; expected 1')
    page = pages[0]
    # A rotated map page would fail the page proof's mask, and an annotation can draw the map image
    # where get_images cannot see it (review round 2); refuse both plainly. None of Erik's PDFs has either.
    if page.rotation:
        sys.exit(f'{uid}: page {page.number + 1} of {src} is rotated {page.rotation} degrees; not swapped')
    if any(p.first_annot for p in doc):
        sys.exit(f'{uid}: {src} has annotations, which can draw the map image unseen; not swapped')
    img = max(page.get_image_info(xrefs=True), key=lambda i: i['width'] * i['height'])
    over = [i for i in page.get_image_info(xrefs=True) if i['xref'] != img['xref'] and pymupdf.Rect(i['bbox']).intersects(pymupdf.Rect(img['bbox']))]
    if over:
        sys.exit(f'{uid}: {len(over)} other image(s) sit on the map on page {page.number + 1} (hand-placed logos?); not swapped')
    im = Image.open(new)
    size = im.size
    if (im.format, im.mode) != ('JPEG', 'RGB'):
        sys.exit(f'{uid}: {new} is a {im.mode} {im.format}, not the RGB JPEG maps.mjs writes; not swapped')
    if (img['width'], img['height']) != size:
        sys.exit(f"{uid}: the map on page {page.number + 1} is {img['width']}x{img['height']}, the generator's is {size[0]}x{size[1]}; not swapped")
    # Every image on the page with the map's size and the displayed map's pixels is replaced, not
    # only the xref get_image_info names. A package saved again after an earlier swap can hold two
    # identical copies of the map, one drawn (`/X51 Do`) and one only listed in the page's resources,
    # and get_image_info then names the copy that is not drawn: 5001 Walzem Road, 2026-11-16, where
    # replacing that one alone left Erik's old map on the page (the proof below caught it).
    shown = pymupdf.Pixmap(doc, img['xref']).tobytes('png')
    want = pymupdf.Pixmap(new).tobytes('png')
    if shown == want:
        print(f'{uid}: the map on page {page.number + 1} of {src} is already {new}; nothing written')
        sys.exit(0)
    copies = [x[0] for x in page.get_images(full=True) if (x[2], x[3]) == size and pymupdf.Pixmap(doc, x[0]).tobytes('png') == shown]
    # Writing the image changes it everywhere in the file, so an image another page also draws (the
    # map copied onto another page by hand) would change there too (review round 1). Refuse instead. A page
    # that only lists it is no reason to: pages can share one Resources dict (#368), so what counts is a
    # page that lists it and draws an image with those pixels.
    seen = next(i['digest'] for i in page.get_image_info(hashes=True, xrefs=True) if i['xref'] == img['xref'])
    shared = sorted({o.number + 1 for o in doc if o.number != page.number and any(x[0] in copies for x in o.get_images(full=True))
                     and any(i['digest'] == seen for i in o.get_image_info(hashes=True))})
    if shared:
        sys.exit(f'{uid}: the map on page {page.number + 1} is also used on page(s) {shared}; not swapped')
    put(doc, copies, new)
    # Saved beside `out` and moved there only once every proof below has passed, so a refusal or an
    # exception never leaves an unproven file at `out` (review round 2).
    final, out = out, out + '.tmp.pdf'
    doc.save(out, garbage=3, deflate=True)

    def fail(msg):
        os.remove(out)
        sys.exit(msg.replace(out, final))

    # Prove it: the same pages with the same text, and that page's map is now the generator's.
    a, b = pymupdf.open(src), pymupdf.open(out)
    if len(a) != len(b) or any(x.get_text() != y.get_text() for x, y in zip(a, b)):
        fail(f'{uid}: {out} does not keep the text of every page of {src}')
    got = max(b[page.number].get_image_info(xrefs=True), key=lambda i: i['width'] * i['height'])
    if pymupdf.Pixmap(b, got['xref']).tobytes('png') != want:
        fail(f'{uid}: the map in {out} is not {new}')
    # And no image of the map's size on that page still holds the old map, whichever one is drawn.
    if any(pymupdf.Pixmap(b, x[0]).tobytes('png') == shown for x in b[page.number].get_images(full=True) if (x[2], x[3]) == size):
        fail(f'{uid}: {out} still holds the old map on page {page.number + 1}')
    # And every other page looks exactly as it did, as does the map page outside the map's box.
    for x, y in zip(a, b):
        pa, pb = x.get_pixmap(dpi=50), y.get_pixmap(dpi=50)
        if x.number == page.number:
            for pm in (pa, pb):
                r = pymupdf.Rect(img['bbox']) * (50 / 72)
                pm.set_rect(pymupdf.IRect(r.x0 - 1, r.y0 - 1, r.x1 + 1, r.y1 + 1), (0, 0, 0) if pm.n == 3 else (0,) * pm.n)
        if pa.samples != pb.samples:
            fail(f'{uid}: page {x.number + 1} of {out} does not look like page {x.number + 1} of {src}')
    os.replace(out, final)
    return page.number + 1


if __name__ == '__main__':
    if len(sys.argv) != 4:
        sys.exit(__doc__)
    n = swap(*sys.argv[1:])
    print(sys.argv[1], 'map swapped on page', n, '->', sys.argv[3])
