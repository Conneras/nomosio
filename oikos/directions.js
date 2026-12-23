'use strict';
// These actions only read the selected record and any already loaded parcel.
// No lookup, permission request or provider handoff on opening either dialog.
const routeTitle=()=>T('Take me there','Πήγαινέ με εκεί');
const routeId=p=>p?'data-id="'+esc(p.id)+'"':'';
function routeDetail(p){
 return btn('route-go',I('navigation',18)+routeTitle(),'btn outline routeEntry',routeId(p))
}
function routePoint(p){
 const r=lookupFor(p);
 if(!Number.isFinite(p.lat)||!Number.isFinite(p.lng)||!coords(p.lat,p.lng)||(p.lat===0&&p.lng===0)||
  (p.cc==='GR'&&!greekPoint(p.lat,p.lng)))return {error:'invalid'};
 if(r){
  // Recheck the geometry, including interior rings. Never route to a bounding-box centre.
  try{
   if(r.code!==propertyCode(p)||!Object.hasOwn(cadStages,r.stage))return {error:'conflict'};
   const point=readShape(r.geometry);
   if(warningFor(p,point)||!containsPoint(r.geometry,point.lat,point.lng))return {error:'conflict'};
   if(p.approx===false){
    if(!containsPoint(r.geometry,p.lat,p.lng))return {error:'conflict'}
   }else return {lat:point.lat,lng:point.lng,parcel:r}
  }catch{return {error:'conflict'}}
 }
 return p.approx===false?{lat:p.lat,lng:p.lng}:{error:'town'}
}
function routeExternal(url,text,icon){
 return '<a class="btn outline" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">'+
  I(icon,19)+'<span>'+esc(text)+'</span><span class="routeArrow" aria-hidden="true">↗</span></a>'
}
function routeDirections(p){
 const point=routePoint(p);
 let html='<div class="routePlace"><b>'+esc(label(p))+'</b><span>'+esc(displayPlace(p))+'</span></div>';
 if(point.error){
  const town=point.error==='town';
  const reason=town?T('Only the town is known. Add a precise pin or find the parcel before getting directions.','Ξέρουμε μόνο την περιοχή. Για οδηγίες, ορίστε ακριβή θέση ή βρείτε το γεωτεμάχιο.'):
   point.error==='conflict'?T('The parcel and saved location could not be matched. Check the pin and ΚΑΕΚ.','Η θέση δεν συμφωνεί με το γεωτεμάχιο. Ελέγξτε το σημείο και τον ΚΑΕΚ.'):
   T('Check the saved coordinates first.','Ελέγξτε πρώτα τις συντεταγμένες.');
  html+='<div class="warning">'+reason+'</div>';
  if(town&&propertyCode(p))html+='<small>'+esc(disclosure())+'</small>'+btn('fetch-record',cadIcon()+T('Find parcel','Εύρεση γεωτεμαχίου'),'btn outline');
  html+=btn('edit',I('pencil',18)+T('Edit location','Αλλαγή θέσης'),'btn primary');
  if(point.error!=='invalid')html+=btn('focus',I('map-pin',18)+T('Check on map','Έλεγχος στον χάρτη'),'btn outline');
  return html
 }
 const pin=point.lat.toFixed(7)+', '+point.lng.toFixed(7);
 const destination=encodeURIComponent(pin.replace(' ',''));
 html+='<div class="routePin"><b>'+(point.parcel?T('Approximate point inside the parcel','Ενδεικτικό σημείο στο γεωτεμάχιο'):T('Saved coordinates','Αποθηκευμένες συντεταγμένες'))+
  '</b><span dir="ltr">'+pin+'</span></div>';
 if(point.parcel)html+='<div class="warning"><b>'+esc(stageName(point.parcel))+'</b><br>'+
  T('The entrance and road access may be elsewhere. Check before leaving.','Η είσοδος και ο δρόμος πρόσβασης μπορεί να βρίσκονται αλλού. Ελέγξτε πριν ξεκινήσετε.')+'</div>'+sourceBadge();
 html+=btn('focus',I('map-pin',18)+T('Check on map','Έλεγχος στον χάρτη'),'link')+
  '<div>'+T('If the pin is right, choose a map. Oikos sends only the destination coordinates to that provider.','Αν η θέση είναι σωστή, επιλέξτε χάρτη. Το Oikos στέλνει στην εφαρμογή μόνο τις συντεταγμένες προορισμού.')+'</div>'+
  routeExternal('https://www.google.com/maps/dir/?api=1&destination='+destination,'Google Maps','navigation')+
  routeExternal('https://maps.apple.com/directions?destination='+destination,'Apple Maps','navigation');
 return html
}
function routeAction(a,b){
 const id=b.dataset.id,p=id?getProperty(id):null;
 if(id&&!p)return;
 if(!p)return;
 if(p)viewId=p.id;
 const back=p?btn('detail',I('chevron-left',18)+T('Back to property','Πίσω στο ακίνητο'),'btn outline',routeId(p)):'';
 if(a==='route-go')modal(routeTitle(),routeDirections(p),back,'routeDialog');
}
