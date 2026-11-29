import { createHash, randomBytes } from "crypto";
export function newAccessToken() { return randomBytes(32).toString("base64url"); }
export function hashToken(token: string) { return createHash("sha256").update(token).digest("hex"); }
export function validTokenShape(token: string) { return /^[A-Za-z0-9_-]{40,60}$/.test(token); }
export const sections = [
  { id: "vehicle", title: "Vehicle details", subtitle: "Confirm the car you're considering", items: ["Registration", "Make and model", "Year and mileage", "Asking price"] },
  { id: "history", title: "History & ownership", subtitle: "Understand the car's past", items: ["Number of previous keepers", "Service history", "MOT history", "Outstanding finance check"] },
  { id: "bodywork", title: "Bodywork & exterior", subtitle: "Look for signs of damage or poor repairs", items: ["Panel gaps and paint match", "Rust, corrosion and dents", "Glass, lights and trim", "Tyres and wheels"] },
  { id: "interior", title: "Interior & controls", subtitle: "Check the cabin and equipment", items: ["Seat, belt and trim condition", "Dashboard warning lights", "Infotainment and electronics", "Heating and air conditioning"] },
  { id: "engine", title: "Engine & fluids", subtitle: "Check the mechanical essentials", items: ["Cold start and idle", "Leaks, smoke and unusual noise", "Oil and coolant condition", "Belts, hoses and visible components"] },
  { id: "roadtest", title: "Road test", subtitle: "Assess how the vehicle drives", items: ["Clutch and gearbox", "Steering and alignment", "Brakes and suspension", "Acceleration and temperature"] },
  { id: "documents", title: "Documents & checks", subtitle: "Verify paperwork and identity", items: ["V5C logbook and VIN match", "MOT certificate and advisories", "Service invoices and receipts", "Recall and vehicle identity checks"] },
  { id: "decision", title: "Your decision", subtitle: "Record findings and next steps", items: ["Overall condition", "Issues to negotiate", "Further inspection required", "Would you buy this vehicle?"] }
] as const;
export type AnswerValue = "pass" | "attention" | "fail" | "na";
