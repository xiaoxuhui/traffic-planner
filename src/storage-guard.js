(function(root,factory){if(typeof module==='object')module.exports=factory();else root.TrafficStorageGuard=factory();})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const keys={road:'flow-traffic-layout-v1',metro:'flow-metro-layout-v1'};
 const activeKey='flow-active-mode-v1';
 function checked(core,mode,raw){
  const map=core.validate(raw);
  if((map.mode==='metro'?'metro':'road')!==mode)throw Error('方案与工作台不匹配');
  return map;
 }
 function read(storage,core,mode){
  if(!Object.hasOwn(keys,mode))throw Error('未知工作台');
  const text=storage.getItem(keys[mode]);
  if(text===null)return {text,map:core.empty(mode)};
  try{return {text,map:checked(core,mode,JSON.parse(text))};}
  catch{throw Error('该工作台方案无法读取，原档已保留');}
 }
 function open(storage,core,mode){return read(storage,core,mode).map;}
 function write(storage,core,mode,map,expected){
  const {text:before,map:previous}=read(storage,core,mode);
  if(expected!==undefined&&before!==expected)throw Error('另一个页面已更新方案，请先导出当前设计再刷新');
  const encoded=JSON.stringify(checked(core,mode,map)),key=keys[mode];
  // Opening a valid older layout can normalize fields. Do not rewrite it just to switch modes.
  const text=before!==null&&JSON.stringify(previous)===encoded?before:encoded;
  commit(storage,key,before,text,mode);
  return text;
 }
 function commit(storage,key,before,text,mode){
  const switchMode=storage.getItem(activeKey)!==mode;
  if(before!==text){
   if(text===null)storage.removeItem(key);else storage.setItem(key,text);
  }
  try{if(switchMode)storage.setItem(activeKey,mode);}
  catch(error){
   // A failed second write must not leave a partial import or undo a peer's edit.
   if(before!==text&&storage.getItem(key)===text){
    if(before===null)storage.removeItem(key);else storage.setItem(key,before);
   }
   throw error;
  }
 }
 // Undo/redo an import as one history entry. Never restore over a peer's edits.
 function replayImport(storage,core,entry,back,currentText){
  const {source,target,sourceText,original,imported}=entry;
  const from=read(storage,core,source),to=read(storage,core,target);
  if(from.text!==(back?sourceText:currentText)||to.text!==(back?currentText:original))
   throw Error('另一个页面已更新方案，请先导出当前设计再刷新');
  const next=back?from:{map:checked(core,target,JSON.parse(imported)),text:imported};
  commit(storage,keys[target],to.text,back?original:imported,back?source:target);
  return next;
 }
 return {open,read,write,replayImport};
});
