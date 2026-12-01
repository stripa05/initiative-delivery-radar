import {terminal,activeEdge} from './map-model.mjs';
import {combinedProjectIds} from './scope-model.mjs';

function pathsFrom(root,edges){
 const out=new Map();for(const e of edges){if(!out.has(e.from))out.set(e.from,[]);out.get(e.from).push(e);}
 const paths=new Map([[root,[]]]),q=[root];for(let j=0;j<q.length;j++)for(const e of out.get(q[j])||[])if(!paths.has(e.to)){paths.set(e.to,[...paths.get(q[j]),e]);q.push(e.to);}return paths;
}
export function deliveryFocus({issues,edges,projectIds,findings=[],decisions=[]}){
 const nodes=new Map(issues.map(n=>[n.id,n])),scoped=issues.filter(n=>projectIds.has(n.projectId)&&!terminal(n)),scopedIds=new Set(scoped.map(n=>n.id));
 const openEdges=edges.filter(e=>activeEdge(e)&&nodes.has(e.from)&&nodes.has(e.to)&&!terminal(nodes.get(e.to))&&nodes.get(e.from).statusType!=='completed');
 const formal=openEdges.filter(e=>e.kind==='formal'),cases=new Map();
 const candidates=new Set([...openEdges.map(e=>e.from),...scoped.filter(n=>n.status==='Blocked').map(n=>n.id),...findings.map(f=>f.issue),...decisions.map(d=>d.issue)]);
 for(const rootId of candidates){
  const root=nodes.get(rootId);if(!root||root.observable===false)continue;
  const allPaths=pathsFrom(rootId,openEdges),formalPaths=pathsFrom(rootId,formal);
  const downstream=scoped.filter(n=>n.id!==rootId&&allPaths.has(n.id)),formalDownstream=downstream.filter(n=>formalPaths.has(n.id));
  const own=scopedIds.has(rootId),withdrawn=['canceled','duplicate'].includes(root.statusType),prestart=['backlog','triage','unstarted'].includes(root.statusType);
  const activeConsumers=downstream.filter(n=>n.statusType==='started');
  const openFindings=findings.filter(f=>f.issue===rootId&&f.state==='open');
  const pastDueFinding=openFindings.find(f=>f.id?.endsWith(':past-due'));
  const finding=pastDueFinding||openFindings[0],decision=decisions.find(d=>d.issue===rootId&&d.state==='open');
  let kind,group,reason,action;
  if(root.status==='Blocked'&&(own||formalDownstream.length)){kind=own?'Recorded blocker':'Blocked prerequisite';group='attention';reason=rootId+' is explicitly marked Blocked in Linear.';action='Confirm the unblock deliverable, response owner and accepted recovery date.';}
  else if(withdrawn&&formalDownstream.length){kind='Unresolved prerequisite';group='attention';reason=rootId+' is '+root.status+' while recorded blocking relations still lead to open selected work.';action='Confirm the replacement prerequisite or an explicit waiver; cancellation is not delivery.';}
  else if(own&&pastDueFinding){kind='Past issue due date';group='attention';reason=pastDueFinding.summary;action=pastDueFinding.action;}
  else if((prestart&&activeConsumers.length)||(root.status==='Blocked'&&downstream.length)||(withdrawn&&downstream.length)){kind=formalDownstream.some(n=>n.statusType==='started')?'Sequencing check':'Potential dependency';group='checks';reason=prestart?'Selected work is in progress while this upstream item has not started. Parallel delivery may be valid.':'The potential path needs confirmation before it is treated as a required dependency.';action='Agree whether this prerequisite is mandatory, its actual need-by date and what can proceed independently.';}
  if(!kind&&own&&(finding||decision)){
   const pastDue=finding?.id?.endsWith(':past-due');kind=pastDue?'Past issue due date':decision?'Decision / clarification':'Documented check';group=pastDue?'attention':'checks';reason=decision?.question||finding.summary;action=decision?.action||finding.action;
  }
  if(!kind)continue;
  const affected=[...(own?[root]:[]),...downstream],affectedProjectIds=[...new Set(affected.map(n=>n.projectId))];
  if(!affectedProjectIds.length)continue;
  const pathByIssue=Object.fromEntries(affected.map(n=>[n.id,(formalPaths.get(n.id)||allPaths.get(n.id)||[])]));
  const evidence=[...new Map([{label:root.id,url:root.url},...(finding?.evidence||[]),...(decision?.evidence||[]),...[...Object.values(pathByIssue)].flat().flatMap(e=>e.evidence||[])].filter(e=>e.url).map(e=>[e.url,e])).values()];
  cases.set(rootId,{id:rootId,rootId,title:root.title,kind,group,reason,action,owner:root.assignee||'Unassigned',status:root.status,affectedIssueIds:[...new Set(affected.map(n=>n.id))],affectedProjectIds,pathByIssue,evidence,sourceFindingId:finding?.id,sourceDecisionId:decision?.id});
 }
 const ranked=[...cases.values()].sort((a,b)=>(a.group==='attention'?0:1)-(b.group==='attention'?0:1)||b.affectedProjectIds.length-a.affectedProjectIds.length||b.affectedIssueIds.length-a.affectedIssueIds.length||a.id.localeCompare(b.id));
 return {cases:ranked,attention:ranked.filter(c=>c.group==='attention'),checks:ranked.filter(c=>c.group==='checks'),scoped,edges:openEdges};
}
export function podProjectRows({projects,issues,initiatives,includeChildren,cases}){
 const membership=new Map(initiatives.map(i=>[i.id,combinedProjectIds([i],includeChildren)]));
 return projects.map(p=>{const work=issues.filter(n=>n.projectId===p.id&&!terminal(n)),warnings=cases.filter(c=>c.affectedProjectIds.includes(p.id));return {...p,openWork:work.length,recordedBlocked:work.filter(n=>n.status==='Blocked').length,attentionRoots:warnings.filter(c=>c.group==='attention').length,checks:warnings.filter(c=>c.group==='checks').length,initiativeIds:initiatives.filter(i=>membership.get(i.id).has(p.id)).map(i=>i.id)};}).sort((a,b)=>b.attentionRoots-a.attentionRoots||b.checks-a.checks||b.openWork-a.openWork||a.name.localeCompare(b.name));
}
