import React,{useMemo} from 'react';
import {DataComponent,MetricCard,DataTable,EvidenceChart,Button} from '../../data-app-public.jsx';
import {deliveryFocus,podProjectRows} from './delivery-focus-model.mjs';
import {terminal} from './map-model.mjs';
import {ConcernList,owner} from './CleanViews.jsx';
import './delivery-focus.css';
import {KpiGuide,KPI_DEFINITIONS} from './KpiGuide.jsx';
import {ScopeChecks} from './ScopeChecks.jsx';
export function PodOverview({projects,work,issues,edges,initiatives,includeChildren,findings,decisions,handoffs=[],onProject,onFocus}){
 const open=work.filter(n=>!terminal(n)),projectIds=new Set(projects.map(p=>p.id));
 const focus=useMemo(()=>deliveryFocus({issues,edges,projectIds,findings,decisions}),[issues,edges,projects,findings,decisions]);
 const projectRows=podProjectRows({projects,issues:work,initiatives,includeChildren,cases:focus.cases}).map(p=>({...p,review:[p.attentionRoots?p.attentionRoots+' concern'+(p.attentionRoots===1?'':'s'):'',p.checks?p.checks+' to validate':''].filter(Boolean).join(' · ')||'—'}));
 const distribution=[['Not started',n=>['triage','backlog','unstarted'].includes(n.statusType)&&n.status!=='Blocked'],['In progress',n=>n.statusType==='started'&&n.status!=='Blocked'],['Blocked',n=>n.status==='Blocked'],['Other open',n=>!['triage','backlog','unstarted','started'].includes(n.statusType)&&n.status!=='Blocked']].map(([state,filter])=>({state,issueCount:open.filter(filter).length})).filter(r=>r.issueCount>0);
 return <>
 <DataComponent id="pod-delivery-summary" title="Delivery summary" queryId="projects" queryIds={['projects','issues','dependencies','findings','decisions']} kind="custom" variant="card" sourceRowsByQuery={{projects,issues,dependencies:focus.edges,findings,decisions}} displayRows={[{metric:'Scoped projects',value:projects.length},{metric:'Open work',value:open.length},{metric:'Delivery concerns',value:focus.attention.length}]}><div className="clean-summary-strip" data-reviewed-rows><div title={KPI_DEFINITIONS[0].definition}><span>Scoped projects</span><strong>{projects.length}</strong></div><div title={KPI_DEFINITIONS[1].definition}><span>Open work</span><strong>{open.length}</strong></div><div title={KPI_DEFINITIONS[2].definition}><span>Delivery concerns</span><strong>{focus.attention.length}</strong></div></div></DataComponent>

 <div className="clean-overview-grid"><DataComponent id="beacon-project-landscape" title="Project delivery" queryId="projects" queryIds={['projects','issues','initiatives','dependencies','findings','decisions']} kind="table" variant="card" sourceRowsByQuery={{projects,issues:work,initiatives,dependencies:focus.edges,findings,decisions}} displayRows={projectRows}><DataTable rows={projectRows} caption="Unique projects and open work; concern counts can overlap between projects" columns={[{field:'name',label:'Project',renderCell:(v,p)=><div className="clean-work-name"><button onClick={()=>onProject(p)} title={v}>{v}</button><small>{p.identifier}</small></div>},{field:'openWork',label:'Open'},{field:'review',label:'Review',renderCell:v=><span className="joint-review-cell">{v}</span>}]}/></DataComponent>
 <DataComponent id="pod-next-checks" title="Priority actions" queryId="issues" queryIds={['issues','dependencies','findings','decisions']} kind="custom" variant="card" sourceRowsByQuery={{issues,dependencies:focus.edges,findings,decisions}} displayRows={focus.cases}><div className="clean-section-tools"><span>{focus.attention.length} delivery concerns</span><span>{focus.checks.length} checks to validate</span></div><ConcernList cases={focus.cases} onOpen={onFocus}/>{focus.cases.length>0&&<Button onClick={()=>onFocus()}>Review {focus.cases.length} items →</Button>}</DataComponent></div>
 <KpiGuide/>
 <ScopeChecks projects={projects} work={work} decisions={decisions} handoffs={handoffs} onProject={onProject}/>
 <details className="clean-disclosure"><summary>Work status <span>{distribution.map(r=>r.issueCount+' '+r.state.toLowerCase()).join(' · ')}</span></summary>{open.length>0&&<EvidenceChart id="pod-work-distribution" title="Open work by status" queryId="issues" spec={{type:'horizontalBar',x:'state',y:'issueCount',valueDecimals:0}} rows={distribution} sourceRows={open} height={180} renderPlot={plot=><div className="pod-status-plot">{plot}</div>} variant="card"/>}</details>
 </>;
}
