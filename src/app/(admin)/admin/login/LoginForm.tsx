"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { login, type LoginState } from "./actions";

export function LoginForm({
    initialError,
}: {
    initialError?: LoginState["error"];
}) {
    const t = useTranslations("Login");
    const [state, action, pending] = useActionState(login, {
        step: "email",
        email: "",
        error: initialError,
    });

    const error = state.error ? (
        <p role="alert" className="text-destructive text-sm">
            {t(`errors.${state.error}`)}
        </p>
    ) : null;

    if (state.step === "email") {
        return (
            <form action={action} className="flex flex-col gap-3">
                <input type="hidden" name="intent" value="send" />
                <Label htmlFor="email">{t("emailLabel")}</Label>
                <Input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    defaultValue={state.email}
                    aria-invalid={state.error === "email_invalid" || undefined}
                    className="h-10"
                />
                {error}
                <Button
                    type="submit"
                    size="lg"
                    className="h-10"
                    disabled={pending}
                >
                    {t("sendCode")}
                </Button>
            </form>
        );
    }

    return (
        <form action={action} className="flex flex-col gap-3">
            <input type="hidden" name="email" value={state.email} />
            {/* key: re-announced each time a code is sent */}
            <p key={state.sentAt} role="status" className="text-sm">
                {t("codeSent", { email: state.email })}
            </p>
            <Label htmlFor="code">{t("codeLabel")}</Label>
            <Input
                id="code"
                name="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                pattern="[0-9]{6}"
                autoFocus
                aria-invalid={state.error?.startsWith("code") || undefined}
                className="h-10 text-lg tracking-widest"
            />
            {error}
            <Button
                type="submit"
                name="intent"
                value="verify"
                size="lg"
                className="h-10"
                disabled={pending}
            >
                {t("verify")}
            </Button>
            <div className="flex flex-wrap justify-between gap-2">
                <Button
                    type="submit"
                    name="intent"
                    value="send"
                    variant="link"
                    formNoValidate
                    disabled={pending}
                    className="px-0"
                >
                    {t("resend")}
                </Button>
                <Button
                    type="submit"
                    name="intent"
                    value="change"
                    variant="link"
                    formNoValidate
                    disabled={pending}
                    className="px-0"
                >
                    {t("otherEmail")}
                </Button>
            </div>
        </form>
    );
}
