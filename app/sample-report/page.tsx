import { m24bklSample as v, uniqueMileageRecords } from "@/lib/vdi-report";
import { SampleIntelligence } from "./sample-intelligence";

const miles = uniqueMileageRecords(v.mileageRecords);
const first = miles[0];
const latest = miles[miles.length - 1];
const increase = latest.mileage - first.mileage;
const fmt = (n: number) => n.toLocaleString("en-GB");
const date = (s: string) => s;

function Metric({ label, value, note, tone = "neutral" }: { label: string; value: string; note: string; tone?: "neutral" | "good" }) {
  return <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
    <div className="text-[11px] font-bold uppercase tracking-[.14em] text-slate-500">{label}</div>
    <div className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">{value}</div>
    <div className={`mt-2 text-xs leading-5 ${tone === "good" ? "text-emerald-700" : "text-slate-500"}`}>{note}</div>
  </div>;
}

export default function SampleReportPage() {
  const chartMin = first.mileage;
  const chartMax = latest.mileage;
  const points = miles.map((r, i) => {
    const x = 42 + (i / Math.max(1, miles.length - 1)) * 716;
    const y = 176 - ((r.mileage - chartMin) / Math.max(1, chartMax - chartMin)) * 126;
    return { ...r, x, y };
  });
  return <main className="min-h-screen bg-[#f4f6f4] text-slate-900">
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
        <a href="/" className="flex items-center gap-2 font-bold tracking-tight"><span className="grid h-9 w-9 place-items-center rounded-xl bg-[#123d32] text-lg text-white">C</span><span className="text-xl">coverwise<span className="text-emerald-600">.</span></span></a>
        <div className="flex items-center gap-3"><span className="hidden rounded-full bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800 sm:inline-flex">SAMPLE REPORT</span><a href="/" className="rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50">Back to CoverWise</a></div>
      </div>
    </header>

    <div className="mx-auto max-w-6xl px-5 py-8 sm:py-12">
      <div className="mb-6 flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-[.14em] text-slate-500"><span>CoverWise Complete</span><span>·</span><span>Vehicle intelligence report</span><span>·</span><span>Sample</span></div>
      <section className="overflow-hidden rounded-[28px] bg-[#102f29] text-white shadow-xl">
        <div className="grid gap-8 p-7 sm:p-10 lg:grid-cols-[1.3fr_.7fr] lg:items-end">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-emerald-100"><span className="h-2 w-2 rounded-full bg-emerald-300"/> Provider check completed</div>
            <h1 className="mt-5 text-4xl font-semibold tracking-tight sm:text-5xl">{v.make} {v.model}</h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-emerald-50/75">A structured look at the vehicle identity, recorded history and mileage information returned by the vehicle data provider.</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <div className="rounded-xl border border-white/20 bg-white/10 px-4 py-3"><div className="text-[10px] font-bold tracking-widest text-emerald-100/70">REGISTRATION</div><div className="mt-1 text-xl font-bold tracking-wider">{v.registration}</div></div>
              <div className="rounded-xl border border-white/20 bg-white/10 px-4 py-3"><div className="text-[10px] font-bold tracking-widest text-emerald-100/70">YEAR</div><div className="mt-1 text-xl font-bold">{v.year}</div></div>
              <div className="rounded-xl border border-white/20 bg-white/10 px-4 py-3"><div className="text-[10px] font-bold tracking-widest text-emerald-100/70">COLOUR</div><div className="mt-1 text-xl font-bold">{v.colour}</div></div>
            </div>
          </div>
          <div className="rounded-2xl border border-white/15 bg-white/[.07] p-5">
            <div className="text-xs font-bold uppercase tracking-[.16em] text-emerald-100/70">Report snapshot</div>
            <div className="mt-5 grid grid-cols-2 gap-5">
              <div><div className="text-3xl font-semibold">{v.previousKeepers}</div><div className="mt-1 text-xs text-emerald-100/70">Previous keepers</div></div>
              <div><div className="text-3xl font-semibold">{fmt(latest.mileage)}</div><div className="mt-1 text-xs text-emerald-100/70">Latest recorded MOT miles</div></div>
              <div><div className="text-3xl font-semibold">{v.mileageRecordsReturned}</div><div className="mt-1 text-xs text-emerald-100/70">Mileage records returned</div></div>
              <div><div className="text-3xl font-semibold">0</div><div className="mt-1 text-xs text-emerald-100/70">Adverse marker records returned*</div></div>
            </div>
          </div>
        </div>
      </section>

      <SampleIntelligence />

      <section className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="Finance records" value={String(v.financeRecords)} note="No finance records returned by this check." tone="good"/>
        <Metric label="Write-off records" value={String(v.writeOffRecords)} note="No write-off record returned." tone="good"/>
        <Metric label="Stolen markers" value={String(v.stolenRecords)} note="No stolen marker returned." tone="good"/>
        <Metric label="Mileage anomaly" value="Not detected" note="Provider's mileage anomaly flag was false." tone="good"/>
      </section>

      <section className="mt-10">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3"><div><div className="text-xs font-bold uppercase tracking-[.15em] text-emerald-800">01 · Vehicle identity</div><h2 className="mt-2 text-2xl font-semibold tracking-tight">The vehicle at a glance</h2></div><p className="text-xs text-slate-500">Source: VDG Full check</p></div>
        <div className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
          {[[ "Make", v.make ],["Model / derivative", v.model],["First registered", date(v.firstRegistered)],["Fuel",v.fuel],["Engine",`${fmt(v.engineCc)} cc`],["Transmission",v.transmission],["Gears",String(v.gears)],["Colour",v.colour],["Previous keepers",String(v.previousKeepers)],["Latest keeper change",v.latestKeeperChange],["Latest V5C issued",v.latestV5cIssued],["Previous registration",`${v.previousRegistration} · ${v.previousRegistrationDate}`]].map(([k,val])=><div key={k} className="border-b border-slate-100 pb-3"><div className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{k}</div><div className="mt-1.5 text-sm font-semibold text-slate-800">{val}</div></div>)}
        </div>
      </section>

      <section className="mt-10">
        <div className="mb-4"><div className="text-xs font-bold uppercase tracking-[.15em] text-emerald-800">02 · History and provenance</div><h2 className="mt-2 text-2xl font-semibold tracking-tight">What the check returned</h2><p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">These are provider results for this registration at the time of the check. A clear result is not a guarantee against undisclosed, unrecorded or later events.</p></div>
        <div className="grid gap-3 md:grid-cols-2">
          {[
            ["Outstanding finance", "No finance records returned", "No finance record was present in the supplied response. This is not a lender settlement confirmation."],
            ["Write-off history", "No write-off record returned", "The provider returned WrittenOff: false and a write-off record count of zero."],
            ["Stolen vehicle markers", "No stolen marker returned", "The provider returned Stolen: false and zero MIAFTR stolen records."],
            ["Import / export / scrap", "No markers returned", "Imported, exported and scrapped flags were all false in the supplied response."],
            ["High-risk records", "Zero records returned", "No high-risk record was listed in this response."],
            ["Registration history", "One previous registration recorded", `Previous VRM ${v.previousRegistration}; changed on ${v.previousRegistrationDate}.`]
          ].map(([title,status,detail])=><article key={title} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-start justify-between gap-3"><h3 className="font-semibold">{title}</h3><span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-800">CLEAR RESULT</span></div><div className="mt-3 text-sm font-semibold text-slate-800">{status}</div><p className="mt-2 text-xs leading-5 text-slate-500">{detail}</p></article>)}
        </div>
      </section>

      <section className="mt-10">
        <div className="mb-4"><div className="text-xs font-bold uppercase tracking-[.15em] text-emerald-800">03 · Mileage intelligence</div><h2 className="mt-2 text-2xl font-semibold tracking-tight">Mileage progression</h2><p className="mt-2 text-sm text-slate-600">The provider returned {v.mileageRecordsReturned} records. One entry is a duplicate of the same date and reading, leaving {miles.length} unique readings for the chart.</p></div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="grid gap-4 sm:grid-cols-3">
            <div><div className="text-[10px] font-bold uppercase tracking-widest text-slate-400">First supplied reading</div><div className="mt-1 text-2xl font-semibold">{fmt(first.mileage)} mi</div><div className="text-xs text-slate-500">{first.date}</div></div>
            <div><div className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Latest supplied reading</div><div className="mt-1 text-2xl font-semibold">{fmt(latest.mileage)} mi</div><div className="text-xs text-slate-500">{latest.date}</div></div>
            <div><div className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Recorded increase</div><div className="mt-1 text-2xl font-semibold text-emerald-800">+{fmt(increase)} mi</div><div className="text-xs text-slate-500">Across supplied MOT records</div></div>
          </div>
          <div className="mt-7 overflow-hidden">
            <svg viewBox="0 0 800 220" role="img" aria-label="Mileage readings increase steadily from 2018 to 2026" className="w-full">
              {[50,113,176].map(y=><line key={y} x1="35" x2="770" y1={y} y2={y} stroke="#e7ece8" strokeDasharray="4 5"/>)}
              <polyline points={points.map(p=>`${p.x},${p.y}`).join(" ")} fill="none" stroke="#147653" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>
              {points.map((p,i)=><g key={p.date+"-"+i}><circle cx={p.x} cy={p.y} r="5" fill="#147653" stroke="white" strokeWidth="2"/><text x={p.x} y={p.y-12} fontSize="10" textAnchor="middle" fill="#334155" fontWeight="700">{fmt(p.mileage)}</text><text x={p.x} y="205" fontSize="10" textAnchor="middle" fill="#64748b">{p.date.slice(-4)}</text></g>)}
            </svg>
          </div>
          <div className="mt-3 rounded-xl bg-emerald-50 p-4 text-sm leading-6 text-emerald-950"><b>What this suggests:</b> The unique readings rise consistently across the supplied MOT history, and the provider did not detect a mileage anomaly. This supports a consistent recorded mileage pattern; it does not independently prove the odometer has never been altered.</div>
          <div className="mt-6 overflow-x-auto"><table className="w-full min-w-[420px] text-left text-sm"><thead className="border-b border-slate-200 text-[10px] uppercase tracking-widest text-slate-400"><tr><th className="py-3">MOT date</th><th className="py-3">Recorded mileage</th><th className="py-3">Source</th></tr></thead><tbody>{v.mileageRecords.map((r,i)=><tr key={r.date+"-"+i} className="border-b border-slate-100"><td className="py-3">{r.date}</td><td className="py-3 font-semibold">{fmt(r.mileage)} mi</td><td className="py-3 text-slate-500">{r.source}</td></tr>)}</tbody></table></div>
        </div>
      </section>

      <section className="mt-10">
        <div className="mb-4"><div className="text-xs font-bold uppercase tracking-[.15em] text-emerald-800">04 · Buyer considerations</div><h2 className="mt-2 text-2xl font-semibold tracking-tight">What to verify before buying</h2><p className="mt-2 text-sm text-slate-600">The provider response is a history dataset, not a mechanical inspection or valuation.</p></div>
        <div className="grid gap-3 md:grid-cols-2">
          <article className="rounded-2xl border border-slate-200 bg-white p-5"><h3 className="font-semibold">Confirm the finance position</h3><p className="mt-2 text-sm leading-6 text-slate-600">Although no finance record was returned, ask the seller to confirm the vehicle is free of finance and obtain appropriate evidence before purchase.</p></article>
          <article className="rounded-2xl border border-slate-200 bg-white p-5"><h3 className="font-semibold">Review the registration change</h3><p className="mt-2 text-sm leading-6 text-slate-600">Ask why the vehicle changed from {v.previousRegistration} to {v.registration} in June 2020 and check the V5C and service documents tell a consistent story.</p></article>
          <article className="rounded-2xl border border-slate-200 bg-white p-5"><h3 className="font-semibold">Validate the mileage with paperwork</h3><p className="mt-2 text-sm leading-6 text-slate-600">Compare the MOT readings with invoices, service stamps and any digital service history. The duplicate February 2024 entry has been retained in the record table but counted once in the chart.</p></article>
          <article className="rounded-2xl border border-slate-200 bg-white p-5"><h3 className="font-semibold">Arrange an independent inspection</h3><p className="mt-2 text-sm leading-6 text-slate-600">Check cold start, gearbox operation, quattro drivetrain, suspension, brakes, tyres and evidence of accident repair with a suitably qualified specialist. These are inspection suggestions, not faults identified by the data check.</p></article>
        </div>
      </section>

      <section className="mt-10 rounded-2xl border border-dashed border-slate-300 bg-white p-6 sm:p-8">
        <div className="text-xs font-bold uppercase tracking-[.15em] text-emerald-800">05 · Financial picture</div><h2 className="mt-2 text-2xl font-semibold tracking-tight">Valuation and ownership costs</h2>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">Not calculated in this sample. The supplied VDG response does not contain a verified asking price, current market comparables, insurance quote, vehicle tax rate or fuel-cost assumptions. CoverWise should only populate these figures when it has suitable supporting inputs and sources.</p>
        <div className="mt-5 grid gap-3 sm:grid-cols-3">{["Market value","3-year depreciation","Monthly running cost"].map(x=><div key={x} className="rounded-xl bg-slate-50 p-4"><div className="text-xs text-slate-500">{x}</div><div className="mt-2 font-semibold text-slate-400">Not enough data</div></div>)}</div>
      </section>

      <section className="mt-10 rounded-2xl bg-[#102f29] p-7 text-white sm:p-9">
        <div className="text-xs font-bold uppercase tracking-[.15em] text-emerald-200">06 · Sample report conclusion</div>
        <h2 className="mt-3 text-2xl font-semibold">A consistent recorded mileage pattern and no adverse markers returned</h2>
        <p className="mt-4 max-w-3xl text-sm leading-7 text-emerald-50/80">The supplied VDG response returned no finance, write-off, stolen, import, export or scrap markers, and its mileage anomaly flag was false. The MOT mileage readings increase consistently after removing one duplicate entry. This is a positive result from the data supplied, but it is not a guarantee of clear title, mechanical condition or future reliability. A purchase decision still needs document checks, a physical inspection and a market-price assessment.</p>
      </section>

      <footer className="mt-8 border-t border-slate-200 py-6 text-xs leading-6 text-slate-500">
        <p><b>Data source:</b> {v.provider}. Sample based on the successful provider response previously retrieved for {v.registration}. Check date shown for this demonstration: {v.checkedAt}.</p>
        <p className="mt-2">*“No record returned” means no matching record was present in the supplied provider response. It does not guarantee that no event has ever occurred. This is a demonstration report, not a live re-check, vehicle inspection, warranty or legal advice.</p>
        <p className="mt-2">CoverWise Complete · Sample report · Report layout demonstration</p>
      </footer>
    </div>
  </main>;
}
