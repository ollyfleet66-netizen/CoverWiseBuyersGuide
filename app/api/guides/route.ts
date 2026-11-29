import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashToken, newAccessToken } from "@/lib/guide";
import { z } from "zod";
export const runtime = "nodejs";
const schema = z.object({vehicle:z.object({registration:z.string().max(20).optional(),make:z.string().max(60).optional(),model:z.string().max(60).optional(),year:z.string().max(8).optional(),mileage:z.string().max(30).optional(),price:z.string().max(30).optional()})});
export async function POST(req:NextRequest){
  const adminKey=process.env.GUIDE_ADMIN_KEY;
  if(!adminKey || req.headers.get("x-guide-admin-key")!==adminKey) return NextResponse.json({error:"Invalid admin key."},{status:401});
  const parsed=schema.safeParse(await req.json().catch(()=>null));
  if(!parsed.success) return NextResponse.json({error:"Please check the vehicle details."},{status:400});
  const token=newAccessToken();
  await prisma.guide.create({data:{tokenHash:hashToken(token),vehicle:parsed.data.vehicle,expiresAt:new Date(Date.now()+30*24*60*60*1000)}});
  const base=process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin;
  return NextResponse.json({url:base.replace(/\/$/,"")+"/guide/"+token});
}