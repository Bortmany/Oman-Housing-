// Pure enquiry guards — no I/O. The daily count is fetched by the server action;
// everything here is deterministic so it can be unit-tested (enquiry.test.ts).

import { isPossibleEmail } from "./contact";

export const ENQUIRY_DAILY_CAP = 5; // per email address, rolling 24h
export const ENQUIRY_WINDOW_MS = 24 * 3600 * 1000;
export const MAX_MESSAGE_LENGTH = 1000;
export const MAX_NAME_LENGTH = 120;
export const MAX_EMAIL_LENGTH = 200;

export type EnquiryVerdict = "ok" | "honeypot" | "rateLimited";

/**
 * Decide whether to accept an enquiry, given the hidden honeypot field's value
 * (bots fill it; humans never see it) and how many the email has sent in the
 * window. Kept separate from the DB call so it is trivially testable.
 */
export function evaluateEnquiry(input: {
  honeypot: string;
  recentCount: number;
}): EnquiryVerdict {
  if (input.honeypot.trim() !== "") return "honeypot";
  if (input.recentCount >= ENQUIRY_DAILY_CAP) return "rateLimited";
  return "ok";
}

// ---------- Per-box checks (the form and the server action share these) ----------

export type EnquiryTextField = "name" | "email" | "message";
export type EnquiryTextProblem = "required" | "shape" | "tooLong";

/**
 * What is wrong with each typed box, one entry per box that has a problem —
 * so the form can ring exactly those boxes and clear each one the moment it is
 * fixed. The phone (optional) has its own check, checkPhone in contact.ts.
 */
export function enquiryTextProblems(v: {
  name: string;
  email: string;
  message: string;
}): Partial<Record<EnquiryTextField, EnquiryTextProblem>> {
  const problems: Partial<Record<EnquiryTextField, EnquiryTextProblem>> = {};
  const name = v.name.trim();
  const email = v.email.trim();
  const message = v.message.trim();
  if (name === "") problems.name = "required";
  else if (name.length > MAX_NAME_LENGTH) problems.name = "tooLong";
  if (email === "") problems.email = "required";
  else if (email.length > MAX_EMAIL_LENGTH || !isPossibleEmail(email)) problems.email = "shape";
  if (message === "") problems.message = "required";
  else if (message.length > MAX_MESSAGE_LENGTH) problems.message = "tooLong";
  return problems;
}
