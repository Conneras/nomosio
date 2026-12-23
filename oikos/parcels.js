'use strict';
// Hellenic Cadastre public parcel layers, in order of publication stage.
// Raw geometry is kept in memory, separately from locally saved ownership records.
const CADA_SOURCE='Πηγή δεδομένων: Ν.Π.Δ.Δ. ΕΛΛΗΝΙΚΟ ΚΤΗΜΑΤΟΛΟΓΙΟ';
const CAD_BASE='https://services-eu1.arcgis.com/40tFGWzosjaLJpmn/arcgis/rest/services/GEOTEMAXIA_';
const ORTHO='https://tiles-eu1.arcgis.com/40tFGWzosjaLJpmn/arcgis/rest/services/Greece_Basemap_v2/MapServer/tile/{z}/{y}/{x}';
const cadStages={LEITOURGOUN:['Operating cadastre','Λειτουργούν Κτηματολόγιο'],ANARTHSH:['Posted for review','Ανάρτηση κτηματογράφησης'],PROKATARKTIKA:['Preliminary map','Προκαταρκτικό υπόβαθρο']};
const parcels=new Map(),pendingParcels=new Map(),parcelIssues=new Map();
const baseCode=v=>{
 const k=String(v??'').normalize('NFKC').trim().replace(/^[ΚK]\.?[ΑA]\.?[ΕE]\.?[ΚK]\.?\s*:?\s*/i,'').replace(/\s*\/\s*/g,'/').replace(/[\s.-]/g,'');
 const m=k.match(/^(\d{12})(?:\/\d{1,5}\/\d{1,5})?$/);
 return m&&m[1]!=='000000000000'?m[1]:''
};
const propertyCode=p=>p?.cc==='GR'?baseCode(p.kaek):'';
// Account for alternate zero padding on unit suffixes. A base code alone
// identifies a plot but cannot distinguish apartments in the same building.
function valuationKey(p){
 const code=propertyCode(p);
 if(!code)return '';
 const parts=fullKey(p).split('/');
 if(parts.length===3&&(+parts[1]||+parts[2]))return code+'/'+Number(parts[1])+'/'+Number(parts[2]);
 if(p.type==='plot'||p.type==='land')return code;
 return parts.length===3?code+'/0/0':''
}
function repeatedProperties(records){
 const seen=new Set(),repeated=new Set();
 for(const p of records){
  const k=valuationKey(p);if(!k)continue;
  if(seen.has(k))repeated.add(k);
  seen.add(k)
 }
 return p=>repeated.has(valuationKey(p))
}
function repeatLabel(p){
 return valuationKey(p).includes('/')?T('Repeated unit code','Ίδιος ΚΑΕΚ ιδιοκτησίας'):T('Repeated land parcel','Ίδιο γεωτεμάχιο')
}
const lookupFor=p=>parcels.get(propertyCode(p));
const cadMessage=k=>({
 invalid:T('Check the 12-digit parcel code. Keep leading zeros. Unit suffixes such as /0/2 are accepted.','Ελέγξτε τα 12 ψηφία του ΚΑΕΚ και τα αρχικά μηδενικά. Δεκτές και καταλήξεις όπως /0/2.'),
 missing:T('No matching polygon was returned. Check the code or coverage on the official map.','Δεν βρέθηκε πολύγωνο. Ελέγξτε τον κωδικό και την κάλυψη στον επίσημο χάρτη.'),
 ambiguous:T('The result was ambiguous. Check the official map.','Μη μοναδικό ή ασαφές αποτέλεσμα. Ελέγξτε τον επίσημο χάρτη.'),
 offline:T('The parcel service could not be reached. Try again later.','Η σύνδεση με το Κτηματολόγιο απέτυχε. Δοκιμάστε ξανά αργότερα.')
})[k]||T('Parcel lookup unavailable.','Αδυναμία αναζήτησης.');
function rejectParcel(k){throw Object.assign(new Error(k),{reason:k})}
function readShape(g){
 const polys=g?.type==='Polygon'?[g.coordinates]:g?.type==='MultiPolygon'?g.coordinates:null;
 if(!Array.isArray(polys)||!polys.length)rejectParcel('ambiguous');
 let w=180,e=-180,n=-90,s=90,best=-1,main;
 for(let rings of polys){
  if(!Array.isArray(rings)||!rings.length)rejectParcel('ambiguous');
  for(let ring of rings){
   if(!Array.isArray(ring)||ring.length<4)rejectParcel('ambiguous');
   let area=0,prior;
   for(let xy of ring){
    if(!Array.isArray(xy)||xy.length<2||!Number.isFinite(xy[0])||!Number.isFinite(xy[1]))rejectParcel('ambiguous');
    const [x,y]=xy;
    if(x<18||x>30.5||y<34||y>42.5)rejectParcel('ambiguous');
    if(prior)area+=prior[0]*y-x*prior[1];
    w=Math.min(w,x);e=Math.max(e,x);s=Math.min(s,y);n=Math.max(n,y);prior=xy
   }
   if(!area||prior[0]!==ring[0][0]||prior[1]!==ring[0][1])rejectParcel('ambiguous');
   if(ring===rings[0]&&Math.abs(area)>best){best=Math.abs(area);main=rings}
  }
 }
 // Pick an interior point on a horizontal chord, accounting for courtyards and islands.
 let low=90,high=-90;
 for(let [,y] of main[0]){low=Math.min(low,y);high=Math.max(high,y)}
 let lat,lng,longest=0;
 for(let fraction of [.5,.4,.6,.3,.7,.2,.8]){
  let y=low+(high-low)*fraction,cross=[];
  for(let ring of main)for(let i=1;i<ring.length;i++){
    let [x1,y1]=ring[i-1],[x2,y2]=ring[i];
    if((y1>y)!==(y2>y))cross.push(x1+(y-y1)*(x2-x1)/(y2-y1))
  }
  cross.sort((a,b)=>a-b);
  for(let i=0;i<cross.length-1;i+=2){
    let score=(cross[i+1]-cross[i])*(1-Math.abs(.5-fraction));
    if(score>longest){lat=y;lng=(cross[i+1]+cross[i])/2;longest=score}
  }
 }
 if(!longest)rejectParcel('ambiguous');
 return {lat,lng,bounds:[[s,w],[n,e]]}
}
function decodeParcel(body,code,stage){
 if(body?.error||body?.type!=='FeatureCollection'||!Array.isArray(body.features))rejectParcel('offline');
 if(body.exceededTransferLimit||body.properties?.exceededTransferLimit||body.features.length>1)rejectParcel('ambiguous');
 if(!body.features.length)return null;
 const f=body.features[0],area=f.properties?.AREA;
 if(f.properties?.KAEK!==code)rejectParcel('ambiguous');
 let geo=readShape(f.geometry);
 return {code,stage,geometry:f.geometry,...geo,area:Number.isFinite(area)&&area>0?area:null,at:Date.now()}
}
function containsPoint(geometry,lat,lng){
 const polygons=geometry.type==='Polygon'?[geometry.coordinates]:geometry.coordinates;
 const inside=ring=>{
  let value=false;
  for(let i=1;i<ring.length;i++){
   const [x,y]=ring[i-1],[u,v]=ring[i];
   if((y>lat)!==(v>lat)&&lng<(u-x)*(lat-y)/(v-y)+x)value=!value
  }
  return value
 };
 return polygons.some(poly=>inside(poly[0])&&!poly.slice(1).some(inside))
}
function greekPoint(lat,lng){return Number.isFinite(lat)&&Number.isFinite(lng)&&lat>=34&&lat<=42.5&&lng>=18&&lng<=30.5}
async function requestParcel(code,point=null){
 if(point?!greekPoint(point.lat,point.lng):!/^\d{12}$/.test(code)||!baseCode(code))rejectParcel('invalid');
 const selector=point?{geometry:point.lng.toFixed(7)+','+point.lat.toFixed(7),geometryType:'esriGeometryPoint',inSR:'4326',spatialRel:'esriSpatialRelIntersects'}:{where:"KAEK='"+code+"'"};
 for(let stage of Object.keys(cadStages)){
  const url=CAD_BASE+stage+'_ON_gdb/FeatureServer/0/query?'+new URLSearchParams({...selector,outFields:'KAEK,AREA',outSR:'4326',returnGeometry:'true',f:'geojson'});
  const ctl=new AbortController(),timeout=setTimeout(()=>ctl.abort(),16000);
  try{
   const r=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal:ctl.signal,cache:'no-store',redirect:'error'});
   if(!r.ok)rejectParcel('offline');
   const body=await r.json(),key=point?baseCode(body?.features?.[0]?.properties?.KAEK):code;
   if(point&&body?.features?.length&&!key)rejectParcel('ambiguous');
   let result=decodeParcel(body,key,stage);
   if(result){
    if(point&&!containsPoint(result.geometry,point.lat,point.lng))rejectParcel('ambiguous');
    return result
   }
  }finally{clearTimeout(timeout)}
 }
 rejectParcel('missing')
}
let parcelGeneration=0,refreshQueued=false;
function findParcel(raw,force=false){
 const code=baseCode(raw);
 if(!code)return Promise.reject({reason:'invalid'});
 if(pendingParcels.has(code))return pendingParcels.get(code);
 if(!force&&parcels.has(code)&&Date.now()-parcels.get(code).at<3600000)return Promise.resolve(parcels.get(code));
 const gen=parcelGeneration;
 parcelIssues.delete(code);
 const task=requestParcel(code).then(p=>{if(gen===parcelGeneration)parcels.set(code,p);return p}).catch(e=>{
  if(gen===parcelGeneration){parcelIssues.set(code,e.reason||'offline');parcels.delete(code)}
  throw e
 }).finally(()=>{if(pendingParcels.get(code)===task)pendingParcels.delete(code)});
 pendingParcels.set(code,task);return task
}
function resetParcels(){parcelGeneration++;refreshQueued=false;parcels.clear();pendingParcels.clear();parcelIssues.clear();focusParcel=null}
function mappedPoint(p){
 let match=lookupFor(p);return match?{...p,lat:match.lat,lng:match.lng,approx:false}:p
}
function nearestTown({lat,lng}){
 let near,best=Infinity;
 for(let pl of places){
  if(pl[2]!=='GR'||pl[5]<=0)continue;
  const ds=(lat-pl[3])**2+((lng-pl[4])*.79)**2;
  if(ds<best){best=ds;near=pl}
 }
 return near?toPlace(near):null
}
const stageName=p=>T(...cadStages[p.stage]);
const parcelArea=p=>p.area?fmt(Math.round(p.area*100)/100)+' m²':'—';
const sourceBadge=()=>'<a href="https://www.ktimatologio.gr/maps" target="_blank" rel="noopener noreferrer" class="cadCredit">'+CADA_SOURCE+'</a>';
const officialLink=()=>'<a href="https://maps.ktimatologio.gr/?locale=el" rel="noopener noreferrer" target="_blank">'+T('Official map','Επίσημος χάρτης')+'</a>';
const disclosure=()=>T('The Cadastre’s ArcGIS service receives the 12-digit parcel code, your IP address and requests for aerial tiles. Names, documents and unit suffixes are never sent to the Cadastre.','Η υπηρεσία ArcGIS του Κτηματολογίου λαμβάνει το 12ψήφιο ΚΑΕΚ, την IP και αιτήματα για αεροφωτογραφίες. Δεν στέλνονται στο Κτηματολόγιο έγγραφα, ονόματα ή αριθμοί διηρημένων ιδιοκτησιών.');
const extentNote=()=>T('The outline covers the land parcel. Apartments can share it. For legal boundaries, check the cadastral diagram.','Το περίγραμμα αφορά το γεωτεμάχιο. Πολλά διαμερίσματα μπορεί να μοιράζονται το ίδιο. Για επίσημα όρια ελέγξτε το κτηματολογικό διάγραμμα.');
function warningFor(p,r){
 if(!p||!r)return '';
 let far=L.latLng(p.lat,p.lng).distanceTo([r.lat,r.lng])>(p.approx?35000:1000);
 return far?'<div class="warning">'+T('This parcel is far from the saved location. Verify the code and town.','Το γεωτεμάχιο απέχει από την αποθηκευμένη θέση. Ελέγξτε τον ΚΑΕΚ και την περιοχή.')+'</div>':''
}
let focusParcel=null,shapeOverlay,orthoLayer,orthoOn=true,tileFailed=false,busySync=false;
const cadIcon=()=>'<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="m6 5 13 3-3 12-13-3z"/><g fill="#fff"><rect x="4" y="3" width="4" height="4" rx="1"/><rect x="17" y="6" width="4" height="4" rx="1"/><rect x="14" y="18" width="4" height="4" rx="1"/><rect x="1" y="15" width="4" height="4" rx="1"/></g></svg>';
const cadBtn=()=>btn('cadastre',cadIcon()+'ΚΑΕΚ','filterBtn cardCad','title="'+T('Look up a parcel','Εντοπισμός γεωτεμαχίου')+'"');
function parcelLine(p){
 let r=lookupFor(p);
 if(!r)return '';
 return '<span class="parcelTag '+(r.stage==='LEITOURGOUN'?'':'prelim')+'">'+cadIcon()+stageName(r)+'</span>'
}
function cadDetails(p){
 if(p.cc!=='GR')return '';
 if(!p.kaek)return '<div class="cadBox">'+btn('edit',cadIcon()+T('Add ΚΑΕΚ to find boundaries','Προσθήκη ΚΑΕΚ για εντοπισμό ορίων'),'link')+'</div>';
 let code=propertyCode(p),r=lookupFor(p);
 if(!code)return '<div class="cadBox">'+cadMessage('invalid')+'</div>';
 return '<div class="cadBox">'+(r?
  '<div class="inline split">'+parcelLine(p)+'<b>'+parcelArea(r)+'</b></div>'+warningFor(p,r)+'<small>'+extentNote()+'</small>'+sourceBadge():
  '<small>'+esc(parcelIssues.has(code)?cadMessage(parcelIssues.get(code)):disclosure())+'</small>'+btn('fetch-record',cadIcon()+T('Find parcel','Εύρεση γεωτεμαχίου'),'link'))+'</div>'
}
function searchCad(raw=''){
 const ids=[...new Set(portfolio.records.map(propertyCode).filter(Boolean))];
 modal(T('Find a parcel','Εύρεση γεωτεμαχίου'),'<div class="docFields">'+
 field('ΚΑΕΚ',inp('parcelSearch',raw,'050095702001 / 0 / 2','inputmode="text" enterkeyhint="search"'))+
 '<small>'+T('Use the 12-digit parcel code or the full ΚΑΕΚ with unit numbers.','Δώστε τον 12ψήφιο κωδικό γεωτεμαχίου ή ολόκληρο τον ΚΑΕΚ με αριθμούς ιδιοκτησίας.')+'</small>'+
 btn('demo-cad',I('landmark',16)+T('Try the Greek Parliament plot','Δοκιμή με το γεωτεμάχιο της Βουλής'),'link')+
 '<div class="message">'+disclosure()+'</div>'+pickEntry()+
 (ids.length?'<div class="cadSync"><b>'+T('Family portfolio','Χαρτοφυλάκιο')+'</b><small id="syncProgress">'+syncStatus()+'</small><small>'+T('Matching all codes also refreshes them each time you open Oikos.','Η εύρεση όλων των ΚΑΕΚ ενεργοποιεί αυτόματη ανανέωση κάθε φορά που ανοίγετε το Oikos.')+'</small>'+btn('sync',I('refresh-cw',16)+T('Match all saved codes','Εύρεση όλων των ΚΑΕΚ'),'btn outline')+'</div>':'')+
 '<small>'+officialLink()+' · '+T('Boundaries are for reference.','Ενδεικτική απεικόνιση ορίων.')+'</small>'+error+'</div>',cancel()+btn('search-cad',cadIcon()+T('Show boundary','Προβολή ορίων'),'btn primary'));
 $('parcelSearch').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();runSearch()}};
 $('parcelSearch').focus()
}
function boundaryLine(){
 if(demo)return '';
 const records=portfolio.records.filter(propertyCode);
 if(!records.length||records.every(lookupFor))return '';
 const n=records.filter(lookupFor).length;
 return btn('cad-batch',cadIcon()+'<span>'+T('Boundaries','Όρια ΚΑΕΚ')+' · '+n+' / '+records.length+'</span>'+I(busySync?'refresh-cw':'chevron-right',17),'link boundaryAction')
}
function boundaryDialog(){
 const count=portfolio.records.filter(p=>propertyCode(p)&&!lookupFor(p)).length;
 const text=busySync?T('Looking up your parcels…','Αναζήτηση γεωτεμαχίων…'):!count?
    T('All available parcel boundaries are on your map.','Όλα τα διαθέσιμα όρια εμφανίζονται στον χάρτη σας.'):
    T('Match saved codes and refresh them when you open Oikos on this device.','Εύρεση ορίων και αυτόματη ανανέωση όταν ανοίγετε το Oikos εδώ.');
 modal(T('Parcel boundaries','Όρια γεωτεμαχίων'),'<div class="docFields"><b id="syncProgress">'+syncStatus()+'</b><p'+(busySync?' id="boundaryWaiting"':'')+'>'+text+'</p><small>'+disclosure()+'</small><small>'+extentNote()+'</small>'+error+'</div>',cancel()+(busySync||!count?'':btn('sync',T('Find boundaries','Εύρεση ορίων'),'btn primary')))
}
function refreshBoundaryLine(){
 if(lockedOut||tab!=='properties'||demo)return;
 if($('boundaryLine'))$('boundaryLine').innerHTML=boundaryLine();
 if($('homeAttention'))$('homeAttention').innerHTML=organizerHome()
}
function syncStatus(){
 const rows=portfolio.records.filter(propertyCode);
 return rows.filter(lookupFor).length+' / '+rows.length+' '+T('properties with ΚΑΕΚ located','ακίνητα με ΚΑΕΚ στον χάρτη')
}
async function runSearch(){
 const input=$('parcelSearch');if(!input||input.disabled)return;
 const raw=clean(input.value);
 if(!baseCode(raw))return warn(cadMessage('invalid'));
 input.disabled=true;const b=q('[data-a="search-cad"]');b.disabled=true;b.textContent=T('Searching…','Αναζήτηση…');$('error').textContent='';
 try{
  let data=await findParcel(raw,true);if(!input.isConnected)return;
  showParcel(data,raw)
 }catch(e){if(input.isConnected)warn(cadMessage(e.reason))}
 finally{if(input.isConnected){input.disabled=false;b.disabled=false;b.innerHTML=cadIcon()+T('Show boundary','Προβολή ορίων')}}
}
function savedMatches(code){return db.records.filter(x=>propertyCode(x)===code)}
function showParcel(data,raw=data.code){
 dismiss();clearFilter();expanded=false;tab='map';orthoOn=true;tileFailed=false;
 focusParcel={...data,raw};render(true)
}
function exitParcel(){focusParcel=null;expanded=false;chosen=null;render(true)}
function parcelSidebar(){
 const r=focusParcel,rows=savedMatches(r.code),near=nearestTown(r),date=new Date(r.at).toLocaleDateString(lang==='el'?'el-GR':'en-GB');
 fitPoints=[];
 $('side').innerHTML='<div class="parcelSide"><div class="inline split">'+btn('end-parcel',I('chevron-left',16)+T('All locations','Όλες οι περιοχές'),'back')+btn('cadastre',I('search',15)+T('Another ΚΑΕΚ','Άλλος ΚΑΕΚ'),'link')+'</div>'+
 '<h2>ΚΑΕΚ '+esc(r.code)+'</h2><div class="inline split"><span class="parcelTag '+(r.stage==='LEITOURGOUN'?'':'prelim')+'">'+cadIcon()+stageName(r)+'</span>'+ib('refresh-parcel','refresh-cw',T('Refresh','Ανανέωση'))+'</div>'+
 '<div class="cadGrid"><div><small>'+T('Parcel area','Εμβαδόν γεωτεμαχίου')+'</small><strong>'+parcelArea(r)+'</strong></div>'+(near?'<div><small>'+T('Near','Κοντά σε')+'</small><strong>'+esc(displayPlace(near))+'</strong></div>':'')+'</div>'+
 rows.map(p=>warningFor(p,r)).join('')+(r.stage==='LEITOURGOUN'?'':'<div class="warning">'+T('These boundaries can change before registration.','Τα όρια ενδέχεται να αλλάξουν πριν την οριστική καταχώριση.')+'</div>')+
 (rows.length?rows.map(propRow).join(''):'')+btn('add-parcel',I('plus',17)+(rows.length?T('Add another unit','Νέα ιδιοκτησία'):T('Add to portfolio','Προσθήκη στο χαρτοφυλάκιο')),'btn '+(rows.length?'outline':'primary'))+
 '<small>'+extentNote()+'</small><small>'+T('Retrieved ','Ανάκτηση ')+date+' · '+officialLink()+'</small>'+sourceBadge()+'</div>';
 redraw()
}
function cadMapUI(){
 $('mapui').innerHTML='<div class="topmap">'+btn('toggle-ortho',I('layers',17)+(orthoOn?T('Aerial · 2015–16','Αεροφωτογραφία · 2015–16'):T('Show aerial','Αεροφωτογραφία')),'filterBtn')+'</div>'+
 '<div class="maptools">'+ib('frame','locate-fixed',T('Fit parcel','Εστίαση στο γεωτεμάχιο'),'floating')+'<div class="zooms floating">'+ib('in','plus',T('Zoom in','Μεγέθυνση'))+ib('out','minus',T('Zoom out','Σμίκρυνση'))+'</div></div><div class="credit">'+sourceBadge()+'</div>'
}
function fitParcel(r){
 const h=map.getSize().y,small=map.getSize().x<600;
 map.fitBounds(r.bounds,{animate:false,paddingTopLeft:[small?28:70,Math.min(h*.26,90)],paddingBottomRight:[small?28:96,small?Math.min(h*.36,120):Math.min(h*.23,85)],maxZoom:21})
}
function paintParcels(){
 if(!shapeOverlay)shapeOverlay=L.layerGroup().addTo(map);
 shapeOverlay.clearLayers();
 const data=focusParcel?[focusParcel]:[...new Set(fitPoints.flatMap(g=>g.list.map(lookupFor)).filter(Boolean))];
 const z=map.getZoom(),draw=data.length&&(focusParcel||z>=12),withImage=draw&&orthoOn&&!tileFailed&&z>=10&&(!online||focusParcel);
 if(withImage&&!orthoLayer){
  const tiles=orthoLayer=L.tileLayer(ORTHO,{bounds:[[34.5,18.5],[42,30.25]],minZoom:10,maxZoom:22,maxNativeZoom:19,noWrap:true,updateWhenIdle:true,keepBuffer:0,referrerPolicy:'no-referrer',zIndex:12}).addTo(map);
  let failed=0;tiles.on('tileerror',()=>{if(tiles===orthoLayer&&++failed===4){tileFailed=true;orthoOn=false;redraw();mapUI();notice(T('Aerial tiles unavailable. The parcel outline is still visible.','Οι αεροφωτογραφίες δεν φορτώθηκαν. Το περίγραμμα παραμένει ορατό.'))}})
 }else if(!withImage&&orthoLayer){map.removeLayer(orthoLayer);orthoLayer=null}
 if(!focusParcel){
   const el=$('boundaryCredit');if(el){el.hidden=!draw;el.innerHTML=(withImage?'2015–16 · ':'')+sourceBadge()}
 }
 if(!draw)return;
 for(let r of data){
  let style={color:withImage?'#ffcd38':'#dc461e',weight:3.3,fillColor:withImage?'#ffcc39':'#fb6235',fillOpacity:withImage?.14:.18,opacity:1,fillRule:'evenodd',smoothFactor:0,dashArray:r.stage==='LEITOURGOUN'?null:'8 5'};
  L.geoJSON(r.geometry,{style:{...style,color:withImage?'#1a2636':'white',weight:6.5,opacity:.83,fill:false},interactive:false}).addTo(shapeOverlay);
  const zone=L.geoJSON(r.geometry,{style}).addTo(shapeOverlay);
  const rows=savedMatches(r.code);
  zone.on('click',()=>{if(!focusParcel)showParcel(r);else if(rows.length===1)details(rows[0]);else fitParcel(r)});
  if(!focusParcel&&z>=16)zone.bindTooltip('ΚΑΕΚ '+r.code,{sticky:true})
 }
}
function codeField(p){
 return '<div class="full cadField" id="cadField"><div class="inline"><div class="flex">'+field(T('ΚΑΕΚ · optional','ΚΑΕΚ · προαιρετικό'),inp('kaek',p.kaek||'',T('12 digits or more','12 ψηφία ή πλήρης ΚΑΕΚ')))+'</div>'+btn('form-find',cadIcon()+T('Locate','Εύρεση'),'btn outline')+'</div><div id="cadInfo" hidden><label class="inline"><input type="checkbox" id="autoCad" '+(p.autoParcel===true?'checked':'')+'>'+T('Match boundaries automatically','Αυτόματη εύρεση ορίων')+'</label><small>'+disclosure()+'</small><div id="cadResult" role="status"></div></div><details class="pickMore"><summary>'+T('Find without a ΚΑΕΚ','Εντοπισμός χωρίς ΚΑΕΚ')+'</summary>'+pickEntry()+'</details></div>'
}
function wireCadField(){
 const change=()=>{
  const yes=val('cc')==='GR',code=baseCode(val('kaek'));
  $('cadField').hidden=!yes;$('cadInfo').hidden=!yes||!val('kaek');
  $('cadResult').textContent='';q('[data-a="form-find"]').disabled=!code;
  const r=parcels.get(code);
  const pick=q('.pickMore',$('cadField'));if(pick)pick.hidden=!!val('kaek');
  if(r)formMatch(r,false)
 };
 $('cc').addEventListener('change',change);$('kaek').addEventListener('input',change);change()
}
function formMatch(r,fill){
 let town=nearestTown(r);
 if(fill&&town&&!val('town')){selectedTown=town;$('town').value=displayPlace(town);$('suggest').innerHTML=''}
 $('cadResult').innerHTML='<b>'+stageName(r)+' · '+parcelArea(r)+'</b>'+(town?' · '+T('Near ','Κοντά σε ')+esc(displayPlace(town)):'')+'<small>'+T('Parcel area only. Verify the town and unit.','Εμβαδόν γεωτεμαχίου. Ελέγξτε περιοχή και ιδιοκτησία.')+'</small>'+sourceBadge()
}
async function fetchForForm(){
 const input=$('kaek'),code=baseCode(input.value),output=$('cadResult');
 output.textContent=T('Searching…','Αναζήτηση…');
 try{const r=await findParcel(code);
  if(!input.isConnected||baseCode(input.value)!==code||val('cc')!=='GR')return;
  formMatch(r,true);return r
 }catch(e){if(output.isConnected&&baseCode(input.value)===code)output.textContent=cadMessage(e.reason)}
}
async function syncCodes(explicit=false){
 if(lockedOut)return;
 if(busySync){if(!explicit)refreshQueued=true;else warn(T('A refresh is in progress. Try again when it finishes.','Η ανανέωση βρίσκεται σε εξέλιξη. Δοκιμάστε ξανά μόλις ολοκληρωθεί.'));return}
 const progress=explicit?$('syncProgress'):null;
 const cancelled=()=>lockedOut||generation!==parcelGeneration||explicit&&(!progress?.isConnected||progress!==$('syncProgress'));
 const codes=[...new Set(portfolio.records.filter(p=>explicit||p.autoParcel===true).map(propertyCode).filter(Boolean))];
 if(!codes.length)return;
 const generation=parcelGeneration;busySync=true;refreshBoundaryLine();
 try{
  for(const code of codes){
   if(cancelled())return;
   if(!portfolio.records.some(p=>propertyCode(p)===code&&(explicit||p.autoParcel)))continue;
   try{await findParcel(code,explicit)}catch{}
   if($('syncProgress'))$('syncProgress').textContent=syncStatus();
   if(tab==='properties'&&$('boundaryLine'))$('boundaryLine').innerHTML=boundaryLine()
  }
  if(cancelled())return;
  if(explicit){
    const changed=structuredClone(portfolio);
    for(let p of changed.records)if(codes.includes(propertyCode(p)))p.autoParcel=true;
    if(!commit(changed,true,'sync'))return;
    if($('syncProgress'))dismiss();clearFilter();tab='map';expanded=false;render(true);notice(syncStatus())
  }else if(!demo&&!focusParcel){if(tab==='map'){side();frame()}else if(tab==='properties'&&$('rows'))$('rows').innerHTML=propertyList(visible())}
 }finally{
  busySync=false;refreshBoundaryLine();
  // Imports and restores may finish during a previous automatic refresh.
  // Re-read consent on the current portfolio. Cached codes will be reused.
  if(refreshQueued){refreshQueued=false;if(!lockedOut)await syncCodes()}
  if(!lockedOut&&$('boundaryWaiting')?.isConnected)boundaryDialog()
 }
}
async function cadAction(a,b){
 switch(a){
  case 'cadastre':searchCad();break;
  case 'pick-parcel':parcelPicker();break;
  case 'demo-cad':$('parcelSearch').value='050095702001';await runSearch();break;
  case 'search-cad':await runSearch();break;
  case 'end-parcel':exitParcel();break;
  case 'form-find':await fetchForForm();break;
  case 'sync':{
   const previous=b.innerHTML;
   b.disabled=true;b.textContent=T('Matching…','Εντοπισμός…');
   try{await syncCodes(true)}finally{if(b.isConnected){b.innerHTML=previous;b.disabled=false}}
   break
  }
  case 'fetch-record':{
   const p=db.records.find(x=>x.id===viewId);if(!p)break;
   b.disabled=true;
   try{const r=await findParcel(p.kaek,true);if(b.isConnected)showParcel(r,p.kaek)}
   catch(e){if(b.isConnected)details(p)}break
  }
  case 'refresh-parcel':{
   const cur=focusParcel;b.disabled=true;
   try{const r=await findParcel(cur.code,true);if(focusParcel===cur)showParcel(r,cur.raw)}
   catch(e){if(focusParcel===cur){exitParcel();notice(cadMessage(e.reason))}}break
  }
  case 'toggle-ortho':orthoOn=!orthoOn;tileFailed=false;redraw();mapUI();break;
  case 'add-parcel':{
    const r=focusParcel;await placeLoad;if(!r||r!==focusParcel)break;
    review=null;const town=nearestTown(r);
    pform({...town,cc:'GR',type:r.raw.includes('/')?'other':'plot',kaek:r.raw,autoParcel:true});break
  }
 }
}
