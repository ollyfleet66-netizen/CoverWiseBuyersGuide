"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Check, CheckCircle2, ChevronLeft, ChevronRight, Download, Save, ShieldCheck, AlertTriangle, ExternalLink } from "lucide-react";
import { sections } from "@/lib/sections";
import RunningCostEstimator from "./running-cost-estimator";

type Answer = { status: "pass" | "attention" | "fail" | "na"; note: string };
type Answers = Record<string, Answer>;
type Fault = { title: string; relevance: string; evidence: string; symptoms: string; practicalCheck: string; specialistCheck: string; consequence: string };
type Intelligence = { status: string; researchedAt: string; vehicleMatch: string; overview: string; goodPoints: string[]; commonFaults: Fault[]; vehicleSpecificIssues: { title: string; detail: string; source: string; date: string }[]; valuation: { currency: string; low: number | null; fair: number | null; high: number | null; askingPrice: number | null; assessment: string; sampleSize: number; mileageAdjusted: boolean; comparables: { title: string; price: number; mileage: number | null; year: string; url: string }[] }; motAnalysis: { summary: string; timeline: { date: string; result: string; mileage: number | null; defects: string[]; advisories: string[] }[]; mileageTrend: string; recurringPatterns: string[]; possibleOutstandingItems: string[]; dataLimitations: string[] }; sellerQuestions: string[]; inspectionItems: { area: string; check: string; resultOptions: string[] }[]; limitations: string[]; sources: { title: string; url: string; sourceType: string }[] };

type PaperScore = { score: number | null; coverage: number; categories: { label: string; score: number; weight: number }[]; note: string };
function calculatePaperScore(vehicle: Record<string, any>, intelligence: Intelligence | null): PaperScore {
  const categories: PaperScore["categories"] = [];
  const price = Number(String(vehicle.price ?? "").replace(/[^0-9.]/g, ""));
  const fair = intelligence?.valuation?.fair;
  if (Number.isFinite(price) && price > 0 && typeof fair === "number" && fair > 0) {
    const ratio = price / fair;
    const score = ratio <= 0.88 ? 100 : ratio <= 0.95 ? 95 : ratio <= 1.03 ? 90 : ratio <= 1.08 ? 78 : ratio <= 1.15 ? 62 : ratio <= 1.25 ? 42 : 25;
    categories.push({ label: "Asking price", score, weight: 30 });
  }
  const timeline = intelligence?.motAnalysis?.timeline || [];
  if (timeline.length) {
    const points = timeline.reduce((sum, event) => {
      const failed = /fail/i.test(event.result);
      const hasAdvisories = (event.advisories || []).length > 0;
      return sum + (failed ? 0 : hasAdvisories ? 1 : 2);
    }, 0);
    const max = timeline.length * 2;
    categories.push({ label: "MOT record", score: Math.round((points / max) * 100), weight: 30 });
  }
  const mileage = timeline.filter(e => typeof e.mileage === "number" && Number.isFinite(e.mileage)).map(e => e.mileage as number);
  if (mileage.length >= 2) {
    let drops = 0;
    for (let i = 1; i < mileage.length; i++) if (mileage[i] < mileage[i - 1]) drops++;
    categories.push({ label: "Mileage pattern", score: drops ? Math.max(25, 85 - drops * 25) : 95, weight: 20 });
  }
  const raw = vehicle.sourceData || {};
  const flatten = (v: any, out: Record<string, any> = {}) => { if (Array.isArray(v)) v.forEach(x => flatten(x,out)); else if (v && typeof v === "object") Object.entries(v).forEach(([k,x]) => { out[k.toLowerCase().replace(/[^a-z0-9]/g,"")] = x; flatten(x,out); }); return out; };
  const fields = flatten(raw);
  const has = (names: string[]) => names.some(n => fields[n] !== undefined && fields[n] !== null && fields[n] !== "");
  const historyKeys = ["finance", "writtenoff", "stolen", "imported", "exported", "scrapped"];
  const present = historyKeys.filter(k => has([k, k+"status", k+"records", k+"count"]));
  if (present.length >= 3) {
    const adverse = present.filter(k => { const v = fields[k] ?? fields[k+"status"] ?? fields[k+"records"] ?? fields[k+"count"]; return v === true || (typeof v === "string" && /true|yes|written|stolen|active/i.test(v)) || (typeof v === "number" && v > 0); }).length;
    categories.push({ label: "History markers", score: Math.max(10, 100 - adverse * 35), weight: 20 });
  }
  if (!categories.length) return { score: null, coverage: 0, categories, note: "Not enough verified data is available to calculate a meaningful score yet." };
  const availableWeight = categories.reduce((n,c)=>n+c.weight,0);
  const score = Math.round(categories.reduce((n,c)=>n+c.score*c.weight,0)/availableWeight);
  return { score, coverage: Math.round((availableWeight/100)*100), categories, note: "Only data-backed categories are scored. Missing information is excluded rather than treated as a fault." };
}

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
  const paperScore = calculatePaperScore(vehicle, intelligence);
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
      <section className="guide-content">
        <div className="guide-kicker">COVERWISE VEHICLE INTELLIGENCE</div>
        <div className="vehicle-hero">
          <div className="vehicle-hero-copy">
            <div className="guide-kicker">YOUR VEHICLE REPORT</div>
            <h1>{[vehicle.year, vehicle.make, vehicle.model].filter(Boolean).join(" ") || "Vehicle report"}</h1>
            <p>{[vehicle.registration, vehicle.engine, vehicle.fuel, vehicle.transmission].filter(Boolean).join(" · ")}</p>
            <div className="vehicle-hero-price"><span>SELLER'S ASKING PRICE</span><strong>{vehicle.price || "Not supplied"}</strong></div>
            <small>{vehicle.imageUrl || vehicle.photoUrl ? "Vehicle photograph supplied with this report. Confirm the image matches the vehicle being viewed." : "No verified photograph is attached to this report yet. The illustration below is a generic vehicle profile, not a photograph of this specific car."}</small>
          </div>
          <div className="vehicle-hero-art" aria-label="Vehicle photograph or illustrative profile">
            {vehicle.imageUrl || vehicle.photoUrl ? <img className="vehicle-hero-photo" src={vehicle.imageUrl || vehicle.photoUrl} alt={`${vehicle.year || ""} ${vehicle.make || ""} ${vehicle.model || "vehicle"}`} onError={(event) => { event.currentTarget.style.display = "none"; }} /> : <svg viewBox="0 0 560 250" role="img" aria-label="Illustrative vehicle silhouette"><path d="M78 155 L105 112 Q120 94 164 88 L225 48 Q247 35 285 35 L374 40 Q403 43 426 76 L469 113 L493 126 Q511 134 511 154 L505 180 L55 180 L55 160 Q56 153 78 155Z" fill="#dfe7e3" stroke="#60766c" strokeWidth="5"/><path d="M178 91 L237 54 Q250 47 278 47 L365 51 Q389 54 407 82 L428 105 L151 105Z" fill="#f7faf8" stroke="#8da096" strokeWidth="4"/><path d="M280 50 L280 104 M414 112 L438 112" stroke="#8da096" strokeWidth="4"/><circle cx="153" cy="177" r="31" fill="#263b36"/><circle cx="153" cy="177" r="14" fill="#c5d0ca"/><circle cx="414" cy="177" r="31" fill="#263b36"/><circle cx="414" cy="177" r="14" fill="#c5d0ca"/></svg>}
            <span>{vehicle.imageUrl || vehicle.photoUrl ? "VEHICLE PHOTOGRAPH" : "ILLUSTRATIVE VEHICLE PROFILE"}</span>
          </div>
        </div>
        <div className="guide-report-nav">
          <div className="guide-report-nav-label">REPORT SECTIONS</div>
          <nav className="section-nav">{sections.map((s, i) => <button key={s.id} className={i === index ? "active" : ""} onClick={() => {setIndex(i); document.getElementById("inspection-checklist")?.scrollIntoView({behavior:"smooth",block:"start"});}}><span className="nav-number">{String(i + 1).padStart(2, "0")}</span><span>{s.title}</span>{s.items.every((_, j) => answers[s.id + "-" + j]?.status) ? <Check size={15}/> : null}</button>)}</nav>
          <button className="export-btn" onClick={() => window.print()}><Download size={16}/> PDF</button>
        </div>
        <div className="vehicle-banner"><div><small>REGISTRATION</small><b>{vehicle.registration || "Not supplied"}</b></div><div><small>YEAR</small><b>{vehicle.year || "Not confirmed"}</b></div><div><small>ASKING PRICE</small><b>{vehicle.price || "Not supplied"}</b></div></div>
        <section id="report-assessment" className="check-item" style={{marginBottom:18,borderLeft:"5px solid #176b50"}}>
          <div style={{display:"flex",justifyContent:"space-between",gap:16,flexWrap:"wrap",alignItems:"center"}}><div><div className="guide-kicker">COVERWISE PAPER SCORE</div><h2 style={{fontFamily:"Georgia",fontSize:23,marginTop:6}}>How does it look on paper?</h2><p style={{fontSize:12,color:"#718080",maxWidth:560,lineHeight:1.6}}>This score uses only information CoverWise can analyse from supplied records and market research. It does not judge unseen physical condition.</p></div><div style={{background:"#102f29",color:"#fff",borderRadius:16,padding:"14px 22px",minWidth:118,textAlign:"center"}}><div style={{fontSize:35,fontWeight:900}}>{paperScore.score===null?"—":paperScore.score}<span style={{fontSize:15,color:"#b8d8c8"}}>/100</span></div><div style={{fontSize:10,fontWeight:800,letterSpacing:".1em",color:"#b8d8c8"}}>PAPER SCORE</div></div></div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(150px,1fr))",gap:9,marginTop:16}}>{paperScore.categories.map(c=><div key={c.label} style={{background:"#f5f8f6",borderRadius:10,padding:11}}><div style={{display:"flex",justifyContent:"space-between",fontSize:11,fontWeight:800}}><span>{c.label}</span><span>{c.score}/100</span></div><div style={{height:6,background:"#e0e8e2",borderRadius:9,marginTop:7,overflow:"hidden"}}><div style={{height:"100%",width:c.score+"%",background:c.score>=75?"#21834b":c.score>=50?"#d18b22":"#c43d35"}}/></div></div>)}</div>
          <p style={{fontSize:11,color:"#718080",marginTop:12}}>Data coverage: {paperScore.coverage}% of the score categories available. {paperScore.note}</p>
          <p style={{fontSize:12,lineHeight:1.6,background:"#fff7e8",border:"1px solid #f1d7a7",borderRadius:10,padding:12,marginTop:12}}><b>Important:</b> This is a car-on-paper assessment, not a physical condition or safety inspection. Confirm the findings in person, test drive the car and consider an independent inspection before buying. A high score cannot rule out hidden faults, poor repairs or neglected servicing.</p>
        </section>
        <section className="check-item" style={{marginBottom:18}}>
          <h2 style={{fontFamily:"Georgia",fontSize:23}}>Vehicle specification</h2>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(135px,1fr))",gap:14}}>
            {spec.map(([label,value])=><div key={String(label)}><small style={{color:"#718080",fontSize:10,textTransform:"uppercase"}}>{label}</small><div style={{fontWeight:700,fontSize:13,marginTop:4}}>{String(value)}</div></div>)}
          </div>
        </section>
        {vehicle.vdiFullCheck?.DataItems && <section className="check-item" style={{marginTop:18,borderLeft:"5px solid #176b50"}}>
          <div className="guide-kicker">PAID VDG FULL VEHICLE HISTORY CHECK</div>
          <h2 style={{fontFamily:"Georgia",fontSize:23,marginTop:6}}>Vehicle history results</h2>
          <p style={{fontSize:11,color:"#718080",marginBottom:14}}>Successful VDG response · {vehicle.vdiFullCheckDate ? new Date(vehicle.vdiFullCheckDate).toLocaleDateString("en-GB") : "Date unavailable"}</p>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(145px,1fr))",gap:10}}>
            {[
              ["Outstanding finance",Number(vehicle.vdiFullCheck.DataItems.FinanceRecordCount||0)===0?"No records found":String(vehicle.vdiFullCheck.DataItems.FinanceRecordCount)+" records"],
              ["Insurance write-offs",Number(vehicle.vdiFullCheck.DataItems.WriteOffRecordCount||0)===0?"No records found":String(vehicle.vdiFullCheck.DataItems.WriteOffRecordCount)+" records"],
              ["Stolen status",vehicle.vdiFullCheck.DataItems.Stolen===false?"Not recorded as stolen":vehicle.vdiFullCheck.DataItems.Stolen===true?"Stolen marker returned":"Not confirmed"],
              ["Mileage anomalies",vehicle.vdiFullCheck.DataItems.MileageAnomalyDetected===false?"None detected":vehicle.vdiFullCheck.DataItems.MileageAnomalyDetected===true?"Anomaly flagged":"Not confirmed"],
              ["Import status",vehicle.vdiFullCheck.DataItems.Imported===false?"Not imported":vehicle.vdiFullCheck.DataItems.Imported===true?"Imported":"Not confirmed"],
              ["Scrapped status",vehicle.vdiFullCheck.DataItems.Scrapped===false?"Not scrapped":vehicle.vdiFullCheck.DataItems.Scrapped===true?"Scrapped":"Not confirmed"],
              ["Previous keepers",String(vehicle.vdiFullCheck.DataItems.PreviousKeeperCount ?? "Not supplied")],
              ["Latest recorded mileage",Number(vehicle.vdiFullCheck.DataItems.MileageRecordList?.[0]?.Mileage||0).toLocaleString("en-GB")+" miles"]
            ].map(([label,value])=><div key={label} style={{background:"#f5f8f6",borderRadius:10,padding:11}}><small style={{color:"#718080",fontSize:10,textTransform:"uppercase"}}>{label}</small><div style={{fontWeight:800,fontSize:14,marginTop:5}}>{value}</div></div>)}
          </div>
          <p style={{fontSize:11,color:"#718080",marginTop:12}}>These are database results supplied by VDG. A clean database result does not guarantee the vehicle is free from undisclosed history or physical defects.</p>
        </section>}
        {(() => {
          const historySources = [
            vehicle.damageHistory,
            vehicle.sourceData?.damageRecords,
            vehicle.sourceData?.accidentRecords,
            vehicle.sourceData?.repairRecords,
            vehicle.vdiFullCheck?.DataItems?.DamageRecordList,
            vehicle.vdiFullCheck?.DataItems?.AccidentRecordList
          ].filter(Array.isArray).flat();
          const panelAliases: Record<string,string[]> = {
            bonnet:["bonnet","hood"], frontBumper:["front bumper","front bumper cover"], rearBumper:["rear bumper","rear bumper cover"],
            roof:["roof"], windscreen:["windscreen","windshield"], leftSide:["left side","left door","left wing","left quarter","driver side"],
            rightSide:["right side","right door","right wing","right quarter","passenger side"], boot:["boot","tailgate","trunk"]
          };
          const recordedPanels = new Set<string>();
          historySources.forEach((record:any) => {
            if (!record || typeof record !== "object") return;
            const description = [record.panel,record.area,record.component,record.part,record.location,record.description,record.damageType].filter(Boolean).join(" ").toLowerCase();
            if (!description || !(record.date || record.recordedAt || record.eventDate || record.historyDate)) return;
            Object.entries(panelAliases).forEach(([panel,aliases]) => {
              if (aliases.some(alias => description.includes(alias))) recordedPanels.add(panel);
            });
          });
          const panels = [
            ["Bonnet","bonnet"],["Front bumper","frontBumper"],["Roof","roof"],["Windscreen","windscreen"],
            ["Left side","leftSide"],["Right side","rightSide"],["Boot","boot"],["Rear bumper","rearBumper"]
          ];
          const hasHistory = recordedPanels.size > 0;
          return <section className="check-item damage-report-card" id="report-damage">
            <div className="guide-kicker">VEHICLE DAMAGE HISTORY</div>
            <h2 style={{fontFamily:"Georgia",fontSize:23,marginTop:6}}>Previously recorded damage</h2>
            <p className="damage-intro">Red panels indicate a past damage or repair record that specifically identifies that area. Unmarked panels mean no panel-specific record was supplied to CoverWise; they do not confirm the vehicle is damage-free.</p>
            <div className="damage-map-layout">
              <div className="damage-car-outline">
                <svg viewBox="0 0 260 440" role="img" aria-label="Vehicle damage history map">
                  <path d="M78 24 Q130 4 182 24 L201 76 L214 135 L214 305 L201 365 L182 416 Q130 436 78 416 L59 365 L46 305 L46 135 L59 76Z" fill="#eef2ef" stroke="#82948a" strokeWidth="3"/>
                  <path d="M78 55 Q130 38 182 55 L193 104 L67 104Z" fill={recordedPanels.has("bonnet")?"#dc4545":"#dfe7e2"} stroke="#9aa99f" strokeWidth="2"/>
                  <path d="M67 112 L193 112 L198 170 L62 170Z" fill={recordedPanels.has("windscreen")?"#dc4545":"#e7ede9"} stroke="#9aa99f" strokeWidth="2"/>
                  <path d="M62 178 L198 178 L198 258 L62 258Z" fill={recordedPanels.has("roof")?"#dc4545":"#e7ede9"} stroke="#9aa99f" strokeWidth="2"/>
                  <path d="M62 266 L198 266 L193 324 L67 324Z" fill={recordedPanels.has("boot")?"#dc4545":"#e7ede9"} stroke="#9aa99f" strokeWidth="2"/>
                  <path d="M78 332 L182 332 L193 385 Q130 403 67 385Z" fill={recordedPanels.has("rearBumper")?"#dc4545":"#dfe7e2"} stroke="#9aa99f" strokeWidth="2"/>
                  <path d="M46 135 L62 135 L62 305 L46 305Z" fill={recordedPanels.has("leftSide")?"#dc4545":"#dce5df"} stroke="#9aa99f" strokeWidth="2"/>
                  <path d="M198 135 L214 135 L214 305 L198 305Z" fill={recordedPanels.has("rightSide")?"#dc4545":"#dce5df"} stroke="#9aa99f" strokeWidth="2"/>
                  <path d="M83 119 L177 119 L184 163 L76 163Z M76 274 L184 274 L177 317 L83 317Z" fill="#cbd8d0" stroke="#9aa99f" strokeWidth="2"/>
                  <path d="M46 24 L214 24 L214 55 L46 55Z" fill={recordedPanels.has("frontBumper")?"#dc4545":"#eef2ef"} stroke="#9aa99f" strokeWidth="2"/>
                  <text x="130" y="222" textAnchor="middle" fill="#61766b" fontSize="11" fontWeight="700">ROOF</text>
                  <text x="130" y="92" textAnchor="middle" fill="#61766b" fontSize="9">BONNET</text>
                  <text x="130" y="360" textAnchor="middle" fill="#61766b" fontSize="9">BOOT</text>
                </svg>
              </div>
              <div className="damage-map-status">
                <span className={hasHistory?"damage-status-recorded":"damage-status-unavailable"}>{hasHistory?"PAST DAMAGE RECORD FOUND":"NO PANEL-LEVEL HISTORY SUPPLIED"}</span>
                <h3>{hasHistory?"Areas identified in supplied history":"No specific damaged panels identified"}</h3>
                <p>{hasHistory?"The following areas are highlighted because a supplied historical record identifies them:":"CoverWise has not received dated historical damage or repair records identifying individual vehicle panels. The map remains neutral until reliable records are available."}</p>
                {hasHistory && <ul className="damage-history-panel-list">{panels.filter(([,id])=>recordedPanels.has(id)).map(([label])=><li key={String(label)}>{label}</li>)}</ul>}
                <div className="damage-legend"><span><i className="damage-dot recorded"/> Past damage recorded</span><span><i className="damage-dot unclear"/> No panel-specific record supplied</span></div>
              </div>
            </div>
          </section>;
        })()}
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
          <RunningCostEstimator vehicle={vehicle} />
          <section style={{marginTop:24}}>
            <h2 style={{fontFamily:"Georgia",fontSize:23}}>MOT and mileage history</h2>
            <article className="check-item">
              <p style={{fontSize:13,lineHeight:1.65}}>{intelligence.motAnalysis.summary}</p>
              <p style={{fontSize:12,lineHeight:1.65}}><b>Mileage trend:</b> {intelligence.motAnalysis.mileageTrend}</p>
              <div style={{display:"grid",gap:13,marginTop:18}}>
                {intelligence.motAnalysis.timeline.map((event,i)=>{const failed=event.result.toLowerCase().includes("fail");const passed=event.result.toLowerCase().includes("pass");return <article key={i} style={{background:"#fff",border:"1px solid #dfe8e2",borderRadius:13,padding:"17px 19px",boxShadow:"0 3px 12px rgba(25,55,40,.04)"}}>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap",marginBottom:12}}><div><div style={{fontSize:11,color:"#718080",fontWeight:700,letterSpacing:".08em"}}>MOT TEST · {event.date}</div><div style={{fontSize:17,fontWeight:800,color:"#172b2b",marginTop:4}}>{event.mileage!==null?event.mileage.toLocaleString("en-GB")+" miles":"Mileage not recorded"}</div></div><span style={{borderRadius:30,padding:"7px 12px",fontSize:12,fontWeight:800,background:failed?"#fff0ef":passed?"#e9f6ed":"#f1f3f2",color:failed?"#b42318":passed?"#237a42":"#52615a"}}>{event.result}</span><span style={{borderRadius:30,padding:"7px 10px",fontSize:11,fontWeight:800,background:failed?"#fff1f0":event.advisories.length?"#fff8eb":"#e9f6ed",color:failed?"#b42318":event.advisories.length?"#a45b05":"#237a42"}}>{failed?"0 pts":event.advisories.length?"+1 pt":"+2 pts"} · CoverWise MOT points</span></div>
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
          <section style={{marginTop:28}}>
            <h2 style={{fontFamily:"Georgia",fontSize:25}}>The good and the bad — for this model</h2>
            <p style={{fontSize:12,color:"#718080",lineHeight:1.6}}>Model-level research, based on the exact configuration where evidence allows. These are not claims about the condition of this individual car.</p>
            <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(240px,1fr))",gap:14,marginTop:14}}>
              <article className="check-item" style={{borderTop:"4px solid #21834b"}}><h3 style={{fontSize:17,fontWeight:800,color:"#17643a"}}>Top strengths owners value</h3><p style={{fontSize:11,color:"#718080"}}>Up to five supported positives</p>{intelligence.goodPoints.length ? intelligence.goodPoints.slice(0,5).map((point,i)=><p key={i} style={{fontSize:13,lineHeight:1.55,borderBottom:"1px solid #e8eee9",padding:"8px 0"}}><b>{i+1}.</b> {point}</p>) : <p style={{fontSize:13}}>Not enough reliable owner evidence to list strengths confidently.</p>}</article>
              <article className="check-item" style={{borderTop:"4px solid #d97706"}}><h3 style={{fontSize:17,fontWeight:800,color:"#a6530b"}}>Top common drawbacks</h3><p style={{fontSize:11,color:"#718080"}}>Up to three evidenced model-level weaknesses</p>{intelligence.commonFaults.length ? intelligence.commonFaults.slice(0,3).map((fault,i)=><div key={i} style={{padding:"9px 0",borderBottom:"1px solid #e8eee9"}}><b style={{fontSize:13}}>{i+1}. {fault.title}</b><p style={{fontSize:11,color:"#718080",margin:"5px 0"}}>{fault.relevance}</p><p style={{fontSize:12,lineHeight:1.55}}>{fault.symptoms}</p><p style={{fontSize:12,lineHeight:1.55}}><b>Buyer check:</b> {fault.practicalCheck}</p><small style={{color:"#718080"}}>Evidence: {fault.evidence}</small></div>) : <p style={{fontSize:13}}>No common drawbacks met the evidence threshold. We have not added speculative faults to fill the list.</p>}</article>
            </div>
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
        <div id="inspection-checklist" style={{borderTop:"1px solid #e5ebe7",marginTop:35,paddingTop:28,scrollMarginTop:150}}>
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
