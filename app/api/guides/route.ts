import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashToken, newAccessToken } from "@/lib/guide";
import { z } from "zod";
import { Prisma } from "@prisma/client";
export const runtime = "nodejs";
export const maxDuration = 60;

const schema = z.object({
  registration: z.string().trim().min(2).max(8),
  price: z.string().trim().min(1, "Seller asking price is required.").max(30),
  buyerDescription: z.string().max(5000).optional().default(""),
  vehicleData: z.record(z.string(), z.unknown())
});

function normalise(key: string) { return key.toLowerCase().replace(/[^a-z0-9]/g, ""); }
function findValue(value: unknown, names: string[], depth = 0): string {
  if (depth > 12 || !value || typeof value !== "object") return "";
  const wanted = new Set(names.map(normalise));
  const entries = Object.entries(value as Record<string, unknown>);
  for (const [key, item] of entries) if (wanted.has(normalise(key)) && (typeof item === "string" || typeof item === "number")) {
    const result = String(item).trim();
    if (result && result.toLowerCase() !== "null" && result !== "0") return result;
  }
  for (const [, item] of entries) { const found = findValue(item, names, depth + 1); if (found) return found; }
  return "";
}
function yearFrom(value: unknown): string {
  const direct = findValue(value, ["YearOfManufacture", "ManufactureYear", "Year"]);
  if (/^(19|20)\d{2}$/.test(direct)) return direct;
  const date = findValue(value, ["DateFirstRegistered", "DateOfFirstRegistration", "FirstUsedDate", "DateOfManufacture"]);
  return date.match(/(?:19|20)\d{2}/)?.[0] || direct;
}
function getVehicleSummary(data: Record<string, unknown>) {
  return {
    make: findValue(data, ["DvlaMake", "Make", "Manufacturer", "VehicleMake"]),
    model: findValue(data, ["DvlaModel", "Model", "ModelDescription", "Derivative", "VehicleModel"]),
    year: yearFrom(data),
    fuel: findValue(data, ["FuelType", "Fuel"]),
    engine: findValue(data, ["EngineCapacityCc", "EngineCapacity", "EngineSize", "CylinderCapacity"]),
    transmission: findValue(data, ["Transmission", "TransmissionType", "Gearbox"]),
    colour: findValue(data, ["Colour", "VehicleColour"]),
    bodyType: findValue(data, ["BodyType", "BodyStyle"])
  };
}
export async function POST(req: NextRequest) {
  const adminKey = process.env.GUIDE_ADMIN_KEY;
  if (!adminKey || req.headers.get("x-guide-admin-key") !== adminKey) return NextResponse.json({ error: "Invalid admin key." }, { status: 401 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Enter a registration, seller asking price and valid vehicle details." }, { status: 400 });
  const { registration, price, buyerDescription, vehicleData } = parsed.data;
  const askingPrice = Number(price.replace(/[£,\s]/g, ""));
  if (!Number.isFinite(askingPrice) || askingPrice <= 0) return NextResponse.json({ error: "Enter a valid seller asking price in pounds." }, { status: 400 });
  const vehicle = {
    registration: registration.toUpperCase().replace(/\s+/g, ""),
    ...getVehicleSummary(vehicleData),
    price: askingPrice,
    buyerDescription: buyerDescription.trim(),
    buyerDescriptionStatus: buyerDescription.trim() ? "unverified_buyer_supplied" : "not_provided",
    sourceData: vehicleData,
    intelligence: null,
    intelligenceStatus: "pending"
  };
  const token = newAccessToken();
  await prisma.guide.create({ data: { tokenHash: hashToken(token), vehicle: vehicle as Prisma.InputJsonValue, expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) } });
  const base = process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin;
  return NextResponse.json({ url: base.replace(/\/$/, "") + "/guide/" + token, vehicle, token });
}
