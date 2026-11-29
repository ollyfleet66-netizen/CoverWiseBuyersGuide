import { NextRequest, NextResponse } from "next/server";
export const runtime = "nodejs";

function clean(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(clean);
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      // UKVD terms prohibit showing a full VIN to consumers. Do not store it in the customer report payload.
      if (/^(vin|chassis(number)?|vehicleidentificationnumber)$/i.test(key.replace(/[_\s-]/g, ""))) continue;
      out[key] = clean(item);
    }
    return out;
  }
  return value;
}

export async function POST(req: NextRequest) {
  const adminKey = process.env.GUIDE_ADMIN_KEY;
  if (!adminKey || req.headers.get("x-guide-admin-key") !== adminKey) return NextResponse.json({ error: "Invalid admin key." }, { status: 401 });
  const apiKey = process.env.COVERWISE_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "Vehicle data lookup is not configured. Add COVERWISE_API_KEY in Vercel." }, { status: 503 });
  const body = await req.json().catch(() => null);
  const registration = typeof body?.registration === "string" ? body.registration.toUpperCase().replace(/\s+/g, "") : "";
  if (!/^[A-Z0-9]{2,8}$/.test(registration)) return NextResponse.json({ error: "Enter a valid UK registration number." }, { status: 400 });

  const url = new URL("https://legacy.api.vehicledataglobal.com/api/datapackage/VehicleAndMotHistory");
  url.searchParams.set("v", "2");
  url.searchParams.set("auth_apikey", apiKey);
  url.searchParams.set("key_vrm", registration);

  try {
    const response = await fetch(url.toString(), { method: "GET", cache: "no-store", headers: { "Accept": "application/json" }, signal: AbortSignal.timeout(20000) });
    const payload = await response.json().catch(() => null);
    if (!response.ok || !payload) return NextResponse.json({ error: "The vehicle data provider could not complete the lookup. Please try again." }, { status: 502 });
    const status = payload?.Response?.StatusCode;
    const lookupStatus = payload?.Response?.StatusInformation?.Lookup?.StatusCode;
    if (status !== undefined && status !== null && ![0, "0", "Success", "success", "SuccessWithDataIntegrityWarning"].includes(status)) {
      const message = payload?.Response?.StatusMessage || "Vehicle lookup was unsuccessful.";
      return NextResponse.json({ error: message, providerCode: status }, { status: status === "ItemNotFound" || status === "KeyInvalid" ? 404 : 502 });
    }
    if (lookupStatus !== undefined && lookupStatus !== null && ![0, "0", "Success", "success", "SuccessWithDataIntegrityWarning"].includes(lookupStatus)) {
      return NextResponse.json({ error: payload?.Response?.StatusInformation?.Lookup?.StatusMessage || "No vehicle data was returned.", providerCode: lookupStatus }, { status: 404 });
    }
    return NextResponse.json({ registration, data: clean(payload) });
  } catch {
    return NextResponse.json({ error: "Unable to reach the vehicle data provider. Please try again shortly." }, { status: 502 });
  }
}
