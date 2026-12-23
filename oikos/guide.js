'use strict';
function rememberChanges(){
 const panel=$('modal');
 const changed=()=>{panel.dataset.changed='yes';if($('error'))$('error').textContent=''};
 panel.oninput=panel.onchange=changed
}
function requestClose(){
 const panel=$('modal');
 if(panel.dataset.changed!=='yes'&&!review)return dismiss();
 if($('unsaved'))return;
 const d=document.createElement('dialog');d.id='unsaved';d.setAttribute('aria-labelledby','exitHeading');
 d.innerHTML='<div class="body"><h2 id="exitHeading">'+(review?T('Stop the import?','Διακοπή εισαγωγής;'):T('Discard your changes?','Απόρριψη αλλαγών;'))+'</h2><p>'+
 (review?T('Already saved properties will stay. The rest will be skipped.','Τα αποθηκευμένα ακίνητα θα παραμείνουν. Τα υπόλοιπα θα παραλειφθούν.'):T('Your latest changes have not been saved.','Οι τελευταίες αλλαγές δεν έχουν αποθηκευτεί.'))+
 '</p></div><div class="foot"><button class="btn danger">'+T('Discard','Απόρριψη')+'</button><button autofocus class="btn primary">'+T('Keep editing','Συνέχεια')+'</button></div>';
 document.body.append(d);
 d.onclose=()=>d.remove();
 q('.primary',d).onclick=()=>d.close();
 q('.danger',d).onclick=()=>{d.close();dismiss()};
 d.showModal()
}
function stepIntro(p,isEdit){
 const note=review?'<div class="message"><b>'+esc(review.owner.name)+' · '+T('Property ','Ακίνητο ')+(review.i+1)+' / '+review.rows.length+'</b>'+
 '<p>'+T('Check against your document. Skip any removed rights.','Ελέγξτε με βάση το έγγραφο. Παραλείψτε τυχόν διαγραμμένα δικαιώματα.')+'</p>'+
 (p.raw?'<details><summary>'+T('Original text','Κείμενο εγγράφου')+'</summary><div class="raw">'+esc(p.raw)+'</div></details>':'')+'</div>':
 demo?'<div class="message">'+(isEdit?T('This is an example. Edits reset on reload.','Η αλλαγή στο παράδειγμα είναι προσωρινή.'):T('Your property will be saved separately from the example.','Το ακίνητό σας θα αποθηκευτεί χωριστά από το παράδειγμα.'))+'</div>':'';
 return '<div class="stepTrack" aria-live="polite"><div id="stepName"></div><div class="stepBars" aria-hidden="true"><i></i><i></i></div></div>'+note
}
function changeStep(ownersStep,focus=true){
 const m=$('modal');
 m.classList.toggle('ownersStep',ownersStep);
 $('propertyStep').hidden=ownersStep;$('ownerStep').hidden=!ownersStep;
 $('stepName').textContent=ownersStep?T('2 of 2 · Who owns it?','2 από 2 · Σε ποιον ανήκει;'):T('1 of 2 · Property details','1 από 2 · Στοιχεία ακινήτου');
 $('error').textContent='';
 if(ownersStep){
  const area=val('area');
  $('propertyRecap').textContent=[val('title')||typeName(val('type')),val('town'),area?area+' '+T('m²','τ.μ.'):''].filter(Boolean).join(' · ')
 }
 const done=review&&review.i+1<review.rows.length?T('Save & next','Αποθήκευση και επόμενο'):T('Save','Αποθήκευση');
 q('.foot',m).innerHTML=ownersStep?btn('step-back',I('chevron-left',18)+T('Back','Πίσω'),'btn')+btn('save',I('check',19)+done,'btn primary'):
 (review?btn('skip',T('Skip','Παράλειψη'),'btn'):cancel())+btn('continue-property',T('Next','Επόμενο'),'btn primary');
 q('.body',m).scrollTop=0;
 if(focus){$('stepName').tabIndex=-1;$('stepName').focus({preventScroll:true})}
}
function selectMember(id,people,selected){
 const rows=people.map(m=>[m.id,m.name]);
 if(people.length&&!selected)rows.unshift(['',T('Choose a name','Επιλέξτε όνομα')]);
 rows.push(['+',T('+ New member','+ Νέο μέλος')]);
 return sel(id,rows,selected||(people.length?'':'+'))
}
function newPersonInput(id){
 return inp(id,'',T('e.g. Mum','π.χ. Μαμά'),'aria-label="'+T('Name or nickname','Όνομα ή ψευδώνυμο')+'"')
}
function addRight(r={}){
 const row=document.createElement('div'),id='own'+uuid(),hasPeople=working.people.length>0;
 row.className='rightrow';
 const group=hasPeople?'<label for="'+id+'">'+T('Owner','Ιδιοκτήτης')+'</label>'+selectMember(id,working.people,r.person):
 '<input type="hidden" id="'+id+'" value="+"><label for="'+id+'n">'+T('Name or nickname','Όνομα ή ψευδώνυμο')+'</label>';
 const keyList=['unknown','full','bare','use'].map(k=>[k,k==='unknown'?T('Unsure / other','Δεν γνωρίζω / άλλο'):rightName(k)]);
 row.innerHTML='<div class="field">'+group+newPersonInput(id+'n')+'</div>'+field(T('Ownership right','Είδος δικαιώματος'),sel(id+'r',keyList,r.right||'unknown'))+
 '<div class="shareLine">'+field(T('Share %','Ποσοστό %'),inp(id+'s',r.share==null?'':String(r.share).replace('.',lang==='el'?',':'.'),'—','inputmode="decimal"'))+
 '<div class="shareButtons">'+[100,50,25].map(n=>btn('set-share',n+'%','btn outline','data-value="'+n+'"')).join('')+'</div></div>'+
 btn('remove-right',I('minus',16)+T('Remove','Αφαίρεση'),'link danger');
 row.dataset.field=id;$('ownership').append(row);
 const change=()=>{$(id+'n').hidden=val(id)!=='+'};
 $(id).onchange=change;change()
}
function chooseShare(b){
 const id=b.closest('.rightrow').dataset.field,el=$(id+'s');
 el.value=b.dataset.value;el.dispatchEvent(new Event('input',{bubbles:true}))
}
function goBackToList(p){
 clearFilter();tab='properties';expanded=false;render();
 const row=qa('.homeRow').find(b=>b.dataset.id===p?.id);
 if(row)row.scrollIntoView({block:'nearest'});
 else $('page').scrollTop=0
}
