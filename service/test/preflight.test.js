'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const http=require('node:http');
const {once}=require('node:events');
const Stripe=require('stripe');
const {events,providerConfig,checkProvider}=require('../preflight');
const {random}=require('../store');

const env={STRIPE_SECRET_KEY:'rk_live_'+random(),STRIPE_ACCOUNT_ID:'acct_Example',
  PRICE_YEAR:'price_annual',PRICE_MONTH:'price_month',NOMOSIO_VAT:'stripe',
  STRIPE_PORTAL_CONFIGURATION:'bpc_service',STRIPE_WEBHOOK_ID:'we_nom'};
function price(amount,interval){
  return {active:true,livemode:true,unit_amount:amount,currency:'eur',tax_behavior:'inclusive',
    product:{active:true,metadata:{app:'nomosio'},tax_code:'test_code'},
    recurring:{interval,interval_count:1,usage_type:'licensed'}};
}
function responses(){
  return {
    '/v1/account':{id:env.STRIPE_ACCOUNT_ID,charges_enabled:true,payouts_enabled:true,capabilities:{card_payments:'active'}},
    '/v1/prices/price_month':price(600,'month'),
    '/v1/prices/price_annual':price(6000,'year'),
    '/v1/billing_portal/configurations/bpc_service':{active:true,livemode:true,features:{
      subscription_cancel:{enabled:true,mode:'at_period_end'},payment_method_update:{enabled:true},
      subscription_update:{enabled:false},customer_update:{enabled:false}}},
    '/v1/tax/settings':{status:'active',livemode:true},
    '/v1/tax/registrations':{object:'list',has_more:false,data:[{country:'GR',livemode:true}]},
    '/v1/webhook_endpoints/we_nom':{livemode:true,status:'enabled',api_version:Stripe.API_VERSION,
      url:'https://nomosio.gr/membership/webhook',enabled_events:events}
  };
}
async function localSDK(t){
  const calls=[],data=responses();
  const server=http.createServer((req,res)=>{
    const path=new URL(req.url,'http://127.0.0.1').pathname;
    calls.push([req.method,path]);
    res.setHeader('content-type','application/json');
    if(!data[path]||req.method!=='GET'){
      res.statusCode=400;return res.end(JSON.stringify({error:{message:'Unexpected request'}}));
    }
    res.end(JSON.stringify(data[path]));
  });
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>server.close());
  const stripe=new Stripe(env.STRIPE_SECRET_KEY,{host:'127.0.0.1',port:server.address().port,protocol:'http',maxNetworkRetries:0});
  return {stripe,calls,data};
}
test('Live readiness check uses only GET through the Stripe SDK on loopback',async t=>{
  const {stripe,calls,data}=await localSDK(t);
  await checkProvider(stripe,providerConfig(env,'live'));
  assert.deepEqual(calls.map(x=>x[1]).sort(),Object.keys(data).sort());
  assert.ok(calls.every(x=>x[0]==='GET'));
});
test('Checks reject wrong mode, missing account, webhook or unconfirmed tax choice',()=>{
  assert.throws(()=>providerConfig(env,'test'));
  assert.throws(()=>providerConfig(env,''));
  assert.throws(()=>providerConfig({...env,NOMOSIO_VAT:'external'},'live'));
  for(const key of ['STRIPE_ACCOUNT_ID','STRIPE_WEBHOOK_ID','PRICE_YEAR','PRICE_MONTH','NOMOSIO_VAT'])
    assert.throws(()=>providerConfig({...env,[key]:''},'live'));
});
test('Incompatible account, old prices, tax state and broken webhook prevent live startup',async t=>{
  const {stripe,calls,data}=await localSDK(t);
  const cfg=providerConfig(env,'live');
  for(const [path,delta] of [
    ['/v1/account',{id:'acct_other'}],['/v1/account',{charges_enabled:false}],
    ['/v1/account',{payouts_enabled:false}],['/v1/account',{capabilities:{}}],
    ['/v1/prices/price_annual',{unit_amount:4900}],['/v1/prices/price_month',{unit_amount:500}],
    ['/v1/prices/price_month',{tax_behavior:'unspecified'}],
    ['/v1/prices/price_annual',{tax_behavior:'exclusive'}],
    ['/v1/prices/price_annual',{product:{active:true,metadata:{app:'nomosio'},tax_code:'other_code'}}],
    ['/v1/billing_portal/configurations/bpc_service',{features:{}}],
    ['/v1/tax/settings',{status:'pending'}],['/v1/tax/registrations',{data:[]}],
    ['/v1/webhook_endpoints/we_nom',{status:'disabled'}],['/v1/webhook_endpoints/we_nom',{livemode:false}],
    ['/v1/webhook_endpoints/we_nom',{api_version:null}],['/v1/webhook_endpoints/we_nom',{enabled_events:['invoice.paid']}],
    ['/v1/webhook_endpoints/we_nom',{url:'https://example.invalid/webhook'}]
  ]){
    const original=data[path];data[path]={...original,...delta};
    await assert.rejects(checkProvider(stripe,cfg),/account|payments|price|portal|Tax|webhook/);
    data[path]=original;
  }
  assert.ok(calls.every(x=>x[0]==='GET'));
});
