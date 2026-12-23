'use strict';
let viewSet='all';
function auditRows(list,all=list){
 const repeated=repeatedProperties(all);
 return list.map(p=>{
  const result=lookupFor(p),issues=[];
  if(shareGap(p))issues.push(T('Incomplete rights','Ελλιπή δικαιώματα'));
  if(!p.area)issues.push(T('Area missing','Χωρίς εμβαδόν'));
  if(p.type==='other')issues.push(T('Check type','Έλεγχος τύπου'));
  if(repeated(p))issues.push(repeatLabel(p));
  if(result){
   if(result.stage!=='LEITOURGOUN')issues.push(T('Provisional boundary','Προσωρινά όρια'));
   if(warningFor(p,result))issues.push(T('Check location','Έλεγχος θέσης'));
  }else if(p.kaek&&p.cc==='GR')issues.push(propertyCode(p)?T('ΚΑΕΚ unmatched','Χωρίς αντιστοίχιση ΚΑΕΚ'):T('Check ΚΑΕΚ','Έλεγχος ΚΑΕΚ'));
  else if(p.approx)issues.push(T('Town pin only','Μόνο περιοχή'));
  return {p,shared:hasMultipleOwners(p),matched:!!result,check:!!issues.length,issues}
 })
}
function familySummary(){
 const n=db.records.length;if(!n)return '';
 const shared=db.records.filter(hasMultipleOwners).length;
 return '<section class="familySummary"><div><small>'+T('Family portfolio','Χαρτοφυλάκιο')+'</small><h2>'+propCount(n)+' · '+many(group(db.records).length,T('location','τοποθεσία'),T('locations','τοποθεσίες'))+'</h2><p>'+T('Each property counts once across the family.','Κάθε ακίνητο μετρά μία φορά στην οικογένεια.')+'</p></div>'+btn('shared-list',I('users-round',17)+shared+' '+T('shared',shared===1?'κοινό':'κοινά')+I('chevron-right',16),'btn outline')+'</section>'
}
function familyBreakdown(rows,id){
 let shared=rows.filter(hasMultipleOwners).length;
 return '<div class="personInfo">'+(rows.length?'<small>'+summary(rows)+'</small><small>'+shared+T(' shared with family',shared===1?' κοινό με την οικογένεια':' κοινά με την οικογένεια')+'</small>':'<small>'+T('No properties yet','Χωρίς ακίνητα ακόμη')+'</small>')+'</div>'+btn('person-list',I('list',16)+T('Properties','Ακίνητα'),'link memberList','data-id="'+id+'"')
}
function launchList(id,set){
 clearFilter();if(id)owners=[id];viewSet=set;tab='properties';expanded=false;render();$('page').scrollTop=0
}
// Fast review accepts only explicit, individually checked rows. Never attach a
// second right automatically, even if a unit code looks identical.
function reviewRows(list,existing){
 const flags=new Set(),byCode=new Map(),byProperty=new Map();
 function groupRow(map,key,r){
  if(!map.has(key))map.set(key,[]);
  map.get(key).push(r)
 }
 for(const p of [...existing,...list]){
  const code=unitKey(p);
  if(code)groupRow(byCode,p.cc+'|'+code.split('/')[0],{p,code});
  for(const field of [p.address&&'address'+norm(p.address),p.title&&'title'+norm(p.title),p.area&&p.type+p.area]){
   if(field)groupRow(byProperty,placeKey(p)+'|'+field,{p,code})
  }
 }
 for(const group of byCode.values()){
  if(group.length<2)continue;
  const count=new Map();
  for(const {code} of group)count.set(code,(count.get(code)||0)+1);
  const parcel=group.some(r=>!r.code.includes('/'));
  for(const {p,code} of group)if(parcel||count.get(code)>1)flags.add(p)
 }
 for(const group of byProperty.values()){
  if(group.length>1&&group.some(r=>!r.code))for(const {p} of group)flags.add(p)
 }
 return list.map(p=>{
  const match=flags.has(p);
  const valid=!p.scan&&!p.flag&&p.place&&p.cc==='GR'&&coords(p.lat,p.lng)&&greekPoint(p.lat,p.lng)&&
   typeof p.approx==='boolean'&&p.type!=='other'&&Object.hasOwn(types,p.type)&&p.area>0&&Number.isFinite(p.area)&&
   p.share>0&&p.share<=100&&['full','bare','use'].includes(p.right)&&
   (!p.kaek||propertyCode(p))&&(p.title||p.address||p.kaek)&&
   !/διαγραφ|παυση|ακυρω|deleted|removed/.test(norm(p.raw))&&
   !/(?:α φ μ|αφμ|ατακ|α τ α κ|ονοματεπωνυμο|(?:\d *){9,})/.test(norm([p.address,p.title,p.place].join(' ')));
  return {p,match,ok:!!valid&&!match}
 })
}
function makeReviewed(d,owner,rows,indexes,find){
 const selected=new Set(indexes);
 if(!selected.size||selected.size!==indexes.length||indexes.some(i=>!Number.isInteger(i)||i<0||i>=rows.length))throw Error('selection');
 const checked=reviewRows(rows,d.records),next=structuredClone(d);
 if(!next.people.some(m=>m.id===owner.id)){
  if(!norm(owner.name)||next.people.some(m=>norm(m.name)===norm(owner.name)))throw Error('owner');
  next.people.push({id:owner.id,name:owner.name})
 }
 const saved=[],rest=[];
 checked.forEach(({p,ok},i)=>{
  if(!selected.has(i)){rest.push(p);return}
  if(!ok)throw Error('review');
  const record={id:uuid(),cc:p.cc,place:clean(p.place),el:clean(p.el),lat:p.lat,lng:p.lng,approx:p.approx,
   title:clean(p.title),address:clean(p.address),kaek:clean(p.kaek),autoParcel:!!(find&&propertyCode(p)),
   type:p.type,area:p.area,rights:[{person:owner.id,share:p.share,right:p.right}],
   ...marketInfo(p.type,p.market?.built,p.market?.floor)};
  next.records.push(record);saved.push(p)
 });
 validPortfolio(publicView(next));
 return {next,saved,rest}
}
function saveReviewed(button){
 if(button.disabled||!button.isConnected||!review||review.saved||review.startPortfolio!==portfolio)return;
 const ids=qa('input[name="reviewed"]:checked',$('modal')).map(x=>Number(x.value));
 if(!ids.length)return pform(review.rows[0]);
 const find=!!$('batchLocate')?.checked;
 let result;
 try{result=makeReviewed(portfolio,review.owner,review.rows,ids,find)}
 catch{return warn(T('Review these properties one by one.','Ελέγξτε τα ακίνητα ένα ένα.'))}
 button.disabled=true;
 if(!saveChanges(result.next,true,'',true)){button.disabled=false;return}
 review.rows=[...result.saved,...result.rest];review.saved=ids.length;review.i=ids.length-1;
 review.lastRecord=result.next.records.at(-1);
 nextReview();
 if(find)syncCodes(false,result.next.records.slice(-ids.length).map(p=>p.id))
}
function importOverview(){
 const who=review.owner,rows=reviewRows(review.rows,portfolio.records);
 const canBatch=rows.some(x=>x.ok),canLocate=rows.some(x=>x.ok&&x.p.kaek);
 const instruction=canBatch?T('Tick only the properties you checked against the document. We’ll review the rest one at a time.','Επιλέξτε όσα ελέγξατε με το έγγραφο. Θα δούμε τα υπόλοιπα ένα ένα.'):
 T('Review each property against the document before saving.','Ελέγξτε κάθε ακίνητο με το έγγραφο πριν το αποθηκεύσετε.');
 const body=rows.map(({p,match,ok},i)=>{
  const reason=match?T('Possible duplicate','Πιθανή διπλή εγγραφή'):p.scan?T('Check scanned text','Έλεγχος σάρωσης'):T('Check details','Έλεγχος στοιχείων');
  const line=[p.area?fmt(p.area)+' '+T('m²','τ.μ.'):'',p.right&&p.right!=='unknown'?rightName(p.right):'',p.share!=null?fmt(p.share)+'%':''].filter(Boolean).join(' · ');
  const info=[p.title,p.address,p.market?.built,p.market?.floor!=null?floorName(p.market.floor):''].filter(Boolean).map(esc).join(' · ');
  const title=esc(displayPlace(p)||T('Unknown location','Άγνωστη περιοχή'))+' · '+typeName(p.type||'other');
  const point=p.approx?'':p.lat!=null&&p.lng!=null?'<small>'+esc(p.lat)+', '+esc(p.lng)+'</small>':'';
  return '<li><div class="flex"><'+(ok?'label':'div')+' class="reviewLine">'+(ok?'<input type="checkbox" name="reviewed" value="'+i+'">':'<span class="importNo">'+(i+1)+'</span>')+'<span><b>'+title+'</b>'+(info?'<small>'+info+'</small>':'')+'<small>'+line+'</small>'+(p.kaek?'<small>ΚΑΕΚ '+esc(p.kaek)+'</small>':'')+point+
    (ok?'':'<span class="issueLine">'+reason+'</span>')+'</span></'+(ok?'label':'div')+'>'+
    (p.raw?'<details><summary>'+T('Source row','Κείμενο εγγράφου')+'</summary><div class="raw">'+esc(p.raw)+'</div></details>':'')+'</div></li>'
 }).join('');
 const locate=canLocate?'<label class="reviewLine"><input id="batchLocate" type="checkbox"><b>'+T('Find boundaries for checked ΚΑΕΚ','Εύρεση ορίων για τους επιλεγμένους ΚΑΕΚ')+'</b></label><small>'+disclosure()+'</small>':'';
 const privacy=syncBase?T('Saved properties appear on the family map.','Τα αποθηκευμένα ακίνητα θα φαίνονται στον οικογενειακό χάρτη.'):'';
 const first=T('Review one by one','Έλεγχος ένα ένα');
 modal(T('Review properties','Έλεγχος ακινήτων'),'<div class="message"><b>'+esc(who.name)+' · '+rows.length+T(' rows',' εγγραφές')+'</b><p>'+instruction+' '+privacy+'</p></div>'+
  (locate?'<div class="reviewLocate">'+locate+'</div>':'')+'<ol class="importList">'+body+'</ol>'+error,
  cancel()+btn(canBatch?'save-reviewed':'begin-review',first,'btn primary','id="batchSave"'),'wide reviewSheet');
 if(!canBatch)return;
 $('modal').onchange=()=>{
  const number=qa('input[name="reviewed"]:checked',$('modal')).length;
  $('batchSave').textContent=number?T('Save ','Αποθήκευση ')+number:first
 }
}
