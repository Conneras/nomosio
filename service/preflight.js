'use strict';
// A separate, read-only Stripe check. No app, database, checkout, email or scheduled jobs.
const Stripe=require('stripe');
const {validatePrices}=require('./billing');
const events=[
  'checkout.session.completed','checkout.session.expired','checkout.session.async_payment_succeeded',
  'checkout.session.async_payment_failed','invoice.paid','invoice.payment_failed','invoice.voided',
  'invoice.marked_uncollectible','customer.subscription.updated','customer.subscription.deleted',
  'customer.subscription.paused','customer.subscription.resumed','charge.refunded'
];
function providerConfig(env,mode){
  if(!['live','test'].includes(mode))throw Error('Choose a Stripe environment');
  const required=(key,pattern)=>{
    const value=env[key];
    if(!value||!pattern.test(value))throw Error('Invalid setting '+key);
    return value;
  };
  const live=mode==='live';
  return {mode,
    key:required('STRIPE_SECRET_KEY',live?/^[sr]k_live_/:/^[sr]k_test_/),
    account:required('STRIPE_ACCOUNT_ID',/^acct_[A-Za-z0-9]+$/),
    portal:required('STRIPE_PORTAL_CONFIGURATION',/^bpc_/),
    endpoint:live?required('STRIPE_WEBHOOK_ID',/^we_/):null,
    prices:{month:required('PRICE_MONTH',/^price_/),year:required('PRICE_YEAR',/^price_/)},
    vat:required('NOMOSIO_VAT',/^stripe$/)
  };
}
async function checkProvider(stripe,cfg){
  const live=cfg.mode==='live';
  const account=await stripe.accounts.retrieve(null);
  if(account.id!==cfg.account)throw Error('Wrong Stripe account');
  if(!account.charges_enabled||!account.payouts_enabled||account.capabilities?.card_payments!=='active')
    throw Error('Merchant payments or payouts unavailable');
  await validatePrices(stripe,cfg);
  const portal=await stripe.billingPortal.configurations.retrieve(cfg.portal);
  const f=portal.features;
  if(!portal.active||portal.livemode!==live||!f.subscription_cancel?.enabled||
    f.subscription_cancel.mode!=='at_period_end'||f.subscription_update?.enabled||
    f.customer_update?.enabled||!f.payment_method_update?.enabled)
    throw Error('Check Nomosio portal configuration');
  if(cfg.vat!=='stripe')throw Error('Stripe Tax is required');
  const settings=await stripe.tax.settings.retrieve();
  if(settings.livemode!==live||settings.status!=='active')throw Error('Stripe Tax setup incomplete');
  const registrations=await stripe.tax.registrations.list({status:'active',limit:100});
  if(!registrations.data.some(r=>r.country==='GR'&&r.livemode===live))
    throw Error('Confirm Greek Stripe Tax registration');
  if(live){
    const handler=await stripe.webhookEndpoints.retrieve(cfg.endpoint);
    if(!handler.livemode||handler.status!=='enabled'||handler.api_version!==Stripe.API_VERSION||
       handler.url!=='https://nomosio.gr/membership/webhook'||
       events.some(e=>!handler.enabled_events.includes(e)&&!handler.enabled_events.includes('*')))
      throw Error('Check live webhook URL, status, events and API version');
  }
}
if(require.main===module){
  (async()=>{
    const cfg=providerConfig(process.env,process.argv[2]);
    await checkProvider(new Stripe(cfg.key),cfg);
    console.log('Stripe configuration checked in',cfg.mode,'mode. No transactions or deliveries attempted.');
  })().catch(e=>{
    console.error('Stripe check failed',e.type||e.message);
    process.exitCode=1;
  });
}
module.exports={events,providerConfig,checkProvider};
