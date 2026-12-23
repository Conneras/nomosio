'use strict';
// Manual transfers. Nothing is sent to another origin. Family exchanges
// always start from the positive allowlist used by the shared Oikos view.
const nmExchange=(()=>{
 function subset(d,ids){
  const wanted=new Set(ids),rows=d.records.filter(p=>wanted.has(p.id));
  const names=new Set(rows.flatMap(p=>p.rights.map(r=>r.person)));
  if(!rows.length||rows.length!==wanted.size)throw Error('Επιλέξτε τα ακίνητα που θέλετε να μοιραστείτε.');
  return validPortfolio(transferData({people:d.people.filter(m=>names.has(m.id)),records:rows}))
 }
 function family(){
  if(demo)return;
  const rows=db.records.map(p=>'<label class="nmCheck"><input name="shareIds" type="checkbox" value="'+esc(p.id)+'"><span>'+esc(label(p))+' · '+esc(displayPlace(p))+'<small>'+esc(p.rights.map(r=>person(r.person).name).join(', '))+'</small></span></label>').join('');
  modal('Οικογενειακή μεταφορά','<p>Επιλέξτε ακίνητα για κρυπτογραφημένο αρχείο Oikos. Περιλαμβάνει τοποθεσία, ΚΑΕΚ, ονόματα και δικαιώματα όλων των συνιδιοκτητών που βλέπετε. Εξαιρούνται έγγραφα, οικονομικά, υπενθυμίσεις, απαντήσεις και αγγελίες.</p>'+
    (rows?'<div>'+rows+'</div>'+secretFields(true):'<p>Δεν έχετε ακίνητα στη συσκευή.</p>')+
    '<small>Στη δεύτερη συσκευή ανοίξτε «Προσθήκη από Oikos». Δώστε τον κωδικό χωριστά και μόνο στον παραλήπτη. Το αρχείο δεν δίνει πρόσβαση σε λογαριασμό και δεν ανακαλείται.</small>'+error,
    btn('restore-open','Προσθήκη από Oikos','btn outline')+(rows?'<button class="btn primary" id="mkShare">Λήψη</button>':''),'nmDialog');
  if(!rows)return;
  const b=$('mkShare');
  b.onclick=()=>workButton(b,async()=>{
   const ids=qa('[name=shareIds]:checked').map(el=>el.value);
   if(!ids.length)return warn('Επιλέξτε τουλάχιστον ένα ακίνητο.');
   const pass=passValue();if(!pass)return;
   const old=portfolio,data=subset(old,ids),out=await archivePortfolio(data,await createSafe(pass));
   if(!b.isConnected||old!==portfolio)return;
   download('Oikos-map-'+nmDate()+'.oikos',out,'application/octet-stream');dismiss()
  })
 }
 function merge(old,incoming){
  const next=structuredClone(old),changes=[],skips=[];
  for(const p of incoming.records){
   const people=incoming.people.filter(m=>p.rights.some(r=>r.person===m.id));
   const skip=msg=>skips.push(label(p)+' · '+msg);
   if(people.some(m=>next.people.some(u=>u.id===m.id?norm(u.name)!==norm(m.name):norm(u.name)===norm(m.name)))){skip('Ελέγξτε την ταυτότητα του μέλους');continue}
   const [r]=transferData({people:[],records:[p]}).records;
   const found=next.records.find(v=>v.id===r.id);
   if(found){
    if(['cc','type','area','address','place','kaek'].some(k=>r[k]!==found[k])||mergeProblem(found,r)){skip('Διαφορετικά στοιχεία ή ποσοστά');continue}
    const combined=combine(found.rights,r.rights);
    if(combined.length===found.rights.length&&combined.every(a=>found.rights.some(b=>a.person===b.person&&a.share===b.share&&a.right===b.right))){skip('Υπάρχει ήδη');continue}
    found.rights=combined;
    changes.push(label(r)+' · Προσθήκη δικαιώματος')
   }else{
    if(sameCandidates(r,next.records).length){skip('Πιθανή διπλή εγγραφή');continue}
    next.records.push(r);changes.push(label(r)+' · '+displayPlace(r))
   }
   for(const m of people)if(!next.people.some(v=>v.id===m.id))next.people.push({id:m.id,name:m.name})
  }
  validPortfolio({...next,version:4},true);
  return {next,changes,skips}
 }
 function offerMerge(incoming,old){
  if(!incoming.records.length)return;
  const {next,changes,skips}=merge(old,incoming);
  const lines=list=>list.slice(0,100).map(v=>'<li>'+esc(v)+'</li>').join('');
  const block='<section class="mkBox"><b>Προσθήκη χωρίς αντικατάσταση</b><p>Μόνο χάρτης, μέλη και δικαιώματα. Οι αγγελίες, τα αρχεία και τα οικονομικά σας διατηρούνται. Τα αντίστοιχα στοιχεία του αρχείου δεν εισάγονται με αυτή την επιλογή.</p>'+
    '<details><summary>'+changes.length+' αλλαγές · '+skips.length+' παραλείψεις</summary><ul>'+lines(changes)+lines(skips)+'</ul></details>'+
    (changes.length?'<button class="btn primary" id="mergeMap">Προσθήκη στον χάρτη</button>':'')+'</section>';
  q('.warning',$('modal')).insertAdjacentHTML('beforebegin',block);
  if($('mergeMap'))$('mergeMap').onclick=()=>{
   if(old!==portfolio||!commit(next,true))return warn('Ελέγξτε τον χώρο ή ανανεώστε την καρτέλα.');
   dismiss();clearFilter();tab='properties';wealthOwner='';render(true);notice('Ο χάρτης ενημερώθηκε. Μπορείτε να αναιρέσετε την προσθήκη.')
  }
 }
 const cautions=new Map([
 [
  "Auction, exchange or partial rights",
  "Πλειστηριασμός, ανταλλαγή ή μερικό δικαίωμα"
 ],
 [
  "Basement",
  "Υπόγειο"
 ],
 [
  "Verify floor and legal use",
  "Ελέγξτε όροφο και νόμιμη χρήση"
 ],
 [
  "Check main versus ancillary area",
  "Ελέγξτε κύριους και βοηθητικούς χώρους"
 ],
 [
  "Verify change of use and conversion costs",
  "Ελέγξτε αλλαγή χρήσης και κόστος μετατροπής"
 ],
 [
  "Check tenancy",
  "Ελέγξτε αν υπάρχει μίσθωση"
 ],
 [
  "Unfinished or major work",
  "Ημιτελές ή σημαντικές εργασίες"
 ],
 [
  "Conflicting asking price in description",
  "Ασυμφωνία ζητούμενης τιμής στην περιγραφή"
 ],
 [
  "Auction terms · exclude from ordinary sales",
  "Πλειστηριασμός εκτός συνήθων πωλήσεων"
 ],
 [
  "Verify rights and availability",
  "Ελέγξτε δικαιώματα και διαθεσιμότητα"
 ],
 [
  "Verify main floor area",
  "Ελέγξτε επιφάνεια κύριων χώρων"
 ],
 [
  "Buildability missing or contradicted",
  "Ασαφής ή αμφισβητούμενη οικοδομησιμότητα"
 ],
 [
  "Access unresolved",
  "Εκκρεμεί επαλήθευση πρόσβασης"
 ],
 [
  "Existing structure or demolition cost unresolved",
  "Ελέγξτε υπάρχον κτίσμα ή κόστος κατεδάφισης"
 ],
 [
  "Planning risk",
  "Πολεοδομικός κίνδυνος"
 ],
 [
  "Outside or missing zoning",
  "Εκτός σχεδίου ή ασαφής ζώνη"
 ],
 [
  "Check permitted floor area",
  "Ελέγξτε επιτρεπόμενη δόμηση"
 ],
 [
  "Delivery uncertain",
  "Αβέβαιη παράδοση"
 ],
 [
  "Ground floor",
  "Ισόγειο"
 ],
 [
  "Verify lower-ground living area and use",
  "Ελέγξτε χρήση ημιυπογείου"
 ],
 [
  "Older works",
  "Παλαιές εργασίες"
 ],
 [
  "Verify residential use",
  "Ελέγξτε χρήση κατοικίας"
 ],
 [
  "Check unit scope",
  "Ελέγξτε τι περιλαμβάνεται"
 ],
 [
  "Check delivery",
  "Ελέγξτε την παράδοση"
 ],
 [
  "Inspection needed",
  "Χρειάζεται αυτοψία"
 ]
]);
 const kinds={A:'apt',H:'house',P:'plot',S:'shop',O:'shop',Apartment:'apt',Villa:'house',House:'house',Land:'plot',Shop:'shop',Office:'shop'};
 // Accept Acre v12 local board, state export, or an offline list of
 // derived listing facts. Ignore user identity, images, private notes and raw HTML.
 function unpack(input,reg,today){
  const data=input?.data??(input?.items&&!Array.isArray(input.items)?input:null),ids=new Set([...(data?.saved||[]),...(data?.plan||[])]);
  const raw=input?.format==='acre-facts-1'?input.rows:Array.isArray(input?.items)?input.items:input?.listings??(data?.items&&ids.size?[]:null);
  if(!Array.isArray(raw)||raw.length>20000||ids.size>20000)throw Error('Επιλέξτε αρχείο αγγελιών Acre σε μορφή JSON.');
  const saved=[...ids].map(k=>data.items?.[k]).filter(Boolean);
  const out=[],selected=[],urls=new Map(),savedSet=new Set(saved);let skipped=0;
  for(const h of [...saved,...raw]){
   if(!h||typeof h!=='object'||!Object.hasOwn(kinds,h.kind)||h.auction||h.from||h.rental||data?.owned?.includes(h.id)){skipped++;continue}
   if(!savedSet.has(h)&&ids.has(h.id)&&data?.items?.[h.id])continue;
   try{
    const local=h.size!=null,model=ids.has(h.id)?data?.models?.[h.id]:null,a=h.audit||h.check;
    const type=kinds[h.kind],plot=type==='plot',area=local?h.size:h.area;
    const origin=local&&/^k\d{4,8}$/.test(h.id)?'https://www.katraki.gr/el-GR/id/'+h.id.slice(1)+'/__%28pros-polisi%29-axiopiisimi-gi-ikopedo-anatoliki-attiki-thrakomakedones/estate.html':
      local&&/^\d+$/.test(h.id)?'https://goldenhome.gr/en/property/view/'+h.id:'';
    const url=nmBuy.address(h.url||origin);
    const place=String(h.loc||h.location||'').trim().slice(0,160);
    const flags=[...new Set([...(a?.issues||a?.flags||[]),...(h.cautions||[]),...(model?.photoFlags||[])])].map(v=>cautions.get(v)||String(v).slice(0,220)).slice(0,28);
    if(a?.reason)flags.push('Ελλιπής έλεγχος περιγραφής.');
    const scope=a?.scope,ready=scope==='Reported ready'&&!flags.length,repairs=scope==='Repairs';
    const tier=a?.visual?.tier||0;
    const notes=[a?.chars>=60?'Υπάρχει προηγούμενη ανάγνωση περιγραφής.':'Χωρίς επαρκή ανάγνωση περιγραφής.',
     a?.visual?(tier?'Ένδειξη εργασιών από φωτογραφίες.':a.visual.inside?'Χωρίς ισχυρή ένδειξη εργασιών στις διαθέσιμες λήψεις.':'Χωρίς καθαρή εσωτερική λήψη.'):'Χωρίς ανάλυση φωτογραφιών.',
     plot?'Η πρόβλεψη εξαιρεί κόστος ανέγερσης.':'Το εύρος εργασιών είναι ενδεικτικό.'].join(' ');
    const uplift=h.region==='Cyclades'||['santorini','mykonos','naxos','paros','rhodes','chios','kerkira'].includes(h.area)?1.25:1;
    const snapshot=input.format==='acre-facts-1'&&Number.isFinite(h.provision)&&h.provision>=0;
    const provision=snapshot?h.provision:h.source==='Personal'&&h.minimumWorks!=null?h.minimumWorks:plot?(a?.existing?30000:0):Math.ceil(area*uplift*Math.max(ready?150:repairs?500:1200,[0,400,700,1200][tier]||0));
    const minimum=h.minimum??Math.ceil(area*Math.max(ready?50:repairs?300:h.region==='Crete'&&scope!=='Major works'?1000:600,[0,200,450,h.region==='Crete'?1000:600][tier]||0));
    const low=plot?provision:Math.min(provision,minimum);
    const high=Math.max(provision,h.minimumWorks??0,model?.works??0,low);
    const d=input.format==='acre-facts-1'&&reg?.upstream?.revision===input.revision&&Number.isInteger(h.zone)?reg.districts[h.zone]||null:null;
    const year=h.year??a?.built??null,level=h.floor??a?.level??null;
    const rec={...nmBuy.base(),id:uuid(),title:String(h.title||typeName(type)+' · '+place).slice(0,160),url,type,place,
      date:String(h.date||'').slice(0,10),district:d,area,built:plot||year<1750||year>+today.slice(0,4)?null:year,
      floor:plot||level>30||level< -1?null:level,ask:h.price,price:model?.buy??null,fees:model?.costs??null,
      low,high,flags,notes,rent:model?.rent??null,expenses:model?.expenses??null,vacancy:model?.vacancy??8,debt:model?.debt??0,
      target:model?.target||null,cap:model?.cap||null,status:data?.plan?.includes(h.id)?'plan':'saved'};
    nmBuy.validate(rec,today);
    if(url&&urls.has(url)){
     const prior=urls.get(url);
     if((prior.ask!==rec.ask||prior.area!==rec.area)&&!prior.flags.includes('Ασυμφωνία πηγής.'))prior.flags.push('Ασυμφωνία πηγής.');
     skipped++;continue
    }
    out.push(rec);if(ids.has(h.id))selected.push(rec);if(url)urls.set(url,rec)
   }catch{skipped++}
  }
  return {out,skipped,selected}
 }
 // Resolve against both the shopping list and the purchase origins of
 // existing holdings. Never inherit a seller or user's prior confirmation.
 function appendSaved(old,selected,today){
  const keep=[...(old.purchases||[]),...old.records.flatMap(p=>p.purchase?[p.purchase]:[])];
  const add=[],skips=[];
  for(const x of selected){
   if(keep.length+add.length>=500||!x.url||nmBuy.conflict(x,[...keep,...add])||keep.some(y=>y.id===x.id)){
    skips.push(x.title);continue
   }
   add.push({...structuredClone(x),checked:false,right:'unknown',share:null})
  }
  nmBuy.validList([...keep,...add],today);
  return {next:{...old,purchases:[...add,...old.purchases||[]]},add,skips}
 }
 return {subset,merge,offerMerge,family,unpack,appendSaved}
})();
