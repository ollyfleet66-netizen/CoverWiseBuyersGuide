import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const adminKey = process.env.GUIDE_ADMIN_KEY;
  if (!adminKey || req.headers.get("x-guide-admin-key") !== adminKey) {
    return NextResponse.json({ error: "Invalid admin key." }, { status: 401 });
  }
  const body = await req.json().catch(() => null);
  const registration = typeof body?.registration === "string"
    ? body.registration.toUpperCase().replace(/\s+/g, "") : "";
  const response = body?.response;
  const data = response?.DataItems;
  if (!/^[A-Z0-9]{2,8}$/.test(registration) || !data || String(data.Vrm || "").toUpperCase().replace(/\s+/g, "") !== registration) {
    return NextResponse.json({ error: "The VDI response must be a successful result for the same registration." }, { status: 400 });
  }
  if (response?.StatusCode !== "Success") {
    return NextResponse.json({ error: "Only a successful VDG response can be saved." }, { status: 400 });
  }
  const saved = await prisma.vdiCheck.create({
    data: { registration, response: response as Prisma.InputJsonValue }
  });
  return NextResponse.json({ saved: true, registration, id: saved.id, createdAt: saved.createdAt });
}
