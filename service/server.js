'use strict';
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const express=require('express');
const nodemailer=require('nodemailer');
const Stripe=require('stripe');
const {createApp,valid}=require('./app');
const {open,today}=require('./store');
const {validatePrices}=require('./billing');
const site=require('../content/site');
const {support}=require('../content/subscription');
const gate=require('../src/billing');

function config(env,stage) {
  const checkout=gate(site,{...env,NOMOSIO_STAGE:stage});
  if(!checkout)throw Error('Subscriptions are closed');
  function need(key,re) {
    const v=env[key];
    if(!v||!re.test(v))throw Error('Invalid setting '+key);
    return v;
  }
  const test=checkout.test, mode=env.NOMOSIO_MODE;
  const port=Number(env.PORT||4300);
  const allow=(env.QA_RECIPIENTS||'').toLowerCase().split(',').map(x=>x.trim());
  if(test&&(!allow.every(valid)||allow.length>4))throw Error('QA recipients required');
  const key=need('STRIPE_SECRET_KEY',test?/^[sr]k_test_/:/^[sr]k_live_/);
  const secret=need('STRIPE_WEBHOOK_SECRET',/^whsec_/);
  const portal=need('STRIPE_PORTAL_CONFIGURATION',/^bpc_/);
  const prices={month:need('PRICE_MONTH',/^price_/),year:need('PRICE_YEAR',/^price_/)};
  const base=test?'http://127.0.0.1:'+port:'https://nomosio.gr';
  const digests=site.DIGESTS_APPROVED===true&&env.NOMOSIO_DIGESTS==='approved';
  if(!test&&!digests)throw Error('Fulfilment is closed');
  const state=need('NOMOSIO_STATE',/^\//);
  if(path.resolve(state).startsWith(path.resolve(__dirname,'..')+path.sep))throw Error('Keep state outside the project');
  return {mode,base,port,key,secret,portal,prices,digests,state,allow,operator:test?allow[0]:support,
    proxy:!test,password:need('SMTP_PASSWORD',/\S/)};
}
function stageSite(stage,env){
  const root=path.resolve(__dirname,'..');
  execFileSync(process.execPath,['build.js'],{cwd:root,env:{
    NOMOSIO_MODE:env.NOMOSIO_MODE,NOMOSIO_QA:env.NOMOSIO_QA,NOMOSIO_SALES:env.NOMOSIO_SALES,
    NOMOSIO_STAGE:stage,GITHUB_ACTIONS:env.GITHUB_ACTIONS
  }});
  return path.join(stage,'public');
}
async function start(){
  process.umask(0o077);
  const stage=fs.mkdtempSync(path.join(os.tmpdir(),'nomosio-'));
  process.on('exit',()=>fs.rmSync(stage,{recursive:true,force:true}));
  const cfg=config(process.env,stage);
  const stripe=new Stripe(cfg.key);
  await validatePrices(stripe,cfg);
  const portal=await stripe.billingPortal.configurations.retrieve(cfg.portal);
  if(!portal.active||portal.livemode!==(cfg.mode==='live')||!portal.features.subscription_cancel.enabled||
    portal.features.subscription_cancel.mode!=='at_period_end'||portal.features.subscription_update.enabled||
    portal.features.customer_update.enabled)throw Error('Check Nomosio portal configuration');
  const smtp=nodemailer.createTransport({host:'smtp.hostinger.com',port:465,secure:true,
    auth:{user:support,pass:cfg.password},disableFileAccess:true,disableUrlAccess:true});
  await smtp.verify();
  fs.mkdirSync(cfg.state,{recursive:true,mode:0o700});
  const store=open(path.join(cfg.state,cfg.mode+'.sqlite'),cfg);
  if(process.argv[2]==='edition'){
    if(process.argv[3]!==today())throw Error('Check editorial date');
    const count=store.queueEdition(today(),process.argv.slice(4));
    console.log('Queued',count);
    store.db.close();
    return;
  }
  const app=createApp(cfg,store,stripe);
  const publicDir=stageSite(stage,process.env);
  app.use(express.static(publicDir,{dotfiles:'deny'}));
  const send=async message=>{
    const result=await smtp.sendMail({from:{name:'Νομόσιο | Trade Vessel',address:support},...message});
    if(!result.accepted?.length)throw Error('SMTP did not accept message');
  };
  // Only process previously queued transactions. No content generation or daily trigger.
  const worker=setInterval(()=>store.deliver(send).catch(()=>console.error('Delivery worker failed')),5000);
  const server=app.listen(cfg.port,'127.0.0.1',()=>console.log('Nomosio',cfg.mode,cfg.base));
  function close(){clearInterval(worker);server.close()}
  process.once('SIGINT',close);
  process.once('SIGTERM',close);
}
if(require.main===module)start().catch(e=>{
  console.error('Membership startup stopped',e.name==='Error'&&/^(Invalid setting|Subscriptions are closed|QA recipients)/.test(e.message)?e.message:e.type||e.name);
  process.exitCode=1;
});
module.exports={config,stageSite};
