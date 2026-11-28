// Provider-independent execution. The caller supplies its own aligner and
// candidate list; common defaults never opt another template into extra calls.
export async function transcribeAndAlign({candidates,referenceText,aligner,retryOnAlignment=false,onAttempt=()=>{}}) {
  if(typeof aligner!=='function')throw Error('A caption aligner is required.');
  let bestError,bestRaw,bestScore=Infinity;
  const attempts=[];
  for(const candidate of candidates){
    let raw,aligned,error,stage='provider';
    try{raw=await candidate.run();}catch(e){error=e;}
    if(!error){stage='alignment';try{aligned=aligner(raw,referenceText);}catch(e){error=e;}}
    const attempt={provider:candidate.provider,model:candidate.model,status:aligned?'passed':stage==='provider'?'provider_error':'review_required',...(error?{message:error.message,details:error.details}:{})};
    attempts.push(attempt);
    await onAttempt({index:attempts.length,raw,attempt});
    if(aligned)return {...aligned,raw,attempts};
    const score=error?.details?error.details.missing+error.details.extra+error.details.uncertain:Infinity;
    if(!bestError||score<bestScore){bestError=error;bestRaw=raw;bestScore=score;}
    if(stage==='alignment'&&!retryOnAlignment)break;
  }
  const error=bestError??Error('No configured STT candidate.');
  error.attempts=attempts;error.raw=bestRaw;
  throw error;
}
