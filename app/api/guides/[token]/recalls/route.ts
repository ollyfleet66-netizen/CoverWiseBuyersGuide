import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashToken, validTokenShape } from "@/lib/guide";

export const runtime = "nodejs";
export const maxDuration = 30;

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
  if (vehicle.recalls?.status === "complete") return NextResponse.json({ recalls: vehicle.recalls });

  const apiKey = process.env.ONEAUTO_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "One Auto API is not configured. Add ONEAUTO_API_KEY in Vercel Preview." }, { status: 503 });

  const registration = String(vehicle.registration || "").toUpperCase().replace(/\s+/g, "");
  if (!/^[A-Z0-9]{2,8}$/.test(registration)) return NextResponse.json({ error: "The guide does not contain a valid vehicle registration." }, { status: 422 });

  const url = new URL("https://api.oneautoapi.com/oneauto/recallcheckfromvrm/v2");
  url.searchParams.set("vehicle_registration_mark", registration);

  try {
    const response = await fetch(url.toString(), {
      method: "GET", cache: "no-store",
      headers: { Accept: "application/json", "x-api-key": apiKey },
      signal: AbortSignal.timeout(20000),
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok || !payload || payload.success !== true || !payload.result) {
      const detail = payload?.error || (response.status === 403
        ? "One Auto API rejected the key or recall-check service access is not enabled."
        : response.status === 429
          ? "One Auto API quota or rate limit has been reached."
          : "One Auto API did not return a successful recall result.");
      const failed = { status: "failed", checkedAt: new Date().toISOString(), error: detail };
      await prisma.guide.update({ where: { id: guide.id }, data: { vehicle: { ...vehicle, recalls: failed } as any } });
      return NextResponse.json({ error: detail, recalls: failed }, { status: response.status === 403 ? 403 : 502 });
    }

    const result = payload.result;
    const items = Array.isArray(result.recall_data_items) ? result.recall_data_items.map((item: any) => ({
      description: item?.recall_desc || "",
    })).filter((item: any) => item.description) : [];
    const recalls = {
      status: "complete",
      checkedAt: result.recall_status_checked_datetime || new Date().toISOString(),
      recallStatus: result.recall_status ?? null,
      quantity: result.recall_qty ?? items.length,
      items,
    };
    await prisma.guide.update({ where: { id: guide.id }, data: { vehicle: { ...vehicle, recalls } as any } });
    return NextResponse.json({ recalls });
  } catch (error) {
    const detail = error instanceof Error && error.name === "TimeoutError"
      ? "One Auto API timed out while retrieving recall information."
      : "Unable to reach One Auto API for recall information.";
    const failed = { status: "failed", checkedAt: new Date().toISOString(), error: detail };
    await prisma.guide.update({ where: { id: guide.id }, data: { vehicle: { ...vehicle, recalls: failed } as any } });
    return NextResponse.json({ error: detail, recalls: failed }, { status: 502 });
  }
}
