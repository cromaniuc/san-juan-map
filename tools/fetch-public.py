"""Collects official data for the buildings on the map: energy certificates (GVA/IVACE),
income by census section (INE) and rent by census section (Ministry of Housing)."""
import io,json,re,sys,traceback,collections,datetime,zipfile,requests
import pandas as pd
UA={'User-Agent':'Mozilla/5.0 (san-juan-map; github.com/cromaniuc/san-juan-map)'}
def get(u,**k):
    r=requests.get(u,headers=UA,timeout=300,**k);print('GET',r.status_code,len(r.content),r.headers.get('content-type'),u);r.raise_for_status();return r
def step(f):
    print('\n=====',f.__name__)
    try:return f()
    except Exception:traceback.print_exc(file=sys.stdout)
src=open('buildings.js',encoding='utf8').read();db=json.loads(src[src.index('{'):].rstrip().rstrip(';'))
B={b['id']:b for b in db['data']};print(len(B),'buildings')

def energy():
    u='https://dadesobertes.gva.es/dataset/a8a4b590-772d-4cba-a15c-fe6eff346431/resource/4b777aa6-1012-4a21-a4a8-92c144afb8f6/download/certificacion-energetica-de-edificios-en-alicante.csv'
    raw=get(u).content;print(raw[:700])
    enc='utf-8-sig'
    try:raw.decode(enc)
    except UnicodeDecodeError:enc='latin-1'
    df=pd.read_csv(io.BytesIO(raw),sep=None,engine='python',dtype=str,encoding=enc,on_bad_lines='skip')
    df.columns=[c.strip().upper() for c in df.columns];print(df.shape,list(df.columns))
    df['REFERENCIA_CATASTRAL']=df['REFERENCIA_CATASTRAL'].fillna('')
    df=df.assign(ref=df['REFERENCIA_CATASTRAL'].str.split(r'[,;\s]+')).explode('ref')
    df['id']=df.ref.str[:14];df=df[df.id.isin(B)]
    print('matching',len(df),'buildings',df.id.nunique());print(df.drop(columns=['DIRECCION'],errors='ignore').head(3).to_string())
    for c in('TIPO_REGISTRO','USO_EDIFICIO','CONSUMO_EP_LETRA','EMISIONES_CO2_LETRA'):print(df[c].value_counts(dropna=False).to_dict())
    print(df.VALIDO_HASTA.head(5).tolist())
    df[['id','ref','REGISTRO','TIPO_REGISTRO','USO_EDIFICIO','VALIDO_HASTA','CONSUMO_EP_LETRA','CONSUMO_EP_VALOR','EMISIONES_CO2_LETRA']].drop(columns='ref').assign(unit=pd.factorize(df.ref)[0]).to_csv('data/raw-energy.csv',index=False)

def income():
    for t in(30824,30833,30842,30851,30860,30869):
        try:
            x=get(f'https://www.ine.es/jaxiT3/files/t/csv_bdsc/{t}.csv').content.decode('utf-8-sig','replace')
            l=x.splitlines();print(t,l[1][:80]);k=[a for a in l[1:] if a.startswith('03014 ')]
            if k:
                print(len(k));print('\n'.join([l[0]]+k[:12]));yrs=sorted({a.split(';')[-2] for a in k});print(yrs)
                open('data/raw-income.csv','w').write('\n'.join([l[0]]+[a for a in k if a.split(';')[-2] in yrs[-2:]]));return
        except Exception as e:print(t,repr(e))

def sections():
    import geopandas as gpd
    for y in(2022,2021):
        for u in(f'https://www.ine.es/prodyser/cartografia/seccionado_{y}.zip',):
            try:
                open('/tmp/s.zip','wb').write(get(u).content);z=zipfile.ZipFile('/tmp/s.zip');shp=[n for n in z.namelist() if n.endswith('.shp')];print(shp)
                g=gpd.read_file('/tmp/s.zip!'+shp[0] if '/' not in shp[0] else 'zip:///tmp/s.zip!'+shp[0]);print(list(g.columns))
                g=g[g.CUMUN=='03014'].to_crs(4326);print(y,len(g))
                p=gpd.GeoDataFrame({'id':list(B)},geometry=gpd.points_from_xy([b['gps'][1] for b in B.values()],[b['gps'][0] for b in B.values()]),crs=4326)
                j=gpd.sjoin(p,g[['CUSEC','geometry']],how='left');print(j.CUSEC.value_counts(dropna=False).to_dict())
                j[['id','CUSEC']].to_csv(f'data/raw-sections-{y}.csv',index=False)
            except Exception as e:print(y,repr(e)[:300])

def rent():
    u='https://cdn.mivau.gob.es/portal-web-mivau/vivienda/serpavi/2026-03_09_bd_SERPAVI_2011-2024%20-%20DEFINITIVO%20WEB_v2.xlsx'
    e=pd.ExcelFile(io.BytesIO(get(u).content));print(e.sheet_names)
    m=pd.read_excel(e,e.sheet_names[0],header=None,dtype=str);print(m.fillna('').agg(' | '.join,axis=1).str.cat(sep='\n')[:7000])
    for n in e.sheet_names[1:]:
        if not re.search('secc|munic|distr',n,re.I):continue
        d=pd.read_excel(e,n,dtype=str);key=[x for x in d.columns if d[x].astype(str).str.startswith('03014').any()][:1];print(n,d.shape,list(d.columns[:8]),key)
        d=d[d[key[0]].astype(str).str.startswith('03014')];cols=[x for x in d.columns if re.search(r'_(22|23|24)$',x)];d[[*d.columns[:6],*[x for x in cols if x not in d.columns[:6]]]].to_csv('data/raw-rent-'+re.sub(r'\W','',n)+'.csv',index=False)
def osm():
    import json,collections
    B='(38.349,-0.455,38.399,-0.396)';F='(38.332,-0.500,38.440,-0.385)'
    q='[out:json][timeout:170];(way[highway~"^(primary|secondary|tertiary|unclassified|residential|living_street|pedestrian|primary_link|secondary_link|tertiary_link)$"]'+F+';way[railway~"^(tram|light_rail)$"]'+F+';wr[natural~"^(beach|sand|water|coastline|wood|scrub)$"]'+F+';wr[leisure~"^(park|garden|golf_course|pitch|swimming_pool)$"]'+F+';wr[golf]'+B+';wr[landuse~"^(grass|forest|village_green|recreation_ground)$"]'+F+';way[building]'+B+';relation[building]'+B+';);out geom;'
    for t in range(3):
        for u in('https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter','https://overpass.private.coffee/api/interpreter','https://maps.mail.ru/osm/tools/overpass/api/interpreter'):
            try:
                r=requests.post(u,data={'data':q},timeout=180,headers={'User-Agent':'san-juan-map (github.com/cromaniuc/san-juan-map)'});print(u,r.status_code,len(r.content))
                if r.status_code!=200:continue
                j=r.json();e=j['elements']
                if len(e)<100:continue
                print(j['osm3s'],len(e))
                json.dump(j,open('data/raw-osm-base.json','w'),separators=(',',':'),ensure_ascii=False);return
            except Exception as x:print(u,repr(x)[:200])
        time.sleep(30)
import time,requests
step(osm)
