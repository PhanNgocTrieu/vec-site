"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Link } from "@/i18n/navigation";
import { FULL_NAME_MAX } from "@/lib/validation/account";
import {
    CONTACT_TOPICS,
    MESSAGE_MAX,
    contactSchema,
} from "@/lib/validation/contact";
import { sendContact, type ContactResult } from "./actions";

// The page's language is added on send.
const formSchema = contactSchema.omit({ locale: true });
type FormValues = {
    submissionId: string;
    startedAt: number;
    name: string;
    email: string;
    topic: string;
    message: string;
    consent: boolean;
    website: string;
};

const EMPTY: FormValues = {
    submissionId: "",
    startedAt: 0,
    name: "",
    email: "",
    topic: "",
    message: "",
    consent: false,
    website: "",
};

const fieldClass =
    "border-input placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 w-full rounded-lg border bg-transparent px-2.5 py-2 text-base outline-none focus-visible:ring-3 aria-invalid:ring-3";

/** 002 US5. Works with JavaScript only; without it the page still shows email and phone. */
export function ContactForm() {
    const t = useTranslations("Contact");
    const locale = useLocale() as "en" | "vi";
    const [pending, startTransition] = useTransition();
    const [result, setResult] = useState<ContactResult | null>(null);
    const {
        register,
        handleSubmit,
        reset,
        setValue,
        formState: { errors },
    } = useForm<FormValues>({
        resolver: zodResolver(formSchema) as never,
        defaultValues: EMPTY,
    });

    // Set in the browser: the page is static, so build-time values would be stale.
    useEffect(() => {
        setValue("submissionId", crypto.randomUUID());
        setValue("startedAt", Date.now());
    }, [setValue]);

    const onSubmit = handleSubmit((values) => {
        setResult(null);
        startTransition(async () => {
            const res = await sendContact({
                ...values,
                consent: values.consent as true,
                topic: values.topic as (typeof CONTACT_TOPICS)[number],
                locale,
            });
            setResult(res);
            // A new id for the next try: after a failure the same id would count as sent.
            const next = crypto.randomUUID();
            if (res.ok) {
                reset({
                    ...EMPTY,
                    submissionId: next,
                    startedAt: values.startedAt,
                });
            } else {
                setValue("submissionId", next);
            }
        });
    });

    const fieldError = (name: keyof FormValues) => {
        const message = errors[name]?.message;
        return message ? (
            <p id={`${name}-error`} className="text-destructive text-sm">
                {t(`errors.${message}`)}
            </p>
        ) : null;
    };
    const describedBy = (name: keyof FormValues, hint?: string) => {
        const ids = [hint, errors[name] ? `${name}-error` : undefined]
            .filter(Boolean)
            .join(" ");
        return {
            ...(errors[name] ? { "aria-invalid": true } : {}),
            ...(ids ? { "aria-describedby": ids } : {}),
        };
    };

    if (result?.ok) {
        return (
            <div
                role="status"
                className="bg-muted flex flex-col items-start gap-3 rounded-xl p-6"
            >
                <p className="text-brand-navy font-semibold">
                    {t("sentTitle")}
                </p>
                <p>{t("sentBody")}</p>
                <Button
                    type="button"
                    variant="outline"
                    className="h-11"
                    onClick={() => setResult(null)}
                >
                    {t("sendAnother")}
                </Button>
            </div>
        );
    }

    return (
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
            {result && !result.ok && (
                <p
                    role="alert"
                    className="text-destructive bg-destructive/10 rounded-lg p-3 text-sm"
                >
                    {t(`errors.${result.error}`)}
                </p>
            )}

            <div className="flex flex-col gap-2">
                <Label htmlFor="name">{t("name")}</Label>
                <Input
                    id="name"
                    autoComplete="name"
                    maxLength={FULL_NAME_MAX}
                    className="h-11"
                    {...describedBy("name")}
                    {...register("name")}
                />
                {fieldError("name")}
            </div>

            <div className="flex flex-col gap-2">
                <Label htmlFor="email">{t("email")}</Label>
                <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    className="h-11"
                    {...describedBy("email", "email-hint")}
                    {...register("email")}
                />
                <p id="email-hint" className="text-muted-foreground text-sm">
                    {t("emailHint")}
                </p>
                {fieldError("email")}
            </div>

            <div className="flex flex-col gap-2">
                <Label htmlFor="topic">{t("topic")}</Label>
                <select
                    id="topic"
                    className={`${fieldClass} h-11`}
                    {...describedBy("topic")}
                    {...register("topic")}
                >
                    <option value="">{t("topicChoose")}</option>
                    {CONTACT_TOPICS.map((topic) => (
                        <option key={topic} value={topic}>
                            {t(`topics.${topic}`)}
                        </option>
                    ))}
                </select>
                {fieldError("topic")}
            </div>

            <div className="flex flex-col gap-2">
                <Label htmlFor="message">{t("message")}</Label>
                <textarea
                    id="message"
                    rows={6}
                    maxLength={MESSAGE_MAX}
                    className={fieldClass}
                    {...describedBy("message")}
                    {...register("message")}
                />
                {fieldError("message")}
            </div>

            {/* Honeypot: hidden from people and screen readers; bots fill it in. */}
            <div aria-hidden="true" className="absolute -left-[9999px]">
                <label htmlFor="website">{t("website")}</label>
                <input
                    id="website"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    {...register("website")}
                />
            </div>

            <div className="flex flex-col gap-2">
                <div className="flex items-start gap-3">
                    <input
                        id="consent"
                        type="checkbox"
                        className="accent-primary mt-1 size-5 shrink-0"
                        {...describedBy("consent")}
                        {...register("consent")}
                    />
                    <label htmlFor="consent" className="text-sm">
                        {t.rich("consent", {
                            link: (chunks) => (
                                <Link
                                    href="/privacy"
                                    className="text-brand-navy font-medium underline underline-offset-4"
                                >
                                    {chunks}
                                </Link>
                            ),
                        })}
                    </label>
                </div>
                {fieldError("consent")}
            </div>

            <Button
                type="submit"
                className="h-11 self-start px-6"
                disabled={pending}
            >
                {pending ? t("sending") : t("submit")}
            </Button>
        </form>
    );
}
