'use strict';
// A separate browser-only workspace. Never boot the single-household Oikos
// server on a shared public origin. Local ownership confers no server access.
const syncBase=null,account={owner:true},lockedOut=false;
const allowChange=()=>true,mayRemove=()=>true,localSnapshot=next=>JSON.stringify(next),queueFamily=()=>{};
const sameData=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const publicView=d=>transferData(validPortfolio(transferData(d,true)),true);
const familyLink=()=>'<span>'+T('Only on this browser. Use a private device and keep a protected backup.','Μόνο σε αυτό το πρόγραμμα περιήγησης. Χρησιμοποιήστε προσωπική συσκευή και κρατήστε προστατευμένο αντίγραφο.')+' <a href="/aporrito/#akinita">'+T('Privacy','Απόρρητο')+'</a></span>';
const familyPanel=()=>'<p class="nmLocal">'+T('Group family holdings on this device. Names here do not create accounts.','Συγκεντρώστε τα ακίνητα της οικογένειας σε αυτή τη συσκευή. Η προσθήκη ονόματος δεν δημιουργεί λογαριασμό.')+'</p>';
const familyLine=()=>'';
function familyTools(){
 return demo?'':'<div class="mkActions">'+btn('buy-cloud',I('users-round')+'Κοινός χάρτης και κινητά','btn primary')+btn('buy-family',I('users-round')+'Οικογενειακή μεταφορά','btn outline')+btn('restore-open',I('folder-open')+'Προσθήκη από Oikos','btn outline')+'</div>'
}
function startFamily(){
 key='nomosio-oikos-local-1';saved=get(key);
 try{portfolio=loadLocalPortfolio(saved)}catch{broken=true;portfolio=fresh()}
 db=portfolio;
 document.documentElement.classList.toggle('large',bigText);
 document.body.classList.remove('locked');
 initMap();render(true);document.fonts.ready.then(drawAtlas);
 if(broken)backup();else if(['#agora','#family'].includes(location.hash)){tab=location.hash==='#agora'?'market':'family';render()}
 document.addEventListener('visibilitychange',()=>{
   if(!document.hidden&&!broken&&!$('modal').open&&document.activeElement?.id!=='query'&&homeDay!==todayLocal())render()
 });
 window.addEventListener('pageshow',e=>{if(e.persisted&&get(key)!==saved)location.reload()});
 window.addEventListener('storage',e=>{
   if((e.key===key||e.key===null)&&get(key)!==saved){
     if(!$('modal').open)location.reload();
     else notice(T('Data changed in another tab. Please reload.','Τα δεδομένα άλλαξαν σε άλλη καρτέλα. Κάντε ανανέωση.'))
   }
 })
}
