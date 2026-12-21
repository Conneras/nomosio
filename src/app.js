/* Τα φίλτρα και οι υπολογισμοί γίνονται μόνο στον browser. */
/* 1. Προθεσμίες που πέρασαν δεν φαίνονται */
const athens=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Athens'}).format(new Date());
const today=athens();
const removeExpired=()=>{
 document.querySelectorAll('[data-until]').forEach(el=>{
  if(el.dataset.until<today)(el.hasAttribute('data-notice')?el:el.closest('article.item')||el).remove();
 });
 document.querySelectorAll('[data-hide-empty]').forEach(box=>{box.hidden=!box.querySelector('[data-until]')});
};
removeExpired();
const plain = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ς/g, 'σ');
function everydayQuery(value){
 const raw=plain(value).replace(/(?:a|α)\s*[-.]?\s*21(?!\d)/g,'α21').match(/[\p{L}\d]+/gu)||[];
 const aliases=new Map([['epidoma','επιδομ'],['paidiou','παιδι'],['paidion','παιδι'],['enoikiou','ενοικι'],['enoikio','ενοικι'],['stegasis','στεγασ'],['syntaxeis','συνταξ'],['sintaxeis','συνταξ'],['opeka','οπεκα'],['μπαινουν','πληρω'],['μπαινει','πληρω']]);
 const words=raw.filter(t=>!['ποτε','οι','το','μου','τα','η','θα','για','πωσ','στην','ο','εχω','να','του','των','τον','τησ','την','απο','παιρνω','δικαιουμαι'].includes(t));
 return (words.length?words:raw).map(t=>aliases.get(t)||['επιδομ','παιδι','πληρω','συνταξ','ενοικι','στεγασ','υπερωρι','χριστουγενν','επιστροφ'].find(start=>t.startsWith(start))||t);
}
/* 2. «Ποιος είσαι;» στη σελίδα Τι δικαιούμαι */
const who = document.getElementById('who');
let filtersChanged=false;
if (who) {
  const items = [...document.querySelectorAll('.item[data-who]')];
  const count = document.getElementById('count');
  who.hidden = false;
  const find = document.getElementById('find');
  const words = new Map(find ? items.map(it => [it, plain(it.textContent+' '+(it.dataset.words||''))]) : []);
  const picks=new Set();
  const show = () => {
    const ask = find ? everydayQuery(find.value) : [];
    const pick=picks.size>0;
    let own = 0, all = 0;
    items.forEach(it => {
      const tags = it.dataset.who.split('|');
      const mine = pick && tags.some(tag=>picks.has(tag)), forAll = tags.includes('όλοι');
      const hit = ask.every(w => words.get(it).includes(w));
      it.hidden = !hit || !!pick && !mine && !forAll;
      if (!it.matches('.date')) it.style.order = pick && !mine ? 1 : 0;
      if (it.hidden) return;
      if (mine) own++; else all++;
    });
    if(!find){
      document.querySelectorAll('.day').forEach(day=>day.hidden=!day.querySelector('.date:not([hidden])'));
      const months=[...document.querySelectorAll('.month')];
      months.forEach(m=>m.hidden=!m.querySelector('.day:not([hidden])'));
      const first=months.find(m=>!m.hidden);
      if(first&&!months.some(m=>!m.hidden&&m.open))first.open=true;
    }
    count.textContent = own + all === 0 ? 'Δεν βρήκαμε κάτι. Δοκίμασε άλλη λέξη.' : pick ? own + ' για σένα και ' + all + ' για όλους.' : all + (ask.length ? ' βρέθηκαν.' : ' συνολικά.');
  };
  who.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    filtersChanged=true;
    const value=b.dataset.who;
    if(!value||!find)picks.clear();
    if(value){if(picks.has(value))picks.delete(value);else picks.add(value)}
    who.querySelectorAll('button[data-who]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.who?picks.has(x.dataset.who):!picks.size));
    show();
  });
  show();
  if (find) find.addEventListener('input', ()=>{filtersChanged=true;show()});
}

/* Η αναζήτηση δεν διαβιβάζεται, ούτε μπαίνει στη διεύθυνση της σελίδας. */
const lookup=document.getElementById('lookup'),lawQuery=document.getElementById('law-query');
function bindSearch(field,rows,out){
 const records=rows.map(node=>({node,title:plain(node.querySelector('b,h3').textContent),
   words:plain(node.textContent+' '+(node.dataset.words||''))}));
 function search(){
   const terms=field===lookup?everydayQuery(field.value):plain(field.value).match(/[\p{L}\d]+/gu)||[];
   let n=0;
   const exact=[],other=[];
   for(const {node,title,words} of records){
     node.hidden=!terms.every(t=>words.includes(t));
     if(!node.hidden)n++;
     if(field===lookup && !node.hidden)(terms.every(t=>title.includes(t))?exact:other).push(node);
   }
   if(field===lookup){
     if(terms.length)document.querySelector('#matches ul').append(...exact,...other);
     document.getElementById('edition').hidden=!!terms.length;
     document.getElementById('matches').hidden=!terms.length;
   }
   out.textContent=!n?'Δεν βρήκαμε κάτι. Δοκίμασε άλλη λέξη.':n===1?'1 αποτέλεσμα':n+' αποτελέσματα';
 }
 field.oninput=()=>{filtersChanged=true;search()};
 field.addEventListener('keydown',e=>{if(e.key==='Escape'){field.value='';search()}});
 search();
 return ()=>{field.value='';search()};
}
let clearFront,clearLaws;
if(lookup){
 document.getElementById('front-search').hidden=false;
 if(location.protocol==='https:'&&navigator.clipboard?.writeText){
   document.querySelectorAll('.permalink').forEach(a=>{
     const copy=document.createElement('button');
     copy.type='button';copy.className='permalink';copy.textContent='Αντιγραφή συνδέσμου';
     copy.setAttribute('aria-live','polite');
     copy.onclick=async()=>{
       try{
         await navigator.clipboard.writeText(location.origin+'/'+a.hash);
         copy.textContent='Αντιγράφηκε';
         setTimeout(()=>copy.textContent='Αντιγραφή συνδέσμου',2400);
       }catch{copy.replaceWith(a);a.focus()}
     };
     a.replaceWith(copy);
   });
 }
 clearFront=bindSearch(lookup,[...document.querySelectorAll('#matches li')],document.getElementById('results-count'));
 document.getElementById('erase').onclick=()=>{clearFront();lookup.focus()};
 document.getElementById('matches').addEventListener('click',e=>{
   const a=e.target.closest('a');
   if(!a?.hash.startsWith('#nea-')||e.ctrlKey||e.metaKey||e.shiftKey)return;
   e.preventDefault();
   clearFront();
   if(location.hash===a.hash)openTarget();else location.hash=a.hash;
 });
}
if(lawQuery){
 document.getElementById('law-find').hidden=false;
 clearLaws=bindSearch(lawQuery,[...document.querySelectorAll('article[id^="law-"]')],document.getElementById('law-count'));
}
/* 3. Σύνδεσμος προς συγκεκριμένο στοιχείο: άνοιξέ το */
function openTarget() {
  let el;try{el = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));}catch{return}
  if(el?.classList?.contains('story')){
    if(lookup.value)clearFront();
    el.open=true;
    el.querySelector('summary').focus({preventScroll:true});
    el.scrollIntoView();
    return;
  }
  if(el?.hidden&&lawQuery)clearLaws();
  if(el?.id==='email'){
    const box=el.querySelector('details');
    if(box)box.open=true;
  }
  if(el && el.matches('.item[hidden]')&&who){
    const find=document.getElementById('find');
    if(find)find.value='';
    who.querySelector('[data-who=""]').click();
  }
  const d = el && el.matches('.item') && (el.closest('details') || el.querySelector('details'));
  if (d) { d.open = true; el.scrollIntoView(); }
}
addEventListener('hashchange', openTarget);
openTarget();
// Η τελική φόρτωση δεν πρέπει να ακυρώνει αναζήτηση που μόλις άρχισε.
addEventListener('load', ()=>{if(!filtersChanged)openTarget()});
