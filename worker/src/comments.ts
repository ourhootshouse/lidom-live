import { HttpError } from "./http";
import { isLidomTeamId } from "./teams";

// Hard slurs (English + Spanish) that are rejected outright.
const BLOCKED_SLURS = [
  /\bn[i1!|]gg[e3a@4]r?s?\b/i,
  /\bf[a@4]gg?[o0]ts?\b/i,
  /\bk[i1]ke?s?\b/i,
  /\bsp[i1]cs?\b/i,
  /\bch[i1]nks?\b/i,
  /\bmaric[o0]n(es|a|as)?\b/i,
  /\bp[a@4]j[a@4]r[o0]n(es)?\b/i,
];

// Milder profanity (English + Dominican Spanish) masked cleanly with asterisks.
const MASKED_PROFANITY = [
  /\bf+u+c+k+(?:ing|ed|er|ers|s)?\b/gi,
  /\bs+h+i+t+(?:ty|s|ting)?\b/gi,
  /\bb+i+t+c+h+(?:es|ing)?\b/gi,
  /\ba+s+s+h+o+l+e+s?\b/gi,
  /\bm+a+m+a+g+[uü]+e+m+a+s?\b/gi,
  /\bm+a+m+a+g+[uü]+e+v+o+s?\b/gi,
  /\bs+i+n+g+a+(?:r|o|da|do|n)?\b/gi,
  /\bc+o+[nñ]+o+\b/gi,
  /\bc+a+r+a+j+o+\b/gi,
  /\bp+u+t+a+s?\b/gi,
  /\bp+u+t+o+s?\b/gi,
  /\bh+i+j+o+\s*d+e+\s*p+u+t+a+\b/gi,
  /\bm+i+e+r+d+a+s?\b/gi,
  /\bc+a+b+r+[oó]+n+(?:es)?\b/gi,
  /\bp+e+n+d+e+j+o+s?\b/gi,
  /\bv+e+r+g+a+s?\b/gi,
];

export function sanitizeCommentText(raw: string): string {
  const collapsed = raw.replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim();
  for (const pattern of BLOCKED_SLURS) {
    if (pattern.test(collapsed)) {
      throw new HttpError(400, "Comment contains prohibited language");
    }
  }
  let cleaned = collapsed;
  for (const pattern of MASKED_PROFANITY) {
    cleaned = cleaned.replace(pattern, (match) => "*".repeat(Math.min(match.length, 4)));
  }
  return cleaned;
}

export function validateNickname(raw: unknown): string {
  if (typeof raw !== "string") {
    throw new HttpError(400, "nickname is required");
  }
  const cleaned = sanitizeCommentText(raw);
  if (cleaned.length < 2 || cleaned.length > 24) {
    throw new HttpError(400, "nickname must be between 2 and 24 characters");
  }
  return cleaned;
}

export function validateCommentBody(raw: unknown): string {
  if (typeof raw !== "string") {
    throw new HttpError(400, "body is required");
  }
  const cleaned = sanitizeCommentText(raw);
  if (cleaned.length < 1 || cleaned.length > 280) {
    throw new HttpError(400, "body must be between 1 and 280 characters");
  }
  return cleaned;
}

export function validateOptionalTeamId(raw: unknown): number | null {
  if (raw == null || raw === "") return null;
  const id = Number(raw);
  if (!Number.isInteger(id) || !isLidomTeamId(id)) {
    throw new HttpError(400, "Unknown LIDOM teamId");
  }
  return id;
}

export async function hashIp(ip: string): Promise<string> {
  const bytes = new TextEncoder().encode(`lidom-ip:${ip}`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .slice(0, 12)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
