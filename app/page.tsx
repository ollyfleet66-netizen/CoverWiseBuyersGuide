"use client";

import { useState } from "react";
import { ArrowRight, ShieldCheck, LockKeyhole } from "lucide-react";

type Stage = "details" | "packages";

export default function Home() {
  const [password, setPassword] = useState("");
  const [registration, setRegistration] = useState("");
  const [price, setPrice] = useState("");
  const [description, setDescription] = useState("");
  const [stage, setStage] = useState<Stage>("details");
  const [busy, setBusy] = useState(false);
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");

  async function continueToPackages(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const response = await fetch("/api/validate-preview-password", {
        method: "POST",
        headers: { "x-guide-admin-key": password },
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Password validation failed.");
      setStage("packages");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to validate password. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function createBuyerGuide() {
    setBusy(true);
    setError("");
    try {
      const lookup = await fetch("/api/vehicle-lookup", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-guide-admin-key": password,
        },
        body: JSON.stringify({ registration }),
      });
      const lookupData = await lookup.json();
      if (!lookup.ok) throw new Error(lookupData.error || "Vehicle identification could not be completed.");

      const created = await fetch("/api/guides", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-guide-admin-key": password,
        },
        body: JSON.stringify({
          registration: lookupData.registration,
          price,
          buyerDescription: description,
          vehicleData: lookupData.data,
        }),
      });
      const result = await created.json();
      if (!created.ok) throw new Error(result.error || "Could not create the Buyer’s Safety Guide.");

      setUrl(result.url);
      fetch("/api/guides/" + result.token, { method: "POST" }).catch(() => undefined);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="cw-start">
      <header className="cw-header">
        <a className="cw-brand" href="/" aria-label="CoverWise home">
          <span className="cw-brand-mark">C</span>
          <span>coverwise<span className="cw-brand-period">.</span></span>
        </a>
        <span className="cw-secure"><LockKeyhole size={14} /> PRIVATE PREVIEW</span>
      </header>

      <section className="cw-main">
        {stage === "details" ? (
          <>
            <div className="cw-kicker">COVERWISE BUYER’S SAFETY GUIDE</div>
            <h1>Start with the car.</h1>
            <p className="cw-intro">Enter the vehicle details below to see the available report packages.</p>
            <form className="cw-form" onSubmit={continueToPackages}>
              <label>
                Password
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter access password"
                  autoComplete="current-password"
                  required
                />
              </label>
              <label>
                <span>Vehicle registration <span className="cw-required">*</span></span>
                <input
                  value={registration}
                  onChange={(e) => setRegistration(e.target.value.toUpperCase())}
                  placeholder="e.g. AB12 CDE"
                  maxLength={8}
                  autoComplete="off"
                  required
                />
              </label>
              <label>
                <span>Seller’s asking price (£) <span className="cw-required">*</span></span>
                <input
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="e.g. 14,500"
                  inputMode="decimal"
                  required
                />
              </label>
              <label>
                Advert description <span className="cw-optional">OPTIONAL</span>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={4}
                  maxLength={5000}
                  placeholder="Paste the seller’s advert description here, if available…"
                />
              </label>
              <button className="cw-primary" type="submit" disabled={busy}>
                {busy ? "Checking password…" : "Continue to packages"} {!busy && <ArrowRight size={17} />}
              </button>
              {error && <p className="cw-error" role="alert">{error}</p>}
              <p className="cw-footnote"><ShieldCheck size={14} /> Your advert description is optional and will be treated as seller-provided information, not verified fact.</p>
            </form>
          </>
        ) : (
          <>
            <button className="cw-back" type="button" onClick={() => { setStage("details"); setError(""); }}>
              ← Back to vehicle details
            </button>
            <div className="cw-kicker">CHOOSE YOUR REPORT</div>
            <h1>How much detail do you need?</h1>
            <p className="cw-intro">Both packages start with the same vehicle details. Choose the report that suits your purchase.</p>
            <div className="cw-packages">
              <article className="cw-package cw-package-featured">
                <span className="cw-package-tag">AVAILABLE NOW</span>
                <h2>Buyer’s Safety Guide</h2>
                <div className="cw-price">£12.95</div>
                <p className="cw-package-copy">Understand the car, its common weaknesses, what to inspect and whether the asking price looks sensible.</p>
                <ul>
                  <li>Vehicle identity and specifications</li>
                  <li>MOT history, mileage and tax status</li>
                  <li>Vehicle images and recall information</li>
                  <li>Model-specific mechanical research</li>
                  <li>Personalised viewing and road-test checklist</li>
                  <li>Valuation and negotiation guidance</li>
                  <li>Advert description analysis</li>
                </ul>
                <button className="cw-primary" type="button" onClick={createBuyerGuide} disabled={busy}>
                  {busy ? "Creating your guide…" : "Choose Buyer’s Guide"} {!busy && <ArrowRight size={17} />}
                </button>
              </article>
              <article className="cw-package cw-package-future">
                <span className="cw-package-tag cw-muted-tag">COMING LATER</span>
                <h2>Buyer’s Guide + Full HPI</h2>
                <div className="cw-price cw-price-muted">Coming soon</div>
                <p className="cw-package-copy">Everything in the Buyer’s Safety Guide, with additional vehicle-history checks.</p>
                <ul>
                  <li>Everything in the Buyer’s Safety Guide</li>
                  <li>Outstanding finance information</li>
                  <li>Stolen vehicle checks</li>
                  <li>Insurance write-off information</li>
                  <li>Additional vehicle history analysis</li>
                </ul>
                <button className="cw-secondary" type="button" disabled>Not available yet</button>
              </article>
            </div>
            {error && <p className="cw-error" role="alert">{error}</p>}
            {url && (
              <div className="cw-success">
                <strong>Your Buyer’s Safety Guide has been created.</strong>
                <a href={url}>Open your guide <ArrowRight size={15} /></a>
              </div>
            )}
          </>
        )}
      </section>
      <footer className="cw-footer">
        <span>coverwise<span className="cw-brand-period">.</span></span>
        <span>Buyer’s Safety Guide</span>
      </footer>
    </main>
  );
}
