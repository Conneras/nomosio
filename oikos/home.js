'use strict';
// A single entry point for personal records. Demo data is available only on request.
let bigText=get('oikos-large')==='yes';
const remember=(name,v)=>{try{localStorage.setItem(name,v)}catch{}};
const homeHeading=()=>T('Our properties','Τα ακίνητά μας');
function addChoices(){
 const action=(a,icon,title,sub)=>btn(a,'<span class="choiceIcon">'+I(icon,23)+'</span><span class="flex"><b>'+title+'</b><small>'+sub+'</small></span>'+I('chevron-right',20),'choice');
 return '<div class="choices">'+
 action('import','file-up',T('Import E9','Εισαγωγή Ε9'),T('PDF, photo or spreadsheet','PDF, φωτογραφία ή πίνακας'))+
 action('new','pencil',T('Enter it myself','Το γράφω εγώ'),T('No file needed','Χωρίς αρχείο'))+
 action('cadastre','map-pinned',T('Use the map','Με τον χάρτη'),T('Use a ΚΑΕΚ or pick a spot','Με ΚΑΕΚ ή επιλογή σημείου'))+'</div>'
}
function addMenu(){
 modal(T('Add a property','Προσθήκη ακινήτου'),addChoices(),'', 'addMenu')
}
function firstHome(){
 const title=db.people.length?T('Add your first property','Προσθέστε το πρώτο ακίνητο'):homeHeading();
 return '<div class="introWrap"><section class="intro"><div class="oia" aria-hidden="true"></div><div class="introContent"><h1>'+title+'</h1><p>'+T('Start with your E9. Check each property on the map and compare options in euros.','Ξεκινήστε με το Ε9. Δείτε κάθε ακίνητο στον χάρτη, βρείτε Κινήσεις και συγκρίνετε επιλογές σε ευρώ.')+'</p>'+addChoices()+
 (demo?'':nmMarket.invite())+
 '<div class="introActions">'+btn('demo',I('eye',19)+T('See example','Παράδειγμα'),'link')+(syncBase?'':btn('restore-open',I('folder-open',19)+T('Restore backup','Έχω αντίγραφο'),'link'))+'</div></div></section>'+
 '<div class="introNote">'+familyLink()+expiryReminder()+'</div></div>'
}
function matchesCode(p,key){
 const stored=fullKey(p);
 if(!stored)return false;
 if(!key.includes('/'))return stored.replaceAll('/','').includes(key);
 // The parcel and both unit suffixes are independent fields.
 const a=key.split('/'),b=stored.split('/');
 return a.length<=3&&a.length<=b.length&&a[0]===b[0]&&a.slice(1).every((n,i)=>n===''?i===a.length-2:Number(n)===Number(b[i+1]))
}
function findText(p,people,query){
 if(!query.trim())return true;
 const key=fullKey({kaek:query.trim()});
 if(/^\d[\d/]*$/.test(key)&&(key.length>=5||key.includes('/')))return matchesCode(p,key);
 const part=query.match(/\d{12}(?:\s*\/\s*\d{1,5}){1,2}/);
 if(part){
  if(!matchesCode(p,fullKey({kaek:part[0]})))return false;
  query=query.replace(part[0],' ').replace(/[κk][αa][εe][κk]/i,' ')
 }
 const words=norm(query).split(' ').filter(Boolean);
 const fields=norm([p.title,p.place,p.el,p.address,p.kaek,country(p.cc),...types[p.type].slice(0,2),...p.rights.map(r=>people.get(r.person))].join(' '));
 return words.every(w=>fields.includes(w))
}
function limitsOn(){
 return !!(kinds.length||owners.length||viewSet!=='all')
}
function filterHome(){
 const check=(name,value,label,selected)=>'<label class="option"><input type="checkbox" name="'+name+'" value="'+esc(value)+'" '+(selected?'checked':'')+'>'+label+'</label>';
 const views=[['all',T('All properties','Όλα τα ακίνητα')],['shared',T('Shared by family','Κοινά στην οικογένεια')],['matched',T('With mapped boundaries','Με όρια στον χάρτη')],['check',T('Need review','Για έλεγχο')]];
 modal(T('Filters','Φίλτρα'),'<div class="docFields">'+field(T('Show','Εμφάνιση'),sel('viewSelect',views,viewSet))+
 '<section><h3>'+T('Family member','Μέλος οικογένειας')+'</h3><div class="filterList">'+db.people.map(m=>check('family',m.id,esc(m.name),owners.includes(m.id))).join('')+'</div></section>'+
 '<section><h3>'+T('Property type','Είδος ακινήτου')+'</h3><div class="filterList">'+Object.keys(types).filter(k=>kinds.includes(k)||db.records.some(p=>p.type===k)).map(k=>check('kind',k,typeName(k),kinds.includes(k))).join('')+'</div></section></div>',
 btn('clear-limits',T('Clear','Καθαρισμός'),'btn')+btn('apply-limits',T('Show properties','Εμφάνιση ακινήτων'),'btn primary'))
}
function applyLimits(clear=false){
 const read=name=>clear?[]:qa('input[name="'+name+'"]:checked',$('modal')).map(x=>x.value);
 kinds=read('kind');owners=read('family');viewSet=clear?'all':val('viewSelect');
 chosen=null;dismiss();render(tab==='map');$('page').scrollTop=0
}
function homePrompt(){
 return innerWidth<355||bigText&&innerWidth<390?T('Search','Αναζήτηση'):T('Place, name or ΚΑΕΚ','Περιοχή, όνομα ή ΚΑΕΚ')
}
function refreshHomeSearch(){
 if(tab==='properties'&&$('query'))$('query').placeholder=homePrompt()
}
function propertyHome(){
 if(!db.records.length&&!demo){$('page').innerHTML=firstHome();return}
 const bar='<div class="findBar"><label class="search">'+I('search',21)+'<input type="search" id="query" autocomplete="off" aria-label="'+T('Find property','Αναζήτηση ακινήτου')+'" placeholder="'+homePrompt()+'" value="'+esc(term)+'"></label>'+
 btn('filter-home',I('sliders-horizontal',19)+T('Filters','Φίλτρα'),'btn outline'+(limitsOn()?' selected':''))+'</div>';
 const demoLine=demo?'<div class="tryBar"><b>'+T('Example · Fictional records','Παράδειγμα με υποθετικά στοιχεία')+'</b>'+btn('mine',T('My properties','Τα δικά μου ακίνητα'),'btn outline')+'</div>':'';
 $('page').innerHTML='<div class="pagewrap homes">'+demoLine+'<div class="inline split homeHead"><h1>'+(demo?T('Sample properties','Δείγμα ακινήτων'):homeHeading())+'</h1>'+
 (demo?'':btn('data',I('shield-check',19)+T('Backup','Αντίγραφο'),'link'))+'</div>'+familyLine()+(!demo&&db.purchases?.length?nmMarket.invite():'')+expiryReminder()+'<div id="homeAttention">'+organizerHome()+'</div><div id="boundaryLine">'+boundaryLine()+'</div>'+bar+
 '<div id="rows">'+propertyList(visible())+'</div></div>'
}
function homeRow(p,issues){
 const rights=p.rights.map(r=>{
  const share=r.share==null?T('Share unknown','Άγνωστο ποσοστό'):fmt(r.share)+'%';
  const right=r.right==='full'?'':' · '+rightName(r.right);
  return '<span class="ownerName">'+esc(person(r.person).name)+' <strong>'+share+'</strong>'+right+'</span>'
 }).join('<span class="ownerSep"> · </span>');
 const amount=p.area?' · '+fmt(p.area)+' '+T('m²','τ.μ.'):'';
 const sub=p.title?[typeName(p.type),p.address].filter(x=>x&&norm(x)!==norm(p.title)).join(' · '):'';
 return btn('detail','<span class="propertyIcon">'+I(types[p.type][2],22)+'</span><span class="flex"><b>'+esc(label(p))+amount+'</b>'+(sub?'<small>'+esc(sub)+'</small>':'')+'<span class="ownership">'+rights+'</span>'+
 (viewSet==='check'?'<span class="issueLine">'+esc(issues.join(' · '))+'</span>':'')+'</span>'+
 (lookupFor(p)?'<span class="located" title="'+esc(stageName(lookupFor(p)))+'">'+cadIcon()+'<span>'+(lookupFor(p).stage==='LEITOURGOUN'?T('Boundary','Όρια'):T('Provisional','Προσωρινά'))+'</span></span>':'')+I('chevron-right',20),'row homeRow','data-id="'+esc(p.id)+'"')
}
function homeList(list){
 const checked=auditRows(list,db.records).filter(row=>viewSet==='all'||row[viewSet]);
 const byId=new Map(checked.map(row=>[row.p.id,row.issues]));
 const sections=group(checked.map(row=>row.p));
 const note=[...owners.map(id=>person(id)?.name),...kinds.map(typeName),({shared:T('Shared','Κοινά'),matched:T('With boundaries','Με όρια'),check:T('Review','Έλεγχος')})[viewSet]].filter(Boolean).join(' · ');
 const total=propCount(checked.length)+' · '+many(sections.length,T('place','περιοχή'),T('places','περιοχές'));
 return '<div class="resultLine"><span aria-live="polite">'+total+'</span>'+(limitsOn()||term?btn('reset',I('x',16)+T('Clear','Καθαρισμός'),'link'):btn('nav-map',I('map',18)+T('See map','Στον χάρτη'),'link'))+'</div>'+
 (note?'<div class="limitNote">'+esc(note)+'</div>':'')+
 (sections.length?sections.map((g,i)=>'<section class="townGroup"><div class="townTitle">'+shot(g)+'<h2 class="flex">'+esc(displayPlace(g))+(g.cc!=='GR'?', '+esc(country(g.cc)):'')+' <span>'+g.list.length+'</span></h2>'+
 btn('town-map',I('map-pin',18)+T('Map','Χάρτης'),'link','data-id="'+esc(g.list[0].id)+'" aria-label="'+esc(T('Map · ','Χάρτης · ')+displayPlace(g))+'"')+'</div>'+
 g.list.map(p=>homeRow(p,byId.get(p.id))+nmShortcut(p,true)).join('')+'</section>').join(''):
 '<div class="empty">'+I('search',27)+'<h3>'+T('No matching properties','Δεν βρέθηκε ακίνητο')+'</h3>'+btn('reset',T('Show all','Εμφάνιση όλων'),'btn outline')+'</div>')+
 (!demo?'<div class="homeEnd">'+btn('data',I('hard-drive',18)+T('Manage data','Διαχείριση δεδομένων'),'link')+(lastUndo?btn('undo-open',I('rotate-ccw',18)+T('Undo change','Αναίρεση αλλαγής'),'link'):'')+'</div>':'')
}
function goToTown(id){
 const p=getProperty(id);if(!p)return;
 const records=mapRecords().filter(r=>placeKey(r)===placeKey(p));
 if(records.length===1&&lookupFor(p))return showParcel(lookupFor(p),p.kaek);
 focusParcel=null;chosen=placeKey(p);expanded=records.length>1;tab='map';render(true)
}
function typeSize(){
 bigText=!bigText;remember('oikos-large',bigText?'yes':'no');
 document.documentElement.classList.toggle('large',bigText);
 header();refreshHomeSearch();
 if(tab==='map'){map.invalidateSize({animate:false});frame()}

}
