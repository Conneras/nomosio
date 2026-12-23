'use strict';
// No network, asking prices, external training data or private records.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const data=require('../oikos/map/acre-transfers.json');
const code=fs.readFileSync(path.join(__dirname,'../oikos/acre.js'),'utf8');
const api=vm.compileFunction(code+';return acreMarket',[])();
const median=a=>{a.sort((x,y)=>x-y);return (a[a.length>>1]+a[(a.length-1)>>1])/2};
// Oikos v9 district-fixed median regression, fitted only on allowed dates.
// Repeat the original fitting procedure so a future snapshot cannot leak
// 2026 sale prices into the previous model used as a comparison.
function train(through){
 const rows=data.groups.flatMap(([g],id)=>g.filter(([area,,,price,m])=>m<=through&&price/area>=80&&price/area<=20000)
  .map(([a,b,f,e,m])=>({log:Math.log(e/a),keys:[id,Math.min(140,Math.max(20,Math.floor(a/10)*10)),
     b==null?null:Math.max(1955,Math.min(2020,Math.floor(b/5)*5)),f==null?null:Math.min(6,f),Math.floor(m/100)]})));
 const base=median(rows.map(x=>x.log)),models={};
 for(const mask of (through===202412?[3]:[0,1,2,3])){
  const use=[0,1,...(mask&1?[2]:[]),...(mask&2?[3]:[]),4],tables=[{},{},{},{},{}];
  for(let iter=0;iter<10;iter++)for(const j of use){
   const byKey=new Map();
   for(const {log,keys} of rows){
    if(keys[j]==null)continue;
    let residual=log-base;
    for(const k of use)if(k!==j)residual-=tables[k][keys[k]]||0;
    if(!byKey.has(keys[j]))byKey.set(keys[j],[]);
    byKey.get(keys[j]).push(residual)
   }
   for(const [key,list] of byKey)tables[j][key]=median(list)*list.length/(list.length+(j===0?2:12))
  }
  models[mask]=tables.slice(1).map(t=>Object.fromEntries(Object.entries(t).map(([k,v])=>[k,+v.toFixed(7)])))
 }
 return {through,count:rows.length,models}
}
const zones=vm.compileFunction(fs.readFileSync(path.join(__dirname,'../oikos/zones.js'),'utf8')+';return nmZones',[])();
assert.equal(zones.revision,data.upstream.revision);
const zoneFit=process.argv.includes('--zone-fit');
const fitting=zoneFit||process.argv.includes('--calibration');
const prior=train(fitting?202412:202512),period=prior.through+100;
if(!fitting)assert.deepEqual(prior,data.adjustment);
const examples=[],runs=[];
let total=0;
for(const [district,[flats]] of data.groups.entries()){
 const pool=flats.filter(row=>row[4]<=prior.through);
 const rates=zones.zones[district].filter((z,i)=>flats[i][4]<=prior.through);
 assert.equal(rates.length,pool.length);
 for(const [i,[a,b,f,amount,d]] of flats.entries()){
  const rate=zones.zones[district][i];
  if(d<=prior.through||d>period)continue;
  total++;
  if(fitting){
   if(!api.compare(pool,a).mid)continue;
   const x=api.localCentre(pool,a,b,f,prior);
   if(x&&zoneFit){
    const p=api.predictors(pool,rates,a,b,f,x,2024,rate);
    examples.push([d,Math.log(amount/a),...p.x])
   }else if(x)examples.push([district,a,b,f,x.log,amount/a,d]);
   continue
  }
  const prev=api.previous(pool,a,b,f,prior);
  const next=api.adjusted(pool,a,b,f,prior);
  assert.equal(!!prev.mid,!!next.mid);
  assert.equal(prev.n,next.n);
  if(next.local)assert.ok(next.q1<=prev.q1&&next.q3>=prev.q3);
  if(!prev.mid)continue;
  assert.ok(next.mid>0&&next.q1<=next.mid&&next.mid<=next.q3);
  assert.ok(next.to<=prior.through&&next.n>=5&&next.months>=3);
  const zone=api.zoned(pool,rates,a,b,f,rate,prior,next);
  if(zone.zone){
   assert.equal(zone.zone,rate);assert.ok(zone.matches>=5);
   assert.ok(zone.q1<=next.q1&&zone.q3>=next.q3&&zone.q1<=zone.mid&&zone.mid<=zone.q3);
  }else assert.equal(zone,next);
  runs.push({district,prev,next,zone,a,amount,d})
 }
}
if(fitting){fs.writeFileSync(1,JSON.stringify(examples));return}
function summary(rows,key){
 const e=rows.map(r=>r[key].mid*r.a/r.amount-1);
 const mae=e.reduce((v,k,i)=>v+Math.abs(k)*rows[i].amount,0)/e.length;
 const med=median(e.map(Math.abs));
 return {n:e.length,mdape:+(100*med).toFixed(3),mae:Math.round(mae),within20:e.filter(x=>Math.abs(x)<=.2).length,
  over30:e.filter(x=>x>.3).length,under30:e.filter(x=>x<-.3).length,
  inRange:rows.filter(r=>r[key].q1*r.a<=r.amount&&r.amount<=r[key].q3*r.a).length}
}
const previous=summary(runs,'prev'),current=summary(runs,'next');
console.log({total,eligible:runs.length,districts:new Set(runs.map(r=>r.district)).size,local:runs.filter(r=>r.next.local).length,previous,current});
for(const list of [runs.filter(r=>r.d<=202606),runs.filter(r=>r.d>202606)])console.log(summary(list,'prev'),summary(list,'next'));
assert.equal(total,9617);assert.equal(runs.length,8146);
assert.equal(previous.mdape.toFixed(1),'27.4');
assert.equal(previous.mdape,27.396);assert.equal(current.mdape,26.421);
assert.equal(previous.over30,1995);assert.equal(current.over30,2119);
assert.equal(previous.mae,58949);assert.equal(current.mae,59265);
assert.ok(current.within20>previous.within20);
assert.ok(current.inRange>=previous.inRange);
const active=runs.filter(r=>r.zone.zone),scenario=summary(runs,'zone');
console.log('With zone when supported',scenario,active.length);
assert.equal(active.length,7727);
assert.equal(scenario.n,8146);
assert.equal(scenario.mdape,26.241);
assert.equal(scenario.over30,1985);
assert.equal(scenario.under30,1565);
assert.equal(scenario.within20,3157);
assert.equal(scenario.mae,56994);
assert.ok(scenario.over30+scenario.under30<current.over30+current.under30);
assert.ok(scenario.inRange>=current.inRange);
const rows=data.groups[20][0].filter(r=>r[4]<202601);
const example=api.adjusted(rows,75,1980,2,prior);
assert.ok(example.local&&example.mid>0);
for(const rate of [null,NaN,'1234',0,-1,Infinity,1300.5,99999])
 assert.equal(api.zoned(rows,rows.map(()=>1200),75,1980,2,rate,prior,example),example);
for(const rates of [null,[],rows.map((r,i)=>i<4?1200:null),rows.map(r=>r[4]===rows[0][4]?1200:1400)])
 assert.equal(api.zoned(rows,rates,75,1980,2,1200,prior,example),example);
for(const [a,b,f] of [[75,null,null],[75,1980,null],[75,null,2],[75,1750,0],[75,1980,30]]){
 const fallback=api.adjusted(rows,a,b,f,prior);
 assert.equal(!!fallback.local,false);
 assert.equal(fallback.mid,api.previous(rows,a,b,f,prior).mid)
}
assert.equal(api.adjusted(rows.slice(0,4),75,1980,2,prior).mid,undefined);
assert.equal(api.adjusted(rows.map(r=>[...r.slice(0,4),202512]),75,1980,2,prior).mid,undefined);
assert.equal(api.adjusted(rows,75,1980,2,{...prior,through:202412}).local,undefined);
console.log('PASS frozen apartment replay with unchanged eligibility');
