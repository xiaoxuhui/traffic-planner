(function(root,factory){if(typeof module==='object')module.exports=factory();else root.TrafficCompatibility=factory();})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 // The complete source is a separate file; never overwrite it with the legacy view.
 function create(raw,current,legacy){
  if(typeof raw!=='string')throw Error('完整原档必须是文本');
  const full=current.validate(JSON.parse(raw));
  const ground=n=>typeof n==='string'&&!n.includes('@');
  const roads=full.roads.filter(r=>ground(r.a)&&ground(r.b)).map(r=>({...r}));
  const alive=new Set(roads.flatMap(r=>[r.a,r.b]));
  const metro=full.mode==='metro';
  const exits=metro?[]:full.exits.filter(n=>alive.has(n));
  const sources=metro?[]:full.sources.filter(s=>alive.has(s.node)&&!exits.includes(s.node)).map(s=>({...s,target:exits.includes(s.target)?s.target:''}));
  const signals=full.signals.filter(s=>alive.has(s.node)).map(s=>({...s}));
  const nodes=legacy.empty();nodes.roads=roads;nodes.exits=exits;nodes.sources=sources;nodes.signals=signals;nodes.demand=full.demand;
  nodes.bridges=(full.bridges||[]).filter(b=>alive.has(b.node)&&legacy.neighbors(nodes,b.node,false).length===4).map(b=>({...b}));
  nodes.routes=metro?[]:(full.routes||[]).filter(r=>r.nodes.every(ground)&&sources.some(s=>s.node===r.nodes[0])).map(r=>({nodes:[...r.nodes]}));
  const base=legacy.validate(nodes);
  return {fullText:raw,legacyText:JSON.stringify(base,null,2),omitted:{mode:metro?'metro':null,roads:full.roads.length-roads.length,routes:(full.routes||[]).length-base.routes.length}};
 }
 function restore(fullText,current){current.validate(JSON.parse(fullText));return fullText;}
 return {create,restore};
});
