// Deliberately keep both scenarios in memory only. Never put input values in a URL.
const themes=document.getElementById('themes');
const panels=[...document.querySelectorAll('.decision')];
const over=p=>p.dataset.until && p.dataset.until<athens();
function navigate(){
  const hash=location.hash.slice(1);
  const current=panels.find(p=>p.id===hash&&!over(p));
  for(const p of panels)p.hidden=p!==current;
  for(const a of document.querySelectorAll('.desk a[data-until]'))a.hidden=!!over(a);
  themes.hidden=!!current;
  document.getElementById('unavailable').hidden=!!current||!hash||['themes','main'].includes(hash);
  if(hash){
    const target=current||themes;
    target.querySelector('h1,h2').focus({preventScroll:true});
    target.scrollIntoView({behavior:'instant'});
  }
}
function add(parent,tag,text,cls){
  const node=document.createElement(tag);
  node.textContent=text;
  if(cls)node.className=cls;
  parent.append(node);
  return node;
}
for(const panel of panels){
  const t=tools.find(t=>t.id===panel.id),q=s=>panel.querySelector(s);
  const fields=t.fields.map(f=>{
    const box=q('[data-key="'+f.key+'"]');
    return {f,box,el:box.querySelector('input,select'),error:box.querySelector('.error')};
  });
  const result=q('.answer'),keep=q('.keep'),base=q('.baseline'),sample=q('.sample');
  const raw=()=>Object.fromEntries(fields.map(({el,f})=>[f.key,el.value]));
  const showValue=(f,v)=>v===undefined?'—':f.type==='choice'?f.options[v]:f.type==='money'?euro(v):num(v);
  let a=null,example=false;
  function clear(){
    result.hidden=keep.hidden=true;
    result.replaceChildren();
    const values=raw();
    for(const {box,el,f,error} of fields){
      box.hidden=el.disabled=!included(f,values);
      error.textContent='';
      el.removeAttribute('aria-invalid');
    }
    base.hidden=q('.drop').hidden=!a;
    q('.calculate').textContent=a?'Σύγκρινε με το Α':'Υπολόγισε';
    sample.hidden=!example;
    if(a)base.textContent='Α'+(a.example?' (παράδειγμα)':'')+' · '+a.metric+' '+euro(a.value)+'. Άλλαξε ένα στοιχείο για το Β.';
    else base.textContent='';
  }
  function calculate(){
    clear();
    if(over(panel)){navigate();return}
    let b;
    try{b=run(t,raw())}
    catch(e){
      const bad=fields.find(x=>x.f.key===e.field);
      if(!bad)throw e;
      bad.error.textContent=e.message;
      bad.el.setAttribute('aria-invalid','true');
      bad.el.focus();
      return;
    }
    result.hidden=false;
    result.classList.toggle('uncertain',b.value===null);
    add(result,'b',(a?'Β · ':'')+(example?'Παράδειγμα · ':'')+b.metric);
    if(b.value!==null)add(result,'strong',euro(b.value),'big');
    add(result,'p',b.insight);
    const breakdown=add(result,'dl','');
    for(const [label,amount] of b.rows){
      add(breakdown,'dt',label);add(breakdown,'dd',amount);
    }
    if(a&&b.value!==null&&a.metric!==b.metric)
      add(result,'p','Οι δύο εκτιμήσεις χρειάζονται διαφορετικό έλεγχο. Επιβεβαίωσε πρώτα τα κριτήρια για τα ποσά Α και Β.');
    if(a&&b.value!==null&&a.metric===b.metric){
      const diff=b.value-a.value;
      add(result,'h3','Β σε σχέση με Α');
      add(result,'p',b.metric+' · '+(diff>0?'+':'')+euro(diff));
      add(result,'p','Α'+(a.example?' (παράδειγμα)':'')+' '+euro(a.value)+' → Β '+euro(b.value),'small');
      const list=add(result,'ul','');
      for(const {f} of fields){
        const before=a.values[f.key],after=b.values[f.key];
        if(before!==after)add(list,'li',f.label+' · '+showValue(f,before)+' → '+showValue(f,after));
      }
      if(!list.children.length)add(result,'p','Τα στοιχεία είναι ίδια. Άλλαξε μια τιμή και σύγκρινε ξανά.');
      add(result,'p','Η διαφορά αφορά μόνο το παραπάνω μέγεθος. Άλλαξε μία υπόθεση κάθε φορά για να δεις τι επηρεάζει το αποτέλεσμα.','small');
    }
    const inputs=add(result,'details','');
    add(inputs,'summary','Στοιχεία υπολογισμού');
    const data=add(inputs,'ul','');
    for(const {f} of fields)if(f.key in b.values)add(data,'li',f.label+' · '+showValue(f,b.values[f.key]));
    keep.hidden=b.value===null||!!a;
    keep.onclick=()=>{a={...b,example};clear();edit()};
    result.focus({preventScroll:true});
    result.scrollIntoView({block:'start',behavior:'instant'});
  }
  function edit(){
    fields[0].el.focus({preventScroll:true});
    q('.worksheet').scrollIntoView({behavior:'instant'});
  }
  const form=q('form');
  form.onsubmit=e=>{e.preventDefault();calculate()};
  form.oninput=clear;
  form.onchange=e=>{if(e.target.tagName==='SELECT')clear()};
  q('.reset').onclick=()=>{a=null;example=false;form.reset();clear();edit()};
  q('.example').onclick=()=>{
    for(const {f,el} of fields)el.value=f.example;
    example=true;
    calculate();
  };
  q('.drop').onclick=()=>{a=null;clear();edit()};
  q('.copy').onclick=async e=>{
    const button=e.currentTarget,ask=q('.ask');
    try{await navigator.clipboard.writeText(ask.textContent);button.textContent='Αντιγράφηκε'}
    catch{
      const range=document.createRange(),selection=getSelection();
      range.selectNodeContents(ask);selection.removeAllRanges();selection.addRange(range);
      button.textContent='Επίλεξε «Αντιγραφή» στη συσκευή σου';
    }
  };
  q('.print').onclick=()=>window.print();
  form.reset();
  clear();
  q('.worksheet').hidden=q('.handout').hidden=false;
}
addEventListener('hashchange',navigate);
addEventListener('pageshow',navigate);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&panels.some(p=>!p.hidden&&over(p)))navigate()});
navigate();
