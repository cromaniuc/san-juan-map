# Turns the raw official files in data/ into area.js. Usage: python3 tools/build-area.py
import csv,json,collections
rows=lambda f,**k:list(csv.DictReader(open('data/'+f),**k))
when=lambda r:(lambda d:d[6:10]+d[3:5]+d[:2]+d[11:])(r['VALIDO_HASTA'])
unit={}                                  # newest certificate of each home
for r in sorted((r for r in rows('raw-energy.csv') if 'VIVIENDA' in r['USO_EDIFICIO']),key=when):unit[r['unit']]=r
by=collections.defaultdict(list)
for r in unit.values():by[r['id']].append(r)
energy={}
for i,l in sorted(by.items()):
    c=collections.Counter(r['CONSUMO_EP_LETRA'] for r in l);top=max(c,key=lambda k:(c[k],k))   # a tie takes the worse letter
    energy[i]=[top,c[top],len(l)]+([1] if len(l)==1 and l[0]['USO_EDIFICIO'].startswith('EDIFICIO') else [])
sec=lambda y:{r['id']:r['CUSEC'] for r in rows(f'raw-sections-{y}.csv')}
now,old=sec(2024),sec(2021)              # INE income 2024 / SERPAVI rents use 2021 sections
num=lambda s:int(s.replace('.',''))
inc,city={},{}
for r in csv.DictReader(open('data/raw-income.csv'),delimiter=';'):
    if r['Periodo']!='2024' or not r['Total'][:1].isdigit():continue
    k=list(r.values());n=r['Indicadores de renta media']
    if n!='Renta neta media por persona':continue
    if r['Secciones']:inc[r['Secciones'][:10]]=num(r['Total'])
    elif not r['Distritos']:city['income']=num(r['Total'])
rent={}
for r in rows('raw-rent-Seccionescensales.csv'):
    if r['ALQM2_LV_M_VC_24']:rent[r['CUSEC'].zfill(10)]=[round(float(r[f'ALQM2_LV_{q}_VC_24']),1) for q in('M','25','75')]+[int(r['BI_ALVHEPCO_TVC_24'])]
city['rent']=round(float(rows('raw-rent-Municipios.csv')[0]['ALQM2_LV_M_VC_24']),1)
zones=sorted({(now[i],old[i]) for i in now})
out={'year':2024,'city':city,'zones':[[inc.get(a),rent.get(b)] for a,b in zones],'zone':{i:zones.index((now[i],old[i])) for i in now},'energy':energy}
open('area.js','w').write('// Energy: Generalitat Valenciana (CC BY). Income: INE. Rents: SERPAVI, Ministry of Housing. Built by tools/build-area.py\nconst official='+json.dumps(out,separators=(',',':'))+'\n')
print(len(energy),city);[print(z,o) for z,o in zip(zones,out['zones'])]
print(collections.Counter(e[0] for e in energy.values()))
