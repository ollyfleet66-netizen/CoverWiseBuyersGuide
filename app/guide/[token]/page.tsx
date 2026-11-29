"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Check, CheckCircle2, ChevronLeft, ChevronRight, Download, Save, ShieldCheck, AlertTriangle, ExternalLink } from "lucide-react";
import { sections } from "@/lib/sections";

type Answer = { status: "pass" | "attention" | "fail" | "na"; note: string };
type Answers = Record<string, Answer>;
type Fault = { title: string; relevance: string; evidence: string; symptoms: string; practicalCheck: string; specialistCheck: string; consequence: string };
type Intelligence = { status: string; researchedAt: string; vehicleMatch: string; overview: string; goodPoints: string[]; commonFaults: Fault[]; vehicleSpecificIssues: { title: string; detail: string; source: string; date: string }[]; valuation: { currency: string; low: number | null; fair: number | null; high: number | null; askingPrice: number | null; assessment: string; sampleSize: number; mileageAdjusted: boolean; comparables: { title: string; price: number; mileage: number | null; year: string; url: string }[] }; motAnalysis: { summary: string; timeline: { date: string; result: string; mileage: number | null; defects: string[]; advisories: string[] }[]; mileageTrend: string; recurringPatterns: string[]; possibleOutstandingItems: string[]; dataLimitations: string[] }; sellerQuestions: string[]; inspectionItems: { area: string; check: string; resultOptions: string[] }[]; limitations: string[]; sources: { title: string; url: string; sourceType: string }[] };

export default function GuidePage() {
  const { token } = useParams<{ token: string }>();
  const [vehicle, setVehicle] = useState<Record<string, any>>({});
  const [answers, setAnswers] = useState<Answers>({});
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [researchBusy, setResearchBusy] = useState(false);
  const [researchError, setResearchError] = useState("");

  useEffect(() => {
    fetch("/api/guides/" + token).then(async r => {
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      setVehicle(d.vehicle || {});
      setAnswers(d.answers || {});
    }).catch(e => setError(e.message)).finally(() => setLoading(false));
  }, [token]);

  useEffect(() => {
    if (loading || vehicle.intelligenceStatus !== "pending") return;
    const timer = window.setInterval(async () => {
      try {
        const response = await fetch("/api/guides/" + token);
        if (!response.ok) return;
        const data = await response.json();
        if (data.vehicle?.intelligenceStatus === "complete" || data.vehicle?.intelligenceStatus === "failed") {
          setVehicle(data.vehicle);
          window.clearInterval(timer);
        }
      } catch {}
    }, 5000);
    return () => window.clearInterval(timer);
  }, [loading, vehicle.intelligenceStatus, token]);

  async function retryResearch() {
    setResearchBusy(true); setResearchError("");
    try {
      const response = await fetch("/api/guides/" + token, { method: "POST" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "AI research failed.");
      const refreshed = await fetch("/api/guides/" + token);
      if (refreshed.ok) setVehicle((await refreshed.json()).vehicle || {});
    } catch (e) { setResearchError(e instanceof Error ? e.message : "Research failed. Please try again."); setVehicle(old => ({...old,intelligenceStatus:"failed"})); }
    finally { setResearchBusy(false); }
  }

  const section = sections[index];
  const intelligence = vehicle.intelligence as Intelligence | null;
  const total = sections.reduce((n, s) => n + s.items.length, 0);
  const completed = Object.keys(answers).filter(k => answers[k]?.status).length;
  const progress = Math.round(completed / total * 100);
  const mileagePoints = (intelligence?.motAnalysis.timeline || []).filter((event) => typeof event.mileage === "number" && Number.isFinite(event.mileage)).map((event) => ({ date: event.date, mileage: event.mileage as number })).sort((a,b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  const mileageMax = mileagePoints.length ? Math.max(...mileagePoints.map(p => p.mileage)) : 0;
  const mileageMin = mileagePoints.length ? Math.min(...mileagePoints.map(p => p.mileage)) : 0;
  const mileageRange = Math.max(1, mileageMax - mileageMin);
  const mileageCoords = mileagePoints.map((p,i) => ({ ...p, x: mileagePoints.length < 2 ? 50 : 44 + i * (512 / (mileagePoints.length - 1)), y: 150 - ((p.mileage - mileageMin) / mileageRange) * 112 }));
  const peakMileage = mileagePoints.find(p => p.mileage === mileageMax);

  function update(key: string, patch: Partial<Answer>) {
    setAnswers(old => ({ ...old, [key]: { status: old[key]?.status || "na", note: old[key]?.note || "", ...patch } }));
    setSaved(false);
  }
  async function save() {
    setSaving(true);
    try {
      const r = await fetch("/api/guides/" + token, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ answers }) });
      if (!r.ok) throw new Error("Save failed");
      setSaved(true);
    } catch { setError("We couldn't save your progress. Please try again."); }
    finally { setSaving(false); }
  }
  useEffect(() => {
    if (loading || error) return;
    const t = setTimeout(() => {
      fetch("/api/guides/" + token, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ answers }) }).then(r => { if (r.ok) setSaved(true); }).catch(() => {});
    }, 1200);
    return () => clearTimeout(t);
  }, [answers, token, loading, error]);

  if (loading) return <div className="loading-screen">Loading your secure guide…</div>;
  if (error) return <div className="loading-screen"><div className="error-panel"><ShieldCheck size={30}/><h2>We can't open this guide</h2><p>{error}</p><a href="/">Return home</a></div></div>;

  const statuses = ["pass", "attention", "fail", "na"] as const;
  const spec = [
    ["Year", vehicle.year], ["Fuel", vehicle.fuel], ["Engine", vehicle.engine],
    ["Transmission", vehicle.transmission], ["Colour", vehicle.colour], ["Body type", vehicle.bodyType],
    ["MOT due", vehicle.motDue], ["Latest MOT", vehicle.latestMot]
  ].filter((x) => x[1]);

  return <main className="guide-shell">
    <header className="topbar"><a className="brand" href="/"><span className="brand-mark">C</span><span>coverwise<span className="brand-dot">.</span></span></a><div className="save-state">{saved ? <><CheckCircle2 size={15}/> All changes saved</> : <><Save size={15}/> {saving ? "Saving…" : "Auto-saving"}</>}</div></header>
    <div className="guide-layout">
      <aside className="guide-sidebar">
        <div className="side-label">YOUR INSPECTION</div>
        <div className="vehicle-mini"><div className="vehicle-icon">🚘</div><div><b>{[vehicle.make, vehicle.model].filter(Boolean).join(" ") || "Your vehicle"}</b><small>{vehicle.registration || "Vehicle guide"} {vehicle.year ? "· " + vehicle.year : ""}</small></div></div>
        <div className="progress-copy"><span>Overall progress</span><b>{progress}%</b></div><div className="progress-track"><span style={{ width: progress + "%" }}/></div>
        <nav className="section-nav">{sections.map((s, i) => <button key={s.id} className={i === index ? "active" : ""} onClick={() => setIndex(i)}><span className="nav-number">{String(i + 1).padStart(2, "0")}</span><span>{s.title}</span>{s.items.every((_, j) => answers[s.id + "-" + j]?.status) ? <Check size={15}/> : null}</button>)}</nav>
        <button className="export-btn" onClick={() => window.print()}><Download size={16}/> Export PDF</button>
      </aside>
      <section className="guide-content">
        <div className="guide-kicker">COVERWISE VEHICLE INTELLIGENCE</div>
        <h1 style={{fontFamily:"Georgia",fontSize:34,margin:"12px 0"}}>{[vehicle.make, vehicle.model].filter(Boolean).join(" ") || "Vehicle report"}</h1>
        <div className="vehicle-banner"><div><small>REGISTRATION</small><b>{vehicle.registration || "Not supplied"}</b></div><div><small>YEAR</small><b>{vehicle.year || "Not confirmed"}</b></div><div><small>ASKING PRICE</small><b>{vehicle.price || "Not supplied"}</b></div></div>
        <section className="check-item" style={{marginBottom:18}}>
          <h2 style={{fontFamily:"Georgia",fontSize:23}}>Vehicle specification</h2>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(135px,1fr))",gap:14}}>
            {spec.map(([label,value])=><div key={String(label)}><small style={{color:"#718080",fontSize:10,textTransform:"uppercase"}}>{label}</small><div style={{fontWeight:700,fontSize:13,marginTop:4}}>{String(value)}</div></div>)}
          </div>
        </section>
        {intelligence ? <>
          <div className="guide-kicker" style={{marginTop:30}}>MODEL-SPECIFIC RESEARCH · {intelligence.status.toUpperCase()}</div>
          <section className="check-item" style={{marginTop:12}}>
            <h2 style={{fontFamily:"Georgia",fontSize:23}}>Vehicle overview</h2><p style={{fontSize:13,lineHeight:1.7}}>{intelligence.overview}</p>
            <p style={{fontSize:11,color:"#718080"}}>{intelligence.vehicleMatch}</p>
          </section>
          <section style={{marginTop:24}}>
            <h2 style={{fontFamily:"Georgia",fontSize:23}}>Market valuation</h2>
            <article className="check-item">
              <p style={{fontSize:12,lineHeight:1.6}}>{intelligence.valuation.assessment}</p>
              <div style={{display:"grid",gridTemplateColumns:"repeat(3,minmax(0,1fr))",gap:10,marginTop:14}}>
                {[["Low",intelligence.valuation.low,"#b45309","#fff7ed"],["Fair",intelligence.valuation.fair,"#167044","#edf8f0"],["High",intelligence.valuation.high,"#2563a6","#eff6ff"]].map(([label,value,color,bg])=><div key={String(label)} style={{background:String(bg),border:"1px solid "+String(color)+"30",borderRadius:12,padding:14}}><small style={{color:String(color),fontWeight:800,letterSpacing:".06em"}}>{String(label)} MARKET GUIDE</small><div style={{fontWeight:900,fontSize:21,marginTop:6,color:String(color)}}>{typeof value==="number"?new Intl.NumberFormat("en-GB",{style:"currency",currency:intelligence.valuation.currency||"GBP",maximumFractionDigits:0}).format(value):"Unavailable"}</div></div>)}
              </div>
              <p style={{fontSize:11,color:"#718080",marginTop:12}}>Based on {intelligence.valuation.sampleSize} comparable listings found. {intelligence.valuation.mileageAdjusted?"Mileage considered in comparison.":"Mileage adjustment not established."} Advertised prices, not confirmed sale prices.</p>
              {intelligence.valuation.comparables.length>0&&<div style={{display:"grid",gap:7,marginTop:12}}>{intelligence.valuation.comparables.map((c,i)=><a key={i} href={c.url} target="_blank" rel="noreferrer" style={{fontSize:12,color:"#1d6a58"}}>{c.title} · {new Intl.NumberFormat("en-GB",{style:"currency",currency:"GBP",maximumFractionDigits:0}).format(c.price)} · {c.mileage?c.mileage.toLocaleString("en-GB")+" miles":"Mileage unavailable"} <ExternalLink size={11} style={{display:"inline"}}/></a>)}</div>}
            </article>
          </section>
          <section style={{marginTop:24}}>
            <h2 style={{fontFamily:"Georgia",fontSize:23}}>MOT and mileage history</h2>
            <article className="check-item">
              <p style={{fontSize:13,lineHeight:1.65}}>{intelligence.motAnalysis.summary}</p>
              <p style={{fontSize:12,lineHeight:1.65}}><b>Mileage trend:</b> {intelligence.motAnalysis.mileageTrend}</p>
              <div style={{display:"grid",gap:13,marginTop:18}}>
                {intelligence.motAnalysis.timeline.map((event,i)=>{const failed=event.result.toLowerCase().includes("fail");const passed=event.result.toLowerCase().includes("pass");return <article key={i} style={{background:"#fff",border:"1px solid #dfe8e2",borderRadius:13,padding:"17px 19px",boxShadow:"0 3px 12px rgba(25,55,40,.04)"}}>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap",marginBottom:12}}><div><div style={{fontSize:11,color:"#718080",fontWeight:700,letterSpacing:".08em"}}>MOT TEST · {event.date}</div><div style={{fontSize:17,fontWeight:800,color:"#172b2b",marginTop:4}}>{event.mileage!==null?event.mileage.toLocaleString("en-GB")+" miles":"Mileage not recorded"}</div></div><span style={{borderRadius:30,padding:"7px 12px",fontSize:12,fontWeight:800,background:failed?"#fff0ef":passed?"#e9f6ed":"#f1f3f2",color:failed?"#b42318":passed?"#237a42":"#52615a"}}>{event.result}</span></div>
                  {event.advisories.length>0&&<div style={{background:"#fff8eb",border:"1px solid #f3d9a8",borderRadius:9,padding:"11px 13px",marginTop:9}}><div style={{fontSize:13,fontWeight:800,color:"#b96b08",marginBottom:5}}>ADVISORIES</div>{event.advisories.map((item,j)=><p key={j} style={{fontSize:14,lineHeight:1.55,color:"#202923",margin:"4px 0"}}>{item}</p>)}</div>}
                  {event.defects.length>0&&<div style={{background:"#fff1f0",border:"1px solid #f0c4c0",borderRadius:9,padding:"11px 13px",marginTop:9}}><div style={{fontSize:13,fontWeight:800,color:"#c12d26",marginBottom:5}}>FAILURES / DEFECTS</div>{event.defects.map((item,j)=><p key={j} style={{fontSize:14,lineHeight:1.55,color:"#202923",margin:"4px 0"}}>{item}</p>)}</div>}
                  {event.advisories.length===0&&event.defects.length===0&&<div style={{background:"#f0f8f2",borderRadius:8,padding:"10px 12px",fontSize:13,color:"#267342",fontWeight:700}}>No advisories or defects recorded for this test.</div>}
                </article>})}
              </div>
              {intelligence.motAnalysis.recurringPatterns.length>0&&<><b style={{fontSize:13}}>Recurring patterns</b><ul style={{fontSize:12,lineHeight:1.6,paddingLeft:20}}>{intelligence.motAnalysis.recurringPatterns.map((x,i)=><li key={i}>{x}</li>)}</ul></>}
              {intelligence.motAnalysis.possibleOutstandingItems.length>0&&<><b style={{fontSize:13}}>Items to verify with the seller</b><ul style={{fontSize:12,lineHeight:1.6,paddingLeft:20}}>{intelligence.motAnalysis.possibleOutstandingItems.map((x,i)=><li key={i}>{x}</li>)}</ul></>}
              {mileagePoints.length>0&&<div style={{marginTop:22,background:"#f7faf7",border:"1px solid #dfe9e1",borderRadius:13,padding:"17px 16px"}}><div style={{display:"flex",justifyContent:"space-between",gap:10,flexWrap:"wrap",alignItems:"start"}}><div><h3 style={{fontSize:18,fontWeight:800,margin:0}}>Mileage timeline</h3><p style={{fontSize:12,color:"#718080",margin:"5px 0 0"}}>Recorded MOT odometer readings across the vehicle's history</p></div><div style={{textAlign:"right"}}><div style={{fontSize:10,color:"#718080",fontWeight:700}}>HIGHEST RECORDED</div><div style={{fontSize:20,color:"#1d6a58",fontWeight:900}}>{mileageMax.toLocaleString("en-GB")} mi</div><div style={{fontSize:10,color:"#718080"}}>{peakMileage?.date}</div></div></div><svg viewBox="0 0 600 190" role="img" aria-label="MOT mileage timeline chart" style={{width:"100%",height:"auto",marginTop:12,overflow:"visible"}}><line x1="35" y1="150" x2="570" y2="150" stroke="#cbd8ce"/><line x1="35" y1="94" x2="570" y2="94" stroke="#e0e8e2" strokeDasharray="4 5"/><line x1="35" y1="38" x2="570" y2="38" stroke="#e0e8e2" strokeDasharray="4 5"/><polyline points={mileageCoords.map(p=>p.x+","+p.y).join(" ")} fill="none" stroke="#24835a" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>{mileageCoords.map((p,i)=><g key={i}><circle cx={p.x} cy={p.y} r={p.mileage===mileageMax?6:4} fill={p.mileage===mileageMax?"#d97706":"#24835a"} stroke="#fff" strokeWidth="2"/><text x={p.x} y={p.y-11} textAnchor="middle" fontSize="10" fontWeight="700" fill="#263a30">{p.mileage.toLocaleString("en-GB")}</text><text x={p.x} y="171" textAnchor="middle" fontSize="10" fill="#718080">{p.date.slice(-4)}</text></g>)}</svg><p style={{fontSize:11,color:"#718080",lineHeight:1.5,margin:"4px 0 0"}}>The highest recorded reading is highlighted, even if a later test shows a lower figure. A drop or unusual change should be checked against original MOT records; it is not automatically proof of tampering.</p></div>}
              {intelligence.motAnalysis.dataLimitations.length>0&&<p style={{fontSize:11,color:"#718080"}}>History limitations: {intelligence.motAnalysis.dataLimitations.join("; ")}</p>}
            </article>
          </section>
          <section style={{marginTop:24}}>
            <h2 style={{fontFamily:"Georgia",fontSize:23}}>What owners value</h2>
            <div className="check-list">{intelligence.goodPoints.map((point,i)=><article className="check-item" key={i}><b style={{fontSize:13}}>✓ {point}</b></article>)}</div>
          </section>
          <section style={{marginTop:24}}>
            <h2 style={{fontFamily:"Georgia",fontSize:23}}>Known issues to investigate</h2>
            <p style={{fontSize:11,color:"#718080"}}>These are model-level risks, not faults confirmed on this individual vehicle.</p>
            <div className="check-list">{intelligence.commonFaults.map((fault,i)=><article className="check-item" key={i}>
              <div style={{display:"flex",justifyContent:"space-between",gap:10,alignItems:"start"}}><b style={{fontSize:14}}>{i+1}. {fault.title}</b><span className="lock-pill">{fault.evidence}</span></div>
              <p style={{fontSize:11,color:"#718080",margin:"8px 0"}}>{fault.relevance}</p>
              <p style={{fontSize:12,lineHeight:1.6}}><b>Symptoms:</b> {fault.symptoms}</p>
              <p style={{fontSize:12,lineHeight:1.6}}><b>Practical buyer check:</b> {fault.practicalCheck}</p>
              <p style={{fontSize:12,lineHeight:1.6}}><b>Specialist check:</b> {fault.specialistCheck}</p>
              <p style={{fontSize:12,lineHeight:1.6,marginBottom:0}}><b>Potential consequence:</b> {fault.consequence}</p>
            </article>)}</div>
          </section>
          {intelligence.vehicleSpecificIssues?.length>0&&<section style={{marginTop:24}}><h2 style={{fontFamily:"Georgia",fontSize:23}}>Issues flagged on this vehicle</h2><p style={{fontSize:12,color:"#718080",lineHeight:1.6}}>These points come from this vehicle's supplied records, not general model research. An MOT advisory is not proof that the issue remains unresolved.</p><div style={{display:"grid",gap:10}}>{intelligence.vehicleSpecificIssues.map((issue,i)=><article key={i} className="check-item" style={{borderLeft:"4px solid #d97706",padding:16}}><b style={{fontSize:15}}>{issue.title}</b><p style={{fontSize:14,lineHeight:1.6,color:"#26352d",margin:"8px 0"}}>{issue.detail}</p><small style={{color:"#718080"}}>{[issue.date,issue.source].filter(Boolean).join(" · ")}</small></article>)}</div></section>}
          <section style={{marginTop:24}}>
            <h2 style={{fontFamily:"Georgia",fontSize:23}}>Questions to ask the seller</h2>
            <ol style={{paddingLeft:24,lineHeight:1.75,fontSize:15,fontWeight:700,color:"#24352c"}}>{intelligence.sellerQuestions.map((q,i)=><li key={i} style={{padding:"8px 0 8px 5px",borderBottom:"1px solid #e8eee9"}}>{q}</li>)}</ol>
          </section>
          <section style={{marginTop:24}}>
            <h2 style={{fontFamily:"Georgia",fontSize:23}}>Tailored inspection points</h2>
            <div className="check-list">{intelligence.inspectionItems.map((item,i)=><article className="check-item" key={i}><b style={{fontSize:13}}>{item.area}</b><p style={{fontSize:12,margin:"7px 0"}}>{item.check}</p><small style={{color:"#718080"}}>Record: {item.resultOptions.join(" · ")}</small></article>)}</div>
          </section>
          {intelligence.limitations.length>0&&<section className="check-item" style={{marginTop:22}}><h3 style={{fontSize:14}}><AlertTriangle size={15} style={{display:"inline",verticalAlign:"middle"}}/> Research limitations</h3><ul style={{paddingLeft:20,fontSize:11,lineHeight:1.7}}>{intelligence.limitations.map((x,i)=><li key={i}>{x}</li>)}</ul></section>}
          <section style={{marginTop:24}}><h2 style={{fontFamily:"Georgia",fontSize:23}}>Research sources</h2><div style={{display:"grid",gap:8}}>{intelligence.sources.map((source,i)=><a key={i} href={source.url} target="_blank" rel="noreferrer" style={{fontSize:11,color:"#1d6a58",display:"flex",gap:7,alignItems:"center"}}>{source.title} <ExternalLink size={12}/></a>)}</div><small style={{color:"#718080"}}>Research generated {new Date(intelligence.researchedAt).toLocaleDateString("en-GB")}. Verify important details independently.</small></section>
        </> : <section className="check-item" style={{marginTop:20}}><h2 style={{fontFamily:"Georgia",fontSize:22}}>{vehicle.intelligenceStatus === "failed" ? "AI research needs attention" : "Vehicle research in progress"}</h2><p style={{fontSize:13,lineHeight:1.6}}>{vehicle.intelligenceStatus === "failed" ? "The AI research request did not complete. Your vehicle details are saved, and you can retry without creating another lookup." : "Your report is ready. CoverWise is researching this exact vehicle configuration now. This section will update automatically when the research is complete."}</p>{researchError && <p className="error">{researchError}</p>}<button type="button" className="save-btn" disabled={researchBusy || vehicle.intelligenceStatus === "pending"} onClick={retryResearch}>{researchBusy ? "Researching vehicle…" : vehicle.intelligenceStatus === "pending" ? "Research running…" : "Retry AI research"}</button><p style={{fontSize:11,color:"#718080"}}>Do not treat the generic inspection checklist as a substitute for vehicle-specific research.</p></section>}
        <div style={{borderTop:"1px solid #e5ebe7",marginTop:35,paddingTop:28}}>
          <div className="guide-kicker">YOUR OWN INSPECTION</div>
          <div className="guide-heading"><div><h1>{section.title}</h1><p>{section.subtitle}</p></div><div className="step-count">{index+1}<span>/{sections.length}</span></div></div>
          <div className="checklist-heading"><h2>Inspection checklist</h2><span>{section.items.filter((_,j)=>answers[section.id+"-"+j]?.status).length} of {section.items.length} recorded</span></div>
          <div className="check-list">{section.items.map((item,j)=>{const key=section.id+"-"+j;const a=answers[key]||{status:"na",note:""};return <article className="check-item" key={key}><div className="check-title"><span>{String(j+1).padStart(2,"0")}</span><b>{item}</b></div><div className="status-options">{statuses.map(st=><button key={st} className={"status "+st+(a.status===st&&answers[key]?" selected":"")} onClick={()=>update(key,{status:st})}>{st==="pass"?"Good":st==="attention"?"Check":st==="fail"?"Issue":"N/A"}</button>)}</div><textarea placeholder="Add observations, measurements or notes…" value={a.note} onChange={e=>update(key,{note:e.target.value})}/></article>})}</div>
          <div className="guide-actions"><button className="back-btn" disabled={index===0} onClick={()=>setIndex(i=>i-1)}><ChevronLeft size={17}/> Previous</button><button className="save-btn" onClick={save}><Save size={16}/> Save progress</button><button className="next-btn" onClick={()=>{save();setIndex(i=>Math.min(sections.length-1,i+1));}}>{index===sections.length-1?"Finish review":"Next section"}<ChevronRight size={17}/></button></div>
          <div className="guide-disclaimer"><ShieldCheck size={16}/> Model-level research is not a diagnosis of this individual car. The checklist is not a substitute for a professional inspection.</div>
        </div>
      </section>
    </div>
  </main>;
}
