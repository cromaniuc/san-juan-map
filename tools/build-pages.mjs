// Builds every HTML page and the sitemap from buildings.js, coast.js, osm.js and area.js.
// Usage: node tools/build-pages.mjs   (raise V when a script, style or data file changes)
import {readFileSync,writeFileSync} from 'node:fs'
import vm from 'node:vm'
const V=6,SITE='https://cromaniuc.github.io/san-juan-map/',root=new URL('../',import.meta.url)
const read=f=>readFileSync(new URL(f,root),'utf8'),write=(f,s)=>writeFileSync(new URL(f,root),s)
const {db,distances,official,osm}=vm.runInNewContext(['buildings.js','coast.js','area.js','osm.js'].map(read).join(';\n')+';({db,distances,official,osm})')
const D=db.data.map(b=>({...b,sea:distances[b.id],energy:official.energy[b.id]}))
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;')
const street=a=>a.replace(/(,?\s+(s\/n|\d+[A-Z]?),?)+$/i,'')
const slug=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')
const cmp=(a,b)=>a.localeCompare(b,'es',{numeric:true}),years=b=>b.y+(b.y===b.e?'':'–'+b.e)
const KINDS={'Public services':'Servicios públicos',Residential:'Residencial',Retail:'Comercial',Offices:'Oficinas',Industrial:'Industrial'}
const metres=(m,es)=>m<1000?m+' m':(m/1000).toFixed(1).replace('.',es?',':'.')+' km'
const streets=new Map
for(const b of D)for(const a of b.addr){const s=street(a);if(!streets.has(s))streets.set(s,[]);streets.get(s).push({b,a})}
for(const l of streets.values())l.sort((p,q)=>cmp(p.a,q.a))
const names=[...streets.keys()].sort(cmp)

const L={
 en:{home:'./',file:'index.html',dir:'addresses.html',st:s=>'street-'+slug(s)+'.html',nav:['Map','Directory','About','Main menu'],other:'es',sw:'ES',swt:'Ver en español',
  th:['Address','Year built','Homes','Floors','Energy','To the beach'],crumb:['Map','Streets'],
  note:'Beach distances are straight lines to the approximate waterline, not walking routes. Years, homes and floors come from the Spanish Catastro and cover the full cadastral reference, which can include several entrances. Energy is the most common class among the certified homes in the building. Only records first built after 1990 are listed. Check the individual property before buying.',sources:'Sources and coverage',map:'Open these buildings on the map'},
 es:{home:'es.html',file:'es.html',dir:'es-direcciones.html',st:s=>'es-'+slug(s)+'.html',nav:['Mapa','Calles','Fuentes','Menú principal'],other:'en',sw:'EN',swt:'View in English',
  th:['Dirección','Año','Viviendas','Plantas','Energía','A la playa'],crumb:['Mapa','Calles'],
  note:'Las distancias a la playa son en línea recta hasta la orilla aproximada, no rutas a pie. El año, las viviendas y las plantas proceden del Catastro y corresponden a toda la referencia catastral, que puede incluir varios portales. La energía es la clase más común entre las viviendas certificadas del edificio. Solo se incluyen registros construidos por primera vez después de 1990. Comprueba siempre el inmueble concreto antes de comprar.',sources:'Fuentes y cobertura',map:'Ver estos edificios en el mapa'}
}
const LOGO='<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 36 36" aria-hidden="true"><rect width="36" height="36" rx="10" fill="#086960"/><path d="M6 22l12 6 12-6M6 17l12 6 12-6" fill="none" stroke="#baf4d6" stroke-width="2"/><path fill="#fff" d="M5 12l13-6 13 6-13 6z"/></svg>'
const abs=f=>SITE+(f==='index.html'||f==='./'?'':f),sitemap=[]
function head(lang,file,alt,title,desc,ld,extra=''){
  const pair={[lang]:file,[lang==='en'?'es':'en']:alt};sitemap.push([file,pair])
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${abs(file)}">`
  +['en','es'].map(l=>`<link rel="alternate" hreflang="${l}" href="${abs(pair[l])}">`).join('')+`<link rel="alternate" hreflang="x-default" href="${abs(pair.en)}">`
  +`<meta name="theme-color" content="#086960"><link rel="icon" href="icon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="icon-180.png"><link rel="manifest" href="manifest.webmanifest">`
  +`<meta property="og:site_name" content="San Juan Atlas"><meta property="og:type" content="website"><meta property="og:locale" content="${lang==='es'?'es_ES':'en_GB'}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${abs(file)}"><meta property="og:image" content="${SITE}preview.jpg?v=${V}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">`
  +extra+`<link rel="stylesheet" href="atlas.css?v=${V}"><script type="application/ld+json">${JSON.stringify(ld).replace(/</g,'\\u003c')}</script></head>`
}
const bar=(lang,alt)=>{const t=L[lang];return `<header><a class="brand" href="${t.home}">${LOGO}San Juan Atlas</a><nav aria-label="${t.nav[3]}"><a href="${t.home}">${t.nav[0]}</a><a href="${t.dir}">${t.nav[1]}</a><a href="${t.dir}#sources">${t.nav[2]}</a><a class="lang" href="${alt==='index.html'?'./':alt}" hreflang="${t.other}" lang="${t.other}" title="${t.swt}">${t.sw}</a></nav></header>`}
const crumbs=(lang,file,title)=>({'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[[L[lang].crumb[0],L[lang].file],[L[lang].crumb[1],L[lang].dir],[title,file]].map(([name,f],i)=>({'@type':'ListItem',position:i+1,name,item:abs(f)}))})
const row=(lang,b,a)=>{const es=lang==='es';return `<tr><td><a href="${L[lang].home}?ref=${b.id}">${esc(a)}</a><div class="meta">${[osm.name[b.id]&&`<strong>${esc(osm.name[b.id])}</strong>`,osm.pool[b.id]&&(es?'piscina':'pool'),osm.tennis[b.id]&&(es?'tenis':'tennis'),osm.padel[b.id]&&(es?'pádel':'padel'),b.id].filter(Boolean).join(' · ')}</div></td><td>${years(b)}</td><td>${b.n||(es?KINDS[b.kind]:b.kind)}</td><td>${b.h||'–'}</td><td>${b.energy?b.energy[0]:'–'}</td><td>${metres(b.sea,es)}</td></tr>`}
const table=(lang,rows)=>`<div class="scroll"><table><thead><tr>${L[lang].th.map(h=>`<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`
const span=(v,f)=>{const a=Math.min(...v),b=Math.max(...v);return a===b?f(a):f(a)+'–'+f(b)}

// Topic pages
const TOPICS=[
 {en:'near-the-beach.html',es:'cerca-de-la-playa.html',q:'reach=500&color=beach',list:D.filter(b=>b.sea<=500).sort((a,b)=>a.sea-b.sea),
  ten:'Buildings within 500 m of Playa de San Juan beach',tes:'Edificios a menos de 500 m de la Playa de San Juan',
  sen:'Within 500 m of the beach',ses:'A menos de 500 m de la playa',
  den:n=>`${n} building records first built after 1990 lie within 500 m of the sea in Playa de San Juan, Alicante. See year built, floors and distance.`,
  des:n=>`${n} registros de edificios posteriores a 1990 están a menos de 500 m del mar en Playa de San Juan, Alicante. Año de construcción, plantas y distancia.`},
 {en:'new-buildings.html',es:'edificios-nuevos.html',q:'year=2015',list:D.filter(b=>b.y>=2015).sort((a,b)=>b.y-a.y||a.sea-b.sea),
  ten:'Buildings built since 2015 in Playa de San Juan, Alicante',tes:'Edificios construidos desde 2015 en Playa de San Juan, Alicante',
  sen:'Built since 2015',ses:'Construidos desde 2015',
  den:n=>`${n} building records in Playa de San Juan and PAU 5 were first built in 2015 or later. Newest first, with floors and distance to the beach.`,
  des:n=>`${n} registros de edificios de Playa de San Juan y el PAU 5 se construyeron en 2015 o después. Del más nuevo al más antiguo, con plantas y distancia a la playa.`},
 {en:'tall-buildings.html',es:'edificios-altos.html',q:'floors=8-99&color=floors',list:D.filter(b=>b.h>=8).sort((a,b)=>b.h-a.h||a.sea-b.sea),
  ten:'Tallest buildings in Playa de San Juan, Alicante',tes:'Los edificios más altos de Playa de San Juan, Alicante',
  sen:'8 floors or more',ses:'8 plantas o más',
  den:n=>`${n} building records in Playa de San Juan have 8 floors or more and were first built after 1990. Tallest first, with year built and beach distance.`,
  des:n=>`${n} registros de edificios de Playa de San Juan tienen 8 plantas o más y son posteriores a 1990. De mayor a menor altura, con año y distancia a la playa.`}]
const topicLinks=lang=>TOPICS.map(t=>`<a href="${t[lang]}">${lang==='es'?t.ses:t.sen}</a>`).join('')

// Map pages
const year=new Date().getFullYear()
for(const lang of ['en','es']){
  const es=lang==='es',t=L[lang],T=(a,b)=>es?b:a,alt=L[t.other].file
  const title=T('Playa de San Juan Building Map, Alicante: Year Built & Floors','Mapa de edificios de Playa de San Juan, Alicante: año y plantas')
  const desc=T(`Interactive 3D map of ${D.length} building records in Playa de San Juan and PAU 5, Alicante. Compare year built, floors, energy class, rents and distance to the beach.`,`Mapa 3D de ${D.length} registros de edificios en Playa de San Juan y el PAU 5, Alicante. Compara año, plantas, clase energética, alquileres y distancia a la playa.`)
  const opt=l=>l.map(o=>`<option>${o}</option>`).join('')
  const ys=Array.from({length:new Date(Math.max(...D.map(b=>b.y)),0).getFullYear()-1991},(_,i)=>1992+i).reverse()
  const ld={'@context':'https://schema.org','@type':'WebApplication',name:'San Juan Atlas',url:abs(t.file),description:desc,inLanguage:lang,applicationCategory:'MapApplication',operatingSystem:'Any',isAccessibleForFree:true,about:{'@type':'Place',name:'Playa de San Juan, Alicante',geo:{'@type':'GeoCoordinates',latitude:38.3745,longitude:-.4195}}}
  const js=['vendor/maplibre-gl.js',...['buildings.js','coast.js','osm.js','area.js','atlas.js'].map(f=>f+'?v='+V)].map(f=>`<script defer src="${f}"></script>`).join('')
  write(t.file,head(lang,t.file,alt,title,desc,ld,'<meta name="google-site-verification" content="KrXTnZ7WfsFmgD2BSFirk_xSIPQf4tsovNN8mWfWQqU">'+'<link rel="stylesheet" href="vendor/maplibre-gl.css">'+js)+`<body>${bar(lang,alt)}<main><aside><section><small>ALICANTE &nbsp;/&nbsp; ${T('SPAIN','ESPAÑA')}</small><h1>Playa de San Juan</h1><p>${T('Find the building first: year, floors and distance to the beach.','Encuentra primero el edificio: año, plantas y distancia a la playa.')}</p>
<label class="search"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg><input id="q" type="search" autocomplete="off" aria-label="${T('Search by street, complex or reference','Buscar por calle, urbanización o referencia')}" placeholder="${T('Street, complex or reference','Calle, urbanización o referencia')}"></label>
<div class="filters"><select id="year" aria-label="${T('Built from','Construido desde')}"><option value="1991">${T('All years','Año')}</option>${ys.map(y=>`<option value="${y}">${T('Since','Desde')} ${y}</option>`).join('')}</select><select id="kind" aria-label="${T('Property type','Tipo de inmueble')}">${opt(es?['Todos los tipos','2+ viviendas','Una vivienda','Otros usos','En el límite']:['All types','2+ homes','Single home','Other uses','On boundary'])}</select><select id="floors" aria-label="${T('Floors','Plantas')}"><option value="">${T('Any height','Altura')}</option>${[['1-3','1–3'],['4-7','4–7'],['8-99','8+']].map(([v,l])=>`<option value="${v}">${l} ${T('floors','plantas')}</option>`).join('')}</select></div>
<div class="reach"><label for="reach">${T('Distance to beach','Distancia a la playa')}</label><output id="reachout" for="reach"></output><input id="reach" type="range" min="200" max="2500" step="50" value="2500"></div>
<div class="filters"><div id="color" role="group" aria-label="${T('Colour buildings by','Colorear edificios por')}"><button value="year">${T('Year','Año')}</button><button value="beach">${T('Beach','Playa')}</button><button value="floors">${T('Floors','Plantas')}</button><button value="energy">${T('Energy','Energía')}</button></div><select id="extra" aria-label="${T('Shared facilities','Zonas comunes')}"><option value="">${T('Extras','Extras')}</option><option value="pools">${T('Pool','Piscina')}</option><option value="tennis">${T('Tennis','Tenis')}</option><option value="padel">${T('Padel','Pádel')}</option></select><button id="reset">${T('Reset','Borrar')}</button></div></section>
<div class="count"><strong id="total" aria-live="polite">${D.length} ${T('records','registros')}</strong><select id="sort" aria-label="${T('Sort results','Ordenar resultados')}">${opt(es?['Calle A–Z','Más cerca de la playa','Más nuevos','Más antiguos','Más altos','Mejor clase energética']:['Street A–Z','Nearest beach','Newest first','Oldest first','Tallest first','Best energy class'])}</select></div>
<div id="rows"><div id="more"><strong>${T('Explore','Explorar')}</strong>${topicLinks(lang)}<a href="${t.dir}">${T('All streets and addresses','Todas las calles y direcciones')}</a></div></div></aside>
<div class="view"><div id="map" role="region" aria-label="${T('Map of buildings. Select an address from the list for full details.','Mapa de edificios. Elige una dirección de la lista para ver los detalles.')}"></div><div class="loading" role="status">${T('Loading the map…','Cargando el mapa…')}</div>
<div class="tools"><button id="mode" aria-label="${T('Switch between 2D and 3D','Cambiar entre 2D y 3D')}">2D</button><button id="plus" aria-label="${T('Zoom in','Acercar')}">+</button><button id="minus" aria-label="${T('Zoom out','Alejar')}">−</button><button id="all" aria-label="${T('Show the whole area','Ver toda la zona')}">⛶</button></div>
<button id="open" hidden></button><div id="info" hidden></div><div class="legend" id="legend"></div>
<a class="credit" href="${t.dir}#sources">Catastro · GVA · INE · MIVAU · Aguas de Alicante · © OpenStreetMap · MapLibre</a></div></main>
<dialog id="compare" aria-labelledby="ctitle"><div class="chead"><h2 id="ctitle"></h2><button id="cclose" aria-label="${T('Close','Cerrar')}">×</button></div><div id="ctable"></div><div class="cfoot"><button id="cshare" class="cta">${T('Copy link to this list','Copiar enlace de la lista')}</button><button id="ckeep" class="cta" hidden>${T('Save to my shortlist','Guardar en mi lista')}</button><button id="cclear">${T('Clear list','Vaciar lista')}</button></div><p>${T('Saved only in this browser. Distances are straight lines. Green marks the newest, closest or best energy class.','Se guarda solo en este navegador. Distancias en línea recta. En verde, lo más nuevo, lo más cercano o la mejor clase energética.')}</p></dialog></body></html>`)
}

// Street pages
for(const s of names)for(const lang of ['en','es']){
  const es=lang==='es',t=L[lang],l=streets.get(s),bs=[...new Set(l.map(x=>x.b))],file=t.st(s),alt=L[t.other].st(s),i=names.indexOf(s)
  const ys=span(bs.flatMap(b=>[b.y,b.e]),String),sea=[...bs].sort((a,b)=>a.sea-b.sea),hs=bs.map(b=>b.h).filter(Boolean)
  const dist=metres(sea[0].sea,es)+(sea[0].sea===sea.at(-1).sea?'':'–'+metres(sea.at(-1).sea,es))
  const title=es?`${s}, Alicante: año de construcción y plantas`:`${s}, Alicante: year built & floors`
  const n=bs.length
  const text=es?`${s}, en Playa de San Juan (Alicante): ${n===1?'1 registro catastral':n+' registros catastrales'} con año de construcción ${ys}${hs.length?`, hasta ${Math.max(...hs)} ${Math.max(...hs)===1?'planta':'plantas'}`:''}, a ${dist} de la playa.`
    :`${s} in Playa de San Juan, Alicante: ${n===1?'1 cadastral record':n+' cadastral records'}, built ${ys}${hs.length?`, up to ${Math.max(...hs)} ${Math.max(...hs)===1?'floor':'floors'}`:''}, ${dist} from the beach.`
  const around=[names[i-2],names[i-1],names[i+1],names[i+2]].filter(Boolean)
  write(file,head(lang,file,alt,title,text,crumbs(lang,file,s))+`<body class="directory">${bar(lang,alt)}<article><p class="crumbs"><a href="${t.home}">${t.crumb[0]}</a> / <a href="${t.dir}">${t.crumb[1]}</a></p><h1>${esc(s)}</h1><p class="lead">${esc(text)}</p><p><a class="cta" href="${t.home}?q=${encodeURIComponent(s)}">${t.map}</a></p>${table(lang,l.map(x=>row(lang,x.b,x.a)))}<p>${t.note}</p><h2>${es?'Otras calles':'Other streets'}</h2><p class="chips">${around.map(x=>`<a href="${t.st(x)}">${esc(x)}</a>`).join('')}${topicLinks(lang)}</p><p><a href="${t.dir}#sources">${t.sources}</a></p></article></body></html>`)
}

// Topic pages
for(const p of TOPICS)for(const lang of ['en','es']){
  const es=lang==='es',t=L[lang],title=es?p.tes:p.ten,text=(es?p.des:p.den)(p.list.length),file=p[lang],alt=p[t.other]
  write(file,head(lang,file,alt,title,text,crumbs(lang,file,title))+`<body class="directory">${bar(lang,alt)}<article><p class="crumbs"><a href="${t.home}">${t.crumb[0]}</a> / <a href="${t.dir}">${t.crumb[1]}</a></p><h1>${title}</h1><p class="lead">${text}</p><p><a class="cta" href="${t.home}?${p.q.replace(/&/g,'&amp;')}">${t.map}</a></p>${table(lang,p.list.map(b=>row(lang,b,b.addr.join(' · '))))}<p>${t.note}</p><p class="chips">${topicLinks(lang)}</p><p><a href="${t.dir}#sources">${t.sources}</a></p></article></body></html>`)
}

// Directories
const link=(h,x)=>`<a href="${h}">${x}</a>`
for(const lang of ['en','es']){
  const es=lang==='es',t=L[lang],alt=L[t.other].dir
  const title=es?'Calles de Playa de San Juan, Alicante: año de construcción':'Playa de San Juan streets: building years by address, Alicante'
  const text=es?`Consulta ${names.length} calles y ${D.length} registros catastrales de Playa de San Juan y el PAU 5: año de construcción, plantas y distancia a la playa.`:`Browse ${names.length} streets and ${D.length} cadastral records in Playa de San Juan and PAU 5: year built, floors and distance to the beach.`
  const C=link('https://www.catastro.hacienda.gob.es/','Dirección General del Catastro'),CT=u=>link('https://www.catastro.hacienda.gob.es/webinspire/documentos/Licencia.pdf',u),AG=link('https://datosabiertos-back.aguasdealicante.es/dataset/entidades-de-poblacion','Aguas de Alicante'),CC=link('https://creativecommons.org/licenses/by-nc/4.0/','CC BY-NC 4.0'),OS=u=>link('https://www.openstreetmap.org/copyright',u)
  const src=es?`<p>${D.length} referencias catastrales cuyo primer año de construcción es posterior a 1990. Una referencia puede abarcar varios edificios o portales. Un intervalo indica el primer y el último año del registro. El mapa muestra edificios existentes, con alturas aproximadas, y solo la parte situada dentro del barrio. El número de viviendas corresponde a toda la referencia. «s/n» significa que no consta número.</p><p>Visualización independiente y no comercial. Edificios, direcciones y parcelas de la ${C} (INSPIRE BU, CP y AD · 21 de agosto de 2026), combinados, filtrados y recortados. ${CT('Condiciones del Catastro')}. Límite adaptado de ${AG}, con licencia ${CC}.</p><p>Nombres de urbanizaciones, piscinas, pistas de tenis y pádel, paradas de tranvía y autobús, supermercados, farmacias y colegios (25 de diciembre de 2026): © ${OS('colaboradores de OpenStreetMap')}, ODbL. Estos datos pueden estar incompletos: un edificio sin piscina en el mapa puede tenerla.</p><p>Clase energética (consumo): ${link('https://dadesobertes.gva.es/dataset/a8a4b590-772d-4cba-a15c-fe6eff346431','registro de certificados de la Generalitat Valenciana')}, ${link('https://creativecommons.org/licenses/by/4.0/','CC BY 4.0')}, 20 de octubre de 2026. Se toma el certificado más reciente de cada vivienda, aunque haya caducado, y se muestra la clase más común del edificio. Tu vivienda puede tener otra: pide su certificado.</p><p>Renta neta media por persona: ${link('https://www.ine.es/dyngs/INEbase/operacion.htm?c=Estadistica_C&cid=1254736177088&idp=1254735976608','INE, Atlas de distribución de renta de los hogares')}, ${official.year}. Alquiler mensual por m² de los pisos alquilados como vivienda habitual: ${link('https://www.mivau.gob.es/vivienda/alquila-bien-es-tu-derecho/serpavi','SERPAVI, Ministerio de Vivienda y Agenda Urbana')}, ${official.year}. Ambos son datos de la sección censal, no del edificio. Los alquileres salen de contratos vigentes declarados a Hacienda y suelen ser más bajos que los de los anuncios.</p>`
   :`<p>${D.length} cadastral references with an earliest reported construction year after 1990. A reference may cover several buildings or entrances. A range gives the earliest and latest years on that record. The map shows surviving buildings, with approximate heights, and only the part inside the neighbourhood. Home counts cover the full reference. “s/n” means no street number is listed.</p><p>Independent, non-commercial visualisation. Building footprints, addresses and parcels from ${C} (INSPIRE BU, CP, AD · 21 August 2026) were combined, filtered and clipped. ${CT('Catastro terms')}. Boundary adapted from ${AG} under ${CC}.</p><p>Complex names, pools, tennis and padel courts, tram and bus stops, supermarkets, pharmacies and schools (25 December 2026): © ${OS('OpenStreetMap contributors')}, ODbL. This data can be incomplete, so a building without a pool on the map may still have one.</p><p>Energy class (consumption): ${link('https://dadesobertes.gva.es/dataset/a8a4b590-772d-4cba-a15c-fe6eff346431','Generalitat Valenciana certificate register')}, ${link('https://creativecommons.org/licenses/by/4.0/','CC BY 4.0')}, 20 October 2026. The newest certificate of each home is used, even if it has expired, and the building shows its most common class. An individual home can differ, so ask for its certificate.</p><p>Average net income per person: ${link('https://www.ine.es/dyngs/INEbase/operacion.htm?c=Estadistica_C&cid=1254736177088&idp=1254735976608','INE household income atlas')}, ${official.year}. Monthly rent per m² for flats let as main homes: ${link('https://www.mivau.gob.es/vivienda/alquila-bien-es-tu-derecho/serpavi','SERPAVI, Spanish Ministry of Housing')}, ${official.year}. Both describe the census area, not the building. Rents come from existing contracts declared for tax and are usually lower than advertised rents.</p>`
  write(t.dir,head(lang,t.dir,alt,title,text,{'@context':'https://schema.org','@type':'CollectionPage',name:title,url:abs(t.dir),inLanguage:lang})+`<body class="directory">${bar(lang,alt)}<article><p class="crumbs"><a href="${t.home}">${t.crumb[0]}</a></p><h1>${es?'Edificios por calle':'Buildings by street'}</h1><p class="lead">${text}</p><p class="chips">${topicLinks(lang)}</p><h2>${es?'Calles':'Streets'}</h2><ul class="streets">${names.map(s=>{const bs=[...new Set(streets.get(s).map(x=>x.b))];return `<li><a href="${t.st(s)}">${esc(s)}</a><span>${span(bs.flatMap(b=>[b.y,b.e]),String)} · ${bs.length}</span></li>`}).join('')}</ul><h2 id="sources">${t.sources}</h2>${src}<p>${t.note}</p></article></body></html>`)
}

write('404.html',`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Page not found | San Juan Atlas</title><link rel="icon" href="/san-juan-map/icon.svg"><link rel="stylesheet" href="/san-juan-map/atlas.css?v=${V}"></head><body class="directory"><header><a class="brand" href="/san-juan-map/">${LOGO}San Juan Atlas</a></header><article><h1>Page not found</h1><p class="lead">This address does not exist. <span lang="es">Esta página no existe.</span></p><p><a class="cta" href="/san-juan-map/">Open the map</a> <a class="cta" lang="es" href="/san-juan-map/es.html">Abrir el mapa</a></p></article></body></html>`)
write('manifest.webmanifest',JSON.stringify({name:'San Juan Atlas',short_name:'San Juan Atlas',start_url:'./',display:'standalone',background_color:'#ffffff',theme_color:'#086960',icons:[{src:'icon.svg',sizes:'any',type:'image/svg+xml'},{src:'icon-512.png',sizes:'512x512',type:'image/png'}]}))
const today=new Date().toISOString().slice(0,10)
write('sitemap.xml',`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${sitemap.map(([f,p])=>`<url><loc>${abs(f)}</loc><lastmod>${today}</lastmod>${['en','es'].map(l=>`<xhtml:link rel="alternate" hreflang="${l}" href="${abs(p[l])}"/>`).join('')}</url>`).join('\n')}\n</urlset>\n`)
console.log(sitemap.length+' pages, '+names.length+' streets, topics: '+TOPICS.map(t=>t.list.length).join('/'))
