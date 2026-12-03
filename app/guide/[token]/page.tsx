"use client";
import {useEffect,useRef,useState,type ReactNode} from "react";
import {useParams} from "next/navigation";
import {CheckCircle2,Printer,ExternalLink,Copy,RefreshCw} from "lucide-react";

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
 const links:string[]=[];
 const clean=raw.replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g,(_m,_label,url)=>{links.push(url);return "";}).replace(/https?:\/\/[^\s)\]]+/g,(url)=>{links.push(url.replace(/[.,;]+$/,""));return "";}).replace(/\s{2,}/g," ").trim();
 const words=clean.split(/\s+/).filter(Boolean);
 const text=words.length>50?words.slice(0,50).join(" ")+"…":clean;
 const Tag=as;
 return <div className={className}><Tag>{text}</Tag>{links.length>0&&<div className="cw-inline-source"><a href={links[0]} target="_blank" rel="noreferrer">Click here for more info <ExternalLink size={13}/></a></div>}</div>;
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
 if(loading)return <div className="loading-screen">Preparing your Buyer's Safety Guide…</div>;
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
 const sources=(intel?.sources||[]).filter((s:any)=>s?.url).slice(0,15);
 return <main className="guide-shell cw-new-report">
  <header className="topbar"><a className="brand" href="/"><span className="brand-mark">C</span><span>coverwise<span className="brand-dot">.</span></span></a><div className="save-state"><CheckCircle2 size={15}/> Private guide</div></header>
  <div className="guide-content cw-report-content">
   <div className="cw-report-toolbar"><span>YOUR BUYER'S SAFETY GUIDE</span><button className="export-btn" onClick={()=>window.print()}><Printer size={14}/> Print / save PDF</button></div>
   <section className="vehicle-hero cw-vehicle-hero">
    <div className="vehicle-hero-copy"><div className="guide-kicker">COVERWISE · BUYER'S SAFETY GUIDE</div><h1>{vehicleName}</h1><p>{[vehicle.registration,vehicle.engine,vehicle.fuel,vehicle.transmission].filter(Boolean).join(" · ")}</p><div className="vehicle-hero-price"><span>SELLER'S ASKING PRICE</span><strong>{price}</strong></div><small>Independent buying guidance based on the information available. It is not a mechanical inspection or guarantee.</small></div>
    <div className="vehicle-hero-art"><span>BUY SMARTER · BUY SAFER</span><div style={{fontSize:90}}>🚘</div><span>{vehicle.colour||"VEHICLE OVERVIEW"}</span></div>
   </section>
   <ReportCard title="Vehicle overview" description="Confirmed identity and specification returned for this registration." eyebrow="01 · CONFIRMED VEHICLE DETAILS">
    <div className="cw-detail-grid">{[["Vehicle",vehicleName],["Registration",vehicle.registration],["Engine",vehicle.engine],["Fuel",vehicle.fuel],["Transmission",vehicle.transmission],["Body type",vehicle.bodyType],["Colour",vehicle.colour],["First registered",vehicle.firstRegistrationDate],["Asking price",price]].map(([k,v])=><div className="cw-detail-cell" key={k}><span>{k}</span><strong>{v||"No data shown"}</strong></div>)}</div>
   </ReportCard>
   {intel?.overview&&<ReportCard title="At a glance" description="A short research summary to help you understand this vehicle." eyebrow="RESEARCH SUMMARY"><InfoText value={intel.overview}/></ReportCard>}
   <ReportCard title="MOT history" description="Official MOT test outcomes, advisories and refusal notes returned by the API." eyebrow="02 · OFFICIAL TEST RECORDS">
    {motTaxLoading&&!motTax?<DataStatus>Retrieving official MOT and tax records from One Auto…</DataStatus>:motTax?.status==="complete"?
     motTests.length?motTests.map((test:any,i:number)=><article className="cw-info-box cw-mot-test" key={i}>
      <div className="cw-mot-test-head"><div><h3>{displayDate(test.testDate)}</h3><span>{test.expiryDate?"Expiry: "+displayDate(test.expiryDate):"No expiry date supplied"}</span></div><strong className={String(test.result).toUpperCase()==="PASS"?"cw-mot-pass":String(test.result).toUpperCase()==="FAIL"?"cw-mot-fail":"cw-mot-unknown"}>{test.result||"Result not supplied"}</strong></div>
      {test.mileage!==null&&test.mileage!==undefined&&<p className="cw-muted">Recorded mileage: {Number(test.mileage).toLocaleString("en-GB")} miles</p>}
      {test.comments?.length?<ul className="cw-short-list">{test.comments.map((item:any,j:number)=><li key={j}><b>{item.type||"MOT note"}:</b> {item.text}</li>)}</ul>:<p className="cw-muted">No refusal reasons or advisory comments supplied for this test.</p>}
     </article>):<DataStatus>The API lookup completed, but no MOT test records were returned for this registration.</DataStatus>
     :motTax?.status==="failed"?<><DataStatus>{motTax.error||"MOT and tax records could not be retrieved."}</DataStatus><button className="save-btn" onClick={loadMotTax} disabled={motTaxLoading}><RefreshCw size={14}/>{motTaxLoading?"Retrying…":"Retry MOT and tax lookup"}</button></>:<DataStatus>{motTaxLoading?"Retrieving official MOT and tax records…":"MOT records have not been retrieved yet."}</DataStatus>}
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
     <div className="cw-detail-grid">
      {[
       ["Dealer forecourt",valuation.values?.dealerForecourt],
       ["Trade retail",valuation.values?.tradeRetail],
       ["Private sale · clean",valuation.values?.privateClean],
       ["Private sale · average",valuation.values?.privateAverage],
       ["Part exchange",valuation.values?.partExchange],
       ["Auction",valuation.values?.auction],
       ["Trade average",valuation.values?.tradeAverage],
       ["Trade · poor",valuation.values?.tradePoor],
      ].filter(([,value])=>value!==null&&value!==undefined&&value!=="").map(([label,value])=><div className="cw-detail-cell" key={String(label)}><span>{label}</span><strong>{Number(value).toLocaleString("en-GB",{style:"currency",currency:"GBP",maximumFractionDigits:0})}</strong></div>)}
     </div>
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
   {intel?.inspectionFocus?.length>0&&<ReportCard title="Where to focus your inspection" description="Practical checks to carry out during a viewing; not confirmed faults." eyebrow="PRACTICAL VIEWING GUIDANCE">
    {intel.inspectionFocus.slice(0,5).map((item:any,i:number)=><article className="cw-finding-row" key={i}>
     <div className="cw-finding-main"><span className="cw-finding-index">{String(i+1).padStart(2,"0")}</span><div><h3>{item.area}</h3><p>{item.reason}</p></div></div>
     {item.checks?.length>0&&<details className="cw-finding-details"><summary>What to check</summary><ul className="cw-compact-list">{item.checks.slice(0,4).map((check:string,j:number)=><li key={j}>{check}</li>)}</ul></details>}
    </article>)}
   </ReportCard>}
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
   <ReportCard title="The good points" description="Potential strengths of this model based on the research sources." eyebrow="07 · VEHICLE STRENGTHS">
    {intel?.strengths?.length?<ul className="cw-short-list">{intel.strengths.slice(0,5).map((x:string,i:number)=><li key={i}>{x}</li>)}</ul>:<DataStatus>No researched strengths shown yet.</DataStatus>}
   </ReportCard>
   <ReportCard title="Issues recorded on this vehicle" description="Specific observations recorded in the MOT data returned for this registration." eyebrow="08 · VEHICLE-SPECIFIC EVIDENCE">
    {vehicleFindings.length?vehicleFindings.map((finding:any,i:number)=><article className="cw-info-box" key={i}><div className="cw-mot-test-head"><h3>{finding.type||"MOT observation"}</h3><span>{new Date(finding.date).toLocaleDateString("en-GB")}</span></div><InfoText value={finding.text}/><p className="cw-muted">Test result: {finding.result||"Not supplied"}</p></article>):<DataStatus>{motTax?.status==="complete"?"No advisory or refusal comments were returned in the MOT records supplied by the API.":"No vehicle-specific MOT findings can be shown until MOT data is available."}</DataStatus>}
   </ReportCard>
   <ReportCard title="Questions to ask the seller" description="Short questions to clarify condition, maintenance and supporting evidence." eyebrow="09 · COPY-READY QUESTIONS">
    {questions.length?questions.map((q:string,i:number)=><div className="cw-question-box" key={i}><span>{i+1}</span><p>{q}</p><button onClick={()=>copyQuestion(q,i)}><Copy size={14}/>{copied===i?"Copied":"Copy"}</button></div>):<DataStatus>No seller questions generated yet.</DataStatus>}
   </ReportCard>
   <ReportCard title="Negotiation considerations" description="Record your own observations, then use evidence to discuss the asking price." eyebrow="10 · PRICE AND NEGOTIATION">
    {intel?.negotiationPoints?.length?<><p className="cw-section-intro">Keep the discussion calm, factual and supported by evidence. Ask about each point before making an offer.</p><ul className="cw-short-list">{intel.negotiationPoints.slice(0,5).map((x:string,i:number)=><li key={i}>{x}</li>)}</ul></>:<DataStatus>Negotiation guidance has not been generated yet.</DataStatus>}
    <div className="cw-info-box cw-snag-panel">
     <div className="cw-snag-heading"><div><h3>Your vehicle snag list</h3><p>Add anything you have noticed on the car or in the advert. These are buyer observations, not confirmed mechanical diagnoses.</p></div><span>{snags.length}/20</span></div>
     <div className="cw-snag-entry">
      <input aria-label="Describe a vehicle snag" maxLength={240} value={snagDraft} onChange={e=>setSnagDraft(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();addSnag();}}} placeholder="e.g. Scuff on front passenger alloy" />
      <button type="button" onClick={addSnag} disabled={!snagDraft.trim()||snags.length>=20}>Add snag</button>
     </div>
     {snags.length?<ul className="cw-snag-list">{snags.map((snag:string,i:number)=><li key={i}><span>{snag}</span><button type="button" aria-label={"Remove snag "+(i+1)} onClick={()=>removeSnag(i)}>Remove</button></li>)}</ul>:<p className="cw-snag-empty">No snags added yet. Add cosmetic, interior, tyre, warning-light or mechanical concerns you have actually observed.</p>}
     <div className="cw-snag-save-row"><button type="button" className="save-btn" onClick={saveSnags} disabled={snagSaving}>{snagSaving?"Saving…":"Save snag list"}</button><span aria-live="polite">{snagSaveMessage}</span></div>
     <div className="cw-snag-generate-row"><button type="button" className="cw-primary cw-snag-generate" onClick={generateNegotiation} disabled={analysisLoading||vehicle.negotiationStatus==="pending"||snagSaving||snags.length===0}>{analysisLoading?"Starting AI research…":vehicle.negotiationStatus==="pending"?"AI research in progress…":"Generate AI repair & offer analysis"}</button><span>Uses your saved snags, available valuation and vehicle records</span></div>
     {analysisError&&<DataStatus>{analysisError}</DataStatus>}
     {vehicle.negotiationStatus==="pending"&&<DataStatus>AI is researching UK repair costs and preparing your negotiation analysis. This can take a little while; you can leave this page open.</DataStatus>}
     {vehicle.negotiationStatus==="failed"&&<button type="button" className="save-btn" onClick={generateNegotiation} disabled={analysisLoading}>Retry AI analysis</button>}
     <p className="cw-muted">AI estimates are evidence-led guidance, not garage quotations or confirmed diagnoses. Unsupported costs and offer figures will be left blank.</p>
    </div>
    {negotiationAnalysis&&<div className="cw-info-box cw-negotiation-results">
     <div className="cw-snag-heading"><div><h3>AI snag & negotiation analysis</h3><InfoText value={negotiationAnalysis.summary}/></div><span>{negotiationAnalysis.researchedAt?displayDate(negotiationAnalysis.researchedAt):"Research complete"}</span></div>
     {negotiationAnalysis.snagAssessments?.map((item:any,i:number)=><article className="cw-cost-row" key={i}>
      <h4>{item.snag}</h4><InfoText value={item.interpretation}/>
      <div className="cw-cost-values">{item.repairLow!==null&&item.repairHigh!==null?<strong>{Number(item.repairLow).toLocaleString("en-GB",{style:"currency",currency:"GBP",maximumFractionDigits:0})} – {Number(item.repairHigh).toLocaleString("en-GB",{style:"currency",currency:"GBP",maximumFractionDigits:0})}</strong>:<strong>Cost not reliably priced</strong>}<span>{item.confidence==="supported"?"Source-supported":item.confidence==="indicative"?"Indicative estimate":"Unpriced"}</span></div>
      <p className="cw-muted">{item.costBasis}</p>
      {item.sourceUrls?.map((url:string,j:number)=><a className="cw-cost-source" href={url} target="_blank" rel="noreferrer" key={j}>Repair cost source {j+1} <ExternalLink size={12}/></a>)}
     </article>)}
     <h4 className="cw-offer-title">Suggested negotiation position</h4>
     <div className="cw-detail-grid">
      {[
       ["Opening offer",negotiationAnalysis.openingOffer],
       ["Target purchase price",negotiationAnalysis.targetPrice],
       ["Maximum price",negotiationAnalysis.maximumPrice]
      ].map(([label,value])=><div className="cw-detail-cell" key={String(label)}><span>{label}</span><strong>{value===null||value===undefined?"Not enough evidence":Number(value).toLocaleString("en-GB",{style:"currency",currency:"GBP",maximumFractionDigits:0})}</strong></div>)}
     </div>
     <InfoText value={negotiationAnalysis.valuationContext}/><InfoText value={negotiationAnalysis.offerRationale}/>
     <div className="cw-negotiation-script"><b>Suggested message to the seller</b><p>{negotiationAnalysis.negotiationMessage}</p><button type="button" onClick={()=>copyQuestion(negotiationAnalysis.negotiationMessage,99)}><Copy size={14}/>{copied===99?"Copied":"Copy message"}</button></div>
     {negotiationAnalysis.limitations?.length>0&&<><b>Important limitations</b><ul className="cw-short-list">{negotiationAnalysis.limitations.map((item:string,i:number)=><li key={i}>{item}</li>)}</ul></>}
     {negotiationAnalysis.sources?.length>0&&<div className="cw-cost-sources"><b>Research sources</b>{negotiationAnalysis.sources.map((source:any,i:number)=><a href={source.url} target="_blank" rel="noreferrer" key={i}>{source.title||source.url} <ExternalLink size={12}/><small>{source.relevance}</small></a>)}</div>}
     <button type="button" className="save-btn" onClick={generateNegotiation} disabled={analysisLoading||vehicle.negotiationStatus==="pending"}>{analysisLoading?"Starting…":"Refresh AI analysis"}</button>
    </div>}
   </ReportCard>
   <ReportCard title="Additional links and research sources" description="Sources used to prepare the model research and buyer guidance." eyebrow="11 · SOURCES">
    {sources.length?<div className="cw-source-list">{sources.map((s:any,i:number)=><a key={i} href={s.url} target="_blank" rel="noreferrer"><span>{s.title||"Research source"}</span><ExternalLink size={15}/></a>)}</div>:<DataStatus>No additional links shown.</DataStatus>}
    {intel?.researchedAt&&<p className="cw-muted">Research generated {new Date(intel.researchedAt).toLocaleDateString("en-GB")}.</p>}
   </ReportCard>
   <div className="cw-report-footnote"><b>Important:</b> A missing data result is not a clean result. General model research does not diagnose this individual vehicle. Have safety-critical concerns checked by a qualified specialist.</div>
  </div>
 </main>;
}
