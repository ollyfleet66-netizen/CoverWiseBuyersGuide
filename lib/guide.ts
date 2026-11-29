import { createHash, randomBytes } from "crypto";
export function newAccessToken() { return randomBytes(32).toString("base64url"); }
export function hashToken(token: string) { return createHash("sha256").update(token).digest("hex"); }
export function validTokenShape(token: string) { return /^[A-Za-z0-9_-]{40,60}$/.test(token); }
export type AnswerValue = "pass" | "attention" | "fail" | "na";
