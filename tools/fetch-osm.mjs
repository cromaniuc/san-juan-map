// Refreshes osm.js from OpenStreetMap (Overpass API). Usage: node tools/fetch-osm.mjs
import {writeFile} from 'node:fs/promises'
const box='(38.3600,-0.4470,38.3930,-0.4040)'
const query=`[out:json][timeout:90];(nwr[leisure=swimming_pool]${box};node[railway=tram_stop]${box};nwr[shop=supermarket]${box};nwr[amenity~"^(school|pharmacy)$"]${box};);out tags center;`
const servers=['https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter']
let data
for(let i=0;i<6&&!data;i++){
  try{
    const r=await fetch(servers[i%2],{method:'POST',body:new URLSearchParams({data:query}),headers:{'User-Agent':'san-juan-map (github.com/cromaniuc/san-juan-map)'}})
    if(!r.ok)throw Error('HTTP '+r.status)
    const j=await r.json()
    if(j.remark)throw Error(j.remark)
    data=j
  }catch(e){console.warn(servers[i%2],e.message);await new Promise(r=>setTimeout(r,15000))}
}
if(!data)throw Error('Overpass is busy. osm.js was not changed. Try again later.')
const out={date:new Date().toISOString().slice(0,10),pools:[],tram:[],supermarket:[],pharmacy:[],school:[]}
const seen=new Set
for(const e of data.elements){
  const t=e.tags||{},lon=+(e.lon??e.center?.lon).toFixed(5),lat=+(e.lat??e.center?.lat).toFixed(5)
  if(t.leisure==='swimming_pool')out.pools.push([lon,lat])
  else if(t.railway==='tram_stop'){if(!seen.has(t.name)){seen.add(t.name);out.tram.push([t.name||'Tram stop',lon,lat])}}
  else if(t.shop==='supermarket'){if(t.brand)out.supermarket.push([t.name||t.brand,lon,lat])}
  else if(t.amenity==='pharmacy'){if(t.name!=='Farmaveter')out.pharmacy.push(['Pharmacy',lon,lat])}
  else if(t.amenity==='school')out.school.push([t.short_name||t.name||'School',lon,lat])
}
if(!out.pools.length||!out.tram.length)throw Error('Unexpected empty result. osm.js was not changed.')
await writeFile(new URL('../osm.js',import.meta.url),'// © OpenStreetMap contributors, ODbL. Refresh with: node tools/fetch-osm.mjs\nconst osm='+JSON.stringify(out).replace(/("(?:pools|tram|supermarket|pharmacy|school)":)/g,'\n$1')+'\n')
console.log(Object.entries(out).map(([k,v])=>k+': '+(v.length&&k!=='date'?v.length:v)).join('\n'))
