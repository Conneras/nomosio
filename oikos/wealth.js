'use strict';
// Values are property-level estimates in EUR. Never extrapolate missing rights or amounts.
const amountFields=['value','debt','rent','cost'];
function eurosInput(v){
 let raw=String(v??'').trim().replace(/^€\s*|\s*€$/g,'').trim();
 if(!raw)return null;
 if(!/^\d+(?:[.,]\d{1,2})?$/.test(raw)){
  if(/^\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?$/.test(raw))raw=raw.replace(/\./g,'');
  else if(/^\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?$/.test(raw))raw=raw.replace(/,/g,'');
  else if(/^\d{1,3}(?:[ \u00a0\u202f]\d{3})+(?:[.,]\d{1,2})?$/.test(raw))raw=raw.replace(/\s/g,'');
  else return NaN
 }
 const x=Number(raw.replace(',','.'));
 return x<=1e11?x:NaN
}
function goodMoney(f){
 return f&&typeof f==='object'&&amountFields.every(k=>f[k]===null||Number.isFinite(f[k])&&f[k]>=0&&f[k]<=1e11&&Math.abs(f[k]*100-Math.round(f[k]*100))<.005)
 && (f.value===null||f.value>0)&&typeof f.date==='string'&&/^\d{4}-\d\d-\d\d$/.test(f.date)&&Number.isFinite(Date.parse(f.date))&&new Date(f.date).toISOString().slice(0,10)===f.date
}
const roundCash=n=>Math.round((n+Number.EPSILON)*100)/100;
function ownershipFraction(p,id){
 if(!p.rights.length||validRights(p.rights)||p.rights.some(r=>r.right!=='full'||r.share==null))return null;
 const sum=p.rights.filter(r=>!id||id===r.person).reduce((a,r)=>a+r.share,0);
 return Math.min(1,sum/100)
}
function valuationRows(data,id=''){
 const repeated=repeatedProperties(data.records);
 return data.records.filter(p=>!id||p.rights.some(r=>r.person===id)).map(p=>{
  const duplicate=repeated(p),share=duplicate?null:ownershipFraction(p,id);
  const f=goodMoney(p.money)?p.money:{},has=key=>share!==null&&Number.isFinite(f[key]);
  const part=n=>roundCash(n*share);
  return {p,share,duplicate:!!duplicate,value:has('value')?part(f.value):null,equity:has('value')&&has('debt')?part(f.value-f.debt):null,
   net:has('rent')&&has('cost')?part(f.rent-f.cost):null,date:f.date||''}
 })
}
function valuationTotal(rows,field){
 const covered=rows.filter(r=>r[field]!=null);
 return {amount:covered.length?roundCash(covered.reduce((n,r)=>n+r[field],0)):null,count:covered.length}
}
function valuationPlaces(rows){
 const places=new Map();
 for(const row of rows)if(row.value!==null){
  const k=placeKey(row.p);
  if(!places.has(k))places.set(k,{p:row.p,value:0,n:0});
  let r=places.get(k);r.value+=row.value;r.n++
 }
 return [...places.values()].sort((a,b)=>b.value-a.value)
}
function euro(n){
 if(n==null)return '—';
 return new Intl.NumberFormat(lang==='el'?'el-GR':'en-IE',{style:'currency',currency:'EUR',minimumFractionDigits:0,maximumFractionDigits:2}).format(n)
}
const moneyTitles=()=>[T('Estimated value','Εκτιμώμενη αξία'),T('Loan balance','Υπόλοιπο δανείου'),T('Annual rent received','Ετήσια έσοδα από ενοίκια'),T('Annual operating costs','Ετήσια έξοδα λειτουργίας')];
const annualNet=()=>T('Annual net rent','Καθαρά ενοίκια ανά έτος');
const equityTitle=()=>T('Equity','Αξία μείον δάνεια');
const todayLocal=()=>{const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10)};
const assetTitle=p=>esc(p.title||p.address||typeName(p.type));
const assetSubtitle=p=>esc(displayPlace(p))+(p.area?' · '+fmt(p.area)+' m²':'');
function estimatedIssue(r){
 return r.duplicate?repeatLabel(r.p):r.share===null?T('Review rights','Έλεγχος δικαιωμάτων'):r.value===null?T('Add value','Προσθήκη αξίας'):''
}
function wealthPage(){
 if(wealthOwner&&!person(wealthOwner))wealthOwner='';
 const rows=valuationRows(db,wealthOwner),locations=valuationPlaces(rows),total=valuationTotal(rows,'value');
 const options=[['',T('Whole family','Όλη η οικογένεια')],...db.people.map(x=>[x.id,x.name])];
 const idText=wealthOwner?person(wealthOwner).name:T('Family','Οικογένεια');
 const metric=(title,k)=>{
  const sums=valuationTotal(rows,k);
  return '<div><small>'+title+'</small><strong>'+euro(sums.amount)+'</strong><span>'+sums.count+' / '+propCount(rows.length)+'</span></div>'
 };
 const desc=T('Values and loans are prorated by full ownership. Net rent is annual rent less operating costs, before tax and financing. Each total uses only the properties with all its inputs.','Η αξία και τα δάνεια κατανέμονται βάσει πλήρους κυριότητας. Τα καθαρά ενοίκια αφαιρούν τα λειτουργικά έξοδα, πριν από φόρους και δάνεια. Κάθε σύνολο αφορά μόνο τα ακίνητα με διαθέσιμα στοιχεία.');
 const summary='<section class="sumCard"><div class="sumHead">'+I('chart-no-axes-column',19)+esc(idText)+' · '+T('Your estimates','Δικές σας εκτιμήσεις')+'</div><div class="metricStrip">'+metric(T('Property value','Αξία ακινήτων'),'value')+metric(equityTitle(),'equity')+metric(annualNet(),'net')+'</div><details><summary>'+T('How totals work','Πώς υπολογίζονται')+'</summary><p>'+desc+' '+T('Incomplete or mixed rights and repeated plot or unit codes are excluded.','Εξαιρούνται ελλιπή ή μικτά δικαιώματα και διπλοί ΚΑΕΚ γεωτεμαχίων ή ιδιοκτησιών.')+'</p></details></section>';
 const locationList=locations.map(({p,value,n})=>{
  const percent=total.amount?value/total.amount*100:0;
  return '<div class="alloc"><div class="inline split"><span>'+esc(displayPlace(p))+' <small>· '+n+'</small></span><b>'+euro(roundCash(value))+'</b></div><div class="bar"><i style="width:'+Math.min(100,percent)+'%"></i></div></div>'
 }).join('');
 const panel='<section class="allocBox"><h3>'+T('Value by location','Αξία ανά περιοχή')+'</h3>'+(locationList||'<p class="hint">'+T('Enter an estimate for your first property to see its share here.','Προσθέστε την πρώτη αξία για να δείτε την κατανομή.')+'</p>')+'</section>';
 const list=rows.slice().sort((a,b)=>(b.value??-1)-(a.value??-1)).map(r=>{
  const p=r.p,issue=estimatedIssue(r),part=r.share==null?'':fmt(roundCash(r.share*100))+'%';
  const date=r.date?new Date(r.date+'T12:00:00').toLocaleDateString(lang==='el'?'el-GR':'en-GB'):'';
  const text=[assetSubtitle(p),part].filter(Boolean).join(' · ');
  return btn(r.share==null?'detail':'finance','<span class="propertyIcon">'+I(types[p.type][2],19)+'</span><span class="flex"><b class="textcut">'+assetTitle(p)+'</b><small>'+text+'</small></span><span class="assetVal">'+(issue?'<span class="noPrice">'+issue+'</span>':'<b>'+euro(r.value)+'</b><small>'+date+'</small>')+'</span>','row property cashrow','data-id="'+esc(p.id)+'"')
 }).join('');
 const skipped=rows.filter(r=>r.share==null).length;
 $('page').innerHTML='<div class="pagewrap moneyPage"><div class="inline heading"><h1>'+T('Finances','Οικονομικά')+'</h1>'+flag()+'</div><div class="wealthTools">'+
 '<label class="inline">'+I('users-round',18)+sel('wealthOwner',options,wealthOwner)+'</label>'+btn('data',I('shield-check',17)+T('Backup','Αντίγραφο'),'btn outline')+'</div>'+
 (demo?'<div class="demoNote">'+I('info',17)+T('Demo values are fictional. Changes here reset on reload.','Ενδεικτικές αξίες επίδειξης. Οι αλλαγές χάνονται με ανανέωση.')+'</div>':'<div class="demoNote">'+I('lock-keyhole',17)+T('Finances stay here. Keep a backup.','Τα οικονομικά μένουν εδώ. Κρατήστε αντίγραφο.')+'</div>')+
 ledgerHome()+acreHome()+(rows.length?btn('buy-strategy',I('chart-no-axes-column',20)+'<span><b>Σενάρια πενταετίας</b><small>Διατήρηση, πώληση, μίσθωση ή έργα</small></span>'+I('chevron-right',18),'mkInvite'):'')+
 (!db.records.length?empty(false):!rows.length?'<div class="empty">'+T('This member has no properties.','Το μέλος δεν έχει ακίνητα.')+'</div>':
 summary+(skipped?'<p class="issueLine">'+skipped+T(' excluded. Review ownership and duplicate codes below.',' εκτός συνόλων. Ελέγξτε δικαιώματα και διπλές εγγραφές παρακάτω.')+'</p>':'')+
 '<div class="wealthBody"><section class="assetList"><h3>'+T('Property estimates','Εκτιμήσεις ακινήτων')+'</h3>'+list+'</section>'+panel+'</div>')+'</div>';
 $('wealthOwner').setAttribute('aria-label',T('Ownership view','Επιλογή μέλους'));
 $('wealthOwner').onchange=e=>{wealthOwner=e.target.value;wealthPage()}
}
let wealthOwner='';
function valueForm(p){
 if(!p)return;
 viewId=p.id;
 const titles=moneyTitles(),f=p.money||{};
 const section=amountFields.map((k,i)=>field(titles[i]+' (€)',inp('cash'+k,f[k]==null?'':String(f[k]).replace('.',lang==='el'?',':'.'),'—','inputmode="decimal"'))).join('');
 modal(T('Value & income','Αξία και έσοδα'),'<div class="docFields"><div><h3>'+assetTitle(p)+'</h3><small>'+assetSubtitle(p)+'</small></div><div class="message">'+(syncBase&&!demo?T('Only on this device. ','Μόνο σε αυτή τη συσκευή. '):'')+T('Enter whole-property amounts in euros. Leave unknown amounts blank. Use 0 for no loan or no rent.','Δώστε ποσά για ολόκληρο το ακίνητο σε ευρώ. Αφήστε κενά τα άγνωστα ποσά. Βάλτε 0 αν δεν υπάρχει δάνειο ή ενοίκιο.')+'</div><div class="fields">'+section+'</div>'+field(T('Estimate date','Ημερομηνία εκτίμησης'),'<input type="date" id="cashDate" value="'+esc(f.date||todayLocal())+'" max="'+todayLocal()+'">')+'<div class="estimateHint" id="cashSummary"></div>'+error+'</div>',btn('detail',T('Property details','Στοιχεία ακινήτου'),'btn','data-id="'+esc(p.id)+'"')+'<span class="spacer"></span>'+btn('cash-save',I('check',16)+T('Save','Αποθήκευση'),'btn primary'));
 const calc=()=>{
  const x=readValues(),s=ownershipFraction(p,tab==='wealth'?wealthOwner:'');
  const r=valuationRows(db,tab==='wealth'?wealthOwner:'').find(x=>x.p.id===p.id);
  $('cashSummary').textContent=s==null||r?.duplicate?T('Excluded from totals until rights and codes are clear.','Εκτός συνόλων μέχρι τον έλεγχο δικαιωμάτων και κωδικών.'):
   [tab==='wealth'&&wealthOwner?person(wealthOwner).name:T('Family share','Μερίδιο οικογένειας'),fmt(roundCash(s*100))+'%',x.value>0?euro(roundCash(x.value*s)):''].filter(Boolean).join(' · ')
 };
 q('.docFields').oninput=calc;calc();rememberChanges()
}
function readValues(){return {...Object.fromEntries(amountFields.map(k=>[k,eurosInput(val('cash'+k))])),date:val('cashDate')}}
function saveAmounts(){
 const f=readValues();
 if(!goodMoney(f)||f.date>todayLocal())return warn(T('Check the date and amounts. Use a positive value, non-negative costs and up to two decimals.','Ελέγξτε ημερομηνία και ποσά. Θετική αξία, μη αρνητικά έξοδα και έως δύο δεκαδικά.'));
 const next=structuredClone(db),p=next.records.find(r=>r.id===viewId);
 if(!p)return;
 if(amountFields.every(k=>f[k]===null))delete p.money;else p.money=f;
 if(!commit(next,false))return;
 dismiss();render();if(tab!=='wealth')details(p);else notice(T('Estimate saved','Αποθηκεύτηκε'))
}
