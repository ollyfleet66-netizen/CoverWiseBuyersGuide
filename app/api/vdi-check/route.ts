import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 30;

function clean(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(clean);
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      const normalised = key.replace(/[_\\s-]/g, "").toLowerCase();
      if (["vin", "chassisnumber", "vehicleidentificationnumber"].includes(normalised)) continue;
      if (["billingaccount", "technicalsupport"].includes(normalised)) continue;
      out[key] = clean(item);
    }
    return out;
  }
  return value;
}

export async function POST(req: NextRequest) {
  const adminKey = process.env.GUIDE_ADMIN_KEY;
  if (!adminKey || req.headers.get("x-guide-admin-key") !== adminKey) {
    return NextResponse.json({ error: "Invalid admin key." }, { status: 401 });
  }

  const apiKey = process.env.COVERWISE_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "VDG is not configured. Add COVERWISE_API_KEY in Vercel." }, { status: 503 });
  }

  const body = await req.json().catch(() => null);
  const registration = typeof body?.registration === "string"
    ? body.registration.toUpperCase().replace(/\\s+/g, "")
    : "";

  if (!/^[A-Z0-9]{2,8}$/.test(registration)) {
    return NextResponse.json({ error: "Enter a valid UK registration number." }, { status: 400 });
  }

  const url = new URL("https://legacy.api.vehicledataglobal.com/api/datapackage/VdiCheckFull");
  url.searchParams.set("v", "2");
  url.searchParams.set("auth_apikey", apiKey);
  url.searchParams.set("key_vrm", registration);

  try {
    const response = await fetch(url.toString(), {
      method: "GET",
      cache: "no-store",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(25000),
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok || !payload) {
      return NextResponse.json({ error: "VDG could not complete the full check.", providerHttpStatus: response.status }, { status: 502 });
    }

    const safePayload = clean(payload) as Record<string, any>;
    return NextResponse.json({
      requestedRegistration: registration,
      providerStatus: safePayload?.Response?.StatusCode ?? null,
      providerMessage: safePayload?.Response?.StatusMessage ?? null,
      lookupStatus: safePayload?.Response?.StatusInformation?.Lookup?.StatusCode ?? null,
      lookupMessage: safePayload?.Response?.StatusInformation?.Lookup?.StatusMessage ?? null,
      dataItems: safePayload?.Response?.DataItems ?? null,
      response: safePayload?.Response ?? null,
    });
  } catch {
    return NextResponse.json({ error: "Unable to reach VDG. Please try again shortly." }, { status: 502 });
  }
}
