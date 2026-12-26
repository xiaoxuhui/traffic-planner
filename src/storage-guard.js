(function(root,factory){if(typeof module==='object')module.exports=factory();else root.TrafficStorageGuard=factory();})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const keys={road:'flow-traffic-layout-v1',metro:'flow-metro-layout-v1'};
 function open(storage,core,mode){
  if(!Object.hasOwn(keys,mode))throw Error('未知工作台');
  const text=storage.getItem(keys[mode]);
  if(text===null)return core.empty(mode);
  const map=core.validate(JSON.parse(text));
  if((map.mode==='metro'?'metro':'road')!==mode)throw Error('方案与工作台不匹配');
  return map;
 }
 function write(storage,core,mode,map){
  if(!Object.hasOwn(keys,mode))throw Error('未知工作台');
  const validated=core.validate(map);
  if((validated.mode==='metro'?'metro':'road')!==mode)throw Error('方案与工作台不匹配');
  storage.setItem(keys[mode],JSON.stringify(validated));
  storage.setItem('flow-active-mode-v1',mode);
 }
 return {open,write};
});
