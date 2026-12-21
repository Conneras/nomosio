/* Ημερομηνίες ημερολογίου χωρίς τοπική αλλαγή ώρας. Κάθε επιλογή δηλώνει
   αφετηρία, εφαρμοστέο κανόνα και πότε δεν χωρεί αυτόματος υπολογισμός. */
const variants={
 eforia:[['Ελλάδα • νόμιμη κοινοποίηση',30,'d','tax'],['Κάτοικος εξωτερικού • νόμιμη κοινοποίηση',60,'d','tax'],['Δεν ξέρω πότε θεωρείται ότι κοινοποιήθηκε']],
 kamera:[['Ένσταση • νέο σύστημα στη θυρίδα gov.gr',3,'d','camera'],['Άλλος οδηγός • γνωρίζω τη νόμιμη επίδοση',7,'d','service'],['Άλλη διαδικασία ή άγνωστος τρόπος επίδοσης']],
 apolysi:[['Ακυρότητα απόλυσης • ημερομηνία λύσης',3,'m'],['Αποζημίωση • πότε έγινε απαιτητή',6,'m']],
 anergia:[['Αρχική αίτηση τακτικής επιδότησης',60,'d'],['Ειδική περίπτωση ή συνέχιση επιδότησης']],
 klironomia:[['Γνωρίζω πότε έμαθα ότι κληρονομώ και γιατί',4,'m'],['Διαθήκη, εξωτερικό, ανήλικος ή αμφιβολία']],
 'foros-klironomias':[['Χωρίς διαθήκη • θάνατος στην Ελλάδα',9,'m'],['Με διαθήκη • δημοσίευσή της',9,'m','will'],['Εξωτερικό ή ειδική περίπτωση']],
 dorea:[['Χωρίς συμβόλαιο • ημέρα παράδοσης χρημάτων',6,'m'],['Με συμβόλαιο ή πράξη στο εξωτερικό']],
 ypiresia:[['Γενική αναφορά • πλήρης γνώση',6,'m'],['Ειδική υπόθεση ίσης μεταχείρισης • πλήρης γνώση',12,'m']],
 'epistrofi-agoras':[['Δήλωση υπαναχώρησης • μία παράδοση',14,'d'],['Αποστολή προϊόντος μετά τη δήλωση',14,'d','withdrawn'],['Ελαττωματικό προϊόν, αγορά από ιδιώτη ή ειδική περίπτωση']],
 edda:[['Χρειάζεται έλεγχος της απόφασης και της επίδοσης']]
};
const isoDay=d=>d.toISOString().slice(0,10);
function closed(d) {
 const year=d.getUTCFullYear(), a=year%4,b=year%7,c=year%19, x=(19*c+15)%30;
 const easter=new Date(Date.UTC(year,2,22+x+(2*a+4*b- x+34)%7+13));
 const delta=Math.round((d-easter)/86400000);
 return [0,6].includes(d.getUTCDay())||['01-01','01-06','03-25','05-01','08-15','10-28','12-25','12-26'].includes(isoDay(d).slice(5))||[-48,-2,1,50].includes(delta);
}
function measure(key,index,from){
 const [,n,unit,kind]=variants[key]?.[index]||[];
 if(!n||!from)return null;
 const d=new Date(from+'T00:00:00Z');
 if(!Number.isFinite(+d)||isoDay(d)!==from||d.getUTCFullYear()<2000||d.getUTCFullYear()>2098)return null;
 const next=()=>d.setUTCDate(d.getUTCDate()+1);
 if(kind==='camera'){
   for(let i=0;i<10;){next();if(!closed(d))i++}
 }
 if(unit==='m'){
   const v=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+n);
   d.setUTCDate(Math.min(v,new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate()));
 }else for(let i=0;i<n;){next();if(kind!=='tax'||d.getUTCMonth()!==7)i++}
 if(kind==='tax'||key==='foros-klironomias'||key==='dorea')while(closed(d))next();
 return isoDay(d);
}
module.exports={variants,measure};
