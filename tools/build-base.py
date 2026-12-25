# Turns data/raw-osm-base.json into base.json (streets, sea, beach, parks, other buildings). Needs shapely.
import json,collections,math
from shapely.geometry import Polygon,LineString,box,MultiLineString
from shapely.ops import unary_union,polygonize,linemerge,split
from shapely import make_valid,STRtree,transform
import numpy as np
W,S,E,N=-.500,38.332,-.385,38.440
K=(111320*math.cos(math.radians(38.374)),110996)                     # metres from the south-west corner
m=lambda lon,lat:((lon-W)*K[0],(lat-S)*K[1])
A=[1.1436800769e-5,3.1956480676e-7,-.44768161529942];B=[-2.5160772247e-7,9.0032569878e-6,38.361420061749584]
ll=lambda x,y:(A[0]*x+A[1]*y+A[2],B[0]*x+B[1]*y+B[2])
frame=box(0,0,*m(E,N));near=box(*m(-.462,38.345),*m(-.396,38.403))
s=open('buildings.js',encoding='utf8').read();db=json.loads(s[s.index('{'):].rstrip().rstrip(';'))
ours=[make_valid(unary_union([make_valid(Polygon([m(*ll(*q)) for q in p])) for h,p in b['parts']])) for b in db['data']];tree=STRtree(ours)
def polys(g):return [g] if g.geom_type=='Polygon' else [p for q in getattr(g,'geoms',[]) for p in polys(q)]
def lines(g):return [g] if g.geom_type=='LineString' else [p for q in getattr(g,'geoms',[]) for p in lines(q)]
def shape(e):
    if e['type']=='way':
        q=[m(p['lon'],p['lat']) for p in e['geometry']];return make_valid(Polygon(q)) if len(q)>3 and q[0]==q[-1] else None
    part=lambda r:unary_union(list(polygonize(unary_union([LineString([m(p['lon'],p['lat']) for p in x['geometry']]) for x in e['members'] if x.get('geometry') and len(x['geometry'])>1 and (x['role']=='inner')==r]))) or [Polygon()])
    return make_valid(part(False).difference(part(True)))
def flat(c):
    q=[(round(x*2),round(y*2)) for x,y in c];o=list(q[0]);
    for a,b in zip(q,q[1:]):
        if a!=b:o+=[b[0]-a[0],b[1]-a[1]]
    return o
def ring(p):return [flat(p.exterior.coords)]+[flat(i.coords) for i in p.interiors if Polygon(i).area>60]
out={k:[] for k in('green','golf','sand','pitch','pool','old','street','tram')}
area=collections.defaultdict(list);road=collections.defaultdict(list);coast=[]
for e in json.load(open('data/raw-osm-base.json'))['elements']:
    t=e['tags'];h=t.get('highway')
    if h:
        q=[m(p['lon'],p['lat']) for p in e['geometry']]
        c=1 if h[:4] in('prim','seco') else 2 if h.startswith('tert') else 3
        if h=='pedestrian' and t.get('area')=='yes':continue
        road[(c,t.get('name:es') or t.get('name',''))].append(LineString(q));continue
    if 'railway' in t:
        if t.get('tunnel')!='yes':out['tram'].append(LineString([m(p['lon'],p['lat']) for p in e['geometry']]))
        continue
    if t.get('natural')=='coastline':coast.append(LineString([m(p['lon'],p['lat']) for p in e['geometry']]));continue
    g=shape(e)
    if g is None or g.is_empty:continue
    n,l=t.get('natural'),t.get('leisure')
    if 'building' in t:
        hit=tree.query(g)
        if len(hit) and sum(g.intersection(ours[i]).area for i in hit)>.2*g.area:continue
        try:f=float(t.get('building:levels','') or 0)
        except ValueError:f=0
        g=g.intersection(near).simplify(.7)
        for p in polys(g):
            if p.area>25:out['old'].append((min(f or 2,25),p))
    elif n in('beach','sand'):area['sand'].append(g)
    elif n=='water':area['pool'].append(g)
    elif l=='swimming_pool':area['pool'].append(g)
    elif l=='pitch':area['pitch'].append(g)
    elif l=='golf_course':area['golf'].append(g)
    elif l in('park','garden') or t.get('landuse') in('grass','forest','village_green','recreation_ground') or n in('wood','scrub') or t.get('golf') in('green','tee'):area['green'].append(g)
sizes={}
for k,l in area.items():
    g=unary_union(l) if k!='pool' else None
    for p in (polys(g.intersection(frame).simplify(.8)) if g else [p for q in l for p in polys(q.intersection(frame).simplify(.3))]):
        if p.area>((12 if k=='pool' else 40) if p.intersects(near) else 900) and p.intersects(near.buffer(2500)):out[k].append(ring(p))
out['old']=[[round(f),*ring(p)] for f,p in out['old']]
def tidy(l,tol):
    g=linemerge(unary_union(l)) if len(l)>1 else l[0];return [x.simplify(tol) for x in lines(g.intersection(frame)) if x.length>(12 if x.intersects(near) else 90)]
mid=near.buffer(700);got={k:[x for x in tidy(l,.8) if k[0]<3 or x.intersects(mid)] for k,l in sorted(road.items())}
out['street']=[[c,n,*[flat(x.coords) for x in l]] for (c,n),l in got.items() if l]
out['tram']=[flat(x.coords) for x in tidy(out['tram'],1)]
c=linemerge(coast);c=max(lines(c),key=lambda x:x.length);print('coast',c.length,c.coords[0],c.coords[-1],frame.bounds)
# beyond the data the coast is only sketched, so the sea has no visible edge
far=box(-12000,-12000,30000,18000);c=LineString([(-13000,-5200),(-5000,-1500),*c.coords,(9500,17000),(9800,19000)])
sea=max(split(far,c).geoms,key=lambda p:p.centroid.x);print('sea',sea.area)
out['sea']=ring(Polygon(sea.exterior).simplify(2))
out.update(origin=[W,S],step=[.5/K[0],.5/K[1]])
s=json.dumps(out,separators=(',',':'),ensure_ascii=False);open('base.json','w').write(s)
import gzip;print(len(s),len(gzip.compress(s.encode())),{k:len(v) for k,v in out.items()})
print(sorted({n for c,n,*_ in out['street'] if c<3})[:60])
