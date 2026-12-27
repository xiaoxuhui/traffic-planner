const {test}=require('node:test');
const assert=require('node:assert/strict');
const C=require('../src/core.js');
const guard=require('../src/storage-guard.js');
function store(entries={}){const data=new Map(Object.entries(entries));return {data,getItem:k=>data.has(k)?data.get(k):null,setItem:(k,v)=>data.set(k,v)};}
test('invalid or future source data is never changed while opening a workspace',()=>{
 const raw='{"version":99,"future":"important"}';const s=store({'flow-metro-layout-v1':raw});
 assert.throws(()=>guard.open(s,C,'metro'));assert.equal(s.getItem('flow-metro-layout-v1'),raw);
});
test('workspace mismatch is refused without changing the original bytes',()=>{
 const raw=JSON.stringify(C.empty());const s=store({'flow-metro-layout-v1':raw});
 assert.throws(()=>guard.open(s,C,'metro'));assert.equal(s.getItem('flow-metro-layout-v1'),raw);
});
test('valid historical road data is readable and metro data uses its own key',()=>{
 const road=C.empty();C.draw(road,'1,1','3,1');const s=store({'flow-traffic-layout-v1':JSON.stringify(road)});
 assert.deepEqual(guard.open(s,C,'road'),road);const metro=C.empty('metro');guard.write(s,C,'metro',metro);
 assert.deepEqual(JSON.parse(s.getItem('flow-traffic-layout-v1')),road);assert.deepEqual(guard.open(s,C,'metro'),metro);
});
test('write errors do not advance the active workspace pointer',()=>{
 const s=store({'flow-active-mode-v1':'road'});s.setItem=(k)=>{if(k==='flow-metro-layout-v1')throw Error('quota');};
 assert.throws(()=>guard.write(s,C,'metro',C.empty('metro')));assert.equal(s.getItem('flow-active-mode-v1'),'road');
});
test('a cross-workspace import cannot overwrite an unreadable or mismatched destination',()=>{
 for(const raw of ['broken',JSON.stringify(C.empty()),'{"version":99}']){
  const s=store({'flow-active-mode-v1':'road','flow-metro-layout-v1':raw});
  assert.throws(()=>guard.write(s,C,'metro',C.empty('metro')));
  assert.equal(s.getItem('flow-metro-layout-v1'),raw);
  assert.equal(s.getItem('flow-active-mode-v1'),'road');
 }
});
test('a stale tab cannot overwrite a newly created layout or a more recent edit',()=>{
 const newer=C.empty();C.draw(newer,'1,1','4,1');
 const raw=JSON.stringify(newer),s=store({'flow-traffic-layout-v1':raw});
 for(const expected of [null,JSON.stringify(C.empty())]){
  assert.throws(()=>guard.write(s,C,'road',C.empty(),expected),/另一个页面/);
  assert.equal(s.getItem('flow-traffic-layout-v1'),raw);
 }
});
test('pointer write failure restores the previous exact bytes and handles absent keys',()=>{
 for(const original of [null,JSON.stringify(C.empty('metro'),null,2)]){
  const s=store({'flow-active-mode-v1':'road'}),set=s.setItem;
  if(original!==null)set('flow-metro-layout-v1',original);
  s.removeItem=k=>s.data.delete(k);
  s.setItem=(k,v)=>{if(k==='flow-active-mode-v1')throw Error('pointer');set(k,v);};
  assert.throws(()=>guard.write(s,C,'metro',C.empty('metro')),/pointer/);
  assert.equal(s.getItem('flow-metro-layout-v1'),original);
  assert.equal(s.getItem('flow-active-mode-v1'),'road');
 }
});
test('switching workspaces without edits preserves unknown fields and formatting exactly',()=>{
 const design=C.empty();C.draw(design,'1,1','4,1');design.extraFuture={notes:'retain'};
 const raw=JSON.stringify(design,null,2)+'\n';
 const s=store({'flow-traffic-layout-v1':raw,'flow-active-mode-v1':'metro'});
 const opened=guard.read(s,C,'road');
 assert.equal(guard.write(s,C,'road',opened.map,opened.text),raw);
 assert.equal(s.getItem('flow-traffic-layout-v1'),raw);
 assert.equal(s.getItem('flow-active-mode-v1'),'road');
});
test('cross-mode history restores both raw files and refuses conflicting edits',()=>{
 const sourceText=JSON.stringify(C.empty()),original=JSON.stringify(C.empty('metro'),null,2)+'\n';
 const design=C.empty('metro');C.draw(design,'1,2','4,2');
 const imported=JSON.stringify(design);
 const s=store({'flow-active-mode-v1':'metro','flow-traffic-layout-v1':sourceText,'flow-metro-layout-v1':imported});
 const entry={source:'road',target:'metro',sourceText,original,imported};
 const road=guard.replayImport(s,C,entry,true,imported);
 assert.equal(road.text,sourceText);assert.equal(s.getItem('flow-metro-layout-v1'),original);
 assert.equal(s.getItem('flow-active-mode-v1'),'road');
 const peerChange=JSON.stringify(C.empty('metro'));
 s.setItem('flow-metro-layout-v1',peerChange);
 assert.throws(()=>guard.replayImport(s,C,entry,false,sourceText),/另一个页面/);
 assert.equal(s.getItem('flow-metro-layout-v1'),peerChange);assert.equal(s.getItem('flow-active-mode-v1'),'road');
});
test('failed cross-mode undo to an absent slot restores the imported data',()=>{
 const sourceText=JSON.stringify(C.empty()),imported=JSON.stringify(C.empty('metro'));
 const s=store({'flow-active-mode-v1':'metro','flow-traffic-layout-v1':sourceText,'flow-metro-layout-v1':imported});
 s.removeItem=k=>s.data.delete(k);const set=s.setItem;
 s.setItem=(k,v)=>{if(k==='flow-active-mode-v1')throw Error('quota');set(k,v);};
 const entry={source:'road',target:'metro',sourceText,original:null,imported};
 assert.throws(()=>guard.replayImport(s,C,entry,true,imported),/quota/);
 assert.equal(s.getItem('flow-metro-layout-v1'),imported);assert.equal(s.getItem('flow-active-mode-v1'),'metro');
});
