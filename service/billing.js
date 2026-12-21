'use strict';
const {plans}=require('../content/profiles');
const {support}=require('../content/subscription');
const {now}=require('./store');
const {welcome}=require('./mail');
const id=x=>typeof x==='string'?x:x?.id;
const invoiceSub=i=>id(i.parent?.subscription_details?.subscription);
async function validatePrices(stripe,cfg) {
  let taxCode;
  for(const [name,plan] of Object.entries(plans)){
    const p=await stripe.prices.retrieve(cfg.prices[name],{expand:['product']});
    if(!p.active||!p.product?.active||p.product.metadata?.app!=='nomosio'||
      p.livemode!==(cfg.mode==='live')||p.currency!=='eur'||p.unit_amount!==plan.cost||
      p.recurring?.interval!==plan.interval||p.recurring.interval_count!==1||
      p.recurring.usage_type!=='licensed'||p.transform_quantity||p.tax_behavior!=='inclusive'||
      !id(p.product.tax_code)||taxCode&&taxCode!==id(p.product.tax_code))
      throw Error('Invalid Nomosio price '+name);
    taxCode=id(p.product.tax_code);
  }
}
// The initial checkout and a resumed checkout must carry the same gross price.
function validCheckout(session,o,mode){
  const gross=plans[o.plan].cost;
  return session.livemode===(mode==='live')&&session.mode==='subscription'&&
    session.client_reference_id===o.id&&session.customer===o.customer&&
    session.automatic_tax?.enabled===true&&session.currency==='eur'&&
    (session.amount_subtotal==null||session.amount_subtotal===gross)&&
    (session.amount_total==null||session.amount_total===gross)&&
    session.url?.startsWith('https://checkout.stripe.com/');
}
function billing(cfg,store,stripe){
  const {run,get,atomic,order,token,enqueue}=store;
  async function checkout(o){
    const metadata={app:'nomosio',order:o.id,plan:o.plan};
    const customer=await stripe.customers.create({email:o.email,metadata},{idempotencyKey:'nomosio-owner-'+o.id});
    run('UPDATE orders SET customer=? WHERE id=?',customer.id,o.id);
    const s=await stripe.checkout.sessions.create({
      mode:'subscription',locale:'el',adaptive_pricing:{enabled:false},
      automatic_tax:{enabled:true},billing_address_collection:'required',customer_update:{address:'auto'},
      line_items:[{price:o.price,quantity:1}],
      integration_identifier:'nomosio_email_qmxrvpda',
      customer:customer.id,client_reference_id:o.id,metadata,subscription_data:{metadata},
      expires_at:o.created+3300,success_url:cfg.base+'/membership/thanks',
      cancel_url:cfg.base+'/syndromi/'
    },{idempotencyKey:'nomosio-'+o.id});
    if(!validCheckout(s,{...o,customer:customer.id},cfg.mode))
      throw Error('Wrong Stripe session');
    run('UPDATE orders SET checkout=? WHERE id=?',s.id,o.id);
    return s.url;
  }
  function stop(o,state) {
    run('UPDATE orders SET state=? WHERE id=?',state,o.id);
    run("DELETE FROM tokens WHERE ref=? AND purpose IN ('invite','guest')",o.id);
  }
  function receipt(o,until) {
    const invite=o.plan==='year'?token('invite',o.id,'',until):null;
    const body=welcome({plan:o.plan,end:until,invite,base:cfg.base})+
      '\n\nΑριθμός συνδρομής • '+o.id+'\nΑποδοχή όρων και αίτημα άμεσης έναρξης • '+
      new Date(o.consent*1000).toISOString();
    enqueue('welcome:'+o.id,o.email,'Νομόσιο • Επιβεβαίωση συνδρομής',body,{attachment:o.terms});
  }
  async function refund(charge){
    if(!charge.refunded||!id(charge.payment_intent))return;
    if(!get('SELECT id FROM orders WHERE customer=?',id(charge.customer)??''))return;
    const list=await stripe.invoicePayments.list({payment:{type:'payment_intent',payment_intent:id(charge.payment_intent)}});
    if(!list.data.length)throw Error('Missing invoice for refund');
    atomic(()=>{
      for(const row of list.data){
        const invoice=id(row.invoice);
        run('INSERT OR IGNORE INTO refunds VALUES (?)',invoice);
        const o=get('SELECT * FROM orders WHERE invoice=?',invoice);
        if(o)stop(o,'refunded');
      }
    });
  }
  async function apply(event) {
    const live=cfg.mode==='live';
    if(event.livemode!==live||get('SELECT id FROM events WHERE id=?',event.id))return;
    const obj=event.data.object, type=event.type;
    const initial=['checkout.session.completed','checkout.session.async_payment_succeeded'].includes(type);
    const change=['customer.subscription.created','customer.subscription.updated','customer.subscription.deleted','customer.subscription.paused','customer.subscription.resumed'].includes(type);
    const invoice=['invoice.paid','invoice.payment_failed','invoice.voided','invoice.marked_uncollectible'].includes(type);
    if(type==='checkout.session.expired'){
      run("UPDATE orders SET state='abandoned' WHERE checkout=? AND state='pending'",obj.id);
      return;
    }
    if(type==='charge.refunded')return refund(obj);
    if(type==='checkout.session.async_payment_failed'){
      const pending=get("SELECT * FROM orders WHERE state='pending' AND checkout=?",obj.id);
      if(!pending||pending.customer!==id(obj.customer)||obj.metadata?.order!==pending.id)return;
      // Do not invite a second purchase while Stripe could still retry the first one.
      enqueue('unpaid:'+pending.id,pending.email,'Νομόσιο • Η πληρωμή δεν ολοκληρώθηκε',
        'Η συνδρομή δεν ενεργοποιήθηκε. Γράψε στο '+support+' με τον αριθμό '+pending.id+
        ' πριν προσπαθήσεις ξανά.');
      return;
    }
    if(!initial&&!change&&!invoice)return;
    const sub=initial?id(obj.subscription):invoice?invoiceSub(obj):obj.id;
    if(!sub)return;
    const o=initial?order(obj.client_reference_id||''):get('SELECT * FROM orders WHERE sub=?',sub);
    // Events can arrive out of order. An invoice alone never grants access.
    if(!o&&type==='invoice.paid'&&id(obj.customer)){
      const pending=get("SELECT * FROM orders WHERE state='pending' AND customer=?",id(obj.customer));
      if(!pending?.checkout)return;
      const session=await stripe.checkout.sessions.retrieve(pending.checkout);
      if(session.livemode===live&&session.status==='complete'&&session.payment_status==='paid'&&
        id(session.subscription)===sub&&id(session.invoice)===obj.id&&session.id===pending.checkout)
        return apply({...event,type:'checkout.session.completed',data:{object:session}});
      return;
    }
    if(!o||['canceled','refunded'].includes(o.state))return;
    if(initial&&(o.sub||o.checkout!==obj.id||o.customer!==id(obj.customer)||obj.mode!=='subscription'||obj.payment_status!=='paid'||
      obj.metadata?.app!=='nomosio'||obj.metadata.order!==o.id||obj.currency!=='eur'||
      obj.amount_total!==plans[o.plan].cost||obj.customer_details?.email?.toLowerCase()!==o.email))return;
    if(change&&type==='customer.subscription.deleted')return atomic(()=>stop(o,'canceled'));
    // Retrieve the current state. Delayed events cannot restore an older paid period.
    const s=await stripe.subscriptions.retrieve(sub,{expand:['latest_invoice','customer']});
    const item=s.items.data[0], bill=s.latest_invoice;
    if(s.id!==sub||s.livemode!==live||!s.customer?.id||s.customer.id!==(initial?id(obj.customer):o.customer))return;
    const valid=s.metadata?.app==='nomosio'&&s.metadata.order===o.id&&s.metadata.plan===o.plan&&
      s.items.data.length===1&&item.quantity===1&&id(item.price)===o.price&&s.currency==='eur'&&
      bill?.id&&bill.status==='paid'&&bill.currency==='eur'&&bill.amount_paid===plans[o.plan].cost&&
      invoiceSub(bill)===s.id&&id(bill.customer)===s.customer.id&&
      s.status==='active'&&item.current_period_end>now();
    if(initial&&(!bill?.id||s.status==='incomplete'||['open','draft'].includes(bill.status)))
      throw Error('Stripe payment is still settling');
    if(initial&&(!valid||s.customer.email?.toLowerCase()!==o.email||id(obj.invoice)!==bill.id))return;
    atomic(()=>{
      if(!run('INSERT OR IGNORE INTO events VALUES (?)',event.id).changes)return;
      if(s.status==='canceled')return stop(o,'canceled');
      if(bill?.id&&get('SELECT invoice FROM refunds WHERE invoice=?',bill.id))return stop(o,'refunded');
      if(order(o.id).state==='withdrawal')return;
      if(!valid){
        run("UPDATE orders SET state='paused' WHERE id=?",o.id);
        if(type==='invoice.payment_failed')enqueue('failed:'+obj.id,o.email,'Νομόσιο • Πρόβλημα ανανέωσης',
          'Η ανανέωση δεν επιβεβαιώθηκε. Έλεγξε τη συνδρομή σου στο '+cfg.base+'/membership/manage ή γράψε στο '+support+'.');
        return;
      }
      const until=Math.min(item.current_period_end,s.cancel_at||Infinity);
      run("UPDATE orders SET sub=?,customer=?,until=?,invoice=?,state='active' WHERE id=?",sub,s.customer.id,until,bill.id,o.id);
      if(initial)receipt(o,until);
      else if(until>o.until)run("UPDATE tokens SET expiry=? WHERE ref=? AND purpose='invite'",until,o.id);
    });
  }
  let pending=Promise.resolve();
  function processEvent(e) {
    // One writer, including asynchronous reads from Stripe.
    const result=pending.then(()=>apply(e));
    pending=result.catch(()=>{});
    return result;
  }
  return {checkout,processEvent};
}
module.exports={billing,validatePrices,validCheckout};
