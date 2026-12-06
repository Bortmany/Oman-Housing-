"use client";

import { useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import {
  sendEnquiryAction,
  type EnquiryActionState,
} from "@/app/[locale]/(public)/properties/[id]/actions";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import {
  Input,
  Select,
  Textarea,
  Label,
  FieldError,
} from "@/components/ui/Field";
import {
  EmailField,
  PhoneField,
  useEmailField,
  usePhoneField,
} from "@/components/ui/ContactFields";
import { Link } from "@/i18n/navigation";
import { typedOr } from "@/lib/formValues";
import { enquiryTextProblems, type EnquiryTextProblem } from "@/lib/enquiry";

export type ListingOption = { id: string; label: string };

const initialState: EnquiryActionState = { status: "idle" };

export function EnquiryCard({
  listings,
  signedIn,
  defaultName,
  defaultEmail,
  registerHref,
}: {
  listings: ListingOption[];
  signedIn: boolean;
  defaultName: string;
  defaultEmail: string;
  registerHref: string;
}) {
  const t = useTranslations("enquiry");
  const tc = useTranslations("contact");
  const [state, formAction, pending] = useActionState(
    sendEnquiryAction,
    initialState,
  );
  const email = useEmailField(defaultEmail);
  // A call-back number: an Omani landline is as good as a mobile here.
  const phone = usePhoneField(undefined, "callback");
  // Every box is driven by React state, so a rejected enquiry keeps the
  // visitor's own words — nobody retypes a message because of an email typo.
  const [name, setName] = useState(defaultName);
  const [message, setMessage] = useState("");
  // After the first send attempt, each box shows its own problem — and only
  // while it still has one: fixing a box clears its red ring and note at once.
  const [attempted, setAttempted] = useState(false);

  if (listings.length === 0) return null;

  const serverFields =
    state.status === "error" && state.code === "invalid" ? (state.fields ?? []) : [];
  const checking = attempted || serverFields.length > 0;
  const text = enquiryTextProblems({ name, email: email.value, message });
  const nameProblem = checking ? text.name : undefined;
  const messageProblem = checking ? text.message : undefined;
  const emailMissing = checking && text.email === "required";

  const problemText = (field: "name" | "message", problem: EnquiryTextProblem | undefined) =>
    problem === "required"
      ? t(field === "name" ? "errors.nameRequired" : "errors.messageRequired")
      : problem === "tooLong" && field === "message"
        ? t("errors.messageTooLong")
        : null;

  const typed = state.status === "error" ? state.values : undefined;

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    setAttempted(true);
    email.setTouched(true);
    phone.setTouched(true);
    // Stop the send while any box still has a problem; each one says what.
    if (Object.keys(text).length > 0 || email.problem !== null || phone.problem !== null) {
      e.preventDefault();
    }
  }

  if (state.status === "sent") {
    return (
      <Card>
        <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">{t("title")}</h2>
        <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
          {t("sent")}
        </p>
        {state.savedToAccount && (
          <p className="mt-2 text-xs text-stone-500 dark:text-stone-400">{t("sentSaved")}</p>
        )}
      </Card>
    );
  }

  return (
    <Card>
      <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">{t("title")}</h2>
      <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">{t("subtitle")}</p>

      {!signedIn && (
        <div className="mt-3 rounded-lg bg-teal-50 px-3 py-2 text-sm text-teal-900 dark:bg-teal-950 dark:text-teal-200">
          {t("accountNudge")}{" "}
          <Link href={registerHref} className="font-semibold underline">
            {t("createAccount")}
          </Link>
        </div>
      )}

      <form noValidate
        action={formAction}
        onSubmit={onSubmit}
        className="mt-4 space-y-3"
      >
        {listings.length === 1 ? (
          <input type="hidden" name="listingId" value={listings[0].id} />
        ) : (
          <div>
            <Label htmlFor="enq-listing">{t("aboutListing")}</Label>
            <Select
              id="enq-listing"
              name="listingId"
              defaultValue={typedOr(typed, "listingId", listings[0].id)}
              disabled={pending}
              error={
                serverFields.includes("listingId") ||
                (state.status === "error" && state.code === "unavailable")
              }
            >
              {listings.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label}
                </option>
              ))}
            </Select>
          </div>
        )}

        {/* Honeypot: hidden from humans, tempting to bots. Must stay empty. */}
        <div aria-hidden className="hidden">
          <label>
            Company
            <input name="company" tabIndex={-1} autoComplete="off" />
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="enq-name">{t("name")}</Label>
            <Input
              id="enq-name"
              name="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={tc("examples.name")}
              maxLength={120}
              disabled={pending}
              required
              error={!!nameProblem}
              aria-describedby={nameProblem ? "enq-name-error" : undefined}
            />
            {nameProblem && (
              <FieldError>
                <span id="enq-name-error">{problemText("name", nameProblem)}</span>
              </FieldError>
            )}
          </div>
          <EmailField
            id="enq-email"
            label={t("email")}
            field={email}
            disabled={pending}
            required
            serverError={serverFields.includes("email") && text.email !== undefined}
            otherError={emailMissing ? t("errors.emailRequired") : null}
          />
        </div>

        <PhoneField
          id="enq-phone"
          label={t("phone")}
          field={phone}
          hint={t("phoneHint")}
          disabled={pending}
          serverError={serverFields.includes("phone") && phone.problem !== null}
        />

        <div>
          <Label htmlFor="enq-message">{t("message")}</Label>
          <Textarea
            id="enq-message"
            name="message"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={4}
            maxLength={1000}
            placeholder={t("messagePlaceholder")}
            disabled={pending}
            required
            error={!!messageProblem}
            aria-describedby={messageProblem ? "enq-message-error" : undefined}
          />
          {messageProblem && (
            <FieldError>
              <span id="enq-message-error">{problemText("message", messageProblem)}</span>
            </FieldError>
          )}
        </div>

        <FieldError>
          {/* Form-wide notes only: each box above names its own problem. */}
          {state.status === "error"
            ? state.code === "rateLimited"
              ? t("errors.rateLimited")
              : state.code === "unavailable"
                ? t("errors.unavailable")
                : serverFields.includes("listingId")
                  ? t("errors.invalid")
                  : null
            : null}
        </FieldError>

        <Button type="submit" disabled={pending}>
          {pending ? t("sending") : t("send")}
        </Button>

        {/* Consent line: who receives the details typed above. */}
        <p className="text-xs text-stone-500 dark:text-stone-400">
          {t("consent")}{" "}
          <Link href="/privacy" className="font-medium underline">
            {t("consentLink")}
          </Link>
        </p>
      </form>
    </Card>
  );
}
