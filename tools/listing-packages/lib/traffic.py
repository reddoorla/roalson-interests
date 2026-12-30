import json,os,math,re
from arcgis import query
AADT="https://services.arcgis.com/KTcxiTD9dsQw4r7Z/arcgis/rest/services/TxDOT_AADT_Annuals_(Public_View)/FeatureServer/0/query"
CACHE=os.path.join(os.path.dirname(__file__),'..','geo','traffic'); os.makedirs(CACHE,exist_ok=True)
def strength(s):
    """A count weighed down by its distance: how the map chooses its counts, and the list under it its third row."""
    return s['qty']/(1+s['d']/(150 if s['d']<=600 else 400))
def road_name(r):
    r=(r or '').strip()
    m=re.match(r'^(IH|US|SH|FM|SL|SS|BI|BU|RM|PR|SPUR|LOOP)\s*0*(\d+\w*)$',r)
    if m:
        k,n=m.groups(); k={'SL':'Loop','SS':'Spur','BI':'Bus. IH','BU':'Bus. US','RM':'RM','PR':'PR'}.get(k,k)
        return f'{k} {n}'
    return r.title()
def stations(key,lat,lon,radius_m):
    p=os.path.join(CACHE,f'{key}@{lat:.6f},{lon:.6f},{radius_m}.json')
    # An empty answer is never cached, and an old cached [] is asked again: until 2026-12-29 a failed query was
    # cached that way too (#365).
    if os.path.exists(p) and (hit:=json.load(open(p))): return hit
    d=query(f'{key}: TxDOT',AADT,{'geometry':f'{lon},{lat}','geometryType':'esriGeometryPoint','inSR':4326,'distance':radius_m,'units':'esriSRUnit_Meter',
        'outFields':'TRFC_STATN_ID,AADT_RPT_YEAR,AADT_RPT_QTY,ON_ROAD,LATITUDE,LONGITUDE,AADT_RPT_HIST_01_QTY','returnGeometry':'false','f':'json'},60)
    out=[]
    for f in d['features']:
        a=f['attributes']
        if not a.get('AADT_RPT_QTY'): continue
        dist=math.hypot((a['LATITUDE']-lat)*111320,(a['LONGITUDE']-lon)*111320*math.cos(math.radians(lat)))
        out.append({'id':a['TRFC_STATN_ID'],'year':a['AADT_RPT_YEAR'],'qty':a['AADT_RPT_QTY'],'prev':a.get('AADT_RPT_HIST_01_QTY'),'road':road_name(a['ON_ROAD']),'raw_road':a['ON_ROAD'],'lat':a['LATITUDE'],'lon':a['LONGITUDE'],'d':round(dist)})
    out.sort(key=lambda s:s['d'])
    if out: json.dump(out,open(p,'w'))
    return out
