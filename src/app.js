/* Τα φίλτρα και οι υπολογισμοί γίνονται μόνο στον browser. */
/* 1. Προθεσμίες που πέρασαν δεν φαίνονται */
const athens=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Athens'}).format(new Date());
const today=athens();
const removeExpired=()=>{
 document.querySelectorAll('[data-until]').forEach(el=>{
  if(el.dataset.until<today)(el.closest("article.item")||el).remove();
 });
 document.querySelectorAll('[data-hide-empty]').forEach(box=>{box.hidden=!box.querySelector('[data-until]')});
};
removeExpired();
/* 2. «Ποιος είσαι;» στη σελίδα Τι δικαιούμαι */
const who = document.getElementById('who');
let filtersChanged=false;
if (who) {
  const items = [...document.querySelectorAll('.item[data-who]')];
  const count = document.getElementById('count');
  who.hidden = false;
  const find = document.getElementById('find');
  const plain = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ς/g, 'σ');
  const words = new Map(find ? items.map(it => [it, plain(it.textContent)]) : []);
  let pick = '';
  const show = () => {
    const ask = find ? plain(find.value).split(/\s+/).filter(Boolean) : [];
    let own = 0, all = 0;
    items.forEach(it => {
      const tags = it.dataset.who.split('|');
      const mine = pick && tags.includes(pick), forAll = tags.includes('όλοι');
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
    who.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
    filtersChanged=true;
    pick = b.dataset.who;
    show();
  });
  show();
  if (find) find.addEventListener('input', ()=>{filtersChanged=true;show()});
}

/* 3. Σύνδεσμος προς συγκεκριμένο στοιχείο: άνοιξέ το */
function openTarget() {
  let el;try{el = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));}catch{return}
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
