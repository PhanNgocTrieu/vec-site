"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Link } from "@/i18n/navigation";
import {
    ANSWER_MAX,
    GUESTS_MAX,
    publicRegistrationSchema,
    REGISTRATION_NAME_MAX,
} from "@/lib/validation/events";
import { registerForEvent, type RegistrationResult } from "./actions";

type Question = { id: string; label: string; required: boolean };

type FormValues = {
    eventId: string;
    submissionId: string;
    startedAt: number;
    fullName: string;
    email: string;
    phone: string;
    guests: string;
    answers: Record<string, string>;
    consent: boolean;
    website: string;
};

const fieldClass =
    "border-input placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 w-full rounded-lg border bg-transparent px-2.5 py-2 text-base outline-none focus-visible:ring-3 aria-invalid:ring-3";

/**
 * 005 US4, plan D13: sign-up for a public event. The page is static, so the submission id
 * and the time the form was opened are set in the browser. The answer (signed up, waiting
 * list, already signed up) shows on the page.
 */
export function RegistrationForm({
    eventId,
    questions,
}: {
    eventId: string;
    questions: Question[];
}) {
    const t = useTranslations("PublicEvents");
    const [pending, startTransition] = useTransition();
    const [result, setResult] = useState<RegistrationResult | null>(null);
    // Required questions are checked here too, so the visitor sees which one is empty.
    const schema = useMemo(
        () =>
            publicRegistrationSchema.superRefine((v, ctx) => {
                for (const q of questions)
                    if (q.required && !v.answers[q.id]?.trim())
                        ctx.addIssue({
                            code: "custom",
                            message: "answerRequired",
                            path: ["answers", q.id],
                        });
            }),
        [questions],
    );
    const empty: FormValues = {
        eventId,
        submissionId: "",
        startedAt: 0,
        fullName: "",
        email: "",
        phone: "",
        guests: "0",
        answers: Object.fromEntries(questions.map((q) => [q.id, ""])),
        consent: false,
        website: "",
    };
    const {
        register,
        handleSubmit,
        reset,
        setValue,
        getValues,
        formState: { errors },
    } = useForm<FormValues>({
        resolver: zodResolver(schema) as never,
        defaultValues: empty,
    });

    useEffect(() => {
        setValue("submissionId", crypto.randomUUID());
        setValue("startedAt", Date.now());
    }, [setValue]);

    const onSubmit = handleSubmit((values) => {
        setResult(null);
        startTransition(async () => {
            const res = await registerForEvent({
                ...values,
                consent: values.consent as true,
            });
            setResult(res);
            // A new id for the next try: after a failure the same id would count as used.
            if (!res.ok) setValue("submissionId", crypto.randomUUID());
        });
    });

    const errorKey = (name: string): string | undefined => {
        if (name.startsWith("answers.")) {
            const id = name.slice("answers.".length);
            return errors.answers?.[id]?.message;
        }
        return errors[name as keyof FormValues]?.message as string | undefined;
    };
    const errorId = (name: string) => `${name.replace(".", "-")}-error`;
    const fieldError = (name: string) => {
        const message = errorKey(name);
        return message ? (
            <p id={errorId(name)} className="text-destructive text-sm">
                {t(`errors.${message}`)}
            </p>
        ) : null;
    };
    const describedBy = (name: string, hint?: string) => {
        const invalid = Boolean(errorKey(name));
        const ids = [hint, invalid ? errorId(name) : undefined]
            .filter(Boolean)
            .join(" ");
        return {
            ...(invalid ? { "aria-invalid": true } : {}),
            ...(ids ? { "aria-describedby": ids } : {}),
        };
    };

    if (result?.ok) {
        return (
            <div
                role="status"
                data-registration={result.status}
                className="bg-muted flex flex-col items-start gap-3 rounded-xl p-6"
            >
                <p className="text-heading font-semibold">
                    {t(`${result.status}Title`)}
                </p>
                <p>{t(`${result.status}Body`)}</p>
                <Button
                    type="button"
                    variant="outline"
                    className="h-11"
                    onClick={() => {
                        reset({
                            ...empty,
                            submissionId: crypto.randomUUID(),
                            startedAt: getValues("startedAt"),
                        });
                        setResult(null);
                    }}
                >
                    {t("registerAnother")}
                </Button>
            </div>
        );
    }

    return (
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
            {result && !result.ok && (
                <p
                    role="alert"
                    className="bg-danger-bg text-danger-fg rounded-md p-3 text-sm"
                >
                    {t(`errors.${result.error}`)}
                </p>
            )}

            <div className="flex flex-col gap-2">
                <Label htmlFor="fullName">{t("fullName")}</Label>
                <Input
                    id="fullName"
                    autoComplete="name"
                    maxLength={REGISTRATION_NAME_MAX}
                    className="h-11"
                    {...describedBy("fullName")}
                    {...register("fullName")}
                />
                {fieldError("fullName")}
            </div>

            <fieldset className="flex flex-col gap-4">
                <legend className="sr-only">{t("contactHint")}</legend>
                <p id="contact-hint" className="text-muted-foreground text-sm">
                    {t("contactHint")}
                </p>
                <div className="flex flex-col gap-2">
                    <Label htmlFor="email">{t("email")}</Label>
                    <Input
                        id="email"
                        type="email"
                        autoComplete="email"
                        className="h-11"
                        {...describedBy("email", "contact-hint")}
                        {...register("email")}
                    />
                    {fieldError("email")}
                </div>
                <div className="flex flex-col gap-2">
                    <Label htmlFor="phone">{t("phone")}</Label>
                    <Input
                        id="phone"
                        type="tel"
                        autoComplete="tel"
                        maxLength={30}
                        className="h-11"
                        {...describedBy("phone", "contact-hint")}
                        {...register("phone")}
                    />
                    {fieldError("phone")}
                </div>
            </fieldset>

            <div className="flex flex-col gap-2">
                <Label htmlFor="guests">{t("guests")}</Label>
                <Input
                    id="guests"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={GUESTS_MAX}
                    className="h-11 w-28"
                    {...describedBy("guests", "guests-hint")}
                    {...register("guests")}
                />
                <p id="guests-hint" className="text-muted-foreground text-sm">
                    {t("guestsHint")}
                </p>
                {fieldError("guests")}
            </div>

            {questions.map((q) => {
                const name = `answers.${q.id}`;
                const id = `answer-${q.id}`;
                return (
                    <div key={q.id} className="flex flex-col gap-2">
                        <Label htmlFor={id}>
                            {q.label}
                            {!q.required && (
                                <span className="text-muted-foreground font-normal">
                                    {" "}
                                    {t("optional")}
                                </span>
                            )}
                        </Label>
                        <textarea
                            id={id}
                            rows={2}
                            maxLength={ANSWER_MAX}
                            className={fieldClass}
                            {...describedBy(name)}
                            {...register(`answers.${q.id}`)}
                        />
                        {fieldError(name)}
                    </div>
                );
            })}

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
                                    className="text-heading font-medium underline underline-offset-4"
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
