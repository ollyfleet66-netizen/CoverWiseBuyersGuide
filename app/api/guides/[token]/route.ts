import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashToken, validTokenShape } from "@/lib/guide";
import { pollVehicleIntelligence, startVehicleIntelligence } from "@/lib/intelligence";
export const runtime = "nodejs";
export const maxDuration = 30;
async function getGuide(token:string){if(!validTokenShape(token))return null;const guide=await prisma.guide.findUnique({where:{tokenHash:hashToken(token)}});if(!guide||guide.revokedAt||guide.expiresAt<new Date())return null;return guide;}

export async function GET(_req:NextRequest,{params}:{params:Promise<{token:string}>}) {
  const {token}=await params; const g=await getGuide(token);
  if(!g)return NextResponse.json({error:"This guide link is invalid or has expired."},{status:404});
  let vehicle=(g.vehicle && typeof g.vehicle==="object" ? g.vehicle : {}) as Record<string,unknown>;
  if(vehicle.intelligenceStatus==="pending" && typeof vehicle.intelligenceResponseId==="string") {
    try {
      const result=await pollVehicleIntelligence(vehicle.intelligenceResponseId);
      if(result.status==="complete") {
        vehicle={...vehicle,intelligence:result.intelligence,intelligenceStatus:"complete",intelligenceError:null};
        await prisma.guide.update({where:{id:g.id},data:{vehicle:vehicle as any}});
      } else if(result.status==="failed") {
        vehicle={...vehicle,intelligenceStatus:"failed",intelligenceError:result.error};
        await prisma.guide.update({where:{id:g.id},data:{vehicle:vehicle as any}});
      }
    } catch(error) { console.error("CoverWise background research poll failed",error); }
  }
  return NextResponse.json({vehicle,answers:g.answers,updatedAt:g.updatedAt});
}

export async function PATCH(req:NextRequest,{params}:{params:Promise<{token:string}>}) {
  const {token}=await params;const g=await getGuide(token);
  if(!g)return NextResponse.json({error:"This guide link is invalid or has expired."},{status:404});
  const body=await req.json().catch(()=>null);
  if(!body||typeof body!=="object"||!body.answers||typeof body.answers!=="object"||JSON.stringify(body.answers).length>50000)return NextResponse.json({error:"Invalid guide answers."},{status:400});
  await prisma.guide.update({where:{id:g.id},data:{answers:body.answers}});
  return NextResponse.json({saved:true});
}

export async function POST(_req:NextRequest,{params}:{params:Promise<{token:string}>}) {
  const {token}=await params;const g=await getGuide(token);
  if(!g)return NextResponse.json({error:"This guide link is invalid or has expired."},{status:404});
  const vehicle=(g.vehicle && typeof g.vehicle==="object" ? g.vehicle : {}) as Record<string,unknown>;
  if(vehicle.intelligenceStatus==="complete")return NextResponse.json({status:"complete"});
  if(vehicle.intelligenceStatus==="pending" && typeof vehicle.intelligenceResponseId==="string")return NextResponse.json({status:"pending"});
  try {
    const responseId=await startVehicleIntelligence(vehicle);
    await prisma.guide.update({where:{id:g.id},data:{vehicle:{...vehicle,intelligenceResponseId:responseId,intelligenceStatus:"pending",intelligenceError:null} as any}});
    return NextResponse.json({status:"pending"});
  } catch(error) {
    const detail=(error instanceof Error?error.message:"Unknown research error").slice(0,900);
    await prisma.guide.update({where:{id:g.id},data:{vehicle:{...vehicle,intelligenceStatus:"failed",intelligenceError:detail} as any}});
    return NextResponse.json({error:detail},{status:502});
  }
}