import {activeEdge,terminal,reach} from './map-model.mjs';

// Unknown project membership stays issue-specific: a team is not a project.
export const projectKey=n=>n.projectId||'unassigned:'+n.id;
export function projectDependencies({issues,edges,projectIds,projects=[],evidence='formal',direction='upstream'}){
 const byIssue=new Map(issues.map(n=>[n.id,n])),catalog=new Map(projects.map(p=>[p.id,p]));
 const scoped=issues.filter(n=>projectIds.has(n.projectId)&&n.observable!==false&&!terminal(n));
 const eligible=[...new Map(edges.filter(e=>activeEdge(e)&&(evidence==='all'||e.kind==='formal')&&byIssue.has(e.from)&&byIssue.has(e.to)&&byIssue.get(e.from).observable!==false&&byIssue.get(e.to).observable!==false&&!terminal(byIssue.get(e.to))&&byIssue.get(e.from).statusType!=='completed').map(e=>[e.id,e])).values()];
 // Traverse issue paths before aggregating projects. Never pull in a supplier's unrelated consumers.
 const seen=new Set(scoped.map(n=>n.id)),kept=new Map();
 // Separate traversals prevent a supplier's unrelated sibling consumers entering Both.
 for(const reverse of direction==='both'?[true,false]:[direction!=='downstream']){
  const adjacency=new Map();for(const e of eligible){const key=reverse?e.to:e.from;if(!adjacency.has(key))adjacency.set(key,[]);adjacency.get(key).push(e);}
  const visited=new Set(scoped.map(n=>n.id)),queue=[...visited];
  for(let i=0;i<queue.length;i++)for(const e of adjacency.get(queue[i])||[]){kept.set(e.id,e);const id=reverse?e.from:e.to;seen.add(id);if(!visited.has(id)){visited.add(id);queue.push(id);}}
 }
 const relevant=[...kept.values()],nodes=new Map(),links=new Map();
 function add(n){const id=projectKey(n);if(!nodes.has(id)){const p=catalog.get(n.projectId);nodes.set(id,{id,name:p?.name||(n.projectId?n.project:'Unassigned project · '+n.id)||'Project name unavailable',identifier:p?.identifier||null,url:p?.url,lead:p?.lead||null,external:!projectIds.has(n.projectId),unknown:!n.projectId,issues:[],internal:[],incoming:[],outgoing:[]});}return nodes.get(id);}
 for(const p of projects)if(projectIds.has(p.id))add({projectId:p.id,project:p.name});
 for(const n of issues)if(projectIds.has(n.projectId))add(n);
 for(const id of seen){const n=byIssue.get(id);if(n)add(n).issues.push(n);}
 for(const e of relevant){const a=add(byIssue.get(e.from)),b=add(byIssue.get(e.to));if(a.id===b.id){a.internal.push(e);continue;}
  const id=JSON.stringify([a.id,b.id]);if(!links.has(id))links.set(id,{id,from:a.id,to:b.id,edges:[]});links.get(id).edges.push(e);
 }
 for(const l of links.values()){
  l.recorded=l.edges.filter(e=>e.kind==='formal').length;l.potential=l.edges.length-l.recorded;
  l.withdrawn=new Set(l.edges.filter(e=>e.kind==='formal'&&['canceled','duplicate'].includes(byIssue.get(e.from).statusType)).map(e=>e.from)).size;
  l.blocked=new Set(l.edges.filter(e=>e.kind==='formal'&&byIssue.get(e.from).status==='Blocked').map(e=>e.from)).size;
  l.prerequisites=[...new Set(l.edges.map(e=>e.from))];
  l.consumers=[...new Set(l.edges.map(e=>e.to))];
  nodes.get(l.from).outgoing.push(l);nodes.get(l.to).incoming.push(l);
 }
 for(const n of nodes.values()){
  n.open=n.issues.filter(i=>!terminal(i)).length;n.recordedBlocked=n.issues.filter(i=>i.status==='Blocked'&&!terminal(i)).length;
  n.connections=n.incoming.length+n.outgoing.length;
 }
 return {nodes:[...nodes.values()],links:[...links.values()],edges:relevant,scoped,byIssue};
}

export function projectNeighborhood(model,{focus,depth='nearby',limit=12}={}){
 const connected=model.nodes.filter(n=>n.connections),priority=n=>n.incoming.reduce((v,l)=>v+l.withdrawn*4+l.blocked*4+l.edges.length,0)+n.outgoing.length;
 const ranked=connected.slice().sort((a,b)=>Number(a.external)-Number(b.external)||priority(b)-priority(a)||a.name.localeCompare(b.name)||a.id.localeCompare(b.id));
 const selected=model.nodes.find(n=>n.id===focus);
 // Large scopes open at a useful neighborhood rather than a workspace-wide hairball.
 const anchor=selected||(connected.length>limit?ranked[0]:null);
 let ids;
 if(anchor){const neighbors=depth==='chain'?new Set([anchor.id,...reach(anchor.id,model.links,'upstream'),...reach(anchor.id,model.links)]):new Set([anchor.id,...model.links.filter(l=>l.from===anchor.id||l.to===anchor.id).flatMap(l=>[l.from,l.to])]);
  const ordered=ranked.filter(n=>neighbors.has(n.id)&&n.id!==anchor.id);ids=new Set([anchor.id,...ordered.slice(0,depth==='chain'?36:limit-1).map(n=>n.id)]);
 }else ids=new Set(ranked.map(n=>n.id));
 const nodes=model.nodes.filter(n=>ids.has(n.id)),links=model.links.filter(l=>ids.has(l.from)&&ids.has(l.to));
 return {nodes,links,anchor,hidden:connected.length-nodes.filter(n=>n.connections).length,limited:anchor&&depth==='chain'&&nodes.length===37};
}
