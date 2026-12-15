/* Σφάλμα πριν παραχθούν σελίδες ή email για ασυνεπείς ημερομηνίες. */
const {groups,rolesFor}=require('../content/profiles');
const {calendar}=require('../content/calendar');
const {variants}=require('../content/deadline-rules');
const rules=require('../content/deadlines');
function checkCalendar(moves,rows,day){
 const tags=new Set(groups.flatMap(([,items])=>items.flatMap(([k])=>rolesFor(k==='split'?['monthly',k]:[k]))));
 const unique=new Set();
 const valid=d=>/^\d{4}-\d\d-\d\d$/.test(d)&&new Date(d+'T00:00Z').toISOString().slice(0,10)===d;
 for(const x of [...moves,...rows.filter(d=>d.kind==='pending'),...calendar(rows,day)]){
   if(unique.has(x.id)||!x.id||!x.who?.length)throw Error('Ελλιπής ή διπλή εγγραφή '+x.id);
   unique.add(x.id);
   if(x.kind==='pending'){
     if(x.until||x.mail!==false||!x.reviewMonth)throw Error('Αβέβαιη λήξη '+x.id);
     continue;
   }
   if(!x.until)continue;
   if(!valid(x.until)||!x.short||!x.gain||!valid(x.checkedOn)||!/^https:\/\//.test(x.url||x.sources?.[0]?.url))throw Error('Έλεγξε στοιχεία και πηγή '+x.id);
   if(x.mail!==false&&((x.needs||[]).some(tag=>!tags.has(tag))||!x.who.some(tag=>tag==='όλοι'||tags.has(tag))))throw Error('Άγνωστο κοινό '+x.id);
 }
 for(const x of rows)if(x.kind!=='pending'&&(!x.until||!['check','payment','deadline'].includes(x.kind)))throw Error('Ασαφής ημερομηνία '+x.id);
 if(rules.some(x=>!variants[x.id]?.length))throw Error('Ανεπαρκείς κανόνες υπολογισμού');
}
module.exports=checkCalendar;
