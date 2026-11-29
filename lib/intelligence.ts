export type VehicleIntelligence = {
  status: "complete" | "limited";
  researchedAt: string;
  vehicleMatch: string;
  overview: string;
  goodPoints: string[];
  commonFaults: {
    title: string;
    relevance: string;
    evidence: "technical" | "repeated" | "anecdotal" | "unverified";
    symptoms: string;
    practicalCheck: string;
    specialistCheck: string;
    consequence: string;
  }[];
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
  required: ["status", "researchedAt", "vehicleMatch", "overview", "goodPoints", "commonFaults", "sellerQuestions", "inspectionItems", "limitations", "sources"]
} as const;

function words(value: string) { return value.trim().split(/\s+/).filter(Boolean).length; }
function enforceLimits(data: VehicleIntelligence): VehicleIntelligence {
  data.overview = data.overview.split(/\s+/).slice(0, 60).join(" ");
  data.goodPoints = data.goodPoints.slice(0, 5).map(x => x.split(/\s+/).slice(0, 20).join(" "));
  data.commonFaults = data.commonFaults.filter(f => f.evidence !== "unverified").slice(0, 8).map(f => ({
    ...f,
    title: f.title.split(/\s+/).slice(0, 8).join(" "),
    relevance: f.relevance.split(/\s+/).slice(0, 20).join(" "),
    symptoms: f.symptoms.split(/\s+/).slice(0, 25).join(" "),
    practicalCheck: f.practicalCheck.split(/\s+/).slice(0, 25).join(" "),
    specialistCheck: f.specialistCheck.split(/\s+/).slice(0, 20).join(" "),
    consequence: f.consequence.split(/\s+/).slice(0, 15).join(" ")
  }));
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

export async function generateVehicleIntelligence(vehicle: Record<string, unknown>): Promise<VehicleIntelligence | null> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;
  const make = String(vehicle.make || "");
  const model = String(vehicle.model || "");
  const year = String(vehicle.year || "");
  const fuel = String(vehicle.fuel || "");
  const engine = String(vehicle.engine || "");
  const transmission = String(vehicle.transmission || "");
  const body = {
    model: process.env.OPENAI_MODEL || "gpt-5.4",
    tools: [{ type: "web_search", search_context_size: "high" }],
    tool_choice: "required",
    text: { format: { type: "json_schema", name: "coverwise_vehicle_intelligence", strict: true, schema } },
    input: [
      {
        role: "system",
        content: "You are CoverWise's cautious UK used-car research analyst. Research only the exact vehicle configuration supplied. Use web search and cite real source URLs. Prioritise manufacturer technical information, recalls, reputable specialist repair sources, recognised automotive publications and corroborated owner communities. Never invent a source, defect rate, repair price, recall or technical bulletin. Distinguish generation-wide issues from engine/gearbox-specific issues. Do not call a possible issue a fault on this individual vehicle. Exclude unsupported claims. If exact engine or gearbox cannot be confirmed, state that limitation and do not attribute configuration-specific faults. The customer report has fixed limits: overview <=60 words; max 5 good points <=20 words each; max 8 common faults; for each fault relevance <=20 words, symptoms <=25, practicalCheck <=25, specialistCheck <=20, consequence <=15; max 10 seller questions <=20 words; max 25 inspection items with check <=22 words and <=5 result options. Do not pad empty sections. Return fewer findings if evidence is weak. Every common fault evidence must be technical, repeated, anecdotal or unverified; omit unverified faults from commonFaults. Good points must be defensible and specific. Practical checks must be safe and realistically possible for a buyer; clearly reserve diagnostic work for a specialist. Sources must be actual URLs used in research."
      },
      {
        role: "user",
        content: "Research a standardised CoverWise buying guide for this exact UK vehicle. Vehicle identity from registration data: " + JSON.stringify({ make, model, year, fuel, engine, transmission, colour: vehicle.colour, bodyType: vehicle.bodyType, registration: vehicle.registration }) + ". First verify exact generation and configuration. Research recurring faults and strengths only where applicable to this exact version. Explain practical buyer checks, specialist checks, seller questions and a concise tailored inspection list. If key specification is missing, explicitly limit claims rather than guessing."
      }
    ]
  };
  try {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { "Authorization": "Bearer " + apiKey, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(55000)
    });
    if (!response.ok) {
      console.error("CoverWise intelligence API error", response.status, (await response.text()).slice(0, 1000));
      return null;
    }
    const result = await response.json();
    const textOutput = (result.output || []).flatMap((item: any) => item.content || []).find((item: any) => item.type === "output_text")?.text;
    if (!textOutput) return null;
    const parsed = JSON.parse(textOutput) as VehicleIntelligence;
    parsed.researchedAt = new Date().toISOString();
    if (!Array.isArray(parsed.commonFaults) || !Array.isArray(parsed.sources)) return null;
    return enforceLimits(parsed);
  } catch (error) {
    console.error("CoverWise intelligence generation failed", error);
    return null;
  }
}
