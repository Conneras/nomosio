'use strict';
// Only a separate, explicitly enabled family space and an anonymous public
// listing reader live here. No access to the original single-household UI.
const nmService='https://oikos-family-atlas.bloomycuckoo512.chatgpt.site';
const nmCloud=(()=>{
 let pending=null;
 function clear(){pending=null}
 function open(){
  if(demo||broken)return;
  clear();
  const items=db.records.map(p=>'<label class="nmCheck"><input name="nmGroup" type="checkbox" value="'+esc(p.id)+'"><span>'+esc(label(p))+' · '+esc(displayPlace(p))+
    '<small>'+esc(p.rights.map(r=>person(r.person).name).join(', '))+'</small></span></label>').join('');
  modal('Κοινός οικογενειακός χάρτης',
   '<p>Συνδεθείτε με ChatGPT ως διαχειριστής. Μπορείτε να προσκαλέσετε έως τέσσερα κινητά για ανάγνωση χωρίς λογαριασμό. Εγκρίνετε το καθένα με τον δικό του κωδικό.</p>'+
   '<p><a class="btn primary" target="_blank" rel="noopener noreferrer" href="'+nmService+'/nomosio/">Σύνδεση και προσκλήσεις</a></p>'+
   (items?'<h3>Μεταφορά για προεπισκόπηση</h3><p>Αφού συνδεθείτε, επιλέξτε όσα ακίνητα θέλετε να εμφανίζονται στον κοινό χάρτη. Η αποθήκευση θα γίνει μόνο με δεύτερη επιβεβαίωση εκεί.</p>'+items:
   '<p>Προσθέστε πρώτα ακίνητα ή εισαγάγετε το Ε9 για να δημιουργήσετε κοινό χάρτη.</p>')+
   '<small>Η ξεχωριστή σελίδα του Oikos λαμβάνει μόνο τον επιλεγμένο χάρτη, διευθύνσεις, ΚΑΕΚ, ονόματα και δικαιώματα, χωρίς οικονομικά, αρχεία ή αγγελίες. Δεν υπάρχει αυτόματος συγχρονισμός. Αν το κινητό απομονώνει τις καρτέλες, χρησιμοποιήστε την «Οικογενειακή μεταφορά» και ανοίξτε το προστατευμένο αρχείο εκεί.</small>'+error,
   btn('close','Κλείσιμο','btn')+(items?'<button class="btn primary" id="nmGroupOpen">Προεπισκόπηση στο Oikos</button>':''),'nmDialog mkDialog');
  if(!items)return;
  $('nmGroupOpen').onclick=()=>{
   clear();
   const ids=qa('input[name=nmGroup]:checked',$('modal')).map(el=>el.value);
   if(!ids.length)return warn('Επιλέξτε τουλάχιστον ένα ακίνητο.');
   const old=portfolio,button=$('nmGroupOpen');
   const data=transferData(nmExchange.subset(old,ids));
   const channel=uuid(),win=window.open(nmService+'/nomosio/#preview='+channel,'_blank');
   if(!win)return warn('Δεν άνοιξε η καρτέλα. Επιτρέψτε το άνοιγμα ή χρησιμοποιήστε την οικογενειακή μεταφορά.');
   pending={win,channel,data,old,button,ids,until:Date.now()+90000};
   $('error').textContent='Περιμένουμε τη νέα καρτέλα. Αν ζητήσει σύνδεση, ολοκληρώστε τη και επιστρέψτε εδώ για νέα προεπισκόπηση.'
  }
 }
 window.addEventListener('message',e=>{
  const p=pending;
  if(!p||e.origin!==nmService||e.source!==p.win||e.data?.type!=='nomosio-ready-v1'||e.data.channel!==p.channel)return;
  clear();
  if(p.until<Date.now()||p.old!==portfolio||get(key)!==saved||!p.button.isConnected||!$('modal').open)return;
  if(qa('input[name=nmGroup]:checked',$('modal')).map(el=>el.value).join('|')!==p.ids.join('|'))return;
  p.win.postMessage({type:'nomosio-preview-v1',channel:p.channel,data:p.data},nmService);
  dismiss();notice('Ελέγξτε την προεπισκόπηση στη νέα καρτέλα.')
 });
 window.addEventListener('pagehide',clear);
 return {open,clear}
})();
