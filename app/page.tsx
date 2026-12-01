"use client";
import { useState } from "react";
import { ArrowRight, ShieldCheck, ClipboardCheck, CheckCircle2, Search } from "lucide-react";

export default function Home() {
  const [key,setKey]=useState("");
  const [registration,setRegistration]=useState("");
  const [price,setPrice]=useState("");
  const [buyerDescription,setBuyerDescription]=useState("");
  const [busy,setBusy]=useState(false);
  const [url,setUrl]=useState("");
  const [error,setError]=useState("");
  const [vehicle,setVehicle]=useState<Record<string,any>|null>(null);

  async function createGuide(e:React.FormEvent) {
    e.preventDefault(); setBusy(true); setError(""); setUrl(""); setVehicle(null);
    try {
      const lookup=await fetch("/api/vehicle-lookup",{method:"POST",headers:{"content-type":"application/json","x-guide-admin-key":key},body:JSON.stringify({registration})});
      const lookupData=await lookup.json();
      if(!lookup.ok) throw new Error(lookupData.error||"Vehicle identification could not be completed.");
      const created=await fetch("/api/guides",{method:"POST",headers:{"content-type":"application/json","x-guide-admin-key":key},body:JSON.stringify({registration:lookupData.registration,price,buyerDescription,vehicleData:lookupData.data})});
      const result=await created.json();
      if(!created.ok) throw new Error(result.error||"Could not create the Buyer’s Safety Guide.");
      setVehicle(result.vehicle||{}); setUrl(result.url);
      fetch("/api/guides/"+result.token,{method:"POST"}).catch(()=>{});
    } catch(err) { setError(err instanceof Error?err.message:"Something went wrong. Please try again."); }
    finally { setBusy(false); }
  }

  return <main>
    <header className="topbar"><a className="brand" href="/"><span className="brand-mark">C</span><span>coverwise<span className="brand-dot">.</span></span></a><nav className="home-nav"><a href="#how-it-works">How it works</a><a href="#what-you-get">Your guide</a><a href="/sample-report">Sample report ↗</a></nav></header>
    <section className="hero">
      <div className="hero-copy"><div className="eyebrow"><span/> THE USED-CAR BUYER'S SAFETY GUIDE</div><h1>Buy smarter.<br/><em>Buy safer.</em></h1><p className="hero-lead">Know what to look for before you commit. CoverWise researches the vehicle, highlights model-specific risks and gives you a practical plan for viewing, questioning and negotiating.</p><div className="hero-points"><span><CheckCircle2/> Advice tailored to the exact vehicle</span><span><CheckCircle2/> Seller claims considered in context</span><span><CheckCircle2/> A guided inspection you can use in person</span></div><a className="hero-cta" href="#create-guide">Create your guide <ArrowRight size={17}/></a></div>
      <div className="hero-art"><div className="art-glow"/><div className="report-card"><div className="report-top"><span>YOUR BUYER'S SAFETY GUIDE</span><ShieldCheck/></div><div className="car-silhouette">🚘</div><div className="report-line wide"/><div className="report-line"/><div className="report-stats"><div><b>01</b><small>RESEARCH</small></div><div><b>02</b><small>INSPECT</small></div><div><b>03</b><small>DECIDE</small></div></div><div className="report-progress"><span/></div><small className="progress-label">INFORMED BEFORE YOU BUY</small></div><div className="floating-check"><ClipboardCheck/><span><b>Know what to look for</b><small>Clear checks. Better questions.</small></span></div></div>
    </section>
    <section id="how-it-works" className="how-section"><div className="eyebrow">A CLEARER WAY TO BUY</div><h2>Confidence before commitment.</h2><div className="how-grid"><article><b>01</b><h3>Tell us about the car</h3><p>Enter the registration and the seller’s asking price. Add anything the seller has told you about its condition, history or warranty.</p></article><article><b>02</b><h3>Get your tailored guide</h3><p>AI research identifies relevant model-specific issues, practical checks and questions. Seller-provided claims are clearly treated as unverified.</p></article><article><b>03</b><h3>View with a plan</h3><p>Use the guided inspection, record what you find and understand which points may need evidence, a specialist opinion or negotiation.</p></article></div></section>
    <section id="what-you-get" className="value-section"><div><div className="eyebrow">BUILT AROUND THE BUYER</div><h2>More than a generic checklist.</h2><p>Your guide brings together vehicle-specific research, the information supplied about this particular car, and a structured viewing checklist. It helps you know what to ask, what to inspect and what not to take on trust.</p></div><ul><li><ShieldCheck/> Exact-vehicle research and known model risks</li><li><ShieldCheck/> Seller claims highlighted for verification</li><li><ShieldCheck/> Practical viewing and road-test prompts</li><li><ShieldCheck/> Notes and findings saved as you go</li><li><ShieldCheck/> Clear limitations — no invented assurances</li></ul></section>
    <section id="create-guide" className="create-wrap"><div className="create-intro"><div className="eyebrow">START YOUR BUYER'S GUIDE</div><h2>Make your next viewing count.</h2><p>Three simple details help shape the guide around the vehicle and the deal being offered.</p><div className="steps"><div><b>01</b><span>Vehicle registration</span></div><div><b>02</b><span>Seller’s asking price</span></div><div><b>03</b><span>Optional seller information</span></div></div></div>
      <form className="create-card" onSubmit={createGuide}><div className="form-heading"><div><h3>Create a Buyer’s Safety Guide</h3><p>Registration and asking price are required.</p></div><span className="lock-pill"><ShieldCheck size={14}/> SECURE</span></div>
        <label>Admin access key<input value={key} onChange={e=>setKey(e.target.value)} type="password" placeholder="Enter admin access key" required autoComplete="current-password"/></label>
        <label>Vehicle registration <span className="required">*</span><input value={registration} onChange={e=>setRegistration(e.target.value.toUpperCase())} placeholder="e.g. AB12 CDE" required maxLength={8}/></label>
        <label>Seller’s asking price (£) <span className="required">*</span><input value={price} onChange={e=>setPrice(e.target.value)} placeholder="e.g. 14500" inputMode="decimal" required/></label>
        <label>Additional information from the seller <span className="optional">OPTIONAL</span><textarea value={buyerDescription} onChange={e=>setBuyerDescription(e.target.value)} rows={5} maxLength={5000} placeholder="For example: seller says it has full service history, a recent timing-belt change, four new tyres, a 6-month warranty and a few marks on the rear bumper…"/></label>
        <p className="field-help">Include anything already disclosed: existing marks, repairs, service history, warranty, recent parts, number of owners or other claims. We’ll use relevant details throughout the guide and flag what you should verify. Seller statements are not treated as confirmed facts.</p>
        {error&&<p className="error">{error}</p>}
        {vehicle&&<div className="success"><b>Vehicle identified</b><p>{[vehicle.year,vehicle.make,vehicle.model,vehicle.fuel,vehicle.engine].filter(Boolean).join(" · ")||"Vehicle details returned."}</p></div>}
        {url&&<div className="success"><b>Your guide has been created</b><p>Open or share this private guide link.</p><div className="copy-row"><input readOnly value={url}/><button type="button" onClick={()=>navigator.clipboard.writeText(url)}>Copy</button></div></div>}
        <button className="primary-btn" disabled={busy||!registration.trim()||!key.trim()||!price.trim()}>{busy?<><Search size={17}/> Creating your guide…</>:<>Create my Buyer’s Safety Guide <ArrowRight size={17}/></>}</button>
        <p className="form-foot"><ShieldCheck size={13}/> Seller information is treated as unverified unless supporting evidence is provided.</p>
      </form>
    </section>
    <footer><a className="brand" href="/"><span className="brand-mark">C</span><span>coverwise<span className="brand-dot">.</span></span></a><span>Buy smarter. Buy safer. Make an informed decision.</span></footer>
  </main>;
}
