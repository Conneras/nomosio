// Load the exact production script order with synthetic data and exercise both languages.
const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
process.chdir(require('node:path').join(__dirname,'..'));
const read=f=>fs.readFileSync(f,'utf8');
let n=0;
function check(v,label){assert.ok(v,label);n++}
const html=read('public/akinita/index.html');
for(const [_,f] of html.matchAll(/(?:src|href)="([^"?]+)\??[^"]*"/g))if(!f.startsWith('https:'))check(fs.existsSync((f.startsWith('/')?'public':'public/akinita/')+f),f);
const elements=new Map(),noop=()=>{};
function element(id){
 if(!elements.has(id))elements.set(id,{id,innerHTML:'',parentElement:{addEventListener:noop},isConnected:true,addEventListener:noop,scrollIntoView:noop,dataset:{},classList:{add:noop,toggle:noop,remove:noop},setAttribute:noop,showModal:noop,close:noop,focus:noop,querySelectorAll:()=>[],querySelector:()=>element('button')});
 return elements.get(id)
}
const context=vm.createContext({console,TextEncoder,TextDecoder,structuredClone,crypto,Image:class {},window:{addEventListener:noop},document:{body:element('body'),documentElement:element('html'),getElementById:element,querySelectorAll:()=>[],addEventListener:noop},navigator:{},setTimeout:noop,clearTimeout:noop,localStorage:{getItem:()=>null,setItem:noop},innerWidth:360});
const run=s=>vm.runInContext(s,context);
for(const [_,f] of html.matchAll(/<script defer src="([^"?]+)\??[^"]*"/g))if(!f.startsWith('vendor/'))vm.runInContext(read('public/akinita/'+f),context,{filename:require('node:path').resolve('public/akinita/'+f),importModuleDynamically:vm.constants.USE_MAIN_CONTEXT_DEFAULT_LOADER});
run("db=portfolio=sample();db.records[0].organizer={dates:{lease:todayLocal()},docs:{e9:'missing'}};");
context.towns=JSON.parse(read('public/akinita/map/places.json'));
context.nations=JSON.parse(read('public/akinita/map/countries.json'));
context.txt="Πόλη;Χώρα;Διεύθυνση;Κατηγορία;Εμβαδόν;Δικαίωμα;Ποσοστό;ΚΑΕΚ;Έτος κατασκευής;Όροφος\nΑθήνα;GR;Κολωνάκι;Διαμέρισμα;97;Πλήρης κυριότητα;50;050095702001/00/04;1990;0\nΣαντορίνη;GR;Οία;Μονοκατοικία;122;Πλήρης κυριότητα;100;290480906003;2001;\nΧανιά;GR;Παλαιό;Οικόπεδο;350;;;;;";
run('indexPlaces(towns);countries=nations;const incomingRows=parseText(txt),tester={id:"test",name:"Μαμά"};');
run(`const result=makeReviewed(fresh(),tester,incomingRows,[0,1],false),
 part=makeReviewed(fresh(),tester,incomingRows,[1],true),
 [athens,island]=result.next.records,first=incomingRows[0],
 coded=parseLine('00123456789 050095702001/0/4 ΑΤΤΙΚΗΣ ΑΘΗΝΑΙΩΝ ΔΕΙΓΜΑΤΟΣ 16 10558 1 1 2 85,00 4,00 1990 1 50,00000',1);`);
for(const s of [
 'result.next.people.length===1 && result.saved.length===2 && result.rest.length===1',
 'part.next.records.length===1 && part.next.records[0].place==="Santorini" && part.rest[0]===first',
 'part.next.records[0].autoParcel&&!athens.autoParcel&&!island.autoParcel',
 'athens.rights[0].person===tester.id && athens.rights[0].share===50 && athens.rights[0].right==="full"',
 'floorName(0)==="Ισόγειο" && floorName(-1)==="Υπόγειο"',
 '!reviewRows([parseText(txt.replace("Πλήρης κυριότητα","Πλήρης κυριότητα / Ψιλή κυριότητα"))[0]],[])[0].ok',
 'athens.market.built===1990 && athens.market.floor===0 && island.market.floor===null',
 'coded.market.built===1990 && coded.market.floor===2',
 'marketFloor("Ι")===0&&marketFloor("Υ")===-1&&marketFloor("x")===null&&marketYear(2999)===null',
 'sameCandidates(coded,[athens]).length===1',
 'sameCandidates({...coded,kaek:"050095702001/0/5"},[athens]).length===0',
 'reviewRows([first],[coded])[0].match && reviewRows([first],[{...coded,kaek:"050095702001"}])[0].match',
 'reviewRows([first,{...coded,kaek:"050095702001/0/5"}],[]).every(x=>x.ok)',
 'reviewRows([first,coded],[]).every(x=>!x.ok)',
 '!reviewRows([first],[{...athens,kaek:""}])[0].ok',
 '![{flag:"fields"},{scan:true},{raw:"ΔΙΑΓΡΑΦΗ"},{address:"ΑΦΜ 123456789"},{address:"123 456 789"},{right:"unknown"},{share:0},{area:null},{cc:"US"},{kaek:"1234"}].some(change=>reviewRows([{...first,...change}],[])[0].ok)',
 '!JSON.stringify(result.next).includes("raw")',
 '!/raw|market|1990|floor/.test(JSON.stringify(publicView(result.next)))',
 '!/raw|market|1990|floor/.test(JSON.stringify(transferData(result.next)))',
 'validPortfolio({...result.next,version:4},true).records[0].market.floor===0',
 'groupPins([athens,{...athens,lat:38,approx:false},{...athens,lat:37,approx:false}]).length===3',
 'groupPins([athens,{...athens}])[0].list.length===2',
 '(viewSet="shared",mapRecords().length===5&&mapRecords().every(hasMultipleOwners))',
 '(viewSet="matched",mapRecords().length===0)',
 '(viewSet="all",mapRecords().length===16)'
])check(run(s),s);
for(const ids of [[0,2],[0,0],[-1],[3],[],[.5]])assert.throws(()=>run('makeReviewed(fresh(),tester,incomingRows,'+JSON.stringify(ids)+',false)'));
assert.throws(()=>run('makeReviewed(result.next,tester,incomingRows,[0],false)'));
async function verify(){
 context.location={href:require('node:url').pathToFileURL(require('node:path').resolve('public/akinita/index.html')).href};
 context.URL=URL;context.file=new Blob([fs.readFileSync('tools/fixtures/greek-property-example.pdf')]);
 context.parsed=await run('readPDF(file,job)');
 const scan=(text,words)=>run('scanRows('+JSON.stringify({text,blocks:[{paragraphs:[{lines:[{words}]}]}]})+')').rows[0];
 const bad=scan('ΣΑΝΤΟΡΙΝΗ ΟΙΚΟΠΕΔΟ ἹΤ/45τ.μ. 10000 ΠΛΗΡΗΣ ΚΥΡΙΟΤΗΤΑ',[{text:'ἹΤ/45τ.μ.',confidence:61}]);
 check(bad.uncertain&&bad.area===null&&bad.share===null&&bad.right==='unknown'&&bad.kaek==='','uncertain numbers withheld');
 const clear=scan('ΣΑΝΤΟΡΙΝΗ ΟΙΚΟΠΕΔΟ 745 τ.μ. 100% ΠΛΗΡΗΣ ΚΥΡΙΟΤΗΤΑ',[{text:'745',confidence:95},{text:'100%',confidence:96}]);
 check(clear.scan&&!clear.uncertain&&clear.area===745&&clear.share===100,'clear scan is still individually reviewed');
 const rows=JSON.parse(JSON.stringify(context.parsed.rows));
 assert.deepEqual(rows.map(p=>[p.place,p.type,p.kaek,p.area,p.right,p.share]),[
  ['Athens','apt','050095702001/0/4',85,'full',50],
  ['Athens','apt','050095702001/0/5',92,'full',100],
  ['Santorini','land','290480906003',1450,'full',100]
 ]);
 const catalog=read('public/kiniseis/index.html'),calculators=read('public/parathyraki/index.html');
 for(const g of run('nmMoves'))check(catalog.includes('id="mv-'+g.id+'"'),g.id);
 for(const id of ['kleisto-spiti','proti-katoikia'])check(calculators.includes('id="'+id+'"'),id);
 for(const p of ['','kiniseis/','parathyraki/'])check(read('public/'+p+'index.html').includes('href="/akinita/"'),p+' navigation');
 const year=run('nmChoices.compareProperty');
 const base={current:'0',expenses:'1.800,00',next:'12000',cost:'2400',work:'6000'};
 assert.deepEqual({...year(base)},{now:-180000,proposed:960000,annual:1140000,first:540000,months:7});
 check(year({...base,next:'600'}).months===null,'no break-even');
 check(year({...base,work:'0'}).months===0,'no upfront cost');
 check(year({...base,expenses:'0',next:'0,30',cost:'0,10',work:'0,19'}).first===1,'one cent');
 for(const v of ['','-1','1,223','1e9','NaN',null])assert.throws(()=>year({...base,next:v}));
 // Use a frozen calendar for reviewed guide expectations even after their review dates lapse.
 run('const realDate=Date;this.Date=class extends realDate {constructor(...a){super(...(a.length?a:["2026-12-23T09:00:00Z"]))}}');
 for(const p of run('db.records')){
  context.testId=p.id;
  for(const r of p.rights){
   context.who=r.person;
   for(const action of ['nm-moves','nm-choice']){
    context.which=action;
    run('nmAction(which,{dataset:{id:testId,person:who}})');
    const content=element('modal').innerHTML;
    check(content.includes(p.address)&&content.includes(run('person(who).name'))&&content.includes('Κινήσεις')&&content.includes('Παραθυράκι'),p.id+' '+action);
    check(action==='nm-choice'?content.includes('nmAnnual'):content.includes('nmUse'),action);
    check(!content.includes('undefined')&&!content.includes('NaN'),p.id+' display');
   }
  }
 }
 run(`db=portfolio=makeReviewed(fresh(),tester,parsed.rows,[0,1,2],false).next;
 const [flat,unit,parcel]=db.records;flat.nomosio={test:{use:'vacant',insurance:'yes',event:'gift'}};
 const archived=JSON.stringify(db);`);
 for(const s of [
   'db.records.length===3&&db.records.every(p=>!p.autoParcel)',
   '!archived.includes("00123456789")&&!archived.includes("raw")',
   'nmPlan(flat,"test").some(c=>c.code==="insurance"&&c.kind==="guide")',
   'nmCompare(flat,"test",nmPlan(flat,"test")).includes("nmLease")',
   '!nmCompare(unit,"test",nmPlan(unit,"test")).includes("nmLease")',
   'nmPlan(parcel,"test").some(c=>c.code==="terms")',
   'nmPlan({...parcel,cc:"IT"},"test")[0].code==="country"',
   'nmPlan({...flat,rights:[{...flat.rights[0],share:null}]},"test").some(c=>c.code==="reconcile")',
   'nmEntry(unit).includes("ΕΝΦΙΑ")&&nmEntry(parcel).includes("δόμησης")',
   'nmValid(flat.nomosio,flat)&&!nmValid(flat.nomosio,({...unit,rights:[{person:"other"}]}))',
   '!nmValid({test:{...flat.nomosio.test,note:"no"}},flat)',
   '!nmValid({test:{...flat.nomosio.test,use:"whatever"}},flat)',
   '!nmValid(flat.nomosio,parcel)',
   '!JSON.stringify(transferData(db)).includes("nomosio")',
   'loadLocalPortfolio(archived).records[0].nomosio.test.insurance==="yes"',
   'nmShortcut({...flat,title:"<script>"}).indexOf("<script>")<0',
   'nmLink("javascript:alert(1)","bad")===""',
   'nmPlan({...flat,title:"PRIVATE",address:"TEST STREET"},"test").every(c=>!JSON.stringify(c).match(/PRIVATE|TEST STREET|050095702001/))',
   'nmLink("https://www.aade.gr","x").includes("noreferrer")'
 ])check(run(s),s);
 await run(`(async()=>{const secret=await createSafe('fixture-only-password');this.archive=await archivePortfolio(db,secret)})()`);
 await assert.rejects(run('readArchive(archive,"incorrect")'));
 const restored=await run('readArchive(archive,"fixture-only-password")');
 check(restored.data.records[0].nomosio.test.use==='vacant'&&restored.data.records.length===3,'protected restore');
 check(!restored.data.records.some(r=>r.autoParcel),'no automatic third-party request on restore');
 check(!read('public/index.html').includes('buy.stripe.com'),'no live checkout');
 console.log(n+' verified checks including PDF extraction, property actions, ownership and restore');
}
verify().catch(e=>{console.error(e);process.exitCode=1});
