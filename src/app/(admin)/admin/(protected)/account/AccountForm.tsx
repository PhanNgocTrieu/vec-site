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
    accountSchema,
    FULL_NAME_MAX,
    type AccountInput,
} from "@/lib/validation/account";
import { updateAccount } from "./actions";

/** Language names are written in their own language, whatever the current one. */
const LANGUAGES = [
    { value: "en", label: "English" },
    { value: "vi", label: "Tiếng Việt" },
] as const;

export function AccountForm({ defaults }: { defaults: AccountInput }) {
    const t = useTranslations("Account");
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    const [result, setResult] = useState<"saved" | "failed" | null>(null);
    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useForm<AccountInput>({
        resolver: zodResolver(accountSchema),
        defaultValues: defaults,
    });

    const onSubmit = handleSubmit((values) => {
        setResult(null);
        startTransition(async () => {
            const res = await updateAccount(values);
            setResult(res.ok ? "saved" : "failed");
            // Show the new name in the header (a new language re-renders on its own).
            if (res.ok) router.refresh();
        });
    });

    const nameError = errors.fullName?.message;

    return (
        <form
            onSubmit={onSubmit}
            noValidate
            className="flex max-w-md flex-col gap-5"
        >
            <div className="flex flex-col gap-2">
                <Label htmlFor="fullName">{t("fullName")}</Label>
                <Input
                    id="fullName"
                    autoComplete="name"
                    maxLength={FULL_NAME_MAX}
                    // Also in the server HTML, so the field is filled before hydration.
                    defaultValue={defaults.fullName}
                    aria-invalid={nameError ? true : undefined}
                    aria-describedby={nameError ? "fullName-error" : undefined}
                    className="h-10"
                    {...register("fullName")}
                />
                {nameError && (
                    <p id="fullName-error" className="text-destructive text-sm">
                        {t(`errors.${nameError}`)}
                    </p>
                )}
            </div>

            <fieldset className="flex flex-col gap-2">
                <legend className="mb-2 text-sm font-medium">
                    {t("language")}
                </legend>
                {LANGUAGES.map(({ value, label }) => (
                    <label
                        key={value}
                        lang={value}
                        className="flex items-center gap-2 text-sm"
                    >
                        <input
                            type="radio"
                            value={value}
                            defaultChecked={defaults.locale === value}
                            className="accent-primary size-4"
                            {...register("locale")}
                        />
                        {label}
                    </label>
                ))}
                <p className="text-muted-foreground text-sm">
                    {t("languageHint")}
                </p>
            </fieldset>

            <div className="flex items-center gap-3">
                <Button
                    type="submit"
                    size="lg"
                    className="h-10"
                    disabled={pending}
                >
                    {t("save")}
                </Button>
                <p role="status" className="text-sm">
                    {result === "saved" && t("saved")}
                </p>
            </div>
            {result === "failed" && (
                <p role="alert" className="text-destructive text-sm">
                    {t("errors.failed")}
                </p>
            )}
        </form>
    );
}
