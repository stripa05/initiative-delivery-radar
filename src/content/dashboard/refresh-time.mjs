export const REFRESH_ZONE='America/Los_Angeles';
export function refreshTime(value){
 if(!value||!Number.isFinite(Date.parse(value)))return 'Not recorded';
 return new Intl.DateTimeFormat('en-US',{timeZone:REFRESH_ZONE,year:'numeric',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',second:'2-digit',timeZoneName:'short'}).format(new Date(value));
}
export function refreshWindow(snapshot){
 const run=snapshot.refreshMetadata?.status==='complete'?snapshot.refreshMetadata:null;
 return {completedAt:run?.completedAt||snapshot.generatedAt,startedAt:run?.startedAt||null,hasRecordedRun:Boolean(run?.completedAt),durationSeconds:run?.completedAt&&run?.startedAt?Math.round((Date.parse(run.completedAt)-Date.parse(run.startedAt))/1000):null};
}
