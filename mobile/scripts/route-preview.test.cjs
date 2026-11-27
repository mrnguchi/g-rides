const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const ts=require('typescript');const vm=require('node:vm');
test('routing validates locations, requests bounded road geometry, caches success and retries failure',async()=>{
 const exports={};let calls=0;let fail=true;
 const source=ts.transpileModule(fs.readFileSync('src/services/routePreviewService.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
 vm.runInNewContext(source,{exports,process:{env:{}},AbortSignal,fetch:async url=>{calls++;assert.ok(url.includes('/9.29,4.15;9.7,4.05?'));assert.ok(url.includes('radiuses=100;100'));return {ok:true,json:async()=>fail?{code:'NoRoute'}:{code:'Ok',routes:[{distance:65000,duration:3600,geometry:{coordinates:[[9.29,4.15],[9.7,4.05]]}}]}};}});
 const points={origin:{latitude:4.15,longitude:9.29},destination:{latitude:4.05,longitude:9.7}};
 await assert.rejects(exports.getRoutePreview({...points,origin:{latitude:NaN,longitude:9}}),/Invalid route/);assert.equal(calls,0);
 await assert.rejects(exports.getRoutePreview(points),/unavailable/);fail=false;
 const route=await exports.getRoutePreview(points);assert.equal(route.durationMinutes,60);assert.equal(route.coordinates[0].latitude,4.15);
 await exports.getRoutePreview(points);assert.equal(calls,2);
});
