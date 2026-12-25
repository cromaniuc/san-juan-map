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
    for t in(30656,30824,30833,30842):
        try:
            x=get(f'https://www.ine.es/jaxiT3/files/t/csv_bdsc/{t}.csv').content.decode('utf-8-sig','replace')
            i=x.find('03014 ');print(t,x[:200].replace('\n',' | '),'ALICANTE' if i>=0 else '-')
            if i>=0:
                l=x.splitlines();k=[l[0]]+[a for a in l[1:] if a.startswith('03014 ')];print(len(k));print('\n'.join(k[:3]+[a for a in k if ';03014' in a][:4]))
                yrs=sorted({a.split(';')[-2] for a in k[1:]});print(yrs)
                open('data/raw-income.csv','w').write('\n'.join([k[0]]+[a for a in k[1:] if a.split(';')[-2] in yrs[-2:]]));return
        except Exception as e:print(t,e)

def sections():
    import geopandas as gpd
    for y in(2026,2025,2024,2023):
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
    for u in('https://www.mivau.gob.es/vivienda/alquila-bien-es-tu-derecho/serpavi',):
        h=get(u).text;L=sorted(set(re.findall(r'(?:href|src)="([^"]+)"',h)));print('\n'.join(x for x in L if re.search(r'xlsx?|zip|csv|serpavi|alquiler',x,re.I)))
        for x in L:
            if re.search(r'\.(xlsx|zip|csv)$',x,re.I):
                x=requests.compat.urljoin(u,x)
                if not re.search('serpavi|bd|alquiler',x,re.I):continue
                c=get(x).content
                if x.endswith('xlsx'):
                    e=pd.ExcelFile(io.BytesIO(c))
                    for s in e.sheet_names:
                        d=e.parse(s,header=None,nrows=4,dtype=str);print(s,d.shape);print(d.iloc[:,:25].to_string()[:1500])
for f in(energy,income,sections,rent):step(f)
