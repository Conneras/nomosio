'use strict';
// node tools/check-property.js
const assert=require('node:assert/strict');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const {guides,propertyPlan,leaseScenario}=require('../content/property.js');
const {canRead}=require('../service/property-access.cjs');
const {tools,run}=require(path.join(root,'content/choices.js'));
const {plans}=require(path.join(root,'content/profiles.js'));
const moves=require(path.join(root,'data/moves.json'));
const billing=require(path.join(root,'src/billing.js'));
const account=require(path.join(root,'service/store.js'));
const a='a@example.invalid',b='b@example.invalid';
const store=account.open(':memory:',{mode:'test',allow:[a,b]});
let n=0;
function eq(x,y){assert.deepEqual(x,y);n++}
function rejects(fn){assert.throws(fn);n++}
try {
  const end=account.now()+3600;
  store.run("INSERT INTO orders (id,email,guest,plan,state,until,price) VALUES(?,?,?,?,?,?,?)",'order',a,b,'year','active',end,'fixture');
  const record={id:'p1',type:'apt',cc:'GR',area:81,kaek:'123456789012/0/4',
    rights:[{person:'one',share:50,right:'full'},{person:'two',share:50,right:'full'}],address:'EXCLUDE STREET',raw:'EXCLUDE DOCUMENT'};
  const identity={userId:'buyer',email:a,verified:true,until:end};
  const grant={userId:'buyer',personId:'one',status:'active',recordId:'p1',householdId:'h',orderId:'order',readInsights:true,until:end};
  const cfg={mode:'test',store,billing:billing({},{NOMOSIO_MODE:'test',NOMOSIO_STAGE:'fixture',NOMOSIO_QA:'private'}),asset:{record,householdId:'h'},identity,grant};
  eq(plans.month.seats,1);eq(plans.year.seats,2);
  eq(canRead(cfg),true);
  eq(canRead({...cfg,billing:billing({},{NOMOSIO_MODE:'off'})}),false);
  eq(canRead({...cfg,mode:'live'}),false);
  for(const field of [{until:0},{email:''},{verified:false},{userId:'guest'},{email:'unsubscribed@example.invalid'}])
    eq(canRead({...cfg,identity:{...identity,...field}}),false);
  for(const field of [{status:'revoked'},{until:0},{userId:'guest'},{readInsights:false},{personId:'other'},{recordId:'p2'},{householdId:'h2'},{orderId:'unknown'}])
    eq(canRead({...cfg,grant:{...grant,...field}}),false);
  const guest={...cfg,identity:{userId:'guest',email:b,verified:true,until:end}};
  eq(canRead(guest),false);
  guest.grant={...grant,userId:'guest',personId:'two'};
  eq(canRead(guest),true);
  store.run("UPDATE orders SET plan='month'");
  eq(canRead(guest),false);eq(canRead(cfg),true);
  for(const state of ['refunded','canceled','withdrawal','paused','pending']){
    store.run('UPDATE orders SET state=?',state);eq(canRead(cfg),false);
  }
  store.run("UPDATE orders SET state='active', until=1");
  eq(canRead(cfg),false);
  const answers={personId:'one',recordId:record.id,use:'vacant',insured:true,wantsLong:true,
    naturalPerson:true,scopeConfirmed:true,areaConfirmed:true,historyConfirmed:true,termsConfirmed:true};
  const ctx={record,personId:'one',moves,tools,answers,asOf:'2026-12-23'};
  const plan=(extra={},rec={},other={})=>propertyPlan({...ctx,answers:{...answers,...extra},record:{...record,...rec},...other});
  const codes=cards=>cards.map(x=>x.code);
  for(const id of Object.values(guides))eq(moves.filter(x=>x.id===id).length,1);
  eq(codes(plan()),['insurance','lease']);
  eq(plan()[1].compare,'/parathyraki/#kleisto-spiti');
  eq(plan({event:'gift'})[0].compare,undefined);
  eq(plan({event:'buy'})[0].compare,undefined);
  eq(plan({event:'buy',firstHomeReview:true})[0].compare,'/parathyraki/#proti-katoikia');
  eq(codes(plan({changedYear:2026,event:'inheritance'})).includes('change'),false);
  eq(codes(plan({changedYear:2026}))[0],'change');
  eq(codes(plan({otherKaek:'123456789012/00/04'})),['insurance','lease']);
  for(const patch of [{otherKaek:'123456789012/0/3'},{otherKaek:'123456789012'},{otherShare:80,sameRightAndDate:true},
                       {otherArea:94,sameAreaBasis:true},{conflict:true},{otherShare:50}])
    eq(codes(plan(patch)),['reconcile']);
  eq(codes(plan({otherArea:1100,sameAreaBasis:false})),['insurance','lease']);
  eq(codes(plan({},{type:'plot'})),['terms']);
  eq(codes(plan({},{cc:'CY'})),['country']);
  eq(codes(plan({},{rights:[{person:'one',right:'bare',share:100}]})),['insurance','capacity']);
  eq(codes(plan({},{rights:[record.rights[0],{person:'two',right:'full',share:60}]})),['reconcile']);
  eq(codes(plan({use:'short',wantsLong:false})),['insurance','short']);
  eq(codes(plan({use:'long'})),['insurance','rent']);
  eq(codes(plan({},{kaek:''}))[0],'kaek');
  eq(codes(plan({},{kaek:'123456789012'}))[0],'unit');
  eq(plan({},{},{asOf:'2027-03-01'}).some(c=>c.compare),false);
  eq(plan({},{},{moves:[]}).some(c=>c.href),false);
  eq(plan({},{},{tools:[]}).some(c=>c.compare),false);
  for(const k of ['scopeConfirmed','areaConfirmed','termsConfirmed','historyConfirmed','naturalPerson'])eq(codes(plan({[k]:false})),['insurance','e2']);
  rejects(()=>plan({recordId:'p2'}));rejects(()=>plan({personId:'two'}));rejects(()=>plan({},{},{personId:'absent'}));
  const raw={history:'empty',kids:'0',terms:'yes',rent:'850',cost:'100',repair:'5400',alternative:'540',area:999};
  const x=leaseScenario(ctx,raw,run);
  eq(x.valueCents,216000);eq(x.scope,'whole-unit');eq(x.conditional,true);
  eq(leaseScenario({...ctx,record:{...record,area:180}},raw,run).valueCents,null);
  rejects(()=>leaseScenario({...ctx,answers:{...answers,historyConfirmed:false}},raw,run));
  rejects(()=>leaseScenario(ctx,{...raw,history:'short'},run));
  rejects(()=>leaseScenario(ctx,{...raw,rent:''},run));
  eq(/EXCLUDE|123456789012|example.invalid/.test(JSON.stringify([plan(),x])),false);
  console.log(n+' checks passed using Nomosio store, profiles, billing, moves and choices.');
} finally { store.db.close() }
