'use strict';
// Actual receipts and payments are stored in cents on this device. A row is
// attributed once to a member or to the household. Never apply ownership %.
const ledgerCategories = {
 rent:['in','Rent received','Ενοίκιο'],
 receipt:['in','Other income','Άλλο έσοδο'],
 repairs:['out','Repairs & upkeep','Επισκευές και συντήρηση'],
 bills:['out','Bills & shared costs','Λογαριασμοί και κοινόχρηστα'],
 insurance:['out','Insurance','Ασφάλιση'],
 fees:['out','Management fees','Αμοιβές διαχείρισης'],
 other:['out','Other running cost','Άλλο λειτουργικό έξοδο'],
 tax:['other','Taxes','Φόροι'],
 loan:['other','Loan payment','Δόση δανείου'],
 works:['other','Improvements','Αναβάθμιση ακινήτου']
};
const ledgerFields=['id','date','category','cents','person','name','note'];
const ledgerId=s=>typeof s==='string'&&/^[\w-]{1,60}$/.test(s)&&s!=='new';
const ledgerDate=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&d>='1900-01-01'&&
 Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
function ledgerValid(x){
 if(!Array.isArray(x)||x.length>10000)return false;
 const seen=new Set();
 for(const r of x){
  if(!r||typeof r!=='object'||Array.isArray(r)||Object.keys(r).length!==ledgerFields.length||
   !ledgerFields.every(k=>Object.hasOwn(r,k))||!ledgerId(r.id)||seen.has(r.id)||!ledgerDate(r.date)||
   typeof r.category!=='string'||!Object.hasOwn(ledgerCategories,r.category)||
   !Number.isSafeInteger(r.cents)||r.cents<1||r.cents>1e10||
   typeof r.name!=='string'||r.name.length>512||
   (r.person===''?r.name!=='':!ledgerId(r.person)||!r.name.trim())||
   typeof r.note!=='string'||r.note.length>170||/[\r\n]/.test(r.note))return false;
  seen.add(r.id)
 }
 return true
}
function ledgerCents(raw){
 const s=String(raw).trim().replace(/^€\s*|\s*€$/g,'').trim();
 // A single separator followed by three digits could be thousands or fractions.
 if(/^\d+[.,]\d{3}$/.test(s))return null;
 const n=Math.round(eurosInput(s)*100);
 return n>=1&&n<=1e10?n:null
}
function ledgerRows(data,year,property='',member=''){
 const rows=[];
 for(const p of data.records){
  if(property&&p.id!==property)continue;
  for(const entry of p.ledger||[]){
   if((!year||entry.date.slice(0,4)===String(year))&&(!member||entry.person===member))rows.push({p,entry})
  }
 }
 return rows.sort((a,b)=>b.entry.date.localeCompare(a.entry.date))
}
function ledgerTotals(rows){
 let received=0,paid=0,running=0;
 const categories=new Map(),properties=new Map();
 for(const {p,entry:r} of rows){
  const kind=ledgerCategories[r.category][0],amount=kind==='in'?r.cents:-r.cents;
  if(kind==='in')received+=r.cents;
  else paid+=r.cents;
  if(kind==='out')running+=r.cents;
  categories.set(r.category,(categories.get(r.category)||0)+amount);
  const sum=properties.get(p.id)||{p,received:0,paid:0};
  if(kind==='in')sum.received+=r.cents;
  else sum.paid+=r.cents;
  properties.set(p.id,sum)
 }
 return {count:rows.length,received,paid,net:received-paid,operating:received-running,properties,categories}
}
const ledgerAllowed=()=>demo||account?.owner===true;
const ledgerTitle=()=>T('Income & expenses','Έσοδα και έξοδα');
const ledgerCash=c=>euro(c/100);
const ledgerFamily=()=>T('Household','Οικογένεια');
const ledgerPerson=r=>r.person?(person(r.person)?.name||r.name):ledgerFamily();
const ledgerCategory=k=>{const [type,en,el]=ledgerCategories[k];return (type==='in'?'+ ':'− ')+T(en,el)};
const ledgerLocation=p=>[label(p),displayPlace(p),p.kaek].filter(Boolean).join(' · ');
const ledgerPrivate=()=>demo?T('Example only. Changes reset on reload.','Παράδειγμα. Οι αλλαγές είναι προσωρινές.'):T('On this device only. Keep a backup.','Μόνο σε αυτή τη συσκευή. Κρατήστε αντίγραφο.');
const ledgerAdd=a=>btn(a,I('plus',18)+T('Add entry','Νέα κίνηση'),'btn primary');
function ledgerSummary(t){
 const tile=(title,c)=>'<div><span>'+title+'</span><b>'+(t.count?ledgerCash(c):'—')+'</b></div>';
 return '<div class="ledgerSums">'+tile(T('Received','Εισπράξεις'),t.received)+tile(T('Paid','Πληρωμές'),t.paid)+tile(T('Net cash flow','Υπόλοιπο κινήσεων'),t.net)+'</div>'
}
function ledgerHome(){
 if(!ledgerAllowed()||!db.records.length)return '';
 const year=todayLocal().slice(0,4),member=wealthOwner||'',t=ledgerTotals(ledgerRows(db,year,'',member));
 const scope=member?esc(person(member)?.name):T('Whole family','Όλη η οικογένεια');
 return '<section class="ledgerCard"><div class="ledgerBar"><h3>'+ledgerTitle()+' · '+year+'</h3><span>'+scope+'</span></div>'+
  (t.count?ledgerSummary(t):'<p>'+T('Record rent received or a bill you paid.','Προσθέστε ένα ενοίκιο που λάβατε ή έναν λογαριασμό που πληρώσατε.')+'</p>')+
  (t.count?'<small>'+T('Recorded payments only.','Μόνο καταγεγραμμένες κινήσεις.')+'</small>':'')+
  '<div class="ledgerActions">'+ledgerAdd('ledger-start')+btn('ledger-open',T('View by year','Ανάλυση ανά έτος'),'btn outline')+'</div></section>'
}
function ledgerDetail(p){
 return ledgerAllowed()?btn('ledger-open',I('hand-coins',18)+ledgerTitle(),'btn outline','data-id="'+esc(p.id)+'"'):''
}
let ledgerView,ledgerDraft;
function ledgerBreakdown(t){
 const sums=[...t.categories].map(([k,c])=>'<div class="ledgerLine"><span>'+ledgerCategory(k).slice(2)+'</span><b>'+ledgerCash(c)+'</b></div>').join('');
 const operating='<div class="ledgerLine"><span>'+T('Operating surplus','Λειτουργικό αποτέλεσμα')+'</span><b>'+ledgerCash(t.operating)+'</b></div><small>'+
  T('Receipts less running costs, before taxes, loan payments and improvements. Net cash flow deducts all payments.','Εισπράξεις μείον λειτουργικά έξοδα, πριν από φόρους, δόσεις και αναβαθμίσεις. Το υπόλοιπο αφαιρεί όλες τις πληρωμές.')+'</small>';
 const byProperty=[...t.properties.values()].map(({p,received,paid})=>btn('ledger-property','<span>'+assetTitle(p)+'<small>'+assetSubtitle(p)+'</small><small>'+T('In','Έσοδα')+' '+ledgerCash(received)+' · '+T('Out','Έξοδα')+' '+ledgerCash(paid)+'</small></span><b>'+ledgerCash(received-paid)+'</b>','ledgerLine','data-id="'+esc(p.id)+'"')).join('');
 return (!ledgerView.property?'<details><summary>'+T('By property','Ανά ακίνητο')+'</summary>'+byProperty+'</details>':'')+
  '<details><summary>'+T('Categories & operating surplus','Κατηγορίες και λειτουργικό αποτέλεσμα')+'</summary>'+sums+operating+'</details>'
}
function ledgerItem({p,entry:r}){
 const c=ledgerCategories[r.category][0]==='in'?r.cents:-r.cents;
 const date=r.date.split('-').reverse().join('/');
 return btn('ledger-edit','<span><strong>'+ledgerCategory(r.category).slice(2)+'</strong><small>'+date+' · '+esc(ledgerPerson(r))+'</small>'+
 (!ledgerView.property?'<small>'+assetTitle(p)+'</small>':'')+(r.note?'<small>'+esc(r.note)+'</small>':'')+'</span><b>'+(c>0?'+':'')+ledgerCash(c)+' '+I('pencil',15)+'</b>',
 'ledgerLine','data-id="'+esc(p.id)+'" data-row="'+esc(r.id)+'"')
}
function ledgerList(){
 ledgerDraft=null;
 const v=ledgerView,years=new Set([todayLocal().slice(0,4),v.year]);
 const members=new Map(db.people.map(m=>[m.id,m.name]));
 for(const p of db.records)for(const r of p.ledger||[]){
  years.add(r.date.slice(0,4));
  if(r.person&&!members.has(r.person))members.set(r.person,r.name)
 }
 if(v.member&&!members.has(v.member))v.member='';
 if(v.property&&!getProperty(v.property))v.property='';
 const rows=ledgerRows(db,v.year,v.property,v.member),t=ledgerTotals(rows);
 const filters='<div class="ledgerFilters">'+field(T('Year','Έτος'),sel('ledgerYear',[...years].sort().reverse().map(y=>[y,y]),v.year))+
 field(T('For','Για'),sel('ledgerMember',[['',T('Whole family','Όλη η οικογένεια')],...members],v.member))+'</div>'+
 field(T('Property','Ακίνητο'),sel('ledgerProperty',[['',T('All properties','Όλα τα ακίνητα')],...db.records.map(p=>[p.id,ledgerLocation(p)])],v.property));
 const scope=v.member?T('Only entries assigned to this person.','Μόνο οι κινήσεις αυτού του προσώπου.'):T('All family entries, counted once.','Όλες οι οικογενειακές κινήσεις, από μία φορά.');
 const content=rows.length?ledgerSummary(t)+ledgerBreakdown(t)+'<h3>'+T('Entries','Κινήσεις')+' · '+rows.length+'</h3>'+
 rows.slice(0,v.limit).map(ledgerItem).join('')+(v.limit<rows.length?btn('ledger-more',T('Show more','Περισσότερες κινήσεις'),'btn outline'):''):
 '<p>'+T('No payments recorded for this selection.','Δεν έχουν καταγραφεί κινήσεις για αυτή την επιλογή.')+'</p>';
 modal(ledgerTitle(),'<div class="ledgerBody">'+filters+'<small>'+scope+' '+ledgerPrivate()+'</small>'+content+'</div>',
 (v.origin&&getProperty(v.origin)?btn('detail',T('Property','Ακίνητο'),'btn outline','data-id="'+esc(v.origin)+'"'):'')+'<span class="spacer"></span>'+ledgerAdd('ledger-add'));
 $('modal').onchange=e=>{
  v.year=val('ledgerYear');v.property=val('ledgerProperty');v.member=val('ledgerMember');v.limit=40;
  ledgerList();$(e.target.id)?.focus({preventScroll:true})
 }
}
function ledgerForm(pid='',id=''){
 const e=id&&getProperty(pid)?.ledger?.find(r=>r.id===id);
 if(id&&!e)return;
 const v=ledgerView,property=pid||v.property||(db.records.length===1?db.records[0].id:'');
 const member=e?e.person:(person(v.member)?v.member:'');
 const people=db.people.map(m=>[m.id,m.name]);
 if(e?.person&&!person(e.person))people.push([e.person,e.name]);
 ledgerDraft={pid,id,original:e?JSON.stringify(e):'',name:e?.name,member};
 const choices=[['',T('Select a property','Επιλέξτε ακίνητο')],...db.records.map(p=>[p.id,ledgerLocation(p)])];
 const date='<input id="ledgerDate" type="date" min="1900-01-01" max="'+todayLocal()+'" value="'+(e?.date||todayLocal())+'">';
 const amount=inp('ledgerAmount',e?String(e.cents/100).replace('.',lang==='el'?',':'.'):'',lang==='el'?'0,00':'0.00','inputmode="decimal"');
 const remove=e?'<details><summary>'+T('Delete entry','Διαγραφή κίνησης')+'</summary><p>'+T('Remove this payment of ','Να διαγραφεί η κίνηση των ')+ledgerCash(e.cents)+'?</p>'+
  btn('ledger-remove',T('Yes, delete','Ναι, διαγραφή'),'btn danger')+'</details>':'';
 modal(e?T('Edit entry','Αλλαγή κίνησης'):T('New entry','Νέα κίνηση'),
  '<div class="ledgerBody">'+field(T('Property','Ακίνητο'),sel('ledgerTarget',choices,property))+
  field(T('Category','Κατηγορία'),sel('ledgerKind',Object.keys(ledgerCategories).map(k=>[k,ledgerCategory(k)]),e?.category||'rent'))+
  '<div class="ledgerInputs">'+field(T('Amount (€)','Ποσό (€)'),amount)+field(T('Payment date','Ημερομηνία'),date)+'</div>'+
  field(T('For','Για'),sel('ledgerFor',[['',ledgerFamily()],...people],member))+
  '<small>'+T('Enter only the amount received or paid. No automatic split.','Γράψτε μόνο το ποσό που εισπράξατε ή πληρώσατε. Δεν γίνεται επιμερισμός.')+' '+ledgerPrivate()+'</small>'+
  field(T('Note (optional)','Σημείωση (προαιρετικά)'),inp('ledgerNote',e?.note||''))+
  '<div id="ledgerDuplicate" hidden><label><input id="ledgerRepeat" type="checkbox"> '+T('A similar payment exists. Save this one separately.','Υπάρχει παρόμοια κίνηση. Να αποθηκευτεί και αυτή ξεχωριστά.')+'</label></div>'+error+remove+'</div>',
  cancel()+'<span class="spacer"></span>'+btn('ledger-save',I('check',16)+T('Save','Αποθήκευση'),'btn primary'));
 rememberChanges();
 const reset=e=>{
  if(e.target.id!=='ledgerRepeat'){$('ledgerDuplicate').hidden=true;$('ledgerRepeat').checked=false}
 };
 $('ledgerTarget').closest('.ledgerBody').oninput=reset
}
function ledgerSave(remove=false){
 const draft=ledgerDraft;
 if(!draft||!$('ledgerTarget')||(!draft.id&&remove))return;
 const next=structuredClone(db),source=next.records.find(p=>p.id===draft.pid);
 const old=draft.id&&source?.ledger?.find(r=>r.id===draft.id);
 if(draft.id&&(!old||JSON.stringify(old)!==draft.original))return warn(T('Entry changed. Reopen it.','Η κίνηση άλλαξε. Ανοίξτε την ξανά.'));
 const v={...ledgerView};
 if(old){
  source.ledger=source.ledger.filter(r=>r.id!==draft.id);
  if(!source.ledger.length)delete source.ledger
 }
 if(!remove){
  const p=next.records.find(p=>p.id===val('ledgerTarget'));
  if(!p)return warn(T('Choose a property.','Επιλέξτε ακίνητο.'));
  const cents=ledgerCents(val('ledgerAmount')),date=val('ledgerDate'),member=val('ledgerFor');
  if(!cents)return warn(T('Enter a positive amount without thousands separators, up to 100 million euros and two decimals.','Δώστε θετικό ποσό χωρίς διαχωριστικά χιλιάδων, έως 100 εκατ. ευρώ και δύο δεκαδικά.'));
  if(!ledgerDate(date)||date>todayLocal())return warn(T('Choose a payment date up to today.','Επιλέξτε ημερομηνία πληρωμής έως σήμερα.'));
  const name=member?(person(member)?.name||(member===draft.member?draft.name:'')):'';
  const entry={id:draft.id||uuid(),date,cents,category:val('ledgerKind'),person:member,name,note:val('ledgerNote')};
  const items=p.ledger||[];
  if(items.some(r=>r.date===date&&r.person===member&&r.category===entry.category&&r.cents===cents)&&!$('ledgerRepeat').checked){
   $('ledgerDuplicate').hidden=false;
   $('ledgerRepeat').focus();
   return warn(T('Confirm the second payment before saving.','Επιβεβαιώστε τη δεύτερη κίνηση πριν την αποθήκευση.'))
  }
  p.ledger=[entry,...items];
  if(!ledgerValid(p.ledger))return warn(T('Check the entry and try again.','Ελέγξτε την κίνηση και δοκιμάστε ξανά.'));
  if(v.member&&v.member!==member)v.member='';
  if(v.property)v.property=p.id;
  v.year=date.slice(0,4)
 }
 if(!commit(next,false))return warn(T('The change was not saved. Check storage and reload.','Η αλλαγή δεν αποθηκεύτηκε. Ελέγξτε τον χώρο και ανανεώστε τη σελίδα.'));
 ledgerDraft=null;ledgerView=v;
 dismiss();render();ledgerList()
}
function ledgerAction(a,b){
 if(!ledgerAllowed())return;
 const id=b.dataset.id||'';
 if(a==='ledger-open'||a==='ledger-start'){
  if(!db.records.length||id&&!getProperty(id))return;
  ledgerView={year:todayLocal().slice(0,4),property:id,member:id?'':wealthOwner||'',origin:id,limit:40};
  return a==='ledger-start'?ledgerForm():ledgerList()
 }
 if(!ledgerView)return;
 if(a==='ledger-add')return ledgerForm();
 if(a==='ledger-edit')return ledgerForm(id,b.dataset.row);
 if(a==='ledger-save'||a==='ledger-remove')return ledgerSave(a==='ledger-remove');
 if(a==='ledger-property'){ledgerView.property=id;ledgerView.limit=40;return ledgerList()}
 if(a==='ledger-more'){
  const from=ledgerView.limit;
  ledgerView.limit+=40;
  ledgerList();qa('.ledgerBody [data-a="ledger-edit"]')[from]?.focus()
 }
}
