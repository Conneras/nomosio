/* Κοινό ημερολόγιο ιστοσελίδας και email. Οι υπολογισμένες ημερομηνίες ελέγχου
   δεν χαρακτηρίζονται ποτέ νόμιμες λήξεις. Η επίσημη εγγραφή προηγείται. */
const months = 'Ιανουαρίου Φεβρουαρίου Μαρτίου Απριλίου Μαΐου Ιουνίου Ιουλίου Αυγούστου Σεπτεμβρίου Οκτωβρίου Νοεμβρίου Δεκεμβρίου'.split(' ');
const iso = d => d.toISOString().slice(0,10);
const today = () => new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Athens'}).format(new Date());
function calendar(rows, day=today()) {
  const end = new Date(day+'T12:00Z');
  end.setUTCFullYear(end.getUTCFullYear()+1);
  const out=rows.filter(d=>d.until && d.kind!=='pending').map(d=>({...d}));
  const ids=new Set(rows.map(d=>d.id));
  const add=(id,until,short,gain,base,fields={})=>{
    if(ids.has(id)||until>iso(end))return;
    if(!base) throw Error('Λείπει η πηγή για '+id);
    ids.add(id);
    out.push({...base, id,until,short,gain,kind:'check',event:true,
      rule:'Προληπτικός έλεγχος. '+base.rule,watch:'Η ημερομηνία είναι δική μας υπενθύμιση. Έλεγξε την επίσημη λήξη.',
      confidence:'medium',...fields});
  };
  const lookup=prefix=>rows.find(d=>d.id.startsWith(prefix));
  const cursor=new Date(day.slice(0,7)+'-01T12:00Z');
  do {
    const y=cursor.getUTCFullYear(),m=cursor.getUTCMonth();
    const prev=new Date(Date.UTC(y,m,0)), period=months[prev.getUTCMonth()]+' '+prev.getUTCFullYear();
    const ym=iso(prev).slice(0,7).split('-').reverse().join('-');
    const on=n=>iso(new Date(Date.UTC(y,m,n)));
    const month=on(1).slice(0,7);
    // Προετοιμασία αρκετές ημέρες πριν από το τέλος κάθε μήνα.
    if(month>='2027-05') {
      for(const [k,title] of [['fpa-miniaios','Μηνιαίος ΦΠΑ'],['eisfores-mi-misthoton','Ατομικός ΕΦΚΑ'],['eisfores-ergodoti','Εισφορές προσωπικού'],['apd','ΑΠΔ'],['foros-misthon','Παρακρατήσεις']]){
        const base=lookup(k+'-');
        const date=new Date(Date.UTC(y,m-(k==='foros-misthon'?1:0),0));
        const of=months[date.getUTCMonth()]+' '+date.getUTCFullYear();
        add(k+'-'+iso(date).slice(0,7).split('-').reverse().join('-'),on(20),title+' • έλεγχος '+of,
          'Έλεγξε την περίοδο και την ημερομηνία με τον λογιστή σου.',base,k==='apd'?{url:'https://www.e-efka.gov.gr/el/elektronikes-yperesies/elektronike-ypobole-apd',rule:'Αναζήτησε τον ισχύοντα πίνακα υποβολής.'}:{});
      }
      if(m%3===0)add('fpa-trimino-q'+(prev.getUTCMonth()+1)/3+'-'+prev.getUTCFullYear(),on(20),'Τριμηνιαίος ΦΠΑ • έλεγχος','Έλεγξε το τρίμηνο που έληξε στο τέλος '+period+'.',lookup('fpa-trimino'));
      for(const k of ['mydata-eggrafes','vrachychronia','vies','ergani-adeies','dimotiko-telos-miniaio'])
        add(k+'-'+ym,on(k==='vies'?19:14),'Έλεγχος '+({vies:'VIES','mydata-eggrafes':'myDATA',vrachychronia:'βραχυχρόνιας μίσθωσης','ergani-adeies':'αδειών ΕΡΓΑΝΗ','dimotiko-telos-miniaio':'δημοτικών τελών'})[k]+' '+period,'Δες αν απαιτείται δήλωση.',lookup(k+'-'),{mail:false});
      if(m%3===0)for(const k of ['dimotiko-telos-trimino','symfonitika'])
        add(k+'-q'+(prev.getUTCMonth()+1)/3+'-'+prev.getUTCFullYear(),on(13),k==='symfonitika'?'Έλεγχος συμφωνητικών':'Έλεγχος δημοτικού τέλους τριμήνου','Έλεγξε το προηγούμενο τρίμηνο.',lookup(k+'-'),{mail:false});
    }
    if(month>='2027-04')for(const [k,n] of [['misthotirio','μισθώσεων'],['telos-anthektikotitas','τέλους ανθεκτικότητας'],['psifiako-telos','ψηφιακού τέλους']])
      add(k+'-'+ym,on(20),'Έλεγχος '+n+' '+period,'Επιβεβαίωσε αν οφείλεις δήλωση.',lookup(k+'-'),{mail:false});
    if(month>='2027-03')add('enfia-check-'+month,on(20),'Έλεγξε το εκκαθαριστικό ΕΝΦΙΑ','Πλήρωσε μόνο αν εμφανίζεται δόση στον λογαριασμό σου.',lookup('enfia-'),{watch:'Υπενθύμιση ελέγχου για τυχόν υπόλοιπο.'});
    if(month>='2027-03') {
      for(const k of ['foros-eisodimatos','foros-etaireias']) add(k+'-check-'+month,on(18),
       (k==='foros-etaireias'?'Εταιρεία':'Προσωπικός φόρος')+' • '+(m>=2&&m<6?'έλεγξε τη δήλωση':'έλεγξε τις δόσεις'),
       'Δες την εφαρμογή και τη δική σου οφειλή.',lookup(k+'-'),{needs:k==='foros-etaireias'?['εταιρεία','χρήση Δεκεμβρίου']:m>=2&&m<6?[]:['δόσεις εισοδήματος'],rule:'Περιοδικός έλεγχος στο myAADE.'});
    }
    for(const [cycle,tag] of [['miniaios','ΦΠΑ κάθε μήνα'],['trimino','ΦΠΑ ανά τρίμηνο']]){
      if(cycle==='trimino' && m%3!==1)continue;
      const base=lookup('fpa-'+cycle);
      add('fpa-dosi-'+cycle+'-'+month,on(20),'Έλεγξε τη δεύτερη δόση ΦΠΑ • '+(cycle==='trimino'?'τριμηνιαία':'μηνιαία')+' δήλωση',
        'Αν επέλεξες δύο δόσεις σε εμπρόθεσμη δήλωση τον προηγούμενο μήνα, η δεύτερη πληρώνεται έως την τελευταία εργάσιμη αυτού του μήνα. Έλεγξε την οφειλή σου.',base,
        {needs:[tag,'δόσεις ΦΠΑ'],rule:'Έλεγχος δεύτερης δόσης ΦΠΑ όταν το χρεωστικό ποσό υπερβαίνει τα 100 €.',url:'https://www.aade.gr/exypiretisi-enimerosi/hristikoi-odigoi/enarxi-epiheirimatikis-drastiriotitas/ypoboli-diloseon-fpa'});
    }
    add('fpa-verify-'+month,on(12),'Πότε υποβάλλεις ΦΠΑ;','Δες την τελευταία δήλωση με τον λογιστή σου και διόρθωσε τις επιλογές σου.',lookup('fpa-miniaios'),{needs:['έλεγχος ΦΠΑ'],rule:'Υπενθύμιση επιλογής περιόδου.'});
    cursor.setUTCMonth(m+1);
  }while(cursor<=end);
  return out.sort((a,b)=>a.until.localeCompare(b.until)||a.id.localeCompare(b.id));
}
module.exports={calendar,today};
