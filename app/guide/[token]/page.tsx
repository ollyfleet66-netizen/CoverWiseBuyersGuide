"use client";
import {useEffect,useRef,useState,type ReactNode} from "react";
import {useParams} from "next/navigation";
import {CheckCircle2,Printer,ExternalLink,Copy,RefreshCw} from "lucide-react";
import Lottie from "lottie-react";

type AnyRecord=Record<string,any>;
function displayDate(value:string){
 if(!value)return "Not recorded";
 const date=new Date(value);
 return Number.isNaN(date.getTime())?value:date.toLocaleDateString("en-GB");
}
function MileageChart({tests}:{tests:any[]}){
 const readings=tests.filter(t=>t.mileage!==null&&t.mileage!==undefined&&Number.isFinite(Number(t.mileage))).slice().sort((a,b)=>new Date(a.testDate).getTime()-new Date(b.testDate).getTime());
 if(readings.length<2)return <DataStatus>At least two recorded MOT mileage readings are needed to draw a mileage trend.</DataStatus>;
 const values=readings.map(t=>Number(t.mileage)), min=Math.min(...values), max=Math.max(...values), range=Math.max(1,max-min);
 const coords=values.map((value,i)=>({x:34+(i/(values.length-1))*532,y:140-((value-min)/range)*100,value,date:readings[i].testDate}));
 return <div className="cw-mileage-chart"><svg viewBox="0 0 600 180" role="img" aria-label="MOT mileage readings over time"><line x1="34" y1="140" x2="566" y2="140" stroke="currentColor" opacity=".2"/><line x1="34" y1="40" x2="566" y2="40" stroke="currentColor" opacity=".12"/><polyline points={coords.map(p=>p.x+","+p.y).join(" ")} fill="none" stroke="#16745d" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>{coords.map((p,i)=><g key={i}><circle cx={p.x} cy={p.y} r="5" fill="#16745d"/><title>{p.date}: {p.value.toLocaleString("en-GB")} miles</title></g>)}<text x="34" y="164" fontSize="11" fill="currentColor">{readings[0].testDate}</text><text x="566" y="164" textAnchor="end" fontSize="11" fill="currentColor">{readings[readings.length-1].testDate}</text></svg><div className="cw-mileage-points">{coords.map((p,i)=><span key={i}>{p.date} · <b>{p.value.toLocaleString("en-GB")} mi</b></span>)}</div></div>;
}

function InfoText({value,as="p",className=""}:{value:any;as?:"p"|"span";className?:string}){
 const raw=String(value??"").trim();
 const clean=raw.replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g,"$1").replace(/https?:\/\/[^\s)\]]+/g,"").replace(/\s{2,}/g," ").trim();
 const words=clean.split(/\s+/).filter(Boolean);
 const text=words.length>50?words.slice(0,50).join(" ")+"…":clean;
 const Tag=as;
 return <div className={className}><Tag>{text}</Tag></div>;
}

function ReportCard({title,eyebrow,description,children}:{title:string;eyebrow?:string;description?:string;children:ReactNode}){
 return <section className="cw-report-card"><header className="cw-report-card-head"><div><div className="cw-card-eyebrow">{eyebrow||"COVERWISE REPORT"}</div><h2>{title}</h2>{description&&<p className="cw-card-description">{description}</p>}</div></header><div className="cw-card-content">{children}</div></section>;
}
function DataStatus({children="No data shown"}:{children?:ReactNode}){
 return <p className="cw-empty-state">{children}</p>;
}
export default function GuidePage(){
 const {token}=useParams<{token:string}>();
 const [vehicle,setVehicle]=useState<AnyRecord>({});
 const [carServicesAnimation,setCarServicesAnimation]=useState<AnyRecord|null>(null);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState("");
 const [retrying,setRetrying]=useState(false);
 const [copied,setCopied]=useState<number|null>(null);
 const [answers,setAnswers]=useState<AnyRecord>({});
 const [snags,setSnags]=useState<string[]>([]);
 const [snagDraft,setSnagDraft]=useState("");
 const [snagSaving,setSnagSaving]=useState(false);
 const [snagSaveMessage,setSnagSaveMessage]=useState("");
 const [analysisLoading,setAnalysisLoading]=useState(false);
 const [analysisError,setAnalysisError]=useState("");
 const [motTaxLoading,setMotTaxLoading]=useState(false);
 const motTaxRequested=useRef(false);
 const recallsRequested=useRef(false);
 const [recallsLoading,setRecallsLoading]=useState(false);
 const valuationRequested=useRef(false);
 const [valuationLoading,setValuationLoading]=useState(false);
 async function load(){
  const r=await fetch("/api/guides/"+token,{cache:"no-store"});
  const d=await r.json();
  if(!r.ok)throw new Error(d.error||"Guide could not be loaded.");
  setVehicle(d.vehicle||{});
  const savedAnswers=d.answers&&typeof d.answers==="object"?d.answers:{};
  setAnswers(savedAnswers);
  setSnags(Array.isArray(savedAnswers.snags)?savedAnswers.snags.filter((item:any)=>typeof item==="string").slice(0,20):[]);
 }
 useEffect(()=>{load().catch(e=>setError(e.message)).finally(()=>setLoading(false));},[token]);
 useEffect(()=>{let active=true;fetch("/animations/car-services.json").then(r=>r.ok?r.json():null).then(data=>{if(active&&data)setCarServicesAnimation(data);}).catch(()=>{});return()=>{active=false;};},[]);
 useEffect(()=>{
  if(!loading&&vehicle.registration&&!vehicle.motTax&&!motTaxRequested.current){
   motTaxRequested.current=true;
   loadMotTax();
  }
 },[loading,vehicle.registration,vehicle.motTax,token]);
 useEffect(()=>{
  if(!loading&&vehicle.registration&&!vehicle.recalls&&!recallsRequested.current){
   recallsRequested.current=true;
   loadRecalls();
  }
 },[loading,vehicle.registration,vehicle.recalls,token]);
 useEffect(()=>{
  if(!loading&&vehicle.registration&&!vehicle.valuation&&!valuationRequested.current){
   valuationRequested.current=true;
   loadValuation();
  }
 },[loading,vehicle.registration,vehicle.valuation,token]);
 useEffect(()=>{
  if(loading||vehicle.intelligenceStatus!=="pending")return;
  const t=window.setInterval(()=>{load().catch(()=>{});},5000);
  return()=>window.clearInterval(t);
 },[loading,vehicle.intelligenceStatus,token]);
 useEffect(()=>{
  if(loading||vehicle.negotiationStatus!=="pending")return;
  let active=true;
  const poll=async()=>{
   try{
    const response=await fetch("/api/guides/"+token+"/negotiation",{cache:"no-store"});
    const data=await response.json();
    if(!active)return;
    if(data.status==="complete"&&data.analysis){
     setVehicle(v=>({...v,negotiationAnalysis:data.analysis,negotiationStatus:"complete"}));
     setAnalysisLoading(false);
    }else if(data.status==="failed"){
     setVehicle(v=>({...v,negotiationStatus:"failed",negotiationError:data.error||"AI research did not complete."}));
     setAnalysisError(data.error||"AI research did not complete.");
     setAnalysisLoading(false);
    }
   }catch{}
  };
  poll();
  const timer=window.setInterval(poll,4000);
  return()=>{active=false;window.clearInterval(timer);};
 },[loading,vehicle.negotiationStatus,token]);
 async function loadMotTax(){
  setMotTaxLoading(true);
  try{
   const r=await fetch("/api/guides/"+token+"/mot-tax",{method:"POST"});
   const d=await r.json();
   if(!r.ok)throw new Error(d.error||"MOT and tax data could not be retrieved.");
   setVehicle(v=>({...v,motTax:d.motTax}));
  }catch(e){
   setVehicle(v=>({...v,motTax:{status:"failed",error:e instanceof Error?e.message:"MOT and tax lookup failed."}}));
  }finally{setMotTaxLoading(false);}
 }
 async function loadRecalls(){
  setRecallsLoading(true);
  try{
   const r=await fetch("/api/guides/"+token+"/recalls",{method:"POST"});
   const d=await r.json();
   if(!r.ok)throw new Error(d.error||"Recall information could not be retrieved.");
   setVehicle(v=>({...v,recalls:d.recalls}));
  }catch(e){
   setVehicle(v=>({...v,recalls:{status:"failed",error:e instanceof Error?e.message:"Recall lookup failed."}}));
  }finally{setRecallsLoading(false);}
 }
 async function loadValuation(){
  setValuationLoading(true);
  try{
   const r=await fetch("/api/guides/"+token+"/valuation",{method:"POST"});
   const d=await r.json();
   if(!r.ok)throw new Error(d.error||"Vehicle valuation could not be retrieved.");
   setVehicle(v=>({...v,valuation:d.valuation}));
  }catch(e){
   setVehicle(v=>({...v,valuation:{status:"failed",error:e instanceof Error?e.message:"Valuation lookup failed."}}));
  }finally{setValuationLoading(false);}
 }
 async function retryResearch(){
  setRetrying(true);
  try{const r=await fetch("/api/guides/"+token,{method:"POST"});const d=await r.json();if(!r.ok)throw new Error(d.error||"Research could not be restarted.");setVehicle(v=>({...v,intelligenceStatus:d.status||"pending",intelligenceError:null}));}
  catch(e){setVehicle(v=>({...v,intelligenceStatus:"failed",intelligenceError:e instanceof Error?e.message:"Research could not be restarted."}));}
  finally{setRetrying(false);}
 }
 function addSnag(){
  const value=snagDraft.trim();
  if(!value||snags.length>=20)return;
  setSnags(current=>[...current,value]);
  setSnagDraft("");
  setSnagSaveMessage("Unsaved changes");
 }
 function removeSnag(index:number){
  setSnags(current=>current.filter((_,i)=>i!==index));
  setSnagSaveMessage("Unsaved changes");
 }
 async function saveSnags(){
  setSnagSaving(true);
  setSnagSaveMessage("");
  try{
   const nextAnswers={...answers,snags};
   const response=await fetch("/api/guides/"+token,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({answers:nextAnswers})});
   const data=await response.json();
   if(!response.ok)throw new Error(data.error||"Your snag list could not be saved.");
   setAnswers(nextAnswers);
   setSnagSaveMessage("Saved to this private guide");
  }catch(e){
   setSnagSaveMessage(e instanceof Error?e.message:"Your snag list could not be saved.");
  }finally{setSnagSaving(false);}
 }
 async function generateNegotiation(){
  setAnalysisLoading(true);
  setAnalysisError("");
  try{
   const response=await fetch("/api/guides/"+token+"/negotiation",{method:"POST"});
   const data=await response.json();
   if(!response.ok)throw new Error(data.error||"Negotiation analysis could not be generated.");
   setVehicle(v=>({...v,negotiationStatus:data.status||"pending"}));
  }catch(e){
   setAnalysisError(e instanceof Error?e.message:"Negotiation analysis failed.");
  }finally{setAnalysisLoading(false);}
 }
 async function copyQuestion(q:string,i:number){
  try{await navigator.clipboard.writeText(q);setCopied(i);window.setTimeout(()=>setCopied(null),1800);}
  catch{setCopied(null);}
 }
 if(loading)return <div className="loading-screen"><div className="cw-lottie-loading">{carServicesAnimation?<Lottie animationData={carServicesAnimation} loop autoplay aria-label="Car services animation"/>:<div className="cw-lottie-fallback" aria-hidden="true">CW</div>}<p>Preparing your Buyer’s Safety Guide…</p></div></div>;
 if(error)return <div className="loading-screen"><div className="error-panel"><h2>Guide unavailable</h2><p>{error}</p><a href="/">Return to CoverWise</a></div></div>;
 const intel=vehicle.intelligence;
 const motTax=vehicle.motTax;
 const recalls=vehicle.recalls;
 const valuation=vehicle.valuation;
 const negotiationAnalysis=vehicle.negotiationAnalysis;
 const motTests=Array.isArray(motTax?.motTests)?motTax.motTests:[];
 const vehicleFindings=motTests.flatMap((test:any)=>(test.comments||[]).map((comment:any)=>({date:test.testDate,result:test.result,type:comment.type,text:comment.text})));
 const price=Number(vehicle.price||0).toLocaleString("en-GB",{style:"currency",currency:"GBP",maximumFractionDigits:0});
 const vehicleName=[vehicle.year,vehicle.make,vehicle.model].filter(Boolean).join(" ")||"Vehicle guide";
 const questions=(intel?.sellerQuestions||[]).slice(0,5);
 const issues=(intel?.knownIssues||[]).slice(0,5);
 const allSources=[...(intel?.sources||[]),...(negotiationAnalysis?.sources||[]),...(negotiationAnalysis?.snagAssessments||[]).flatMap((item:any)=>(item.sourceUrls||[]).map((url:string)=>({title:"Repair cost reference",url,relevance:item.snag})))];
 const sources=allSources.filter((s:any)=>s?.url&&/^https?:\/\//.test(s.url)).filter((s:any,i:number,arr:any[])=>arr.findIndex((x:any)=>x.url===s.url)===i).slice(0,30);
 const sortedMot=[...motTests].sort((a:any,b:any)=>new Date(b.testDate||0).getTime()-new Date(a.testDate||0).getTime());
 const latestMot=sortedMot[0]||null;
 const mileageRows=motTests.filter((t:any)=>t.mileage!==null&&t.mileage!==undefined&&Number.isFinite(Number(t.mileage))).sort((a:any,b:any)=>new Date(b.testDate||0).getTime()-new Date(a.testDate||0).getTime());
 const latestMileage=mileageRows[0]||null;
 const advisoryCount=motTests.reduce((n:number,t:any)=>n+(t.comments||[]).length,0);
 const summaryItems=[
  {label:"MOT record",value:motTax?.status==="complete"?(latestMot?.result||"Records returned"):"Not confirmed",detail:motTax?.status==="complete"?(motTests.length+" tests returned"):"Official lookup unavailable",tone:motTax?.status==="complete"?(String(latestMot?.result).toUpperCase()==="PASS"?"good":String(latestMot?.result).toUpperCase()==="FAIL"?"risk":"note"):"unknown"},
  {label:"Recorded mileage",value:latestMileage?Number(latestMileage.mileage).toLocaleString("en-GB")+" miles":"Not available",detail:latestMileage?"At MOT · "+displayDate(latestMileage.testDate):"No dated reading returned",tone:latestMileage?"note":"unknown"},
  {label:"Tax status",value:motTax?.status==="complete"?(motTax.taxStatus||"Not supplied"):"Not confirmed",detail:motTax?.taxExpiryDate?"Expiry · "+displayDate(motTax.taxExpiryDate):"No expiry date supplied",tone:motTax?.status==="complete"?"note":"unknown"},
  {label:"Safety recalls",value:recalls?.status==="complete"?(Number(recalls.quantity||0)>0?String(recalls.quantity)+" record(s) returned":"No descriptions returned"):"Not confirmed",detail:recalls?.checkedAt?"Checked · "+displayDate(recalls.checkedAt):"Recall lookup unavailable",tone:recalls?.status==="complete"?(Number(recalls.quantity||0)>0?"risk":"note"):"unknown"},
  {label:"Valuation data",value:valuation?.status==="complete"?"Guide figures available":"Not available",detail:valuation?.valuationDate?"Reference · "+displayDate(valuation.valuationDate):"No valuation returned",tone:valuation?.status==="complete"?"good":"unknown"},
  {label:"Model research",value:intel?"Research complete":"In progress",detail:issues.length+" model-specific topics identified",tone:intel?"note":"unknown"}
 ];
 const timelineEvents=[
  ...(vehicle.firstRegistrationDate?[{date:vehicle.firstRegistrationDate,title:"First registered",detail:"Vehicle identity data",kind:"identity"}]:[]),
  ...motTests.map((t:any)=>({date:t.testDate,title:"MOT test · "+(t.result||"Result not supplied"),detail:[t.mileage!==null&&t.mileage!==undefined?Number(t.mileage).toLocaleString("en-GB")+" miles":null,(t.comments||[]).length?((t.comments||[]).length+" advisory / refusal note(s)"):null].filter(Boolean).join(" · "),kind:"mot"})),
  ...(recalls?.status==="complete"&&recalls.checkedAt?[{date:recalls.checkedAt,title:"Recall information checked",detail:Number(recalls.quantity||0)+" record(s) returned",kind:"recall"}]:[]),
  ...(valuation?.status==="complete"&&valuation.valuationDate?[{date:valuation.valuationDate,title:"Valuation reference",detail:"One Auto guide values retrieved",kind:"valuation"}]:[])
 ].filter((e:any)=>e.date&& !Number.isNaN(new Date(e.date).getTime())).sort((a:any,b:any)=>new Date(a.date).getTime()-new Date(b.date).getTime());
 return <main className="guide-shell cw-new-report">
  <header className="topbar"><a className="brand" href="/"><span className="brand-mark">C</span><span>coverwise<span className="brand-dot">.</span></span></a><div className="save-state"><CheckCircle2 size={15}/> Private guide</div></header>
  <div className="guide-content cw-report-content">
   <div className="cw-report-toolbar"><span>YOUR BUYER'S SAFETY GUIDE</span><button className="export-btn" onClick={()=>window.print()}><Printer size={14}/> Print / save PDF</button></div>
   <section className="vehicle-hero cw-vehicle-hero">
    <div className="vehicle-hero-copy"><div className="guide-kicker">COVERWISE · BUYER'S SAFETY GUIDE</div><h1>{vehicleName}</h1><p>{[vehicle.registration,vehicle.engine,vehicle.fuel,vehicle.transmission].filter(Boolean).join(" · ")}</p><div className="vehicle-hero-price"><span>SELLER'S ASKING PRICE</span><strong>{price}</strong></div><small>Independent buying guidance based on the information available. It is not a mechanical inspection or guarantee.</small></div>
    <div className="vehicle-hero-art"><span>BUY SMARTER · BUY SAFER</span><div className="cw-hero-animation">{carServicesAnimation?<Lottie animationData={carServicesAnimation} loop autoplay ariaLabel="Car services illustration"/>:<span aria-hidden="true" style={{fontSize:90}}>🚘</span>}</div><span>{vehicle.colour||"VEHICLE OVERVIEW"}</span></div>
   </section>
   <ReportCard title="Vehicle overview" description="Confirmed identity and specification returned for this registration." eyebrow="01 · CONFIRMED VEHICLE DETAILS">
    <div className="cw-detail-grid">{[["Vehicle",vehicleName],["Registration",vehicle.registration],["Engine",vehicle.engine],["Fuel",vehicle.fuel],["Transmission",vehicle.transmission],["Body type",vehicle.bodyType],["Colour",vehicle.colour],["First registered",vehicle.firstRegistrationDate],["Asking price",price]].map(([k,v])=><div className="cw-detail-cell" key={k}><span>{k}</span><strong>{v||"No data shown"}</strong></div>)}</div>
   </ReportCard>
   <ReportCard title="Your vehicle at a glance" description="A quick summary of the information CoverWise could retrieve. Missing checks are clearly identified." eyebrow="REPORT SUMMARY">
    <div className="cw-overview-grid">{summaryItems.map((item:any,i:number)=><article className={"cw-overview-tile cw-tone-"+item.tone} key={i}><div><span className="cw-overview-dot"/><b>{item.label}</b></div><strong>{item.value}</strong><small>{item.detail}</small></article>)}</div>
    {intel?.overview&&<div className="cw-overview-note"><b>Research insight</b><InfoText value={intel.overview}/></div>}
    {advisoryCount>0&&<p className="cw-overview-foot">{advisoryCount} MOT advisory / refusal note(s) are listed in the MOT section below. They are historical test observations, not confirmation of current faults.</p>}
   </ReportCard>
   {timelineEvents.length>0&&<ReportCard title="Vehicle activity timeline" description="Dated events from the records currently available to CoverWise." eyebrow="RECORDED ACTIVITY">
    <ol className="cw-timeline">{timelineEvents.map((event:any,i:number)=><li className={"cw-timeline-event cw-timeline-"+event.kind} key={i}><span className="cw-timeline-marker"/><div><time>{displayDate(event.date)}</time><b>{event.title}</b>{event.detail&&<p>{event.detail}</p>}</div></li>)}</ol>
   </ReportCard>}
   <ReportCard title="MOT history" description="Official MOT test outcomes, advisories and refusal notes returned by the API." eyebrow="02 · OFFICIAL TEST RECORDS">
    {motTaxLoading&&!motTax?<DataStatus>Retrieving official MOT and tax records from One Auto…</DataStatus>:motTax?.status==="complete"?
     motTests.length?motTests.map((test:any,i:number)=>{
      const result=String(test.result||"").toUpperCase();
      const tone=result==="PASS"?"pass":result==="FAIL"?"fail":"unknown";
      return <article className={"cw-info-box cw-mot-test cw-mot-card-"+tone} key={i}>
       <div className="cw-mot-test-head"><div><h3>{displayDate(test.testDate)}</h3><span>{test.expiryDate?"Expiry: "+displayDate(test.expiryDate):"No expiry date supplied"}</span></div><strong className={"cw-mot-status cw-mot-"+tone}>{test.result||"Result not supplied"}</strong></div>
       {test.mileage!==null&&test.mileage!==undefined&&<p className="cw-muted">Recorded mileage: {Number(test.mileage).toLocaleString("en-GB")} miles</p>}
       {test.comments?.length?<div className="cw-mot-observations">{test.comments.map((item:any,j:number)=>{
        const advisory=/advisory/i.test(String(item.type||""));
        const itemTone=advisory?"advisory":result==="FAIL"?"fail":result==="PASS"?"pass":"unknown";
        return <div className={"cw-mot-observation cw-observation-"+itemTone} key={j}><span className="cw-mot-observation-label">{advisory?"ADVISORY":result==="FAIL"?"FAIL":result==="PASS"?"PASS":(item.type||"MOT NOTE").toUpperCase()}</span><div><b>{item.type||"MOT note"}</b><p>{item.text}</p></div></div>;
       })}</div>:<p className="cw-muted">No refusal reasons or advisory comments supplied for this test.</p>}
      </article>;
     }):<DataStatus>The API lookup completed, but no MOT test records were returned for this registration.</DataStatus>     :motTax?.status==="failed"?<><DataStatus>{motTax.error||"MOT and tax records could not be retrieved."}</DataStatus><button className="save-btn" onClick={loadMotTax} disabled={motTaxLoading}><RefreshCw size={14}/>{motTaxLoading?"Retrying…":"Retry MOT and tax lookup"}</button></>:<DataStatus>{motTaxLoading?"Retrieving official MOT and tax records…":"MOT records have not been retrieved yet."}</DataStatus>}
    {motTax?.status==="complete"&&<p className="cw-muted">Retrieved {new Date(motTax.checkedAt).toLocaleDateString("en-GB")} · Source: One Auto API</p>}
   </ReportCard>
   <ReportCard title="MOT mileage history" description="Mileage values recorded at previous MOT tests; not a live mileage check." eyebrow="03 · RECORDED TEST MILEAGES">
    {motTax?.status==="complete"?<MileageChart tests={motTests}/>:<DataStatus>MOT mileage readings will appear here when the official records are available.</DataStatus>}
   </ReportCard>
   <ReportCard title="Tax status" description="DVLA tax status and expiry information where supplied." eyebrow="04 · DVLA STATUS">
    {motTax?.status==="complete"?<div className="cw-detail-grid"><div className="cw-detail-cell"><span>Tax status</span><strong>{motTax.taxStatus||"Not supplied by API"}</strong></div><div className="cw-detail-cell"><span>Tax expiry date</span><strong>{motTax.taxExpiryDate?new Date(motTax.taxExpiryDate).toLocaleDateString("en-GB"):"Not supplied by API"}</strong></div></div>:<DataStatus>Tax status has not been confirmed. A missing result is not evidence that the vehicle is taxed.</DataStatus>}
   </ReportCard>
   <ReportCard title="Vehicle valuation" description="Guide values from One Auto, not a guaranteed selling price." eyebrow="06 · ONE AUTO VALUATION DATA">
    {valuationLoading&&!valuation?<DataStatus>Retrieving vehicle valuation figures from One Auto…</DataStatus>:valuation?.status==="complete"?<>
     {valuation.vehicleDescription&&<p className="cw-section-intro">{valuation.vehicleDescription}</p>}
     {(()=>{
      const valuationTypes=[
       {label:"Trade · poor",value:valuation.values?.tradePoor,explanation:"Lower trade estimate, typically reflecting poorer condition."},
       {label:"Auction",value:valuation.values?.auction,explanation:"Indicative auction-level value, before buyer fees."},
       {label:"Trade average",value:valuation.values?.tradeAverage,explanation:"Typical trade-sector guide value."},
       {label:"Part exchange",value:valuation.values?.partExchange,explanation:"Indicative allowance when exchanging at a dealer."},
       {label:"Private sale · average",value:valuation.values?.privateAverage,explanation:"Typical private-sale guide for average condition."},
       {label:"Private sale · clean",value:valuation.values?.privateClean,explanation:"Private-sale guide for a well-presented example."},
       {label:"Trade retail",value:valuation.values?.tradeRetail,explanation:"Retail guide figure for a dealer-prepared vehicle."},
       {label:"Dealer forecourt",value:valuation.values?.dealerForecourt,explanation:"Indicative forecourt asking-value guide."}
      ].filter((item:any)=>item.value!==null&&item.value!==undefined&&item.value!=="").sort((a:any,b:any)=>Number(a.value)-Number(b.value));
      const tier=(i:number)=>valuationTypes.length<=1? "mid":i===0?"low":i===valuationTypes.length-1?"high":Math.abs(i-(valuationTypes.length-1)/2)<.6?"mid":i<(valuationTypes.length-1)/2?"low-mid":"high-mid";
      return <div className="cw-valuation-cards">{valuationTypes.map((item:any,i:number)=><article className={"cw-valuation-card cw-value-"+tier(i)} key={item.label}><span className="cw-valuation-rank">VALUE GUIDE {String(i+1).padStart(2,"0")}</span><h3>{item.label}</h3><strong>{Number(item.value).toLocaleString("en-GB",{style:"currency",currency:"GBP",maximumFractionDigits:0})}</strong><p>{item.explanation}</p></article>)}</div>;
     })()}
     {!Object.values(valuation.values||{}).some((value:any)=>value!==null&&value!==undefined&&value!=="")&&<DataStatus>The valuation lookup completed, but no valuation figures were supplied.</DataStatus>}
     <p className="cw-muted">Valuation reference: {valuation.valuationDate?displayDate(valuation.valuationDate):"Date not supplied"} · {valuation.currentMileage!==null&&valuation.currentMileage!==undefined?"Mileage used: "+Number(valuation.currentMileage).toLocaleString("en-GB")+" miles · ":""}Source: One Auto API</p>
    </>:valuation?.status==="failed"?<><DataStatus>{valuation.error||"Vehicle valuation data could not be retrieved."}</DataStatus><button className="save-btn" onClick={loadValuation} disabled={valuationLoading}><RefreshCw size={14}/>{valuationLoading?"Retrying…":"Retry valuation lookup"}</button></>:<DataStatus>Vehicle valuation data has not yet been retrieved.</DataStatus>}
    <p className="cw-muted">These are supplied valuation guide figures, not a guaranteed sale price or an independent live-market appraisal. Condition, specification, location and current demand can affect the price.</p>
   </ReportCard>
   <ReportCard title="Vehicle recalls" description="Recall information returned for this vehicle; confirm outstanding work with the manufacturer." eyebrow="05 · SAFETY RECALL INFORMATION">
    {recallsLoading&&!recalls?<DataStatus>Checking the vehicle registration against One Auto recall data…</DataStatus>:recalls?.status==="complete"?
     <><div className="cw-detail-grid"><div className="cw-detail-cell"><span>Recall status</span><strong>{recalls.recallStatus===null?"Status not supplied":String(recalls.recallStatus)}</strong></div><div className="cw-detail-cell"><span>Recall records returned</span><strong>{Number(recalls.quantity||0)}</strong></div><div className="cw-detail-cell"><span>Checked</span><strong>{displayDate(recalls.checkedAt)}</strong></div></div>
      {recalls.items?.length?recalls.items.map((item:any,i:number)=><article className="cw-info-box" key={i}><h3>Recall {i+1}</h3><p>{item.description}</p></article>):<DataStatus>The lookup completed and returned no recall descriptions. Confirm any outstanding work with the manufacturer.</DataStatus>}
     </>:recalls?.status==="failed"?<><DataStatus>{recalls.error||"Recall information could not be retrieved."}</DataStatus><button className="save-btn" onClick={loadRecalls} disabled={recallsLoading}><RefreshCw size={14}/>{recallsLoading?"Retrying…":"Retry recall check"}</button></>:<DataStatus>Recall information has not yet been retrieved. A missing result does not mean there are no outstanding recalls.</DataStatus>}
    {recalls?.status==="complete"&&<p className="cw-muted">Recall information supplied by One Auto API. Confirm outstanding recall work with the vehicle manufacturer.</p>}
   </ReportCard>
   {vehicle.buyerDescription&&<ReportCard title="Information supplied with the advert" eyebrow="BUYER-SUPPLIED · NOT VERIFIED"><p>{vehicle.buyerDescription}</p><p className="cw-muted">This is supplied information, not independently verified fact.</p></ReportCard>}
   {intel?.buyerContextAnalysis?.length>0&&<ReportCard title="Advert claims to verify" description="Seller or advert statements that need evidence before you rely on them." eyebrow="BUYER-SUPPLIED · EVIDENCE TO REQUEST">
    {intel.buyerContextAnalysis.slice(0,5).map((item:any,i:number)=><article className="cw-finding-row" key={i}>
     <div className="cw-finding-main"><span className="cw-finding-index">{String(i+1).padStart(2,"0")}</span><div><h3>{item.suppliedClaim}</h3><p>{item.evidenceToRequest}</p></div><span className="cw-finding-tag">VERIFY</span></div>
     <details className="cw-finding-details"><summary>Why it matters</summary><InfoText value={item.relevance}/>{item.reportImpact&&<InfoText value={item.reportImpact}/>}</details>
    </article>)}
   </ReportCard>}
   <ReportCard title="Where to focus your inspection" description="A practical checklist for any used car. Work through these checks during the viewing." eyebrow="PRACTICAL VIEWING CHECKLIST">
    <div className="cw-generic-inspection">
     {[
      ["Identity & paperwork","Match the V5C logbook registration and VIN to the vehicle. Check the VIN plates look untampered."],
      ["Service history","Check the service schedule for this engine. Match stamps and invoices to dates and mileage; look for gaps."],
      ["Tyres, wheels & brakes","Check tyre tread, age, wear across each tyre, matching sizes, wheel damage and visible brake condition."],
      ["Cold start & engine bay","Ask to see the engine started from cold. Listen for unusual noises; check for leaks, smoke and warning lights."],
      ["Bodywork & accident signs","Look for uneven panel gaps, mismatched paint, overspray, rust, damp carpets and signs of poor repairs."],
      ["Test drive & controls","Drive until warm. Check clutch or gearbox, steering, braking, suspension, air conditioning and every electrical control."],
      ["Documents & handover","Check MOT details, number of keys, handbook, locking wheel nut, outstanding finance evidence and seller identity."]
     ].map((item:any,i:number)=><article className="cw-generic-check" key={i}><span>{String(i+1).padStart(2,"0")}</span><div><h3>{item[0]}</h3><p>{item[1]}</p></div><b>CHECK</b></article>)}
    </div>
   </ReportCard>
   <ReportCard title="Common issues to understand" description="Known risks reported for this model and configuration, not a diagnosis of this car." eyebrow="06 · MODEL-SPECIFIC RESEARCH">
    {intel ? (
     issues.length ? (
      issues.map((x:any,i:number)=>(
       <article className="cw-finding-row" key={i}>
        <div className="cw-finding-main"><span className="cw-finding-index">{String(i+1).padStart(2,"0")}</span><div><h3>{x.title}</h3><p>{x.priorityReason||x.appliesTo}</p></div><span className={"cw-severity cw-severity-"+(x.severity||"low")}>{(x.severity||"low").toUpperCase()}</span></div>
        <details className="cw-finding-details"><summary>Symptoms, checks & evidence</summary>
         <div className="cw-detail-pair"><b>Applies to</b><p>{x.appliesTo}</p></div>
         <div className="cw-detail-pair"><b>Age / mileage</b><p>{x.ageMileageRelevance||"Not assessed"}</p></div>
         <div className="cw-detail-pair"><b>Symptoms</b><p>{x.symptoms}</p></div>
         <div className="cw-detail-pair"><b>Buyer check</b><p>{x.buyerCheck}</p></div>
         <div className="cw-finding-foot">Evidence: {x.evidenceLevel==="technical"?"Technical":x.evidenceLevel==="repeated"?"Repeated reports":"Anecdotal"} · {x.consequence}</div>
        </details>
       </article>
      ))
     ) : (
      <DataStatus>No supported model-specific issues identified in this research.</DataStatus>
     )
    ) : (
     <DataStatus>{vehicle.intelligenceStatus==="failed" ? "AI research needs attention." : "AI vehicle research is in progress."}</DataStatus>
    )}
    {vehicle.intelligenceStatus==="failed"&&<button className="save-btn" onClick={retryResearch} disabled={retrying}><RefreshCw size={14}/>{retrying?"Retrying…":"Retry AI research"}</button>}
   </ReportCard>
   <ReportCard title="The good points" description="Positive characteristics identified in the model research. These are general strengths, not a condition guarantee for this individual car." eyebrow="07 · COVERWISE APPROVED HIGHLIGHTS">
    {intel?.strengths?.length?<div className="cw-approved-grid">{intel.strengths.slice(0,5).map((x:string,i:number)=><article className={"cw-approved-card cw-approved-offset-"+(i%2)} key={i}><div className="cw-approved-stamp"><span>✓</span><b>COVERWISE</b><small>APPROVED HIGHLIGHT</small></div><p>{x.split(/\s+/).slice(0,30).join(" ")}{x.split(/\s+/).length>30?"…":""}</p></article>)}</div>:<DataStatus>No researched strengths shown yet.</DataStatus>}
   </ReportCard>
   <ReportCard title="Issues recorded on this vehicle" description="Exact observations returned in the MOT records, shown with their original test details." eyebrow="08 · VEHICLE-SPECIFIC MOT EVIDENCE">
    {vehicleFindings.length?vehicleFindings.map((finding:any,i:number)=>{
     const result=String(finding.result||"").toUpperCase();
     const advisory=/advisory/i.test(String(finding.type||""));
     const tone=advisory?"advisory":result==="FAIL"?"fail":result==="PASS"?"pass":"unknown";
     const sourceTest=motTests.find((test:any)=>test.testDate===finding.date&&test.result===finding.result);
     return <article className={"cw-recorded-issue cw-recorded-"+tone} key={i}><div className="cw-recorded-head"><span className={"cw-recorded-tag cw-recorded-tag-"+tone}>{advisory?"ADVISORY":result==="FAIL"?"FAIL":result==="PASS"?"PASS":"MOT NOTE"}</span><time>{displayDate(finding.date)}</time></div><h3>{finding.type||"MOT observation"}</h3><p>{finding.text}</p><div className="cw-recorded-meta"><span>Test result <b>{finding.result||"Not supplied"}</b></span>{sourceTest?.mileage!==null&&sourceTest?.mileage!==undefined&&<span>Recorded mileage <b>{Number(sourceTest.mileage).toLocaleString("en-GB")} miles</b></span>}</div></article>;
    }):<DataStatus>{motTax?.status==="complete"?"No advisory or refusal comments were returned in the MOT records supplied by the API.":"No vehicle-specific MOT findings can be shown until MOT data is available."}</DataStatus>}
   </ReportCard>
   <ReportCard title="Questions to ask the seller" description="Short questions to clarify condition, maintenance and supporting evidence." eyebrow="09 · COPY-READY QUESTIONS">
    {questions.length?questions.map((q:string,i:number)=><div className="cw-question-box" key={i}><span>{i+1}</span><p>{q}</p><button onClick={()=>copyQuestion(q,i)}><Copy size={14}/>{copied===i?"Copied":"Copy"}</button></div>):<DataStatus>No seller questions generated yet.</DataStatus>}
   </ReportCard>
   <ReportCard title="Your negotiation plan" description="Turn the issues you have actually spotted into a clear, evidence-led buying decision." eyebrow="10 · PRICE, REPAIRS & OFFER">
    <div className="cw-neg-intro">
     <div><span className="cw-neg-label">SELLER'S ASKING PRICE</span><strong>{price}</strong></div>
     <p>Add the car's real-world snags below. CoverWise will assess likely repair implications, compare available guide values and build a practical offer strategy.</p>
    </div>
    {intel?.negotiationPoints?.length>0&&<div className="cw-neg-advice"><h3>Points worth discussing</h3><ul>{intel.negotiationPoints.slice(0,5).map((x:string,i:number)=><li key={i}>{x}</li>)}</ul></div>}
    <div className="cw-info-box cw-snag-panel">
     <div className="cw-snag-heading"><div><h3>Your inspection snag list</h3><p>Only add things you or the seller have actually identified. Each item will be assessed separately.</p></div><span>{snags.length}/20</span></div>
     <div className="cw-snag-entry"><input aria-label="Describe a vehicle snag" maxLength={240} value={snagDraft} onChange={e=>setSnagDraft(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();addSnag();}}} placeholder="e.g. Front alloy kerbed, oil leak visible…" /><button type="button" onClick={addSnag} disabled={!snagDraft.trim()||snags.length>=20}>Add item</button></div>
     {snags.length?<ul className="cw-snag-list">{snags.map((snag:string,i:number)=><li key={i}><span>{snag}</span><button type="button" aria-label={"Remove snag "+(i+1)} onClick={()=>removeSnag(i)}>Remove</button></li>)}</ul>:<p className="cw-snag-empty">Your list is empty. Add visible damage, interior wear, tyre concerns, warning lights or mechanical symptoms.</p>}
     <div className="cw-snag-save-row"><button type="button" className="save-btn" onClick={saveSnags} disabled={snagSaving}>{snagSaving?"Saving…":"Save inspection list"}</button><span aria-live="polite">{snagSaveMessage}</span></div>
     <div className="cw-snag-generate-row"><button type="button" className="cw-primary cw-snag-generate" onClick={generateNegotiation} disabled={analysisLoading||vehicle.negotiationStatus==="pending"||snagSaving||snags.length===0}>{analysisLoading?"Starting analysis…":vehicle.negotiationStatus==="pending"?"Building your plan…":negotiationAnalysis?"Update negotiation plan":"Build my negotiation plan"}</button><span>Uses your saved observations, vehicle valuation and available records</span></div>
     {analysisError&&<DataStatus>{analysisError}</DataStatus>}
     {vehicle.negotiationStatus==="pending"&&<div className="cw-neg-progress">Researching repair costs and preparing your buying position…</div>}
     {vehicle.negotiationStatus==="failed"&&<button type="button" className="save-btn" onClick={generateNegotiation} disabled={analysisLoading}>Retry analysis</button>}
    </div>
    {negotiationAnalysis&&<div className="cw-neg-results">
     <div className="cw-neg-results-head"><div><span className="cw-neg-label">YOUR BUYING STRATEGY</span><h3>Negotiation breakdown</h3><InfoText value={negotiationAnalysis.summary}/></div><span className="cw-neg-date">{negotiationAnalysis.researchedAt?displayDate(negotiationAnalysis.researchedAt):"Research complete"}</span></div>
     {negotiationAnalysis.snagAssessments?.length>0&&<section className="cw-neg-subsection"><h4>1. What could the snags cost?</h4><p className="cw-neg-caption">Indicative repair allowances only. A garage inspection and quote should confirm the actual work.</p>
      {negotiationAnalysis.snagAssessments.map((item:any,i:number)=><article className="cw-neg-repair" key={i}><div className="cw-neg-repair-top"><div><span className="cw-neg-step">SNAG {i+1}</span><h5>{item.snag}</h5></div><strong>{item.repairLow!==null&&item.repairHigh!==null?Number(item.repairLow).toLocaleString("en-GB",{style:"currency",currency:"GBP",maximumFractionDigits:0})+" – "+Number(item.repairHigh).toLocaleString("en-GB",{style:"currency",currency:"GBP",maximumFractionDigits:0}):"Not priced"}</strong></div><InfoText value={item.interpretation}/><div className="cw-neg-evidence"><span>{item.confidence==="supported"?"Source-supported range":item.confidence==="indicative"?"Indicative range":"No reliable price found"}</span><span>{item.costBasis}</span></div></article>)}
     </section>}
     <section className="cw-neg-subsection"><h4>2. Your price position</h4>
      <div className="cw-neg-price-grid">
       <div><span>Opening offer</span><strong>{negotiationAnalysis.openingOffer===null||negotiationAnalysis.openingOffer===undefined?"—":Number(negotiationAnalysis.openingOffer).toLocaleString("en-GB",{style:"currency",currency:"GBP",maximumFractionDigits:0})}</strong><small>Where to start the conversation</small></div>
       <div className="cw-neg-price-target"><span>Target purchase price</span><strong>{negotiationAnalysis.targetPrice===null||negotiationAnalysis.targetPrice===undefined?"—":Number(negotiationAnalysis.targetPrice).toLocaleString("en-GB",{style:"currency",currency:"GBP",maximumFractionDigits:0})}</strong><small>Your preferred buying figure</small></div>
       <div><span>Maximum price</span><strong>{negotiationAnalysis.maximumPrice===null||negotiationAnalysis.maximumPrice===undefined?"—":Number(negotiationAnalysis.maximumPrice).toLocaleString("en-GB",{style:"currency",currency:"GBP",maximumFractionDigits:0})}</strong><small>Do not exceed without reassessing</small></div>
      </div>
      <InfoText value={negotiationAnalysis.valuationContext}/><InfoText value={negotiationAnalysis.offerRationale}/>
      {(!negotiationAnalysis.openingOffer&&!negotiationAnalysis.targetPrice&&!negotiationAnalysis.maximumPrice)&&<DataStatus>There is not enough reliable valuation or repair evidence to recommend figures. Use the repair findings and obtain quotes before negotiating.</DataStatus>}
     </section>
     <section className="cw-neg-subsection"><h4>3. How to approach the seller</h4><div className="cw-neg-script"><InfoText value={negotiationAnalysis.negotiationMessage}/><button type="button" onClick={()=>copyQuestion(negotiationAnalysis.negotiationMessage,99)}><Copy size={15}/>{copied===99?"Copied":"Copy message to seller"}</button></div></section>
     {negotiationAnalysis.limitations?.length>0&&<section className="cw-neg-subsection"><h4>Before you make an offer</h4><ul className="cw-neg-limitations">{negotiationAnalysis.limitations.map((item:string,i:number)=><li key={i}>{item}</li>)}</ul></section>}
     <p className="cw-neg-disclaimer">Repair ranges are estimates, not quotations. Do not treat suspected issues as confirmed faults. Confirm condition and costs before agreeing a price.</p>
    </div>}
   </ReportCard>
   <ReportCard title="Research & reference links" description="All external sources used across this report are collected here." eyebrow="11 · ALL SOURCES">
    {sources.length?<div className="cw-source-list">{sources.map((s:any,i:number)=><a key={i} href={s.url} target="_blank" rel="noreferrer"><span>{s.title||"Reference source"}{s.relevance&&<small>{s.relevance}</small>}</span><span className="cw-source-action">Open source <ExternalLink size={14}/></span></a>)}</div>:<DataStatus>No external research links were returned for this report.</DataStatus>}
    {intel?.researchedAt&&<p className="cw-muted">Vehicle research generated {displayDate(intel.researchedAt)}.</p>}
    {negotiationAnalysis?.researchedAt&&<p className="cw-muted">Negotiation research generated {displayDate(negotiationAnalysis.researchedAt)}.</p>}
   </ReportCard>
   <div className="cw-report-footnote"><b>Important:</b> A missing data result is not a clean result. General model research does not diagnose this individual vehicle. Have safety-critical concerns checked by a qualified specialist.</div>
  </div>
 </main>;
}
