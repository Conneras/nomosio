'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {once}=require('node:events');
const Stripe=require('stripe');
const {plans}=require('../../content/profiles');
const site=require('../../content/site');
const {config,stageSite}=require('../server');
const {edition}=require('../mail');
const {validatePrices,validCheckout}=require('../billing');
const {createApp}=require('../app');
const {open,now,today,random}=require('../store');
const gate=require('../../src/billing');
const owner='owner@example.invalid',guest='guest@example.invalid';
const env={NOMOSIO_MODE:'test',STRIPE_ACCOUNT_ID:'acct_Example',NOMOSIO_VAT:'stripe',NOMOSIO_QA:'private',PRICE_MONTH:'price_month',PRICE_YEAR:'price_year',
  STRIPE_SECRET_KEY:'sk_test_'+random(),STRIPE_WEBHOOK_SECRET:'whsec_'+random(),STRIPE_PORTAL_CONFIGURATION:'bpc_example',
  QA_RECIPIENTS:[owner,guest].join(','),NOMOSIO_STATE:os.tmpdir(),SMTP_PASSWORD:random()};
const cfg=config(env,'temp');
const day='2026-12-21', issue=['opeka-22-12'];
const urlFrom=m=>new URL(m.body.match(/https?:\/\/[^\s]+\/membership\/link\/[\w-]+/)[0]).pathname;
async function fixture(t){
  const c={...cfg},db=open(':memory:',c);
  let request,current,customer,session,portal;
  const stripe={
    webhooks:Stripe.webhooks,
    customers:{create:async x=>(customer={id:'cus_1',...x})},
    checkout:{sessions:{retrieve:async()=>({...session,status:session.status||'open',url:'https://checkout.stripe.com/c/pay/cs_1',livemode:false}),create:async x=>{request=x;return {...x,currency:'eur',amount_total:plans[x.metadata.plan].cost,id:'cs_1',url:'https://checkout.stripe.com/c/pay/cs_1',livemode:false}}}},
    subscriptions:{retrieve:async sub=>{assert.equal(sub,current.id);return current}},
    invoicePayments:{list:async x=>({data:[{invoice:x.payment.payment_intent.replace('pi_','in_')}]})},
    billingPortal:{sessions:{create:async x=>{portal=x;return {...x,livemode:false,url:'https://billing.stripe.com/p/session'}}}}
  };
  const server=createApp(c,db,stripe).listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>{server.close();db.db.close()});
  c.base='http://127.0.0.1:'+server.address().port;
  const get=route=>fetch(c.base+route);
  const post=(route,body={},origin=c.base)=>fetch(c.base+route,{method:'POST',body:new URLSearchParams(body),
    headers:{origin},redirect:'manual'});
  const mails=()=>db.all('SELECT * FROM outbox ORDER BY rowid');
  const latest=()=>mails().at(-1);
  const state=()=>db.get('SELECT * FROM orders');
  async function hook(type,obj,options={}){
    const payload=JSON.stringify({id:options.id||random(),type,livemode:!!options.live,data:{object:obj}});
    const signature=stripe.webhooks.generateTestHeaderString({payload,secret:options.bad?'invalid':c.secret});
    const result=await fetch(c.base+'/membership/webhook',{method:'POST',body:payload,
      headers:{'content-type':'application/json','stripe-signature':signature}});
    assert.equal(result.status,options.bad?400:options.expected||200);
  }
  async function buy(plan){
    const route='/membership/buy?plan='+plan;
    const form=await get(route);
    assert.equal(form.status,200);
    assert.equal(form.headers.get('referrer-policy'),'strict-origin');
    assert.equal((await post(route,{email:owner})).status,200);
    const link=urlFrom(latest());
    assert.match(await (await get(link)).text(),/υπαναχώρησης/);
    assert.equal((await post(link,{action:'checkout'})).status,400);
    assert.equal((await post(link,{agree:'on',action:'checkout'})).status,303);
    assert.equal((await post(link,{agree:'on',action:'checkout'})).status,400);
    assert.equal(customer.email,owner);
    assert.equal(request.mode,'subscription');
    assert.equal(request.customer,customer.id);
    assert.deepEqual(request.line_items,[{price:c.prices[plan],quantity:1}]);
    const bill={id:'in_1',currency:'eur',status:'paid',amount_paid:plans[plan].cost,
      customer:customer.id,parent:{subscription_details:{subscription:'sub_1'}}};
    current={id:'sub_1',livemode:false,status:'active',metadata:request.subscription_data.metadata,customer,currency:'eur',
      latest_invoice:bill,items:{data:[{quantity:1,price:{id:c.prices[plan]},current_period_end:now()+86400*(plan==='year'?365:30)}]}};
    session={...request,id:'cs_1',customer_details:{email:owner},payment_status:'paid',amount_total:plans[plan].cost,
      invoice:bill.id,currency:'eur',subscription:current.id};
    assert.equal((await get('/membership/thanks')).status,200);
    assert.equal(state().state,'pending');
    return {current,session,bill};
  }
  async function activate(plan){
    const x=await buy(plan);
    await hook('checkout.session.completed',x.session);
    assert.equal(state().state,'active');
    assert.equal(state().until,x.current.items.data[0].current_period_end);
    assert.match(latest().attachment,/14 ημέρες/);
    assert.equal(latest().recipient,owner);
    assert.ok(latest().body.includes(plans[plan].label));
    return x;
  }
  async function invite(){
    const link=urlFrom(latest());
    assert.equal((await get(link)).status,200);
    await post(link,{email:guest});
    const verify=urlFrom(latest());
    assert.equal(latest().recipient,guest);
    assert.equal((await get(verify)).status,200);
    assert.equal(state().guest,null);
    assert.equal((await post(verify)).status,200);
    assert.equal(state().guest,guest);
    assert.equal((await post(verify)).status,400);
    assert.equal((await post(link,{email:owner})).status,400);
    return link;
  }
  return {c,db,get,post,hook,buy,activate,invite,mails,latest,state,portal:()=>portal};
}
test('Public build, payment gates and digest gate are off',()=>{
  assert.equal(gate(site,{}),null);
  assert.equal(cfg.digests,false);
  assert.throws(()=>config({},'temp'));
  assert.throws(()=>config({...env,STRIPE_SECRET_KEY:'sk_live_'+random()},'temp'));
  assert.throws(()=>config({...env,NOMOSIO_MODE:'live',NOMOSIO_SALES:'approved'},'temp'));
  assert.throws(()=>config({...env,GITHUB_ACTIONS:'true'},'temp'));
  assert.throws(()=>config({...env,NOMOSIO_QA:''},'temp'));
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'nmtest-'));
  try{
    const builds=[{},env].map((e,i)=>stageSite(path.join(root,String(i)),e));
    const page=(i,slug)=>fs.readFileSync(path.join(builds[i],slug,'index.html'),'utf8');
    assert.doesNotMatch(page(0,'syndromi'),/\/membership\/|buy.stripe.com|<form/);
    assert.match(page(1,'syndromi'),/ΔΟΚΙΜΗ/);
    assert.match(page(1,'syndromi'),/buy\?plan=month/);
    assert.match(page(1,'syndromi'),/buy\?plan=year/);
    assert.match(page(1,'oroi'),/id="subscription"/);
    assert.match(page(1,'aporrito'),/id="subscription"/);
    assert.match(page(1,'ypanaxorisi'),/membership\/withdraw/);
    assert.equal(fs.existsSync(path.join(builds[1],'service')),false);
  }finally{fs.rmSync(root,{recursive:true,force:true})}
});
test('Reject wrong product, amount, mode and cadence',async()=>{
  const prices={retrieve:async id=>{
    const p=plans[id.split('_')[1]];
    return {active:true,tax_behavior:'inclusive',product:{active:true,metadata:{app:'nomosio'},tax_code:'test_code'},currency:'eur',unit_amount:p.cost,livemode:false,
      recurring:{interval:p.interval,usage_type:'licensed',interval_count:1}};
  }};
  await validatePrices({prices},cfg);
  for(const delta of [{unit_amount:60},{livemode:true},{product:{}},{currency:'usd'},{recurring:{interval:'week'}}])
    await assert.rejects(validatePrices({prices:{retrieve:async id=>({...await prices.retrieve(id),...delta})}},cfg));
});
test('Reject non-QA email, invalid plan, foreign POST and unsigned webhook',async t=>{
  const f=await fixture(t);
  await f.post('/membership/buy?plan=year',{email:'outside@example.invalid'});
  assert.equal((await f.post('/membership/buy?plan=month',{email:owner},'https://example.invalid')).status,403);
  assert.equal((await f.get('/membership/buy?plan=bogus')).status,400);
  assert.equal(f.mails().length,0);
  assert.equal((await f.post('/membership/webhook')).status,400);
});
for(const plan of ['month','year']){
  test(plan+' • Stripe SDK signature, paid-only activation, duplicate delivery protection', async t=>{
    const f=await fixture(t),{session,current,bill}=await f.buy(plan),type='checkout.session.completed';
    await f.hook(type,session,{bad:true});
    await f.hook(type,session,{live:true});
    await f.hook('invoice.paid',bill);
    for(const delta of [{payment_status:'unpaid'},{amount_total:1},{id:'cs_wrong'},{customer:'cus_wrong'},{customer_details:{email:guest}}])
      await f.hook(type,{...session,...delta});
    const item=current.items.data[0];
    item.price.id='price_other';await f.hook(type,session);item.price.id=cfg.prices[plan];
    bill.amount_paid=0;await f.hook(type,session);bill.amount_paid=plans[plan].cost;
    assert.equal(f.state().state,'pending');
    await Promise.all([f.hook(type,session,{id:'evt_1'}),f.hook(type,session,{id:'evt_1'})]);
    await f.hook('checkout.session.async_payment_succeeded',session);
    assert.equal(f.state().state,'active');
    assert.equal(f.mails().length,2);
    assert.equal(f.latest().body.includes('/membership/link/'),plan==='year');
    assert.equal(f.db.all("SELECT * FROM tokens WHERE purpose='invite'").length,plans[plan].seats-1);
    assert.throws(()=>f.db.queueEdition(today(),issue));
  });
  test(plan+' • renewal, payment failure, recovery, cancellation and expiry',async t=>{
    const f=await fixture(t),{session,current,bill}=await f.activate(plan);
    if(plan==='year')await f.invite();
    const before=f.state().until;
    current.status='past_due';bill.status='open';bill.id='in_2';
    await f.hook('invoice.payment_failed',bill);
    assert.equal(f.state().state,'paused');
    assert.equal(f.db.active(f.state()),false);
    current.status='active';bill.status='paid';current.items.data[0].current_period_end+=86400*30;
    await f.hook('invoice.paid',bill);
    assert.equal(f.state().until,before+86400*30);
    assert.equal(f.state().guest,plan==='year'?guest:null);
    current.cancel_at_period_end=true;
    await f.hook('customer.subscription.updated',current);
    assert.equal(f.db.active(f.state()),true);
    f.db.run('UPDATE orders SET until=?',now()-1);
    assert.equal(f.db.active(f.state()),false);
    await f.hook('customer.subscription.deleted',current);
    await f.hook('checkout.session.completed',session);
    await f.hook('invoice.paid',bill);
    assert.equal(f.state().state,'canceled');
  });
  test(plan+' • full refund stops access for all readers even on replay',async t=>{
    const f=await fixture(t),{bill}=await f.activate(plan);
    if(plan==='year')await f.invite();
    const charge={payment_intent:'pi_1',customer:'cus_1',refunded:true};
    await f.hook('charge.refunded',charge);
    await f.hook('invoice.paid',bill);
    assert.equal(f.state().state,'refunded');
    assert.equal(f.db.active(f.state()),false);
  });
}
test('Full refund delivered before checkout cannot activate the order',async t=>{
  const f=await fixture(t),{session}=await f.buy('year');
  await f.hook('charge.refunded',{payment_intent:'pi_1',customer:'cus_1',refunded:true});
  await f.hook('checkout.session.completed',session);
  assert.equal(f.state().state,'refunded');
  assert.equal(f.mails().length,1);
});
test('Annual seat requires verification, no claim on GET, guest never controls billing',async t=>{
  const f=await fixture(t);
  await f.activate('year');await f.invite();
  await f.post('/membership/manage',{email:guest});
  const link=urlFrom(f.latest());
  assert.doesNotMatch(await (await f.get(link)).text(),/portal/);
  assert.equal((await f.post(link,{action:'portal'})).status,400);
  assert.equal((await f.post(link,{action:'mute'})).status,200);
  assert.equal(f.state().guestMuted,1);
  assert.equal(f.state().muted,0);
  await f.post('/membership/manage',{email:owner});
  const admin=urlFrom(f.latest());
  assert.equal((await f.post(admin,{action:'portal'})).status,303);
  assert.equal(f.portal().customer,'cus_1');
  assert.equal(f.portal().locale,'el');
  assert.equal((await f.post(admin,{action:'portal'})).status,400);
});
test('Withdrawal creates durable request and acknowledgement without issuing money',async t=>{
  const f=await fixture(t);
  await f.activate('month');
  const ref=f.state().id;
  assert.equal((await f.post('/membership/withdraw',{email:owner,name:'QA',ref})).status,200);
  assert.equal(f.state().state,'withdrawal');
  assert.equal(f.db.get('SELECT reference FROM requests').reference,ref);
  assert.ok(f.mails().some(m=>m.id.startsWith('withdraw:')&&m.body.includes(ref)));
  assert.ok(f.mails().some(m=>m.id.startsWith('ops:')));
});
test('Delivery retries use stable ID, accepted mail drops private content, no repeated sends',async t=>{
  const f=await fixture(t);
  await f.activate('month');
  let first;const delivered=[];
  await f.db.deliver(async m=>{if(!first){first=m;throw Error('offline')}delivered.push(m)});
  f.db.run('UPDATE outbox SET ready=0');
  await f.db.deliver(async m=>delivered.push(m));
  await f.db.deliver(async m=>delivered.push(m));
  assert.equal(delivered.length,2);
  assert.equal(first.messageId,delivered[1].messageId);
  assert.equal(delivered[0].attachments[0].filename,'Nomosio-Oroi.txt');
  assert.ok(f.mails().every(m=>m.sent&&m.body===''));
});
test('Only reviewed IDs are eligible. No expired or future news',()=>{
  assert.match(edition(day,issue),/opeka.gov.gr/);
  assert.equal(edition('2026-12-23',issue),'');
  assert.equal(edition('2026-12-15',issue),'');
  assert.equal(edition(day,['unknown']),'');
});
test('In-memory edition deduplicates both seats and rechecks access just before send',async t=>{
  const f=await fixture(t);
  await f.activate('year');await f.invite();
  t.mock.timers.enable({apis:['Date'],now:Date.parse(day+'T11:00:00Z')});
  f.db.run('UPDATE orders SET until=?',now()+3600);
  f.c.digests=true;
  assert.equal(f.db.queueEdition(day,issue),2);
  assert.equal(f.db.queueEdition(day,issue),0);
  f.db.run('UPDATE orders SET guestMuted=1');
  const sent=[];
  await f.db.deliver(async m=>{if(m.subject.endsWith(day))sent.push(m.to)});
  assert.deepEqual(sent,[owner]);
});

test('Abandoned buyer resumes the same Checkout and cannot pay twice',async t=>{
  const f=await fixture(t);
  await f.buy('month');
  await f.post('/membership/buy?plan=year',{email:owner});
  const link=urlFrom(f.latest());
  assert.match(await (await f.get(link)).text(),/6 € τον μήνα/);
  const resumed=await f.post(link,{action:'resume'});
  assert.equal(resumed.status,303);
  assert.equal(resumed.headers.get('location'),'https://checkout.stripe.com/c/pay/cs_1');
  assert.equal((await f.post(link,{action:'resume'})).status,400);
  assert.equal(f.db.get('SELECT COUNT(*) AS n FROM orders').n,1);
  await f.hook('checkout.session.expired',{id:'cs_1'});
  assert.equal(f.state().state,'abandoned');
  await f.post('/membership/buy?plan=year',{email:owner});
  assert.match(await (await f.get(urlFrom(f.latest()))).text(),/60 € τον χρόνο/);
});
test('Expired email links are unusable and repeated requests are bounded',async t=>{
  const f=await fixture(t);
  await f.post('/membership/buy?plan=year',{email:owner});
  const link=urlFrom(f.latest());
  f.db.run('UPDATE tokens SET expiry=?',now()-1);
  assert.equal((await f.get(link)).status,400);
  assert.equal((await f.post(link,{action:'checkout',agree:'on'})).status,400);
  for(let i=0;i<5;i++){
    await f.db.deliver(async()=>{});
    await f.post('/membership/buy?plan=year',{email:owner});
  }
  assert.equal(f.mails().length,4);
});
test('A pending invitation cannot confirm after owner cancellation',async t=>{
  const f=await fixture(t);
  const {current}=await f.activate('year');
  await f.post(urlFrom(f.latest()),{email:guest});
  const link=urlFrom(f.latest());
  await f.hook('customer.subscription.deleted',current);
  assert.equal((await f.post(link)).status,400);
  assert.equal(f.state().guest,null);
});

test('Delayed Checkout event recovers via a paid invoice and verified Stripe session',async t=>{
  const f=await fixture(t),{session,bill}=await f.buy('year');
  await f.hook('invoice.paid',bill);
  assert.equal(f.state().state,'pending');
  session.status='complete';
  await f.hook('invoice.paid',{...bill,id:'in_other'});
  assert.equal(f.state().state,'pending');
  await f.hook('invoice.paid',bill);
  assert.equal(f.state().state,'active');
  await f.hook('checkout.session.completed',session);
  assert.equal(f.mails().length,2);
  await f.invite();
});
test('Delayed-payment failure is reported once and never activates a seat',async t=>{
  const f=await fixture(t),{session}=await f.buy('month');
  session.payment_status='unpaid';
  await f.hook('checkout.session.async_payment_failed',session);
  await f.hook('checkout.session.async_payment_failed',session);
  assert.match(f.latest().subject,/δεν ολοκληρώθηκε/);
  assert.equal(f.mails().length,2);
  assert.equal(f.db.active(f.state()),false);
});
test('Checkout paid before Stripe invoice settles requests redelivery, then activates once',async t=>{
  const f=await fixture(t),{session,bill}=await f.buy('month');
  bill.status='open';
  await f.hook('checkout.session.completed',session,{id:'evt_later',expected:503});
  assert.equal(f.state().state,'pending');
  bill.status='paid';
  await f.hook('checkout.session.completed',session,{id:'evt_later'});
  assert.equal(f.state().state,'active');
  assert.equal(f.mails().length,2);
});
for(const plan of ['month','year'])test(plan+' • Stripe Tax and gross price on checkout and resume',async t=>{
  const f=await fixture(t);
  const {session}=await f.buy(plan);
  assert.equal(session.locale,'el');
  assert.deepEqual(session.automatic_tax,{enabled:true});
  assert.equal(session.customer_update.address,'auto');
  assert.equal(session.billing_address_collection,'required');
  assert.equal(session.adaptive_pricing.enabled,false);
  const hosted={...session,livemode:false,url:'https://checkout.stripe.com/c/pay/cs_1'};
  assert.ok(validCheckout(hosted,f.state(),'test'));
  for(const delta of [{automatic_tax:{enabled:false}},{currency:'usd'},{livemode:true},
    {customer:'cus_other'},{amount_subtotal:1},{amount_total:plans[plan].cost+1}]){
    assert.ok(!validCheckout({...hosted,...delta},f.state(),'test'));
  }
  session.automatic_tax.enabled=false;
  await f.post('/membership/buy?plan='+plan,{email:owner});
  assert.equal((await f.post(urlFrom(f.latest()),{action:'resume'})).status,400);
});
