"use server";

import { z } from "zod";
import { getLocale, getTranslations } from "next-intl/server";
import type { AiRating, DataProvenance } from "@prisma/client";
import { auth } from "@/auth";
import {
  runAnalyst,
  DAILY_QUESTION_LIMIT,
  type AnalystErrorCode,
} from "@/lib/ai/analyst";
import { formatOMRWhole, formatPercent } from "@/lib/money";
import type { OfferedDatum } from "@/lib/ai/analystCore";
import { prisma } from "@/lib/prisma";
import { checkAnonRateLimit, getAnonRateLimitKey } from "@/lib/rate-limit";
import {
  createInquiry,
  countRecentInquiriesByEmail,
} from "@/lib/db/inquiries";
import {
  evaluateEnquiry,
  ENQUIRY_WINDOW_MS,
  MAX_EMAIL_LENGTH,
  MAX_MESSAGE_LENGTH,
  MAX_NAME_LENGTH,
} from "@/lib/enquiry";
import {
  DEFAULT_DIAL_CODE,
  checkPhone,
  combinePhone,
  isPossibleEmail,
} from "@/lib/contact";
import { submittedValues, type SubmittedValues } from "@/lib/formValues";

export type AnalystCitationView = {
  label: string;
  value: string;
  provenance: DataProvenance;
  confidence: number;
  isSample: boolean;
};

export type AnalystActionState =
  | { status: "idle" }
  | { status: "error"; code: AnalystErrorCode | "loginRequired"; limit: number }
  | {
      status: "done";
      rating: AiRating;
      confidence: number;
      answer: string;
      citations: AnalystCitationView[];
    };

function formatDatumValue(
  format: OfferedDatum["format"],
  value: number | string,
  locale: string,
): string {
  switch (format) {
    case "money":
      return formatOMRWhole(value, locale);
    case "percent":
      return formatPercent(value, locale);
    case "score":
      return `${value}/100`;
    default:
      return String(value);
  }
}

export async function askAnalystAction(
  _prev: AnalystActionState,
  formData: FormData,
): Promise<AnalystActionState> {
  const [session, locale] = await Promise.all([auth(), getLocale()]);
  if (!session) {
    return { status: "error", code: "loginRequired", limit: DAILY_QUESTION_LIMIT };
  }

  const t = await getTranslations("analyst");
  const propertyId = String(formData.get("propertyId") ?? "");
  const question = String(formData.get("question") ?? "");

  const result = await runAnalyst({
    userId: session.user.id,
    propertyId,
    question,
    locale,
    insufficientAnswer: t("insufficientAnswer"),
  });

  if (!result.ok) {
    return { status: "error", code: result.code, limit: DAILY_QUESTION_LIMIT };
  }

  return {
    status: "done",
    rating: result.verdict.rating,
    confidence: result.verdict.confidence,
    answer: result.verdict.answer,
    citations: result.verdict.citations.map((c) => ({
      label: t(`data.${c.labelKey}`, c.labelParams ?? {}),
      value: formatDatumValue(c.format, c.value, locale),
      provenance: c.provenance,
      confidence: c.confidence,
      isSample: c.isSample,
    })),
  };
}

// ---------- Buyer enquiry ----------

export type EnquiryActionState =
  | { status: "idle" }
  | {
      status: "error";
      code: "invalid" | "rateLimited" | "unavailable";
      // Every input that failed validation (e.g. ["email"]), so the form can
      // ring exactly those boxes. Absent for form-wide errors.
      fields?: string[];
      // What the visitor typed, so a rejected enquiry is never retyped.
      values?: SubmittedValues;
    }
  | { status: "sent"; savedToAccount: boolean };

/** The boxes worth handing back when the enquiry is rejected. */
const ENQUIRY_FIELDS = ["listingId", "name", "email", "phoneCode", "phone", "message"] as const;

const enquirySchema = z
  .object({
    listingId: z.string().min(1),
    name: z.string().trim().min(1).max(MAX_NAME_LENGTH),
    // Shape check as well as zod's own — an address must be able to exist.
    email: z
      .string()
      .trim()
      .toLowerCase()
      .max(MAX_EMAIL_LENGTH)
      .refine(isPossibleEmail),
    phoneCode: z.string().trim().default(DEFAULT_DIAL_CODE),
    phone: z.string().trim().max(40).optional(),
    message: z.string().trim().min(1).max(MAX_MESSAGE_LENGTH),
  })
  // The number must be possible for the country code that was chosen.
  .superRefine((v, ctx) => {
    if (!v.phone) return;
    // A call-back number, so an Omani landline is accepted (same kind as the
    // form's box in EnquiryCard).
    if (checkPhone(v.phoneCode, v.phone, "callback") !== null) {
      ctx.addIssue({ code: "custom", path: ["phone"], message: "impossible" });
    }
  });

export async function sendEnquiryAction(
  _prev: EnquiryActionState,
  formData: FormData,
): Promise<EnquiryActionState> {
  const session = await auth();
  // Held on to now so every "no" below can hand the typed text straight back.
  const typed = submittedValues(formData, ENQUIRY_FIELDS);

  // Request-rate throttle keyed on the visitor (real IP behind a trusted
  // proxy, else a signed per-browser cookie id). The per-email daily cap
  // below only limits how many one address can send — it does nothing against
  // a script cycling a fresh unique email on every request. This caps the
  // rate of submissions per visitor regardless of the email used.
  const anonKey = await getAnonRateLimitKey();
  const rl = await checkAnonRateLimit("enquiry:anon", anonKey, {
    limit: 10,
    windowMs: 60 * 60 * 1000,
  });
  if (!rl.allowed) {
    return { status: "error", code: "rateLimited", values: typed };
  }

  const parsed = enquirySchema.safeParse({
    listingId: formData.get("listingId"),
    name: formData.get("name"),
    email: formData.get("email"),
    phoneCode: formData.get("phoneCode") || DEFAULT_DIAL_CODE,
    phone: formData.get("phone") || undefined,
    message: formData.get("message"),
  });
  if (!parsed.success) {
    const fields = [
      ...new Set(
        parsed.error.issues
          .map((issue) => issue.path[0])
          .filter((f): f is string => typeof f === "string"),
      ),
    ];
    return { status: "error", code: "invalid", fields, values: typed };
  }
  const d = parsed.data;

  // Spam guards: hidden honeypot must be empty, and cap enquiries per email/day.
  const honeypot = String(formData.get("company") ?? ""); // named to look real to bots
  const recentCount = await countRecentInquiriesByEmail(d.email, ENQUIRY_WINDOW_MS);
  const verdict = evaluateEnquiry({ honeypot, recentCount });
  if (verdict === "honeypot") return { status: "sent", savedToAccount: false }; // silently drop bots
  if (verdict === "rateLimited") {
    return { status: "error", code: "rateLimited", values: typed };
  }

  // The listing must exist and be publicly active to receive enquiries.
  const listing = await prisma.listing.findFirst({
    where: { id: d.listingId, status: "ACTIVE" },
    select: { id: true },
  });
  if (!listing) return { status: "error", code: "unavailable", values: typed };

  await createInquiry({
    listingId: listing.id,
    fromUserId: session?.user.id ?? null,
    name: d.name,
    email: d.email,
    // Code + number are stored as one string ("+968 91234567") in the existing
    // phone column — the dropdown is a UI aid, not a new database field.
    phone: d.phone ? combinePhone(d.phoneCode, d.phone, "callback") : null,
    message: d.message,
  });

  // TODO(Phase 5 email): notify the listing's agency (and admin) that a new
  // enquiry arrived. Wired in Part B once an email provider key exists.

  return { status: "sent", savedToAccount: !!session };
}
