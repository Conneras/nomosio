'use strict';
// A single plan per property/right. Extra facts belong to the selected person.
// They are never appended to URLs or the unprotected interchange format.
const nmUses=[['','Δεν έχει δηλωθεί'],['primary','Κύρια κατοικία'],['long','Μακροχρόνια μίσθωση'],['short','Βραχυχρόνια μίσθωση'],['vacant','Κενό'],['other','Άλλη χρήση']];
const nmEvents=[['','Κανένα'],['change','Μεταβολή το 2026'],['gift','Γονική παροχή ή δωρεά'],['inheritance','Κληρονομιά'],['buy','Εξετάζω αγορά πρώτης κατοικίας'],['damage','Φυσική καταστροφή']];
const nmInsurance=[['','Δεν γνωρίζω'],['yes','Ναι'],['no','Όχι']];
const nmHome=p=>['apt','house'].includes(p.type);
const nmOptions=p=>({
 use:nmUses.filter(([v])=>nmHome(p)||!['primary','short','vacant'].includes(v)),
 event:nmEvents.filter(([v])=>nmHome(p)||!['buy','damage'].includes(v)),
 insurance:nmHome(p)?nmInsurance:[nmInsurance[0]]
});
function nmValid(data,p){
 const obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
 const opts=nmOptions(p);
 return obj(data)&&Object.entries(data).every(([id,a])=>p.rights.some(r=>r.person===id)&&obj(a)&&
   Object.keys(a).length===3&&Object.entries(opts).every(([k,list])=>Object.hasOwn(a,k)&&list.some(([v])=>v===a[k])))
}
const nmCalendar=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Athens',year:'numeric',month:'2-digit',day:'2-digit'});
const nmDate=()=>nmCalendar.format(new Date());
const nmPick=p=>p.rights.find(r=>owners.includes(r.person))?.person||p.rights[0].person;
const nmFact=(p,id)=>Object.hasOwn(p.nomosio||{},id)?p.nomosio[id]:{use:'',event:'',insurance:''};
function nmContext(p,id,confirm={}){
 const a=nmFact(p,id);
 return {record:p,personId:id,asOf:nmDate(),moves:nmMoves,tools:nmChoices.tools,
   answers:{use:a.use,primary:a.use==='primary',event:a.event,firstHomeReview:a.event==='buy',damage:a.event==='damage',
     ...(a.event==='change'?{changedYear:2026}:{}),insured:a.insurance?a.insurance==='yes':null,
     ...confirm,recordId:p.id,personId:id}}
}
function nmPlan(p,id){
 const cards=nmCore.propertyPlan(nmContext(p,id));
 if(p.cc==='GR'&&!cards.some(c=>['verify','change','e9'].includes(c.code)))
   cards.push({kind:'official',code:'verify',label:'Συγκρίνετε το Ε9 με τον τίτλο και τα ποσοστά σας.',href:nmCore.links.e9});
 return cards
}
const nmAttr=(p,id)=>'data-id="'+esc(p.id)+'" data-person="'+esc(id)+'"';
// Suggest a guide automatically without treating a documented building type
// as evidence of actual insurance or a recent change in legal status.
function nmSuggestion(p,id,cards){
 const step=cards.find(c=>['reconcile','capacity','country'].includes(c.code))||
   cards.find(c=>c.kind==='guide')||cards.find(c=>['rent','short','terms'].includes(c.code));
 if(step)return step;
 const check=cards.some(c=>c.code==='policy');
 const a=nmFact(p,id);
 const probe=check?{insured:true}:!a.event&&nmDate().startsWith('2026-')?{changedYear:2026}:null;
 if(probe){
  const g=nmCore.propertyPlan(nmContext(p,id,probe)).find(c=>c.kind==='guide');
  if(g)return {...g,kind:'prompt',label:check?'Ασφαλισμένη κατοικία; Ελέγξτε τη μείωση ΕΝΦΙΑ.':'Υπήρξε αλλαγή το 2026; Ελέγξτε το Ε9.'}
 }
 return cards[0]
}
function nmShortcut(p,withHint=false){
 const id=nmPick(p),a=nmAttr(p,id);
 const step=withHint&&nmSuggestion(p,id,nmPlan(p,id));
 const hint=step?'<small>'+esc(step.label)+'</small>':'';
 return '<div class="nmShortcut">'+hint+btn('nm-moves','Κινήσεις','',a)+btn('nm-choice','Παραθυράκι','',a)+'</div>'
}
function nmEntry(p){
 const id=nmPick(p),cards=nmPlan(p,id);
 const top=nmSuggestion(p,id,cards);
 return '<section class="nmEntry"><strong>Νομόσιο</strong><p>'+esc(top.label)+'</p>'+nmShortcut(p)+'</section>'
}
function nmLink(href,label){
 if(!href||!/^https:\/\/|^\/(kiniseis|parathyraki)\/#/.test(href))return '';
 return '<a href="'+esc(href)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+' ↗</a>'
}
function nmCard(card){
 const guide=card.kind==='guide'&&nmMoves.find(g=>g.id===nmCore.guides[card.code]);
 const source=guide?.sources?.[0];
 return '<div class="nmCard"><b>'+esc(card.label)+'</b>'+
   (guide?'<ol>'+guide.todo.map(s=>'<li>'+esc(s)+'</li>').join('')+'</ol><small>Έλεγχος πηγών '+esc(guide.checkedOn.split('-').reverse().join('/'))+'</small>':'')+
   '<div class="nmLinks">'+nmLink(card.href,guide||card.kind==='prompt'?'Οδηγός':card.kind==='official'?'Επίσημη υπηρεσία':'Έλεγχος στην πηγή')+
   nmLink(source?.url,'Πηγή')+nmLink(card.compare,'Άνοιγμα σύγκρισης')+'</div></div>'
}
function nmMovesView(p,id,cards){
 const a=nmFact(p,id),o=nmOptions(p);
 const facts=p.cc==='GR'?'<div class="nmFacts" id="nmFacts">'+field('Χρήση',sel('nmUse',o.use,a.use))+
  (nmHome(p)?field('Ασφάλιση',sel('nmInsurance',o.insurance,a.insurance)):'')+
  field('Τι έχει συμβεί ή τι σχεδιάζετε;',sel('nmEvent',o.event,a.event))+
  '<small>Προαιρετικά στοιχεία για αυτό το πρόσωπο. Οι αλλαγές αποθηκεύονται εδώ.</small></div>':'';
 const sorted=[...cards].sort((a,b)=>nmPriority(a)-nmPriority(b));
 const routes=sorted.filter(c=>!['use','policy'].includes(c.code));
 const suggested=nmSuggestion(p,id,cards);
 if(suggested.kind==='prompt')routes.unshift(suggested);
 const lease=nmCanLease(p,id,cards);
 return facts+'<div class="nmCards">'+(lease?btn('nm-choice','Σύγκριση για μακροχρόνια μίσθωση →','btn primary',nmAttr(p,id)):'')+
   routes.map(nmCard).join('')+'</div><small>Οι προτάσεις χρειάζονται επιβεβαίωση. Ελέγξτε τους όρους και τις ημερομηνίες στην πηγή πριν ενεργήσετε.</small>'
}
function nmPriority(c){return ['reconcile','capacity'].includes(c.code)?0:c.kind==='guide'?1:['rent','short','terms'].includes(c.code)?2:3}
function nmCanLease(p,id,cards){
 return p.cc==='GR'&&nmHome(p)&&['short','vacant'].includes(nmFact(p,id).use)&&!cards.some(c=>['reconcile','capacity'].includes(c.code))
}
function nmAction(action,b){
 const p=getProperty(b.dataset.id),id=b.dataset.person;
 if(!p||!p.rights.some(r=>r.person===id))return;
 nmOpen(p,id,action==='nm-choice')
}
function nmOpen(p,id,choice){
 const cards=nmPlan(p,id),attrs=nmAttr(p,id);
 const people=[...new Set(p.rights.map(r=>r.person))].map(k=>[k,person(k).name]);
 const right=p.rights.filter(r=>r.person===id).map(r=>rightName(r.right)+(r.share==null?'':' · '+fmt(r.share)+'%')).join(' / ');
 const scope='<div class="nmHead"><b>'+esc(label(p))+'</b><small>'+esc(displayPlace(p))+(p.area?' · '+fmt(p.area)+' τ.μ.':'')+'</small>'+
   (people.length>1?field('Για ποιον;',sel('nmOwner',people,id)):'<strong>'+esc(people[0][1])+'</strong>')+'<small>'+esc(right)+'</small></div>';
 const tab=(v,title)=>btn(v?'nm-choice':'nm-moves',title,'',attrs+' aria-pressed="'+(v===choice)+'"');
 modal(choice?'Παραθυράκι':'Κινήσεις',scope+'<div class="nmTabs">'+tab(false,'Κινήσεις')+tab(true,'Παραθυράκι')+'</div>'+
  (choice?nmCompare(p,id,cards):nmMovesView(p,id,cards))+error,
  btn('detail',I('chevron-left',18)+'Στο ακίνητο','btn outline',attrs),'nmDialog');
 if($('nmOwner'))$('nmOwner').onchange=()=>nmOpen(p,val('nmOwner'),choice);
 if($('nmFacts'))$('nmFacts').onchange=e=>{
   const focus=e.target.id,scroll=q('.body',$('modal')).scrollTop;
   const facts={use:val('nmUse'),event:val('nmEvent'),insurance:val('nmInsurance')};
   const next=structuredClone(db),item=next.records.find(r=>r.id===p.id);
   item.nomosio={...item.nomosio,[id]:facts};
   if(!nmValid(item.nomosio,item)||!commit(next)){nmOpen(p,id,false);return}
   render();nmOpen(item,id,false);q('.body',$('modal')).scrollTop=scroll;$(focus)?.focus({preventScroll:true})
 };
 if(choice)nmBind(p,id)
}
const nmAmount=(key,title,value='')=>field(title,inp('nm-'+key,value,'','inputmode="decimal"'));
const nmCheck=(key,title)=>'<label class="nmCheck"><input id="nm-'+key+'" type="checkbox"><span>'+esc(title)+'</span></label>';
function nmLease(p,id){
 const a=nmFact(p,id);
 const tool=nmChoices.tools.find(t=>t.id==='kleisto-spiti');
 const g=nmMoves.find(m=>m.id===tool?.move);
 const today=nmDate();
 if(!tool||!g||g.kind==='pending'||g.until<today||g.checkedOn>today||!(Date.parse(today)-Date.parse(g.checkedOn)<=31*86400000))
  return '<p>Η σύγκριση 36 μηνών χρειάζεται ενημέρωση πηγών.</p>';
 if(!Number.isFinite(p.area)||p.area<=0)return '<p>Συμπληρώστε πρώτα το εμβαδόν της κατοικίας.</p>';
 const fields=Object.fromEntries(tool.fields.map(f=>[f.key,f]));
 const use=a.use==='vacant'?'empty':'short';
 return '<details class="nmSpecial" open><summary>Μακροχρόνια μίσθωση · 36 μήνες</summary>'+
  '<p>Σενάριο με απαλλαγή, εφόσον πληρούνται όλοι οι όροι. '+esc(tool.stop)+'</p>'+
  nmCheck('naturalPerson','Ο εκμισθωτής είναι φυσικό πρόσωπο.')+
  nmCheck('scopeConfirmed','Η σύγκριση αφορά ολόκληρη την κατοικία.')+
  nmCheck('areaConfirmed','Επιβεβαιώνω την επιφάνεια των '+fmt(p.area)+' τ.μ.')+
  nmCheck('historyConfirmed',fields.history.options[use]+' (έλεγχος δηλώσεων).')+
  nmCheck('termsConfirmed',fields.terms.label+' '+fields.terms.options.yes+'.')+
  '<div class="nmPair">'+['kids','rent','cost','repair','alternative'].map(k=>nmAmount(k,esc(fields[k].label))).join('')+'</div>'+
  '<small>'+esc(fields.alternative.hint)+'</small><button type="button" class="btn primary" id="nmLease">Σύγκριση 36 μηνών</button>'+
  '<div role="status" id="nmLeaseResult"></div><div class="nmLinks">'+nmLink('/kiniseis/#mv-'+g.id,'Προϋποθέσεις')+nmLink(tool.links[0].url,'Πηγή')+'</div></details>'
}
function nmCompare(p,id,cards){
 const given=k=>Number.isFinite(p.money?.[k])?String(p.money[k]).replace('.',','):'';
 const buy=cards.find(c=>c.code==='purchase'&&c.compare);
 const issue=cards.find(c=>c.code==='reconcile');
 if(issue)return nmCard(issue)+'<p>Διορθώστε πρώτα τα στοιχεία με την επιλογή «Αλλαγή» στο ακίνητο.</p>';
 const special=nmCanLease(p,id,cards)?nmLease(p,id):'';
 return (buy?'<div class="nmLinks">'+nmLink(buy.compare,'Υπολογισμός για πρώτη κατοικία')+'</div>':'')+special+
  '<section class="nmGeneric"><h3>Τωρινή ή νέα χρήση;</h3>'+
  '<p>Σύγκριση για ολόκληρο το ακίνητο, πριν από φόρους και δάνεια. Βάλτε ετήσια ποσά σε ευρώ και 0 όπου δεν υπάρχει ποσό.</p>'+
  (given('rent')||given('cost')?'<small>Τα διαθέσιμα ποσά προέρχονται από την εκτίμησή σας. Ελέγξτε τα πριν συνεχίσετε.</small>':'')+
  '<div class="nmPair">'+nmAmount('current','Έσοδα τώρα',given('rent'))+nmAmount('expenses','Έξοδα τώρα',given('cost'))+
  nmAmount('next','Νέα έσοδα')+nmAmount('costYear','Νέα έξοδα')+'</div>'+
  nmAmount('work','Εφάπαξ κόστος αλλαγής')+
  '<button class="btn primary" type="button" id="nmAnnual">Σύγκριση έτους</button>'+
  '<div role="status" id="nmResult"></div><small>Οι δοκιμές μένουν προσωρινά σε αυτή την οθόνη. Δεν αλλάζουν τα οικονομικά σας.</small></section>'
}
function nmResult(el,title,amount,rows=[],note=''){
 el.innerHTML='<div class="nmResult"><span>'+esc(title)+'</span>'+(amount===null?'':'<strong>'+esc(nmChoices.euro(amount))+'</strong>')+
  rows.map(([l,v])=>'<p>'+esc(l)+' <b>'+esc(v)+'</b></p>').join('')+'<small>'+esc(note)+'</small></div>';
 el.scrollIntoView({block:'nearest'})
}
function nmBind(p,id){
 const read=k=>val('nm-'+k);
 function bind(button,out,fn){
  if(!$(button))return;
  const el=$(out);
  el.parentElement.addEventListener('input',()=>{el.textContent=''});
  $(button).onclick=()=>{try{fn(el)}catch(e){
    el.textContent=e.message;el.scrollIntoView({block:'nearest'})
  }}
 }
 bind('nmAnnual','nmResult',el=>{
  const r=nmChoices.compareProperty({current:read('current'),expenses:read('expenses'),next:read('next'),cost:read('costYear'),work:read('work')});
  const note=r.months===null?'Με σταθερά ποσά δεν αποσβένεται το αρχικό κόστος.':r.months?'Απόσβεση σε '+r.months+' μήνες με ομοιόμορφη ροή εσόδων και εξόδων.':'Χωρίς αρχική δαπάνη.';
  nmResult(el,r.first===0?'Ισοδύναμες επιλογές το πρώτο έτος':r.first>0?'Περισσότερα με τη νέα χρήση το πρώτο έτος':'Λιγότερα με τη νέα χρήση το πρώτο έτος',Math.abs(r.first),
   [['Τώρα ανά έτος',nmChoices.euro(r.now)],['Μετά την αλλαγή ανά έτος',nmChoices.euro(r.proposed)],['Διαφορά από το δεύτερο έτος',nmChoices.euro(r.annual)]],note)
 });
 bind('nmLease','nmLeaseResult',el=>{
  const flags=Object.fromEntries(['naturalPerson','scopeConfirmed','areaConfirmed','historyConfirmed','termsConfirmed'].map(k=>[k,$('nm-'+k).checked]));
  if(!Object.values(flags).every(Boolean))throw Error('Επιβεβαιώστε πρώτα τους πέντε όρους. Για αμφιβολίες συμβουλευτείτε λογιστή.');
  const raw={history:nmFact(p,id).use==='vacant'?'empty':'short',terms:'yes',kids:read('kids'),rent:read('rent'),cost:read('cost'),repair:read('repair'),alternative:read('alternative')};
  const r=nmCore.leaseScenario(nmContext(p,id,{...flags,wantsLong:true}),raw,nmChoices.run);
  nmResult(el,r.metric,r.valueCents,r.rows,r.insight)
 })
}
