export type VehicleIntelligence = {
  status: "complete" | "limited";
  researchedAt: string;
  vehicleMatch: string;
  overview: string;
  goodPoints: string[];
  vehicleSpecificIssues: { title: string; detail: string; source: string; date: string }[];
  commonFaults: {
    title: string;
    relevance: string;
    evidence: "technical" | "repeated" | "anecdotal" | "unverified";
    symptoms: string;
    practicalCheck: string;
    specialistCheck: string;
    consequence: string;
  }[];
  valuation: { currency: string; low: number | null; fair: number | null; high: number | null; askingPrice: number | null; assessment: string; sampleSize: number; mileageAdjusted: boolean; comparables: { title: string; price: number; mileage: number | null; year: string; url: string }[] };
  motAnalysis: { summary: string; timeline: { date: string; result: string; mileage: number | null; defects: string[]; advisories: string[] }[]; mileageTrend: string; recurringPatterns: string[]; possibleOutstandingItems: string[]; dataLimitations: string[] };
  sellerQuestions: string[];
  inspectionItems: {
    area: string;
    check: string;
    resultOptions: string[];
  }[];
  limitations: string[];
  sources: { title: string; url: string; sourceType: string }[];
};

const schema = {
  type: "object",
  additionalProperties: false,
  properties: {
    status: { type: "string", enum: ["complete", "limited"] },
    researchedAt: { type: "string" },
    vehicleMatch: { type: "string" },
    overview: { type: "string" },
    goodPoints: { type: "array", items: { type: "string" } },
    vehicleSpecificIssues: { type: "array", items: { type: "object", additionalProperties: false, properties: { title: { type: "string" }, detail: { type: "string" }, source: { type: "string" }, date: { type: "string" } }, required: ["title", "detail", "source", "date"] } },
    commonFaults: {
      type: "array",
      items: {
        type: "object", additionalProperties: false,
        properties: {
          title: { type: "string" }, relevance: { type: "string" },
          evidence: { type: "string", enum: ["technical", "repeated", "anecdotal", "unverified"] },
          symptoms: { type: "string" }, practicalCheck: { type: "string" },
          specialistCheck: { type: "string" }, consequence: { type: "string" }
        },
        required: ["title", "relevance", "evidence", "symptoms", "practicalCheck", "specialistCheck", "consequence"]
      }
    },
    valuation: { type: "object", additionalProperties: false, properties: {
      currency: { type: "string" }, low: { type: ["number", "null"] }, fair: { type: ["number", "null"] }, high: { type: ["number", "null"] },
      askingPrice: { type: ["number", "null"] }, assessment: { type: "string" }, sampleSize: { type: "integer" }, mileageAdjusted: { type: "boolean" },
      comparables: { type: "array", items: { type: "object", additionalProperties: false, properties: {
        title: { type: "string" }, price: { type: "number" }, mileage: { type: ["number", "null"] }, year: { type: "string" }, url: { type: "string" }
      }, required: ["title", "price", "mileage", "year", "url"] } }
    }, required: ["currency", "low", "fair", "high", "askingPrice", "assessment", "sampleSize", "mileageAdjusted", "comparables"] },
    motAnalysis: { type: "object", additionalProperties: false, properties: {
      summary: { type: "string" },
      timeline: { type: "array", items: { type: "object", additionalProperties: false, properties: {
        date: { type: "string" }, result: { type: "string" }, mileage: { type: ["number", "null"] },
        defects: { type: "array", items: { type: "string" } }, advisories: { type: "array", items: { type: "string" } }
      }, required: ["date", "result", "mileage", "defects", "advisories"] } },
      mileageTrend: { type: "string" }, recurringPatterns: { type: "array", items: { type: "string" } },
      possibleOutstandingItems: { type: "array", items: { type: "string" } }, dataLimitations: { type: "array", items: { type: "string" } }
    }, required: ["summary", "timeline", "mileageTrend", "recurringPatterns", "possibleOutstandingItems", "dataLimitations"] },
    sellerQuestions: { type: "array", items: { type: "string" } },
    inspectionItems: {
      type: "array",
      items: {
        type: "object", additionalProperties: false,
        properties: {
          area: { type: "string" }, check: { type: "string" },
          resultOptions: { type: "array", items: { type: "string" } }
        },
        required: ["area", "check", "resultOptions"]
      }
    },
    limitations: { type: "array", items: { type: "string" } },
    sources: {
      type: "array",
      items: {
        type: "object", additionalProperties: false,
        properties: { title: { type: "string" }, url: { type: "string" }, sourceType: { type: "string" } },
        required: ["title", "url", "sourceType"]
      }
    }
  },
  required: ["status", "researchedAt", "vehicleMatch", "overview", "goodPoints", "commonFaults", "vehicleSpecificIssues", "valuation", "motAnalysis", "sellerQuestions", "inspectionItems", "limitations", "sources"]
} as const;

function words(value: string) { return value.trim().split(/\s+/).filter(Boolean).length; }
function enforceLimits(data: VehicleIntelligence): VehicleIntelligence {
  data.overview = data.overview.split(/\s+/).slice(0, 60).join(" ");
  data.goodPoints = data.goodPoints.slice(0, 5).map(x => x.split(/\s+/).slice(0, 20).join(" "));
  data.commonFaults = data.commonFaults.filter(f => f.evidence !== "unverified").slice(0, 3).map(f => ({
    ...f,
    title: f.title.split(/\s+/).slice(0, 8).join(" "),
    relevance: f.relevance.split(/\s+/).slice(0, 20).join(" "),
    symptoms: f.symptoms.split(/\s+/).slice(0, 25).join(" "),
    practicalCheck: f.practicalCheck.split(/\s+/).slice(0, 25).join(" "),
    specialistCheck: f.specialistCheck.split(/\s+/).slice(0, 20).join(" "),
    consequence: f.consequence.split(/\s+/).slice(0, 15).join(" ")
  }));
  data.vehicleSpecificIssues = (data.vehicleSpecificIssues || []).slice(0, 5);
  data.valuation.comparables = data.valuation.comparables.filter(c => c.url.startsWith("https://") || c.url.startsWith("http://")).slice(0, 8);
  data.motAnalysis.timeline = data.motAnalysis.timeline.slice(0, 20);
  data.motAnalysis.recurringPatterns = data.motAnalysis.recurringPatterns.slice(0, 8);
  data.motAnalysis.possibleOutstandingItems = data.motAnalysis.possibleOutstandingItems.slice(0, 8);
  data.motAnalysis.dataLimitations = data.motAnalysis.dataLimitations.slice(0, 5);
  data.sellerQuestions = data.sellerQuestions.slice(0, 10).map(x => x.split(/\s+/).slice(0, 20).join(" "));
  data.inspectionItems = data.inspectionItems.slice(0, 25).map(x => ({
    ...x, area: x.area.split(/\s+/).slice(0, 5).join(" "),
    check: x.check.split(/\s+/).slice(0, 22).join(" "),
    resultOptions: x.resultOptions.slice(0, 5).map(o => o.split(/\s+/).slice(0, 5).join(" "))
  }));
  data.limitations = data.limitations.slice(0, 5);
  data.sources = data.sources.filter(s => s.url.startsWith("https://") || s.url.startsWith("http://")).slice(0, 12);
  return data;
}

export async function startVehicleIntelligence(vehicle: Record<string, unknown>): Promise<string> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("OPENAI_API_KEY is missing from the deployed Vercel environment.");
  const make = String(vehicle.make || "");
  const model = String(vehicle.model || "");
  const year = String(vehicle.year || "");
  const fuel = String(vehicle.fuel || "");
  const engine = String(vehicle.engine || "");
  const transmission = String(vehicle.transmission || "");
  const body = {
    background: true,
    model: process.env.OPENAI_MODEL || "gpt-5.4",
    tools: [{ type: "web_search", search_context_size: "medium" }],
    tool_choice: "required",
    text: { format: { type: "json_schema", name: "coverwise_vehicle_intelligence", strict: true, schema } },
    input: [
      {
        role: "system",
        content: `You are CoverWise's cautious UK used-car research analyst. Research only the exact UK vehicle configuration supplied. Use web search and cite real source URLs. Prioritise manufacturer technical information, official recalls, reputable specialist repair sources, recognised automotive publications and corroborated owner communities. Never invent a source, defect rate, repair price, recall, technical bulletin or specification.

IDENTITY GATE: First establish the correct generation, model derivative, year range, engine family/code, output, fuel, transmission and drivetrain using the strongest available sources. Do not merge specifications from different generations, markets, trims or engine variants. Manufacturer documentation for the exact generation/derivative takes precedence over generic specification aggregators. If sources conflict, investigate the conflict; do not guess or repeat both as equally credible. State what is confirmed and what remains uncertain. If a critical identifier cannot be verified, explicitly limit the report and exclude claims that depend on it.

FAULT EVIDENCE GATE: A common issue is a model-level risk only, never a diagnosis of this individual car. Never say or imply that this vehicle has the issue unless vehicle-specific evidence supplied by the lookup or inspection proves it. For every proposed issue, establish which exact population the evidence concerns: this exact derivative/engine/gearbox, the wider generation, or the wider platform. Include it only if the evidence genuinely applies to this vehicle; label wider-generation/platform evidence clearly in the relevance field and explain the limitation. Do not transfer faults from a different engine, gearbox, drivetrain, market or generation.

Evidence labels must mean: technical = an authoritative manufacturer/technical document directly supports the specific failure mode or affected component; repeated = multiple independent credible sources or a clear recurring pattern support the issue in the applicable vehicle population; anecdotal = owner reports or isolated specialist observations only, with no stronger corroboration. A specification page, single forum post or generic reliability statistic does not prove a mechanical fault. Do not label an issue repeated based on copied articles or duplicate reports. Anecdotal items must be explicitly described as lower-confidence reports. If evidence is weak, indirect, contradictory or not applicable, omit the issue rather than padding the list. Do not present routine wear items as model-specific defects unless there is evidence of an unusual pattern.

For each included issue, relevance must state the evidence scope and why it applies (or is only cautiously relevant) to the supplied vehicle. Symptoms must describe observable signs, not assert that they are present. Practical checks must be safe and realistically possible for a buyer; reserve diagnostic work for a specialist. Keep potential consequences proportionate and do not invent repair costs. Sources must be actual URLs opened/used to support the research; do not include search-result guesses or sources that do not support the claims.

The customer report has fixed limits: overview <=60 words; max 5 good points <=20 words each, prioritising specific benefits supported by owner reviews/communities and reputable road tests; aim for exactly 3 common model drawbacks only when independently evidenced, otherwise return fewer; aim for 3–5 genuinely evidenced model-specific issues, but return fewer if evidence is insufficient; separate these from max 5 vehicle-specific issues; for each fault relevance <=20 words, symptoms <=25, practicalCheck <=25, specialistCheck <=20, consequence <=15; max 10 seller questions <=20 words; max 25 inspection items with check <=22 words and <=5 result options. Do not pad empty sections. Return fewer findings if evidence is weak. VEHICLE-SPECIFIC ISSUES: Populate vehicleSpecificIssues only from the supplied individual vehicle MOT/lookup records or other direct evidence about this registration. Include up to 5 concrete issues flagged on this specific car, with the actual MOT date/source and the issue. Do not infer that an advisory remains unresolved if later MOT history does not support that. If no individual-car issues are evidenced, return an empty array. Keep model-level commonFaults separate. Aim for 3–5 model-specific faults only where credible evidence supports them; never force a minimum. Every common fault evidence must be technical, repeated, anecdotal or unverified; omit unverified faults from commonFaults. GOOD POINTS: Return up to 5 genuine strengths owners commonly praise for this exact generation/derivative, prioritising repeat owner sentiment supported by multiple independent owner communities/reviews and reputable road tests. Do not invent owner consensus; cite the sources. COMMON DRAWBACKS: Return up to 3 of the strongest evidenced model-level weaknesses relevant to this exact configuration; fewer is better than padding. VEHICLE-SPECIFIC ISSUES: only direct records for this registration, and zero if none. Practical checks must be safe and realistically possible for a buyer; clearly reserve diagnostic work for a specialist. Sources must be actual URLs used in research.`
      },
      {
        role: "user",
        content: "Create the CoverWise report for this exact UK vehicle. Vehicle identity: " + JSON.stringify({ make, model, year, fuel, engine, transmission, colour: vehicle.colour, bodyType: vehicle.bodyType, registration: vehicle.registration, askingPrice: vehicle.price, recordedMileage: vehicle.mileage }) + ". Raw vehicle-provider data, including any available MOT tests, advisories, failures and odometer readings: " + JSON.stringify(vehicle.sourceData || {}).slice(0, 25000) + ". First verify exact generation and configuration. Research up to 5 owner-valued strengths and up to 3 common drawbacks for this exact configuration; do not force a minimum for either. Keep individual-car record findings separate. Analyse every MOT event and mileage reading present in the supplied data. Build a dated MOT timeline, identify recurring advisories/defects and mileage inconsistencies, and list possible outstanding items only when later records do not show resolution; an advisory alone is not proof it remains unresolved. Never invent missing tests or mileage. Use the supplied asking price and conduct focused live web research for up to 5 comparable UK listings matching exact derivative, generation, year, engine, transmission, drivetrain and as-close-as-possible mileage. Return low, fair midpoint and high asking-price benchmarks only if you find enough genuine comparable listings; otherwise use null benchmarks and explain limitations. Include up to 8 comparables with real listing URLs, asking prices, years and mileages. Do not treat asking prices as completed sale prices. Adjust interpretation for mileage and condition where evidence allows. Generate seller questions and inspection points tailored to both model risks and actual MOT/mileage findings. If data is missing, say so rather than guessing."
      }
    ]
  };
  try {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { "Authorization": "Bearer " + apiKey, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20000)
    });
    if (!response.ok) {
      const details = (await response.text()).slice(0, 700);
      console.error("CoverWise intelligence API error", response.status, details);
      throw new Error("OpenAI returned HTTP " + response.status + ": " + details);
    }
    const result = await response.json();
    if (!result.id) throw new Error("OpenAI accepted the request but did not return a research job ID.");
    return String(result.id);
  } catch (error) {
    console.error("CoverWise intelligence start failed", error);
    throw error instanceof Error ? error : new Error("Unknown OpenAI research error.");
  }
}

export type IntelligencePoll =
  | { status: "pending" }
  | { status: "complete"; intelligence: VehicleIntelligence }
  | { status: "failed"; error: string };

export async function pollVehicleIntelligence(responseId: string): Promise<IntelligencePoll> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("OPENAI_API_KEY is missing from the deployed Vercel environment.");
  const response = await fetch("https://api.openai.com/v1/responses/" + encodeURIComponent(responseId), {
    method: "GET",
    headers: { "Authorization": "Bearer " + apiKey },
    signal: AbortSignal.timeout(12000)
  });
  if (!response.ok) {
    const details = (await response.text()).slice(0, 700);
    throw new Error("OpenAI returned HTTP " + response.status + ": " + details);
  }
  const result = await response.json();
  if (result.status === "queued" || result.status === "in_progress") return { status: "pending" };
  if (result.status === "failed" || result.status === "cancelled" || result.status === "incomplete") {
    return { status: "failed", error: String(result.error?.message || result.incomplete_details?.reason || ("Research job " + result.status)).slice(0, 900) };
  }
  if (result.status !== "completed") return { status: "pending" };
  const textOutput = result.output_text || (result.output || []).flatMap((item: any) => item.content || []).find((item: any) => item.type === "output_text")?.text;
  if (!textOutput) return { status: "failed", error: "OpenAI completed the research job but returned no report text." };
  try {
    const parsed = JSON.parse(textOutput) as VehicleIntelligence;
    parsed.researchedAt = new Date().toISOString();
    if (!Array.isArray(parsed.commonFaults) || !Array.isArray(parsed.sources)) throw new Error("Required research sections are missing.");
    return { status: "complete", intelligence: enforceLimits(parsed) };
  } catch (error) {
    return { status: "failed", error: error instanceof Error ? error.message : "Could not read the completed research report." };
  }
}
