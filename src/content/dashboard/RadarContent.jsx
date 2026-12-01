import React, { useState, useEffect, useRef } from 'react';
import { DataComponent, DataTable, Filters, MetricCard, Section, Dropdown, Button, useDataApp, useDashboardTabs } from '../../data-app-public.jsx';
import { SortableDashboardLayout } from '../shared/SortableDashboardLayout.jsx';
import './radar.css';
import {refreshTime,refreshWindow} from './refresh-time.mjs';
import { DeliveryFocus } from './DeliveryFocus.jsx';
import { PodOverview } from './PodOverview.jsx';
import {ProjectDelivery,DecisionReview,HandoffReview,WorkName,shortDate} from './CleanViews.jsx';
import './clean-radar.css';
import {resolveEntity,initiativeLabel,projectLabel,initiativeProjectIds,directionalContext,eligibleEdges,selectedInitiativeRecords,combinedProjectIds} from './scope-model.mjs';

const terminal=n=>['completed','canceled','duplicate'].includes(n.statusType);
const pretty=d=>d?new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',month:'short',day:'numeric',year:'numeric'}).format(new Date(d.length===10?d+'T12:00:00Z':d)):'Not recorded';
const person=value=>value?String(value).split('@')[0].replaceAll('.',' '):'Not recorded';
const Status=({value,verified=true,risks=[]})=><span className={verified&&(value==='Blocked'||risks.length)?'radar-blocked-text':undefined} title={risks.length?risks.map(r=>r.reason).join('\n'):undefined}>{value||'Not recorded'}</span>;
const kinds={formal:'Recorded dependency',documented:'Documented support',conditional:'Potential dependency',inferred:'Inferred sequence'};
const evidence=rows=><div className="radar-links">{(rows||[]).map((e,i)=><a key={i} href={e.url} target="_blank" rel="noreferrer">{e.label||'Source'}</a>)}</div>;
const Fact=({label,children})=><div className="radar-fact"><span>{label}</span><div>{children||'Not recorded'}</div></div>;
const issueColumns=[{field:'id',label:'Issue',renderCell:(v,r)=><a href={r.url} target="_blank" rel="noreferrer">{v}</a>},{field:'title',label:'Work'},{field:'team',label:'Team'},{field:'status',label:'Status',renderCell:(v,r)=><Status value={v} verified={r.observable!==false}/>},{field:'assignee',label:'Assignee',renderCell:person},{field:'dueDate',label:'Due',renderCell:pretty}];

export function DashboardContent(){
 const app=useDataApp();
 const refresh=refreshWindow(app.snapshot);
 const raw=id=>app.queries[id]?.rows||[];
 const initiatives=raw('initiatives');
 const selectedInitiatives=selectedInitiativeRecords(initiatives,app.filters.initiative);
 const selectedIds=selectedInitiatives.map(i=>i.id);
 const selectionValues=Array.isArray(app.filters.initiative)?app.filters.initiative:app.filters.initiative?[resolveEntity(initiatives,app.filters.initiative)?.id].filter(Boolean):['I-31'];
 const initiative=selectedInitiatives.length===1?selectedInitiatives[0]:null;
 const owners=[...new Set(selectedInitiatives.map(i=>i.owner||'Not recorded'))];
 const initiativeOwners=owners.length<=3?owners.join(', '):owners.length+' owners; see selected initiative details';
 const initiativeTarget=initiative?pretty(initiative.targetDate):'See selected initiative details';
 const selectionLabel=initiative?initiativeLabel(initiative,new Map(initiatives.map(i=>[i.id,i]))):selectedInitiatives.length===initiatives.length?'All '+initiatives.length+' initiatives':selectedInitiatives.length+' selected initiatives';
 const includeChildren=app.filters.initiativeScope==='descendants';
 const initiativeById=new Map(initiatives.map(i=>[i.id,i]));
 const pids=combinedProjectIds(selectedInitiatives,includeChildren);
 const activePids=new Set(raw('projects').filter(p=>pids.has(p.id)).map(p=>p.id));
 const scopeIds=new Set(raw('issues').filter(n=>activePids.has(n.projectId)).map(n=>n.id));
 const isDetailedExplorer=app.viewFocus?.mapLevel!=='projects'&&(app.viewFocus?.lens==='explore'||(!app.viewFocus?.lens&&Boolean(app.viewFocus?.issue)));
 const scopeEdges=eligibleEdges(raw('dependencies'),{includeSatisfied:isDetailedExplorer&&app.viewFocus?.delivered==='include',evidence:isDetailedExplorer?(app.viewFocus?.evidence||'all'):'all'});
 const connectedIds=directionalContext(scopeIds,scopeEdges);
 const selectedRows=id=>{const rs=raw(id);if(id==='initiative')return selectedInitiatives;if(id==='coverage')return rs.filter(r=>selectedIds.includes(r.initiativeId)&&r.scopeMode===(includeChildren?'descendants':'direct'));if(['projects','retired_projects'].includes(id))return rs.filter(p=>pids.has(p.id));if(id==='issues')return rs.filter(n=>connectedIds.has(n.id));if(id==='dependencies')return scopeEdges.filter(e=>connectedIds.has(e.from)&&connectedIds.has(e.to));if(id==='milestones')return rs.filter(m=>pids.has(m.projectId));if(['findings','decisions','handoffs'].includes(id))return rs.filter(r=>(r.affectedProjectIds||[]).some(p=>activePids.has(p)));return rs;};
 const selectInitiative=ids=>{app.setFilter('initiative',ids);app.setFilter('project','all');app.setDashboardFocus({issue:null});};

 const {activeTabId}=useDashboardTabs([{id:'overview',label:'Initiative overview'},{id:'delivery',label:'Project delivery'},{id:'impact',label:'Impact map',focusFields:['issue','edge','mapLevel','direction','evidence','delivered','lens','attentionGroup','attentionRoot','attentionProject','projectMapFocus','projectMapEdge','projectMapEvidence','projectMapDepth','projectMapDirection']},{id:'decisions',label:'Decisions & aging'},{id:'handoffs',label:'Cross-team handoffs'}]);
 const tab=activeTabId||'overview';
 const rows=selectedRows;
 const allIssues=rows('issues'),allEdges=rows('dependencies'),projects=rows('projects');
 const chosen=resolveEntity(projects,app.filters.project),projectId=chosen?.id;
 const invalidProject=app.filters.project&&app.filters.project!=='all'&&!chosen;
 const inScope=r=>!invalidProject&&(!projectId||(r.affectedProjectIds||[]).includes(projectId));
 const selectedProjects=invalidProject?[]:projectId?[chosen]:projects;
 const roots=new Set(allIssues.filter(n=>!invalidProject&&(projectId?n.projectId===projectId:activePids.has(n.projectId))).map(n=>n.id));
 const keep=directionalContext(roots,allEdges);
 const issues=allIssues.filter(n=>keep.has(n.id)),edges=allEdges.filter(e=>keep.has(e.from)&&keep.has(e.to));
 const work=issues.filter(n=>!invalidProject&&activePids.has(n.projectId)&&(!projectId||n.projectId===projectId));
 const findings=rows('findings').filter(f=>f.state==='open'&&inScope(f)),decisions=rows('decisions').filter(d=>d.state==='open'&&inScope(d)),handoffs=rows('handoffs').filter(h=>h.state!=='resolved'&&inScope(h)),coverage={id:'combined-coverage',asOf:app.snapshot.generatedAt,baselineAt:null,summary:selectedInitiatives.length+' initiatives · '+work.length+' unique issues across '+selectedProjects.length+' non-canceled / '+(projectId?1:pids.size)+' linked projects. '+work.filter(n=>!terminal(n)&&n.verification==='details-relations').length+' / '+work.filter(n=>!terminal(n)).length+' non-terminal issues checked for blocking relations.',limits:[...new Set(rows('coverage').flatMap(c=>c.limits||[]))]};
 const milestones=rows('milestones').filter(m=>!invalidProject&&(!projectId||m.projectId===projectId));
 const inspect=id=>app.exploreDashboard('impact',{filters:{initiative:selectionValues,initiativeScope:includeChildren?'descendants':'direct',project:chosen?.id||'all'},focus:{issue:id,lens:'explore'}});
 const openProjectMap=()=>app.exploreDashboard('impact',{filters:{initiative:selectionValues,initiativeScope:includeChildren?'descendants':'direct',project:chosen?.id||'all'},focus:{lens:'projects',projectMapFocus:chosen?.id||null,projectMapEdge:null,issue:null,edge:null}});
 const drill=p=>app.exploreDashboard('delivery',{filters:{initiative:selectionValues,initiativeScope:includeChildren?'descendants':'direct',project:p.id}});
 const openFocus=c=>app.exploreDashboard('impact',{filters:{initiative:selectionValues,initiativeScope:includeChildren?'descendants':'direct',project:chosen?.id||'all'},focus:{lens:'attention',attentionRoot:c?.id||null,attentionGroup:c?.group||null,issue:null,edge:null}});
 const actionQueue=<DataComponent id="radar-action-queue" title="Current action queue" queryId="findings" kind="custom" variant="card" sourceRows={findings} displayRows={findings}><div className="radar-queue" data-reviewed-rows>{findings.length?findings.map(f=><div className="radar-action" key={f.id}><div className="radar-action-label"><a href={allIssues.find(n=>n.id===f.issue)?.url} target="_blank" rel="noreferrer">{f.issue}</a><span>{f.severity} · {f.observable===false?'Unavailable':'Reviewed'}</span><Status value={allIssues.find(n=>n.id===f.issue)?.status} verified={allIssues.find(n=>n.id===f.issue)?.observable!==false}/></div><div><h3>{f.title}</h3><p>{f.summary}</p><div className="radar-next"><strong>Next action</strong><span>{f.action}</span></div>{evidence(f.evidence)}</div><Button onClick={()=>inspect(f.issue)}>View impact</Button></div>):<p>No open findings established in this cut. This is not a delivery-health guarantee.</p>}</div></DataComponent>;
 const time=new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',hour:'numeric',minute:'2-digit'}).format(new Date(app.snapshot.generatedAt));
 const contentRef=useRef(null),previousView=useRef(tab+':'+projectId);
 useEffect(()=>{const next=tab+':'+projectId;if(previousView.current!==next){contentRef.current?.scrollIntoView({block:'start'});contentRef.current?.focus({preventScroll:true});previousView.current=next;}},[tab,projectId]);
 return <article className="radar-page clean-radar">
 <div className="clean-scope-bar"><Dropdown label="Initiatives" showLabel searchable multiple allLabel="All initiatives" choices={['all',...[...initiatives].sort((a,b)=>a.name.localeCompare(b.name)).map(i=>i.id)]} choiceLabels={Object.fromEntries(initiatives.map(i=>[i.id,initiativeLabel(i,initiativeById)]))} value={selectionValues} onChange={selectInitiative}/><details className="clean-filter-options"><summary>View options{chosen?' · 1 project':''}{includeChildren?' · sub-initiatives':''}</summary><div><Dropdown label="Membership" showLabel choices={['direct','descendants']} choiceLabels={{direct:'Direct projects',descendants:'Include sub-initiatives'}} value={includeChildren?'descendants':'direct'} onChange={v=>{app.setFilter('initiativeScope',v);app.setFilter('project','all');app.setDashboardFocus({issue:null});}}/><Dropdown label="Delivery scope" showLabel choices={['all',...projects.map(p=>p.id)]} choiceLabels={Object.fromEntries(projects.map(p=>[p.id,projectLabel(p)]))} value={chosen?.id||'all'} onChange={v=>{app.setFilter('project',v);app.setDashboardFocus({issue:null});}}/></div></details><span className="clean-snapshot" title={refresh.startedAt?`Linear collection started ${refreshTime(refresh.startedAt)}; completed ${refreshTime(refresh.completedAt)}. Page reloads do not refresh Linear.`:'Saved source observation time; page reloads do not refresh Linear.'}>{refresh.hasRecordedRun?'Data refreshed':'Data as of'} · {refreshTime(refresh.completedAt)}</span></div>
 <div className="clean-scope-chips" data-reviewed-rows><span className="joint-membership-mode">{includeChildren?'Includes sub-initiatives':'Direct projects'}</span>{selectedInitiatives.length===initiatives.length?<span>All {initiatives.length} initiatives</span>:selectedInitiatives.slice(0,3).map(i=><span key={i.id} title={initiativeLabel(i,initiativeById)}>{i.name}</span>)}{selectedInitiatives.length>3&&selectedInitiatives.length!==initiatives.length&&<span>+{selectedInitiatives.length-3} more</span>}{chosen&&tab!=='delivery'&&<span>{chosen.name}</span>}</div>
 {(!selectedInitiatives.length||invalidProject)&&<p role="status">Select an available initiative and project.</p>}
 <div ref={contentRef} tabIndex={-1} className="clean-content-start"><SortableDashboardLayout scope={'initiative-'+tab}>
 {tab==='overview'&&<PodOverview projects={selectedProjects} work={work} issues={issues} edges={edges} initiatives={selectedInitiatives} includeChildren={includeChildren} findings={findings} decisions={decisions} handoffs={handoffs} onProject={drill} onFocus={openFocus}/>}
 {tab==='delivery'&&(chosen?<ProjectDelivery project={chosen} work={work} issues={issues} edges={edges} milestones={milestones} initiatives={selectedInitiatives} includeChildren={includeChildren} findings={findings} decisions={decisions} onIssue={inspect} onFocus={openFocus} onMap={openProjectMap}/>:<DataComponent id="pod-project-picker" title="Choose a project" queryId="projects" kind="table" variant="card" sourceRows={projects} displayRows={projects}><DataTable rows={projects} caption="Choose a project to review actions and open work" columns={[{field:'name',label:'Project',renderCell:(v,p)=><WorkName title={v} id={p.identifier} onClick={()=>drill(p)}/>},{field:'status',label:'Stage',renderCell:v=><span className="clean-cell">{v}</span>},{field:'openIssueCount',label:'Open work'},{field:'targetDate',label:'Target',renderCell:shortDate}]}/></DataComponent>)}
 {tab==='impact'&&<DeliveryFocus key={selectedIds.slice().sort().join(',')+':'+(includeChildren?'descendants':'direct')+':'+(projectId||'all')} app={app} issues={issues} edges={edges} projectIds={new Set(selectedProjects.map(p=>p.id))} projects={selectedProjects} catalogProjects={[...raw('projects'),...raw('retired_projects')]} initiatives={selectedInitiatives} includeChildren={includeChildren} findings={findings} decisions={decisions} coverage={coverage}/>}
 {tab==='decisions'&&<DecisionReview decisions={decisions} issues={issues} onIssue={inspect}/>}
 {tab==='handoffs'&&<HandoffReview handoffs={handoffs} issues={issues} catalogProjects={[...raw('projects'),...raw('retired_projects')]} onIssue={inspect}/>}
 </SortableDashboardLayout></div>
 <details className="clean-disclosure clean-source-footer"><summary>Scope & sources</summary><p>{coverage.summary}</p><p>{refreshTime(refresh.completedAt)} · Saved Linear snapshot · Shared projects and work counted once. {includeChildren?'Sub-initiative projects included.':'Direct project membership.'}</p><DataComponent id="initiative-selection-details" title="Initiative membership" queryId="initiatives" kind="table" sourceRows={selectedInitiatives} displayRows={selectedInitiatives}><DataTable rows={selectedInitiatives} caption="Selected source initiatives" columns={[{field:'name',label:'Initiative',renderCell:(v,i)=><a href={i.url} target="_blank" rel="noreferrer">{v}</a>},{field:'status',label:'Status'},{field:'owner',label:'Owner'},{field:'targetDate',label:'Target',renderCell:shortDate}]}/></DataComponent><details><summary>Refresh timeline</summary><dl className="radar-fact-grid"><Fact label="Previous data snapshot">{refreshTime(app.snapshot.refreshMetadata?.previousCompletedAt)}</Fact><Fact label="Collection started">{refreshTime(refresh.startedAt)}</Fact><Fact label="Last successful refresh">{refreshTime(refresh.completedAt)}</Fact><Fact label="Time zone">America/Los_Angeles</Fact><Fact label="Refresh duration">{refresh.durationSeconds==null?'Not recorded':refresh.durationSeconds+' seconds'}</Fact></dl><p>Refresh timestamps advance only after successful Linear collection and validation. Reloading the page does not query Linear. Retained narrative evidence keeps its original review date.</p></details><p>Project relationships do not establish whole-project stoppages or a critical path. Unknown dates and authority remain unconfirmed. No automatic source refresh.</p><details><summary>Coverage limits</summary><ul>{coverage.limits.map((v,i)=><li key={i}>{v}</li>)}</ul></details>{rows('retired_projects').length>0&&<details><summary>{rows('retired_projects').length} canceled projects excluded</summary><DataComponent id="beacon-retired-projects" title="Canceled projects" queryId="retired_projects" kind="table" sourceRows={rows('retired_projects')} displayRows={rows('retired_projects')}><DataTable rows={rows('retired_projects')} columns={[{field:'name',label:'Project'},{field:'identifier',label:'ID'}]}/></DataComponent></details>}</details>
 </article>;
}
