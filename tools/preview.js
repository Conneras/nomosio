/* Φορητό αντίγραφο με σχετικούς συνδέσμους. Δεν αλλάζει το public. */
const fs=require('node:fs'),path=require('node:path');
const src=path.resolve(__dirname,'../public'),dst=path.resolve(__dirname,'../../topika');
const slash=s=>s.split(path.sep).join('/');
for(const filename of fs.readdirSync(src,{recursive:true})){
 const from=path.join(src,filename),target=path.join(dst,filename);
 if(!fs.statSync(from).isFile())continue;
 fs.mkdirSync(path.dirname(target),{recursive:true});
 if(filename.endsWith('.html')){
  const link=(_,attr,addr)=>{
    const [url,hash]=addr.split('#'),name=url.split('?')[0];
    const dest=path.join(dst,name,name.includes('.')?'':'index.html');
    return attr+'="'+slash(path.relative(path.dirname(target),dest))+(hash?'#'+hash:'')+'"';
  };
  fs.writeFileSync(target,fs.readFileSync(from,'utf8').replace(/\b(href|src)="(\/[^"]*)"/g,link));
 }else if(filename.endsWith('.css'))fs.writeFileSync(target,fs.readFileSync(from,'utf8').replaceAll('url(/assets/','url(./'));
 else fs.copyFileSync(from,target);
}
