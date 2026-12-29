# Listing packages

Regenerates the 22 property packages (the "listing PDFs") in the approved
Claude Design template — Land and Existing Property variants — from the data
in this folder. First run: 2026-09-29. See `docs/workJournal.md` for why each
choice was made.

Nothing here is part of `pnpm build`. It is an offline tool that talks to
public GIS services and prints with the pre-installed Chromium.

## What is in here

| Path                      | What it is                                                                                                                                       |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `data/<uid>.json`         | Every fact in each original package, transcribed verbatim (schema in `data/SCHEMA.md`). 2,033 values were re-checked against the PDF text layer. |
| `build/corrections.json`  | The only edits made to the broker's text: 25 unambiguous typos (find → replace, with a reason each).                                             |
| `geo/sites.json`          | Site geometry: the county parcels (Texas StratMap, via the appraisal districts) chosen for each listing, or a pin where no parcel matched.       |
| `geo/meta.json`           | TxDOT 2025 AADT stations near each site, FEMA NFHL zones and panel.                                                                              |
| `geo/flood-verdicts.json` | Share of each site inside the floodway / 1% / 0.2% annual-chance zones, and the sentence printed on the flood exhibit.                           |
| `build/plans.json`        | Per listing: cover source, the original pages carried over (surveys, plats, floor plans) and their crop, photos.                                 |
| `review/`                 | Broker review notes (source of the Dropbox PDF) and both QA reports with fix status.                                                             |
| `build/`                  | The renderer: `maps.mjs` (MapLibre maps), `pkg.py` (HTML), `flow.js` (spec/demographics pagination), `print.mjs`, `assemble.py`.                 |
| `lib/`                    | Data fetchers: FEMA NFHL, TxDOT AADT, map job builder.                                                                                           |

## Sources, and what each may be used for

- **Location / area / traffic maps** — OpenFreeMap vector tiles in this site's own
  brand style (`static/map-style.json`). © OpenMapTiles © OpenStreetMap contributors;
  the credit is printed on every map page.
- **Aerials and covers** — USGS The National Map, NAIP Plus / high-resolution
  orthoimagery. Public domain. Google/Bing imagery from the old packages is not reused.
- **Site boundaries** — Texas StratMap land parcels (county appraisal district data).
  Approximate; every aerial caption says so and points to the survey.
- **Traffic** — TxDOT AADT Annuals (public view), 2025 counts.
- **Flood** — FEMA National Flood Hazard Layer, flood hazard zones layer.
- **TREC IABS form** — appended from each original package unaltered, as the
  statute requires.

## Regenerating

Needs Python 3 with `pymupdf pillow shapely qrcode markdown numpy mapbox-vector-tile`, Node 22, and in `build/`
a local `echo '{"private":true}' > package.json && npm i playwright-core@1.56.1 maplibre-gl@5 qrcode`
(gitignored; without that `package.json` npm walks up and rewrites the site's own). In a cloud container
Chromium must also trust the egress proxy CA (`~/.pki/nssdb`, see issue #164).

`build/all.sh` runs everything from a fresh checkout, in about 30 minutes:

1. `fetch_originals.py`: every listing's original broker package, into `originals/`. The URLs are
   pinned in `build/originals.json`: since 2026-10-14 each property's live `package_pdf` is Erik's
   edited copy of this generator's output, and `extract.py`'s page recipes do not match it (101 W.
   Commerce has no page-8 photo there). The pinned file is the first `package_pdf` each Prismic
   document held, from its version history; each was checked against the page list in
   `data/<uid>.json` (2026-11-12).
2. `extract.py`: covers, photos and carried-over exhibits from the originals, into `covers/`,
   `photos/` and `exhibits/`. The recipe is the file name in `build/plans.json`:
   `photos/<uid>-p<page>-<n>.png`, `covers/<uid>[-trim].png`, `exhibits/<uid>-p<page>.png`.
   Anything under `build/assets/` is committed as is.
3. `flood_verdicts.py`: the FEMA sentence for each site, into `geo/flood-verdicts.json`.
4. `make_jobs.py`, then `maps.mjs`: every map, into `maps/<uid>/`. A map is skipped only when
   its job spec matches the one stored beside it (`<map>.job.json`), so moving a pin re-renders
   that site's maps. The map style is not part of the spec: after a style change, pass `--force`.
   A map whose request for a tile, a glyph or an icon failed or was refused, or that takes more than 25 minutes
   (`MAP_JOB_MINUTES`), fails and keeps the old image (`python3 build/test_map_failures.py`). It cannot tell a
   tile the server lost from an empty one: OpenFreeMap answers 200 with nothing in it for both, so look at the map.
   The TxDOT and FEMA caches in `geo/traffic/` and `geo/flood/` are keyed by the query point.
   A query that fails four times, or is cut off at the server's limit, stops the build and caches
   nothing (`lib/arcgis.py`). So does a site that FEMA's A, V and X zones do not cover: FEMA maps Zone X
   as a zone too, so a gap, a Zone D or an AREA NOT INCLUDED is a place nobody has rated
   (that answer is cached: delete its file in `geo/flood/` once FEMA has rated the place). Until
   2026-12-29 a failed FEMA query printed "Zone X, minimal flood hazard"
   and a failed TxDOT one quietly cost the listing its traffic map. A listing that truly has no TxDOT
   station gets the plain Area Map, and the run says so. `python3 build/test_fetchers.py` tests all of
   this offline, with a stand-in `curl`.
5. `postfix.py`: patches the one no-data scan line in the USGS imagery at Seguin
   (`build/postfix.json`). Re-measure it if that site's framing ever changes.
6. `pkg.py`, `print.mjs`, `assemble.py`: `out/pdf/<website title>.pdf`, with the original TREC
   IABS page appended.

To change a listing, edit `data/<uid>.json`. `python3 build/test_packages.py` checks, offline, what the
package pages say about traffic counts and surveys, the crossing and business lookups, that `all.sh`
stops its other map processes when one fails, and that a logo file cut short stops the build.

A new listing with no original package (Hwy 46 and Coughran Road and IH-10 and FM 1518, Matt
Howard 2026-11-11) needs `data/<uid>.json` from the broker's intake form (with `"pages": []`), a
`geo/sites.json` entry (`apply_landid.py` fills the boundary), `build/heroes.json` and
`build/filenames.json` entries, and a `build/plans.json` entry with `iabs_from`, the listing whose
original supplies the TREC IABS page, which is the same brokerage boilerplate on every package.
`make_jobs.py` adds its `geo/meta.json` entry. Nothing comes out of `extract.py` for it. Title and map-label changes that are not typos
go in `build/overrides.json`. Typo fixes go in `build/corrections.json`; a `scope` key limits
one to a single section.

The documents for the people involved are made separately:

- `review_pdf.py`: `review/review-notes.md` becomes `out/00 - Review Notes (read first).pdf`.
- `showcase.py [facts-checked]`: `out/01 - Before and After.pdf`.
- Uploading to Dropbox is not done from here. Use one of reddoor-maintenance's two uploaders,
  run from that repo's checkout:
  1. [`scripts/dropbox.mjs`](https://github.com/reddoorla/reddoor-maintenance/blob/main/scripts/dropbox.mjs)
     (reddoor-maintenance#1388) is the first choice. It calls the Dropbox API with the app's
     refresh token. Run `node scripts/dropbox.mjs check` first, then
     `node scripts/dropbox.mjs upload <folder> <file…>`, which verifies each file's
     `content_hash`.
  2. [`scripts/dropbox-file-request-upload.mjs`](https://github.com/reddoorla/reddoor-maintenance/blob/main/scripts/dropbox-file-request-upload.mjs)
     (reddoor-maintenance#1395) is the fallback, for when `check` fails before naming the
     account or prints `MISSING` for `files.content.write`. It fills a Dropbox file request's
     upload page. Follow its runbook,
     [`docs/runbooks/dropbox-file-request-upload.md`](https://github.com/reddoorla/reddoor-maintenance/blob/main/docs/runbooks/dropbox-file-request-upload.md).

`review/` also holds both QA reports, with every finding marked fixed or open.

## Package standards (Roalson markup, 2026-10-12)

The client's marked-up 116 Old San Antonio Road package set these for every listing. They
live in the generator, so a rebuild picks them up:

- Cover: no property-type chip after the transaction ("For Sale", not "For Sale · Land"), a
  larger contact block, and the Ri watermark sized so its right edge lines up under the
  Roalson Interests wordmark (`--mark-w` in `template.css`).
- Spec pages: a row labelled "Investment" prints as "Price" (`LABEL_STANDARD` in `pkg.py`).
  The data files keep the broker's wording.
- Exhibits, in order: Location Map, Area Map with Traffic Counts, Aerial Map, FEMA Flood
  Zones. The close street map and the close aerial are gone. A site with no TxDOT station
  falls back to a plain Area Map.
- No survey page unless `build/plans.json` sets `"keep_survey": true` for that listing. None
  does: Matt Howard's package comments (2026-10-12) remove every survey. Four listings' "See Survey"
  cross-references are cut in `build/corrections.json`; St. Mary's flood sentence, which reports
  what the survey shows, is the broker's and stays.

Two per-site fields in `geo/sites.json` feed the area and aerial maps:

- `intersection` (`lat`, `lon`, `label`): the closest major intersection. Both maps are framed
  to include it and label it. `python3 lib/intersection.py <lat> <lon>` lists crossings of
  motorway, trunk and primary roads in the OpenFreeMap tiles: those with a motorway or trunk
  first, then nearest first. Check its answer on the map before storing it.
- `businesses`: names to label first on the Area Map with Traffic Counts (as spelled in
  OpenStreetMap). The map adds supermarkets, DIY stores, hospitals and the like from the same
  tiles (`lib/pois.py`), up to six, labelled after the traffic counts and the intersection; a
  business whose label does not fit is left off, dot and all. A business with a logo shows the
  logo (below). The plain Area Map fallback shows OpenStreetMap's own POI labels instead.

### Logos on the Area Map (2026-11-12)

Where a business on the Area Map with Traffic Counts has a logo, the map shows the logo beside
its dot instead of its name (Erik, 2026-11-12). The operator's decision
`decisions/2026-11-12-2218-roalson-area-map-logos.md` in reddoor-workspace supersedes Operator
decisions 119 ("names and pins"). `build/logos.json` maps each logo file to the exact business
names it stands for; `lib/logos.py` matches on those names only, so a business not listed keeps
its name. `python3 build/logos.py <folder>` turns Erik's files (Dropbox `/Clients/Roalson
Interests/Listing PDFs/Surrounding Area Logos`: .eps, .ai, .pdf, .svg, .png; Ghostscript for
.eps) into the committed `build/assets/logos/*.png`, trimmed to the mark and 160 px tall. A
logo's file hash is part of the map's job spec, so replacing one re-renders the maps that use it.

`maps.mjs` places every label as text first, exactly as before, and the collision blockers that
keep road labels clear are those text boxes. Only then does a business with a logo swap its name
for the logo: where the name sat if it fits, else another spot beside its dot. A spot may not touch
another label, count, pin or dot, a rendered road label or shield, or the site outline. It may not
cover any part of a major road (motorway, trunk, primary, their links, or rail) that the name's own
box did not already cover. A logo may sit over a minor street, a service road, or a secondary or
tertiary road, as every name label already may. Protecting minor and service roads left no room for
any logo on any of the 25 maps (measured 2026-11-12). Secondary and tertiary roads joined them on
2026-11-16 (option B of reddoor-workspace
`decisions/2026-11-16-1835-roalson-logo-placement-relax-which-protection.md`): with them
protected, Walmart, Costco or Whataburger had a logo on 7 of the 15 maps that list one; without, 12. The rule matches `road_`, `bridge_` and `tunnel_secondary_tertiary` and their casings, which are
the same roads. Secondary and tertiary ramps stay protected, on a bridge too since 2026-12-29 (#366). Since then
a minor street may be covered on a bridge as anywhere else.

Since 2026-12-29 labels and their lines keep off the site wherever another spot is free (#294), a logo keeps
1 px of clear air between its outline and any dot (#368) and any leader line (#376), and nothing lies on the
scale bar, the legend, the credit or the north arrow (#373). A logo in `build/logo-check-approved.json` is
marked `tight` in its job and keeps the older rules for its air from dots and for a line over its own name,
which are the ones Erik's approval of it rests on. `python3 build/test_map_places.py` checks all
of it on real maps and on nine crowded ones. The facts under a map quote only counts the map shows
(`counts` in `<map>.boxes.json`, #292).

Logos are 22 px tall since 2026-11-16 (option C, Erik's pick; they were 28 px until then).
`build/logo-sizes.json` holds that default and Erik's scales, each with a `why` quoting him:
`logos.scale` scales a logo on every map (the Children's Hospital and University Health at 1.25),
and `listings.<uid>.scale` on one map, where `"*"` means every logo on it. The first match wins:
the logo named on the listing, then in `logos`, then the listing's `"*"`, else 1. A scaled height
is rounded to a whole px, halves up, so 1.25 × 22 draws at 28. `lib/logos.py` writes the height
into the job as `logo_px`, so a size change re-renders the maps it touches, and it stops the build
when a scale names a logo `build/logos.json` lacks or a listing `geo/sites.json` and
`geo/map-only.json` lack. A wide logo is capped at 92/28 of its height.

Since 2026-11-16 a logo that finds no room at the fixed spots also tries every position along each
side of its dot, 4 px apart, at 8, 20, 34 and 56 px. The logos are retried, in passes, while any
logo still finds a place, since one that moves off its name's spot can free room for another
(Sam's Club at 5930 Bandera placed only on the second pass at 28 px; at 22 px no map needs one). A business whose name had no room,
and so was left off, now tries its logo too, with no allowance for roads, and gets its dot back if
it fits.

Since 2026-12-29 (#455), when the spot at the end of the business's old name needs a leader line, the spots
beside the dot that need none come first. When that spot needs no line but the logo does not fit there,
or the business had no name on the map, the older order stands, so a fixed spot with a line can still
beat a free spot beside the dot.

Last of all, a logo may sit out along a horizontal leader line from its dot, 60 to 200 px out, 4 px
apart, right before left at each distance (Erik, 2026-11-16 3:00pm PT: "make the lines go horizontal
until they get to open space"). The logo stays clear of everything any spot must. Its line, like every
logo's line, may cross a road, but no symbol, label, count, pin, dot or the site, and it
may not cross another leader line (no logo's line may, since review round 2), except that it may
cross the business's own name, which the logo replaces. `boxes.json` records what each logo's line crosses (`line_under`, and every leader line in
`segs`), and the checks below fail on anything but the site where `siteLine` allows it. Such a logo records
`via: 'line'`. Ross at Dove Canyon, Walmart at 11714 Perrin Beitel, H-E-B and Tuff Shed at 5930
Bandera, NAPA at IH 10 at Scenic Loop, the Children's Hospital at 402 W. Nueva and Love's at IH 10 at
87 placed this way when measured on 2026-11-16 (Ross, Walmart at Perrin Beitel, Tuff Shed and the Children's Hospital take nearer spots since
2026-12-29). A listing with `logo_line_across_site: true` in
`geo/sites.json` (passed to the traffic job as `siteLine`) lets a horizontal line cross the site
(its fill and outline); no other logo's line may, and no logo box may touch the site. (Label lines keep
the older rule: they avoid the site where they can, and are not checked against symbols.) Only IH 10 at 87 has it, where Love's dot is inside
the site (the operator, 2026-11-16).

With no room anywhere the business keeps its name (`logo … (no room; name kept)` in the
log), or stays left off (`left off, as its name`). So outside the swapped boxes the map changes only
where a nameless logo brings back its dot or a logo draws a leader line; `logo_check.py` masks both.
Erik's hand edit on 2026-11-12 smeared part of SH 46 on Hwy 46 West Development Site, which is a
package made outside this generator; this never draws over a map. Each traffic map writes
`<map>.boxes.json`: every business's box, whether it got its logo, and for a logo, `under`, what a
separate query finds drawn beneath it that the rules protect (it must be empty). That query skips
what the name's own box already covered, cutting each 1 px cell at the box's exact edges: before
2026-11-16 a cell straddling the edge was queried whole, and St. Mary's recorded a street lying
0.69 px inside the name's box. It also writes
`marks`, the final boxes of every count, count dot, intersection label and ring, pin and business
label and dot, and `dropped`.

- `python3 build/test_logos.py` renders a fixture map (Hwy 46 at Spencer Ranch Blvd) through
  `maps.mjs`, with and without a test logo, and with test businesses added. It also renders five
  real maps with their real logos: Dove Canyon, Kingsville, 5930 Bandera, St. Mary's and IH 10 at 87
  (`build/test/`). Dove Canyon and Kingsville draw at the 22 px default (Kingsville's build gives
  Whataburger and CHRISTUS 28), and Bandera at 28 (option B's size, the input that still needs a
  second pass); St. Mary's and IH 10 at 87 carry their build sizes. It checks:
  - the logo is drawn above the map beside its dot;
  - the other businesses keep their names in place;
  - nothing else changes;
  - nothing protected lies under a logo, including where the first spot is over the interstate;
  - at the fixtures' sizes, Costco at Dove Canyon (room only under option B), Whataburger at
    Kingsville (room only at a ring spot), Sam's Club at Bandera (room only on the second pass) and a
    business whose name is too long for any spot all get their logo;
  - no logo overlaps a count, a ring, the pin, another label, a dot (`marks`) or another leader line
    (`segs`), and no logo's leader line crosses one of those, or a symbol or the site (`line_under`),
    but for the site line; each logo's record is its drawn box (`biz` marks matched one to one over every business); every
    business's line, logo or name, is in `segs`;
  - `overlaps()` itself, on hand-made records whose answers are known (check 11);
  - every logo has the pixels of its own file at its recorded box (check 12, `drawn()`): since 2026-12-29
    `build/logo_sheet.mjs` draws each file alone in the same browser and the two are compared, and a
    logo 1 px off, out of shape, covered even by a small spot or a pale wash, blank, cut off by the image's
    edge or swapped for another file fails;
  - `build/make_jobs.py`'s `site_jobs`, the real path into a job, carries Erik's sizes and `siteLine`;
  - the sizes in `build/logo-sizes.json`, including that UTSA, H-E-B and La Michoacana stay at 22 px
    on 402 W. Nueva, and that a logo given 28 px draws 28 px tall;
  - Ross at Dove Canyon on a horizontal line; Love's on a line across the site at IH 10 at 87, and
    its name kept on the same map without `siteLine`;
  - nothing protected recorded under any logo at St. Mary's (the clipped record);
  - `lib/logos.py` matches only listed names: "Lowe's Market" has its own logo and is not Lowe's;
    "Walmart Neighborhood Market" and "Walmart" are not Walmart Supercenter.

  Each of these mutations turns it red: a logo for every business (in the matching or in the
  renderer), the name instead of the logo, the logo drawn under the map, the road rule removed,
  option B undone, the ring removed, the retries removed, the nameless logos removed, the `taken`
  test skipped for logos, and a prefix match in `lib/logos.py`. Since 2026-11-16 so does each of
  these: `logo_px` dropped in `lib/logos.py` or ignored in `maps.mjs`; Erik's 125% applied to UTSA
  and H-E-B on 402 W. Nueva; a scaled logo allowed over a road label or over a count; the line
  candidates removed; the site line allowed on every map, on none, or for the logo box too; the
  record back to whole cells; and the name's box shrunk by 1 px in the record.

- `python3 build/logo_check.py [uid…]` (after `make_jobs.py`) renders every listing's traffic map
  with and without its logos into `qa/logos/`. It fails if anything outside the swapped boxes
  changed, if anything protected lies under a logo, or (since 2026-11-16) if a logo overlaps a
  count, a ring, the pin, another label or a dot, or its leader line crosses one of those, another
  leader line, a symbol, or the site (but for the site line). Since review round 3 (2026-11-17) it
  also fails on a logo box over another leader line, a record missing `segs` or a line's
  `line_under`, a logo file that would not decode, and (rounds 4 and 5) a logo whose record differs
  from its drawn box or has none. Since 2026-12-29 it also fails on a logo whose pixels are not its
  file's (`drawn()`), whose own dot is not drawn exactly once, or whose line is in `segs` twice. Before that, a renderer that let a scaled logo over a count, the pin or
  a label passed it on four maps.
- `python3 build/swap_area_map.py <uid> <their.pdf> <out.pdf>` puts the generator's current
  traffic map into a package Erik has edited by hand, replacing only that image. It refuses a stale
  or unstamped map, a page with other images over the map, or a page laid out differently, and it
  proves every page's text is unchanged. It replaces every image on that page that has the map's
  size and the displayed map's pixels, and proves none of them still holds the old map: a package
  saved again after an earlier swap can list an identical copy of the map that is not drawn, and
  PyMuPDF then names that copy (5001 Walzem Road, 2026-11-16). Since 2026-12-29 it writes the new map
  into those images in place, so a swap leaves no undrawn copy or spare content stream behind it; it
  refuses a map drawn from other inputs than today's (the stamp against the job `make_jobs.py` would
  build now); and another page stops it only if that page draws the map, not if it merely shares the
  map page's resources. `python3 build/test_swap_area_map.py` checks each case.

### What ties a logo to its dot, and the records behind the checks (2026-11-17)

The deep review of the option C promotion found that the checks above trusted records nothing checked
for completeness: two mutations, X1 (count and intersection-label lines left out of `segs`) and X2 (a
logo off its dot drawn with no line), passed both checkers, and so did a test logo whose line ran through
the SITE pin's stem (roalson-interests#380). Since then `test_logos.overlaps()` also runs `ties()`, so
both checkers fail:

- a logo farther than 9 px from its dot (`near` in `maps.mjs`), or a name farther than 9.5 px, with no
  line that starts at the dot and ends on the box;
- a business line, or a count or intersection label farther than 12 px from its point (`near` for labels,
  plus 0.5 px for `offsetWidth` rounding), whose line is not in `segs`, and a line in `segs` that nothing
  draws, or a second line from one label. `marks` records each placed label's point as `pt`, and every intersection ring's label must have
  one;
- a pin with no stem recorded. `maps.mjs` records the stem (`pin-stem`) and the north panel (`north`) in
  `marks`, and both are in `taken`, so no label, logo or line is placed over them;
- a logo with another dot (another business's, a count's, the pin's, an intersection ring) within 9 px
  of its box, or, for a logo with no leader line, closer to its box than its own dot
  (roalson-interests#379). 9 px is the renderer's own `near`: within it, a logo counts as beside its dot
  and gets no line. A logo on a line is joined to its dot by the line, so only the 9 px rule applies to it.
  Every dot is measured from its centre, the point it marks, as `near` is. So the pin's 18 px dot and a
  16 px intersection ring count only where their centre is that near, and the SITE tag is not a dot.
  Measured from each dot's drawn edge instead, and counting the SITE tag as a dot, four more logos would
  fail on 11-17's maps, with six findings: at IH 10 at Scenic Loop, Fairfield (8.4 px from the tag) and
  Circle K (4.0 px from the ring, 5.8 from the pin's dot, 8.1 from NAPA's dot), both of #379's map half,
  which stays open; Whataburger at IH 10 at Highway 46 (5.7 px from the pin's dot); and Whataburger at
  Hwy 46 and Coughran (7.4 px from the tag). Circle K and the Highway 46 Whataburger are Erik's forced
  spots.

Re-rendering all 26 Area Maps with Traffic Counts with these renderer changes moved no placement: every
logo box, line, `segs` and `dropped`, and every mark `staging` already recorded, matched `staging`'s
(measured 2026-11-17). The 25 wide aerials, which place intersection labels by the same rules beside the
north panel and the pin, rendered with `staging`'s renderer and with this one, are identical pixel for
pixel (largest difference 0/255; review round 1). A name's record is now the box the page drew.

The closer-dot rule fails four logos on three maps Erik approved on 11-17. The operator chose to keep
those maps as delivered (reddoor-workspace
`decisions/2026-11-17-1939-roalson-closer-dot-check-fails-approved-maps.md`), so
`build/logo-check-approved.json` lists each one: listing, business, the logo's box, each dot near it by kind, business name, distance from the box and centre (`at`), a date and a `why`.

| Listing                  | Logo                | Nearest other dot             |
| ------------------------ | ------------------- | ----------------------------- |
| Loop 1604 at Dove Canyon | Walmart Supercenter | Costco's, 6.6 px (own 8.0)    |
| Loop 1604 at Dove Canyon | Costco              | Ross's, 5.3 px                |
| Kingsville               | Walmart Supercenter | the 7,948 count's, 7.7 px     |
| Hwy 46 West              | The Home Depot      | Whataburger's, 8.8 px (own 8) |

`test_logos.approved()` takes those findings off only while the logo is within 0.5 px of its listed box and has exactly those dots near it, each within 0.5 px of its listed distance and centre, so a logo or a dot that moves, or a dot that goes or appears, fails. Only
closer-dot findings are taken off.

`lib/logos.py` now also refuses, in `build/logo-sizes.json`, a key it does not read (a listing entry
spelled `"scales"` was read as no scale), `"*"` under `logos.scale` (accepted and never applied), a scale
that rounds to under 1 px, and a `default_px` that is not a positive number. `make_jobs.py` refuses a
`logo_line_across_site` that is not `true` or `false` (the string `"false"` turned the line on)
(roalson-interests#381).

### Forced logo spots and excluded businesses (Erik's 11-17 asks)

On 2026-11-17 Erik asked for seven changes to the option C maps, and the operator let them break the
placement rules: "just try and make the best result possible and flag it". Three needed no rule break:
Whataburger on IH 10 at Menger Springs (added to its `businesses`) and on Hwy 46 West (added to its
map-only list, `business_limit` 5) both place by the rules, and Circle K's logo is now Erik's PNG
(`Circle_K.png`). Two mechanisms carry the rest.

- `build/logo-overrides.json` draws a logo at a set spot: per listing, by business name as the map prints
  it, `at` is the logo's centre in CSS px from its dot. `maps.mjs` draws forced logos after every other
  logo has its place, so nothing else on the map moves (the rule-placed logos are tried while the forced
  business still shows its name), with a leader line from the dot when the logo is more than 9 px away.
  Nothing is checked at render time. Each override carries a `why` quoting the ask, a plain-words `flag`
  for the read-me, and `breaks`, the exact list of rules the spot breaks in `logo_check.py`'s words
  (`line over site-line`, `under road_motorway`, `outside the open map` for a box past the margins every
  placed label keeps, ...). `logo_check.py` fails unless the rendered map breaks exactly those, no more
  and no fewer, and fails on an override whose logo is not drawn forced exactly once, or a logo drawn
  forced with no override (where the box lands against `at` is checked by `test_logo_overrides.py`, not
  here). Findings are matched to a business by its place in `boxes.json`, not by name (review round
  1: two names sharing their first 24 characters took each other's findings). A finding recorded on
  another logo stays a failure even when the forced logo caused it, so a forced spot must keep clear of
  every other logo and leader line. `swap_area_map.py` likewise refuses a map whose logos cover anything
  protected, except a forced logo covering exactly its listed `under` layers. `lib/mapjobs.py` stops the
  build when an override names a business the map does not show with a logo, or a name two businesses
  on the map share. Four logos use it: UTSA Buena Vista at Urban Loop, Whataburger at IH 10 at
  Highway 46, Circle K at IH 10 at Scenic Loop, and Methodist at Menger Springs Road.
- `exclude_businesses` in `geo/sites.json` (a name and a `why`) removes a business OpenStreetMap still
  lists, before the cap on businesses is counted: Builder's Mark Home Improvement at 5001 Walzem, closed
  (Erik, 2026-11-16 and 11-17). Excluding a name not in the tiles, one name twice, or a name with no
  `why` stops the build. Without its dot the
  labels near IH 35 & Walzem Rd settle differently under the same rules: the intersection label, the
  34,246 and 133,684 counts and the Home Depot logo moved (measured 2026-11-17).

`python3 build/test_logo_overrides.py` checks, through `maps.mjs` and the real job path: a forced logo
is centred at its dot plus `at`, with its line to the box's nearest point, and the other businesses
keep the records they have when it has no logo; a forced logo whose name fits nowhere is drawn with its
dot back; `logo_check.allowed()` passes the exact list and fails a missing or extra break, a forced
logo not drawn forced, and an unlisted forced logo; `lib/logos.forced()` refuses an unknown listing, a
malformed `at`, a missing `why`, `flag` or `breaks` and a break that is not a string; on hand-made records,
a shared 24-character name prefix, a finding on a covered logo, a box past the margins and a forced name
drawn twice; `swap_area_map.under_ok()`; Builder's Mark is in the Walzem tiles and excluded from its
job; a stale or doubled exclusion, one with no `why`, and an override for a business not on the map or
for a name two of its businesses share stop the build. Twenty mutations each turn it red (the table is
in roalson-interests#384's body; three of them turn it red by stopping the build or a crash rather than
by a failed check).

### Map-only sites (2026-11-13)

Three current packages were made outside this generator: Hwy 211, Hwy 46 West and Hwy 87
Development Sites. Their maps are not this renderer's. They use a grey basemap with white roads,
are 1680×1724 where this renders 1680×1725, use a different scale-bar rule, and on 211 and 87 the
counts were placed by hand, up to 70 px from TxDOT's points. So none can be reproduced from
inputs here. The operator chose (reddoor-workspace
`decisions/2026-11-13-0343-roalson-three-packages-maps-not-reproducible.md`) to regenerate Hwy 46
West's map at Erik's frame and to leave 211 and 87 without logos.

`geo/map-only.json` lists such a site. `build/map_only.py` documents its fields: the SITE pin, the
intersection, the businesses and a cap on them, the pinned TxDOT stations, a fixed `view` (center
and zoom), `height_px` and `logo_line_across_site`. Any key it does not read stops the build. `make_jobs.py` builds only its Area Map with Traffic Counts, from the
broker's Land ID outline in `geo/landid/<uid>.json`. The site is kept out of `geo/sites.json`, so
the full-package steps never see it, and a uid in both files is refused. `maps.mjs` cuts the
bottom rows off to `height_px`, never rescaling (a fractional screenshot clip returns 1723 rows and
resamples them). So `swap_area_map.py` replaces Erik's image exactly, as it does for the other 23.
Erik's frame for Hwy 46 West was solved from his three count dots and the intersection ring, which
all agree to within 1 px (z 13.6768). On the regenerated map the count dots sit within 0.7 px of
his and the SITE pin within 0.4 px.

- `python3 build/test_map_only.py` checks:
  - one job, at the entry's frame and height;
  - the pinned counts, in order;
  - the businesses and the cap on them;
  - a station that is not near the site, an empty station list, or a listed business missing
    from the tiles stops the build;
  - a map-only map with no room for a listed business or a count is not written or stamped
    (map-only jobs are `strict`). With names only, Whataburger and The Home Depot do not both fit at
    Erik's frame; with logos they do, and the render must then pass (2026-12-29);
  - a uid in both files is refused;
  - the cut is not a rescale, the `.jpg` path writes a JPEG of that size, and a `heightPx` taller
    than the map or not a whole number fails the render;
  - each count dot lands where the frame puts its station.

  Each of these mutations turns it red:
  - pinned stations ignored, or an empty list falling back to automatic picks;
  - the frame ignored;
  - `heightPx` ignored, or not validated;
  - the location map built too;
  - a missing station skipped, or a missing business only printed;
  - `strict` ignored in `maps.mjs`, or not set on a map-only job;
  - the count arm of `strict` removed, or a business left in `dropped` after its logo found room;
  - the cap ignored;
  - a rescale instead of a cut;
  - PNG bytes written to the `.jpg`;
  - a uid allowed in both files.

  Any change to `maps.mjs` or `tilejob.mjs` changes the renderer hash in every map's stamp. So the next `maps.mjs` run
  re-renders all 25 sites' maps from the tiles live that day, and until then `swap_area_map.py` refuses
  the maps rendered on 2026-11-12. The review PDFs delivered that day are not affected.

`build/heroes.json` maps each listing to its Land ID share link (Matt Howard, 2026-10-12) and
the path its hero image has, `build/assets/heroes/<uid>.jpg`. When that file exists the
cover uses it instead of the NAIP aerial, credited "Aerial: Land id® · © Mapbox © Maxar". Its optional
`pos` is the cover's CSS `object-position`: the client's markup asked that the watermark not sit on
the boundary, so 116 Old San Antonio Road (`27%`), IH 10 at Highway 87 (`5%`) and Hwy 46 (`21%`) are
cropped to move their outlines clear of it. Hwy 46's 61 acres are wider than the crop, so its
south-west tail still runs under the watermark. A listing
whose plan sets a `cover` (photography: 25331 IH-10 West, 101 W Commerce, 13810 Lookout Road, Urban
Loop Road) keeps it.

### Land ID (2026-10-12)

`node build/fetch_landid.mjs [uid…]` reads each share with no account. A share page's own
`share.json` call is refused to a plain `curl` (403), so the script loads the page in Chromium
and keeps that response: every polygon the broker drew, into `geo/landid/<uid>.json`. The hero is
a 1920×1080 capture of `id.land/map-screenshot/<slug>`, the view Land ID's own og:image is made
from. On the 14 shares that had one, the capture differs from Land ID's image by 0.01 to 1.10 of
255 on 13; on Menger Springs Road it differs by 29.4 because Mapbox has replaced the imagery under
the same outline. Two different sites differ by 48. Layers the broker switched on in a share
(`enabled_layers`: the floodplain at St. Mary's, parcels at 5930 Bandera and IH 10 at Highway 46)
are switched off for the hero, so a cover never shows a flood overlay without its legend; with the
floodplain on, St. Mary's differed from Land ID's own image by 3.8, and with it off by 0.08. It is
not part of `all.sh`, because the broker keeps editing the maps: re-fetch on purpose and review the
diff.

`python3 build/landid_compare.py` compares each Land ID outline with the boundary in
`geo/sites.json`: acres, overlap (IoU), and the FEMA sentence each would print. Recomputing the
current boundaries through the same code reproduces all 18 stored sentences.
`python3 build/apply_landid.py "October 2026" <uid…>` then writes the Land ID outline into
`geo/sites.json` for the listings named, with `boundary_source` and a `boundary_note` that says
where it came from. Since 2026-10-12 eight listings use it (Matt Howard's package comments):
Cascade Caverns, IH 10 at Highway 87, IH 10 at Menger Springs (both tracts), IH 10 at Scenic
Loop, IH 10 East at Loop 1604, Loop 1604 at Highway 181, Hwy 46 at Spencer Ranch and Menger
Springs Road. On 2026-10-13 eleven more followed, the ones whose FEMA sentence does not change
with the outline (Operator decisions 120). Three keep their county parcels: 5001 Walzem, IH 35 at
Wonderworld and 13810 Lookout Road. St. Mary's moved on 2026-10-13, because on the Land ID outline it
reads Zone X, which is what the broker's own 2023 survey certifies.

Per-site extras in `geo/sites.json`: `aerial_notes` (a plain label on the Aerial Map, such as IH 10
at Highway 87's "HEB Owned" on Kendall CAD parcel 15300), `manual_businesses` (a name and dot
for a business OpenStreetMap does not have yet, such as "H-E-B (opening soon)" on Bexar CAD parcel
619012 at IH 10 East and Loop 1604), and `traffic_pad` (extra pixels of padding
that zoom the traffic map out). `build/overrides.json` can also carry `drop_rows`, labels of spec
rows to leave out, and stops the build if one names a row that does not exist.
`build/check_corrections.py` fails when a correction's `find` matches nothing, which the build
itself would ignore.

`maps.mjs` caches NAIP tiles in `tilecache/naip/` and retries a failed tile with backoff. A
map with a tile that never arrived is not written or stamped, and the process exits non-zero,
so `all.sh` stops before `pkg.py`. `postfix.json` still names the retired close aerial at
Seguin; whether the wide aerial there needs the same seam patch has not been checked.

## Known limits

- Four sites had no reliable parcel match and were shown by pin until 2026-10-12: Menger
  Springs Road, IH 10 East at Loop 1604, Loop 1604 at Highway 181, and Tract 1 of IH 10
  at Menger Springs. All four are now outlined from Land ID.
- The FEMA sentence (`build/flood_verdicts.py`) gives whole percentages, reports the 1% annual
  chance area as one share with the regulatory floodway inside it, and treats any share under 0.5%
  as mapping noise. Since 2026-10-13 every changed sentence matched an independent check against
  FEMA's live NFHL; Menger Springs Road's 0.08% sliver now reads Zone X, as the broker's row does.
- Flood percentages are computed on the boundary in `geo/sites.json` (the broker's Land ID
  outline on the 20 listings above, the county parcel outline on the other three), so a 1–2% overlap is
  usually boundary misalignment; the exhibit says "along the edge" below 3%.
- The QR code points at `https://www.roalson.com/properties/<uid>`, which only
  resolves once the new site is live on that domain.
