import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashToken, newAccessToken } from "@/lib/guide";
import { z } from "zod";
import { Prisma } from "@prisma/client";
export const runtime = "nodejs";
const schema = z.object({
  registration: z.string().min(2).max(8),
  price: z.string().max(30).optional().default(""),
  vehicleData: z.record(z.string(), z.unknown())
});
function findValue(value: unknown, names: string[], depth = 0): string {
  if (depth > 7 || !value || typeof value !== "object") return "";
  const entries = Object.entries(value as Record<string, unknown>);
  for (const [key, item] of entries) {
    if (names.includes(key.toLowerCase().replace(/[^a-z]/g, "")) && (typeof item === "string" || typeof item === "number")) return String(item);
  }
  for (const [, item] of entries) {
    const found = findValue(item, names, depth + 1);
    if (found) return found;
  }
  return "";
}
export async function POST(req:NextRequest){
  const adminKey=process.env.GUIDE_ADMIN_KEY;
  if(!adminKey || req.headers.get("x-guide-admin-key")!==adminKey) return NextResponse.json({error:"Invalid admin key."},{status:401});
  const parsed=schema.safeParse(await req.json().catch(()=>null));
  if(!parsed.success) return NextResponse.json({error:"Please look up a registration before creating a guide."},{status:400});
  const { registration, price, vehicleData } = parsed.data;
  const vehicle = {
    registration: registration.toUpperCase(),
    make: findValue(vehicleData, ["make", "manufacturer"]),
    model: findValue(vehicleData, ["model", "modeldescription", "derivative"]),
    year: findValue(vehicleData, ["year", "yearofmanufacture", "manufactureyear"]),
    mileage: findValue(vehicleData, ["currentmileage", "mileage"]),
    fuel: findValue(vehicleData, ["fueltype", "fuel"]),
    engine: findValue(vehicleData, ["enginecapacity", "enginesize", "cylinder capacity"]),
    transmission: findValue(vehicleData, ["transmission", "gearbox"]),
    price,
    sourceData: vehicleData
  };
  const token=newAccessToken();
  await prisma.guide.create({data:{tokenHash:hashToken(token),vehicle: vehicle as Prisma.InputJsonValue,expiresAt:new Date(Date.now()+30*24*60*60*1000)}});
  const base=process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin;
  return NextResponse.json({url:base.replace(/\/$/,"")+"/guide/"+token,vehicle});
}
