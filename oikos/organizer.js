'use strict';
// A family can share labels and dates. Local vault files are never inspected.
const orgDocLabels={
 deed:['Title deed','Τίτλος ιδιοκτησίας'],
 e9:['E9 statement','Δήλωση Ε9'],
 cadastre:['Cadastral record','Κτηματολογικό φύλλο'],
 survey:['Survey plan','Τοπογραφικό'],
 permit:['Building permit','Οικοδομική άδεια'],
 lease:['Lease agreement','Μισθωτήριο'],
 insurance:['Insurance policy','Ασφαλιστήριο']
};
const orgEventLabels={
 lease:['Lease renewal','Λήξη μίσθωσης'],
 insurance:['Insurance renewal','Λήξη ασφάλισης'],
 tax:['Tax deadline','Φορολογική προθεσμία'],
 inspection:['Inspection or service','Έλεγχος ή συντήρηση'],
 other:['Other deadline','Άλλη προθεσμία']
};
function orgIsDate(v){
 if(typeof v!=='string'||!/^(?:19|20|21)\d{2}-\d{2}-\d{2}$/.test(v))return false;
 const d=new Date(v+'T00:00:00Z');
 return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===v
}
function organizerValid(obj){
 const plain=o=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&Object.prototype.toString.call(o)==='[object Object]';
 return plain(obj)&&Object.keys(obj).length===2&&Object.hasOwn(obj,'docs')&&Object.hasOwn(obj,'dates')&&
  plain(obj.docs)&&plain(obj.dates)&&Object.entries(obj.docs).every(([k,s])=>Object.hasOwn(orgDocLabels,k)&&['have','missing','skip'].includes(s))&&
  Object.entries(obj.dates).every(([k,date])=>Object.hasOwn(orgEventLabels,k)&&orgIsDate(date))
}
function orgDocsFor(p){
 return Object.keys(orgDocLabels).filter(k=>k!=='e9'||p.cc==='GR'||p.organizer?.docs?.e9)
}
function orgDocState(p){
 const docs=p.organizer?.docs||{},keys=orgDocsFor(p);
 return {missing:keys.filter(k=>docs[k]==='missing'),unchecked:keys.filter(k=>!docs[k]),have:keys.filter(k=>docs[k]==='have')}
}
function orgDocSummary(p){
 const {missing,unchecked,have}=orgDocState(p);
 if(missing.length)return many(missing.length,T('missing document','έγγραφο λείπει'),T('missing documents','έγγραφα λείπουν'));
 if(unchecked.length)return have.length?many(unchecked.length,T('to review','για έλεγχο'),T('to review','για έλεγχο')):T('Review your documents','Ελέγξτε τα έγγραφά σας');
 return T('Checklist reviewed','Η λίστα ελέγχθηκε')
}
function orgDeadlines(records,today=todayLocal()){
 const stamp=d=>Date.parse(d+'T00:00:00Z');
 const tasks=[];
 for(const p of records)for(const [kind,date] of Object.entries(p.organizer?.dates||{})){
  if(Object.hasOwn(orgEventLabels,kind)&&orgIsDate(date))tasks.push({p,kind,date,days:(stamp(date)-stamp(today))/86400000})
 }
 return tasks.sort((a,b)=>a.days-b.days)
}
function orgDateText(task){
 const [year,month,day]=task.date.split('-'),date=day+'/'+month+'/'+year;
 if(task.days===0)return T('Today','Σήμερα');
 if(task.days===1)return T('Tomorrow','Αύριο');
 if(task.days<0)return T('Overdue','Έχει παρέλθει')+' · '+date;
 if(task.days<=7)return T('In '+task.days+' days','Σε '+task.days+' ημέρες');
 return date
}
function organizerSummary(p){
 const task=orgDeadlines([p])[0];
 return task?T(...orgEventLabels[task.kind])+' · '+orgDateText(task):T('No deadlines','Χωρίς προθεσμίες')
}
function orgOverview(records,today=todayLocal()){
 const tasks=orgDeadlines(records,today);
 const rows=auditRows(records,records).map(row=>({...row,docs:orgDocState(row.p)}));
 const missing=rows.filter(r=>r.docs.missing.length),issues=rows.filter(r=>r.issues.length);
 const unreviewed=rows.filter(r=>r.docs.unchecked.length&&!r.docs.missing.length);
 const soon=tasks.filter(t=>t.days<=30),later=tasks.filter(t=>t.days>30);
 const flagged=new Set([...missing,...issues,...soon].map(r=>r.p.id));
 return {tasks,missing,issues,unreviewed,soon,later,count:flagged.size}
}
const orgPageName=()=>T('What needs attention','Τι εκκρεμεί');
const orgFolderName=()=>T('Property folder','Φάκελος ακινήτου');
const orgAgendaName=()=>T('Deadlines','Προθεσμίες');
const orgListName=()=>T('Document checklist','Λίστα εγγράφων');
const orgId=p=>'data-id="'+esc(p.id)+'"';
const orgPlace=p=>[label(p),displayPlace(p),p.area?fmt(p.area)+' '+T('m²','τ.μ.'):''].filter(Boolean).join(' · ');
function orgLink(action,icon,title,sub,attrs='',cls=''){
 return btn('org-'+action,I(icon,21)+'<span class="flex"><b>'+esc(title)+'</b>'+(sub?'<small>'+esc(sub)+'</small>':'')+'</span>'+I('chevron-right',18),'orgLink '+cls,attrs)
}
function organizerHome(){
 if(!db.records.length)return '';
 const {soon,count}=orgOverview(db.records),first=soon[0];
 const sub=first?orgDateText(first)+' · '+T(...orgEventLabels[first.kind])+' · '+displayPlace(first.p):
 count?propCount(count)+T(' to check',' για έλεγχο'):T('Checklists and deadlines','Λίστες εγγράφων και προθεσμίες');
 return orgLink('home',first?'calendar':'file-check-2',orgPageName(),sub,'','orgHome'+(first?.days<=7?' urgent':''))
}
function organizerDetail(p){
 const task=orgDeadlines([p])[0],text=task?organizerSummary(p):T('Checklist and deadlines','Λίστα εγγράφων και προθεσμίες');
 return orgLink('hub','folder-clock',orgFolderName(),text,orgId(p),'orgDetail'+(task?.days<=7?' urgent':''))
}
function orgList(records,entry){return '<div class="orgRows">'+records.map(entry).join('')+'</div>'}
function orgSection(name,rows,renderRow,fold=false){
 if(!rows.length)return '';
 const heading=esc(name)+' <span class="orgCounter">'+rows.length+'</span>';
 return fold?'<details class="orgGroup"><summary>'+heading+'</summary>'+orgList(rows,renderRow)+'</details>':
  '<section class="orgGroup"><h3>'+heading+'</h3>'+orgList(rows,renderRow)+'</section>'
}
function orgFoot(){return btn('close',T('Done','Τέλος'),'btn primary')}
function orgBack(action,p){
 return btn('org-'+action,I('chevron-left',17)+T('Back','Πίσω'),'btn',p?orgId(p):'')
}
function orgFocus(p,extra=''){return orgId(p)+' data-from="home" '+extra}
function orgSource(home){return home?' data-from="home"':''}
function orgUpcoming(){
 const {tasks,missing,issues,unreviewed,soon,later,count}=orgOverview(db.records);
 const task=t=>orgLink('dates','calendar',orgDateText(t)+' · '+T(...orgEventLabels[t.kind]),orgPlace(t.p),orgFocus(t.p,'data-kind="'+t.kind+'"'),t.days<=7?'urgent':'');
 const controls='<div class="orgTools">'+btn('org-pick',I('plus',18)+T('Add deadline','Νέα προθεσμία'),'btn outline')+
  (tasks.some(t=>t.days>=0)?btn('org-calendar',I('calendar',18)+T('Calendar','Ημερολόγιο'),'btn outline','data-from="home"'):'')+'</div>';
 const body=controls+(count?'':'<div class="orgOK">'+I('check',19)+T('No urgent items recorded.','Δεν υπάρχουν καταχωρισμένες άμεσες εκκρεμότητες.')+'</div>')+
  orgSection(T('Overdue or within 30 days','Εκπρόθεσμα και επόμενες 30 ημέρες'),soon,task)+
  orgSection(T('Missing documents','Έγγραφα που λείπουν'),missing,r=>orgLink('docs','folder-open',orgPlace(r.p),r.docs.missing.map(k=>T(...orgDocLabels[k])).join(' · '),orgFocus(r.p)))+
  orgSection(T('Review property details','Έλεγχος στοιχείων'),issues,r=>orgLink('property','file-text',orgPlace(r.p),r.issues.join(' · '),orgId(r.p)),issues.length>5&&!!(soon.length||missing.length))+
  orgSection(T('Later dates','Αργότερα'),later,task,later.length>4)+
  orgSection(T('Unreviewed checklists','Λίστες για έλεγχο'),unreviewed,r=>orgLink('docs','file-check-2',orgPlace(r.p),orgDocSummary(r.p),orgFocus(r.p)),!!count||unreviewed.length>3);
 modal(orgPageName(),'<div class="orgStack">'+body+'</div>',orgFoot(),'orgModal')
}
function orgPick(){
 if(db.records.length===1)return orgEdit(db.records[0],'dates',true);
 const ordered=[...db.records].sort((a,b)=>displayPlace(a).localeCompare(displayPlace(b),lang));
 const find=ordered.length>5?field(T('Find property','Αναζήτηση ακινήτου'),'<input type="search" id="orgFind" autocomplete="off" placeholder="'+T('Town or name','Περιοχή ή όνομα')+'">'):'';
 const list=records=>records.length?orgList(records,p=>orgLink('dates','calendar',orgPlace(p),organizerSummary(p),orgFocus(p))):'<p>'+T('No matches','Δεν βρέθηκε ακίνητο')+'</p>';
 modal(T('Choose property','Επιλέξτε ακίνητο'),find+'<div id="orgChoices">'+list(ordered)+'</div>',orgBack('home'),'orgModal');
 if($('orgFind'))$('orgFind').oninput=e=>{$('orgChoices').innerHTML=list(ordered.filter(p=>norm(orgPlace(p)).includes(norm(e.target.value))))}
}
function orgHub(p,confirmation=''){
 const all=orgDeadlines([p]),soon=all[0],calendar=all.some(t=>t.days>=0);
 const body='<div class="orgStack"><b>'+esc(orgPlace(p))+'</b>'+(confirmation?'<div role="status" class="orgOK">'+I('check',19)+esc(confirmation)+'</div>':'')+
  orgLink('docs','file-check-2',orgListName(),orgDocSummary(p),orgId(p))+
  orgLink('dates','calendar',orgAgendaName(),organizerSummary(p),orgId(p),soon?.days<=7?'urgent':'')+
  (calendar?btn('org-calendar',I('download',18)+T('Add to calendar','Προσθήκη στο ημερολόγιο'),'btn outline',orgId(p)):'')+
  '<small>'+T('Dates are displayed here. Import the calendar file for alerts.','Οι προθεσμίες φαίνονται εδώ. Για ειδοποιήσεις εισαγάγετε το αρχείο στο ημερολόγιό σας.')+'</small></div>';
 modal(orgFolderName(),body,orgBack('property',p)+orgFoot(),'orgModal')
}
function orgEdit(p,section,home,focus=''){
 const dates=section==='dates',existing=p.organizer?.[section]||{};
 const choices=[['',T('Not reviewed','Χωρίς έλεγχο')],['have',T('Available','Υπάρχει')],['missing',T('Missing','Λείπει')],['skip',T('Not applicable','Δεν αφορά')]];
 const keys=dates?Object.keys(orgEventLabels):orgDocsFor(p);
 if(dates&&keys.includes(focus))keys.unshift(...keys.splice(keys.indexOf(focus),1));
 const hint=dates?T('Enter one date per category. Clear a date when you are done.','Συμπληρώστε μία ημερομηνία ανά κατηγορία. Όταν τελειώσετε, αφαιρέστε την ημερομηνία.'):T('Use this personal checklist for documents you need. Files are stored separately.','Σημειώστε όσα έγγραφα χρειάζεστε. Τα ίδια τα αρχεία φυλάσσονται χωριστά.');
 const sharing=demo?T('Example only. Edits reset on reload.','Η αλλαγή στο παράδειγμα είναι προσωρινή.'):syncBase?T('Your family sees the checklist and dates.','Η οικογένεια βλέπει τη λίστα και τις ημερομηνίες.'):'';
 const rows=keys.map(k=>{
  const id='org-input-'+k,value=existing[k]||'',label=T(...(dates?orgEventLabels:orgDocLabels)[k]);
  const input=dates?'<div class="orgInput"><input type="date" id="'+id+'" min="1900-01-01" max="2199-12-31" value="'+esc(value)+'">'+
   btn('org-clear',I('x',18),'orgClear','aria-label="'+esc(T('Clear ','Αφαίρεση · ')+label)+'" data-field="'+k+'"'+(value?'':' disabled'))+'</div>':sel(id,choices,value);
  return '<div class="field orgField"><label for="'+id+'">'+esc(label)+'</label>'+input+'</div>'
 }).join('');
 const attrs=orgId(p)+orgSource(home)+' data-section="'+section+'"';
 modal(dates?orgAgendaName():orgListName(),'<div class="orgStack"><b>'+esc(orgPlace(p))+'</b><small>'+hint+' '+sharing+'</small><div class="orgInputs">'+rows+'</div>'+error+'</div>',btn('org-back',I('chevron-left',17)+T('Back','Πίσω'),'btn',attrs)+btn('org-save',I('check',18)+T('Save','Αποθήκευση'),'btn primary',attrs),'orgModal');
 rememberChanges();
 if(dates)for(const k of keys){
  const input=$('org-input-'+k);
  input.oninput=()=>{input.nextElementSibling.disabled=!input.value}
 }
}
function orgSave(p,section,home){
 const dates=section==='dates',draft=structuredClone(p.organizer||{docs:{},dates:{}});
 for(const k of (dates?Object.keys(orgEventLabels):orgDocsFor(p))){
  const input=$('org-input-'+k);if(!input)return;
  if(dates&&(!input.validity.valid||input.value&&!orgIsDate(input.value))){input.focus();return warn(T('Check the date.','Ελέγξτε την ημερομηνία.'))}
  if(input.value)draft[section][k]=input.value;else delete draft[section][k]
 }
 if(!organizerValid(draft))return warn(T('Check your entries.','Ελέγξτε τα στοιχεία σας.'));
 const next=structuredClone(db),record=next.records.find(r=>r.id===p.id);
 if(!record)return;
 if(Object.keys(draft.docs).length||Object.keys(draft.dates).length)record.organizer=draft;else delete record.organizer;
 if(JSON.stringify(record.organizer)!==JSON.stringify(p.organizer)){
  if(!commit(next))return warn(T('Could not save. Check sync and storage.','Δεν έγινε αποθήκευση. Ελέγξτε τον συγχρονισμό και τον χώρο στη συσκευή σας.'));
  render()
 }
 if(home&&!dates){orgUpcoming();return}
 orgHub(record,dates?T('Deadlines saved','Οι προθεσμίες αποθηκεύτηκαν'):T('Checklist saved','Η λίστα αποθηκεύτηκε'))
}
// RFC 5545 lines are folded by octets, keeping Greek letters intact.
function orgFold(s){
 const enc=new TextEncoder();let out='',len=0;
 for(const c of s){
  const n=enc.encode(c).length;
  if(len+n>75){out+='\r\n ';len=1}
  out+=c;len+=n
 }
 return out
}
function orgICS(tasks,now=new Date()){
 const stamp=now.toISOString().replace(/[-:]/g,'').split('.')[0]+'Z';
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Oikos//Family calendar//EN','CALSCALE:GREGORIAN'];
 for(const {p,date,kind} of tasks){
  if(!orgIsDate(date)||!Object.hasOwn(orgEventLabels,kind)||!Object.hasOwn(types,p.type))throw Error('event');
  const summary='Oikos · '+T(...orgEventLabels[kind])+' · '+typeName(p.type);
  // No title, address, name, parcel code, amount or attachment in the event.
  const id=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(p.id)?p.id:uuid();
  lines.push('BEGIN:VEVENT','UID:'+id+'-'+kind+'@oikos.invalid','DTSTAMP:'+stamp,'DTSTART:'+date.replaceAll('-','')+'T090000','DURATION:PT15M','TRANSP:TRANSPARENT','SUMMARY:'+summary);
  for(const trigger of ['-P7D','-P1D','PT0M'])lines.push('BEGIN:VALARM','ACTION:DISPLAY','TRIGGER:'+trigger,'DESCRIPTION:'+summary,'END:VALARM');
  lines.push('END:VEVENT')
 }
 lines.push('END:VCALENDAR');
 return lines.map(orgFold).join('\r\n')+'\r\n'
}
function orgCalendar(p){
 const tasks=orgDeadlines(p?[p]:db.records).filter(t=>t.days>=0);
 const hint=T('Open the .ics file in your calendar. It requests alerts 7 days before, 1 day before and at 9 am on the day. Your calendar controls alerts.','Ανοίξτε το αρχείο .ics στο ημερολόγιό σας. Ζητά ειδοποιήσεις 7 ημέρες πριν, 1 ημέρα πριν και στις 9 το πρωί της ίδιας ημέρας. Οι ειδοποιήσεις εξαρτώνται από τις ρυθμίσεις του ημερολογίου.');
 const privacy=T('Includes dates and categories only. Later edits or removals in Oikos do not change imported events.','Περιλαμβάνει μόνο ημερομηνίες και κατηγορίες. Αλλαγές ή διαγραφές στο Oikos δεν ενημερώνουν το ημερολόγιο.');
 const body='<div class="orgStack"><b>'+many(tasks.length,T('event','συμβάν'),T('events','συμβάντα'))+'</b><p>'+hint+'</p><small>'+privacy+'</small>'+error+'</div>';
 modal(T('Add to calendar','Προσθήκη στο ημερολόγιο'),body,(p?orgBack('hub',p):orgBack('home'))+(tasks.length?btn('org-export',I('download',18)+T('Download','Λήψη'),'btn primary',p?orgId(p):''):''),'orgModal')
}
function organizerAction(a,b){
 const {id,section,field,kind,from}=b.dataset,home=from==='home';
 const p=id&&db.records.find(r=>r.id===id);
 if(id&&!p)return;
 if(a==='org-home')return orgUpcoming();
 if(a==='org-pick')return orgPick();
 if(a==='org-calendar')return orgCalendar(p);
 if(a==='org-export'){
  const tasks=orgDeadlines(p?[p]:db.records).filter(t=>t.days>=0);
  if(!tasks.length)return orgCalendar(p);
  download('Oikos-'+todayLocal()+'.ics',orgICS(tasks),'text/calendar;charset=utf-8');
  return p?orgHub(p):orgUpcoming()
 }
 if(a==='org-clear'&&Object.hasOwn(orgEventLabels,field)){
  const input=$('org-input-'+field);if(!input)return;
  input.value='';b.disabled=true;$('modal').dataset.changed='yes';input.focus();return
 }
 if(!p)return;
 if(a==='org-property')return details(p);
 if(a==='org-hub')return orgHub(p);
 if(a==='org-docs'||a==='org-dates')return orgEdit(p,a.slice(4),home,kind);
 if(!['dates','docs'].includes(section))return;
 if(a==='org-back'){
  if($('modal').dataset.changed==='yes')return requestClose();
  return home?orgUpcoming():orgHub(p)
 }
 if(a==='org-save')orgSave(p,section,home)
}
