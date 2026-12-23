'use strict';
// Five-year Acre scenarios on the current Oikos ownership view. Assumptions
// live only in this dialog. No sale, mutation or inferred building rights.
const nmStrategy=(()=>{
 function buildable(i){
  if(!i.verified||!['plot','built','far','coverage','levels','cap'].every(k=>Number.isFinite(i[k])&&i[k]>=0)||
    !i.plot||!i.coverage||i.coverage>100||!Number.isInteger(i.levels)||!i.levels)return null;
  const gross=Math.min(i.plot*i.far,i.plot*i.coverage/100*i.levels,i.cap);
  return Math.max(0,Math.floor((gross-i.built)*100+.000001)/100)
 }
 function options(i,stress=false){
  const valid=k=>Number.isFinite(i[k])&&Math.abs(i[k])<=1e11;
  if(!['value','share','net','exit','growth'].every(valid)||i.value<=0||i.share<=0||i.share>1||
     i.exit<0||i.exit>=100||Math.abs(i.growth)>100)return [];
  const gain=Math.max(0,1+(i.growth-(stress?3:0))/100),sale=1-i.exit/100;
  const out=[];
  function add(name,price,net,cost,delay=0){
   const years=5-delay/12;
   if(years<0)return;
   const annual=stress?net-Math.abs(net)*.2:net;
   const cash=cost*(stress?1.2:1);
   out.push({name,cost:roundCash(cash*i.share),end:roundCash((annual*years+price*sale*gain**years-cash)*i.share)})
  }
  add('Διατήρηση',i.value,i.net,0);
  if(i.sell)out.push({name:'Άμεση πώληση',cost:0,end:roundCash(i.share*i.value*sale)});
  if(valid('rent')&&valid('prep')&&i.prep>=0)add('Νέα μίσθωση',i.value,i.rent,i.prep);
  const area=buildable(i),land=i.project==='land';
  const cost=land?area>0&&valid('unit')&&i.unit>0&&valid('extra')&&i.extra>=0?area*i.unit+i.extra:null:i.cost;
  if(cost>0&&cost<=1e11&&['after','income','delay'].every(valid)&&i.after>0&&i.delay>=0&&Number.isInteger(i.delay))
   add(land?'Ανέγερση':'Ανακαίνιση',i.after,i.income,cost,i.delay+(stress?3:0));
  return out
 }
 function open(){
  const rows=valuationRows(db,wealthOwner).filter(r=>r.share>0);
  if(!rows.length)return modal('Σενάρια πενταετίας','<p>Ελέγξτε πρώτα δικαιώματα, ποσοστά και τυχόν επαναλαμβανόμενους ΚΑΕΚ. Χρειάζεται σαφές μερίδιο πλήρους κυριότητας.</p>',btn('close','Κλείσιμο','btn primary'));
  const num=(k,t,v='')=>field(t,inp('ys-'+k,v,'','inputmode="decimal"'));
  const tick=(k,t)=>'<label class="nmCheck"><input id="ys-'+k+'" type="checkbox"><span>'+t+'</span></label>';
  const grid=(...e)=>'<div class="nmPair">'+e.join('')+'</div>';
  const fold=(t,v)=>'<details class="mkMore"><summary>'+t+'</summary>'+v+'</details>';
  modal('Σενάρια πενταετίας',field('Ακίνητο',sel('ys-record',rows.map(({p},k)=>[String(k),label(p)+' · '+displayPlace(p)]),'0'))+
   '<div id="ys-data"></div><div id="ys-result" role="status"></div>'+
   '<small>Συγκρίνουμε το μερίδιό σας στα έσοδα πέντε ετών και στην τελική αξία μετά από έξοδα πώλησης και αρχικό κόστος. Πριν από φόρους και δάνεια, χωρίς προεξόφληση ή επανεπένδυση. Οι τιμές του σεναρίου δεν αποθηκεύονται.</small>'+
   fold('Παραδοχές πίεσης','<p>Η μεταβολή αξίας πέφτει κατά 3 ποσοστιαίες μονάδες. Το ετήσιο αποτέλεσμα μειώνεται κατά 20% του απόλυτου ποσού. Τα έργα και η προετοιμασία κοστίζουν 20% περισσότερο. Τα έργα καθυστερούν 3 μήνες. Μέχρι την ολοκλήρωση δεν υπολογίζουμε εισόδημα ή αύξηση αξίας.</p>'),
   btn('close','Κλείσιμο','btn primary'),'nmDialog mkDialog');
  const data=$('ys-data'),result=$('ys-result');
  function select(){
   const {p,share}=rows[+val('ys-record')],f=p.money||{},land=['plot','land'].includes(p.type);
   const net=f.rent!=null&&f.cost!=null?roundCash(f.rent-f.cost):'';
   data.innerHTML='<p>Συμπληρώστε ποσά για ολόκληρο το ακίνητο. Μερίδιο υπολογισμού '+fmt(roundCash(share*100))+'%.</p>'+
    grid(num('value','Σημερινή αξία (€)',f.value??''),num('net','Καθαρά ανά έτος (€)',net),num('growth','Αξία ανά έτος (%)',0),num('exit','Έξοδα πώλησης (%)',0))+
    tick('sell','Σύγκριση με πώληση σήμερα')+
    fold('Νέα μίσθωση',grid(num('prep','Προετοιμασία (€)'),num('rent','Καθαρά ανά έτος (€)')))+
    fold(land?'Ανέγερση':'Ανακαίνιση',(land?
     tick('verified','Μηχανικός επιβεβαίωσε τους όρους και τη δυνατότητα δόμησης.')+
     grid(num('plot','Γήπεδο (τ.μ.)',p.area??''),num('built','Ήδη χτισμένα (τ.μ.)'),num('far','Συντελεστής δόμησης'),num('coverage','Κάλυψη (%)'),num('levels','Επίπεδα'),num('cap','Όριο δόμησης (τ.μ.)'),num('unit','Κόστος ανά τ.μ. (€)'),num('extra','Άλλα κόστη (€)'))+
     '<small id="ys-space"></small>':num('cost','Κόστος έργου (€)'))+
     grid(num('delay','Μήνες εργασιών'),num('after','Αξία μετά το έργο (€)'),num('income','Καθαρά ανά έτος (€)')))+
    '<small>Δώστε 0 αν δεν υπάρχουν έξοδα ή έσοδα. Διαφορετικά τα κενά αφήνουν το αντίστοιχο σενάριο εκτός σύγκρισης.</small>';
   function update(){
    const i={share,project:land?'land':'home',sell:$('ys-sell').checked,verified:land&&$('ys-verified').checked};
    for(const input of qa('input[type=text]',data)){
     const k=input.id.slice(3),s=input.value.trim(),negative=/^[-−]/.test(s)&&['net','growth','income','rent'].includes(k);
     const v=eurosInput(negative?s.slice(1):s);
     i[k]=negative&&v!=null?-v:v
    }
    const area=buildable(i);
    if(land)$('ys-space').textContent=area==null?'Χρειάζονται επιβεβαίωση και πλήρη στοιχεία.':'Σενάριο πρόσθετης επιφάνειας '+fmt(area)+' τ.μ. Δεν αποτελεί βεβαίωση δόμησης.';
    const main=options(i),bad=options(i,true);
    result.innerHTML=main.length?main.map(r=>{
     const b=bad.find(v=>v.name===r.name);
     return '<section class="mkBox"><b>'+r.name+'</b><div class="mkLine">Αρχικό κόστος<b>'+euro(r.cost)+'</b></div><div class="mkLine">Πενταετία<b>'+euro(r.end)+'</b></div><div class="mkLine">Με πίεση<b>'+(b?euro(b.end):'Εκτός πενταετίας')+'</b></div></section>'
    }).join(''):'<p>Ελέγξτε τα τέσσερα αρχικά ποσά και ποσοστά.</p>'
   }
   data.oninput=update;update()
  }
  $('ys-record').onchange=select;select()
 }
 return {open,buildable,options}
})();
