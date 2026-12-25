const $=id=>document.getElementById(id),cv=$('map'),g=cv.getContext('2d'),D=db.data,byName=(a,b)=>a.addr[0].localeCompare(b.addr[0],'es',{numeric:true}),date=b=>b.y+(b.y==b.e?'':'–'+b.e),norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim(),gps=b=>'https://www.google.com/maps/search/?api=1&query='+b.gps.join(','),cat=b=>'https://www1.sedecatastro.gob.es/CYCBienInmueble/OVCListaBienes.aspx?rc1='+b.id.slice(0,7)+'&rc2='+b.id.slice(7)
D.sort(byName)
for(let b of D){b.search=norm([b.id,...b.addr,].join(' ')).split(' ');let v=b.parts.flatMap(p=>p[1]),xs=v.map(p=>p[0]),ys=v.map(p=>p[1]);b.w=Math.max(...xs)-Math.min(...xs);b.l=Math.max(...ys)-Math.min(...ys);b.x=(Math.min(...xs)+Math.max(...xs))/2;b.z=(Math.min(...ys)+Math.max(...ys))/2}
const tone=b=>b.y>=2020?'#ce5351':b.y>=2010?'#da8f30':b.y>=2000?'#0b9886':'#7789ac'
let items=D.slice(),sel=null,X=1900,Y=1030,Z=1,T=.72,W,H,boxes=[],hits=[],movie=false
function fit(){X=1880;Y=1718;Z=Math.min(W/3290,(H-95)/3000/T);draw()}
function size(){W=cv.clientWidth;H=cv.clientHeight;let d=Math.min(devicePixelRatio,2);cv.width=W*d;cv.height=H*d;g.setTransform(d,0,0,d,0,0);if(sel)focusB(sel);else fit()}
function project([x,y],h=0){return [W/2+(x-X)*Z,H/2-(y-Y)*Z*T-h*Z*(1-T)*17]}
function path(p,h=0){let l=new Path2D();for(let pt of p)l.lineTo(...project(pt,h));l.closePath();return l}
function fill(p,c){g.fillStyle=c;g.fill(p)}
function draw(){
 g.fillStyle='#e7edeb';g.fillRect(0,0,W,H);g.save()
g.strokeStyle='#dae5e2';g.lineWidth=.6
for(let x=0;x<W;x+=36){g.beginPath();g.moveTo(x,0);g.lineTo(x,H);g.stroke()}
for(let y=0;y<H;y+=36){g.beginPath();g.moveTo(0,y);g.lineTo(W,y);g.stroke()}
fill(path([[3322,2509],[3402,2477],[3357,440],[3500,-1300],[6000,-1300],[6000,5500],[3450,5500]]),'#c3e3ed')
 let area=path(db.bound);fill(area,'#ffffff');g.clip(area)
 for(let p of db.lots)fill(path(p),'#d1e1dc')
 g.restore();g.strokeStyle='#7a9a94';g.lineWidth=1;g.stroke(area)
 boxes=[];hits=[]
 let vis=items.filter(b=>Math.abs(X-b.x)<W/2/Z+b.w&&Math.abs(Y-b.z)<H/2/Z/T+b.l+120).sort((a,b)=>b.z-a.z)
 for(let b of vis){
 let active=sel===b,c=active?'#ff9b37':sel?'#86acb2':tone(b)
 for(let [h,p] of b.parts){
 if(T<1){g.fillStyle=active?'#ae632a':'#315f70'
 for(let i=0;i<p.length;i++){let a=p[i],f=p[(i+1)%p.length],u=project(a),v=project(f),t=project(f,h),w=project(a,h)
 g.fillStyle=active?(u[0]<v[0]?'#c88032':'#915026'):sel?'#587984':tone(b);g.globalAlpha=u[0]<v[0]? .86 : .69
 g.beginPath();g.moveTo(...u);g.lineTo(...v);g.lineTo(...t);g.lineTo(...w);g.fill();g.globalAlpha=1}}
 let l=path(p,h);fill(l,c);g.strokeStyle='#10293980';g.lineWidth=.55;g.stroke(l);hits.push([b,l])
 }}
 g.font='bold '+(W<500?10:12)+'px Arial';g.textAlign='center';g.textBaseline='middle'
 for(let b of vis.sort((a,b)=>(b===sel)-(a===sel)||b.n-a.n)){
 let [x,y]=project(b.c,b.h);if(b===sel&&(x<0||y<0||x>W||y>H))[x,y]=project([b.x,b.z],b.h);let label=date(b),w=g.measureText(label).width+14,h=W<500?18:22
 if(!sel&&Z<.35&&boxes.length>(W<500?9:24))continue;if(x<0||x>W||y<0||y>H)continue
 for(let dy of [0,1,-1,2,-2,3,-3]){
 let v=y-17+h*dy,u=Math.max(w/2+2,Math.min(W-w/2-2,x))
 if(v<h/2||v>H-65||u>W-75&&v<205||boxes.some(o=>Math.abs(u-o.u)<(w+o.w)/2+2&&Math.abs(v-o.v)<h+2))continue
 g.strokeStyle='#ebf5f6';g.beginPath();g.moveTo(x,y+3);g.lineTo(u,v);g.stroke()
 g.fillStyle=sel===b?'#ffbc5f':'#061c28';g.beginPath();g.roundRect(u-w/2,v-h/2,w,h,6);g.fill();g.fillStyle=sel===b?'#071925':'white';g.fillText(label,u,v+1)
 boxes.push({u,v,w,h,b});break
 }}
}
function focusB(b){X=b.x;Y=b.z+(movie?0:H<500?90:52);Z=Math.min(W/Math.max(310,b.w*1.65),H/Math.max(320,(b.l+145)*T*1.65));draw()}
function pick(b){
 sel=b;
let link=new URL(location.href);link.search='';if(b)link.searchParams.set('ref',b.id);else if($('q').value)link.searchParams.set('q',$('q').value)
if(location.protocol!=='file:')history.replaceState(null,'',link)
$('info').hidden=!b
 document.querySelectorAll('#rows button').forEach(el=>el.classList.toggle('active',!!b&&el.id===b.id))
 if(!b){fit();return}
 $('info').innerHTML='<button id="close">×</button><b>'+date(b)+'</b><br>'+b.addr.join('<br>')+'<br>'+(b.n>1?b.n+' homes':b.n===1?'1 home':b.kind)+(b.h?' · max. '+b.h+' floors':' · height unknown')+(b.border?'<br><strong>Boundary property</strong> · figures for entire site':'')+'<br>'+b.id+'<br><a target="_blank" href="'+gps(b)+'">Google Maps ↗</a><a target="_blank" href="'+cat(b)+'">Catastro ↗</a><button id="share">Copy link</button>'
 $('share').onclick=async()=>{try{await navigator.clipboard.writeText(link.href);$('share').textContent='Copied ✓'}catch{prompt('Copy this link',link.href)}}
 $('close').onclick=()=>pick(null);focusB(b)
}
function update(){
 let terms=norm($('q').value).replace(/^cl\b/,'calle').replace(/^avenida\b/,'av').split(' ').filter(x=>!['de','las','los','la','del'].includes(x))
 items=D.filter(b=>[true,b.n>1,b.n===1,b.n===0,b.border][$('kind').selectedIndex]&&b.y>=+$('year').value&&(b.addr.some((ad,i)=>{let words=norm(ad).split(' ');return terms.every(t=>words.some(w=>/^\d/.test(t)?w===t:w.startsWith(t)))})||terms.join('').length>6&&norm(b.id).startsWith(terms.join(''))))
 items.sort([byName,(a,b)=>b.y-a.y,(a,b)=>a.y-b.y][$('sort').selectedIndex])
 $('total').textContent=items.length+(items.length===1?' record':' records')
 $('rows').replaceChildren();if(!items.length)$('rows').innerHTML='<p style="padding:16px">No matches. Try a street name or reset the filters.</p>'
 for(let b of items){let el=document.createElement('button');el.id=b.id;el.style.setProperty("--tone",tone(b));el.innerHTML='<b>'+date(b)+'</b>'+b.addr.join('<br>')+'<div class=meta>'+(b.n>1?b.n+' homes':b.n===1?'1 home':b.kind)+(b.border?' · partly in area':'')+'</div>';el.onclick=()=>pick(b);$('rows').append(el)}
 pick(items.length===1?items[0]:null)
}
function zoom(m,x=W/2,y=H/2){let z=Math.max(.055,Math.min(14,Z*m));X+=(x-W/2)*(1/Z-1/z);Y-=(y-H/2)*(1/Z-1/z)/T;Z=z;draw()}
$('plus').onclick=()=>zoom(1.45);$('minus').onclick=()=>zoom(1/1.45);$('all').onclick=()=>pick(null);$('mode').onclick=()=>{T=T===1 ? .72 : 1;$('mode').textContent=T===1?'3D':'2D';if(sel)focusB(sel);else fit()}
$('q').oninput=$('year').onchange=$('kind').onchange=$('sort').onchange=update;$('reset').onclick=()=>{$('q').value='';$('year').selectedIndex=$('kind').selectedIndex=$('sort').selectedIndex=0;update()}
cv.onwheel=e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.0015),e.offsetX,e.offsetY)}
let pts=new Map(),moved=false,origin
cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);pts.set(e.pointerId,[e.offsetX,e.offsetY]);moved=pts.size>1;origin=[e.offsetX,e.offsetY]}
cv.onpointermove=e=>{if(!pts.has(e.pointerId))return;let [a,b]=pts.get(e.pointerId),x=e.offsetX,y=e.offsetY;if(Math.hypot(x-origin[0],y-origin[1])>4)moved=true
 pts.set(e.pointerId,[x,y]);if(pts.size===2){let [u,v]=[...pts].find(p=>p[0]!==e.pointerId)[1];zoom(Math.hypot(x-u,y-v)/Math.max(1,Math.hypot(a-u,b-v)),(u+x)/2,(v+y)/2)}else if(moved){X-=(x-a)/Z;Y+=(y-b)/Z/T;draw()}}
cv.onpointercancel=e=>pts.delete(e.pointerId)
cv.onpointerup=e=>{pts.delete(e.pointerId);if(moved)return;let x=e.offsetX,y=e.offsetY,b=boxes.find(o=>Math.abs(x-o.u)<o.w/2&&Math.abs(y-o.v)<o.h/2)?.b||hits.slice().reverse().find(o=>g.isPointInPath(o[1],x*cv.width/W,y*cv.height/H))?.[0];if(b){pick(b);$(b.id).scrollIntoView({block:'nearest'})}}
const query=new URLSearchParams(location.search)
$('q').value=query.get('q')||''
size();update()
const selected=D.find(b=>b.id===query.get('ref'))
if(selected){pick(selected);$(selected.id).scrollIntoView({block:'nearest'})}
new ResizeObserver(()=>{if(cv.clientWidth!==W||cv.clientHeight!==H)size()}).observe(cv)
