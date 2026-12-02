import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const configuredKey = process.env.GUIDE_ADMIN_KEY;
  if (!configuredKey) {
    return NextResponse.json(
      { error: "Preview password is not configured on the server." },
      { status: 503 }
    );
  }

  const suppliedKey = req.headers.get("x-guide-admin-key") ?? "";
  if (suppliedKey !== configuredKey) {
    return NextResponse.json({ error: "Incorrect password. Please try again." }, { status: 401 });
  }

  return NextResponse.json({ valid: true });
}
