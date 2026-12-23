'use strict';
// Local comparison with Acre's national ΜΑΜΑ extract. No property data in network requests.
// Optional local comparison settings never affect saved financial amounts.
const acreMarket=(()=>{
 const kinds=['apt','house','plot','shop'];
 const eligible=p=>p&&p.cc==='GR'&&kinds.includes(p.type)&&Number.isFinite(p.area)&&p.area>0;
 const inView=()=>db.records.filter(p=>eligible(p)&&(!wealthOwner||p.rights.some(r=>r.person===wealthOwner)));
 const caption=()=>T('Compare prices','Σύγκριση τιμών');
 const icon=()=>I('chart-no-axes-column',19);
 const idAttr=p=>'data-id="'+esc(p.id)+'"';
 const detail=p=>eligible(p)?btn('acre-detail',icon()+caption()+' · Acre','btn outline acreDetail',idAttr(p)):'';
 function home(){
  const rows=inView();
  if(!rows.length)return '';
  return btn('acre-home',icon()+'<span class="flex"><b>'+caption()+' · Acre</b><small>'+
   T('See declared transfers for similar properties in Greece.','Δείτε τιμές μεταβίβασης για παρόμοια ακίνητα στην Ελλάδα.')+'</small></span>'+I('chevron-right'),'acreHome');
 }
 let registry,loading;
 function load(){
  if(!loading)loading=fetch('map/acre-transfers.json?v=9',{credentials:'omit',referrerPolicy:'no-referrer'}).then(async response=>{
   if(!response.ok)throw Error('registry');
   const data=await response.json();
   if(data.version!==1||!data.adjustment?.models||data.kinds.join()!==kinds.join()||data.districts.length!==data.groups.length||
     data.groups.reduce((n,g)=>n+g.reduce((s,a)=>s+a.length,0),0)!==data.count||!data.count)throw Error('registry');
   registry=data;
   return data;
  }).catch(err=>{loading=null;throw err});
  return loading;
 }
 // Same matched(), quant() and minimum evidence rule as Acre lib/evidence.ts.
 // Data grouped by district & kind during export. Rows = [area, built, floor, EUR, YYYYMM].
 function compare(rows,area,built=null,floor=null){
  const months=new Set(),units=[];
  for(const [a,b,f,amount,month] of rows){
   if(!(a>=area*.8&&a<=area*1.2&&a>0&&amount>0&&Number.isFinite(amount)))continue;
   if(built!==null&&(b===null||Math.abs(b-built)>15))continue;
   if(floor!==null&&(f===null||Math.min(1,f)!==Math.min(1,floor)||Math.abs(f-floor)>2))continue;
   units.push(amount/a);months.add(month);
  }
  const n=units.length,dates=Array.from(months).sort();
  const stats={n,months:months.size,from:dates[0],to:dates.at(-1)};
  if(n<5||months.size<3)return stats;
  units.sort((a,b)=>a-b);
  function quant(p){
   const at=(n-1)*p,i=Math.floor(at);
   return units[i]+((units[i+1]??units[i])-units[i])*(at-i);
  }
  const q1=quant(.25),mid=quant(.5),q3=quant(.75);
  return {...stats,q1,mid,q3,wide:(q3-q1)/mid>.5};
 }
 // Never borrow a price from a different district. The local ±20% sample
 // must qualify on its own. Older and larger district samples reduce noise.
 function adjusted(rows,area,built=null,floor=null,model=registry?.adjustment){
  const nearby=compare(rows,area);
  if(!nearby.mid||!model||!(area>0))return nearby;
  const [A,B,F,Y]=model.models[(built===null?0:1)+(floor===null?0:2)];
  const end=Math.floor(model.through/100);
  const offset=(x,y,z,year)=>(A[Math.min(140,Math.max(20,Math.floor(x/10)*10))]||0)+
    (B[y==null?null:Math.max(1955,Math.min(2020,Math.floor(y/5)*5))]||0)+(F[z===null?null:Math.min(6,z)]||0)+(Y[Math.min(year,end)]||0);
  const reference=offset(area,built,floor,end),near=[],all=[];
  for(const [x,y,z,value,t] of rows){
   if(!(x>0&&Number.isFinite(value)&&value>0))continue;
   const rate=value/x*Math.exp(reference-offset(x,y,z,Math.floor(t/100)));
   all.push(rate);
   if(x>=.8*area&&x<=1.2*area)near.push(rate)
  }
  for(const a of [near,all])a.sort((x,y)=>x-y);
  const quant=(a,p)=>{
   const j=(a.length-1)*p,i=Math.floor(j);
   return a[i]+((a[i+1]??a[i])-a[i])*(j-i)
  };
  const blend=p=>quant(near,p)**.4*quant(all,p)**.6;
  const q1=blend(.25),mid=blend(.5),q3=blend(.75);
  return {...nearby,adjusted:true,total:all.length,q1,mid,q3,wide:(q3-q1)/mid>.5}
 }
 // An address only auto-selects a registry district on an exact, place-scoped alias.
 // Match the district name too so a re-indexed extract cannot silently shift districts.
 const aliases=[
  ['Athens|Αθήνα|Αθηναίων','ΑΘΗΝΑΙΩΝ',[
   ['ΚΟΛΩΝΑΚΙΟΥ','Kolonaki|Κολωνάκι'],['ΚΟΥΚΑΚΙΟΥ','Koukaki|Κουκάκι'],
   ['ΠΑΓΚΡΑΤΙΟΥ','Pangrati|Pagrati|Παγκράτι'],['ΚΥΨΕΛΗΣ','Kipseli|Kypseli|Κυψέλη'],
   ['ΝΕΟΥ ΚΟΣΜΟΥ','Neos Kosmos|Νέος Κόσμος'],['ΕΞΑΡΧΕΙΩΝ','Exarchia|Εξάρχεια'],
   ['ΘΗΣΕΙΟΥ','Thiseio|Θησείο'],['ΠΕΤΡΑΛΩΝΩΝ','Petralona|Πετράλωνα']]],
  ['Santorini|Σαντορίνη|Θήρα|Thira','ΘΗΡΑΣ',[
   ['ΒΟΘΩΝΟΣ','Vothonas|Βόθωνας'],['ΒΟΥΡΒΟΥΛΟΥ','Vourvoulos|Βουρβούλος'],
   ['ΕΜΠΟΡΕΙΟΥ','Emporio|Εμπορείο|Εμπορειό'],['ΕΠΙΣΚΟΠΗΣ ΓΩΝΙΑΣ - ΚΑΜΑΡΙΟΥ','Kamari|Καμάρι'],
   ['ΗΜΕΡΟΒΙΓΛΙΟΥ','Imerovigli|Ημεροβίγλι'],['ΚΑΡΤΕΡΑΔΟΥ','Karterados|Καρτεράδος'],
   ['ΜΕΣΑΡΙΑΣ','Mesaria|Messaria|Μεσαριά|Μεσσαριά'],['ΠΥΡΓΟΥ ΚΑΛΛΙΣΤΗΣ','Pyrgos|Pirgos|Πύργος|Πύργος Καλλίστης'],
   ['ΘΗΡΑΣ (ΦΗΡΩΝ)','Fira|Φηρά'],['ΜΕΣΑΡΙΑΣ - ΜΟΝΟΛΙΘΟΥ','Monolithos|Μονόλιθος'],
   ['ΑΚΡΩΤΗΡΙΟΥ','Akrotiri|Ακρωτήρι'],['ΕΞΩ ΓΩΝΙΑΣ','Exo Gonia|Έξω Γωνιά']]],
  ['Santorini|Σαντορίνη|Θήρα|Thira','ΟΙΑΣ',[['ΟΙΑΣ','Oia|Ia|Οία'],['ΦΟΙΝΙΚΙΑΣ','Finikia|Φοινικιά']]],
  ['Athens|Αθήνα|Αθηναίων','ΚΗΦΙΣΙΑΣ',[['ΚΗΦΙΣΙΑΣ','Kifisia|Kifissia|Κηφισιά']]],
  ['Thessaloniki|Θεσσαλονίκη','ΚΑΛΑΜΑΡΙΑΣ',[['ΚΑΛΑΜΑΡΙΑΣ','Kalamaria|Καλαμαριά']]]
 ];
 const keys=s=>s.split('|').map(norm);
 let searchCache;
 function searchIndex(){
  if(searchCache)return searchCache;
  const items=registry.districts.map(([region,town,name],i)=>{
   const labels=[name,town,region].filter((v,j,arr)=>!arr.slice(0,j).some(w=>w.includes(v)));
   const aka=aliases.filter(a=>a[1]===town);
   const more=aka.flatMap(([places,,pairs])=>[...keys(places),...pairs
    .filter(([suffix])=>name===suffix||name===town+' - '+suffix).flatMap(([,a])=>keys(a))]);
   return {id:i,label:labels.join(' · '),text:norm([name,town,region,...more].join(' ')),town,name};
  });
  // Reuse Oikos town aliases for exact Greek place names, including English input.
  if(typeof quick!=='undefined'){
   const names=new Map();
   for(const {a,keys} of quick)if(a[2]==='GR')for(const k of keys)if(k)names.set(k,keys.join(' '));
   for(const item of items)item.text+=' '+(names.get(norm(item.town))||'');
  }
  searchCache=items;
  return items;
 }
 function exact(p){
  if(p.market?.district){
   const key=JSON.stringify(p.market.district);
   const id=registry.districts.findIndex(d=>JSON.stringify(d)===key);
   if(id>=0)return searchIndex()[id]
  }
  const places=[norm(p.place),norm(p.el)],address=norm(p.address);
  if(!address)return;
  for(const [where,town,pairs] of aliases){
   if(!keys(where).some(k=>places.includes(k)))continue;
   for(const [suffix,aka] of pairs)if(keys(aka).includes(address)){
    const hits=searchIndex().filter(d=>d.town===town&&(d.name===suffix||d.name===town+' - '+suffix));
    if(hits.length===1)return hits[0];
   }
  }
 }
 const title=()=>caption()+' · Acre';
 const info=p=>'<div class="acreTitle"><b>'+assetTitle(p)+'</b><small>'+esc(typeName(p.type))+' · '+assetSubtitle(p)+'</small></div>';
 const back=(a,t,p)=>btn(a,I('chevron-left',16)+t,'btn outline',p?idAttr(p):'');
 const date=s=>new Date(s+'T12:00:00').toLocaleDateString(lang==='el'?'el-GR':'en-GB');
 function source(){
  return '<details class="acreSource"><summary>'+T('Source & calculation','Πηγή και υπολογισμός')+'</summary><p>'+
   T('Acre uses declared transfer amounts, excluding listing prices. It groups full-ownership transfers by district, type and area (±20%). Similar plot records are counted once.',
   'Το Acre συγκρίνει δηλωμένα τιμήματα μεταβίβασης πλήρους κυριότητας, χωρίς τιμές αγγελιών. Ίδια περιοχή και κατηγορία, εμβαδόν ±20%. Παρόμοιες εγγραφές οικοπέδων μετρούν μία φορά.')+'</p><p>'+
   T('Apartments use a blend of adjusted prices per m² from similar sizes (40%) and the wider district (60%). Adjustments for size, year of sale and any known floor or construction year were learned from 2024–25 sales. Other property types use similar sizes only.',
    'Στα διαμερίσματα συνδυάζουμε τιμές ανά τ.μ. από παρόμοια εμβαδά (40%) και από όλη την ίδια περιοχή (60%). Οι προσαρμογές για εμβαδόν, έτος πώλησης, όροφο και έτος κατασκευής βασίζονται σε στοιχεία του 2024–25. Στα άλλα ακίνητα μετρούν μόνο παρόμοια εμβαδά.')+'</p><p>'+
   T('The range uses the 25th and 75th percentiles for the entire property. It cannot account for condition, views, building rights or later price changes.',
    'Το εύρος βασίζεται στο 25ο και το 75ο εκατοστημόριο για ολόκληρο το ακίνητο. Δεν λαμβάνει υπόψη κατάσταση, θέα, δυνατότητα δόμησης ή μετέπειτα μεταβολές τιμών.')+'</p><p>'+
   (registry.upstream.revision==='1289dbcb4fe6c358d2499974e61f7e2d3b1d9703'&&registry.adjustment?T(
   'Against 8,146 apartment sales in 2026, the adjusted median from earlier transfers had a median absolute error of 30.8% with area and district alone and 27.4% using year and floor where available. Individual errors can be higher.',
   'Σε 8.146 πωλήσεις διαμερισμάτων του 2026, η διάμεση απόλυτη απόκλιση της κεντρικής τιμής ήταν 30,8% μόνο με περιοχή και εμβαδόν και 27,4% με έτος και όροφο όπου υπήρχαν. Σε ένα συγκεκριμένο ακίνητο μπορεί να είναι μεγαλύτερη.')+'</p><p>':'')+
   T('Filtered by Acre and grouped by Oikos.','Επιλογή από το Acre και ομαδοποίηση από το Oikos.')+' '+date(registry.minDate)+' – '+date(registry.maxDate)+' · '+
   '<a href="https://webapps.gsis.gr/dsae2/trxregistry/faces/pages/mainmenu/edit.xhtml" target="_blank" rel="noopener noreferrer">'+T('Greek Ministry of Finance · GSIS ΜΑΜΑ','Υπουργείο Εθνικής Οικονομίας και Οικονομικών · ΜΑΜΑ')+'</a> · '+
   '<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a></p></details>';
 }
 function selectProperty(){
  const rows=inView();
  if(rows.length===1)return open(rows[0],false);
  modal(title(),'<p>'+T('Choose a property with a known area in Greece.','Επιλέξτε ακίνητο στην Ελλάδα με γνωστό εμβαδόν.')+'</p>'+
   rows.map(p=>btn('acre-pick',info(p)+I('chevron-right',17),'acreOption',idAttr(p))).join(''),'','acreDialog');
 }
 function selectDistrict(p,fromDetail){
  const items=searchIndex(),place=norm(p.el||p.place),placeEN=norm(p.place);
  const own=items.filter(d=>[place,placeEN].some(s=>s&&d.text.includes(s)));
  const footer=fromDetail?back('detail',T('Property','Ακίνητο'),p):back('acre-list',T('Properties','Ακίνητα'));
  modal(title(),info(p)+'<label class="acreField">'+T('Choose the registry district','Επιλέξτε περιοχή μητρώου')+
    '<input type="search" autocomplete="off" id="acreSearch" placeholder="'+T('Search by district or municipality','Αναζήτηση περιοχής ή δήμου')+'"></label>'+
    '<div id="acreAreas"></div>'+source(),footer,'acreDialog');
  let limit=15;
  function refresh(){
   const query=norm($('acreSearch').value);
   const results=query?items.filter(d=>query.split(' ').every(s=>d.text.includes(s))):own;
   $('acreAreas').innerHTML=results.slice(0,limit).map(d=>btn('acre-district',esc(d.label)+I('chevron-right',17),'acreOption',
    idAttr(p)+' data-index="'+d.id+'" data-origin="'+(fromDetail?'detail':'list')+'"')).join('')+
    (results.length>limit?btn('acre-more',T('Show more','Περισσότερες περιοχές'),'btn outline'):'')+
    (!results.length?'<p>'+T('Try the first few Greek letters of the district. If it is missing, there are no comparable transfers here.',
     'Δοκιμάστε τα πρώτα γράμματα της περιοχής. Αν δεν υπάρχει στο μητρώο, δεν έχουμε συγκρίσιμες μεταβιβάσεις.')+'</p>':'');
   const more=$('acreAreas').querySelector('[data-a="acre-more"]');
   if(more)more.onclick=()=>{limit+=30;refresh()};
  }
  $('acreSearch').oninput=()=>{limit=15;refresh()};
  refresh();
 }
 const month=m=>String(m).slice(-2)+'/'+String(m).slice(0,4);
 function outcome(p,d,built,floor){
  const rows=registry.groups[d.id][kinds.indexOf(p.type)];
  const s=p.type==='apt'?adjusted(rows,p.area,built,floor):compare(rows,p.area,built,floor);
  const old=Date.now()-Date.parse(registry.maxDate)>180*86400000||s.to&&Date.now()-Date.UTC(Math.floor(s.to/100),s.to%100,0)>365*86400000;
  const limited=old||s.wide||s.n<8||p.type!=='apt'||built===null||floor===null;
  const range=()=>{
   const step=s.mid*p.area>=20000?1000:100;
   const lo=Math.floor(s.q1*p.area/step)*step,hi=Math.ceil(s.q3*p.area/step)*step;
   return '<span>'+euro(lo)+'</span> – <span>'+euro(hi)+'</span>';
  };
  const quality=!s.mid?T('Too few comparisons','Ανεπαρκή στοιχεία'):old?T('Older data · Low confidence','Παλαιά στοιχεία · Χαμηλή αξιοπιστία'):
   s.wide?T('Wide spread · Low confidence','Μεγάλη απόκλιση · Χαμηλή αξιοπιστία'):
   limited?T('Limited confidence','Περιορισμένη αξιοπιστία'):T('Moderate confidence','Μέτρια αξιοπιστία');
  const note=s.adjusted?T('Indicative range for the whole apartment. Condition and view can change the price substantially.','Ενδεικτικό εύρος για όλο το διαμέρισμα. Η κατάσταση και η θέα μπορεί να αλλάξουν σημαντικά την τιμή.'):s.mid?T('Middle 50% of historical prices for the whole property. This is not an appraisal.','Μεσαίο 50% παλαιότερων τιμών για ολόκληρο το ακίνητο. Δεν αποτελεί εκτίμηση αξίας.'):
   T('No estimate. At least 5 similar transfers across 3 distinct months are needed.','Δεν δίνεται εκτίμηση. Χρειάζονται τουλάχιστον 5 παρόμοιες μεταβιβάσεις σε 3 διαφορετικούς μήνες.');
  return '<section class="acreResult"><b>'+quality+'</b>'+
   (s.mid?'<strong>'+range()+'</strong>':'')+'<p>'+note+'</p>'+
   '<div>'+T('Comparable transfers','Συγκρίσιμες μεταβιβάσεις')+' · <b>'+s.n+'</b>'+
   (s.n?' · '+month(s.from)+(s.from===s.to?'':' – '+month(s.to)):'')+'</div>'+
   (s.mid&&!s.wide?'<div>'+(s.adjusted?T('Adjusted median per m²','Προσαρμοσμένη διάμεση τιμή ανά τ.μ.'):T('Median per m²','Διάμεση τιμή ανά τ.μ.'))+' · '+euro(Math.round(s.mid))+'</div>':'')+
   (s.adjusted?'<div>'+T('District total','Σύνολο περιοχής')+' · '+fmt(s.total)+'</div>':'')+
   '</section>'+comparisonEvidence(rows,p,s,built,floor)+'<small>'+T('Registry through ','Μητρώο έως ')+date(registry.maxDate)+' · '+
   T('Saved values stay unchanged.','Οι αποθηκευμένες αξίες δεν αλλάζουν.')+'</small>';
 }
 function comparisonEvidence(rows,p,s,built,floor){
  if(!s.mid)return '';
  const sales=rows.filter(([a,b,f,e])=>a>=p.area*.8&&a<=p.area*1.2&&e>0&&(s.adjusted||
   (built===null||b!==null&&Math.abs(b-built)<=15)&&(floor===null||f!==null&&Math.min(1,f)===Math.min(1,floor)&&Math.abs(f-floor)<=2)));
  sales.sort((a,b)=>b[4]-a[4]||Math.abs(a[0]-p.area)-Math.abs(b[0]-p.area));
  return '<details class="acreProof"><summary>'+T('Recent transfers','Πρόσφατες μεταβιβάσεις')+' · '+Math.min(5,sales.length)+'</summary>'+
    '<small>'+T('Declared prices for similar sizes, before adjustments.','Δηλωμένες τιμές για παρόμοια εμβαδά, πριν από προσαρμογές.')+'</small>'+
    sales.slice(0,5).map(([a,b,f,e,m])=>'<p><b>'+fmt(a)+' '+T('m²','τ.μ.')+' · '+euro(e)+'</b><small>'+[month(m),b?T('Built ','Κατασκευή ')+b:'',f!=null&&p.type==='apt'?floorName(f):''].filter(Boolean).join(' · ')+'</small></p>').join('')+'</details>'
 }
 function show(p,d,fromDetail){
  const built=p.market?.built??null,level=p.market?.floor??null;
  const details=(year,floor)=>year!==null||floor!==null?'<small>'+[year&&T('Built ','Κατασκευή ')+year,floor!==null&&floorName(floor)].filter(Boolean).map(esc).join(' · ')+'</small>':'';
  const saveButton=typeof portfolio!=='undefined'&&!demo&&db===portfolio?'<label class="acreRemember"><input type="checkbox" id="acreRemember" checked>'+T('Remember on this device','Να αποθηκευτούν εδώ')+'</label>':'';

  const filters='<details class="acreFilters"><summary>'+(p.type==='apt'?T('Year built & floor','Έτος κατασκευής και όροφος'):p.type==='plot'?T('Remember district','Αποθήκευση περιοχής'):T('Refine the comparison','Φίλτρα σύγκρισης'))+'</summary>'+(p.type==='plot'?'':
    '<label class="acreField">'+(p.type==='apt'?T('Year built','Έτος κατασκευής'):T('Year built (±15 years)','Έτος κατασκευής (±15 έτη)'))+'<input id="acreBuilt" inputmode="numeric" maxlength="4" placeholder="'+T('Optional','Προαιρετικό')+'"></label>'+
    (p.type==='house'?'':'<label class="acreField">'+(p.type==='apt'?T('Floor','Όροφος'):T('Floor (within 2 floors)','Όροφος (±2 όροφοι)'))+
    '<select id="acreFloor"><option value="">'+T('Any','Όλοι')+'</option><option value="-1">'+T('Basement','Υπόγειο')+'</option><option value="0">'+T('Ground floor','Ισόγειο')+'</option>'+
    Array.from({length:30},(_,i)=>'<option>'+(i+1)+'</option>').join('')+'</select></label>'))+saveButton+
    '<div class="error" id="acreError" role="alert"></div>'+btn('acre-filter',T('Update comparison','Ενημέρωση σύγκρισης'),'btn outline')+'</details>';
  const footer=fromDetail?back('detail',T('Property','Ακίνητο'),p):back('acre-list',T('Properties','Ακίνητα'));
  modal(title(),info(p)+btn('acre-change','<span>'+esc(d.label)+'</span>'+I('chevron-down',17),'acreOption',
    idAttr(p)+' data-origin="'+(fromDetail?'detail':'list')+'"')+
    '<div role="status" id="acreOutcome">'+outcome(p,d,built,level)+details(built,level)+'</div>'+filters+source(),footer,'acreDialog');
  if(filters){
   if(built!==null&&$('acreBuilt'))$('acreBuilt').value=String(built);
   if(level!==null&&$('acreFloor'))$('acreFloor').value=String(level);
   $('modal').querySelector('[data-a="acre-filter"]').onclick=()=>{
    const raw=$('acreBuilt')?.value?.trim()||'',floor=$('acreFloor')?.value||'';
    if(raw&&(!/^\d{4}$/.test(raw)||+raw<1750||+raw>new Date().getFullYear())){
     $('acreError').textContent=T('Check the year built.','Ελέγξτε το έτος κατασκευής.');return;
    }
    $('acreError').textContent='';
    const year=raw?+raw:null,level=floor?+floor:null;
    if($('acreRemember')?.checked){
     if(!db.records.includes(p))return warn(T('Reopen the property.','Ανοίξτε ξανά το ακίνητο.'));
     const next=structuredClone(db),record=next.records.find(r=>r.id===p.id);
     record.market={built:year,floor:level,district:[...registry.districts[d.id]]};
     if(!sameData(record.market,p.market)){
      if(!commit(next,false,'sync'))return;
      p=record;render()
     }
    }
    $('acreOutcome').innerHTML=outcome(p,d,year,level)+details(year,level);
    $('modal').querySelector('.acreFilters').open=false;
    $('modal').querySelector('.body').scrollTop=0;
   };
  }
 }
 async function open(p,fromDetail){
  if(!eligible(p))return;
  modal(title(),'<p id="acreWait" role="status">'+T('Loading local comparisons…','Φόρτωση τιμών μεταβίβασης…')+'</p>','','acreDialog');
  const marker=$('acreWait');
  try{await load()}catch{
   if(marker.isConnected)marker.innerHTML=T('Could not load comparison data.','Δεν φορτώθηκαν οι τιμές μεταβίβασης.')+' '+
     btn(fromDetail?'acre-detail':'acre-pick',T('Try again','Δοκιμή ξανά'),'btn outline',idAttr(p));
   return;
  }
  if(!marker.isConnected||!$('modal').open)return;
  if(!db.records.includes(p)){
   marker.textContent=T('The portfolio changed. Reopen this property for a fresh comparison.','Τα στοιχεία άλλαξαν. Ανοίξτε ξανά το ακίνητο για νέα σύγκριση.');
   return;
  }
  const district=exact(p);
  return district?show(p,district,fromDetail):selectDistrict(p,fromDetail);
 }
 function action(a,b){
  if(a==='acre-list'&&inView().length<=1)return dismiss();
  if(a==='acre-home'||a==='acre-list')return selectProperty();
  const p=db.records.find(x=>x.id===b.dataset.id);
  if(!eligible(p))return;
  if(a==='acre-detail'||a==='acre-pick')return open(p,a==='acre-detail');
  if(a==='acre-change')return selectDistrict(p,b.dataset.origin==='detail');
  if(a==='acre-district'){
   const district=searchIndex()[Number(b.dataset.index)];
   if(district)show(p,district,b.dataset.origin==='detail');
  }
 }
 return {home,detail,action,compare,adjusted,load,exact,outcome,searchIndex,source};
})();
Object.assign(globalThis,{acreHome:acreMarket.home,acreDetail:acreMarket.detail,acreAction:acreMarket.action});
