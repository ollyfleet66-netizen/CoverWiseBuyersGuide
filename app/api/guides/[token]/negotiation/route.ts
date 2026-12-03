import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashToken, validTokenShape } from "@/lib/guide";

export const runtime = "nodejs";
export const maxDuration = 60;

const schema = {
  type: "object",
  additionalProperties: false,
  properties: {
    summary: { type: "string" },
    snagAssessments: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          snag: { type: "string" },
          interpretation: { type: "string" },
          repairLow: { type: ["number", "null"] },
          repairHigh: { type: ["number", "null"] },
          costBasis: { type: "string" },
          confidence: { type: "string", enum: ["supported", "indicative", "unpriced"] },
          sourceUrls: { type: "array", items: { type: "string" } }
        },
        required: ["snag", "interpretation", "repairLow", "repairHigh", "costBasis", "confidence", "sourceUrls"]
      }
    },
    valuationContext: { type: "string" },
    openingOffer: { type: ["number", "null"] },
    targetPrice: { type: ["number", "null"] },
    maximumPrice: { type: ["number", "null"] },
    offerRationale: { type: "string" },
    negotiationMessage: { type: "string" },
    limitations: { type: "array", items: { type: "string" } },
    sources: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: { title: { type: "string" }, url: { type: "string" }, relevance: { type: "string" } },
        required: ["title", "url", "relevance"]
      }
    }
  },
  required: ["summary", "snagAssessments", "valuationContext", "openingOffer", "targetPrice", "maximumPrice", "offerRationale", "negotiationMessage", "limitations", "sources"]
};

async function getGuide(token: string) {
  if (!validTokenShape(token)) return null;
  const guide = await prisma.guide.findUnique({ where: { tokenHash: hashToken(token) } });
  if (!guide || guide.revokedAt || guide.expiresAt < new Date()) return null;
  return guide;
}

export async function POST(_req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const guide = await getGuide(token);
  if (!guide) return NextResponse.json({ error: "This guide link is invalid or has expired." }, { status: 404 });

  const vehicle = (guide.vehicle && typeof guide.vehicle === "object" ? guide.vehicle : {}) as Record<string, any>;
  const answers = (guide.answers && typeof guide.answers === "object" ? guide.answers : {}) as Record<string, any>;
  const snags = Array.isArray(answers.snags) ? answers.snags.filter((x: unknown) => typeof x === "string" && x.trim()).slice(0, 20) : [];
  if (!snags.length) return NextResponse.json({ error: "Add and save at least one vehicle snag before generating the negotiation analysis." }, { status: 422 });

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "AI research is not configured. Add OPENAI_API_KEY in Vercel Preview." }, { status: 503 });

  const motTests = Array.isArray(vehicle.motTax?.motTests) ? vehicle.motTax.motTests : [];
  const motFindings = motTests.flatMap((test: any) => (test.comments || []).map((comment: any) => ({
    date: test.testDate, result: test.result, type: comment.type, comment: comment.text
  })));
  const valuation = vehicle.valuation?.status === "complete" ? vehicle.valuation : null;
  const context = {
    vehicle: {
      registration: vehicle.registration, make: vehicle.make, model: vehicle.model,
      year: vehicle.year, engine: vehicle.engine, fuel: vehicle.fuel, transmission: vehicle.transmission,
      askingPriceGBP: Number(vehicle.price) || null
    },
    buyerObservedSnags: snags,
    valuation: valuation ? {
      date: valuation.valuationDate,
      mileage: valuation.currentMileage,
      valuesGBP: valuation.values
    } : null,
    motFindings,
    modelResearch: (vehicle.intelligence?.knownIssues || []).slice(0, 5)
  };

  const instructions = "You are CoverWise's careful UK used-car negotiation analyst. Use web search to research UK repair costs for the exact snag where possible, prioritising reputable UK garages, repair networks, manufacturer/specialist sources and transparent published price guides. Never invent sources, costs, faults or repair requirements. Treat the snag list as buyer observations, not confirmed diagnoses. For each snag, explain what it might mean without diagnosing unseen damage. Provide repairLow/repairHigh only when a credible source supports a plausible UK GBP range for the described work; otherwise use null and confidence unpriced. Indicative ranges must be clearly labelled and may vary by location, parts and vehicle. Do not price purely cosmetic damage without enough detail. Do not treat model-level known issues as faults on this car. Use supplied MOT comments only as recorded observations and do not infer a current defect from old advisories. Use OneAuto valuation figures as guide values, not guaranteed sale prices. Compare asking price with valuation range only when figures are present. Calculate any offer numbers transparently from supplied valuation and evidenced repair allowances; never manufacture a target, maximum or opening offer. If there is insufficient reliable data, return null for all offer figures and explain what is missing. If valuation is absent, do not generate a numeric offer. Do not assume the buyer will spend every repair allowance pound-for-pound as a price reduction. Keep the message polite, realistic and conditional on inspection. All monetary values are GBP numbers, not strings. Return source URLs for all sourced repair costs and valuation context.";

  try {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { Authorization: "Bearer " + apiKey, "Content-Type": "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(50000),
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-5.4",
        tools: [{ type: "web_search", search_context_size: "medium" }],
        tool_choice: "required",
        text: { format: { type: "json_schema", name: "coverwise_negotiation_analysis", strict: true, schema } },
        input: [
          { role: "system", content: instructions },
          { role: "user", content: "Analyse this buyer's saved snag list and vehicle context. Research supported UK repair cost ranges and create a cautious, evidence-based negotiation assessment. Context: " + JSON.stringify(context) }
        ]
      })
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      const message = payload?.error?.message || "AI negotiation research failed (HTTP " + response.status + ").";
      return NextResponse.json({ error: String(message).slice(0, 700) }, { status: 502 });
    }
    const output = payload?.output_text || (payload?.output || []).flatMap((item: any) => item.content || []).find((item: any) => item.type === "output_text")?.text;
    if (!output) return NextResponse.json({ error: "AI research returned no negotiation analysis." }, { status: 502 });
    let analysis: any;
    try { analysis = JSON.parse(output); } catch { return NextResponse.json({ error: "AI research returned an unreadable negotiation analysis." }, { status: 502 }); }
    analysis.researchedAt = new Date().toISOString();
    analysis.sources = (analysis.sources || []).filter((source: any) => typeof source.url === "string" && (source.url.startsWith("https://") || source.url.startsWith("http://"))).slice(0, 12);
    analysis.snagAssessments = (analysis.snagAssessments || []).slice(0, 20).map((item: any) => ({
      ...item,
      sourceUrls: (item.sourceUrls || []).filter((url: string) => url.startsWith("https://") || url.startsWith("http://")).slice(0, 5)
    }));
    const latest = await prisma.guide.findUnique({ where: { id: guide.id } });
    const latestVehicle = (latest?.vehicle && typeof latest.vehicle === "object" ? latest.vehicle : {}) as Record<string, any>;
    await prisma.guide.update({
      where: { id: guide.id },
      data: { vehicle: { ...latestVehicle, negotiationAnalysis: analysis } as any }
    });
    return NextResponse.json({ analysis });
  } catch (error) {
    const message = error instanceof Error && error.name === "TimeoutError"
      ? "AI repair-cost research timed out. Please try again."
      : "Unable to complete AI repair-cost research. Please try again.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
