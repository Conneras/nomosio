// Optional, per-tab checklist. No search terms, roles or calculator inputs are saved.
(()=>{
 const box=document.getElementById('my-plan');
 if(!box)return;
 for(const button of document.querySelectorAll('.copy-letter')){
   button.hidden=false;
   button.onclick=async()=>{
     const letter=button.previousElementSibling;
     try{
       await navigator.clipboard.writeText(letter.textContent);
       button.textContent='Αντιγράφηκε';
     }catch{
       const range=document.createRange(),selection=window.getSelection();
       range.selectNodeContents(letter);selection.removeAllRanges();selection.addRange(range);
       button.textContent='Επίλεξε «Αντιγραφή» στη συσκευή σου';
     }
   };
 }
 const key='nomosio.moves.v1',active=new Map(),list=box.querySelector('ul');
 const items=[...document.querySelectorAll('.item[id^="mv-"]')].map(card=>({
   id:card.id,card,title:card.querySelector('h3').textContent,
   end:card.querySelector('.tag[data-until]')?.dataset.until||'',
   button:card.querySelector('.pick'),steps:[...card.querySelectorAll('.actions li')]
 }));
 let saved={};
 try{saved=JSON.parse(sessionStorage.getItem(key))||{}}catch{}
 const checklist=m=>[...m.card.querySelectorAll('.actions input')].map(el=>el.checked);
 const selection=()=>[...active.values()].filter(m=>!m.end||m.end>=athens());
 const dates=entries=>entries.filter(m=>m.end).sort((a,b)=>a.end.localeCompare(b.end));
 const notes=new Map([...document.querySelectorAll('[data-route] li a')].map(a=>[a.hash.slice(1),a.parentNode.firstChild.textContent.trim()]));
 function refresh(){
   const selected=selection();
   list.replaceChildren();
   let done=0;
   for(const m of items){
     const on=active.has(m.id);
     m.button.setAttribute('aria-pressed',String(on));
     m.button.textContent=on?'Αφαίρεση από το πλάνο':'+ Στο πλάνο μου';
     m.button.setAttribute('aria-label',m.button.textContent+' · '+m.title);
   }
   for(const m of selected){
     const n=checklist(m).filter(Boolean).length;
     done+=n;
     const li=document.createElement('li'),a=document.createElement('a');
     a.href='#'+m.id;
     a.textContent=m.title;
     a.onclick=()=>{if(location.hash===a.hash)openTarget()};
     li.append(a,' · '+n+'/3'+(m.end?' · '+m.card.querySelector('.tag').textContent:''));
     list.append(li);
   }
   box.querySelector('output').textContent=selected.length?done+' από '+selected.length*3+' βήματα ολοκληρώθηκαν.':'Πρόσθεσε μια κίνηση ή σημείωσε ένα βήμα για να ξεκινήσεις.';
   const upcoming=dates(selected.filter(m=>!checklist(m).every(Boolean)))[0];
   const due=box.querySelector('.upcoming');
   due.hidden=!upcoming;
   due.textContent=upcoming?'Πρώτη ημερομηνία · '+upcoming.card.querySelector('.tag').textContent+' · '+upcoming.title:'';
   box.querySelector('.controls').hidden=!selected.length;
   try{
     if(selected.length)sessionStorage.setItem(key,JSON.stringify(Object.fromEntries(selected.map(m=>[m.id,checklist(m)]))));
     else if(Object.keys(saved).length||sessionStorage.getItem(key)!==null)sessionStorage.removeItem(key);
   }catch{box.querySelector('.storage').textContent='Το πλάνο μένει μόνο σε αυτή τη σελίδα. Κατέβασέ το πριν φύγεις.'}
 }
 function remove(m){
   active.delete(m.id);
   for(const el of m.card.querySelectorAll('.actions input'))el.checked=false;
 }
 for(const [id,state] of Object.entries(saved)){
   const m=items.find(m=>m.id===id);
   if(m&&Array.isArray(state)&&state.length===3&&state.every(x=>typeof x==='boolean'))active.set(id,m);
 }
 for(const m of items){
   const state=saved[m.id];
   m.steps.forEach((li,i)=>{
     const label=document.createElement('label'),input=document.createElement('input');
     label.className='tick';
     input.type='checkbox';input.autocomplete='off';input.checked=active.has(m.id)&&state[i];
     input.onchange=()=>{active.set(m.id,m);refresh()};
     label.append(input,li.textContent);li.replaceChildren(label);
   });
   m.button.hidden=false;
   m.button.onclick=()=>{if(active.has(m.id))remove(m);else active.set(m.id,m);refresh()};
 }
 box.querySelector('.clear').onclick=()=>{for(const m of items)remove(m);refresh()};
 box.querySelector('.save').onclick=()=>{
   const entries=selection();
   if(!entries.length){refresh();return}
   const text=['Νομόσιο · Το πλάνο μου · '+athens(),'Επιβεβαίωσε προθεσμίες και όρους στην επίσημη πηγή πριν ενεργήσεις.',''];
   for(const m of dates(entries))text.push(m.card.querySelector('.tag').textContent+' · '+m.title);
   text.push('');
   for(const m of entries){
     const states=checklist(m);
     text.push(m.title,notes.get(m.id)||'',m.card.querySelector('.tag')?.textContent||'',...m.steps.map((li,i)=>(states[i]?'[x] ':'[ ] ')+li.textContent),
       m.card.querySelector('.warnbox').textContent,m.card.querySelector('.src').textContent,
       ...(m.card.querySelector('.letter')?['Υπόδειγμα · συμπλήρωσε τις αγκύλες',m.card.querySelector('.letter').textContent]:[]),
       ...new Set([...m.card.querySelectorAll('a[href^="https:"]')].map(a=>a.href)),
       'https://nomosio.gr/kiniseis/#'+m.id,'');
   }
   const a=document.createElement('a');
   a.href=URL.createObjectURL(new Blob(['\uFEFF',text.join('\r\n')],{type:'text/plain;charset=utf-8'}));
   a.download='Nomosio-'+athens()+'.txt';document.body.append(a);a.click();a.remove();
   setTimeout(()=>URL.revokeObjectURL(a.href),30000);
 };
 const menu=document.getElementById('situation');
 const routes=[...document.querySelectorAll('[data-route]')];
 for(const r of routes){
   const links=[...r.querySelectorAll('li a')];
   if(links.length<2){menu.querySelector('option[value="'+r.dataset.route+'"]').remove();continue}
   for(const a of links)a.onclick=()=>{if(location.hash===a.hash)openTarget()};
   r.querySelector('button').onclick=()=>{
     for(const a of links){
       const m=items.find(m=>'#'+m.id===a.hash);
       if(m){active.delete(m.id);active.set(m.id,m)}
     }
     refresh();box.scrollIntoView({block:'start'});
   };
 }
 menu.onchange=()=>{for(const r of routes)r.hidden=menu.value!==r.dataset.route};
 menu.onchange();
 menu.closest('.situations').hidden=menu.options.length<2;
 box.hidden=false;
 refresh();
})();
