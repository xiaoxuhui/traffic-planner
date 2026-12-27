const {test}=require('node:test');const assert=require('node:assert/strict');
const current=require('../src/core.js'),legacy=require('../src/legacy-core.js'),compat=require('../src/compat-export.js');
test('layered road exports a legacy-readable ground view and retains exact full source bytes',()=>{
 const map=current.empty();current.draw(map,'1,1','4,1');current.draw(map,'1,2@1','4,2@1');map.extraFuture={important:'preserve'};
 const raw=JSON.stringify(map,null,1)+'\n';const out=compat.create(raw,current,legacy);
 assert.equal(out.fullText,raw);assert.equal(out.omitted.roads,3);assert.doesNotThrow(()=>legacy.validate(JSON.parse(out.legacyText)));
 assert.equal(compat.restore(out.fullText,current),raw);assert.deepEqual(JSON.parse(out.fullText).extraFuture,{important:'preserve'});
});
test('metro has a ground-only compatibility view without pretending stations are roads sources',()=>{
 const map=current.empty('metro');current.draw(map,'1,1','4,1');current.addStation(map,'1,1');current.addStation(map,'4,1');
 const raw=JSON.stringify(map);const out=compat.create(raw,current,legacy),base=legacy.validate(JSON.parse(out.legacyText));
 assert.equal(out.omitted.mode,'metro');assert.equal(base.roads.length,3);assert.deepEqual(base.sources,[]);assert.deepEqual(base.exits,[]);assert.equal(compat.restore(out.fullText,current),raw);
});
test('invalid input is rejected before producing either output',()=>{assert.throws(()=>compat.create('{"version":99}',current,legacy));});
test('all built-in plans retain their original file and produce validated ground-only previews',()=>{
 const examples=require('../src/examples.js');
 for(const [catalog,build] of [[examples.catalog,examples.create],[examples.metroCatalog,examples.createMetro]]){
  for(const {id} of catalog){
   const map=build(id),raw=JSON.stringify(map,null,2)+'\n';
   const output=compat.create(raw,current,legacy),base=legacy.validate(JSON.parse(output.legacyText));
   assert.equal(compat.restore(output.fullText,current),raw,id);
   assert.deepEqual(base.roads,map.roads.filter(({a,b})=>current.level(a)===0&&current.level(b)===0),id);
   assert.equal(output.omitted.roads,map.roads.length-base.roads.length,id);
   assert.equal(output.omitted.routes,map.routes.length-base.routes.length,id);
   if(map.mode==='metro'){
    assert.equal(output.omitted.mode,'metro');
    assert.deepEqual(base.routes,[]);
   }else assert.deepEqual(base.routes,map.routes.filter(route=>route.nodes.every(n=>current.level(n)===0)),id);
  }
 }
});
