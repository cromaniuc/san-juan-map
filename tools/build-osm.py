# Turns data/raw-osm.json and data/raw-osm-names.json into osm.js. Needs shapely. Usage: python3 tools/build-osm.py
import json,re,collections
from shapely.geometry import Polygon,Point
from shapely.ops import unary_union
from shapely import make_valid
A=[1.1436800769e-5,3.1956480676e-7,-.44768161529942];B=[-2.5160772247e-7,9.0032569878e-6,38.361420061749584]
def xy(lon,lat):
    u=lon-A[2];v=lat-B[2];d=A[0]*B[1]-A[1]*B[0];return((u*B[1]-A[1]*v)/d,(A[0]*v-B[0]*u)/d)
s=open('buildings.js',encoding='utf8').read();db=json.loads(s[s.index('{'):].rstrip().rstrip(';'));D=db['data']
F={b['id']:make_valid(unary_union([make_valid(Polygon(p)) for h,p in b['parts']])) for b in D}
lots=[make_valid(Polygon(l)) for l in db['lots']]
on=[[b['id'] for b in D if F[b['id']].representative_point().within(l)] for l in lots]
own=collections.defaultdict(list)                       # plots that belong to one record
for l,p in zip(lots,on):
    if len(p)==1:own[p[0]].append(l)
raw=json.load(open('data/raw-osm.json'));E=[]
for e in raw['elements']:
    c=e if e['type']=='node' else e['center'];E.append((e['tags'],c['lon'],c['lat'],Point(xy(c['lon'],c['lat'])),e['type'],e['id']))
def usable(t):return not(t.get('shop') or t.get('amenity') or t.get('office') or t.get('landuse') in('retail','commercial','religious') or re.match(r'(bloque|condomina) *[\dIV]*$',t['name'],re.I))
def tidy(n):
    n=re.sub(r'^resid\. ','Residencial ',n);n=n.replace('Urbanizacion','Urbanización').replace(' beach',' Beach');return n[0].upper()+n[1:]
shape=[];seen=set()
for e in json.load(open('data/raw-osm-names.json'))['elements']:
    if e['type']!='way' or not usable(e['tags']):continue
    q=[xy(p['lon'],p['lat']) for p in e['geometry']]
    if len(q)>3 and q[0]==q[-1]:shape.append((tidy(e['tags']['name']),make_valid(Polygon(q))));seen.add(e['id'])
loose=[(tidy(t['name']),p) for t,_,_,p,k,i in E if k=='relation' and t.get('name') and (t.get('building') or t.get('landuse')=='residential') and usable(t)]
names,zone={},{}
for b in D:
    i=b['id']
    if not b['n']:continue
    f=F[i];hit=[(g.area,n,g) for n,g in shape if f.intersection(g).area>.4*f.area]
    if hit:_,names[i],zone[i]=max(hit,key=lambda h:h[0])
    else:
        n={n for n,p in loose if any(p.within(l) for l in own[i])}|{n for n,g in shape if any(g.intersection(l).area>.6*g.area for l in own[i])}
        if len(n)==1:names[i]=n.pop();print('by plot',names[i],b['addr'][0])
def assign(points):
    c=collections.Counter()
    shared=[l for l,p in zip(lots,on) if len(p)>1]
    for p in points:
        who={i for i in F if any(p.within(l) for l in own[i])}|{i for i,g in zone.items() if p.within(g)}
        if not who and any(p.within(l) for l in shared):     # one plot, many houses: only a pool right beside one house
            near=sorted((F[i].distance(p),i) for i in F)[:2]
            if near[0][0]<12 and near[1][0]>1.6*near[0][0]:who={near[0][1]}
        for i in who:c[i]+=1
    return dict(c)
pools=[(round(x,5),round(y,5),p) for t,x,y,p,_,_ in E if t.get('leisure')=='swimming_pool']
court=lambda r:[p for t,_,_,p,_,_ in E if t.get('leisure')=='pitch' and re.search(r,t.get('sport',''))]
old=open('osm.js').read();out=json.loads(old[old.index('{'):].rstrip().rstrip(';'))
bus=[];
for t,x,y,p,_,_ in E:
    if t.get('highway')=='bus_stop' and not any(abs(x-b[1])<1e-5 and abs(y-b[2])<1e-5 for b in bus):bus.append([t.get('name','Bus'),round(x,5),round(y,5)])
out.update(date=raw['osm3s']['timestamp_osm_base'][:10],pools=[[x,y] for x,y,p in pools],bus=bus,name=names,pool=assign([p for *_,p in pools]),tennis=assign(court(r'(^|;)tennis')),padel=assign(court(r'padel|paddle')))
open('osm.js','w').write('// © OpenStreetMap contributors, ODbL. Built by tools/build-osm.py on the data-update branch\nconst osm='+re.sub(r'("(?:pools|tram|supermarket|pharmacy|school|bus|name|pool|tennis|padel)":)',r'\n\1',json.dumps(out,separators=(',',':'),ensure_ascii=False))+'\n')
by={b['id']:b for b in D}
for k in('name','pool','tennis','padel'):print(k,'flats',sum(by[i]['n']>1 for i in out[k]),'single',sum(by[i]['n']==1 for i in out[k]),'max',0 if k=='name' else max(out[k].values()))
print('bus',len(bus),bus[:8],sum(b[0]=='Bus' for b in bus))
print([(by[i]['addr'][0],n) for i,n in names.items() if by[i]['n']==1][:90])
print('pool n=0',[by[i]['addr'][0] for i in out['pool'] if not by[i]['n']])
print('new flats without pool',[(by[i]['addr'][0],names.get(i)) for i in by if by[i]['n']>40 and i not in out['pool']])
