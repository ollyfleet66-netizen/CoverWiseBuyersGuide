"use client";
import { useState } from "react";
import { ArrowRight, ShieldCheck, ClipboardCheck, CheckCircle2, Search } from "lucide-react";

export default function Home() {
  const [key,setKey]=useState("");
  const [registration,setRegistration]=useState("");
  const [price,setPrice]=useState("");
  const [busy,setBusy]=useState(false);
  const [url,setUrl]=useState("");
  const [error,setError]=useState("");
  const [vehicle,setVehicle]=useState<Record<string,any>|null>(null);
  const [vdiBusy,setVdiBusy]=useState(false);
  const [vdiResult,setVdiResult]=useState<Record<string,any>|null>(null);
  const [vdiError,setVdiError]=useState("");
  const [vdiPaste,setVdiPaste]=useState("");
  const [vdiSaveBusy,setVdiSaveBusy]=useState(false);
  const [vdiSaveMessage,setVdiSaveMessage]=useState("");

  async function runFullVdiCheck(){
    setVdiBusy(true); setVdiError(""); setVdiResult(null);
    try {
      const response=await fetch("/api/vdi-check",{method:"POST",headers:{"content-type":"application/json","x-guide-admin-key":key},body:JSON.stringify({registration})});
      const result=await response.json();
      if(!response.ok) throw new Error(result.error||"Full VDI check failed");
      setVdiResult(result);
    } catch(err) { setVdiError(err instanceof Error?err.message:"Something went wrong"); }
    finally { setVdiBusy(false); }
  }

  async function saveLiveVdi(){
    if(!vdiResult?.response) { setVdiError("There is no successful VDI response to save yet."); return; }
    setVdiSaveBusy(true); setVdiSaveMessage(""); setVdiError("");
    try {
      const result=await fetch("/api/vdi-check/save",{method:"POST",headers:{"content-type":"application/json","x-guide-admin-key":key},body:JSON.stringify({registration,response:vdiResult.response})});
      const data=await result.json();
      if(!result.ok) throw new Error(data.error || "Could not save VDI result.");
      setVdiSaveMessage("Paid VDI result saved for " + data.registration + ". Create the vehicle report below to attach it.");
    } catch(err) { setVdiError(err instanceof Error ? err.message : "Could not save VDI result."); }
    finally { setVdiSaveBusy(false); }
  }

  async function savePastedVdi(){
    setVdiSaveBusy(true); setVdiSaveMessage(""); setVdiError("");
    try {
      const parsed=JSON.parse(vdiPaste);
      const response=parsed?.response || parsed;
      const result=await fetch("/api/vdi-check/save",{method:"POST",headers:{"content-type":"application/json","x-guide-admin-key":key},body:JSON.stringify({registration,response})});
      const data=await result.json();
      if(!result.ok) throw new Error(data.error || "Could not save VDI result.");
      setVdiSaveMessage("Paid VDI result saved for " + data.registration + ". Create the vehicle report below to attach it.");
    } catch(err) {
      setVdiError(err instanceof Error ? err.message : "Check the pasted JSON and try again.");
    } finally { setVdiSaveBusy(false); }
  }

  async function createGuide(e:React.FormEvent){
    e.preventDefault(); setBusy(true); setError(""); setUrl(""); setVehicle(null);
    try {
      const lookup=await fetch("/api/vehicle-lookup",{method:"POST",headers:{"content-type":"application/json","x-guide-admin-key":key},body:JSON.stringify({registration})});
      const lookupData=await lookup.json();
      if(!lookup.ok) throw new Error(lookupData.error||"Vehicle lookup failed");
      const created=await fetch("/api/guides",{method:"POST",headers:{"content-type":"application/json","x-guide-admin-key":key},body:JSON.stringify({registration:lookupData.registration,price,vehicleData:lookupData.data})});
      const result=await created.json();
      if(!created.ok) throw new Error(result.error||"Could not create guide");
      setVehicle(result.vehicle||{});
      setUrl(result.url);
      // Start intelligence generation separately so the customer gets the report link immediately.
      fetch("/api/guides/" + result.token, { method: "POST" }).catch(() => {});
    } catch(err) {
      setError(err instanceof Error?err.message:"Something went wrong");
    } finally { setBusy(false); }
  }

  return <main className="min-h-screen">
    <header className="topbar"><a className="brand" href="/"><span className="brand-mark">C</span><span>coverwise<span className="brand-dot">.</span></span></a><div className="flex items-center gap-4"><span className="top-note"><ShieldCheck size={15}/> Smarter car buying</span><a href="/sample-report" className="rounded-full border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">View sample report ↗</a></div></header>
    <section className="hero">
      <div className="hero-copy"><div className="eyebrow"><span/> THE USED CAR BUYER'S COMPANION</div><h1>Buy with<br/><em>confidence.</em></h1><p className="hero-lead">A clearer picture of the car you're about to buy. Get vehicle data automatically, understand the model's known issues and complete a focused inspection.</p><div className="hero-points"><span><CheckCircle2/> Registration-based vehicle lookup</span><span><CheckCircle2/> Vehicle-specific buying advice</span><span><CheckCircle2/> Downloadable inspection report</span></div></div>
      <div className="hero-art"><div className="art-glow"/><div className="report-card"><div className="report-top"><span>YOUR VEHICLE REPORT</span><ShieldCheck/></div><div className="car-silhouette">🚘</div><div className="report-line wide"/><div className="report-line"/><div className="report-stats"><div><b>DATA</b><small>VEHICLE LOOKUP</small></div><div><b>MOT</b><small>HISTORY</small></div><div><b>PDF</b><small>YOUR REPORT</small></div></div><div className="report-progress"><span/></div><small className="progress-label">BUILT AROUND YOUR VEHICLE</small></div><div className="floating-check"><ClipboardCheck/><span><b>Know what to look for</b><small>Advice matched to the model</small></span></div></div>
    </section>
    <section className="create-wrap"><div className="create-intro"><div className="eyebrow">GET STARTED</div><h2>Create a vehicle report</h2><p>Enter a registration to retrieve the vehicle details and MOT history through your connected UK Vehicle Data account.</p><div className="steps"><div><b>01</b><span>Enter registration</span></div><div><b>02</b><span>Retrieve vehicle data</span></div><div><b>03</b><span>Create and share the report</span></div></div></div>
      <form className="create-card" onSubmit={createGuide}><div className="form-heading"><div><h3>New vehicle report</h3><p>Vehicle details are looked up automatically.</p></div><span className="lock-pill"><ShieldCheck size={14}/> PRIVATE</span></div>
        <label>Admin key<input value={key} onChange={e=>setKey(e.target.value)} type="password" placeholder="Your GUIDE_ADMIN_KEY" required/></label>
        <label>Vehicle registration<input value={registration} onChange={e=>setRegistration(e.target.value.toUpperCase())} placeholder="e.g. M24 BKL" required maxLength={8}/></label>
        <label>Seller asking price (£) <span className="text-red-600">*</span><input value={price} onChange={e=>setPrice(e.target.value)} placeholder="e.g. 14500" inputMode="decimal" required/></label><p className="text-xs text-slate-500 -mt-2">Required so CoverWise can compare the seller’s price with current market evidence and include value-for-money in the score.</p>
        {error&&<p className="error">{error}</p>}
        {vehicle&&<div className="success"><b>Vehicle lookup completed</b><p>{[vehicle.make,vehicle.model,vehicle.year,vehicle.fuel].filter(Boolean).join(" · ")||"The provider returned a response, but CoverWise could not identify the main vehicle details yet."}</p>{vehicle.engine||vehicle.transmission||vehicle.colour?<p>{[vehicle.engine,vehicle.transmission,vehicle.colour].filter(Boolean).join(" · ")}</p>:null}<p><small>Data sections received: {vehicle.sectionKeys?.join(", ")||"No named data sections detected"}</small></p>{!vehicle.make||!vehicle.model?<p><small>Diagnostic: make or model is missing from the fields CoverWise recognised. Please share this result with support before relying on the report.</small></p>:null}</div>}
        {url&&<div className="success"><b>Your private report is ready</b><p>Copy this link and send it to your customer.</p><div className="copy-row"><input readOnly value={url}/><button type="button" onClick={()=>navigator.clipboard.writeText(url)}>Copy link</button></div></div>}
        <button className="primary-btn" disabled={busy||!registration.trim()||!key.trim()||!price.trim()}>{busy?<><Search size={17}/> Looking up vehicle and creating report…</>:<>Look up vehicle & create report <ArrowRight size={17}/></>}</button>
        <div className="mt-5 border-t border-slate-200 pt-5">
          <b>Save an existing paid VDI result</b>
          <p className="text-sm text-slate-600">If you have already run and paid for a check, paste its copied JSON response here. This saves it against the registration without running another paid lookup.</p>
          <textarea className="mt-2 w-full rounded-lg border border-slate-300 p-3 text-xs" rows={5} value={vdiPaste} onChange={e=>setVdiPaste(e.target.value)} placeholder="Paste the copied VDG JSON response here…" />
          {vdiSaveMessage && <p className="success">{vdiSaveMessage}</p>}
          <button type="button" className="primary-btn mt-2" disabled={vdiSaveBusy || !key.trim() || !registration.trim() || !vdiPaste.trim()} onClick={savePastedVdi}>{vdiSaveBusy ? "Saving existing result…" : "Save existing paid VDI result"}</button>
          <div className="border-t border-slate-200 mt-5 pt-5">
          <b>Live VDI Full check</b>
          <p className="text-sm text-slate-600">This runs the paid VDG VdiCheckFull package separately. Only run it when ready to use a check.</p>
          {vdiError && <p className="error">{vdiError}</p>}
          {vdiResult && <div className="success"><b>VDG response received</b><p>Provider: {String(vdiResult.providerStatus)} — {String(vdiResult.providerMessage)}</p><p>Returned VRM: {String(vdiResult.dataItems?.Vrm || "Not supplied")}</p><div className="mt-2 flex flex-wrap gap-2"><button type="button" onClick={() => navigator.clipboard.writeText(JSON.stringify(vdiResult.response,null,2))}>Copy full response</button><button type="button" className="primary-btn mt-2" disabled={vdiSaveBusy || !key.trim() || !registration.trim()} onClick={saveLiveVdi}>{vdiSaveBusy ? "Saving VDI result…" : "Save this VDI result directly"}</button></div><pre className="mt-3 max-h-72 overflow-auto whitespace-pre-wrap break-words text-xs">{JSON.stringify(vdiResult.response,null,2)}</pre></div>}
          <button type="button" className="primary-btn mt-3" disabled={vdiBusy || !registration.trim() || !key.trim()} onClick={runFullVdiCheck}>{vdiBusy ? "Running paid VDI check…" : "Run VDI Full check (£2.35)"}</button>
          </div>
        </div>
        <p className="form-foot"><ShieldCheck size={13}/> Your API key is used on the server and is never sent to the customer's browser.</p>
      </form>
    </section>
    <footer><a className="brand" href="/"><span className="brand-mark">C</span><span>coverwise<span className="brand-dot">.</span></span></a><span>Make your next car purchase a better-informed one.</span></footer>
  </main>;
}
