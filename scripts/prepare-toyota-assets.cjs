// Run after choosing the shadow processing method. Keeps original downloads intact.
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const acquisitions=JSON.parse(fs.readFileSync(path.join(root,process.argv[2] || 'catalog/toyota-image-acquisition.json'),'utf8'));
const manifest=JSON.parse(fs.readFileSync(path.join(root,'catalog/vehicle-images.json'),'utf8'));
for(const item of acquisitions.filter(x=>x.status==='downloaded-source')) {
 const model=item.model==='landcruiser'?'land-cruiser':item.model;
 const relative=`toyota/${model}/toyota--${model}--${item.year}.png`;
 if(!fs.existsSync(path.join(root,'mobile/assets/images/cars',relative))) throw Error(`Processed image missing: ${relative}`);
 const id=`toyota--${model}--${item.year}`;
 if(manifest.some(x=>x.id===id)) continue;
 manifest.push({id,modelId:`toyota--${model}`,fromYear:item.year,toYear:item.year,path:relative,status:'mapped',sourceUrl:item.page,sourceImageUrl:item.url,note:'Single source-labelled year. Do not extrapolate generation or facelift coverage. Soft ground shadow added; original retained separately.'});
}
fs.writeFileSync(path.join(root,'catalog/vehicle-images.json'),JSON.stringify(manifest,null,2)+'\n');
