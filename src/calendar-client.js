const get=id=>document.getElementById(id);
const add=(el,tag,text)=>{const a=document.createElement(tag);a.textContent=text;el.append(a);return a};
const display=d=>new Date(d+'T12:00Z').toLocaleDateString('el-GR',{timeZone:'Europe/Athens',dateStyle:'long'});
// RFC 5545. Κάθε γραμμή έως 75 οκτάδες, χωρίς να κόβεται ελληνικό γράμμα.
function saveCalendar(rows){
 const stamp=new Date().toISOString().replace(/[-:]/g,'').slice(0,15)+'Z';
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Nomosio//EL','CALSCALE:GREGORIAN'];
 const clean=s=>s.replace(/([\\;,])/g,'\\$1').replace(/\r\n?|\n/g,'\\n');
 for(const {id,until,short,link,kind} of rows){
   const label=kind==='check'?'Έλεγχος':kind==='payment'?'Πληρωμή':kind==='deadline'?'Προθεσμία':'Υπενθύμιση';
   lines.push('BEGIN:VEVENT','UID:'+id+'-'+until+'@nomosio.gr','DTSTAMP:'+stamp,
    'DTSTART;VALUE=DATE:'+until.replaceAll('-',''),'TRANSP:TRANSPARENT',
    'SUMMARY:'+clean(label+' · '+short));
   if(link)lines.push('URL:https://nomosio.gr'+link,'DESCRIPTION:Έλεγξε την επίσημη πηγή στο https://nomosio.gr'+link);
   const days=(Date.parse(until)-Date.parse(athens()))/86400000;
   if(days>0)lines.push('BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:Υπενθύμιση','TRIGGER:-P'+Math.min(2,days)+'D','END:VALARM');
   lines.push('END:VEVENT');
 }
 lines.push('END:VCALENDAR','');
 const enc=new TextEncoder();
 const fold=line=>{
   let bytes=0,out='';
   for(const ch of line){
     const n=enc.encode(ch).length;
     if(bytes+n>75){out+='\r\n ';bytes=1}
     out+=ch;bytes+=n;
   }
   return out;
 };
 const a=document.createElement('a');a.download='nomosio.ics';
 a.href=URL.createObjectURL(new Blob([lines.map(fold).join('\r\n')],{type:'text/calendar;charset=utf-8'}));
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
const download=(until,id)=>saveCalendar([{until,id,short:'Έλεγχος προθεσμίας'}]);
document.querySelectorAll('[data-local]').forEach(b=>{b.hidden=b.dataset.local<today;b.onclick=()=>download(b.dataset.local,'private')});
const dl=get('dl');
if(dl){
 const {rule,variant,date}=dl.elements,out=get('dlout');
 const update=()=>{
   const cur=rules.variants[rule.value][variant.value];
   date.disabled=!cur[1];date.parentElement.hidden=date.disabled;out.hidden=true;
   get('dlask').textContent=({will:'Πότε δημοσιεύτηκε η διαθήκη;',service:'Πότε έγινε η νόμιμη επίδοση;'})[cur[3]]||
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
     add(out,'p','Ενδεικτική ημερομηνία για την επιλογή σου');
     add(out,'p',display(end)).className='bigday';
     add(out,'p',end<athens()?'Η ημερομηνία πέρασε. Ζήτησε αμέσως συμβουλή.':'Επιβεβαίωσε την αφετηρία, τις ειδικές αργίες και τη διαδικασία πριν βασιστείς στο αποτέλεσμα.');
     if(end>athens()){const b=add(out,'button','Υπενθύμιση στη συσκευή');b.className='clear';b.onclick=()=>download(end,rule.value+'-'+variant.value)}
   }else add(out,'p','Χρειάζεται ατομικός έλεγχος. Ζήτησε άμεσα συμβουλή.');
   add(out,'p',o.note);
   const a=add(out,'a','Βήματα και πηγές');a.href=location.protocol==='file:'?'../kiniseis/index.html#mv-'+o.move :'/kiniseis/#mv-'+o.move;
 };
}
const topics=get('topics');
if(topics){
 const sample=get('sample'),data=JSON.parse(get('catalog').textContent);
 const buttons=[...document.querySelectorAll('[data-demo]')];
 const choices=()=>Array.from(topics.querySelectorAll(':checked'),x=>x.value);
 function refresh(active){
   buttons.forEach(b=>b.setAttribute('aria-pressed',String(b===active)));
   const keys=choices(),roles=profiles.rolesFor(keys);
   get('chosen-topics').textContent=Array.from(topics.querySelectorAll(':checked'),x=>x.parentElement.textContent.trim()).join(' · ');
   sample.replaceChildren();
   if(!roles)return void add(sample,'p',keys.length?'Ασυμβίβαστες επιλογές. Έλεγξε ηλικία, τύπο επιχείρησης και περίοδο ΦΠΑ.':'Διάλεξε ένα παράδειγμα ή άνοιξε τις επιλογές σου.');
   const now=athens(),end=new Date(Date.parse(now)+89*86400000).toISOString().slice(0,10);
   const rows=data.filter(x=>x.until>=now&&x.until<=end&&profiles.concerns(x,roles));
   add(sample,'b','Επόμενες 90 ημέρες').className='kicker';
   if(!rows.length)return void add(sample,'p','Δεν βρήκαμε καταχώριση για τις επιλογές σου στο διάστημα αυτό.');
   const names={check:'Έλεγχος',payment:'Πληρωμή',deadline:'Προθεσμία'};
   const inputs=[];
   const actions=add(sample,'div','');
   const btn=add(actions,'button','');btn.type='button';btn.className='btn';
   const update=()=>{
     const n=inputs.filter(i=>i.checked).length;
     btn.disabled=!n;btn.textContent=n?'Λήψη ημερολογίου ('+n+')':'Διάλεξε ημερομηνίες';
   };
   btn.onclick=()=>{
     if(now!==athens())return refresh(active);
     const selected=rows.filter((r,i)=>inputs[i].checked);
     if(selected.length)saveCalendar(selected);
   };
   add(actions,'p','Άνοιξε το αρχείο .ics στο ημερολόγιό σου. Δεν ενημερώνεται αυτόματα. Το «Έλεγχος» είναι δική μας υπενθύμιση.').className='small';
   let list=sample;
   rows.forEach((r,i)=>{
     if(i===3){list=add(sample,'details','');add(list,'summary','Δες και τις υπόλοιπες ('+(rows.length-3)+')')}
     const row=add(list,'div','');row.className='entry';
     const label=add(row,'label','');label.className='tick';
     const input=add(label,'input','');input.type='checkbox';input.checked=true;input.onchange=update;inputs.push(input);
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
 for(const b of buttons)b.onclick=()=>{
   const keys=b.dataset.demo.split(',');
   for(const el of topics.querySelectorAll('input'))el.checked=keys.includes(el.value);
   refresh(b);
 };
 topics.onchange=()=>refresh();topics.onreset=()=>setTimeout(refresh,0);
 topics.onsubmit=e=>e.preventDefault();
 buttons[0].click();get('planner').hidden=false;
}
if(!topics&&!dl)setInterval(()=>{if(today!==athens())location.reload()},60000);
