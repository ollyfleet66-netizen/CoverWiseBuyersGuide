"use client";

const scores = [
  { label: "History checks", score: 92, note: "No adverse finance, write-off, stolen, import, export or scrap markers returned." },
  { label: "Mileage confidence", score: 88, note: "Nine unique MOT readings rise consistently; provider anomaly flag was false." },
  { label: "Mechanical confidence", score: 45, note: "No physical inspection, service history or full MOT defect analysis supplied." },
  { label: "Market position", score: 70, note: "Several close adverts found, but condition and exact specification still need checking." },
  { label: "Ownership-cost confidence", score: 35, note: "Insurance, exact VED band, real-world mpg and maintenance history are missing." }
];

const comparables = [
  { title: "2015 TT S line quattro S tronic", price: "£10,500", miles: "88,760 mi", source: "AutoUncle / Exchange & Mart", url: "https://www.autouncle.co.uk/en-gb/d/44796091-used-2015-audi-tt-s-line-226-bhp" },
  { title: "2015 TT S line quattro S tronic", price: "£11,980", miles: "90,000 mi", source: "PistonHeads", url: "https://www.pistonheads.com/buy/listing/20787395" },
  { title: "2015 TT S line quattro S tronic", price: "£12,495", miles: "92,000 mi", source: "PistonHeads", url: "https://www.pistonheads.com/buy/listing/20787790" },
  { title: "2015 TT S line quattro S tronic", price: "£11,200", miles: "93,676 mi", source: "PistonHeads", url: "https://www.pistonheads.com/buy/listing/18618815" }
];

export function SampleIntelligence() {
  return <section className="mt-10 space-y-6">
    <div className="rounded-[26px] border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="text-xs font-bold uppercase tracking-[.15em] text-emerald-800">CoverWise intelligence</div>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight">Meet the Red Quattro</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">A sharp-looking, all-weather sports coupe with a useful recorded mileage trail. Its history check is encouraging, but the mechanical and ownership picture is not yet complete.</p>
        </div>
        <div className="rounded-2xl bg-[#102f29] px-5 py-4 text-white">
          <div className="text-[10px] font-bold uppercase tracking-[.16em] text-emerald-100/70">Provisional buying confidence</div>
          <div className="mt-1 text-4xl font-semibold">66<span className="text-lg text-emerald-100/70">/100</span></div>
          <div className="mt-1 text-xs text-amber-200">Moderate · evidence incomplete</div>
        </div>
      </div>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {scores.map((item) => <div key={item.label} className="rounded-xl bg-slate-50 p-4">
          <div className="flex items-center justify-between gap-2"><span className="text-xs font-semibold text-slate-700">{item.label}</span><b className="text-lg tabular-nums">{item.score}</b></div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200"><div className="h-full rounded-full bg-emerald-700" style={{ width: item.score + "%" }}/></div>
          <p className="mt-2 text-[11px] leading-5 text-slate-500">{item.note}</p>
        </div>)}
      </div>
      <p className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-5 text-amber-950"><b>How to read this score:</b> It is a provisional CoverWise evidence-and-buying-confidence score for this sample, not a crash-safety rating, mechanical diagnosis or probability of failure. Missing evidence lowers confidence; it is not automatically treated as a fault. The score must be recalculated when full MOT defects, service records, asking price and inspection results are available.</p>
    </div>

    <div className="rounded-[26px] border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <div className="text-xs font-bold uppercase tracking-[.15em] text-emerald-800">Financial forecast · market estimate</div>
      <h2 className="mt-2 text-2xl font-semibold tracking-tight">What might it be worth?</h2>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">Four closely matching 2015 2.0-litre petrol S line quattro S tronic adverts were found around 88,760–93,676 miles. This sample is at 98,633 miles, so the estimate is deliberately below most of those asking prices. Advertised prices are not completed sale prices.</p>
      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl bg-slate-50 p-4"><div className="text-xs text-slate-500">Indicative lower asking range</div><div className="mt-1 text-2xl font-semibold">£9,500</div></div>
        <div className="rounded-xl bg-emerald-50 p-4"><div className="text-xs text-emerald-800">Indicative midpoint</div><div className="mt-1 text-2xl font-semibold text-emerald-950">£10,250</div></div>
        <div className="rounded-xl bg-slate-50 p-4"><div className="text-xs text-slate-500">Indicative upper asking range</div><div className="mt-1 text-2xl font-semibold">£11,000</div></div>
      </div>
      <div className="mt-6">
        <h3 className="font-semibold">Illustrative 3-year depreciation</h3>
        <p className="mt-1 text-xs leading-5 text-slate-500">Starting from the £10,250 midpoint and applying an assumed 8% annual reduction. This is a planning scenario, not a sourced future valuation or guaranteed resale price.</p>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[["Today","£10,250"],["Year 1","£9,430"],["Year 2","£8,680"],["Year 3","£7,990"]].map(([year,value]) => <div key={year} className="rounded-xl border border-slate-200 p-4"><div className="text-xs text-slate-500">{year}</div><div className="mt-1 text-xl font-semibold tabular-nums">{value}</div></div>)}
        </div>
      </div>
      <div className="mt-6 overflow-x-auto">
        <h3 className="mb-3 font-semibold">Comparable UK adverts used</h3>
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead className="border-b border-slate-200 text-[10px] uppercase tracking-widest text-slate-400"><tr><th className="py-2">Comparable</th><th className="py-2">Asking</th><th className="py-2">Mileage</th><th className="py-2">Source</th></tr></thead>
          <tbody>{comparables.map(c => <tr key={c.url} className="border-b border-slate-100"><td className="py-3 font-medium">{c.title}</td><td className="py-3 font-semibold">{c.price}</td><td className="py-3">{c.miles}</td><td className="py-3"><a className="text-emerald-800 underline underline-offset-2" href={c.url} target="_blank" rel="noreferrer">{c.source}</a></td></tr>)}</tbody>
        </table>
      </div>
      <p className="mt-4 text-xs leading-5 text-slate-500">This is a sample market estimate only. We do not have the car's asking price, condition, options, service history or accident-repair evidence. A proper report should refresh comparable adverts at the time each customer runs the check and adjust for exact derivative, mileage, condition and location.</p>
    </div>

    <div className="rounded-[26px] border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <div className="text-xs font-bold uppercase tracking-[.15em] text-emerald-800">Running-cost forecast</div>
      <h2 className="mt-2 text-2xl font-semibold tracking-tight">What it costs to own</h2>
      <p className="mt-2 text-sm leading-6 text-slate-600">We should not invent a monthly ownership figure from this VDG response. It does not include a verified CO₂ figure, insurance quote, real-world fuel economy, annual mileage or maintenance condition.</p>
      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {["Fuel: needs annual mileage and mpg assumption","VED: needs verified CO₂ / registration tax band","Insurance: requires a personalised quote","Maintenance: requires condition and service evidence"].map(x => <div key={x} className="rounded-xl bg-slate-50 p-4 text-sm font-medium text-slate-700">{x}</div>)}
      </div>
      <p className="mt-5 rounded-xl bg-slate-50 p-4 text-xs leading-5 text-slate-600">For the live product, CoverWise can calculate fuel and depreciation from transparent assumptions, retrieve the correct VED band where supported, and ask the buyer for annual mileage and insurance quote. It should label estimates separately from verified costs.</p>
    </div>
  </section>;
}
