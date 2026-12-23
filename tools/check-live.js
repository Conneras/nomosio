'use strict';
// Local fixtures only. Pass the separate service module as an optional first argument.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.join(__dirname,'..'),registry=JSON.parse(fs.readFileSync(path.join(root,'oikos/map/acre-transfers.json'),'utf8'));
const context=vm.createContext({URL,AbortController,structuredClone,nmService:'https://demo.invalid',typeName:x=>x,uuid:()=> 'sample',nmBuy:require('../content/purchases'),
 nmCalendar:new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Athens',year:'numeric',month:'2-digit',day:'2-digit'}),registry,fetch:()=>assert.fail('background query')});
const run=s=>vm.runInContext(s,context);
for(const f of ['exchange','live'])run(fs.readFileSync(path.join(root,'oikos',f+'.js'),'utf8'));
let n=0;
function check(v,label){assert.ok(v,label);n++}
const cash=fs.readFileSync(path.join(root,'oikos/wealth.js'),'utf8');
run(cash.slice(cash.indexOf('function eurosInput'),cash.indexOf('function goodMoney')));
const live=run('nmLive'),date=Date.now(),stamp=new Date(date).toISOString();
const origin='https://goldenhome.gr/en/property/for_sale/area-santorini/residential/apartment';
const board={url:origin,last:date,cached:false,items:[{id:'123456',loc:'SANTORINI - MESARIA',size:75,price:160000,kind:'A',area:'santorini',year:1990,floor:1,date:stamp}]};
const query=()=>live.query('santorini','A',registry,context.nmCalendar.format(new Date(date)),new AbortController().signal);
async function test(){
 check(live.source('santorini','A')===origin,'fixed origin');
 check(live.district('santorini','SANTORINI - MESARIA',registry).join()===registry.districts[1597].join(),'village');
 check(live.district('santorini','SANTORINI - UNVERIFIED',registry)===null,'ambiguity');
 check(live.district('santorini','SANTORINI - MESARIA',{...registry,upstream:{revision:'new'}})===null,'revision');
 check(live.district('paros','PAROS - DRIOS',registry).join()===registry.districts[1672].join(),'second village');
 for(const [a,k] of [['__proto__','A'],['santorini','R'],['santorini','O'],['https://example.com','A'],['santorini','']]){
  assert.throws(()=>live.source(a,k));n++
 }
 const pasted=live.draft('Διαμέρισμα 75,5 τ.μ. 180.000 € https://example.com/123?utm_source=ads','santorini','A');
 check(pasted.area===75.5&&pasted.ask===180000&&pasted.url==='https://example.com/123','Greek pasted text');
 check(live.draft('Villa 110 m² €215,000','santorini','H').ask===215000,'English price');
 check(live.draft('Τιμή 150.000 € και 190.000 €','santorini','A').ask===null,'multiple prices');
 check(live.draft('180 τ.μ. οικόπεδο, 90 τ.μ. κτίσμα','santorini','H').area===null,'multiple sizes');
 check(live.draft('https://example.com/123','santorini','H').ask===null,'no guessed amounts');
 for(const bad of ['http://example.org','javascript:abc','<iframe src="https://invalid.test">','Ενοικιάζεται 75 τμ','Πλειστηριασμός', 'https://x.example https://y.example']){
  assert.throws(()=>live.draft(bad,'santorini','A'));n++
 }
 let got;
 context.fetch=async (url,options)=>{got={url,options};return Response.json(board)};
 const r=await query(),row=r.out[0];
 check(r.out.length===1&&row.ask===160000&&row.area===75&&row.built===1990&&row.floor===1,'listing fields');
 check(row.checked===false&&row.right==='unknown'&&row.share===null,'never confirmed');
 check(row.url==='https://goldenhome.gr/en/property/view/123456','public listing only');
 check(!row.notes.includes('<')&&row.district[2]===registry.districts[1597][2],'local matching');
 check(got.url==='https://demo.invalid/nomosio/listings?area=santorini&kind=A','no personal data');
 check(got.options.credentials==='omit'&&got.options.redirect==='error'&&got.options.referrerPolicy==='no-referrer'&&!got.options.body,'query privacy');
 for(const changes of [{url:'https://other.invalid'},{last:0},{last:date+3600000},{items:[]},{items:Array(81).fill(board.items[0])},
  ...[{kind:'R'},{area:'other'},{id:'12/evil'},{date:'today'},{price:0},{size:-10},{loc:''}].map(m=>({items:[{...board.items[0],...m}]}))]){
  context.fetch=async()=>Response.json({...board,...changes});await assert.rejects(query);n++
 }
 for(const status of [429,503]){
  context.fetch=async()=>new Response('',{status});await assert.rejects(query);n++
 }
 if(process.argv[2])await backend(process.argv[2]);
 console.log(n+' live market checks passed')
}
async function backend(file){
 const {liveListings}=await import(require('node:url').pathToFileURL(path.resolve(file)));
 const request=(q,method='GET')=>liveListings(new Request('https://demo.invalid/nomosio/listings?'+q,{method}));
 let hits=0;
 const prior=global.fetch;
 try{
  global.fetch=async (url,o)=>{
   hits++;check(url===origin&&o.redirect==='manual'&&o.method==='GET','provider request');
   const article=(id,p,name='Apartment 75m<sup>2</sup> for sale')=>'<article class="property-card" data-key="'+id+'"><h3 class="property-title"><a href="/en/property/view/'+id+'">'+name+'</a></h3><span class="property-area">SANTORINI - MESARIA</span><span class="property-icon-number sm-area">75</span><span class="property-price">'+p+' €</span></article>';
   return new Response('<html><link href="'+origin+'">'+article('123456','160,000')+article('123457','350,000')+article('123457','340,000')+article('123458','55,000','Apartment for rent')+article('123459','15,000','Apartment 45m<sup>2</sup> for sale')+'</html>',{headers:{'content-type':'text/html'}})
  };
  const good='area=santorini&kind=A';
  for(const q of [good+'&url=https://invalid.example',good+'&area=paros','area=__proto__&kind=A','area=santorini&kind=R','area=paros','area=paros&kind=O']){
   check((await request(q)).status===400,'extra or unsupported query')
  }
  check((await request(good,'POST')).status===405&&hits===0,'GET only');
  const a=await request(good),data=await a.json();
  check(a.status===200&&data.items.length===1&&data.items[0].price===160000&&data.excluded===4,'duplicate, conflicting data and rent guard');
  check(!data.cached&&(await (await request(good)).json()).cached&&hits===1,'temporary public page cache');
  check((await request('area=paros&kind=A')).status===429,'rate limit')
 }finally{global.fetch=prior}
}
test().catch(error=>{console.error(error);process.exitCode=1});
