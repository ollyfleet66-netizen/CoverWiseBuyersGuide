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
  if (vehicle.motTax?.status === "complete") {
    return NextResponse.json({ motTax: vehicle.motTax });
  }

  const apiKey = process.env.ONEAUTO_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "One Auto API is not configured. Add ONEAUTO_API_KEY in Vercel Preview." }, { status: 503 });
  }

  const registration = String(vehicle.registration || "").toUpperCase().replace(/\s+/g, "");
  if (!/^[A-Z0-9]{2,8}$/.test(registration)) {
    return NextResponse.json({ error: "The guide does not contain a valid vehicle registration." }, { status: 422 });
  }

  const url = new URL("https://api.oneautoapi.com/oneauto/mothistoryandtaxstatus/v2");
  url.searchParams.set("vehicle_registration_mark", registration);

  try {
    const response = await fetch(url.toString(), {
      method: "GET",
      cache: "no-store",
      headers: { Accept: "application/json", "x-api-key": apiKey },
      signal: AbortSignal.timeout(20000),
    });
    const payload = await response.json().catch(() => null);

    if (!response.ok || !payload || payload.success !== true || !payload.result) {
      const detail = payload?.error || (response.status === 403
        ? "One Auto API rejected the key or MOT/tax service access is not enabled."
        : response.status === 429
          ? "One Auto API quota or rate limit has been reached."
          : "One Auto API did not return a successful MOT and tax result.");
      const failed = { status: "failed", checkedAt: new Date().toISOString(), error: detail };
      await prisma.guide.update({ where: { id: guide.id }, data: { vehicle: { ...vehicle, motTax: failed } as any } });
      return NextResponse.json({ error: detail, motTax: failed }, { status: response.status === 403 ? 403 : 502 });
    }

    const result = payload.result;
    const dvla = result.dvla_data || {};
    const dvsa = result.dvsa_data || {};
    const rawTests = Array.isArray(dvsa.mot_tests) ? dvsa.mot_tests : [];
    const motTests = rawTests.map((test: any) => ({
      testDate: test.mot_test_date || "",
      result: test.mot_test_result || "",
      expiryDate: test.mot_expiry_date || "",
      mileage: test.observation_mileage ?? null,
      comments: Array.isArray(test.reason_for_refusal_and_comments)
        ? test.reason_for_refusal_and_comments.map((item: any) => ({
            type: item?.type || "",
            text: item?.comments || "",
          })).filter((item: any) => item.text)
        : [],
    }));

    const motTax = {
      status: "complete",
      checkedAt: new Date().toISOString(),
      taxStatus: dvla.tax_status || "",
      taxExpiryDate: dvla.tax_expiry_date || "",
      motTests,
    };

    await prisma.guide.update({
      where: { id: guide.id },
      data: { vehicle: { ...vehicle, motTax } as any },
    });

    return NextResponse.json({ motTax });
  } catch (error) {
    const detail = error instanceof Error && error.name === "TimeoutError"
      ? "One Auto API timed out while retrieving MOT and tax data."
      : "Unable to reach One Auto API for MOT and tax data.";
    const failed = { status: "failed", checkedAt: new Date().toISOString(), error: detail };
    await prisma.guide.update({ where: { id: guide.id }, data: { vehicle: { ...vehicle, motTax: failed } as any } });
    return NextResponse.json({ error: detail, motTax: failed }, { status: 502 });
  }
}
