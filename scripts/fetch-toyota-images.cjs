const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname,'..');
const selections = [['corolla',2004],['corolla',2010],['corolla',2015],['camry',2012],['camry',2018],['rav4',2004],['rav4',2010],['rav4',2015],['rav4',2020],['yaris',2006],['yaris',2015],['highlander',2012],['corolla',2008],['corolla',2018],['camry',2010],['rav4',2008],['yaris',2008],['highlander',2015],['hilux',2020],['landcruiser',2015]];
const nextSelections = [['avensis',2012],['avensis',2015],['auris',2010],['auris',2015],['fortuner',2016],['fortuner',2020],['hiace',2020],['hilux',2015],['hilux',2022],['landcruiser',2010],['landcruiser',2020],['land-cruiser-prado',2015],['prado',2018],['4runner',2010],['4runner',2020],['corolla',2002],['corolla',2012],['camry',2005],['camry',2015],['rav4',2002],['rav4',2018],['yaris',2005],['yaris',2018],['highlander',2008],['highlander',2020],['avensis',2006],['hiace',2010],['fortuner',2012],['hilux',2018],['landcruiser',2008]];
const next = process.argv.includes('--next');
nextSelections.push(['corolla',2020],['camry',2020],['rav4',2012],['yaris',2020],['highlander',2018],['hilux',2024],['avensis',2010],['auris',2012]);
(async()=>{
 const report=next && fs.existsSync(path.join(root,'catalog/toyota-image-acquisition-batch-02.json')) ? JSON.parse(fs.readFileSync(path.join(root,'catalog/toyota-image-acquisition-batch-02.json'),'utf8')) : [];
 for(const [model,year] of next ? nextSelections : selections){
  if(report.filter(x=>x.status==='downloaded-source').length===20) break;
  if(report.some(x=>x.model===model && x.year===year)) continue;
  const page=`https://carimage.dev/cars/toyota/${model}/${year}`;
  try {
   const response=await fetch(page,{signal:AbortSignal.timeout(25000)});
   if(!response.ok) throw Error(`page ${response.status}`);
   const html=await response.text();
   const urls=[...new Set(html.match(/https:\/\/carimage\.dev\/images\/previews\/[^"\s<>\\]+/g)||[])];
   const url=urls.find(u=>u.includes('/front-3-4-600.webp'));
   if(!url) throw Error('No public front-three-quarter image');
   const image=await fetch(url,{signal:AbortSignal.timeout(25000)});
   if(!image.ok || !image.headers.get('content-type')?.includes('image/')) throw Error(`image ${image.status}`);
   const dir=path.join(root,'mobile/assets/images/cars/toyota',model);
   fs.mkdirSync(dir,{recursive:true});
   const file=path.join(dir,`toyota--${model}--${year}--source.webp`);
   fs.writeFileSync(file,Buffer.from(await image.arrayBuffer()));
   report.push({model,year,page,url,file:path.relative(root,file),status:'downloaded-source'});
   console.log(`${model} ${year}: downloaded`);
  }catch(e){report.push({model,year,page,status:'missing',reason:e.message});console.log(`${model} ${year}: ${e.message}`);}
 }
 fs.writeFileSync(path.join(root,next?'catalog/toyota-image-acquisition-batch-02.json':'catalog/toyota-image-acquisition.json'),JSON.stringify(report,null,2)+'\n');
})();
