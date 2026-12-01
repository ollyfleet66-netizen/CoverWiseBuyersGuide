"use client";
import { useState } from "react";
import { ArrowRight, ShieldCheck, Search } from "lucide-react";

export default function Home() {
  const [key,setKey]=useState("");
  const [registration,setRegistration]=useState("");
  const [price,setPrice]=useState("");
  const [description,setDescription]=useState("");
  const [busy,setBusy]=useState(false);
  const [url,setUrl]=useState("");
  const [error,setError]=useState("");

  async function createGuide(e:React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(""); setUrl("");
    try {
      const lookup=await fetch("/api/vehicle-lookup",{method:"POST",headers:{"content-type":"application/json","x-guide-admin-key":key},body:JSON.stringify({registration})});
      const lookupData=await lookup.json();
      if(!lookup.ok) throw new Error(lookupData.error||"Vehicle identification could not be completed.");
      const created=await fetch("/api/guides",{method:"POST",headers:{"content-type":"application/json","x-guide-admin-key":key},body:JSON.stringify({registration:lookupData.registration,price,buyerDescription:description,vehicleData:lookupData.data})});
      const result=await created.json();
      if(!created.ok) throw new Error(result.error||"Could not create the Buyer’s Safety Guide.");
      setUrl(result.url);
      fetch("/api/guides/"+result.token,{method:"POST"}).catch(()=>{});
    } catch(err) { setError(err instanceof Error?err.message:"Something went wrong. Please try again."); }
    finally { setBusy(false); }
  }

  return <main className="simple-home">
    <header className="topbar"><a className="brand" href="/"><span className="brand-mark">C</span><span>coverwise<span className="brand-dot">.</span></span></a><span className="top-note"><ShieldCheck size={15}/> BUY SMARTER. BUY SAFER.</span></header>
    <section className="simple-hero">
      <div className="eyebrow"><span/> THE USED-CAR BUYER'S SAFETY GUIDE</div>
      <h1>Know the car<br/><em>before you buy.</em></h1>
      <p>Enter the vehicle registration and asking price. We’ll build a personalised guide to help you research the car, know what to check, ask the seller better questions and make a more informed decision.</p>
      <form className="create-card simple-form" onSubmit={createGuide}>
        <div className="form-heading"><div><h3>Create your Buyer’s Safety Guide</h3><p>Just two required details to get started.</p></div><span className="lock-pill"><ShieldCheck size={14}/> COVERWISE</span></div>
        <label>Password<input value={key} onChange={e=>setKey(e.target.value)} type="password" placeholder="Enter access password" required autoComplete="current-password"/></label>
        <label>Vehicle registration <span className="required">*</span><input value={registration} onChange={e=>setRegistration(e.target.value.toUpperCase())} placeholder="e.g. AB12 CDE" required maxLength={8} autoComplete="off"/></label>
        <label>Seller’s asking price (£) <span className="required">*</span><input value={price} onChange={e=>setPrice(e.target.value)} placeholder="e.g. 14500" inputMode="decimal" required/></label>
        <label>Advert description <span className="optional">OPTIONAL</span><textarea value={description} onChange={e=>setDescription(e.target.value)} rows={5} maxLength={5000} placeholder="Paste the seller’s advert or description here…"/></label>
        <p className="field-help">We’ll use the advert details to tailor the guide and highlight seller claims you should verify. Seller statements are not treated as confirmed facts.</p>
        {error&&<p className="error">{error}</p>}
        {url&&<div className="success"><b>Your Buyer’s Safety Guide is ready</b><p>Open your personalised guide using the link below.</p><a className="guide-link" href={url}>Open my Buyer’s Safety Guide <ArrowRight size={15}/></a><div className="copy-row"><input readOnly value={url}/><button type="button" onClick={()=>navigator.clipboard.writeText(url)}>Copy</button></div></div>}
        <button className="primary-btn" disabled={busy||!key.trim()||!registration.trim()||!price.trim()}>{busy?<><Search size={17}/> Researching your vehicle…</>:<>Generate my Buyer’s Safety Guide <ArrowRight size={17}/></>}</button>
        <p className="form-foot"><ShieldCheck size={13}/> Practical guidance to help you view, question and assess the car.</p>
      </form>
    </section>
    <footer><a className="brand" href="/"><span className="brand-mark">C</span><span>coverwise<span className="brand-dot">.</span></span></a><span>Make a more informed used-car purchase.</span></footer>
  </main>;
}
