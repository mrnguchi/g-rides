// Exact car pixels are preserved; only transparent padding and a ground shadow are added.
const fs=require('node:fs');
const path=require('node:path');
const sharp=require('../backend/node_modules/sharp');
const root=path.resolve(__dirname,'..');
const reportPath=process.argv[2] || 'catalog/toyota-image-acquisition.json';
const report=JSON.parse(fs.readFileSync(path.join(root,reportPath),'utf8'));
(async()=>{
 const tiles=[];
 for(const item of report.filter(x=>x.status==='downloaded-source')) {
  const source=path.join(root,item.file);
  const {data,info}=await sharp(source).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  let left=info.width,top=info.height,right=0,bottom=0;
  for(let y=0;y<info.height;y++) for(let x=0;x<info.width;x++) if(data[(y*info.width+x)*4+3]>35){left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y);}
  if(right<=left) throw Error('Empty source '+source);
  const model=item.model==='landcruiser'?'land-cruiser':item.model;
  const relative=`toyota/${model}/toyota--${model}--${item.year}.png`;
  const output=path.join(root,'mobile/assets/images/cars',relative);
  fs.mkdirSync(path.dirname(output),{recursive:true});
  const car=await sharp(source).extract({left,top,width:right-left+1,height:bottom-top+1}).resize({width:880,height:480,fit:'inside'}).flop(item.flip===true).png().toBuffer();
  const meta=await sharp(car).metadata();
  const x=Math.round((1024-meta.width)/2),y=Math.round((640-meta.height)/2)-12;
  const baseline=y+meta.height-8;
  const svg=Buffer.from(`<svg width="1024" height="640"><defs><filter id="s" x="-50%" y="-200%" width="200%" height="500%"><feGaussianBlur stdDeviation="12"/></filter></defs><ellipse cx="512" cy="${baseline}" rx="${meta.width*.39}" ry="13" fill="#101820" opacity=".23" filter="url(#s)"/></svg>`);
  await sharp({create:{width:1024,height:640,channels:4,background:'#00000000'}}).composite([{input:svg},{input:car,left:x,top:y}]).png().toFile(output);
  item.processedPath=relative;item.shadow='soft elliptical ground shadow';item.orientation=item.flip?'flipped-left':'source front-three-quarter';
  const tile=await sharp(output).flatten({background:'#F8FAFC'}).resize(256,160).extend({bottom:28,background:'#F8FAFC'}).composite([{input:Buffer.from(`<svg width="256" height="28"><text x="8" y="19" font-size="13">${model} ${item.year}</text></svg>`),top:160,left:0}]).png().toBuffer();
  tiles.push(tile);
 }
 const rows=Math.ceil(tiles.length/4);
 fs.mkdirSync(path.join(root,'docs/image-review'),{recursive:true});
 const sheet=path.join(root,'docs/image-review',path.basename(reportPath,'.json')+'.png');
 await sharp({create:{width:1024,height:rows*188,channels:4,background:'#F8FAFC'}}).composite(tiles.map((input,i)=>({input,left:i%4*256,top:Math.floor(i/4)*188}))).png().toFile(sheet);
 fs.writeFileSync(path.join(root,reportPath),JSON.stringify(report,null,2)+'\n');
 console.log(`Processed ${tiles.length} images. Review: ${sheet}`);
})().catch(e=>{console.error(e);process.exitCode=1});
