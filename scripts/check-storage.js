const assert=require('node:assert/strict');
const C=require('../src/core.js');
async function verify({browser,base,check}){
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const page=await context.newPage(),errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 const road='flow-traffic-layout-v1',metro='flow-metro-layout-v1',mode='flow-active-mode-v1';
 const design=C.empty();C.draw(design,'1,1','4,1');
 const train=C.empty('metro');C.draw(train,'3,2','9,2');
 const get=key=>page.evaluate(k=>localStorage.getItem(k),key);
 const load=map=>page.locator('#import-file').setInputFiles({name:'map.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(map))});
 const ready=()=>page.waitForFunction(()=>!document.body.inert&&!document.getElementById('import-file').value);
 try{
  await page.goto(base);
  await page.evaluate(({road,metro,design})=>{localStorage.setItem(road,JSON.stringify(design));localStorage.setItem(metro,'broken');},{road,metro,design});
  await page.reload();
  await page.click('button[data-mode="metro"]');
  assert.equal(await get(metro),'broken');
  assert.equal(await page.locator('body').getAttribute('data-mode'),'road');
  await load(train);await ready();
  assert.equal(await get(metro),'broken');
  assert.equal(await page.locator('body').getAttribute('data-mode'),'road');
  assert.equal(await page.innerText('#road-count'),'3');
  check('S01 switching and importing cannot overwrite unreadable metro data');
  await page.evaluate(({metro,mode})=>{localStorage.setItem(metro,JSON.stringify(TrafficCore.empty('metro')));localStorage.setItem(mode,'road');},{metro,mode});
  await page.reload();
  await page.evaluate(()=>{
   const set=Storage.prototype.setItem;
   Storage.prototype.setItem=function(key,value){
    if(key==='flow-active-mode-v1'&&value==='metro')throw Error('quota');
    return set.call(this,key,value);
   };
  });
  await load(train);await ready();
  assert.equal(await get(mode),'road');
  assert.deepEqual(JSON.parse(await get(metro)),C.empty('metro'));
  assert.equal(await page.locator('body').getAttribute('data-mode'),'road');
  await page.click('button[data-mode="metro"]');
  assert.equal(await page.locator('body').getAttribute('data-mode'),'road');
  check('S02 quota failure preserves both workspaces and the visible map');
  await page.reload();
  await load(train);await ready();
  assert.equal(await get(mode),'metro');
  assert.deepEqual(JSON.parse(await get(road)),design);
  assert.deepEqual(JSON.parse(await get(metro)),train);
  await page.click('#undo');
  assert.equal(await get(mode),'road');
  assert.equal(await page.innerText('#road-count'),'3');
  assert.deepEqual(JSON.parse(await get(road)),design);
  assert.deepEqual(JSON.parse(await get(metro)),C.empty('metro'));
  await page.click('#redo');
  await page.reload();
  assert.deepEqual(JSON.parse(await get(metro)),train);
  assert.equal(await page.locator('body').getAttribute('data-mode'),'metro');
  check('S03 cross-mode undo restores both layouts and redo survives refresh');
  await page.click('button[data-mode="road"]');
  await page.evaluate(()=>{
   const text=File.prototype.text;
   File.prototype.text=async function(){
    await new Promise(resolve=>window.resumeTrafficRead=resolve);
    return text.call(this);
   };
  });
  await load(C.empty());
  await page.waitForFunction(()=>!!window.resumeTrafficRead);
  assert.equal(await page.evaluate(()=>document.body.inert),true);
  const peer=await context.newPage();
  await peer.goto(base);await peer.click('#new-map');
  const latest=await get(road);
  assert.deepEqual(JSON.parse(latest),C.empty());
  await page.evaluate(()=>window.resumeTrafficRead());await ready();
  assert.equal(await page.innerText('#road-count'),'3');
  assert.match(await page.innerText('#toast'),/另一个页面/);
  await page.click('#save');
  assert.equal(await get(road),latest);
  assert.match(await page.innerText('#save-state'),/不可用/);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  assert.deepEqual(errors,[]);
  check('S04 delayed import and a stale manual save cannot replace another tab’s work');
 }finally{await context.close();}
}
module.exports=verify;
if(require.main===module)(async()=>{
 const browser=await require(process.env.PLAYWRIGHT_MODULE||'playwright').chromium.launch({headless:true});
 try{await verify({browser,base:process.env.FLOW_BASE_URL||'http://localhost:4267',check:s=>console.log('PASS '+s)});}
 finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
