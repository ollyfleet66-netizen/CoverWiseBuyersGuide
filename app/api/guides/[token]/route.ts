import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashToken, validTokenShape } from "@/lib/guide";
import { generateVehicleIntelligence } from "@/lib/intelligence";
export const runtime = "nodejs";
export const maxDuration = 60;
async function getGuide(token:string){if(!validTokenShape(token))return null;const guide=await prisma.guide.findUnique({where:{tokenHash:hashToken(token)}});if(!guide||guide.revokedAt||guide.expiresAt<new Date())return null;return guide;}
export async function GET(_req:NextRequest,{params}:{params:Promise<{token:string}>}){const {token}=await params;const g=await getGuide(token);if(!g)return NextResponse.json({error:"This guide link is invalid or has expired."},{status:404});return NextResponse.json({vehicle:g.vehicle,answers:g.answers,updatedAt:g.updatedAt});}
export async function PATCH(req:NextRequest,{params}:{params:Promise<{token:string}>}){const {token}=await params;const g=await getGuide(token);if(!g)return NextResponse.json({error:"This guide link is invalid or has expired."},{status:404});const body=await req.json().catch(()=>null);if(!body||typeof body!=="object"||!body.answers||typeof body.answers!=="object"||JSON.stringify(body.answers).length>50000)return NextResponse.json({error:"Invalid guide answers."},{status:400});await prisma.guide.update({where:{id:g.id},data:{answers:body.answers}});return NextResponse.json({saved:true});}
export async function POST(_req:NextRequest,{params}:{params:Promise<{token:string}>}) {
  const {token}=await params;
  const g=await getGuide(token);
  if(!g)return NextResponse.json({error:"This guide link is invalid or has expired."},{status:404});
  const vehicle=(g.vehicle && typeof g.vehicle==="object" ? g.vehicle : {}) as Record<string,unknown>;
  if(vehicle.intelligenceStatus==="complete") return NextResponse.json({status:"complete"});
  let intelligence;
  try {
    intelligence=await generateVehicleIntelligence(vehicle);
  } catch (error) {
    const detail=(error instanceof Error ? error.message : "Unknown research error").slice(0,900);
    await prisma.guide.update({where:{id:g.id},data:{vehicle:{...vehicle,intelligenceStatus:"failed",intelligenceError:detail} as any}});
    return NextResponse.json({error:detail},{status:502});
  }
  const updated={...vehicle,intelligence,intelligenceStatus:"complete"};
  await prisma.guide.update({where:{id:g.id},data:{vehicle:updated as any}});
  return NextResponse.json({status:"complete"});
}
