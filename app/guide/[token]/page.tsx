"use client";
import {useEffect,useState} from "react";
import {useParams} from "next/navigation";
import {CheckCircle2,Printer,ExternalLink,Copy,RefreshCw} from "lucide-react";

type AnyRecord=Record<string,any>;
function ReportCard({title,eyebrow,children}:{title:string;eyebrow?:string;children:React.ReactNode}){
 return <section className="cw-report-card"><div className="cw-card-eyebrow">{eyebrow||"COVERWISE REPORT"}</div><h2>{title}</h2><div className="cw-card-content">{children}</div></section>;
}
function DataStatus({children="No data shown"}:{children?:React.ReactNode}){
 return <p className="cw-empty-state">{children}</p>;
}
export default function GuidePage(){
 const {token}=useParams<{token:string}>();
 const [vehicle,setVehicle]=useState<AnyRecord>({});
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState("");
 const [retrying,setRetrying]=useState(false);
 const [copied,setCopied]=useState<number|null>(null);
 async function load(){
  const r=await fetch("/api/guides/"+token,{cache:"no-store"});
  const d=await r.json();
  if(!r.ok)throw new Error(d.error||"Guide could not be loaded.");
  setVehicle(d.vehicle||{});
 }
 useEffect(()=>{load().catch(e=>setError(e.message)).finally(()=>setLoading(false));},[token]);
 useEffect(()=>{
  if(loading||vehicle.intelligenceStatus!=="pending")return;
  const t=window.setInterval(()=>{load().catch(()=>{});},5000);
  return()=>window.clearInterval(t);
 },[loading,vehicle.intelligenceStatus,token]);
 async function retryResearch(){
  setRetrying(true);
  try{const r=await fetch("/api/guides/"+token,{method:"POST"});const d=await r.json();if(!r.ok)throw new Error(d.error||"Research could not be restarted.");setVehicle(v=>({...v,intelligenceStatus:d.status||"pending",intelligenceError:null}));}
  catch(e){setVehicle(v=>({...v,intelligenceStatus:"failed",intelligenceError:e instanceof Error?e.message:"Research could not be restarted."}));}
  finally{setRetrying(false);}
 }
 async function copyQuestion(q:string,i:number){
  try{await navigator.clipboard.writeText(q);setCopied(i);window.setTimeout(()=>setCopied(null),1800);}
  catch{setCopied(null);}
 }
 if(loading)return <div className="loading-screen">Preparing your Buyer's Safety Guide…</div>;
 if(error)return <div className="loading-screen"><div className="error-panel"><h2>Guide unavailable</h2><p>{error}</p><a href="/">Return to CoverWise</a></div></div>;
 const intel=vehicle.intelligence;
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
   <ReportCard title="Vehicle overview" eyebrow="01 · CONFIRMED VEHICLE DETAILS">
    <div className="cw-detail-grid">{[["Vehicle",vehicleName],["Registration",vehicle.registration],["Engine",vehicle.engine],["Fuel",vehicle.fuel],["Transmission",vehicle.transmission],["Body type",vehicle.bodyType],["Colour",vehicle.colour],["First registered",vehicle.firstRegistrationDate],["Asking price",price]].map(([k,v])=><div className="cw-detail-cell" key={k}><span>{k}</span><strong>{v||"No data shown"}</strong></div>)}</div>
   </ReportCard>
   <ReportCard title="MOT history" eyebrow="02 · OFFICIAL TEST RECORDS"><DataStatus>No MOT data shown. MOT history integration is the next development stage.</DataStatus></ReportCard>
   <ReportCard title="MOT mileage history" eyebrow="03 · RECORDED TEST MILEAGES"><DataStatus>No MOT mileage data shown. The mileage graph will appear when test readings are connected.</DataStatus></ReportCard>
   <ReportCard title="Tax status" eyebrow="04 · DVLA STATUS"><DataStatus>No tax data shown. Tax status integration is not yet connected.</DataStatus></ReportCard>
   <ReportCard title="Vehicle recalls" eyebrow="05 · SAFETY RECALL INFORMATION"><DataStatus>No recall data shown. This does not mean the vehicle has no outstanding recalls.</DataStatus></ReportCard>
   {vehicle.buyerDescription&&<ReportCard title="Information supplied with the advert" eyebrow="BUYER-SUPPLIED · NOT VERIFIED"><p>{vehicle.buyerDescription}</p><p className="cw-muted">This is supplied information, not independently verified fact.</p></ReportCard>}
   <ReportCard title="Common issues to understand" eyebrow="06 · MODEL-SPECIFIC RESEARCH">
    {intel ? (
     issues.length ? (
      issues.map((x:any,i:number)=>(
       <article className="cw-info-box" key={i}>
        <h3>{i+1}. {x.title}</h3>
        <p>{x.appliesTo}</p>
        <div className="cw-info-sub"><b>What to look for</b><p>{x.symptoms}</p></div>
        <div className="cw-info-sub"><b>Buyer check</b><p>{x.buyerCheck}</p></div>
        <div className="cw-info-meta">Evidence: {x.evidenceLevel} · Potential consequence: {x.consequence}</div>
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
   <ReportCard title="The good points" eyebrow="07 · VEHICLE STRENGTHS">
    {intel?.strengths?.length?<ul className="cw-short-list">{intel.strengths.slice(0,5).map((x:string,i:number)=><li key={i}>{x}</li>)}</ul>:<DataStatus>No researched strengths shown yet.</DataStatus>}
   </ReportCard>
   <ReportCard title="Issues recorded on this vehicle" eyebrow="08 · VEHICLE-SPECIFIC EVIDENCE">
    <DataStatus>No vehicle-specific MOT findings shown. This section will only include genuine recorded advisories or failures once MOT data is connected.</DataStatus>
   </ReportCard>
   <ReportCard title="Questions to ask the seller" eyebrow="09 · COPY-READY QUESTIONS">
    {questions.length?questions.map((q:string,i:number)=><div className="cw-question-box" key={i}><span>{i+1}</span><p>{q}</p><button onClick={()=>copyQuestion(q,i)}><Copy size={14}/>{copied===i?"Copied":"Copy"}</button></div>):<DataStatus>No seller questions generated yet.</DataStatus>}
   </ReportCard>
   <ReportCard title="Negotiation considerations" eyebrow="10 · PRICE AND NEGOTIATION">
    {intel?.negotiationPoints?.length?<><p className="cw-section-intro">Keep the discussion calm, factual and supported by evidence. Ask about each point before making an offer.</p><ul className="cw-short-list">{intel.negotiationPoints.slice(0,5).map((x:string,i:number)=><li key={i}>{x}</li>)}</ul></>:<DataStatus>Negotiation guidance has not been generated yet.</DataStatus>}
    <div className="cw-info-box cw-negotiation-placeholder"><h3>Snag list and adjusted target price</h3><p>A priced snag list, repair allowances and a reasoned target offer will be added in the negotiation development stage. No repair costs or target price are being assumed at this stage.</p></div>
   </ReportCard>
   <ReportCard title="Additional links and research sources" eyebrow="11 · SOURCES">
    {sources.length?<div className="cw-source-list">{sources.map((s:any,i:number)=><a key={i} href={s.url} target="_blank" rel="noreferrer"><span>{s.title||"Research source"}</span><ExternalLink size={15}/></a>)}</div>:<DataStatus>No additional links shown.</DataStatus>}
    {intel?.researchedAt&&<p className="cw-muted">Research generated {new Date(intel.researchedAt).toLocaleDateString("en-GB")}.</p>}
   </ReportCard>
   <div className="cw-report-footnote"><b>Important:</b> A missing data result is not a clean result. General model research does not diagnose this individual vehicle. Have safety-critical concerns checked by a qualified specialist.</div>
  </div>
 </main>;
}
