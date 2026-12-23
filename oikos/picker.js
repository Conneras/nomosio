'use strict';
function pickEntry(){
 return '<div class="pickEntry">'+btn('pick-parcel',I('crosshair',17)+T('No ΚΑΕΚ? Find on map','Χωρίς ΚΑΕΚ; Βρείτε το στον χάρτη'),'link')+'<small>'+T('Opening the map requests aerial tiles from the Cadastre’s ArcGIS service. Checking a point sends its coordinates.','Ο χάρτης ζητά αεροφωτογραφίες από το ArcGIS του Κτηματολογίου. Ο έλεγχος στέλνει τις συντεταγμένες του σημείου.')+'</small></div>'
}
async function parcelPicker(){
 const origin=$('kaek')||$('parcelSearch');
 if(!origin||$('picker'))return;
 const isForm=origin.id==='kaek';
 await placeLoad;
 if(!origin.isConnected||$('picker'))return;
 const supplied=isForm&&greekPoint(num(val('lat')),num(val('lng')));
 const town=isForm&&(selectedTown||(matchTown(val('town'),'GR')&&toPlace(matchTown(val('town'),'GR'))));
 const first=portfolio.records.find(p=>p.cc==='GR'&&greekPoint(p.lat,p.lng));
 const initial=supplied?{lat:num(val('lat')),lng:num(val('lng'))}:town||(first&&mappedPoint(first));
 const d=document.createElement('dialog');
 d.id='picker';d.className='wide';d.setAttribute('aria-labelledby','pickTitle');
 const label=T('Find a land parcel','Εντοπισμός γεωτεμαχίου');
 const search=T('Town, island or coordinates','Πόλη, νησί ή συντεταγμένες');
 const check=T('Check this point','Έλεγχος σημείου');
 const prompt=T('Tap the land or move the map until the crosshair is inside it.','Πατήστε μέσα στο γεωτεμάχιο ή μετακινήστε εκεί το στόχαστρο.');
 const accept=isForm?T('Use this ΚΑΕΚ','Χρήση ΚΑΕΚ'):T('Open parcel','Άνοιγμα');
 d.innerHTML='<div class="modalhead"><h2 id="pickTitle">'+label+'</h2><button class="icon" aria-label="'+T('Close map','Κλείσιμο χάρτη')+'" id="pickClose">'+I('x')+'</button></div>'+
 '<div class="pickBody"><div class="pinSearch"><div class="search">'+I('search')+'<input autocomplete="off" type="search" id="pickQuery" placeholder="'+search+'" aria-label="'+search+'"></div><div id="pinResults"></div></div>'+
 '<div class="pinWrap"><div id="pinMap" aria-label="'+label+'"></div><div class="sight">'+I('crosshair',30)+'</div><div class="pinCoords"></div><div class="pinZoom"><button class="icon" id="pinPlus" aria-label="'+T('Zoom in','Μεγέθυνση')+'">'+I('plus')+'</button><button class="icon" id="pinMinus" aria-label="'+T('Zoom out','Σμίκρυνση')+'">'+I('minus')+'</button></div></div>'+
 '<div class="pinNote">2015–16 · '+sourceBadge()+'</div><div id="pickInfo" aria-live="polite"></div></div>'+
 '<div class="foot"><button class="btn" id="pinCancel">'+T('Cancel','Άκυρο')+'</button><button class="btn primary" id="pinConfirm">'+check+'</button></div>';
 document.body.appendChild(d);d.showModal();
 const info=$('pickInfo'),button=$('pinConfirm'),input=$('pickQuery'),suggest=$('pinResults');
 const pm=L.map('pinMap',{maxBounds:[[34,18],[42.5,30.5]],maxBoundsViscosity:1,zoomControl:false,attributionControl:false,maxZoom:21,minZoom:9,zoomAnimation:false,fadeAnimation:false});
 let mark,option,coords,ticket=0,fail=0;
 const name=town&&displayPlace(town);
 if(name)input.value=name;
 pm.setView(initial?[initial.lat,initial.lng]:[37.9753,23.73695],!initial||supplied||!initial.approx?17:14);
 const tiles=L.tileLayer(ORTHO,{maxNativeZoom:19,maxZoom:21,noWrap:true,updateWhenIdle:true,keepBuffer:0,referrerPolicy:'no-referrer'}).addTo(pm);
 function refresh(){
  q('.sight',d).hidden=false;ticket++;if(mark)pm.removeLayer(mark);mark=option=null;
  const p=pm.getCenter();coords={lat:p.lat,lng:p.lng};
  q('.pinCoords',d).textContent=p.lat.toFixed(6)+', '+p.lng.toFixed(6);
  button.textContent=check;button.disabled=pm.getZoom()<15;
  info.textContent=button.disabled?T('Zoom in to check a single parcel.','Κάντε μεγέθυνση για έλεγχο γεωτεμαχίου.'):prompt
 }
 pm.on('moveend',refresh);
 pm.on('click',e=>{suggest.innerHTML='';input.blur();pm.panTo(e.latlng,{animate:false});refresh()});
 $('pinPlus').onclick=()=>pm.zoomIn();
 $('pinMinus').onclick=()=>pm.zoomOut();
 tiles.on('tileerror',()=>{if(++fail===4)info.textContent=T('Some aerial tiles are unavailable. Check your connection.','Λείπουν αεροφωτογραφίες. Ελέγξτε τη σύνδεση.')});
 refresh();
 if(!initial)info.textContent=T('Example near the Greek Parliament. Search your town or paste latitude, longitude.','Παράδειγμα κοντά στη Βουλή. Αναζητήστε περιοχή ή επικολλήστε πλάτος και μήκος.');
 function go(p){
  input.value=p.place?displayPlace(p):p.lat+', '+p.lng;
  suggest.innerHTML='';input.blur();pm.setView([p.lat,p.lng],p.place?15:18,{animate:false});refresh()
 }
 input.oninput=()=>{
  const t=input.value.trim();refresh();suggest.replaceChildren();if(!t)return;
  button.disabled=true;info.textContent=T('Choose a suggestion to move the map.','Επιλέξτε από τη λίστα για μετακίνηση στον χάρτη.');
  const pair=t.match(/^(\d{2}(?:\.\d+)?)\s*[,;\s]\s*(\d{2}(?:\.\d+)?)$/);
  let rows=pair&&greekPoint(+pair[1],+pair[2])?[{lat:+pair[1],lng:+pair[2]}]:townOptions(t,'GR').map(toPlace);
  for(const p of rows){
   const b=document.createElement('button');b.className='option';
   b.textContent=(p.place?displayPlace(p)+' · ':'')+p.lat+', '+p.lng;
   b.onclick=()=>go(p);suggest.append(b)
  }
  if(!rows.length)suggest.textContent=T('Try another town or use 37.9753, 23.73695','Δοκιμάστε άλλη περιοχή ή μορφή 37.9753, 23.73695')
 };
 input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();q('button',suggest)?.click()}};
 input.onfocus=()=>input.select();
 d.onclick=e=>{if(!e.target.closest('.pinSearch'))suggest.innerHTML=''};
 const close=()=>{ticket++;pm.remove();d.close();d.remove()};
 d.oncancel=e=>{e.preventDefault();close()};
 $('pinCancel').onclick=$('pickClose').onclick=close;
 button.onclick=async()=>{
  if(option){
   const r=option;close();
   if(!origin.isConnected)return;
   parcels.set(r.code,r);parcelIssues.delete(r.code);
   if(isForm){
    origin.value=r.code;origin.dispatchEvent(new Event('input',{bubbles:true}));
    formMatch(r,true);$('cadResult').scrollIntoView({block:'nearest'});
   }else showParcel(r);
   return
  }
  const n=++ticket;
  button.disabled=true;button.textContent=T('Checking…','Έλεγχος…');info.textContent='';
  try{
   const r=await requestParcel('',coords);
   if(n!==ticket)return;
   // Frame the entire parcel. The dot stays at the queried point even on a concave lot.
   pm.off('moveend',refresh);
   try{pm.fitBounds(r.bounds,{animate:false,paddingTopLeft:[20,20],paddingBottomRight:[50,36],maxZoom:20})}
   finally{pm.on('moveend',refresh)}
   option=r;mark=L.layerGroup().addTo(pm);q('.sight',d).hidden=true;
   const style={weight:3,color:'#ffdb44',fillColor:'#f6c338',fillOpacity:.2,smoothFactor:0};
   L.geoJSON(r.geometry,{style:{...style,weight:6,color:'#192331',fill:false,opacity:.8},interactive:false}).addTo(mark);
   L.geoJSON(r.geometry,{style,interactive:false}).addTo(mark);
   L.circleMarker([coords.lat,coords.lng],{radius:5,weight:2.5,color:'#fff',fillColor:'#19364f',fillOpacity:1,interactive:false}).addTo(mark);
   info.innerHTML='<b>ΚΑΕΚ '+esc(r.code)+' · '+parcelArea(r)+'</b><small>'+stageName(r)+' · '+T('Verify the outline with your documents. This identifies land only.','Ελέγξτε το περίγραμμα με τα έγγραφά σας. Αφορά μόνο το γεωτεμάχιο.')+'</small>';
   button.textContent=accept
  }catch(e){
   if(n!==ticket)return;
   info.textContent=cadMessage(e.reason||'offline');button.textContent=check
  }finally{if(n===ticket)button.disabled=false}
 }
}
