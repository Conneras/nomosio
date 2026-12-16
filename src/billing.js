/* Μόνο δημόσια στοιχεία της έκδοσης. Κανένα κλειδί Stripe στον browser. */
const {plans}=require('../content/profiles');
const payment=/^https:\/\/buy\.stripe\.com\/[a-zA-Z0-9]{12,100}$/;
const portal=/^https:\/\/billing\.stripe\.com\/p\/login\/[a-zA-Z0-9]{12,100}$/;
function billing(site,env=process.env){
 if(!site.SALES_APPROVED)return null;
 if(env.GITHUB_WORKFLOW_REF?.includes('/.github/workflows/pages.yml@')||env.GITHUB_PAGES==='true')throw Error('Το GitHub Pages σερβίρει μόνο την ενημερωτική έκδοση.');
 const config=JSON.parse(env.NOMOSIO_CHECKOUT||'{}');
 if(!payment.test(config.year)||!payment.test(config.month)||config.year===config.month||
    !portal.test(config.portal)||config.mode!=='live'||
    !['year','month'].every(k=>config[k+'Cents']===plans[k].cost)||
    ![site.ADDRESS,site.PHONE,site.GEMI,site.WITHDRAW_URL,site.TERMS_URL,site.PRIVACY_URL].every(x=>typeof x==='string'&&x.trim())||
    ![site.WITHDRAW_URL,site.TERMS_URL,site.PRIVACY_URL].every(x=>/^https:\/\/(?:[a-z0-9-]+\.)?nomosio\.gr\/[a-zA-Z0-9_/-]+$/.test(x))||
    site.FULFILLMENT_TESTED!==true)throw Error('Ελλιπής ρύθμιση Stripe, πωλητή ή ενεργοποίησης συνδρομών.');
 return {year:config.year,month:config.month,portal:config.portal};
}
module.exports=billing;
