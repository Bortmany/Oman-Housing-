"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { registerUser, type RegisterState } from "./actions";
import { Input, Label, Hint, FieldError } from "@/components/ui/Field";
import {
  EmailField,
  blockImpossibleSubmit,
  useEmailField,
} from "@/components/ui/ContactFields";
import { Button } from "@/components/ui/Button";
import { typedOr } from "@/lib/formValues";
import { Turnstile } from "@/components/ui/Turnstile";
import { safePath } from "@/lib/safePath";

export function RegisterForm({ inviteRequired }: { inviteRequired: boolean }) {
  const t = useTranslations("auth");
  const tc = useTranslations("contact");
  const email = useEmailField();
  const rawCallback = useSearchParams().get("callbackUrl");
  // The one shared address check (the server action checks again).
  const callbackUrl = safePath(rawCallback, "");
  const [state, action, pending] = useActionState<RegisterState, FormData>(
    registerUser,
    null,
  );

  return (
    <form
      action={action}
      onSubmit={(e) => blockImpossibleSubmit(e, [email])}
      className="space-y-4"
    >
      {inviteRequired && (
        // Invitation-only mode (src/lib/signupMode.ts). The code is not
        // carried back on a failed submit — it is retyped like the password.
        <div>
          <Label htmlFor="inviteCode">{t("inviteCode")}</Label>
          <Input
            id="inviteCode"
            name="inviteCode"
            autoComplete="off"
            placeholder={t("inviteCodeExample")}
            required
            minLength={8}
            maxLength={200}
            disabled={pending}
            error={state?.error === "inviteRequired"}
          />
          <Hint>{t("inviteCodeHint")}</Hint>
        </div>
      )}
      {callbackUrl && (
        // defaultValue, not value: a failed submit resets the form, and the
        // page the visitor was heading to must survive that reset too.
        <input type="hidden" name="callbackUrl" defaultValue={callbackUrl} />
      )}
      <div>
        <Label htmlFor="name">{t("name")}</Label>
        <Input
          id="name"
          name="name"
          // A failed signup keeps the name; only the password is retyped.
          defaultValue={typedOr(state?.values, "name")}
          placeholder={tc("examples.name")}
          required
          maxLength={100}
          disabled={pending}
        />
      </div>
      <EmailField
        id="email"
        label={t("email")}
        field={email}
        required
        disabled={pending}
        serverError={state?.error === "emailTaken"}
      />
      <div>
        <Label htmlFor="password">{t("password")}</Label>
        <Input
          id="password"
          name="password"
          type="password"
          required
          minLength={8}
          disabled={pending}
        />
        <Hint>{t("passwordHint")}</Hint>
      </div>
      {/* Renders nothing until the Turnstile keys are set. A rejected
          submit (new `state`) resets it, since each token is single use. */}
      <Turnstile resetKey={state} />
      <FieldError>{state?.error ? t(state.error) : null}</FieldError>
      <Button type="submit" disabled={pending} className="w-full">
        {t("register")}
      </Button>
    </form>
  );
}
