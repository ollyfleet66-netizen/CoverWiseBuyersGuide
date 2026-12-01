import {NextRequest,NextResponse} from "next/server";
export const runtime="nodejs";
function normalise(k:string){return k.toLowerCase().replace(/[^a-z0-9]/g,"");}
function findValue(v:any,names:string[],depth=0):string{if(depth>12||!v||typeof v!=="object")return"";const wanted=new Set(names.map(normalise));for(const [k,x] of Object.entries(v)){if(wanted.has(normalise(k))&&(typeof x==="string"||typeof x==="number")){const s=String(x).trim();if(s&&s!=="0"&&s.toLowerCase()!=="null")return s;}}for(const x of Object.values(v)){const s=findValue(x,names,depth+1);if(s)return s;}return"";}
export async function POST(req:NextRequest){
 const admin=process.env.GUIDE_ADMIN_KEY;if(!admin||req.headers.get("x-guide-admin-key")!==admin)return NextResponse.json({error:"Invalid admin key."},{status:401});
 const key=process.env.COVERWISE_API_KEY;if(!key)return NextResponse.json({error:"Vehicle identification is not configured. Add COVERWISE_API_KEY in Vercel."},{status:503});
 const body=await req.json().catch(()=>null);const registration=typeof body?.registration==="string"?body.registration.toUpperCase().replace(/\s+/g,""):"";
 if(!/^[A-Z0-9]{2,8}$/.test(registration))return NextResponse.json({error:"Enter a valid UK registration."},{status:400});
 const url=new URL("https://legacy.api.vehicledataglobal.com/api/datapackage/VehicleAndMotHistory");url.searchParams.set("v","2");url.searchParams.set("auth_apikey",key);url.searchParams.set("key_vrm",registration);
 try{const r=await fetch(url.toString(),{cache:"no-store",headers:{Accept:"application/json"},signal:AbortSignal.timeout(20000)});const p=await r.json().catch(()=>null);if(!r.ok||!p)return NextResponse.json({error:"Vehicle identification provider could not complete the lookup."},{status:502});
 const status=p?.Response?.StatusCode;if(status!==undefined&&status!==null&&![0,"0","Success","success","SuccessWithDataIntegrityWarning"].includes(status))return NextResponse.json({error:p?.Response?.StatusMessage||"Vehicle identification failed."},{status:404});
 const summary={make:findValue(p,["DvlaMake","Make","Manufacturer","VehicleMake"]),model:findValue(p,["DvlaModel","Model","ModelDescription","Derivative","VehicleModel"]),year:findValue(p,["YearOfManufacture","ManufactureYear","Year"])||findValue(p,["DateFirstRegistered","DateOfFirstRegistration","FirstUsedDate"]).match(/(?:19|20)\d{2}/)?.[0]||"",fuel:findValue(p,["FuelType","Fuel"]),engine:findValue(p,["EngineCapacityCc","EngineCapacity","EngineSize","CylinderCapacity"]),transmission:findValue(p,["Transmission","TransmissionType","Gearbox"]),colour:findValue(p,["Colour","VehicleColour"]),bodyType:findValue(p,["BodyType","BodyStyle"])};
 if(!summary.make&&!summary.model)return NextResponse.json({error:"The registration was found, but the provider did not return enough vehicle identity information."},{status:422});
 return NextResponse.json({registration,data:summary});
 }catch{return NextResponse.json({error:"Unable to reach the vehicle identification provider. Try again shortly."},{status:502});}
}
