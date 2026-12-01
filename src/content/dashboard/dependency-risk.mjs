const terminal=n=>['completed','canceled','duplicate'].includes(n?.statusType);
const started=n=>n?.statusType==='started';
const notStarted=n=>['backlog','triage','unstarted'].includes(n?.statusType)&&n?.status!=='Blocked';
const verified=n=>n&&n.observable!==false;
export function dependencyRisks(issues,edges){
 const nodes=new Map(issues.map(n=>[n.id,n])),result=new Map();
 const openEdges=edges.filter(e=>e.observable!==false&&!['satisfied','dismissed','resolved'].includes(e.state));
 for(const consumer of issues){
  if(!verified(consumer)||terminal(consumer))continue;
  const risks=[];
  if(consumer.status==='Blocked')risks.push({id:consumer.id+':recorded-blocked',type:'recorded',confidence:'Recorded status',path:[],reason:consumer.id+' is explicitly marked Blocked in the reviewed Linear snapshot.'});
  function walk(id,path,visited){
   for(const edge of openEdges.filter(e=>e.to===id)){
    if(visited.has(edge.from))continue;
    const producer=nodes.get(edge.from);if(!verified(producer)||producer.statusType==='completed')continue;
    const chain=[edge,...path],weak=chain.some(e=>['conditional','inferred'].includes(e.kind));
    const isWithdrawn=['canceled','duplicate'].includes(producer.statusType);
    const isBlocked=producer.status==='Blocked';
    const mismatch=started(consumer)&&notStarted(producer);
    const explicitGate=started(consumer)&&chain.length===1&&edge.kind==='documented'&&/resolved first|prerequisite|before.{0,30}implementation/i.test(edge.reason||'');
    if(isWithdrawn||isBlocked||mismatch||explicitGate){
     const route=[producer.id,...chain.map(e=>e.to)].join(' → ');
     let reason=isWithdrawn?consumer.id+' has an unresolved prerequisite '+producer.id+' marked '+producer.status+'. Cancellation or duplication is not delivery; confirm the replacement or an explicit waiver.':isBlocked?consumer.id+' ('+consumer.status+') has an upstream item '+producer.id+' marked Blocked.':mismatch?consumer.id+' is '+consumer.status+' while upstream '+producer.id+' is still '+producer.status+'.':consumer.id+' is '+consumer.status+' while its explicitly described prerequisite '+producer.id+' remains '+producer.status+'.';
     reason+=' Path: '+route+'. '+(weak?'This path contains a conditional or inferred connection. Confirm it is required before treating this as a blocker.':'Verify whether approved parallel work can continue and when the prerequisite must be accepted; the sequence alone does not prove work has stopped.');
     risks.push({id:consumer.id+':'+producer.id+':'+chain.map(e=>e.id).join('|'),type:isWithdrawn?'unresolved':weak?'potential':'sequencing',confidence:weak?'Requires dependency validation':'Recorded / documented dependency',path:chain,reason});
    }
    const next=new Set(visited);next.add(edge.from);walk(edge.from,chain,next);
   }
  }
  walk(consumer.id,[],new Set([consumer.id]));
  if(risks.length)result.set(consumer.id,risks);
 }
 return result;
}

