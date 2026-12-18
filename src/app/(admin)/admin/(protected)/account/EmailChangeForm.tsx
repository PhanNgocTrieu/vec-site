"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    emailChangeSchema,
    emailCodeSchema,
    type EmailChangeInput,
    type EmailCodeInput,
} from "@/lib/validation/account";
import {
    confirmEmailChange,
    requestEmailChange,
    type EmailChangeError,
} from "./actions";

/**
 * Changing my sign-in email (spec 3.7) in two steps: the new address, then the 6-digit
 * code sent to it. A change still waiting for its code (`pendingEmail`, from Supabase
 * Auth) opens on the second step, also after a reload.
 */
export function EmailChangeForm({
    currentEmail,
    pendingEmail,
}: {
    currentEmail: string;
    pendingEmail: string | null;
}) {
    const t = useTranslations("Account.emailChange");
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    const [sentTo, setSentTo] = useState<string | null>(pendingEmail);
    const [step, setStep] = useState<"email" | "code">(
        pendingEmail ? "code" : "email",
    );
    const [error, setError] = useState<EmailChangeError | null>(null);
    const [notice, setNotice] = useState<"sent" | "changed" | null>(null);

    const emailForm = useForm<EmailChangeInput>({
        resolver: zodResolver(emailChangeSchema),
        defaultValues: { email: pendingEmail ?? "" },
    });
    const codeForm = useForm<EmailCodeInput>({
        resolver: zodResolver(emailCodeSchema),
        defaultValues: { code: "" },
    });

    const send = (email: string) => {
        setError(null);
        setNotice(null);
        startTransition(async () => {
            const res = await requestEmailChange({ email });
            if (!res.ok) {
                setError(res.error);
                return;
            }
            setSentTo(email.trim().toLowerCase());
            setStep("code");
            setNotice("sent");
            codeForm.reset({ code: "" });
        });
    };

    const onEmail = emailForm.handleSubmit(({ email }) => send(email));

    const onCode = codeForm.handleSubmit(({ code }) => {
        setError(null);
        setNotice(null);
        startTransition(async () => {
            const res = await confirmEmailChange({ code });
            if (!res.ok) {
                setError(res.error);
                return;
            }
            setNotice("changed");
            setStep("email");
            emailForm.reset({ email: "" });
            // The new email shows in the account details.
            router.refresh();
        });
    });

    const emailError = emailForm.formState.errors.email?.message;
    const codeError = codeForm.formState.errors.code?.message;

    return (
        <section
            aria-labelledby="email-change-heading"
            className="flex max-w-md flex-col gap-4"
        >
            <h3
                id="email-change-heading"
                className="text-heading text-lg font-semibold"
            >
                {t("heading")}
            </h3>
            <p role="status" className="text-sm empty:hidden">
                {notice === "changed" && t("changed")}
                {notice === "sent" && sentTo && t("sent", { email: sentTo })}
            </p>
            {error && (
                <p
                    role="alert"
                    className="bg-danger-bg text-danger-fg rounded-md p-3 text-sm"
                >
                    {t(`errors.${error}`)}
                </p>
            )}

            {step === "email" ? (
                <form
                    onSubmit={onEmail}
                    noValidate
                    className="flex flex-col gap-4"
                >
                    <p className="text-muted-foreground text-sm">
                        {t("intro", { email: currentEmail })}
                    </p>
                    <div className="flex flex-col gap-2">
                        <Label htmlFor="newEmail">{t("newEmail")}</Label>
                        <Input
                            id="newEmail"
                            type="email"
                            autoComplete="email"
                            aria-invalid={emailError ? true : undefined}
                            aria-describedby={
                                emailError ? "newEmail-error" : undefined
                            }
                            className="h-10"
                            {...emailForm.register("email")}
                        />
                        {emailError && (
                            <p
                                id="newEmail-error"
                                className="text-destructive text-sm"
                            >
                                {t(`errors.${emailError}`)}
                            </p>
                        )}
                    </div>
                    <div>
                        <Button
                            type="submit"
                            variant="outline"
                            size="lg"
                            className="h-10"
                            pending={pending}
                        >
                            {t("send")}
                        </Button>
                    </div>
                </form>
            ) : (
                <form
                    onSubmit={onCode}
                    noValidate
                    className="flex flex-col gap-4"
                >
                    <p className="text-muted-foreground text-sm">
                        {t("codeIntro", { email: sentTo ?? "" })}
                    </p>
                    <div className="flex flex-col gap-2">
                        <Label htmlFor="emailCode">{t("code")}</Label>
                        <Input
                            id="emailCode"
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            maxLength={6}
                            aria-invalid={codeError ? true : undefined}
                            aria-describedby={
                                codeError ? "emailCode-error" : undefined
                            }
                            className="h-10 max-w-40 tracking-widest"
                            {...codeForm.register("code")}
                        />
                        {codeError && (
                            <p
                                id="emailCode-error"
                                className="text-destructive text-sm"
                            >
                                {t(`errors.${codeError}`)}
                            </p>
                        )}
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                        <Button
                            type="submit"
                            size="lg"
                            className="h-10"
                            pending={pending}
                        >
                            {t("confirm")}
                        </Button>
                        <Button
                            type="button"
                            variant="ghost"
                            size="lg"
                            className="h-10"
                            disabled={pending || !sentTo}
                            onClick={() => sentTo && send(sentTo)}
                        >
                            {t("resend")}
                        </Button>
                        <Button
                            type="button"
                            variant="link"
                            className="h-10 px-0"
                            onClick={() => {
                                setError(null);
                                setNotice(null);
                                setStep("email");
                            }}
                        >
                            {t("otherAddress")}
                        </Button>
                    </div>
                </form>
            )}
        </section>
    );
}
