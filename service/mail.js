'use strict';
const news=require('../content/news.json');
const dates=require('../data/dates.json');
const {plans}=require('../content/profiles');
const {support}=require('../content/subscription');

function date(day) {
  return new Date(day+'T12:00Z').toLocaleDateString('el-GR',{dateStyle:'long',timeZone:'Europe/Athens'});
}
function edition(day, ids) {
  const age=x=>(Date.parse(day)-Date.parse(x.date))/86400000;
  const items=news.filter(x=>age(x)>=0 && age(x)<=7 && (!x.until||x.until>=day)
    && (!ids||ids.includes(x.id)) && [x.detail,x.action,x.who,x.source].every(Boolean)
    && x.url.startsWith('https://')).sort((a,b)=>b.date.localeCompare(a.date));
  if(!items.length||ids&&items.length!==ids.length)return '';
  const imminent=dates.filter(x=>x.kind==='deadline'&&x.confidence==='high'&&x.mail!==false&&
    x.until>=day && Date.parse(x.until)-Date.parse(day)<=7*86400000 && x.url?.startsWith('https://'))
    .sort((a,b)=>a.until.localeCompare(b.until)).slice(0,3);
  const blocks=items.slice(0,ids?items.length:1).map(x=>[
    x.title,x.status+' • '+date(x.date),'Ποιον αφορά\n'+x.who,'Τι αλλάζει\n'+x.detail,
    'Τι κάνεις\n'+x.action,x.source+'\n'+x.url].join('\n\n'));
  if(imminent.length)blocks.push('Προσεχείς προθεσμίες\n\n'+imminent.map(x=>
    date(x.until)+' · '+x.short+'\n'+x.who.join(' / ')+'\n'+x.url).join('\n\n'));
  return blocks.join('\n\n————————\n\n')+'\n\nΓενική ενημέρωση. Έλεγξε την επίσημη πηγή πριν ενεργήσεις.';
}
function welcome({plan,end,invite,base,guest=false}){
  const expires=new Date(end*1000).toLocaleDateString('el-GR',{dateStyle:'long',timeZone:'Europe/Athens'});
  const body=[
    guest?'Η δεύτερη θέση σου είναι ενεργή. Δεν θα χρεωθείς.':'Ενεργοποιήθηκε η συνδρομή σου • '+plans[plan].label+'.',
    'Η τρέχουσα περίοδος λήγει στις '+expires+'.',
    invite?'Η δεύτερη θέση περιλαμβάνεται. Στείλε αυτόν τον σύνδεσμο μόνο στο άτομο που θέλεις να προσκαλέσεις. Θα επιβεβαιώσει το δικό του email.\n'+invite:null,
    'Όταν υπάρχει νέα ενημέρωση, θα σου στέλνουμε τι αλλάζει, ποιον αφορά και ποιο είναι το επόμενο βήμα.',
    'Διαχείριση και ρυθμίσεις email\n'+base+'/membership/manage',
    guest?null:'Πατήστε εδώ για υπαναχώρηση\n'+base+'/membership/withdraw',
    'Νομόσιο | Trade Vessel ΙΚΕ • '+support
  ];
  return body.filter(Boolean).join('\n\n');
}
module.exports={edition,welcome};
