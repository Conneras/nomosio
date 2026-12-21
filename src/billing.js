// Μόνο η ιδιωτική δοκιμή ή η εγκεκριμένη εμπορική έκδοση δείχνει κουμπιά.
function billing(site,env=process.env){
 const mode=env.NOMOSIO_MODE;
 if(!mode||mode==='off')return null;
 if(!['test','live'].includes(mode)||env.GITHUB_ACTIONS==='true'||env.GITHUB_PAGES==='true'||env.GITHUB_WORKFLOW_REF)
   throw Error('Η εμπορική έκδοση δεν εκτελείται στο GitHub Pages.');
 if(mode==='test'&&(!env.NOMOSIO_STAGE||env.NOMOSIO_QA!=='private'))throw Error('Απαιτείται ιδιωτικό περιβάλλον δοκιμής.');
 if(mode==='live' && !(site.SALES_APPROVED===true&&site.FULFILLMENT_TESTED===true&&site.LEGAL_APPROVED===true&&env.NOMOSIO_SALES==='approved'&&
   [site.ADDRESS,site.PHONE,site.GEMI].every(x=>x?.trim())&&/^\+30\d{10}$/.test(site.PHONE.replace(/\s/g,''))))
   throw Error('Οι πληρωμές παραμένουν κλειστές.');
 return {test:mode==='test',month:'/membership/buy?plan=month',year:'/membership/buy?plan=year',portal:'/membership/manage'};
}
module.exports=billing;
