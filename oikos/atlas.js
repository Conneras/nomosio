'use strict';
let world,region,places=[],countries={},map,canvas,pins,base,online=false,activeGroups=[],terrain=true,fitPoints=[];
const relief=new Image();
relief.src='map/relief.webp';
relief.onload=()=>{if(map) drawAtlas()};
async function json(name){let r=await fetch('map/'+name+'.json');if(!r.ok)throw Error('map');return r.json()}
function initMap(){
 map=L.map('map',{center:[38.04,23.9],zoom:6.5,minZoom:.35,maxZoom:21,zoomSnap:.05,zoomDelta:.75,
   maxBounds:[[-85,-180],[85,180]],maxBoundsViscosity:1,zoomControl:false,attributionControl:false,zoomAnimation:false,fadeAnimation:false,markerZoomAnimation:false});
 canvas=L.DomUtil.create('canvas','atlas',map.getPane('tilePane'));
 pins=L.layerGroup().addTo(map);
 map.on('moveend viewreset resize',redraw).on('movestart',closePop);
 let fail=()=>notice(T('Part of the map could not load. Reload to retry.','Μέρος του χάρτη δεν φορτώθηκε. Κάντε ανανέωση.'));
 json('local').then(x=>{region=x;redraw()}).catch(fail);
 json('world').then(x=>{world=x;redraw()}).catch(fail);
 json('countries').then(x=>{countries=x;drawAtlas()}).catch(fail);
 window.placeLoad=json('places').then(x=>{places=x;indexPlaces(x);drawAtlas();return true}).catch(()=>{fail();return false});
 new ResizeObserver(()=>{if(map.getContainer().offsetWidth){map.invalidateSize({animate:false});redraw()}}).observe(map.getContainer());
}
function redraw(){if(!map.getContainer().offsetWidth)return;cluster();drawAtlas();paintParcels()}
const waters=[
 ['Aegean Sea','Αιγαίο Πέλαγος',38.36,25.20,-.26,5.75],['Ionian Sea','Ιόνιο Πέλαγος',37.65,19.65,-.27,5.6],
 ['Sea of Crete','Κρητικό Πέλαγος',35.93,24.6,0,7.35],['Mediterranean Sea','Μεσόγειος Θάλασσα',33.75,22.95,.01,4.1],
 ['Black Sea','Μαύρη Θάλασσα',43.1,34,0,4],['Adriatic Sea','Αδριατική Θάλασσα',42,17.4,.45,5.65]];
const landTexts=[['GR',39.23,21.94],['AL',41.12,19.99],['MK',41.65,21.72],['BG',42.75,25.34],['TR',38.7,30.50],['IT',41.13,15.2]];
function drawAtlas(){
 if(!map||!map.getContainer().offsetWidth)return;
 const z=map.getZoom(),dim=map.getSize(),pad=96,w=dim.x+2*pad,h=dim.y+2*pad, r=Math.min(devicePixelRatio||1,2);
 const start=map.containerPointToLayerPoint([-pad,-pad]),origin=map.getPixelOrigin().add(start);
 const ctx=canvas.getContext('2d'),scale=map.options.crs.scale(z)/3600000;
 canvas.width=w*r;canvas.height=h*r;canvas.style.width=w+'px';canvas.style.height=h+'px';L.DomUtil.setPosition(canvas,start);
 ctx.scale(r,r);
 const xy=(lat,lng)=>map.project([lat,lng],z).subtract(origin),sea='#acd9ed';
 const nw=xy(50,6),se=xy(27,42),local=region&&nw.x<=pad&&nw.y<=pad&&se.x>=w-pad&&se.y>=h-pad;
 if(!world&&!local)return;
 if(z>13&&(!online||focusParcel)){
  ctx.fillStyle='#edf1ed';ctx.fillRect(0,0,w,h);
  const step=80*r;ctx.lineWidth=.7;ctx.strokeStyle='#d5dedf';ctx.beginPath();
  for(let x=-origin.x%step;x<w;x+=step){ctx.moveTo(x,0);ctx.lineTo(x,h)}
  for(let y=-origin.y%step;y<h;y+=step){ctx.moveTo(0,y);ctx.lineTo(w,y)}
  ctx.stroke();return
 }
 function path(arr){
  const pp=new Path2D();
  for(let i=0;i<arr.length;i++){
    const a=arr[i];if(!a.rect){
      let x1=1e7,y1=1e7,x2=0,y2=0;
      for(let j=0;j<a.length;j+=2){x1=Math.min(x1,a[j]);y1=Math.min(y1,a[j+1]);x2=Math.max(x2,a[j]);y2=Math.max(y2,a[j+1])}
      a.rect=[x1,y1,x2,y2];
    }
    const [x1,y1,x2,y2]=a.rect;
    if(x2*scale<origin.x||y2*scale<origin.y||x1*scale>origin.x+w||y1*scale>origin.y+h)continue;
    pp.moveTo(a[0]*scale-origin.x,a[1]*scale-origin.y);
    for(let j=2;j<a.length;j+=2)pp.lineTo(a[j]*scale-origin.x,a[j+1]*scale-origin.y);
  }
  return pp;
 }
 function stroke(p,c,width,dash=[]){ctx.lineJoin='round';ctx.lineCap='round';ctx.strokeStyle=c;ctx.lineWidth=width;ctx.setLineDash(dash);ctx.stroke(p)}
 let coast=path(local?region.coast:world.earth);
 ctx.fillStyle='#f6f5eb';ctx.fill(coast,'evenodd');
 ctx.save();ctx.clip(coast,'evenodd');
 if(local){
  if(terrain&&relief.naturalWidth){ctx.globalAlpha=z>9?.67:1;ctx.drawImage(relief,nw.x,nw.y,se.x-nw.x,se.y-nw.y);ctx.globalAlpha=1}
  stroke(path(region.river),'#add9e8',.8);
  if(z>5.85)stroke(path(region.region),'rgba(144,132,156,.65)',.8,[3,3]);
  if(z>5.7){
   let road=path(region.road),highway=path(region.route);
   stroke(road,'rgba(250,255,255,.92)',1.15);stroke(highway,'#fffdfa',2.4);stroke(highway,'#ebd4af',1.15);
  }
 }
 ctx.fillStyle=sea;ctx.fill(path(local?region.lake:world.ponds),'evenodd');
 stroke(path(local?region.bound:world.borders),'#b2abb9',z>=5?1.25:.7);
 ctx.restore();stroke(coast,'rgba(70,141,166,.38)',.75);
 const used=activeGroups.map(g=>{const p=xy(g.lat,g.lng);return [p.x-31,p.y-31,p.x+31,p.y+31]}),occupiedNames=new Set();
 function write(s,lat,lon,size,color,bold,spacing,rotate=0,kind='normal',force=false,delta=0){
  const p=xy(lat,lon);p.y+=delta;
  if(p.x<-5||p.x>w+5||p.y<-5||p.y>h+5)return;
  ctx.font=(kind==='water'?'italic ':'')+bold+' '+size+'px '+(kind==='water'?'Georgia,serif':'Inter,Arial,sans-serif');
  ctx.letterSpacing=spacing+'px';
  const half=ctx.measureText(s).width/2+6,box=[p.x-half,p.y-size*.75,p.x+half,p.y+size*.75];
  if(!force&&used.some(b=>!(box[2]<b[0]||box[0]>b[2]||box[1]>b[3]||box[3]<b[1])))return;
  used.push(box);ctx.save();ctx.translate(p.x,p.y);ctx.rotate(rotate);ctx.textAlign='center';ctx.textBaseline='middle';
  if(kind!=='water'){ctx.lineJoin='round';ctx.lineWidth=kind==='pin'?4:2.9;ctx.strokeStyle=kind==='pin'?'rgba(255,255,255,.96)':'rgba(255,255,255,.85)';ctx.strokeText(s,0,0)}
  ctx.fillStyle=color;ctx.fillText(s,0,0);ctx.restore();return true;
 }
 for(let g of activeGroups)if(g.items.length===1){
  const name=displayPlace(g.items[0]);occupiedNames.add(norm(name));occupiedNames.add(norm(g.items[0].place));
  if(g.show)write(name,g.lat,g.lng,dim.x<550?12:14,'#263748',680,0,0,'pin',true,g.size/2+12);
 }
 if(z<8.85){
 const ct=Object.entries(countries).sort((a,b)=>a[1][4]-b[1][4]);
 for(const [code,c] of ct){
  const custom=local&&landTexts.find(i=>i[0]===code);
  if(!custom&&z<c[4]*.78+1.65){if(z<1.38||!['CA','US','BR','AU','CN','RU','IN'].includes(code))continue;}
  const name=code==='TR'?T('Türkiye','Τουρκία'):T(c[0],c[1]||c[0]);
  if(!name)continue;
  write(name.toUpperCase(),custom?custom[1]:c[2],custom?custom[2]:c[3],z<5?11:code==='GR'?16:13,'#6c7776',600,z<5?1:2.1);
 }}
 if(z<=9)for(let [en,el,lat,lon,a,min] of waters)if(z>=min)write(T(en,el),lat,lon,z<5.5?13:z>7?18:16,'#4e91af',400,1,a,'water');
 if(z<4.2)return;
 let thr=z<5?1800000:z<5.85?480000:z<6.65?62000:z<7.2?33000:z<7.9?13000:z<8.5?6000:z<9.5?1700:z<10?500:1;
 const bbox=map.getBounds().pad(.1),n=bbox.getNorth(),s=bbox.getSouth(),e=bbox.getEast(),west=bbox.getWest();
 const major=[['Larissa','Λάρισα','GR',39.64,22.418,115000],['Kalamata','Καλαμάτα','GR',37.04,22.11,70200],['Ioannina','Ιωάννινα','GR',39.66,20.85,78000],['Volos','Βόλος','GR',39.36,22.94,90000],['Kavala','Καβάλα','GR',40.94,24.4,63000],['Izmir','Σμύρνη','TR',38.43,27.15,2950000],['Istanbul','Κωνσταντινούπολη','TR',41,28.96,11000000]];
 if(z>=6)write(T('CRETE','ΚΡΗΤΗ'),35.05,25.3,12,'#63746b',600,1.8);
 let names=new Set();
 function city(a){
  const [en,el,cc,lat,lon,pop]=a;
  if(lat<s||lat>n||lon>e||lon<west||pop<thr||(local&&cc!=='GR'&&pop<110000&&z<7))return;
  let str=T(en,el||en);
  if(occupiedNames.has(norm(str))||names.has(str)||/^(Dimos|Nisos|Nomos) /.test(en))return;
  if(write(str,lat,lon,pop>=500000?14:12.3,'#536268',pop>=500000?560:490,.03,0,'normal',false,10)){
    names.add(str);let p=xy(lat,lon);ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(p.x,p.y-1,2.4,0,2*Math.PI);ctx.fill();ctx.strokeStyle='#6b7b7f';ctx.lineWidth=1;ctx.stroke();
  }
 }
 for(let c of major)city(c);
 for(let i=0;i<places.length;i++){if(i>14&&places[i][5]<thr)break;city(places[i])}
}
function cluster(){
 pins.clearLayers();activeGroups=[];if(focusParcel)return;
 const small=map.getSize().x<560;
 for(let p of fitPoints){
  const found=lookupFor(p.list[0]);
  if(found&&map.getZoom()>=15&&p.list.every(x=>lookupFor(x)===found)){
    let rect=found.bounds,extent=map.latLngToContainerPoint(rect[0]).distanceTo(map.latLngToContainerPoint(rect[1]));
    if(extent>50)continue;
  }
  let here=L.latLng(p.lat,p.lng),px=map.latLngToContainerPoint(here);
  let group=activeGroups.find(g=>g.px.distanceTo(px)<(small?36:55));
  if(!group)activeGroups.push(group={lat:+p.lat,lng:+p.lng,px,items:[],n:0});
  group.items.push(p);group.n+=p.list.length;
 }
 for(let g of activeGroups){
  const label=[...new Set(g.items.map(displayPlace))].join(', ');
  g.size=(small?33:39)+Math.min(14,(g.n-1)*3);
  g.show=!activeGroups.some(a=>a!==g&&Math.abs(a.px.x-g.px.x)<(small?65:88)&&a.px.y-g.px.y>5&&a.px.y-g.px.y<(small?60:75));
  const approx=g.items.every(i=>i.approx),aria=label+' · '+g.n+(approx?' · '+T('Approximate area','Ενδεικτική περιοχή'):'');
  let marker=L.marker([g.lat,g.lng],{title:aria,icon:L.divIcon({className:approx?'marker estimatedPin':'marker',iconSize:[g.size,g.size],html:'<span>'+g.n+'</span>'+(online&&g.show&&g.items.length===1?'<b>'+esc(label)+'</b>':'')})}).addTo(pins);
  marker.getElement().setAttribute('aria-label',aria);
  marker.on('click',()=>{if(g.items.every(i=>lookupFor(i.list[0])&&lookupFor(i.list[0])===lookupFor(g.items[0].list[0])))showParcel(lookupFor(g.items[0].list[0]),g.items[0].list[0].kaek);else if(g.items.length===1)openLocation(g.items[0]);else if(map.getZoom()<map.getMaxZoom()&&g.items.some(p=>Math.abs(p.lat-g.lat)+Math.abs(p.lng-g.lng)>.001))map.setView([g.lat,g.lng],Math.min(map.getZoom()+2,map.getMaxZoom()));else showCluster(g.items)});
 }
}
function frame(points=fitPoints){
 if(focusParcel)return fitParcel(focusParcel);
 if(points.length===1&&lookupFor(points[0].list[0]))return fitParcel(lookupFor(points[0].list[0]));
 if(!points.length){map.setView([38.1,23.8],6.35);return}
 let b=L.latLngBounds(points.map(p=>[p.lat,p.lng])),small=map.getSize().x<560;
 const hasShapes=points.some(p=>lookupFor(p.list[0]));
 for(const p of points){let boundary=lookupFor(p.list[0]);if(boundary)b.extend(boundary.bounds)}
 const allGreek=points.every(i=>i.cc==='GR');
 if(points.length>2&&allGreek&&b.getNorth()-b.getSouth()>4.6&&!small)b.extend([41.05,19.4]).extend([35.02,28.65]);
 const sy=Math.min(map.getSize().y*.19,small?67:98);
 // Keep clustered markers clear of the search bar and the bottom zoom controls.
 const h=map.getSize().y;
 let tl=small?[41,Math.min(93,h*.32)]:[74,sy+12],br=small?[42,Math.min(hasShapes?143:115,h*.39)]:[70,sy*.83];
 map.fitBounds(b,{paddingTopLeft:tl,paddingBottomRight:br,maxZoom:hasShapes?19:points.some(p=>!p.approx)?(online?17:12):points.length===1?9.25:11,animate:false});
}
function setLayer(mode){
 online=mode==='streets';terrain=mode==='terrain';
 if(base){map.removeLayer(base);base=null}
 map.setMaxZoom(online||focusParcel||fitPoints.some(p=>lookupFor(p.list[0]))?21:12);if(online){
   base=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:21,maxNativeZoom:19,noWrap:true,referrerPolicy:'strict-origin',updateWhenIdle:true,keepBuffer:1}).addTo(map);
   let failed=0;base.on('tileerror',()=>{if(online&&++failed===4){setLayer('terrain');notice(T('Street tiles unavailable. Showing the local atlas.','Ο οδικός χάρτης δεν είναι διαθέσιμος.'))}});
 }
 mapUI();redraw();
}
