'use strict';
const express=require('express');
const {rateLimit}=require('express-rate-limit');
const {random,now}=require('./store');
const {billing,validCheckout}=require('./billing');
const {welcome}=require('./mail');
const {plans}=require('../content/profiles');
const policy=require('../content/subscription');
const site=require('../content/site');
const escape=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const valid=x=>typeof x==='string'&&x.length<=254&&/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(x);
const emailField='<label>Email<input type="email" name="email" required autocomplete="email" maxlength="254"></label>';
const privacy='<a href="/aporrito/#subscription">Πώς χρησιμοποιούμε τα στοιχεία σου</a>';
const form=(fields,label,value='yes')=>'<form method="post">'+fields+'<button name="action" value="'+value+'">'+label+'</button></form>';
function page(res,title,body=''){
  return res.type('html').send(`<!doctype html><html lang="el"><meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(title)} | Νομόσιο</title>
  <link rel="stylesheet" href="/assets/app.css"><style>
  main{max-width:38rem;margin:6vh auto;padding:0 20px;overflow-wrap:anywhere}
  h1{font-size:clamp(1.6rem,6vw,2.4rem);line-height:1.16;margin:1.4rem 0}
  main p,form,label,details{display:block;margin:1.1rem 0;line-height:1.55}
  input:not([type=checkbox]){width:100%;display:block;padding:.7rem;border:1px solid #878ca4;font:inherit;border-radius:10px}
  button{font:inherit;font-weight:600;background:#1d3fb0;color:white;border:0;border-radius:12px;padding:13px 20px;cursor:pointer}
  summary{cursor:pointer;color:#1d3fb0}a{color:#1d3fb0;text-decoration:underline}</style>
  <main><a href="/">Νομόσιο</a>${res.locals.test?'<p><mark>Δοκιμή • Χωρίς πραγματική χρέωση</mark></p>':''}
  <h1>${escape(title)}</h1>${body}<p><a href="/syndromi/">Συνδρομές</a> · <a href="mailto:${policy.support}">Βοήθεια</a></p></main></html>`);
}
const invalid=res=>page(res.status(400),'Ο σύνδεσμος ή τα στοιχεία δεν ισχύουν.','<p>Ζήτησε νέο σύνδεσμο ή επικοινώνησε μαζί μας.</p>');
const sent=res=>page(res,'Έλεγξε το email σου','<p>Αν τα στοιχεία αντιστοιχούν σε διαθέσιμη θέση ή συνδρομή, θα λάβεις σύνδεσμο για 20 λεπτά. Έλεγξε και τα ανεπιθύμητα.</p>');
function createApp(cfg,store,stripe){
  const app=express(), router=express.Router();
  const {order,token,lookup,atomic,get,run,all,enqueue,active,allowed}=store;
  const {checkout,processEvent}=billing(cfg,store,stripe);
  const management=cfg.base+'/membership/manage';
  const email=req=>String(req.body?.email||'').trim().toLowerCase();
  const consume=t=>run('DELETE FROM tokens WHERE digest=?',t.digest).changes;
  app.disable('x-powered-by');
  if(cfg.proxy)app.set('trust proxy','loopback');
  app.use('/membership',router);
  router.use((req,res,next)=>{
    res.set({'Cache-Control':'no-store','Referrer-Policy':'strict-origin','X-Robots-Tag':'noindex, nofollow',
      'Content-Security-Policy':"default-src 'none'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self' https://checkout.stripe.com https://billing.stripe.com"});
    res.locals.test=cfg.mode==='test';
    next();
  });
  router.post('/webhook',express.raw({type:'application/json',limit:'512kb'}),async(req,res)=>{
    let e;
    try{e=stripe.webhooks.constructEvent(req.body,req.get('stripe-signature'),cfg.secret)}
    catch{return res.sendStatus(400)}
    await processEvent(e);
    res.sendStatus(200);
  });
  router.use(express.urlencoded({extended:false,limit:'4kb',parameterLimit:10}));
  router.use((req,res,next)=>{
    if(req.method==='POST'&&(req.get('origin')!==cfg.base||!req.is('application/x-www-form-urlencoded')))return res.sendStatus(403);
    next();
  });
  router.post(/.*/,rateLimit({windowMs:15*60000,limit:18,standardHeaders:'draft-8',legacyHeaders:false}));
  function notify(purpose,ref,to,description){
    const href=token(purpose,ref,to);
    enqueue(random(),to,'Νομόσιο • Επιβεβαίωση email',description+'\n\n'+href+
      '\n\nΟ σύνδεσμος ισχύει για 20 λεπτά. Αν δεν ζήτησες εσύ το email, αγνόησέ το.\n\nΝομόσιο | Trade Vessel ΙΚΕ',{expires:now()+1200});
  }
  function maySend(to){
    return valid(to)&&store.maySend(to);
  }
  function manage(to){
    for(const o of all("SELECT * FROM orders WHERE (email=? OR guest=?) AND sub IS NOT NULL AND state NOT IN ('canceled','refunded')",to,to)){
      notify('manage',o.id,to,'Άνοιξε τη διαχείριση της συνδρομής σου στο Νομόσιο.');
    }
  }
  function owner(to){
    return get("SELECT * FROM orders WHERE email=? AND state IN ('pending','active','paused','withdrawal')",to);
  }
  function consent(plan){
    return '<p>'+escape(policy.cadence)+'</p><p>Αυτόματη ανανέωση με το ίδιο ποσό, με ΦΠΑ. Ακύρωση πριν από την ανανέωση μέσω της διαχείρισης συνδρομής.</p>'+
      '<details><summary>Διάβασε τους όρους συνδρομής</summary><p>'+escape(policy.terms(site)).replaceAll('\n','<br>')+'</p></details>'+privacy+
      form('<label><input type="checkbox" name="agree" required> Δέχομαι τους όρους και ζητώ άμεση έναρξη με την πληρωμή. Διατηρώ το δικαίωμα υπαναχώρησης εντός 14 ημερών.</label>',
        'Συνέχεια στη Stripe • '+plans[plan].label,'checkout');
  }
  router.get('/buy',(req,res)=>{
    if(!['month','year'].includes(req.query.plan))return invalid(res);
    page(res,plans[req.query.plan].label,form(emailField,'Επιβεβαίωση email')+privacy);
  });
  router.post('/buy',(req,res)=>{
    const to=email(req), plan=req.query.plan;
    if(!['month','year'].includes(plan)||!valid(to))return invalid(res);
    if(maySend(to))atomic(()=>{
      const previous=owner(to);
      if(previous?.state==='pending'&&previous.checkout)
        notify('resume',previous.id,to,'Συνέχισε τη συνδρομή που ξεκίνησες με '+plans[previous.plan].label+'.');
      else if(previous)manage(to);
      else notify('buy',plan,to,'Επιβεβαίωσε το email σου για να συνεχίσεις με '+plans[plan].label+'. Δεν έχεις χρεωθεί.');
    });
    sent(res);
  });
  router.get('/thanks',(_,res)=>page(res,'Έλεγχος πληρωμής','<p>Θα στείλουμε επιβεβαίωση όταν ολοκληρωθεί ο έλεγχος από τη Stripe.</p>'));
  router.get('/manage',(_,res)=>page(res,'Διαχείριση συνδρομής',form(emailField,'Στείλε μου σύνδεσμο')+privacy));
  router.post('/manage',(req,res)=>{
    const to=email(req);
    if(maySend(to))atomic(()=>manage(to));
    sent(res);
  });
  router.get('/link/:value',(req,res)=>{
    const t=lookup(req.params.value);
    if(!t)return invalid(res);
    if(t.purpose==='buy')return page(res,plans[t.ref].label,consent(t.ref));
    const o=order(t.ref);
    if(t.purpose==='resume'&&o?.state==='pending'&&o.email===t.email)
      return page(res,plans[o.plan].label,form('','Συνέχεια της ίδιας παραγγελίας','resume'));
    if(t.purpose==='manage'&&o&&[o.email,o.guest].includes(t.email)){
      const buyer=o.email===t.email, mute=buyer?o.muted:o.guestMuted;
      return page(res,'Διαχείριση συνδρομής',
        '<p>'+(active(o)?'Ενεργή θέση έως '+new Date(o.until*1000).toLocaleDateString('el-GR',{timeZone:'Europe/Athens'}):'Η θέση δεν είναι ενεργή.')+'</p>'+
        (buyer?form('','Πληρωμές και διακοπή ανανέωσης','portal')+'<a href="/membership/withdraw">Πατήστε εδώ για υπαναχώρηση</a>':'')+
        form('<p>Η παύση των email δεν σταματά τη χρέωση.</p>',mute?'Συνέχιση email':'Παύση email',mute?'resume':'mute'));
    }
    if(!active(o)||o.plan!=='year'||o.guest)return invalid(res);
    if(t.purpose==='invite')return page(res,'Δεύτερη θέση • χωρίς χρέωση',form(emailField,'Στείλε μου επιβεβαίωση')+privacy);
    if(t.purpose==='guest')return page(res,'Επιβεβαίωσε τη θέση σου',privacy+form('<p>'+escape(policy.cadence)+' Η θέση λήγει μαζί με τη συνδρομή του αγοραστή.</p>','Θέλω να λαμβάνω ενημερώσεις'));
    invalid(res);
  });
  router.post('/link/:value',async(req,res)=>{
    const t=lookup(req.params.value);
    if(!t)return invalid(res);
    const action=req.body.action;
    if(t.purpose==='buy'){
      if(action!=='checkout'||req.body.agree!=='on'||owner(t.email))return invalid(res);
      const ref=random();
      atomic(()=>{
        consume(t);
        run(`INSERT INTO orders(id,email,plan,price,consent,terms,created) VALUES(?,?,?,?,?,?,?)`,
          ref,t.email,t.ref,cfg.prices[t.ref],now(),policy.terms(site),now());
      });
      return res.redirect(303,await checkout(order(ref)));
    }
    const o=order(t.ref);
    if(!o)return invalid(res);
    if(t.purpose==='resume'&&o.state==='pending'&&t.email===o.email&&action==='resume'){
      if(!consume(t))return invalid(res);
      const session=await stripe.checkout.sessions.retrieve(o.checkout);
      if(session.id!==o.checkout||session.customer!==o.customer||session.client_reference_id!==o.id||
        session.livemode!==(cfg.mode==='live'))return invalid(res);
      if(session.status==='expired'){
        run("UPDATE orders SET state='abandoned' WHERE id=? AND state='pending'",o.id);
        return page(res,'Η παραγγελία έληξε','<p>Επίλεξε ξανά συνδρομή.</p>');
      }
      if(session.status==='open'){
        if(!validCheckout(session,o,cfg.mode))return invalid(res);
        return res.redirect(303,session.url);
      }
      return res.redirect(303,'/membership/thanks');
    }
    if(t.purpose==='manage'){
      const buyer=o.email===t.email;
      if(!buyer&&o.guest!==t.email)return invalid(res);
      if(action==='portal'&&buyer&&o.customer){
        if(!consume(t))return invalid(res);
        const session=await stripe.billingPortal.sessions.create({customer:o.customer,return_url:management,configuration:cfg.portal,locale:'el'});
        if(session.livemode!==(cfg.mode==='live')||session.customer!==o.customer||
          session.configuration!==cfg.portal||!session.url?.startsWith('https://billing.stripe.com/'))throw Error('Invalid portal');
        return res.redirect(303,session.url);
      }
      if(!['resume','mute'].includes(action))return invalid(res);
      atomic(()=>{
        consume(t);
        run('UPDATE orders SET '+(buyer?'muted':'guestMuted')+'=? WHERE id=?',Number(action==='mute'),o.id);
      });
      return page(res,'Η επιλογή σου αποθηκεύτηκε','<p>Η χρέωση δεν άλλαξε.</p>');
    }
    if(!active(o)||o.plan!=='year'||o.guest)return invalid(res);
    if(t.purpose==='invite'){
      const to=email(req);
      if(to!==o.email&&maySend(to))atomic(()=>notify('guest',o.id,to,'Έχεις πρόσκληση για τη δεύτερη θέση στο Νομόσιο, χωρίς χρέωση.'));
      return sent(res);
    }
    if(t.purpose!=='guest'||t.email===o.email||!allowed(t.email))return invalid(res);
    atomic(()=>{
      run('UPDATE orders SET guest=? WHERE id=? AND guest IS NULL',t.email,o.id);
      run("DELETE FROM tokens WHERE ref=? AND purpose IN ('invite','guest')",o.id);
      enqueue('guest:'+o.id,t.email,'Νομόσιο • Η θέση σου είναι ενεργή',welcome({guest:true,end:o.until,base:cfg.base}),{membership:o.id});
    });
    page(res,'Η δεύτερη θέση ενεργοποιήθηκε');
  });
  router.get('/withdraw',(_,res)=>page(res,'Υπαναχώρηση',
    form('<label>Ονοματεπώνυμο<input name="name" required maxlength="120"></label>'+emailField+
    '<label>Κωδικός συνδρομής από το email επιβεβαίωσης<input name="ref" maxlength="64" required></label>'+
    '<p>Δηλώνω ότι υπαναχωρώ από τη συνδρομή μου στο Νομόσιο.</p>','Επιβεβαίωση υπαναχώρησης')+
    '<p>Χωρίς κωδικό, στείλε τη δήλωση στο '+policy.support+'.</p>'+privacy));
  router.post('/withdraw',(req,res)=>{
    const to=email(req),name=String(req.body.name||'').trim(),ref=String(req.body.ref||'').trim();
    if(!valid(to)||!allowed(to)||!name||name.length>120||!/^[-_a-zA-Z0-9]{1,64}$/.test(ref))return invalid(res);
    const code=random(),received=now();
    const text='Λάβαμε τη δήλωση υπαναχώρησης στις '+new Date(received*1000).toISOString()+
      '.\nΑριθμός αιτήματος • '+code+'\nΣυνδρομή • '+ref+'\nΘα ελέγξουμε τα στοιχεία και θα επικοινωνήσουμε μαζί σου.';
    atomic(()=>{
      run('INSERT INTO requests VALUES(?,?,?,?,?)',code,ref,to,name,received);
      run("UPDATE orders SET state='withdrawal' WHERE id=? AND email=? AND state IN ('active','paused')",ref,to);
      enqueue('withdraw:'+code,to,'Νομόσιο • Παραλαβή δήλωσης υπαναχώρησης',text);
      enqueue('ops:'+code,cfg.operator,'Νομόσιο • Έλεγχος υπαναχώρησης',text+'\nΈλεγξε το αίτημα και τη χρέωση στη Stripe.');
    });
    page(res,'Η δήλωση καταχωρίστηκε','<p>'+escape(text)+'</p>');
  });
  router.use((err,req,res,next)=>{
    console.error('Membership request failed',err.type||err.name);
    page(res.status(503),'Προσωρινό πρόβλημα','<p>Έλεγξε το email σου ή επικοινώνησε μαζί μας πριν επαναλάβεις την πληρωμή.</p>');
  });
  return app;
}
module.exports={createApp,valid};
