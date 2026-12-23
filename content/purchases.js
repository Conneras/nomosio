'use strict';
// Values are euros for the whole asset. A lead never confers title.
// Only specific fields are accepted across the local/import/archive boundary.
const types=['apt','house','plot','shop'];
const day=86400000;
function age(date,today){
 if(!/^\d{4}-\d\d-\d\d$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)return Infinity;
 return (Date.parse(today)-Date.parse(date))/day
}
function address(raw){
 if(!raw)return '';
 if(typeof raw!=='string'||raw.length>1800||!/^https:\/\//i.test(raw))throw Error('Δώστε δημόσιο σύνδεσμο https ή αφήστε το πεδίο κενό.');
 let url;
 try{url=new URL(raw)}catch{throw Error('Ελέγξτε τον σύνδεσμο της αγγελίας.')}
 if(url.username||url.password||!url.hostname.includes('.')||url.port||url.protocol!=='https:')throw Error('Μη έγκυρος σύνδεσμος.');
 url.hash='';
 for(const k of [...url.searchParams.keys()])if(!/^(?:id|listing|property|property_id|ad_id|ref)$/i.test(k))url.searchParams.delete(k);
 return url.href.replace(/\/$/,'')
}
const base=()=>({id:'',title:'',place:'',type:'apt',url:'',date:'',district:null,area:null,built:null,floor:null,
 ask:null,price:null,previous:null,fees:null,rate:8,low:null,high:null,rent:null,expenses:null,vacancy:8,debt:0,loan:0,
 right:'unknown',share:null,cap:null,target:null,status:'saved',flags:[],checked:false,notes:'',front:false});
const amount=v=>v===null||Number.isFinite(v)&&v>=0&&v<=1e11&&Math.abs(v*100-Math.round(v*100))<.005;
function validate(x,today){
 const invalid=msg=>{throw Error(msg)};
 const text=(s,n)=>typeof s==='string'&&s.length<=n;
 if(!x||Object.keys(x).length!==Object.keys(base()).length||Object.keys(base()).some(k=>!Object.hasOwn(x,k))||
    !text(x.id,60)||!/^[-\w]+$/.test(x.id)||!text(x.title,160)||!x.title.trim()||!text(x.place,160)||!x.place.trim()||
    !types.includes(x.type)||!text(x.url,1800)||address(x.url)!==x.url||!text(x.notes,1700)||
    !Array.isArray(x.flags)||x.flags.length>30||!x.flags.every(s=>text(s,220))||
    !['saved','plan'].includes(x.status)||typeof x.checked!=='boolean'||typeof x.front!=='boolean'||
    !['full','bare','use','unknown'].includes(x.right))invalid('Ελέγξτε τίτλο, τοποθεσία και στοιχεία αγγελίας.');
 if(x.district!==null&&(!Array.isArray(x.district)||x.district.length!==3||!x.district.every(v=>text(v,230)&&v)))invalid('Ελέγξτε την περιοχή μητρώου.');
 if(!text(x.date,10)||!Number.isFinite(age(x.date,today))||age(x.date,today)<0)invalid('Ελέγξτε την ημερομηνία της τιμής.');
 if(!(Number.isFinite(x.area)&&x.area>0&&x.area<=1e7)||x.built!==null&&(!Number.isInteger(x.built)||x.built<1750||x.built>+today.slice(0,4))||
   x.floor!==null&&(!Number.isInteger(x.floor)||x.floor< -1||x.floor>30)||x.type==='plot'&&(x.built!==null||x.floor!==null))invalid('Ελέγξτε εμβαδόν, έτος και όροφο.');
 if(!['ask','price','previous','fees','rate','low','high','rent','expenses','vacancy','debt','loan','target','cap'].every(k=>amount(x[k]))||
   !(x.ask>0)||x.price===0||x.cap===0||x.previous===0||x.loan===null||x.debt===null||x.loan>(x.price??x.ask)||
   x.rate===null||x.rate>100||x.vacancy===null||x.vacancy>100||x.target>100||x.target===0||
   x.share!==null&&(!Number.isFinite(x.share)||x.share<=0||x.share>100))invalid('Ελέγξτε ποσά, δάνειο και ποσοστά. Τα χρήματα δέχονται έως δύο δεκαδικά.');
 if((x.low===null)!==(x.high===null)||x.low>x.high)invalid('Συμπληρώστε και τα δύο όρια εργασιών, με το μικρότερο πρώτο.');
 return x
}
function validList(list,today){
 if(!Array.isArray(list)||list.length>500)throw Error('Όριο 500 αποθηκευμένων αγγελιών.');
 const ids=new Set(),urls=new Set();
 for(const x of list){
  validate(x,today);
  if(ids.has(x.id)||x.url&&urls.has(x.url))throw Error('Η αγγελία υπάρχει ήδη. Επεξεργαστείτε την αποθηκευμένη τιμή.');
  ids.add(x.id);if(x.url)urls.add(x.url)
 }
 return list
}
const round=n=>Math.round((n+Number.EPSILON)*100)/100;
function cost(x,p=x.price??x.ask){
 const fees=Math.max(x.fees??0,Math.ceil(p*x.rate/100));
 const reserve=x.type==='plot'?Math.max(5000,Math.ceil(p*.05)):0;
 const known=x.high!==null;
 const total=works=>known?round(p+fees+reserve+works):null;
 const low=total(x.low),high=total(x.high),stress=total(round(x.high*1.2));
 const cash=high===null?null:round(high-x.loan);
 const net=bad=>x.rent===null||x.expenses===null?null:round(12*x.rent*(bad?.9:1)*(1-Math.min(100,x.vacancy+(bad?5:0))/100)-x.expenses*(bad?1.1:1));
 const income=net(false),down=net(true),flow=v=>v===null?null:round(v-x.debt*12);
 const yieldOf=(v,c)=>v===null||!c?null:round(100*v/c);
 return {p,fees,reserve,low,high,stress,cash,income,net:flow(income),down:flow(down),yield:yieldOf(income,high),badYield:yieldOf(down,stress)}
}
function maxPrice(x,limit){
 if(!Number.isFinite(limit)||limit<=0||x.high===null)return null;
 let lo=0,hi=Math.min(Math.floor(limit),1e11);
 while(lo<hi){
  const n=lo+Math.ceil((hi-lo)/2);
  if(cost(x,n).high<=limit)lo=n;else hi=n-1
 }
 return lo
}
const pools=new WeakMap();
function index(reg,meta){
 if(!reg||!meta||meta.through!==reg.maxDate||meta.count!==reg.count||!meta.revision||
    reg.upstream?.revision!==meta.revision||typeof meta.bits!=='string')return null;
 // A warm cache must not bypass the revision check or reuse a different frontage sample.
 const cached=pools.get(reg);
 if(cached?.bits===meta.bits)return cached.map;
 if(!/^[a-f0-9]*$/i.test(meta.bits))return null;
 let i=0;
 const map=new Map(reg.districts.map((district,j)=>{
  const rows=reg.groups[j];
  const plots=rows[2].filter(()=>{const n=i++;return parseInt(meta.bits[n>>2],16)&(8>>(n%4))});
  return [JSON.stringify(district),{j,district,rows,plots}]
 }));
 if(Math.ceil(i/4)!==meta.bits.length)return null;
 pools.set(reg,{bits:meta.bits,map});return map
}
function sample(x,group,today){
 const apt=x.type==='apt',plot=x.type==='plot';
 if(!group||(!plot&&!apt)||plot&&!x.front||apt&&(x.floor==null||x.floor<0||x.built==null))return null;
 const through=+today.slice(0,7).replace('-',''),seen=new Set(),months=new Set(),rows=[];
 for(const r of plot?group.plots:group.rows[0]){
  const [a,y,f,v,t]=r;
  if(t>through||!(v>0&&a>0))continue;
  if(plot){if(Math.abs(a-x.area)>x.area*.2)continue}
  else{
   if(a<x.area*.75||a>x.area*1.25||f===null||y===null||(x.built>=2021)!==(y>=2021)||
    Math.abs(y-x.built)>15||Math.min(1,f)!==Math.min(1,x.floor)||Math.abs(f-x.floor)>2||seen.has(r.join()))continue;
   seen.add(r.join())
  }
  months.add(t);rows.push(r)
 }
 if(rows.length<7||months.size<4||![...months].some(t=>t>=through-100))return null;
 const prices=rows.map(r=>r[3]/r[0]).sort((a,b)=>a-b);
 function q(f){const k=(prices.length-1)*f,i=Math.floor(k);return prices[i]+((prices[i+1]??prices[i])-prices[i])*(k-i)}
 const lower=q(.25),mid=q(.5),upper=q(.75),spread=(upper-lower)/mid;
 if(spread>.55)return null;
 const limit=Math.min(lower,mid*.85,mid*(plot?.622:.775))*x.area;
 return {rows,mid,lower,upper,limit,price:maxPrice(x,limit),spread,score:rows.length/(.2+spread)}
}
function fresh(reg,today){const n=age(reg?.maxDate,today);return n>=0&&n<180}
function targets(reg,meta,today,x){
 if(!fresh(reg,today))return [];
 const all=index(reg,meta);if(!all)return [];
 const results=[];
 for(const g of all.values()){
  if((x.type==='plot'?g.plots:g.rows[0]).length<7)continue;
  const s=sample(x,g,today);
  if(s?.price>=5000)results.push({...s,j:g.j,district:g.district})
 }
 return results.sort((a,b)=>b.score-a.score||a.j-b.j)
}
// Review priority only. No assumptions about ownership, availability or title.
function screen(x,reg,meta,today){
 if(!x.district||x.type!=='apt'||!fresh(reg,today)||age(x.date,today)>=21||age(x.date,today)<0||
    x.high===null||x.flags.length||!x.url||x.right!=='unknown'&&x.right!=='full'||x.share!==null&&x.share!==100)return null;
 const g=index(reg,meta)?.get(JSON.stringify(x.district)),s=sample(x,g,today);
 if(!s||!s.price)return null;
 const total=cost({...x,rate:Math.max(8,x.rate)},Math.max(x.ask,x.price||0)).high;
 return {ratio:total/s.limit,limit:s.limit,total,n:s.rows.length}
}
function conflict(x,all){
 const key=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\d]/gu,'');
 return all.some(y=>y.id!==x.id&&(x.url&&x.url===y.url||x.type===y.type&&Math.abs(x.area-y.area)<.01&&
 (x.district&&y.district?JSON.stringify(x.district)===JSON.stringify(y.district):key(x.place)===key(y.place))&&
 (x.ask===y.ask||key(x.title)===key(y.title)||x.built!=null&&x.built===y.built&&x.floor!=null&&x.floor===y.floor)))
}
function assess(x,all,reg,meta,today){
 const c=cost(x),issues=[];
 const g=x.district&&reg&&index(reg,meta)?.get(JSON.stringify(x.district));
 const matched=fresh(reg,today)&&sample(x,g,today)||null;
 if(!x.url)issues.push('Δεν υπάρχει σύνδεσμος πηγής.');
 if(age(x.date,today)<0||age(x.date,today)>=21)issues.push('Επιβεβαιώστε ξανά την τιμή και τη διαθεσιμότητα.');
 if(!x.checked)issues.push('Ελέγξτε ολόκληρη την αγγελία και τους όρους.');
 if(conflict(x,all))issues.push('Πιθανή διπλή αγγελία ή διαφορετική τιμή για το ίδιο ακίνητο.');
 if(x.share!==100||x.right!=='full')issues.push('Τα συγκριτικά αφορούν πλήρη κυριότητα 100%.');
 if(x.price!=null&&x.price<x.ask)issues.push('Η χαμηλότερη τιμή είναι υπόθεση διαπραγμάτευσης.');
 if(c.high===null)issues.push('Λείπει εύρος κόστους εργασιών.');
 if(c.fees<Math.ceil(c.p*.08))issues.push('Τα έξοδα είναι κάτω από το σενάριο 8% του Acre.');
 if(x.loan>0&&x.debt===0)issues.push('Λείπει η μηνιαία δόση δανείου.');
 if(!g)issues.push('Χρειάζεται αντιστοίχιση με περιοχή του μητρώου.');
 else if(!fresh(reg,today))issues.push('Το μητρώο χρειάζεται επικαιροποίηση.');
 else if(!matched)issues.push('Δεν υπάρχει αρκετά στενό δείγμα για όριο τιμής.');
 if(x.cap!==null&&c.stress!==null&&c.stress>x.cap)issues.push('Υπέρβαση ορίου στο δυσμενές σενάριο.');
 if(x.target!==null&&(c.badYield===null||c.badYield<x.target))issues.push('Δεν τεκμηριώνεται η απόδοση στόχου.');
 if(c.down!==null&&c.down<0)issues.push('Αρνητική ροή μετά τις δόσεις στο δυσμενές σενάριο.');
 if(matched&&c.high!==null&&c.high>matched.limit)issues.push('Το κόστος ξεπερνά το όριο του ιστορικού σεναρίου.');
 issues.push(...x.flags);
 return {c,issues,matched,g,fit:!issues.length&&!!matched&&c.high!==null}
}
// Exact non-dominated frontier. A large search stops instead of pretending an approximation is optimal.
function portfolio(options,budget){
 if(!amount(budget)||budget===null)throw Error('Ελέγξτε τον προϋπολογισμό.');
 let paths=[{cost:0,cash:0,ids:[]}];
 for(const item of options){
  if(!item.fit||item.c.down===null||item.c.down<=0||item.c.stress===null)continue;
  const extra=paths.map(p=>({cost:round(p.cost+item.c.stress),cash:round(p.cash+item.c.down),ids:p.ids.concat(item.id)})).filter(p=>p.cost<=budget);
  let best=-Infinity;
  paths=paths.concat(extra).sort((a,b)=>a.cost-b.cost||b.cash-a.cash).filter(p=>{
   if(p.cash<=best)return false;best=p.cash;return true
  });
  if(paths.length>5000)return null
 }
 return paths.at(-1)
}
module.exports={base,validate,validList,age,address,cost,maxPrice,index,sample,targets,screen,conflict,assess,portfolio,fresh,round};
