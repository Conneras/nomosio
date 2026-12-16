/* Ένα αρχείο ημερολογίου για το site και για τα email. Η λήξη είναι
   ολοήμερη. Ο συναγερμός έχει απόλυτη ώρα για να μη χτυπά τα μεσάνυχτα. */
const dayMs=86400000;
const compact=ms=>new Date(ms).toISOString().slice(0,19).replace(/[-:]/g,'')+'Z';
const hourInGreece=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Athens',hour:'2-digit',hourCycle:'h23'});
function alarmAt(day,lead,now){
 if(![1,2,7].includes(lead))return null;
 const noon=Date.parse(day+'T12:00Z')-lead*dayMs;
 const nine=noon+(9-Number(hourInGreece.format(noon)))*3600000;
 return nine>now?nine:null;
}
const encode=s=>String(s).replace(/([\\;,])/g,'\\$1').replace(/\r\n?|\n/g,'\\n');
const encoder=new TextEncoder();
function fold(line){
 let bytes=0,out='';
 for(const ch of line){
  const n=encoder.encode(ch).length;
  if(bytes+n>75){out+='\r\n ';bytes=1}
  out+=ch;bytes+=n;
 }
 return out;
}
function makeCalendar(rows,{lead=2,now=Date.now()}={}){
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Nomosio//EL','CALSCALE:GREGORIAN'];
 const seen=new Set();
 for(const x of rows){
  if(!x.until||x.kind==='pending'||x.mail===false)continue;
  const {id,until,short,link,kind}=x;
  if(!/^[a-zA-Z0-9_-]+$/.test(id)||!/^\d{4}-\d\d-\d\d$/.test(until)||new Date(until).toISOString().slice(0,10)!==until)throw Error('Μη έγκυρη ημερομηνία ή κωδικός');
  if(seen.has(id))continue;
  seen.add(id);
  const title=({check:'Έλεγχος',payment:'Πληρωμή',deadline:'Προθεσμία'})[kind]||'Υπενθύμιση';
  const label=title+' · '+short;
  const end=new Date(Date.parse(until)+dayMs).toISOString().slice(0,10);
  lines.push('BEGIN:VEVENT','UID:'+id+'@nomosio.gr','DTSTAMP:'+compact(now),
   'SEQUENCE:'+(Number.isInteger(x.revision)?x.revision:0),'DTSTART;VALUE=DATE:'+until.replaceAll('-',''),
   'DTEND;VALUE=DATE:'+end.replaceAll('-',''),'TRANSP:TRANSPARENT','SUMMARY:'+encode(label));
  if(link&&/^\/(kiniseis|prothesmia)\/#[a-zA-Z0-9_-]+$/.test(link)){
   const url='https://nomosio.gr'+link;
   const note=kind==='check'?'Προτεινόμενος έλεγχος. Επιβεβαίωσε την επίσημη λήξη.':'Πριν ενεργήσεις, έλεγξε αν άλλαξε η ημερομηνία.';
   lines.push('URL:'+url,'DESCRIPTION:'+encode([x.gain,note,url].filter(Boolean).join('\n')));
  }
  const at=alarmAt(until,lead,now);
  if(at!==null)lines.push('BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+encode(label),
    'TRIGGER;VALUE=DATE-TIME:'+compact(at),'END:VALARM');
  lines.push('END:VEVENT');
 }
 lines.push('END:VCALENDAR','');
 return lines.map(fold).join('\r\n');
}
module.exports={makeCalendar,alarmAt};
