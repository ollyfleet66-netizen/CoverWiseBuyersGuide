import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const admin = process.env.GUIDE_ADMIN_KEY;
  if (!admin || req.headers.get("x-guide-admin-key") !== admin) {
    return NextResponse.json({ error: "Invalid password." }, { status: 401 });
  }

  const apiKey = process.env.ONEAUTO_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "One Auto API is not configured. Add ONEAUTO_API_KEY in Vercel Preview." },
      { status: 503 }
    );
  }

  const body = await req.json().catch(() => null);
  const registration =
    typeof body?.registration === "string"
      ? body.registration.toUpperCase().replace(/\\s+/g, "")
      : "";

  if (!/^[A-Z0-9]{2,8}$/.test(registration)) {
    return NextResponse.json({ error: "Enter a valid UK registration." }, { status: 400 });
  }

  const url = new URL("https://api.oneautoapi.com/experian/vehicleidentity/v3");
  url.searchParams.set("vehicle_registration_mark", registration);

  try {
    const response = await fetch(url.toString(), {
      method: "GET",
      cache: "no-store",
      headers: {
        Accept: "application/json",
        "x-api-key": apiKey,
      },
      signal: AbortSignal.timeout(20000),
    });

    const payload = await response.json().catch(() => null);

    if (response.status === 403) {
      return NextResponse.json(
        { error: "One Auto API rejected the key or this service is not enabled on your account. Check your API key permissions and Vehicle Identity V3 access." },
        { status: 403 }
      );
    }
    if (response.status === 429) {
      return NextResponse.json(
        { error: "One Auto API rate limit or quota reached. Please check your account limits." },
        { status: 429 }
      );
    }
    if (response.status === 204 || response.status === 206) {
      return NextResponse.json(
        { error: "One Auto API returned no or partial vehicle identity data for this registration. Please check the registration and treat this as an inconclusive lookup." },
        { status: 422 }
      );
    }
    if (!response.ok || !payload) {
      return NextResponse.json(
        { error: payload?.error || "One Auto API could not complete the vehicle identity lookup." },
        { status: 502 }
      );
    }
    if (payload.success !== true || !payload.result) {
      return NextResponse.json(
        { error: payload.error || "One Auto API did not return a successful vehicle identity result." },
        { status: 422 }
      );
    }

    const result = payload.result;
    const vehicleData = {
      registration: result.vehicle_registration_mark || registration,
      make: result.dvla_manufacturer_desc || "",
      model: result.dvla_model_desc || "",
      year: result.manufactured_year ? String(result.manufactured_year) : "",
      firstRegistrationDate: result.first_registration_date || result.registration_date || "",
      fuel: result.dvla_fuel_desc || "",
      engine: result.engine_capacity_cc ? String(result.engine_capacity_cc) : "",
      transmission: result.dvla_transmission_desc || "",
      bodyType: result.dvla_body_desc || "",
      colour: result.colour || "",
      seats: result.number_seats ?? null,
      gears: result.number_gears ?? null,
      vin: result.vehicle_identification_number || "",
      co2: result.co2_gkm ?? null,
      dateLastUpdated: result.date_last_updated || "",
      identity: {
        registrationMatches: result.does_vehicle_registration_mark_match ?? null,
        vinMatches: result.does_vehicle_identification_number_match ?? null,
        underInvestigation: result.is_under_investigation ?? null,
        isScrapped: result.is_scrapped ?? null,
        scrappedDate: result.scrapped_date || "",
        certificateOfDestructionIssued: result.certificate_of_destruction_issued ?? null,
        isImported: result.is_imported ?? null,
        importedDate: result.imported_date || "",
        isExported: result.is_exported ?? null,
        wasExported: result.was_exported ?? null,
        exportedDate: result.exported_date || "",
        isNonEuImport: result.is_non_eu_import ?? null,
        priorGbRegistration: result.prior_gb_vrm || "",
        priorNiRegistration: result.prior_ni_vrm || "",
        originalColour: result.original_colour || "",
        previousColourCount: result.number_previous_colours ?? null,
        v5cCount: result.v5c_data_qty ?? null,
        v5cRecords: result.v5c_data_items || [],
        identityCheckCount: result.vehicle_identity_check_qty ?? null,
        identityChecks: result.vehicle_identity_check_items || [],
      },
      raw: result,
    };

    if (!vehicleData.make && !vehicleData.model) {
      return NextResponse.json(
        { error: "The registration was processed, but One Auto API returned no manufacturer or model details." },
        { status: 422 }
      );
    }

    return NextResponse.json({ registration, data: vehicleData });
  } catch (error) {
    const message =
      error instanceof Error && error.name === "TimeoutError"
        ? "One Auto API timed out. Please try again."
        : "Unable to reach One Auto API. Please try again shortly.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
