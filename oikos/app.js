'use strict';
const $=id=>document.getElementById(id), q=(s,r=document)=>r.querySelector(s), qa=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const I=(k,w=19)=>'<svg aria-hidden="true" width="'+w+'" height="'+w+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">'+glyphs[k]+'</svg>';
const btn=(a,t,c='',attrs='')=>'<button type="button" class="'+c+'" data-a="'+a+'" '+attrs+'>'+t+'</button>';
const ib=(a,i,t,c='')=>btn(a,I(i,20),'icon '+c,'title="'+esc(t)+'" aria-label="'+esc(t)+'"');
let key;
function get(k){try{return localStorage.getItem(k)}catch{return null}}
let lang=get('oikos-language')==='en'?'en':'el';
const T=(en,el)=>lang==='el'?el:en;
const types={apt:['Apartment','Διαμέρισμα','building-2'],house:['House','Σπίτι','house'],plot:['Plot','Οικόπεδο','fence'],land:['Rural land','Αγροτεμάχιο','trees'],shop:['Commercial','Επαγγελματικός χώρος','store'],store:['Storage','Αποθήκη','warehouse'],parking:['Parking','Στάθμευση','building'],other:['Other','Άλλο','landmark']};
const rights={full:['Full ownership','Πλήρης κυριότητα'],bare:['Bare ownership','Ψιλή κυριότητα'],use:['Usufruct / residence','Επικαρπία / οίκηση'],unknown:['Unspecified / other','Άλλο / άγνωστο']};
const typeName=k=>T(...types[k]),rightName=k=>T(...rights[k]);
const displayPlace=p=>T(p.place,p.el||p.place);
const country=cc=>{try{return new Intl.DisplayNames([lang],{type:'region'}).of(cc)}catch{return cc}};
const fmt=n=>n==null?'—':Number(n).toLocaleString(lang==='el'?'el-GR':'en-GB',{maximumFractionDigits:6});
const photos={Athens:'Athens0',Santorini:'Oia1',Chania:'Chania0',Thessaloniki:'Thessaloniki0',Corfu:'Corfu1',Rhodes:'Rhodes0'};
const shot=p=>p.cc==='GR'&&Object.hasOwn(photos,p.place)?'<img alt="" class="shot" src="photos/'+photos[p.place]+'.jpg">':'<span class="shot placeholder">'+I('map-pin',22)+'</span>';
function sample(){
 let towns=[['Athens','Αθήνα',37.9838,23.7275],['Santorini','Σαντορίνη',36.406,25.442],['Thessaloniki','Θεσσαλονίκη',40.6401,22.9444],['Chania','Χανιά',35.513,24.018],['Corfu','Κέρκυρα',39.624,19.922],['Rhodes','Ρόδος',36.438,28.222]];
 let people=['Eleni Pappa','Nikos Pappas','Sofia Pappa'].map((name,i)=>({name,id:'m'+i}));
 let data=[[0,'apt',97,'Kolonaki',0,1],[0,'apt',78,'Koukaki',1],[0,'house',173,'Kifisia',2],[0,'shop',65,'Syntagma',0],[0,'apt',82,'Pangrati',2],[1,'house',122,'Oia',1,2],[1,'house',95,'Fira',0],[1,'plot',854,'Pyrgos',0,2],[1,'land',4100,'Perissa',1],[2,'apt',86,'Kalamaria',0],[2,'apt',52,'Ladadika',2],[2,'shop',90,'Tsimiski',0,1],[3,'house',145,'Halepa',1],[3,'plot',650,'Akrotiri',2],[4,'house',140,'Kanoni',0,1],[5,'land',3400,'Ialysos',2]];
 let records=data.map(([i,type,area,address,...ids],j)=>{let [place,el,lat,lng]=towns[i];return {id:'p'+j,type,area,place,el,cc:'GR',lat,lng,approx:true,title:'',address,kaek:'',rights:ids.map(idx=>({person:people[idx].id,right:'full',share:100/ids.length}))}});
 const demoValues=[270000,235000,485000,205000,226000,455000,319000,185000,65000,159000,126000,181000,327000,94000,274000,73000];
 for(const [i,p] of records.entries()){
  const value=demoValues[i],land=['land','plot'].includes(p.type);
  p.money={value,debt:i%3===0?35000:0,rent:land||i%4===0?0:Math.round(value*.044/100)*100,cost:land?300:1800,date:'2026-12-01'}
 }
 return {people,records}
}
const fresh=()=>({people:[],records:[]});
let saved=null,broken=false,portfolio;
portfolio=fresh();
let demo=false,samples=sample(),db=portfolio,tab='properties',owners=[],kinds=[],sort='count',term='',chosen=null,expanded=false;
const initial=p=>p.name.trim().split(/\s+/).slice(0,2).map(s=>s[0]).join('').toUpperCase();
const avatar=(p,d=db)=>'<span class="avatar av'+(d.people.indexOf(p)%6)+'">'+esc(initial(p))+'</span>';
const stack=ps=>'<span class="stack">'+ps.slice(0,3).map(p=>avatar(p)).join('')+'</span>';
const person=id=>db.people.find(p=>p.id===id);
const label=p=>p.title||typeName(p.type)+(p.address?' · '+p.address:'');
const many=(n,s,p)=>n+' '+(n===1?s:p);
const propCount=n=>many(n,T('property','ακίνητο'),T('properties','ακίνητα'));
function visible(){
 const names=new Map(db.people.map(m=>[m.id,m.name]));
 return db.records.filter(p=>(!owners.length||p.rights.some(r=>owners.includes(r.person)))&&(!kinds.length||kinds.includes(p.type))&&(!term||findText(p,names,term)))
}
function group(rows){
 let out=new Map();for(let x of rows){let k=placeKey(x);if(!out.has(k))out.set(k,{...x,key:k,list:[]});out.get(k).list.push(x)}
 let a=[...out.values()];for(let g of a){let center=g.list.find(r=>r.approx);if(center){g.lat=center.lat;g.lng=center.lng}else{g.lat=g.list.reduce((v,r)=>v+r.lat,0)/g.list.length;g.lng=g.list.reduce((v,r)=>v+r.lng,0)/g.list.length}}
 return a.sort((a,b)=>sort==='count'?b.list.length-a.list.length:displayPlace(a).localeCompare(displayPlace(b),lang))
}
function summary(list){
 let count=[0,0,0,0];for(let p of list)count[['house','apt'].includes(p.type)?0:['plot','land'].includes(p.type)?1:p.type==='shop'?2:3]++;
 return count.map((n,i)=>n?many(n,[T('home','κατοικία'),T('land parcel','έκταση'),T('commercial','επαγγελματικό'),T('other','άλλο')][i],[T('homes','κατοικίες'),T('land parcels','εκτάσεις'),T('commercial','επαγγελματικά'),T('other','άλλα')][i]):'').filter(Boolean).join(' · ')
}
let timer;
function notice(s){clearTimeout(timer);$('toast').textContent=s;$('toast').className='show';timer=setTimeout(()=>$('toast').className='',4000)}
function closePop(){$('pop').hidden=true;$('pop').innerHTML=''}
function pop(b,html){
 const el=$('pop');el.innerHTML=html;el.hidden=false;const r=b.getBoundingClientRect();
 const left=r.left>innerWidth/2?r.right-el.offsetWidth:r.left;
 el.style.left=Math.max(10,Math.min(innerWidth-el.offsetWidth-10,left))+'px';
 el.style.top=Math.max(8,r.bottom+el.offsetHeight+12>innerHeight?r.top-el.offsetHeight-8:r.bottom+8)+'px';
}
function modal(title,content,foot='',cls=''){
 closePop();const m=$('modal');m.oninput=m.onchange=null;delete m.dataset.changed;m.className=cls;m.innerHTML='<div class="modalhead"><h2 id="modalTitle">'+title+'</h2>'+ib('close','x',T('Close','Κλείσιμο'))+'</div><div class="body">'+content+'</div>'+(foot?'<div class="foot">'+foot+'</div>':'');m.setAttribute('aria-labelledby','modalTitle');if(!m.open)m.showModal();else q('.modalhead .icon',m).focus({preventScroll:true});
}
function dismiss(){let refocus=review&&review.saved>0;if($('modal').open)$('modal').close();$('modal').innerHTML='';cancelRead();if(refocus){clearFilter();render(true)}}
function clearFilter(){viewSet='all';focusParcel=null;owners=[];kinds=[];term='';chosen=null}
function switchDemo(v){wealthOwner='';demo=v;db=v?samples:portfolio;clearFilter();tab='properties';expanded=false;dismiss();render(true);$('page').scrollTop=0}
function commit(next,personal=false,manner='edit'){
 if(demo&&!personal){samples=db=next;return true}
 if(broken&&manner!=='recovery'){backup();return false}
 if(get(key)!==saved){notice(T('Storage changed. Reload before saving.','Η αποθήκευση άλλαξε. Κάντε ανανέωση.'));return false}
 if(!allowChange(next,manner))return false;
 let raw=localSnapshot(next,syncBase);
 try{localStorage.setItem(key,raw);saved=raw}catch{notice(T('Browser storage unavailable. Changes were not saved.','Δεν έγινε αποθήκευση. Ελέγξτε τον χώρο στον browser.'));return false}
 if(manner==='recovery')broken=false;
 if(manner==='no-undo'||manner==='recovery'){lastUndo=null;undoLabel=''}
 else if(manner!=='sync'){
  lastUndo=manner==='import'&&review?.startPortfolio?review.startPortfolio:portfolio;
  undoLabel=manner==='import'?T('Entire last import','Τελευταία εισαγωγή'):T('Last edit to the portfolio','Τελευταία αλλαγή στο χαρτοφυλάκιο')
 }
 demo=false;db=portfolio=next;queueFamily();return true
}
function header(){
 const pages=[['properties','house',T('Properties','Ακίνητα')],['map','map',T('Map','Χάρτης')],['family','users-round',T('Family','Οικογένεια')],['wealth','chart-no-axes-column',T('Finances','Οικονομικά')],['market','search',T('Opportunities','Ευκαιρίες')]];
 const sizeText=bigText?T('Standard text','Κανονικά γράμματα'):T('Larger text','Μεγαλύτερα γράμματα');
 const size=btn('type-size',bigText?'Α−':'Α+','sizeBtn','title="'+sizeText+'" aria-label="'+sizeText+'"');
 const add=btn('choose-add',I('plus',20)+T('Add','Προσθήκη'),'btn primary add');
 const first=tab==='market'||tab==='properties'&&!demo&&!db.records.length;
 $('header').innerHTML='<a class="brand" href="/" aria-label="Νομόσιο"><img src="/assets/icon.svg" alt="">Νομόσιο</a><nav>'+pages.map(([id,ic,n])=>btn('nav-'+id,I(ic,21)+n,tab===id?'active':'',tab===id?'aria-current="page"':'')).join('')+'</nav><div class="actions">'+size+btn('lang',I('globe',17)+lang.toUpperCase()+I('chevron-down',14),'lng','title="'+T('Language','Γλώσσα')+'"')+(first?'':add)+'</div>';
}
const flag=()=>btn('switch',(syncBase&&!demo?T('Shared','Κοινά'):T(demo?'Example':'My data',demo?'Δείγμα':'Δικά μου'))+I('chevron-down',13),'flag'+(demo?'':' mine'));
function ownerFilter(){
 const ps=db.people.filter(m=>owners.length?owners.includes(m.id):true);
 return btn('owners',(ps.length?stack(ps):I('users-round'))+'<span class="flex textcut">'+(owners.length===1?esc(ps[0]?.name):owners.length?many(owners.length,T('member','μέλος'),T('members','μέλη')):T('All family members','Όλη η οικογένεια'))+'</span>'+I('chevron-down',17),'ownerSelect')
}
function stats(list,groups){
 const people=owners.length||(!kinds.length&&!term&&viewSet==='all'?db.people.length:new Set(list.flatMap(p=>p.rights.map(r=>r.person))).size);
 return '<div class="stats">'+[[list.length,T('Properties','Ακίνητα')],[groups.length,T('Locations','Τοποθεσίες')],[people,T('Members','Μέλη')]].map(([v,k])=>'<div><strong>'+v+'</strong><span>'+k+'</span></div>').join('')+'</div>'
}
function locationRow(g,i){
 return btn('loc',shot(g)+'<span class="flex"><b class="textcut">'+esc(displayPlace(g))+'</b><small>'+esc(summary(g.list))+'</small></span><strong class="qty">'+g.list.length+'</strong>'+I('chevron-right',17),'row location','data-id="'+i+'"')
}
function propRow(p,extra=''){
 if(typeof extra!=='string')extra='';
 return btn('detail','<span class="propertyIcon">'+I(types[p.type][2],22)+'</span><span class="flex"><b class="textcut">'+esc(label(p))+'</b><small>'+esc(displayPlace(p))+(p.area?' · '+fmt(p.area)+' m²':'')+'</small>'+extra+parcelLine(p)+'</span>'+stack([...new Set(p.rights.map(r=>person(r.person)))])+I('chevron-right',17),'row property','data-id="'+esc(p.id)+'"')
}
function empty(filter=false){
 return '<div class="empty">'+I(filter?'search':'map-pinned',34)+'<h3>'+T(filter?'No matching properties':'Add your first property',filter?'Δεν βρέθηκαν ακίνητα':'Προσθέστε το πρώτο ακίνητο')+'</h3>'+(filter?btn('reset',T('Clear filters','Καθαρισμός'),'btn outline'):btn('import',I('upload')+T('Import a document','Εισαγωγή εγγράφου'),'btn primary')+btn('new',T('Enter manually','Χειροκίνητη εισαγωγή'),'btn'))+'</div>'
}
let locations=[];
function mapRecords(){
 const list=visible();
 return viewSet==='all'?list:auditRows(list,db.records).filter(row=>row[viewSet]).map(row=>row.p)
}
function side(){
 if(focusParcel){map.setMaxZoom(21);return parcelSidebar()}
 const list=mapRecords().map(mappedPoint);locations=group(list);map.setMaxZoom(online||list.some(lookupFor)?21:12);
 let g=chosen&&locations.find(x=>x.key===chosen);
 if(!g)chosen=null;
 const bottom='<div class="local">'+btn('data',I('shield-check',17)+(syncBase?T('Family map','Οικογενειακός χάρτης'):T('Stored on this device','Αποθήκευση στη συσκευή'))+I('ellipsis',20))+'</div>';
 const handle=btn('sheet',I(expanded?'chevron-down':'list',18)+
 (expanded?T('More map','Μεγαλύτερος χάρτης'):T('Show list','Εμφάνιση λίστας')),'handle','aria-expanded="'+expanded+'"');
 if(g){
  let distinct=groupPins(g.list);
  fitPoints=distinct;
  $('side').innerHTML=handle+'<div class="sidehead">'+btn('back',I('chevron-left',17)+T('All locations','Όλες οι τοποθεσίες'),'back')+'<div class="inline city">'+shot(g)+'<div class="flex"><h2>'+esc(displayPlace(g))+'</h2><small>'+esc(country(g.cc))+' · '+propCount(g.list.length)+'</small></div></div><p class="hint">'+I('map-pin',16)+(g.list.some(lookupFor)?T('ΚΑΕΚ outlines for matched parcels. Other pins may be approximate.','Όρια για τα εντοπισμένα ΚΑΕΚ. Οι υπόλοιπες θέσεις είναι ενδεικτικές.'):g.list.some(r=>r.approx)?T('Approximate area pins. Edit a property to set coordinates.','Ενδεικτικές θέσεις. Ορίστε συντεταγμένες στην επεξεργασία.'):T('Coordinates provided by you','Δικές σας συντεταγμένες'))+'</p></div><div class="sidelist">'+g.list.map(propRow).join('')+'</div>'+bottom;
 }else{
  fitPoints=groupPins(list);
  $('side').innerHTML=handle+'<div class="sidehead"><div class="inline heading"><h1>'+T('Family portfolio','Χαρτοφυλάκιο')+'</h1>'+flag()+'</div>'+stats(list,locations)+ownerFilter()+'</div><div class="listTitle"><h3>'+T('Locations','Τοποθεσίες')+'</h3>'+btn('sort',(sort==='count'?T('Most properties','Πλήθος'):T('Name','Όνομα'))+I('chevron-down',15),'sort')+'</div><div class="sidelist">'+(locations.length?locations.map(locationRow).join(''):empty(!!db.records.length))+'</div>'+bottom;
 }
 redraw()
}
function groupPins(rs){
 const pins=new Map();
 for(const p of rs){
  const key=placeKey(p),id=JSON.stringify([key,p.lat,p.lng,propertyCode(p),p.approx]);
  if(!pins.has(id))pins.set(id,{...p,key,list:[]});
  pins.get(id).list.push(p)
 }
 return [...pins.values()]
}
function openLocation(g){
 if(chosen){if(g.list.length===1)return details(getProperty(g.list[0].id));return showCluster([g])}
 chosen=g.key;expanded=true;render(true)
}
function showCluster(gs){modal(T('Properties here','Ακίνητα εδώ'),gs.flatMap(g=>g.list).map(propRow).join(''))}
const searchBar=()=>'<div class="search">'+I('search',20)+'<input id="query" type="search" aria-label="'+T('Search properties or locations','Αναζήτηση')+'" value="'+esc(term)+'" placeholder="'+(innerWidth<510?T('Search map','Αναζήτηση'):T('Search properties or locations','Ακίνητα ή τοποθεσίες'))+'"></div>';
function filterBtn(){
 const n=kinds.length+owners.length+(viewSet!=='all'?1:0);
 return btn('filter-home',I('sliders-horizontal',18)+'<span>'+T('Filters','Φίλτρα')+'</span>'+(n?'<b>'+n+'</b>':''),'filterBtn'+(n?' selected':''),'aria-label="'+T('Filters','Φίλτρα')+'"')
}
function mapUI(){
 if(focusParcel)return cadMapUI();
 const a=T('Fit all properties','Όλα τα ακίνητα'),l=T('Map layers','Επίπεδα χάρτη');
 $('mapui').innerHTML='<div class="topmap">'+searchBar()+cadBtn()+filterBtn()+'</div>'+ib('layers','layers',l,'layers floating')+'<div class="maptools">'+ib('frame','locate-fixed',a,'floating')+'<div class="zooms floating">'+ib('in','plus',T('Zoom in','Μεγέθυνση'))+ib('out','minus',T('Zoom out','Σμίκρυνση'))+'</div></div>'+btn('world',I('earth',17)+T('World view','Παγκόσμιος'),'world floating')+'<div class="credit"><span hidden id="boundaryCredit"></span>'+(online?'<a target="_blank" rel="noopener noreferrer" href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>':'')+btn('credits',online?I('info',14):'Natural Earth · GeoNames '+I('info',13))+'</div>';
}
function page(){
 if(tab==='market')return nmMarket.view();
 if(tab==='wealth')return wealthPage();
 if(tab==='properties')return propertyHome();
 $('page').innerHTML='<div class="pagewrap"><div class="inline heading"><h1>'+T('Family members','Μέλη οικογένειας')+'</h1>'+flag()+'</div>'+familyPanel()+familyTools()+
 '<div class="pagebar">'+btn('member',I('user-round-plus')+T('Add member','Νέο μέλος'),'btn primary')+btn('data',I('hard-drive')+T('Manage data','Διαχείριση'),'btn outline')+'</div>'+familySummary()+'<div class="personGrid">'+db.people.map(p=>{let rows=db.records.filter(r=>r.rights.some(h=>h.person===p.id));return '<article>'+avatar(p)+'<h3>'+esc(p.name)+'</h3><p>'+propCount(rows.length)+' · '+many(group(rows).length,T('location','τοποθεσία'),T('locations','τοποθεσίες'))+'</p>'+familyBreakdown(rows,p.id)+btn('person-map',I('map')+T('View map','Χάρτης'),'btn outline','data-id="'+p.id+'"')+btn('person-edit',I('pencil',17),'icon','aria-label="'+T('Edit member','Επεξεργασία')+'" data-id="'+p.id+'"')+'</article>' }).join('')+'</div></div>';
}
const propertyList=list=>homeList(list);
let homeDay='';
function render(fit=false){
 homeDay=todayLocal();
 $('toast').className='';closePop();document.documentElement.lang=lang;$('map').setAttribute('aria-label',T('World map','Χάρτης ακινήτων'));document.body.classList.toggle('expanded',expanded);document.body.classList.toggle('sub',!!chosen);
 document.body.classList.toggle('parcelMode',!!focusParcel&&tab==='map');header();$('page').hidden=tab==='map';$('side').hidden=$('stage').hidden=tab!=='map';
 if(tab==='map'){map.invalidateSize({animate:false});mapUI();side();if(fit)frame()}else page()
}
function pickMenu(b,items){
 pop(b,items.map(([a,t,c])=>btn(a,t+(c?I('check',16):''),'option'+(c?' on':''))).join(''))
}
function filters(b,who){
 const opts=who?db.people.map(p=>[p.id,avatar(p)+esc(p.name)]):Object.keys(types).map(k=>[k,I(types[k][2],18)+typeName(k)]);
 const selected=who?owners:kinds;
 pop(b,'<h3>'+T(who?'Family members':'Property type',who?'Μέλη':'Τύπος ακινήτου')+'</h3>'+opts.map(([k,t])=>'<label class="option"><input type="checkbox" value="'+k+'" '+(selected.includes(k)?'checked':'')+'>'+t+'</label>').join('')+'<div class="inline">'+btn('clear-choice',T('Clear','Καθαρισμός'),'btn')+btn(who?'apply-owners':'apply-types',T('Apply','Εφαρμογή'),'btn primary')+'</div>'+(who?btn('member',I('user-round-plus',16)+T('Add member','Προσθήκη μέλους'),'option'):''))
}
function handleAction(a,b){
 if(lockedOut||!account)return;
 if(a.startsWith('buy-'))return nmMarket.action(a.slice(4),b);
 if(a.startsWith('nm-'))return nmAction(a,b);
 if(a.startsWith('ledger-'))return ledgerAction(a,b);
 if(a.startsWith('org-'))return organizerAction(a,b);
 if(a.startsWith('acre-'))return acreAction(a,b);
 if(a.startsWith('route-'))return routeAction(a,b);
 let id=b.dataset.id;
 if(a==='home'||a==='nav-properties'&&tab==='properties'){
  clearFilter();tab='properties';expanded=false;render();$('page').scrollTop=0;return
 }
 if(a.startsWith('nav-')){if(a==='nav-wealth')wealthOwner=owners.length===1?owners[0]:'';focusParcel=null;tab=a.slice(4);chosen=null;$('page').scrollTop=0;expanded=false;render(true);return}
 switch(a){
  case 'filter-home':filterHome();break;
  case 'cad-batch':boundaryDialog();break;
  case 'apply-limits':case 'clear-limits':applyLimits(a==='clear-limits');break;
  case 'choose-add':addMenu();break;
  case 'type-size':typeSize();break;
  case 'town-map':goToTown(id);break;
  case 'switch':pickMenu(b,[['mine',I('house')+T('My portfolio','Τα ακίνητά μου'),!demo],['demo',I('map')+T('Demo portfolio','Δοκιμαστικά στοιχεία'),demo],['data',I('settings')+T('Manage data','Διαχείριση')]]);break;
  case 'mine':switchDemo(false);break;case 'demo':switchDemo(true);break;
  case 'lang':pickMenu(b,[['en','English',lang==='en'],['el','Ελληνικά',lang==='el']]);break;
  case 'el':case 'en':lang=a;try{localStorage.setItem('oikos-language',a)}catch{}render();break;
  case 'owners':case 'filter':filters(b,a==='owners');break;
  case 'clear-choice':qa('input',$('pop')).forEach(x=>x.checked=false);break;
  case 'apply-owners':case 'apply-types':{let v=qa('input:checked',$('pop')).map(x=>x.value);if(a==='apply-owners')owners=v;else kinds=v;chosen=null;render(true);break}
  case 'sort':pickMenu(b,[['count',T('Most properties','Πλήθος ακινήτων'),sort==='count'],['alpha',T('Name','Όνομα'),sort==='alpha']]);break;
  case 'count':case 'alpha':sort=a;render();break;
  case 'frame':frame();break;case 'world':map.setView([24,0],Math.max(.35,Math.log2(map.getSize().x/256)-.04));break;
  case 'layers':pickMenu(b,[['terrain',I('mountain')+T('Terrain','Ανάγλυφο'),!online&&terrain],['plain',I('map')+T('Simple map','Απλός χάρτης'),!online&&!terrain],['streets',I('globe')+T('Streets · online','Οδοί · online'),online]]);break;
  case 'plain':case 'terrain':closePop();setLayer(a);break;
  case 'streets':modal(T('Online street map','Διαδικτυακός χάρτης'),'<p>'+T('OpenStreetMap will receive requests for the map areas you view and your IP address. It does not receive documents or ownership details.','Το OpenStreetMap θα λάβει την IP σας και αιτήματα για τις περιοχές που βλέπετε. Δεν στέλνονται στο OpenStreetMap έγγραφα ή στοιχεία ιδιοκτησίας.')+'</p>',btn('close',T('Cancel','Άκυρο'),'btn')+btn('accept-streets',T('Show streets','Εμφάνιση οδών'),'btn primary'));break;
  case 'accept-streets':dismiss();setLayer('streets');break;
  case 'in':map.zoomIn();break;case 'out':map.zoomOut();break;
  case 'sheet':expanded=!expanded;render(true);$('side').scrollTop=0;break;
  case 'loc':openLocation(locations[+id]);break;case 'detail':details(db.records.find(p=>p.id===id));break;
  case 'reset':clearFilter();render(true);$('page').scrollTop=0;break;
  case 'back':chosen=null;expanded=false;render(true);break;
  case 'person-list':launchList(id,'all');break;
  case 'shared-list':launchList(null,'shared');break;
  case 'person-map':clearFilter();owners=[id];tab='map';render(true);break;
  case 'close':requestClose();break;
  case 'pick-parcel':case 'cadastre':case 'search-cad':case 'demo-cad':case 'sync':case 'form-find':case 'fetch-record':case 'add-parcel':case 'end-parcel':case 'refresh-parcel':case 'toggle-ortho':cadAction(a,b);break;
  default:formAction(a,b)
 }
}
document.addEventListener('click',e=>{let b=e.target.closest('[data-a]');if(!$('pop').contains(e.target))closePop();if(b)handleAction(b.dataset.a,b)});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closePop()});
document.addEventListener('input',e=>{if(e.target.id!=='query')return;term=e.target.value;chosen=null;if(tab==='map'){side();if(fitPoints.length)frame()}else $('rows').innerHTML=propertyList(visible())});
window.addEventListener('resize',()=>{closePop();refreshHomeSearch();if(tab==='map')requestAnimationFrame(()=>{map.invalidateSize();frame()})});
$('modal').addEventListener('cancel',e=>{e.preventDefault();requestClose()});
document.addEventListener('DOMContentLoaded',()=>startFamily());
