'use strict';
let edit=null,working,review=null,memberId,viewId,offer=null,suggestions=[],selectedTown,job=0,worker=null;
const val=id=>$(id)?.value.trim()||'';
const options=(a,v)=>a.map(([k,t])=>'<option value="'+esc(k)+'" '+(k===v?'selected':'')+'>'+esc(t)+'</option>').join('');
const field=(l,body,c='')=>'<label class="field '+c+'">'+l+body+'</label>';
const inp=(k,v='',placeholder='',attrs='')=>'<input type="text" id="'+k+'" maxlength="170" value="'+esc(v)+'" placeholder="'+esc(placeholder)+'" autocomplete="off" '+attrs+'>';
const sel=(k,list,v)=>'<select id="'+k+'">'+options(list,v)+'</select>';
const error='<div id="error" class="block error" role="alert"></div>';
const cancel=()=>btn('close',T('Cancel','Άκυρο'),'btn');
function warn(s){let el=$('error');if(!el){notice(s);return}el.textContent=s;el.scrollIntoView({block:'nearest'})}
function saveChanges(next,personal,msg,keep=false){
 if(!commit(next,personal,keep?'import':'edit')){warn(T('Could not save. Check device storage or reload if another tab changed your data.','Αδυναμία αποθήκευσης. Ελέγξτε τον χώρο ή ανανεώστε τη σελίδα.'));return false}
 if(!keep){dismiss();clearFilter();expanded=false;render(true);if(msg)notice(msg)}
 return true
}
function details(p){
 if(!p)return;viewId=p.id;
 const dl=(l,s)=>'<div><small>'+l+'</small>'+esc(s)+'</div>';
 const owned=p.rights.map(r=>'<div class="inline ownerRow">'+avatar(person(r.person))+'<div class="flex"><b>'+esc(person(r.person).name)+'</b><small>'+rightName(r.right)+'</small></div><b>'+(r.share==null?'—':fmt(r.share)+'%')+'</b></div>').join('');
 const location=lookupFor(p)?T('Mapped parcel','Όρια γεωτεμαχίου'):p.approx?T('Approximate pin','Ενδεικτική θέση'):T('Your coordinates','Δικές σας συντεταγμένες');
 const info='<div class="details">'+dl(T('Type','Είδος'),typeName(p.type))+dl(T('Area','Εμβαδόν'),p.area?fmt(p.area)+' '+T('m²','τ.μ.'):'—')+(p.address?dl(T('Street or locality','Οδός ή τοποθεσία'),p.address):'')+(p.cc==='GR'?dl('ΚΑΕΚ',p.kaek||'—'):'')+(!p.approx?dl(T('Coordinates','Συντεταγμένες'),p.lat+', '+p.lng):'')+'</div>';
 modal(esc(label(p)),'<div class="inline city">'+shot(p)+'<div class="flex"><h3>'+esc(displayPlace(p))+', '+esc(country(p.cc))+'</h3><small>'+location+'</small></div></div>'+
 '<hr><h3>'+T('Who owns it','Σε ποιον ανήκει')+'</h3>'+owned+'<hr>'+nmEntry(p)+nmMarket.acquired(p)+info+organizerDetail(p)+detailLinks(p)+cadDetails(p)+
 (demo?'<small>'+T('Example only. Edits reset on reload.','Παράδειγμα. Οι αλλαγές είναι προσωρινές.')+'</small>':'')+
 (syncBase&&!account.owner&&!demo?'':'<div class="removeLine">'+btn('delete',I('trash-2',17)+T('Delete property','Διαγραφή ακινήτου'),'link danger')+'</div>'),
 btn('edit',I('pencil',17)+T('Edit','Αλλαγή'),'btn outline')+btn('focus',I('map-pin',18)+(lookupFor(p)?T('View boundary','Δείτε τα όρια'):T('Show on map','Στον χάρτη')),'btn primary'),'propertyDetail');

}
function memberForm(id){
 memberId=id||null;let p=id?person(id):null,locked=p&&db.records.some(x=>x.rights.some(r=>r.person===id));
 modal(p?T('Edit member','Αλλαγή μέλους'):T('Add a family member','Προσθήκη μέλους'),
 '<div class="docFields">'+(demo&&!id?'<div class="message">'+T('This starts your own portfolio, separate from the demo.','Δημιουργείται δικό σας χαρτοφυλάκιο, χωριστά από το δείγμα.')+'</div>':'')+field(T('Name or nickname','Όνομα ή ψευδώνυμο'),inp('memberName',p?.name||'',T('e.g. Mum','π.χ. Μαμά')))+'<small>'+T('This name groups properties by owner. No invitation is sent.','Το όνομα συνδέει τον ιδιοκτήτη με τα ακίνητά του. Δεν στέλνεται πρόσκληση.')+'</small>'+(locked&&(!syncBase||account.owner||demo)?'<small>'+T('Remove their property rights before deleting this member.','Για διαγραφή αφαιρέστε πρώτα τα δικαιώματα του μέλους.')+'</small>':'')+error+'</div>',
 (p&&!locked&&(!syncBase||account.owner||demo)?ib('dropMember','trash-2',T('Delete member','Διαγραφή μέλους'),'danger'):'')+'<span class="spacer"></span>'+cancel()+btn('saveMember',T('Save member','Αποθήκευση'),'btn primary'));rememberChanges()
}
function memberSave(){
 const next=structuredClone(memberId?db:portfolio),name=clean(val('memberName'));
 if(!norm(name)||next.people.some(p=>norm(p.name)===norm(name)&&p.id!==memberId))return warn(T('Enter a unique name.','Εισαγάγετε διαφορετικό όνομα.'));
 if(memberId)next.people.find(p=>p.id===memberId).name=name;else next.people.push({id:uuid(),name});
 saveChanges(next,!memberId,T('Member saved','Το μέλος αποθηκεύτηκε'))
}
let propertyDraft=null;
function marketFields(p){
 const m=p.market||{};
 return '<details id="comparisonFields" class="full extraFields" '+(m.built!=null||m.floor!=null?'open':'')+'><summary>'+T('Year built & floor','Έτος κατασκευής και όροφος')+'</summary><div class="fields">'+
  field(T('Year built','Έτος κατασκευής'),inp('builtYear',m.built??'',T('Optional','Προαιρετικό'),'inputmode="numeric"'))+
  field(T('Floor','Όροφος'),sel('unitFloor',[['',T('Unknown','Άγνωστος')],['-1',T('Basement','Υπόγειο')],['0',T('Ground floor','Ισόγειο')],...Array.from({length:30},(_,i)=>[''+(i+1),''+(i+1)])],String(m.floor??'')),'floorSelect')+
  '<small class="full">'+T('For price comparisons on this device only.','Για σύγκριση τιμών μόνο σε αυτή τη συσκευή.')+'</small></div></details>'
}
function pform(p={},isEdit=false,purchase=null){
 edit=isEdit?p.id:null;working=isEdit?db:portfolio;offer=null;
 selectedTown=p.place&&p.approx&&coords(p.lat,p.lng)?p:null;
 const countryList=Object.keys(countries).filter(k=>/^[A-Z]{2}$/.test(k)).map(k=>[k,country(k)]).sort((a,b)=>a[1].localeCompare(b[1],lang));
 if(!countryList.some(x=>x[0]==='GR'))countryList.push(['GR',country('GR')]);
 if(p.cc&&!countryList.some(x=>x[0]===p.cc))countryList.push([p.cc,country(p.cc)]);
 const location=field(T('Country','Χώρα'),sel('cc',countryList,p.cc||'GR'))+
 field(T('Property type','Είδος ακινήτου'),sel('type',[['',T('Choose type','Επιλογή')],...Object.keys(types).map(k=>[k,typeName(k)])],p.type||''))+
 field(T('Town or island','Πόλη, χωριό ή νησί'),inp('town',displayPlace(p)||'',T('e.g. Santorini','π.χ. Σαντορίνη'),'enterkeyhint="next"'),'full')+
 '<div id="suggest" class="full suggest"></div>';
 const manualLink=(!isEdit&&working.records.length)?'<details><summary>'+T('Already in the family portfolio?','Υπάρχει ήδη στο χαρτοφυλάκιο;')+'</summary>'+field(T('Link these rights to an existing property','Σύνδεση δικαιωμάτων με υπάρχον ακίνητο'),sel('manualLink',[['',T('Check automatically','Αυτόματος έλεγχος')],...working.records.map(x=>[x.id,displayPlace(x)+' · '+label(x)+(x.area?' · '+fmt(x.area)+' m²':'')+(x.kaek?' · '+x.kaek:'')])],''))+'<small>'+T('Linking adds rights without replacing known shares.','Η σύνδεση προσθέτει δικαιώματα και διατηρεί τα γνωστά ποσοστά.')+'</small></details>':'';
 const content='<div class="docFields">'+stepIntro(p,isEdit)+
 '<div id="propertyStep" class="fields">'+location+
 field(T('Street or locality','Οδός ή τοποθεσία'),inp('address',p.address||'',T('Optional','Προαιρετικό')))+
 field(T('Area in m²','Εμβαδόν σε τ.μ.'),inp('area',p.area==null?'':String(p.area).replace('.',lang==='el'?',':'.'),T('Optional','Προαιρετικό'),'inputmode="decimal"'))+
 '<small class="full" id="precision">'+T('Without a ΚΑΕΚ or coordinates the pin is approximate.','Χωρίς ΚΑΕΚ ή συντεταγμένες η θέση είναι ενδεικτική.')+'</small>'+
 codeField(p)+marketFields(p)+
 '<details class="full extraFields" '+(p.title||p.approx===false?'open':'')+'><summary>'+T('Property name or coordinates','Όνομα ακινήτου ή συντεταγμένες')+'</summary><div class="fields">'+
 field(T('Property name or unit','Όνομα ή διαμέρισμα'),inp('title',p.title||'',T('e.g. The old house','π.χ. Το πατρικό')),'full')+
 field(T('Latitude','Γεωγρ. πλάτος'),inp('lat',p.approx===false?p.lat:'','36.41'))+field(T('Longitude','Γεωγρ. μήκος'),inp('lng',p.approx===false?p.lng:'','25.43'))+'</div></details></div>'+
 '<div id="ownerStep" class="docFields" hidden><div id="propertyRecap"></div><div id="ownership"></div><small>'+T('If you are unsure, leave the share blank and check the E9 later.','Αν δεν είστε σίγουροι, αφήστε το ποσοστό κενό και ελέγξτε το Ε9 αργότερα.')+'</small>'+
 btn('add-right',I('user-round-plus',18)+T('Add another owner','Προσθήκη συνιδιοκτήτη'),'btn outline')+manualLink+'<div id="offer"></div></div>'+error+'</div>';
 propertyDraft=null;
 modal(review?T('Check E9','Έλεγχος εγγράφου'):isEdit?T('Edit property','Αλλαγή ακινήτου'):T('Add property','Προσθήκη ακινήτου'),content,'<span></span>','guided');
 changeStep(false,false);rememberChanges();
 if(purchase){
  $('modal').dataset.purchase=purchase.id;
  $('modalTitle').textContent='Καταχώριση αγοράς';
  $('ownerStep').insertAdjacentHTML('beforeend',nmCheck('acquired','Επιβεβαιώνω την απόκτηση και τα δικαιώματα βάσει του τίτλου. Δεν γίνεται υποβολή Ε9.'));
 }else delete $('modal').dataset.purchase;
 if(review&&!working.people.some(m=>m.id===review.owner.id))working={...working,people:[...working.people,review.owner]};
 (p.rights||[review?{person:review.owner.id,right:p.right,share:p.share}:{right:'unknown',share:null}]).forEach(addRight);
 function suggest(){
  selectedTown=null;suggestions=townOptions(val('town'),val('cc')).slice(0,5);$('suggest').innerHTML=suggestions.map((a,i)=>btn('pick-town','<span>'+esc(T(a[0],a[1]||a[0]))+' · '+esc(country(a[2]))+'</span>'+(suggestions.some(y=>y!==a&&y[0]===a[0])?'<small>'+a[3].toFixed(3)+', '+a[4].toFixed(3)+'</small>':''),'option','data-idx="'+i+'"')).join('')
 }
 $('town').oninput=suggest;
 $('town').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();if(q('button',$('suggest'))&&suggestions.length===1)q('button',$('suggest')).click();else $('town').blur()}};
 $('propertyStep').addEventListener('focusin',e=>{if(!e.target.closest('#town,#suggest'))$('suggest').innerHTML=''});
 const updateMarket=()=>{
  const selected=val('type');
  $('comparisonFields').hidden=val('cc')!=='GR'||!['apt','shop','house'].includes(selected);
  q('.floorSelect').hidden=selected==='house'
 };
 $('cc').onchange=()=>{suggest();updateMarket()};$('type').onchange=updateMarket;updateMarket();wireCadField();
 q('.docFields').addEventListener('input',e=>{if(!e.target.closest('#offer')){offer=null;$('offer').innerHTML=''}});
 if(review&&p.scan)$('precision').insertAdjacentHTML('beforebegin','<div class="warning full">'+(p.uncertain?T('Some digits were unclear. Use the original to fill in area, property code and ownership.','Ορισμένοι αριθμοί δεν διαβάστηκαν καθαρά. Συμπληρώστε από το πρωτότυπο εμβαδόν, ΚΑΕΚ, δικαίωμα και ποσοστό.'):T('Scanned text. Check the property type, all digits and the ΚΑΕΚ against the original.','Σάρωση. Ελέγξτε την κατηγορία, τους αριθμούς και τον ΚΑΕΚ με το πρωτότυπο.'))+'</div>');
 if(review&&p.flag)$('precision').insertAdjacentHTML('beforebegin','<div class="warning full">'+(p.flag==='columns'?T('Column count mismatch. Fill the fields using the source row.','Οι στήλες δεν συμφωνούν. Συμπληρώστε τα πεδία από το αρχικό κείμενο.'):T('Check numbers, country and coordinates against the original.','Ελέγξτε αριθμούς, χώρα και συντεταγμένες στο πρωτότυπο.'))+'</div>');
 if(review&&sameCandidates(p,working.records).length)$('offer').innerHTML='<div class="warning">'+T('Possible match. When you save, choose whether to combine the rights.','Πιθανή αντιστοίχιση. Στην αποθήκευση θα επιλέξετε αν θα συνδέσετε τα δικαιώματα.')+'</div>';
 q('.body',$('modal')).scrollTop=0
}
function rightsError(k){
 if(k==='code')return T('Different countries or property codes. Check the unit before linking.','Διαφορετική χώρα ή κωδικός. Ελέγξτε την ιδιοκτησία πριν τη σύνδεση.');
 if(k==='unclear')return T('A right is unspecified for this member. Confirm it before linking.','Υπάρχει αδιευκρίνιστο δικαίωμα για το μέλος. Ελέγξτε το πριν τη σύνδεση.');
 if(k==='conflict')return T('Different shares for the same right. Check your documents and edit the existing property to change it.','Διαφορετικά ποσοστά στο ίδιο δικαίωμα. Ελέγξτε τα έγγραφα και αλλάξτε το ποσοστό από την υπάρχουσα εγγραφή.');
 return k==='repeat'?T('This person already has that right. Change their share instead.','Υπάρχει ήδη αυτό το δικαίωμα για το μέλος.'):k==='over'?T('Shares overlap above 100%. Check the right and share for each owner.','Τα ποσοστά υπερβαίνουν το 100%. Ελέγξτε δικαιώματα και ποσοστά.'):T('Choose an owner and enter a positive percentage up to 100, or leave it blank.','Επιλέξτε μέλος και έγκυρο ποσοστό ή αφήστε το κενό.')
}
async function continueProperty(){
 if(!$('propertyStep')||$('propertyStep').hidden)return;
 if(!val('type'))return warn(T('Choose the property type.','Επιλέξτε το είδος του ακινήτου.'));
 const input=$('kaek'),willFind=val('cc')==='GR'&&val('kaek')&&$('autoCad').checked;
 if(willFind){
  const request=val('kaek');
  if(!baseCode(request))return warn(cadMessage('invalid'));
  if(!parcels.has(baseCode(request))){
   const button=q('[data-a="continue-property"]');if(button.disabled)return;
   button.disabled=true;const original=button.textContent;button.textContent=T('Locating…','Εντοπισμός…');
   let found=await fetchForForm();
   button.disabled=false;button.textContent=original;
   if(!input.isConnected||request!==val('kaek')||val('cc')!=='GR'||!$('autoCad').checked)return;
   if(!found)return warn(cadMessage(parcelIssues.get(baseCode(request)))+' '+T('To save an approximate pin, uncheck automatic matching.','Για ενδεικτική θέση αποεπιλέξτε την αυτόματη εύρεση.'));
  }
  if(!val('town')&&parcels.has(baseCode(request)))formMatch(parcels.get(baseCode(request)),true)
 }
 let name=clean(val('town')),cc=val('cc'),area=areaNum(val('area'),lang==='el'),point=val('lat')||val('lng'),found=matchTown(name,cc);
 if(!name||!cc)return warn(T('Enter the town and country.','Συμπληρώστε περιοχή και χώρα.'));
 if(!point&&!selectedTown&&!found&&willFind&&parcels.has(baseCode(val('kaek')))){
  const nearby=nearestTown(parcels.get(baseCode(val('kaek'))));if(nearby)found=[name,'','GR',nearby.lat,nearby.lng];
 }
 let geo=selectedTown?{place:selectedTown.place,el:selectedTown.el,cc,lat:selectedTown.lat,lng:selectedTown.lng,approx:true}:found?toPlace(found):{place:name,el:'',cc};
 if(point){
   if(!coords(val('lat'),val('lng')))return warn(T('Check both GPS coordinates.','Ελέγξτε και τις δύο συντεταγμένες.'));
   Object.assign(geo,{lat:num(val('lat')),lng:num(val('lng')),approx:false})
 }else if(!coords(geo.lat,geo.lng)){
   $('lat').closest('details').open=true;return warn(T('Choose a matching town, or enter latitude and longitude for a custom location.','Επιλέξτε τοποθεσία από τη λίστα ή συμπληρώστε συντεταγμένες.'))
 }
 if(val('area')&&!(area>0))return warn(T('Area must be positive.','Ελέγξτε το εμβαδόν.'));
 propertyDraft={...geo,autoParcel:!!willFind,id:edit||uuid(),title:clean(val('title')),address:clean(val('address')),kaek:cc==='GR'?clean(val('kaek')):'',type:val('type'),area};
 if(cc==='GR'&&['apt','shop','house'].includes(propertyDraft.type)){
  if(val('builtYear')&&marketYear(val('builtYear'))==null){
   $('comparisonFields').open=true;return warn(T('Check the year built.','Ελέγξτε το έτος κατασκευής.'))
  }
  Object.assign(propertyDraft,marketInfo(propertyDraft.type,val('builtYear'),val('unitFloor')))
 }
 if(edit){
  const before=working.records.find(r=>r.id===edit);
  if(before?.market?.district&&['place','address','cc','type','kaek'].every(k=>propertyDraft[k]===before[k])){
   propertyDraft.market={built:null,floor:null,...propertyDraft.market,district:before.market.district}
  }
 }
 $('offer').innerHTML='';changeStep(true);
}
function saveProperty(target=''){
 if(!propertyDraft||!$('ownerStep')||$('ownerStep').hidden)return;
 const next=structuredClone(working);
 let rows=[];
 for(let el of qa('.rightrow')){
  let f=el.dataset.field,owner=val(f);
  if(!owner)return warn(T('Select the owner or add a new name.','Επιλέξτε ιδιοκτήτη ή προσθέστε νέο όνομα.'));
  if(owner==='+'){
   let n=clean(val(f+'n'));if(!norm(n))return warn(T('Give each owner a name or nickname.','Δώστε ένα όνομα σε κάθε μέλος.'));
   let old=next.people.find(m=>norm(m.name)===norm(n));
   if(old&&working.people.some(m=>m.id===old.id))return warn(T('This name exists. Select it from the list or use another name.','Το όνομα υπάρχει ήδη. Επιλέξτε το από τη λίστα ή δώστε άλλο όνομα.'));
   owner=old?.id||uuid();if(!old)next.people.push({name:n,id:owner});
  }
  let raw=val(f+'s'),share=shareNum(raw);if(raw&&share===null)return warn(rightsError('invalid'));
  rows.push({person:owner,right:val(f+'r'),share})
 }
 let err=validRights(rows);if(err)return warn(rightsError(err));
 let p={...(edit?next.records.find(r=>r.id===edit):{}),...propertyDraft,rights:rows};
 if(edit&&p.nomosio){
  const before=getProperty(edit);
  if(['type','cc','kaek','address','place'].some(k=>before[k]!==p[k]))delete p.nomosio;
  else for(const id of Object.keys(p.nomosio))if(!rows.some(r=>r.person===id))delete p.nomosio[id]
 }
 if(edit&&!propertyDraft.market)delete p.market;
 let manual=val('manualLink');
 let matches=manual?next.records.filter(v=>v.id===manual):sameCandidates(p,next.records.filter(v=>v.id!==edit));
 if(!edit&&!target&&matches.length){
  offer=matches;
  $('offer').innerHTML='<div class="warning"><b>'+T('Is this the same property?','Είναι το ίδιο ακίνητο;')+'</b><p>'+T('Link only the same unit. Existing details and known shares are kept.','Συνδέστε μόνο την ίδια ιδιοκτησία. Τα υπάρχοντα στοιχεία και ποσοστά διατηρούνται.')+'</p>'+
   matches.map(m=>{
    const issue=mergeProblem(m,p),shares=m.rights.map(r=>esc(next.people.find(x=>x.id===r.person).name)+' · '+rightName(r.right)+' '+(r.share==null?'—':fmt(r.share)+'%')).join(', ');
    return btn('join',I('link-2',18)+'<span>'+T('Link to ','Σύνδεση με ')+esc(label(m))+' · '+esc(displayPlace(m))+(m.area?' · '+fmt(m.area)+' m²':'')+(m.kaek?'<small>ΚΑΕΚ '+esc(m.kaek)+'</small>':'')+'<small>'+shares+'</small></span>','option','data-id="'+esc(m.id)+'"'+(issue?' disabled':''))+(issue?'<p class="conflict">'+rightsError(issue)+'</p>':'')
   }).join('')+btn('separate',T('Keep as a separate unit','Χωριστό ακίνητο'),'btn outline')+'</div>';
  $('error').textContent='';$('offer').scrollIntoView({block:'nearest'});return
 }
 if(target&&target!=='new'){
  let old=next.records.find(m=>m.id===target);if(!old||!matches.some(m=>m.id===target))return;
  err=mergeProblem(old,p);if(err)return warn(rightsError(err));old.rights=combine(old.rights,rows);if(!old.kaek){old.kaek=p.kaek;old.autoParcel=p.autoParcel}
  if(propertyCode(old)&&propertyCode(old)===propertyCode(p)&&p.autoParcel)old.autoParcel=true;
  if(!old.market&&p.market&&p.type===old.type)old.market=p.market;
 }else if(edit)next.records[next.records.findIndex(x=>x.id===edit)]=p;else next.records.push(p);
 if($('modal').dataset.purchase){
  if(!$('nm-acquired')?.checked)return warn('Επιβεβαιώστε την απόκτηση ή κλείστε χωρίς αποθήκευση.');
  try{nmMarket.attach(next,$('modal').dataset.purchase,target&&target!=='new'?target:p.id)}
  catch(e){return warn(e.message)}
 }
 if(review&&!next.records.some(x=>x.rights.some(r=>r.person===review.owner.id))&&!portfolio.people.some(m=>m.id===review.owner.id))next.people=next.people.filter(m=>m.id!==review.owner.id);
 if(!saveChanges(next,!edit,T('Property saved','Το ακίνητο αποθηκεύτηκε'),!!review))return;
 if(review){
  review.saved++;
  if(target&&target!=='new')review.linked=(review.linked||0)+1;
  review.lastRecord=next.records.find(r=>r.id===(target&&target!=='new'?target:p.id));
  nextReview()
 }
 else if(lookupFor(p)&&!target&&tab==='map')showParcel(lookupFor(p),p.kaek);
 else if(!edit||tab==='properties'){
  goBackToList(target&&target!=='new'?getProperty(target):p);
  notice(T('Property saved','Το ακίνητο αποθηκεύτηκε'))
 }
}
function nextReview(){
 if(++review.i<review.rows.length){pform(review.rows[review.i]);return}
 let message=review.rows.length===1&&!review.linked?(review.saved?T('Property saved','Το ακίνητο αποθηκεύτηκε'):T('Skipped. Nothing saved.','Δεν αποθηκεύτηκε ακίνητο.')):(review.saved-(review.linked||0))+T(' added · ',' νέα · ')+(review.linked||0)+T(' linked · ',' συνδέσεις · ')+(review.rows.length-review.saved)+T(' skipped',' παραλείψεις');
 const last=review.saved===1&&review.lastRecord,matched=last&&last.autoParcel&&lookupFor(last);
 review=null;
 if(matched)showParcel(matched,last.kaek);
 else {dismiss();goBackToList(last)}
 notice(message)
}
function confirmDelete(message,a){
 modal(T('Confirm removal','Επιβεβαίωση διαγραφής'),'<p>'+message+'</p>'+error,cancel()+btn(a,T('Remove','Διαγραφή'),'btn outline danger'))
}
function removeItem(what){
 const next=structuredClone(db);
 if(what==='removeProperty'&&(getProperty(viewId)?.docs?.length||getProperty(viewId)?.ledger?.length))return;
 if(what==='removeProperty')next.records=next.records.filter(x=>x.id!==viewId);
 else if(what==='removeMember'&&!next.records.some(x=>x.rights.some(r=>r.person===memberId)))next.people=next.people.filter(x=>x.id!==memberId);
 saveChanges(next,false,T('Removed','Διαγράφηκε'))
}

