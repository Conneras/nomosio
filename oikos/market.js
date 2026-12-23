'use strict';
const nmMarket=(()=>{
 let selected=[],reg=null,mode='saved',catalog=[],skipped=0,limit=24,search='',kind='',budget='',sort='recent',only=false;
 const readNumber=s=>num(s);
 const buys=()=>db.purchases||[];
 const all=()=>[...buys(),...db.records.flatMap(p=>p.purchase?[p.purchase]:[])];
 const id=x=>'data-id="'+esc(x.id)+'"';
 const button=(a,t,x,c='btn outline')=>btn('buy-'+a,t,c,x?id(x):'');
 const primary=(a,t,x)=>button(a,t,x,'btn primary');
 const box=s=>'<div class="mkBox">'+s+'</div>';
 const money=v=>v==null?'—':euro(v);
 const number=(k,l,v='',hint='')=>field(l,inp('mk-'+k,v==null?'':String(v).replace('.',','),hint,'inputmode="decimal"'));
 const pair=(...fields)=>'<div class="nmPair">'+fields.join('')+'</div>';
 const check=(k,l,v=false)=>'<label class="nmCheck"><input id="mk-'+k+'" type="checkbox" '+(v?'checked':'')+'><span>'+l+'</span></label>';
 const disclosure=(title,body,open=false)=>'<details class="mkMore" '+(open?'open':'')+'><summary>'+title+'</summary>'+body+'</details>';
 const line=(name,v)=>'<div class="mkLine"><span>'+esc(name)+'</span><b>'+esc(v)+'</b></div>';
 const list=rows=>'<ul>'+rows.map(s=>'<li>'+esc(s)+'</li>').join('')+'</ul>';
 const priceLine=(x,c)=>line('Ζητούμενη τιμή',money(x.ask))+(x.price!==null?line('Δική σας υπόθεση',money(x.price)):'')+
  line('Έξοδα αγοράς',money(c.fees))+(c.reserve?line('Αποθεματικό γης',money(c.reserve)):'')+
  line('Εργασίες',x.high===null?'Εκκρεμεί':money(x.low)+' – '+money(x.high));
 const invite=()=>btn('nav-market',I('search',20)+'<span><b>Ευκαιρίες</b><small>'+(buys().length?buys().length===1?'1 αποθηκευμένη αγγελία':buys().length+' αποθηκευμένες αγγελίες':'Αγγελίες και τιμές μεταβίβασης')+'</small></span>'+I('chevron-right',18),'mkInvite');
 const acquired=p=>p.purchase?disclosure('Στοιχεία αρχικής αγγελίας',heading(p.purchase)+priceLine(p.purchase,nmBuy.cost(p.purchase))+
   '<small>Ιστορικό σενάριο, χωρίς επίδραση στην αξία και στα έσοδα του ακινήτου.</small>'):'';
 const summary=x=>esc(x.place)+' · '+fmt(x.area)+' τ.μ. · '+esc(typeName(x.type));
 const heading=x=>'<div class="nmHead"><b>'+esc(x.title)+'</b><small>'+summary(x)+'</small><small>'+esc(x.date.split('-').reverse().join('/'))+' · '+(x.url?nmLink(x.url,new URL(x.url).hostname):'Χωρίς εξωτερική πηγή')+'</small></div>';
 const aliasSets=[
  'σαντορινη|θηρα|santorini|thira','athens|αθηνα|αθηναιων','πειραιας|piraeus','κυψελη|kypseli|kipseli','παγκρατι|pagrati|pangrati','messaria|mesaria|μεσσαρια|μεσαρια','οια|oia|ia','πυργος|pyrgos|pirgos','θησσαλονικη|thessaloniki','ρεθυμνο|rethymno','χανια|chania','ηρακλειο|heraklion|iraklio','κρητη|crete','ροδος|rhodes','corfu|kerkyra|κερκυρα|kerkira','naxos|ναξος','παρος|paros','μυκονος|mykonos','καλαματα|kalamata','πατρα|patra|patras','βολος|volos','λαρισα|λαρισσα|larissa|larisa','κορινθος|korinthos|corinth','καβαλα|kavala'
 ].map(s=>s.split('|').map(norm));
 function searchKey(x){
  const words=norm([x.title,x.place,...x.district||[]].join(' ')).split(' ');
  return words.concat(aliasSets.filter(keys=>keys.some(k=>words.includes(k))).flat()).join(' ')
 }
 const assess=x=>nmBuy.assess(x,all(),reg,nmEvidence,nmDate());
 function view(){
  if(demo){$('page').innerHTML='<div class="pagewrap"><h1>Ευκαιρίες</h1><p>Το παράδειγμα είναι χωριστό από τις δικές σας αγγελίες.</p>'+btn('mine','Στα δικά μου ακίνητα','btn primary')+'</div>';return}
  const actions=primary('live','Ζωντανή αναζήτηση')+button('new',I('plus',18)+'Νέα αγγελία')+button('import',I('file-up',18)+'Αρχείο Acre');
  const pages=[['saved','Αγγελίες',buys().length],['targets','Περιοχές'],['plan','Πλάνο',buys().filter(x=>x.status==='plan').length]];
  if(catalog.length)pages.splice(1,0,['catalog','Εισαγωγή',catalog.length]);
  if(!pages.some(([k])=>k===mode))mode='saved';
  $('page').innerHTML='<div class="pagewrap mkPage"><div class="mkTop"><div><h1>Ευκαιρίες</h1><p>Διαλέξτε στόχο και δείτε τι χρειάζεται έλεγχο σε κάθε αγγελία.</p></div>'+
  btn('data',I('shield-check',18)+'Αντίγραφο','link')+'</div><section class="opHead">'+nmOp.picker('op-goal')+'<div id="op-intro">'+nmOp.lead()+'</div></section><div class="mkActions">'+actions+'</div>'+
  '<div class="nmTabs mkViews">'+pages.map(([k,t,n])=>btn('buy-mode',t+(n?'<span class="mkBadge">'+fmt(n)+'</span>':''),'','data-k="'+k+'" aria-pressed="'+(mode===k)+'"')).join('')+'</div>'+
  '<section id="mkDesk"></section><div id="mkRegistry" role="status"></div><p class="mkFine">Οι υποψήφιες αγορές μένουν σε αυτή τη συσκευή. Δεν προστίθενται στα ιδιόκτητα χωρίς επιβεβαίωση. Δεν στέλνουμε προσφορές ή αιτήματα.</p></div>';
  $('op-goal').onchange=()=>{
   nmOp.set(val('op-goal'));$('op-intro').innerHTML=nmOp.lead();
   if($('mk-sort')){$('mk-sort').value='purpose';$('mk-sort').oninput()}
  };
  const marker=$('mkRegistry');
  const ready=()=>{marker.innerHTML='<small>Δηλωμένες μεταβιβάσεις έως '+esc(reg.maxDate.split('-').reverse().join('/'))+' · '+fmt(reg.count)+' εγγραφές</small>'+acreMarket.source()};
  if(reg){ready();desk();return}
  marker.textContent='Φόρτωση μητρώου μεταβιβάσεων…';
  acreMarket.load().then(data=>{reg=data;if(marker.isConnected){ready();desk()}}).catch(()=>{
   if(marker.isConnected){marker.innerHTML='<p>Δεν φορτώθηκε το μητρώο. Διατίθενται οι τοπικές αγγελίες χωρίς αποτίμηση.</p>'+button('reload','Νέα δοκιμή');desk()}
  })
 }
 function desk(){
  if(mode==='targets')return targets();
  if(mode==='plan')return plan();
  const imported=mode==='catalog';
  const pool=imported?catalog:buys();
  if(!pool.length){
   $('mkDesk').innerHTML='<div class="mkStart"><h2>Ποια περιοχή χωρά στον προϋπολογισμό σας;</h2><p>Επιλέξτε διαμέρισμα ή οικόπεδο. Δείτε σε ποιες περιοχές υπάρχουν αρκετές μεταβιβάσεις για να υπολογίσετε ένα όριο αναζήτησης.</p>'+button('targets','Εύρεση περιοχών')+'</div>'+
    '<p>Αν έχετε βρει ακίνητο, πατήστε «Νέα αγγελία». Με το «Αρχείο Acre» μπορείτε να διαλέξετε από αποθηκευμένες αγγελίες.</p>';return
  }
  $('mkDesk').innerHTML=(imported?'<div class="mkNotice">Προσωρινή λίστα · '+fmt(skipped)+' παραλείψεις (διπλά, ελλιπή ή εκτός πεδίου). Αποθηκεύστε μόνο όσα επιλέξετε. '+(selected.length?button('batch','Μεταφορά επιλογών ('+selected.length+')'):'')+button('forget','Καθαρισμός',null,'link')+'</div>':'')+
    '<div class="mkFilters">'+field('Αναζήτηση',inp('mk-query',search,'Περιοχή'))+number('budget','Κόστος έως (€)',budget)+
    field('Ακίνητο',sel('mk-kind',[['','Όλα'],...['apt','house','plot','shop'].map(k=>[k,typeName(k)])],kind))+
    field('Ταξινόμηση',sel('mk-sort',[['recent','Πρόσφατα'],['purpose','Σχετικά με τον στόχο'],['screen','Πρώτα για έλεγχο'],['price','Κόστος'],['net','Ροή μετά τις δόσεις']],sort))+'</div>'+
    check('only','Μόνο με αντιστοίχιση περιοχής',only)+'<div id="mkWhy"></div><div id="mkCount" role="status"></div><div class="mkCards" id="mkRows"></div><div id="mkMore"></div>';
  const indexed=pool.map(x=>({x,key:searchKey(x),c:nmBuy.cost(x)}));
  const update=()=>{
   search=val('mk-query');kind=val('mk-kind');sort=val('mk-sort');budget=val('mk-budget');only=$('mk-only').checked;
   const max=eurosInput(budget),tokens=norm(search).split(' ').filter(Boolean);
   const filtered=indexed.filter(({x,key})=>(!kind||x.type===kind)&&(!only||x.district)&&
    tokens.every(t=>key.includes(t)))
    .filter(({c})=>max===null||c.high!==null&&c.high<=max);
   const priority=sort==='screen',today=nmDate();
   if(priority)for(const v of filtered){
    if(v.day!==today){v.score=nmBuy.screen(v.x,reg,nmEvidence,today);v.day=today}
   }
   const screened=priority?filtered.filter(v=>v.score):[];
   $('mkWhy').innerHTML=priority?box('<b>'+fmt(screened.length)+' με επαρκή στοιχεία · '+fmt(screened.filter(v=>v.score.ratio<=1).length)+' εντός ορίου</b><p>Πρώτα τα διαμερίσματα με το μικρότερο κόστος σε σχέση με το ιστορικό όριο. Απαιτούνται έτος, όροφος, πρόσφατη τιμή, πηγή και στενό δείγμα χωρίς καταγεγραμμένες ενδείξεις κινδύνου. Τα υπόλοιπα ακολουθούν χωρίς βαθμό.</p><small>Οι ενδείξεις αφορούν τη σειρά ανάγνωσης. Ελέγξτε την περιγραφή, τη διαθεσιμότητα, τα δικαιώματα, την κατάσταση και τις διπλές καταχωρίσεις.</small>'):'';
   if(sort==='purpose'){
    for(const v of filtered)v.rule=nmOp.review(v.x,nmOp.current(),today);
    $('mkWhy').innerHTML='<small>Πρώτα όσα αξίζει να ελέγξετε για τον στόχο σας. Η σειρά δεν επιβεβαιώνει δικαίωμα ή απόδοση.</small>'
   }
   filtered.sort((a,b)=>sort==='purpose'?nmOp.order(a.rule,b.rule)||a.x.ask-b.x.ask:priority?(a.score?.ratio??Infinity)-(b.score?.ratio??Infinity):sort==='price'?(a.c.high??Infinity)-(b.c.high??Infinity):sort==='net'?(b.c.down??-Infinity)-(a.c.down??-Infinity):b.x.date.localeCompare(a.x.date));
   $('mkCount').textContent=Number.isNaN(max)?'Ελέγξτε το όριο κόστους.':filtered.length===1?'1 αποτέλεσμα':fmt(filtered.length)+' αποτελέσματα';
   const existing=new Map(all().filter(x=>x.url).map(x=>[x.url,x]));
   $('mkRows').innerHTML=filtered.slice(0,limit).map(({x,c,score})=>{
    const same=imported&&x.url&&existing.get(x.url);
    const warning=same?same.ask!==x.ask?'Διαφορετική τιμή · ελέγξτε την πηγή':'Ήδη στο αρχείο':
     nmBuy.age(x.date,nmDate())>=21?'Χρειάζεται νέα τιμή':x.flags.length?'Ένδειξη κινδύνου':!x.district?'Επιλέξτε περιοχή':!x.checked?'Έλεγχος αγγελίας':x.status==='plan'?'Στο πλάνο':'Αποθηκευμένη';
    return button(imported?'pick':'show','<span class="mkTag">'+esc(warning)+'</span><b>'+esc(x.title)+'</b><small>'+summary(x)+'</small><strong>'+money(c.high??x.ask)+'</strong><small>'+(c.high===null?'Ζητούμενο · λείπουν κόστη':'Με έξοδα και εργασίες · ζητά '+money(x.ask))+'</small>'+
      nmOp.tag(x)+(priority&&score?'<small>'+score.n+' μεταβιβάσεις · όριο κόστους '+money(Math.floor(score.limit))+'</small>':'')+
      (c.down!==null?'<small>Δυσμενής ροή '+money(c.down)+' / έτος</small>':'')+'<small>'+x.date.split('-').reverse().join('/')+'</small>',x,'mkCard')
   }).join('');
   $('mkMore').innerHTML=filtered.length>limit?button('more','Περισσότερα'):'';
   const more=q('[data-a="buy-more"]');if(more)more.onclick=()=>{limit+=24;update()}
  };
  for(const name of ['query','kind','sort','budget','only'])$('mk-'+name).oninput=()=>{limit=24;update()};
  update()
 }
 const areaName=d=>d?[d[2],d[2].includes(d[1])?'':d[1],d[0]].filter(Boolean).join(' · '):'';
 function edit(x,old=null){
  const txt=(k,l)=>field(l,inp('mk-'+k,x[k]||'').replace('maxlength="170"','maxlength="160"'));
  const num=(k,l)=>number(k,l,x[k]);
  const pick=(k,l,rows)=>field(l,sel('mk-'+k,rows,x[k]));
  const moneyFields=pair(num('ask','Ζητούμενη τιμή (€)'),num('price','Δική μου τιμή (€)'),num('rate','Έξοδα (%)'),num('fees','Ελάχιστα έξοδα (€)'))+
   '<small>Το 8% είναι παραδοχή του Acre. Μετρά το μεγαλύτερο από ποσοστό και ελάχιστα έξοδα. Στη γη προστίθεται αποθεματικό 5% με ελάχιστο 5.000 €, χωρίς ανέγερση.</small>'+
   pair(num('low','Εργασίες από (€)'),num('high','Εργασίες έως (€)'))+
   '<small>Βάλτε 0 και στα δύο μόνο αν δεν προβλέπονται εργασίες. Αλλιώς ζητήστε προσφορά. Το κενό σημαίνει άγνωστο κόστος.</small>';
  const finance=pair(num('rent','Ενοίκιο / μήνα (€)'),num('expenses','Λειτουργικά / έτος (€)'),num('vacancy','Κενό (%)'),num('debt','Δόση / μήνα (€)'),num('loan','Ποσό δανείου (€)'),num('cap','Όριο κόστους (€)'),num('target','Στόχος απόδοσης (%)'));
  modal(old?'Αλλαγή αγγελίας':'Νέα αγγελία',
    txt('title','Τίτλος')+field('Δημόσιος σύνδεσμος', '<input id="mk-url" type="url" autocomplete="off" maxlength="1800" value="'+esc(x.url)+'" placeholder="https://">')+
    pair(pick('type','Είδος',['apt','house','plot','shop'].map(k=>[k,typeName(k)])),num('area','Εμβαδόν (τ.μ.)'))+
    txt('place','Πόλη ή τοποθεσία')+
    field('Περιοχή μητρώου',inp('mk-zone',areaName(x.district),'Αναζήτηση περιοχής'))+'<div id="mkZones"></div>'+
    '<div id="mkBuild">'+pair(num('built','Έτος κατασκευής'),num('floor','Όροφος (ισόγειο 0)'))+'</div>'+
    '<div id="mkPlot">'+check('front','Επιβεβαίωσα ότι το οικόπεδο έχει πρόσοψη.',x.front)+'</div>'+
    field('Ημερομηνία τιμής','<input type="date" id="mk-date" max="'+nmDate()+'" value="'+esc(x.date)+'">')+moneyFields+
    disclosure('Ενοίκιο, δάνειο και όρια',finance,x.rent!==null||!!x.loan)+
    pair(pick('right','Δικαίωμα',['unknown','full','bare','use'].map(k=>[k,rightName(k)])),num('share','Ποσοστό (%)'))+
    field('Σημειώσεις','<textarea id="mk-notes" maxlength="1700" rows="2">'+esc(x.notes)+'</textarea>')+
    check('checked','Έλεγξα στην πηγή την περιγραφή, τη ζητούμενη τιμή και τη διαθεσιμότητα.',x.checked)+
    (x.notes?'<small>Οι παραδοχές χρειάζονται επιβεβαίωση με αυτοψία και προσφορά.</small>':'')+
    (x.flags.length?box('Εκκρεμότητες από την εισαγωγή'+list(x.flags)):'')+
    '<div id="mkPreview" role="status"></div>'+error,
    cancel()+primary('save','Αποθήκευση'),'nmDialog mkDialog');
  let district=x.district;
  const zone=$('mk-zone'),results=$('mkZones');
  const suggest=()=>{
   const words=norm(zone.value).split(' ').filter(Boolean);
   const hits=words.length&&reg?acreMarket.searchIndex().filter(d=>words.every(w=>d.text.includes(w))).slice(0,12):[];
   results.innerHTML=hits.map(d=>'<button type="button" class="acreOption" data-zone="'+d.id+'">'+esc(d.label)+'</button>').join('')||
    (words.length?'<small>Δεν επιλέχθηκε περιοχή. Η αγγελία μπορεί να αποθηκευτεί χωρίς σύγκριση.</small>':'')
  };
  zone.oninput=()=>{district=null;suggest()};
  results.onclick=e=>{
   const b=e.target.closest('button[data-zone]');if(!b)return;
   district=[...reg.districts[+b.dataset.zone]];zone.value=areaName(district);results.innerHTML='';$('modal').dataset.changed='yes'
  };
  const read=k=>val('mk-'+k);
  function collect(){
   const plot=read('type')==='plot',item={...x,district,front:plot&&$('mk-front').checked,checked:$('mk-checked').checked};
   for(const k of ['title','type','place','date','right','notes'])item[k]=read(k);
   item.url=nmBuy.address(read('url'));
   if(!item.title)item.title=(typeName(item.type)+' · '+item.place).slice(0,160);
   for(const k of ['low','high','ask','price','rate','fees','rent','expenses','vacancy','debt','loan','cap','target'])item[k]=eurosInput(read(k));
   for(const k of ['area','share','built','floor']){
    const v=read(k);item[k]=(!v||plot&&['built','floor'].includes(k))?null:(k==='area'?areaNum(v,true):readNumber(v))??NaN
   }
   if(old&&old.ask!==item.ask)item.previous=old.ask;
   return nmBuy.validate(item,nmDate())
  }
  function preview(){
   const plot=read('type')==='plot';
   $('mkBuild').hidden=plot;$('mkPlot').hidden=!plot;
   const el=$('mkPreview');
   try{
    const c=nmBuy.cost(collect());
    el.innerHTML=c.high===null?'':box(line('Σύνολο',money(c.low)+' – '+money(c.high))+line('Ίδια κεφάλαια',money(c.cash)))
   }catch{el.textContent=''}
  }
  rememberChanges();preview();
  q('.body',$('modal')).addEventListener('input',refresh);
  function refresh(e){
   if(['mk-ask','mk-url','mk-place','mk-area','mk-type','mk-date'].includes(e.target.id))$('mk-checked').checked=false;
   if(e.target.id==='mk-place'){district=null;zone.value='';results.textContent=''}
   preview()
  }
  q('[data-a="buy-save"]').onclick=()=>{
   try{
    const item=collect(),next=structuredClone(db);
    next.purchases=old?buys().map(row=>row.id===old.id?item:row):[item,...buys()];
    nmBuy.validList([...next.purchases,...db.records.flatMap(p=>p.purchase?[p.purchase]:[])],nmDate());
    if(!commit(next))return warn('Δεν αποθηκεύτηκε. Ελέγξτε τον χώρο και την καρτέλα.');
    mode='saved';search=kind=budget='';only=false;dismiss();render();show(item)
   }catch(e){warn(e.message)}
  }
 }
 function moves(x){
  const home=nmHome(x);
  const a=[{kind:'official',label:'Εντοπίστε το ακίνητο και συγκρίνετε τον τίτλο με την καταχώριση.',href:nmCore.links.registry}];
  if(x.type==='plot')a.push({kind:'official',label:'Επιβεβαιώστε όρους δόμησης και πρόσοψη με μηχανικό.',href:nmCore.links.map});
  if(home&&x.share===100&&x.right==='full'){
   const probe={id:x.id,cc:'GR',type:x.type,rights:[{person:'buyer',right:'full',share:100}]};
   const card=nmCore.propertyPlan({record:probe,personId:'buyer',moves:nmMoves,tools:nmChoices.tools,asOf:nmDate(),
    answers:{event:'buy',firstHomeReview:true,personId:'buyer',recordId:x.id}}).find(c=>c.code==='purchase');
   if(card)a.push(card)
  }else if(home)a.push({kind:'review',label:'Ελέγξτε με συμβολαιογράφο τι ακριβώς μεταβιβάζεται πριν συγκρίνετε φόρο.'});
  a.push({kind:'official',label:'Μετά την απόκτηση, ελέγξτε τη δήλωση Ε9 και τα ποσοστά.',href:nmCore.links.e9});
  return a
 }
 function financial(x,c){
  const pct=v=>v===null?'—':fmt(v)+'%';
  return priceLine(x,c)+line('Συνολικό κόστος',c.high===null?'Εκκρεμεί':money(c.low)+' – '+money(c.high))+
   line('Ίδια κεφάλαια στο άνω όριο',money(c.cash))+line('Προ φόρων και δόσεων / έτος',money(c.income))+
   line('Απόδοση πριν από δόσεις',pct(c.yield))+line('Μετά τις δόσεις / έτος',money(c.net))+
   '<h3>Δυσμενές σενάριο</h3>'+line('Συνολικό κόστος',money(c.stress))+line('Μετά τις δόσεις / έτος',money(c.down))+
   line('Απόδοση πριν από δόσεις',pct(c.badYield))+
   '<small>Εργασίες +20%, ενοίκιο −10%, κενό +5 μονάδες, έξοδα λειτουργίας +10%. Τα ποσά αφορούν ολόκληρο το ακίνητο, πριν από φόρους εισοδήματος. Οι παύλες σημαίνουν ελλιπή στοιχεία.</small>'
 }
 function calculator(){
  const tool=nmChoices.tools.find(t=>t.id==='proti-katoikia');
  return disclosure('Πρώτη κατοικία · φόρος μεταβίβασης','<p>'+esc(tool.stop)+'</p>'+tool.fields.map(f=>f.options?
   field(esc(f.label),sel('tax-'+f.key,[['','Επιλέξτε'],...Object.entries(f.options)],'')):
   field(esc(f.label),inp('tax-'+f.key,'','','inputmode="decimal"'))+(f.hint?'<small>'+esc(f.hint)+'</small>':'')).join('')+
   '<button class="btn primary" id="mkTax">Υπολογισμός</button><div role="status" id="mkTaxResult"></div><small>Το αποτέλεσμα δεν προστίθεται αυτόματα στα έξοδα αγοράς.</small>'+nmLink(tool.links[0].url,'ΑΑΔΕ'))
 }
 function show(x,section='cost'){
  const {c,issues,matched,g}=assess(x),cards=moves(x);
  const status=issues.length?'<div class="mkNotice"><b>Για έλεγχο</b>'+list(issues)+'</div>':'<p>Εντός σεναρίου κόστους. Χρειάζεται ανεξάρτητος νομικός και τεχνικός έλεγχος.</p>';
  const market=section==='market'&&g?acreMarket.outcome(x,{id:g.j},x.built,x.floor)+
   (matched&&matched.price!=null?box(line('Όριο αναζήτησης',money(matched.price))+'<small>'+fmt(matched.rows.length)+' μεταβιβάσεις στο ειδικό δείγμα. '+method(x)+'</small>'):'')+acreMarket.source():'<p>Επιλέξτε περιοχή μητρώου στην «Αλλαγή» για σύγκριση με μεταβιβάσεις.</p>';
  const tabs=[['cost','Κόστος'],['market','Τιμές'],['moves','Κινήσεις'],['choices','Παραθυράκι']];
  const path=nmOp.detail(x,nmOp.current(),true);
  const body=section==='market'?market:section==='moves'?path+cards.map(nmCard).join(''):section==='choices'?path+nmOp.scenario(x)+
   (cards.some(s=>s.compare)?calculator():'')+box(financial(x,c)):
   '<div class="mkTotal"><small>Με έξοδα και ανώτερο κόστος εργασιών</small><strong>'+money(c.high)+'</strong>'+
   (x.previous!=null?'<small>Προηγούμενη ζητούμενη τιμή '+money(x.previous)+'</small>':'')+'</div>'+path+status+financial(x,c)+
   (x.notes?box(esc(x.notes)):'')+'<div class="mkActions">'+button('own','Το απέκτησα',x)+button('remove','Διαγραφή',x,'link danger')+'</div>';
  modal('Υποψήφια αγορά',heading(x)+'<div class="nmTabs">'+tabs.map(([k,t])=>btn('buy-tab',t,'',id(x)+' data-k="'+k+'" aria-pressed="'+(k===section)+'"')).join('')+'</div>'+body+error,
    button('edit','Αλλαγή',x)+primary('toggle',x.status==='plan'?'Εκτός πλάνου':'Στο πλάνο',x),'nmDialog mkDialog');
  if(section==='choices')nmOp.bind(x);
  if(section==='market'&&g&&x.type==='apt')acreMarket.bindZone(x,{id:g.j},x.built,x.floor);
  if($('mkTax')){
   const out=$('mkTaxResult'),tool=nmChoices.tools.find(t=>t.id==='proti-katoikia');
   out.parentElement.oninput=()=>{out.textContent=''};
   $('mkTax').onclick=()=>{
    if(!moves(x).some(c=>c.compare))return warn('Οι πηγές χρειάζονται νέο έλεγχο.');
    try{
     const r=nmChoices.run(tool,Object.fromEntries(tool.fields.map(f=>[f.key,val('tax-'+f.key)])));
     nmResult(out,r.metric,r.value,r.rows,r.insight)
    }catch(e){out.textContent=e.message}
   }
  }
 }
 function method(x){
  return 'Το όριο χρησιμοποιεί τη χαμηλότερη τιμή μεταξύ 25ου εκατοστημορίου, 85% της διαμέσου και '+(x.type==='plot'?'62,2%':'77,5%')+' της διαμέσου, μείον έξοδα και εργασίες. Ιστορικό σενάριο Acre για αναζήτηση, χωρίς πρόβλεψη απόδοσης.'
 }
 function targets(){
  const regionNumber=(k,l,v='')=>field(l,inp('region-'+k,v,'','inputmode="decimal"'));
  const root=$('mkDesk');
  root.innerHTML='<h2>Πού να ψάξω;</h2><p>Δείτε ανώτατη ζητούμενη τιμή ανά περιοχή με τις ίδιες παραδοχές. Τα αποτελέσματα είναι περιοχές αναζήτησης, όχι διαθέσιμα ακίνητα.</p>'+
    '<div class="mkFilters">'+field('Είδος',sel('region-type',[['apt','Διαμέρισμα'],['plot','Οικόπεδο με πρόσοψη']],'apt'))+
    regionNumber('area','Εμβαδόν (τ.μ.)',75)+regionNumber('built','Έτος κατασκευής',1990)+regionNumber('floor','Όροφος',2)+
    field('Εργασίες / τ.μ.',sel('region-works',[['150','150 €'],['500','500 €'],['1200','1.200 €']],'500'))+
    regionNumber('cap','Όριο συνολικά (€)')+field('Περιοχή',inp('region-town','','Όλη η Ελλάδα'))+'</div>'+
    '<div id="mkTargetResults" role="status"></div>';
  const output=$('mkTargetResults');
  let previous='',matches=[],shown=12;
  function refresh(){
   const plot=val('region-type')==='plot',area=areaNum(val('region-area'),true),built=num(val('region-built')),floor=num(val('region-floor')),cap=eurosInput(val('region-cap')),rate=+val('region-works');
   for(const k of ['built','floor','works'])$('region-'+k).closest('label').hidden=plot;
   const bad=s=>{output.textContent=s};
   if(!reg||!nmBuy.fresh(reg,nmDate())||!nmBuy.index(reg,nmEvidence))return bad('Απαιτείται ενημερωμένο μητρώο.');
   if(!Number.isFinite(area)||area<(plot?50:20)||area>(plot?10000:500)||!plot&&(!Number.isInteger(built)||built<1800||built>+nmDate().slice(0,4)||!Number.isInteger(floor)||floor<0||floor>30)||cap!==null&&!(cap>0))return bad('Ελέγξτε εμβαδόν, έτος, όροφο και προϋπολογισμό.');
   const x={...nmBuy.base(),type:plot?'plot':'apt',area,built:plot?null:built,floor:plot?null:floor,front:plot,high:plot?0:Math.ceil(area*rate),low:0,cap};
   const key=JSON.stringify(x);
   if(key!==previous){matches=nmBuy.targets(reg,nmEvidence,nmDate(),x);previous=key}
   const geo=norm(val('region-town')).split(' ').filter(Boolean);
   const max=cap===null?Infinity:nmBuy.maxPrice(x,cap);
   const rows=matches.filter(m=>Math.min(m.price,max)>=5000&&geo.every(w=>acreMarket.searchIndex()[m.j].text.includes(w)));
   output.innerHTML='<h3>'+fmt(rows.length)+' περιοχές</h3><p class="mkFine">Τουλάχιστον 7 μεταβιβάσεις σε 4 μήνες, μία εντός έτους. Έξοδα 8%.'+
    (plot?' Πρόσοψη, εμβαδόν ±20%, επιπλέον 5% με ελάχιστο 5.000 € για τη γη, χωρίς κατασκευή.':' Επιφάνεια ±25%, έτος ±15, αντίστοιχος όροφος.')+' '+method(x)+'</p>'+
    '<div class="mkCards">'+rows.slice(0,shown).map(m=>'<button type="button" class="mkCard" data-target="'+m.j+'"><b>'+esc(areaName(m.district))+'</b><small>'+m.rows.length+' μεταβιβάσεις · διάμεσος '+money(Math.round(m.mid))+'/τ.μ.</small><strong>Έως '+money(Math.min(m.price,max))+'</strong><span>Σύγκριση αγγελίας</span></button>').join('')+'</div>'+
    (rows.length>shown?'<button class="btn outline" id="mkNext">Περισσότερες περιοχές</button>':'');
   if($('mkNext'))$('mkNext').onclick=()=>{shown+=24;refresh()};
   output.onclick=e=>{
    const button=e.target.closest('[data-target]');if(!button)return;
    const m=rows.find(v=>v.j===+button.dataset.target);if(!m)return;
    edit({...x,id:uuid(),date:nmDate(),district:m.district,place:m.district[1],front:false})
   }
  }
  q('.mkFilters',root).oninput=e=>{if(e.target.id==='region-type')$('region-area').value=val('region-type')==='plot'?'300':'75';shown=12;refresh()};
  refresh()
 }
 function plan(){
  const items=buys().filter(x=>x.status==='plan'),root=$('mkDesk');
  if(!items.length){root.innerHTML=box('<h2>Πλάνο αγοράς</h2><p>Ανοίξτε μια αποθηκευμένη αγγελία και πατήστε «Στο πλάνο» για σύγκριση κόστους και ενοικίων.</p>'+button('saved','Στις αγγελίες'));return}
  const group=items.map(x=>({...assess(x),id:x.id,x}));
  const uncertain=items.some(x=>x.share!==100||x.right!=='full'||nmBuy.conflict(x,all()));
  const sum=k=>!uncertain&&group.every(v=>v.c[k]!==null)?group.reduce((n,v)=>n+v.c[k],0):null;
  const owned=valuationRows(db),base=valuationTotal(owned,'net');
  root.innerHTML=box('<h2>'+(items.length===1?'Σενάριο αγοράς':'Αν αποκτήσω και τα '+items.length)+'</h2>'+(uncertain?'<p>Δεν αθροίζουμε αγγελίες με ασαφή δικαιώματα, μερική κυριότητα ή ένδειξη διπλής εγγραφής.</p>':'')+line('Συνολικό κόστος',money(sum('high')))+line('Ίδια κεφάλαια',money(sum('cash')))+
    line('Κόστος σε δυσμενές σενάριο',money(sum('stress')))+line('Ετήσια ροή μετά τις δόσεις',money(sum('down')))+
    '<small>Όλα τα επιλεγμένα σενάρια αθροίζονται για ολόκληρα ακίνητα. Η παύλα δηλώνει ελλιπή στοιχεία.</small>')+
    box('<h3>Υπάρχουσα περιουσία · Oikos</h3>'+line('Καθαρά ενοίκια πριν από δόσεις',money(base.amount))+'<small>'+base.count+' από '+owned.length+' ακίνητα με σαφή πλήρη κυριότητα, αναλογικά με το μερίδιο της οικογένειας. Οι υποψήφιες αγορές παραμένουν χωριστές.</small>')+
    number('plan','Συνολικός προϋπολογισμός αγοράς (€)')+'<div id="mkPlanResult" role="status"></div>'+
    group.map(({x,c,issues})=>box('<b>'+esc(x.title)+'</b>'+line('Συνολικό κόστος',money(c.high))+line('Δυσμενής ροή / έτος',money(c.down))+
     (issues.length?disclosure('Για έλεγχο · '+issues.length,list(issues)):'')+button('show','Προβολή',x))).join('');
  const update=()=>{
   const value=eurosInput(val('mk-plan')),out=$('mkPlanResult');
   if(!(value>0)){out.textContent=value===null?'':'Ελέγξτε τον προϋπολογισμό.';return}
   const result=nmBuy.portfolio(group,value);
   out.innerHTML=box('<b>Υψηλότερη ετήσια ροή εντός ορίου</b>'+
    (!result?'<p>Περιορίστε τις επιλογές για ακριβή υπολογισμό.</p>':!result.ids.length?'<p>Κανένα τεκμηριωμένο σενάριο εντός ορίου.</p>':
     list(result.ids.map(k=>items.find(x=>x.id===k).title))+line('Κόστος',money(result.cost))+line('Ροή μετά τις δόσεις',money(result.cash)))+
    '<small>Σύγκριση μόνο των επιλεγμένων αγγελιών με θετική δυσμενή ροή και χωρίς εκκρεμότητες. Δεν αποτελεί σύσταση αγοράς.</small>')
  };
  $('mk-plan').oninput=update
 }
 function attach(next,key,pid){
  const p=next.records.find(r=>r.id===pid),x=next.purchases?.find(r=>r.id===key);
  if(!p||!x||p.purchase||p.cc!=='GR'||p.type!==x.type||!p.area||shareGap(p)||validRights(p.rights))throw Error('Ελέγξτε ακίνητο, εμβαδόν, δικαιώματα και ποσοστά.');
  if(next.records.some(r=>r!==p&&unitKey(p)&&unitKey(r)===unitKey(p)))throw Error('Το ακίνητο υπάρχει ήδη. Ελέγξτε τον ΚΑΕΚ.');
  p.purchase=structuredClone(x);
  if(x.district&&!p.market?.district&&[norm(displayPlace(p)),norm(p.place)].includes(norm(x.place.split(/ - |,/)[0])))p.market={built:null,floor:null,...p.market,district:[...x.district]};
  next.purchases=next.purchases.filter(r=>r.id!==key);
  validPortfolio({...next,version:4},true)
 }
 function importFile(){
  modal('Εισαγωγή από Acre','<p>Επιλέξτε το αρχείο αγγελιών, αποθηκευμένων επιλογών ή τοπικών συγκρίσεων του Acre σε μορφή JSON. Τα στοιχεία διαβάζονται στη συσκευή σας. Η λίστα αντικαθιστά μόνο την προηγούμενη προσωρινή λίστα.</p>'+
   '<p>Οι ζητούμενες τιμές είναι στιγμιότυπα. Ελέγξτε το πρωτότυπο πριν επιβεβαιώσετε στοιχεία.</p>'+
   field('Αρχείο Acre','<input id="mkFile" type="file" accept=".json,application/json">')+error,
   cancel()+'<button type="button" class="btn primary" id="mkRead">Προβολή</button>','nmDialog');
  const b=$('mkRead');
  b.onclick=()=>workButton(b,async()=>{
   const f=$('mkFile').files[0];
   if(!f||!f.size||f.size>30000000)return warn('Επιλέξτε JSON έως 30 MB.');
   const result=nmExchange.unpack(JSON.parse(await f.text()),reg,nmDate());
   if(!b.isConnected||$('mkFile').files[0]!==f)return;
   if(!result.out.length)return warn('Δεν βρέθηκαν υποστηριζόμενες αγγελίες αγοράς.');
   catalog=result.out;selected=result.selected;skipped=result.skipped;search=budget=kind='';only=false;limit=24;mode='catalog';dismiss();render()
  },()=>'Μη έγκυρο αρχείο Acre. Δεν άλλαξαν τα στοιχεία σας.')
 }
 function action(a,b){
  if(!b.isConnected)return;
  const x=buys().find(t=>t.id===b.dataset.id);
  if(a==='family')return nmExchange.family();
  if(a==='strategy')return nmStrategy.open();
  if(demo)return;
  if(a==='reload')return view();
  if(a==='forget'){clear();return view()}
  if(['mode','saved','targets'].includes(a)){mode=a==='mode'?b.dataset.k:a;limit=24;return view()}
  if(a==='new')return edit({...nmBuy.base(),id:uuid(),date:nmDate()});
  if(a==='import')return importFile();
  if(a==='live')return nmLive.open(edit,reg);
  if(a==='cloud')return nmCloud.open();
  if(a==='batch'&&selected.length){
   const old=portfolio,{next,add,skips}=nmExchange.appendSaved(old,selected,nmDate());
   modal('Επιλογές από Acre','<p>Προσθήκη '+add.length+' αγγελιών, από τις οποίες '+add.filter(v=>v.status==='plan').length+' στο πλάνο. Οι υπάρχουσες εγγραφές παραμένουν ως έχουν. Ελέγξτε ξανά τιμές και δικαιώματα.</p>'+
    (add.length?disclosure('Προς προσθήκη',list(add.map(v=>v.title+' · '+money(v.ask))),true):'')+
    (skips.length?disclosure('Παραλείψεις ('+skips.length+')','<p>Πιθανή διπλή εγγραφή, απουσία πηγής ή υπέρβαση ορίου 500 αγγελιών. Ανοίξτε τυχόν εκκρεμότητες χωριστά.</p>'+list(skips.slice(0,100))):'')+error,
    cancel()+(add.length?'<button class="btn primary" id="mkBatch">Προσθήκη αγγελιών</button>':''),'nmDialog mkDialog');
   if(add.length)$('mkBatch').onclick=()=>{
    if(old!==portfolio||!commit(next,true))return warn('Ελέγξτε την καρτέλα και τον χώρο της συσκευής.');
    selected=[];mode='saved';search=kind=budget='';only=false;dismiss();render();notice('Μεταφέρθηκαν οι επιλογές σας.')
   };
   return
  }
  if(a==='pick'){
   const row=catalog.find(t=>t.id===b.dataset.id);if(!row)return;
   const prior=all().find(t=>t.id===row.id||row.url&&row.url===t.url);
   if(!prior)return edit({...row,flags:[...row.flags],district:row.district&&[...row.district]});
   if(!buys().includes(prior))return detailsOwned(prior);
   if(prior.ask===row.ask)return show(prior);
   modal('Διαφορετική τιμή',heading(row)+line('Αποθηκευμένη',money(prior.ask))+line('Στο αρχείο',money(row.ask))+'<p>Επιβεβαιώστε την πηγή πριν αλλάξετε την αποθηκευμένη αγγελία.</p>',cancel()+button('edit','Έλεγχος τιμής',prior),'nmDialog');return
  }
  if(a==='convert'){
   if(!x)return;
   const marker=b;
   placeLoad.then(()=>{
    if(!marker.isConnected||!buys().includes(x))return;
    review=null;
    const local=x.place.split(/ - |,/)[0].trim();
    const town=matchTown(local,'GR')||matchTown(x.place,'GR');
    pform({cc:'GR',place:town?town[0]:x.place,el:town?town[1]:'',title:x.title,area:x.area,type:x.type,market:{built:x.built,floor:x.floor}},false,x)
   });return
  }
  if(!x)return;
  if(a==='show'||a==='tab')return show(x,b.dataset.k);
  if(a==='edit')return edit(x,x);
  if(a==='own')return modal('Καταχώριση αγοράς',heading(x)+'<p>Προχωρήστε μόνο εφόσον το αποκτήσατε. Συμπληρώστε τα στοιχεία του τίτλου. Η ζητούμενη τιμή και τα υποθετικά ενοίκια δεν καταχωρίζονται ως πραγματικά.</p>',cancel()+primary('convert','Στοιχεία τίτλου',x),'nmDialog');
  if(a==='remove')return modal('Διαγραφή αγγελίας',heading(x)+'<p>Θα αφαιρεθεί από τις αγγελίες και το πλάνο σας.</p>',cancel()+button('delete','Διαγραφή',x,'btn danger'),'nmDialog');
  if(a==='delete'||a==='toggle'){
   const next=structuredClone(db);
   if(a==='delete')next.purchases=next.purchases.filter(y=>y.id!==x.id);
   else next.purchases.find(y=>y.id===x.id).status=x.status==='plan'?'saved':'plan';
   if(commit(next)){dismiss();render();notice(a==='delete'?'Η αγγελία διαγράφηκε.':x.status==='plan'?'Αφαιρέθηκε από το πλάνο.':'Προστέθηκε στο πλάνο.')}
  }
 }
 const detailsOwned=x=>details(db.records.find(p=>p.purchase===x));
 function clear(){nmOp.set('first');selected=[];catalog=[];mode='saved';sort='recent';skipped=0;limit=24;search=budget=kind='';only=false}
 return {invite,acquired,view,action,attach,moves,clear,searchKey}
})();
