'use strict';
let lastUndo=null,undoLabel='',vaultTimer;
const filesTitle=()=>T('Documents','Έγγραφα');
const docCount=n=>many(n,T('file','αρχείο'),T('files','αρχεία'));
const getProperty=id=>db.records.find(p=>p.id===id);
function detailLinks(p){
 const id='data-id="'+esc(p.id)+'"';
 const row=html=>html?'<div class="detailLinks quickLinks">'+html+'</div>':'';
 const fold=(title,html)=>html?'<details class="toolFold"><summary>'+title+'</summary>'+row(html)+'</details>':'';
 return row(routeDetail(p)+btn('documents',I('folder-open',19)+filesTitle()+(p.docs?.length?' · '+p.docs.length:''),'btn outline',id))+
 fold(T('Finances','Οικονομικά'),btn('finance',I('chart-no-axes-column',19)+T('My estimate','Η εκτίμησή μου'),'btn outline',id)+ledgerDetail(p)+acreDetail(p))
}
function secretFields(setup){
 const input=(id,label)=>field(label,'<input type="password" id="'+id+'" maxlength="256" autocomplete="'+(setup?'new-password':'current-password')+'" spellcheck="false" autocapitalize="off">');
 return input('pass',setup?T('New password · 12+ characters','Νέος κωδικός · 12+ χαρακτήρες'):T('Password','Κωδικός'))+
 (setup?input('repeat',T('Confirm password','Επιβεβαίωση κωδικού'))+'<small>'+T('Use a unique passphrase and keep it somewhere safe. Forgotten passwords cannot be recovered.','Χρησιμοποιήστε μοναδική φράση και φυλάξτε τη. Δεν γίνεται ανάκτηση ξεχασμένου κωδικού.')+'</small>':'')
}
function passValue(){
 const raw=$('pass').value;
 if($('repeat')&&(raw.trim().length<12||$('repeat').value!==raw)){warn(T('Use at least 12 characters and enter the same password twice.','Δώστε τον ίδιο κωδικό με τουλάχιστον 12 χαρακτήρες δύο φορές.'));return null}
 if(!raw){warn(T('Enter a password.','Δώστε κωδικό.'));return null}
 return raw
}
const secretError=()=>T('Check the password and file. No records have changed.','Ελέγξτε τον κωδικό και το αρχείο. Δεν άλλαξαν στοιχεία.');
const fileError=()=>T('Cannot access the file. Check your storage or restore a protected backup.','Αδυναμία πρόσβασης. Ελέγξτε τον χώρο ή επαναφέρετε προστατευμένο αντίγραφο.');
const vaultHint=()=>T('Documents are encrypted here. The map, ownership and values remain visible in this browser profile. Clearing site data removes everything.','Τα έγγραφα κρυπτογραφούνται. Χάρτης, δικαιώματα και αξίες παραμένουν ορατά σε αυτό το προφίλ. Η διαγραφή δεδομένων του ιστοτόπου τα αφαιρεί όλα.');
function workButton(b,fn,onerror=fileError){
 if(b.disabled)return;
 b.disabled=true;const original=b.innerHTML;
 b.textContent=T('Working…','Επεξεργασία…');
 if($('error'))$('error').textContent='';
 return Promise.resolve().then(fn).catch(()=>{if(b.isConnected)warn(onerror())}).finally(()=>{if(b.isConnected){b.disabled=false;b.innerHTML=original}})
}
function uploads(){
 return field(T('Choose a file','Επιλογή αρχείου'),'<input type="file" id="attachment" accept=".pdf,.jpg,.jpeg,.png">')+'<small>'+T('PDF, JPG or PNG · 12 MB per file · 48 MB vault','PDF, JPG ή PNG · 12 MB ανά αρχείο · 48 MB συνολικά')+'</small>'
}
function docGate(p){
 if(!p)return;
 if(demo)return modal(filesTitle(),'<p>'+T('Add a personal property to attach documents. Demo properties are temporary.','Προσθέστε προσωπικό ακίνητο για αποθήκευση εγγράφων. Τα ακίνητα επίδειξης είναι προσωρινά.')+'</p>',cancel()+btn('new',T('Add property','Προσθήκη'),'btn primary'));
 const setup=!portfolio.vault;
 const info=setup?T('Set one password for all family documents and future protected backups.','Ορίστε έναν κωδικό για όλα τα οικογενειακά έγγραφα και τα επόμενα προστατευμένα αντίγραφα.'):T('Enter your family document password. Closing this window locks the vault.','Δώστε τον κωδικό οικογενειακών εγγράφων. Κλείνοντας το παράθυρο κλειδώνετε τα έγγραφα.');
 modal(filesTitle(),'<div class="docFields"><div><h3>'+assetTitle(p)+'</h3><small>'+assetSubtitle(p)+' · '+docCount(p.docs?.length||0)+'</small></div><div class="message">'+info+'</div>'+(setup?uploads():'')+secretFields(setup)+'<small>'+vaultHint()+'</small>'+error+'</div>',btn('detail',T('Back','Πίσω'),'btn','data-id="'+esc(p.id)+'"')+'<button id="unlock" class="btn primary">'+I('lock-keyhole',17)+(setup?T('Encrypt & save','Κρυπτογράφηση'):T('Unlock','Ξεκλείδωμα'))+'</button>');
 const b=$('unlock');
 b.onclick=()=>workButton(b,async()=>{
  const pass=passValue();if(!pass)return;
  const file=$('attachment')?.files[0];
  if(setup&&!validUpload(file))return;
  let secret;
  try{secret=setup?await createSafe(pass):{info:portfolio.vault,k:await openSafe(pass,portfolio.vault)}}
  catch{if(b.isConnected)warn(secretError());return}
  if(!b.isConnected)return;
  if(setup)await putDoc(p.id,file,secret,b);
  else await docManager(p.id,secret,b)
 })
}
function validUpload(file){
 if(!file||!file.size||file.size>maxFile){warn(T('Choose a non-empty PDF, JPG or PNG up to 12 MB.','Επιλέξτε PDF, JPG ή PNG έως 12 MB.'));return false}
 return true
}
async function putDoc(pid,file,secret,anchor){
 const prior=portfolio,record=prior.records.find(r=>r.id===pid);
 if(!record||!validUpload(file))return;
 const bytes=new Uint8Array(await file.arrayBuffer());let name;
 try{name=safeName(file.name,fileKind(bytes))}catch{if(anchor.isConnected)warn(T('Unsupported file. Use PDF, JPG or PNG.','Μη συμβατό αρχείο. Χρησιμοποιήστε PDF, JPG ή PNG.'));return}
 let total=0;
 for(const f of fileList(prior)){
  const prev=await storedFile(secret.info,f.id);total+=prev.length;
  if(pid===f.owner){
   const old=await decodeDoc(secret.k,f.id,pid,prev);
   if(old.name===name){if(anchor.isConnected)warn(T('A document with this name is already here. Rename the new file first.','Υπάρχει έγγραφο με αυτό το όνομα. Αλλάξτε όνομα στο νέο αρχείο.'));return}
  }
 }
 const id=uuid(),data=await encodeDoc(secret.k,id,pid,name,bytes);
 if(!anchor.isConnected||portfolio!==prior)return;
 if(total+data.length>maxVault)return warn(T('The document vault is full.','Ο χώρος εγγράφων γέμισε.'));
 const next=structuredClone(prior),p=next.records.find(r=>r.id===pid);
 next.vault=secret.info;p.docs=[...(p.docs||[]),id];
 await storeFiles(secret.info,new Map([[id,data]]));
 if(!anchor.isConnected||portfolio!==prior||!commit(next,true,'no-undo')){
  await removeFiles(secret.info,[id]);if(anchor.isConnected)warn(fileError());return
 }
 render();await docManager(pid,secret,anchor,T('Saved. Download a new protected backup to keep a second copy.','Αποθηκεύτηκε. Κρατήστε και νέο προστατευμένο αντίγραφο.'))
}
async function docManager(pid,secret,anchor,message=''){
 const p=getProperty(pid),items=[];
 for(const id of p.docs||[]){
  const encrypted=await storedFile(secret.info,id),file=await decodeDoc(secret.k,id,pid,encrypted);
  items.push({id,name:file.name,size:file.bytes.length})
 }
 if(!anchor.isConnected)return;
 modal(filesTitle(),'<div class="docFields" id="openVault"><div><h3>'+assetTitle(p)+'</h3><small>'+assetSubtitle(p)+' · '+docCount(items.length)+'</small></div>'+
 (message?'<div class="message">'+message+'</div>':'')+items.map((f,i)=>'<div class="fileEntry"><div class="flex"><b>'+esc(f.name)+'</b><small>'+fmt(Math.ceil(f.size/1024))+' KB</small></div><button class="icon" data-get="'+i+'" aria-label="'+esc(T('Download ','Λήψη ')+f.name)+'">'+I('download')+'</button><button class="icon danger" data-drop="'+i+'" aria-label="'+esc(T('Remove ','Αφαίρεση ')+f.name)+'">'+I('trash-2')+'</button></div>').join('')+
 '<div hidden id="fileQuestion"></div>'+uploads()+'<small>'+T('Downloaded files are unencrypted. This window locks after five minutes.','Οι λήψεις είναι χωρίς κρυπτογράφηση. Αυτόματο κλείδωμα σε πέντε λεπτά.')+'</small>'+error+'</div>',
 btn('close',I('lock-keyhole',16)+T('Lock','Κλείδωμα'),'btn')+'<button id="addDoc" class="btn primary">'+I('plus',17)+T('Save file','Αποθήκευση')+'</button>');
 const panel=$('openVault'),question=$('fileQuestion');
 clearTimeout(vaultTimer);vaultTimer=setTimeout(()=>{if(panel.isConnected)dismiss()},300000);
 const b=$('addDoc');
 b.onclick=()=>workButton(b,()=>putDoc(pid,$('attachment').files[0],secret,b));
 function ask(title,action,cb,cls='primary'){
  question.hidden=false;question.className='warning';question.innerHTML='<b>'+esc(title)+'</b><div class="inline"><button class="btn">'+T('Cancel','Άκυρο')+'</button><button class="btn '+cls+'">'+action+'</button></div>';
  const [cancelBtn,ok]=qa('button',question);
  cancelBtn.onclick=()=>{question.hidden=true;question.innerHTML=''};
  ok.onclick=()=>workButton(ok,()=>cb(ok));question.scrollIntoView({block:'nearest'})
 }
 for(const a of qa('[data-get]',panel))a.onclick=()=>{
  const f=items[+a.dataset.get];
  ask(T('Download an unencrypted copy?','Λήψη χωρίς κρυπτογράφηση;'),T('Download','Λήψη'),async ok=>{
   const file=await decodeDoc(secret.k,f.id,pid,await storedFile(secret.info,f.id));
   if(ok.isConnected){download(file.name,file.bytes,file.type);question.hidden=true;question.innerHTML=''}
  })
 };
 for(const a of qa('[data-drop]',panel))a.onclick=()=>{
  const f=items[+a.dataset.drop];
  ask(T('Permanently remove ','Διαγραφή και των αγγελιών. Οριστική διαγραφή ')+f.name+'?',T('Remove','Αφαίρεση'),async ok=>{
   const next=structuredClone(portfolio),doc=next.records.find(r=>r.id===pid);
   doc.docs=doc.docs.filter(id=>id!==f.id);
   if(!fileCount(next))delete next.vault;
   if(!commit(next,true,'no-undo'))return warn(fileError());
   try{await removeFiles(secret.info,[f.id])}catch{if(ok.isConnected)warn(T('The link was removed. Clear browser storage to remove leftover encrypted files.','Η σύνδεση αφαιρέθηκε. Παραμένουν κρυπτογραφημένα δεδομένα στον browser.'));return}
   if(!ok.isConnected)return;
   render();if(next.vault)await docManager(pid,secret,ok);else details(doc)
  },'outline danger')
 }
}
function backupNote(){
 const when=Number(get(key+'-prepared'));
 if(!(when>0&&when<=Date.now()))return '';
 return '<small>'+T('Last backup prepared here','Τελευταία δημιουργία αντιγράφου εδώ')+' · '+esc(new Date(when).toLocaleString(lang==='el'?'el-GR':'en-GB',{dateStyle:'short',timeStyle:'short'}))+'<br>'+T('Check that the file is in Downloads.','Ελέγξτε ότι το αρχείο υπάρχει στις Λήψεις.')+'</small>'
}
function expiryReminder(){
 if(demo||!account?.phone||!account.expires||account.expires-Date.now()>14*86400000)return '';
 const local=portfolio.records.some(p=>p.docs?.length||p.money||p.ledger?.length||p.market);
 const date=new Date(account.expires).toLocaleDateString(lang==='el'?'el-GR':'en-GB');
 return '<div class="phoneExpiry">'+I('smartphone',19)+'<div><b>'+T('Phone access ends on ','Η πρόσβαση λήγει στις ')+esc(date)+'</b><small>'+T('Ask your family for a new invitation.','Ζητήστε νέα πρόσκληση από την οικογένεια.')+
 (local?' '+T('Back up your private items before reconnecting.','Κρατήστε πρώτα αντίγραφο των προσωπικών στοιχείων.'):'')+'</small>'+
 (local?btn('protected',T('Save a backup','Λήψη αντιγράφου'),'link'):'')+'</div></div>'
}
function backup(){
 if(broken){
  const title=T('Recover your portfolio','Ανάκτηση χαρτοφυλακίου');
  const message=T('Oikos could not read the saved records. They have been left untouched. Save a private copy before restoring a backup or clearing this browser.','Αδυναμία ανάγνωσης των αποθηκευμένων εγγραφών. Παραμένουν ανέπαφες. Φυλάξτε ιδιωτικό αντίγραφο πριν από επαναφορά ή διαγραφή.');
  return modal(title,'<div class="docFields"><div class="warning">'+message+'</div>'+
   btn('raw-copy',I('download',16)+T('Download unreadable records','Λήψη μη αναγνώσιμων εγγραφών'),'btn outline')+
   '<small>'+T('Unencrypted text only. Attachments are stored separately and excluded.','Μη κρυπτογραφημένο κείμενο. Δεν περιλαμβάνονται συνημμένα.')+'</small></div>',
   btn('purge',T('Erase personal data','Διαγραφή δεδομένων'),'btn danger')+btn('restore-open',T('Restore a backup','Επαναφορά αντιγράφου'),'btn primary'))
 }
 const has=portfolio.records.length||portfolio.people.length||portfolio.purchases?.length;
 const action=(a,ic,title,copy)=>btn(a,I(ic,21)+'<span><b>'+title+'</b><small>'+copy+'</small></span>','safeOption');
 modal(T('Backup & data','Αντίγραφα και δεδομένα'),'<div class="docFields"><div class="message">'+propCount(portfolio.records.length)+' · '+docCount(fileCount(portfolio))+'<br>'+(syncBase?T('Family records sync. Keep a backup for private data.','Τα κοινά στοιχεία συγχρονίζονται. Κρατήστε αντίγραφο για τα προσωπικά σας δεδομένα.'):T('This browser only. Back up before changing devices.','Μόνο σε αυτή τη συσκευή. Κρατήστε αντίγραφο πριν αλλάξετε συσκευή.'))+'</div>'+
 backupNote()+
 (has?action('protected','lock-keyhole',T('Protected backup','Προστατευμένο αντίγραφο'),T('All holdings, estimates and documents.','Ακίνητα, αγγελίες, εκτιμήσεις και έγγραφα.')):'')+
 (syncBase?action('restore-open','folder-open',T('Restore private items','Επαναφορά προσωπικών στοιχείων'),T('Protected backup to this device only.','Από προστατευμένο αντίγραφο μόνο σε αυτή τη συσκευή.'))+action('family-open','users-round',T('Family sync','Συγχρονισμός'),T('Manage your account','Διαχείριση λογαριασμού')):action('restore-open','folder-open',T('Restore a backup','Επαναφορά αντιγράφου'),T('Open an Oikos backup or an older JSON file.','Άνοιγμα αντιγράφου Oikos ή παλαιότερου JSON.')))+
 (lastUndo?action('undo-open','rotate-ccw',T('Undo last change','Αναίρεση αλλαγής'),undoLabel):'')+
 (portfolio.records.length?action('transfer','file-down',T('Transfer to Acre','Μεταφορά στο Acre'),T('Unencrypted JSON with map and ownership records only.','JSON χωρίς κρυπτογράφηση, μόνο με ακίνητα και δικαιώματα.')):'')+
 '<small>'+vaultHint()+'</small>'+btn('credits',I('info',16)+T('About Oikos','Σχετικά με το Oikos'),'link')+error+'</div>',(has&&!syncBase?btn('purge',T('Erase personal data','Διαγραφή δεδομένων'),'btn danger'):'')+'<span class="spacer"></span>'+btn('close',T('Done','Τέλος'),'btn primary'))
}
function protectedBackup(){
 const existing=portfolio.vault;
 modal(T('Protected backup','Προστατευμένο αντίγραφο'),'<div class="docFields"><p>'+T('Includes all personal properties, family members, reminders, estimates, payments and saved files. Demo records are excluded.','Περιλαμβάνει όλα τα προσωπικά ακίνητα, αγγελίες, μέλη, υπενθυμίσεις, εκτιμήσεις, κινήσεις και αρχεία. Τα δείγματα εξαιρούνται.')+'</p>'+
 (existing?'<div class="message">'+T('Use your document vault password.','Χρησιμοποιήστε τον κωδικό εγγράφων.')+'</div>':'')+secretFields(!existing)+error+'</div>',btn('data',T('Back','Πίσω'),'btn')+'<button id="archive" class="btn primary">'+I('download',16)+T('Download','Λήψη')+'</button>');
 const b=$('archive');
 b.onclick=()=>workButton(b,async()=>{
  const pass=passValue();if(!pass)return;
  const prior=portfolio;
  let secret;
  try{secret=existing?{info:existing,k:await openSafe(pass,existing)}:await createSafe(pass)}catch{if(b.isConnected)warn(secretError());return}
  const out=await archivePortfolio(prior,secret,id=>storedFile(existing,id));
  if(!b.isConnected||prior!==portfolio)return;
  download('Oikos-'+todayLocal()+'.oikos',out,'application/octet-stream');remember(key+'-prepared',String(Date.now()));dismiss();
  notice(T('Backup prepared. Check your downloads.','Το αντίγραφο ετοιμάστηκε. Ελέγξτε τις λήψεις.'))
 })
}
function restoreOpen(){
 const shared=!!syncBase;
 modal(T('Restore a backup','Επαναφορά αντιγράφου'),'<div class="docFields">'+field(shared?T('Protected Oikos file','Προστατευμένο αρχείο Oikos'):T('Oikos or JSON file','Αρχείο Oikos ή JSON'),'<input type="file" id="restore" accept="'+(shared?'.oikos':'.oikos,.json')+'">')+'<div id="passwordBox">'+secretFields(false)+'</div><small>'+(shared?T('Add private files and finances without changing the map.','Προσθήκη αρχείων και οικονομικών στοιχείων χωρίς αλλαγή του χάρτη.'):T('Preview before replacing anything. Online matching is off after restore.','Δείτε τα στοιχεία πριν την αντικατάσταση. Η αυτόματη αναζήτηση ΚΑΕΚ απενεργοποιείται.'))+'</small>'+error+'</div>',btn('data',T('Back','Πίσω'),'btn')+'<button id="previewRestore" class="btn primary">'+T('Preview','Προεπισκόπηση')+'</button>');
 const input=$('restore'),b=$('previewRestore');
 const plain=f=>/\.json$/i.test(f?.name||'');
 input.onchange=()=>{$('passwordBox').hidden=plain(input.files[0]);$('pass').value=''};
 b.onclick=()=>workButton(b,async()=>{
  const f=input.files[0];if(!f||!f.size||shared&&plain(f)||f.size>(plain(f)?7000000:maxVault+7600000))return warn(T('Select a valid backup file.','Επιλέξτε έγκυρο αρχείο.'));
  const pass=plain(f)?null:passValue();if(!plain(f)&&!pass)return;
  const result=plain(f)?{data:validPortfolio(JSON.parse(await f.text())),files:new Map()}:await readArchive(new Uint8Array(await f.arrayBuffer()),pass);
  if(!b.isConnected||input.files[0]!==f)return;
  const d=result.data,old=portfolio,damaged=broken;
  const counts=v=>propCount(v.records.length)+' · '+many(v.people.length,T('member','μέλος'),T('members','μέλη'))+' · '+docCount(fileCount(v))+' · '+(v.purchases?.length||0)+' αγγελίες';
  modal(T('Check restore','Έλεγχος επαναφοράς'),'<div class="docFields"><div><small>'+T('Current portfolio','Τρέχον χαρτοφυλάκιο')+'</small><b>'+(damaged?T('Unreadable data','Μη αναγνώσιμα στοιχεία'):counts(old))+'</b></div><div><small>'+esc(f.name)+'</small><b>'+counts(d)+'</b></div><div class="warning">'+T('This replaces all current records, estimates and documents. Make a backup first.','Θα αντικατασταθούν όλα τα ακίνητα, οι αγγελίες, οι εκτιμήσεις και τα έγγραφα. Κρατήστε πρώτα αντίγραφο.')+'</div>'+error+'</div>',cancel()+'<button id="acceptRestore" class="btn primary">'+T('Replace portfolio','Αντικατάσταση')+'</button>');
  if(!damaged)nmExchange.offerMerge(d,old);
  const yes=$('acceptRestore');
  yes.onclick=()=>workButton(yes,async()=>{
   if(result.files.size)await storeFiles(d.vault,result.files);
   if(!yes.isConnected||old!==portfolio||!commit(d,true,'recovery')){
    if(result.files.size)await clearOldFiles(d);
    if(yes.isConnected)warn(fileError());return
   }
   nmMarket.clear();resetParcels();wealthOwner='';dismiss();clearFilter();expanded=false;tab='properties';render(true);$('page').scrollTop=0;
   if(damaged)return notice(T('Restored. Earlier encrypted files may remain locally.','Έγινε επαναφορά. Ίσως παρέμειναν προηγούμενα κρυπτογραφημένα αρχεία.'));
   try{await clearOldFiles(old);notice(T('Restored. Use ΚΑΕΚ to match parcels.','Επαναφορά. Πατήστε ΚΑΕΚ για εύρεση ορίων.'))}catch{notice(T('Restored. Older encrypted files may remain locally.','Έγινε επαναφορά. Ίσως παρέμειναν παλιότερα κρυπτογραφημένα αρχεία.'))}
  })
 },secretError)
}
function transferModal(){
 modal(T('Transfer to Acre','Μεταφορά στο Acre'),'<div class="docFields"><div class="warning">'+T('This unencrypted JSON contains names, rights, shares, addresses and parcel codes. Keep it private. Files and values stay out.','Το JSON δεν έχει κρυπτογράφηση. Περιέχει ονόματα, δικαιώματα, ποσοστά, διευθύνσεις και ΚΑΕΚ. Φυλάξτε το ιδιωτικά. Δεν περιλαμβάνει αρχεία και αξίες.')+'</div><p>'+T('In Acre, select Family portfolio and Backup & restore. Back up Acre first. Restoring replaces its family map. The two apps do not sync automatically.','Στο Acre, επιλέξτε Family portfolio και Backup & restore. Κρατήστε πρώτα αντίγραφο. Η επαναφορά αντικαθιστά τον οικογενειακό χάρτη του Acre. Δεν υπάρχει αυτόματος συγχρονισμός.')+'</p></div>',cancel()+btn('export',I('download',17)+T('Download JSON','Λήψη JSON'),'btn primary'))
}
function undoOpen(){
 if(!lastUndo)return;
 modal(T('Undo last change?','Αναίρεση αλλαγής;'),'<div class="docFields"><p>'+esc(undoLabel)+'</p><p>'+T('Restore the personal portfolio to its previous state.','Επιστροφή του χαρτοφυλακίου στην προηγούμενη κατάσταση.')+'</p>'+error+'</div>',cancel()+btn('undo-now',I('rotate-ccw',16)+T('Undo','Αναίρεση'),'btn primary'))
}
function undoNow(){
 if(!lastUndo||!commit(lastUndo,true,'no-undo'))return;
 wealthOwner='';resetParcels();dismiss();clearFilter();expanded=false;tab='properties';render(true);$('page').scrollTop=0;
 notice(T('Change undone','Έγινε αναίρεση'))
}
async function erasePersonal(b){
 const prior=portfolio;
 if(!commit(fresh(),true,'recovery'))return;nmMarket.clear();
 try{localStorage.removeItem(key+'-prepared')}catch{}
 wealthOwner='';resetParcels();dismiss();clearFilter();tab='properties';expanded=false;render(true);$('page').scrollTop=0;
 try{await clearOldFiles(prior);notice(T('Personal records removed','Τα στοιχεία διαγράφηκαν'))}
 catch{notice(T('Map cleared. Clear site data to remove remaining encrypted files.','Ο χάρτης καθαρίστηκε. Διαγράψτε και τα δεδομένα ιστοτόπου για τα υπόλοιπα αρχεία.'))}
}
window.addEventListener('pagehide',()=>{
 if($('openVault')||$('pass')||$('acceptRestore')||$('acceptPrivate'))dismiss()
})

