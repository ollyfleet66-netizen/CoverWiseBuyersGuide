"use strict";
export type VehicleIntelligence = {
 researchedAt:string; vehicleMatch:string; overview:string; strengths:string[];
 knownIssues:{title:string;evidenceLevel:"technical"|"repeated"|"anecdotal";appliesTo:string;symptoms:string;buyerCheck:string;consequence:string}[];
 buyerContextAnalysis:{suppliedClaim:string;relevance:string;evidenceToRequest:string;reportImpact:string}[];
 sellerQuestions:string[]; inspectionFocus:{area:string;reason:string;checks:string[]}[];
 negotiationPoints:string[];limitations:string[];sources:{title:string;url:string;sourceType:string}[];
};
const schema:any={type:"object",additionalProperties:false,properties:{
 researchedAt:{type:"string"},vehicleMatch:{type:"string"},overview:{type:"string"},strengths:{type:"array",items:{type:"string"}},
 knownIssues:{type:"array",items:{type:"object",additionalProperties:false,properties:{title:{type:"string"},evidenceLevel:{type:"string",enum:["technical","repeated","anecdotal"]},appliesTo:{type:"string"},symptoms:{type:"string"},buyerCheck:{type:"string"},consequence:{type:"string"}},required:["title","evidenceLevel","appliesTo","symptoms","buyerCheck","consequence"]}},
 buyerContextAnalysis:{type:"array",items:{type:"object",additionalProperties:false,properties:{suppliedClaim:{type:"string"},relevance:{type:"string"},evidenceToRequest:{type:"string"},reportImpact:{type:"string"}},required:["suppliedClaim","relevance","evidenceToRequest","reportImpact"]}},
 sellerQuestions:{type:"array",items:{type:"string"}},inspectionFocus:{type:"array",items:{type:"object",additionalProperties:false,properties:{area:{type:"string"},reason:{type:"string"},checks:{type:"array",items:{type:"string"}}},required:["area","reason","checks"]}},
 negotiationPoints:{type:"array",items:{type:"string"}},limitations:{type:"array",items:{type:"string"}},sources:{type:"array",items:{type:"object",additionalProperties:false,properties:{title:{type:"string"},url:{type:"string"},sourceType:{type:"string"}},required:["title","url","sourceType"]}}
},required:["researchedAt","vehicleMatch","overview","strengths","knownIssues","buyerContextAnalysis","sellerQuestions","inspectionFocus","negotiationPoints","limitations","sources"]};
export async function startVehicleIntelligence(vehicle:Record<string,unknown>):Promise<string>{
 const apiKey=process.env.OPENAI_API_KEY;if(!apiKey)throw new Error("OPENAI_API_KEY is missing.");
 const identity={registration:vehicle.registration,make:vehicle.make,model:vehicle.model,year:vehicle.year,fuel:vehicle.fuel,engine:vehicle.engine,transmission:vehicle.transmission,bodyType:vehicle.bodyType,askingPrice:vehicle.price};
 const description=String(vehicle.buyerDescription||"").slice(0,5000);
 const system="You are CoverWise's careful UK used-car BUYER'S SAFETY GUIDE researcher. Do not create, mention or imply HPI checks, finance checks, stolen/write-off checks, MOT history, mileage verification, vehicle history scores or legacy vehicle-check products. Use web search and cite real URLs. Establish exact generation and configuration. Prioritise manufacturer documents, official recall information, reputable specialist sources and automotive publications. Never invent faults, recalls, prices, sources or specifications. Buyer description is unverified information, often repeating seller claims. Never present it as fact. Attribute claims as seller-reported/buyer-supplied, explain evidence to request, and integrate relevant claims into inspection priorities, seller questions and negotiation points. Examples: recent timing belt/clutch needs dated invoice and mileage; service history needs book and invoices; warranty needs wording, exclusions, duration, limits and transferability; cosmetic marks should be photographed and reflected in negotiation without assuming structural damage. Separate supplied vehicle identity, unverified claims, general model research and direct inspection observations. Model-level faults are not diagnoses of this individual car. Include only well-supported issues relevant to the exact configuration, clearly state evidence scope, omit speculation. Asking price is context only; do not call it fair/overpriced without genuine comparables. Do not create an overall score or valuation. Return practical safe buyer checks, specialist referral where appropriate, limitations and sources.";
 const response=await fetch("https://api.openai.com/v1/responses",{method:"POST",headers:{"Authorization":"Bearer "+apiKey,"Content-Type":"application/json"},signal:AbortSignal.timeout(20000),body:JSON.stringify({background:true,model:process.env.OPENAI_MODEL||"gpt-5.4",tools:[{type:"web_search",search_context_size:"medium"}],tool_choice:"required",text:{format:{type:"json_schema",name:"coverwise_buyers_safety_guide",strict:true,schema}},input:[{role:"system",content:system},{role:"user",content:"Create a tailored CoverWise Buyer's Safety Guide. Vehicle identity: "+JSON.stringify(identity)+". Buyer-supplied description, unverified and may contain seller claims: "+(description||"None supplied")+". Research exact configuration, supported model-specific risks, buyer checks, seller questions, evidence to request for relevant claims and negotiation considerations. Do not conduct or describe vehicle history checks."}]})});
 if(!response.ok)throw new Error("OpenAI research failed: "+(await response.text()).slice(0,500));
 const result=await response.json();if(!result.id)throw new Error("Research request returned no job ID.");return String(result.id);
}
export type IntelligencePoll={status:"pending"}|{status:"complete";intelligence:VehicleIntelligence}|{status:"failed";error:string};
export async function pollVehicleIntelligence(id:string):Promise<IntelligencePoll>{
 const key=process.env.OPENAI_API_KEY;if(!key)throw new Error("OPENAI_API_KEY is missing.");
 const r=await fetch("https://api.openai.com/v1/responses/"+encodeURIComponent(id),{headers:{"Authorization":"Bearer "+key},signal:AbortSignal.timeout(12000)});
 if(!r.ok)throw new Error("OpenAI polling failed: "+(await r.text()).slice(0,400));
 const d=await r.json();if(["queued","in_progress"].includes(d.status))return{status:"pending"};
 if(["failed","cancelled","incomplete"].includes(d.status))return{status:"failed",error:String(d.error?.message||d.incomplete_details?.reason||"Research did not complete.")};
 if(d.status!=="completed")return{status:"pending"};
 const out=d.output_text||(d.output||[]).flatMap((x:any)=>x.content||[]).find((x:any)=>x.type==="output_text")?.text;
 if(!out)return{status:"failed",error:"Research returned no report content."};
 try{const intelligence=JSON.parse(out) as VehicleIntelligence;intelligence.researchedAt=new Date().toISOString();intelligence.sources=(intelligence.sources||[]).filter(x=>/^https?:\/\//.test(x.url)).slice(0,12);return{status:"complete",intelligence};}catch(e){return{status:"failed",error:e instanceof Error?e.message:"Could not parse research."};}
}
