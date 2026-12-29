import json,math,os,re
from shapely.geometry import Point,box,mapping,shape
from shapely.ops import unary_union
from shapely.validation import make_valid
from arcgis import query
NFHL="https://hazards.fema.gov/arcgis/rest/services/public/NFHL/MapServer/28/query"
CACHE=os.path.join(os.path.dirname(__file__),'..','geo','flood')
os.makedirs(CACHE,exist_ok=True)
def classify(p):
    z=(p.get('FLD_ZONE') or '').upper(); sub=(p.get('ZONE_SUBTY') or '').upper()
    if 'FLOODWAY' in sub: return 'floodway'
    if re.fullmatch(r'(A|V)(E|H|O|R|\d+)?',z): return 'a100'
    if z=='X' and ('0.2' in sub or 'LEVEE' in sub): return 'x500'
    return None
def studied(p):
    """Whether FEMA says what the hazard is there. Zone D is "undetermined" and AREA NOT INCLUDED is no zone."""
    return classify(p) is not None or (p.get('FLD_ZONE') or '').upper()=='X'
def flood_geojson(key,lat,lon,half_m,site=None):
    """The hazard zones FEMA maps around a site. A failed query stops the build (lib/arcgis.py), and so does an
    answer with no zone of any kind: FEMA maps Zone X as a zone too, so that place is not mapped, and "Zone X,
    minimal flood hazard" would be a claim nobody measured (#352). The A, V and X zones must also cover `site`
    (about 30 m round the point, without one) to within the 0.5% a verdict calls noise."""
    out=_fetch(key,lat,lon,half_m)
    if not out['_zones']: raise SystemExit(f'{key}: FEMA has no flood zone of any kind mapped within {half_m} m of {lat:.6f},{lon:.6f}, not even Zone X, so there is no flood exhibit to print')
    site=site or Point(lon,lat).buffer(0.0003)
    gap=site.difference(shape(out['_mapped'])).area/site.area
    if gap>=0.005: raise SystemExit(f"{key}: {gap:.1%} of the site is not in an A, V or X zone within {half_m} m of its centre (zones there: {out['_zones']}), so nothing can be said of its flood hazard")
    return out
def _fetch(key,lat,lon,half_m):
    p=os.path.join(CACHE,f'{key}@{lat:.6f},{lon:.6f},{half_m}.geojson')
    if os.path.exists(p):
        old=json.load(open(p))
        if '_mapped' in old: return old   # files from before 2026-12-29 lack it
    dlat=half_m/111320; dlon=half_m/(111320*math.cos(math.radians(lat)))
    env=json.dumps({'xmin':lon-dlon,'ymin':lat-dlat,'xmax':lon+dlon,'ymax':lat+dlat,'spatialReference':{'wkid':4326}})
    g=query(f'{key}: FEMA NFHL',NFHL,{'geometry':env,'geometryType':'esriGeometryEnvelope','inSR':4326,'spatialRel':'esriSpatialRelIntersects','outFields':'FLD_ZONE,ZONE_SUBTY,SFHA_TF,DFIRM_ID','returnGeometry':'true','outSR':4326,'geometryPrecision':6,'f':'geojson'},90)
    feats=[]; frame=box(lon-dlon,lat-dlat,lon+dlon,lat+dlat)
    mapped=unary_union([make_valid(shape(f['geometry'])).intersection(frame) for f in g['features'] if studied(f['properties'])])
    for f in g['features']:
        c=classify(f['properties'])
        if c: f['properties']['cls']=c; feats.append(f)
    out={'type':'FeatureCollection','features':feats,'_zones':sorted({(f['properties'].get('FLD_ZONE'),f['properties'].get('ZONE_SUBTY')) for f in g['features']},key=str),'_dfirm':sorted({f['properties'].get('DFIRM_ID') for f in g['features']},key=str),'_mapped':mapping(mapped)}
    if out['_zones']: json.dump(out,open(p,'w'))
    return out
