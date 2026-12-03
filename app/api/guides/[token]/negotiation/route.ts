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
  if (vehicle.negotiationStatus === "pending" && vehicle.negotiationResponseId) return NextResponse.json({ status: "pending" });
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
    valuation: valuation ? { date: valuation.valuationDate, mileage: valuation.currentMileage, valuesGBP: valuation.values } : null,
    motFindings,
    modelResearch: (vehicle.intelligence?.knownIssues || []).slice(0, 5)
  };
  const instructions = "You are CoverWise's careful UK used-car negotiation analyst. Use web search to research UK repair costs for the exact snag where possible, prioritising reputable UK garages, repair networks, manufacturer/specialist sources and transparent published price guides. Never invent sources, costs, faults or repair requirements. Treat the snag list as buyer observations, not confirmed diagnoses. For each snag, explain what it might mean without diagnosing unseen damage. Provide repairLow/repairHigh only when a credible source supports a plausible UK GBP range for the described work; otherwise use null and confidence unpriced. Indicative ranges must be clearly labelled and may vary by location, parts and vehicle. Do not price purely cosmetic damage without enough detail. Do not treat model-level known issues as faults on this car. Use supplied MOT comments only as recorded observations and do not infer a current defect from old advisories. Use OneAuto valuation figures as guide values, not guaranteed sale prices. Compare asking price with valuation range only when figures are present. Calculate offer numbers transparently from supplied valuation and evidenced repair allowances; never manufacture an offer. If evidence is insufficient, return null offer figures. If valuation is absent, do not generate numeric offers. Keep the seller message polite, specific and conditional on inspection. Structure the output for a buyer-facing negotiation dashboard: summary max 45 words; each snag interpretation max 35 words; each costBasis max 25 words; valuationContext max 40 words; offerRationale max 50 words; negotiationMessage max 90 words, written as a natural ready-to-send message that names the buyer's actual observations and asks a clear question or proposes an evidence-based offer only if a supported target exists; limitations max 5 items, each max 20 words. Avoid generic filler, repeated disclaimers and long unstructured paragraphs. Make clear what is known, estimated and unpriced. All monetary values are GBP numbers. Return real source URLs.";
  try {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { Authorization: "Bearer " + apiKey, "Content-Type": "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
      body: JSON.stringify({
        background: true,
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
    if (!response.ok || !payload?.id) {
      const message = payload?.error?.message || "AI research could not be started.";
      return NextResponse.json({ error: String(message).slice(0, 700) }, { status: 502 });
    }
    const latest = await prisma.guide.findUnique({ where: { id: guide.id } });
    const latestVehicle = (latest?.vehicle && typeof latest.vehicle === "object" ? latest.vehicle : {}) as Record<string, any>;
    await prisma.guide.update({
      where: { id: guide.id },
      data: { vehicle: { ...latestVehicle, negotiationResponseId: payload.id, negotiationStatus: "pending", negotiationError: null } as any }
    });
    return NextResponse.json({ status: "pending" });
  } catch (error) {
    const message = error instanceof Error && error.name === "TimeoutError" ? "AI research could not be started before the server timeout. Please try again." : "Unable to start AI repair-cost research.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}

export async function GET(_req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const guide = await getGuide(token);
  if (!guide) return NextResponse.json({ error: "This guide link is invalid or has expired." }, { status: 404 });
  const vehicle = (guide.vehicle && typeof guide.vehicle === "object" ? guide.vehicle : {}) as Record<string, any>;
  if (vehicle.negotiationStatus === "complete" && vehicle.negotiationAnalysis) return NextResponse.json({ status: "complete", analysis: vehicle.negotiationAnalysis });
  if (vehicle.negotiationStatus !== "pending" || !vehicle.negotiationResponseId) {
    return NextResponse.json({ status: vehicle.negotiationStatus || "idle", error: vehicle.negotiationError || null });
  }
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return NextResponse.json({ status: "failed", error: "AI research is not configured." }, { status: 503 });
  try {
    const response = await fetch("https://api.openai.com/v1/responses/" + encodeURIComponent(vehicle.negotiationResponseId), {
      headers: { Authorization: "Bearer " + apiKey }, cache: "no-store", signal: AbortSignal.timeout(10000)
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok) return NextResponse.json({ status: "pending" });
    if (["queued", "in_progress"].includes(payload?.status)) return NextResponse.json({ status: "pending" });
    if (["failed", "cancelled", "incomplete"].includes(payload?.status)) {
      const detail = String(payload?.error?.message || payload?.incomplete_details?.reason || "AI negotiation research did not complete.").slice(0, 600);
      const latest = await prisma.guide.findUnique({ where: { id: guide.id } });
      const latestVehicle = (latest?.vehicle && typeof latest.vehicle === "object" ? latest.vehicle : {}) as Record<string, any>;
      await prisma.guide.update({ where: { id: guide.id }, data: { vehicle: { ...latestVehicle, negotiationStatus: "failed", negotiationError: detail } as any } });
      return NextResponse.json({ status: "failed", error: detail });
    }
    if (payload?.status !== "completed") return NextResponse.json({ status: "pending" });
    const output = payload?.output_text || (payload?.output || []).flatMap((item: any) => item.content || []).find((item: any) => item.type === "output_text")?.text;
    if (!output) return NextResponse.json({ status: "pending" });
    let analysis: any;
    try { analysis = JSON.parse(output); } catch { return NextResponse.json({ status: "failed", error: "AI returned an unreadable negotiation analysis." }); }
    analysis.researchedAt = new Date().toISOString();
    analysis.sources = (analysis.sources || []).filter((source: any) => typeof source.url === "string" && (source.url.startsWith("https://") || source.url.startsWith("http://"))).slice(0, 12);
    analysis.snagAssessments = (analysis.snagAssessments || []).slice(0, 20).map((item: any) => ({
      ...item,
      sourceUrls: (item.sourceUrls || []).filter((url: string) => url.startsWith("https://") || url.startsWith("http://")).slice(0, 5)
    }));
    const latest = await prisma.guide.findUnique({ where: { id: guide.id } });
    const latestVehicle = (latest?.vehicle && typeof latest.vehicle === "object" ? latest.vehicle : {}) as Record<string, any>;
    await prisma.guide.update({ where: { id: guide.id }, data: { vehicle: { ...latestVehicle, negotiationAnalysis: analysis, negotiationStatus: "complete", negotiationError: null } as any } });
    return NextResponse.json({ status: "complete", analysis });
  } catch {
    return NextResponse.json({ status: "pending" });
  }
}
