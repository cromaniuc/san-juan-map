const $=id=>document.getElementById(id),D=db.data
const ES=document.documentElement.lang==='es',T=(en,es)=>ES?es:en
const KIND={'Public services':'Servicios públicos',Residential:'Residencial',Retail:'Comercial',Offices:'Oficinas',Industrial:'Industrial'},kind=b=>ES?KIND[b.kind]||b.kind:b.kind
const byName=(a,b)=>a.addr[0].localeCompare(b.addr[0],'es',{numeric:true})
const years=b=>b.y+(b.y==b.e?'':'–'+b.e)
const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim()
const metres=m=>m<1000?Math.round(m/10)*10+' m':(m/1000).toFixed(1).replace('.',ES?',':'.')+' km'
const homes=b=>b.n>1?b.n+T(' homes',' viviendas'):b.n===1?T('1 home','1 vivienda'):kind(b)
const floors=b=>b.h?b.h+(b.h===1?T(' floor',' planta'):T(' floors',' plantas')):T('height unknown','altura desconocida')
const gps=b=>'https://www.google.com/maps/search/?api=1&query='+b.gps.join(',')
const cat=b=>'https://www1.sedecatastro.gob.es/CYCBienInmueble/OVCListaBienes.aspx?rc1='+b.id.slice(0,7)+'&rc2='+b.id.slice(7)

// Official figures from area.js. Energy: [most common class, homes with it, homes certified, 1 if one certificate covers the building]
const GRADE={A:'#00a651',B:'#4cb848',C:'#bcd42a',D:'#f5dc26',E:'#fdb515',F:'#f0712c',G:'#dd2a30'},city=official.city
const num=n=>String(n).replace('.',ES?',':'.'),euro=n=>{const t=String(n).replace(/\B(?=(\d{3})+$)/g,ES?'.':',');return ES?t+' €':'€'+t},perM=n=>ES?num(n)+' €/m²':'€'+n+'/m²'
const share=b=>{const [g,n,all,whole]=b.energy;return whole&&b.n!==1?T('whole-building certificate','certificado del edificio completo'):all===1?T('1 home certified','1 vivienda certificada'):T(n+' of '+all+' certified homes',n+' de '+all+' viviendas certificadas')}

// buildings.js uses local metres. This converts them to longitude/latitude (max. error about 0.2 m).
const A=[1.1436800769e-5,3.1956480676e-7,-.44768161529942],B=[-2.5160772247e-7,9.0032569878e-6,38.361420061749584]
const ll=([x,y])=>[A[0]*x+A[1]*y+A[2],B[0]*x+B[1]*y+B[2]]
const xy=([lon,lat])=>{const u=lon-A[2],v=lat-B[2],d=A[0]*B[1]-A[1]*B[0];return[(u*B[1]-A[1]*v)/d,(A[0]*v-B[0]*u)/d]}
const ring=p=>{const r=p.map(ll);r.push(r[0]);return r}
const inside=([x,y],l)=>{let r=false;for(let i=0,j=l.length-1;i<l.length;j=i++)if(l[i][1]>y!=l[j][1]>y&&x<(l[j][0]-l[i][0])*(y-l[i][1])/(l[j][1]-l[i][1])+l[i][0])r=!r;return r}
const apart=(a,b)=>Math.hypot((a[0]-b[0])*111320*Math.cos(a[1]*Math.PI/180),(a[1]-b[1])*110996)

D.sort(byName)
D.forEach((b,i)=>{
  b.i=i;b.at=[b.gps[1],b.gps[0]];b.sea=distances[b.id];b.energy=official.energy[b.id];b.g=b.energy?'ABCDEFG'.indexOf(b.energy[0])+1:0;[b.income,b.rent]=official.zones[official.zone[b.id]]
  const v=b.parts.flatMap(p=>p[1]).map(ll),xs=v.map(p=>p[0]),ys=v.map(p=>p[1])
  b.box=[[Math.min(...xs),Math.min(...ys)],[Math.max(...xs),Math.max(...ys)]]
  b.words=b.addr.map(a=>norm(a).split(' '))
  b.name=osm.name[b.id]||'';b.pools=osm.pool[b.id]||0;b.tennis=osm.tennis[b.id]||0;b.padel=osm.padel[b.id]||0
  if(b.name)b.words.push(norm(b.name).split(' '))
})

const MODES={
  year:{title:T('Year built','Año'),key:'y',label:years,stops:[['1991–99','#7789ac'],['2000–09','#0b9886',2000],['2010–19','#da8f30',2010],['2020+','#ce5351',2020]]},
  beach:{title:T('To the beach','A la playa'),key:'d',label:b=>metres(b.sea),stops:[['< 400 m','#0a5f94'],['400–800 m','#2b9ac0',400],[T('800 m–1.4 km','800 m–1,4 km'),'#86c5bd',800],[T('1.4 km +','1,4 km +'),'#d3b27c',1400]]},
  floors:{title:T('Floors','Plantas'),key:'f',label:b=>b.h||'?',stops:[['1–3','#93abc4'],['4–7','#5a78b8',4],['8+','#43378f',8]]},
  energy:{title:T('Energy class','Clase energética'),key:'g',label:b=>b.g?b.energy[0]:'–',stops:[[T('No data','Sin datos'),'#b9c6c4'],...Object.entries(GRADE).map(([l,c],i)=>[l,c,i+1])]}
}
let mode='year',items=D.slice(),sel=null,flat=false,map=null,ready=false
const value=b=>({y:b.y,d:b.sea,f:b.h,g:b.g})[MODES[mode].key]
const tone=b=>MODES[mode].stops.reduce((c,s)=>s[2]===undefined||value(b)>=s[2]?s[1]:c,'')
const paint=()=>['case',['boolean',['feature-state','sel'],false],P().sel,['boolean',['feature-state','off'],false],P().off,['step',['get',MODES[mode].key],...MODES[mode].stops.flatMap(s=>s[2]===undefined?[s[1]]:[s[2],s[1]])]]
const COLORS={
  light:{land:'#e8ebe6',area:'#ffffff',lots:'#e3e9e0',edge:'#0d3550',sea:'#a5d5e4',sand:'#f3e0ae',golf:'#cfe3b8',green:'#c4dcb4',pitch:'#a9cdb1',pool:'#43b9de',road:'#ffffff',old:'#dcdcd5',off:'#dfe3df',sel:'#0d2a3a',ink:'#17323d',quiet:'#5d6f73',halo:'#ffffff',water:'#2f7389',tram:'#c23b2e',pill:'#ffffff',light:.32},
  dark:{land:'#14232b',area:'#22353f',lots:'#1a2c35',edge:'#8fb6c6',sea:'#0c3a50',sand:'#6d6245',golf:'#1f4033',green:'#1f3f32',pitch:'#2a5445',pool:'#2690b5',road:'#2c414c',old:'#33464f',off:'#2b3d46',sel:'#ffffff',ink:'#eef5f7',quiet:'#a7bcc4',halo:'#14232b',water:'#7fbdd2',tram:'#ff8a7a',pill:'#0f1d24',light:.42}}
const dark=()=>document.documentElement.dataset.theme==='dark',P=()=>COLORS[dark()?'dark':'light']

const fc=features=>({type:'FeatureCollection',features}),feat=(type,coordinates,properties={})=>({type:'Feature',properties,geometry:{type,coordinates}})
const labels=()=>fc(D.map(b=>feat('Point',ll(b.c),{i:b.i,n:-b.n,t:String(MODES[mode].label(b)),name:b.name})))
const area=ring(db.bound),lons=area.map(p=>p[0]),lats=area.map(p=>p[1])
const home=[[Math.min(...lons),Math.min(...lats)],[Math.max(...lons),Math.max(...lats)]]
const small=()=>innerWidth<=850,sheetHeight=()=>small()?Math.min(($('info').hidden?$('panel'):$('info')).offsetHeight,innerHeight*.55):0
const pad=()=>small()?{top:112,bottom:sheetHeight()+14,left:12,right:12}:{top:40,bottom:90,left:40,right:70}
const tilt=()=>flat?0:50
const fit=(box=home,o={})=>{if(!ready)return;const c=map.cameraForBounds(box,{padding:pad(),bearing:0,maxZoom:17.2});if(c)map.easeTo({...c,zoom:c.zoom+(flat?0:small()?.3:.12),pitch:tilt(),duration:900,...o})}

function pill(fill){
  const c=document.createElement('canvas');c.width=c.height=40;const g=c.getContext('2d')
  g.fillStyle=fill;g.beginPath();g.roundRect(1,1,38,38,11);g.fill()
  return g.getImageData(0,0,40,40)
}
// Streets, sea, beach, parks and other buildings, from base.json. Rings are half-metre steps from the south-west corner.
const base=fetch('base.json?'+(document.querySelector('script[src*="atlas.js"]').src.split('?')[1]||'')).then(r=>r.json()).catch(e=>{console.warn(e);return null})
function unpack(d){
  const line=a=>{let x=a[0],y=a[1];const r=[[d.origin[0]+x*d.step[0],d.origin[1]+y*d.step[1]]];for(let i=2;i<a.length;i+=2){x+=a[i];y+=a[i+1];r.push([d.origin[0]+x*d.step[0],d.origin[1]+y*d.step[1]])}return r}
  const poly=r=>r.map(line)
  return{ground:fc(['golf','green','pitch','sand','pool'].flatMap(k=>d[k].map(r=>feat('Polygon',poly(r),{k})))),sea:feat('Polygon',poly(d.sea)),
    old:fc(d.old.map(([h,...r])=>feat('Polygon',poly(r),{h:h*3.1}))),streets:fc([...d.street.map(([c,n,...l])=>feat('MultiLineString',l.map(line),{c,n})),feat('MultiLineString',d.tram.map(line),{c:9})])}
}
const LANE=['match',['get','c'],1,14,2,10,7]
const LAYERS=[
  ['area','fill','area',p=>({'fill-color':p.area})],
  ['lots','fill','lots',p=>({'fill-color':p.lots})],
  ['mask','fill','mask',p=>({'fill-color':p.land})],
  ['sea','fill','sea',p=>({'fill-color':p.sea})],
  ['ground','fill','ground',p=>({'fill-color':['match',['get','k'],...['golf','green','pitch'].flatMap(k=>[k,p[k]]),p.sand],'fill-antialias':false}),{filter:['!=',['get','k'],'pool']}],
  ['road','line','streets',p=>({'line-color':p.road,'line-width':['interpolate',['exponential',2],['zoom'],12,['*',.09,LANE],19,['*',8.5,LANE]]}),{filter:['<',['get','c'],4],layout:{'line-cap':'round','line-join':'round'}}],
  ['pool','fill','ground',p=>({'fill-color':p.pool}),{filter:['==',['get','k'],'pool'],minzoom:14}],
  ['rail','line','streets',p=>({'line-color':p.tram,'line-width':['interpolate',['linear'],['zoom'],13,1,17,2.5],'line-opacity':.55,'line-dasharray':[3,1.6]}),{filter:['==',['get','c'],9]}],
  ['edge','line','area',p=>({'line-color':p.edge,'line-width':1.4,'line-opacity':.45,'line-dasharray':[4,3]})],
  ['old','fill-extrusion','old',p=>({'fill-extrusion-color':p.old,'fill-extrusion-height':['get','h'],'fill-extrusion-opacity':1}),{minzoom:13.2}],
  ['blocks','fill-extrusion','blocks',()=>({'fill-extrusion-color':paint(),'fill-extrusion-height':['case',['boolean',['feature-state','off'],false],1,['get','h']],'fill-extrusion-opacity':1})],
  ['street','symbol','streets',p=>({'text-color':p.quiet,'text-halo-color':p.halo,'text-halo-width':1.4}),{minzoom:14.6,filter:['all',['!=',['get','n'],''],['<',['get','c'],['step',['zoom'],3,15.7,4]]],layout:{'symbol-placement':'line','text-field':['get','n'],'text-font':['Atlas Medium'],'text-size':['interpolate',['linear'],['zoom'],14.6,10.5,18,14],'symbol-spacing':420,'text-max-angle':30,'text-pitch-alignment':'viewport'}}],
  ['place','symbol','places',p=>({'text-color':p.water,'text-halo-color':p.halo,'text-halo-width':['match',['get','k'],'sea',0,1.4]}),{layout:{'text-field':['get','t'],'text-font':['Atlas Medium'],'text-size':['interpolate',['linear'],['zoom'],13,12,16,17],'text-max-width':7,'text-letter-spacing':.04}}],
  ['tram','circle','tram',p=>({'circle-color':p.halo,'circle-stroke-color':p.tram,'circle-stroke-width':2.2,'circle-radius':3.6}),{minzoom:14}],
  ['tramname','symbol','tram',p=>({'text-color':p.tram,'text-halo-color':p.halo,'text-halo-width':1.6}),{minzoom:15.2,layout:{'text-field':['get','t'],'text-font':['Atlas Medium'],'text-size':11,'text-offset':[0,1],'text-anchor':'top'}}],
  ['names','symbol','labels',p=>({'text-color':p.ink,'text-halo-color':p.halo,'text-halo-width':1.8}),{minzoom:13.4,maxzoom:15.4,layout:{'text-field':['get','name'],'text-font':['Atlas Bold'],'text-size':11.5,'text-max-width':8,'text-offset':[0,-1],'symbol-sort-key':['get','n'],'text-padding':14}}],
  ['labels','symbol','labels',p=>({'text-color':p.ink}),{layout:{'text-field':['step',['zoom'],['get','t'],16.3,['case',['==',['get','name'],''],['get','t'],['concat',['get','name'],'\n',['get','t']]]],'text-font':['Atlas Bold'],'text-size':12.5,'text-max-width':12,'icon-image':'pill','icon-text-fit':'both','icon-text-fit-padding':[2,4,2,4],'text-offset':[0,-1.6],'symbol-sort-key':['get','n'],'text-padding':5}}],
  ['saved','symbol','saved',()=>({'text-color':'#f0a500','text-halo-color':'#5a3d00','text-halo-width':1}),{layout:{'text-field':'★','text-font':['Arial Bold'],'text-size':24,'text-allow-overlap':true,'text-ignore-placement':true}}]]
function dress(){
  map.setPaintProperty('land','background-color',P().land);map.setLight({anchor:'viewport',color:'#fff',intensity:P().light,position:[1.3,210,35]})
  map.updateImage('pill',pill(P().pill))
  for(const [id,,,paint] of LAYERS)for(const [k,v] of Object.entries(paint(P())))map.setPaintProperty(id,k,v)
}
function start(){
  map=new maplibregl.Map({container:'map',attributionControl:false,pixelRatio:Math.min(devicePixelRatio,2),canvasContextAttributes:{antialias:true},
    bounds:home,fitBoundsOptions:{padding:30},minZoom:12.4,maxZoom:19.5,maxPitch:65,maxBounds:[[-.475,38.335],[-.375,38.413]],fadeDuration:180,
    style:{version:8,sources:{},layers:[{id:'land',type:'background',paint:{'background-color':P().land}}],light:{anchor:'viewport',color:'#fff',intensity:P().light,position:[1.3,210,35]}}})
  map.touchZoomRotate.enable();map.scrollZoom.setWheelZoomRate(1/320)
  map.on('error',e=>console.warn(e.error))
  const wait=ms=>new Promise(r=>setTimeout(r,ms))
  map.on('load',async()=>{
    await Promise.race([Promise.all(['Medium','Bold'].map(w=>document.fonts.load('24px "Atlas '+w+'"'))),wait(1500)]).catch(()=>{})
    const first=await Promise.race([base,wait(1500)]),extra=first&&unpack(first),none=fc([])
    const src=(id,data,o)=>map.addSource(id,{type:'geojson',data,...o})
    src('area',feat('Polygon',[area]))
    src('mask',feat('Polygon',[[[-.7,38.2],[-.2,38.2],[-.2,38.6],[-.7,38.6],[-.7,38.2]],area]))
    src('lots',fc(db.lots.map(l=>feat('Polygon',[ring(l)]))),{tolerance:.2})
    src('blocks',fc(D.flatMap(b=>b.parts.map(([h,p])=>feat('Polygon',[ring(p)],{i:b.i,h:Math.max(1,h)*3.1,y:b.y,d:b.sea,f:b.h,g:b.g})))),{promoteId:'i',tolerance:.15,maxzoom:16})
    for(const k of ['ground','sea','old','streets'])src(k,extra?extra[k]:none,{maxzoom:16,tolerance:k==='old'?.6:.3})
    if(!extra)base.then(d=>{if(d)for(const [k,v] of Object.entries(unpack(d)))map.getSource(k).setData(v)})
    src('places',fc([[-.4058,38.3722,'Mar Mediterráneo','sea'],[-.4268,38.3806,'Alicante Golf','golf']].map(([x,y,t,k])=>feat('Point',[x,y],{t,k}))))
    src('tram',fc(osm.tram.map(([t,...p])=>feat('Point',p,{t}))))
    src('labels',labels());src('saved',starred())
    map.addImage('pill',pill(P().pill),{pixelRatio:2,sdf:false,stretchX:[[15,25]],stretchY:[[15,25]],content:[8,6,32,34]})
    for(const [id,type,source,paint,o] of LAYERS)map.addLayer({id,type,source,paint:paint(P()),...o})
    ready=true;show()
    const ref=new URLSearchParams(location.search).get('ref'),b=D.find(b=>b.id===ref),part=items.length&&items.length<D.length
    if(b||part){fit(home,{duration:0,pitch:0});if(b)pick(b);else fit(around(items))}
    else if(matchMedia('(prefers-reduced-motion:reduce)').matches)fit(home,{duration:0})
    else{map.jumpTo({center:[-.4105,38.3725],zoom:14.6,pitch:62,bearing:-62});setTimeout(()=>{if(!sel&&!touched)fit(home,{duration:2600})},350)}
    $('map').classList.add('on')
  })
  let touched=false
  for(const e of ['mousedown','touchstart','wheel'])map.on(e,()=>{touched=true})
  const hit=e=>{const r=8,p=e.point;for(const area of [p,[[p.x-r,p.y-r],[p.x+r,p.y+r]]]){const f=map.queryRenderedFeatures(area,{layers:['labels','names','blocks']}).find(f=>D[f.properties.i].on);if(f)return D[f.properties.i]}}
  map.on('click',e=>{if(!ready)return;const b=hit(e);if(b){pick(b);if(!small())b.row.scrollIntoView({block:'nearest'})}else if(sel&&small())pick(null)})
  if(matchMedia('(hover:hover)').matches)map.on('mousemove',e=>{if(ready&&!map.isMoving())map.getCanvas().style.cursor=hit(e)?'pointer':''})
}
const extras=b=>[[b.pools,T('Pool','Piscina')],[b.tennis,T('Tennis','Tenis')],[b.padel,T('Padel','Pádel')]].filter(x=>x[0]).map(([n,t])=>t+(n>1?' ×'+n:''))
const around=list=>list.reduce((a,b)=>[[Math.min(a[0][0],b.box[0][0]),Math.min(a[0][1],b.box[0][1])],[Math.max(a[1][0],b.box[1][0]),Math.max(a[1][1],b.box[1][1])]],[[9,99],[-9,-99]])

function show(){
  if(!ready)return
  for(const b of D){const off=!b.on,s=b===sel;if(b.wasOff!==off||b.wasSel!==s){map.setFeatureState({source:'blocks',id:b.i},{off,sel:s});b.wasOff=off;b.wasSel=s}}
  const seen=['in',['get','i'],['literal',sel?[sel.i]:items.map(b=>b.i)]]
  map.setFilter('labels',seen);map.setFilter('names',['all',seen,['!=',['get','name'],''],['<',['get','n'],-70]])
  const few=sel||items.length<=14;map.setLayerZoomRange('labels',few?0:15.4,24);map.setLayoutProperty('names','visibility',few?'none':'visible')
}
// Shortlist: kept in this browser, or read from a shared link (?saved=ref,ref)
const LIMIT=6,KEY='san-juan-atlas.saved',byId=new Map(D.map(b=>[b.id,b]))
const clean=l=>[...new Set(Array.isArray(l)?l:[])].filter(id=>byId.has(id)).slice(0,LIMIT)
const shared=clean((new URLSearchParams(location.search).get('saved')||'').split(','))
let saved=[]
try{saved=clean(JSON.parse(localStorage.getItem(KEY)))}catch{}
const saveLabel=b=>saved.includes(b.id)?T('★ Saved','★ Guardado'):T('☆ Save','☆ Guardar')
const starred=()=>fc(saved.map(id=>feat('Point',ll(byId.get(id).c))))
const tell=b=>'https://github.com/cromaniuc/san-juan-map/issues/new?title='+encodeURIComponent(T('Building info: ','Datos del edificio: ')+b.addr[0]+' ('+b.id+')')+'&body='+encodeURIComponent(T('Fill in what you know. This is public, so please leave out names, flat numbers and phone numbers.\n\n- Name of the building or complex: \n- Heating (gas boiler, central, air conditioning, none): \n- Pool (yes/no): \n- Anything wrong on the map: \n','Rellena lo que sepas. Es público: no incluyas nombres de personas, número de piso ni teléfonos.\n\n- Nombre del edificio o urbanización: \n- Calefacción (caldera de gas, central, aire acondicionado, ninguna): \n- Piscina (sí/no): \n- Algún error en el mapa: \n'))
function keep(l){
  saved=clean(l)
  try{localStorage.setItem(KEY,JSON.stringify(saved))}catch{}
  $('open').hidden=!saved.length;$('open').textContent='★ '+T('Compare','Comparar')+' ('+saved.length+')'
  for(const b of D)b.row.classList.toggle('kept',saved.includes(b.id))
  if(ready)map.getSource('saved').setData(starred())
  if(sel&&$('save')){$('save').textContent=saveLabel(sel);$('save').setAttribute('aria-pressed',saved.includes(sel.id))}
}
function toggle(b){
  if(saved.includes(b.id))keep(saved.filter(id=>id!==b.id))
  else if(saved.length<LIMIT)keep([...saved,b.id])
  else $('save').textContent=T('List full ('+LIMIT+')','Lista llena ('+LIMIT+')')
}
let shown=[],foreign=false
function compare(ids,fromLink=false){
  shown=ids;foreign=fromLink
  const l=ids.map(id=>byId.get(id)),dist=k=>[b=>near(k,b)[1],b=>metres(near(k,b)[1])+'<small>'+(k==='pharmacy'?'':near(k,b)[0])+'</small>',-1]
  const lines=[[T('Year built','Año'),b=>b.y,years,1],[T('Beach','Playa'),b=>b.sea,b=>metres(b.sea),-1],[T('Floors','Plantas'),null,b=>b.h||'?'],[T('Homes','Viviendas'),null,b=>b.n||kind(b)],
    [T('Pool and courts','Piscina y pistas'),null,b=>extras(b).join('<br>')||T('Not mapped','Sin datos')],
    [T('Tram','Tranvía'),...dist('tram')],[T('Bus stop','Parada de autobús'),...dist('bus')],[T('Supermarket','Supermercado'),...dist('supermarket')],[T('Pharmacy','Farmacia'),...dist('pharmacy')],[T('School','Colegio'),...dist('school')],
    [T('Energy class','Clase energética'),b=>b.g||9,b=>b.g?'<i class="grade" style="background:'+GRADE[b.energy[0]]+'">'+b.energy[0]+'</i><small>'+share(b)+'</small>':T('No data','Sin datos'),-1],
    [T('Area rent','Alquiler de la zona'),null,b=>b.rent?perM(b.rent[0])+'<small>'+T('a month, ','al mes, ')+official.year+'</small>':T('No data','Sin datos')],
    [T('Area net income','Renta neta de la zona'),null,b=>b.income?euro(b.income)+'<small>'+T('per person, ','por persona, ')+official.year+'</small>':T('No data','Sin datos')]]
  $('ctitle').textContent=fromLink?T('Shared shortlist','Lista compartida'):T('Your shortlist','Tu lista')
  $('ctable').innerHTML='<table><thead><tr><td></td>'+l.map(b=>'<th scope="col"><button class="go" data-id="'+b.id+'">'+(b.name||b.addr[0])+'</button>'+(b.name?'<small>'+b.addr[0]+'</small>':'')+(fromLink?'':'<button class="drop" data-id="'+b.id+'">'+T('Remove','Quitar')+'</button>')+'</th>').join('')+'</tr></thead><tbody>'
    +lines.map(([name,val,text,dir])=>{const v=val&&l.map(val),best=v&&new Set(v).size>1?(dir>0?Math.max(...v):Math.min(...v)):null;return '<tr><th scope="row">'+name+'</th>'+l.map((b,i)=>'<td'+(best!==null&&v[i]===best?' class="best"':'')+'>'+text(b)+'</td>').join('')+'</tr>'}).join('')+'</tbody></table>'
  $('ckeep').hidden=!fromLink;$('cclear').hidden=fromLink;$('cshare').textContent=T('Copy link to this list','Copiar enlace de la lista')
  if(!$('compare').open)$('compare').showModal()
}
$('open').onclick=()=>compare(saved)
$('cclose').onclick=()=>$('compare').close()
$('compare').onclick=e=>{
  if(e.target===$('compare'))return $('compare').close()
  const id=e.target.dataset?.id;if(!id)return
  if(e.target.className==='go'){$('compare').close();const b=byId.get(id);pick(b);b.row.scrollIntoView({block:'nearest'})}
  else{keep(saved.filter(x=>x!==id));if(saved.length)compare(saved);else $('compare').close()}
}
$('cclear').onclick=()=>{keep([]);$('compare').close()}
$('ckeep').onclick=()=>{const all=[...new Set([...saved,...shown])];keep(all);if(all.length>LIMIT)$('ckeep').textContent=T('List full: first '+LIMIT+' kept','Lista llena: se guardan '+LIMIT);else compare(saved)}
$('cshare').onclick=async()=>{const u=location.origin+location.pathname+'?saved='+shown.join(',');try{await navigator.clipboard.writeText(u);$('cshare').textContent=T('Copied ✓','Copiado ✓')}catch{prompt(T('Copy this link','Copia este enlace'),u)}}

function near(kind,b){return osm[kind].map(([t,...p])=>[t,apart(b.at,p)]).sort((a,b)=>a[1]-b[1])[0]}
const icon=d=>'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+'</svg>'
const ICON={year:icon('<path d="M4 20h16M6 20V9l6-4 6 4v11M10 20v-5h4v5"/>'),beach:icon('<path d="M3 13c2 0 2-1.6 4.5-1.6S10 13 12 13s2-1.6 4.5-1.6S19 13 21 13M3 18c2 0 2-1.6 4.5-1.6S10 18 12 18s2-1.6 4.5-1.6S19 18 21 18"/><circle cx="12" cy="6" r="2.4"/>'),floors:icon('<path d="M7 21V3h10v18M4 21h16M10.500 7h3M10.500 11h3M10.500 15h3"/>'),energy:icon('<path d="M13 3 6 13.500h5L10 21l8-11h-5.500z"/>')}
const folds={near:!small(),energy:false,zone:false}
// On phones the list and the building card are sheets that are dragged up from the bottom: 0 low, 1 middle, 2 tall
function sheet(el,stops){
  const s={at:1,go(i,smooth=true){s.at=i;el.classList.toggle('still',!smooth);el.style.setProperty('--h',stops()[i]+'px');document.documentElement.style.setProperty('--sheet',Math.min(stops()[i],innerHeight*.55)+'px')},
    bind(grip){let y0,h0,moved,last
      grip.onpointerdown=e=>{if(!small())return;grip.setPointerCapture(e.pointerId);y0=e.clientY;h0=el.offsetHeight;moved=false;last=[[e.timeStamp,y0]]}
      grip.onpointermove=e=>{if(y0===undefined)return;const d=y0-e.clientY;if(Math.abs(d)>4)moved=true;if(moved){el.classList.add('still');el.style.setProperty('--h',Math.max(90,Math.min(stops()[2],h0+d))+'px');last=[...last.slice(-4),[e.timeStamp,e.clientY]]}}
      grip.onpointerup=grip.onpointercancel=e=>{if(y0===undefined)return;y0=undefined;if(!moved)return
        const [a,b]=[last[0],last.at(-1)],v=(a[1]-b[1])/Math.max(1,b[0]-a[0]),want=el.offsetHeight+v*160
        s.go(stops().map((h,i)=>[Math.abs(h-want),i]).sort((a,b)=>a[0]-b[0])[0][1])}
      grip.onclick=()=>{if(!moved&&small())s.go(s.at===2?1:2);moved=false}}}
  return s
}
const listSheet=sheet($('panel'),()=>[104,Math.round(innerHeight*.4),innerHeight-62]),cardSheet=sheet($('info'),()=>[118,Math.min(330,Math.round(innerHeight*.5)),innerHeight-62])
const level=i=>{if(small())listSheet.go(i)}
function pick(b,move=true){
  sel=b
  const link=new URL(location.href);link.search=''
  if(b)link.searchParams.set('ref',b.id);else if($('q').value)link.searchParams.set('q',$('q').value)
  try{if(location.protocol!=='file:')history.replaceState(null,'',link)}catch{}
  for(const d of D)d.row.classList.toggle('active',d===b)
  $('info').hidden=!b;document.body.classList.toggle('picked',!!b);show()
  if(!b)return level(1)
  const line=(k,label)=>{const [t,m]=near(k,b);return '<li><span>'+label+(t==='Pharmacy'?'':'<small>'+t+'</small>')+'</span><strong>'+metres(m)+'</strong></li>'}
  const fact=(icon,value,label)=>'<li>'+icon+'<strong>'+value+'</strong><span>'+label+'</span></li>',fold=(k,title,body)=>'<details data-k="'+k+'"'+(folds[k]?' open':'')+'><summary>'+title+'</summary>'+body+'</details>'
  const streets=b.name?b.addr:b.addr.slice(1)
  $('info').innerHTML='<button class="grab" aria-label="'+T('Resize panel','Cambiar tamaño del panel')+'"></button><div class="body"><button id="close" aria-label="'+T('Close','Cerrar')+'">×</button><h2>'+(b.name||b.addr[0])+'</h2>'+(streets.length?'<p class="place">'+streets.join('<br>')+'</p>':'')
    +'<ul class="facts">'+fact(ICON.year,years(b),T('built','construido'))+fact(ICON.beach,metres(b.sea),T('to the beach','a la playa'))+fact(ICON.floors,b.h||'?',b.h===1?T('floor','planta'):T('floors','plantas'))
    +fact(ICON.energy,b.g?'<i class="grade" style="background:'+GRADE[b.energy[0]]+'">'+b.energy[0]+'</i>':'–',T('energy','energía'))+'</ul>'
    +'<p class="tags">'+[homes(b),...extras(b)].map(x=>'<span>'+x+'</span>').join('')+'</p>'
    +'<div class="acts"><button id="save" aria-pressed="'+saved.includes(b.id)+'">'+saveLabel(b)+'</button><button id="share">'+T('Copy link','Copiar enlace')+'</button><a target="_blank" rel="noopener" href="'+gps(b)+'">Google Maps</a></div>'
    +fold('near',T('Nearby','Cerca'),'<ul>'+line('tram',T('Tram','Tranvía'))+line('bus',T('Bus','Autobús'))+line('supermarket',T('Supermarket','Supermercado'))+line('pharmacy',T('Pharmacy','Farmacia'))+line('school',T('School','Colegio'))+'</ul><p>'+T('Straight-line distances.','Distancias en línea recta.')+'</p>')
    +fold('energy',T('Energy class','Clase energética'),b.g?'<ul><li><span>'+(b.energy[2]>1?T('Most common class','Clase más común'):T('Class','Clase'))+'<small>'+share(b)+'</small></span><i class="grade" style="background:'+GRADE[b.energy[0]]+'">'+b.energy[0]+'</i></li></ul><p>'+T('A home in the building can have a different class. Ask for its certificate.','Una vivienda del edificio puede tener otra clase. Pide su certificado.')+'</p>':'<p>'+T('No certificate found for this building.','No hay certificado registrado para este edificio.')+'</p>')
    +fold('zone',T('Rent and income in the area','Alquiler y renta de la zona'),'<ul>'
    +(b.rent?'<li><span>'+T('Median rent per month','Alquiler mediano al mes')+'<small>'+T('Half between ','La mitad, entre ')+perM(b.rent[1])+T(' and ',' y ')+perM(b.rent[2])+'. '+T('Alicante city: ','Ciudad de Alicante: ')+perM(city.rent)+'</small></span><strong>'+perM(b.rent[0])+'</strong></li>':'')
    +(b.income?'<li><span>'+T('Net income per person a year','Renta neta por persona al año')+'<small>'+T('Alicante city: ','Ciudad de Alicante: ')+euro(city.income)+'</small></span><strong>'+euro(b.income)+'</strong></li>':'')
    +'</ul><p>'+T('Census area, '+official.year+(b.rent?', '+b.rent[3]+' rented flats':'')+'. Rents come from existing contracts in tax returns. Asking prices today are usually higher.','Sección censal, '+official.year+(b.rent?', '+b.rent[3]+' pisos alquilados':'')+'. Alquileres de contratos vigentes declarados a Hacienda. Los anuncios actuales suelen pedir más.')+'</p>')
    +(b.border?'<p>'+T('<strong>Boundary property.</strong> Figures are for the entire site.','<strong>Inmueble en el límite.</strong> Los datos son de toda la parcela.')+'</p>':'')
    +'<p class="ref"><a target="_blank" rel="noopener" href="'+cat(b)+'">Catastro '+b.id+'</a><a target="_blank" rel="noopener" href="'+tell(b)+'">'+T('Add or correct something','Añadir o corregir un dato')+'</a></p></div>'
  $('info').querySelectorAll('details').forEach(d=>d.ontoggle=()=>{folds[d.dataset.k]=d.open;if(d.open&&small()&&cardSheet.at<2&&d.dataset.fresh!==undefined)cardSheet.go(2)})
  setTimeout(()=>$('info').querySelectorAll('details').forEach(d=>d.dataset.fresh=''),60)
  cardSheet.bind($('info').querySelector('.grab'));if(small())cardSheet.go(1,false)
  $('info').querySelector('.body').scrollTop=0
  $('share').onclick=async()=>{try{await navigator.clipboard.writeText(link.href);$('share').textContent=T('Copied ✓','Copiado ✓')}catch{$('share').textContent=T('Copy failed','No se pudo copiar')}}
  $('close').onclick=()=>pick(null)
  $('save').onclick=()=>toggle(b)
  if(move&&ready)map.fitBounds(b.box,{padding:small()?{top:120,bottom:sheetHeight()+34,left:30,right:30}:{top:90,bottom:110,left:$('info').offsetWidth+50,right:90},pitch:tilt(),bearing:map.getBearing(),maxZoom:17.2,duration:1100})
}
for(const b of D){
  const el=b.row=document.createElement('button');el.id=b.id
  el.innerHTML='<b></b>'+(b.name?'<strong>'+b.name+'</strong>':'')+b.addr.join('<br>')+'<div class="meta">'+homes(b)+' · '+floors(b)+T(' · beach ',' · playa a ')+metres(b.sea)+(b.pools?T(' · pool',' · piscina'):'')+(b.tennis?T(' · tennis',' · tenis'):'')+(b.padel?T(' · padel',' · pádel'):'')+(b.border?T(' · partly in area',' · en el límite'):'')+'</div>'
  el.onclick=()=>pick(b)
}
function recolor(){
  for(const b of D){b.row.style.setProperty('--tone',tone(b));b.row.firstChild.textContent=mode==='floors'?floors(b):mode==='year'?years(b):MODES[mode].label(b)}
  $('legend').innerHTML=MODES[mode].stops.map(s=>'<span style="--c:'+s[1]+'">'+s[0]+'</span>').join('')+'<span class="other" style="--c:var(--other)">'+T('Other buildings','Otros edificios')+'</span>'
  document.querySelectorAll('#color button').forEach(x=>x.setAttribute('aria-pressed',x.value===mode))
  if(ready){map.setPaintProperty('blocks','fill-extrusion-color',paint());map.getSource('labels').setData(labels())}
}
const ANY=2500,more=$('more')
function update(){
  const terms=norm($('q').value).replace(/^cl\b/,'calle').replace(/^avenida\b/,'av').split(' ').filter(x=>!['de','las','los','la','del'].includes(x)),code=terms.join(''),plain=terms.filter(x=>!/^(urbanizacion|residencial|edificio)$/.test(x))
  if(plain.length)terms.splice(0,terms.length,...plain)
  const reach=+$('reach').value,[lo,hi]=$('floors').value.split('-').map(Number)
  $('reachout').textContent=reach>=ANY?T('any','cualquiera'):T('up to ','hasta ')+metres(reach);$('reach').style.setProperty('--p',(reach-200)/(ANY-200)*100+'%')
  const extra=$('extra').value
  for(const b of D)b.on=[true,b.n>1,b.n===1,b.n===0,b.border][$('kind').selectedIndex]&&b.y>=+$('year').value&&(reach>=ANY||b.sea<=reach)&&(!hi||b.h>=lo&&b.h<=hi)&&(!extra||b[extra]>0)
    &&(b.words.some(w=>terms.every(t=>w.some(x=>/^\d/.test(t)?x===t:x.startsWith(t))))||code.length>6&&norm(b.id).startsWith(code))
  items=D.filter(b=>b.on).sort([byName,(a,b)=>a.sea-b.sea,(a,b)=>b.y-a.y,(a,b)=>a.y-b.y,(a,b)=>b.h-a.h,(a,b)=>(a.g||9)-(b.g||9)][$('sort').selectedIndex])
  $('total').textContent=items.length+(items.length===1?T(' record',' registro'):T(' records',' registros'))
  const used=['year','kind','floors','extra'].filter(id=>$(id).selectedIndex>0).length+(reach<ANY?1:0)
  $('filter').dataset.n=used||'';$('apply').textContent=T('Show ','Ver ')+$('total').textContent
  const none=document.createElement('p');none.className='none';none.textContent=T('No matches. Widen the filters or reset them.','Sin resultados. Amplía los filtros o bórralos.')
  $('rows').replaceChildren(...(items.length?items.map(b=>b.row):[none]),more)
  if(sel&&!sel.on)pick(null);else show()
}
let queued=0
const soon=()=>{if(!queued)queued=requestAnimationFrame(()=>{queued=0;update()})}
let typing
$('q').oninput=()=>{soon();clearTimeout(typing);typing=setTimeout(()=>{if(items.length===1)pick(items[0]);else{if(sel)pick(null);fit(items.length&&$('q').value?around(items):home)}},350)}
$('reach').oninput=soon
for(const id of ['year','kind','floors','extra','sort'])$(id).onchange=update
document.querySelectorAll('#color button').forEach(x=>x.onclick=()=>{mode=x.value;recolor();show()})
$('reset').onclick=()=>{$('q').value='';for(const id of ['year','kind','floors','extra','sort'])$(id).selectedIndex=0;$('reach').value=ANY;update();pick(null);fit()}
$('plus').onclick=()=>map?.zoomIn({duration:350});$('minus').onclick=()=>map?.zoomOut({duration:350});$('all').onclick=()=>{pick(null);fit()}
listSheet.bind($('grab'))
$('filter').onclick=()=>{if(sel)pick(null);document.body.classList.add('filtering');$('apply').focus({preventScroll:true})}
$('apply').onclick=$('shade').onclick=()=>{document.body.classList.remove('filtering');if(items.length&&items.length<D.length)fit(around(items));else fit()}
addEventListener('keydown',e=>{if(e.key==='Escape'){if(document.body.classList.contains('filtering'))$('apply').click();else if(sel&&!$('compare').open)pick(null)}})
$('q').addEventListener('focus',()=>{if(small()){if(sel)pick(null);level(1)}})
$('theme').onclick=()=>{const t=dark()?'light':'dark';document.documentElement.dataset.theme=t;try{localStorage.setItem('san-juan-atlas.theme',t)}catch{};if(ready)dress()}
addEventListener('resize',()=>{if(small())(sel?cardSheet:listSheet).go((sel?cardSheet:listSheet).at,false)})
$('mode').onclick=()=>{flat=!flat;$('mode').textContent=flat?'3D':'2D';map?.easeTo({pitch:tilt(),bearing:0,duration:700})}
// Links can preset filters, for example ?year=2015&reach=500&floors=8-99&color=beach
const preset=new URLSearchParams(location.search)
$('q').value=preset.get('q')||''
for(const id of ['year','floors','extra']){const v=preset.get(id);if(v&&[...$(id).options].some(o=>o.value===v))$(id).value=v}
if(+preset.get('reach')>=200)$('reach').value=preset.get('reach')
if(MODES[preset.get('color')])mode=preset.get('color')
recolor();update();keep(saved);level(1)
if(shared.length)compare(shared,true)
try{start()}catch(e){console.warn(e);$('map').innerHTML='<p class="nomap">'+T('This browser cannot draw the 3D map. The list and filters still work.','Este navegador no puede mostrar el mapa 3D. La lista y los filtros sí funcionan.')+'</p>'}
