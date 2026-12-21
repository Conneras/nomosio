const get=id=>document.getElementById(id);
const add=(el,tag,text)=>{const a=document.createElement(tag);a.textContent=text;el.append(a);return a};
const display=d=>new Date(d+'T12:00Z').toLocaleDateString('el-GR',{timeZone:'Europe/Athens',dateStyle:'long'});
function saveCalendar(rows,lead=2){
 const data=ics.makeCalendar(rows,{lead});
 const a=document.createElement('a');a.download='nomosio.ics';
 a.href=URL.createObjectURL(new Blob([data],{type:'text/calendar;charset=utf-8'}));
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
const download=(until,id)=>saveCalendar([{until,id:id+'-'+until,short:'Έλεγχος προθεσμίας'}],ics.alarmAt(until,2,Date.now())?2:1);
document.querySelectorAll('[data-local]').forEach(b=>{b.hidden=b.dataset.local<today;b.onclick=()=>download(b.dataset.local,'private')});
const dl=get('dl');
if(dl){
 const {rule,variant,date}=dl.elements,out=get('dlout');
 const update=()=>{
   const cur=rules.variants[rule.value][variant.value];
   date.disabled=!cur[1];date.parentElement.hidden=date.disabled;out.hidden=true;
   get('dlask').textContent=({will:'Πότε δημοσιεύτηκε η διαθήκη;',withdrawn:'Πότε δήλωσες την υπαναχώρηση στον πωλητή;',service:'Πότε έγινε η νόμιμη επίδοση;'})[cur[3]]||
    (rule.value==='apolysi'&&variant.value==='1'?'Πότε έγινε απαιτητή η αποζημίωση;':rule.selectedOptions[0].dataset.ask);
   dl.querySelector('button').textContent=date.disabled?'Δες τι να προσέξεις':'Υπολόγισε ενδεικτικά';
 };
 rule.onchange=()=>{
   variant.replaceChildren(...rules.variants[rule.value].map(([label],i)=>new Option(label,String(i))));
   variant.value='0';date.value='';update();
 };
 variant.onchange=()=>{date.value='';update()};
 date.oninput=()=>{out.hidden=true};
 rule.onchange();dl.hidden=false;
 const chooseDeadline=()=>{
   const option=document.getElementById(location.hash.slice(1));
   if(option?.parentElement!==rule)return;
   rule.value=option.value;rule.onchange();
   dl.scrollIntoView();rule.focus({preventScroll:true});
 };
 chooseDeadline();addEventListener('hashchange',chooseDeadline);
 dl.onsubmit=e=>{
   e.preventDefault();out.replaceChildren();out.hidden=false;
   const o=rule.selectedOptions[0].dataset;
   if(!date.disabled&&date.value>athens())return void add(out,'p','Η ημερομηνία είναι στο μέλλον. Έλεγξέ την.');
   const end=rules.measure(rule.value,variant.value,date.value);
   if(end){
     const returns=rule.value==='epistrofi-agoras';
     add(out,'p',returns?'14η ημερολογιακή ημέρα για '+(variant.value==='0'?'τη δήλωση':'την αποστολή'):'Ενδεικτική ημερομηνία για την επιλογή σου');
     add(out,'p',display(end)).className='bigday';
     if(returns)add(out,'p',(end<athens()?'Η 14η ημέρα πέρασε. Έλεγξε αμέσως την περίπτωσή σου. ':'Μην περιμένεις την τελευταία ημέρα. ')+'Δεν προσθέτουμε παράταση στον υπολογισμό. Αν η προθεσμία λήγει Σάββατο, Κυριακή ή αργία, έλεγξε ποια είναι η επόμενη εργάσιμη.');
     else add(out,'p',end<athens()?'Η ημερομηνία πέρασε. Ζήτησε αμέσως συμβουλή.':'Επιβεβαίωσε την αφετηρία, τις ειδικές αργίες και τη διαδικασία πριν βασιστείς στο αποτέλεσμα.');
     if(end>athens()){const b=add(out,'button','Λήψη για το ημερολόγιο (.ics)');b.className='clear';b.onclick=()=>download(end,rule.value+'-'+variant.value)}
   }else add(out,'p',rule.value==='epistrofi-agoras'?'Δεν εφαρμόζεται αυτόματα το δεκατετραήμερο. Για ελαττωματικό προϊόν εξέτασε τη νόμιμη εγγύηση. Για αγορά από ιδιώτη έλεγξε τους όρους της συναλλαγής.':'Χρειάζεται ατομικός έλεγχος. Ζήτησε άμεσα συμβουλή.');
   add(out,'p',o.note);
   const a=add(out,'a','Βήματα και πηγές');a.href=location.protocol==='file:'?'../kiniseis/index.html#mv-'+o.move :'/kiniseis/#mv-'+o.move;
 };
}
const topics=get('topics');
if(topics){
 const sample=get('sample'),data=JSON.parse(get('catalog').textContent);
 const buttons=[...document.querySelectorAll('[data-demo]')];
 const choices=()=>Array.from(topics.querySelectorAll(':checked'),x=>x.value);
 const remember=get('remember-topics'),feedback=get('remember-feedback'),storageKey='nomosio:calendar:v1';
 let lead=2,loadedDay=athens();
 const omitted=new Set();
 const readPrefs=()=>{
   try{
    const v=JSON.parse(localStorage.getItem(storageKey));
    if(v&&profiles.rolesFor(v.keys)&&[0,1,2,7].includes(v.lead))return v;
   }catch{}
 };
 const storePrefs=()=>{
   try{
    if(!remember.checked||!choices().length)localStorage.removeItem(storageKey);
    else if(!profiles.rolesFor(choices())){feedback.textContent='Θα αποθηκευτούν αφού διορθώσεις τις επιλογές σου.';return}
    else localStorage.setItem(storageKey,JSON.stringify({keys:choices(),lead}));
    feedback.textContent='';
   }catch{feedback.textContent='Δεν έγινε αλλαγή στην αποθήκευση. Έλεγξε τις ρυθμίσεις του browser.';remember.checked=false}
 };
 remember.onchange=storePrefs;
 function refresh(active){
   loadedDay=athens();
   buttons.forEach(b=>b.setAttribute('aria-pressed',String(b===active)));
   const keys=choices(),roles=profiles.rolesFor(keys);
   get('chosen-topics').textContent=(active?'Παράδειγμα · ':'')+Array.from(topics.querySelectorAll(':checked'),x=>x.parentElement.textContent.trim()).join(' · ');
   sample.replaceChildren();
   if(!roles){
    const conflict=keys.includes('retired')&&keys.includes('senior')?'Διάλεξε μόνο μία ηλικιακή ομάδα σύνταξης.':
      keys.includes('solo')&&(keys.includes('firm')||keys.includes('fiscal'))?'Διάλεξε ατομική επιχείρηση ή εταιρεία.':
      keys.includes('split')?'Για δύο δόσεις διάλεξε πρώτα μηνιαία ή τριμηνιαία δήλωση ΦΠΑ.':'Έλεγξε τις επιλογές σου.';
    add(sample,'p',keys.length?conflict:'Διάλεξε ένα παράδειγμα ή άνοιξε τις επιλογές σου.').setAttribute('role','status');
    return;
   }
   const now=athens(),end=new Date(Date.parse(now)+89*86400000).toISOString().slice(0,10);
   const rows=data.filter(x=>x.until>=now&&x.until<=end&&profiles.concerns(x,roles));
   add(sample,'b','Επόμενες 90 ημέρες').className='kicker';
   if(!rows.length)return void add(sample,'p','Δεν βρήκαμε καταχώριση για τις επιλογές σου στο διάστημα αυτό.');
   const names={check:'Έλεγχος',payment:'Πληρωμή',deadline:'Προθεσμία'};
   const inputs=[];
   const actions=add(sample,'div','');
   const selectLabel=add(actions,'label','Υπενθύμιση');
   selectLabel.className='remind';
   const sel=add(selectLabel,'select','');
   for(const [value,name] of [[2,'2 ημέρες πριν'],[1,'1 ημέρα πριν'],[7,'7 ημέρες πριν'],[0,'Χωρίς υπενθύμιση']])
    sel.add(new Option(name,value));
   sel.value=String(lead);
   const report=add(actions,'p','');report.className='small';report.setAttribute('role','status');
   const btn=add(actions,'button','');btn.type='button';btn.className='btn';
   const note=add(actions,'p','Η εισαγωγή γίνεται μία φορά. Το αρχείο δεν ενημερώνεται αυτόματα και η νέα εισαγωγή μπορεί να δημιουργήσει διπλές εγγραφές.');note.className='small';
   const receipt=add(actions,'div','');receipt.setAttribute('role','status');receipt.hidden=true;
   add(receipt,'p','Άνοιξε το nomosio.ics από τις λήψεις και κάνε εισαγωγή στο ημερολόγιο. Η λήψη μόνη της δεν ενεργοποιεί ειδοποιήσεις.');
   const help=add(receipt,'a','Οδηγίες για κινητό και Google Calendar');
   help.href='#import-guide';help.onclick=()=>{get('import-guide').querySelector('details').open=true};
   const bulk=add(actions,'button','');bulk.type='button';bulk.className='clear';
   const selected=()=>rows.filter((r,i)=>inputs[i].checked);
   const update=()=>{
     const picked=selected(),n=picked.length,stamp=Date.now();
     const alarms=picked.filter(r=>ics.alarmAt(r.until,lead,stamp)!==null).length;
     btn.disabled=!n;btn.textContent=n?'Λήψη ημερολογίου ('+n+')':'Διάλεξε ημερομηνίες';
     bulk.textContent=n?'Αποεπιλογή όλων':'Επιλογή όλων';
     receipt.hidden=true;
     report.textContent=!n?'Επίλεξε τουλάχιστον μία ημερομηνία.':!lead?'Θα προστεθούν μόνο οι ημερομηνίες.':
       (alarms?'Στις 09:00 ώρα Ελλάδας για '+alarms+' από τις '+n+' εγγραφές. ':'')+
       (alarms<n?'Όπου η ώρα υπενθύμισης πέρασε, μπαίνει μόνο η ημερομηνία. ':'')+
       'Έλεγξε αν η εφαρμογή σου δέχεται ειδοποιήσεις.';
   };
   sel.onchange=()=>{lead=Number(sel.value);if(remember.checked)storePrefs();update()};
   bulk.onclick=()=>{
    const check=!selected().length;
    inputs.forEach((el,i)=>{el.checked=check;if(check)omitted.delete(rows[i].id);else omitted.add(rows[i].id)});
    update();
   };
   btn.onclick=()=>{
     if(now!==athens())return refresh(active);
     const picked=selected();if(!picked.length)return;
     saveCalendar(picked,lead);
     receipt.hidden=false;
   };
   const list=sample;
   rows.forEach(r=>{
     const row=add(list,'div','');row.className='entry';
     const label=add(row,'label','');label.className='tick';
     const input=add(label,'input','');input.type='checkbox';input.checked=!omitted.has(r.id);inputs.push(input);
     input.onchange=()=>{if(input.checked)omitted.delete(r.id);else omitted.add(r.id);update()};
     const title=add(label,'span','');
     add(title,'span',names[r.kind]+' · '+display(r.until)).className='when';
     add(title,'strong',r.short);
     add(row,'p',r.gain);
     const a=add(row,'a','');
     a.textContent=r.link.startsWith('/kiniseis')?'Βήματα και πηγές':'Δες την πηγή στο ημερολόγιο';
     a.href=location.protocol==='file:'?'..'+r.link.replace('/#','/index.html#'):r.link;
   });
   update();
 }
 const restore=(keys,active)=>{
   for(const el of topics.querySelectorAll('input'))el.checked=keys.includes(el.value);
   refresh(active);
 };
 for(const b of buttons)b.onclick=()=>{
   omitted.clear();restore(b.dataset.demo.split(','),b);
   if(remember.checked)storePrefs();
 };
 topics.onchange=()=>{refresh();if(remember.checked)storePrefs()};
 topics.onreset=()=>{omitted.clear();lead=2;remember.checked=false;storePrefs();setTimeout(()=>refresh(),0)};
 topics.onsubmit=e=>e.preventDefault();
 const prefs=readPrefs();
 if(prefs){lead=prefs.lead;remember.checked=true;restore(prefs.keys)}else buttons[0].click();
 get('planner').hidden=false;
 const checkDay=()=>{if(loadedDay!==athens())refresh()};
 addEventListener('pageshow',checkDay);document.addEventListener('visibilitychange',checkDay);
 setInterval(checkDay,60000);
}
if(!topics&&!dl)setInterval(()=>{if(today!==athens())location.reload()},60000);
