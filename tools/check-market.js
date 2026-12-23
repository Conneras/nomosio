// Load the exact production script order with synthetic data and test the local Oikos, Acre and Nomosio boundaries.
const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
process.chdir(require('node:path').join(__dirname,'..'));
const read=f=>fs.readFileSync(f,'utf8');
let n=0;
function check(v,label){assert.ok(v,label);n++}
const html=read('public/akinita/index.html');
const elements=new Map(),noop=()=>{};
function element(id){
 if(!elements.has(id))elements.set(id,{id,innerHTML:'',parentElement:{addEventListener:noop},isConnected:true,addEventListener:noop,scrollIntoView:noop,dataset:{},classList:{add:noop,toggle:noop,remove:noop},setAttribute:noop,showModal:noop,close:noop,focus:noop,querySelectorAll:()=>[],querySelector:()=>element('button')});
 return elements.get(id)
}
const context=vm.createContext({console,TextEncoder,TextDecoder,structuredClone,URL,crypto,Image:class {},window:{addEventListener:noop},document:{body:element('body'),documentElement:element('html'),getElementById:element,querySelectorAll:()=>[],addEventListener:noop},navigator:{},setTimeout:noop,clearTimeout:noop,localStorage:{getItem:()=>null,setItem:noop},innerWidth:360});
const run=s=>vm.runInContext(s,context);
for(const [_,f] of html.matchAll(/<script defer src="([^"?]+)\??[^"]*"/g))if(!f.startsWith('vendor/'))vm.runInContext(read('public/akinita/'+f),context,{filename:require('node:path').resolve('public/akinita/'+f),importModuleDynamically:vm.constants.USE_MAIN_CONTEXT_DEFAULT_LOADER});
context.registry=JSON.parse(read('public/akinita/map/acre-transfers.json'));
context.now='2026-12-23';
// Pin the fixture date for guide expiry and archive validation.
run("Date=class extends Date { constructor(...args){super(...(args.length?args:[now+'T12:00:00Z']))} static now(){return Date.parse(now+'T12:00:00Z')} }");
const verify=arr=>{for(const t of arr)check(run(t),t)};
const reject=arr=>{for(const t of arr){assert.throws(()=>run(t),undefined,t);n++}};
run(`
 const lead={...nmBuy.base(),id:'case1',title:'Αθήνα',type:'apt',place:'Αθήνα',url:'https://example.org/b',date:now,ask:120000,
  area:85,built:1985,floor:3,district:registry.districts[20],low:1000.5,high:9000,share:100,right:'full',
  rent:750,expenses:1200,debt:410,loan:50000,checked:true};
 const alt={...lead,id:'other',url:'https://example.org/2',place:'Χανιά',district:null,area:65};
 const c=nmBuy.cost(lead),price=nmBuy.maxPrice(lead,c.high);
 const listings=nmBuy.targets(registry,nmEvidence,now,{...lead,area:75,built:1990,floor:2,high:37500});
 const fit={...lead,district:listings[0].district,ask:5000,area:75,built:1990,floor:2,loan:0,debt:0,low:0,high:0};
 const audit=(x,items=[x])=>nmBuy.assess(x,items,registry,nmEvidence,now);
 const item=(id,stress,down,fit=true)=>({id,fit,c:{stress,down}});
 const choices=[item('A',10,11),item('B',6,7),item('C',6,7),item('D',4,99,false),item('E',1,null),item('F',1,-1)];
 const building={plot:500,built:75,far:.8,levels:2,coverage:35,cap:500,verified:true};
 const five={share:.5,value:200000,exit:2,growth:0,net:6000,sell:true,rent:7200,prep:900,cost:12000,delay:12,after:220000,income:9000};
 const opts=nmStrategy.options(five);
`);
// The goal changes research priority only. A listing is never proof of eligibility.
run('const sampleCost=JSON.stringify(nmBuy.cost(lead)); const initialLead=JSON.stringify(lead)');
for(const k of ['first','renew','lease','short','plans','works','policy']){
 context.k=k;
 verify([
 'nmOp.review(lead,k).status==="check"',
 'nmOp.review(lead,k).url.startsWith("https://")',
 'nmOp.review(lead,k,"2027-03-10").status==="expired"',
 '!nmOp.review(lead,k,"2027-03-10").compare',
 'nmOp.review(lead,k,"2026-01-01").status==="expired"',
 'nmOp.detail(lead,k).includes("noopener noreferrer")',
 '!nmOp.detail(lead,k).includes(lead.url)',
 'nmOp.lead(k).includes("https://")',
 `nmOp.picker("fixture",k).includes('value="'+k+'" selected')`
 ]);
}
verify([
 'nmOp.review(lead,"first").compare==="/parathyraki/#proti-katoikia"',
 'nmOp.review(lead,"lease").compare==="/parathyraki/#kleisto-spiti"',
 'nmOp.review({...lead,type:"plot"},"first").status==="manual"',
 'nmOp.review({...lead,type:"shop"},"renew").status==="skip"',
 'nmOp.review({...lead,area:100},"renew").status==="check"',
 'nmOp.review({...lead,area:100.01},"renew").status==="skip"',
 'nmOp.review({...lead,share:49.9},"renew").status==="skip"',
 'nmOp.review({...lead,share:50},"renew").status==="check"',
 'nmOp.review({...lead,right:"bare"},"renew").status==="skip"',
 'nmOp.review({...lead,right:"bare"},"short").status==="manual"',
 'nmOp.review({...lead,right:"unknown"},"first").status==="manual"',
 '!nmOp.detail({...lead,right:"unknown"},"first").includes("/parathyraki/")',
 '!nmOp.detail({...lead,area:105},"renew").includes("8.100")',
 'nmOp.order(nmOp.review(lead,"renew"),nmOp.review({...lead,area:125},"renew"))<0',
 'initialLead===JSON.stringify(lead)&&sampleCost===JSON.stringify(nmBuy.cost(lead))',
 'nmOp.aid(lead,1000,true).grant===60000',
 'nmOp.aid(lead,13500,true).cash===540000',
 'nmOp.aid(lead,15000,true).grant===810000',
 'nmOp.aid(lead,15000,true).cash===690000',
 'nmOp.aid(lead,15000,false)===null',
 'nmOp.aid(lead,15000,true,"2027-03-01")===null',
 'nmOp.aid({...lead,area:101},15000,true)===null',
 'nmOp.aid({...lead,share:null},15000,true)===null',
 'nmOp.aid({...lead,right:"unknown"},15000,true)===null',
 'nmOp.aid(lead,NaN,true)===null&&nmOp.aid(lead,-1,true)===null',
 'nmOp.costLine(lead,registry).includes("εργασίες")',
 'nmOp.costLine({...lead,high:null,low:null},null).includes("Εκκρεμεί")',
 'nmOp.current()==="first"'
]);
verify([
 'nmBuy.validate(lead,now)===lead','c.fees===9600','c.low===130600.5','c.high===138600','c.stress===140400',
 'c.cash===88600','c.net===2160','c.down===807','c.income===7080','price===120000','nmBuy.cost(lead,price+1).high>c.high',
 'nmBuy.cost({...lead,low:null,high:null}).cash===null','nmBuy.cost({...lead,expenses:null}).down===null',
 'nmBuy.cost({...lead,type:"plot",ask:25000}).reserve===5000',
 'nmBuy.cost({...lead,type:"plot"}).reserve===6000','nmBuy.cost({...lead,fees:15000}).fees===15000',
 'nmBuy.address("https://example.org/a?id=123&utm_source=x#s")==="https://example.org/a?id=123"',
 'nmBuy.age("2026-12-02",now)===21','!Number.isFinite(nmBuy.age("2026-02-29",now))',
 'nmBuy.conflict(lead,[{...lead,id:"other",url:"",ask:115000}])','!nmBuy.conflict(lead,[lead,alt])',
 'listings.length>0','listings.every(s=>s.rows.length>=7&&s.price>0&&s.spread<=.55)',
 'nmBuy.targets(registry,nmEvidence,"2027-07-01",fit).length===0',
 'nmBuy.targets(registry,{...nmEvidence,revision:"other"},now,fit).length===0',
 'nmBuy.targets(registry,{...nmEvidence,bits:""},now,fit).length===0',
 'nmBuy.targets(registry,null,now,fit).length===0',
 'nmBuy.targets({...registry}, {...nmEvidence,revision:"other"},now,fit).length===0',
 'nmBuy.screen(fit,registry,nmEvidence,now).ratio<1',
 'nmBuy.screen({...fit,flags:["x"]},registry,nmEvidence,now)===null',
 'nmBuy.screen({...fit,price:2000},registry,nmEvidence,now).total===5400',
 'nmBuy.screen({...fit,right:"bare"},registry,nmEvidence,now)===null',
 'nmBuy.screen({...fit,date:"2026-10-10"},registry,nmEvidence,now)===null',
 'audit(fit).fit','!audit(fit,[fit,{...fit,id:"other"}]).fit',
 ...['{date:"2026-12-02"}','{share:50}','{right:"bare"}','{right:"use"}','{right:"unknown"}','{checked:false}','{url:""}','{rate:0}',
   '{district:null}','{low:null,high:null}','{price:4500}','{flags:["έλεγχος"]}','{cap:5000}','{loan:100}','{expenses:20000}','{type:"house"}',
   '{floor:null}','{built:null}','{target:100,rent:10}','{ask:100000000}'].map(p=>'!audit({...fit,...'+p+'}).fit'),
 'nmBuy.portfolio(choices,12).ids.join()==="B,C"','nmBuy.portfolio(choices,0).ids.length===0',
 'nmBuy.portfolio(choices,9).cash===7','nmBuy.portfolio(choices,10).cash===11',
 'nmStrategy.buildable(building)===275','nmStrategy.buildable({...building,verified:false})===null',
 'nmStrategy.buildable({...building,levels:1.5})===null','nmStrategy.buildable({...building,cap:70})===0',
 'opts.length===4','opts[0].end===113000','opts[1].end===98000','opts[2].end===115550','opts[3].end===119800',
 'nmStrategy.options({...five,delay:60},true).length===3','nmStrategy.options({...five,share:0}).length===0',
 'nmStrategy.options({...five,...building,project:"land",unit:1200,extra:15000})[3].cost===172500',
 'nmStrategy.options({...five,...building,project:"land",verified:false,unit:1200,extra:15000}).length===3',
 'nmStrategy.options(five,true)[3].end<opts[3].end',
 'nmMarket.searchKey({place:"Santorini - Oia"}).includes(norm("Σαντορίνη"))',
 'nmMarket.searchKey({place:"Σαντορίνη"}).includes("santorini")',
 'nmMarket.moves(lead).some(v=>v.code==="purchase"&&v.compare)',
 '!nmMarket.moves({...lead,share:75}).some(v=>v.compare)',
 '!nmMarket.moves({...lead,type:"plot"}).some(v=>v.compare)'
]);
reject([
 ...['url:"javascript:alert(1)"','url:"https://user@example.com/"','loan:150000','price:0','date:"2027-01-01"','low:10000','low:null',
   'share:105','debt:-120','notes:[]','id:"*"', 'ask:NaN','income:1','floor:1.5','area:-2','rate:-1','high:0.011',
   'target:0','right:"?"','checked:1','district:[1,2,3]'].map(p=>'nmBuy.validate({...lead,'+p+'},now)'),
 'nmBuy.validList([lead,{...lead,id:"x"}],now)','nmBuy.validList([lead,{...alt,id:lead.id}],now)',
 'nmBuy.portfolio(choices,-1)','nmBuy.portfolio(choices,null)','nmExchange.unpack({},registry,now)'
]);
run(`
 const h={id:'123',kind:'A',loc:'Santorini',area:'santorini',size:75,price:89000,date:now,zone:20,check:{issues:['Basement']}};
 const board={format:'acre-facts-1',revision:registry.upstream.revision,rows:[h,{...h,price:94000},null,
  {...h,auction:true},{...h,from:true},{...h,kind:'R'},{...h,id:'1',date:'2027-01-01'}]};
 const batch=nmExchange.unpack(board,registry,now);
 const one=batch.out[0];
 const state={data:{saved:['123'],plan:['123'],models:{123:{buy:85000,rent:700}},items:{123:h}},listings:[h]};
 const savedItem=nmExchange.unpack(state,registry,now);
 const local=sample();local.purchases=[lead,alt];local.records[0].organizer={dates:{lease:now},docs:{e9:'missing'}};
 const bundle=nmExchange.appendSaved(local,savedItem.selected,now);
 const moved=structuredClone(local);delete moved.records[0].money;
 nmMarket.attach(moved,'case1','p0');
 const first=moved.records[0],slice=nmExchange.subset(moved,['p0']),other=nmExchange.merge(fresh(),slice);
 const prior=structuredClone(moved);prior.records[0].rights.pop();
 const merged=nmExchange.merge(prior,slice);
 const wrong=structuredClone(slice);wrong.records[0].rights[0].share=45;
 const conflictMember=structuredClone(slice);conflictMember.people[0].name='Different';
 const otherId=structuredClone(slice);otherId.records[0].id='other';
 const invalid=structuredClone(local);invalid.records[0].rights[0].share=null;
 const dupe=structuredClone(local);dupe.records[0].kaek=dupe.records[1].kaek='050095702001/00/04';
`);
verify([
 'batch.out.length===1&&batch.skipped===6','one.flags.includes("Υπόγειο")','one.flags.includes("Ασυμφωνία πηγής.")',
 'one.share===null&&one.right==="unknown"&&!one.checked','one.district===registry.districts[20]',
 'nmExchange.unpack({...board,revision:"old"},registry,now).out[0].district===null',
 'savedItem.out.length===1&&savedItem.out[0].price===85000&&savedItem.out[0].status==="plan"',
 'nmExchange.unpack({...state,data:{...state.data,owned:["123"]}},registry,now).out.length===0',
 'bundle.add.length===1&&bundle.next.purchases.length===3&&bundle.next.records===local.records',
 'bundle.next.purchases[0].status==="plan"&&!bundle.next.purchases[0].checked',
 'nmExchange.appendSaved(bundle.next,savedItem.selected,now).skips.length===1',
 'nmExchange.appendSaved(moved,[lead],now).skips.length===1',
 'nmExchange.unpack(state.data,registry,now).selected.length===1',
 'nmExchange.appendSaved(local,[{...lead,url:""}],now).add.length===0',
 'moved.purchases.length===1&&moved.purchases[0].id==="other"','first.purchase.ask===120000&&!first.money',
 'local.purchases.length===2&&!local.records[0].purchase','valuationRows(moved)[0].net===null',
 'slice.records.length===1&&slice.people.length===2','!slice.records[0].autoParcel',
 '!/purchase|organizer|money|ledger|vault|nomosio|market|example.org/.test(JSON.stringify(slice))',
 '!/purchase|money|ledger|vault|nomosio|market|example.org/.test(JSON.stringify(transferData(moved)))',
 'other.next.records.length===1&&other.changes.length===1','nmExchange.merge(other.next,slice).changes.length===0',
 'merged.next.records[0].rights.length===2&&prior.records[0].rights.length===1',
 'merged.next.records[0].purchase.ask===120000&&merged.next.purchases.length===1',
 'nmExchange.merge(moved,wrong).changes.length===0','nmExchange.merge(moved,otherId).changes.length===0',
 'nmExchange.merge(moved,conflictMember).changes.length===0',
 'loadLocalPortfolio(JSON.stringify(moved)).records[0].purchase.id==="case1"',
 'loadLocalPortfolio(JSON.stringify(sample())).records.length===16'
]);
reject([
 'nmMarket.attach(moved,"other","p0")','nmMarket.attach(invalid,"case1","p0")','nmMarket.attach(dupe,"case1","p0")',
 'nmMarket.attach(local,"case1","p2")','nmExchange.subset(local,[])','nmExchange.subset(local,["p0","missing"])',
 'validPortfolio({...moved,version:4,purchases:[lead]},true)'
]);
(async()=>{
 const restored=await run(`(async()=>{
  const pass='fixture-only-password',secret=await createSafe(pass);
  const a=await readArchive(await archivePortfolio(moved,secret),pass);
  const b=await readArchive(await archivePortfolio(slice,secret),pass);
  const c=await readArchive(await archivePortfolio({...fresh(),purchases:[alt]},secret),pass);
  return [a.data,b.data,c.data]
 })()`);
 check(restored[0].records[0].purchase.ask===120000&&restored[0].purchases.length===1,'complete backup');
 check(!restored[1].records[0].purchase&&!restored[1].purchases.length,'map backup');
 check(restored[2].purchases[0].area===65&&!restored[2].records.length,'purchases only');
 await run(`(async()=>{
  db=portfolio=structuredClone(local);
  db.records[0].kaek='050095702001';db.records[1].kaek='050095702002';
  for(const p of db.records)p.autoParcel=true;
  const seen=[];findParcel=async code=>seen.push(code);refreshBoundaryLine=()=>{};tab='family';
  await syncCodes();await syncCodes(false,['p1']);
  if(seen.join()!=='050095702002')throw Error('Only selected codes may be sent');
 })()`);n++;
 if(process.argv[2]){
  context.input=JSON.parse(read(process.argv[2]));
  const stats=run(`(()=>{
   const {out,skipped}=nmExchange.unpack(input,registry,now);
   const count=term=>out.filter(x=>nmMarket.searchKey(x).includes(norm(term))).length;
   const a=out.map(x=>nmBuy.screen(x,registry,nmEvidence,now)).filter(Boolean);
   return {total:out.length,skipped,screened:a.length,under:a.filter(t=>t.ratio<=1).length,deviations:out.filter((x,i)=>x.high!==input.rows[i].provision).length,zones:out.filter(x=>x.district).length,el:count('Σαντορίνη'),en:count('Santorini'),confirmed:out.filter(x=>x.checked).length}
  })()`);
  console.log(stats);
  check(stats.total+stats.skipped===context.input.rows.length&&!stats.confirmed,'offline file review');
  check(stats.el===stats.en,'aliases');
 }
 console.log(n+' market, strategy, family, archive and privacy checks passed');
})().catch(error=>{console.error(error);process.exitCode=1});
