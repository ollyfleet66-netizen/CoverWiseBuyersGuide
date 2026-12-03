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
  if (vehicle.valuation?.status === "complete") return NextResponse.json({ valuation: vehicle.valuation });

  const apiKey = process.env.ONEAUTO_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "One Auto API is not configured. Add ONEAUTO_API_KEY in Vercel Preview." }, { status: 503 });

  const registration = String(vehicle.registration || "").toUpperCase().replace(/\s+/g, "");
  if (!/^[A-Z0-9]{2,8}$/.test(registration)) return NextResponse.json({ error: "The guide does not contain a valid vehicle registration." }, { status: 422 });

  const motTests = Array.isArray(vehicle.motTax?.motTests) ? vehicle.motTax.motTests : [];
  const latestMileageTest = motTests
    .filter((test: any) => test?.mileage !== null && test?.mileage !== undefined && String(test.mileage).trim() !== "" && Number.isFinite(Number(test.mileage)))
    .sort((a: any, b: any) => new Date(b.testDate || 0).getTime() - new Date(a.testDate || 0).getTime())[0];
  const currentMileage = latestMileageTest ? Number(latestMileageTest.mileage) : null;
  if (currentMileage === null) {
    return NextResponse.json({ error: "OneAuto requires current mileage for valuation, but no recorded MOT mileage is available. A mileage reading must be supplied before this valuation can be requested." }, { status: 422 });
  }

  const url = new URL("https://api.oneautoapi.com/ukvehicledata/valuationfromvrm/v2");
  url.searchParams.set("vehicle_registration_mark", registration);
  url.searchParams.set("current_mileage", String(currentMileage));

  try {
    const response = await fetch(url.toString(), {
      method: "GET", cache: "no-store",
      headers: { Accept: "application/json", "x-api-key": apiKey },
      signal: AbortSignal.timeout(20000),
    });
    const responseText = await response.text();
    let payload: any = null;
    try { payload = responseText ? JSON.parse(responseText) : null; } catch { payload = null; }
    if (!response.ok || !payload || payload.success !== true || !payload.result) {
      const providerMessage = [
        payload?.error,
        payload?.message,
        payload?.detail,
        payload?.errors && (typeof payload.errors === "string" ? payload.errors : JSON.stringify(payload.errors)),
        payload?.result?.error,
        payload?.result?.message,
        payload && response.status === 400 ? JSON.stringify(payload) : null,
        responseText && !payload ? responseText : null,
      ].find((value) => typeof value === "string" && value.trim());
      const detail = response.status === 403
        ? "One Auto API rejected the key or valuation service access is not enabled."
        : response.status === 429
          ? "One Auto API quota or rate limit has been reached."
          : providerMessage
            ? String(providerMessage).slice(0, 500)
            : !response.ok
              ? "One Auto API returned HTTP " + response.status + " for the valuation request."
              : "One Auto API returned HTTP 200, but its response did not contain the expected success/result fields (success and result).";
      const failed = {
        status: "failed",
        checkedAt: new Date().toISOString(),
        error: detail,
        httpStatus: response.status,
        responseKeys: payload && typeof payload === "object" ? Object.keys(payload).slice(0, 20) : [],
        responseBody: responseText.slice(0, 1200),
      };
      const latest = await prisma.guide.findUnique({ where: { id: guide.id } });
      const latestVehicle = (latest?.vehicle && typeof latest.vehicle === "object" ? latest.vehicle : {}) as Record<string, any>;
      await prisma.guide.update({ where: { id: guide.id }, data: { vehicle: { ...latestVehicle, valuation: failed } as any } });
      return NextResponse.json({ error: detail, valuation: failed }, { status: response.status === 403 ? 403 : 502 });
    }

    const result = payload.result;
    const data = result.valuation_data || {};
    const identity = result.vehicle_data || {};
    const valuation = {
      status: "complete",
      checkedAt: new Date().toISOString(),
      valuationDate: data.version || result.version || null,
      vehicleDescription: identity.vehicle_desc || "",
      currentMileage: identity.current_mileage ?? currentMileage,
      mileageSource: identity.current_mileage !== null && identity.current_mileage !== undefined ? "OneAuto valuation response" : "Latest recorded MOT mileage",
      mileageDate: latestMileageTest?.testDate || null,
      yearPlate: identity.year_plate || "",
      values: {
        dealerForecourt: data.dealer_forecourt ?? null,
        tradeRetail: data.trade_retail ?? null,
        privateClean: data.private_clean ?? null,
        privateAverage: data.private_average ?? null,
        partExchange: data.part_exchange ?? null,
        auction: data.auction_value ?? null,
        tradeAverage: data.trade_average ?? null,
        tradePoor: data.trade_poor ?? null,
      },
    };
    const latest = await prisma.guide.findUnique({ where: { id: guide.id } });
    const latestVehicle = (latest?.vehicle && typeof latest.vehicle === "object" ? latest.vehicle : {}) as Record<string, any>;
    await prisma.guide.update({
      where: { id: guide.id },
      data: { vehicle: { ...latestVehicle, valuation } as any },
    });
    return NextResponse.json({ valuation });
  } catch (error) {
    const detail = error instanceof Error && error.name === "TimeoutError"
      ? "One Auto API timed out while retrieving valuation data."
      : "Unable to reach One Auto API for valuation data.";
    const failed = { status: "failed", checkedAt: new Date().toISOString(), error: detail };
    const latest = await prisma.guide.findUnique({ where: { id: guide.id } });
    const latestVehicle = (latest?.vehicle && typeof latest.vehicle === "object" ? latest.vehicle : {}) as Record<string, any>;
    await prisma.guide.update({ where: { id: guide.id }, data: { vehicle: { ...latestVehicle, valuation: failed } as any } });
    return NextResponse.json({ error: detail, valuation: failed }, { status: 502 });
  }
}
