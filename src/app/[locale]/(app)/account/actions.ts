"use server";

import { z } from "zod";
import { getLocale } from "next-intl/server";
import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { redirect } from "@/i18n/navigation";
import { checkRateLimit } from "@/lib/rate-limit";
import { safePath } from "@/lib/safePath";
import {
  countSavedSearches,
  createSavedSearch,
  deleteSavedSearch,
  describeSearch,
  findSavedSearchByQuery,
} from "@/lib/db/saved-searches";
import {
  DEFAULT_FREQUENCY,
  MAX_SAVED_SEARCHES,
  isFrequency,
  normalizeSearchQuery,
} from "@/lib/savedSearch";

// Saving and deleting a property search. Both actions check the signed-in user
// first and only ever touch that user's own rows.

const saveSchema = z.object({
  query: z.string().max(500),
  frequency: z.string().max(20),
});

export async function saveSearchAction(formData: FormData) {
  const [session, locale] = await Promise.all([auth(), getLocale()]);
  const redirectTo = safePath(formData.get("redirectTo"), "/properties");

  if (!session) {
    redirect({
      href: { pathname: "/login", query: { callbackUrl: redirectTo } },
      locale,
    });
    return;
  }

  // Per-user cap so one account cannot fill the table in a loop.
  const { allowed } = checkRateLimit(`saved-search:user:${session.user.id}`, {
    limit: 30,
    windowMs: 60_000,
  });
  if (!allowed) {
    redirect({ href: redirectTo, locale });
    return;
  }

  const parsed = saveSchema.safeParse({
    query: formData.get("query") ?? "",
    frequency: formData.get("frequency") ?? DEFAULT_FREQUENCY,
  });

  if (parsed.success) {
    const query = normalizeSearchQuery(parsed.data.query);
    const frequency = isFrequency(parsed.data.frequency)
      ? parsed.data.frequency
      : DEFAULT_FREQUENCY;
    const [existing, count] = await Promise.all([
      findSavedSearchByQuery(session.user.id, query),
      countSavedSearches(session.user.id),
    ]);
    // Saving the same search twice is a no-op, and nobody keeps more than the
    // ceiling — both fail quietly, the page just shows what is saved.
    if (!existing && count < MAX_SAVED_SEARCHES) {
      await createSavedSearch({
        userId: session.user.id,
        name: await describeSearch(query, locale),
        query,
        frequency,
      });
    }
  }

  revalidatePath("/", "layout");
  redirect({ href: redirectTo, locale });
}

const deleteSchema = z.object({ id: z.string().trim().min(1).max(64) });

export async function deleteSavedSearchAction(formData: FormData) {
  const [session, locale] = await Promise.all([auth(), getLocale()]);
  const redirectTo = safePath(formData.get("redirectTo"), "/account");
  if (!session) {
    redirect({
      href: { pathname: "/login", query: { callbackUrl: redirectTo } },
      locale,
    });
    return;
  }

  const parsed = deleteSchema.safeParse({ id: formData.get("id") });
  if (parsed.success) {
    // Scoped to this user — someone else's id simply deletes nothing.
    await deleteSavedSearch(session.user.id, parsed.data.id);
  }

  revalidatePath("/", "layout");
  redirect({ href: redirectTo, locale });
}
