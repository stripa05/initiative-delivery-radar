export const terminal=n=>['completed','canceled','duplicate'].includes(n?.statusType);
export const activeEdge=e=>e.observable!==false&&!['satisfied','resolved','dismissed'].includes(e.state);
export function reach(start,edges,direction='downstream'){
 const adj=new Map();for(const e of edges){const a=direction==='upstream'?e.to:e.from,b=direction==='upstream'?e.from:e.to;if(!adj.has(a))adj.set(a,[]);adj.get(a).push(b);}
 const seen=new Set([start]),q=[start];for(let i=0;i<q.length;i++)for(const id of adj.get(q[i])||[])if(!seen.has(id)){seen.add(id);q.push(id);}seen.delete(start);return seen;
}
export function traceEdges(focus,edges,direction){
 const ups=direction!=='downstream'?reach(focus,edges,'upstream'):new Set(),downs=direction!=='upstream'?reach(focus,edges):new Set();
 const u=new Set([focus,...ups]),d=new Set([focus,...downs]);return edges.filter(e=>(u.has(e.from)&&u.has(e.to))||(d.has(e.from)&&d.has(e.to)));
}
// Strongly connected components keep cycles finite without duplicating issue nodes.
export function layoutGraph(ids,edges){
 const adj=new Map(ids.map(id=>[id,[]]));for(const e of edges)if(adj.has(e.from)&&adj.has(e.to))adj.get(e.from).push(e.to);
 let index=0;const indices=new Map(),low=new Map(),stack=[],onStack=new Set(),groups=[];
 function visit(v){indices.set(v,index);low.set(v,index++);stack.push(v);onStack.add(v);for(const w of adj.get(v)){if(!indices.has(w)){visit(w);low.set(v,Math.min(low.get(v),low.get(w)));}else if(onStack.has(w))low.set(v,Math.min(low.get(v),indices.get(w)));}if(low.get(v)===indices.get(v)){const group=[];let w;do{w=stack.pop();onStack.delete(w);group.push(w);}while(w!==v);groups.push(group);}}
 ids.forEach(id=>{if(!indices.has(id))visit(id);});
 const comp=new Map();groups.forEach((g,i)=>g.forEach(id=>comp.set(id,i)));const incoming=groups.map(()=>new Set()),out=groups.map(()=>new Set());
 for(const e of edges){const a=comp.get(e.from),b=comp.get(e.to);if(a!==undefined&&b!==undefined&&a!==b){out[a].add(b);incoming[b].add(a);}}
 const degree=incoming.map(s=>s.size),level=groups.map(()=>0),q=degree.flatMap((v,i)=>v===0?[i]:[]);for(let i=0;i<q.length;i++)for(const b of out[q[i]]){level[b]=Math.max(level[b],level[q[i]]+1);if(--degree[b]===0)q.push(b);}
 const columns=new Map();groups.forEach((g,i)=>{if(!columns.has(level[i]))columns.set(level[i],[]);columns.get(level[i]).push(...g.sort());});
 const positions=new Map();for(const [col,nodes] of columns)nodes.forEach((id,row)=>positions.set(id,{x:24+col*304,y:36+row*216}));
 return {positions,width:Math.max(560,Math.max(0,...level)*304+288),height:Math.max(280,Math.max(0,...[...columns.values()].map(x=>x.length))*216+40),cycles:groups.filter(g=>g.length>1||edges.some(e=>e.from===g[0]&&e.to===g[0]))};
}
export function projectGraph(nodes,edges){
 const byId=new Map(nodes.map(n=>[n.id,n])),groups=new Map();
 const key=n=>n?.projectId||'external:'+n?.team;
 for(const n of nodes){const id=key(n);if(!groups.has(id))groups.set(id,{id,title:n.project&&n.project!=='External context'?n.project:(n.team||'Unknown team')+' · external work',project:n.project,team:n.team,issues:[],projectId:n.projectId});groups.get(id).issues.push(n);}
 const links=new Map();for(const e of edges){const a=byId.get(e.from),b=byId.get(e.to);if(!a||!b)continue;const from=key(a),to=key(b);if(from===to)continue;const id=from+'→'+to;if(!links.has(id))links.set(id,{id,from,to,kind:'formal',state:'open',edges:[]});const l=links.get(id);l.edges.push(e);if(e.kind!=='formal')l.kind='mixed';}
 const keep=new Set([...links.values()].flatMap(e=>[e.from,e.to]));return {nodes:[...groups.values()].filter(n=>keep.has(n.id)),edges:[...links.values()]};
}
