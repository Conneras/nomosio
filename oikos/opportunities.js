'use strict';
// This is a question to investigate, never an entitlement or a price signal.
// Only a goal code survives as long as this tab is open. No URL contains user data.
const nmOp=(()=>{
 const sources={
  first:'https://www.aade.gr/omogeneis-katoikoi-exoterikoy/kefalaio/forologia-metabibasis-akiniton-fma',
  lease:'https://www.aade.gr/egkyklioi-kai-apofaseis/o-3055-19-11-2026',
  renew:'https://stegasi.gov.gr/programs/anakainizo-noikiazo/',
  policy:'https://www.aade.gr/aitisi-horigisis-meiosis-enfia-asfalismenon-katoikion',
  plans:'https://www.gov.gr/el/services/1001964/platphorma-summetokhes-se-topika-kai-eidika-poleodomika-skhedia',
  works:'https://diavgeia.gov.gr/search'
 };
 const items=[
  ['first','Πρώτη κατοικία','Πότε αλλάζει ο φόρος μεταβίβασης;','ΑΑΔΕ','purchase','proti-katoikia'],
  ['renew','Ανακαίνιση για ενοικίαση','Ποια κενά σπίτια αξίζει να ελέγξετε;','Ανακαινίζω – Νοικιάζω'],
  ['lease','Μακροχρόνια μίσθωση','Καλύπτει το ενοίκιο τις εργασίες;','ΑΑΔΕ','lease','kleisto-spiti'],
  ['short','Βραχυχρόνια μίσθωση','Μπορεί να καταχωριστεί το ακίνητο;','ΑΑΔΕ'],
  ['policy','Ασφάλιση και ΕΝΦΙΑ','Ποιες καλύψεις χρειάζονται έλεγχο;','ΑΑΔΕ','insurance'],
  ['plans','Χρήσεις γης','Τι επιτρέπεται στη συγκεκριμένη θέση;','Πολεοδομικά σχέδια'],
  ['works','Δημόσια έργα','Υπάρχει απόφαση για το έργο;','Διαύγεια']
 ];
 let selected='first';
 const goal=k=>items.find(row=>row[0]===k);
 const set=k=>{if(goal(k))selected=k};
 const home=x=>x.type==='apt'||x.type==='house';
 const stamp='2026-12-23';
 function rule(k,day){
  const [,label,title,source,code,tool]=goal(k);
  const move=code&&nmMoves.find(m=>m.id===nmCore.guides[code]);
  const checked=code?move?.checkedOn:stamp;
  const age=nmBuy.age(checked,day);
  const fresh=age>=0&&age<=31&&(!code||move&&move.kind!=='pending'&&(!move.until||move.until>=day)&&move.sources.some(s=>s.url===sources[k]));
  const guide=fresh&&move?'/kiniseis/#mv-'+move.id:'';
  const compare=guide&&tool&&nmChoices.tools.some(t=>t.id===tool&&t.move===move.id)?'/parathyraki/#'+tool:'';
  return {k,label,title,source,checked,fresh,guide,compare,url:k==='short'?nmCore.links.short:sources[k]}
 }
 function review(x,k=selected,day=nmDate()){
  const info=rule(k,day);
  const result=(status,why,next)=>({...info,status,why,next});
  if(!info.fresh)return result('expired','Χρειάζεται νέος έλεγχος της πηγής.','Ελέγξτε τους ισχύοντες όρους πριν συγκρίνετε ποσά.');
  if(k==='plans')return result('check',x.type==='plot'?'Ελέγξτε την αρτιότητα, την πρόσοψη και την πρόσβαση.':'Επιβεβαιώστε την επιτρεπόμενη χρήση στη συγκεκριμένη θέση.','Βρείτε το σχέδιο της περιοχής. Ζητήστε από μηχανικό το ισχύον ΦΕΚ και τους όρους δόμησης. Η διαβούλευση δεν αρκεί.');
  if(k==='works')return result('check','Δεν έχει επιβεβαιωθεί συγκεκριμένο έργο για την αγγελία.','Ζητήστε τον ΑΔΑ από τον δήμο. Ελέγξτε διαδρομή, χρηματοδότηση και σύμβαση στη Διαύγεια. Μην προσθέσετε μελλοντική υπεραξία στην τιμή.');
  if(k==='first'&&x.type==='plot')return result('manual','Το οικόπεδο έχει διαφορετικούς όρους.','Ελέγξτε οικοδομησιμότητα και απαλλαγή με μηχανικό και συμβολαιογράφο. Ο υπολογιστής κατοικίας δεν εφαρμόζεται.');
  if(!home(x))return result('skip','Η διαδρομή αυτή αφορά κατοικία.','Επιλέξτε «Χρήσεις γης» για έλεγχο του ακινήτου.');
  if(!(x.area>0&&Number.isFinite(x.area)))return result('manual','Λείπει η επιφάνεια.','Ελέγξτε τα τετραγωνικά στον τίτλο.');
  if(k==='renew'&&x.area>100)return result('skip','Το δηλωμένο εμβαδόν υπερβαίνει τα 100 τ.μ.','Επιβεβαιώστε την επιφάνεια που αναγνωρίζει το πρόγραμμα.');
  if(k==='renew'&&(x.right==='bare'||x.share!==null&&x.share<50))return result('skip','Το δηλωμένο δικαίωμα ή ποσοστό δεν επαρκεί για αυτό το σενάριο.','Ελέγξτε τον τίτλο. Απαιτείται τουλάχιστον 50% πλήρης κυριότητα ή επικαρπία.');
  if(k==='first'&&(x.right!=='full'||x.share!==100))return result('manual','Επιβεβαιώστε πρώτα αν μεταβιβάζεται το 100% της πλήρους κυριότητας.','Ζητήστε από τον συμβολαιογράφο έλεγχο δικαιωμάτων της οικογένειας και φορολογητέας αξίας.');
  if(k==='first')return result('check','Η απαλλαγή εξαρτάται και από την οικογενειακή περιουσία.','Ελέγξτε τη φορολογητέα αξία με συμβολαιογράφο πριν από το συμβόλαιο. Η ζητούμενη τιμή δεν την υποκαθιστά.');
  if(k==='policy')return result('check','Το συμβόλαιο του πωλητή δεν αποδεικνύει δική σας μείωση.','Ελέγξτε κινδύνους, ασφαλισμένη αξία, διάρκεια κάλυψης και αντιστοίχιση του δικαιώματος στο Ε9.');
  if(x.right==='bare')return result('manual','Η ψιλή κυριότητα χρειάζεται ξεχωριστό έλεγχο.','Επιβεβαιώστε ποιος έχει δικαίωμα εκμίσθωσης πριν υπολογίσετε έσοδα.');
  if(k==='short')return result('check','Τα έσοδα του πωλητή δεν αποδεικνύουν δυνατότητα νέας εγγραφής.','Επιβεβαιώστε ακριβή διεύθυνση, ισχύοντες τοπικούς περιορισμούς, κανονισμό κτιρίου και δυνατότητα εγγραφής στην ΑΑΔΕ. Δοκιμάστε και σενάριο χωρίς τουριστικά έσοδα.');
  if(k==='renew')return result('check','Το εμβαδόν είναι εντός ορίου. Δεν γνωρίζουμε το ιστορικό Ε2 του δικαιούχου.','Επιβεβαιώστε ότι δέχονται αιτήσεις, το δικαίωμα στο ακίνητο, τα τρία έτη κενού Ε2, τα όρια εισοδήματος και περιουσίας, τις ηλεκτρονικές πληρωμές και την τριετή μίσθωση. Νέα αγορά δεν εξασφαλίζει επιδότηση.');
  return result('check','Εξετάστε το ιστορικό χρήσης και τους όρους του νέου μισθωτηρίου.','Ελέγξτε Ε2 ή δηλώσεις βραχυχρόνιας μίσθωσης, εμβαδόν, διάρκεια και ποιος εκμισθώνει. Επιβεβαιώστε αν μετρά το ιστορικό του προηγούμενου ιδιοκτήτη.')
 }
 function links(r,actionable){
  return '<div class="nmLinks">'+nmLink(r.url,r.source)+(actionable?nmLink(r.guide,'Κινήσεις')+nmLink(r.compare,'Παραθυράκι'):'')+'</div>'
 }
 const picker=(id,k=selected)=>field('Τι θέλετε να ελέγξετε;',sel(id,items.map(([a,b])=>[a,b]),k));
 const names={check:'Για διερεύνηση',manual:'Λείπει επιβεβαίωση',skip:'Εκτός κριτηρίου',expired:'Χρειάζεται ενημέρωση'};
 function lead(k=selected){
  const r=rule(k,nmDate());
  const hints={first:'Ελέγξτε το δικαίωμα πριν υπολογίσετε απαλλαγή.',renew:'Βρείτε κατοικίες έως 100 τ.μ. και ελέγξτε το ιστορικό τους.',lease:'Συγκρίνετε σενάρια με βάση την προηγούμενη χρήση.',policy:'Ελέγξτε την κάλυψη πριν υπολογίσετε μείωση.',short:'Ελέγξτε αν επιτρέπεται η χρήση πριν υπολογίσετε έσοδα.',plans:'Διασταυρώστε τα σχέδια με τους ισχύοντες όρους.',works:'Ζητήστε τον αριθμό απόφασης πριν βασιστείτε σε μια εξαγγελία.'};
  return '<b>'+esc(r.title)+'</b><p>'+(r.fresh?hints[k]:'Χρειάζεται νέος έλεγχος της πηγής.')+'</p>'+links(r,false)
 }
 function detail(x,k=selected,expanded=false){
  const r=review(x,k);
  const ok=r.status==='check';
  const useful=r.k==='renew'&&ok?'<p>Αν εγκριθεί, το πρόγραμμα καλύπτει 60% των επιλέξιμων δαπανών με ανώτατη ενίσχυση 8.100 €. Η εκτίμηση εργασιών της αγγελίας δεν είναι εγκεκριμένη δαπάνη.</p>':'';
  return '<details class="opReview"'+(expanded?' open':'')+'><summary>'+esc(r.label)+' · '+names[r.status]+'</summary>'+
    '<p><b>'+esc(r.why)+'</b></p><p>'+esc(r.next)+'</p>'+useful+links(r,ok)+
    (r.fresh?'<small>Έλεγχος πηγής '+esc(r.checked.split('-').reverse().join('/'))+' · Κανένα όφελος δεν έχει αφαιρεθεί από το κόστος.</small>':'')+'</details>'
 }
 // Conditional arithmetic only, outside valuation, cost, screen and portfolio.
 function aid(x,budget,confirmed,day=nmDate()){
  if(review(x,'renew',day).status!=='check'||confirmed!==true||!['use','full'].includes(x.right)||!(x.share>=50&&x.share<=100))return null;
  if(!Number.isFinite(budget)||budget<=0||budget>1e11||Math.abs(budget*100-Math.round(budget*100))>.001)return null;
  const cents=Math.round(budget*100);
  const grant=Math.min(810000,Math.round(cents*3/5));
  return {grant,cash:cents-grant,cents}
 }
 function scenario(x){
  if(selected!=='renew'||review(x).status!=='check')return '';
  if(!['use','full'].includes(x.right)||!(x.share>=50))return '<p>Για σύγκριση δαπάνης συμπληρώστε πρώτα το δικαίωμα και το ποσοστό στην «Αλλαγή».</p>';
  return '<div class="mkBox"><h3>Εργασίες με ή χωρίς ενίσχυση</h3>'+
   field('Επιλέξιμες εργασίες (€)',inp('op-amount','','','inputmode="decimal"'))+
   '<label class="nmCheck"><input type="checkbox" id="op-confirm"><span>Έλεγξα στην επίσημη πηγή τις προϋποθέσεις για τον δικαιούχο, το ακίνητο και τις δαπάνες.</span></label>'+
   '<button type="button" class="btn outline" id="op-calc">Σύγκριση σεναρίων</button><div id="op-result" role="status"></div></div>'
 }
 function bind(x){
  const button=$('op-calc');if(!button)return;
  const out=$('op-result');
  button.parentElement.oninput=()=>{out.textContent=''};
  button.onclick=()=>{
   const r=aid(x,eurosInput(val('op-amount')),$('op-confirm').checked);
   if(!r){out.textContent='Ελέγξτε την πηγή, τις προϋποθέσεις και το ποσό εργασιών.';return}
   nmResult(out,'Πιθανή ενίσχυση μόνο αν εγκριθεί',r.grant,[['Κόστος χωρίς έγκριση',nmChoices.euro(r.cents)],['Κόστος μετά την ενίσχυση',nmChoices.euro(r.cash)]],'Η σύγκριση αφορά μόνο τις εργασίες. Το πλάνο αγοράς παραμένει χωρίς ενίσχυση.')
  }
 }
 function costLine(x,registry){
  const c=nmBuy.cost(x);
  const screen=nmBuy.screen(x,registry,nmEvidence,nmDate());
  const amount=c.high===null?'Εκκρεμεί το κόστος εργασιών.':'Με έξοδα και εργασίες έως '+euro(c.high)+' (σενάριο).';
  return '<small>'+esc(amount)+' '+(screen?'Όριο αναζήτησης '+esc(euro(Math.floor(screen.limit)))+' · '+screen.n+' μεταβιβάσεις.':'Χωρίς τεκμηριωμένο όριο αναζήτησης.')+'</small>'
 }
 const tag=x=>'<small class="opTag">'+names[review(x).status]+' · '+esc(goal(selected)[1])+'</small>';
 const rank=r=>({check:0,manual:1,skip:2,expired:3})[r.status];
 function order(a,b){return rank(a)-rank(b)}
 return {picker,lead,review,detail,aid,scenario,bind,costLine,tag,order,set,current:()=>selected}
})();
