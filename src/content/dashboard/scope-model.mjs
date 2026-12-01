import {activeEdge,reach} from './map-model.mjs';

// Choices are always source entities; names are labels and never primary keys.
export function resolveEntity(rows,value){
 const exact=rows.find(r=>r.id===value||r.uuid===value);if(exact)return exact;
 const legacy=rows.filter(r=>r.name===value);return legacy.length===1?legacy[0]:undefined;
}
export function initiativeLabel(i,byId=new Map()){
 const parents=(i.parentInitiativeIds||[]).map(id=>byId.get(id)?.name||id);
 return `${i.id} · ${i.name} · ${i.status}${parents.length?' · Sub-initiative of '+parents.join(', '):''}`;
}
export function projectLabel(p){return `${p.identifier||p.id} · ${p.name}`;}
export function buildInitiativeCatalog(source,projects){
 const byUuid=new Map(source.map(i=>[i.uuid,i])),byId=new Map(source.map(i=>[i.id,i]));
 const normalize=id=>byUuid.get(id)?.id||byId.get(id)?.id;
 const catalog=source.map(i=>({...i,entityType:'initiative',parentInitiativeIds:(i.parentInitiatives||[]).map(p=>normalize(p.id)).filter(Boolean),directProjects:projects.filter(p=>(p.initiatives||[]).some(x=>x.id===i.uuid||x.id===i.id)).map(p=>({id:p.uuid||p.id,name:p.name})),subInitiativeIds:[]}));
 const cm=new Map(catalog.map(i=>[i.id,i]));for(const i of catalog)for(const parent of i.parentInitiativeIds)cm.get(parent)?.subInitiativeIds.push(i.id);
 for(const i of catalog){const visited=new Set([i.id]),queue=[i.id];for(let j=0;j<queue.length;j++)for(const id of cm.get(queue[j])?.subInitiativeIds||[])if(!visited.has(id)){visited.add(id);queue.push(id);}i.descendantInitiativeIds=[...visited].filter(id=>id!==i.id);i.projects=i.directProjects;i.allProjects=[...new Map([...visited].flatMap(id=>cm.get(id)?.directProjects||[]).map(p=>[p.id,p])).values()];}
 return catalog;
}
export function initiativeProjectIds(initiative,includeChildren=false){return new Set((includeChildren?initiative?.allProjects:initiative?.directProjects||initiative?.projects||[] )?.map(p=>p.id)||[]);}
export function selectedInitiativeRecords(initiatives,value){
 const values=Array.isArray(value)?value:value==null?['I-31']:value==='all'?[]:[value];
 if(!values.length)return initiatives;
 const ids=new Set(values.map(v=>resolveEntity(initiatives,v)?.id).filter(Boolean));
 return initiatives.filter(i=>ids.has(i.id));
}
export function combinedProjectIds(initiatives,includeChildren=false){
 return new Set(initiatives.flatMap(i=>[...initiativeProjectIds(i,includeChildren)]));
}
export function directionalContext(rootIds,edges){
 const result=new Set(rootIds);for(const reverse of [false,true]){const adj=new Map();for(const e of edges){const a=reverse?e.to:e.from,b=reverse?e.from:e.to;if(!adj.has(a))adj.set(a,[]);adj.get(a).push(b);}const seen=new Set(rootIds),q=[...rootIds];for(let j=0;j<q.length;j++)for(const id of adj.get(q[j])||[])if(!seen.has(id)){seen.add(id);q.push(id);}for(const id of seen)result.add(id);}return result;
}
export function eligibleEdges(edges,{includeSatisfied=false,evidence='all'}={}){return edges.filter(e=>e.observable!==false&&!['dismissed','resolved'].includes(e.state)&&(includeSatisfied||activeEdge(e))&&(evidence!=='formal'||e.kind==='formal'));}
export function dependencyState(producer){
 if(producer?.statusType==='completed')return 'satisfied';
 if(['canceled','duplicate'].includes(producer?.statusType))return 'needs-validation';
 return 'open';
}
