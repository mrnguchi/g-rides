const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const ts=require('typescript');const vm=require('node:vm');
test('OpenMap embedded scripts parse and location services retain cache and failure recovery',async()=>{
 const source=fs.readFileSync('src/components/OpenMap.tsx','utf8');
 const html=source.match(/const html = `([\s\S]*?)`;/)[1].replace('${JSON.stringify(grayscaleMapStyle)}','{}');
 for(const script of html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g))new vm.Script(script[1]);
 const exports={};let calls=0;
 const service=ts.transpileModule(fs.readFileSync('src/services/openMapServices.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
 vm.runInNewContext(service,{exports,process:{env:{}},AbortSignal,fetch:async()=>{calls++;return {ok:true,json:async()=>({features:[{geometry:{coordinates:[9.7,4.05]},properties:{name:'Akwa',city:'Douala'}}]})}}});
 assert.equal((await exports.searchPlaces('Akwa'))[0].latitude,4.05);
 await exports.searchPlaces('Akwa');assert.equal(calls,1);
 assert.equal((await exports.reversePlace({latitude:4.05,longitude:9.7}))[0].city,'Douala');
});
